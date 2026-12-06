import fs from 'node:fs';
import crypto from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import {
  db,
  loadState,
  saveState,
  ensureRetailerUpdatesGroup,
  syncRetailerAnnouncementMembership,
  RETAILER_UPDATES_GROUP_ID,
  resolveChatUploadPath,
  type DbState,
} from './db.ts';
import { isAdminRole } from './rbac.ts';
import type { StoredUser } from './seedData.ts';
import type {
  RetailerAnnouncementAttachment,
  RetailerAnnouncementFeed,
  RetailerAnnouncementMember,
  RetailerAnnouncementMessage,
  UserRole,
} from '../src/types/index.ts';

type AuthedRequest = Request & { authUser?: StoredUser; authToken?: string };
type Middleware = (req: AuthedRequest, res: Response, next: NextFunction) => void;

export interface RetailerAnnouncementsDeps {
  requireAuth: Middleware;
  pushAudit: (
    state: DbState,
    actor: Pick<StoredUser, 'id' | 'name' | 'role'>,
    actionType: any,
    actionTitle: string,
    description: string,
    meta?: Record<string, unknown>
  ) => void;
  pushNotif: (state: DbState, payload: any) => void;
  emitRealtimeEvent?: (eventName: string, payload: Record<string, unknown>) => void;
}

const MAX_ATT_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES: Record<string, { ext: string; kind: 'IMAGE' | 'PDF' | 'DOCUMENT' }> = {
  'image/png': { ext: '.png', kind: 'IMAGE' },
  'image/jpeg': { ext: '.jpg', kind: 'IMAGE' },
  'image/jpg': { ext: '.jpg', kind: 'IMAGE' },
  'image/webp': { ext: '.webp', kind: 'IMAGE' },
  'application/pdf': { ext: '.pdf', kind: 'PDF' },
  'text/plain': { ext: '.txt', kind: 'DOCUMENT' },
  'application/msword': { ext: '.doc', kind: 'DOCUMENT' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { ext: '.docx', kind: 'DOCUMENT' },
};

function canPostRetailerUpdates(actor: StoredUser): boolean {
  if (isAdminRole(actor.role)) return true;
  if (actor.role === 'BILLER') {
    return actor.billerPermissions?.manageRetailerUpdatesChat !== false;
  }
  return false;
}

function safeFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() || 'attachment';
  return base.replace(/[^\w.\- ()]/g, '_').slice(0, 120) || 'attachment';
}

