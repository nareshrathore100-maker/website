import React, { useState } from 'react';
import { Lock, ShieldCheck, CheckCircle2, AlertCircle, X, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface ForcePasswordChangeModalProps {
  isOpen: boolean;
  isForced?: boolean;
  onClose?: () => void;
}

export const ForcePasswordChangeModal: React.FC<ForcePasswordChangeModalProps> = ({
  isOpen,
  isForced = false,
  onClose,
}) => {
  const { changePassword, currentUser, language } = useApp();
  const isHindi = language === 'hi';

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError(isHindi ? 'नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।' : 'Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(isHindi ? 'दोनों नए पासवर्ड आपस में मेल नहीं खाते।' : 'Passwords do not match.');
      return;
    }

    setLoading(true);
    const res = await changePassword(currentPassword, newPassword);
    setLoading(false);

    if (!res.success) {
      setError(res.error || 'Failed to update password');
      return;
    }

    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (onClose) onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="bg-slate-900 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-800 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold">
                {isForced
                  ? isHindi
                    ? 'प्रथम लॉगिन: नया पासवर्ड सेट करें'
                    : 'First Login: Set New Password'
                  : isHindi
                  ? 'पासवर्ड बदलें (Change Password)'
                  : 'Change Account Password'}
              </h3>
              <p className="text-[11px] text-slate-300">{currentUser.name}</p>
            </div>
          </div>
          {!isForced && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          {isForced && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
              {isHindi
                ? 'सुरक्षा कारणों से आगे बढ़ने से पहले अपना नया स्थायी पासवर्ड सेट करना अनिवार्य है।'
                : 'For security, you must set a permanent password before accessing your account.'}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isHindi ? 'पासवर्ड सफलतापूर्वक बदल गया!' : 'Password changed successfully!'}</span>
            </div>
          )}

          {!isForced && (
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isHindi ? 'वर्तमान पासवर्ड *' : 'Current Password *'}
              </label>
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-800"
                placeholder="••••••••"
              />
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {isHindi ? 'नया पासवर्ड (कम से कम 6 अक्षर) *' : 'New Password (min 6 chars) *'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full pl-9 pr-10 py-2 rounded-lg border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-800"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {isHindi ? 'नया पासवर्ड दोबारा लिखें *' : 'Confirm New Password *'}
            </label>
            <input
              type={showPass ? 'text' : 'password'}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-800"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-blue-900 text-white font-bold text-xs transition cursor-pointer disabled:opacity-60"
          >
            {loading
              ? isHindi
                ? 'सेव हो रहा है...'
                : 'Updating...'
              : isHindi
              ? 'नया पासवर्ड सुरक्षित सेव करें'
              : 'Save New Password'}
          </button>
        </form>
      </div>
    </div>
  );
};
