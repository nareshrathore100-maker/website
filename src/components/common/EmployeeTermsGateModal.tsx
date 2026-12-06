import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, CheckCircle2, LogOut, FileCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isAdminRole } from '../../types';

export const EmployeeTermsGateModal: React.FC = () => {
  const { currentUser, isAuthenticated, pendingMandatoryTerms, acceptRoleTerms, logout } = useApp();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [checkedAgree, setCheckedAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setHasScrolledToBottom(false);
    setCheckedAgree(false);
    setErrorMsg('');
    const checkInitialScroll = () => {
      const el = scrollRef.current;
      if (!el) return;
      if (el.scrollHeight <= el.clientHeight + 12) {
        setHasScrolledToBottom(true);
      }
    };
    const t = setTimeout(checkInitialScroll, 80);
    return () => clearTimeout(t);
  }, [pendingMandatoryTerms?.id]);

  if (!isAuthenticated || !pendingMandatoryTerms || isAdminRole(currentUser.role)) {
    return null;
  }

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 16) {
      setHasScrolledToBottom(true);
    }
  };

  const handleAccept = async () => {
    setErrorMsg('');
    if (!checkedAgree) {
      setErrorMsg('Please confirm the agreement checkbox first.');
      return;
    }
    setSubmitting(true);
    const res = await acceptRoleTerms(pendingMandatoryTerms.id);
    setSubmitting(false);
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to record terms acceptance');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-[#142B3B] text-white p-5 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-[#E5B86B] shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-semibold text-[#E5B86B]">
                MANDATORY ROLE COMPLIANCE · VERSION {pendingMandatoryTerms.versionNumber}
              </div>
              <h2 className="text-lg font-bold text-white mt-0.5">
                {pendingMandatoryTerms.title}
                {pendingMandatoryTerms.titleHi ? ` / ${pendingMandatoryTerms.titleHi}` : ''}
              </h2>
              <p className="text-xs text-[#D5E1E8] mt-1">
                Role: {pendingMandatoryTerms.targetRole || currentUser.role} · Effective: {pendingMandatoryTerms.effectiveDate}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>

        {/* Scrollable Hindi & English Terms Body */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="p-5 overflow-y-auto space-y-4 text-xs leading-relaxed bg-[var(--erp-bg)]/50 flex-1"
        >
          {(pendingMandatoryTerms.contentHi || pendingMandatoryTerms.pointsHi?.length > 0) && (
            <div className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] whitespace-pre-wrap">
              <div className="font-bold text-sm mb-1.5 text-[#13A89E]">नियम एवं शर्तें (Hindi)</div>
              {pendingMandatoryTerms.contentHi || pendingMandatoryTerms.pointsHi.map((pt, i) => `${i + 1}. ${pt}`).join('\n')}
            </div>
          )}
          <div className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] whitespace-pre-wrap">
            <div className="font-bold text-sm mb-1.5 text-[#142B3B] dark:text-[#13A89E]">Terms &amp; Conditions (English)</div>
            {pendingMandatoryTerms.content || (pendingMandatoryTerms.points || []).map((pt, i) => `${i + 1}. ${pt}`).join('\n')}
          </div>
        </div>

        {/* Footer Acceptance Controls */}
        <div className="p-5 border-t border-[var(--erp-border)] bg-[var(--erp-surface)] space-y-3">
          {!hasScrolledToBottom && (
            <div className="text-[11px] text-amber-700 font-semibold flex items-center gap-1.5">
              <FileCheck className="w-3.5 h-3.5" />
              Please scroll through the entire Terms &amp; Conditions above before accepting.
            </div>
          )}
          <label className="flex items-start gap-2.5 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={checkedAgree}
              disabled={!hasScrolledToBottom}
              onChange={(e) => setCheckedAgree(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#13A89E]"
            />
            <span>
              मैंने Monika Industries की उपरोक्त नियम एवं शर्तें पढ़ व समझ ली हैं · I have read, understood, and agree to abide by these Terms &amp; Conditions.
            </span>
          </label>
          {errorMsg && <div className="text-xs text-red-600 font-semibold">{errorMsg}</div>}
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={!hasScrolledToBottom || !checkedAgree || submitting}
              onClick={handleAccept}
              className="mi-btn-primary px-5 py-2.5 text-xs flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Recording Acceptance...' : 'I Agree & Accept'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
