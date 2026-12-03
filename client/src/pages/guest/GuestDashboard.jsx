import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useLocation } from 'react-router';
import { useAuth } from '../../utils/authContext';
import {
  fetchUserBookings, fetchHotels, fetchRoomTypesByHotel,
  createBooking, createPayment, uploadProfilePicture,
  updateUserProfile, fetchUserProfile, fetchMyLoyaltyStatus,
  fetchLoyaltyTiers
} from '../../api/anacomApi';
import {
  Hotel, Calendar, CreditCard, LogOut, User, Bed, MapPin,
  ChevronRight, CheckCircle2, Loader2, ArrowLeft,
  CalendarDays, Users, DollarSign, Building, ClipboardList,
  LayoutDashboard, Search, MessageSquare, Star, Bell,
  Menu, X, Zap, ShieldCheck, HeartHandshake, ArrowRight,
  Plus, Check, Sparkles, Download, Clock,
  Camera, Trash2, Eye, EyeOff, Key, Edit2, Receipt,
  Award, Crown, Gem, Gift, TrendingUp, Percent, ChevronDown, User as UserIcon
} from 'lucide-react';
import { toast } from 'sonner';
import BookingVoucherModal from '../../components/BookingVoucherModal';

/* ─── GUEST NAVIGATION SECTIONS ─── */
const NAV_SECTIONS = [
  {
    category: 'Overview',
    items: [
      { id: 'overview', path: '/guest/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    category: 'Stays & Bookings',
    items: [
      { id: 'hotels', path: '/guest/hotels', label: 'Browse Hotels', icon: Bed },
      { id: 'bookings', path: '/guest/bookings', label: 'My Bookings', icon: ClipboardList, badgeKey: 'bookings' },
    ],
  },
  {
    category: 'Loyalty & Rewards',
    items: [
      { id: 'loyalty', path: '/guest/loyalty', label: 'Loyalty Rewards', icon: Award },
    ],
  },
  {
    category: 'Support & Care',
    items: [
      { id: 'complaints', path: '/guest/feedback', label: 'During-Stay Feedback', icon: MessageSquare },
    ],
  },
  {
    category: 'Account',
    items: [
      { id: 'profile', path: '/guest/profile', label: 'Guest Account', icon: User },
    ],
  },
];

const navItems = NAV_SECTIONS.flatMap(section => section.items);

const fallbackImages = [
  '/images/hotels/marcopolo_exterior.jpg',
  '/images/hotels/waterfront_exterior.jpg',
  '/images/hotels/seda_exterior.jpg',
  '/images/hotels/dleonor_exterior.jpg',
  '/images/hotels/hotel_uno_exterior.jpg',
  '/images/hotels/daylight_exterior.jpg',
  '/images/hotels/greenwindows_room.jpg',
];

const HOTEL_IMAGE_MAP = {
  1: '/images/hotels/marcopolo_exterior.jpg',
  2: '/images/hotels/waterfront_exterior.jpg',
  3: '/images/hotels/seda_exterior.jpg',
  4: '/images/hotels/dleonor_exterior.jpg',
  5: '/images/hotels/hotel_uno_exterior.jpg',
  6: '/images/hotels/daylight_exterior.jpg',
  7: '/images/hotels/greenwindows_room.jpg',
};

const getHotelImage = (hotel, idx = 0) => {
  if (hotel?.image) return hotel.image;
  if (hotel?.imageUrl) return hotel.imageUrl;
  const numId = parseInt(hotel?.hotelId || hotel?.id, 10);
  if (HOTEL_IMAGE_MAP[numId]) return HOTEL_IMAGE_MAP[numId];
  return fallbackImages[idx % fallbackImages.length] || '/images/hotels/marcopolo_exterior.jpg';
};

export function GuestDashboard() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const profileFileInputRef = useRef(null);

  // Profile Management State
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || user?.name || '',
    gender: user?.gender || '',
    dateOfBirth: user?.dateOfBirth ? String(user.dateOfBirth).substring(0, 10) : '',
    address: user?.address || '',
    phone: user?.phone || '',
  });
  const [profileAvatarUrl, setProfileAvatarUrl] = useState(user?.profilePictureUrl || '');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState('');
  const [profileErrorMsg, setProfileErrorMsg] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // Optional Password Change State
  const [profilePassword, setProfilePassword] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // Active tab driven by actual router pathname
  const getActiveTab = () => {
    if (location.pathname.includes('/bookings')) return 'bookings';
    if (location.pathname.includes('/hotels')) return 'hotels';
    if (location.pathname.includes('/complaints') || location.pathname.includes('/feedback')) return 'complaints';
    if (location.pathname.includes('/loyalty')) return 'loyalty';
    if (location.pathname.includes('/profile')) return 'profile';
    return 'overview';
  };
  const activeTab = getActiveTab();

  const [bookings, setBookings] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Loyalty Program State
  const [loyaltyData, setLoyaltyData] = useState(null);
  const [loyaltyTiers, setLoyaltyTiers] = useState([]);

  // Profile Dropdown State (Matching Navbar)
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef(null);
  const mobileProfileDropdownRef = useRef(null);

  // Filter in My Bookings
  const [bookingFilter, setBookingFilter] = useState('all');
  const [selectedBookingDetails, setSelectedBookingDetails] = useState(null);
  const [selectedVoucher, setSelectedVoucher] = useState(null);

  // Hotel search & category in Browse Hotels
  const [propertyFilter, setPropertyFilter] = useState('all');
  const [hotelSearch, setHotelSearch] = useState('');

  // Booking Flow State
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [roomTypes, setRoomTypes] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [bookingStep, setBookingStep] = useState(1); // 1: Choose Suite, 2: Dates/Guests, 3: Settle Payment, 4: Confirmed
  const [bookingForm, setBookingForm] = useState({
    checkIn: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    checkOut: new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0],
    adults: 2,
    children: 0,
  });
  const [paymentMethod, setPaymentMethod] = useState('GCash');
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [createdBooking, setCreatedBooking] = useState(null);

  // Sync profile form when user object updates
  useEffect(() => {
    if (user) {
      setProfileForm({
        fullName: user.fullName || user.name || '',
        gender: user.gender || '',
        dateOfBirth: user.dateOfBirth ? String(user.dateOfBirth).substring(0, 10) : '',
        address: user.address || '',
        phone: user.phone || '',
      });
      setProfileAvatarUrl(user.profilePictureUrl || '');
    }
  }, [user]);

  // Sync booking filter when navigating with filter state
  useEffect(() => {
    if (location.state?.filter) {
      setBookingFilter(location.state.filter);
    }
  }, [location.state]);

  // Sync fresh profile from DB when on profile tab
  useEffect(() => {
    if (activeTab === 'profile' && user?.userId) {
      fetchUserProfile(user.userId)
        .then(p => {
          if (p) {
            setProfileForm({
              fullName: p.fullName || '',
              gender: p.gender || '',
              dateOfBirth: p.dateOfBirth ? String(p.dateOfBirth).substring(0, 10) : '',
              address: p.address || '',
              phone: p.phone || '',
            });
            setProfileAvatarUrl(p.profilePictureUrl || '');
            if (updateUser) updateUser(p);
          }
        })
        .catch(() => { });
    }
  }, [activeTab, user?.userId]);

  // Upload Avatar Handler
  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setProfileErrorMsg('Image size exceeds 10MB limit.');
      return;
    }

    setIsUploadingAvatar(true);
    setProfileErrorMsg('');
    setProfileSuccessMsg('');
    try {
      const res = await uploadProfilePicture(file);
      if (res?.url) {
        setProfileAvatarUrl(res.url);
        if (user?.userId) {
          const updated = await updateUserProfile(user.userId, { profilePictureUrl: res.url });
          if (updateUser) updateUser(updated);
        }
        setProfileSuccessMsg('Profile photo updated successfully!');
        setTimeout(() => setProfileSuccessMsg(''), 4000);
      }
    } catch (err) {
      setProfileErrorMsg(err.message || 'Failed to upload photo.');
    } finally {
      setIsUploadingAvatar(false);
      if (profileFileInputRef.current) profileFileInputRef.current.value = '';
    }
  };

  // Remove Avatar Handler
  const handleRemoveAvatar = async () => {
    setProfileAvatarUrl('');
    setProfileErrorMsg('');
    setProfileSuccessMsg('');
    if (user?.userId) {
      try {
        const updated = await updateUserProfile(user.userId, { profilePictureUrl: '' });
        if (updateUser) updateUser(updated);
        setProfileSuccessMsg('Profile photo removed.');
        setTimeout(() => setProfileSuccessMsg(''), 4000);
      } catch (err) {
        setProfileErrorMsg(err.message || 'Failed to remove picture.');
      }
    }
  };

  // Save Profile Handler (Optional fields & optional password)
  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    setIsSavingProfile(true);
    setProfileErrorMsg('');
    setProfileSuccessMsg('');

    try {
      const payload = {
        fullName: profileForm.fullName || null,
        gender: profileForm.gender || null,
        dateOfBirth: profileForm.dateOfBirth ? profileForm.dateOfBirth : null,
        address: profileForm.address || null,
        phone: profileForm.phone || null,
        profilePictureUrl: profileAvatarUrl || null,
      };

      // Optional password change validation
      if (profilePassword.newPassword) {
        if (profilePassword.newPassword !== profilePassword.confirmPassword) {
          setProfileErrorMsg('New passwords do not match.');
          setIsSavingProfile(false);
          return;
        }
        if (profilePassword.newPassword.length < 6) {
          setProfileErrorMsg('Password must be at least 6 characters long.');
          setIsSavingProfile(false);
          return;
        }
        payload.currentPassword = profilePassword.currentPassword;
        payload.newPassword = profilePassword.newPassword;
      }

      if (user?.userId) {
        const updated = await updateUserProfile(user.userId, payload);
        if (updateUser) updateUser(updated);
        setProfilePassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
        setProfileSuccessMsg(profilePassword.newPassword ? 'Profile & password updated successfully!' : 'Profile updated successfully!');
        setTimeout(() => setProfileSuccessMsg(''), 5000);
      }
      setIsEditingProfile(false);
    } catch (err) {
      setProfileErrorMsg(err.message || 'Failed to update profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }
    loadData();
  }, [user, navigate]);

  // Security: Protect browser back & forward navigation buttons against session tampering / bfcache
  useEffect(() => {
    const handlePopState = () => {
      const storedUser = sessionStorage.getItem('anacom_user') || localStorage.getItem('anacom_user');
      if (!storedUser) {
        navigate('/login', { replace: true });
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [navigate]);

  // Close mobile sidebar and reset in-flight modals on route change to prevent duplicate submissions
  useEffect(() => {
    setSidebarOpen(false);
    setBookingModalOpen(false);
    setBookingError('');
    setIsProfileDropdownOpen(false);
  }, [location.pathname]);

  // Click outside listener for profile dropdowns
  useEffect(() => {
    function handleClickOutside(event) {
      const desktopContains = profileDropdownRef.current && profileDropdownRef.current.contains(event.target);
      const mobileContains = mobileProfileDropdownRef.current && mobileProfileDropdownRef.current.contains(event.target);
      if (!desktopContains && !mobileContains) {
        setIsProfileDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [b, h, loyalty, tiers] = await Promise.all([
        fetchUserBookings(user.userId).catch(() => []),
        fetchHotels().catch(() => []),
        fetchMyLoyaltyStatus().catch(() => null),
        fetchLoyaltyTiers().catch(() => []),
      ]);
      setBookings(b || []);
      setHotels(h || []);
      if (loyalty) setLoyaltyData(loyalty);
      if (tiers) setLoyaltyTiers(tiers);
    } finally {
      setLoading(false);
    }
  };

  const handleStartBooking = (hotel) => {
    const hid = hotel.hotelId || hotel.id;
    navigate(`/hotels/${hid}`);
  };

  const handleCreateBooking = async () => {
    setBookingError('');
    if (!bookingForm.checkIn || !bookingForm.checkOut) {
      setBookingError('Please specify check-in and check-out dates.');
      return;
    }
    if (new Date(bookingForm.checkOut) <= new Date(bookingForm.checkIn)) {
      setBookingError('Check-out date must be after check-in.');
      return;
    }

    setSubmitting(true);
    try {
      const roomId = selectedRoom.rooms && selectedRoom.rooms.length > 0
        ? selectedRoom.rooms[0].roomId
        : (selectedRoom.roomId || selectedRoom.roomTypeId);

      const booking = await createBooking({
        userId: user.userId,
        roomId: roomId,
        checkInDate: bookingForm.checkIn,
        checkOutDate: bookingForm.checkOut,
        adults: bookingForm.adults,
        children: bookingForm.children,
        status: 'Pending',
      });

      const nights = Math.max(1, Math.ceil(
        (new Date(bookingForm.checkOut) - new Date(bookingForm.checkIn)) / (1000 * 60 * 60 * 24)
      ));
      const amount = selectedRoom.pricePerNight * nights;

      await createPayment({
        bookingId: booking.bookingId,
        amount: amount,
        taxAmount: amount * 0.12,
        serviceFee: amount * 0.05,
        method: paymentMethod,
        status: 'Completed',
      });

      setCreatedBooking(booking);
      setBookingStep(4);
      const updated = await fetchUserBookings(user.userId);
      setBookings(updated);
    } catch (err) {
      setBookingError(err.message || 'Payment processing failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const handleLogout = () => {
    setLogoutModalOpen(true);
  };

  const confirmLogout = () => {
    setLogoutModalOpen(false);
    logout();
    window.location.replace('/login');
  };

  const pendingCount = bookings.filter(b => b.status === 'Pending').length;
  const confirmedCount = bookings.filter(b => b.status === 'Confirmed' || b.status === 'CheckedIn').length;
  const activeHotels = hotels.filter(h => !h.isArchived);
  const availableStaysCount = activeHotels.length;

  const filteredBookings = bookings.filter(b => {
    if (bookingFilter === 'all') return true;
    if (bookingFilter === 'confirmed') return b.status === 'Confirmed' || b.status === 'CheckedIn';
    if (bookingFilter === 'pending') return b.status === 'Pending';
    return true;
  });

  const filteredHotels = activeHotels.filter(h => {
    const q = (hotelSearch || '').toLowerCase();
    const matchesSearch = (h.hotelName || h.name || '').toLowerCase().includes(q) ||
      (h.city || '').toLowerCase().includes(q) ||
      (h.address || h.location || '').toLowerCase().includes(q);

    let matchesType = true;
    if (propertyFilter === 'hotel') {
      matchesType = (h.hotelType || h.type || '').toLowerCase().includes('hotel') ||
        (h.hotelType || h.type || '').toLowerCase().includes('resort') ||
        !(h.hotelType || h.type || '').toLowerCase().includes('inn');
    } else if (propertyFilter === 'inn') {
      matchesType = (h.hotelType || h.type || '').toLowerCase().includes('inn');
    } else if (propertyFilter !== 'all') {
      matchesType = (h.hotelType || h.type || '').toLowerCase() === propertyFilter.toLowerCase();
    }

    return matchesSearch && matchesType;
  });

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col lg:flex-row font-['Inter',sans-serif] text-slate-800 antialiased overflow-x-hidden relative">
      {/* Subtle ambient glowing background */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-400/10 blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-400/10 blur-[120px] pointer-events-none"></div>

      {/* ──────────────────────────────────────────────────────────
          RESPONSIVE SIDEBAR:
          - Desktop (PC): Fixed left navigation panel (w-[260px])
          - Mobile (Cellphone): Off-canvas sliding drawer with overlay
      ────────────────────────────────────────────────────────── */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[260px] max-w-[85vw] bg-white border-r border-slate-100 flex flex-col justify-between transition-transform duration-200 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Brand Header */}
          <div className="h-[70px] sm:h-[76px] flex items-center justify-between px-5 sm:px-6 border-b border-slate-100 shrink-0">
            <Link to="/" className="flex items-center gap-3 no-underline group">
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-slate-100 shadow-md shadow-blue-500/10 flex items-center justify-center bg-[#1a2332] shrink-0">
                <img src="/logo.png" alt="AnaCom Logo" className="w-[120%] h-[120%] max-w-none object-cover" />
              </div>
              <div>
                <span className="font-['Inter',sans-serif] text-xl font-black tracking-tight text-[#2563eb] leading-none block">
                  AnaCom
                </span>
                <span className="text-[10px] font-extrabold text-slate-400 tracking-wider uppercase mt-1 block">
                  Guest Portal
                </span>
              </div>
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links Grouped by Category */}
          <nav className="px-3 sm:px-3.5 py-2.5 space-y-3 flex-1 overflow-y-auto">
            {NAV_SECTIONS.map((section, sIdx) => (
              <div key={section.category || sIdx} className="space-y-0.5">
                {section.category && (
                  <p className="px-3 pt-1.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 select-none">
                    {section.category}
                  </p>
                )}
                {section.items.map((item) => {
                  const isActive = activeTab === item.id;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.id}
                      to={item.path}
                      onClick={() => setSidebarOpen(false)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl font-['Inter',sans-serif] text-xs font-semibold transition-all duration-150 no-underline ${isActive
                          ? 'bg-white shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-slate-100 text-[#2563eb] font-bold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50/80'
                        }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 transition-colors ${isActive ? 'text-[#2563eb]' : 'text-slate-400 group-hover:text-slate-600'}`} />
                      <span className="flex-1 text-left truncate">{item.label}</span>
                      {item.badgeKey === 'bookings' && bookings.length > 0 && (
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${isActive ? 'bg-[#2563eb] text-white' : 'bg-slate-100 text-slate-600'
                            }`}
                        >
                          {bookings.length}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* User Profile Card & Sign Out Action Button */}
          <div className="p-3.5 border-t border-slate-100 shrink-0 space-y-2">
            <div className="bg-slate-50/80 border border-slate-200/60 p-2.5 rounded-xl flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden border border-slate-200/80 shadow-xs">
                {(profileAvatarUrl || user?.profilePictureUrl) ? (
                  <img
                    src={profileAvatarUrl || user?.profilePictureUrl}
                    alt={user?.fullName || 'User Avatar'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{((profileForm.fullName || user?.fullName || 'G')).charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-['Inter',sans-serif] font-bold text-slate-900 text-xs truncate leading-tight">
                  {profileForm.fullName || user?.fullName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-bold text-amber-600">
                    {loyaltyData?.tierName || 'Bronze'}
                  </span>
                  <span className="text-slate-300 text-[10px]">•</span>
                  <span className="text-[10px] font-semibold text-slate-500">
                    {loyaltyData?.points ?? 0} pts
                  </span>
                </div>
              </div>
              <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#2563eb] bg-[#eff6ff] px-1.5 py-0.5 rounded-md border border-blue-100 shrink-0">
                Guest
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50/70 transition-colors cursor-pointer rounded-xl"
            >
              <LogOut className="w-4 h-4 text-slate-400 group-hover:text-rose-600" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Backdrop Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ──────────────────────────────────────────────────────────
          MAIN VIEWPORT CONTENT:
      ────────────────────────────────────────────────────────── */}
      <main className="flex-1 lg:ml-[260px] min-h-screen flex flex-col min-w-0 w-full">

        {/* Desktop Top Header Bar (Includes existing Navbar profile dropdown) */}
        <header className="hidden lg:flex sticky top-0 z-30 px-8 h-16 bg-white/80 backdrop-blur-xl border-b border-slate-100 items-center justify-end gap-3 shadow-[0_4px_30px_rgba(0,0,0,0.02)]">
          {/* Profile Dropdown from Navbar */}
            <div className="relative" ref={profileDropdownRef}>
              <button 
                type="button"
                onClick={() => setIsProfileDropdownOpen(prev => !prev)}
                className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 bg-white transition-all focus:outline-none shadow-2xs cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-[#2563eb] overflow-hidden border border-slate-200 text-xs font-bold shrink-0">
                  {(profileAvatarUrl || user?.profilePictureUrl) ? (
                    <img src={profileAvatarUrl || user?.profilePictureUrl} alt={profileForm.fullName || user?.fullName || 'Profile'} className="w-full h-full object-cover" />
                  ) : (
                    <span>{(profileForm.fullName || user?.fullName || 'G').charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-xs font-bold text-slate-800 leading-tight truncate max-w-[120px]">
                    {profileForm.fullName || user?.fullName}
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold leading-none">
                    {loyaltyData?.tierName || 'Bronze'}
                  </span>
                </div>
                <Menu className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {/* Dropdown Menu */}
              {isProfileDropdownOpen && (
                <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50 transform origin-top-right transition-all animate-fade-in">
                  <div className="p-5 border-b border-slate-100 bg-slate-50/70">
                    <Link to="/guest/loyalty" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center justify-between group no-underline">
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-[#2563eb] shadow-inner overflow-hidden border border-slate-200 text-base font-bold shrink-0">
                          {(profileAvatarUrl || user?.profilePictureUrl) ? (
                            <img src={profileAvatarUrl || user?.profilePictureUrl} alt={profileForm.fullName || user?.fullName || 'Profile'} className="w-full h-full object-cover" />
                          ) : (
                            <span>{(profileForm.fullName || user?.fullName || 'G').charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-base group-hover:text-[#2563eb] transition-colors line-clamp-1">
                            {profileForm.fullName || user?.fullName || user?.name || 'AnaCom Member'}
                          </div>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            <span className="text-[10px] uppercase tracking-wider bg-white text-slate-700 px-2.5 py-0.5 rounded-md font-bold shadow-2xs border border-slate-200">
                              {loyaltyData?.tierName || 'Bronze'}
                            </span>
                            <span className="text-xs text-amber-600 font-bold flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100">
                              <Award className="w-3.5 h-3.5" />
                              {loyaltyData?.points ?? 0} pts
                            </span>
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-[#2563eb] transition-colors" />
                    </Link>
                  </div>

                  <div className="p-3">
                    <div className="space-y-1">
                      <Link to="/guest/loyalty" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors no-underline">
                        <Award className="w-5 h-5 text-amber-500" />
                        <span className="font-medium">Loyalty Rewards</span>
                      </Link>
                      <Link to="/guest/profile" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors no-underline">
                        <User className="w-5 h-5 text-slate-400" />
                        <span className="font-medium">Account Settings</span>
                      </Link>
                      <Link to="/guest/bookings" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors no-underline">
                        <ClipboardList className="w-5 h-5 text-slate-400" />
                        <span className="font-medium">My Bookings</span>
                      </Link>
                      <Link to="/guest/feedback" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors no-underline">
                        <MessageSquare className="w-5 h-5 text-slate-400" />
                        <span className="font-medium">My Feedback</span>
                      </Link>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileDropdownOpen(false);
                        handleLogout();
                      }}
                      className="w-full text-center px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
        </header>

        {/* Responsive Mobile Header Bar (Only visible on cellphones/tablets < 1024px) */}
        <header className="lg:hidden sticky top-0 z-30 px-4 sm:px-6 h-16 bg-white/80 backdrop-blur-xl border-b border-slate-100 flex items-center justify-between shadow-[0_4px_30px_rgba(0,0,0,0.03)]">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-[#2563eb] text-lg tracking-tight">AnaCom</span>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider hidden xs:inline">
                &bull; {navItems.find(n => n.id === activeTab)?.label || 'Portal'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/guest/hotels"
              className="inline-flex items-center gap-1 bg-[#2563eb] text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-xs no-underline"
            >
              <Bed className="w-3.5 h-3.5" />
              <span>Book</span>
            </Link>

            {/* Mobile Profile Dropdown */}
            <div className="relative" ref={mobileProfileDropdownRef}>
              <button 
                type="button"
                onClick={() => setIsProfileDropdownOpen(prev => !prev)}
                className="flex items-center gap-1 p-1 rounded-full border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 bg-white transition-all focus:outline-none shadow-2xs cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-[#2563eb] overflow-hidden border border-slate-200 text-xs font-bold shrink-0">
                  {(profileAvatarUrl || user?.profilePictureUrl) ? (
                    <img src={profileAvatarUrl || user?.profilePictureUrl} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <span>{(profileForm.fullName || user?.fullName || 'G').charAt(0).toUpperCase()}</span>
                  )}
                </div>
              </button>

              {isProfileDropdownOpen && (
                <div className="absolute right-0 mt-3 w-72 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50 transform origin-top-right transition-all animate-fade-in">
                  <div className="p-4 border-b border-slate-100 bg-slate-50/70">
                    <Link to="/guest/loyalty" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center justify-between group no-underline">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{profileForm.fullName || user?.fullName}</div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-[10px] uppercase font-bold bg-white text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                            {loyaltyData?.tierName || 'Bronze'}
                          </span>
                          <span className="text-[11px] text-amber-600 font-bold">
                            {loyaltyData?.points ?? 0} pts
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>
                  </div>

                  <div className="p-2 space-y-0.5">
                    <Link to="/guest/loyalty" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-700 hover:bg-slate-100 no-underline font-medium">
                      <Award className="w-4 h-4 text-amber-500" />
                      <span>Loyalty Rewards</span>
                    </Link>
                    <Link to="/guest/profile" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-700 hover:bg-slate-100 no-underline font-medium">
                      <User className="w-4 h-4 text-slate-400" />
                      <span>Account Settings</span>
                    </Link>
                    <Link to="/guest/bookings" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-700 hover:bg-slate-100 no-underline font-medium">
                      <ClipboardList className="w-4 h-4 text-slate-400" />
                      <span>My Bookings</span>
                    </Link>
                    <Link to="/guest/feedback" onClick={() => setIsProfileDropdownOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-700 hover:bg-slate-100 no-underline font-medium">
                      <MessageSquare className="w-4 h-4 text-slate-400" />
                      <span>My Feedback</span>
                    </Link>
                  </div>

                  <div className="p-2 bg-slate-50 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileDropdownOpen(false);
                        handleLogout();
                      }}
                      className="w-full text-center px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Fluid Page Container */}
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6 sm:space-y-8 flex-1">

          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 sm:py-32 space-y-3">
              <Loader2 className="w-8 h-8 text-[#2563eb] animate-spin" />
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                Loading Portal Data...
              </p>
            </div>
          ) : (
            <>
              {/* ──────────────────────────────────────────────────
                  ROUTE: /guest/dashboard (Overview Tab)
              ────────────────────────────────────────────────── */}
              {activeTab === 'overview' && (
                <div className="space-y-6 sm:space-y-8">

                  {/* 1. Fluid Hero Welcome Banner */}
                  <div
                    onClick={() => navigate('/guest/hotels')}
                    className="animate-fade-in-up rounded-2xl sm:rounded-3xl relative overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.04)] min-h-[220px] sm:min-h-[250px] flex items-center p-6 sm:p-10 border border-white/90 bg-white cursor-pointer group hover:shadow-xl transition-all duration-300"
                  >
                    {/* Background Resort Image — Crisp, Vibrant & Clear */}
                    <img
                      src="/images/hotels/waterfront_villa.jpg"
                      alt="Waterfront Insular Hotel - Davao Gulf Resort"
                      className="w-full h-full object-cover absolute inset-0 object-right sm:object-center transition-transform duration-700 group-hover:scale-105"
                    />

                    {/* Left Soft Scrim for text readability, keeping the right resort image fully vibrant */}
                    <div className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-transparent sm:w-3/5 z-10 pointer-events-none" />

                    <div className="relative z-20 max-w-xl text-left w-full">
                      <h2 className="font-['Inter',sans-serif] text-xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight mb-2">
                        Welcome, <span className="text-[#2563eb]">{user.fullName}</span>!
                      </h2>
                      <p className="font-['Inter',sans-serif] text-slate-600 text-xs sm:text-sm leading-relaxed font-medium line-clamp-3 sm:line-clamp-none">
                        Book hand-picked hotels and inns in Davao City, monitor your reservation status, and enjoy instant dispute resolution powered by BERT NLP sentiment analysis.
                      </p>
                      <div className="mt-4 flex items-center gap-2">
                        <span className="inline-flex items-center gap-2 bg-[#2563eb] group-hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl font-bold text-xs shadow-sm shadow-blue-500/20 transition-all">
                          <Bed className="w-4 h-4" />
                          <span>Find a Hotel in Davao</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 2. Responsive 4-Card Metric Strip (1 col mobile, 2 col tablet, 4 col desktop) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                    <div
                      onClick={() => {
                        setBookingFilter('all');
                        navigate('/guest/bookings', { state: { filter: 'all' } });
                      }}
                      className="bg-white/70 backdrop-blur-xl p-5 sm:p-6 rounded-2xl border border-white/60 hover:border-blue-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer block group"
                    >
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-cyan-50 flex items-center justify-center text-[#2563eb] mb-3 sm:mb-4 group-hover:scale-110 transition-transform">
                        <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest group-hover:text-[#2563eb] transition-colors">Total Bookings</span>
                      <h3 className="font-extrabold text-slate-900 text-2xl sm:text-3xl mt-1 mb-1">{bookings.length}</h3>
                      <p className="text-slate-500 text-xs leading-relaxed">
                        All reservations recorded in your account across partner hotels.
                      </p>
                    </div>

                    <div
                      onClick={() => {
                        setBookingFilter('confirmed');
                        navigate('/guest/bookings', { state: { filter: 'confirmed' } });
                      }}
                      className="bg-white/70 backdrop-blur-xl p-5 sm:p-6 rounded-2xl border border-white/60 hover:border-emerald-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(16,185,129,0.12)] hover:-translate-y-1 transition-all duration-300 cursor-pointer block group"
                    >
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500 mb-3 sm:mb-4 group-hover:scale-110 transition-transform">
                        <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest group-hover:text-emerald-600 transition-colors">Confirmed Stays</span>
                      <h3 className="font-extrabold text-slate-900 text-2xl sm:text-3xl mt-1 mb-1">{confirmedCount}</h3>
                      <p className="text-slate-500 text-xs leading-relaxed">
                        Ready for check-in with guaranteed host property reservation.
                      </p>
                    </div>

                    <div
                      onClick={() => {
                        setBookingFilter('pending');
                        navigate('/guest/bookings', { state: { filter: 'pending' } });
                      }}
                      className="bg-white/70 backdrop-blur-xl p-5 sm:p-6 rounded-2xl border border-white/60 hover:border-amber-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(245,158,11,0.12)] hover:-translate-y-1 transition-all duration-300 cursor-pointer block group"
                    >
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-500 mb-3 sm:mb-4 group-hover:scale-110 transition-transform">
                        <Zap className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest group-hover:text-amber-600 transition-colors">Pending Review</span>
                      <h3 className="font-extrabold text-slate-900 text-2xl sm:text-3xl mt-1 mb-1">{pendingCount}</h3>
                      <p className="text-slate-500 text-xs leading-relaxed">
                        Awaiting property manager confirmation and room allocation.
                      </p>
                    </div>

                    <div
                      onClick={() => navigate('/guest/hotels')}
                      className="bg-white/70 backdrop-blur-xl p-5 sm:p-6 rounded-2xl border border-white/60 hover:border-purple-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(168,85,247,0.12)] hover:-translate-y-1 transition-all duration-300 cursor-pointer block group"
                    >
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-500 mb-3 sm:mb-4 group-hover:scale-110 transition-transform">
                        <Building className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest group-hover:text-purple-600 transition-colors">Available Stays</span>
                      <h3 className="font-extrabold text-slate-900 text-2xl sm:text-3xl mt-1 mb-1">{availableStaysCount}</h3>
                      <p className="text-slate-500 text-xs leading-relaxed">
                        Hotels and boutique inns available for immediate booking.
                      </p>
                    </div>
                  </div>

                  {/* 3. Recent Bookings Strip */}
                  <div className="bg-white/70 backdrop-blur-xl rounded-2xl sm:rounded-3xl p-5 sm:p-8 border border-white/60 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4 sm:space-y-5 animate-fade-in-up delay-100">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[#2563eb] font-bold text-[10px] sm:text-xs uppercase tracking-widest">Your Itinerary</span>
                        <h3 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5 sm:mt-1">Recent Reservations</h3>
                      </div>
                      <Link
                        to="/guest/bookings"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#2563eb] hover:text-[#1d4ed8] no-underline shrink-0"
                      >
                        <span className="hidden sm:inline">View All Bookings</span>
                        <span className="sm:hidden">All</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    {bookings.length === 0 ? (
                      <div className="py-10 sm:py-12 text-center bg-[#fafbfc] rounded-2xl border border-slate-100">
                        <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                        <h4 className="font-bold text-slate-800 text-sm">No reservations found</h4>
                        <p className="text-xs text-slate-400 mt-1 mb-4">You haven&apos;t booked any hotels or inns yet.</p>
                        <Link
                          to="/guest/hotels"
                          className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-6 py-2.5 rounded-full font-bold text-xs shadow-sm transition-all no-underline inline-block"
                        >
                          Find a Hotel Now
                        </Link>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {bookings.slice(0, 5).map((b) => (
                          <div
                            key={b.bookingId}
                            onClick={() => setSelectedVoucher(b)}
                            className="py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 cursor-pointer hover:bg-slate-50/80 px-3 -mx-3 rounded-2xl transition-all group"
                          >
                            <div className="flex items-center gap-3 sm:gap-4">
                              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-cyan-50 text-[#2563eb] flex items-center justify-center font-bold shrink-0 group-hover:scale-105 transition-transform">
                                <Bed className="w-4 h-4 sm:w-5 sm:h-5" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-slate-900 text-sm sm:text-base truncate group-hover:text-[#2563eb] transition-colors">
                                  {b.hotelName || 'Partner Hotel'}
                                </h4>
                                <p className="text-xs text-slate-500 mt-0.5 truncate">
                                  {b.roomTypeName || 'Room'} &bull; {b.roomNumber ? `No. ${b.roomNumber}` : 'Room assigned on arrival'}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 text-xs text-slate-500">
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                {b.checkInDate} &rarr; {b.checkOutDate}
                              </span>
                              <span className="flex items-center gap-1">
                                <Users className="w-3.5 h-3.5 text-slate-400" />
                                {b.adults} Guests
                              </span>
                              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${b.status === 'Confirmed' ? 'bg-emerald-50 text-emerald-600' :
                                b.status === 'Pending' ? 'bg-amber-50 text-amber-600' :
                                  'bg-slate-100 text-slate-600'
                                }`}>
                                {b.status}
                              </span>
                              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-[#2563eb] opacity-0 group-hover:opacity-100 transition-opacity">
                                <span>Voucher</span>
                                <Receipt className="w-3 h-3" />
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>
              )}

              {/* ──────────────────────────────────────────────────
                  ROUTE: /guest/bookings (My Bookings)
              ────────────────────────────────────────────────── */}
              {activeTab === 'bookings' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <span className="text-[#2563eb] font-bold text-[10px] sm:text-xs uppercase tracking-widest">Itinerary Manager</span>
                      <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5 sm:mt-1">My Bookings</h2>
                      <p className="text-slate-500 text-xs sm:text-sm mt-0.5">Monitor reservation statuses, stay schedules, and payment vouchers.</p>
                    </div>

                    {/* Fluid Scrollable Filter Pills */}
                    <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-100 p-1 rounded-full overflow-x-auto max-w-full">
                      {[
                        { label: 'All Stays', value: 'all' },
                        { label: 'Confirmed', value: 'confirmed' },
                        { label: 'Pending', value: 'pending' },
                      ].map((pill) => (
                        <button
                          key={pill.value}
                          onClick={() => setBookingFilter(pill.value)}
                          className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${bookingFilter === pill.value
                            ? 'bg-white text-[#2563eb] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredBookings.length === 0 ? (
                    <div className="bg-white/70 backdrop-blur-xl rounded-2xl sm:rounded-3xl p-10 sm:p-16 text-center border border-white/60 shadow-[0_4px_20px_rgba(0,0,0,0.03)] animate-fade-in-up">
                      <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                      <h3 className="font-bold text-slate-800 text-lg">No bookings match this filter</h3>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-5">
                        Browse our hand-picked properties in Davao City to book your next stay.
                      </p>
                      <Link
                        to="/guest/hotels"
                        className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-7 py-3 rounded-full font-bold text-sm shadow-md transition-all inline-block no-underline"
                      >
                        Explore Properties
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredBookings.map((b, idx) => (
                        <div
                          key={b.bookingId}
                          className="bg-white/70 backdrop-blur-xl rounded-2xl sm:rounded-[28px] p-4 sm:p-6 border border-white/60 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 animate-fade-in-up"
                        >
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 w-full md:w-auto">
                            <div className="w-full sm:w-24 sm:h-24 h-40 rounded-xl sm:rounded-2xl overflow-hidden bg-slate-100 shrink-0 relative">
                              <img
                                src={
                                  b.hotelImage ||
                                  hotels.find(h => String(h.hotelId) === String(b.hotelId) || (h.hotelName && b.hotelName && h.hotelName.toLowerCase() === b.hotelName.toLowerCase()))?.image ||
                                  HOTEL_IMAGE_MAP[parseInt(b.hotelId, 10)] ||
                                  fallbackImages[idx % fallbackImages.length]
                                }
                                alt={b.hotelName}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = HOTEL_IMAGE_MAP[parseInt(b.hotelId, 10)] || '/images/hotels/marcopolo_exterior.jpg';
                                }}
                              />
                              <span className="absolute bottom-1.5 left-1.5 text-[9px] font-bold text-white uppercase bg-black/60 px-1.5 py-0.5 rounded">
                                #{b.bookingId}
                              </span>
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{b.hotelName || 'AnaCom Hotel'}</h3>
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${b.status === 'Confirmed' ? 'bg-emerald-50 text-emerald-600' :
                                  b.status === 'Pending' ? 'bg-amber-50 text-amber-600' :
                                    'bg-slate-100 text-slate-600'
                                  }`}>
                                  {b.status}
                                </span>
                              </div>

                              <p className="text-xs text-slate-500 mb-2 truncate">
                                <span className="font-semibold text-[#2563eb]">{b.roomTypeName || 'Room'}</span> &bull; {b.roomNumber ? `Room ${b.roomNumber}` : 'Assignment on arrival'}
                              </p>

                              <div className="flex flex-wrap gap-2.5 sm:gap-3 text-xs text-slate-500">
                                <span className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-100 font-medium">
                                  <Calendar className="w-3.5 h-3.5 text-[#2563eb]" />
                                  {b.checkInDate} &rarr; {b.checkOutDate}
                                </span>
                                <span className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-100 font-medium">
                                  <Users className="w-3.5 h-3.5 text-slate-400" />
                                  {b.adults} Adults {b.children > 0 ? `, ${b.children} Children` : ''}
                                </span>
                                {b.pricePerNight && (
                                  <span className="font-bold text-slate-900 flex items-center gap-1">
                                    ₱{b.pricePerNight} <span className="text-slate-400 text-[11px] font-normal">/night</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-row md:flex-row items-center gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 w-full md:w-auto">
                            <button
                              type="button"
                              onClick={() => setSelectedBookingDetails(b)}
                              className="flex-1 md:flex-none justify-center px-4 py-2.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" /> Details
                            </button>
                            <Link
                              to="/guest/feedback"
                              className="flex-1 md:flex-none text-center px-4 py-2.5 rounded-full text-xs font-bold border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors no-underline"
                            >
                              Share Feedback
                            </Link>
                            <button
                              type="button"
                              onClick={() => setSelectedVoucher(b)}
                              className="flex-1 md:flex-none justify-center px-4 py-2.5 rounded-full text-xs font-bold bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                              <Download className="w-3.5 h-3.5" /> Voucher
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ──────────────────────────────────────────────────
                  ROUTE: /guest/hotels (Browse Hotels)
              ────────────────────────────────────────────────── */}
              {activeTab === 'hotels' && (
                <div className="space-y-6 sm:space-y-8">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                      <span className="text-[#2563eb] font-bold text-[10px] sm:text-xs uppercase tracking-widest">Hand-Selected Stays</span>
                      <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5 sm:mt-1">Featured Hotels & Inns</h2>
                      <p className="text-slate-500 text-xs sm:text-sm mt-0.5">Top-rated properties verified by authentic guest sentiment scores.</p>
                    </div>

                    {/* Filter Pills */}
                    <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-100 p-1 rounded-full self-start md:self-auto overflow-x-auto max-w-full">
                      {[
                        { label: 'All Stays', value: 'all', count: activeHotels.length },
                        { label: 'Hotels', value: 'hotel', count: activeHotels.filter(h => (h.hotelType || h.type || '').toLowerCase().includes('hotel') || (h.hotelType || h.type || '').toLowerCase().includes('resort') || !(h.hotelType || h.type || '').toLowerCase().includes('inn')).length },
                        { label: 'Inns', value: 'inn', count: activeHotels.filter(h => (h.hotelType || h.type || '').toLowerCase().includes('inn')).length },
                      ].map((pill) => (
                        <button
                          key={pill.value}
                          onClick={() => setPropertyFilter(pill.value)}
                          className={`px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${propertyFilter === pill.value
                            ? 'bg-white text-[#2563eb] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                          {pill.label} ({pill.count})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Responsive Search Input */}
                  <div className="w-full sm:max-w-md relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search by hotel name or city..."
                      value={hotelSearch}
                      onChange={(e) => setHotelSearch(e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 sm:py-3 bg-white/70 backdrop-blur-md border border-white/80 rounded-full text-xs font-medium focus:ring-2 focus:ring-[#2563eb] outline-none shadow-[0_4px_15px_rgba(0,0,0,0.03)] transition-shadow"
                    />
                  </div>

                  {/* Responsive Hotel Grid (1 col mobile, 2 col tablet, 3 col desktop) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                    {filteredHotels.map((hotel, idx) => (
                      <div
                        key={hotel.hotelId}
                        onClick={() => handleStartBooking(hotel)}
                        className="group bg-white/70 backdrop-blur-xl rounded-2xl sm:rounded-[28px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300 overflow-hidden border border-white/60 flex flex-col h-full cursor-pointer animate-fade-in-up"
                      >
                        <div className="relative h-[200px] sm:h-[260px] overflow-hidden m-2 rounded-xl sm:rounded-[20px]">
                          <img
                            src={getHotelImage(hotel, idx)}
                            alt={hotel.hotelName || hotel.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = HOTEL_IMAGE_MAP[parseInt(hotel.hotelId || hotel.id, 10)] || '/images/hotels/marcopolo_exterior.jpg';
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent opacity-80" />
                          <div className="absolute top-3 sm:top-4 right-3 sm:right-4 bg-white px-3 sm:px-4 py-1 rounded-full text-[10px] sm:text-[11px] font-bold text-slate-800 shadow-sm uppercase tracking-widest">
                            {hotel.hotelType || hotel.type || 'hotel'}
                          </div>
                          <div className="absolute bottom-3 sm:bottom-4 left-3 sm:left-4 flex items-center gap-2 sm:gap-3">
                            <div className="flex items-center gap-1 bg-amber-500 text-white px-2.5 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-bold shadow-md">
                              <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
                              <span>{Number(hotel.rating) > 0 ? Number(hotel.rating).toFixed(1) : 'New'}</span>
                            </div>
                            <span className="text-xs sm:text-sm font-semibold text-white drop-shadow-md">
                              ({hotel.totalReviews || 0} {Number(hotel.totalReviews) === 1 ? 'review' : 'reviews'})
                            </span>
                          </div>
                        </div>

                        <div className="p-4 sm:p-6 flex flex-col flex-1">
                          <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-1.5 sm:mb-2">{hotel.hotelName || hotel.name}</h3>

                          <div className="flex items-center gap-2 text-slate-500 mb-3 sm:mb-4">
                            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="text-xs sm:text-sm font-medium truncate">{hotel.address || hotel.location}, {hotel.city}</span>
                          </div>

                          <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-5">
                            {(hotel.amenities && hotel.amenities.length > 0
                              ? hotel.amenities.slice(0, 3)
                              : ['High-speed WiFi', 'Air Conditioning', 'Free Breakfast']
                            ).map((amenity, index) => (
                              <span key={index} className="text-[11px] sm:text-xs text-[#4A5568] px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl border border-slate-100 font-semibold bg-white shadow-2xs">
                                {amenity}
                              </span>
                            ))}
                            {hotel.amenities && hotel.amenities.length > 3 && (
                              <span className="text-[11px] sm:text-xs text-[#4A5568] px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl border border-slate-100 font-semibold bg-white shadow-2xs">
                                +{hotel.amenities.length - 3}
                              </span>
                            )}
                          </div>

                          <div className="border-t border-slate-100 pt-4 mt-auto flex flex-col gap-3">
                            <div className="flex items-baseline justify-between">
                              <div>
                                <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest block mb-0.5">Starting from</span>
                                <div className="flex items-baseline gap-1 text-slate-900">
                                  <span className="text-lg sm:text-xl font-extrabold text-slate-900">₱</span>
                                  <span className="text-2xl sm:text-[26px] font-extrabold leading-none text-slate-900">
                                    {hotel.pricePerNight ? Number(hotel.pricePerNight).toLocaleString() : '2,500'}
                                  </span>
                                  <span className="text-xs sm:text-sm font-medium text-slate-500">/night</span>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartBooking(hotel);
                              }}
                              className="w-full flex items-center justify-center gap-2 bg-[#2563eb] hover:bg-[#1d4ed8] active:bg-[#1e40af] text-white py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 cursor-pointer group/btn"
                            >
                              <span>View Details & Book</span>
                              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform duration-200 group-hover/btn:translate-x-1" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {filteredHotels.length === 0 && (
                      <div className="col-span-full py-16 text-center bg-white/70 backdrop-blur-md rounded-2xl border border-slate-100 p-8 shadow-xs">
                        <Bed className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                        <h4 className="font-bold text-slate-800 text-sm">No properties found</h4>
                        <p className="text-xs text-slate-400 mt-1">Try adjusting your search query or filter criteria.</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ──────────────────────────────────────────────────
                  ROUTE: /guest/loyalty (Loyalty Rewards Tab)
              ────────────────────────────────────────────────── */}
              {activeTab === 'loyalty' && (() => {
                const currentPoints = loyaltyData?.points ?? 0;
                const currentTierName = loyaltyData?.tierName || 'Bronze';
                const sortedTiers = [...loyaltyTiers].sort((a, b) => a.minPoints - b.minPoints);
                const currentTierObj = sortedTiers.find(t => t.tierName.toLowerCase() === currentTierName.toLowerCase()) || {
                  tierName: currentTierName,
                  minPoints: 0,
                  discountPercent: loyaltyData?.discountPercent ?? 0
                };
                const currentDiscount = loyaltyData?.discountPercent ?? currentTierObj?.discountPercent ?? 0;
                const nextTierObj = sortedTiers.find(t => t.minPoints > currentPoints);
                const pointsToNext = nextTierObj ? nextTierObj.minPoints - currentPoints : 0;
                const prevMin = currentTierObj.minPoints || 0;
                const nextMin = nextTierObj ? nextTierObj.minPoints : currentPoints;
                const progressPct = nextTierObj && nextMin > prevMin
                  ? Math.min(100, Math.max(8, Math.round(((currentPoints - prevMin) / (nextMin - prevMin)) * 100)))
                  : 100;

                const getVisual = (name) => {
                  const n = (name || '').toLowerCase();
                  if (n.includes('platinum')) {
                    return {
                      cardBg: 'bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-[#0f172a]',
                      accentColor: 'text-indigo-400',
                      badgeBg: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
                      barBg: 'from-indigo-400 to-purple-400',
                      icon: Gem,
                      chip: 'bg-indigo-300/30 text-indigo-200'
                    };
                  }
                  if (n.includes('gold')) {
                    return {
                      cardBg: 'bg-gradient-to-br from-[#451a03] via-[#78350f] to-[#1c1917]',
                      accentColor: 'text-amber-400',
                      badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
                      barBg: 'from-amber-400 to-yellow-300',
                      icon: Crown,
                      chip: 'bg-amber-300/30 text-amber-200'
                    };
                  }
                  if (n.includes('silver')) {
                    return {
                      cardBg: 'bg-gradient-to-br from-[#1e293b] via-[#334155] to-[#0f172a]',
                      accentColor: 'text-slate-300',
                      badgeBg: 'bg-slate-400/20 text-slate-200 border-slate-300/30',
                      barBg: 'from-slate-300 to-sky-200',
                      icon: Award,
                      chip: 'bg-slate-300/30 text-slate-200'
                    };
                  }
                  return {
                    cardBg: 'bg-gradient-to-br from-[#2a1708] via-[#45230c] to-[#1c120c]',
                    accentColor: 'text-amber-500',
                    badgeBg: 'bg-amber-700/20 text-amber-300 border-amber-600/30',
                    barBg: 'from-amber-500 to-orange-400',
                    icon: Award,
                    chip: 'bg-amber-400/30 text-amber-200'
                  };
                };

                const currentStyle = getVisual(currentTierName);
                const ActiveIcon = currentStyle.icon;

                const defaultTierBenefits = [
                  {
                    tierName: 'Bronze',
                    minPoints: 0,
                    discountPercent: 0,
                    icon: Award,
                    color: 'border-amber-600/30 bg-amber-50/20 text-amber-800',
                    perks: [
                      'Standard booking access across Davao hotels',
                      'Earn 10 loyalty points per ₱100 spent',
                      'Free high-speed property WiFi access',
                      '24/7 AI-assisted dispute & complaint triage'
                    ]
                  },
                  {
                    tierName: 'Silver',
                    minPoints: 500,
                    discountPercent: 5,
                    icon: Award,
                    color: 'border-slate-300 bg-slate-50/60 text-slate-800',
                    perks: [
                      '5% automatic discount on all room bookings',
                      '1.2x loyalty points multiplier on stays',
                      'Priority front-desk check-in line',
                      'Late check-out privilege (up to 1:00 PM)'
                    ]
                  },
                  {
                    tierName: 'Gold',
                    minPoints: 1500,
                    discountPercent: 10,
                    icon: Crown,
                    color: 'border-amber-300 bg-amber-50/50 text-amber-900',
                    perks: [
                      '10% automatic discount on all room bookings',
                      'Complimentary room upgrade (upon availability)',
                      '1.5x loyalty points multiplier on stays',
                      'Late check-out privilege (up to 2:00 PM)',
                      'Welcome drink & local Davao fruit platter'
                    ]
                  },
                  {
                    tierName: 'Platinum',
                    minPoints: 3000,
                    discountPercent: 15,
                    icon: Gem,
                    color: 'border-indigo-300 bg-indigo-50/40 text-indigo-950',
                    perks: [
                      '15% automatic discount on all room bookings',
                      'Guaranteed room upgrade to next category',
                      '2.0x double loyalty points multiplier',
                      'Early check-in (11 AM) & Late check-out (4 PM)',
                      'Daily complimentary gourmet breakfast for 2',
                      'Dedicated AnaCom VIP concierge line'
                    ]
                  }
                ];

                // Generate points history from actual bookings + welcome bonus
                const userBookingsConfirmed = bookings.filter(b => b.status === 'Confirmed' || b.status === 'CheckedIn' || b.status === 'Completed');
                const activityLedger = [
                  ...userBookingsConfirmed.map((b, i) => {
                    const hotelName = hotels.find(h => h.hotelId === b.hotelId)?.hotelName || b.hotelName || 'Property Stay';
                    const earned = Math.round(Number(b.totalAmount || b.amount || 2500) * 0.1);
                    return {
                      id: `b-${b.bookingId || i}`,
                      type: 'Booking Reward',
                      desc: `Completed Stay: ${hotelName}`,
                      points: `+${earned}`,
                      date: b.bookingDate ? new Date(b.bookingDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent',
                      isPositive: true
                    };
                  }),
                  {
                    id: 'w-1',
                    type: 'Welcome Bonus',
                    desc: 'AnaCom Guest Loyalty Membership Enrollment',
                    points: '+100',
                    date: 'Registration',
                    isPositive: true
                  }
                ];

                return (
                  <div className="space-y-6 sm:space-y-8 animate-fade-in-up">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <span className="text-[#2563eb] font-bold text-[10px] sm:text-xs uppercase tracking-widest flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" /> AnaCom Rewards Club
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5 sm:mt-1">
                          Loyalty Status & Benefits
                        </h2>
                        <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                          Earn points with every stay, unlock automatic checkout discounts, and redeem exclusive hotel privileges.
                        </p>
                      </div>

                      <Link
                        to="/guest/hotels"
                        className="inline-flex items-center gap-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 self-start sm:self-auto no-underline cursor-pointer"
                      >
                        <Bed className="w-4 h-4" />
                        <span>Book Stay to Earn Points</span>
                      </Link>
                    </div>

                    {/* 1. Luxurious Digital Membership Card */}
                    <div className={`rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-2xl border ${currentStyle.cardBg} border-white/10`}>
                      {/* Ambient background glows */}
                      <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/10 blur-3xl pointer-events-none" />
                      <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" />

                      <div className="relative z-10 flex flex-col justify-between min-h-[220px]">
                        {/* Top Bar of Membership Card */}
                        <div className="flex items-center justify-between gap-4 flex-wrap">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-inner">
                              <ActiveIcon className={`w-5 h-5 ${currentStyle.accentColor}`} />
                            </div>
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-widest text-white/70 block">AnaCom Guest Club</span>
                              <span className="text-lg font-black text-white tracking-tight leading-none">
                                {currentTierName} Member
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-white/15 backdrop-blur-md border border-white/20 text-white shadow-xs">
                              {currentDiscount}% Auto Discount
                            </span>
                          </div>
                        </div>

                        {/* Middle Card: Points Balance & Member Info */}
                        <div className="my-6 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                          <div>
                            <span className="text-[10px] font-extrabold uppercase tracking-widest text-white/60 block mb-1">
                              Reward Points Balance
                            </span>
                            <div className="flex items-baseline gap-2">
                              <span className="text-4xl sm:text-5xl font-black text-white tracking-tight leading-none">
                                {currentPoints.toLocaleString()}
                              </span>
                              <span className={`text-sm font-bold uppercase tracking-wider ${currentStyle.accentColor}`}>
                                Points
                              </span>
                            </div>
                          </div>

                          <div className="text-left sm:text-right">
                            <p className="text-xs font-bold text-white/90">
                              {profileForm.fullName || user?.fullName || 'AnaCom Guest'}
                            </p>
                            <p className="text-[11px] font-mono text-white/60 mt-0.5 tracking-wider">
                              ID: ANA-MBR-{String(user?.userId || 6).padStart(4, '0')}
                            </p>
                          </div>
                        </div>

                        {/* Bottom Tier Progress Bar */}
                        <div className="pt-4 border-t border-white/15">
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="text-white/80 font-medium">
                              {nextTierObj ? (
                                <>
                                  <strong className="text-white">{pointsToNext.toLocaleString()} more points</strong> to reach <span className={currentStyle.accentColor}>{nextTierObj.tierName} Tier</span> ({nextTierObj.discountPercent}% discount)
                                </>
                              ) : (
                                <span className="text-emerald-300 font-bold flex items-center gap-1.5">
                                  <CheckCircle2 className="w-4 h-4 inline" /> Top VIP Tier Achieved! Maximum privileges unlocked.
                                </span>
                              )}
                            </span>
                            <span className="font-extrabold text-white/90">
                              {progressPct}%
                            </span>
                          </div>

                          <div className="w-full h-3 bg-white/15 rounded-full overflow-hidden p-0.5 backdrop-blur-sm">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${currentStyle.barBg} transition-all duration-700 shadow-sm`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. Four Metric Strip Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#2563eb] flex items-center justify-center shrink-0">
                          <ActiveIcon className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Active Tier</span>
                          <span className="text-xl font-extrabold text-slate-900">{currentTierName}</span>
                          <span className="text-[10px] text-slate-500 block">Verified Status</span>
                        </div>
                      </div>

                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                          <Award className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Available Points</span>
                          <span className="text-xl font-extrabold text-slate-900">{currentPoints.toLocaleString()}</span>
                          <span className="text-[10px] text-emerald-600 font-semibold block">Ready to redeem</span>
                        </div>
                      </div>

                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                          <Percent className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Booking Savings</span>
                          <span className="text-xl font-extrabold text-slate-900">{currentDiscount}% OFF</span>
                          <span className="text-[10px] text-slate-500 block">Applied automatically</span>
                        </div>
                      </div>

                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <ClipboardList className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Eligible Stays</span>
                          <span className="text-xl font-extrabold text-slate-900">{userBookingsConfirmed.length}</span>
                          <span className="text-[10px] text-slate-500 block">Confirmed bookings</span>
                        </div>
                      </div>
                    </div>

                    {/* 3. Tier Comparison Matrix */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                            Membership Tiers & Privileges
                          </h3>
                          <p className="text-slate-500 text-xs">
                            Progress through our tiers by completing stays in Davao City properties.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                        {defaultTierBenefits.map((tier) => {
                          const isCurrent = tier.tierName.toLowerCase() === currentTierName.toLowerCase();
                          const TierBadgeIcon = tier.icon;
                          return (
                            <div
                              key={tier.tierName}
                              className={`rounded-2xl p-5 border flex flex-col justify-between transition-all bg-white relative ${
                                isCurrent
                                  ? 'border-[#2563eb] shadow-lg shadow-blue-500/10 ring-2 ring-[#2563eb]/20'
                                  : 'border-slate-200/80 shadow-xs hover:border-slate-300'
                              }`}
                            >
                              {isCurrent && (
                                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#2563eb] text-white text-[10px] font-black uppercase tracking-wider px-3 py-0.5 rounded-full shadow-sm">
                                  Your Active Tier
                                </div>
                              )}

                              <div>
                                <div className="flex items-center justify-between mb-3">
                                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tier.color}`}>
                                    <TierBadgeIcon className="w-5 h-5" />
                                  </div>
                                  <span className="text-xs font-black text-slate-400">
                                    {tier.minPoints === 0 ? '0 pts' : `${tier.minPoints.toLocaleString()}+ pts`}
                                  </span>
                                </div>

                                <h4 className="text-lg font-black text-slate-900 mb-0.5">{tier.tierName}</h4>
                                <p className="text-xs font-bold text-[#2563eb] mb-4">
                                  {tier.discountPercent > 0 ? `${tier.discountPercent}% OFF Bookings` : 'Standard Rates'}
                                </p>

                                <ul className="space-y-2 border-t border-slate-100 pt-4 mb-4">
                                  {tier.perks.map((p, pIdx) => (
                                    <li key={pIdx} className="text-xs text-slate-600 flex items-start gap-2">
                                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                      <span>{p}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              <div className="pt-3 border-t border-slate-100">
                                {isCurrent ? (
                                  <span className="w-full block text-center py-2 text-xs font-bold text-[#2563eb] bg-blue-50 rounded-xl">
                                    Active Status
                                  </span>
                                ) : currentPoints >= tier.minPoints ? (
                                  <span className="w-full block text-center py-2 text-xs font-bold text-slate-500 bg-slate-100 rounded-xl">
                                    Unlocked
                                  </span>
                                ) : (
                                  <span className="w-full block text-center py-2 text-xs font-semibold text-slate-400 bg-slate-50 rounded-xl">
                                    {(tier.minPoints - currentPoints).toLocaleString()} pts needed
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4. How to Earn Points Guide */}
                    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-xs">
                      <h3 className="text-lg font-extrabold text-slate-900 mb-1">
                        How to Earn Loyalty Points
                      </h3>
                      <p className="text-xs text-slate-500 mb-6">
                        Every reservation on AnaCom earns you tier points automatically.
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                          <div className="w-9 h-9 rounded-xl bg-blue-100 text-[#2563eb] flex items-center justify-center font-black text-sm mb-3">
                            1
                          </div>
                          <h4 className="text-sm font-bold text-slate-900">Book & Stay</h4>
                          <p className="text-xs text-slate-500 mt-1">
                            Earn 10 points for every ₱100 spent on confirmed room reservations.
                          </p>
                        </div>

                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-black text-sm mb-3">
                            2
                          </div>
                          <h4 className="text-sm font-bold text-slate-900">Review Properties</h4>
                          <p className="text-xs text-slate-500 mt-1">
                            Receive 50 bonus points every time you submit an authentic stay review.
                          </p>
                        </div>

                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black text-sm mb-3">
                            3
                          </div>
                          <h4 className="text-sm font-bold text-slate-900">Tier Multipliers</h4>
                          <p className="text-xs text-slate-500 mt-1">
                            Higher tiers earn up to 2.0x bonus points on every reservation.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* 6. Points Activity History Ledger */}
                    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-xs">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h3 className="text-lg font-extrabold text-slate-900">Points Activity Ledger</h3>
                          <p className="text-xs text-slate-500">Record of your earned and redeemed loyalty points.</p>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider font-extrabold text-[10px]">
                              <th className="pb-3 px-3">Transaction</th>
                              <th className="pb-3 px-3">Type</th>
                              <th className="pb-3 px-3">Date</th>
                              <th className="pb-3 px-3 text-right">Points</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {activityLedger.map((item) => (
                              <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="py-3 px-3 font-semibold text-slate-800">
                                  {item.desc}
                                </td>
                                <td className="py-3 px-3 text-slate-500 font-medium">
                                  {item.type}
                                </td>
                                <td className="py-3 px-3 text-slate-400 font-medium">
                                  {item.date}
                                </td>
                                <td className={`py-3 px-3 text-right font-black ${item.isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
                                  {item.points}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ──────────────────────────────────────────────────
                  ROUTE: /guest/feedback (During-Stay Feedback)
              ────────────────────────────────────────────────── */}
              {activeTab === 'complaints' && (
                <div className="space-y-6 max-w-4xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-[#2563eb] font-bold text-[10px] sm:text-xs uppercase tracking-widest">Instant Guest Assistance</span>
                      <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5 sm:mt-1">During-Stay Feedback</h2>
                      <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                        Report in-house issues via room QR code or portal. Auto-triaged with local BERT NLP sentiment categorization.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        to="/feedback/status"
                        className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-5 sm:px-6 py-2.5 sm:py-3 rounded-full font-bold text-xs sm:text-sm shadow-2xs transition-all no-underline"
                      >
                        <Clock className="w-4 h-4 text-slate-500" />
                        <span>Track Status</span>
                      </Link>
                      <Link
                        to="/feedback/access"
                        className="inline-flex items-center justify-center gap-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-6 sm:px-7 py-2.5 sm:py-3 rounded-full font-bold text-xs sm:text-sm shadow-md transition-all no-underline w-full sm:w-fit"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Submit Feedback</span>
                      </Link>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                    <div className="bg-white/70 backdrop-blur-xl p-5 sm:p-6 rounded-2xl border border-white/60 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-cyan-50 flex items-center justify-center text-[#2563eb] mb-3 sm:mb-4">
                        <Zap className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm sm:text-base mb-1">BERT Categorization</h4>
                      <p className="text-slate-500 text-xs leading-relaxed">
                        Classifies feedback into Cleanliness, Wi-Fi, Maintenance, Service, or Noise in milliseconds.
                      </p>
                    </div>

                    <div className="bg-white/70 backdrop-blur-xl p-5 sm:p-6 rounded-2xl border border-white/60 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500 mb-3 sm:mb-4">
                        <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm sm:text-base mb-1">18-Min SLA</h4>
                      <p className="text-slate-500 text-xs leading-relaxed">
                        Hotel staff receives urgent notifications and dispatches solutions directly to your suite.
                      </p>
                    </div>

                    <div className="bg-white/70 backdrop-blur-xl p-5 sm:p-6 rounded-2xl border border-white/60 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-500 mb-3 sm:mb-4">
                        <HeartHandshake className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm sm:text-base mb-1">100% Guaranteed Hold</h4>
                      <p className="text-slate-500 text-xs leading-relaxed">
                        Every issue is recorded in the property audit log and followed up by the front desk team.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ──────────────────────────────────────────────────
                  ROUTE: /guest/profile (Guest Account & Profile Settings)
              ────────────────────────────────────────────────── */}
              {activeTab === 'profile' && (() => {
                const currentPoints = loyaltyData?.points ?? 0;
                const currentTierName = loyaltyData?.tierName || 'Bronze';
                const sortedTiers = [...loyaltyTiers].sort((a, b) => a.minPoints - b.minPoints);
                const currentTierObj = sortedTiers.find(t => t.tierName.toLowerCase() === currentTierName.toLowerCase()) || {
                  tierName: currentTierName,
                  minPoints: 0,
                  discountPercent: loyaltyData?.discountPercent ?? 0
                };
                const currentDiscount = loyaltyData?.discountPercent ?? currentTierObj?.discountPercent ?? 0;
                const nextTierObj = sortedTiers.find(t => t.minPoints > currentPoints);
                const pointsToNext = nextTierObj ? nextTierObj.minPoints - currentPoints : 0;
                const prevMin = currentTierObj.minPoints || 0;
                const nextMin = nextTierObj ? nextTierObj.minPoints : currentPoints;
                const progressPct = nextTierObj && nextMin > prevMin
                  ? Math.min(100, Math.max(8, Math.round(((currentPoints - prevMin) / (nextMin - prevMin)) * 100)))
                  : 100;

                return (
                  <div className="w-full max-w-7xl mx-auto space-y-8 animate-fade-in">
                    {/* Top Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-100">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[#2563eb] font-bold text-[10px] sm:text-xs uppercase tracking-widest">
                            Guest Profile
                          </span>
                          <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                          <span className="text-slate-400 font-semibold text-xs">Account Settings</span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                          Account & Profile Settings
                        </h2>
                        <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                          Upload your profile photo, specify your gender, birthday, and address, or change your account password.
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 bg-white/80 backdrop-blur-xl border border-slate-200/80 px-4 py-2 rounded-2xl shadow-xs self-start sm:self-auto">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                        <span className="text-xs font-bold text-slate-700">Account Active</span>
                        <span className="text-slate-300">|</span>
                        <span className="text-xs font-black text-[#2563eb]">{currentTierName} Member</span>
                      </div>
                    </div>

                    {/* Notification Feedback Banners */}
                    {profileSuccessMsg && (
                      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2.5 animate-fade-in-up">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{profileSuccessMsg}</span>
                      </div>
                    )}
                    {profileErrorMsg && (
                      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2.5 animate-fade-in-up">
                        <X className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{profileErrorMsg}</span>
                      </div>
                    )}

                    {/* Hidden File Input for Avatar Upload */}
                    <input
                      type="file"
                      ref={profileFileInputRef}
                      onChange={handleAvatarFileChange}
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      className="hidden"
                    />

                    {/* Main Two-Column Layout utilizing Negative Space */}
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                      {/* Left / Main Column (Forms): 7 of 12 cols on desktop */}
                      <div className="xl:col-span-7 2xl:col-span-8 space-y-6">

                        {/* 1. Profile Picture Card */}
                        <div className="bg-white/80 backdrop-blur-xl p-5 sm:p-6 rounded-2xl sm:rounded-[24px] border border-white/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                          <div className="flex items-center gap-4">
                            <div className="relative group shrink-0">
                              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[#2563eb] to-indigo-700 text-white flex items-center justify-center font-extrabold text-2xl sm:text-3xl shadow-md border-2 border-white overflow-hidden relative">
                                {profileAvatarUrl ? (
                                  <img src={profileAvatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                                ) : (
                                  <span>{profileForm.fullName?.charAt(0)?.toUpperCase() || user.fullName?.charAt(0)?.toUpperCase() || 'G'}</span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => profileFileInputRef.current?.click()}
                                  disabled={isUploadingAvatar}
                                  className="absolute inset-0 bg-slate-900/60 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer backdrop-blur-[2px]"
                                  title="Click to upload picture"
                                >
                                  {isUploadingAvatar ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                  ) : (
                                    <>
                                      <Camera className="w-4 h-4 mb-0.5" />
                                      <span className="text-[10px] font-bold">Change</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-900">
                                  Profile Picture
                                </h3>
                              </div>
                              <p className="text-slate-500 text-xs mt-0.5">
                                {profileAvatarUrl ? 'Custom photo active on your AnaCom profile' : 'PNG, JPG, or WEBP up to 10MB'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
                            <button
                              type="button"
                              onClick={() => profileFileInputRef.current?.click()}
                              disabled={isUploadingAvatar}
                              className="inline-flex items-center gap-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
                            >
                              {isUploadingAvatar ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                              <span>{isUploadingAvatar ? 'Uploading...' : 'Upload Photo'}</span>
                            </button>

                            {profileAvatarUrl && (
                              <button
                                type="button"
                                onClick={handleRemoveAvatar}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* 2. Personal Information & Password Form */}
                        <form onSubmit={handleSaveProfile} className="space-y-6">
                          <div className="bg-white/80 backdrop-blur-xl p-5 sm:p-7 rounded-2xl sm:rounded-[24px] border border-white/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-5">
                            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                              <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                <User className="w-4 h-4 text-[#2563eb]" />
                                <span>Personal Details</span>
                              </h3>
                              <span className="text-[11px] font-semibold text-slate-400">
                                Guest Information
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {/* Full Name */}
                              <div>
                                <div className="flex items-center justify-between mb-1.5">
                                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                    Full Name
                                  </label>
                                </div>
                                <input
                                  type="text"
                                  placeholder="e.g. Daniel Kent Pelpinosas"
                                  value={profileForm.fullName}
                                  onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                                  className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all"
                                />
                              </div>

                              {/* Gender */}
                              <div>
                                <div className="flex items-center justify-between mb-1.5">
                                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                    Gender
                                  </label>
                                </div>
                                <select
                                  value={profileForm.gender}
                                  onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                                  className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all cursor-pointer"
                                >
                                  <option value="">Not Specified</option>
                                  <option value="Male">Male</option>
                                  <option value="Female">Female</option>
                                  <option value="Non-Binary">Non-Binary</option>
                                  <option value="Prefer not to say">Prefer not to say</option>
                                  <option value="Other">Other</option>
                                </select>
                              </div>

                              {/* Birthday / Date of Birth */}
                              <div>
                                <div className="flex items-center justify-between mb-1.5">
                                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                    Birthday / Date of Birth
                                  </label>
                                </div>
                                <input
                                  type="date"
                                  value={profileForm.dateOfBirth}
                                  onChange={(e) => setProfileForm({ ...profileForm, dateOfBirth: e.target.value })}
                                  className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all cursor-pointer"
                                />
                              </div>

                              {/* Contact Phone */}
                              <div>
                                <div className="flex items-center justify-between mb-1.5">
                                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                    Contact Phone
                                  </label>
                                </div>
                                <input
                                  type="tel"
                                  placeholder="+63 917 123 4567"
                                  value={profileForm.phone}
                                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                                  className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all"
                                />
                              </div>

                              {/* Residential Address */}
                              <div className="sm:col-span-2">
                                <div className="flex items-center justify-between mb-1.5">
                                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                    Residential Address
                                  </label>
                                </div>
                                <input
                                  type="text"
                                  placeholder="e.g. 123 Palm St, Davao City, Philippines"
                                  value={profileForm.address}
                                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                                  className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all"
                                />
                              </div>

                              {/* Registered Email */}
                              <div className="sm:col-span-2">
                                <div className="flex items-center justify-between mb-1.5">
                                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                    Registered Email Address
                                  </label>
                                  <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                                    <Check className="w-3 h-3 text-emerald-500" />
                                    <span>Verified Account ID</span>
                                  </span>
                                </div>
                                <input
                                  type="email"
                                  disabled
                                  value={user.email}
                                  className="w-full bg-slate-100 text-slate-500 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-not-allowed"
                                />
                              </div>
                            </div>
                          </div>

                          {/* 3. Change Login Password Section */}
                          <div className="bg-white/80 backdrop-blur-xl p-5 sm:p-7 rounded-2xl sm:rounded-[24px] border border-white/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
                            <div>
                              <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                <Key className="w-4 h-4 text-[#2563eb]" />
                                <span>Change Login Password</span>
                              </h3>
                              <p className="text-slate-400 text-xs mt-0.5">
                                Leave these fields blank if you do not want to change your password.
                              </p>
                            </div>

                            <div className="space-y-3 pt-1">
                              {/* Current Password */}
                              <div>
                                <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                                  Current Password
                                </label>
                                <div className="relative">
                                  <input
                                    type={showCurrentPass ? 'text' : 'password'}
                                    placeholder="Enter current password if changing"
                                    value={profilePassword.currentPassword}
                                    onChange={(e) => setProfilePassword({ ...profilePassword, currentPassword: e.target.value })}
                                    className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl pl-3.5 pr-10 py-2 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                  >
                                    {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {/* New Password */}
                                <div>
                                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                                    New Password
                                  </label>
                                  <div className="relative">
                                    <input
                                      type={showNewPass ? 'text' : 'password'}
                                      placeholder="Min. 6 characters"
                                      value={profilePassword.newPassword}
                                      onChange={(e) => setProfilePassword({ ...profilePassword, newPassword: e.target.value })}
                                      className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl pl-3.5 pr-10 py-2 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowNewPass(!showNewPass)}
                                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                      {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                  </div>
                                </div>

                                {/* Confirm New Password */}
                                <div>
                                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                                    Confirm New Password
                                  </label>
                                  <div className="relative">
                                    <input
                                      type={showConfirmPass ? 'text' : 'password'}
                                      placeholder="Re-type new password"
                                      value={profilePassword.confirmPassword}
                                      onChange={(e) => setProfilePassword({ ...profilePassword, confirmPassword: e.target.value })}
                                      className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl pl-3.5 pr-10 py-2 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowConfirmPass(!showConfirmPass)}
                                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                      {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Submit Changes Button */}
                          <div className="flex items-center justify-end pt-2">
                            <button
                              type="submit"
                              disabled={isSavingProfile}
                              className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-7 py-3 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 cursor-pointer flex items-center gap-2"
                            >
                              {isSavingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                              <span>{isSavingProfile ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                            </button>
                          </div>
                        </form>
                      </div>

                      {/* Right Column: Negative Space Fillers (Sticky Intelligence & Quick Insights) */}
                      <div className="xl:col-span-5 2xl:col-span-4 space-y-6">

                        {/* 1. VIP Loyalty & Rewards Tier Card */}
                        <div className="bg-white/85 backdrop-blur-xl p-6 rounded-2xl sm:rounded-[24px] border border-white/80 shadow-[0_4px_25px_rgba(0,0,0,0.03)] relative overflow-hidden">
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563eb] to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
                                <Award className="w-6 h-6" />
                              </div>
                              <div>
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2563eb]">AnaCom VIP Club</span>
                                <h3 className="font-['Inter',sans-serif] text-base font-black text-slate-900 flex items-center gap-1.5">
                                  <span>{currentTierName} Tier</span>
                                  <Crown className="w-4 h-4 text-amber-500" />
                                </h3>
                              </div>
                            </div>
                            <span className="px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-[#2563eb] border border-blue-100 shadow-2xs">
                              {currentPoints.toLocaleString()} pts
                            </span>
                          </div>

                          {/* Progress to next tier */}
                          <div className="space-y-2 mb-4 bg-slate-50/70 p-3.5 rounded-xl border border-slate-100">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-600">
                                {nextTierObj ? `Progress to ${nextTierObj.tierName}` : 'Top VIP Tier Reached'}
                              </span>
                              <span className="font-extrabold text-[#2563eb]">
                                {nextTierObj ? `${pointsToNext} pts needed` : 'VIP Elite'}
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-200/70 rounded-full overflow-hidden p-0.5">
                              <div
                                className="h-full bg-gradient-to-r from-[#2563eb] to-indigo-600 rounded-full transition-all duration-500"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>

                          {/* Tier Perks & Discount */}
                          <div className="grid grid-cols-2 gap-2.5 mb-4 text-xs">
                            <div className="p-3 rounded-xl bg-white border border-slate-100 shadow-2xs">
                              <div className="text-[10px] font-bold text-slate-400 uppercase">Room Discount</div>
                              <div className="text-sm font-black text-emerald-600 mt-0.5">
                                {currentDiscount > 0 ? `${currentDiscount}% Off` : 'Standard Rate'}
                              </div>
                            </div>
                            <div className="p-3 rounded-xl bg-white border border-slate-100 shadow-2xs">
                              <div className="text-[10px] font-bold text-slate-400 uppercase">Perks Active</div>
                              <div className="text-sm font-black text-slate-800 mt-0.5">
                                Priority Check-in
                              </div>
                            </div>
                          </div>

                          <Link
                            to="/guest/loyalty"
                            className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#2563eb]/10 hover:bg-[#2563eb]/20 text-[#2563eb] text-xs font-bold transition-colors no-underline"
                          >
                            <span>Explore Full Rewards & Benefits</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>

                        {/* 2. Guest Stays & Activity Quick Card */}
                        <div className="bg-white/85 backdrop-blur-xl p-6 rounded-2xl sm:rounded-[24px] border border-white/80 shadow-[0_4px_25px_rgba(0,0,0,0.03)]">
                          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                              <ClipboardList className="w-4 h-4 text-[#2563eb]" />
                              <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-900">
                                Stays & Reservations
                              </h3>
                            </div>
                            <span className="text-[11px] font-extrabold text-slate-500">
                              {bookings.length} Total
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2.5 mb-4 text-center">
                            <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100">
                              <div className="text-lg font-black text-slate-900">{bookings.length}</div>
                              <div className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">Total Stays</div>
                            </div>
                            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                              <div className="text-lg font-black text-emerald-700">{confirmedCount}</div>
                              <div className="text-[10px] font-bold text-emerald-600 uppercase mt-0.5">Confirmed</div>
                            </div>
                            <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-100">
                              <div className="text-lg font-black text-amber-700">{pendingCount}</div>
                              <div className="text-[10px] font-bold text-amber-600 uppercase mt-0.5">Pending</div>
                            </div>
                          </div>

                          <Link
                            to="/guest/bookings"
                            className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 text-xs font-bold text-slate-700 hover:text-[#2563eb] transition-all no-underline group"
                          >
                            <span>Manage Bookings & View Vouchers</span>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                          </Link>
                        </div>

                        {/* 3. During-Stay Instant Concierge Card */}
                        <div className="bg-gradient-to-br from-blue-50/80 to-indigo-50/80 border border-blue-100/90 rounded-2xl sm:rounded-[24px] p-5 space-y-3">
                          <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-[#2563eb]" />
                            <span className="font-['Inter',sans-serif] text-xs font-black text-blue-900">
                              Need Help During Your Stay?
                            </span>
                          </div>
                          <p className="font-['Inter',sans-serif] text-xs text-blue-800/90 leading-relaxed font-medium">
                            Experience any room issues or special requests? AnaCom provides an 18-minute front desk dispatch SLA for in-house guests.
                          </p>
                          <Link
                            to="/guest/complaints"
                            className="inline-flex items-center gap-1.5 text-xs font-black text-[#2563eb] hover:text-[#1d4ed8] transition-colors no-underline"
                          >
                            <span>Submit Room Feedback & Dispatch</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>

                      </div>
                    </div>
                  </div>
                );
              })()}
            </>
          )}

        </div>
      </main>

      {/* ──────────────────────────────────────────────────────────
          RESPONSIVE BOOKING MODAL (Works on cellphones and PC)
      ────────────────────────────────────────────────────────── */}
      {bookingModalOpen && selectedHotel && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white/80 backdrop-blur-2xl rounded-2xl sm:rounded-[28px] border border-white/60 shadow-[0_20px_60px_rgba(0,0,0,0.1)] max-w-lg w-full overflow-hidden flex flex-col my-auto max-h-[92vh] animate-fade-in-up">

            {/* Header */}
            <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-2">
                <span className="text-[#2563eb] font-bold text-[10px] sm:text-xs uppercase tracking-widest">
                  Step {bookingStep} of 4
                </span>
                <h3 className="text-base sm:text-xl font-bold text-slate-900 mt-0.5 truncate">
                  Book {selectedHotel.hotelName}
                </h3>
              </div>
              <button
                onClick={() => setBookingModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 shrink-0"
              >
                &times;
              </button>
            </div>

            {/* Content */}
            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">

              {/* Step 1: Select Room */}
              {bookingStep === 1 && (
                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Available Suites</span>
                  {roomTypes.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No room types registered under this property.
                    </div>
                  ) : (
                    roomTypes.map((rt) => (
                      <div
                        key={rt.roomTypeId}
                        onClick={() => setSelectedRoom(rt)}
                        className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-2 ${selectedRoom?.roomTypeId === rt.roomTypeId
                          ? 'border-[#2563eb] bg-cyan-50/50 shadow-xs'
                          : 'border-slate-100 hover:border-slate-200'
                          }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-xs sm:text-sm truncate">{rt.typeName}</p>
                          <p className="text-xs text-slate-500 mt-0.5">Capacity: {rt.capacity} Guests</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-base sm:text-lg font-extrabold text-[#2563eb]">₱{Number(rt.pricePerNight || 0).toLocaleString()}</p>
                          <span className="text-[10px] text-slate-400">/night</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Step 2: Dates & Guests */}
              {bookingStep === 2 && selectedRoom && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">Check-in</label>
                      <input
                        type="date"
                        value={bookingForm.checkIn}
                        onChange={(e) => setBookingForm({ ...bookingForm, checkIn: e.target.value })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">Check-out</label>
                      <input
                        type="date"
                        value={bookingForm.checkOut}
                        onChange={(e) => setBookingForm({ ...bookingForm, checkOut: e.target.value })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">Adults</label>
                      <input
                        type="number"
                        min="1"
                        value={bookingForm.adults}
                        onChange={(e) => setBookingForm({ ...bookingForm, adults: parseInt(e.target.value) || 1 })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">Children</label>
                      <input
                        type="number"
                        min="0"
                        value={bookingForm.children}
                        onChange={(e) => setBookingForm({ ...bookingForm, children: parseInt(e.target.value) || 0 })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: Payment */}
              {bookingStep === 3 && (
                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Select Payment Method</span>
                  {['GCash', 'Cash upon Arrival', 'Credit Card', 'Bank Transfer'].map((m) => (
                    <label
                      key={m}
                      className={`flex items-center gap-3 p-3 sm:p-3.5 rounded-xl sm:rounded-2xl border-2 transition-all cursor-pointer ${paymentMethod === m ? 'border-[#2563eb] bg-cyan-50/50' : 'border-slate-100 hover:border-slate-200'
                        }`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        checked={paymentMethod === m}
                        onChange={() => setPaymentMethod(m)}
                        className="text-[#2563eb]"
                      />
                      <span className="font-bold text-slate-800 text-xs">{m}</span>
                    </label>
                  ))}
                </div>
              )}

              {/* Step 4: Confirmed */}
              {bookingStep === 4 && createdBooking && (
                <div className="text-center py-6 space-y-2">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8" />
                  </div>
                  <h4 className="text-lg sm:text-xl font-extrabold text-slate-900">Reservation Confirmed!</h4>
                  <p className="text-xs text-slate-500">Booking reference #{createdBooking.bookingId} has been filed.</p>
                </div>
              )}

              {bookingError && (
                <p className="text-xs text-red-600 text-center font-bold">{bookingError}</p>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="p-4 sm:p-5 bg-white/50 border-t border-white/60 flex items-center justify-between shrink-0">
              {bookingStep > 1 && bookingStep < 4 ? (
                <button
                  onClick={() => setBookingStep(bookingStep - 1)}
                  className="px-4 sm:px-5 py-2 rounded-full text-xs font-bold text-slate-600 hover:text-slate-900"
                >
                  Back
                </button>
              ) : <div />}

              {bookingStep === 1 && (
                <button
                  disabled={!selectedRoom}
                  onClick={() => setBookingStep(2)}
                  className="bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-white px-5 sm:px-7 py-2.5 rounded-full font-bold text-xs shadow-md transition-all ml-auto"
                >
                  Continue
                </button>
              )}

              {bookingStep === 2 && (
                <button
                  onClick={() => setBookingStep(3)}
                  className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 sm:px-7 py-2.5 rounded-full font-bold text-xs shadow-md transition-all ml-auto"
                >
                  Proceed to Payment
                </button>
              )}

              {bookingStep === 3 && (
                <button
                  disabled={submitting}
                  onClick={handleCreateBooking}
                  className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white px-5 sm:px-7 py-2.5 rounded-full font-bold text-xs shadow-md transition-all flex items-center gap-2 ml-auto"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm & Pay</span>
                </button>
              )}

              {bookingStep === 4 && (
                <button
                  onClick={() => {
                    setBookingModalOpen(false);
                    navigate('/guest/bookings');
                  }}
                  className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-6 sm:px-7 py-2.5 rounded-full font-bold text-xs shadow-md mx-auto"
                >
                  View in My Bookings
                </button>
              )}
            </div>

          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          SIGN OUT CONFIRMATION MODAL
      ────────────────────────────────────────────────────────── */}
      {logoutModalOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
          onClick={() => setLogoutModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-slate-100 text-center relative animate-fade-in"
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
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          BOOKING & TRANSACTION DETAILS MODAL
      ────────────────────────────────────────────────────────── */}
      {selectedBookingDetails && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in"
          onClick={() => setSelectedBookingDetails(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-100 relative my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563eb] flex items-center justify-center">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                    Reservation & Payment Details
                  </h3>
                  <p className="text-xs text-slate-400">Ref: #BK-{selectedBookingDetails.bookingId || selectedBookingDetails.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBookingDetails(null)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-5 space-y-4 text-xs font-['Inter',sans-serif]">
              {/* Hotel & Room Info */}
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-slate-400">Property & Room</span>
                    <h4 className="font-extrabold text-slate-900 text-sm">{selectedBookingDetails.hotelName || 'AnaCom Property'}</h4>
                    <p className="text-slate-500 text-[11px] mt-0.5">
                      {selectedBookingDetails.roomTypeName || 'Room Category'} &bull; {selectedBookingDetails.roomNumber ? `Room No. ${selectedBookingDetails.roomNumber}` : 'Room Assigned on Arrival'}
                      {selectedBookingDetails.floorNumber ? ` (Floor ${selectedBookingDetails.floorNumber})` : ''}
                    </p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    selectedBookingDetails.status === 'Confirmed' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                    selectedBookingDetails.status === 'CheckedIn' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                    selectedBookingDetails.status === 'Cancelled' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                    'bg-amber-50 text-amber-600 border-amber-100'
                  }`}>
                    {selectedBookingDetails.status || 'Confirmed'}
                  </span>
                </div>
              </div>

              {/* Guest & Schedule Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400">Registered Guest</span>
                  <p className="font-bold text-slate-900">{selectedBookingDetails.guestName || user?.fullName || user?.name || 'Guest User'}</p>
                  <p className="text-slate-500 text-[11px]">{selectedBookingDetails.guestEmail || user?.email || '—'}</p>
                  <p className="text-slate-500 text-[11px]">{selectedBookingDetails.guestPhone || user?.phone || '—'}</p>
                </div>

                <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400">Stay Dates & Party</span>
                  <p className="font-bold text-slate-900">{selectedBookingDetails.checkInDate} &rarr; {selectedBookingDetails.checkOutDate}</p>
                  <p className="text-slate-500 text-[11px]">
                    {Math.max(1, (selectedBookingDetails.checkOutDate && selectedBookingDetails.checkInDate ? (new Date(selectedBookingDetails.checkOutDate) - new Date(selectedBookingDetails.checkInDate)) / (1000 * 60 * 60 * 24) : 1))} Night(s) &bull; {selectedBookingDetails.adults || 1} Adult(s) {selectedBookingDetails.children > 0 ? `, ${selectedBookingDetails.children} Child(ren)` : ''}
                  </p>
                  <p className="text-[10px] text-slate-400">Booked on: {selectedBookingDetails.bookingDate ? new Date(selectedBookingDetails.bookingDate).toLocaleDateString() : 'Recent'}</p>
                </div>
              </div>

              {/* Financial & Transaction Breakdown */}
              <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-2.5">
                <span className="text-[10px] font-extrabold uppercase text-slate-400">Payment Breakdown</span>
                <div className="flex justify-between text-slate-600">
                  <span>Payment Method</span>
                  <span className="font-bold text-slate-900">{selectedBookingDetails.paymentMethod || 'Cash upon Arrival / Front Desk'}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Payment Status</span>
                  <span className="font-bold text-slate-800">{selectedBookingDetails.paymentStatus || (selectedBookingDetails.paymentMethod === 'Cash' ? 'Pending' : 'Completed')}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Base Stay Amount</span>
                  <span className="font-medium text-slate-800">
                    ₱{((Number(selectedBookingDetails.totalAmount || (selectedBookingDetails.pricePerNight ? selectedBookingDetails.pricePerNight * Math.max(1, (new Date(selectedBookingDetails.checkOutDate) - new Date(selectedBookingDetails.checkInDate)) / (1000 * 60 * 60 * 24)) : 2500))) * 0.88).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>VAT (12% Government Tax)</span>
                  <span className="font-medium text-slate-800">
                    ₱{((Number(selectedBookingDetails.totalAmount || (selectedBookingDetails.pricePerNight ? selectedBookingDetails.pricePerNight * Math.max(1, (new Date(selectedBookingDetails.checkOutDate) - new Date(selectedBookingDetails.checkInDate)) / (1000 * 60 * 60 * 24)) : 2500))) * 0.12).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                  <span className="font-bold text-slate-900 text-xs">Total Transaction Amount</span>
                  <span className="font-black text-[#2563eb] text-base">
                    ₱{Number(selectedBookingDetails.totalAmount || (selectedBookingDetails.pricePerNight ? selectedBookingDetails.pricePerNight * Math.max(1, (new Date(selectedBookingDetails.checkOutDate) - new Date(selectedBookingDetails.checkInDate)) / (1000 * 60 * 60 * 24)) : 2500)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={() => {
                  const b = selectedBookingDetails;
                  setSelectedBookingDetails(null);
                  setSelectedVoucher(b);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-xl font-bold text-xs shadow-md shadow-blue-500/20 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Official Voucher
              </button>
              <button
                type="button"
                onClick={() => setSelectedBookingDetails(null)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          OFFICIAL CHECK-IN VOUCHER MODAL
      ────────────────────────────────────────────────────────── */}
      {selectedVoucher && (
        <BookingVoucherModal
          booking={selectedVoucher}
          hotel={hotels.find(h => h.hotelId === selectedVoucher.hotelId)}
          user={user}
          loyaltyData={loyaltyData}
          onClose={() => setSelectedVoucher(null)}
          showPrint={true}
        />
      )}

    </div>
  );
}
