import crypto from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import {
  loadState,
  saveState,
  buildBootstrapForUser,
  buildEmployeeLiveLocations,
  saveEncryptedKycDoc,
  listKycDocSummariesForRetailer,
  getDecryptedKycDoc,
  updateKycDocReviewStatus,
  recordEmployeeActivity,
  createPasswordResetToken,
  revokeAllUserSessions,
  clearLoginAttempts,
  sanitizeRetailerForViewer,
  type DbState,
} from './db.ts';
import { hashPassword, type StoredUser } from './seedData.ts';
import { isAdminRole } from './rbac.ts';
import {
  sendShopkeeperWelcomeEmail,
  sendShopkeeperResetEmail,
  resolvePublicPortalUrl,
} from './emailService.ts';
import type {
  UserRole,
  AuditLogEntry,
  AppNotification,
  BillerPermissionKey,
  Retailer,
  KycDocType,
  KycDocumentSummary,
  WelcomeEmailLog,
  PasswordResetRequestRecord,
  PasswordResetLog,
  EmployeeActivityType,
} from '../src/types/index.ts';

type AuthedRequest = Request & { authUser?: StoredUser };

export interface KycAndTrackingRouteContext {
  requireAuth: (req: AuthedRequest, res: Response, next: NextFunction) => void;
  requireRoles: (...roles: UserRole[]) => (req: AuthedRequest, res: Response, next: NextFunction) => void;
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
  emitRealtimeEvent: (eventName: string, payload: Record<string, unknown>) => void;
}

const VALID_DOC_TYPES: KycDocType[] = [
  'SHOP_PHOTO',
  'OWNER_PHOTO',
  'AADHAAR_FRONT',
  'AADHAAR_BACK',
  'PAN_CARD',
  'GST_CERTIFICATE',
];

const MAX_KYC_BYTES = 5 * 1024 * 1024; // 5 MB

