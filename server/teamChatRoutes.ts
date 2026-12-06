import fs from 'node:fs';
import crypto from 'node:crypto';
import type http from 'node:http';
import type { Express, Request, Response, NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  db,
  loadState,
  saveState,
  getSessionUser,
  isUserAccountBlocked,
  resolveChatUploadPath,
  seedChatGroupsForState,
  type DbState,
} from './db.ts';
import type { StoredUser } from './seedData.ts';
import { isAdminRole } from './rbac.ts';
import type {
  ChatAttachmentMeta,
  ChatGroup,
  ChatGroupMember,
  ChatMessage,
  ChatMessageReaction,
  ChatModerationLog,
  ChatThreadSummary,
  ChatThreadType,
  ChatUserAccessRecord,
  ChatUserPreferences,
  OrderDiscussionDetail,
  OrderDiscussionStatus,
  UserRole,
} from '../src/types/index.ts';

type AuthedRequest = Request & { authUser?: StoredUser; authToken?: string };
type Middleware = (req: AuthedRequest, res: Response, next: NextFunction) => void;

export interface TeamChatDeps {
  requireAuth: Middleware;
  getTokenFromReq: (req: Request) => string | undefined;
  pushAudit: (
    state: DbState,
    actor: Pick<StoredUser, 'id' | 'name' | 'role'>,
    actionType: any,
    actionTitle: string,
    description: string,
    meta?: Record<string, any>
  ) => void;
  pushNotif: (state: DbState, payload: any) => void;
}

const EDIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;

const ALLOWED_ATTACHMENT_MIME: Record<string, { ext: string; kind: 'IMAGE' | 'DOCUMENT' }> = {
  'image/png': { ext: '.png', kind: 'IMAGE' },
  'image/jpeg': { ext: '.jpg', kind: 'IMAGE' },
  'image/jpg': { ext: '.jpg', kind: 'IMAGE' },
  'image/webp': { ext: '.webp', kind: 'IMAGE' },
  'image/gif': { ext: '.gif', kind: 'IMAGE' },
  'application/pdf': { ext: '.pdf', kind: 'DOCUMENT' },
  'text/plain': { ext: '.txt', kind: 'DOCUMENT' },
  'text/csv': { ext: '.csv', kind: 'DOCUMENT' },
  'application/msword': { ext: '.doc', kind: 'DOCUMENT' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { ext: '.docx', kind: 'DOCUMENT' },
  'application/vnd.ms-excel': { ext: '.xls', kind: 'DOCUMENT' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { ext: '.xlsx', kind: 'DOCUMENT' },
};

// Live WebSocket connection registry per authenticated internal employee
const userSockets = new Map<string, Set<WebSocket>>();

export function getOnlineChatUserIds(): string[] {
  const out: string[] = [];
  for (const [uid, sockets] of userSockets.entries()) {
    for (const s of sockets) {
      if (s.readyState === WebSocket.OPEN) {
        out.push(uid);
        break;
      }
    }
  }
  return out;
}

export function broadcastToUsers(userIds: string[] | 'ALL_STAFF', event: string, data: unknown): void {
  const frame = JSON.stringify({ event, data, timestamp: new Date().toISOString() });
  if (userIds === 'ALL_STAFF') {
    for (const sockets of userSockets.values()) {
      for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(frame);
        }
      }
    }
    return;
  }
  const uniq = new Set(userIds);
  for (const uid of uniq) {
    const sockets = userSockets.get(uid);
    if (!sockets) continue;
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(frame);
      }
    }
  }
}

function parseCookiesRaw(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) result[k] = decodeURIComponent(v);
  }
  return result;
}

export function initTeamChatWsServer(httpServer: http.Server): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname = '';
    let searchParams = new URLSearchParams();
    try {
      const parsed = new URL(req.url || '/', 'http://localhost');
      pathname = parsed.pathname;
      searchParams = parsed.searchParams;
    } catch {
      return;
    }

    if (pathname !== '/ws/chat') {
      return; // Preserve Vite HMR or any other WS paths
    }

    const cookies = parseCookiesRaw(req.headers.cookie);
    const token =
      searchParams.get('token') ||
      (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7).trim() : undefined) ||
      cookies['vyapar_session'];

    const user = getSessionUser(token);
    if (!user || user.role === 'RETAILER') {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    const wsState = loadState();
    if (!isUserChatAccessEnabled(user, wsState)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      if (user.role === 'RETAILER') {
        ws.close(4003, 'Shopkeepers cannot access internal team chat');
        return;
      }
      if (!userSockets.has(user.id)) userSockets.set(user.id, new Set());
      userSockets.get(user.id)!.add(ws);

      ws.send(
        JSON.stringify({
          event: 'chat:connected',
          data: { userId: user.id, onlineUserIds: getOnlineChatUserIds() },
          timestamp: new Date().toISOString(),
        })
      );
      broadcastToUsers('ALL_STAFF', 'chat:presence', { onlineUserIds: getOnlineChatUserIds() });

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg?.type === 'ping') {
            ws.send(JSON.stringify({ event: 'pong', timestamp: new Date().toISOString() }));
          }
        } catch {
          // ignore malformed heartbeat frames
        }
      });

      ws.on('close', () => {
        const set = userSockets.get(user.id);
        if (set) {
          set.delete(ws);
          if (set.size === 0) userSockets.delete(user.id);
        }
        broadcastToUsers('ALL_STAFF', 'chat:presence', { onlineUserIds: getOnlineChatUserIds() });
      });
    });
  });
}

