import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useLocation } from 'react-router';
import {
  User, LogIn, LogOut, Menu, ChevronRight, Calendar as CalendarIcon,
  Bed, Building, Map, Star, Sparkles, Award, MessageSquare,
  ClipboardList, LayoutDashboard
} from 'lucide-react';
import { useAuth } from '../utils/authContext';
import { fetchMyLoyaltyStatus } from '../api/anacomApi';

export function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loyaltyData, setLoyaltyData] = useState(null);
  const dropdownRef = useRef(null);

  const handleLogout = () => {
    setIsDropdownOpen(false);
    setLogoutModalOpen(true);
  };

  const confirmLogout = () => {
    setLogoutModalOpen(false);
    logout();
    window.location.replace('/login');
  };

  useEffect(() => {
    if (user?.userId) {
      fetchMyLoyaltyStatus()
        .then(data => {
          if (data) setLoyaltyData(data);
        })
        .catch(() => {});
    }
  }, [user?.userId]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const navItems = [
    { name: 'Hotels', icon: Bed, path: '/hotels' },
    { name: 'Inns', icon: Building, path: '/hotels?type=inn' },
  ];

  return (
    <>
      <nav className="bg-white/95 backdrop-blur-md shadow-sm border-b sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-[72px]">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 mr-8 group no-underline">
            <Menu className="w-6 h-6 text-slate-700 lg:hidden cursor-pointer" />
            <div className="h-10 w-10 md:h-12 md:w-12 rounded-full overflow-hidden border-2 border-slate-100 shadow-md flex items-center justify-center bg-[#1a2332]">
               <img src="/logo.png" alt="AnaCom Logo" className="w-[120%] h-[120%] max-w-none object-cover" />
            </div>
            <span className="font-extrabold text-[#0095ff] text-2xl tracking-tight hidden md:block no-underline">AnaCom</span>
          </Link>

          {/* Main Navigation - Replaces Sidebar */}
          <div className="hidden lg:flex items-center gap-1 flex-1">
            {navItems.map((item) => (
              <Link 
                key={item.name} 
                to={item.path} 
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-full text-sm font-bold text-[#0095ff] hover:bg-sky-50 transition-all no-underline cursor-pointer"
                style={{ color: '#0095ff' }}
              >
                <item.icon className="w-4 h-4 shrink-0 text-[#0095ff]" strokeWidth={2.2} style={{ color: '#0095ff' }} />
                <span className="font-bold text-[#0095ff]" style={{ color: '#0095ff' }}>{item.name}</span>
              </Link>
            ))}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <div className="relative" ref={dropdownRef}>
                <button 
                  type="button"
                  onClick={() => setIsDropdownOpen(prev => !prev)}
                  className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 bg-white transition-all focus:outline-none shadow-2xs cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-[#2563eb] overflow-hidden border border-slate-200 text-xs font-bold shrink-0">
                    {user?.profilePictureUrl ? (
                      <img src={user.profilePictureUrl} alt={user?.fullName || 'Profile'} className="w-full h-full object-cover" />
                    ) : (
                      <span>{(user?.fullName || user?.name || user?.email || 'G').charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-bold text-slate-800 leading-tight truncate max-w-[120px]">
                      {user?.fullName || user?.name || 'AnaCom Guest'}
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold leading-none">
                      {user?.role === 'Admin' ? 'Admin' : user?.role === 'Partner' ? 'Partner' : (loyaltyData?.tierName || user?.loyaltyTier || 'Bronze')}
                    </span>
                  </div>
                  <Menu className="w-3.5 h-3.5 text-slate-500" />
                </button>

                {/* Dropdown Menu */}
                {isDropdownOpen && (
                  <div className="absolute right-0 mt-3 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50 transform origin-top-right transition-all animate-fade-in">
                    
                    {/* Dropdown Header */}
                    <div className="p-5 border-b border-slate-100 bg-slate-50/70">
                      <Link to="/guest/loyalty" onClick={() => setIsDropdownOpen(false)} className="flex items-center justify-between group no-underline">
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-[#2563eb] shadow-inner overflow-hidden border border-slate-200 text-base font-bold shrink-0">
                            {user?.profilePictureUrl ? (
                              <img src={user.profilePictureUrl} alt={user?.fullName || 'Profile'} className="w-full h-full object-cover" />
                            ) : (
                              <span>{(user?.fullName || user?.name || user?.email || 'G').charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-base group-hover:text-[#2563eb] transition-colors line-clamp-1">
                              {user?.fullName || user?.name || 'AnaCom Member'}
                            </div>
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                              <span className="text-[10px] uppercase tracking-wider bg-white text-slate-700 px-2.5 py-0.5 rounded-md font-bold shadow-2xs border border-slate-200">
                                {user?.role === 'Admin' ? 'Admin' : user?.role === 'Partner' ? 'Partner' : (loyaltyData?.tierName || user?.loyaltyTier || 'Bronze')}
                              </span>
                              <span className="text-xs text-amber-600 font-bold flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100">
                                <Award className="w-3.5 h-3.5" />
                                {loyaltyData?.points ?? user?.loyaltyPoints ?? 0} pts
                              </span>
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-[#2563eb] transition-colors" />
                      </Link>
                    </div>

                    {/* Dropdown Links */}
                    <div className="p-3">
                      <div className="space-y-1">
                        {user?.role === 'Admin' && (
                          <Link to="/admin/dashboard" onClick={() => setIsDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-[#2563eb] hover:bg-blue-50 transition-colors no-underline">
                            <LayoutDashboard className="w-5 h-5 text-[#2563eb]" />
                            <span>Admin Portal</span>
                          </Link>
                        )}
                        {(user?.role === 'Partner' || user?.role === 'Manager') && (
                          <Link to="/partner/dashboard" onClick={() => setIsDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-[#2563eb] hover:bg-blue-50 transition-colors no-underline">
                            <LayoutDashboard className="w-5 h-5 text-[#2563eb]" />
                            <span>Partner Portal</span>
                          </Link>
                        )}
                        <Link to="/guest/dashboard" onClick={() => setIsDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors no-underline">
                          <LayoutDashboard className="w-5 h-5 text-slate-400" />
                          <span className="font-medium">Guest Dashboard</span>
                        </Link>
                        <Link to="/guest/loyalty" onClick={() => setIsDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors no-underline">
                          <Award className="w-5 h-5 text-amber-500" />
                          <span className="font-medium">Loyalty Rewards</span>
                        </Link>
                        <Link to="/guest/profile" onClick={() => setIsDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors no-underline">
                          <User className="w-5 h-5 text-slate-400" />
                          <span className="font-medium">Account Settings</span>
                        </Link>
                        <Link to="/guest/bookings" onClick={() => setIsDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors no-underline">
                          <ClipboardList className="w-5 h-5 text-slate-400" />
                          <span className="font-medium">My Bookings</span>
                        </Link>
                        <Link to="/guest/feedback" onClick={() => setIsDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors no-underline">
                          <MessageSquare className="w-5 h-5 text-slate-400" />
                          <span className="font-medium">My Feedback</span>
                        </Link>
                      </div>
                    </div>

                    <div className="p-3 bg-slate-50 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-center px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                      >
                        Sign out
                      </button>
                    </div>

                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="flex items-center justify-center bg-sky-500 text-white px-5 py-2.5 rounded-full hover:bg-sky-600 transition-all font-medium text-sm shadow-md shadow-sky-200 no-underline">
                Sign in / Register
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>

    {/* ─────────────────────────────────────────────────────────────
        SIGN OUT CONFIRMATION MODAL (Rendered at Root Viewport level)
    ───────────────────────────────────────────────────────────── */}
    {logoutModalOpen && typeof document !== 'undefined' && createPortal(
      <div
        className="fixed inset-0 w-full h-full min-h-screen bg-slate-900/40 backdrop-blur-xs z-[99999] flex items-center justify-center p-4 transition-opacity"
        onClick={() => setLogoutModalOpen(false)}
        style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
      >
        <div
          className="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-slate-100 text-center relative m-auto animate-fade-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
            <LogOut className="w-6 h-6 text-rose-600" />
          </div>

          <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight mb-1.5">
            Sign Out of Guest Portal?
          </h3>
          <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 leading-relaxed mb-6">
            Are you sure you want to end your session? You will need to log in again to view your reservations and active stays.
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLogoutModalOpen(false)}
              className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmLogout}
              className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-500/20 transition-all cursor-pointer"
            >
              Yes, Sign Out
            </button>
          </div>
        </div>
      </div>,
      document.body
    )}
  </>
);
}
