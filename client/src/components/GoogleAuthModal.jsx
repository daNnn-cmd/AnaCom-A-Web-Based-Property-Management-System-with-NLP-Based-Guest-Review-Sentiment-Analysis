import { useState, useEffect } from 'react';
import { Loader2, X, Mail, Shield } from 'lucide-react';
import { useAuth } from '../utils/authContext';

export function GoogleAuthModal({ isOpen, onClose, initialEmail = '', onSuccess }) {
  const { loginWithGoogle } = useAuth();
  const [email, setEmail] = useState(initialEmail || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please enter your Google or Gmail email address.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);

    try {
      const displayName = cleanEmail.split('@')[0].replace('.', ' ');
      const payload = {
        email: cleanEmail,
        fullName: displayName,
        googleId: `google_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        profilePictureUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=0D8ABC&color=fff`
      };

      const res = await loginWithGoogle(payload);
      if (onSuccess) {
        onSuccess(res);
      } else {
        const role = (res.role || '').toLowerCase();
        if (role === 'admin') window.location.replace('/admin/dashboard');
        else if (role === 'partner' || role === 'manager' || role === 'staff') window.location.replace('/partner/dashboard');
        else window.location.replace('/guest/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Google authentication failed. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in font-['Inter',sans-serif]">
      <div 
        className="w-full max-w-[440px] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header with Google Brand & Close */}
        <div className="pt-8 pb-5 px-8 text-center relative border-b border-slate-100">
          <button 
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Official Google 'G' Logo */}
          <div className="flex justify-center mb-3">
            <svg className="w-8 h-8" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
          </div>

          <h2 className="text-xl font-medium text-slate-800 tracking-normal mb-1">
            Sign in with Google
          </h2>
          <p className="text-xs text-slate-500 font-normal">
            to continue to <span className="font-semibold text-slate-700">AnaCom System</span>
          </p>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-7">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-medium text-center">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-9 h-9 text-[#4285F4] animate-spin" />
              <p className="text-xs font-semibold text-slate-700">Signing in with Google...</p>
              <p className="text-[11px] text-slate-400 font-normal">{email}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Google / Gmail Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 rounded-xl bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-semibold transition-all shadow-sm shadow-blue-500/20 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </form>
          )}

          {/* Privacy & Terms Note matching Google standards */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed font-normal">
            <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <p>
              To continue, Google will share your name, email address, language preference, and profile picture with AnaCom.
            </p>
          </div>
        </div>

        {/* Official Google Dialog Footer */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>English (United States)</span>
          <div className="flex items-center gap-3">
            <span className="hover:text-slate-700 cursor-pointer">Help</span>
            <span className="hover:text-slate-700 cursor-pointer">Privacy</span>
            <span className="hover:text-slate-700 cursor-pointer">Terms</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default GoogleAuthModal;