export function parseAndValidateKycFileDataUrl(
  rawDataUrl: unknown,
  originalName?: string,
  allowPdf = true
): { mimeType: string; buffer: Buffer; originalName: string } | { error: string } {
  const str = String(rawDataUrl || '').trim();
  const match = str.match(
    /^data:(image\/(?:png|jpeg|jpg|webp)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/i
  );
  if (!match) {
    return {
      error: allowPdf
        ? 'केवल PNG, JPG, WEBP इमेज या PDF दस्तावेज ही अपलोड किए जा सकते हैं।'
        : 'केवल PNG, JPG या WEBP इमेज ही अपलोड की जा सकती है।',
    };
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  if (!allowPdf && mimeType === 'application/pdf') {
    return { error: 'इस दस्तावेज़ के लिए केवल PNG/JPG/WEBP इमेज मान्य है।' };
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer.length || buffer.length > MAX_KYC_BYTES) {
    return { error: 'दस्तावेज का आकार अधिकतम 5 MB होना चाहिए।' };
  }
  const ext =
    mimeType === 'application/pdf'
      ? 'pdf'
      : mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/webp'
      ? 'webp'
      : 'jpg';
  const cleanBase = String(originalName || 'kyc-document')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
  return {
    mimeType,
    buffer,
    originalName: cleanBase.includes('.') ? cleanBase : `${cleanBase}.${ext}`,
  };
}

export async function issueAndSendShopkeeperWelcomeEmail(params: {
  state: DbState;
  retailer: Retailer;
  retUser: StoredUser;
  actor: { id?: string; employeeId?: string; name: string; role: UserRole };
  originHeader?: string;
  isResend?: boolean;
  pushAudit: KycAndTrackingRouteContext['pushAudit'];
}): Promise<WelcomeEmailLog> {
  const { state, retailer, retUser, actor, originHeader, isResend, pushAudit } = params;
  const toEmail = (retailer.email || retUser.email || '').trim();
  const loginId = retUser.username || retailer.loginId || `ret_${retailer.phone.slice(-6)}`;
  const portalBaseUrl = resolvePublicPortalUrl(originHeader);
  const { token: setupToken } = createPasswordResetToken(
    retUser.id,
    toEmail || undefined,
    actor.name
  );

  const sendResult = await sendShopkeeperWelcomeEmail({
    toEmail,
    ownerName: retailer.ownerName,
    shopName: retailer.shopName,
    loginId,
    portalBaseUrl,
    setupToken,
  });

  const nowIso = new Date().toISOString();
  const logEntry: WelcomeEmailLog = {
    id: `wemail-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    retailerId: retailer.id,
    retailerName: retailer.shopName,
    ownerName: retailer.ownerName,
    toEmail: toEmail || 'MISSING_EMAIL',
    loginId,
    subject: 'Welcome to Monika Industries – Your Shopkeeper Portal Account is Approved',
    status: sendResult.status,
    isResend: Boolean(isResend),
    triggeredById: actor.id || 'system',
    triggeredByName: actor.name,
    triggeredByRole: actor.role,
    errorReason: sendResult.errorReason,
    messageId: sendResult.messageId,
    timestamp: nowIso,
  };

  if (!Array.isArray(state.welcomeEmailLogs)) state.welcomeEmailLogs = [];
  state.welcomeEmailLogs.unshift(logEntry);
  if (state.welcomeEmailLogs.length > 500) {
    state.welcomeEmailLogs = state.welcomeEmailLogs.slice(0, 500);
  }

  retailer.welcomeEmailStatus = sendResult.status;
  if (sendResult.status === 'SENT') {
    retailer.welcomeEmailSentAt = nowIso;
  }

  pushAudit(
    state,
    actor,
    'WELCOME_EMAIL',
    `${isResend ? 'Resend' : 'Auto'} Welcome Email: ${retailer.shopName}`,
    `To: ${logEntry.toEmail} | Login ID: ${loginId} | Status: ${sendResult.status}${
      sendResult.errorReason ? ` (${sendResult.errorReason})` : ''
    }`,
    { shopkeeperName: retailer.shopName, status: sendResult.status }
  );

  return logEntry;
}

function canBillerAccessLiveTracking(state: DbState, user: StoredUser, hasBillerWorkPerm: KycAndTrackingRouteContext['hasBillerWorkPerm']): boolean {
  if (isAdminRole(user.role)) return true;
  if (user.role !== 'BILLER') return false;
  const perms = state.companySettings.rolePermissions;
  if (perms?.billerCanViewLiveTracking === false) return false;
  return hasBillerWorkPerm(user, 'viewLiveTracking').allowed;
}

function canBillerVerifyKyc(state: DbState, user: StoredUser, hasBillerWorkPerm: KycAndTrackingRouteContext['hasBillerWorkPerm']): boolean {
  if (isAdminRole(user.role)) return true;
  if (user.role !== 'BILLER') return false;
  const perms = state.companySettings.rolePermissions;
  if (perms?.billerCanVerifyKyc === false && perms?.billerCanApproveRetailers === false) return false;
  return hasBillerWorkPerm(user, 'manageRetailerApprovals').allowed || Boolean(perms?.billerCanApproveRetailers);
}

function canBillerResetPasswords(state: DbState, user: StoredUser, hasBillerWorkPerm: KycAndTrackingRouteContext['hasBillerWorkPerm']): boolean {
  if (isAdminRole(user.role)) return true;
  if (user.role !== 'BILLER') return false;
  const perms = state.companySettings.rolePermissions;
  if (perms?.billerCanResetShopkeeperPasswords === false || perms?.billerCanManagePasswords === false) {
    return false;
  }
  return hasBillerWorkPerm(user, 'resetShopkeeperPasswords').allowed;
}

const SALESMAN_ACTIVITY_TYPES = new Set<string>([
  'DUTY_STARTED',
  'ON_THE_WAY',
  'REACHED_SHOP',
  'SHOP_VISIT_STARTED',
  'ORDER_CREATED',
  'ORDER_SUBMITTED',
  'PAYMENT_COLLECTED',
  'OUTSTANDING_COLLECTION',
  'SHOP_CLOSED',
  'CUSTOMER_NOT_AVAILABLE',
  'VISIT_COMPLETED',
  'BREAK_STARTED',
  'DUTY_COMPLETED',
]);

const DELIVERY_ACTIVITY_TYPES = new Set<string>([
  'DUTY_STARTED',
  'ORDER_ASSIGNED',
  'DELIVERY_STARTED',
  'OUT_FOR_DELIVERY',
  'REACHED_SHOP',
  'OTP_VERIFICATION_PENDING',
  'DELIVERY_COMPLETED',
  'DELIVERY_FAILED',
  'SHOP_CLOSED',
  'CUSTOMER_NOT_AVAILABLE',
  'PAYMENT_COLLECTED',
  'CASH_ONLINE_COLLECTION',
  'RETURN_TO_WAREHOUSE',
  'DUTY_COMPLETED',
]);

export function registerKycAndTrackingRoutes(app: Express, deps: KycAndTrackingRouteContext): void {
  const { requireAuth, requireRoles, pushAudit, pushNotif, hasBillerWorkPerm, emitRealtimeEvent } = deps;

  // =========================================================================
  // 1. ENCRYPTED KYC DOCUMENT VIEW / DOWNLOAD (STRICT RBAC + AES-256-GCM)
  // =========================================================================
  app.get('/api/kyc/documents/:docId', requireAuth, (req: AuthedRequest, res: Response) => {
    const viewer = req.authUser!;
    const state = loadState();
    const doc = getDecryptedKycDoc(req.params.docId);
    if (!doc) {
      res.status(404).json({ error: 'KYC document not found.' });
      return;
    }

    const isOwner = viewer.role === 'RETAILER' && viewer.retailerId === doc.retailerId;
    const isPermittedBiller =
      canBillerVerifyKyc(state, viewer, hasBillerWorkPerm) ||
      canBillerResetPasswords(state, viewer, hasBillerWorkPerm);

    if (!isAdminRole(viewer.role) && !isOwner && !isPermittedBiller) {
      res.status(403).json({ error: 'Access denied: Unauthorized to view encrypted KYC documents.' });
      return;
    }

    const asDownload = req.query.download === '1' || req.query.download === 'true';
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader(
      'Content-Disposition',
      `${asDownload ? 'attachment' : 'inline'}; filename="${doc.originalName.replace(/"/g, '')}"`
    );
    res.send(doc.buffer);
  });

  // Upload/replace KYC document for authenticated Shopkeeper, Admin, or permitted Biller
  app.post('/api/retailers/:id/kyc-documents', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const isOwner = actor.role === 'RETAILER' && actor.retailerId === ret.id;
    const isPermittedBiller = canBillerVerifyKyc(state, actor, hasBillerWorkPerm);
    if (!isAdminRole(actor.role) && !isOwner && !isPermittedBiller) {
      res.status(403).json({ error: 'Unauthorized to upload KYC documents for this shopkeeper.' });
      return;
    }

    const docType = String(req.body?.docType || '').trim() as KycDocType;
    if (!VALID_DOC_TYPES.includes(docType)) {
      res.status(400).json({ error: 'अमान्य KYC दस्तावेज प्रकार।' });
      return;
    }
    const parsed = parseAndValidateKycFileDataUrl(
      req.body?.dataUrl,
      req.body?.originalName,
      docType === 'GST_CERTIFICATE' || docType === 'AADHAAR_FRONT' || docType === 'AADHAAR_BACK' || docType === 'PAN_CARD'
    );
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const summary = saveEncryptedKycDoc({
      retailerId: ret.id,
      docType,
      originalName: parsed.originalName,
      mimeType: parsed.mimeType,
      buffer: parsed.buffer,
    });
    ret.kycDocuments = listKycDocSummariesForRetailer(ret.id);
    if (ret.kycStatus === 'INCOMPLETE_DOCUMENTS' || ret.kycStatus === 'REJECTED') {
      ret.kycStatus = 'PENDING_KYC';
      ret.applicationStatus = 'PENDING';
    }
    if (!Array.isArray(ret.kycHistory)) ret.kycHistory = [];
    ret.kycHistory.unshift({
      id: `kych-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      action: isOwner ? 'REUPLOADED' : 'DOC_UPLOADED',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      remarks: `${docType} uploaded & AES-256 encrypted`,
      timestamp: new Date().toISOString(),
    });

    pushAudit(state, actor, 'KYC_VERIFICATION', `KYC Document Uploaded: ${ret.shopName}`, `${docType} encrypted and stored.`, {
      shopkeeperName: ret.shopName,
    });
    saveState(state);
    res.json({
      success: true,
      document: summary,
      retailer: sanitizeRetailerForViewer(ret, actor.role, undefined, actor),
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  // Public self-service reupload when Shopkeeper application is marked INCOMPLETE_DOCUMENTS
  app.post('/api/public/kyc-reupload', (req: Request, res: Response) => {
    const body = req.body || {};
    const phone = String(body.phone || '').replace(/\D/g, '').slice(-10);
    const retailerCode = String(body.retailerCode || '').trim().toUpperCase();
    if (phone.length < 10 || !retailerCode) {
      res.status(400).json({ error: '10-अंकीय मोबाइल नंबर और Application Code (e.g. MI-RET-...) अनिवार्य है।' });
      return;
    }
    const state = loadState();
    const ret = state.retailers.find(
      (r) =>
        r.phone.replace(/\D/g, '').slice(-10) === phone &&
        (r.retailerCode || '').toUpperCase() === retailerCode
    );
    if (!ret) {
      res.status(404).json({ error: 'दिए गए मोबाइल नंबर और Application Code से कोई दुकानदार आवेदन नहीं मिला।' });
      return;
    }
    if (ret.kycStatus !== 'INCOMPLETE_DOCUMENTS' && ret.applicationStatus !== 'MORE_INFO_REQUIRED') {
      res.status(400).json({ error: 'इस आवेदन में वर्तमान में अतिरिक्त दस्तावेज अपलोड की आवश्यकता नहीं है।' });
      return;
    }
    const docsInput = Array.isArray(body.documents) ? body.documents : [];
    if (docsInput.length === 0) {
      res.status(400).json({ error: 'कम से कम 1 KYC दस्तावेज चुनें।' });
      return;
    }

    const uploadedTypes: KycDocType[] = [];
    for (const item of docsInput) {
      const docType = String(item?.docType || '').trim() as KycDocType;
      if (!VALID_DOC_TYPES.includes(docType)) continue;
      const parsed = parseAndValidateKycFileDataUrl(item?.dataUrl, item?.originalName, docType !== 'SHOP_PHOTO' && docType !== 'OWNER_PHOTO');
      if ('error' in parsed) {
        res.status(400).json({ error: `${docType}: ${parsed.error}` });
        return;
      }
      saveEncryptedKycDoc({
        retailerId: ret.id,
        docType,
        originalName: parsed.originalName,
        mimeType: parsed.mimeType,
        buffer: parsed.buffer,
      });
      uploadedTypes.push(docType);
    }

    const nowIso = new Date().toISOString();
    ret.kycDocuments = listKycDocSummariesForRetailer(ret.id);
    ret.kycStatus = 'UNDER_VERIFICATION';
    ret.applicationStatus = 'UNDER_REVIEW';
    ret.missingDocumentsRequested = [];
    if (!Array.isArray(ret.kycHistory)) ret.kycHistory = [];
    ret.kycHistory.unshift({
      id: `kych-${Date.now()}`,
      action: 'REUPLOADED',
      actorId: 'public-self',
      actorName: ret.ownerName,
      actorRole: 'PUBLIC',
      remarks: `Shopkeeper re-uploaded: ${uploadedTypes.join(', ')}`,
      timestamp: nowIso,
    });
    pushNotif(state, {
      title: `KYC Re-uploaded: ${ret.shopName}`,
      message: `${ret.shopName} uploaded requested KYC documents (${uploadedTypes.join(', ')}).`,
      hindiMessage: `${ret.shopName} ने मांगे गए KYC दस्तावेज पुनः अपलोड किए हैं।`,
      type: 'ORDER',
      targetRole: 'ADMIN',
      relatedId: ret.id,
    });
    pushNotif(state, {
      title: `KYC Re-uploaded: ${ret.shopName}`,
      message: `${ret.shopName} uploaded requested KYC documents (${uploadedTypes.join(', ')}).`,
      hindiMessage: `${ret.shopName} ने मांगे गए KYC दस्तावेज पुनः अपलोड किए हैं।`,
      type: 'ORDER',
      targetRole: 'BILLER',
      relatedId: ret.id,
    });
    saveState(state);
    res.json({ success: true, uploadedTypes, kycStatus: ret.kycStatus });
  });

  // =========================================================================
  // 2. SHOPKEEPER KYC VERIFICATION WORKFLOW + AUTO WELCOME EMAIL
  // =========================================================================
  app.post('/api/retailers/:id/kyc-verify', requireAuth, requireRoles('ADMIN', 'BILLER'), async (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (!canBillerVerifyKyc(state, actor, hasBillerWorkPerm)) {
      res.status(403).json({ error: 'आपको Shopkeeper KYC सत्यापन/स्वीकृति की अनुमति नहीं है।' });
      return;
    }

    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }

    const {
      decision,
      remarks,
      missingDocs,
      villageId,
      approvedCreditLimit,
      loginId,
      assignedBeatId,
      assignedSalesmanId,
    } = req.body || {};

    const cleanDecision = String(decision || '').trim().toUpperCase();
    if (!['UNDER_VERIFICATION', 'APPROVE', 'REJECT', 'REQUEST_MISSING_DOCS'].includes(cleanDecision)) {
      res.status(400).json({ error: 'Invalid KYC decision. Use UNDER_VERIFICATION, APPROVE, REJECT, or REQUEST_MISSING_DOCS.' });
      return;
    }

    const cleanRemarks = String(remarks || '').trim();
    const nowIso = new Date().toISOString();
    if (!Array.isArray(ret.kycHistory)) ret.kycHistory = [];
    if (!Array.isArray(ret.approvalHistory)) ret.approvalHistory = [];

    // Village verification/update if specified
    if (villageId && String(villageId).trim() !== ret.villageId) {
      const nextVillage = state.villages.find((v) => v.id === String(villageId).trim() && v.isActive !== false);
      if (!nextVillage) {
        res.status(400).json({ error: 'Selected Village Master record not found or inactive.' });
        return;
      }
      const prevVil = ret.village;
      ret.villageId = nextVillage.id;
      ret.village = nextVillage.name;
      if (nextVillage.district) ret.district = nextVillage.district;
      if (nextVillage.tehsil) ret.tehsil = nextVillage.tehsil;
      if (nextVillage.pincode && !ret.pincode) ret.pincode = nextVillage.pincode;
      if (!nextVillage.assignedShopIds.includes(ret.id)) nextVillage.assignedShopIds.push(ret.id);
      ret.approvalHistory.unshift({
        id: `ah-${Date.now()}-vil`,
        action: 'VILLAGE_UPDATED',
        villageId: nextVillage.id,
        villageName: nextVillage.name,
        note: `Village verified during KYC review: ${prevVil || '-'} → ${nextVillage.name}`,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        timestamp: nowIso,
      });
    }

    if (cleanDecision === 'UNDER_VERIFICATION') {
      ret.kycStatus = 'UNDER_VERIFICATION';
      ret.applicationStatus = 'UNDER_REVIEW';
      ret.reviewNote = cleanRemarks || ret.reviewNote;
      ret.kycHistory.unshift({
        id: `kych-${Date.now()}`,
        action: 'UNDER_VERIFICATION',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        remarks: cleanRemarks || 'KYC documents placed under verification.',
        timestamp: nowIso,
      });
      pushAudit(state, actor, 'KYC_VERIFICATION', `KYC Under Verification: ${ret.shopName}`, cleanRemarks || 'Moved to Under Verification', {
        shopkeeperName: ret.shopName,
        village: ret.village,
      });
      saveState(state);
      res.json({ success: true, retailer: sanitizeRetailerForViewer(ret, actor.role, undefined, actor), bootstrap: buildBootstrapForUser(state, actor) });
      return;
    }

    if (cleanDecision === 'REJECT') {
      if (!cleanRemarks) {
        res.status(400).json({ error: 'KYC अस्वीकृत (Reject) करने के लिए स्पष्ट कारण अनिवार्य है।' });
        return;
      }
      ret.kycStatus = 'REJECTED';
      ret.applicationStatus = 'REJECTED';
      ret.status = 'BLOCKED';
      ret.kycRejectionReason = cleanRemarks;
      ret.reviewNote = cleanRemarks;
      updateKycDocReviewStatus(ret.id, 'ALL', 'REJECTED', actor.id, actor.name, cleanRemarks);
      ret.kycDocuments = listKycDocSummariesForRetailer(ret.id);
      ret.kycHistory.unshift({
        id: `kych-${Date.now()}`,
        action: 'REJECTED',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        remarks: cleanRemarks,
        timestamp: nowIso,
      });
      ret.approvalHistory.unshift({
        id: `ah-${Date.now()}-rej`,
        action: 'REJECTED',
        villageId: ret.villageId,
        villageName: ret.village,
        note: cleanRemarks,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        timestamp: nowIso,
      });
      const existingUser = state.users.find((u) => u.retailerId === ret.id);
      if (existingUser) {
        existingUser.status = 'INACTIVE';
        existingUser.isDisabled = true;
        revokeAllUserSessions(existingUser.id);
      }
      pushAudit(state, actor, 'KYC_VERIFICATION', `KYC Rejected: ${ret.shopName}`, cleanRemarks, {
        shopkeeperName: ret.shopName,
        village: ret.village,
      });
      saveState(state);
      res.json({ success: true, retailer: sanitizeRetailerForViewer(ret, actor.role, undefined, actor), bootstrap: buildBootstrapForUser(state, actor) });
      return;
    }

    if (cleanDecision === 'REQUEST_MISSING_DOCS') {
      const requestedDocs = Array.isArray(missingDocs)
        ? (missingDocs.filter((d) => VALID_DOC_TYPES.includes(d)) as KycDocType[])
        : [];
      if (!cleanRemarks && requestedDocs.length === 0) {
        res.status(400).json({ error: 'कृपया कम से कम एक आवश्यक दस्तावेज़ या स्पष्ट टिप्पणी दर्ज करें।' });
        return;
      }
      ret.kycStatus = 'INCOMPLETE_DOCUMENTS';
      ret.applicationStatus = 'MORE_INFO_REQUIRED';
      ret.missingDocumentsRequested = requestedDocs;
      ret.reviewNote = cleanRemarks || `Missing documents requested: ${requestedDocs.join(', ')}`;
      for (const dt of requestedDocs) {
        updateKycDocReviewStatus(ret.id, dt, 'RESUBMIT_REQUIRED', actor.id, actor.name, ret.reviewNote);
      }
      ret.kycDocuments = listKycDocSummariesForRetailer(ret.id);
      ret.kycHistory.unshift({
        id: `kych-${Date.now()}`,
        action: 'REQUEST_MISSING_DOCS',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        remarks: ret.reviewNote,
        missingDocs: requestedDocs,
        timestamp: nowIso,
      });
      ret.approvalHistory.unshift({
        id: `ah-${Date.now()}-info`,
        action: 'MORE_INFO_REQUIRED',
        villageId: ret.villageId,
        villageName: ret.village,
        note: ret.reviewNote,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        timestamp: nowIso,
      });
      pushAudit(state, actor, 'KYC_VERIFICATION', `Missing KYC Requested: ${ret.shopName}`, ret.reviewNote, {
        shopkeeperName: ret.shopName,
        village: ret.village,
      });
      saveState(state);
      res.json({ success: true, retailer: sanitizeRetailerForViewer(ret, actor.role, undefined, actor), bootstrap: buildBootstrapForUser(state, actor) });
      return;
    }

    // APPROVE flow
    const wasAlreadyApproved = ret.status === 'APPROVED' && ret.kycStatus === 'APPROVED';
    const generatedLoginId = (loginId || ret.loginId || `ret_${ret.phone.slice(-6)}`).trim().toLowerCase();
    if (
      state.users.some(
        (u) => u.username?.toLowerCase() === generatedLoginId && u.retailerId !== ret.id
      )
    ) {
      res.status(409).json({ error: 'Login ID already in use. Choose another Login ID.' });
      return;
    }

    const finalCredit = isAdminRole(actor.role)
      ? Number(approvedCreditLimit ?? ret.requestedCreditLimit ?? ret.creditLimit ?? 50000)
      : Number(ret.creditLimit || 30000);
    if (assignedBeatId !== undefined) ret.beatId = String(assignedBeatId);
    if (assignedSalesmanId) ret.assignedSalesmanId = String(assignedSalesmanId);

    ret.kycStatus = 'APPROVED';
    ret.applicationStatus = 'APPROVED';
    ret.status = 'APPROVED';
    ret.missingDocumentsRequested = [];
    ret.kycRejectionReason = undefined;
    ret.creditLimit = finalCredit;
    ret.loginId = generatedLoginId;
    ret.mustChangePassword = true;
    ret.reviewNote = cleanRemarks || ret.reviewNote || 'KYC documents & Village verified and approved.';
    ret.retailerCode = ret.retailerCode || `MI-RET-${String(state.retailers.indexOf(ret) + 1).padStart(4, '0')}`;

    updateKycDocReviewStatus(ret.id, 'ALL', 'VERIFIED', actor.id, actor.name, cleanRemarks || 'KYC Verified');
    ret.kycDocuments = listKycDocSummariesForRetailer(ret.id);

    ret.kycHistory.unshift({
      id: `kych-${Date.now()}-ok`,
      action: 'APPROVED',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      remarks: cleanRemarks || 'All KYC documents verified and approved.',
      timestamp: nowIso,
    });
    ret.approvalHistory.unshift({
      id: `ah-${Date.now()}-ok`,
      action: 'APPROVED',
      villageId: ret.villageId,
      villageName: ret.village,
      note: cleanRemarks || `KYC & Shopkeeper Account Approved (Village: ${ret.village})`,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: nowIso,
    });

    // Random initial salted scrypt hash (never stored plaintext; user completes setup via one-time email link or Admin-issued reset)
    const initialSecret = crypto.randomBytes(12).toString('base64url');
    let retUser = state.users.find((u) => u.retailerId === ret.id || u.phone === ret.phone);
    if (retUser) {
      retUser.username = generatedLoginId;
      retUser.email = ret.email || retUser.email;
      retUser.status = 'ACTIVE';
      retUser.isDisabled = false;
      retUser.retailerId = ret.id;
      if (!wasAlreadyApproved) {
        retUser.passwordHash = hashPassword(initialSecret);
        retUser.mustChangePassword = true;
      }
    } else {
      retUser = {
        id: `u-ret-${Date.now()}`,
        name: `${ret.ownerName} (${ret.shopName})`,
        phone: ret.phone,
        email: ret.email,
        username: generatedLoginId,
        passwordHash: hashPassword(initialSecret),
        role: 'RETAILER',
        retailerId: ret.id,
        mustChangePassword: true,
        status: 'ACTIVE',
      };
      state.users.push(retUser);
    }

    let welcomeEmailLog: WelcomeEmailLog | undefined;
    const alreadySentOnce = (state.welcomeEmailLogs || []).some(
      (l) => l.retailerId === ret.id && !l.isResend && (l.status === 'SENT' || l.status === 'PENDING')
    );
    if (!wasAlreadyApproved || !alreadySentOnce) {
      welcomeEmailLog = await issueAndSendShopkeeperWelcomeEmail({
        state,
        retailer: ret,
        retUser,
        actor,
        originHeader: req.headers.origin as string | undefined,
        isResend: false,
        pushAudit,
      });
    }

    pushNotif(state, {
      title: 'Welcome to Monika Industries Portal!',
      message: `${ret.shopName} KYC approved (${ret.village}). Login ID: ${generatedLoginId}`,
      hindiMessage: `बधाई हो! ${ret.shopName} का KYC व खाता स्वीकृत हो गया है। Login ID: ${generatedLoginId}`,
      type: 'ORDER',
      targetRole: 'RETAILER',
      targetUserId: retUser.id,
      relatedId: ret.id,
    });

    pushAudit(state, actor, 'KYC_VERIFICATION', `KYC Approved: ${ret.shopName}`, `Login ID: ${generatedLoginId} | Village: ${ret.village}`, {
      shopkeeperName: ret.shopName,
      village: ret.village,
    });

    saveState(state);
    res.json({
      success: true,
      loginId: generatedLoginId,
      welcomeEmailLog,
      retailer: sanitizeRetailerForViewer(ret, actor.role, undefined, actor),
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  // Resend Welcome Email explicitly
  app.post('/api/retailers/:id/resend-welcome-email', requireAuth, requireRoles('ADMIN', 'BILLER'), async (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (!canBillerVerifyKyc(state, actor, hasBillerWorkPerm) && !canBillerResetPasswords(state, actor, hasBillerWorkPerm)) {
      res.status(403).json({ error: 'Permission denied to resend welcome email.' });
      return;
    }
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    if (ret.status !== 'APPROVED') {
      res.status(400).json({ error: 'केवल स्वीकृत (Approved) दुकानदारों को ही वेलकम ईमेल भेजा जा सकता है।' });
      return;
    }
    const retUser = state.users.find((u) => u.retailerId === ret.id || u.phone === ret.phone);
    if (!retUser) {
      res.status(404).json({ error: 'Shopkeeper login user record not found.' });
      return;
    }
    const logEntry = await issueAndSendShopkeeperWelcomeEmail({
      state,
      retailer: ret,
      retUser,
      actor,
      originHeader: req.headers.origin as string | undefined,
      isResend: true,
      pushAudit,
    });
    saveState(state);
    res.json({
      success: true,
      welcomeEmailLog: logEntry,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  // =========================================================================
  // 3. SHOPKEEPER LOGIN ID & PASSWORD MANAGEMENT + ACCOUNT CONTROL
  // =========================================================================
  app.get('/api/admin/shopkeeper-accounts', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const viewer = req.authUser!;
    const state = loadState();
    if (!canBillerResetPasswords(state, viewer, hasBillerWorkPerm) && !canBillerVerifyKyc(state, viewer, hasBillerWorkPerm)) {
      res.status(403).json({ error: 'Shopkeeper account management permission denied.' });
      return;
    }

    const accounts = state.retailers.map((r) => {
      const u = state.users.find((usr) => usr.retailerId === r.id || usr.phone === r.phone);
      return {
        ...sanitizeRetailerForViewer(r, viewer.role, undefined, viewer),
        loginId: u?.username || r.loginId,
        userId: u?.id,
        accountDisabled: Boolean(u?.isDisabled || u?.status === 'INACTIVE' || r.status === 'BLOCKED' || r.fullLoginLocked),
        lastLoginAt: r.lastLoginAt || u?.lastLoginAt,
        lastPasswordResetAt: r.lastPasswordResetAt || u?.lastPasswordResetAt || u?.passwordLastChangedAt,
        mustChangePassword: Boolean(u?.mustChangePassword ?? r.mustChangePassword),
      };
    });

    res.json({
      accounts,
      welcomeEmailLogs: state.welcomeEmailLogs || [],
      passwordResetRequests: state.passwordResetRequests || [],
      passwordResetLogs: state.passwordResetLogs || [],
    });
  });

  app.post('/api/admin/shopkeepers/:id/reset-password', requireAuth, requireRoles('ADMIN', 'BILLER'), async (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (!canBillerResetPasswords(state, actor, hasBillerWorkPerm)) {
      res.status(403).json({ error: 'आपको दुकानदार पासवर्ड रीसेट करने की अनुमति नहीं है।' });
      return;
    }

    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    let targetUser = state.users.find((u) => u.retailerId === ret.id || u.phone === ret.phone);
    if (!targetUser) {
      res.status(404).json({ error: 'Shopkeeper login user has not been created yet (approve KYC first).' });
      return;
    }

    const method: 'RESET_LINK' | 'TEMP_PASSWORD' =
      req.body?.method === 'RESET_LINK' ? 'RESET_LINK' : 'TEMP_PASSWORD';
    const customLoginId = req.body?.loginId ? String(req.body.loginId).trim().toLowerCase() : undefined;
    if (customLoginId && isAdminRole(actor.role)) {
      if (state.users.some((u) => u.id !== targetUser!.id && u.username?.toLowerCase() === customLoginId)) {
        res.status(409).json({ error: 'Login ID already in use.' });
        return;
      }
      targetUser.username = customLoginId;
      ret.loginId = customLoginId;
    }

    const nowIso = new Date().toISOString();
    const portalBaseUrl = resolvePublicPortalUrl(req.headers.origin as string | undefined);
    let tempPasswordReturned: string | undefined;
    let resetUrlReturned: string | undefined;
    let expiresAtIso: string | undefined;
    let resetTokenForEmail: string | undefined;

    if (method === 'RESET_LINK') {
      const issued = createPasswordResetToken(targetUser.id, ret.email || targetUser.email, actor.name);
      resetTokenForEmail = issued.token;
      expiresAtIso = new Date(issued.expiresAt).toISOString();
      resetUrlReturned = `${portalBaseUrl}/?resetToken=${encodeURIComponent(issued.token)}`;
    } else {
      const customPass = req.body?.tempPassword ? String(req.body.tempPassword).trim() : '';
      if (customPass && customPass.length < 6) {
        res.status(400).json({ error: 'Temporary password must be at least 6 characters.' });
        return;
      }
      const generatedTemp = customPass || `Mi@${crypto.randomBytes(3).toString('hex')}9`;
      const ttlHours = Math.max(1, Math.min(72, Number(req.body?.expiryHours || 24)));
      expiresAtIso = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();
      targetUser.passwordHash = hashPassword(generatedTemp);
      targetUser.mustChangePassword = true;
      targetUser.tempPasswordExpiresAt = expiresAtIso;
      tempPasswordReturned = generatedTemp;
    }

    targetUser.lastPasswordResetAt = nowIso;
    ret.lastPasswordResetAt = nowIso;
    ret.mustChangePassword = true;
    revokeAllUserSessions(targetUser.id);
    clearLoginAttempts(targetUser.phone);
    if (targetUser.username) clearLoginAttempts(targetUser.username);
    if (targetUser.email) clearLoginAttempts(targetUser.email);

    const emailRes = await sendShopkeeperResetEmail({
      toEmail: ret.email || targetUser.email,
      ownerName: ret.ownerName,
      shopName: ret.shopName,
      loginId: targetUser.username || ret.loginId || ret.phone,
      portalBaseUrl,
      method,
      resetToken: resetTokenForEmail,
      tempPasswordExpiresAt: expiresAtIso,
    });

    const resetLog: PasswordResetLog = {
      id: `prlog-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      retailerId: ret.id,
      userId: targetUser.id,
      shopName: ret.shopName,
      ownerName: ret.ownerName,
      loginId: targetUser.username || ret.loginId || ret.phone,
      method,
      emailStatus: ret.email || targetUser.email ? emailRes.status : 'NOT_SENT',
      expiresAt: expiresAtIso,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      remarks: req.body?.remarks ? String(req.body.remarks).trim() : undefined,
      timestamp: nowIso,
    };
    if (!Array.isArray(state.passwordResetLogs)) state.passwordResetLogs = [];
    state.passwordResetLogs.unshift(resetLog);

    // Resolve any pending password reset requests for this retailer
    if (Array.isArray(state.passwordResetRequests)) {
      state.passwordResetRequests.forEach((pr) => {
        if (pr.status === 'PENDING' && (pr.retailerId === ret.id || pr.userId === targetUser!.id)) {
          pr.status = 'RESOLVED';
          pr.resolvedById = actor.id;
          pr.resolvedByName = actor.name;
          pr.resolvedMethod = method;
          pr.resolvedAt = nowIso;
        }
      });
    }

    pushAudit(
      state,
      actor,
      'PASSWORD_RESET',
      `Shopkeeper Password Reset (${method}): ${ret.shopName}`,
      `Login ID: ${resetLog.loginId} | Email: ${resetLog.emailStatus}`,
      { shopkeeperName: ret.shopName }
    );
    saveState(state);

    res.json({
      success: true,
      method,
      loginId: resetLog.loginId,
      tempPassword: tempPasswordReturned, // Returned ONCE in response; never saved plaintext
      resetUrl: resetUrlReturned,
      expiresAt: expiresAtIso,
      emailStatus: resetLog.emailStatus,
      emailError: emailRes.errorReason,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  app.post('/api/admin/shopkeepers/:id/toggle-status', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (!canBillerResetPasswords(state, actor, hasBillerWorkPerm) && !canBillerVerifyKyc(state, actor, hasBillerWorkPerm)) {
      res.status(403).json({ error: 'Shopkeeper account status control permission denied.' });
      return;
    }

    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const active = Boolean(req.body?.active);
    const reason = String(req.body?.reason || '').trim() || (active ? 'Account reactivated' : 'Account disabled by Admin/Biller');
    const nowIso = new Date().toISOString();
    const targetUser = state.users.find((u) => u.retailerId === ret.id || u.phone === ret.phone);

    if (active) {
      ret.status = 'APPROVED';
      ret.fullLoginLocked = false;
      ret.fullLockReason = undefined;
      ret.holdMode = 'ACTIVE';
      if (targetUser) {
        targetUser.status = 'ACTIVE';
        targetUser.isDisabled = false;
        targetUser.isBlocked = false;
        targetUser.blockReason = undefined;
      }
    } else {
      ret.status = 'BLOCKED';
      ret.fullLoginLocked = true;
      ret.fullLockReason = reason;
      ret.fullLockedBy = actor.name;
      ret.fullLockedAt = nowIso;
      ret.holdMode = 'INACTIVE_CLOSED';
      if (targetUser) {
        targetUser.status = 'INACTIVE';
        targetUser.isDisabled = true;
        targetUser.blockReason = reason;
        targetUser.blockedBy = actor.name;
        targetUser.blockedAt = nowIso;
        revokeAllUserSessions(targetUser.id);
      }
    }

    pushAudit(
      state,
      actor,
      'ACCOUNT_STATUS',
      `${active ? 'Reactivated' : 'Disabled'} Shopkeeper Account: ${ret.shopName}`,
      reason,
      { shopkeeperName: ret.shopName, status: ret.status }
    );
    saveState(state);
    res.json({
      success: true,
      retailer: sanitizeRetailerForViewer(ret, actor.role, undefined, actor),
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  // Public "Forgot Password / Request Reset to Admin" for Shopkeepers
  app.post('/api/public/shopkeeper-reset-request', (req: Request, res: Response) => {
    const identifier = String(req.body?.identifier || req.body?.loginId || req.body?.phone || req.body?.email || '').trim();
    const reason = String(req.body?.reason || '').trim();
    if (!identifier) {
      res.status(400).json({ error: 'कृपया अपना Login ID, मोबाइल नंबर या Email दर्ज करें।' });
      return;
    }

    const state = loadState();
    const norm = identifier.toLowerCase();
    const digits = identifier.replace(/\D/g, '').slice(-10);

    const ret = state.retailers.find(
      (r) =>
        (r.loginId || '').toLowerCase() === norm ||
        (r.email || '').toLowerCase() === norm ||
        (digits.length >= 10 && r.phone.replace(/\D/g, '').slice(-10) === digits) ||
        (r.retailerCode || '').toLowerCase() === norm
    );
    const matchedUser = state.users.find(
      (u) =>
        (ret && u.retailerId === ret.id) ||
        (u.role === 'RETAILER' &&
          ((u.username || '').toLowerCase() === norm ||
            (u.email || '').toLowerCase() === norm ||
            (digits.length >= 10 && u.phone.replace(/\D/g, '').slice(-10) === digits)))
    );

    const nowIso = new Date().toISOString();
    const reqRecord: PasswordResetRequestRecord = {
      id: `prreq-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      retailerId: ret?.id || matchedUser?.retailerId,
      userId: matchedUser?.id,
      shopName: ret?.shopName || matchedUser?.name,
      ownerName: ret?.ownerName,
      identifier,
      phone: ret?.phone || matchedUser?.phone,
      email: ret?.email || matchedUser?.email,
      reason: reason || 'Shopkeeper requested password reset from login screen.',
      status: 'PENDING',
      requestedAt: nowIso,
    };

    if (!Array.isArray(state.passwordResetRequests)) state.passwordResetRequests = [];
    state.passwordResetRequests.unshift(reqRecord);
    if (state.passwordResetRequests.length > 500) {
      state.passwordResetRequests = state.passwordResetRequests.slice(0, 500);
    }

    pushNotif(state, {
      title: `Password Reset Request: ${ret?.shopName || identifier}`,
      message: `${ret?.ownerName || identifier} requested a portal password reset.`,
      hindiMessage: `पासवर्ड रीसेट अनुरोध: ${ret?.shopName || identifier} ने नया पासवर्ड/लिंक माँगा है।`,
      type: 'SHOPKEEPER_REQUEST',
      targetRole: 'ADMIN',
      relatedId: reqRecord.id,
    });
    pushNotif(state, {
      title: `Password Reset Request: ${ret?.shopName || identifier}`,
      message: `${ret?.ownerName || identifier} requested a portal password reset.`,
      hindiMessage: `पासवर्ड रीसेट अनुरोध: ${ret?.shopName || identifier} ने नया पासवर्ड/लिंक माँगा है।`,
      type: 'SHOPKEEPER_REQUEST',
      targetRole: 'BILLER',
      relatedId: reqRecord.id,
    });
    saveState(state);

    res.status(201).json({
      success: true,
      requestId: reqRecord.id,
      message:
        'आपका पासवर्ड रीसेट अनुरोध Admin और Billing Desk को भेज दिया गया है। शीघ्र ही नया Setup Link या अस्थायी पासवर्ड जारी किया जाएगा।',
    });
  });

  // =========================================================================
  // 4. ADMIN & BILLER — LIVE TRACKING & EMPLOYEE ACTIVITY MONITORING
  // =========================================================================
  app.get('/api/tracking/live-activity', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const viewer = req.authUser!;
    const state = loadState();
    if (!canBillerAccessLiveTracking(state, viewer, hasBillerWorkPerm)) {
      res.status(403).json({ error: 'आपको Live Tracking & Employee Activity देखने की अनुमति नहीं है।' });
      return;
    }

    const date = String(req.query.date || new Date().toISOString().slice(0, 10));
    const employeeIdFilter = String(req.query.employeeId || '').trim();
    const roleFilter = String(req.query.role || '').trim().toUpperCase();
    const villageFilter = String(req.query.village || '').trim().toLowerCase();
    const beatFilter = String(req.query.beat || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || '').trim().toUpperCase();

    const liveEmployees = buildEmployeeLiveLocations(state);
    const staffUsers = state.users.filter(
      (u) => (u.role === 'SALESMAN' || u.role === 'DELIVERY_BOY') && !u.isDisabled
    );

    const salesmanVisitsToday = state.shopVisits.filter((v) => !date || v.visitDate === date);
    const deliveriesToday = state.orders.filter(
      (o) =>
        o.deliveryBoyId &&
        (!date ||
          (o.deliveredAt || o.deliveryStartedAt || o.expectedDeliveryDate || o.createdAt).slice(0, 10) === date)
    );

    const kpis = {
      allEmployees: staffUsers.length,
      activeSalesmen: staffUsers.filter((u) => u.role === 'SALESMAN' && u.dutyStatus === 'ON').length,
      activeDeliveryBoys: staffUsers.filter((u) => u.role === 'DELIVERY_BOY' && u.dutyStatus === 'ON').length,
      currentlyOnDuty: liveEmployees.filter((e) => e.dutyStatus === 'ON').length,
      currentlyOffline: liveEmployees.filter((e) => !e.isOnline).length,
      completedVisits: salesmanVisitsToday.filter(
        (v) => Boolean(v.endTime) || Boolean(v.result)
      ).length,
      pendingVisits: state.retailers.filter(
        (r) =>
          r.status === 'APPROVED' &&
          !salesmanVisitsToday.some((v) => v.retailerId === r.id)
      ).length,
      completedDeliveries: deliveriesToday.filter(
        (o) => o.status === 'DELIVERED' || o.status === 'PARTIALLY_DELIVERED'
      ).length,
      pendingDeliveries: state.orders.filter((o) =>
        ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)
      ).length,
      failedDeliveries: deliveriesToday.filter((o) => o.status === 'FAILED_DELIVERY').length,
    };

    const filteredActivities = (state.employeeActivities || []).filter((act) => {
      if (date && act.date !== date) return false;
      if (employeeIdFilter && act.employeeId !== employeeIdFilter) return false;
      if (roleFilter && (roleFilter === 'SALESMAN' || roleFilter === 'DELIVERY_BOY') && act.employeeRole !== roleFilter) {
        return false;
      }
      if (villageFilter && !(act.village || '').toLowerCase().includes(villageFilter)) return false;
      if (
        beatFilter &&
        !(act.beatName || act.beatId || '').toLowerCase().includes(beatFilter)
      ) {
        return false;
      }
      if (statusFilter && act.activityType !== statusFilter) return false;
      return true;
    });

    res.json({
      date,
      kpis,
      employees: liveEmployees,
      activities: filteredActivities.slice(0, 500),
      updatedAt: new Date().toISOString(),
    });
  });

  app.post('/api/tracking/activity', requireAuth, requireRoles('SALESMAN', 'DELIVERY_BOY', 'ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const targetEmpId =
      (isAdminRole(actor.role) || actor.role === 'BILLER') && req.body?.employeeId
        ? String(req.body.employeeId)
        : actor.id;
    const emp = state.users.find((u) => u.id === targetEmpId);
    if (!emp || (emp.role !== 'SALESMAN' && emp.role !== 'DELIVERY_BOY')) {
      res.status(404).json({ error: 'Target Salesman or Delivery Boy not found.' });
      return;
    }

    const activityType = String(req.body?.activityType || '').trim().toUpperCase() as EmployeeActivityType;
    const validSet = emp.role === 'SALESMAN' ? SALESMAN_ACTIVITY_TYPES : DELIVERY_ACTIVITY_TYPES;
    if (!validSet.has(activityType)) {
      res.status(400).json({ error: `Invalid activityType "${activityType}" for ${emp.role}.` });
      return;
    }

    const ret = req.body?.retailerId ? state.retailers.find((r) => r.id === String(req.body.retailerId)) : undefined;
    const ord = req.body?.orderId ? state.orders.find((o) => o.id === String(req.body.orderId)) : undefined;

    const entry = recordEmployeeActivity(state, {
      employeeId: emp.id,
      employeeCode: emp.employeeId,
      employeeName: emp.name,
      employeeRole: emp.role as 'SALESMAN' | 'DELIVERY_BOY',
      activityType,
      lat: req.body?.lat !== undefined ? Number(req.body.lat) : emp.currentLocation?.lat,
      lng: req.body?.lng !== undefined ? Number(req.body.lng) : emp.currentLocation?.lng,
      address: req.body?.address ? String(req.body.address).trim() : emp.currentLocation?.address,
      retailerId: ret?.id || ord?.retailerId,
      retailerName: ret?.shopName || ord?.retailerName || (req.body?.shopName ? String(req.body.shopName) : undefined),
      shopName: ret?.shopName || ord?.retailerName || (req.body?.shopName ? String(req.body.shopName) : undefined),
      village: ret?.village || ord?.village || (req.body?.village ? String(req.body.village) : undefined),
      beatId: ret?.beatId || ord?.beatId || emp.assignedBeat,
      orderId: ord?.id,
      orderNumber: ord?.orderNumber,
      orderDetails: ord ? `${ord.items.length} items · ₹${ord.totalAmount.toLocaleString('en-IN')}` : req.body?.orderDetails,
      collectionAmount: req.body?.collectionAmount !== undefined ? Number(req.body.collectionAmount) : undefined,
      paymentMode: req.body?.paymentMode ? String(req.body.paymentMode) : undefined,
      otpVerified: ord?.deliveryOtpVerified,
      deliveryStartTime: ord?.deliveryStartedAt,
      deliveryCompletionTime: ord?.deliveredAt,
      status: req.body?.status ? String(req.body.status) : activityType,
      remarks: req.body?.remarks ? String(req.body.remarks).trim() : undefined,
    });

    pushAudit(state, actor, 'EMPLOYEE_ACTIVITY', `${emp.name}: ${activityType}`, entry.remarks || entry.shopName || '', {
      module: 'LIVE_TRACKING',
    });
    saveState(state);

    emitRealtimeEvent('employee_activity', {
      targetRoles: ['ADMIN', 'SUPER_ADMIN', 'BILLER'],
      activity: entry,
    });

    res.status(201).json({
      success: true,
      activity: entry,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });
}
