import React, { useMemo, useState, useEffect } from 'react';
import { MessageSquare, Users, Send, X, Check, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { UserRole } from '../../types';

interface OrderDiscussionPickerModalProps {
  orderId: string | null;
  onClose: () => void;
  onProceedToThread: (orderId: string) => void;
}

const TARGET_ROLE_CARDS: Array<{ role: UserRole; label: string; hiLabel: string; accent: string }> = [
  { role: 'SALESMAN', label: 'Salesman', hiLabel: 'सेल्समैन', accent: '#0284c7' },
  { role: 'BILLER', label: 'Biller / Office', hiLabel: 'बिलर / ऑफिस', accent: '#13A89E' },
  { role: 'PACKER', label: 'Packer', hiLabel: 'पैकर', accent: '#d97706' },
  { role: 'DELIVERY_BOY', label: 'Delivery Boy', hiLabel: 'डिलीवरी बॉय', accent: '#7c3aed' },
  { role: 'ADMIN', label: 'Admin / Manager', hiLabel: 'एडमिन / मैनेजर', accent: '#dc2626' },
];

export const OrderDiscussionPickerModal: React.FC<OrderDiscussionPickerModalProps> = ({
  orderId,
  onClose,
  onProceedToThread,
}) => {
  const { orders, users, currentUser, openOrderDiscussionWithTargets } = useApp();
  const [selectedRoles, setSelectedRoles] = useState<UserRole[]>([]);
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);
  const [initialMessage, setInitialMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const order = useMemo(() => orders.find((o) => o.id === orderId) || null, [orders, orderId]);

  const internalEmployees = useMemo(
    () =>
      users.filter(
        (u) => u.role !== 'RETAILER' && u.status === 'ACTIVE' && !u.isBlocked && u.id !== currentUser.id
      ),
    [users, currentUser.id]
  );

  // Suggest order stakeholders automatically (without forcing)
  useEffect(() => {
    if (!order) return;
    const preEmps: string[] = [];
    if (order.salesmanId && order.salesmanId !== currentUser.id) preEmps.push(order.salesmanId);
    if (order.billerId && order.billerId !== currentUser.id) preEmps.push(order.billerId);
    if (order.packerId && order.packerId !== currentUser.id) preEmps.push(order.packerId);
    if (order.deliveryBoyId && order.deliveryBoyId !== currentUser.id) preEmps.push(order.deliveryBoyId);
    setSelectedEmpIds([]);
    setSelectedRoles([]);
    setInitialMessage('');
    setError('');
  }, [order?.id, currentUser.id]);

  if (!orderId || !order) return null;

  const toggleRole = (r: UserRole) => {
    setSelectedRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const toggleEmployee = (uid: string) => {
    setSelectedEmpIds((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  };

  const handleStartDiscussion = async () => {
    if (selectedRoles.length === 0 && selectedEmpIds.length === 0) {
      setError('कृपया कम से कम 1 भूमिका (Role) या कर्मचारी चुनें जिनसे इस ऑर्डर पर चर्चा करनी है।');
      return;
    }
    setSubmitting(true);
    setError('');
    const resp = await openOrderDiscussionWithTargets(order.id, {
      targetRoles: selectedRoles,
      targetEmployeeIds: selectedEmpIds,
      responderUserId: selectedEmpIds[0],
      initialMessage: initialMessage.trim() || undefined,
    });
    setSubmitting(false);
    if (!resp.success) {
      setError(resp.error || 'चर्चा शुरू करने में त्रुटि हुई।');
      return;
    }
    onProceedToThread(order.id);
  };

  const handleOpenExisting = async () => {
    setSubmitting(true);
    await openOrderDiscussionWithTargets(order.id, {});
    setSubmitting(false);
    onProceedToThread(order.id);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl rounded-2xl border border-[var(--erp-border)] bg-[var(--erp-surface)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#13A89E]/15 text-[#13A89E] flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-[var(--erp-text)] truncate">
                Whom do you want to discuss this order with?
              </h3>
              <p className="text-xs text-[var(--erp-muted)] truncate">
                Order #{order.orderNumber} · {order.retailerName} ({order.village})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[var(--erp-muted)] hover:bg-[var(--erp-border)]/40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--erp-muted)] mb-2.5">
              1. Select Role(s) to Discuss With (चर्चा हेतु विभाग/रोल चुनें)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {TARGET_ROLE_CARDS.map((card) => {
                const active = selectedRoles.includes(card.role);
                return (
                  <button
                    key={card.role}
                    type="button"
                    onClick={() => toggleRole(card.role)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'border-[#13A89E] bg-[#13A89E]/12 text-[var(--erp-text)] shadow-sm'
                        : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:border-[#13A89E]/50'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-black text-[var(--erp-text)]">{card.label}</p>
                      <p className="text-[11px] text-[var(--erp-muted)]">{card.hiLabel}</p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                        active
                          ? 'bg-[#13A89E] border-[#13A89E] text-white'
                          : 'border-[var(--erp-border)] bg-[var(--erp-surface)]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--erp-muted)] mb-2.5 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              2. Or Select Specific Employee(s) (विशिष्ट कर्मचारी चुनें - वैकल्पिक)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
              {internalEmployees.map((emp) => {
                const active = selectedEmpIds.includes(emp.id);
                const isStakeholder =
                  emp.id === order.salesmanId ||
                  emp.id === order.billerId ||
                  emp.id === order.packerId ||
                  emp.id === order.deliveryBoyId;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => toggleEmployee(emp.id)}
                    className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'border-[#13A89E] bg-[#13A89E]/12'
                        : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:border-[#13A89E]/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--erp-text)] truncate">
                        {emp.name} {emp.employeeId ? `(${emp.employeeId})` : ''}
                      </p>
                      <p className="text-[10px] text-[var(--erp-muted)] truncate">
                        {emp.role}
                        {isStakeholder ? ' · Order Linked' : ''}
                      </p>
                    </div>
                    {active && <UserCheck className="w-4 h-4 text-[#13A89E] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--erp-muted)] mb-1.5">
              3. Initial Note / Question (प्रारंभिक संदेश - वैकल्पिक)
            </label>
            <textarea
              rows={2}
              value={initialMessage}
              onChange={(e) => setInitialMessage(e.target.value)}
              placeholder="उदा. इस ऑर्डर की आइटम मात्रा / बिलिंग / पैकिंग या डिलीवरी पर चर्चा करनी है..."
              className="w-full rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] px-3 py-2 text-xs text-[var(--erp-text)] focus:outline-none focus:border-[#13A89E]"
            />
          </div>

          {error && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs font-bold text-rose-500">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={handleOpenExisting}
            className="px-3.5 py-2 rounded-xl border border-[var(--erp-border)] text-xs font-bold text-[var(--erp-text)] hover:bg-[var(--erp-border)]/30 cursor-pointer"
          >
            Open Existing Thread Directly
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[var(--erp-muted)] hover:bg-[var(--erp-border)]/30 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleStartDiscussion}
              className="px-4 py-2 rounded-xl bg-[#13A89E] hover:bg-[#0F8C84] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Starting...' : 'Start Discussion'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
