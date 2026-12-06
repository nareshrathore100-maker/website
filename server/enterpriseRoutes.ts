import type { Express, Request, Response, NextFunction } from 'express';
import QRCode from 'qrcode';
import {
  loadState,
  saveState,
  buildBootstrapForUser,
  saveMediaAssetFile,
  getMediaAssetRecord,
  saveCataloguePdfFile,
  getCataloguePdfRecord,
  saveCatalogueVersionSnapshot,
  listCatalogueVersions,
  getCatalogueVersionSnapshot,
  maskBankAccountNumber,
  getSessionUser,
  resolveProductVisibilityForRoleKey,
  getVisibilityRoleKey,
  getSafePaymentGatewayConfig,
  calculateShopkeeperOutstanding,
  syncRetailerOutstandingFromLedger,
  nextFinancialYearReceiptNumber,
  type DbState,
} from './db.ts';
import { isAdminRole } from './rbac.ts';
import { isPackerAuthorizedForOrder, ensureOriginalOrderSnapshot } from './packingEnhancedRoutes.ts';
import type {
  UserRole,
  AuditLogEntry,
  AppNotification,
  OrderItem,
  BankAccountConfig,
  UpiAccountConfig,
  ProductCategoryConfig,
  BrandConfig,
  CataloguePdfItem,
  GenericApprovalRequest,
  CentralApprovalRequestType,
  Product,
  BillerPermissionKey,
  BankingConfigHistoryEntry,
  ImportHistoryRecord,
  PaymentAllocationItem,
  PaymentVerificationHistoryEntry,
} from '../src/types/index.ts';
import type { StoredUser } from './seedData.ts';

export interface EnterpriseRouteContext {
  requireAuth: (req: Request & { authUser?: StoredUser }, res: Response, next: NextFunction) => void;
  requireRoles: (...roles: UserRole[]) => (req: Request & { authUser?: StoredUser }, res: Response, next: NextFunction) => void;
  getTokenFromReq: (req: Request) => string | undefined;
  pushAudit: (
    state: DbState,
    actor: { id?: string; employeeId?: string; name: string; role: UserRole },
    actionType: AuditLogEntry['actionType'],
    targetTitle: string,
    description: string,
    extra?: Record<string, unknown>
  ) => void;
  pushNotif: (state: DbState, notif: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>) => void;
  hasBillerWorkPerm: (user: StoredUser, key: BillerPermissionKey) => { allowed: boolean; reason?: string };
}

const FORBIDDEN_CREDENTIAL_KEYS = [
  'bankPassword',
  'netBankingPassword',
  'internetBankingPassword',
  'debitPin',
  'atmPin',
  'upiPin',
  'cardPin',
  'otp',
  'pin',
  'cvv',
];

function containsForbiddenBankCredentials(body: Record<string, unknown>): string | null {
  for (const key of Object.keys(body || {})) {
    const lower = key.toLowerCase();
    if (
      FORBIDDEN_CREDENTIAL_KEYS.some((fk) => lower === fk.toLowerCase()) ||
      /netbanking|debitpin|atmpin|upipin|bankpassword/i.test(lower)
    ) {
      return `Security policy violation: Sensitive bank credential field "${key}" must never be requested or stored.`;
    }
  }
  return null;
}

