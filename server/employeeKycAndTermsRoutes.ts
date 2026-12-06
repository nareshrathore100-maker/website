import type { Express, Request, Response, NextFunction } from 'express';
import {
  loadState,
  saveState,
  buildBootstrapForUser,
  saveEncryptedEmployeeKycDoc,
  listEmployeeKycDocsForUser,
  getDecryptedEmployeeKycDoc,
  updateEmployeeKycDocReviewStatus,
  logEmployeeKycAccess,
  listEmployeeKycAccessLogs,
  purgeEmployeeKycDocsForUserIds,
  getPendingMandatoryTermsForUser,
  type DbState,
} from './db.ts';
import type { StoredUser } from './seedData.ts';
import { isAdminRole } from './rbac.ts';
import { parseAndValidateKycFileDataUrl } from './kycAndTrackingRoutes.ts';
import type {
  UserRole,
  AuditLogEntry,
  AppNotification,
  BillerPermissionKey,
  EmployeeKycDocType,
  EmployeeKycStatus,
  EmployeeKycRuleConfig,
} from '../src/types/index.ts';

type AuthedRequest = Request & { authUser?: StoredUser };

export interface EmployeeKycAndTermsRouteContext {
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
}

const VALID_EMPLOYEE_KYC_DOCS: EmployeeKycDocType[] = [
  'AADHAAR_FRONT',
  'AADHAAR_BACK',
  'PAN_CARD',
  'DRIVING_LICENCE',
  'PASSPORT_PHOTO',
  'POLICE_VERIFICATION',
  'CANCELLED_CHEQUE',
  'OTHER_ID',
];

const STAFF_KYC_ROLES: UserRole[] = ['SALESMAN', 'BILLER', 'PACKER', 'DELIVERY_BOY'];

function maskDocId(docType: EmployeeKycDocType, rawVal?: string): string | undefined {
  const s = String(rawVal || '').replace(/\s+/g, '').trim();
  if (!s) return undefined;
  if (docType.startsWith('AADHAAR')) {
    return s.length >= 4 ? `XXXX-XXXX-${s.slice(-4)}` : 'XXXX';
  }
  if (docType === 'PAN_CARD') {
    return s.length >= 4 ? `${s.slice(0, 2)}XXXXX${s.slice(-2)}` : 'XXXXX';
  }
  return s.length > 4 ? `${'X'.repeat(Math.max(2, s.length - 4))}${s.slice(-4)}` : 'XXXX';
}

export function requireAcceptedEmployeeTerms(req: AuthedRequest, res: Response, next: NextFunction): void {
  const actor = req.authUser;
  if (!actor || isAdminRole(actor.role) || actor.role === 'RETAILER') {
    next();
    return;
  }
  const state = loadState();
  const pendingTerms = getPendingMandatoryTermsForUser(state, actor);
  if (pendingTerms) {
    res.status(428).json({
      code: 'TERMS_ACCEPTANCE_REQUIRED',
      termsVersion: pendingTerms,
      error: `नए कंपनी नियम व शर्तें (${pendingTerms.versionNumber} - ${pendingTerms.titleHi || pendingTerms.title}) स्वीकार करना अनिवार्य है। आगे काम करने से पहले Terms & Conditions स्वीकार करें।`,
    });
    return;
  }
  if (
    state.employeeKycRules?.requireKycForActivation &&
    STAFF_KYC_ROLES.includes(actor.role) &&
    !actor.employeeKycOverrideActive &&
    actor.employeeKycStatus &&
    actor.employeeKycStatus !== 'APPROVED'
  ) {
    res.status(428).json({
      code: 'EMPLOYEE_KYC_REQUIRED',
      employeeKycStatus: actor.employeeKycStatus,
      error: `Employee KYC सत्यापन (${actor.employeeKycStatus}) लंबित है। कृपया अपने दस्तावेज़ अपलोड करें या Admin सत्यापन की प्रतीक्षा करें।`,
    });
    return;
  }
  next();
}