function getUserPreferences(userId: string): ChatUserPreferences {
  const row = db
    .prepare('SELECT user_id, global_muted, muted_thread_keys_json, desktop_notifs_enabled, sound_enabled, updated_at FROM chat_user_preferences WHERE user_id = ?')
    .get(userId) as
    | {
        user_id: string;
        global_muted: number;
        muted_thread_keys_json: string;
        desktop_notifs_enabled: number;
        sound_enabled: number;
        updated_at: string;
      }
    | undefined;
  if (!row) {
    return {
      userId,
      globalMuted: false,
      mutedThreadKeys: [],
      desktopNotifsEnabled: true,
      soundEnabled: true,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    userId: row.user_id,
    globalMuted: Boolean(row.global_muted),
    mutedThreadKeys: JSON.parse(row.muted_thread_keys_json || '[]'),
    desktopNotifsEnabled: Boolean(row.desktop_notifs_enabled),
    soundEnabled: Boolean(row.sound_enabled),
    updatedAt: row.updated_at,
  };
}

export function ensureChatUserAccessSeeded(state: DbState): void {
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO chat_user_access (user_id, is_enabled, is_member_of_team_chat, updated_at)
     VALUES (?, 1, 1, ?)`
  );
  for (const u of state.users) {
    if (u.role === 'RETAILER') continue;
    stmt.run(u.id, now);
  }
}

export function isUserChatAccessEnabled(user: StoredUser, state: DbState): boolean {
  if (user.role === 'RETAILER') return false;
  if (isAdminRole(user.role)) return true;
  if (isUserAccountBlocked(user, state)) return false;
  ensureChatUserAccessSeeded(state);
  const row = db
    .prepare('SELECT is_enabled, is_member_of_team_chat FROM chat_user_access WHERE user_id = ?')
    .get(user.id) as { is_enabled: number; is_member_of_team_chat: number } | undefined;
  if (!row) return true;
  return Boolean(row.is_enabled) && Boolean(row.is_member_of_team_chat);
}

function getThreadParticipantUserIds(threadType: ChatThreadType, threadId: string, state: DbState): string[] {
  if (threadType === 'GROUP') {
    const rows = db
      .prepare('SELECT user_id FROM chat_group_members WHERE group_id = ?')
      .all(threadId) as Array<{ user_id: string }>;
    return rows.map((r) => r.user_id);
  }
  if (threadType === 'DIRECT') {
    const row = db
      .prepare('SELECT user_a_id, user_b_id FROM chat_direct_threads WHERE id = ?')
      .get(threadId) as { user_a_id: string; user_b_id: string } | undefined;
    return row ? [row.user_a_id, row.user_b_id] : [];
  }
  if (threadType === 'ORDER') {
    return state.users
      .filter((u) => u.role !== 'RETAILER' && isUserChatAccessEnabled(u, state))
      .map((u) => u.id);
  }
  return [];
}

function isUserAuthorizedForThread(user: StoredUser, threadType: ChatThreadType, threadId: string, state: DbState): boolean {
  if (user.role === 'RETAILER') return false;
  if (threadType === 'GROUP') {
    const member = db
      .prepare('SELECT 1 FROM chat_group_members WHERE group_id = ? AND user_id = ?')
      .get(threadId, user.id);
    if (member) return true;
    // Admin oversight access only to existing groups
    if (isAdminRole(user.role)) {
      const grp = db.prepare('SELECT 1 FROM chat_groups WHERE id = ?').get(threadId);
      return Boolean(grp);
    }
    return false;
  }
  if (threadType === 'DIRECT') {
    const row = db
      .prepare('SELECT user_a_id, user_b_id FROM chat_direct_threads WHERE id = ?')
      .get(threadId) as { user_a_id: string; user_b_id: string } | undefined;
    if (!row) return false;
    return row.user_a_id === user.id || row.user_b_id === user.id;
  }
  if (threadType === 'ORDER') {
    const ot = db.prepare('SELECT 1 FROM chat_order_threads WHERE id = ? OR order_id = ?').get(threadId, threadId);
    if (ot) return true;
    return state.orders.some((o) => o.id === threadId);
  }
  return false;
}

function formatAttachmentMeta(attRow: any): ChatAttachmentMeta | null {
  if (!attRow) return null;
  return {
    id: attRow.id,
    messageId: attRow.message_id || undefined,
    originalName: attRow.original_name,
    mimeType: attRow.mime_type,
    sizeBytes: attRow.size_bytes,
    kind: attRow.kind === 'IMAGE' ? 'IMAGE' : 'DOCUMENT',
    downloadUrl: `/api/chat/attachments/${encodeURIComponent(attRow.id)}`,
    uploadedById: attRow.uploaded_by_id,
    createdAt: attRow.created_at,
  };
}

function hydrateMessage(row: any, threadType: ChatThreadType, threadId: string): ChatMessage {
  const att = row.attachment_id
    ? db.prepare('SELECT * FROM chat_attachments WHERE id = ?').get(row.attachment_id)
    : null;
  let replyPreview: ChatMessage['replyToPreview'] = null;
  if (row.reply_to_message_id) {
    const rep = db
      .prepare('SELECT id, sender_name, body, deleted_at FROM chat_messages WHERE id = ?')
      .get(row.reply_to_message_id) as { id: string; sender_name: string; body: string; deleted_at: string | null } | undefined;
    if (rep) {
      replyPreview = {
        id: rep.id,
        senderName: rep.sender_name,
        body: rep.deleted_at ? '[Deleted message]' : rep.body.slice(0, 120),
      };
    }
  }
  const reads = db
    .prepare('SELECT user_id, last_read_at FROM chat_message_reads WHERE thread_type = ? AND thread_id = ?')
    .all(threadType, threadId) as Array<{ user_id: string; last_read_at: string }>;
  const readByUserIds = reads
    .filter((r) => r.last_read_at >= row.created_at)
    .map((r) => r.user_id);

  let reactions: ChatMessageReaction[] = [];
  try {
    reactions = JSON.parse(row.reactions_json || '[]');
  } catch {
    reactions = [];
  }
  let deliveredToUserIds: string[] = [];
  try {
    deliveredToUserIds = JSON.parse(row.delivered_to_json || '[]');
  } catch {
    deliveredToUserIds = [];
  }

  return {
    id: row.id,
    threadType: row.thread_type as ChatThreadType,
    threadId: row.thread_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    senderRole: row.sender_role as UserRole,
    messageType: row.message_type,
    body: row.deleted_at ? 'This message was deleted' : row.body,
    attachment: row.deleted_at ? null : formatAttachmentMeta(att),
    replyToMessageId: row.reply_to_message_id || undefined,
    replyToPreview: replyPreview,
    forwardedFromMessageId: row.forwarded_from_message_id || undefined,
    forwardedFromSenderName: row.forwarded_from_sender_name || undefined,
    orderId: row.order_id || undefined,
    orderNumber: row.order_number || undefined,
    isPinned: Boolean(row.is_pinned),
    pinnedByName: row.pinned_by_name || undefined,
    pinnedAt: row.pinned_at || undefined,
    reactions,
    readByUserIds,
    deliveredToUserIds,
    editedAt: row.edited_at || undefined,
    deletedAt: row.deleted_at || undefined,
    deletedById: row.deleted_by_id || undefined,
    deletedByName: row.deleted_by_name || undefined,
    deleteReason: row.delete_reason || undefined,
    createdAt: row.created_at,
  };
}

function logChatModeration(
  actor: Pick<StoredUser, 'id' | 'name' | 'role'>,
  action: string,
  details: string,
  extra?: { threadType?: ChatThreadType; threadId?: string; messageId?: string }
) {
  db.prepare(
    `INSERT INTO chat_moderation_logs (id, action, actor_id, actor_name, actor_role, thread_type, thread_id, message_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `cmod-${crypto.randomUUID().slice(0, 10)}`,
    action,
    actor.id,
    actor.name,
    actor.role,
    extra?.threadType || null,
    extra?.threadId || null,
    extra?.messageId || null,
    details,
    new Date().toISOString()
  );
}

export function computeUserTotalChatUnread(user: StoredUser, state: DbState): number {
  if (user.role === 'RETAILER') return 0;
  seedChatGroupsForState(state);
  const prefs = getUserPreferences(user.id);
  const muted = new Set(prefs.mutedThreadKeys || []);
  let total = 0;

  // Groups
  const memberGroups = db
    .prepare('SELECT group_id FROM chat_group_members WHERE user_id = ?')
    .all(user.id) as Array<{ group_id: string }>;
  for (const mg of memberGroups) {
    if (muted.has(`GROUP:${mg.group_id}`)) continue;
    const readRow = db
      .prepare('SELECT last_read_at FROM chat_message_reads WHERE thread_type = ? AND thread_id = ? AND user_id = ?')
      .get('GROUP', mg.group_id, user.id) as { last_read_at: string } | undefined;
    const unread = db
      .prepare(
        'SELECT COUNT(*) as cnt FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND sender_id != ? AND deleted_at IS NULL AND created_at > ?'
      )
      .get('GROUP', mg.group_id, user.id, readRow?.last_read_at || '') as { cnt: number };
    total += unread?.cnt || 0;
  }

  // Direct threads
  const directs = db
    .prepare('SELECT id FROM chat_direct_threads WHERE user_a_id = ? OR user_b_id = ?')
    .all(user.id, user.id) as Array<{ id: string }>;
  for (const dt of directs) {
    if (muted.has(`DIRECT:${dt.id}`)) continue;
    const readRow = db
      .prepare('SELECT last_read_at FROM chat_message_reads WHERE thread_type = ? AND thread_id = ? AND user_id = ?')
      .get('DIRECT', dt.id, user.id) as { last_read_at: string } | undefined;
    const unread = db
      .prepare(
        'SELECT COUNT(*) as cnt FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND sender_id != ? AND deleted_at IS NULL AND created_at > ?'
      )
      .get('DIRECT', dt.id, user.id, readRow?.last_read_at || '') as { cnt: number };
    total += unread?.cnt || 0;
  }

  // Order threads
  const orderThreads = db.prepare('SELECT id FROM chat_order_threads').all() as Array<{ id: string }>;
  for (const ot of orderThreads) {
    if (muted.has(`ORDER:${ot.id}`)) continue;
    const readRow = db
      .prepare('SELECT last_read_at FROM chat_message_reads WHERE thread_type = ? AND thread_id = ? AND user_id = ?')
      .get('ORDER', ot.id, user.id) as { last_read_at: string } | undefined;
    const unread = db
      .prepare(
        'SELECT COUNT(*) as cnt FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND sender_id != ? AND deleted_at IS NULL AND created_at > ?'
      )
      .get('ORDER', ot.id, user.id, readRow?.last_read_at || '') as { cnt: number };
    total += unread?.cnt || 0;
  }

  return total;
}

export function registerTeamChatRoutes(app: Express, deps: TeamChatDeps) {
  const { requireAuth, getTokenFromReq, pushAudit, pushNotif } = deps;

  const requireInternalEmployee: Middleware = (req, res, next) => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.role === 'RETAILER') {
      res.status(403).json({
        error: 'Access Denied: Monika Team Chat is restricted strictly to internal Monika Industries employees.',
      });
      return;
    }
    const st = loadState();
    if (!isUserChatAccessEnabled(user, st)) {
      res.status(403).json({
        error: 'Your Monika Team Chat access is currently deactivated or removed by Admin.',
      });
      return;
    }
    next();
  };

  const hydrateOrderDiscussionDetail = (ot: any, state: DbState): OrderDiscussionDetail => {
    const liveOrder = state.orders.find((o) => o.id === ot.order_id);
    let targetRoles: UserRole[] = [];
    let targetEmployeeIds: string[] = [];
    try {
      targetRoles = JSON.parse(ot.target_roles_json || '[]');
    } catch {
      targetRoles = [];
    }
    try {
      targetEmployeeIds = JSON.parse(ot.target_employee_ids_json || '[]');
    } catch {
      targetEmployeeIds = [];
    }
    const msgStats = db
      .prepare('SELECT COUNT(*) as cnt FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND deleted_at IS NULL')
      .get('ORDER', ot.id) as { cnt: number };
    const lastMsg = db
      .prepare('SELECT body, sender_name, created_at FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1')
      .get('ORDER', ot.id) as { body: string; sender_name: string; created_at: string } | undefined;
    const status = (ot.status || 'PENDING_DISCUSSION') as OrderDiscussionStatus;
    const lastAct = ot.last_activity_at || lastMsg?.created_at || ot.updated_at || ot.created_at;
    const ageHours = (Date.now() - Date.parse(lastAct || ot.created_at)) / 3600000;
    const isOverdue = status !== 'SOLVED' && ageHours >= 4;
    const raiser = state.users.find((u) => u.id === (ot.raised_by_id || ot.created_by_id));
    return {
      id: ot.id,
      orderId: ot.order_id,
      orderNumber: liveOrder?.orderNumber || ot.order_number,
      shopName: liveOrder?.retailerName || ot.shop_name,
      busyInvoiceNumber: liveOrder?.busyInvoiceNumber,
      orderSource: liveOrder?.placedByRole || ot.order_source,
      orderStatus: liveOrder?.status || ot.order_status,
      status,
      raisedById: ot.raised_by_id || ot.created_by_id,
      raisedByName: ot.raised_by_name || raiser?.name || 'Staff',
      raisedByRole: (ot.raised_by_role || raiser?.role || 'BILLER') as UserRole,
      targetRoles,
      targetEmployeeIds,
      assignedResponderId: ot.assigned_responder_id || undefined,
      assignedResponderName: ot.assigned_responder_name || undefined,
      assignedResponderRole: ot.assigned_responder_role ? (ot.assigned_responder_role as UserRole) : undefined,
      solvedById: ot.solved_by_id || undefined,
      solvedByName: ot.solved_by_name || undefined,
      solvedAt: ot.solved_at || undefined,
      resolutionNote: ot.resolution_note || undefined,
      reopenReason: ot.reopen_reason || undefined,
      reopenedById: ot.reopened_by_id || undefined,
      reopenedByName: ot.reopened_by_name || undefined,
      reopenedAt: ot.reopened_at || undefined,
      createdAt: ot.created_at,
      updatedAt: ot.updated_at || undefined,
      lastActivityAt: lastAct,
      messageCount: Number(msgStats?.cnt || 0),
      lastMessagePreview: lastMsg ? `${lastMsg.sender_name}: ${lastMsg.body.slice(0, 90)}` : undefined,
      isOverdue,
    };
  };

  const buildChatSummaryForUser = (user: StoredUser, state: DbState) => {
    seedChatGroupsForState(state);
    const prefs = getUserPreferences(user.id);
    const mutedSet = new Set(prefs.mutedThreadKeys || []);
    const onlineSet = new Set(getOnlineChatUserIds());
    const threads: ChatThreadSummary[] = [];
    const groups: ChatGroup[] = [];

    // 1. Groups
    const groupRows = db
      .prepare('SELECT * FROM chat_groups ORDER BY is_system_default DESC, created_at ASC')
      .all() as any[];

    for (const g of groupRows) {
      const memRows = db
        .prepare('SELECT user_id, is_group_admin, joined_at FROM chat_group_members WHERE group_id = ?')
        .all(g.id) as Array<{ user_id: string; is_group_admin: number; joined_at: string }>;
      const isMember = memRows.some((m) => m.user_id === user.id);
      if (!isMember && !isAdminRole(user.role)) continue;

      const hydratedMembers: ChatGroupMember[] = memRows.map((m) => {
        const u = state.users.find((x) => x.id === m.user_id);
        return {
          groupId: g.id,
          userId: m.user_id,
          userName: u?.name || m.user_id,
          userRole: (u?.role || 'BILLER') as UserRole,
          isGroupAdmin: Boolean(m.is_group_admin),
          joinedAt: m.joined_at,
          isActive: u ? !isUserAccountBlocked(u, state) : false,
        };
      });

      groups.push({
        id: g.id,
        slug: g.slug || undefined,
        name: g.name,
        description: g.description || undefined,
        photoUrl: g.photo_url || undefined,
        category: g.category || 'CUSTOM',
        adminOnlySend: Boolean(g.admin_only_send),
        isAnnouncementOnly: Boolean(g.is_announcement_only),
        allowDocsSend: g.allow_docs_send !== undefined ? Boolean(g.allow_docs_send) : true,
        allowAnnouncements: g.allow_announcements !== undefined ? Boolean(g.allow_announcements) : true,
        isSystemDefault: Boolean(g.is_system_default),
        retentionDays: g.retention_days || 365,
        isArchived: Boolean(g.is_archived),
        createdById: g.created_by_id,
        createdByName: g.created_by_name,
        createdAt: g.created_at,
        updatedAt: g.updated_at || undefined,
        members: hydratedMembers,
      });

      const lastRow = db
        .prepare('SELECT id, sender_id, sender_name, body, message_type, created_at, deleted_at FROM chat_messages WHERE thread_type = ? AND thread_id = ? ORDER BY created_at DESC LIMIT 1')
        .get('GROUP', g.id) as any;
      const readRow = db
        .prepare('SELECT last_read_at FROM chat_message_reads WHERE thread_type = ? AND thread_id = ? AND user_id = ?')
        .get('GROUP', g.id, user.id) as { last_read_at: string } | undefined;
      const unreadRow = isMember
        ? (db
            .prepare('SELECT COUNT(*) as cnt FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND sender_id != ? AND deleted_at IS NULL AND created_at > ?')
            .get('GROUP', g.id, user.id, readRow?.last_read_at || '') as { cnt: number })
        : { cnt: 0 };

      threads.push({
        threadKey: `GROUP:${g.id}`,
        threadType: 'GROUP',
        threadId: g.id,
        title: g.name,
        subtitle: g.description || `${hydratedMembers.length} members`,
        avatarText: g.name.slice(0, 2).toUpperCase(),
        photoUrl: g.photo_url || undefined,
        category: g.category,
        unreadCount: unreadRow?.cnt || 0,
        isMuted: mutedSet.has(`GROUP:${g.id}`),
        isArchived: Boolean(g.is_archived),
        adminOnlySend: Boolean(g.admin_only_send),
        isAnnouncementOnly: Boolean(g.is_announcement_only),
        memberCount: hydratedMembers.length,
        lastMessage: lastRow
          ? {
              id: lastRow.id,
              senderId: lastRow.sender_id,
              senderName: lastRow.sender_name,
              body: lastRow.deleted_at ? 'Deleted message' : lastRow.body,
              messageType: lastRow.message_type,
              createdAt: lastRow.created_at,
              deletedAt: lastRow.deleted_at || undefined,
            }
          : null,
      });
    }

    // 2. Direct 1:1 threads
    const directRows = db
      .prepare('SELECT * FROM chat_direct_threads WHERE user_a_id = ? OR user_b_id = ? ORDER BY created_at DESC')
      .all(user.id, user.id) as Array<{ id: string; user_a_id: string; user_b_id: string; created_at: string }>;

    for (const d of directRows) {
      const otherId = d.user_a_id === user.id ? d.user_b_id : d.user_a_id;
      const other = state.users.find((u) => u.id === otherId);
      const lastRow = db
        .prepare('SELECT id, sender_id, sender_name, body, message_type, created_at, deleted_at FROM chat_messages WHERE thread_type = ? AND thread_id = ? ORDER BY created_at DESC LIMIT 1')
        .get('DIRECT', d.id) as any;
      const readRow = db
        .prepare('SELECT last_read_at FROM chat_message_reads WHERE thread_type = ? AND thread_id = ? AND user_id = ?')
        .get('DIRECT', d.id, user.id) as { last_read_at: string } | undefined;
      const unreadRow = db
        .prepare('SELECT COUNT(*) as cnt FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND sender_id != ? AND deleted_at IS NULL AND created_at > ?')
        .get('DIRECT', d.id, user.id, readRow?.last_read_at || '') as { cnt: number };

      threads.push({
        threadKey: `DIRECT:${d.id}`,
        threadType: 'DIRECT',
        threadId: d.id,
        title: other?.name || otherId,
        subtitle: other ? `${other.role.replace(/_/g, ' ')}${isUserAccountBlocked(other, state) ? ' (Inactive)' : ''}` : 'Former Staff',
        avatarText: (other?.name || 'ST').slice(0, 2).toUpperCase(),
        photoUrl: other?.avatar,
        unreadCount: unreadRow?.cnt || 0,
        isMuted: mutedSet.has(`DIRECT:${d.id}`),
        otherUserId: otherId,
        otherUserRole: other?.role,
        otherUserOnline: onlineSet.has(otherId),
        lastMessage: lastRow
          ? {
              id: lastRow.id,
              senderId: lastRow.sender_id,
              senderName: lastRow.sender_name,
              body: lastRow.deleted_at ? 'Deleted message' : lastRow.body,
              messageType: lastRow.message_type,
              createdAt: lastRow.created_at,
              deletedAt: lastRow.deleted_at || undefined,
            }
          : null,
      });
    }

    // 3. Order-linked discussions
    const orderRows = db.prepare('SELECT * FROM chat_order_threads ORDER BY updated_at DESC, created_at DESC').all() as any[];
    for (const ot of orderRows) {
      const liveOrder = state.orders.find((o) => o.id === ot.order_id);
      const lastRow = db
        .prepare('SELECT id, sender_id, sender_name, body, message_type, created_at, deleted_at FROM chat_messages WHERE thread_type = ? AND thread_id = ? ORDER BY created_at DESC LIMIT 1')
        .get('ORDER', ot.id) as any;
      const readRow = db
        .prepare('SELECT last_read_at FROM chat_message_reads WHERE thread_type = ? AND thread_id = ? AND user_id = ?')
        .get('ORDER', ot.id, user.id) as { last_read_at: string } | undefined;
      const unreadRow = db
        .prepare('SELECT COUNT(*) as cnt FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND sender_id != ? AND deleted_at IS NULL AND created_at > ?')
        .get('ORDER', ot.id, user.id, readRow?.last_read_at || '') as { cnt: number };

      const disc = hydrateOrderDiscussionDetail(ot, state);
      threads.push({
        threadKey: `ORDER:${ot.id}`,
        threadType: 'ORDER',
        threadId: ot.id,
        title: `Order ${liveOrder?.orderNumber || ot.order_number}`,
        subtitle: `${liveOrder?.retailerName || ot.shop_name} · ${(liveOrder?.status || ot.order_status || '').replace(/_/g, ' ')}`,
        avatarText: 'OR',
        unreadCount: unreadRow?.cnt || 0,
        isMuted: mutedSet.has(`ORDER:${ot.id}`),
        orderId: ot.order_id,
        orderNumber: liveOrder?.orderNumber || ot.order_number,
        orderShopName: liveOrder?.retailerName || ot.shop_name,
        orderSource: liveOrder?.placedByRole || ot.order_source,
        orderStatus: liveOrder?.status || ot.order_status,
        orderDiscussionStatus: disc.status,
        targetRoles: disc.targetRoles,
        targetEmployeeIds: disc.targetEmployeeIds,
        assignedResponderId: disc.assignedResponderId,
        assignedResponderName: disc.assignedResponderName,
        assignedResponderRole: disc.assignedResponderRole,
        raisedById: disc.raisedById,
        raisedByName: disc.raisedByName,
        raisedByRole: disc.raisedByRole,
        lastActivityAt: disc.lastActivityAt,
        lastMessage: lastRow
          ? {
              id: lastRow.id,
              senderId: lastRow.sender_id,
              senderName: lastRow.sender_name,
              body: lastRow.deleted_at ? 'Deleted message' : lastRow.body,
              messageType: lastRow.message_type,
              createdAt: lastRow.created_at,
              deletedAt: lastRow.deleted_at || undefined,
            }
          : null,
      });
    }

    const staffDirectory = state.users
      .filter((u) => u.role !== 'RETAILER' && isUserChatAccessEnabled(u, state))
      .map((u) => ({
        id: u.id,
        name: u.name,
        role: u.role,
        employeeId: u.employeeId,
        avatar: u.avatar,
        online: onlineSet.has(u.id),
      }));

    const totalUnread = threads.reduce((s, t) => s + (t.isMuted ? 0 : t.unreadCount), 0);
    return {
      threads,
      groups,
      staffDirectory,
      preferences: prefs,
      onlineUserIds: Array.from(onlineSet),
      totalUnread,
      totalUnreadCount: totalUnread,
    };
  };

  // ===========================================================================
  // GET /api/chat/bootstrap
  // ===========================================================================
  app.get('/api/chat/bootstrap', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    res.json(buildChatSummaryForUser(user, state));
  });

  // ===========================================================================
  // GET /api/chat/threads/:threadType/:threadId/messages
  // ===========================================================================
  app.get('/api/chat/threads/:threadType/:threadId/messages', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const threadType = String(req.params.threadType).toUpperCase() as ChatThreadType;
    const threadId = String(req.params.threadId);
    const searchQ = String(req.query.search || req.query.q || '').trim().toLowerCase();
    const pinnedOnly = String(req.query.pinnedOnly || '') === '1';
    const state = loadState();

    if (!['GROUP', 'DIRECT', 'ORDER'].includes(threadType)) {
      res.status(400).json({ error: 'Invalid thread type.' });
      return;
    }
    if (!isUserAuthorizedForThread(user, threadType, threadId, state)) {
      res.status(403).json({ error: 'You are not a member or participant of this conversation.' });
      return;
    }

    const rows = db
      .prepare('SELECT * FROM chat_messages WHERE thread_type = ? AND thread_id = ? ORDER BY created_at ASC LIMIT 400')
      .all(threadType, threadId) as any[];

    // Record delivery for current employee
    const updateDelivery = db.prepare('UPDATE chat_messages SET delivered_to_json = ? WHERE id = ?');
    for (const r of rows) {
      let arr: string[] = [];
      try {
        arr = JSON.parse(r.delivered_to_json || '[]');
      } catch {
        arr = [];
      }
      if (!arr.includes(user.id)) {
        arr.push(user.id);
        updateDelivery.run(JSON.stringify(arr), r.id);
        r.delivered_to_json = JSON.stringify(arr);
      }
    }

    let messages = rows.map((r) => hydrateMessage(r, threadType, threadId));
    if (pinnedOnly) {
      messages = messages.filter((m) => Boolean(m.isPinned) && !m.deletedAt);
    }
    if (searchQ) {
      messages = messages.filter(
        (m) =>
          m.body.toLowerCase().includes(searchQ) ||
          m.senderName.toLowerCase().includes(searchQ) ||
          (m.attachment?.originalName || '').toLowerCase().includes(searchQ)
      );
    }

    let groupDetails: { group: ChatGroup; members: ChatGroupMember[] } | null = null;
    if (threadType === 'GROUP') {
      const g = db.prepare('SELECT * FROM chat_groups WHERE id = ?').get(threadId) as any;
      if (g) {
        const memRows = db
          .prepare('SELECT user_id, is_group_admin, joined_at FROM chat_group_members WHERE group_id = ?')
          .all(g.id) as Array<{ user_id: string; is_group_admin: number; joined_at: string }>;
        const members: ChatGroupMember[] = memRows.map((m) => {
          const u = state.users.find((x) => x.id === m.user_id);
          return {
            groupId: g.id,
            userId: m.user_id,
            userName: u?.name || m.user_id,
            userRole: (u?.role || 'BILLER') as UserRole,
            isGroupAdmin: Boolean(m.is_group_admin),
            joinedAt: m.joined_at,
            isActive: u ? !isUserAccountBlocked(u, state) : false,
          };
        });
        groupDetails = {
          group: {
            id: g.id,
            slug: g.slug || undefined,
            name: g.name,
            description: g.description || undefined,
            photoUrl: g.photo_url || undefined,
            category: g.category || 'CUSTOM',
            adminOnlySend: Boolean(g.admin_only_send),
            isAnnouncementOnly: Boolean(g.is_announcement_only),
            allowDocsSend: g.allow_docs_send !== undefined ? Boolean(g.allow_docs_send) : true,
            allowAnnouncements: g.allow_announcements !== undefined ? Boolean(g.allow_announcements) : true,
            isSystemDefault: Boolean(g.is_system_default),
            retentionDays: g.retention_days || 365,
            isArchived: Boolean(g.is_archived),
            createdById: g.created_by_id,
            createdByName: g.created_by_name,
            createdAt: g.created_at,
            updatedAt: g.updated_at || undefined,
            members,
          },
          members,
        };
      }
    }

    let orderDetails: (OrderDiscussionDetail & {
      village?: string;
      busyInvoiceNumber?: string;
      status: string;
      discussionStatus: OrderDiscussionStatus;
    }) | null = null;
    if (threadType === 'ORDER') {
      const ot = db.prepare('SELECT * FROM chat_order_threads WHERE id = ?').get(threadId) as any;
      if (ot) {
        const liveOrder = state.orders.find((o) => o.id === ot.order_id);
        const detail = hydrateOrderDiscussionDetail(ot, state);
        orderDetails = {
          ...detail,
          village: liveOrder?.village,
          busyInvoiceNumber: liveOrder?.busyInvoiceNumber,
          status: liveOrder?.status || ot.order_status,
          discussionStatus: detail.status,
        };
      }
    }

    res.json({ messages, groupDetails, orderDetails });
  });

  // ===========================================================================
  // POST /api/chat/threads/:threadType/:threadId/messages
  // ===========================================================================
  app.post('/api/chat/threads/:threadType/:threadId/messages', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const threadType = String(req.params.threadType).toUpperCase() as ChatThreadType;
    const threadId = String(req.params.threadId);
    const state = loadState();

    if (!['GROUP', 'DIRECT', 'ORDER'].includes(threadType)) {
      res.status(400).json({ error: 'Invalid thread type.' });
      return;
    }
    if (!isUserAuthorizedForThread(user, threadType, threadId, state)) {
      res.status(403).json({ error: 'You are not authorized to post in this thread.' });
      return;
    }

    if (threadType === 'GROUP') {
      const grp = db.prepare('SELECT * FROM chat_groups WHERE id = ?').get(threadId) as any;
      if (!grp) {
        res.status(404).json({ error: 'Group not found.' });
        return;
      }
      if (grp.is_archived) {
        res.status(400).json({ error: 'This group has been archived.' });
        return;
      }
      const memRow = db
        .prepare('SELECT is_group_admin FROM chat_group_members WHERE group_id = ? AND user_id = ?')
        .get(threadId, user.id) as { is_group_admin: number } | undefined;
      if (!memRow && !isAdminRole(user.role)) {
        res.status(403).json({ error: 'Only group members can send messages here.' });
        return;
      }
      if ((grp.admin_only_send || grp.is_announcement_only) && !isAdminRole(user.role) && !memRow?.is_group_admin) {
        res.status(403).json({ error: 'Only Group Administrators / Admin can send messages in this group.' });
        return;
      }
      const bCheck = req.body || {};
      const wantsAnnouncement = bCheck.messageType === 'ANNOUNCEMENT';
      if (wantsAnnouncement) {
        const allowAnn = grp.allow_announcements === undefined ? true : Boolean(grp.allow_announcements);
        if (!isAdminRole(user.role) && (!allowAnn || !memRow?.is_group_admin)) {
          res.status(403).json({ error: 'Posting announcements in this group is restricted by Admin.' });
          return;
        }
      }
      const hasIncomingFile = Boolean((bCheck.attachmentDataUrl && bCheck.attachmentName) || (bCheck.attachment?.dataBase64 && bCheck.attachment?.fileName));
      if (hasIncomingFile && grp.allow_docs_send === 0 && !isAdminRole(user.role) && !memRow?.is_group_admin) {
        res.status(403).json({ error: 'Sending documents/attachments in this group is disabled by Admin.' });
        return;
      }
    }

    const b = req.body || {};
    const rawBody = String(b.body || '').trim();
    let forwardedFromMessageId: string | null = null;
    let forwardedFromSenderName: string | null = null;
    const fwdId = b.forwardFromMessageId || b.forwardedFromMessageId;
    if (fwdId) {
      const origMsg = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(String(fwdId)) as any;
      if (origMsg && !origMsg.deleted_at) {
        forwardedFromMessageId = origMsg.id;
        forwardedFromSenderName = origMsg.sender_name;
      }
    }

    // Handle optional secure file upload (either attachmentDataUrl+attachmentName OR attachment object)
    let attachmentId: string | null = null;
    let inferredType: ChatMessage['messageType'] = b.messageType === 'ANNOUNCEMENT' && isAdminRole(user.role) ? 'ANNOUNCEMENT' : 'TEXT';

    let incomingOriginalName: string | null = null;
    let incomingMimeType: string | null = null;
    let incomingBase64: string | null = null;

    if (b.attachmentDataUrl && b.attachmentName) {
      const dataUrl = String(b.attachmentDataUrl);
      const match = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Invalid file upload format.' });
        return;
      }
      incomingOriginalName = pathSafeFileName(String(b.attachmentName));
      incomingMimeType = match[1].toLowerCase();
      incomingBase64 = match[2];
    } else if (b.attachment && b.attachment.dataBase64 && b.attachment.fileName) {
      incomingOriginalName = pathSafeFileName(String(b.attachment.fileName));
      incomingMimeType = String(b.attachment.mimeType || 'application/octet-stream').toLowerCase();
      incomingBase64 = String(b.attachment.dataBase64);
    }

    if (incomingOriginalName && incomingMimeType && incomingBase64) {
      const allowed = ALLOWED_ATTACHMENT_MIME[incomingMimeType];
      if (!allowed) {
        res.status(400).json({ error: `Unsupported file type: ${incomingMimeType}. Allowed: PNG, JPG, WEBP, GIF, PDF, TXT, CSV, DOC/XLS.` });
        return;
      }
      const buf = Buffer.from(incomingBase64, 'base64');
      if (buf.byteLength === 0 || buf.byteLength > MAX_ATTACHMENT_BYTES) {
        res.status(400).json({ error: 'Attachment exceeds maximum 8MB limit.' });
        return;
      }
      const attUuid = `att-${crypto.randomUUID()}`;
      const storageName = `${crypto.randomUUID()}${allowed.ext}`;
      const absPath = resolveChatUploadPath(storageName);
      fs.writeFileSync(absPath, buf);

      attachmentId = attUuid;
      inferredType = allowed.kind === 'IMAGE' ? 'IMAGE' : 'DOCUMENT';
      const nowAtt = new Date().toISOString();
      db.prepare(
        `INSERT INTO chat_attachments (id, message_id, thread_type, thread_id, original_name, storage_name, mime_type, size_bytes, kind, uploaded_by_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(attUuid, null, threadType, threadId, incomingOriginalName, storageName, incomingMimeType, buf.byteLength, allowed.kind, user.id, nowAtt);
    }

    if (!rawBody && !attachmentId) {
      res.status(400).json({ error: 'Message text or attachment is required.' });
      return;
    }

    const now = new Date().toISOString();
    const msgId = `cmsg-${crypto.randomUUID().slice(0, 12)}`;
    let orderId: string | null = null;
    let orderNumber: string | null = null;
    let orderThreadSnapshot: any = null;
    if (threadType === 'ORDER') {
      const ot = db.prepare('SELECT * FROM chat_order_threads WHERE id = ?').get(threadId) as any;
      if (ot) {
        orderId = ot.order_id;
        orderNumber = ot.order_number;
        orderThreadSnapshot = ot;
        let nextStatus = ot.status || 'PENDING_DISCUSSION';
        const targetRoles: string[] = (() => {
          try { return JSON.parse(ot.target_roles_json || '[]'); } catch { return []; }
        })();
        const targetEmps: string[] = (() => {
          try { return JSON.parse(ot.target_employee_ids_json || '[]'); } catch { return []; }
        })();
        const isTargetResponder = targetEmps.includes(user.id) || targetRoles.includes(user.role);
        if (nextStatus !== 'SOLVED') {
          if (isTargetResponder) {
            nextStatus = 'IN_DISCUSSION';
          } else if (user.id === ot.raised_by_id || user.id === ot.created_by_id) {
            nextStatus = 'WAITING_FOR_REPLY';
          } else if (nextStatus === 'PENDING_DISCUSSION' || nextStatus === 'REOPENED') {
            nextStatus = 'IN_DISCUSSION';
          }
        }
        db.prepare('UPDATE chat_order_threads SET updated_at = ?, last_activity_at = ?, status = ? WHERE id = ?').run(
          now,
          now,
          nextStatus,
          threadId
        );
      }
    }

    const replyToId = b.replyToMessageId ? String(b.replyToMessageId) : null;
    db.prepare(
      `INSERT INTO chat_messages (
        id, thread_type, thread_id, sender_id, sender_name, sender_role, message_type,
        body, attachment_id, reply_to_message_id, forwarded_from_message_id, forwarded_from_sender_name,
        order_id, order_number, is_pinned, reactions_json, delivered_to_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '[]', ?, ?)`
    ).run(
      msgId,
      threadType,
      threadId,
      user.id,
      user.name,
      user.role,
      inferredType,
      rawBody || (attachmentId ? `Shared attachment` : ''),
      attachmentId,
      replyToId,
      forwardedFromMessageId,
      forwardedFromSenderName,
      orderId,
      orderNumber,
      JSON.stringify([user.id]),
      now
    );

    if (attachmentId) {
      db.prepare('UPDATE chat_attachments SET message_id = ? WHERE id = ?').run(msgId, attachmentId);
    }
    db.prepare(
      `INSERT OR REPLACE INTO chat_message_reads (thread_type, thread_id, user_id, last_read_message_id, last_read_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(threadType, threadId, user.id, msgId, now);

    const savedRow = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(msgId);
    const hydrated = hydrateMessage(savedRow, threadType, threadId);

    const participants = getThreadParticipantUserIds(threadType, threadId, state);
    broadcastToUsers(participants, 'chat:message', {
      threadType,
      threadId,
      message: hydrated,
    });

    if (threadType === 'DIRECT') {
      const otherId = participants.find((id) => id !== user.id);
      if (otherId) {
        const otherPrefs = getUserPreferences(otherId);
        if (!otherPrefs.globalMuted && !otherPrefs.mutedThreadKeys.includes(`DIRECT:${threadId}`)) {
          pushNotif(state, {
            title: `Team Message from ${user.name}`,
            message: rawBody.slice(0, 120) || 'Sent an attachment',
            hindiMessage: `${user.name} का नया संदेश: ${(rawBody || 'फ़ाइल भेजी गई').slice(0, 100)}`,
            type: 'GENERAL',
            targetUserId: otherId,
            relatedId: threadId,
          });
          saveState(state);
        }
      }
    } else if (threadType === 'ORDER') {
      const targetRoles: string[] = (() => {
        try { return JSON.parse(orderThreadSnapshot?.target_roles_json || '[]'); } catch { return []; }
      })();
      const targetEmps: string[] = (() => {
        try { return JSON.parse(orderThreadSnapshot?.target_employee_ids_json || '[]'); } catch { return []; }
      })();
      const notifyRecipients = new Set<string>([
        ...targetEmps,
        ...(orderThreadSnapshot?.raised_by_id ? [String(orderThreadSnapshot.raised_by_id)] : []),
        ...(orderThreadSnapshot?.assigned_responder_id ? [String(orderThreadSnapshot.assigned_responder_id)] : []),
      ]);
      for (const u of state.users) {
        if (u.role !== 'RETAILER' && targetRoles.includes(u.role) && isUserChatAccessEnabled(u, state)) {
          notifyRecipients.add(u.id);
        }
      }
      notifyRecipients.delete(user.id);
      if (notifyRecipients.size > 0) {
        for (const rid of notifyRecipients) {
          pushNotif(state, {
            title: `Order Discussion (${orderNumber})`,
            message: `${user.name}: ${(rawBody || 'Attachment').slice(0, 110)}`,
            hindiMessage: `ऑर्डर ${orderNumber} चर्चा — ${user.name}: ${(rawBody || 'फ़ाइल').slice(0, 100)}`,
            type: 'ORDER',
            targetUserId: rid,
            relatedId: orderId || threadId,
          });
        }
      } else {
        pushNotif(state, {
          title: `Order Discussion (${orderNumber})`,
          message: `${user.name}: ${(rawBody || 'Attachment').slice(0, 110)}`,
          hindiMessage: `ऑर्डर ${orderNumber} चैट — ${user.name}: ${(rawBody || 'फ़ाइल').slice(0, 100)}`,
          type: 'ORDER',
          targetRole: 'ALL',
          relatedId: orderId || threadId,
        });
      }
      saveState(state);
    } else if (inferredType === 'ANNOUNCEMENT') {
      pushNotif(state, {
        title: `Admin Announcement`,
        message: `${user.name}: ${(rawBody || 'Attachment').slice(0, 110)}`,
        hindiMessage: `घोषणा — ${user.name}: ${(rawBody || 'फ़ाइल').slice(0, 100)}`,
        type: 'WARNING',
        targetRole: 'ALL',
        relatedId: threadId,
      });
      saveState(state);
    }

    res.status(201).json({ message: hydrated });
  });

  // ===========================================================================
  // MARK READ
  // ===========================================================================
  app.post('/api/chat/threads/:threadType/:threadId/read', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const threadType = String(req.params.threadType).toUpperCase() as ChatThreadType;
    const threadId = String(req.params.threadId);
    const state = loadState();
    if (!isUserAuthorizedForThread(user, threadType, threadId, state)) {
      res.status(403).json({ error: 'Not authorized for thread.' });
      return;
    }
    const now = new Date().toISOString();
    const lastRow = db
      .prepare('SELECT id FROM chat_messages WHERE thread_type = ? AND thread_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(threadType, threadId) as { id: string } | undefined;

    db.prepare(
      `INSERT OR REPLACE INTO chat_message_reads (thread_type, thread_id, user_id, last_read_message_id, last_read_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(threadType, threadId, user.id, lastRow?.id || null, now);

    const participants = getThreadParticipantUserIds(threadType, threadId, state);
    broadcastToUsers(participants, 'chat:read_receipt', {
      threadType,
      threadId,
      userId: user.id,
      readAt: now,
    });
    const totalUnreadCount = computeUserTotalChatUnread(user, state);
    res.json({ success: true, readAt: now, totalUnreadCount });
  });

  // ===========================================================================
  // EDIT OWN MESSAGE (WITHIN 15-MINUTE WINDOW) & SOFT DELETE + PIN + REACT
  // ===========================================================================
  app.patch('/api/chat/messages/:messageId', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const row = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(req.params.messageId) as any;
    if (!row) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    if (row.sender_id !== user.id) {
      res.status(403).json({ error: 'You can only edit your own messages.' });
      return;
    }
    if (row.deleted_at) {
      res.status(400).json({ error: 'Deleted messages cannot be edited.' });
      return;
    }
    if (Date.now() - Date.parse(row.created_at) > EDIT_WINDOW_MS) {
      res.status(400).json({ error: 'Message edit window (15 minutes) has expired.' });
      return;
    }
    const newBody = String(req.body?.body || '').trim();
    if (!newBody) {
      res.status(400).json({ error: 'Updated message body cannot be empty.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE chat_messages SET body = ?, edited_at = ? WHERE id = ?').run(newBody, now, row.id);
    const updated = hydrateMessage({ ...row, body: newBody, edited_at: now }, row.thread_type, row.thread_id);
    const state = loadState();
    broadcastToUsers(getThreadParticipantUserIds(row.thread_type, row.thread_id, state), 'chat:message_edited', {
      threadType: row.thread_type,
      threadId: row.thread_id,
      message: updated,
    });
    res.json({ message: updated });
  });

  app.delete('/api/chat/messages/:messageId', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const row = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(req.params.messageId) as any;
    if (!row) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const canDelete = row.sender_id === user.id || isAdminRole(user.role);
    if (!canDelete) {
      res.status(403).json({ error: 'Only the sender or an Admin can delete this message.' });
      return;
    }
    const now = new Date().toISOString();
    const deleteReason = String(req.body?.reason || (isAdminRole(user.role) && row.sender_id !== user.id ? 'Removed by Admin moderation' : 'Deleted by sender')).trim();
    db.prepare('UPDATE chat_messages SET deleted_at = ?, deleted_by_id = ?, deleted_by_name = ?, delete_reason = ? WHERE id = ?').run(
      now,
      user.id,
      user.name,
      deleteReason,
      row.id
    );
    logChatModeration(user, 'SOFT_DELETE_MESSAGE', `Soft-deleted message in ${row.thread_type}:${row.thread_id} (${deleteReason})`, {
      threadType: row.thread_type,
      threadId: row.thread_id,
      messageId: row.id,
    });
    const updated = hydrateMessage(
      { ...row, deleted_at: now, deleted_by_id: user.id, deleted_by_name: user.name, delete_reason: deleteReason },
      row.thread_type,
      row.thread_id
    );
    const state = loadState();
    broadcastToUsers(getThreadParticipantUserIds(row.thread_type, row.thread_id, state), 'chat:message_deleted', {
      threadType: row.thread_type,
      threadId: row.thread_id,
      message: updated,
    });
    res.json({ message: updated });
  });

  app.post('/api/chat/messages/:messageId/react', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const row = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(req.params.messageId) as any;
    if (!row || row.deleted_at) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const state = loadState();
    if (!isUserAuthorizedForThread(user, row.thread_type, row.thread_id, state)) {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const emoji = String(req.body?.emoji || '').trim();
    if (!emoji || emoji.length > 12) {
      res.status(400).json({ error: 'Valid reaction emoji is required.' });
      return;
    }
    let reactions: ChatMessageReaction[] = [];
    try {
      reactions = JSON.parse(row.reactions_json || '[]');
    } catch {
      reactions = [];
    }
    let bucket = reactions.find((r) => r.emoji === emoji);
    if (!bucket) {
      bucket = { emoji, userIds: [user.id], userNames: [user.name] };
      reactions.push(bucket);
    } else if (bucket.userIds.includes(user.id)) {
      const idx = bucket.userIds.indexOf(user.id);
      bucket.userIds.splice(idx, 1);
      bucket.userNames.splice(idx, 1);
      reactions = reactions.filter((r) => r.userIds.length > 0);
    } else {
      bucket.userIds.push(user.id);
      bucket.userNames.push(user.name);
    }
    db.prepare('UPDATE chat_messages SET reactions_json = ? WHERE id = ?').run(JSON.stringify(reactions), row.id);
    const updated = hydrateMessage({ ...row, reactions_json: JSON.stringify(reactions) }, row.thread_type, row.thread_id);
    broadcastToUsers(getThreadParticipantUserIds(row.thread_type, row.thread_id, state), 'chat:reaction', {
      threadType: row.thread_type,
      threadId: row.thread_id,
      message: updated,
    });
    res.json({ message: updated });
  });

  app.post('/api/chat/messages/:messageId/pin', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const row = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(req.params.messageId) as any;
    if (!row || row.deleted_at) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const state = loadState();
    if (!isUserAuthorizedForThread(user, row.thread_type, row.thread_id, state)) {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    if (row.thread_type === 'GROUP' && !isAdminRole(user.role)) {
      const m = db
        .prepare('SELECT is_group_admin FROM chat_group_members WHERE group_id = ? AND user_id = ?')
        .get(row.thread_id, user.id) as { is_group_admin: number } | undefined;
      if (!m?.is_group_admin) {
        res.status(403).json({ error: 'Only Group Administrators can pin messages in groups.' });
        return;
      }
    }
    const nextPin = !Boolean(row.is_pinned);
    const now = new Date().toISOString();
    db.prepare('UPDATE chat_messages SET is_pinned = ?, pinned_by_name = ?, pinned_at = ? WHERE id = ?').run(
      nextPin ? 1 : 0,
      nextPin ? user.name : null,
      nextPin ? now : null,
      row.id
    );
    const updated = hydrateMessage(
      { ...row, is_pinned: nextPin ? 1 : 0, pinned_by_name: nextPin ? user.name : null, pinned_at: nextPin ? now : null },
      row.thread_type,
      row.thread_id
    );
    broadcastToUsers(getThreadParticipantUserIds(row.thread_type, row.thread_id, state), 'chat:message_pinned', {
      threadType: row.thread_type,
      threadId: row.thread_id,
      message: updated,
    });
    res.json({ message: updated });
  });

  // ===========================================================================
  // OPEN / CREATE PRIVATE 1:1 THREAD & ORDER-LINKED THREAD
  // ===========================================================================
  app.post('/api/chat/direct', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const targetUserId = String(req.body?.targetUserId || req.body?.recipientId || '').trim();
    const state = loadState();
    const target = state.users.find((u) => u.id === targetUserId);
    if (!target || target.role === 'RETAILER') {
      res.status(404).json({ error: 'Target internal employee not found.' });
      return;
    }
    if (target.id === user.id) {
      res.status(400).json({ error: 'Cannot open direct chat with yourself.' });
      return;
    }
    const [a, b] = [user.id, target.id].sort();
    let row = db
      .prepare('SELECT * FROM chat_direct_threads WHERE user_a_id = ? AND user_b_id = ?')
      .get(a, b) as any;
    if (!row) {
      const id = `dm-${a}__${b}`;
      const now = new Date().toISOString();
      db.prepare('INSERT INTO chat_direct_threads (id, user_a_id, user_b_id, created_at) VALUES (?, ?, ?, ?)').run(
        id,
        a,
        b,
        now
      );
      row = { id, user_a_id: a, user_b_id: b, created_at: now };
    }
    const summary = buildChatSummaryForUser(user, state);
    const thread = summary.threads.find((t) => t.threadType === 'DIRECT' && t.threadId === row.id) || null;
    res.json({ threadId: row.id, threadType: 'DIRECT' as const, thread, summary });
  });

  const handleOpenOrderThread = (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const orderId = String(req.params.orderId || req.body?.orderId || '').trim();
    const state = loadState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const b = req.body || {};
    const targetRoles: UserRole[] = Array.isArray(b.targetRoles)
      ? Array.from(new Set(b.targetRoles.map((r: unknown) => String(r).toUpperCase()).filter((r: string) => r && r !== 'RETAILER'))) as UserRole[]
      : [];
    const targetEmployeeIds: string[] = Array.isArray(b.targetEmployeeIds)
      ? Array.from(new Set(b.targetEmployeeIds.map(String).filter(Boolean)))
      : [];
    const explicitResponder = b.responderUserId ? state.users.find((u) => u.id === String(b.responderUserId) && u.role !== 'RETAILER') : undefined;
    const firstTargetEmp = targetEmployeeIds.length > 0 ? state.users.find((u) => u.id === targetEmployeeIds[0] && u.role !== 'RETAILER') : undefined;
    const firstTargetByRole = targetRoles.length > 0
      ? state.users.find((u) => targetRoles.includes(u.role) && isUserChatAccessEnabled(u, state))
      : undefined;
    const responder = explicitResponder || firstTargetEmp || firstTargetByRole;

    const now = new Date().toISOString();
    let row = db.prepare('SELECT * FROM chat_order_threads WHERE order_id = ?').get(order.id) as any;
    if (!row) {
      const id = `ordchat-${order.id}`;
      db.prepare(
        `INSERT INTO chat_order_threads (
          id, order_id, order_number, shop_name, order_source, order_status, created_by_id,
          raised_by_id, raised_by_name, raised_by_role, target_roles_json, target_employee_ids_json,
          assigned_responder_id, assigned_responder_name, assigned_responder_role,
          status, created_at, updated_at, last_activity_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_DISCUSSION', ?, ?, ?)`
      ).run(
        id,
        order.id,
        order.orderNumber,
        order.retailerName,
        order.placedByRole || 'SALESMAN',
        order.status,
        user.id,
        user.id,
        user.name,
        user.role,
        JSON.stringify(targetRoles),
        JSON.stringify(targetEmployeeIds),
        responder?.id || null,
        responder?.name || null,
        responder?.role || null,
        now,
        now,
        now
      );
      row = db.prepare('SELECT * FROM chat_order_threads WHERE id = ?').get(id);
    } else {
      const mergedRoles = targetRoles.length > 0 ? targetRoles : (() => {
        try { return JSON.parse(row.target_roles_json || '[]'); } catch { return []; }
      })();
      const mergedEmps = targetEmployeeIds.length > 0 ? targetEmployeeIds : (() => {
        try { return JSON.parse(row.target_employee_ids_json || '[]'); } catch { return []; }
      })();
      db.prepare(
        `UPDATE chat_order_threads SET
          order_status = ?, target_roles_json = ?, target_employee_ids_json = ?,
          assigned_responder_id = COALESCE(?, assigned_responder_id),
          assigned_responder_name = COALESCE(?, assigned_responder_name),
          assigned_responder_role = COALESCE(?, assigned_responder_role),
          raised_by_id = COALESCE(raised_by_id, ?),
          raised_by_name = COALESCE(raised_by_name, ?),
          raised_by_role = COALESCE(raised_by_role, ?),
          updated_at = ?
         WHERE id = ?`
      ).run(
        order.status,
        JSON.stringify(mergedRoles),
        JSON.stringify(mergedEmps),
        responder?.id || null,
        responder?.name || null,
        responder?.role || null,
        user.id,
        user.name,
        user.role,
        now,
        row.id
      );
      row = db.prepare('SELECT * FROM chat_order_threads WHERE id = ?').get(row.id);
    }

    const initialMsgText = String(b.initialMessage || '').trim();
    if (initialMsgText) {
      const msgId = `cmsg-${crypto.randomUUID().slice(0, 12)}`;
      db.prepare(
        `INSERT INTO chat_messages (
          id, thread_type, thread_id, sender_id, sender_name, sender_role, message_type,
          body, order_id, order_number, is_pinned, reactions_json, delivered_to_json, created_at
        ) VALUES (?, 'ORDER', ?, ?, ?, ?, 'TEXT', ?, ?, ?, 0, '[]', ?, ?)`
      ).run(msgId, row.id, user.id, user.name, user.role, initialMsgText, order.id, order.orderNumber, JSON.stringify([user.id]), now);
      db.prepare('UPDATE chat_order_threads SET last_activity_at = ?, updated_at = ? WHERE id = ?').run(now, now, row.id);
      const savedMsg = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(msgId);
      const hydratedMsg = hydrateMessage(savedMsg, 'ORDER', row.id);
      broadcastToUsers(getThreadParticipantUserIds('ORDER', row.id, state), 'chat:message', {
        threadType: 'ORDER',
        threadId: row.id,
        message: hydratedMsg,
      });
    }

    // Notify selected target roles/employees
    const notifyIds = new Set<string>(targetEmployeeIds);
    for (const u of state.users) {
      if (u.role !== 'RETAILER' && targetRoles.includes(u.role) && isUserChatAccessEnabled(u, state)) {
        notifyIds.add(u.id);
      }
    }
    notifyIds.delete(user.id);
    if (notifyIds.size > 0) {
      for (const uid of notifyIds) {
        pushNotif(state, {
          title: `Order Discussion Started (${order.orderNumber})`,
          message: `${user.name} started a discussion on ${order.retailerName} (${order.orderNumber})${initialMsgText ? `: ${initialMsgText.slice(0, 80)}` : ''}`,
          hindiMessage: `${user.name} ने ऑर्डर ${order.orderNumber} (${order.retailerName}) पर चर्चा शुरू की है।`,
          type: 'ORDER',
          targetUserId: uid,
          relatedId: order.id,
        });
      }
      saveState(state);
    }

    const detail = hydrateOrderDiscussionDetail(row, state);
    const summary = buildChatSummaryForUser(user, state);
    const thread = summary.threads.find((t) => t.threadType === 'ORDER' && t.threadId === row.id) || null;
    res.json({
      threadId: row.id,
      threadType: 'ORDER' as const,
      thread,
      discussionDetail: detail,
      order: { id: order.id, orderNumber: order.orderNumber, shopName: order.retailerName, status: order.status },
      summary,
    });
  };
  app.post('/api/chat/order-thread', requireAuth, requireInternalEmployee, handleOpenOrderThread);
  app.post('/api/chat/order-thread/:orderId', requireAuth, requireInternalEmployee, handleOpenOrderThread);

  app.post('/api/chat/order-threads/:threadId/status', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const threadId = String(req.params.threadId || '').trim();
    const ot = db.prepare('SELECT * FROM chat_order_threads WHERE id = ? OR order_id = ?').get(threadId, threadId) as any;
    if (!ot) {
      res.status(404).json({ error: 'Order discussion thread not found.' });
      return;
    }
    const state = loadState();
    const b = req.body || {};
    const action = String(b.action || '').toUpperCase();
    const now = new Date().toISOString();

    if (action === 'SOLVE') {
      const resolutionNote = String(b.resolutionNote || b.note || '').trim();
      db.prepare(
        `UPDATE chat_order_threads SET
          status = 'SOLVED', solved_by_id = ?, solved_by_name = ?, solved_at = ?,
          resolution_note = ?, updated_at = ?, last_activity_at = ?
         WHERE id = ?`
      ).run(actor.id, actor.name, now, resolutionNote || 'Marked solved', now, now, ot.id);

      const sysId = `cmsg-${crypto.randomUUID().slice(0, 12)}`;
      db.prepare(
        `INSERT INTO chat_messages (
          id, thread_type, thread_id, sender_id, sender_name, sender_role, message_type,
          body, order_id, order_number, is_pinned, reactions_json, delivered_to_json, created_at
        ) VALUES (?, 'ORDER', ?, ?, ?, ?, 'SYSTEM', ?, ?, ?, 0, '[]', ?, ?)`
      ).run(
        sysId,
        ot.id,
        actor.id,
        actor.name,
        actor.role,
        `Discussion marked SOLVED by ${actor.name}${resolutionNote ? ` · Note: ${resolutionNote}` : ''}`,
        ot.order_id,
        ot.order_number,
        JSON.stringify([actor.id]),
        now
      );
      pushAudit(state, actor, 'ORDER_DISCUSSION_STATUS', `Order Discussion Solved (${ot.order_number})`, resolutionNote || 'Discussion solved', {
        module: 'TEAM_CHAT',
        relatedId: ot.order_id,
      });
      saveState(state);
    } else if (action === 'REOPEN') {
      const reason = String(b.reason || '').trim();
      if (!reason) {
        res.status(400).json({ error: 'Reopen reason is mandatory.' });
        return;
      }
      db.prepare(
        `UPDATE chat_order_threads SET
          status = 'REOPENED', reopen_reason = ?, reopened_by_id = ?, reopened_by_name = ?,
          reopened_at = ?, updated_at = ?, last_activity_at = ?
         WHERE id = ?`
      ).run(reason, actor.id, actor.name, now, now, now, ot.id);

      const sysId = `cmsg-${crypto.randomUUID().slice(0, 12)}`;
      db.prepare(
        `INSERT INTO chat_messages (
          id, thread_type, thread_id, sender_id, sender_name, sender_role, message_type,
          body, order_id, order_number, is_pinned, reactions_json, delivered_to_json, created_at
        ) VALUES (?, 'ORDER', ?, ?, ?, ?, 'SYSTEM', ?, ?, ?, 0, '[]', ?, ?)`
      ).run(
        sysId,
        ot.id,
        actor.id,
        actor.name,
        actor.role,
        `Discussion REOPENED by ${actor.name} · Reason: ${reason}`,
        ot.order_id,
        ot.order_number,
        JSON.stringify([actor.id]),
        now
      );
      pushAudit(state, actor, 'ORDER_DISCUSSION_STATUS', `Order Discussion Reopened (${ot.order_number})`, reason, {
        module: 'TEAM_CHAT',
        relatedId: ot.order_id,
      });
      saveState(state);
    } else if (action === 'SET_STATUS') {
      const st = String(b.status || '').toUpperCase() as OrderDiscussionStatus;
      if (!['PENDING_DISCUSSION', 'IN_DISCUSSION', 'WAITING_FOR_REPLY', 'SOLVED', 'REOPENED'].includes(st)) {
        res.status(400).json({ error: 'Invalid discussion status.' });
        return;
      }
      db.prepare('UPDATE chat_order_threads SET status = ?, updated_at = ?, last_activity_at = ? WHERE id = ?').run(st, now, now, ot.id);
    } else if (action === 'SET_RESPONDER') {
      const target = state.users.find((u) => u.id === String(b.responderUserId || '') && u.role !== 'RETAILER');
      if (!target) {
        res.status(404).json({ error: 'Responder employee not found.' });
        return;
      }
      db.prepare(
        'UPDATE chat_order_threads SET assigned_responder_id = ?, assigned_responder_name = ?, assigned_responder_role = ?, updated_at = ? WHERE id = ?'
      ).run(target.id, target.name, target.role, now, ot.id);
    } else {
      res.status(400).json({ error: 'Invalid action.' });
      return;
    }

    const updatedOt = db.prepare('SELECT * FROM chat_order_threads WHERE id = ?').get(ot.id);
    const detail = hydrateOrderDiscussionDetail(updatedOt, state);
    broadcastToUsers(getThreadParticipantUserIds('ORDER', ot.id, state), 'chat:order_discussion_updated', {
      threadId: ot.id,
      discussionDetail: detail,
    });
    res.json({ discussionDetail: detail, summary: buildChatSummaryForUser(actor, state) });
  });

  app.get('/api/chat/discussions/dashboard', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isAdminRole(actor.role) && actor.role !== 'BILLER') {
      res.status(403).json({ error: 'Discussion Dashboard is available only for Admin and Biller.' });
      return;
    }
    const state = loadState();
    const rows = db.prepare('SELECT * FROM chat_order_threads ORDER BY COALESCE(last_activity_at, updated_at, created_at) DESC').all() as any[];
    const allDetails = rows.map((r) => hydrateOrderDiscussionDetail(r, state));

    const statusFilter = String(req.query.status || '').trim().toUpperCase();
    const roleFilter = String(req.query.role || '').trim().toUpperCase();
    const overdueOnly = String(req.query.overdueOnly || '') === '1';
    const search = String(req.query.search || '').trim().toLowerCase();

    const filtered = allDetails.filter((d) => {
      if (statusFilter === 'PENDING') {
        if (d.status === 'SOLVED') return false;
      } else if (statusFilter && d.status !== statusFilter) {
        return false;
      }
      if (roleFilter && !d.targetRoles.includes(roleFilter as UserRole) && d.assignedResponderRole !== roleFilter) {
        return false;
      }
      if (overdueOnly && !d.isOverdue) return false;
      if (search) {
        const hay = `${d.orderNumber} ${d.shopName} ${d.raisedByName} ${d.assignedResponderName || ''} ${d.busyInvoiceNumber || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const isOpen = (d: OrderDiscussionDetail) => d.status !== 'SOLVED';
    const counts = {
      totalAll: allDetails.length,
      totalPending: allDetails.filter(isOpen).length,
      pendingDiscussion: allDetails.filter((d) => d.status === 'PENDING_DISCUSSION').length,
      inDiscussion: allDetails.filter((d) => d.status === 'IN_DISCUSSION').length,
      waitingForReply: allDetails.filter((d) => d.status === 'WAITING_FOR_REPLY').length,
      waitingForSalesman: allDetails.filter((d) => isOpen(d) && (d.targetRoles.includes('SALESMAN') || d.assignedResponderRole === 'SALESMAN')).length,
      waitingForBiller: allDetails.filter((d) => isOpen(d) && (d.targetRoles.includes('BILLER') || d.assignedResponderRole === 'BILLER')).length,
      waitingForPacker: allDetails.filter((d) => isOpen(d) && (d.targetRoles.includes('PACKER') || d.assignedResponderRole === 'PACKER')).length,
      waitingForDeliveryBoy: allDetails.filter((d) => isOpen(d) && (d.targetRoles.includes('DELIVERY_BOY') || d.assignedResponderRole === 'DELIVERY_BOY')).length,
      solved: allDetails.filter((d) => d.status === 'SOLVED').length,
      reopened: allDetails.filter((d) => d.status === 'REOPENED').length,
      overdue: allDetails.filter((d) => d.isOverdue).length,
    };

    res.json({ counts, threads: filtered });
  });

  // ===========================================================================
  // ADMIN-ONLY TEAM CHAT ACCESS & ACTIVITY CONTROLS
  // ===========================================================================
  app.get('/api/chat/admin/users', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    if (!isAdminRole(req.authUser!.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can manage Team Chat employee access.' });
      return;
    }
    const state = loadState();
    ensureChatUserAccessSeeded(state);
    const accessRows = db.prepare('SELECT * FROM chat_user_access').all() as any[];
    const accessMap = new Map(accessRows.map((r) => [r.user_id, r]));
    const msgStatsRows = db
      .prepare('SELECT sender_id, COUNT(*) as cnt, MAX(created_at) as last_at FROM chat_messages GROUP BY sender_id')
      .all() as Array<{ sender_id: string; cnt: number; last_at: string }>;
    const msgMap = new Map(msgStatsRows.map((m) => [m.sender_id, m]));
    const groupRows = db.prepare('SELECT id, name FROM chat_groups').all() as Array<{ id: string; name: string }>;
    const groupNameMap = new Map(groupRows.map((g) => [g.id, g.name]));
    const memRows = db.prepare('SELECT group_id, user_id, is_group_admin FROM chat_group_members').all() as Array<{
      group_id: string;
      user_id: string;
      is_group_admin: number;
    }>;

    const users: ChatUserAccessRecord[] = state.users
      .filter((u) => u.role !== 'RETAILER')
      .map((u) => {
        const acc = accessMap.get(u.id);
        const st = msgMap.get(u.id);
        const memberships = memRows
          .filter((m) => m.user_id === u.id)
          .map((m) => ({
            groupId: m.group_id,
            groupName: groupNameMap.get(m.group_id) || m.group_id,
            isGroupAdmin: Boolean(m.is_group_admin),
          }));
        return {
          userId: u.id,
          userName: u.name,
          employeeId: u.employeeId,
          role: u.role,
          phone: u.phone,
          isEnabled: isAdminRole(u.role) ? true : acc ? Boolean(acc.is_enabled) : true,
          isMemberOfTeamChat: isAdminRole(u.role) ? true : acc ? Boolean(acc.is_member_of_team_chat) : true,
          groupMemberships: memberships,
          messageCount: Number(st?.cnt || 0),
          lastActiveAt: st?.last_at || undefined,
          disabledReason: acc?.disabled_reason || undefined,
          updatedById: acc?.updated_by_id || undefined,
          updatedByName: acc?.updated_by_name || undefined,
          updatedAt: acc?.updated_at || undefined,
        };
      });

    res.json({ users });
  });

  app.post('/api/chat/admin/users/:userId/access', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isAdminRole(actor.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can add, remove, activate, or deactivate Team Chat access.' });
      return;
    }
    const targetUserId = String(req.params.userId || '').trim();
    const state = loadState();
    const target = state.users.find((u) => u.id === targetUserId);
    if (!target || target.role === 'RETAILER') {
      res.status(404).json({ error: 'Internal employee not found.' });
      return;
    }
    if (isAdminRole(target.role) && target.id === actor.id) {
      res.status(400).json({ error: 'Cannot disable your own Admin Team Chat access.' });
      return;
    }
    const action = String(req.body?.action || '').toUpperCase();
    const reason = String(req.body?.reason || '').trim();
    const now = new Date().toISOString();
    ensureChatUserAccessSeeded(state);

    let isEnabled = 1;
    let isMember = 1;
    if (action === 'ADD' || action === 'ACTIVATE') {
      isEnabled = 1;
      isMember = 1;
      // Ensure user is in General Staff if adding
      if (action === 'ADD') {
        const genGroup = db.prepare("SELECT id FROM chat_groups WHERE slug = 'general-staff' OR category = 'GENERAL' LIMIT 1").get() as { id: string } | undefined;
        if (genGroup) {
          db.prepare('INSERT OR IGNORE INTO chat_group_members (group_id, user_id, is_group_admin, joined_at) VALUES (?, ?, 0, ?)').run(
            genGroup.id,
            target.id,
            now
          );
        }
      }
    } else if (action === 'DEACTIVATE') {
      isEnabled = 0;
      isMember = 1;
    } else if (action === 'REMOVE') {
      isEnabled = 0;
      isMember = 0;
      // Remove active group memberships while preserving ALL historical chat_messages
      db.prepare('DELETE FROM chat_group_members WHERE user_id = ?').run(target.id);
    } else {
      res.status(400).json({ error: 'Action must be ADD, REMOVE, ACTIVATE, or DEACTIVATE.' });
      return;
    }

    db.prepare(
      `INSERT INTO chat_user_access (user_id, is_enabled, is_member_of_team_chat, disabled_reason, updated_by_id, updated_by_name, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         is_enabled = excluded.is_enabled,
         is_member_of_team_chat = excluded.is_member_of_team_chat,
         disabled_reason = excluded.disabled_reason,
         updated_by_id = excluded.updated_by_id,
         updated_by_name = excluded.updated_by_name,
         updated_at = excluded.updated_at`
    ).run(target.id, isEnabled, isMember, isEnabled ? null : (reason || `Action: ${action}`), actor.id, actor.name, now);

    // Close live WS sockets if deactivated or removed
    if (!isEnabled) {
      const sockets = userSockets.get(target.id);
      if (sockets) {
        for (const ws of sockets) {
          try {
            ws.close(4003, 'Team Chat access disabled by Admin');
          } catch {
            // ignore
          }
        }
        userSockets.delete(target.id);
      }
    }

    logChatModeration(actor, `USER_ACCESS_${action}`, `${action} Team Chat access for ${target.name} (${target.role})${reason ? ` · ${reason}` : ''}`);
    pushAudit(state, actor, 'TEAM_CHAT_CONTROL', `Team Chat Access ${action}: ${target.name}`, reason || `Admin performed ${action} on employee chat access (message history preserved)`, {
      module: 'TEAM_CHAT',
      relatedId: target.id,
    });
    saveState(state);
    broadcastToUsers('ALL_STAFF', 'chat:group_updated', { userId: target.id, action });
    res.json({ success: true, userId: target.id, isEnabled: Boolean(isEnabled), isMemberOfTeamChat: Boolean(isMember) });
  });

  app.get('/api/chat/admin/activity', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    if (!isAdminRole(req.authUser!.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can view Team Chat activity overview.' });
      return;
    }
    const groups = db.prepare('SELECT * FROM chat_groups ORDER BY is_system_default DESC, created_at ASC').all() as any[];
    const yesterdayIso = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const groupActivity = groups.map((g) => {
      const memStats = db
        .prepare('SELECT COUNT(*) as total, SUM(CASE WHEN is_group_admin = 1 THEN 1 ELSE 0 END) as admins FROM chat_group_members WHERE group_id = ?')
        .get(g.id) as { total: number; admins: number };
      const msgStats = db
        .prepare('SELECT COUNT(*) as total, MAX(created_at) as last_at FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND deleted_at IS NULL')
        .get('GROUP', g.id) as { total: number; last_at: string | null };
      const recent24h = db
        .prepare('SELECT COUNT(*) as cnt FROM chat_messages WHERE thread_type = ? AND thread_id = ? AND deleted_at IS NULL AND created_at >= ?')
        .get('GROUP', g.id, yesterdayIso) as { cnt: number };
      return {
        groupId: g.id,
        name: g.name,
        category: g.category,
        isArchived: Boolean(g.is_archived),
        memberCount: Number(memStats?.total || 0),
        groupAdminCount: Number(memStats?.admins || 0),
        totalMessages: Number(msgStats?.total || 0),
        messagesLast24h: Number(recent24h?.cnt || 0),
        lastMessageAt: msgStats?.last_at || null,
      };
    });
    const totalMessages = (db.prepare('SELECT COUNT(*) as cnt FROM chat_messages WHERE deleted_at IS NULL').get() as { cnt: number })?.cnt || 0;
    const totalOrderDiscussions = (db.prepare('SELECT COUNT(*) as cnt FROM chat_order_threads').get() as { cnt: number })?.cnt || 0;
    res.json({
      totalMessages,
      totalOrderDiscussions,
      onlineUserIds: getOnlineChatUserIds(),
      groups: groupActivity,
    });
  });

  // ===========================================================================
  // GROUP ADMIN CRUD (ADMIN / SUPER_ADMIN ONLY FOR ALL MEMBERSHIP & SETTINGS)
  // ===========================================================================
  app.post('/api/chat/groups', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isAdminRole(actor.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can create new chat groups.' });
      return;
    }
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Group name is required.' });
      return;
    }
    const state = loadState();
    const id = `grp-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const adminOnlySend = Boolean(b.adminOnlySend);
    const isAnnouncementOnly = Boolean(b.isAnnouncementOnly);
    const allowDocsSend = b.allowDocsSend !== undefined ? Boolean(b.allowDocsSend) : true;
    const allowAnnouncements = b.allowAnnouncements !== undefined ? Boolean(b.allowAnnouncements) : true;
    const retentionDays = Math.max(30, Number(b.retentionDays || 365));

    db.prepare(
      `INSERT INTO chat_groups (id, slug, name, description, photo_url, category, admin_only_send, is_announcement_only, allow_docs_send, allow_announcements, is_system_default, retention_days, is_archived, created_by_id, created_by_name, created_at, updated_at)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?, ?, ?)`
    ).run(
      id,
      name,
      b.description ? String(b.description).trim() : null,
      b.photoUrl ? String(b.photoUrl).trim() : null,
      String(b.category || 'CUSTOM').toUpperCase(),
      adminOnlySend ? 1 : 0,
      isAnnouncementOnly ? 1 : 0,
      allowDocsSend ? 1 : 0,
      allowAnnouncements ? 1 : 0,
      retentionDays,
      actor.id,
      actor.name,
      now,
      now
    );

    const rawMembers = Array.isArray(b.memberUserIds)
      ? b.memberUserIds
      : Array.isArray(b.memberIds)
      ? b.memberIds
      : [];
    const requestedMembers = (rawMembers as string[]).map(String);
    const uniqueIds = Array.from(new Set([actor.id, ...requestedMembers]));
    const insertMem = db.prepare(
      'INSERT OR IGNORE INTO chat_group_members (group_id, user_id, is_group_admin, joined_at) VALUES (?, ?, ?, ?)'
    );
    for (const uid of uniqueIds) {
      const u = state.users.find((x) => x.id === uid);
      if (!u || u.role === 'RETAILER') continue;
      insertMem.run(id, uid, uid === actor.id || isAdminRole(u.role) ? 1 : 0, now);
    }

    logChatModeration(actor, 'CREATE_GROUP', `Created group "${name}" with ${uniqueIds.length} member(s)`, {
      threadType: 'GROUP',
      threadId: id,
    });
    pushAudit(state, actor, 'TEAM_CHAT_CONTROL', `Created Team Chat Group: ${name}`, `${uniqueIds.length} staff added`, {
      module: 'TEAM_CHAT',
      relatedId: id,
    });
    saveState(state);
    broadcastToUsers(uniqueIds, 'chat:group_updated', { groupId: id });
    const summary = buildChatSummaryForUser(actor, state);
    const group = summary.groups.find((g) => g.id === id) || null;
    res.status(201).json({ groupId: id, group, summary });
  });

  app.patch('/api/chat/groups/:groupId', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isAdminRole(actor.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can update group settings.' });
      return;
    }
    const groupId = String(req.params.groupId);
    const grp = db.prepare('SELECT * FROM chat_groups WHERE id = ?').get(groupId) as any;
    if (!grp) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }

    const b = req.body || {};
    const name = b.name !== undefined ? String(b.name).trim() || grp.name : grp.name;
    const description = b.description !== undefined ? String(b.description).trim() : grp.description;
    const photoUrl = b.photoUrl !== undefined ? String(b.photoUrl).trim() : grp.photo_url;
    const adminOnlySend = b.adminOnlySend !== undefined ? (b.adminOnlySend ? 1 : 0) : grp.admin_only_send;
    const isAnnouncementOnly = b.isAnnouncementOnly !== undefined ? (b.isAnnouncementOnly ? 1 : 0) : grp.is_announcement_only;
    const allowDocsSend = b.allowDocsSend !== undefined ? (b.allowDocsSend ? 1 : 0) : (grp.allow_docs_send ?? 1);
    const allowAnnouncements = b.allowAnnouncements !== undefined ? (b.allowAnnouncements ? 1 : 0) : (grp.allow_announcements ?? 1);
    const retentionDays = b.retentionDays !== undefined ? Math.max(30, Number(b.retentionDays || 365)) : grp.retention_days;
    const isArchived = b.isArchived !== undefined ? (b.isArchived ? 1 : 0) : grp.is_archived;
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE chat_groups SET
        name = ?, description = ?, photo_url = ?, admin_only_send = ?, is_announcement_only = ?,
        allow_docs_send = ?, allow_announcements = ?, retention_days = ?, is_archived = ?, updated_at = ?
       WHERE id = ?`
    ).run(name, description, photoUrl, adminOnlySend, isAnnouncementOnly, allowDocsSend, allowAnnouncements, retentionDays, isArchived, now, groupId);

    const state = loadState();
    logChatModeration(actor, 'UPDATE_GROUP', `Updated group ${name} (adminOnlySend=${Boolean(adminOnlySend)}, allowDocs=${Boolean(allowDocsSend)}, allowAnnouncements=${Boolean(allowAnnouncements)}, archived=${Boolean(isArchived)})`, {
      threadType: 'GROUP',
      threadId: groupId,
    });
    pushAudit(state, actor, 'TEAM_CHAT_CONTROL', `Updated Team Chat Group: ${name}`, `Settings modified by Admin`, {
      module: 'TEAM_CHAT',
      relatedId: groupId,
    });
    saveState(state);
    broadcastToUsers(getThreadParticipantUserIds('GROUP', groupId, state), 'chat:group_updated', { groupId });
    res.json({ summary: buildChatSummaryForUser(actor, state) });
  });

  app.post('/api/chat/groups/:groupId/members', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isAdminRole(actor.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can add/remove group members or manage Group Admin rights.' });
      return;
    }
    const groupId = String(req.params.groupId);
    const grp = db.prepare('SELECT * FROM chat_groups WHERE id = ?').get(groupId) as any;
    if (!grp) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    const state = loadState();
    const action = String(req.body?.action || 'ADD').toUpperCase();
    const targetUserId = String(req.body?.userId || '').trim();
    const targetUser = state.users.find((u) => u.id === targetUserId);
    if (!targetUser || targetUser.role === 'RETAILER') {
      res.status(404).json({ error: 'Valid internal employee required.' });
      return;
    }

    if (action === 'ADD') {
      const makeAdmin = Boolean(req.body?.isGroupAdmin ?? req.body?.makeAdmin);
      db.prepare(
        'INSERT OR REPLACE INTO chat_group_members (group_id, user_id, is_group_admin, joined_at) VALUES (?, ?, ?, ?)'
      ).run(groupId, targetUserId, makeAdmin ? 1 : 0, new Date().toISOString());
      logChatModeration(actor, 'ADD_MEMBER', `Added ${targetUser.name} to ${grp.name}`, { threadType: 'GROUP', threadId: groupId });
      pushAudit(state, actor, 'TEAM_CHAT_CONTROL', `Added Member to ${grp.name}`, `${targetUser.name} added`, { module: 'TEAM_CHAT', relatedId: groupId });
      saveState(state);
    } else if (action === 'REMOVE') {
      db.prepare('DELETE FROM chat_group_members WHERE group_id = ? AND user_id = ?').run(groupId, targetUserId);
      logChatModeration(actor, 'REMOVE_MEMBER', `Removed ${targetUser.name} from ${grp.name}`, { threadType: 'GROUP', threadId: groupId });
      pushAudit(state, actor, 'TEAM_CHAT_CONTROL', `Removed Member from ${grp.name}`, `${targetUser.name} removed`, { module: 'TEAM_CHAT', relatedId: groupId });
      saveState(state);
    } else if (action === 'GRANT_ADMIN' || action === 'REVOKE_ADMIN' || action === 'TOGGLE_ADMIN') {
      const existing = db
        .prepare('SELECT is_group_admin FROM chat_group_members WHERE group_id = ? AND user_id = ?')
        .get(groupId, targetUserId) as { is_group_admin: number } | undefined;
      if (!existing && action === 'GRANT_ADMIN') {
        db.prepare(
          'INSERT INTO chat_group_members (group_id, user_id, is_group_admin, joined_at) VALUES (?, ?, 1, ?)'
        ).run(groupId, targetUserId, new Date().toISOString());
      } else if (existing) {
        const nextVal = action === 'GRANT_ADMIN' ? 1 : action === 'REVOKE_ADMIN' ? 0 : existing.is_group_admin ? 0 : 1;
        db.prepare('UPDATE chat_group_members SET is_group_admin = ? WHERE group_id = ? AND user_id = ?').run(
          nextVal,
          groupId,
          targetUserId
        );
      }
      logChatModeration(actor, action, `${action} for ${targetUser.name} in ${grp.name}`, { threadType: 'GROUP', threadId: groupId });
      pushAudit(state, actor, 'TEAM_CHAT_CONTROL', `Group Admin ${action}: ${targetUser.name}`, `Group: ${grp.name}`, { module: 'TEAM_CHAT', relatedId: groupId });
      saveState(state);
    }

    broadcastToUsers([targetUserId, ...getThreadParticipantUserIds('GROUP', groupId, state)], 'chat:group_updated', { groupId });
    res.json({ summary: buildChatSummaryForUser(actor, state) });
  });

  const handleArchiveGroup = (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isAdminRole(actor.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can archive or delete groups.' });
      return;
    }
    const groupId = String(req.params.groupId);
    const grp = db.prepare('SELECT * FROM chat_groups WHERE id = ?').get(groupId) as any;
    if (!grp) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    const state = loadState();
    const participants = getThreadParticipantUserIds('GROUP', groupId, state);
    const mode = String(req.query.mode || req.body?.mode || 'ARCHIVE').toUpperCase();
    if (mode === 'DELETE' && !grp.is_system_default) {
      db.prepare('DELETE FROM chat_group_members WHERE group_id = ?').run(groupId);
      db.prepare('DELETE FROM chat_groups WHERE id = ?').run(groupId);
      logChatModeration(actor, 'DELETE_GROUP', `Deleted custom group "${grp.name}"`, { threadType: 'GROUP', threadId: groupId });
    } else {
      db.prepare('UPDATE chat_groups SET is_archived = 1, updated_at = ? WHERE id = ?').run(new Date().toISOString(), groupId);
      logChatModeration(actor, 'ARCHIVE_GROUP', `Archived group "${grp.name}" (messages retained per policy)`, {
        threadType: 'GROUP',
        threadId: groupId,
      });
    }
    pushAudit(state, actor, 'TEAM_CHAT_CONTROL', `Group ${mode === 'DELETE' ? 'Deleted' : 'Archived'}: ${grp.name}`, `Group ${grp.name}`, { module: 'TEAM_CHAT', relatedId: groupId });
    saveState(state);
    broadcastToUsers(participants, 'chat:group_updated', { groupId });
    res.json({ summary: buildChatSummaryForUser(actor, state) });
  };
  app.delete('/api/chat/groups/:groupId', requireAuth, requireInternalEmployee, handleArchiveGroup);
  app.post('/api/chat/groups/:groupId/archive', requireAuth, requireInternalEmployee, handleArchiveGroup);

  // ===========================================================================
  // PREFERENCES, ATTACHMENTS (AUTHENTICATED ONLY) & MODERATION LOGS
  // ===========================================================================
  const handleUpdatePreferences = (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const current = getUserPreferences(user.id);
    const b = req.body || {};
    let mutedKeys = [...current.mutedThreadKeys];
    if (Array.isArray(b.mutedThreadKeys)) {
      mutedKeys = b.mutedThreadKeys.map(String);
    } else if (b.threadKey !== undefined && b.muted !== undefined) {
      const k = String(b.threadKey);
      mutedKeys = b.muted ? Array.from(new Set([...mutedKeys, k])) : mutedKeys.filter((x) => x !== k);
    } else if (b.toggleMuteThreadKey) {
      const k = String(b.toggleMuteThreadKey);
      mutedKeys = mutedKeys.includes(k) ? mutedKeys.filter((x) => x !== k) : [...mutedKeys, k];
    }
    const next: ChatUserPreferences = {
      userId: user.id,
      globalMuted: b.globalMuted !== undefined ? Boolean(b.globalMuted) : current.globalMuted,
      mutedThreadKeys: mutedKeys,
      desktopNotifsEnabled: b.desktopNotifsEnabled !== undefined ? Boolean(b.desktopNotifsEnabled) : current.desktopNotifsEnabled,
      soundEnabled: b.soundEnabled !== undefined ? Boolean(b.soundEnabled) : current.soundEnabled,
      updatedAt: new Date().toISOString(),
    };
    db.prepare(
      `INSERT OR REPLACE INTO chat_user_preferences (user_id, global_muted, muted_thread_keys_json, desktop_notifs_enabled, sound_enabled, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      next.userId,
      next.globalMuted ? 1 : 0,
      JSON.stringify(next.mutedThreadKeys),
      next.desktopNotifsEnabled ? 1 : 0,
      next.soundEnabled ? 1 : 0,
      next.updatedAt
    );
    res.json({ preferences: next });
  };
  app.patch('/api/chat/preferences', requireAuth, requireInternalEmployee, handleUpdatePreferences);
  app.post('/api/chat/preferences', requireAuth, requireInternalEmployee, handleUpdatePreferences);

  // Authenticated attachment download/preview (NEVER public!)
  app.get('/api/chat/attachments/:attachmentId', (req: Request, res: Response) => {
    const token = getTokenFromReq(req) || (req.query.token ? String(req.query.token) : undefined);
    const user = getSessionUser(token);
    if (!user) {
      res.status(401).json({ error: 'Authentication required to access chat attachments.' });
      return;
    }
    if (user.role === 'RETAILER') {
      res.status(403).json({ error: 'Shopkeepers cannot access internal team chat attachments.' });
      return;
    }
    const att = db.prepare('SELECT * FROM chat_attachments WHERE id = ?').get(String(req.params.attachmentId)) as any;
    if (!att) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    const state = loadState();
    if (!isUserAuthorizedForThread(user, att.thread_type as ChatThreadType, att.thread_id, state)) {
      res.status(403).json({ error: 'You are not a participant of this conversation.' });
      return;
    }
    let absPath: string;
    try {
      absPath = resolveChatUploadPath(att.storage_name);
    } catch {
      res.status(400).json({ error: 'Invalid file reference.' });
      return;
    }
    if (!fs.existsSync(absPath)) {
      res.status(404).json({ error: 'Attachment file missing from storage.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', att.mime_type || 'application/octet-stream');
    const isDownload = req.query.download === '1' || att.kind === 'DOCUMENT';
    const safeName = String(att.original_name || 'attachment').replace(/["\r\n]/g, '');
    res.setHeader('Content-Disposition', `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`);
    res.sendFile(absPath);
  });

  app.get('/api/chat/moderation-logs', requireAuth, requireInternalEmployee, (req: AuthedRequest, res: Response) => {
    if (!isAdminRole(req.authUser!.role)) {
      res.status(403).json({ error: 'Only Admin / Super Admin can view moderation audit logs.' });
      return;
    }
    const logs = db
      .prepare('SELECT * FROM chat_moderation_logs ORDER BY created_at DESC LIMIT 200')
      .all() as any[];
    res.json({
      logs: logs.map(
        (l): ChatModerationLog => ({
          id: l.id,
          action: l.action,
          actorId: l.actor_id,
          actorName: l.actor_name,
          actorRole: l.actor_role,
          threadType: l.thread_type || undefined,
          threadId: l.thread_id || undefined,
          messageId: l.message_id || undefined,
          details: l.details,
          createdAt: l.created_at,
        })
      ),
    });
  });
}

function pathSafeFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() || 'file';
  return base.replace(/[^\w.\- ()]/g, '_').slice(0, 120) || 'file';
}