function recordBankingHistory(
  state: DbState,
  actor: StoredUser,
  configType: BankingConfigHistoryEntry['configType'],
  configId: string,
  label: string,
  action: BankingConfigHistoryEntry['action'],
  details: string
): void {
  state.bankingConfigHistory.unshift({
    id: `bch-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    configType,
    configId,
    label,
    action,
    details,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    timestamp: new Date().toISOString(),
  });
}

export function registerEnterpriseRoutes(app: Express, ctx: EnterpriseRouteContext): void {
  const { requireAuth, requireRoles, getTokenFromReq, pushAudit, pushNotif, hasBillerWorkPerm } = ctx;

  // ============================================================================
  // 1. PERSISTENT MEDIA ASSET UPLOAD & SECURE RETRIEVAL
  // ============================================================================
  app.post('/api/media/upload', requireAuth, (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const body = (req.body || {}) as { dataUrl?: string; filename?: string; category?: string };
    const dataUrl = String(body.dataUrl || '');
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Invalid image payload. Only PNG, JPEG, or WEBP base64 images are allowed.' });
      return;
    }
    const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be between 1 byte and 8 MB.' });
      return;
    }
    const category = String(body.category || 'GENERAL').toUpperCase().replace(/[^A-Z0-9_]/g, '');
    const allowedCategories = new Set([
      'PRODUCT',
      'PRODUCT_GALLERY',
      'UPI_QR',
      'PAYMENT_PROOF',
      'CATALOGUE_COVER',
      'CMS_BANNER',
      'PHOTO_ORDER',
      'GENERAL',
    ]);
    const safeCategory = allowedCategories.has(category) ? category : 'GENERAL';
    const filename = String(body.filename || `upload-${Date.now()}.jpg`).replace(/[^a-zA-Z0-9._-]/g, '_');

    const saved = saveMediaAssetFile({
      category: safeCategory,
      filename,
      mimeType,
      buffer,
      uploadedBy: actor.name,
    });

    const state = loadState();
    pushAudit(state, actor, 'CMS_PUBLISH', `Uploaded Media (${safeCategory})`, `${filename} (${Math.round(saved.sizeBytes / 1024)} KB)`, {
      module: 'MEDIA',
      relatedId: saved.id,
    });
    saveState(state);
    res.status(201).json({ ...saved, filename, mimeType, category: safeCategory });
  });

  app.get('/api/media/:id', (req: Request, res: Response) => {
    const rec = getMediaAssetRecord(req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    if (rec.category === 'PAYMENT_PROOF' || rec.category === 'PHOTO_ORDER') {
      const token = getTokenFromReq(req);
      const user = getSessionUser(token);
      if (!user) {
        res.status(401).json({ error: 'Authentication required to view protected document.' });
        return;
      }
    }
    res.setHeader('Content-Type', rec.mimeType);
    res.setHeader('Cache-Control', rec.category === 'PAYMENT_PROOF' || rec.category === 'PHOTO_ORDER' ? 'private, max-age=3600' : 'public, max-age=31536000');
    res.send(rec.buffer);
  });

  // ============================================================================
  // 2. PRODUCT MASTER EXTENSIONS (Duplicate, Archive, Bulk Import, Categories, Brands)
  // ============================================================================
  app.post('/api/products/:id/duplicate', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const src = state.products.find((p) => p.id === req.params.id);
    if (!src) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const copy: Product = {
      ...structuredClone(src),
      id: `prod-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: `${src.name} (Copy)`,
      productCode: src.productCode ? `${src.productCode}-COPY-${String(Date.now()).slice(-3)}` : undefined,
      isArchived: false,
      isActive: true,
    };
    state.products.unshift(copy);
    pushAudit(state, actor, 'PRODUCT_MASTER', `Duplicated Product: ${src.name}`, `Created ${copy.name} (${copy.id})`, {
      module: 'PRODUCT_MASTER',
      relatedId: copy.id,
    });
    saveState(state);
    res.status(201).json({ product: copy, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/products/:id/archive', requireAuth, requireRoles('ADMIN'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const prod = state.products.find((p) => p.id === req.params.id);
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const archive = req.body?.archived !== undefined ? Boolean(req.body.archived) : !prod.isArchived;
    prod.isArchived = archive;
    if (archive) prod.isActive = false;
    else if (req.body?.activate === true) prod.isActive = true;
    pushAudit(state, actor, 'PRODUCT_MASTER', `${archive ? 'Archived' : 'Restored'} Product: ${prod.name}`, `isArchived=${archive}`, {
      module: 'PRODUCT_MASTER',
      relatedId: prod.id,
    });
    saveState(state);
    res.json({ product: prod, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/products/bulk-import', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'bulkItemImport');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const items = Array.isArray(req.body?.products) ? req.body.products : [];
    const updateExisting = req.body?.updateExisting === true;
    const filename = req.body?.filename ? String(req.body.filename) : undefined;
    if (items.length === 0) {
      res.status(400).json({ error: 'Provide a non-empty products array for bulk import.' });
      return;
    }
    const state = loadState();
    const now = new Date().toISOString();
    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: Array<{ row: number; identifier?: string; error: string }> = [];

    items.forEach((raw: Record<string, unknown>, idx: number) => {
      const rowNum = idx + 1;
      const name = String(raw.name || '').trim();
      if (!name) {
        errors.push({ row: rowNum, error: 'Product Name is required.' });
        return;
      }
      const code = raw.productCode ? String(raw.productCode).trim() : undefined;
      const barcode = raw.barcode ? String(raw.barcode).trim() : undefined;
      const imageUrl = raw.imageUrl ? String(raw.imageUrl).trim() : undefined;
      if (imageUrl && !/^(\/api\/media\/|\/assets\/|https?:\/\/)/i.test(imageUrl)) {
        errors.push({ row: rowNum, identifier: code || name, error: `Unsafe or unsupported Image URL: ${imageUrl}` });
        return;
      }
      const sellingRate = raw.sellingRate !== undefined && raw.sellingRate !== '' ? Math.max(0, Number(raw.sellingRate) || 0) : undefined;
      const mrp = raw.mrp !== undefined && raw.mrp !== '' ? Math.max(0, Number(raw.mrp) || 0) : 0;

      const existing = state.products.find(
        (p) =>
          (code && (p.productCode || '').toLowerCase() === code.toLowerCase()) ||
          (barcode && p.barcode && p.barcode.toLowerCase() === barcode.toLowerCase()) ||
          p.name.toLowerCase() === name.toLowerCase()
      );
      if (existing) {
        if (!updateExisting && req.body?.updateExisting !== undefined) {
          skipped += 1;
          errors.push({ row: rowNum, identifier: code || name, error: `Duplicate Product/SKU/Barcode (${code || name}) skipped.` });
          return;
        }
        if (raw.company) existing.company = String(raw.company);
        if (raw.brand) existing.brand = String(raw.brand);
        if (raw.category) existing.category = String(raw.category);
        if (raw.packingSize) existing.packingSize = String(raw.packingSize);
        if (raw.looseUnit) existing.looseUnit = String(raw.looseUnit);
        if (raw.unit) existing.unit = String(raw.unit);
        if (raw.casePack) existing.casePack = Math.max(1, Number(raw.casePack) || 1);
        if (imageUrl) existing.imageUrl = imageUrl;
        if (mrp > 0) existing.mrp = mrp;
        if (sellingRate !== undefined) {
          existing.sellingRate = sellingRate;
          existing.ratePerUnit = sellingRate;
        }
        if (raw.showOnWebsite !== undefined) existing.showOnWebsite = Boolean(raw.showOnWebsite);
        if (raw.showToShopkeeper !== undefined) existing.showToShopkeeper = Boolean(raw.showToShopkeeper);
        if (raw.showToSalesman !== undefined) existing.showToSalesman = Boolean(raw.showToSalesman);
        if (raw.showToPacker !== undefined) existing.showToPacker = Boolean(raw.showToPacker);
        updated += 1;
      } else {
        const newProd: Product = {
          id: `prod-${Date.now()}-${rowNum}`,
          name,
          hindiName: raw.hindiName ? String(raw.hindiName) : name,
          productCode: code || `MI-SKU-${Date.now().toString().slice(-4)}-${rowNum}`,
          barcode,
          company: String(raw.company || raw.brand || 'Monika Industries'),
          brand: String(raw.brand || raw.company || 'Monika Industries'),
          category: String(raw.category || 'EDIBLE_OIL'),
          unit: String(raw.unit || 'Box'),
          casePack: Math.max(1, Number(raw.casePack || 1)),
          packingSize: raw.packingSize ? String(raw.packingSize) : undefined,
          packingDetails: raw.packingDetails ? String(raw.packingDetails) : raw.packingSize ? String(raw.packingSize) : undefined,
          looseUnit: raw.looseUnit ? String(raw.looseUnit) : 'Piece',
          imageUrl,
          ratePerUnit: sellingRate ?? 0,
          sellingRate: sellingRate ?? 0,
          mrp,
          purchaseRate: 0,
          gstRate: raw.gstRate ? Number(raw.gstRate) : 0,
          availability: 'AVAILABLE',
          isActive: raw.isActive !== false,
          isArchived: false,
          showOnWebsite: raw.showOnWebsite !== false,
          showToShopkeeper: raw.showToShopkeeper !== false,
          showToSalesman: raw.showToSalesman !== false,
          showToPacker: raw.showToPacker !== false,
          displayOrder: Number(raw.displayOrder || state.products.length + created + 1),
        };
        state.products.unshift(newProd);
        created += 1;
      }
    });

    const importLog: ImportHistoryRecord = {
      id: `imp-${Date.now()}`,
      importType: 'PRODUCTS',
      filename,
      totalRows: items.length,
      createdCount: created,
      updatedCount: updated,
      skippedCount: skipped,
      failedCount: errors.length,
      errorsSummary: errors.slice(0, 50),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now,
    };
    state.importHistoryLogs.unshift(importLog);
    pushAudit(state, actor, 'PRODUCT_MASTER', 'Bulk Imported Products', `Created: ${created}, Updated: ${updated}, Skipped: ${skipped}, Failed: ${errors.length}`, {
      module: 'PRODUCT_MASTER',
      relatedId: importLog.id,
    });
    saveState(state);
    res.json({ created, updated, skipped, failed: errors.length, errors, importLog, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/products/bulk-status', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'bulkItemImport');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const productIds: string[] = Array.isArray(req.body?.productIds) ? req.body.productIds.map(String) : [];
    const isActive = Boolean(req.body?.isActive);
    if (productIds.length === 0) {
      res.status(400).json({ error: 'Select at least one product.' });
      return;
    }
    const state = loadState();
    let count = 0;
    state.products.forEach((p) => {
      if (productIds.includes(p.id)) {
        p.isActive = isActive;
        count += 1;
      }
    });
    pushAudit(state, actor, 'PRODUCT_MASTER', `Bulk Product Status (${isActive ? 'ACTIVE' : 'INACTIVE'})`, `${count} products updated`, {
      module: 'PRODUCT_MASTER',
    });
    saveState(state);
    res.json({ count, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Categories CRUD
  app.post('/api/admin/categories', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const code = String(b.code || name.toUpperCase().replace(/[^A-Z0-9]+/g, '_')).trim();
    if (!name || !code) {
      res.status(400).json({ error: 'Category name and code are required.' });
      return;
    }
    const state = loadState();
    if (state.productCategories.some((c) => c.code.toLowerCase() === code.toLowerCase())) {
      res.status(409).json({ error: `Category code ${code} already exists.` });
      return;
    }
    const cat: ProductCategoryConfig = {
      id: `cat-${Date.now()}`,
      code,
      name,
      hindiName: b.hindiName ? String(b.hindiName).trim() : undefined,
      description: b.description ? String(b.description).trim() : undefined,
      imageUrl: b.imageUrl ? String(b.imageUrl) : undefined,
      displayOrder: Number(b.displayOrder || state.productCategories.length + 1),
      showOnWebsite: b.showOnWebsite !== false,
      isActive: b.isActive !== false,
      createdAt: new Date().toISOString(),
    };
    state.productCategories.push(cat);
    pushAudit(state, actor, 'PRODUCT_MASTER', `Created Category: ${cat.name}`, `Code: ${cat.code}`);
    saveState(state);
    res.status(201).json({ category: cat, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/admin/categories/:id', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const cat = state.productCategories.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const b = req.body || {};
    if (b.name !== undefined) cat.name = String(b.name).trim();
    if (b.hindiName !== undefined) cat.hindiName = String(b.hindiName).trim();
    if (b.description !== undefined) cat.description = String(b.description).trim();
    if (b.imageUrl !== undefined) cat.imageUrl = String(b.imageUrl);
    if (b.displayOrder !== undefined) cat.displayOrder = Number(b.displayOrder);
    if (b.showOnWebsite !== undefined) cat.showOnWebsite = Boolean(b.showOnWebsite);
    if (b.isActive !== undefined) cat.isActive = Boolean(b.isActive);
    pushAudit(state, actor, 'PRODUCT_MASTER', `Updated Category: ${cat.name}`, `Active=${cat.isActive}, Website=${cat.showOnWebsite}`);
    saveState(state);
    res.json({ category: cat, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/admin/categories/:id', requireAuth, requireRoles('ADMIN'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.productCategories.find((c) => c.id === req.params.id);
    state.productCategories = state.productCategories.filter((c) => c.id !== req.params.id);
    if (target) pushAudit(state, actor, 'PRODUCT_MASTER', `Deleted Category: ${target.name}`, target.code);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Brands CRUD
  app.post('/api/admin/brands', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Brand / Company name is required.' });
      return;
    }
    const state = loadState();
    if (state.brands.some((br) => br.name.toLowerCase() === name.toLowerCase())) {
      res.status(409).json({ error: `Brand ${name} already exists.` });
      return;
    }
    const brand: BrandConfig = {
      id: `brand-${Date.now()}`,
      name,
      tagline: b.tagline ? String(b.tagline).trim() : undefined,
      logoUrl: b.logoUrl ? String(b.logoUrl) : undefined,
      showOnWebsite: b.showOnWebsite !== false,
      displayOrder: Number(b.displayOrder || state.brands.length + 1),
      isActive: b.isActive !== false,
      createdAt: new Date().toISOString(),
    };
    state.brands.push(brand);
    pushAudit(state, actor, 'PRODUCT_MASTER', `Created Brand: ${brand.name}`, brand.tagline || 'Brand Master');
    saveState(state);
    res.status(201).json({ brand, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/admin/brands/:id', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const brand = state.brands.find((br) => br.id === req.params.id);
    if (!brand) {
      res.status(404).json({ error: 'Brand not found.' });
      return;
    }
    const b = req.body || {};
    if (b.name !== undefined) brand.name = String(b.name).trim();
    if (b.tagline !== undefined) brand.tagline = String(b.tagline).trim();
    if (b.logoUrl !== undefined) brand.logoUrl = String(b.logoUrl);
    if (b.displayOrder !== undefined) brand.displayOrder = Number(b.displayOrder);
    if (b.showOnWebsite !== undefined) brand.showOnWebsite = Boolean(b.showOnWebsite);
    if (b.isActive !== undefined) brand.isActive = Boolean(b.isActive);
    pushAudit(state, actor, 'PRODUCT_MASTER', `Updated Brand: ${brand.name}`, `Active=${brand.isActive}`);
    saveState(state);
    res.json({ brand, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/admin/brands/:id', requireAuth, requireRoles('ADMIN'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.brands.find((br) => br.id === req.params.id);
    state.brands = state.brands.filter((br) => br.id !== req.params.id);
    if (target) pushAudit(state, actor, 'PRODUCT_MASTER', `Deleted Brand: ${target.name}`, target.id);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // 3. BANKING & UPI PAYMENT SETTINGS + GENUINE PAYMENT VERIFICATION
  // ============================================================================
  app.post('/api/admin/banking/accounts', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageBankingUpi');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const b = req.body || {};
    const credErr = containsForbiddenBankCredentials(b);
    if (credErr) {
      res.status(400).json({ error: credErr });
      return;
    }
    const bankName = String(b.bankName || '').trim();
    const accountHolderName = String(b.accountHolderName || '').trim();
    const accountNumber = String(b.accountNumber || '').replace(/\s+/g, '');
    const confirmAccountNumber = String(b.confirmAccountNumber || '').replace(/\s+/g, '');
    const ifscCode = String(b.ifscCode || '').trim().toUpperCase();
    const branchName = String(b.branchName || '').trim();

    if (!bankName || !accountHolderName || !accountNumber || !ifscCode || !branchName) {
      res.status(400).json({ error: 'Bank Name, Account Holder Name, Account Number, IFSC, and Branch Name are required.' });
      return;
    }
    if (accountNumber !== confirmAccountNumber) {
      res.status(400).json({ error: 'Account Number and Confirm Account Number do not match.' });
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
      res.status(400).json({ error: 'Invalid IFSC code format (expected e.g. HDFC0004812).' });
      return;
    }

    const state = loadState();
    const now = new Date().toISOString();
    const isPrimary = Boolean(b.isPrimary);
    if (isPrimary) {
      state.bankAccounts.forEach((ba) => { ba.isPrimary = false; });
    }
    const newAcct: BankAccountConfig = {
      id: `bank-${Date.now()}`,
      bankName,
      accountHolderName,
      accountNumber,
      accountNumberMasked: maskBankAccountNumber(accountNumber) || 'XXXX',
      ifscCode,
      branchName,
      accountType: b.accountType === 'SAVINGS' || b.accountType === 'OD_CC' ? b.accountType : 'CURRENT',
      displayName: String(b.displayName || `${bankName} (${maskBankAccountNumber(accountNumber)})`).trim(),
      isPrimary: isPrimary || state.bankAccounts.length === 0,
      isActive: b.isActive !== false,
      showToShopkeeper: b.showToShopkeeper !== false,
      paymentPurpose: b.paymentPurpose ? String(b.paymentPurpose).trim() : 'Trade Payment & Invoice Settlement',
      effectiveDate: b.effectiveDate ? String(b.effectiveDate) : now.slice(0, 10),
      createdAt: now,
      updatedAt: now,
      updatedBy: actor.name,
    };
    state.bankAccounts.unshift(newAcct);
    recordBankingHistory(state, actor, 'BANK_ACCOUNT', newAcct.id, newAcct.displayName, 'CREATED', `${newAcct.bankName} · ${newAcct.accountNumberMasked} · IFSC ${newAcct.ifscCode}`);
    pushAudit(state, actor, 'BANKING_SETTINGS', `Added Bank Account: ${newAcct.displayName}`, `${newAcct.bankName} · ${newAcct.accountNumberMasked} · IFSC ${newAcct.ifscCode}`, {
      module: 'BANKING',
      relatedId: newAcct.id,
    });
    saveState(state);
    res.status(201).json({ bankAccount: newAcct, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/admin/banking/accounts/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageBankingUpi');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const b = req.body || {};
    const credErr = containsForbiddenBankCredentials(b);
    if (credErr) {
      res.status(400).json({ error: credErr });
      return;
    }
    const state = loadState();
    const acct = state.bankAccounts.find((ba) => ba.id === req.params.id);
    if (!acct) {
      res.status(404).json({ error: 'Bank account not found.' });
      return;
    }
    if (b.accountNumber !== undefined) {
      const nextAcc = String(b.accountNumber).replace(/\s+/g, '');
      const confAcc = b.confirmAccountNumber !== undefined ? String(b.confirmAccountNumber).replace(/\s+/g, '') : nextAcc;
      if (nextAcc !== confAcc) {
        res.status(400).json({ error: 'Account Number and Confirm Account Number do not match.' });
        return;
      }
      acct.accountNumber = nextAcc;
      acct.accountNumberMasked = maskBankAccountNumber(nextAcc) || 'XXXX';
    }
    if (b.ifscCode !== undefined) {
      const ifsc = String(b.ifscCode).trim().toUpperCase();
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
        res.status(400).json({ error: 'Invalid IFSC code format.' });
        return;
      }
      acct.ifscCode = ifsc;
    }
    if (b.bankName !== undefined) acct.bankName = String(b.bankName).trim();
    if (b.accountHolderName !== undefined) acct.accountHolderName = String(b.accountHolderName).trim();
    if (b.branchName !== undefined) acct.branchName = String(b.branchName).trim();
    if (b.accountType !== undefined) acct.accountType = b.accountType;
    if (b.displayName !== undefined) acct.displayName = String(b.displayName).trim();
    if (b.paymentPurpose !== undefined) acct.paymentPurpose = String(b.paymentPurpose).trim();
    if (b.effectiveDate !== undefined) acct.effectiveDate = String(b.effectiveDate);
    const prevActive = acct.isActive;
    if (b.isActive !== undefined) acct.isActive = Boolean(b.isActive);
    if (b.showToShopkeeper !== undefined) acct.showToShopkeeper = Boolean(b.showToShopkeeper);
    if (b.isPrimary === true) {
      state.bankAccounts.forEach((ba) => { ba.isPrimary = false; });
      acct.isPrimary = true;
    }
    acct.updatedAt = new Date().toISOString();
    acct.updatedBy = actor.name;
    const histAction: BankingConfigHistoryEntry['action'] =
      b.isPrimary === true
        ? 'PRIMARY_SET'
        : b.isActive !== undefined && b.isActive !== prevActive
        ? acct.isActive
          ? 'ACTIVATED'
          : 'DEACTIVATED'
        : 'UPDATED';
    recordBankingHistory(state, actor, 'BANK_ACCOUNT', acct.id, acct.displayName, histAction, `${acct.accountNumberMasked} · Active=${acct.isActive} · Primary=${acct.isPrimary}`);
    pushAudit(state, actor, 'BANKING_SETTINGS', `Updated Bank Account: ${acct.displayName}`, `${acct.accountNumberMasked} · Active=${acct.isActive} · Primary=${acct.isPrimary}`, {
      module: 'BANKING',
      relatedId: acct.id,
    });
    saveState(state);
    res.json({ bankAccount: acct, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/admin/banking/accounts/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageBankingUpi');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const state = loadState();
    const target = state.bankAccounts.find((ba) => ba.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Bank account not found.' });
      return;
    }
    state.bankAccounts = state.bankAccounts.filter((ba) => ba.id !== req.params.id);
    if (target.isPrimary && state.bankAccounts.length > 0) {
      state.bankAccounts[0].isPrimary = true;
    }
    recordBankingHistory(state, actor, 'BANK_ACCOUNT', target.id, target.displayName, 'DELETED', target.accountNumberMasked || '');
    pushAudit(state, actor, 'BANKING_SETTINGS', `Removed Bank Account: ${target.displayName}`, target.accountNumberMasked || '');
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/admin/banking/upi', requireAuth, requireRoles('ADMIN', 'BILLER'), async (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageBankingUpi');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const b = req.body || {};
    const credErr = containsForbiddenBankCredentials(b);
    if (credErr) {
      res.status(400).json({ error: credErr });
      return;
    }
    const displayName = String(b.displayName || '').trim();
    const upiId = String(b.upiId || '').trim().toLowerCase();
    const merchantName = String(b.merchantName || 'MONIKA INDUSTRIES').trim();
    if (!displayName || !/^[\w.-]+@[\w.-]+$/.test(upiId)) {
      res.status(400).json({ error: 'UPI Display Name and a valid Business UPI ID / VPA (e.g. name@bank) are required.' });
      return;
    }

    const state = loadState();
    const now = new Date().toISOString();
    let qrImageUrl = b.qrImageUrl ? String(b.qrImageUrl) : undefined;
    if (!qrImageUrl || b.generateQr === true) {
      const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(merchantName)}&tn=${encodeURIComponent(String(b.paymentDescription || 'Monika Industries Payment'))}&cu=INR`;
      const pngBuffer = await QRCode.toBuffer(upiUri, { width: 420, margin: 2 });
      const savedQr = saveMediaAssetFile({
        category: 'UPI_QR',
        filename: `upi-qr-${upiId.replace(/[^a-z0-9]/gi, '_')}.png`,
        mimeType: 'image/png',
        buffer: pngBuffer,
        uploadedBy: actor.name,
      });
      qrImageUrl = savedQr.url;
    }

    const linkedBank = b.linkedBankAccountId
      ? state.bankAccounts.find((ba) => ba.id === b.linkedBankAccountId)
      : undefined;

    if (Boolean(b.isPrimary)) {
      state.upiAccounts.forEach((ua) => { ua.isPrimary = false; });
    }
    const upi: UpiAccountConfig = {
      id: `upi-${Date.now()}`,
      displayName,
      upiId,
      merchantName,
      linkedBankAccountId: linkedBank?.id,
      linkedBankName: linkedBank ? `${linkedBank.bankName} (${linkedBank.accountNumberMasked})` : undefined,
      qrImageUrl,
      paymentDescription: b.paymentDescription ? String(b.paymentDescription).trim() : 'Monika Industries Trade Invoice Settlement',
      isActive: b.isActive !== false,
      isPrimary: Boolean(b.isPrimary) || state.upiAccounts.length === 0,
      showToShopkeeper: b.showToShopkeeper !== false,
      createdAt: now,
      updatedAt: now,
      updatedBy: actor.name,
    };
    state.upiAccounts.unshift(upi);
    recordBankingHistory(state, actor, 'UPI_ACCOUNT', upi.id, upi.upiId, 'CREATED', `${upi.displayName} · QR Ready`);
    pushAudit(state, actor, 'BANKING_SETTINGS', `Added UPI Account: ${upi.upiId}`, `${upi.displayName} · QR Ready`, {
      module: 'BANKING',
      relatedId: upi.id,
    });
    saveState(state);
    res.status(201).json({ upiAccount: upi, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/admin/banking/upi/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), async (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageBankingUpi');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const b = req.body || {};
    const credErr = containsForbiddenBankCredentials(b);
    if (credErr) {
      res.status(400).json({ error: credErr });
      return;
    }
    const state = loadState();
    const upi = state.upiAccounts.find((u) => u.id === req.params.id);
    if (!upi) {
      res.status(404).json({ error: 'UPI account not found.' });
      return;
    }
    if (b.upiId !== undefined) {
      const nextUpi = String(b.upiId).trim().toLowerCase();
      if (!/^[\w.-]+@[\w.-]+$/.test(nextUpi)) {
        res.status(400).json({ error: 'Invalid UPI VPA format.' });
        return;
      }
      upi.upiId = nextUpi;
    }
    if (b.displayName !== undefined) upi.displayName = String(b.displayName).trim();
    if (b.merchantName !== undefined) upi.merchantName = String(b.merchantName).trim();
    if (b.paymentDescription !== undefined) upi.paymentDescription = String(b.paymentDescription).trim();
    if (b.qrImageUrl !== undefined) upi.qrImageUrl = String(b.qrImageUrl);
    if (b.linkedBankAccountId !== undefined) {
      const linked = state.bankAccounts.find((ba) => ba.id === b.linkedBankAccountId);
      upi.linkedBankAccountId = linked?.id;
      upi.linkedBankName = linked ? `${linked.bankName} (${linked.accountNumberMasked})` : undefined;
    }
    if (b.generateQr === true) {
      const upiUri = `upi://pay?pa=${encodeURIComponent(upi.upiId)}&pn=${encodeURIComponent(upi.merchantName)}&tn=${encodeURIComponent(upi.paymentDescription || 'Monika Industries Payment')}&cu=INR`;
      const pngBuffer = await QRCode.toBuffer(upiUri, { width: 420, margin: 2 });
      const savedQr = saveMediaAssetFile({
        category: 'UPI_QR',
        filename: `upi-qr-${upi.upiId.replace(/[^a-z0-9]/gi, '_')}.png`,
        mimeType: 'image/png',
        buffer: pngBuffer,
        uploadedBy: actor.name,
      });
      upi.qrImageUrl = savedQr.url;
    }
    const prevActive = upi.isActive;
    if (b.isActive !== undefined) upi.isActive = Boolean(b.isActive);
    if (b.showToShopkeeper !== undefined) upi.showToShopkeeper = Boolean(b.showToShopkeeper);
    if (b.isPrimary === true) {
      state.upiAccounts.forEach((u) => { u.isPrimary = false; });
      upi.isPrimary = true;
    }
    upi.updatedAt = new Date().toISOString();
    upi.updatedBy = actor.name;
    const histAction: BankingConfigHistoryEntry['action'] =
      b.isPrimary === true
        ? 'PRIMARY_SET'
        : b.isActive !== undefined && b.isActive !== prevActive
        ? upi.isActive
          ? 'ACTIVATED'
          : 'DEACTIVATED'
        : 'UPDATED';
    recordBankingHistory(state, actor, 'UPI_ACCOUNT', upi.id, upi.upiId, histAction, `Active=${upi.isActive} · Primary=${upi.isPrimary}`);
    pushAudit(state, actor, 'BANKING_SETTINGS', `Updated UPI Account: ${upi.upiId}`, `Active=${upi.isActive} · Primary=${upi.isPrimary}`, {
      module: 'BANKING',
      relatedId: upi.id,
    });
    saveState(state);
    res.json({ upiAccount: upi, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/admin/banking/upi/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageBankingUpi');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const state = loadState();
    const target = state.upiAccounts.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'UPI account not found.' });
      return;
    }
    state.upiAccounts = state.upiAccounts.filter((u) => u.id !== req.params.id);
    if (target.isPrimary && state.upiAccounts.length > 0) {
      state.upiAccounts[0].isPrimary = true;
    }
    recordBankingHistory(state, actor, 'UPI_ACCOUNT', target.id, target.upiId, 'DELETED', target.displayName);
    pushAudit(state, actor, 'BANKING_SETTINGS', `Deleted UPI Account: ${target.upiId}`, target.displayName);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Shopkeeper / Authenticated Payment Methods Endpoint (generates QR on the fly if missing)
  app.get('/api/retailer/payment-methods', requireAuth, async (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const visFlags = resolveProductVisibilityForRoleKey(
      state.productVisibilitySettings,
      getVisibilityRoleKey(actor.role),
      undefined,
      actor,
      state
    );
    const activeUpis = await Promise.all(
      (state.upiAccounts || [])
        .filter((u) => u.isActive && u.showToShopkeeper)
        .map(async (u) => {
          let qrImageUrl = u.qrImageUrl;
          if (!qrImageUrl) {
            const upiUri = `upi://pay?pa=${encodeURIComponent(u.upiId)}&pn=${encodeURIComponent(u.merchantName)}&tn=${encodeURIComponent(u.paymentDescription || 'Monika Industries Payment')}&cu=INR`;
            qrImageUrl = await QRCode.toDataURL(upiUri, { width: 320, margin: 2 });
          }
          return {
            id: u.id,
            displayName: u.displayName,
            upiId: u.upiId,
            merchantName: u.merchantName,
            qrImageUrl,
            paymentDescription: u.paymentDescription,
            isPrimary: u.isPrimary,
          };
        })
    );
    const activeBanks = (state.bankAccounts || [])
      .filter((b) => b.isActive && b.showToShopkeeper)
      .map((b) => ({
        id: b.id,
        displayName: b.displayName,
        bankName: b.bankName,
        accountHolderName: b.accountHolderName,
        accountNumber: b.accountNumber,
        accountNumberMasked: b.accountNumberMasked,
        ifscCode: b.ifscCode,
        branchName: b.branchName,
        accountType: b.accountType,
        paymentPurpose: b.paymentPurpose,
        isPrimary: b.isPrimary,
      }));
    const gwConfig = getSafePaymentGatewayConfig();
    res.json({
      businessName: state.companySettings.companyName || 'Monika Industries',
      upiAccounts: activeUpis,
      bankAccounts: activeBanks,
      showPaymentAmount: Boolean(visFlags.showPaymentAmount || isAdminRole(actor.role)),
      gatewayConfigured: gwConfig.isLiveReady,
      gatewayConfig: gwConfig,
      verificationNotice: 'Direct UPI / QR / Bank Transfer / Gateway Portal payments enter Under Verification and are credited only after Admin/Biller verification.',
    });
  });

  // Shopkeeper Due Invoices Breakdown (permission-gated monetary amounts)
  app.get('/api/retailer/due-invoices', requireAuth, (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const targetRetailerId =
      actor.role === 'RETAILER' ? actor.retailerId : String(req.query.retailerId || '').trim();
    if (!targetRetailerId) {
      res.status(400).json({ error: 'retailerId is required.' });
      return;
    }
    const retailer = state.retailers.find((r) => r.id === targetRetailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }

    const visFlags = resolveProductVisibilityForRoleKey(
      state.productVisibilitySettings,
      getVisibilityRoleKey(actor.role),
      undefined,
      actor,
      state
    );
    const creditPolicy = state.companySettings.shopkeeperCreditPolicy;
    const showAmounts =
      isAdminRole(actor.role) ||
      actor.role === 'BILLER' ||
      actor.role === 'SALESMAN' ||
      (Boolean(visFlags.showPaymentAmount) && creditPolicy?.showPaymentDueToShopkeeper !== false);

    const eligibleOrders = state.orders.filter(
      (o) =>
        o.retailerId === retailer.id &&
        !['CANCELLED', 'REJECTED'].includes(o.status) &&
        (Boolean(o.busyInvoiceNumber) || Number(o.totalAmount || 0) > 0)
    );

    const invoices = eligibleOrders
      .map((ord) => {
        const billedAmount = Number(ord.busyInvoiceAmount ?? ord.totalAmount ?? 0);
        let verifiedPaid = 0;
        let pendingVerifying = 0;
        state.payments.forEach((p) => {
          if (p.retailerId !== retailer.id) return;
          let matchedAmt = 0;
          if (Array.isArray(p.allocatedInvoices) && p.allocatedInvoices.length > 0) {
            p.allocatedInvoices.forEach((ai) => {
              if (ai.orderId === ord.id) matchedAmt += Number(ai.amount || 0);
            });
          } else if (p.orderId === ord.id || (ord.busyInvoiceNumber && p.invoiceNumber === ord.busyInvoiceNumber)) {
            matchedAmt = Number(p.amount || 0);
          }
          if (matchedAmt <= 0) return;
          if (p.status === 'VERIFIED') verifiedPaid += matchedAmt;
          else if (p.status === 'PENDING_APPROVAL') pendingVerifying += matchedAmt;
        });
        const remainingBalance = Math.max(0, Number((billedAmount - verifiedPaid).toFixed(2)));
        return {
          orderId: ord.id,
          orderNumber: ord.orderNumber,
          busyInvoiceNumber: ord.busyInvoiceNumber,
          invoiceDate: (ord.busyInvoiceDate || ord.createdAt || '').slice(0, 10),
          status: ord.status,
          billedAmount: showAmounts ? billedAmount : undefined,
          verifiedPaid: showAmounts ? Number(verifiedPaid.toFixed(2)) : undefined,
          pendingVerifying: showAmounts ? Number(pendingVerifying.toFixed(2)) : undefined,
          remainingBalance: showAmounts ? remainingBalance : undefined,
          hasPendingBalance: remainingBalance > 0,
        };
      })
      .filter((inv) => inv.hasPendingBalance);

    res.json({
      retailerId: retailer.id,
      shopName: retailer.shopName,
      showAmounts,
      allowAdvancePayment: Boolean(retailer.allowAdvancePayment),
      invoices,
    });
  });

  app.get('/api/payments/:id/history', requireAuth, (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const pay = state.payments.find((p) => p.id === req.params.id);
    if (!pay) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    if (actor.role === 'RETAILER' && actor.retailerId !== pay.retailerId) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const history = (state.paymentVerificationHistory || []).filter((h) => h.paymentId === pay.id);
    res.json({ history });
  });

  // Real Bank Reconciliation Payment Verification Queue Action
  app.post('/api/payments/:id/verify-action', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const perms = state.companySettings.rolePermissions;
    if (
      actor.role === 'BILLER' &&
      (perms?.billerCanApprovePayments === false ||
        !hasBillerWorkPerm(actor, 'verifyShopkeeperPayments').allowed ||
        !hasBillerWorkPerm(actor, 'verifyCollections').allowed)
    ) {
      res.status(403).json({ error: 'Biller को पेमेंट सत्यापित करने की अनुमति नहीं है।' });
      return;
    }
    const pay = state.payments.find((p) => p.id === req.params.id);
    if (!pay) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    const action = String(req.body?.action || '').toUpperCase() as
      | 'UNDER_VERIFICATION'
      | 'VERIFY'
      | 'REJECT'
      | 'REQUEST_INFO'
      | 'FAILED'
      | 'REFUND';
    const remarks = String(req.body?.remarks || req.body?.reason || '').trim();
    if (!['UNDER_VERIFICATION', 'VERIFY', 'REJECT', 'REQUEST_INFO', 'FAILED', 'REFUND'].includes(action)) {
      res.status(400).json({ error: 'Invalid payment verification action.' });
      return;
    }
    if (state.approvalRules?.blockSelfApproval !== false && pay.collectorId === actor.id && actor.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Self-approval blocked: You cannot verify your own submitted payment entry.' });
      return;
    }
    const threshold = perms?.billerPaymentApprovalThreshold ?? 10000;
    if (actor.role === 'BILLER' && action === 'VERIFY' && pay.amount > threshold && perms?.billerRequireAdminApprovalForLargePayment !== false) {
      res.status(403).json({ error: `₹${threshold.toLocaleString()} से अधिक की राशि के लिए केवल Admin सत्यापन कर सकते हैं।` });
      return;
    }
    if (actor.role === 'BILLER' && action === 'REFUND') {
      res.status(403).json({ error: 'Refund / Reversal केवल Admin या Super Admin ही कर सकते हैं।' });
      return;
    }
    if ((action === 'REJECT' || action === 'REQUEST_INFO' || action === 'FAILED' || action === 'REFUND') && !remarks) {
      res.status(400).json({ error: `Reason / Remark is mandatory for ${action}.` });
      return;
    }

    const ret = state.retailers.find((r) => r.id === pay.retailerId);
    const now = new Date().toISOString();
    const prevStatus = String(pay.verificationStatus || pay.status);

    // Allow invoice allocation during verification (for Manual / On-Account payments)
    const allocatedFromReq: PaymentAllocationItem[] | undefined = Array.isArray(req.body?.allocatedInvoices)
      ? req.body.allocatedInvoices.map((ai: Record<string, unknown>) => ({
          orderId: String(ai.orderId || ''),
          invoiceNumber: ai.invoiceNumber ? String(ai.invoiceNumber) : undefined,
          orderNumber: ai.orderNumber ? String(ai.orderNumber) : undefined,
          amount: Number(ai.amount || 0),
        })).filter((ai: PaymentAllocationItem) => ai.orderId && ai.amount > 0)
      : req.body?.allocateToOrderId
      ? [
          {
            orderId: String(req.body.allocateToOrderId),
            invoiceNumber: req.body.allocateToInvoiceNumber ? String(req.body.allocateToInvoiceNumber) : undefined,
            amount: pay.amount,
          },
        ]
      : undefined;

    if (allocatedFromReq && allocatedFromReq.length > 0) {
      pay.allocatedInvoices = allocatedFromReq;
      if (!pay.orderId) pay.orderId = allocatedFromReq[0].orderId;
      if (!pay.invoiceNumber && allocatedFromReq[0].invoiceNumber) pay.invoiceNumber = allocatedFromReq[0].invoiceNumber;
    }

    const syncLinkedSalesmanEntry = (nextVerStatus: 'VERIFIED' | 'REJECTED', officialRcpt?: string) => {
      const matchedSc = state.salesmanCollectionEntries.find(
        (sc) =>
          (pay.receiptNumber && sc.receiptNumber === pay.receiptNumber) ||
          (pay.systemCollectionReceiptNumber && sc.systemCollectionReceiptNumber === pay.systemCollectionReceiptNumber) ||
          (pay.hardReceiptNumber && sc.hardReceiptNumber === pay.hardReceiptNumber && sc.retailerId === pay.retailerId)
      );
      if (matchedSc) {
        matchedSc.verificationStatus = nextVerStatus;
        matchedSc.verifiedById = actor.id;
        matchedSc.verifiedByName = actor.name;
        matchedSc.verifiedAt = now;
        if (officialRcpt) matchedSc.receiptNumber = officialRcpt;
        if (pay.mode === 'CASH') matchedSc.handoverStatus = nextVerStatus === 'VERIFIED' ? 'VERIFIED' : 'CORRECTION_REQUESTED';
        if (remarks) matchedSc.verificationNote = remarks;
      }
    };

    if (action === 'UNDER_VERIFICATION') {
      pay.verificationStatus = 'UNDER_VERIFICATION';
      pay.status = 'PENDING_APPROVAL';
      if (remarks) {
        pay.adminRemarks = remarks;
        pay.verificationRemarks = remarks;
      }
    } else if (action === 'VERIFY') {
      const prevBal = calculateShopkeeperOutstanding(state, pay.retailerId).currentOutstanding;
      if (pay.previousOutstandingSnapshot === undefined) {
        pay.previousOutstandingSnapshot = prevBal;
      }
      if (!pay.receiptNumber.startsWith('MI/RCPT/')) {
        pay.receiptNumber = nextFinancialYearReceiptNumber('MI/RCPT');
      }
      pay.status = 'VERIFIED';
      pay.verificationStatus = 'VERIFIED';
      pay.verifiedById = actor.id;
      pay.verifiedByName = actor.name;
      pay.verifiedAt = now;
      if (remarks) {
        pay.adminRemarks = remarks;
        pay.verificationRemarks = remarks;
      }
      if (ret) {
        const remaining = syncRetailerOutstandingFromLedger(state, ret.id);
        pay.remainingOutstandingSnapshot = remaining;
      }
      syncLinkedSalesmanEntry('VERIFIED', pay.receiptNumber);
    } else if (action === 'REJECT') {
      pay.status = 'REJECTED';
      pay.verificationStatus = 'REJECTED';
      pay.voidedAt = now;
      pay.voidedBy = actor.name;
      pay.voidReason = remarks;
      pay.verifiedById = actor.id;
      pay.verifiedByName = actor.name;
      pay.verifiedAt = now;
      pay.adminRemarks = remarks;
      pay.verificationRemarks = remarks;
      if (ret) syncRetailerOutstandingFromLedger(state, ret.id);
      syncLinkedSalesmanEntry('REJECTED');
    } else if (action === 'FAILED') {
      pay.status = 'FAILED';
      pay.verificationStatus = 'FAILED';
      pay.voidedAt = now;
      pay.voidedBy = actor.name;
      pay.voidReason = remarks;
      pay.verifiedById = actor.id;
      pay.verifiedByName = actor.name;
      pay.verifiedAt = now;
      pay.adminRemarks = remarks;
      pay.verificationRemarks = remarks;
      if (ret) syncRetailerOutstandingFromLedger(state, ret.id);
      syncLinkedSalesmanEntry('REJECTED');
    } else if (action === 'REQUEST_INFO') {
      pay.status = 'PENDING_APPROVAL';
      pay.verificationStatus = 'INFO_REQUESTED';
      pay.correctionRequestedNote = remarks;
      pay.adminRemarks = remarks;
      pay.verificationRemarks = remarks;
    } else if (action === 'REFUND') {
      pay.status = 'REVERSED';
      pay.verificationStatus = 'REFUNDED';
      pay.voidedAt = now;
      pay.voidedBy = actor.name;
      pay.voidReason = remarks;
      pay.refundNote = remarks;
      pay.reversedReason = remarks;
      pay.verifiedById = actor.id;
      pay.verifiedByName = actor.name;
      pay.verifiedAt = now;
      pay.verificationRemarks = remarks;
      if (ret) syncRetailerOutstandingFromLedger(state, ret.id);
      syncLinkedSalesmanEntry('REJECTED');
    }

    const histEntry: PaymentVerificationHistoryEntry = {
      id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      paymentId: pay.id,
      receiptNumber: pay.receiptNumber,
      retailerId: pay.retailerId,
      retailerName: pay.retailerName,
      previousStatus: prevStatus,
      newStatus: String(pay.verificationStatus || pay.status),
      action,
      allocatedInvoices: pay.allocatedInvoices,
      remarks: remarks || undefined,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now,
    };
    state.paymentVerificationHistory.unshift(histEntry);

    pushNotif(state, {
      title: `Payment ${pay.verificationStatus}: ${pay.receiptNumber}`,
      message: `${pay.retailerName} (${pay.upiTxnId || pay.mode}) updated to ${pay.verificationStatus}${remarks ? ` — ${remarks}` : ''}`,
      hindiMessage: `भुगतान रसीद ${pay.receiptNumber} की स्थिति ${pay.verificationStatus} हुई${remarks ? ` (${remarks})` : ''}।`,
      type: 'PAYMENT',
      targetRole: 'RETAILER',
      targetUserId: state.users.find((u) => u.retailerId === pay.retailerId)?.id,
      relatedId: pay.id,
    });

    pushAudit(state, actor, action === 'REFUND' ? 'PAYMENT_REVERSAL' : 'ADMIN_APPROVAL', `Payment ${action}: ${pay.receiptNumber}`, `${prevStatus} → ${pay.verificationStatus} | ${remarks || 'Verified against bank statement'}`, {
      module: 'BANKING',
      relatedId: pay.id,
      oldValue: prevStatus,
      newValue: String(pay.verificationStatus),
      reason: remarks || undefined,
      amount: pay.amount,
      shopkeeperName: pay.retailerName,
    });
    saveState(state);
    res.json({ payment: pay, historyEntry: histEntry, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // 4. CATALOGUE PDF MANAGER (Upload, Replace, Publish, Version History & Restore)
  // ============================================================================
  const canManageCatalogues = (actor: StoredUser): boolean => {
    if (isAdminRole(actor.role)) return true;
    if (actor.role === 'DESIGN_MANAGER') return true;
    if (actor.role === 'BILLER') return actor.billerPermissions?.manageCatalogues !== false;
    return false;
  };

  app.get('/api/catalogues/latest', (req: Request, res: Response) => {
    const state = loadState();
    const token = getTokenFromReq(req);
    const viewer = getSessionUser(token);
    const today = new Date().toISOString().slice(0, 10);
    const list = (state.cataloguePdfs || [])
      .filter((c) => {
        if (c.isArchived || !c.isActive || !c.isPublished || c.approvalStatus !== 'PUBLISHED') return false;
        if ((c.startDate && c.startDate > today) || (c.endDate && c.endDate < today)) return false;
        if (c.accessLevel === 'PUBLIC') return true;
        if (!viewer) return false;
        if (c.accessLevel === 'LOGIN_REQUIRED') return true;
        if (c.accessLevel === 'SELECTED_ROLES') return Boolean(c.allowedRoles?.includes(viewer.role));
        return true;
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    res.json({ catalogue: list[0] || null, catalogues: list });
  });

  app.post('/api/catalogues', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (!canManageCatalogues(actor)) {
      res.status(403).json({ error: 'You do not have permission to upload or manage catalogues.' });
      return;
    }
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const pdfDataUrl = String(b.pdfDataUrl || '');
    if (!title || !pdfDataUrl) {
      res.status(400).json({ error: 'Catalogue Title and PDF file upload are required.' });
      return;
    }
    const b64Part = pdfDataUrl.includes('base64,') ? pdfDataUrl.split('base64,')[1] : '';
    const buffer = Buffer.from(b64Part, 'base64');
    if (buffer.length < 8 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      res.status(400).json({ error: 'Invalid PDF file. File must have a valid %PDF header.' });
      return;
    }
    if (buffer.length > 20 * 1024 * 1024) {
      res.status(400).json({ error: 'Catalogue PDF exceeds 20 MB maximum size.' });
      return;
    }

    const state = loadState();
    const catId = `catpdf-${Date.now()}`;
    const fileName = String(b.fileName || `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`);
    const savedFile = saveCataloguePdfFile({
      catalogueId: catId,
      filename: fileName,
      mimeType: 'application/pdf',
      buffer,
      uploadedBy: actor.name,
    });

    const canDirectPublish =
      isAdminRole(actor.role) ||
      Boolean(actor.designPermissions?.publishContent) ||
      (actor.role === 'BILLER' && actor.billerPermissions?.manageCatalogues !== false);
    const wantsPublish = Boolean(b.isPublished) && canDirectPublish;
    const submitForApproval = Boolean(b.submitForApproval) || (!canDirectPublish && Boolean(b.isPublished));

    const now = new Date().toISOString();
    const item: CataloguePdfItem = {
      id: catId,
      title,
      description: b.description ? String(b.description).trim() : undefined,
      category: b.category ? String(b.category).trim() : 'ALL_PRODUCTS',
      brand: b.brand ? String(b.brand).trim() : undefined,
      coverImageUrl: b.coverImageUrl ? String(b.coverImageUrl) : undefined,
      filename: fileName,
      fileName,
      fileUrl: `/api/catalogues/${catId}/file`,
      fileSizeBytes: savedFile.sizeBytes,
      mimeType: 'application/pdf',
      displayOrder: Number(b.displayOrder || state.cataloguePdfs.length + 1),
      isActive: b.isActive !== false,
      isPublished: wantsPublish,
      isArchived: false,
      versionNumber: 1,
      approvalStatus: wantsPublish ? 'PUBLISHED' : submitForApproval ? 'PENDING_APPROVAL' : 'DRAFT',
      accessLevel: ['PUBLIC', 'LOGIN_REQUIRED', 'SELECTED_ROLES'].includes(b.accessLevel) ? b.accessLevel : 'PUBLIC',
      allowedRoles: Array.isArray(b.allowedRoles) ? b.allowedRoles : undefined,
      downloadCount: 0,
      startDate: b.startDate ? String(b.startDate) : undefined,
      endDate: b.endDate ? String(b.endDate) : undefined,
      uploadedById: actor.id,
      uploadedByName: actor.name,
      reviewedById: wantsPublish ? actor.id : undefined,
      reviewedByName: wantsPublish ? actor.name : undefined,
      reviewedAt: wantsPublish ? now : undefined,
      createdAt: now,
      updatedAt: now,
    };

    saveCatalogueVersionSnapshot({
      catalogue: item,
      action: wantsPublish ? 'PUBLISHED' : 'CREATED',
      note: b.versionNote ? String(b.versionNote) : 'Initial catalogue upload',
      actorId: actor.id,
      actorName: actor.name,
      pdfBuffer: buffer,
      filename: fileName,
    });

    state.cataloguePdfs.unshift(item);
    if (item.approvalStatus === 'PENDING_APPROVAL') {
      pushNotif(state, {
        title: `Catalogue Approval Request: ${item.title}`,
        message: `${actor.name} uploaded a Catalogue PDF for publishing approval.`,
        hindiMessage: `${actor.name} ने नई कैटलॉग PDF (${item.title}) पब्लिश स्वीकृति के लिए भेजी है।`,
        type: 'ORDER',
        targetRole: 'ADMIN',
        relatedId: item.id,
      });
    } else if (wantsPublish) {
      pushNotif(state, {
        title: `New Catalogue Published: ${item.title}`,
        message: `Latest company product catalogue "${item.title}" is now live.`,
        hindiMessage: `नया कंपनी प्रोडक्ट कैटलॉग "${item.title}" लाइव हो गया है।`,
        type: 'SCHEME',
        targetRole: 'ALL',
        relatedId: item.id,
      });
    }
    pushAudit(state, actor, 'CATALOGUE_PDF', `Uploaded Catalogue PDF: ${item.title}`, `${fileName} · v${item.versionNumber} · ${item.approvalStatus} · Access: ${item.accessLevel}`, {
      module: 'CATALOGUE',
      relatedId: item.id,
    });
    saveState(state);
    res.status(201).json({ catalogue: item, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/catalogues/:id', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (!canManageCatalogues(actor)) {
      res.status(403).json({ error: 'You do not have permission to edit catalogues.' });
      return;
    }
    const state = loadState();
    const cat = state.cataloguePdfs.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Catalogue PDF not found.' });
      return;
    }
    const b = req.body || {};
    let replacedBuffer: Buffer | undefined;
    let actionKind: 'REPLACED_FILE' | 'EDITED' | 'PUBLISHED' | 'UNPUBLISHED' = 'EDITED';
    if (b.pdfDataUrl) {
      const b64Part = String(b.pdfDataUrl).includes('base64,') ? String(b.pdfDataUrl).split('base64,')[1] : '';
      const buffer = Buffer.from(b64Part, 'base64');
      if (buffer.length < 8 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({ error: 'Invalid replacement PDF file.' });
        return;
      }
      if (buffer.length > 20 * 1024 * 1024) {
        res.status(400).json({ error: 'Catalogue PDF exceeds 20 MB maximum size.' });
        return;
      }
      const nextName = String(b.fileName || b.filename || cat.fileName || cat.filename || 'catalogue.pdf');
      const savedFile = saveCataloguePdfFile({
        catalogueId: cat.id,
        filename: nextName,
        mimeType: 'application/pdf',
        buffer,
        uploadedBy: actor.name,
      });
      cat.filename = nextName;
      cat.fileName = nextName;
      cat.fileUrl = `/api/catalogues/${cat.id}/file`;
      cat.fileSizeBytes = savedFile.sizeBytes;
      replacedBuffer = buffer;
      actionKind = 'REPLACED_FILE';
    }
    if (b.title !== undefined) cat.title = String(b.title).trim();
    if (b.description !== undefined) cat.description = String(b.description).trim();
    if (b.category !== undefined) cat.category = String(b.category).trim();
    if (b.brand !== undefined) cat.brand = String(b.brand).trim();
    if (b.coverImageUrl !== undefined) cat.coverImageUrl = String(b.coverImageUrl);
    if (b.displayOrder !== undefined) cat.displayOrder = Number(b.displayOrder);
    if (b.isActive !== undefined) cat.isActive = Boolean(b.isActive);
    if (b.isArchived !== undefined && isAdminRole(actor.role)) {
      const nextArchived = Boolean(b.isArchived);
      if (!nextArchived && cat.isArchived && b.isActive === undefined) {
        cat.isActive = true;
      }
      cat.isArchived = nextArchived;
    }
    if (b.accessLevel !== undefined && ['PUBLIC', 'LOGIN_REQUIRED', 'SELECTED_ROLES'].includes(b.accessLevel)) {
      cat.accessLevel = b.accessLevel;
    }
    if (b.allowedRoles !== undefined) cat.allowedRoles = Array.isArray(b.allowedRoles) ? b.allowedRoles : undefined;
    if (b.startDate !== undefined) cat.startDate = b.startDate ? String(b.startDate) : undefined;
    if (b.endDate !== undefined) cat.endDate = b.endDate ? String(b.endDate) : undefined;

    const canDirectPublish =
      isAdminRole(actor.role) ||
      Boolean(actor.designPermissions?.publishContent) ||
      (actor.role === 'BILLER' && actor.billerPermissions?.manageCatalogues !== false);
    if (b.submitForApproval === true) {
      cat.approvalStatus = 'PENDING_APPROVAL';
      cat.isPublished = false;
    } else if (b.isPublished !== undefined) {
      if (b.isPublished && !canDirectPublish) {
        cat.approvalStatus = 'PENDING_APPROVAL';
        cat.isPublished = false;
      } else {
        cat.isPublished = Boolean(b.isPublished);
        cat.approvalStatus = cat.isPublished ? 'PUBLISHED' : 'UNPUBLISHED';
        if (actionKind === 'EDITED') {
          actionKind = cat.isPublished ? 'PUBLISHED' : 'UNPUBLISHED';
        }
      }
    }
    cat.updatedAt = new Date().toISOString();
    saveCatalogueVersionSnapshot({
      catalogue: cat,
      action: actionKind,
      note: b.versionNote ? String(b.versionNote) : undefined,
      actorId: actor.id,
      actorName: actor.name,
      pdfBuffer: replacedBuffer,
      filename: cat.fileName || cat.filename,
    });
    if (cat.isPublished && cat.isActive) {
      pushNotif(state, {
        title: `Catalogue Updated: ${cat.title}`,
        message: `Product catalogue "${cat.title}" (v${cat.versionNumber}) has been published.`,
        hindiMessage: `प्रोडक्ट कैटलॉग "${cat.title}" (v${cat.versionNumber}) अपडेट व पब्लिश हुआ।`,
        type: 'SCHEME',
        targetRole: 'ALL',
        relatedId: cat.id,
      });
    }
    pushAudit(state, actor, 'CATALOGUE_PDF', `Updated Catalogue: ${cat.title}`, `v${cat.versionNumber} · Status: ${cat.approvalStatus} · Access: ${cat.accessLevel}`, {
      module: 'CATALOGUE',
      relatedId: cat.id,
    });
    saveState(state);
    res.json({ catalogue: cat, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/catalogues/:id/versions', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (!canManageCatalogues(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const versions = listCatalogueVersions(String(req.params.id));
    res.json({ versions });
  });

  app.post('/api/catalogues/:id/restore-version', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (!canManageCatalogues(actor)) {
      res.status(403).json({ error: 'You do not have permission to restore catalogue versions.' });
      return;
    }
    const state = loadState();
    const cat = state.cataloguePdfs.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Catalogue not found.' });
      return;
    }
    const versionId = String(req.body?.versionId || '').trim();
    const found = getCatalogueVersionSnapshot(cat.id, versionId);
    if (!found) {
      res.status(404).json({ error: 'Requested catalogue version not found.' });
      return;
    }
    const { snapshot, version, buffer } = found;
    if (buffer) {
      saveCataloguePdfFile({
        catalogueId: cat.id,
        filename: version.fileName,
        mimeType: 'application/pdf',
        buffer,
        uploadedBy: actor.name,
      });
      cat.fileName = version.fileName;
      cat.filename = version.fileName;
      cat.fileSizeBytes = buffer.length;
    }
    if (snapshot.title) cat.title = snapshot.title;
    cat.description = snapshot.description;
    cat.coverImageUrl = snapshot.coverImageUrl;
    cat.isActive = snapshot.isActive !== false;
    cat.isArchived = false;
    const canPublish = isAdminRole(actor.role) || Boolean(actor.designPermissions?.publishContent) || actor.role === 'BILLER';
    cat.isPublished = req.body?.publishNow !== undefined ? Boolean(req.body.publishNow) && canPublish : Boolean(snapshot.isPublished && canPublish);
    cat.approvalStatus = cat.isPublished ? 'PUBLISHED' : 'DRAFT';
    cat.updatedAt = new Date().toISOString();

    saveCatalogueVersionSnapshot({
      catalogue: cat,
      action: 'RESTORED',
      note: `Restored from v${version.versionNumber}`,
      actorId: actor.id,
      actorName: actor.name,
      pdfBuffer: buffer || undefined,
      filename: version.fileName,
    });
    pushAudit(state, actor, 'CATALOGUE_PDF', `Restored Catalogue ${cat.title}`, `Restored snapshot v${version.versionNumber} → v${cat.versionNumber}`, {
      module: 'CATALOGUE',
      relatedId: cat.id,
    });
    saveState(state);
    res.json({ catalogue: cat, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/catalogues/:id/review', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (!canManageCatalogues(actor)) {
      res.status(403).json({ error: 'You do not have permission to review catalogues.' });
      return;
    }
    const state = loadState();
    const cat = state.cataloguePdfs.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Catalogue PDF not found.' });
      return;
    }
    const action = String(req.body?.action || '').toUpperCase();
    const note = req.body?.note ? String(req.body.note).trim() : undefined;
    if (state.approvalRules?.blockSelfApproval !== false && cat.uploadedById === actor.id && actor.role !== 'SUPER_ADMIN' && action === 'APPROVE_PUBLISH') {
      res.status(403).json({ error: 'Self-approval blocked: Uploader cannot approve their own catalogue publication.' });
      return;
    }
    const now = new Date().toISOString();
    if (action === 'APPROVE_PUBLISH') {
      cat.approvalStatus = 'PUBLISHED';
      cat.isPublished = true;
      cat.isActive = true;
      cat.isArchived = false;
    } else if (action === 'REJECT') {
      cat.approvalStatus = 'REJECTED';
      cat.isPublished = false;
    } else if (action === 'UNPUBLISH') {
      cat.approvalStatus = 'UNPUBLISHED';
      cat.isPublished = false;
    } else {
      res.status(400).json({ error: 'Invalid review action.' });
      return;
    }
    cat.reviewedById = actor.id;
    cat.reviewedByName = actor.name;
    cat.reviewedAt = now;
    cat.reviewNote = note;
    cat.updatedAt = now;
    saveCatalogueVersionSnapshot({
      catalogue: cat,
      action: action === 'APPROVE_PUBLISH' ? 'PUBLISHED' : 'UNPUBLISHED',
      note: note || action,
      actorId: actor.id,
      actorName: actor.name,
    });
    pushAudit(state, actor, 'CATALOGUE_PDF', `Catalogue ${action}: ${cat.title}`, note || cat.approvalStatus, {
      module: 'CATALOGUE',
      relatedId: cat.id,
    });
    saveState(state);
    res.json({ catalogue: cat, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/catalogues/:id', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    if (!canManageCatalogues(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const state = loadState();
    const target = state.cataloguePdfs.find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Catalogue PDF not found.' });
      return;
    }
    // Never hard-delete catalogue records or version history: archive instead!
    const now = new Date().toISOString();
    target.isArchived = true;
    target.isActive = false;
    target.isPublished = false;
    target.approvalStatus = 'UNPUBLISHED';
    target.archivedAt = now;
    target.archivedBy = actor.name;
    target.updatedAt = now;
    saveCatalogueVersionSnapshot({
      catalogue: target,
      action: 'ARCHIVED',
      note: 'Archived without deleting version history',
      actorId: actor.id,
      actorName: actor.name,
    });
    pushAudit(state, actor, 'CATALOGUE_PDF', `Archived Catalogue: ${target.title}`, target.fileName || target.filename || target.id, {
      module: 'CATALOGUE',
      relatedId: target.id,
    });
    saveState(state);
    res.json({ archived: true, catalogue: target, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/catalogues/:id/file', (req: Request, res: Response) => {
    const state = loadState();
    const cat = state.cataloguePdfs.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Catalogue PDF not found.' });
      return;
    }
    const token = getTokenFromReq(req);
    const viewer = getSessionUser(token);
    const isManager = Boolean(
      viewer &&
        (isAdminRole(viewer.role) ||
          viewer.role === 'DESIGN_MANAGER' ||
          (viewer.role === 'BILLER' && viewer.billerPermissions?.manageCatalogues !== false))
    );
    const today = new Date().toISOString().slice(0, 10);

    if (!isManager) {
      if (cat.isArchived || !cat.isActive || !cat.isPublished || cat.approvalStatus !== 'PUBLISHED') {
        res.status(403).json({ error: 'This catalogue is not published.' });
        return;
      }
      if ((cat.startDate && cat.startDate > today) || (cat.endDate && cat.endDate < today)) {
        res.status(403).json({ error: 'This catalogue is outside its active validity dates.' });
        return;
      }
      if (cat.accessLevel === 'LOGIN_REQUIRED') {
        if (!viewer) {
          res.status(401).json({ error: 'Please login to download this catalogue.' });
          return;
        }
      } else if (cat.accessLevel === 'SELECTED_ROLES') {
        if (!viewer) {
          res.status(401).json({ error: 'Authentication required for role-restricted catalogue.' });
          return;
        }
        if (!cat.allowedRoles?.includes(viewer.role)) {
          res.status(403).json({ error: 'Your user role does not have permission to download this catalogue.' });
          return;
        }
      }
    }

    const pdfRec = getCataloguePdfRecord(cat.id);
    if (!pdfRec) {
      res.status(404).json({ error: 'Catalogue PDF file missing on disk.' });
      return;
    }

    if (req.query.download === '1' || req.query.preview !== '1') {
      cat.downloadCount = (cat.downloadCount || 0) + 1;
      saveState(state);
    }

    const disposition = req.query.preview === '1' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${pdfRec.filename.replace(/"/g, '')}"`);
    res.send(pdfRec.buffer);
  });

  // ============================================================================
  // 5. PHOTO ORDER SPLIT ITEM ENTRY (PACKER & BILLER - ZERO AI / ZERO OCR)
  // ============================================================================
  app.post('/api/orders/:id/photo-items', requireAuth, requireRoles('PACKER', 'BILLER', 'ADMIN'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (actor.role === 'PACKER' && !isPackerAuthorizedForOrder(actor, order)) {
      res.status(403).json({ error: 'You can only enter items for unassigned or assigned packing orders.' });
      return;
    }
    ensureOriginalOrderSnapshot(order);
    if (actor.role === 'PACKER' && !order.packerId) {
      order.packerId = actor.id;
      order.packerName = actor.name;
      order.packerEmployeeId = actor.employeeId;
    }
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const reason = req.body?.reason ? String(req.body.reason).trim() : undefined;

    if (actor.role === 'BILLER' && order.itemsEnteredByRole === 'PACKER' && !reason && req.body?.requireReasonOnEdit) {
      res.status(400).json({ error: 'Reason is required when editing Packer-entered item quantities.' });
      return;
    }

    const isPacker = actor.role === 'PACKER';
    const nextItems: OrderItem[] = [];
    for (const ri of rawItems) {
      const prod = state.products.find((p) => p.id === ri.productId);
      if (!prod) {
        res.status(400).json({ error: `Invalid product: ${ri.productId}` });
        return;
      }
      const cartons = Math.max(0, Number(ri.cartons || 0));
      const pieces = Math.max(0, Number(ri.pieces || 0));
      const qty = cartons > 0 || pieces > 0 ? cartons * (prod.casePack || 1) + pieces : Math.max(0, Number(ri.quantity || 0));
      const packedQty = ri.packedQuantity !== undefined ? Math.max(0, Number(ri.packedQuantity)) : qty;
      const shortQty = Math.max(0, Number(ri.shortQuantity || 0));
      const extraQty = Math.max(0, Number(ri.extraQuantity || 0));
      const damagedQty = Math.max(0, Number(ri.damagedQuantity || 0));
      nextItems.push({
        productId: prod.id,
        productName: prod.name,
        company: prod.company,
        unit: prod.unit,
        casePack: prod.casePack,
        cartons,
        pieces,
        originalCartons: cartons,
        originalPieces: pieces,
        originalQuantity: qty,
        quantity: qty,
        packedQuantity: packedQty,
        shortQuantity: shortQty,
        extraQuantity: extraQty,
        damagedQuantity: damagedQty,
        packedChecked: ri.packedChecked !== undefined ? Boolean(ri.packedChecked) : packedQty > 0,
        rate: 0,
        total: 0,
        packingNote: ri.packingNote ? String(ri.packingNote) : undefined,
      });
    }

    const now = new Date().toISOString();
    order.items = nextItems;
    order.itemsEnteredByRole = actor.role;
    order.itemsEnteredByName = actor.name;
    order.itemsEnteredAt = now;
    if (req.body?.packerRemarks !== undefined && isPacker) {
      order.packerRemarks = String(req.body.packerRemarks);
    }
    order.subtotal = 0;
    order.totalAmount = 0;
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'PHOTO_ITEMS_ENTERED',
        label: `${nextItems.length} item(s) manually entered from photo by ${actor.name} (${actor.role})`,
        timestamp: now,
        actorName: actor.name,
        note: reason || 'Manual entry from original handwritten order photo (no AI/OCR)',
      },
    ];

    state.packingActivityLogs.unshift({
      id: `plog-${Date.now()}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      workflowMode: order.workflowMode === 'DIRECT_SELF_PACKING' ? 'DIRECT_SELF_PACKING' : 'NORMAL',
      action: isPacker ? 'PACKER_PACK_SUBMIT' : 'POST_BILL_CORRECTION',
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      actorRole: actor.role,
      orderedTotalQty: nextItems.reduce((s, i) => s + i.quantity, 0),
      packedTotalQty: nextItems.reduce((s, i) => s + (i.packedQuantity ?? i.quantity), 0),
      shortTotalQty: nextItems.reduce((s, i) => s + (i.shortQuantity || 0), 0),
      totalPackages: order.totalNagCount || 0,
      details: `Photo Order Split Entry: ${nextItems.length} items${reason ? ` (${reason})` : ''}`,
      timestamp: now,
    });

    pushAudit(state, actor, 'ORDER_MODIFY', `Entered Photo Order Items: ${order.orderNumber}`, `${nextItems.length} products manually selected by ${actor.name} (${actor.role})`, {
      module: isPacker ? 'PACKING' : 'BILLING',
      relatedId: order.id,
      reason,
    });
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // 6. CENTRALIZED APPROVAL CENTRE & WORKFLOW RULES ENGINE
  // ============================================================================
  app.post('/api/approvals/central', requireAuth, (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const b = req.body || {};
    const requestType = String(b.requestType || 'SPECIAL_EXCEPTION') as CentralApprovalRequestType;
    const title = String(b.title || '').trim();
    const reason = String(b.reason || '').trim();
    if (!title || !reason) {
      res.status(400).json({ error: 'Title and Reason are required.' });
      return;
    }
    const state = loadState();
    const rule = state.approvalRules?.rules?.find((r) => r.requestType === requestType);
    const now = new Date().toISOString();
    const deadlineAt = rule?.deadlineHours
      ? new Date(Date.now() + rule.deadlineHours * 3600000).toISOString()
      : undefined;

    const record: GenericApprovalRequest = {
      id: `apreq-${Date.now()}`,
      requestType,
      category: requestType,
      title,
      summary: b.requestedSummary ? String(b.requestedSummary) : reason,
      entityType: b.entityType ? String(b.entityType) : requestType,
      entityId: b.relatedRecordId ? String(b.relatedRecordId) : title,
      relatedRecordId: b.relatedRecordId ? String(b.relatedRecordId) : undefined,
      relatedLabel: b.relatedLabel ? String(b.relatedLabel) : undefined,
      previousSummary: b.previousSummary ? String(b.previousSummary) : undefined,
      requestedSummary: b.requestedSummary ? String(b.requestedSummary) : undefined,
      proposedSummary: b.requestedSummary ? String(b.requestedSummary) : undefined,
      attachmentUrl: b.attachmentUrl ? String(b.attachmentUrl) : undefined,
      reason,
      priority: ['LOW', 'MEDIUM', 'NORMAL', 'HIGH', 'URGENT', 'CRITICAL'].includes(b.priority) ? b.priority : 'NORMAL',
      status: 'PENDING',
      assignedApproverRole: rule?.autoAssignToRole || 'ADMIN',
      requestedById: actor.id,
      requestedByName: actor.name,
      requestedByRole: actor.role,
      requestedAt: now,
      createdAt: now,
      deadlineAt,
      history: [{ timestamp: now, actorName: actor.name, action: 'CREATED', note: reason }],
    };
    state.genericApprovalRequests.unshift(record);
    pushNotif(state, {
      title: `Approval Request: ${record.title}`,
      message: `${actor.name} submitted ${record.requestType || record.category} (${record.priority})`,
      hindiMessage: `${actor.name} ने नया स्वीकृति अनुरोध (${record.title}) भेजा है।`,
      type: 'ORDER',
      targetRole: record.assignedApproverRole === 'BILLER' ? 'BILLER' : 'ADMIN',
      relatedId: record.id,
    });
    pushAudit(state, actor, 'ADMIN_APPROVAL', `Created Approval Request ${record.id}`, `${record.requestType || record.category}: ${record.title}`, {
      module: 'APPROVALS',
      relatedId: record.id,
    });
    saveState(state);
    res.status(201).json({ approvalRequest: record, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/approvals/central/:id/action', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const rec = state.genericApprovalRequests.find((r) => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Approval request not found.' });
      return;
    }
    const action = String(req.body?.action || '').toUpperCase();
    const remark = String(req.body?.remark || req.body?.remarks || '').trim();
    if (
      state.approvalRules?.blockSelfApproval !== false &&
      rec.requestedById === actor.id &&
      actor.role !== 'SUPER_ADMIN' &&
      ['APPROVE', 'REJECT'].includes(action)
    ) {
      res.status(403).json({ error: 'Self-approval policy: Users cannot approve or reject their own requests.' });
      return;
    }
    const now = new Date().toISOString();
    if (action === 'APPROVE') {
      rec.status = 'APPROVED';
      rec.reviewedById = actor.id;
      rec.reviewedByName = actor.name;
      rec.reviewedAt = now;
      if (remark) {
        rec.internalRemark = remark;
        rec.reviewNote = remark;
      }
    } else if (action === 'REJECT') {
      if (!remark) {
        res.status(400).json({ error: 'Rejection reason is required.' });
        return;
      }
      rec.status = 'REJECTED';
      rec.reviewedById = actor.id;
      rec.reviewedByName = actor.name;
      rec.reviewedAt = now;
      rec.internalRemark = remark;
      rec.reviewNote = remark;
    } else if (action === 'REQUEST_CORRECTION') {
      if (!remark) {
        res.status(400).json({ error: 'Correction instruction is required.' });
        return;
      }
      rec.status = 'CORRECTION_REQUESTED';
      rec.internalRemark = remark;
      rec.reviewNote = remark;
    } else if (action === 'ASSIGN_APPROVER') {
      const targetUser = state.users.find((u) => u.id === req.body?.approverId);
      rec.assignedApproverId = targetUser?.id;
      rec.assignedApproverName = targetUser?.name || String(req.body?.approverName || 'Admin');
    } else if (action === 'ADD_REMARK') {
      if (!remark) {
        res.status(400).json({ error: 'Remark text is required.' });
        return;
      }
      rec.internalRemark = remark;
    } else {
      res.status(400).json({ error: 'Invalid approval action.' });
      return;
    }

    rec.history = [
      ...(rec.history || []),
      { timestamp: now, actorName: actor.name, action, note: remark },
    ];
    pushAudit(state, actor, 'ADMIN_APPROVAL', `Approval ${action}: ${rec.title}`, remark || rec.status, {
      module: 'APPROVALS',
      relatedId: rec.id,
    });
    saveState(state);
    res.json({ approvalRequest: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/admin/approval-rules', requireAuth, requireRoles('ADMIN'), (req: Request & { authUser?: StoredUser }, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    state.approvalRules = {
      ...state.approvalRules,
      blockSelfApproval: b.blockSelfApproval !== undefined ? Boolean(b.blockSelfApproval) : state.approvalRules.blockSelfApproval,
      defaultEscalationHours: Number(b.defaultEscalationHours || state.approvalRules.defaultEscalationHours || 24),
      rules: Array.isArray(b.rules) ? b.rules : state.approvalRules.rules,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };
    pushAudit(state, actor, 'PERMISSION_UPDATE', 'Updated Central Approval Workflow Rules', `SelfApprovalBlocked=${state.approvalRules.blockSelfApproval} · Rules=${state.approvalRules.rules?.length || 0}`, {
      module: 'APPROVALS',
    });
    saveState(state);
    res.json({ approvalRules: state.approvalRules, bootstrap: buildBootstrapForUser(state, actor) });
  });
}