export function registerEmployeeKycAndTermsRoutes(
  app: Express,
  ctx: EmployeeKycAndTermsRouteContext
): void {
  const { requireAuth, requireRoles, pushAudit, pushNotif, hasBillerWorkPerm } = ctx;

  // ============================================================================
  // 1. EMPLOYEE KYC SUBMISSION, AES-256-GCM ENCRYPTED STORAGE & AUDITABLE VIEW
  // ============================================================================

  app.get('/api/employee-kyc/my', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const docs = listEmployeeKycDocsForUser(actor.id);
    res.json({
      userId: actor.id,
      role: actor.role,
      employeeKycStatus: actor.employeeKycStatus || 'NOT_SUBMITTED',
      employeeKycRemarks: actor.employeeKycRemarks,
      employeeKycOverrideActive: Boolean(actor.employeeKycOverrideActive),
      documents: docs,
      rules: state.employeeKycRules,
    });
  });

  app.post('/api/employee-kyc/upload', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const docType = String(b.docType || '').toUpperCase() as EmployeeKycDocType;
    if (!VALID_EMPLOYEE_KYC_DOCS.includes(docType)) {
      res.status(400).json({ error: 'Invalid Employee KYC document type.' });
      return;
    }
    const targetUserId = isAdminRole(actor.role) && b.userId ? String(b.userId) : actor.id;
    const targetUser = state.users.find((u) => u.id === targetUserId);
    if (!targetUser) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const parsed = parseAndValidateKycFileDataUrl(b.fileDataUrl, b.originalName ? String(b.originalName) : undefined, true);
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const consentGiven = Boolean(b.consentGiven !== false);
    const rulesForRole = state.employeeKycRules?.rolesConfig?.[targetUser.role];
    if (rulesForRole?.requireConsent !== false && !consentGiven) {
      res.status(400).json({ error: 'KYC दस्तावेज अपलोड करने के लिए कर्मचारी सहमति (Consent) अनिवार्य है।' });
      return;
    }

    const nowIso = new Date().toISOString();
    const docSummary = saveEncryptedEmployeeKycDoc({
      userId: targetUser.id,
      docType,
      docNumberMasked: maskDocId(docType, b.docNumber ? String(b.docNumber) : undefined),
      originalName: parsed.originalName,
      mimeType: parsed.mimeType,
      buffer: parsed.buffer,
      consentGiven,
      consentAt: nowIso,
    });

    targetUser.employeeKycStatus = 'PENDING_VERIFICATION';
    targetUser.employeeKycSubmittedAt = nowIso;
    targetUser.employeeKycHistory = [
      ...(targetUser.employeeKycHistory || []),
      {
        id: `ekh-${Date.now()}`,
        action: 'DOC_UPLOADED',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        remarks: `${docType} (${docSummary.originalName})`,
        timestamp: nowIso,
      },
    ];

    pushNotif(state, {
      title: `Employee KYC Submitted: ${targetUser.name} (${targetUser.role})`,
      message: `${targetUser.name} uploaded ${docType} for verification.`,
      hindiMessage: `कर्मचारी ${targetUser.name} (${targetUser.role}) ने ${docType} KYC सत्यापन हेतु अपलोड किया।`,
      type: 'SYSTEM',
      targetRole: 'ADMIN',
      relatedId: targetUser.id,
    });
    pushAudit(state, actor, 'ADMIN_APPROVAL', `Employee KYC Uploaded: ${targetUser.name}`, `${docType} encrypted & saved`, {
      module: 'HR',
      relatedId: targetUser.id,
    });
    saveState(state);
    res.status(201).json({
      document: docSummary,
      documents: listEmployeeKycDocsForUser(targetUser.id),
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  app.get('/api/admin/employee-kyc/list', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageEmployeeKyc');
      if (!p.allowed || state.companySettings.rolePermissions?.billerCanVerifyEmployeeKyc === false) {
        res.status(403).json({ error: p.reason || 'Employee KYC देखने की अनुमति केवल Admin या अधिकृत Biller को है।' });
        return;
      }
    }
    const roleFilter = String(req.query.role || '');
    const statusFilter = String(req.query.status || '');
    const staff = state.users
      .filter((u) => STAFF_KYC_ROLES.includes(u.role))
      .filter((u) => !roleFilter || u.role === roleFilter)
      .filter((u) => !statusFilter || (u.employeeKycStatus || 'NOT_SUBMITTED') === statusFilter)
      .map((u) => {
        const docs = listEmployeeKycDocsForUser(u.id);
        return {
          id: u.id,
          name: u.name,
          employeeId: u.employeeId,
          role: u.role,
          phone: u.phone,
          status: u.status,
          employmentStatus: u.employmentStatus || 'ACTIVE',
          employeeKycStatus: u.employeeKycStatus || 'NOT_SUBMITTED',
          employeeKycSubmittedAt: u.employeeKycSubmittedAt,
          employeeKycReviewedAt: u.employeeKycReviewedAt,
          employeeKycReviewedBy: u.employeeKycReviewedBy,
          employeeKycRemarks: u.employeeKycRemarks,
          employeeKycOverrideActive: Boolean(u.employeeKycOverrideActive),
          employeeKycHistory: u.employeeKycHistory || [],
          documents: docs,
        };
      });

    res.json({
      employees: staff,
      rules: state.employeeKycRules,
      accessLogs: listEmployeeKycAccessLogs(200),
    });
  });

  app.get('/api/employee-kyc/documents/:docId', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const doc = getDecryptedEmployeeKycDoc(req.params.docId);
    if (!doc) {
      res.status(404).json({ error: 'KYC document not found.' });
      return;
    }
    const isSelf = actor.id === doc.userId;
    const isAuthorizedBiller =
      actor.role === 'BILLER' &&
      hasBillerWorkPerm(actor, 'manageEmployeeKyc').allowed &&
      state.companySettings.rolePermissions?.billerCanVerifyEmployeeKyc !== false;
    if (!isSelf && !isAdminRole(actor.role) && !isAuthorizedBiller) {
      res.status(403).json({ error: 'आपको इस कर्मचारी के KYC दस्तावेज़ देखने की अनुमति नहीं है।' });
      return;
    }
    const targetUser = state.users.find((u) => u.id === doc.userId);
    if (isAuthorizedBiller && targetUser && isAdminRole(targetUser.role)) {
      res.status(403).json({ error: 'Biller cannot access Admin KYC documents.' });
      return;
    }

    const actionType = String(req.query.download || '') === '1' ? 'DOWNLOADED' : 'VIEWED';
    logEmployeeKycAccess({
      documentId: doc.id,
      targetUserId: doc.userId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: actionType,
      ipAddress: req.ip,
    });

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `${actionType === 'DOWNLOADED' ? 'attachment' : 'inline'}; filename="${doc.originalName.replace(/"/g, '')}"`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(doc.buffer);
  });

  app.post('/api/admin/employee-kyc/:userId/verify', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageEmployeeKyc');
      if (!p.allowed || state.companySettings.rolePermissions?.billerCanVerifyEmployeeKyc === false) {
        res.status(403).json({ error: p.reason || 'Employee KYC सत्यापन की अनुमति नहीं है।' });
        return;
      }
    }
    const targetUser = state.users.find((u) => u.id === req.params.userId);
    if (!targetUser) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    if (actor.role === 'BILLER' && isAdminRole(targetUser.role)) {
      res.status(403).json({ error: 'Biller cannot verify Admin users.' });
      return;
    }

    const action = String(req.body?.action || '').toUpperCase() as 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';
    const remarks = String(req.body?.remarks || '').trim();
    const docType = req.body?.docType ? (String(req.body.docType).toUpperCase() as EmployeeKycDocType) : 'ALL';
    if (!['APPROVED', 'REJECTED', 'RESUBMISSION_REQUIRED'].includes(action)) {
      res.status(400).json({ error: 'Invalid KYC review action.' });
      return;
    }
    if (action !== 'APPROVED' && !remarks) {
      res.status(400).json({ error: 'अस्वीकार या री-सबमिशन के लिए कारण (Remarks) दर्ज करना अनिवार्य है।' });
      return;
    }

    const nowIso = new Date().toISOString();
    updateEmployeeKycDocReviewStatus(targetUser.id, docType, action, actor.id, actor.name, remarks || undefined);

    targetUser.employeeKycStatus = action as EmployeeKycStatus;
    targetUser.employeeKycRemarks = remarks || undefined;
    if (action === 'APPROVED') {
      targetUser.employeeKycReviewedAt = nowIso;
      targetUser.employeeKycReviewedBy = actor.name;
      if (targetUser.status === 'INACTIVE') targetUser.status = 'ACTIVE';
    }
    targetUser.employeeKycHistory = [
      ...(targetUser.employeeKycHistory || []),
      {
        id: `ekh-${Date.now()}`,
        action,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        remarks: remarks || `${action} (${docType})`,
        timestamp: nowIso,
      },
    ];

    logEmployeeKycAccess({
      documentId: docType === 'ALL' ? `USER:${targetUser.id}` : `DOC:${targetUser.id}:${docType}`,
      targetUserId: targetUser.id,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: action === 'APPROVED' ? 'VERIFIED' : 'REJECTED',
      ipAddress: req.ip,
    });
    pushNotif(state, {
      title: `Employee KYC ${action}`,
      message: `Your KYC status is now ${action}${remarks ? ` (${remarks})` : ''}.`,
      hindiMessage: `आपका कर्मचारी KYC स्टेटस अपडेट हुआ: ${action}${remarks ? ` (${remarks})` : ''}`,
      type: 'SYSTEM',
      targetRole: targetUser.role,
      targetUserId: targetUser.id,
      relatedId: targetUser.id,
    });
    pushAudit(state, actor, 'ADMIN_APPROVAL', `Employee KYC ${action}: ${targetUser.name}`, remarks || docType, {
      module: 'HR',
      relatedId: targetUser.id,
    });
    saveState(state);
    res.json({
      employeeKycStatus: targetUser.employeeKycStatus,
      documents: listEmployeeKycDocsForUser(targetUser.id),
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  app.get('/api/admin/employee-kyc/rules', requireAuth, requireRoles('ADMIN', 'BILLER'), (_req, res: Response) => {
    const state = loadState();
    res.json({ rules: state.employeeKycRules });
  });

  app.put('/api/admin/employee-kyc/rules', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const nextRules: EmployeeKycRuleConfig = {
      ...state.employeeKycRules,
      requireKycForActivation:
        typeof b.requireKycForActivation === 'boolean' ? b.requireKycForActivation : state.employeeKycRules.requireKycForActivation,
      rolesConfig: b.rolesConfig && typeof b.rolesConfig === 'object' ? b.rolesConfig : state.employeeKycRules.rolesConfig,
      retentionDaysAfterExit:
        Number.isFinite(Number(b.retentionDaysAfterExit)) ? Math.max(30, Number(b.retentionDaysAfterExit)) : state.employeeKycRules.retentionDaysAfterExit,
      autoPurgeExpiredDocs:
        typeof b.autoPurgeExpiredDocs === 'boolean' ? b.autoPurgeExpiredDocs : state.employeeKycRules.autoPurgeExpiredDocs,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };
    state.employeeKycRules = nextRules;
    pushAudit(state, actor, 'ADMIN_APPROVAL', 'Updated Employee KYC Policy Rules', `Activation Gate: ${nextRules.requireKycForActivation} · Retention: ${nextRules.retentionDaysAfterExit}d`, {
      module: 'HR',
    });
    saveState(state);
    res.json({ rules: nextRules, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/admin/employee-kyc/:userId/override', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.userId);
    if (!target) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const active = req.body?.active !== false;
    const reason = String(req.body?.reason || '').trim();
    if (active && !reason) {
      res.status(400).json({ error: 'Admin override reason is required.' });
      return;
    }
    const nowIso = new Date().toISOString();
    target.employeeKycOverrideActive = active;
    target.employeeKycHistory = [
      ...(target.employeeKycHistory || []),
      {
        id: `ekh-${Date.now()}`,
        action: 'OVERRIDE_GRANTED',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        remarks: `${active ? 'Enabled' : 'Revoked'}: ${reason || 'Admin update'}`,
        timestamp: nowIso,
      },
    ];
    pushAudit(state, actor, 'ADMIN_APPROVAL', `Employee KYC Override ${active ? 'ON' : 'OFF'}: ${target.name}`, reason || 'Policy override', {
      module: 'HR',
      relatedId: target.id,
      changeType: 'RESTRICTED_CORRECTION',
    });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/admin/employee-kyc/purge-retention', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const retentionDays = Math.max(30, state.employeeKycRules?.retentionDaysAfterExit || 365);
    const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    const expiredUsers = state.users.filter((u) => {
      if (u.employmentStatus !== 'RESIGNED' && u.employmentStatus !== 'INACTIVE') return false;
      const exitTs = Date.parse(u.blockedAt || '');
      return Number.isFinite(exitTs) && exitTs < cutoffMs;
    });
    const purgedCount = purgeEmployeeKycDocsForUserIds(expiredUsers.map((u) => u.id));
    if (purgedCount > 0) {
      expiredUsers.forEach((u) => {
        logEmployeeKycAccess({
          documentId: `RETENTION_PURGE:${u.id}`,
          targetUserId: u.id,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: 'DELETED_RETENTION',
          ipAddress: req.ip,
        });
      });
      pushAudit(state, actor, 'ADMIN_APPROVAL', 'Employee KYC Retention Purge Executed', `${purgedCount} document(s) purged across ${expiredUsers.length} exited staff.`);
      saveState(state);
    }
    res.json({ purgedCount, checkedUsers: expiredUsers.length, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // 2. ROLE-BASED TERMS & CONDITIONS COMPLIANCE GATE + ADMIN OVERRIDE + AUDIT
  // ============================================================================

  app.get('/api/terms/current-for-me', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const pending = getPendingMandatoryTermsForUser(state, actor);
    const published = (state.termsVersions || []).filter((tv) => tv.status === 'PUBLISHED');
    const latestRolePolicy =
      pending ||
      published.find((tv) => tv.scope === 'ROLE_BASED' && tv.targetRole === actor.role) ||
      published.find((tv) => tv.scope === 'ROLE_BASED' && tv.targetRole === 'ALL_EMPLOYEES') ||
      (actor.role === 'RETAILER' ? published.find((tv) => tv.scope === 'ALL_SHOPKEEPERS') : undefined) ||
      null;
    const myAcceptances = state.termsAcceptances.filter(
      (ta) => ta.userId === actor.id || ta.acceptedByUserId === actor.id || (actor.retailerId && ta.retailerId === actor.retailerId)
    );
    res.json({
      pendingTerms: pending,
      latestPolicy: latestRolePolicy,
      myAcceptances,
    });
  });

  app.post('/api/terms/role-accept', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const termsVersionId = String(req.body?.termsVersionId || '').trim();
    const ver = state.termsVersions.find((tv) => tv.id === termsVersionId && tv.status === 'PUBLISHED');
    if (!ver) {
      res.status(404).json({ error: 'Published Terms & Conditions version not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const retailer = actor.retailerId ? state.retailers.find((r) => r.id === actor.retailerId) : undefined;
    const already = state.termsAcceptances.find(
      (ta) =>
        ta.termsVersionId === ver.id &&
        (ta.userId === actor.id || ta.acceptedByUserId === actor.id || (retailer && ta.retailerId === retailer.id))
    );

    if (!already) {
      state.termsAcceptances.unshift({
        id: `tacc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        termsVersionId: ver.id,
        versionNumber: ver.versionNumber,
        retailerId: retailer?.id || '',
        retailerName: retailer?.shopName || actor.name,
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        acceptedByUserId: actor.id,
        acceptedByName: actor.name,
        acceptedAt: nowIso,
        ipAddress: req.ip,
        deviceInfo: req.headers['user-agent'] ? String(req.headers['user-agent']).slice(0, 180) : undefined,
      });
    }

    const targetUser = state.users.find((u) => u.id === actor.id);
    if (targetUser) {
      targetUser.termsAcceptedVersionId = ver.id;
      targetUser.termsAcceptedVersionNumber = ver.versionNumber;
      targetUser.termsAcceptedAt = nowIso;
    }

    pushAudit(
      state,
      actor,
      'TERMS_ACCEPT',
      `${actor.name} (${actor.role}) Accepted Terms ${ver.versionNumber}`,
      `${ver.title} · Effective ${ver.effectiveDate}`,
      { module: 'CMS', relatedId: ver.id }
    );
    saveState(state);
    res.json({
      success: true,
      acceptedVersionId: ver.id,
      acceptedAt: nowIso,
      bootstrap: buildBootstrapForUser(state, targetUser || actor),
    });
  });

  app.post('/api/admin/terms/:userId/override', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.userId);
    if (!target) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const active = req.body?.active !== false;
    const reason = String(req.body?.reason || '').trim();
    if (active && !reason) {
      res.status(400).json({ error: 'Override reason is required.' });
      return;
    }
    target.termsOverrideActive = active;
    pushAudit(state, actor, 'ADMIN_APPROVAL', `Terms Gate Override ${active ? 'ON' : 'OFF'}: ${target.name}`, reason || 'Updated by Admin', {
      module: 'HR',
      relatedId: target.id,
      changeType: 'RESTRICTED_CORRECTION',
    });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/terms/acceptances', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER' && !hasBillerWorkPerm(actor, 'manageEmployeeTerms').allowed) {
      res.status(403).json({ error: 'Permission denied to view employee terms acceptances.' });
      return;
    }
    const versionId = String(req.query.versionId || '');
    const role = String(req.query.role || '');
    const list = state.termsAcceptances.filter(
      (ta) => (!versionId || ta.termsVersionId === versionId) && (!role || ta.userRole === role)
    );
    res.json({ acceptances: list });
  });
}