export function registerRetailerAnnouncementsRoutes(app: Express, deps: RetailerAnnouncementsDeps): void {
  const { requireAuth, pushAudit, pushNotif, emitRealtimeEvent } = deps;

  // Ensure group exists and current retailers are synced on startup
  ensureRetailerUpdatesGroup(loadState());

  // 1. Get isolated announcement feed
  // Strictly ZERO peer retailer info, member list, phone numbers, addresses, or balances exposed to RETAILER!
  app.get('/api/retailer-announcements/feed', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const groupInfo = ensureRetailerUpdatesGroup(state);

    if (actor.role === 'RETAILER') {
      if (!actor.retailerId) {
        res.status(403).json({ error: 'Shopkeeper profile not linked.' });
        return;
      }
      const memberRow = db
        .prepare('SELECT membership_status FROM retailer_announcement_members WHERE retailer_id = ? AND group_id = ?')
        .get(actor.retailerId, RETAILER_UPDATES_GROUP_ID) as { membership_status: string } | undefined;

      if (!memberRow || memberRow.membership_status !== 'ACTIVE') {
        res.status(403).json({
          error: 'आपकी दुकान वर्तमान में "Monika Industries – Retailer Updates" चैनल में सक्रिय नहीं है। कृपया एडमिन से संपर्क करें।',
          membershipStatus: memberRow?.membership_status || 'SUSPENDED',
        });
        return;
      }

      const rawMsgs = db
        .prepare('SELECT * FROM retailer_announcement_messages WHERE group_id = ? ORDER BY created_at DESC LIMIT 120')
        .all(RETAILER_UPDATES_GROUP_ID) as Array<Record<string, unknown>>;

      const readRows = db
        .prepare('SELECT message_id FROM retailer_announcement_reads WHERE user_id = ?')
        .all(actor.id) as Array<{ message_id: string }>;
      const readSet = new Set(readRows.map((r) => r.message_id));

      const messages: RetailerAnnouncementMessage[] = rawMsgs.map((m) => ({
        id: String(m.id),
        groupId: String(m.group_id),
        title: m.title ? String(m.title) : undefined,
        messageType: String(m.message_type || 'NOTICE') as RetailerAnnouncementMessage['messageType'],
        body: String(m.body || ''),
        senderId: String(m.sender_id),
        senderName: String(m.sender_name),
        senderRole: String(m.sender_role) as UserRole,
        attachment: m.attachment_json ? (JSON.parse(String(m.attachment_json)) as RetailerAnnouncementAttachment) : undefined,
        isPinned: Boolean(m.is_pinned),
        isReadByViewer: readSet.has(String(m.id)),
        createdAt: String(m.created_at),
      }));

      const unreadCount = messages.filter((m) => !m.isReadByViewer).length;
      const feed: RetailerAnnouncementFeed = {
        group: {
          id: groupInfo.id,
          name: groupInfo.name,
          description: groupInfo.description,
          readOnlyForRetailers: true,
          unreadCount,
        },
        messages,
        canPost: false,
        canManageMembers: false,
        // Explicitly NO members field for RETAILER!
      };
      res.json(feed);
      return;
    }

    if (!isAdminRole(actor.role) && actor.role !== 'BILLER' && actor.role !== 'DESIGN_MANAGER') {
      res.status(403).json({ error: 'Only Admin, authorized Biller, or Retailers can access Retailer Updates.' });
      return;
    }

    const rawMsgs = db
      .prepare('SELECT * FROM retailer_announcement_messages WHERE group_id = ? ORDER BY created_at DESC LIMIT 150')
      .all(RETAILER_UPDATES_GROUP_ID) as Array<Record<string, unknown>>;

    const readCounts = new Map<string, number>();
    const rcRows = db
      .prepare('SELECT message_id, COUNT(*) AS cnt FROM retailer_announcement_reads GROUP BY message_id')
      .all() as Array<{ message_id: string; cnt: number }>;
    rcRows.forEach((r) => readCounts.set(r.message_id, Number(r.cnt || 0)));

    const messages: RetailerAnnouncementMessage[] = rawMsgs.map((m) => ({
      id: String(m.id),
      groupId: String(m.group_id),
      title: m.title ? String(m.title) : undefined,
      messageType: String(m.message_type || 'NOTICE') as RetailerAnnouncementMessage['messageType'],
      body: String(m.body || ''),
      senderId: String(m.sender_id),
      senderName: String(m.sender_name),
      senderRole: String(m.sender_role) as UserRole,
      attachment: m.attachment_json ? (JSON.parse(String(m.attachment_json)) as RetailerAnnouncementAttachment) : undefined,
      isPinned: Boolean(m.is_pinned),
      isReadByViewer: true,
      readCount: readCounts.get(String(m.id)) || 0,
      createdAt: String(m.created_at),
    }));

    const memberRows = db
      .prepare('SELECT * FROM retailer_announcement_members WHERE group_id = ? ORDER BY shop_name ASC')
      .all(RETAILER_UPDATES_GROUP_ID) as Array<Record<string, unknown>>;

    const members: RetailerAnnouncementMember[] = memberRows.map((mr) => ({
      retailerId: String(mr.retailer_id),
      shopName: String(mr.shop_name),
      ownerName: String(mr.owner_name || ''),
      village: mr.village ? String(mr.village) : undefined,
      retailerStatus: String(mr.retailer_status || 'APPROVED'),
      membershipStatus: String(mr.membership_status || 'ACTIVE') as RetailerAnnouncementMember['membershipStatus'],
      inclusionMode: String(mr.inclusion_mode || 'AUTO') as RetailerAnnouncementMember['inclusionMode'],
      updatedAt: String(mr.updated_at || ''),
      updatedBy: mr.updated_by ? String(mr.updated_by) : undefined,
    }));

    const feed: RetailerAnnouncementFeed = {
      group: {
        id: groupInfo.id,
        name: groupInfo.name,
        description: groupInfo.description,
        readOnlyForRetailers: true,
        unreadCount: 0,
      },
      messages,
      canPost: canPostRetailerUpdates(actor),
      canManageMembers: isAdminRole(actor.role),
      members,
    };
    res.json(feed);
  });

  // 2. Post official announcement (STRICTLY Admin / Super Admin / Authorized Biller only)
  // Retailers explicitly blocked with 403 Forbidden
  app.post('/api/retailer-announcements/messages', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!canPostRetailerUpdates(actor)) {
      res.status(403).json({
        error: 'केवल Admin, Super Admin या अधिकृत Biller ही "Monika Industries – Retailer Updates" में संदेश भेज सकते हैं। दुकानदारों के लिए यह केवल पढ़ने हेतु (Read-Only) है।',
      });
      return;
    }

    const state = loadState();
    ensureRetailerUpdatesGroup(state);
    const b = req.body || {};
    const bodyText = String(b.body || '').trim();
    const title = b.title ? String(b.title).trim() : undefined;
    const msgType = ['NOTICE', 'SCHEME_OFFER', 'CATALOGUE_UPDATE', 'GENERAL'].includes(String(b.messageType))
      ? String(b.messageType)
      : 'NOTICE';
    const isPinned = Boolean(b.isPinned);

    let attachment: RetailerAnnouncementAttachment | undefined;
    if (b.attachmentDataUrl && b.attachmentMimeType) {
      const mime = String(b.attachmentMimeType).toLowerCase();
      const spec = ALLOWED_MIMES[mime];
      if (!spec) {
        res.status(400).json({ error: 'Unsupported attachment file format. Allowed: PNG, JPG, WEBP, PDF, TXT, DOC/DOCX.' });
        return;
      }
      const b64 = String(b.attachmentDataUrl).includes('base64,')
        ? String(b.attachmentDataUrl).split('base64,')[1]
        : String(b.attachmentDataUrl);
      const buf = Buffer.from(b64, 'base64');
      if (buf.length === 0 || buf.length > MAX_ATT_BYTES) {
        res.status(400).json({ error: 'Attachment file must be between 1 byte and 10 MB.' });
        return;
      }
      if (spec.kind === 'PDF' && buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({ error: 'Invalid PDF file header.' });
        return;
      }
      const attId = `ra-att-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const storageName = `${attId}${spec.ext}`;
      const absPath = resolveChatUploadPath(storageName);
      fs.writeFileSync(absPath, buf);
      const originalName = safeFileName(String(b.attachmentName || `notice${spec.ext}`));
      db.prepare(
        `INSERT INTO chat_attachments (id, storage_name, original_name, mime_type, size_bytes, kind, uploader_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        attId,
        storageName,
        originalName,
        mime,
        buf.length,
        spec.kind === 'PDF' ? 'DOCUMENT' : spec.kind,
        actor.id,
        new Date().toISOString()
      );
      attachment = {
        id: attId,
        name: originalName,
        mimeType: mime,
        sizeBytes: buf.length,
        kind: spec.kind,
        url: `/api/retailer-announcements/attachments/${attId}`,
      };
    }

    if (!bodyText && !attachment) {
      res.status(400).json({ error: 'Message text or attachment is required.' });
      return;
    }

    const msgId = `ram-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO retailer_announcement_messages (id, group_id, title, message_type, body, sender_id, sender_name, sender_role, attachment_json, is_pinned, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      msgId,
      RETAILER_UPDATES_GROUP_ID,
      title || null,
      msgType,
      bodyText || (attachment ? `Shared file: ${attachment.name}` : ''),
      actor.id,
      actor.name,
      actor.role,
      attachment ? JSON.stringify(attachment) : null,
      isPinned ? 1 : 0,
      now
    );

    const msg: RetailerAnnouncementMessage = {
      id: msgId,
      groupId: RETAILER_UPDATES_GROUP_ID,
      title,
      messageType: msgType as RetailerAnnouncementMessage['messageType'],
      body: bodyText || (attachment ? `Shared file: ${attachment.name}` : ''),
      senderId: actor.id,
      senderName: actor.name,
      senderRole: actor.role,
      attachment,
      isPinned,
      isReadByViewer: true,
      readCount: 0,
      createdAt: now,
    };

    pushNotif(state, {
      title: title || 'Monika Industries – Retailer Update',
      message: bodyText.slice(0, 140) || `New official update posted by ${actor.name}`,
      hindiMessage: `मोनिका इंडस्ट्रीज रिटेलर अपडेट: ${(title || bodyText).slice(0, 100)}`,
      type: 'SCHEME',
      targetRole: 'RETAILER',
      relatedId: msgId,
    });
    pushAudit(state, actor, 'FRONT_PAGE_UPDATE', `Posted Retailer Update (${msgType})`, title || bodyText.slice(0, 150), {
      module: 'COMMUNICATION',
      relatedId: msgId,
    });
    saveState(state);
    emitRealtimeEvent?.('retailer_announcement', { messageId: msgId, msgType, senderName: actor.name });
    res.status(201).json({ message: msg });
  });

  // 3. Delete announcement message (Admin / Super Admin only)
  app.delete('/api/retailer-announcements/messages/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isAdminRole(actor.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can delete Retailer Update posts.' });
      return;
    }
    db.prepare('DELETE FROM retailer_announcement_messages WHERE id = ?').run(String(req.params.id));
    db.prepare('DELETE FROM retailer_announcement_reads WHERE message_id = ?').run(String(req.params.id));
    const state = loadState();
    pushAudit(state, actor, 'FRONT_PAGE_UPDATE', 'Removed Retailer Announcement', `Deleted message ${req.params.id}`, {
      module: 'COMMUNICATION',
      relatedId: String(req.params.id),
    });
    saveState(state);
    res.json({ success: true });
  });

  // 4. Mark messages as read by current user/retailer
  app.post('/api/retailer-announcements/read', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const now = new Date().toISOString();
    const ids = Array.isArray(req.body?.messageIds) ? req.body.messageIds.map(String) : [];
    const targetIds =
      ids.length > 0
        ? ids
        : (
            db
              .prepare('SELECT id FROM retailer_announcement_messages WHERE group_id = ?')
              .all(RETAILER_UPDATES_GROUP_ID) as Array<{ id: string }>
          ).map((r) => r.id);

    const stmt = db.prepare(
      `INSERT OR IGNORE INTO retailer_announcement_reads (message_id, user_id, retailer_id, read_at)
       VALUES (?, ?, ?, ?)`
    );
    for (const mid of targetIds) {
      stmt.run(mid, actor.id, actor.retailerId || null, now);
    }
    res.json({ markedCount: targetIds.length });
  });

  // 5. Manual member include / exclude (Admin / Super Admin only)
  app.put('/api/retailer-announcements/members/:retailerId', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isAdminRole(actor.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can add or exclude shopkeepers from Retailer Updates.' });
      return;
    }
    const mode = String(req.body?.mode || '').toUpperCase();
    if (!['AUTO', 'MANUAL_INCLUDE', 'MANUAL_EXCLUDE'].includes(mode)) {
      res.status(400).json({ error: 'Invalid mode. Use AUTO, MANUAL_INCLUDE, or MANUAL_EXCLUDE.' });
      return;
    }
    const state = loadState();
    const ret = state.retailers.find((r) => r.id === req.params.retailerId);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    syncRetailerAnnouncementMembership(state, {
      retailerId: ret.id,
      mode: mode as 'AUTO' | 'MANUAL_INCLUDE' | 'MANUAL_EXCLUDE',
      actorName: actor.name,
    });
    pushAudit(state, actor, 'PERMISSION_UPDATE', `Retailer Updates Membership: ${ret.shopName}`, `Mode set to ${mode}`, {
      module: 'COMMUNICATION',
      relatedId: ret.id,
    });
    saveState(state);
    res.json({ success: true, retailerId: ret.id, mode });
  });

  // 6. Serve attachment safely (only active group members or authorized staff)
  app.get('/api/retailer-announcements/attachments/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'RETAILER') {
      const mRow = db
        .prepare('SELECT membership_status FROM retailer_announcement_members WHERE retailer_id = ? AND group_id = ?')
        .get(actor.retailerId || '', RETAILER_UPDATES_GROUP_ID) as { membership_status: string } | undefined;
      if (!mRow || mRow.membership_status !== 'ACTIVE') {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }
    } else if (!isAdminRole(actor.role) && actor.role !== 'BILLER' && actor.role !== 'DESIGN_MANAGER') {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const att = db.prepare('SELECT * FROM chat_attachments WHERE id = ?').get(String(req.params.id)) as
      | { storage_name: string; original_name: string; mime_type: string; kind: string }
      | undefined;
    if (!att) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    let absPath: string;
    try {
      absPath = resolveChatUploadPath(att.storage_name);
    } catch {
      res.status(400).json({ error: 'Invalid attachment reference.' });
      return;
    }
    if (!fs.existsSync(absPath)) {
      res.status(404).json({ error: 'File missing from storage.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', att.mime_type || 'application/octet-stream');
    const isDownload = req.query.download === '1';
    const safeName = String(att.original_name || 'attachment').replace(/["\r\n]/g, '');
    res.setHeader('Content-Disposition', `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`);
    res.sendFile(absPath);
  });
}
