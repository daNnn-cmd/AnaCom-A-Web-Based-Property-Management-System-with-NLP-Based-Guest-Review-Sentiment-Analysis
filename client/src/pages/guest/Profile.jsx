import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../utils/authContext';
import {
  User, Mail, Phone, Lock, ShieldCheck, Star, Award, CreditCard,
  Sparkles, Check, Edit2, Calendar, MapPin, Globe, Bell, Heart,
  Gift, ExternalLink, CheckCircle2, AlertCircle, Copy, LogOut,
  ChevronRight, Sliders, Smartphone, Laptop, RefreshCw, Zap,
  Building, Bed, ArrowRight, ShieldAlert, Key, CheckSquare,
  Camera, UploadCloud, Trash2, Eye, EyeOff, Loader2, Sparkle
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { uploadProfilePicture, updateUserProfile, fetchUserProfile } from '../../api/anacomApi';

export function Profile() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('personal');
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  // Profile Picture state
  const [profilePictureUrl, setProfilePictureUrl] = useState('');
  const [isUploadingPicture, setIsUploadingPicture] = useState(false);

  // Saving & Password Visibility states
  const [isSaving, setIsSaving] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Editable personal info state (All optional)
  const [formData, setFormData] = useState({
    fullName: '',
    displayName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    gender: '',
    address: '',
    emergencyContact: '',
  });

  // Password update form (Optional)
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  // Travel preferences state
  const [preferences, setPreferences] = useState({
    bedType: 'King Bed',
    roomFloor: 'High Floor (Panoramic View)',
    roomLocation: 'Quiet Corner',
    pillowType: 'Hypoallergenic Memory Foam',
    roomTemp: '20°C (Crisp & Cool)',
    dietary: 'No Restrictions',
    currency: 'PHP (₱)',
  });

  // Loyalty points state for redemption demo
  const [loyaltyPoints, setLoyaltyPoints] = useState(2450);
  const [redeemedVouchers, setRedeemedVouchers] = useState([]);

  // Two-Factor Auth toggle
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);

  // Saved Cards state
  const [savedCards, setSavedCards] = useState([
    { id: 'card-1', brand: 'Visa', number: '•••• •••• •••• 4242', exp: '08/28', holder: 'GUEST MEMBER', isDefault: true, color: 'from-slate-900 via-blue-950 to-slate-900' },
    { id: 'card-2', brand: 'Mastercard', number: '•••• •••• •••• 8891', exp: '11/27', holder: 'GUEST MEMBER', isDefault: false, color: 'from-slate-800 via-slate-900 to-indigo-950' },
  ]);

  useEffect(() => {
    if (user) {
      const name = user.fullName || user.name || 'Member';
      setFormData(prev => ({
        ...prev,
        fullName: name,
        displayName: name.split(' ')[0] || name,
        email: user.email || '',
        phone: user.phone || '',
        gender: user.gender || '',
        dateOfBirth: user.dateOfBirth ? String(user.dateOfBirth).substring(0, 10) : '',
        address: user.address || '',
      }));
      if (user.profilePictureUrl) {
        setProfilePictureUrl(user.profilePictureUrl);
      }
      if (user.loyaltyPoints) {
        setLoyaltyPoints(user.loyaltyPoints);
      }
    }
  }, [user]);

  // Sync profile details on mount from database
  useEffect(() => {
    if (user?.userId) {
      fetchUserProfile(user.userId)
        .then(profile => {
          if (profile) {
            setFormData(prev => ({
              ...prev,
              fullName: profile.fullName || prev.fullName,
              displayName: (profile.fullName || prev.fullName).split(' ')[0],
              email: profile.email || prev.email,
              phone: profile.phone || prev.phone,
              gender: profile.gender || prev.gender,
              dateOfBirth: profile.dateOfBirth ? String(profile.dateOfBirth).substring(0, 10) : prev.dateOfBirth,
              address: profile.address || prev.address,
            }));
            if (profile.profilePictureUrl) {
              setProfilePictureUrl(profile.profilePictureUrl);
            }
            if (updateUser) {
              updateUser(profile);
            }
          }
        })
        .catch(() => {});
    }
  }, [user?.userId]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  const handleCopyMemberId = () => {
    const memberId = user?.userId ? `ANA-${String(user.userId).padStart(5, '0')}` : 'ANA-10428';
    navigator.clipboard.writeText(memberId);
    setCopiedId(true);
    showToast(`Member ID ${memberId} copied to clipboard!`);
    setTimeout(() => setCopiedId(false), 2000);
  };

  // Upload image handler
  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast('Image size exceeds 10MB limit.');
      return;
    }

    setIsUploadingPicture(true);
    try {
      const result = await uploadProfilePicture(file);
      if (result?.url) {
        setProfilePictureUrl(result.url);
        if (user?.userId) {
          const updated = await updateUserProfile(user.userId, { profilePictureUrl: result.url });
          if (updateUser) updateUser(updated);
        }
        showToast('Profile photo updated successfully!');
      }
    } catch (err) {
      showToast(err.message || 'Failed to upload photo.');
    } finally {
      setIsUploadingPicture(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Remove photo handler
  const handleRemovePicture = async () => {
    setProfilePictureUrl('');
    if (user?.userId) {
      try {
        const updated = await updateUserProfile(user.userId, { profilePictureUrl: '' });
        if (updateUser) updateUser(updated);
        showToast('Profile photo removed.');
      } catch (err) {
        showToast(err.message || 'Failed to remove photo.');
      }
    }
  };

  // Save personal info & optional password change
  const handleSavePersonal = async (e) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        fullName: formData.fullName || null,
        gender: formData.gender || null,
        dateOfBirth: formData.dateOfBirth ? formData.dateOfBirth : null,
        address: formData.address || null,
        phone: formData.phone || null,
        profilePictureUrl: profilePictureUrl || null,
      };

      // Optional password update check
      if (passwordData.newPassword) {
        if (passwordData.newPassword !== passwordData.confirmPassword) {
          showToast('New passwords do not match!');
          setIsSaving(false);
          return;
        }
        if (passwordData.newPassword.length < 6) {
          showToast('Password must be at least 6 characters.');
          setIsSaving(false);
          return;
        }
        payload.currentPassword = passwordData.currentPassword;
        payload.newPassword = passwordData.newPassword;
      }

      if (user?.userId) {
        const updated = await updateUserProfile(user.userId, payload);
        if (updateUser) {
          updateUser(updated);
        }
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        showToast(passwordData.newPassword ? 'Profile and password updated successfully!' : 'Profile updated successfully!');
      } else {
        if (updateUser) {
          updateUser(payload);
        }
        showToast('Profile updated successfully!');
      }
      setIsEditingPersonal(false);
    } catch (err) {
      showToast(err.message || 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      showToast('New passwords do not match!');
      return;
    }
    if (passwordData.newPassword.length < 6) {
      showToast('Password must be at least 6 characters long.');
      return;
    }
    setIsSaving(true);
    try {
      if (user?.userId) {
        await updateUserProfile(user.userId, {
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword
        });
      }
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Account password updated successfully!');
    } catch (err) {
      showToast(err.message || 'Failed to update password.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePreferences = () => {
    showToast('Hospitality and stay preferences saved!');
  };

  const handleRedeemVoucher = (voucher) => {
    if (loyaltyPoints < voucher.pointsCost) {
      showToast('Insufficient points to redeem this voucher.');
      return;
    }
    setLoyaltyPoints(prev => prev - voucher.pointsCost);
    setRedeemedVouchers(prev => [...prev, voucher.id]);
    showToast(`Successfully redeemed "${voucher.title}"! Code: ${voucher.code}`);
  };

  const maskEmail = (email) => {
    if (!email) return 'guest@anacom.com';
    const [name, domain] = email.split('@');
    if (!name || !domain) return email;
    if (name.length <= 3) return email;
    return `${name.substring(0, 2)}••••${name.substring(name.length - 1)}@${domain}`;
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center p-6 text-center font-['Inter',sans-serif]">
        <div className="w-16 h-16 rounded-2xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center mb-4">
          <User className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 mb-2">Member Authentication Required</h2>
        <p className="text-xs text-slate-500 max-w-sm mb-6">
          Please log into your AnaCom account to view your member credentials, rewards balance, and stay preferences.
        </p>
        <Link
          to="/login"
          className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 no-underline transition-all"
        >
          Sign In to Your Account
        </Link>
      </div>
    );
  }

  const memberId = user?.userId ? `ANA-${String(user.userId).padStart(5, '0')}` : 'ANA-10428';
  const roleName = user?.role || 'Guest';

  const navMenuItems = [
    { id: 'personal', label: 'Personal Information', icon: User, desc: 'Contact details, legal ID & bio' },
    { id: 'loyalty', label: 'Loyalty & VIP Perks', icon: Award, desc: 'Points, tier status & perks', badge: `${loyaltyPoints.toLocaleString()} pts` },
    { id: 'security', label: 'Security & Sign-In', icon: ShieldCheck, desc: 'Password, 2FA & sessions' },
    { id: 'billing', label: 'Payment & Invoicing', icon: CreditCard, desc: 'Cards, VAT receipt & currency' },
  ];

  const rewardVouchers = [
    { id: 'v1', title: '₱1,000 Off Luxury Suite', desc: 'Valid on any 2-night stay at participating AnaCom resorts', pointsCost: 1000, code: 'LUX-1000-VIP' },
    { id: 'v2', title: 'Free Signature Breakfast Buffet', desc: 'Complimentary gourmet breakfast for two guests throughout stay', pointsCost: 650, code: 'BFAST-FREE-GOLD' },
    { id: 'v3', title: 'Complimentary Airport Chauffeur', desc: 'Private luxury sedan transfer to and from resort', pointsCost: 800, code: 'TRANSFER-LUX' },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] relative overflow-hidden font-['Inter',sans-serif] text-slate-800 antialiased py-8 px-4 sm:px-6 lg:px-10">
      
      {/* Ambient Glassmorphism Orbs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[15%] -left-[10%] w-[55%] h-[55%] rounded-full bg-blue-200/30 blur-[120px]"></div>
        <div className="absolute top-[60%] -right-[10%] w-[50%] h-[50%] rounded-full bg-sky-200/20 blur-[120px]"></div>
      </div>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 animate-fade-in border border-slate-700">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="max-w-[1300px] mx-auto relative z-10 space-y-6">

        {/* ═════════════════════════════════════════════════════════
            HERO MEMBER IDENTITY CARD
        ═════════════════════════════════════════════════════════ */}
        <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] relative overflow-hidden">
          {/* Subtle Background Badge Watermark */}
          <div className="absolute top-2 right-4 text-slate-100 font-black italic text-8xl opacity-40 select-none pointer-events-none hidden md:block">
            ANACOM
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            
            {/* Left: Avatar & Member Profile */}
            <div className="flex items-center gap-4 sm:gap-5">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageFileChange}
                accept="image/png, image/jpeg, image/jpg, image/webp"
                className="hidden"
              />
              <div className="relative group">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-[#2563eb] via-blue-600 to-indigo-700 text-white flex items-center justify-center font-black text-2xl sm:text-3xl shadow-lg shadow-blue-500/20 shrink-0 border-2 border-white overflow-hidden relative">
                  {profilePictureUrl ? (
                    <img src={profilePictureUrl} alt={formData.fullName || 'Member'} className="w-full h-full object-cover" />
                  ) : (
                    <span>{formData.fullName?.charAt(0)?.toUpperCase() || 'M'}</span>
                  )}
                  
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingPicture}
                    className="absolute inset-0 bg-slate-900/60 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer backdrop-blur-[2px]"
                    title="Click to change profile picture"
                  >
                    {isUploadingPicture ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <Camera className="w-5 h-5 mb-0.5" />
                        <span className="text-[10px] font-bold">Change</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center text-white shadow-sm" title="Active Verified Member">
                  <Check className="w-3.5 h-3.5" />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="font-['Inter',sans-serif] text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {formData.fullName}
                  </h1>
                  <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    Verified Member
                  </span>
                  <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-[#2563eb] bg-[#eff6ff] px-2.5 py-0.5 rounded-full border border-blue-100">
                    {roleName} Role
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium">
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {formData.email}
                  </span>
                  <span>&bull;</span>
                  <button
                    onClick={handleCopyMemberId}
                    className="flex items-center gap-1 font-mono text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                    title="Click to copy Member ID"
                  >
                    <span>{memberId}</span>
                    <Copy className="w-3 h-3 text-slate-400" />
                    {copiedId && <span className="text-emerald-600 text-[9px]">Copied!</span>}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Quick Action Buttons & Portal Shortcut */}
            <div className="flex flex-wrap items-center gap-2.5 lg:self-center">
              <Link
                to="/guest/dashboard"
                className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 no-underline flex items-center gap-1.5 cursor-pointer"
              >
                <Bed className="w-4 h-4" />
                <span>Guest Portal Dashboard</span>
              </Link>
              <Link
                to="/feedback/access"
                className="bg-slate-100 hover:bg-slate-200/80 text-slate-700 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors no-underline flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4 text-slate-500" />
                <span>Share Room Feedback</span>
              </Link>
            </div>

          </div>

          {/* KPI Metrics Strip inside Header */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-100">
            <div className="bg-slate-50/70 p-3.5 rounded-2xl border border-slate-100">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">Reward Points</span>
              <div className="flex items-baseline gap-1">
                <span className="font-['Inter',sans-serif] text-xl font-black text-slate-900">{loyaltyPoints.toLocaleString()}</span>
                <span className="text-[10px] font-bold text-[#2563eb]">pts</span>
              </div>
              <span className="text-[10px] font-medium text-emerald-600 mt-0.5 block">↗ +250 earned this stay</span>
            </div>

            <div className="bg-slate-50/70 p-3.5 rounded-2xl border border-slate-100">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">VIP Loyalty Tier</span>
              <span className="font-['Inter',sans-serif] text-base font-black text-slate-900 block truncate">Platinum Luxury</span>
              <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">Next: Diamond Elite</span>
            </div>

            <div className="bg-slate-50/70 p-3.5 rounded-2xl border border-slate-100">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">Completed Stays</span>
              <span className="font-['Inter',sans-serif] text-xl font-black text-slate-900 block">4 Stays</span>
              <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">100% Verified Guest</span>
            </div>

            <div className="bg-slate-50/70 p-3.5 rounded-2xl border border-slate-100">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">Active Benefits</span>
              <span className="font-['Inter',sans-serif] text-base font-black text-[#2563eb] block">5 VIP Privileges</span>
              <span className="text-[10px] font-medium text-emerald-600 mt-0.5 block">✓ Free 2 PM Late Checkout</span>
            </div>
          </div>
        </div>

        {/* ═════════════════════════════════════════════════════════
            MAIN 2-COLUMN SECTION: Navigation Submenu & Content Area
        ═════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* ─── LEFT SUBMENU COLUMN (4 Cols) ─── */}
          <div className="lg:col-span-4 bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-4 sm:p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-1.5">
            <div className="px-3 pt-2 pb-3">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Account Settings & Preferences
              </span>
            </div>

            {navMenuItems.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-start gap-3.5 p-3.5 rounded-2xl text-left transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-slate-100/80 text-[#2563eb]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50/80 border border-transparent'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isActive ? 'bg-[#eff6ff] text-[#2563eb]' : 'bg-slate-100 text-slate-500'
                  }`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-['Inter',sans-serif] text-xs font-bold truncate block">
                        {item.label}
                      </span>
                      {item.badge && (
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#eff6ff] text-[#2563eb] border border-blue-100">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span className="font-['Inter',sans-serif] text-[11px] text-slate-400 font-medium block truncate mt-0.5">
                      {item.desc}
                    </span>
                  </div>
                </button>
              );
            })}

            {/* Quick Helper Banner */}
            <div className="pt-4 mt-4 border-t border-slate-100 p-3 bg-gradient-to-br from-blue-50/60 to-indigo-50/60 rounded-2xl">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900 mb-1">
                <Sparkles className="w-3.5 h-3.5 text-[#2563eb]" />
                <span>AnaCom Concierge Protection</span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                Your profile information is shared exclusively with verified hotel partners during active reservations to tailor your stay.
              </p>
            </div>
          </div>

          {/* ─── RIGHT CONTENT AREA (8 Cols) ─── */}
          <div className="lg:col-span-8 space-y-6">

            {/* ═════════════════════════════════════════════════════════
                TAB 1: PERSONAL INFORMATION & PROFILE CUSTOMIZATION
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'personal' && (
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-6 animate-fade-in">
                
                {/* Header with Title and Mode Switcher */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h2 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight">
                        Personal Profile Details
                      </h2>
                    </div>
                    <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                      Upload your profile picture, customize your gender, birthday, and address, or change your account password.
                    </p>
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => setIsEditingPersonal(!isEditingPersonal)}
                    className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>{isEditingPersonal ? 'Exit Edit Mode' : 'Edit Profile'}</span>
                  </button>
                </div>

                {/* Profile Picture Management Card */}
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-sky-50/70 border border-blue-100/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="relative group">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[#2563eb] to-indigo-700 text-white flex items-center justify-center font-black text-2xl shadow-md border-2 border-white overflow-hidden shrink-0">
                        {profilePictureUrl ? (
                          <img src={profilePictureUrl} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span>{formData.fullName?.charAt(0)?.toUpperCase() || 'M'}</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 block">
                          Profile Picture
                        </span>
                      </div>
                      <p className="font-['Inter',sans-serif] text-[11px] text-slate-500 mt-0.5">
                        {profilePictureUrl ? 'Custom photo active across your AnaCom stays' : 'PNG, JPG, or WEBP up to 10MB'}
                      </p>
                    </div>
                  </div>

                  {/* Photo Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingPicture}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
                    >
                      {isUploadingPicture ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      <span>{isUploadingPicture ? 'Uploading...' : 'Upload Photo'}</span>
                    </button>

                    {profilePictureUrl && (
                      <button
                        type="button"
                        onClick={handleRemovePicture}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>

                <form onSubmit={handleSavePersonal} className="space-y-6">
                  {/* Personal Information Fields Grid */}
                  <div>
                    <h3 className="font-['Inter',sans-serif] text-sm font-extrabold text-slate-900 mb-3 flex items-center gap-1.5">
                      <User className="w-4 h-4 text-[#2563eb]" />
                      <span>General Information</span>
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                      
                      {/* Full Name */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                            Full Name
                          </label>
                        </div>
                        <input
                          type="text"
                          disabled={!isEditingPersonal}
                          placeholder="e.g. John Doe"
                          value={formData.fullName}
                          onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                          className="w-full bg-slate-50/80 disabled:bg-slate-50 disabled:text-slate-600 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all"
                        />
                      </div>

                      {/* Gender */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                            Gender
                          </label>
                        </div>
                        <select
                          disabled={!isEditingPersonal}
                          value={formData.gender}
                          onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                          className="w-full bg-slate-50/80 disabled:bg-slate-50 disabled:text-slate-600 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all cursor-pointer"
                        >
                          <option value="">Not Specified</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Non-Binary">Non-Binary</option>
                          <option value="Prefer not to say">Prefer not to say</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>

                      {/* Date of Birth / Birthday */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                            Birthday / Date of Birth
                          </label>
                        </div>
                        <input
                          type="date"
                          disabled={!isEditingPersonal}
                          value={formData.dateOfBirth}
                          onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                          className="w-full bg-slate-50/80 disabled:bg-slate-50 disabled:text-slate-600 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all cursor-pointer"
                        />
                      </div>

                      {/* Phone Number */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                            Contact Mobile Phone
                          </label>
                        </div>
                        <input
                          type="tel"
                          disabled={!isEditingPersonal}
                          placeholder="+63 917 123 4567"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          className="w-full bg-slate-50/80 disabled:bg-slate-50 disabled:text-slate-600 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all"
                        />
                      </div>

                      {/* Residential Address */}
                      <div className="sm:col-span-2">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                            Residential / Billing Address
                          </label>
                        </div>
                        <input
                          type="text"
                          disabled={!isEditingPersonal}
                          placeholder="e.g. 123 Emerald Ave, Davao City, Philippines"
                          value={formData.address}
                          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                          className="w-full bg-slate-50/80 disabled:bg-slate-50 disabled:text-slate-600 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all"
                        />
                      </div>

                      {/* Primary Registered Email */}
                      <div className="sm:col-span-2">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                            Registered Account Email
                          </label>
                          <span className="text-[10px] text-emerald-600 font-semibold">Account Login ID</span>
                        </div>
                        <input
                          type="email"
                          disabled
                          value={formData.email}
                          className="w-full bg-slate-100 text-slate-500 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-not-allowed"
                        />
                      </div>

                    </div>
                  </div>

                  {/* Change Login Password Section (Optional) */}
                  <div className="pt-5 border-t border-slate-100">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div>
                        <h3 className="font-['Inter',sans-serif] text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                          <Key className="w-4 h-4 text-[#2563eb]" />
                          <span>Change Login Password</span>
                        </h3>
                        <p className="font-['Inter',sans-serif] text-[11px] text-slate-400 mt-0.5">
                          Leave these fields blank if you do not wish to change your password.
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3.5">
                      {/* Current Password */}
                      <div>
                        <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                          Current Password
                        </label>
                        <div className="relative">
                          <input
                            type={showCurrentPassword ? 'text' : 'password'}
                            disabled={!isEditingPersonal}
                            placeholder="Enter current password if changing"
                            value={passwordData.currentPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                            className="w-full bg-white disabled:bg-slate-100 disabled:text-slate-500 border border-slate-200 text-slate-900 rounded-xl pl-4 pr-10 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {/* New Password */}
                        <div>
                          <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                            New Password
                          </label>
                          <div className="relative">
                            <input
                              type={showNewPassword ? 'text' : 'password'}
                              disabled={!isEditingPersonal}
                              placeholder="Min. 6 characters"
                              value={passwordData.newPassword}
                              onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                              className="w-full bg-white disabled:bg-slate-100 disabled:text-slate-500 border border-slate-200 text-slate-900 rounded-xl pl-4 pr-10 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPassword(!showNewPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {/* Confirm New Password */}
                        <div>
                          <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                            Confirm New Password
                          </label>
                          <div className="relative">
                            <input
                              type={showConfirmPassword ? 'text' : 'password'}
                              disabled={!isEditingPersonal}
                              placeholder="Re-type new password"
                              value={passwordData.confirmPassword}
                              onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                              className="w-full bg-white disabled:bg-slate-100 disabled:text-slate-500 border border-slate-200 text-slate-900 rounded-xl pl-4 pr-10 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Submission Action Buttons */}
                  <div className="flex items-center justify-end pt-4 border-t border-slate-100">

                    <div className="flex items-center gap-2.5">
                      {isEditingPersonal ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setIsEditingPersonal(false)}
                            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isSaving}
                            className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 cursor-pointer flex items-center gap-1.5"
                          >
                            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>{isSaving ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsEditingPersonal(true)}
                          className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 cursor-pointer flex items-center gap-1.5"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit Profile</span>
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* ═════════════════════════════════════════════════════════
                TAB 2: LOYALTY & VIP PERKS
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'loyalty' && (
              <div className="space-y-6 animate-fade-in">
                
                {/* Visual VIP Digital Card */}
                <div className="bg-gradient-to-br from-slate-950 via-[#1a2332] to-blue-950 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-2xl border border-slate-800">
                  <div className="absolute -right-6 -top-6 w-48 h-48 rounded-full bg-blue-500/10 blur-2xl"></div>
                  <div className="flex items-start justify-between relative z-10 mb-8">
                    <div>
                      <span className="font-['Inter',sans-serif] text-xl font-black tracking-tight text-[#2563eb] leading-none block">
                        AnaCom
                      </span>
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1 block">
                        Platinum Luxury Club
                      </span>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
                      <Award className="w-6 h-6 text-amber-400" />
                    </div>
                  </div>

                  <div className="space-y-2 relative z-10 mb-8">
                    <span className="font-mono text-lg sm:text-xl font-bold tracking-widest text-slate-200">
                      ANA &bull; 8839 &bull; 2041 &bull; 9920
                    </span>
                    <div className="flex items-center gap-4 text-xs text-slate-400 font-medium">
                      <span>MEMBER SINCE 2025</span>
                      <span>&bull;</span>
                      <span>VALID THRU 12/28</span>
                    </div>
                  </div>

                  <div className="flex items-end justify-between relative z-10 pt-4 border-t border-white/10">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">Cardholder Name</span>
                      <span className="font-['Inter',sans-serif] text-sm font-bold text-white tracking-wide uppercase">{formData.fullName}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">Available Balance</span>
                      <span className="font-['Inter',sans-serif] text-xl font-black text-amber-400">{loyaltyPoints.toLocaleString()} PTS</span>
                    </div>
                  </div>
                </div>

                {/* Platinum Tier Progress Bar */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-900">Tier Milestone: Diamond Elite</span>
                    <span className="text-[#2563eb]">82% Completed (550 pts needed)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                    <div className="bg-gradient-to-r from-[#2563eb] to-indigo-600 h-2.5 rounded-full transition-all duration-700" style={{ width: '82%' }}></div>
                  </div>
                  <p className="text-[11px] text-slate-400 font-medium">
                    Earn 100 points per completed night stay or 50 points per verified guest review.
                  </p>
                </div>

                {/* Active VIP Benefits Checklist */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-4">
                  <h3 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                    Active Platinum VIP Privileges
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[
                      { title: 'Guaranteed 2:00 PM Late Checkout', desc: 'Subject to room availability at check-in' },
                      { title: 'Complimentary High-Speed Wi-Fi', desc: 'Unlimited premium fiber internet throughout resort' },
                      { title: 'Priority Room Category Upgrade', desc: 'Automatically elevated to next suite tier when available' },
                      { title: '15% Off Spa & Specialty Dining', desc: 'Applicable to hotel-managed restaurants & wellness spas' },
                      { title: 'Welcome Beverage & Artisan Fruits', desc: 'Fresh tropical fruit basket & signature welcome drinks' },
                      { title: 'Dedicated 24/7 VIP Concierge', desc: 'Fast-track triage for room requests & excursions' },
                    ].map((perk, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                        <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <h4 className="font-['Inter',sans-serif] text-xs font-bold text-slate-900">{perk.title}</h4>
                          <p className="text-[11px] text-slate-500 font-medium mt-0.5">{perk.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Redeem Rewards Vouchers */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-4">
                  <h3 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                    Redeem Reward Vouchers
                  </h3>
                  <div className="space-y-3">
                    {rewardVouchers.map((v) => {
                      const isRedeemed = redeemedVouchers.includes(v.id);
                      return (
                        <div key={v.id} className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-slate-900">{v.title}</span>
                              <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200">
                                {v.pointsCost} Points
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-medium">{v.desc}</p>
                          </div>

                          <button
                            onClick={() => handleRedeemVoucher(v)}
                            disabled={isRedeemed || loyaltyPoints < v.pointsCost}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                              isRedeemed
                                ? 'bg-emerald-50 text-emerald-600 border border-emerald-200 cursor-not-allowed'
                                : loyaltyPoints < v.pointsCost
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-xs'
                            }`}
                          >
                            {isRedeemed ? '✓ Redeemed' : 'Redeem Voucher'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            )}

            {/* ═════════════════════════════════════════════════════════
                TAB 3: SECURITY & SIGN-IN
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'security' && (
              <div className="space-y-6 animate-fade-in">
                
                {/* Security Overview Status Card */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                        Account Security Health
                      </h2>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                        Your account is protected by encrypted session tokens and multi-factor validation
                      </p>
                    </div>
                    <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase px-3 py-1 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100">
                      Score: 95% Excellent
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Mail className="w-4 h-4 text-emerald-500" />
                        <div>
                          <span className="font-bold text-xs text-slate-800 block">Verified Email</span>
                          <span className="text-[11px] text-slate-400">{maskEmail(formData.email)}</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-extrabold text-emerald-600 uppercase bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                        Active
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Phone className="w-4 h-4 text-emerald-500" />
                        <div>
                          <span className="font-bold text-xs text-slate-800 block">SMS Verification</span>
                          <span className="text-[11px] text-slate-400">{formData.phone}</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-extrabold text-emerald-600 uppercase bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                        Linked
                      </span>
                    </div>
                  </div>
                </div>

                {/* Change Password Card */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-4">
                  <div>
                    <h3 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                      Change Account Password
                    </h3>
                    <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                      Ensure your password uses at least 8 characters with numbers and special symbols
                    </p>
                  </div>

                  <form onSubmit={handlePasswordChange} className="space-y-4 max-w-lg">
                    <div>
                      <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1.5">
                        Current Password
                      </label>
                      <div className="relative">
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          placeholder="••••••••••••"
                          value={passwordData.currentPassword}
                          onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl pl-4 pr-10 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1.5">
                          New Password
                        </label>
                        <div className="relative">
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            placeholder="Min. 6 characters"
                            value={passwordData.newPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl pl-4 pr-10 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1.5">
                          Confirm New Password
                        </label>
                        <div className="relative">
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            placeholder="Re-type new password"
                            value={passwordData.confirmPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl pl-4 pr-10 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSaving}
                      className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 cursor-pointer flex items-center gap-1.5"
                    >
                      {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{isSaving ? 'Updating Password...' : 'Update Security Password'}</span>
                    </button>
                  </form>
                </div>

                {/* Active Authorized Sessions */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                        Active Devices & Sessions
                      </h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                        Manage authorized browser instances currently connected to your AnaCom profile
                      </p>
                    </div>

                    <button
                      onClick={() => showToast('Other active sessions revoked successfully.')}
                      className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Revoke Other Devices
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <div className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Laptop className="w-5 h-5 text-[#2563eb]" />
                        <div>
                          <span className="font-bold text-xs text-slate-900 block">Windows PC &bull; Chrome Browser (Current)</span>
                          <span className="text-[11px] text-slate-500">Metro Manila, Philippines &bull; Active Now</span>
                        </div>
                      </div>
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Smartphone className="w-5 h-5 text-slate-400" />
                        <div>
                          <span className="font-bold text-xs text-slate-800 block">iPhone 15 Pro &bull; Mobile Safari</span>
                          <span className="text-[11px] text-slate-400">Metro Manila, Philippines &bull; Last active 2h ago</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-slate-400">Signed In</span>
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* ═════════════════════════════════════════════════════════
                TAB 4: PAYMENT CARDS & INVOICING
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'billing' && (
              <div className="space-y-6 animate-fade-in">
                
                {/* Saved Payment Methods */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                        Saved Payment Cards
                      </h2>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                        Encrypted tokenized cards for seamless express reservations
                      </p>
                    </div>

                    <button
                      onClick={() => showToast('Secure card enrollment gateway opened.')}
                      className="inline-flex items-center gap-1 bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs"
                    >
                      <span>+ Add New Card</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    {savedCards.map(card => (
                      <div
                        key={card.id}
                        className={`bg-gradient-to-br ${card.color} text-white p-5 rounded-2xl shadow-md relative overflow-hidden flex flex-col justify-between h-40`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-black text-sm tracking-wider">{card.brand}</span>
                          {card.isDefault && (
                            <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-md">
                              Primary
                            </span>
                          )}
                        </div>

                        <div className="font-mono text-sm tracking-widest text-slate-200">
                          {card.number}
                        </div>

                        <div className="flex items-end justify-between text-[11px] text-slate-300">
                          <div>
                            <span className="text-[9px] uppercase tracking-wider block text-slate-400">Cardholder</span>
                            <span className="font-bold">{card.holder}</span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider block text-slate-400">Expires</span>
                            <span className="font-bold">{card.exp}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* VAT Invoicing & Official Receipts */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-4">
                  <div>
                    <h3 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                      VAT Official Invoicing Information
                    </h3>
                    <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                      Used for issuing certified BIR tax receipts on business and leisure bookings
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                        Company / Registered Name
                      </label>
                      <input
                        type="text"
                        defaultValue="Individual Guest Account"
                        className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                      />
                    </div>

                    <div>
                      <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                        Tax Identification Number (TIN)
                      </label>
                      <input
                        type="text"
                        placeholder="000-000-000-000"
                        className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                        Billing Address
                      </label>
                      <input
                        type="text"
                        defaultValue="Metro Manila, Philippines"
                        className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={() => showToast('Billing profile details saved successfully.')}
                      className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 cursor-pointer"
                    >
                      Save Invoicing Profile
                    </button>
                  </div>
                </div>

              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}

export default Profile;
