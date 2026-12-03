import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router';
import { useAuth } from '../../utils/authContext';
import { Mail, Lock, Loader2, ArrowRight, Sparkles, ShieldCheck, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { GoogleAuthModal } from '../../components/GoogleAuthModal';
import { EmailOtpModal } from '../../components/EmailOtpModal';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [focused, setFocused] = useState('');
  // 2FA state
  const [showTotpModal, setShowTotpModal] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const { user, login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      const role = (user.role || '').toLowerCase();
      if (role === 'admin') window.location.replace('/admin/dashboard');
      else if (role === 'partner' || role === 'manager' || role === 'staff') window.location.replace('/partner/dashboard');
      else window.location.replace('/guest/dashboard');
    }
  }, [user]);

  const redirectByRole = (userData) => {
    const role = (userData.role || '').toLowerCase();
    if (role === 'admin') window.location.replace('/admin/dashboard');
    else if (role === 'partner' || role === 'manager' || role === 'staff') window.location.replace('/partner/dashboard');
    else window.location.replace('/guest/dashboard');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) return;
    setError('');
    setLoading(true);
    try {
      const userData = await login(email, password);
      // Regular login — redirect directly (no OTP)
      redirectByRole(userData);
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full bg-[#fafbfc] py-8 sm:py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center font-['Inter',sans-serif] text-slate-800">
      {/* Centered Hero Card matching https://localhost:7038/ */}
      <div className="max-w-5xl w-full mx-auto rounded-[2.5rem] relative overflow-hidden shadow-2xl border border-slate-200/80 bg-white flex flex-col lg:flex-row min-h-[580px]">

        {/* ═══════ Left Panel — Dark Branding Card ═══════ */}
        <div className="w-full lg:w-[45%] bg-gradient-to-br from-[#0a0f1e] via-[#0f1729] to-[#0B132B] relative flex flex-col justify-between p-8 sm:p-10 overflow-hidden">
          {/* Background image & gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B132B]/95 via-[#0B132B]/65 to-[#0B132B]/40 z-10" />
          <img
            src="/images/hotels/marcopolo_exterior.jpg"
            alt="Marco Polo Davao"
            className="w-full h-full object-cover absolute inset-0 opacity-20 transform scale-105"
          />

          {/* Decorative ambient glow */}
          <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 w-[120%] h-36 bg-gradient-to-r from-transparent via-[#00e5ff]/20 to-transparent blur-3xl z-10 pointer-events-none" />

          {/* Top — Brand Identity */}
          <div className="relative z-20">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/15 shadow-lg shadow-blue-500/10 bg-[#131c2e] flex items-center justify-center">
                <img src="/logo.png" alt="AnaCom" className="w-[130%] h-[130%] max-w-none object-cover" />
              </div>
              <div className="leading-none">
                <span className="text-[15px] font-extrabold text-white tracking-tight block">AnaCom</span>
                <span className="text-[9px] font-semibold text-blue-400/80 uppercase tracking-[0.15em] block mt-0.5">Hospitality System</span>
              </div>
            </div>
          </div>

          {/* Center — Hero Content */}
          <div className="relative z-20 my-auto py-8">
            <h1 className="text-3xl sm:text-4xl font-black text-white leading-[1.15] tracking-tight mb-3">
              Welcome<br />back<span className="text-blue-400">.</span>
            </h1>
            <p className="text-[13px] font-normal text-slate-300 leading-relaxed max-w-[300px]">
              Sign in to manage bookings, review guest feedback, and access AI-powered sentiment analytics.
            </p>

            {/* Feature items without boxes */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-6">
              {[
                { icon: Sparkles, label: 'AI Analytics' },
                { icon: ShieldCheck, label: 'Secure Auth' },
                { icon: CheckCircle2, label: 'Live Bookings' },
              ].map((f, i) => (
                <div key={i} className="inline-flex items-center gap-1.5 text-slate-300">
                  <f.icon className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span className="text-[11.5px] font-medium tracking-wide">{f.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Trust Line */}
          <div className="relative z-20 pt-4 border-t border-white/10 text-[10.5px] text-slate-400 flex items-center justify-between">
            <span>Verified Hotel Management</span>
            <span className="text-blue-400 font-medium">AnaCom Suite</span>
          </div>
        </div>

        {/* ═══════ Right Panel — Form Panel ═══════ */}
        <div className="w-full lg:w-[55%] bg-white p-8 sm:p-10 lg:p-12 flex flex-col justify-center relative">
          <div className="w-full max-w-[380px] mx-auto">
            {/* Header */}
            <div className="mb-6">
              <h2 className="text-[22px] font-extrabold tracking-tight text-slate-900 leading-tight">
                Sign in to your account
              </h2>
              <p className="text-[13px] text-slate-500 mt-1">
                Don't have an account?{' '}
                <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700 transition-colors">
                  Sign up for free
                </Link>
              </p>
            </div>

            {/* Google Button */}
            <button
              type="button"
              onClick={() => setShowGoogleModal(true)}
              className="w-full h-11 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl font-semibold text-[13px] text-slate-700 transition-all duration-200 shadow-sm flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.985]"
            >
              <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            {/* Divider */}
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200/80" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">or</span>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Email address
                </label>
                <div className={`relative rounded-xl border transition-all duration-200 ${
                  focused === 'email' ? 'border-blue-500 ring-[3px] ring-blue-500/10' : 'border-slate-200 hover:border-slate-300'
                }`}>
                  <Mail className={`w-[15px] h-[15px] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                    focused === 'email' ? 'text-blue-500' : 'text-slate-400'
                  }`} />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onFocus={() => setFocused('email')}
                    onBlur={() => setFocused('')}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-transparent rounded-xl text-[13px] font-medium text-slate-900 placeholder-slate-400 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className={`relative rounded-xl border transition-all duration-200 ${
                  focused === 'password' ? 'border-blue-500 ring-[3px] ring-blue-500/10' : 'border-slate-200 hover:border-slate-300'
                }`}>
                  <Lock className={`w-[15px] h-[15px] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                    focused === 'password' ? 'text-blue-500' : 'text-slate-400'
                  }`} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setFocused('password')}
                    onBlur={() => setFocused('')}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-11 py-2.5 bg-transparent rounded-xl text-[13px] font-medium text-slate-900 placeholder-slate-400 focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200/80 text-red-600 text-[12px] font-medium py-2.5 px-3.5 rounded-xl">
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !email || !password}
                className={`w-full h-11 rounded-xl font-semibold text-[13px] tracking-wide transition-all duration-200 flex items-center justify-center gap-2 ${
                  email && password && !loading
                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/25 active:scale-[0.985] cursor-pointer'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                {loading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Signing in...</>
                ) : (
                  <><span>Sign in</span><ArrowRight className="w-4 h-4" /></>
                )}
              </button>
            </form>

            {/* Footer */}
            <p className="text-[11px] text-slate-400 text-center mt-6 leading-relaxed">
              By continuing, you agree to AnaCom's Terms of Service and Privacy Policy.
            </p>
          </div>
        </div>
      </div>

      {/* Google Auth Modal */}
      <GoogleAuthModal
        isOpen={showGoogleModal}
        onClose={() => setShowGoogleModal(false)}
        initialEmail={email}
        onSuccess={(userData) => {
          setShowGoogleModal(false);
          // Google sign-in requires email OTP verification
          if (userData.requiresTwoFactor) {
            setPendingEmail(userData.email || email);
            setShowTotpModal(true);
            return;
          }
          redirectByRole(userData);
        }}
      />

      {/* Email OTP Verification Modal (shown when server requires 2FA at login) */}
      <EmailOtpModal
        isOpen={showTotpModal}
        email={pendingEmail}
        onClose={() => { setShowTotpModal(false); setLoading(false); }}
        onSuccess={(userData) => {
          setShowTotpModal(false);
          redirectByRole(userData);
        }}
      />
    </div>
  );
}

export default Login;
