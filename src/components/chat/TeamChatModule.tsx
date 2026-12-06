import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  MessageSquare,
  Users,
  Search,
  Send,
  Paperclip,
  FileText,
  Pin,
  Edit3,
  Trash2,
  Reply,
  Forward,
  Check,
  CheckCheck,
  VolumeX,
  Volume2,
  Plus,
  Settings,
  Shield,
  ArrowLeft,
  X,
  Download,
  UserPlus,
  UserMinus,
  Archive,
  Package,
  Smile,
  CheckCircle2,
  RotateCcw,
  Clock,
  Activity,
  BarChart3,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  ChatGroup,
  ChatGroupMember,
  ChatMessage,
  ChatModerationLog,
  ChatThreadSummary,
  ChatUserAccessRecord,
  OrderDiscussionDetail,
  OrderDiscussionStatus,
} from '../../types';
import { isAdminRole } from '../../types';

function getAuthHeaders(isJson = true): Record<string, string> {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('vyapar_token') : null;
  const h: Record<string, string> = {};
  if (isJson) h['Content-Type'] = 'application/json';
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function chatApi<T = any>(url: string, opts: RequestInit = {}): Promise<T> {
  const resp = await fetch(url, {
    ...opts,
    headers: { ...getAuthHeaders(!(opts.body instanceof FormData)), ...((opts.headers as Record<string, string>) || {}) },
    credentials: 'include',
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || `Chat request failed (${resp.status})`);
  return data as T;
}

const EMOJI_PALETTE = ['👍', '✅', '🙏', '📦', '🚚', '🔥', '⚠️', '❤️'];

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  BILLER: 'Biller',
  SALESMAN: 'Salesman',
  PACKER: 'Packer',
  DELIVERY_BOY: 'Delivery Boy',
  DESIGN_MANAGER: 'Design Manager',
  CUSTOM_EMPLOYEE: 'Staff',
};

function formatChatTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function formatChatDateLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const yest = new Date(Date.now() - 86400000);
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Fetches authenticated chat image/document via Bearer token so cookies aren't solely relied on inside iframes
const AuthenticatedChatMedia: React.FC<{
  attachmentId: string;
  fileName: string;
  mimeType: string;
  fileSize?: number;
  kind: 'IMAGE' | 'DOCUMENT';
}> = ({ attachmentId, fileName, mimeType, fileSize, kind }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (kind !== 'IMAGE') return;
    let active = true;
    let objectUrl: string | null = null;
    setLoading(true);
    fetch(`/api/chat/attachments/${encodeURIComponent(attachmentId)}`, {
      headers: getAuthHeaders(false),
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachmentId, kind]);

  const handleDownload = async () => {
    try {
      const resp = await fetch(`/api/chat/attachments/${encodeURIComponent(attachmentId)}?download=1`, {
        headers: getAuthHeaders(false),
        credentials: 'include',
      });
      if (!resp.ok) return;
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'attachment';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      // ignore
    }
  };

  if (kind === 'IMAGE') {
    return (
      <div className="mb-1.5 rounded-xl overflow-hidden border border-black/10 dark:border-white/10 bg-black/5">
        {loading && !blobUrl ? (
          <div className="w-52 h-36 flex items-center justify-center text-xs text-[var(--erp-muted)]">Loading photo...</div>
        ) : blobUrl ? (
          <div className="relative group">
            <img src={blobUrl} alt={fileName} className="max-w-[260px] max-h-[240px] object-contain w-full bg-black/10" />
            <button
              type="button"
              onClick={handleDownload}
              className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-[#142B3B]/85 text-white text-xs opacity-90 hover:opacity-100 cursor-pointer"
              title="Download Photo"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="px-3 py-2 text-xs text-[var(--erp-muted)]">{fileName}</div>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      className="mb-1.5 w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-left hover:border-[#13A89E] transition cursor-pointer"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-[#13A89E]/15 text-[#13A89E] flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--erp-text)] truncate">{fileName}</p>
          <p className="text-[10px] text-[var(--erp-muted)]">
            {mimeType.split('/')[1]?.toUpperCase() || 'FILE'}
            {fileSize ? ` · ${Math.max(1, Math.round(fileSize / 1024))} KB` : ''}
          </p>
        </div>
      </div>
      <Download className="w-4 h-4 text-[#13A89E] shrink-0" />
    </button>
  );
};

interface TeamChatModuleProps {
  initialOrderId?: string;
  compactModalMode?: boolean;
  onCloseModal?: () => void;
}

export const TeamChatModule: React.FC<TeamChatModuleProps> = ({
  initialOrderId,
  compactModalMode = false,
  onCloseModal,
}) => {
  const {
    currentUser,
    chatWsConnected,
    setChatUnreadCount,
    fetchChatAdminUsers,
    updateChatUserAccess,
    fetchChatAdminActivity,
    fetchOrderDiscussionsDashboard,
    updateOrderDiscussionStatus,
    fetchRetailerAnnouncements,
    postRetailerAnnouncement,
    deleteRetailerAnnouncement,
    updateRetailerAnnouncementMember,
  } = useApp();
  const isAdmin = isAdminRole(currentUser.role);
  const canViewDiscussionDashboard = isAdmin || currentUser.role === 'BILLER';
  const canManageRetailerUpdates =
    isAdmin || (currentUser.role === 'BILLER' && currentUser.billerPermissions?.manageRetailerUpdatesChat !== false);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [workspaceView, setWorkspaceView] = useState<'CHAT' | 'ADMIN_CONTROL' | 'DISCUSSION_DASHBOARD' | 'RETAILER_UPDATES'>('CHAT');
  const [ruFeed, setRuFeed] = useState<import('../../types').RetailerAnnouncementFeed | null>(null);
  const [ruLoading, setRuLoading] = useState(false);
  const [ruTitle, setRuTitle] = useState('');
  const [ruType, setRuType] = useState<'NOTICE' | 'SCHEME_OFFER' | 'CATALOGUE_UPDATE' | 'GENERAL'>('NOTICE');
  const [ruBody, setRuBody] = useState('');
  const [ruPinned, setRuPinned] = useState(false);
  const [ruAttachment, setRuAttachment] = useState<{ name: string; mimeType: string; dataUrl: string } | null>(null);
  const [ruMemberSearch, setRuMemberSearch] = useState('');
  const [ruPosting, setRuPosting] = useState(false);
  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [staffDirectory, setStaffDirectory] = useState<
    Array<{ id: string; name: string; role: string; employeeId?: string; status: string; online: boolean }>
  >([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [selectedThreadKey, setSelectedThreadKey] = useState<string>('');
  const [threadFilter, setThreadFilter] = useState<'ALL' | 'GROUP' | 'DIRECT' | 'ORDER'>('ALL');
  const [threadSearch, setThreadSearch] = useState('');
  const [mobileShowMessages, setMobileShowMessages] = useState(Boolean(initialOrderId));

  // Active thread state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [groupDetails, setGroupDetails] = useState<{ group: ChatGroup; members: ChatGroupMember[] } | null>(null);
  const [orderDetails, setOrderDetails] = useState<
    (OrderDiscussionDetail & {
      village?: string;
      busyInvoiceNumber?: string;
      status: string;
      discussionStatus?: OrderDiscussionStatus;
    }) | null
  >(null);

  // Composer state
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ChatMessage | null>(null);
  const [editTarget, setEditTarget] = useState<ChatMessage | null>(null);
  const [forwardTarget, setForwardTarget] = useState<ChatMessage | null>(null);
  const [pendingFile, setPendingFile] = useState<{
    fileName: string;
    mimeType: string;
    dataBase64: string;
    fileSize: number;
  } | null>(null);
  const [msgSearchQuery, setMsgSearchQuery] = useState('');
  const [showMsgSearch, setShowMsgSearch] = useState(false);
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Modals / Drawers
  const [showNewDmModal, setShowNewDmModal] = useState(false);
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupPhotoUrl, setNewGroupPhotoUrl] = useState('');
  const [newGroupAdminOnly, setNewGroupAdminOnly] = useState(false);
  const [newGroupAllowDocs, setNewGroupAllowDocs] = useState(true);
  const [newGroupAllowAnnounce, setNewGroupAllowAnnounce] = useState(true);
  const [newGroupMembers, setNewGroupMembers] = useState<string[]>([]);
  const [showGroupSettings, setShowGroupSettings] = useState(false);
  const [editGroupName, setEditGroupName] = useState('');
  const [editGroupDesc, setEditGroupDesc] = useState('');
  const [editGroupPhotoUrl, setEditGroupPhotoUrl] = useState('');
  const [editGroupAdminOnly, setEditGroupAdminOnly] = useState(false);
  const [editGroupAllowDocs, setEditGroupAllowDocs] = useState(true);
  const [editGroupAllowAnnounce, setEditGroupAllowAnnounce] = useState(true);
  const [showModerationLogs, setShowModerationLogs] = useState(false);
  const [moderationLogs, setModerationLogs] = useState<ChatModerationLog[]>([]);

  // Order discussion Solve / Reopen modal
  const [statusModalAction, setStatusModalAction] = useState<'SOLVE' | 'REOPEN' | null>(null);
  const [statusModalReason, setStatusModalReason] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Admin Control & Discussion Dashboard states
  const [adminUsers, setAdminUsers] = useState<ChatUserAccessRecord[]>([]);
  const [adminActivity, setAdminActivity] = useState<Awaited<ReturnType<typeof fetchChatAdminActivity>>>(null);
  const [adminControlLoading, setAdminControlLoading] = useState(false);
  const [adminAccessReason, setAdminAccessReason] = useState('');
  const [dashData, setDashData] = useState<Awaited<ReturnType<typeof fetchOrderDiscussionsDashboard>>>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashFilterStatus, setDashFilterStatus] = useState('');
  const [dashFilterRole, setDashFilterRole] = useState('');
  const [dashOverdueOnly, setDashOverdueOnly] = useState(false);
  const [dashSearch, setDashSearch] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Block RETAILER defensively on client too
  if (currentUser.role === 'RETAILER') {
    return (
      <div className="p-6 text-center text-sm text-[var(--erp-muted)]">
        Internal Staff Team Chat is strictly restricted to company staff.
      </div>
    );
  }

  const loadChatBootstrap = useCallback(async (keepSelected = true) => {
    try {
      setErrorMsg(null);
      const data = await chatApi<{
        threads: ChatThreadSummary[];
        totalUnreadCount: number;
        staffDirectory: Array<{ id: string; name: string; role: string; employeeId?: string; status: string; online: boolean }>;
        onlineUserIds: string[];
      }>('/api/chat/bootstrap');
      setThreads(data.threads || []);
      setStaffDirectory(data.staffDirectory || []);
      setOnlineUserIds(data.onlineUserIds || []);
      setChatUnreadCount(data.totalUnreadCount || 0);
      if (!keepSelected && data.threads?.length > 0 && !selectedThreadKey) {
        const first = data.threads[0];
        setSelectedThreadKey(first.threadKey || `${first.threadType}:${first.threadId}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Team Chat');
    } finally {
      setLoading(false);
    }
  }, [selectedThreadKey, setChatUnreadCount]);

  useEffect(() => {
    void loadChatBootstrap(false);
  }, []);

  // If initialOrderId is passed (from Discuss Order modal), create/open that order thread immediately
  useEffect(() => {
    if (!initialOrderId) return;
    let active = true;
    (async () => {
      try {
        const res = await chatApi<{ thread: ChatThreadSummary }>(
          `/api/chat/order-thread/${encodeURIComponent(initialOrderId)}`,
          { method: 'POST', body: '{}' }
        );
        if (!active) return;
        await loadChatBootstrap(true);
        if (res.thread) {
          setSelectedThreadKey(res.thread.threadKey || `${res.thread.threadType}:${res.thread.threadId}`);
          setMobileShowMessages(true);
        }
      } catch (err) {
        if (active) setErrorMsg(err instanceof Error ? err.message : 'Unable to open Order Discussion');
      }
    })();
    return () => {
      active = false;
    };
  }, [initialOrderId]);

  const activeThread = useMemo(
    () => threads.find((t) => (t.threadKey || `${t.threadType}:${t.threadId}`) === selectedThreadKey) || null,
    [threads, selectedThreadKey]
  );

  const loadMessagesForThread = useCallback(
    async (thread: ChatThreadSummary, search = '', pinnedOnly = false) => {
      setMessagesLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (pinnedOnly) params.set('pinnedOnly', '1');
        const qs = params.toString();
        const data = await chatApi<{
          messages: ChatMessage[];
          groupDetails?: { group: ChatGroup; members: ChatGroupMember[] } | null;
          orderDetails?:
            | (OrderDiscussionDetail & {
                village?: string;
                busyInvoiceNumber?: string;
                status: string;
                discussionStatus?: OrderDiscussionStatus;
              })
            | null;
        }>(`/api/chat/threads/${encodeURIComponent(thread.threadType)}/${encodeURIComponent(thread.threadId)}/messages${qs ? `?${qs}` : ''}`);
        setMessages(data.messages || []);
        setGroupDetails(data.groupDetails || null);
        setOrderDetails(data.orderDetails || null);
        if (data.groupDetails) {
          setEditGroupName(data.groupDetails.group.name);
          setEditGroupDesc(data.groupDetails.group.description || '');
          setEditGroupPhotoUrl(data.groupDetails.group.photoUrl || '');
          setEditGroupAdminOnly(Boolean(data.groupDetails.group.adminOnlySend));
          setEditGroupAllowDocs(data.groupDetails.group.allowDocsSend !== false);
          setEditGroupAllowAnnounce(data.groupDetails.group.allowAnnouncements !== false);
        }
        // Mark read cleanly
        const lastMsg = data.messages?.[data.messages.length - 1];
        if (lastMsg && thread.unreadCount > 0) {
          void chatApi<{ totalUnreadCount: number }>(
            `/api/chat/threads/${encodeURIComponent(thread.threadType)}/${encodeURIComponent(thread.threadId)}/read`,
            { method: 'POST', body: JSON.stringify({ lastMessageId: lastMsg.id }) }
          ).then((r) => {
            setChatUnreadCount(r.totalUnreadCount || 0);
            const targetKey = thread.threadKey || `${thread.threadType}:${thread.threadId}`;
            setThreads((prev) =>
              prev.map((t) => ((t.threadKey || `${t.threadType}:${t.threadId}`) === targetKey ? { ...t, unreadCount: 0 } : t))
            );
          });
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load messages');
      } finally {
        setMessagesLoading(false);
      }
    },
    [setChatUnreadCount]
  );

  useEffect(() => {
    if (!activeThread) return;
    void loadMessagesForThread(activeThread, msgSearchQuery, showPinnedOnly);
  }, [selectedThreadKey, showPinnedOnly]);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedThreadKey]);

  // Listen to real WebSocket events pushed via AppContext
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail?.event) return;
      if (detail.event === 'chat:message') {
        const msg = (detail.data?.message || detail.data) as ChatMessage;
        if (activeThread && msg && msg.threadType === activeThread.threadType && msg.threadId === activeThread.threadId) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          if (msg.senderId !== currentUser.id) {
            void chatApi(
              `/api/chat/threads/${encodeURIComponent(activeThread.threadType)}/${encodeURIComponent(activeThread.threadId)}/read`,
              { method: 'POST', body: JSON.stringify({ lastMessageId: msg.id }) }
            );
          }
        }
        void loadChatBootstrap(true);
      } else if (
        detail.event === 'chat:message_edited' ||
        detail.event === 'chat:message_updated' ||
        detail.event === 'chat:message_deleted' ||
        detail.event === 'chat:message_pinned' ||
        detail.event === 'chat:reaction' ||
        detail.event === 'chat:message_reaction'
      ) {
        const msg = (detail.data?.message || detail.data) as ChatMessage;
        if (activeThread && msg && msg.threadType === activeThread.threadType && msg.threadId === activeThread.threadId) {
          setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
        }
        void loadChatBootstrap(true);
      } else if (detail.event === 'chat:read_receipt') {
        const info = detail.data as { threadType: string; threadId: string; userId: string; readAt: string };
        if (activeThread && info.threadType === activeThread.threadType && info.threadId === activeThread.threadId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.readByUserIds?.includes(info.userId)
                ? m
                : { ...m, readByUserIds: [...(m.readByUserIds || []), info.userId] }
            )
          );
        }
      } else if (detail.event === 'chat:presence') {
        if (Array.isArray(detail.data?.onlineUserIds)) {
          setOnlineUserIds(detail.data.onlineUserIds);
        }
      } else if (detail.event === 'chat:order_discussion_updated') {
        if (activeThread && activeThread.threadType === 'ORDER' && detail.data?.threadId === activeThread.threadId) {
          void loadMessagesForThread(activeThread);
        }
        void loadChatBootstrap(true);
      } else if (detail.event === 'chat:group_updated' || detail.event === 'chat:direct_created' || detail.event === 'chat:order_thread_ready') {
        void loadChatBootstrap(true);
        if (
          activeThread &&
          detail.event === 'chat:group_updated' &&
          (detail.data?.groupId === activeThread.threadId || detail.data?.group?.id === activeThread.threadId)
        ) {
          void loadMessagesForThread(activeThread);
        }
      }
    };
    window.addEventListener('monika:chat-ws', handler);
    return () => window.removeEventListener('monika:chat-ws', handler);
  }, [activeThread, currentUser.id, loadChatBootstrap, loadMessagesForThread]);

  const loadAdminControlPanel = useCallback(async () => {
    if (!isAdmin) return;
    setAdminControlLoading(true);
    const [uRows, act] = await Promise.all([fetchChatAdminUsers(), fetchChatAdminActivity()]);
    setAdminUsers(uRows);
    setAdminActivity(act);
    setAdminControlLoading(false);
  }, [isAdmin, fetchChatAdminUsers, fetchChatAdminActivity]);

  const loadDiscussionDashboard = useCallback(async () => {
    if (!canViewDiscussionDashboard) return;
    setDashLoading(true);
    const d = await fetchOrderDiscussionsDashboard({
      status: dashFilterStatus || undefined,
      role: dashFilterRole || undefined,
      overdueOnly: dashOverdueOnly,
      search: dashSearch || undefined,
    });
    setDashData(d);
    setDashLoading(false);
  }, [canViewDiscussionDashboard, fetchOrderDiscussionsDashboard, dashFilterStatus, dashFilterRole, dashOverdueOnly, dashSearch]);

  useEffect(() => {
    if (workspaceView === 'ADMIN_CONTROL') void loadAdminControlPanel();
    if (workspaceView === 'DISCUSSION_DASHBOARD') void loadDiscussionDashboard();
  }, [workspaceView, loadAdminControlPanel, loadDiscussionDashboard]);

  const handleDiscussionStatusSubmit = async () => {
    if (!activeThread || activeThread.threadType !== 'ORDER' || !statusModalAction) return;
    if (statusModalAction === 'REOPEN' && !statusModalReason.trim()) {
      setErrorMsg('Reopen reason is mandatory.');
      return;
    }
    setStatusUpdating(true);
    const resp = await updateOrderDiscussionStatus(activeThread.threadId, {
      action: statusModalAction,
      resolutionNote: statusModalAction === 'SOLVE' ? statusModalReason.trim() || 'Resolved' : undefined,
      reason: statusModalAction === 'REOPEN' ? statusModalReason.trim() : undefined,
    });
    setStatusUpdating(false);
    if (!resp.success) {
      setErrorMsg(resp.error || 'Failed to update discussion status');
      return;
    }
    setStatusModalAction(null);
    setStatusModalReason('');
    await loadMessagesForThread(activeThread);
    await loadChatBootstrap(true);
  };

  const filteredThreads = useMemo(() => {
    return threads.filter((t) => {
      if (threadFilter !== 'ALL' && t.threadType !== threadFilter) return false;
      if (threadSearch.trim()) {
        const q = threadSearch.toLowerCase();
        const hit =
          t.title.toLowerCase().includes(q) ||
          (t.subtitle || '').toLowerCase().includes(q) ||
          (t.lastMessage?.body || '').toLowerCase().includes(q) ||
          (t.orderNumber || '').toLowerCase().includes(q) ||
          (t.orderShopName || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [threads, threadFilter, threadSearch]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 7 * 1024 * 1024) {
      setErrorMsg('File size must be under 7 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      const b64 = comma >= 0 ? result.slice(comma + 1) : result;
      setPendingFile({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataBase64: b64,
        fileSize: file.size,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeThread || sending) return;
    const text = draftText.trim();
    if (!text && !pendingFile) return;

    setSending(true);
    setErrorMsg(null);
    try {
      if (editTarget) {
        const res = await chatApi<{ message: ChatMessage }>(`/api/chat/messages/${encodeURIComponent(editTarget.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ body: text }),
        });
        setMessages((prev) => prev.map((m) => (m.id === res.message.id ? res.message : m)));
        setEditTarget(null);
        setDraftText('');
      } else {
        const res = await chatApi<{ message: ChatMessage }>(
          `/api/chat/threads/${encodeURIComponent(activeThread.threadType)}/${encodeURIComponent(activeThread.threadId)}/messages`,
          {
            method: 'POST',
            body: JSON.stringify({
              body: text,
              replyToMessageId: replyTarget?.id,
              attachment: pendingFile || undefined,
            }),
          }
        );
        setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
        setDraftText('');
        setReplyTarget(null);
        setPendingFile(null);
        void loadChatBootstrap(true);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Send failed');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMsg = async (msg: ChatMessage) => {
    try {
      const res = await chatApi<{ message: ChatMessage }>(`/api/chat/messages/${encodeURIComponent(msg.id)}`, {
        method: 'DELETE',
      });
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? res.message : m)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete');
    }
  };

  const handleReactMsg = async (msg: ChatMessage, emoji: string) => {
    try {
      const res = await chatApi<{ message: ChatMessage }>(`/api/chat/messages/${encodeURIComponent(msg.id)}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? res.message : m)));
    } catch {
      // ignore
    }
  };

  const handleTogglePin = async (msg: ChatMessage) => {
    try {
      const res = await chatApi<{ message: ChatMessage }>(`/api/chat/messages/${encodeURIComponent(msg.id)}/pin`, {
        method: 'POST',
        body: '{}',
      });
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? res.message : m)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to toggle pin');
    }
  };

  const handleForwardToThread = async (target: ChatThreadSummary) => {
    if (!forwardTarget) return;
    const tKey = target.threadKey || `${target.threadType}:${target.threadId}`;
    try {
      await chatApi(
        `/api/chat/threads/${encodeURIComponent(target.threadType)}/${encodeURIComponent(target.threadId)}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({
            body: forwardTarget.body || (forwardTarget.attachment ? `[Attachment: ${forwardTarget.attachment.originalName}]` : ''),
            forwardedFromMessageId: forwardTarget.id,
          }),
        }
      );
      setForwardTarget(null);
      setSelectedThreadKey(tKey);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Forward failed');
    }
  };

  const handleToggleMute = async (thread: ChatThreadSummary) => {
    const tKey = thread.threadKey || `${thread.threadType}:${thread.threadId}`;
    try {
      await chatApi('/api/chat/preferences', {
        method: 'POST',
        body: JSON.stringify({ threadKey: tKey, muted: !thread.isMuted }),
      });
      setThreads((prev) =>
        prev.map((t) => ((t.threadKey || `${t.threadType}:${t.threadId}`) === tKey ? { ...t, isMuted: !t.isMuted } : t))
      );
    } catch {
      // ignore
    }
  };

  const handleStartDm = async (recipientId: string) => {
    try {
      const res = await chatApi<{ thread?: ChatThreadSummary; threadId?: string }>('/api/chat/direct', {
        method: 'POST',
        body: JSON.stringify({ recipientId }),
      });
      setShowNewDmModal(false);
      await loadChatBootstrap(true);
      const nextKey =
        res.thread?.threadKey ||
        (res.thread ? `${res.thread.threadType}:${res.thread.threadId}` : res.threadId ? `DIRECT:${res.threadId}` : '');
      if (nextKey) setSelectedThreadKey(nextKey);
      setMobileShowMessages(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cannot start direct chat');
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    try {
      const res = await chatApi<{ group: ChatGroup }>('/api/chat/groups', {
        method: 'POST',
        body: JSON.stringify({
          name: newGroupName.trim(),
          description: newGroupDesc.trim(),
          photoUrl: newGroupPhotoUrl.trim() || undefined,
          adminOnlySend: newGroupAdminOnly,
          allowDocsSend: newGroupAllowDocs,
          allowAnnouncements: newGroupAllowAnnounce,
          memberIds: newGroupMembers,
        }),
      });
      setShowNewGroupModal(false);
      setNewGroupName('');
      setNewGroupDesc('');
      setNewGroupPhotoUrl('');
      setNewGroupMembers([]);
      await loadChatBootstrap(true);
      setSelectedThreadKey(`GROUP:${res.group.id}`);
      setMobileShowMessages(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Group creation failed');
    }
  };

  const handleSaveGroupSettings = async () => {
    if (!groupDetails) return;
    try {
      await chatApi(`/api/chat/groups/${encodeURIComponent(groupDetails.group.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editGroupName.trim(),
          description: editGroupDesc.trim(),
          photoUrl: editGroupPhotoUrl.trim() || null,
          adminOnlySend: editGroupAdminOnly,
          allowDocsSend: editGroupAllowDocs,
          allowAnnouncements: editGroupAllowAnnounce,
        }),
      });
      await loadChatBootstrap(true);
      if (activeThread) await loadMessagesForThread(activeThread);
      setShowGroupSettings(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed updating group');
    }
  };

  const handleMemberChange = async (action: 'ADD' | 'REMOVE' | 'TOGGLE_ADMIN', userId: string, makeAdmin?: boolean) => {
    if (!groupDetails) return;
    try {
      await chatApi(`/api/chat/groups/${encodeURIComponent(groupDetails.group.id)}/members`, {
        method: 'POST',
        body: JSON.stringify({ action, userId, makeAdmin }),
      });
      if (activeThread) await loadMessagesForThread(activeThread);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Member update failed');
    }
  };

  const handleArchiveGroup = async () => {
    if (!groupDetails) return;
    try {
      await chatApi(`/api/chat/groups/${encodeURIComponent(groupDetails.group.id)}/archive`, { method: 'POST' });
      setShowGroupSettings(false);
      setSelectedThreadKey('');
      await loadChatBootstrap(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to archive group');
    }
  };

  const loadModerationLogs = async () => {
    try {
      const res = await chatApi<{ logs: ChatModerationLog[] }>('/api/chat/moderation-logs');
      setModerationLogs(res.logs || []);
      setShowModerationLogs(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load moderation logs');
    }
  };

  const canSendInActiveThread = useMemo(() => {
    if (!activeThread) return false;
    if (activeThread.threadType === 'GROUP' && activeThread.adminOnlySend) {
      const meMember = groupDetails?.members.find((m) => m.userId === currentUser.id);
      return isAdmin || Boolean(meMember?.isGroupAdmin);
    }
    return true;
  }, [activeThread, groupDetails, currentUser.id, isAdmin]);

  const pinnedMessages = useMemo(() => messages.filter((m) => m.isPinned && !m.deletedAt), [messages]);
  const memberIdsSet = useMemo(
    () => new Set((groupDetails?.members || []).map((m) => m.userId)),
    [groupDetails]
  );

  // Check if message can still be edited (< 15 min)
  const canEditMessage = (m: ChatMessage) => {
    if (m.senderId !== currentUser.id || Boolean(m.deletedAt)) return false;
    return Date.now() - Date.parse(m.createdAt) <= 15 * 60 * 1000;
  };

  return (
    <div
      className={`flex flex-col bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl overflow-hidden ${
        compactModalMode ? 'h-[82vh] max-h-[760px]' : 'h-[calc(100vh-140px)] min-h-[540px]'
      }`}
    >
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#13A89E]/15 text-[#13A89E] flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[var(--erp-text)] truncate">Monika Team Chat</h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                  chatWsConnected
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${chatWsConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {chatWsConnected ? 'Live' : 'Reconnecting'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--erp-muted)] truncate">
              Internal Staff Communication · Order Discussions · {onlineUserIds.length} Staff Online
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {!compactModalMode && canManageRetailerUpdates && (
            <button
              type="button"
              onClick={async () => {
                const next = workspaceView === 'RETAILER_UPDATES' ? 'CHAT' : 'RETAILER_UPDATES';
                setWorkspaceView(next);
                if (next === 'RETAILER_UPDATES') {
                  setRuLoading(true);
                  const d = await fetchRetailerAnnouncements();
                  setRuFeed(d);
                  setRuLoading(false);
                }
              }}
              className={`px-2.5 py-1.5 min-h-[36px] rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                workspaceView === 'RETAILER_UPDATES'
                  ? 'border-[#13A89E] bg-[#13A89E] text-white'
                  : 'border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] hover:border-[#13A89E]'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Retailer Updates</span>
            </button>
          )}
          {!compactModalMode && canViewDiscussionDashboard && (
            <button
              type="button"
              onClick={() => setWorkspaceView(workspaceView === 'DISCUSSION_DASHBOARD' ? 'CHAT' : 'DISCUSSION_DASHBOARD')}
              className={`px-2.5 py-1.5 min-h-[36px] rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                workspaceView === 'DISCUSSION_DASHBOARD'
                  ? 'border-[#13A89E] bg-[#13A89E] text-white'
                  : 'border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] hover:border-[#13A89E]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Discussion Dashboard</span>
            </button>
          )}
          {!compactModalMode && isAdmin && (
            <button
              type="button"
              onClick={() => setWorkspaceView(workspaceView === 'ADMIN_CONTROL' ? 'CHAT' : 'ADMIN_CONTROL')}
              className={`px-2.5 py-1.5 min-h-[36px] rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                workspaceView === 'ADMIN_CONTROL'
                  ? 'border-[#142B3B] bg-[#142B3B] text-white'
                  : 'border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] hover:border-[#13A89E]'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[#13A89E]" />
              <span className="hidden sm:inline">Access &amp; Group Control</span>
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={loadModerationLogs}
              className="px-2.5 py-1.5 min-h-[36px] rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-xs font-semibold text-[var(--erp-text)] hover:border-[#13A89E] flex items-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[#13A89E]" />
              <span className="hidden sm:inline">Moderation Logs</span>
            </button>
          )}
          {onCloseModal && (
            <button
              type="button"
              onClick={onCloseModal}
              className="p-2 rounded-xl border border-[var(--erp-border)] hover:bg-[var(--erp-surface)] text-[var(--erp-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-2 bg-rose-500/10 border-b border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-bold px-1.5 cursor-pointer">✕</button>
        </div>
      )}

      {workspaceView === 'ADMIN_CONTROL' && isAdmin ? (
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[var(--erp-bg)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[var(--erp-text)]">Admin Team Chat Membership &amp; Activity Control</h3>
              <p className="text-xs text-[var(--erp-muted)]">Add, remove, activate or deactivate employee Team Chat access. Past messages are preserved cleanly.</p>
            </div>
            <button
              type="button"
              onClick={() => setWorkspaceView('CHAT')}
              className="px-3 py-1.5 rounded-xl bg-[#13A89E] text-white text-xs font-bold cursor-pointer"
            >
              Back to Chat
            </button>
          </div>

          {adminActivity && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="mi-card p-3">
                <p className="text-[11px] text-[var(--erp-muted)] font-semibold">Total Messages</p>
                <p className="text-lg font-black text-[var(--erp-text)] tabular-nums">{adminActivity.totalMessages}</p>
              </div>
              <div className="mi-card p-3">
                <p className="text-[11px] text-[var(--erp-muted)] font-semibold">Order Discussions</p>
                <p className="text-lg font-black text-[#13A89E] tabular-nums">{adminActivity.totalOrderDiscussions}</p>
              </div>
              <div className="mi-card p-3">
                <p className="text-[11px] text-[var(--erp-muted)] font-semibold">Online Now</p>
                <p className="text-lg font-black text-emerald-500 tabular-nums">{adminActivity.onlineUserIds.length}</p>
              </div>
              <div className="mi-card p-3">
                <p className="text-[11px] text-[var(--erp-muted)] font-semibold">Active Groups</p>
                <p className="text-lg font-black text-[var(--erp-text)] tabular-nums">
                  {adminActivity.groups.filter((g) => !g.isArchived).length}
                </p>
              </div>
            </div>
          )}

          <div className="mi-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-[var(--erp-muted)]">
                Employee Team Chat Access ({adminUsers.length})
              </h4>
              <input
                type="text"
                value={adminAccessReason}
                onChange={(e) => setAdminAccessReason(e.target.value)}
                placeholder="Reason for access change (optional)..."
                className="px-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)] w-64"
              />
            </div>

            {adminControlLoading ? (
              <p className="text-xs text-[var(--erp-muted)] py-6 text-center">Loading employee chat access...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--erp-border)] text-[var(--erp-muted)]">
                      <th className="py-2 pr-3">Employee</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Groups</th>
                      <th className="py-2 pr-3">Msgs</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--erp-border)]">
                    {adminUsers.map((u) => (
                      <tr key={u.userId}>
                        <td className="py-2.5 pr-3 font-bold text-[var(--erp-text)]">
                          {u.userName} {u.employeeId ? <span className="text-[10px] text-[var(--erp-muted)]">({u.employeeId})</span> : null}
                        </td>
                        <td className="py-2.5 pr-3 text-[var(--erp-muted)]">{ROLE_LABELS[u.role] || u.role}</td>
                        <td className="py-2.5 pr-3 text-[11px] text-[var(--erp-muted)]">
                          {u.groupMemberships.map((gm) => `${gm.groupName}${gm.isGroupAdmin ? ' ★' : ''}`).join(', ') || 'None'}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums font-semibold">{u.messageCount || 0}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              !u.isMemberOfTeamChat
                                ? 'bg-slate-500/15 text-slate-500'
                                : u.isEnabled
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {!u.isMemberOfTeamChat ? 'Removed' : u.isEnabled ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td className="py-2.5 text-right space-x-1 whitespace-nowrap">
                          {!isAdminRole(u.role) && (
                            <>
                              {(!u.isMemberOfTeamChat || !u.isEnabled) ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await updateChatUserAccess(u.userId, u.isMemberOfTeamChat ? 'ACTIVATE' : 'ADD', adminAccessReason);
                                    await loadAdminControlPanel();
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  {u.isMemberOfTeamChat ? 'Activate' : 'Add to Chat'}
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await updateChatUserAccess(u.userId, 'DEACTIVATE', adminAccessReason);
                                      await loadAdminControlPanel();
                                    }}
                                    className="px-2.5 py-1 rounded-lg border border-amber-500/40 text-amber-600 text-[10px] font-bold cursor-pointer"
                                  >
                                    Deactivate
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await updateChatUserAccess(u.userId, 'REMOVE', adminAccessReason);
                                      await loadAdminControlPanel();
                                    }}
                                    className="px-2.5 py-1 rounded-lg border border-rose-500/40 text-rose-600 text-[10px] font-bold cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : workspaceView === 'DISCUSSION_DASHBOARD' && canViewDiscussionDashboard ? (
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[var(--erp-bg)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[var(--erp-text)]">Order Discussions Status Dashboard</h3>
              <p className="text-xs text-[var(--erp-muted)]">Track open, waiting-for-reply, overdue, solved &amp; reopened order threads.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadDiscussionDashboard()}
                className="px-3 py-1.5 rounded-xl border border-[var(--erp-border)] text-xs font-bold cursor-pointer"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceView('CHAT')}
                className="px-3 py-1.5 rounded-xl bg-[#13A89E] text-white text-xs font-bold cursor-pointer"
              >
                Back to Chat
              </button>
            </div>
          </div>

          {dashData && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {[
                { label: 'Total Pending', val: dashData.counts.totalPending || 0, cls: 'text-amber-500' },
                { label: 'Wait: Salesman', val: dashData.counts.waitingForSalesman || 0, cls: 'text-sky-500' },
                { label: 'Wait: Biller', val: dashData.counts.waitingForBiller || 0, cls: 'text-[#13A89E]' },
                { label: 'Wait: Packer', val: dashData.counts.waitingForPacker || 0, cls: 'text-orange-500' },
                { label: 'Wait: Delivery', val: dashData.counts.waitingForDeliveryBoy || 0, cls: 'text-purple-500' },
                { label: 'Solved', val: dashData.counts.solved || 0, cls: 'text-emerald-500' },
                { label: 'Overdue (>4h)', val: dashData.counts.overdue || 0, cls: 'text-rose-500' },
              ].map((k) => (
                <div key={k.label} className="mi-card p-3">
                  <p className="text-[10px] font-bold text-[var(--erp-muted)] uppercase">{k.label}</p>
                  <p className={`text-lg font-black tabular-nums mt-0.5 ${k.cls}`}>{k.val}</p>
                </div>
              ))}
            </div>
          )}

          <div className="mi-card p-3 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={dashSearch}
              onChange={(e) => setDashSearch(e.target.value)}
              placeholder="Search order #, shop, raised by..."
              className="px-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)] flex-1 min-w-[180px]"
            />
            <select
              value={dashFilterStatus}
              onChange={(e) => setDashFilterStatus(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)]"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending (Open)</option>
              <option value="PENDING_DISCUSSION">Pending Discussion</option>
              <option value="IN_DISCUSSION">In Discussion</option>
              <option value="WAITING_FOR_REPLY">Waiting For Reply</option>
              <option value="SOLVED">Solved</option>
              <option value="REOPENED">Reopened</option>
            </select>
            <select
              value={dashFilterRole}
              onChange={(e) => setDashFilterRole(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)]"
            >
              <option value="">All Roles</option>
              <option value="SALESMAN">Salesman</option>
              <option value="BILLER">Biller</option>
              <option value="PACKER">Packer</option>
              <option value="DELIVERY_BOY">Delivery Boy</option>
              <option value="ADMIN">Admin</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--erp-text)] cursor-pointer px-2">
              <input
                type="checkbox"
                checked={dashOverdueOnly}
                onChange={(e) => setDashOverdueOnly(e.target.checked)}
              />
              Overdue Only
            </label>
          </div>

          <div className="mi-card p-3 overflow-x-auto">
            {dashLoading ? (
              <p className="text-xs text-[var(--erp-muted)] py-6 text-center">Loading order discussions...</p>
            ) : !dashData || dashData.threads.length === 0 ? (
              <p className="text-xs text-[var(--erp-muted)] py-6 text-center">No order discussions match your filters.</p>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] text-[var(--erp-muted)]">
                    <th className="py-2 pr-3">Order / Shop</th>
                    <th className="py-2 pr-3">Raised By</th>
                    <th className="py-2 pr-3">Target Roles &amp; Responder</th>
                    <th className="py-2 pr-3">Discussion Status</th>
                    <th className="py-2 pr-3">Msgs</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {dashData.threads.map((th) => (
                    <tr key={th.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-black text-[var(--erp-text)]">{th.orderNumber}</p>
                        <p className="text-[11px] text-[var(--erp-muted)]">{th.shopName}</p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold">{th.raisedByName}</p>
                        <p className="text-[10px] text-[var(--erp-muted)]">{th.raisedByRole}</p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="text-[11px] font-bold">{th.targetRoles.join(', ') || 'General Staff'}</p>
                        {th.assignedResponderName && (
                          <p className="text-[10px] text-[#13A89E]">Responder: {th.assignedResponderName}</p>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            th.status === 'SOLVED'
                              ? 'bg-emerald-500/15 text-emerald-600'
                              : th.isOverdue
                              ? 'bg-rose-500/15 text-rose-600'
                              : 'bg-amber-500/15 text-amber-600'
                          }`}
                        >
                          {th.status.replace(/_/g, ' ')} {th.isOverdue ? '· OVERDUE' : ''}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums font-semibold">{th.messageCount || 0}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setWorkspaceView('CHAT');
                            setThreadFilter('ORDER');
                            setSelectedThreadKey(`ORDER:${th.id}`);
                            setMobileShowMessages(true);
                          }}
                          className="px-3 py-1 rounded-lg bg-[#13A89E] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Open Thread
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : workspaceView === 'RETAILER_UPDATES' && canManageRetailerUpdates ? (
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[var(--erp-bg)] text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[var(--erp-text)]">
                {ruFeed?.group?.name || 'Monika Industries – Retailer Updates'} (Broadcast Channel)
              </h3>
              <p className="text-xs text-[var(--erp-muted)]">
                Read-only official feed for approved Retailers. Shopkeepers never see each other&apos;s identity.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setRuLoading(true);
                  setRuFeed(await fetchRetailerAnnouncements());
                  setRuLoading(false);
                }}
                className="px-3 py-1.5 rounded-xl border border-[var(--erp-border)] font-bold cursor-pointer"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceView('CHAT')}
                className="px-3 py-1.5 rounded-xl bg-[#13A89E] text-white font-bold cursor-pointer"
              >
                Back to Staff Chat
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Composer + Posted Announcements */}
            <div className="lg:col-span-7 space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!ruBody.trim() && !ruAttachment) return;
                  setRuPosting(true);
                  const res = await postRetailerAnnouncement({
                    title: ruTitle.trim() || undefined,
                    messageType: ruType,
                    body: ruBody.trim() || (ruAttachment ? `Shared attachment: ${ruAttachment.name}` : ''),
                    isPinned: ruPinned,
                    attachmentDataUrl: ruAttachment?.dataUrl,
                    attachmentMimeType: ruAttachment?.mimeType,
                    attachmentName: ruAttachment?.name,
                  });
                  setRuPosting(false);
                  if (res.success) {
                    setRuTitle('');
                    setRuBody('');
                    setRuPinned(false);
                    setRuAttachment(null);
                    setRuFeed(await fetchRetailerAnnouncements());
                  } else {
                    setErrorMsg(res.error || 'Failed to publish update');
                  }
                }}
                className="mi-card p-4 space-y-3"
              >
                <div className="font-bold text-sm text-[var(--erp-text)]">Broadcast Official Retailer Update</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={ruTitle}
                    onChange={(e) => setRuTitle(e.target.value)}
                    placeholder="Title (optional)..."
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  />
                  <select
                    value={ruType}
                    onChange={(e) => setRuType(e.target.value as 'NOTICE' | 'SCHEME_OFFER' | 'CATALOGUE_UPDATE' | 'GENERAL')}
                    className="px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-bold"
                  >
                    <option value="NOTICE">NOTICE</option>
                    <option value="SCHEME_OFFER">SCHEME OFFER</option>
                    <option value="CATALOGUE_UPDATE">CATALOGUE UPDATE</option>
                    <option value="GENERAL">GENERAL</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={ruBody}
                  onChange={(e) => setRuBody(e.target.value)}
                  placeholder="Write official notice, offer, or dispatch timing announcement for approved Shopkeepers..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                      <input type="checkbox" checked={ruPinned} onChange={(e) => setRuPinned(e.target.checked)} />
                      <span>Pin Message</span>
                    </label>
                    <label className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold cursor-pointer">
                      <span>{ruAttachment ? `Attached: ${ruAttachment.name}` : 'Attach PDF / Image'}</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const r = new FileReader();
                          r.onload = () => {
                            if (typeof r.result === 'string') {
                              setRuAttachment({ name: f.name, mimeType: f.type || 'application/octet-stream', dataUrl: r.result });
                            }
                          };
                          r.readAsDataURL(f);
                        }}
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={ruPosting}
                    className="px-4 py-2 rounded-xl bg-[#13A89E] hover:bg-[#0F8C83] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{ruPosting ? 'Posting...' : 'Publish to Retailers'}</span>
                  </button>
                </div>
              </form>

              <div className="mi-card p-4 space-y-2.5">
                <div className="font-bold text-sm text-[var(--erp-text)]">Published Announcements ({ruFeed?.messages?.length || 0})</div>
                {ruLoading ? (
                  <p className="py-6 text-center text-[var(--erp-muted)]">Loading feed...</p>
                ) : !ruFeed || ruFeed.messages.length === 0 ? (
                  <p className="py-6 text-center text-[var(--erp-muted)]">No updates posted yet.</p>
                ) : (
                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                    {ruFeed.messages.map((m) => (
                      <div key={m.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-[#142B3B] text-white text-[10px] font-bold">{m.messageType}</span>
                            {m.isPinned && <span className="text-[10px] font-bold text-amber-600">PINNED</span>}
                            <span className="text-[11px] text-[var(--erp-muted)]">Reads: <strong>{m.readCount || 0}</strong></span>
                          </div>
                          {(isAdmin || m.senderId === currentUser.id) && (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteRetailerAnnouncement(m.id);
                                setRuFeed(await fetchRetailerAnnouncements());
                              }}
                              className="text-rose-600 hover:underline font-bold text-[11px] cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        {m.title && <div className="font-bold text-[var(--erp-text)]">{m.title}</div>}
                        <p className="text-[var(--erp-text)] whitespace-pre-line">{m.body}</p>
                        {m.attachment && (
                          <div className="text-[11px] font-semibold text-[#13A89E]">Attachment: {m.attachment.name}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Admin-only Member Inclusion Control */}
            <div className="lg:col-span-5 mi-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm text-[var(--erp-text)]">Channel Member Access ({ruFeed?.members?.length || 0})</div>
              </div>
              {!ruFeed?.canManageMembers ? (
                <p className="text-[var(--erp-muted)]">Approved shopkeepers are synced automatically. Only Admin / Super Admin can override manual include/exclude rules.</p>
              ) : (
                <>
                  <input
                    type="text"
                    value={ruMemberSearch}
                    onChange={(e) => setRuMemberSearch(e.target.value)}
                    placeholder="Filter shopkeepers by name or village..."
                    className="mi-input w-full"
                  />
                  <div className="space-y-1.5 max-h-[480px] overflow-y-auto">
                    {(ruFeed.members || [])
                      .filter((m) => {
                        const q = ruMemberSearch.toLowerCase();
                        return !q || m.shopName.toLowerCase().includes(q) || (m.village || '').toLowerCase().includes(q);
                      })
                      .map((m) => (
                        <div key={m.retailerId} className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-[var(--erp-text)] truncate">{m.shopName}</p>
                            <p className="text-[10px] text-[var(--erp-muted)]">
                              {m.village || '-'} · Status: {m.retailerStatus} · Channel: <strong>{m.membershipStatus}</strong>
                            </p>
                          </div>
                          <select
                            value={m.inclusionMode}
                            onChange={async (e) => {
                              const mode = e.target.value as 'AUTO' | 'MANUAL_INCLUDE' | 'MANUAL_EXCLUDE';
                              await updateRetailerAnnouncementMember(m.retailerId, mode);
                              setRuFeed(await fetchRetailerAnnouncements());
                            }}
                            className="mi-input px-2 py-1 font-bold shrink-0"
                          >
                            <option value="AUTO">AUTO</option>
                            <option value="MANUAL_INCLUDE">INCLUDE</option>
                            <option value="MANUAL_EXCLUDE">EXCLUDE</option>
                          </select>
                        </div>
                      ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Split Workspace */}
      <div className={`flex-1 flex min-h-0 overflow-hidden ${workspaceView !== 'CHAT' ? 'hidden' : ''}`}>
        {/* Left Sidebar: Thread List */}
        <div
          className={`w-full md:w-80 lg:w-96 border-r border-[var(--erp-border)] flex flex-col bg-[var(--erp-surface)] ${
            mobileShowMessages ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-[var(--erp-border)] space-y-2.5">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={threadSearch}
                  onChange={(e) => setThreadSearch(e.target.value)}
                  placeholder="Search staff, groups or orders..."
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] focus:outline-none focus:border-[#13A89E]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowNewDmModal(true)}
                className="px-2.5 py-2 min-h-[36px] rounded-xl bg-[#13A89E] hover:bg-[#0F9188] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                title="New Direct Chat"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>DM</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowNewGroupModal(true)}
                  className="px-2.5 py-2 min-h-[36px] rounded-xl bg-[#142B3B] hover:bg-[#203F52] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  title="Create Staff Group"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>+Grp</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1 bg-[var(--erp-surface-2)] p-1 rounded-xl border border-[var(--erp-border)]">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'GROUP', label: 'Groups' },
                  { id: 'DIRECT', label: 'Direct' },
                  { id: 'ORDER', label: 'Orders' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setThreadFilter(tab.id)}
                  className={`py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    threadFilter === tab.id
                      ? 'bg-[#13A89E] text-white'
                      : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--erp-border)]">
            {loading ? (
              <div className="p-6 text-center text-xs text-[var(--erp-muted)]">Loading conversations...</div>
            ) : filteredThreads.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--erp-muted)]">No matching conversations yet.</div>
            ) : (
              filteredThreads.map((th) => {
                const tKey = th.threadKey || `${th.threadType}:${th.threadId}`;
                const isSelected = tKey === selectedThreadKey;
                const peerId = th.threadType === 'DIRECT' ? th.otherUserId : undefined;
                const isOnline = Boolean(th.otherUserOnline) || (peerId ? onlineUserIds.includes(peerId) : false);

                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => {
                      setSelectedThreadKey(tKey);
                      setMobileShowMessages(true);
                      setShowPinnedOnly(false);
                      setMsgSearchQuery('');
                    }}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition cursor-pointer ${
                      isSelected ? 'bg-[#13A89E]/12 border-l-2 border-l-[#13A89E]' : 'hover:bg-[var(--erp-surface-2)]'
                    }`}
                  >
                    <div className="relative shrink-0 mt-0.5">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs border ${
                          th.threadType === 'GROUP'
                            ? 'bg-[#142B3B] text-[#E5B86B] border-[#203F52]'
                            : th.threadType === 'ORDER'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                            : 'bg-[#13A89E]/15 text-[#13A89E] border-[#13A89E]/30'
                        }`}
                      >
                        {th.threadType === 'GROUP' ? (
                          <Users className="w-4 h-4" />
                        ) : th.threadType === 'ORDER' ? (
                          <Package className="w-4 h-4" />
                        ) : (
                          th.title.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      {isOnline && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-[var(--erp-surface)]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-[var(--erp-text)] truncate">{th.title}</span>
                        <span className="text-[10px] text-[var(--erp-muted)] shrink-0 tabular-nums">
                          {formatChatTime(th.lastMessage?.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1.5 mt-0.5">
                        <p className="text-[11px] text-[var(--erp-muted)] truncate">
                          {th.lastMessage?.body || th.subtitle || 'No messages yet'}
                        </p>
                        <div className="flex items-center gap-1 shrink-0">
                          {th.isMuted && <VolumeX className="w-3 h-3 text-[var(--erp-muted)]" />}
                          {th.unreadCount > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#13A89E] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                              {th.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                      {th.threadType === 'ORDER' && (th.orderSource || th.orderStatus) && (
                        <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold mt-0.5 truncate">
                          {th.orderSource || 'ORDER'} · {(th.orderStatus || '').replace(/_/g, ' ')}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Panel: Conversation View */}
        <div
          className={`flex-1 flex flex-col bg-[var(--erp-bg)] min-w-0 ${
            mobileShowMessages ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <MessageSquare className="w-12 h-12 text-[#13A89E]/40 mb-3" />
              <h3 className="text-sm font-bold text-[var(--erp-text)]">Select a conversation to start messaging</h3>
              <p className="text-xs text-[var(--erp-muted)] mt-1 max-w-sm">
                Coordinate seamlessly across Salesmen, Packers, Billers, Delivery Boys &amp; Admins.
              </p>
            </div>
          ) : (
            <>
              {/* Active Thread Header */}
              <div className="px-3 sm:px-4 py-2.5 bg-[var(--erp-surface)] border-b border-[var(--erp-border)] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowMessages(false)}
                    className="md:hidden p-2 rounded-xl border border-[var(--erp-border)] text-[var(--erp-text)] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[var(--erp-text)] truncate">{activeThread.title}</h3>
                      {activeThread.adminOnlySend && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          Admin Only
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--erp-muted)] truncate">
                      {activeThread.threadType === 'GROUP' && groupDetails
                        ? `${groupDetails.members.length} Members · ${groupDetails.group.description || 'Staff Group'}`
                        : activeThread.threadType === 'ORDER' && orderDetails
                        ? `${orderDetails.shopName}${orderDetails.village ? ` (${orderDetails.village})` : ''} · Status: ${orderDetails.status.replace(/_/g, ' ')}`
                        : activeThread.subtitle || 'Direct Message'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowMsgSearch((s) => !s)}
                    className={`p-2 rounded-xl border text-xs cursor-pointer ${
                      showMsgSearch
                        ? 'border-[#13A89E] bg-[#13A89E]/15 text-[#13A89E]'
                        : 'border-[var(--erp-border)] text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                    }`}
                    title="Search Messages"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPinnedOnly((p) => !p)}
                    className={`px-2 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                      showPinnedOnly
                        ? 'border-[#E5B86B] bg-[#E5B86B]/15 text-[#E5B86B]'
                        : 'border-[var(--erp-border)] text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                    }`}
                    title="Pinned Messages"
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline tabular-nums">{pinnedMessages.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleMute(activeThread)}
                    className="p-2 rounded-xl border border-[var(--erp-border)] text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
                    title={activeThread.isMuted ? 'Unmute notifications' : 'Mute notifications'}
                  >
                    {activeThread.isMuted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  {activeThread.threadType === 'GROUP' && groupDetails && (
                    <button
                      type="button"
                      onClick={() => setShowGroupSettings(true)}
                      className="p-2 rounded-xl border border-[var(--erp-border)] text-[var(--erp-muted)] hover:text-[#13A89E] cursor-pointer"
                      title="Group Info & Settings"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Order Discussion Status & Target Bar */}
              {activeThread.threadType === 'ORDER' && orderDetails && (
                <div className="px-3 sm:px-4 py-2 bg-[var(--erp-surface-2)] border-b border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        (orderDetails.discussionStatus || orderDetails.status) === 'SOLVED'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : (orderDetails.discussionStatus || orderDetails.status) === 'REOPENED'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {(orderDetails.discussionStatus || 'PENDING_DISCUSSION').replace(/_/g, ' ')}
                    </span>
                    {orderDetails.targetRoles && orderDetails.targetRoles.length > 0 && (
                      <span className="text-[11px] text-[var(--erp-muted)]">
                        Target: <strong className="text-[var(--erp-text)]">{orderDetails.targetRoles.join(', ')}</strong>
                      </span>
                    )}
                    {orderDetails.assignedResponderName && (
                      <span className="text-[11px] text-[#13A89E] font-semibold">
                        · Responder: {orderDetails.assignedResponderName}
                      </span>
                    )}
                    {orderDetails.resolutionNote && (orderDetails.discussionStatus || orderDetails.status) === 'SOLVED' && (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        · Resolution: {orderDetails.resolutionNote}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(orderDetails.discussionStatus || 'PENDING_DISCUSSION') !== 'SOLVED' ? (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateOrderDiscussionStatus(activeThread.threadId, {
                              action: 'SET_STATUS',
                              status: 'WAITING_FOR_REPLY',
                            });
                            await loadMessagesForThread(activeThread);
                          }}
                          className="px-2 py-1 rounded-lg border border-[var(--erp-border)] text-[10px] font-bold text-[var(--erp-text)] hover:border-[#13A89E] cursor-pointer flex items-center gap-1"
                        >
                          <Clock className="w-3 h-3 text-amber-500" />
                          Wait Reply
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStatusModalReason('');
                            setStatusModalAction('SOLVE');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Mark Solved
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusModalReason('');
                          setStatusModalAction('REOPEN');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Search Inside Chat Bar */}
              {showMsgSearch && (
                <div className="px-4 py-2 bg-[var(--erp-surface-2)] border-b border-[var(--erp-border)] flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-[var(--erp-muted)]" />
                  <input
                    type="text"
                    value={msgSearchQuery}
                    onChange={(e) => {
                      setMsgSearchQuery(e.target.value);
                      void loadMessagesForThread(activeThread, e.target.value, showPinnedOnly);
                    }}
                    placeholder="Search messages inside this conversation..."
                    className="flex-1 bg-transparent text-xs text-[var(--erp-text)] focus:outline-none"
                  />
                  {msgSearchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setMsgSearchQuery('');
                        void loadMessagesForThread(activeThread, '', showPinnedOnly);
                      }}
                      className="text-xs text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5">
                {messagesLoading ? (
                  <div className="py-10 text-center text-xs text-[var(--erp-muted)]">Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[var(--erp-muted)]">
                    No messages yet. Say hello to start the conversation.
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isMine = msg.senderId === currentUser.id;
                    const prevMsg = idx > 0 ? messages[idx - 1] : null;
                    const showDateDivider =
                      !prevMsg ||
                      new Date(prevMsg.createdAt).toDateString() !== new Date(msg.createdAt).toDateString();

                    return (
                      <React.Fragment key={msg.id}>
                        {showDateDivider && (
                          <div className="flex justify-center my-2">
                            <span className="px-3 py-0.5 rounded-full bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[10px] font-semibold text-[var(--erp-muted)]">
                              {formatChatDateLabel(msg.createdAt)}
                            </span>
                          </div>
                        )}
                        <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`group relative max-w-[85%] sm:max-w-[70%] rounded-2xl px-3.5 py-2 border shadow-xs ${
                              msg.deletedAt
                                ? 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] text-[var(--erp-muted)] italic'
                                : isMine
                                ? 'bg-[#13A89E]/12 dark:bg-[#13A89E]/20 border-[#13A89E]/30 text-[var(--erp-text)]'
                                : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-text)]'
                            }`}
                          >
                            {/* Sender meta for non-mine */}
                            {!isMine && (
                              <div className="flex items-center gap-1.5 mb-1">
                                <span className="text-[11px] font-bold text-[#13A89E]">{msg.senderName}</span>
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--erp-surface-2)] text-[var(--erp-muted)] font-semibold uppercase">
                                  {ROLE_LABELS[msg.senderRole] || msg.senderRole}
                                </span>
                              </div>
                            )}

                            {/* Forwarded badge */}
                            {msg.forwardedFromMessageId && !msg.deletedAt && (
                              <p className="text-[10px] italic text-[var(--erp-muted)] flex items-center gap-1 mb-1">
                                <Forward className="w-3 h-3" /> Forwarded from {msg.forwardedFromSenderName || 'Staff'}
                              </p>
                            )}

                            {/* Reply preview */}
                            {msg.replyToPreview && !msg.deletedAt && (
                              <div className="mb-1.5 pl-2.5 border-l-2 border-[#13A89E] py-1 px-2 rounded bg-[var(--erp-surface-2)] text-[11px]">
                                <span className="font-bold text-[#13A89E]">{msg.replyToPreview.senderName}: </span>
                                <span className="text-[var(--erp-muted)] line-clamp-1">{msg.replyToPreview.body}</span>
                              </div>
                            )}

                            {/* Attachment */}
                            {!msg.deletedAt && msg.attachment && (
                              <AuthenticatedChatMedia
                                attachmentId={msg.attachment.id}
                                fileName={msg.attachment.originalName}
                                mimeType={msg.attachment.mimeType}
                                fileSize={msg.attachment.sizeBytes}
                                kind={msg.attachment.kind}
                              />
                            )}

                            {/* Message text */}
                            {msg.deletedAt ? (
                              <p className="text-xs">Message deleted ({msg.deletedByName || 'Staff'})</p>
                            ) : msg.body ? (
                              <p className="text-xs sm:text-[13px] whitespace-pre-wrap break-words leading-relaxed">
                                {msg.body}
                              </p>
                            ) : null}

                            {/* Reactions */}
                            {!msg.deletedAt && msg.reactions && msg.reactions.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {msg.reactions.map((r) => (
                                  <button
                                    key={r.emoji}
                                    type="button"
                                    onClick={() => handleReactMsg(msg, r.emoji)}
                                    className={`px-1.5 py-0.5 rounded-full text-[11px] border cursor-pointer ${
                                      r.userIds.includes(currentUser.id)
                                        ? 'bg-[#13A89E]/20 border-[#13A89E]/50'
                                        : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)]'
                                    }`}
                                  >
                                    {r.emoji} {r.userIds.length}
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Footer metadata */}
                            <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] text-[var(--erp-muted)]">
                              {msg.isPinned && !msg.deletedAt && <Pin className="w-2.5 h-2.5 text-[#E5B86B]" />}
                              {msg.editedAt && !msg.deletedAt && <span>(edited)</span>}
                              <span className="tabular-nums">{formatChatTime(msg.createdAt)}</span>
                              {isMine && !msg.deletedAt && (
                                (msg.readByUserIds?.length || 0) > 1 ? (
                                  <CheckCheck className="w-3.5 h-3.5 text-[#13A89E]" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )
                              )}
                            </div>

                            {/* Quick Hover Actions */}
                            {!msg.deletedAt && (
                              <div className="hidden group-hover:flex items-center gap-0.5 absolute -top-3 right-2 bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-lg p-0.5 shadow-md z-10">
                                <button
                                  type="button"
                                  onClick={() => setReplyTarget(msg)}
                                  className="p-1 rounded hover:bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[#13A89E] cursor-pointer"
                                  title="Reply"
                                >
                                  <Reply className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setForwardTarget(msg)}
                                  className="p-1 rounded hover:bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[#13A89E] cursor-pointer"
                                  title="Forward"
                                >
                                  <Forward className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReactMsg(msg, '👍')}
                                  className="p-1 rounded hover:bg-[var(--erp-surface-2)] text-xs cursor-pointer"
                                  title="Thumbs Up"
                                >
                                  👍
                                </button>
                                {(isAdmin || activeThread.threadType !== 'GROUP') && (
                                  <button
                                    type="button"
                                    onClick={() => handleTogglePin(msg)}
                                    className="p-1 rounded hover:bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[#E5B86B] cursor-pointer"
                                    title={msg.isPinned ? 'Unpin' : 'Pin'}
                                  >
                                    <Pin className="w-3 h-3" />
                                  </button>
                                )}
                                {canEditMessage(msg) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditTarget(msg);
                                      setDraftText(msg.body);
                                    }}
                                    className="p-1 rounded hover:bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[#13A89E] cursor-pointer"
                                    title="Edit (within 15 min)"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                )}
                                {(isMine || isAdmin) && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMsg(msg)}
                                    className="p-1 rounded hover:bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-rose-500 cursor-pointer"
                                    title="Delete"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer Area */}
              {!canSendInActiveThread ? (
                <div className="px-4 py-3 bg-[var(--erp-surface)] border-t border-[var(--erp-border)] text-center text-xs text-[var(--erp-muted)]">
                  Only Admins can send messages in this announcement group.
                </div>
              ) : (
                <form
                  onSubmit={handleSend}
                  className="p-2.5 sm:p-3 bg-[var(--erp-surface)] border-t border-[var(--erp-border)] space-y-2 shrink-0"
                >
                  {(replyTarget || editTarget || pendingFile) && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-xs">
                      <div className="min-w-0 truncate">
                        {editTarget ? (
                          <span className="text-[#13A89E] font-bold">Editing message: </span>
                        ) : replyTarget ? (
                          <span className="text-[#13A89E] font-bold">Replying to {replyTarget.senderName}: </span>
                        ) : (
                          <span className="text-[#13A89E] font-bold">Attached: </span>
                        )}
                        <span className="text-[var(--erp-muted)]">
                          {editTarget?.body || replyTarget?.body || pendingFile?.fileName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTarget(null);
                          setEditTarget(null);
                          setPendingFile(null);
                        }}
                        className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {showEmojiPicker && (
                    <div className="flex flex-wrap gap-1.5 px-2 py-1.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                      {EMOJI_PALETTE.map((emo) => (
                        <button
                          key={emo}
                          type="button"
                          onClick={() => setDraftText((p) => p + emo)}
                          className="text-base px-1.5 py-0.5 rounded hover:bg-[var(--erp-surface)] cursor-pointer"
                        >
                          {emo}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                      className="hidden"
                      onChange={handleFilePick}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2.5 min-h-[42px] rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[#13A89E] cursor-pointer"
                      title="Attach Photo or Document"
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((s) => !s)}
                      className="p-2.5 min-h-[42px] rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[#13A89E] cursor-pointer"
                      title="Emoji"
                    >
                      <Smile className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      placeholder={editTarget ? 'Edit your message...' : 'Type a message to team...'}
                      className="flex-1 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs sm:text-sm text-[var(--erp-text)] focus:outline-none focus:border-[#13A89E]"
                    />
                    <button
                      type="submit"
                      disabled={sending || (!draftText.trim() && !pendingFile)}
                      className="px-4 py-2.5 min-h-[42px] rounded-xl bg-[#13A89E] hover:bg-[#0F9188] disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span className="hidden sm:inline">{editTarget ? 'Save' : 'Send'}</span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal: New Direct Chat */}
      {showNewDmModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--erp-text)]">Start Direct 1:1 Staff Chat</h3>
              <button type="button" onClick={() => setShowNewDmModal(false)} className="text-sm text-[var(--erp-muted)] cursor-pointer">✕</button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-[var(--erp-border)]">
              {staffDirectory.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleStartDm(s.id)}
                  className="w-full py-2.5 px-2 flex items-center justify-between text-left hover:bg-[var(--erp-surface-2)] rounded-xl cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-bold text-[var(--erp-text)]">{s.name}</p>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      {ROLE_LABELS[s.role] || s.role} {s.employeeId ? `· ${s.employeeId}` : ''}
                    </p>
                  </div>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      onlineUserIds.includes(s.id) ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create Custom Group (Admin) */}
      {showNewGroupModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateGroup}
            className="w-full max-w-lg rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--erp-text)]">Create Staff Chat Group</h3>
              <button type="button" onClick={() => setShowNewGroupModal(false)} className="text-sm text-[var(--erp-muted)] cursor-pointer">✕</button>
            </div>
            <input
              type="text"
              required
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Group Name (e.g. Evening Dispatch Team)"
              className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)]"
            />
            <input
              type="text"
              value={newGroupDesc}
              onChange={(e) => setNewGroupDesc(e.target.value)}
              placeholder="Description (optional)"
              className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)]"
            />
            <input
              type="text"
              value={newGroupPhotoUrl}
              onChange={(e) => setNewGroupPhotoUrl(e.target.value)}
              placeholder="Group Photo / Icon URL (optional)"
              className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)]"
            />
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-xs text-[var(--erp-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newGroupAdminOnly}
                  onChange={(e) => setNewGroupAdminOnly(e.target.checked)}
                />
                Admin-only messages (Announcement Group)
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--erp-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newGroupAllowDocs}
                  onChange={(e) => setNewGroupAllowDocs(e.target.checked)}
                />
                Allow members to send documents &amp; photos
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--erp-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newGroupAllowAnnounce}
                  onChange={(e) => setNewGroupAllowAnnounce(e.target.checked)}
                />
                Allow announcements inside this group
              </label>
            </div>
            <div className="max-h-44 overflow-y-auto border border-[var(--erp-border)] rounded-xl p-2 space-y-1">
              <p className="text-[11px] font-bold text-[var(--erp-muted)] px-1">Select Members:</p>
              {staffDirectory.map((s) => (
                <label key={s.id} className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-[var(--erp-surface-2)] text-xs cursor-pointer">
                  <span>{s.name} ({ROLE_LABELS[s.role] || s.role})</span>
                  <input
                    type="checkbox"
                    checked={newGroupMembers.includes(s.id)}
                    onChange={(e) =>
                      setNewGroupMembers((prev) =>
                        e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                      )
                    }
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewGroupModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--erp-border)] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#13A89E] text-white text-xs font-bold cursor-pointer"
              >
                Create Group
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Forward Message */}
      {forwardTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--erp-text)]">Forward Message To</h3>
              <button type="button" onClick={() => setForwardTarget(null)} className="text-sm text-[var(--erp-muted)] cursor-pointer">✕</button>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-[var(--erp-border)]">
              {threads.map((t) => {
                const tKey = t.threadKey || `${t.threadType}:${t.threadId}`;
                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => handleForwardToThread(t)}
                    className="w-full py-2.5 px-2 text-left text-xs font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] rounded-xl cursor-pointer"
                  >
                    {t.title} <span className="text-[10px] text-[var(--erp-muted)]">({t.threadType})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Group Settings & Members */}
      {showGroupSettings && groupDetails && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--erp-text)]">Group Settings &amp; Members</h3>
              <button type="button" onClick={() => setShowGroupSettings(false)} className="text-sm text-[var(--erp-muted)] cursor-pointer">✕</button>
            </div>

            {isAdmin && (
              <div className="space-y-2.5 border-b border-[var(--erp-border)] pb-3">
                <input
                  type="text"
                  value={editGroupName}
                  onChange={(e) => setEditGroupName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)]"
                />
                <input
                  type="text"
                  value={editGroupDesc}
                  onChange={(e) => setEditGroupDesc(e.target.value)}
                  placeholder="Group description"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)]"
                />
                <input
                  type="text"
                  value={editGroupPhotoUrl}
                  onChange={(e) => setEditGroupPhotoUrl(e.target.value)}
                  placeholder="Group photo / icon URL"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs text-[var(--erp-text)]"
                />
                <label className="flex items-center gap-2 text-xs text-[var(--erp-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editGroupAdminOnly}
                    onChange={(e) => setEditGroupAdminOnly(e.target.checked)}
                  />
                  Only Admins can send messages
                </label>
                <label className="flex items-center gap-2 text-xs text-[var(--erp-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editGroupAllowDocs}
                    onChange={(e) => setEditGroupAllowDocs(e.target.checked)}
                  />
                  Allow documents &amp; photos
                </label>
                <label className="flex items-center gap-2 text-xs text-[var(--erp-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editGroupAllowAnnounce}
                    onChange={(e) => setEditGroupAllowAnnounce(e.target.checked)}
                  />
                  Allow announcements
                </label>
                <div className="flex items-center justify-between gap-2">
                  {!groupDetails.group.isSystemDefault && (
                    <button
                      type="button"
                      onClick={handleArchiveGroup}
                      className="px-3 py-1.5 rounded-xl border border-rose-500/40 text-rose-600 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" /> Archive Group
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveGroupSettings}
                    className="ml-auto px-4 py-1.5 rounded-xl bg-[#13A89E] text-white text-xs font-bold cursor-pointer"
                  >
                    Save Group Info
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--erp-text)]">Members ({groupDetails.members.length})</p>
              <div className="divide-y divide-[var(--erp-border)] max-h-48 overflow-y-auto">
                {groupDetails.members.map((m) => (
                  <div key={m.userId} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-[var(--erp-text)]">{m.userName}</span>
                      <span className="text-[10px] text-[var(--erp-muted)] ml-1.5">
                        {ROLE_LABELS[m.userRole] || m.userRole} {m.isGroupAdmin ? '· Group Admin' : ''}
                      </span>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMemberChange('TOGGLE_ADMIN', m.userId, !m.isGroupAdmin)}
                          className="px-2 py-1 rounded-lg border border-[var(--erp-border)] text-[10px] cursor-pointer"
                        >
                          {m.isGroupAdmin ? 'Demote' : 'Make Admin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMemberChange('REMOVE', m.userId)}
                          className="p-1 text-rose-500 cursor-pointer"
                          title="Remove"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {isAdmin && (
                <div className="pt-2">
                  <p className="text-[11px] font-bold text-[var(--erp-muted)] mb-1">Add Staff to Group:</p>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {staffDirectory
                      .filter((s) => !memberIdsSet.has(s.id))
                      .map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleMemberChange('ADD', s.id)}
                          className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[11px] flex items-center gap-1 hover:border-[#13A89E] cursor-pointer"
                        >
                          <UserPlus className="w-3 h-3 text-[#13A89E]" />
                          {s.name}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Admin Moderation Audit Logs */}
      {showModerationLogs && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-5 space-y-3 shadow-2xl max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--erp-text)]">Chat Moderation &amp; Retention Audit</h3>
              <button type="button" onClick={() => setShowModerationLogs(false)} className="text-sm text-[var(--erp-muted)] cursor-pointer">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--erp-border)]">
              {moderationLogs.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--erp-muted)]">No moderation actions recorded yet.</p>
              ) : (
                moderationLogs.map((l) => (
                  <div key={l.id} className="py-2.5 text-xs space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--erp-text)]">{l.action}</span>
                      <span className="text-[10px] text-[var(--erp-muted)]">{new Date(l.createdAt).toLocaleString('en-IN')}</span>
                    </div>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      By: {l.actorName} ({l.actorRole}) · {l.details}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Order Discussion Solve / Reopen */}
      {statusModalAction && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[var(--erp-text)]">
                {statusModalAction === 'SOLVE' ? 'Mark Order Discussion as Solved' : 'Reopen Order Discussion'}
              </h3>
              <button
                type="button"
                onClick={() => setStatusModalAction(null)}
                className="text-sm text-[var(--erp-muted)] cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-[var(--erp-muted)]">
              {statusModalAction === 'SOLVE'
                ? 'Optional resolution summary / action taken:'
                : 'Mandatory reason for reopening this discussion:'}
            </p>
            <textarea
              rows={3}
              value={statusModalReason}
              onChange={(e) => setStatusModalReason(e.target.value)}
              placeholder={statusModalAction === 'SOLVE' ? 'e.g. Verified qty mismatch & updated BUSY bill' : 'Reason for reopening...'}
              className="w-full rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-2.5 text-xs text-[var(--erp-text)]"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStatusModalAction(null)}
                className="px-3.5 py-2 rounded-xl border border-[var(--erp-border)] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={statusUpdating}
                onClick={handleDiscussionStatusSubmit}
                className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer ${
                  statusModalAction === 'SOLVE' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {statusUpdating ? 'Saving...' : statusModalAction === 'SOLVE' ? 'Confirm Solved' : 'Confirm Reopen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Reusable Order Discussion Modal triggered from "Discuss Order" button on any order
export const OrderDiscussionModal: React.FC<{
  orderId: string | null;
  onClose: () => void;
}> = ({ orderId, onClose }) => {
  if (!orderId) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl">
        <TeamChatModule initialOrderId={orderId} compactModalMode onCloseModal={onClose} />
      </div>
    </div>
  );
};
