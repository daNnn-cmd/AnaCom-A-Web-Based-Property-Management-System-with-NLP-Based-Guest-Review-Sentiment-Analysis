import { useState, useRef, useEffect } from 'react';
import { ShieldCheck, Loader2, X, Mail, RotateCw, CheckCircle2 } from 'lucide-react';
import { otpSend, otpVerify } from '../api/anacomApi';

/**
 * EmailOtpModal
 * Shows a 6-digit OTP input after login/register.
 * The server emails a code to the user's Gmail → user enters it here.
 *
 * Props:
 *   isOpen    — boolean
 *   email     — user's email (OTP is sent here)
 *   onClose   — called on cancel
 *   onSuccess — called with full userData (including JWT) after OTP verified
 */
export function EmailOtpModal({ isOpen, email, onClose, onSuccess }) {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const inputRefs = useRef([]);

  // Auto-send OTP when modal opens
  useEffect(() => {
    if (isOpen && email) {
      sendCode();
    }
    return () => {
      setCode(['', '', '', '', '', '']);
      setError('');
      setSent(false);
    };
  }, [isOpen, email]);

  // Cooldown timer for resend button
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async () => {
    if (!email) return;
    setSending(true);
    setError('');
    try {
      const res = await otpSend(email);
      setMaskedEmail(res.email || email);
      setSent(true);
      setCooldown(60); // 60s before allowing resend
      setTimeout(() => inputRefs.current[0]?.focus(), 200);
    } catch (err) {
      setError(err.message || 'Failed to send verification code.');
    } finally {
      setSending(false);
    }
  };

  const handleDigitChange = (idx, val) => {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...code];
    next[idx] = digit;
    setCode(next);
    setError('');
    if (digit && idx < 5) inputRefs.current[idx + 1]?.focus();
  };

  const handleDigitKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !code[idx] && idx > 0) inputRefs.current[idx - 1]?.focus();
    if (e.key === 'ArrowLeft' && idx > 0) inputRefs.current[idx - 1]?.focus();
    if (e.key === 'ArrowRight' && idx < 5) inputRefs.current[idx + 1]?.focus();
    if (e.key === 'Enter' && code.join('').length === 6) handleVerify();
  };

  const handlePaste = (e) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text.length > 0) {
      const next = [...code];
      for (let i = 0; i < 6; i++) next[i] = text[i] || '';
      setCode(next);
      inputRefs.current[Math.min(text.length, 5)]?.focus();
    }
    e.preventDefault();
  };

  const handleVerify = async () => {
    const fullCode = code.join('');
    if (fullCode.length !== 6) { setError('Please enter all 6 digits.'); return; }
    setLoading(true);
    setError('');
    try {
      const userData = await otpVerify(email, fullCode);
      // Persist session
      if (userData.token) {
        sessionStorage.setItem('anacom_token', userData.token);
        sessionStorage.setItem('anacom_user', JSON.stringify(userData));
        localStorage.removeItem('anacom_user');
        localStorage.removeItem('anacom_token');
      }
      onSuccess(userData);
    } catch (err) {
      setError(err.message || 'Invalid code. Check your email and try again.');
      setCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm font-['Inter',sans-serif]">
      <div className="w-full max-w-[420px] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0f1729] to-[#1e3a8a] px-6 pt-6 pb-5 relative">
          <button type="button" onClick={onClose} className="absolute top-4 right-4 p-1.5 text-white/50 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer">
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h2 className="text-base font-black text-white leading-tight">Email Verification</h2>
              <p className="text-[11px] text-blue-300 font-medium mt-0.5">Check your inbox for the code</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Sending state */}
          {sending && !sent ? (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              <p className="text-sm font-semibold text-slate-600">Sending verification code…</p>
              <p className="text-xs text-slate-400">to {email}</p>
            </div>
          ) : (
            <>
              {/* Instructions */}
              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center mx-auto mb-3">
                  <Mail className="w-6 h-6 text-blue-600" />
                </div>
                <p className="text-sm font-bold text-slate-800">Enter the 6-digit code</p>
                <p className="text-xs text-slate-500 mt-1">
                  We sent a verification code to <strong className="text-slate-700">{maskedEmail || email}</strong>
                </p>
              </div>

              {/* 6-digit OTP input */}
              <div className="flex items-center justify-center gap-2" onPaste={handlePaste}>
                {code.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={el => inputRefs.current[idx] = el}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={e => handleDigitChange(idx, e.target.value)}
                    onKeyDown={e => handleDigitKeyDown(idx, e)}
                    className={`w-11 h-14 text-center text-xl font-black rounded-xl border-2 transition-all focus:outline-none ${
                      error
                        ? 'border-red-300 bg-red-50 text-red-700'
                        : digit
                          ? 'border-blue-500 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-blue-500 focus:bg-white'
                    }`}
                  />
                ))}
              </div>

              {error && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-xs font-medium py-2.5 px-3.5 rounded-xl">
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              {/* Buttons */}
              <div className="flex gap-2.5">
                <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={loading || code.join('').length !== 6}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-all shadow-sm shadow-blue-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {loading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Verifying…</> : <><CheckCircle2 className="w-3.5 h-3.5" /> Verify & Sign In</>}
                </button>
              </div>

              {/* Resend */}
              <div className="text-center">
                <p className="text-[11px] text-slate-400 mb-1.5">Didn't receive the code? Check your spam folder.</p>
                <button
                  type="button"
                  onClick={sendCode}
                  disabled={cooldown > 0 || sending}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <RotateCw className={`w-3 h-3 ${sending ? 'animate-spin' : ''}`} />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default EmailOtpModal;

