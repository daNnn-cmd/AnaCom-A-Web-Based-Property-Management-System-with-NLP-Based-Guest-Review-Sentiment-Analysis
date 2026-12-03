import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, Link } from 'react-router';
import {
  CheckCircle, Check, Calendar, MapPin, Users, DollarSign, ShieldCheck,
  Star, Lock, ArrowRight, ArrowLeft, Loader2, AlertCircle, Clock, CreditCard,
  Building, ChevronRight, User, Eye, EyeOff, Edit2
} from 'lucide-react';
import { useAuth } from '../../utils/authContext';
import { createPublicBooking, checkRoomOverlap, loginUser } from '../../api/anacomApi';
import { calculatePointsForBooking } from '../../utils/loyaltySystem';
import { toast } from 'sonner';

export function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, login } = useAuth();

  const bookingState = location.state || {};
  const {
    hotel,
    roomType,
    roomId,
    checkIn,
    checkOut,
    nights = 1,
    guests = 2,
    pricePerNight = 2500,
    totalAmount = 2500,
  } = bookingState;

  // Form Fields
  const [firstName, setFirstName] = useState(user?.name ? user.name.split(' ')[0] : '');
  const [lastName, setLastName] = useState(user?.name ? user.name.split(' ').slice(1).join(' ') : '');
  const [email, setEmail] = useState(user?.email || '');
  const [countryCode, setCountryCode] = useState('+63');
  const [mobileNumber, setMobileNumber] = useState(user?.phone || '');
  const [country, setCountry] = useState('Philippines');

  // Account creation / Login state for guest
  const [authMode, setAuthMode] = useState(isAuthenticated ? 'logged_in' : 'register'); // 'register' | 'login' | 'logged_in'
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Payment method
  const [paymentMethod, setPaymentMethod] = useState('PayAtHotel'); // 'PayAtHotel' | 'CreditCard' | 'GCash'
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Wizard Step State: 1 = Customer info, 2 = Payment info
  const [currentStep, setCurrentStep] = useState(1);

  const handleProceedToPayment = () => {
    if (!firstName?.trim()) {
      toast.error('Please enter the lead guest first name.');
      return;
    }
    if (!lastName?.trim()) {
      toast.error('Please enter the lead guest last name.');
      return;
    }
    if (!email?.trim() || !email.includes('@')) {
      toast.error('Please provide a valid guest email address.');
      return;
    }
    if (!mobileNumber?.trim()) {
      toast.error('Please enter your mobile phone number.');
      return;
    }

    if (!isAuthenticated && authMode === 'register') {
      if (!password) {
        toast.error('Please provide a password to create your guest account.');
        return;
      }
      if (password.length < 6) {
        toast.error('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        toast.error('Passwords do not match.');
        return;
      }
    }

    setCurrentStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Timer simulation for Agoda "Price is guaranteed for..."
  const [timeLeft, setTimeLeft] = useState(19 * 60 + 23);

  useEffect(() => {
    window.scrollTo(0, 0);
    const interval = setInterval(() => {
      setTimeLeft(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Redirect if arrived without hotel selection
  if (!hotel || !roomType) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <AlertCircle className="w-12 h-12 text-amber-500 mb-3" />
        <h2 className="text-xl font-extrabold text-slate-900 mb-2">No Room Selected</h2>
        <p className="text-sm text-slate-500 mb-5 max-w-sm">
          Please select a property and room before proceeding to checkout.
        </p>
        <button
          onClick={() => navigate('/hotels')}
          className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-xs hover:bg-blue-700 transition-all cursor-pointer"
        >
          Browse Hotels
        </button>
      </div>
    );
  }

  const handleInlineLogin = async (e) => {
    e.preventDefault();
    if (!email || !loginPassword) {
      toast.error('Please enter both your email and password to log in.');
      return;
    }
    setIsLoggingIn(true);
    try {
      const resp = await loginUser({ email: email.trim(), password: loginPassword });
      if (resp && resp.token) {
        sessionStorage.setItem('anacom_token', resp.token);
        sessionStorage.setItem('anacom_user', JSON.stringify(resp));
        localStorage.setItem('anacom_token', resp.token);
        localStorage.setItem('anacom_user', JSON.stringify(resp));
        if (login) login(resp);
        setAuthMode('logged_in');
        if (resp.fullName) {
          const parts = resp.fullName.split(' ');
          setFirstName(parts[0] || '');
          setLastName(parts.slice(1).join(' ') || '');
        }
        if (resp.phone) setMobileNumber(resp.phone);
        toast.success(`Welcome back, ${resp.fullName}!`);
      }
    } catch (err) {
      toast.error(err.message || 'Login failed. Please check credentials.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleCompleteBooking = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    if (currentStep === 1) {
      handleProceedToPayment();
      return;
    }

    if (!firstName.trim() || !lastName.trim()) {
      setCurrentStep(1);
      toast.error('Please enter the lead guest first and last name.');
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setCurrentStep(1);
      toast.error('Please provide a valid guest email address.');
      return;
    }

    if (!mobileNumber.trim()) {
      setCurrentStep(1);
      toast.error('Please enter your mobile phone number.');
      return;
    }

    if (!isAuthenticated && authMode === 'register') {
      if (!password) {
        setCurrentStep(1);
        toast.error('Please provide a password to create your guest account.');
        return;
      }
      if (password.length < 6) {
        setCurrentStep(1);
        toast.error('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setCurrentStep(1);
        toast.error('Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);

    try {
      // 1. Re-validate room availability right before confirmation to prevent double-booking
      if (roomId) {
        const check = await checkRoomOverlap(roomId, checkIn, checkOut);
        if (check && check.isAvailable === false) {
          toast.error('Sorry, this physical room was just reserved by another guest. Please select another available room.');
          setIsSubmitting(false);
          return;
        }
      }

      // 2. Submit booking
      const payload = {
        hotelId: parseInt(hotel.id || hotel.hotelId, 10),
        roomTypeId: parseInt(roomType.roomTypeId || roomType.id, 10),
        roomId: roomId || null,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        adults: guests,
        children: 0,
        guestFirstName: firstName.trim(),
        guestLastName: lastName.trim(),
        guestEmail: email.trim(),
        guestPhone: `${countryCode} ${mobileNumber}`.trim(),
        password: password || null,
        createAccount: !isAuthenticated && authMode === 'register',
        paymentMethod: paymentMethod,
      };

      const result = await createPublicBooking(payload);

      // If user account was created and JWT token returned, log them in immediately!
      if (result.authToken && result.user) {
        sessionStorage.setItem('anacom_token', result.authToken);
        sessionStorage.setItem('anacom_user', JSON.stringify(result.user));
        localStorage.setItem('anacom_token', result.authToken);
        localStorage.setItem('anacom_user', JSON.stringify(result.user));
        if (login) login(result.user);
      }

      const loyaltyEarned = calculatePointsForBooking(totalAmount);

      toast.success('Reservation confirmed successfully! 🎉');

      navigate('/booking-confirmation', {
        state: {
          bookingId: `BK${result.bookingId}`,
          hotelName: hotel.name || hotel.hotelName,
          location: `${hotel.location || hotel.address}, ${hotel.city}`,
          checkIn,
          checkOut,
          nights,
          adults: guests,
          children: 0,
          roomType: roomType.typeName,
          roomNumber: result.roomNumber,
          totalAmount: result.totalAmount || totalAmount,
          loyaltyPointsEarned: loyaltyEarned,
          guestName: `${firstName} ${lastName}`.trim(),
          email: email.trim(),
          phone: `${countryCode} ${mobileNumber}`.trim(),
          paymentMethod,
        },
      });
    } catch (err) {
      console.error('Booking failed:', err);
      toast.error(err.message || 'Failed to complete booking. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fa] font-['Inter',sans-serif] pb-24">
      {/* ── Top Agoda Stepper ── */}
      <div className="bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-2xs sticky top-0 z-30">
        <div className="max-w-[1140px] mx-auto px-4 py-3 sm:py-3.5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <Link to="/" className="flex items-center gap-2 group">
              <span className="text-xl font-black tracking-tight text-slate-900 group-hover:text-blue-600 transition-colors">
                Ana<span className="text-[#2563eb]">Com</span>
              </span>
            </Link>
          </div>

          {/* Enhanced Stepper Progress Bar */}
          <nav aria-label="Checkout Progress" className="flex items-center gap-2 sm:gap-4 md:gap-6">
            {/* Step 1: Customer Information */}
            <button
              type="button"
              onClick={() => {
                setCurrentStep(1);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2 group text-left cursor-pointer transition-all"
            >
              {currentStep > 1 ? (
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0 group-hover:bg-emerald-700 transition-colors">
                  <Check className="w-4 h-4 stroke-[3]" />
                </span>
              ) : (
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#2563eb] text-white flex items-center justify-center text-xs font-black ring-4 ring-blue-100 shadow-xs shrink-0">
                  1
                </span>
              )}
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden md:block">Step 1</span>
                <span className={`text-xs font-bold whitespace-nowrap transition-colors ${
                  currentStep === 1
                    ? 'text-[#2563eb]'
                    : currentStep > 1
                    ? 'text-slate-800 group-hover:text-emerald-700'
                    : 'text-slate-400'
                }`}>
                  Customer information
                </span>
              </div>
            </button>

            {/* Connecting Bar: 1 -> 2 */}
            <div className={`w-8 sm:w-14 md:w-20 h-1 rounded-full transition-all duration-300 ${
              currentStep >= 2 ? 'bg-emerald-500' : 'bg-slate-200'
            }`} />

            {/* Step 2: Payment Information */}
            <button
              type="button"
              onClick={() => {
                if (currentStep === 1) {
                  handleProceedToPayment();
                }
              }}
              className="flex items-center gap-2 group text-left cursor-pointer transition-all"
            >
              {currentStep === 2 ? (
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#2563eb] text-white flex items-center justify-center text-xs font-black ring-4 ring-blue-100 shadow-xs shrink-0">
                  2
                </span>
              ) : currentStep > 2 ? (
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <Check className="w-4 h-4 stroke-[3]" />
                </span>
              ) : (
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-100 text-slate-500 border border-slate-200 flex items-center justify-center text-xs font-bold shrink-0 group-hover:bg-slate-200 transition-colors">
                  2
                </span>
              )}
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden md:block">Step 2</span>
                <span className={`text-xs font-bold whitespace-nowrap transition-colors ${
                  currentStep === 2 ? 'text-[#2563eb]' : 'text-slate-400 group-hover:text-slate-600'
                }`}>
                  Payment information
                </span>
              </div>
            </button>

            {/* Connecting Bar: 2 -> 3 */}
            <div className="w-8 sm:w-14 md:w-20 h-1 rounded-full bg-slate-200" />

            {/* Step 3: Booking Confirmed */}
            <div className="flex items-center gap-2 text-left opacity-70">
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-100 text-slate-400 border border-slate-200 flex items-center justify-center text-xs font-bold shrink-0">
                3
              </span>
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden md:block">Step 3</span>
                <span className="text-xs font-semibold text-slate-400 whitespace-nowrap">
                  Booking confirmed!
                </span>
              </div>
            </div>
          </nav>

          {/* Sign In Button / User Avatar */}
          <div className="shrink-0">
            {isAuthenticated || authMode === 'logged_in' ? (
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200/60">
                <User className="w-3.5 h-3.5 text-blue-600" />
                <span className="hidden sm:inline max-w-[120px] truncate">{user?.name || `${firstName} ${lastName}` || 'Signed In'}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthMode(m => m === 'login' ? 'register' : 'login')}
                className="text-xs font-extrabold text-blue-600 hover:text-blue-700 border border-blue-200 hover:bg-blue-50/50 px-4 py-1.5 rounded-full transition-all cursor-pointer"
              >
                {authMode === 'login' ? 'Create Account' : 'Sign in'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Urgency Banner ── */}
      <div className="bg-[#fff3e0] border-b border-[#ffe0b2] py-2 px-4 text-center">
        <p className="text-xs font-extrabold text-[#e65100] flex items-center justify-center gap-2">
          <Clock className="w-3.5 h-3.5 text-[#e65100]" />
          <span>This price is guaranteed for... {formatTimer(timeLeft)}</span>
        </p>
      </div>

      {/* ── Main Two-Column Layout ── */}
      <div className="max-w-[1140px] mx-auto px-4 pt-8">
        <form onSubmit={handleCompleteBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* Left Column: Multi-Step Guest Information & Payment Options (8 cols) */}
          <div className="lg:col-span-8 space-y-6">

            {/* ════════════ STEP 1: CUSTOMER INFORMATION ════════════ */}
            {currentStep === 1 && (
              <>
                {/* Lead Guest Card */}
                <div id="customer-info-section" className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-5 scroll-mt-24">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">Who's the lead guest?</h2>
                    <p className="text-xs text-rose-500 font-bold mt-0.5">*Required fields</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">First name *</label>
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="e.g. Maria"
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Last name *</label>
                      <input
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="e.g. Santos"
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Email address *</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="e.g. maria.santos@gmail.com"
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Country / region of residence *</label>
                      <select
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white cursor-pointer"
                      >
                        <option value="Philippines">Philippines</option>
                        <option value="United States">United States</option>
                        <option value="Singapore">Singapore</option>
                        <option value="Japan">Japan</option>
                        <option value="Australia">Australia</option>
                      </select>
                    </div>
                  </div>

                  {/* Mobile Number */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Mobile phone number *</label>
                    <div className="flex gap-2">
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-24 px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none bg-white cursor-pointer"
                      >
                        <option value="+63">+63 (PH)</option>
                        <option value="+1">+1 (US)</option>
                        <option value="+65">+65 (SG)</option>
                        <option value="+81">+81 (JP)</option>
                      </select>
                      <input
                        type="tel"
                        required
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder="912 345 6789"
                        className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5">
                      We will send your booking confirmation and check-in updates here.
                    </p>
                  </div>
                </div>

                {/* Account Creation or Sign-in Box for Guests */}
                {!isAuthenticated && authMode !== 'logged_in' && (
                  <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {authMode === 'register' ? 'Create a Guest Account with this Booking' : 'Sign in to your existing account'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {authMode === 'register'
                            ? 'Track your reservations, earn loyalty points, and easily check in.'
                            : 'Access your saved details and link this reservation.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAuthMode(m => m === 'register' ? 'login' : 'register')}
                        className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        {authMode === 'register' ? 'Already have an account?' : 'Need a new account?'}
                      </button>
                    </div>

                    {authMode === 'register' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">Account Password *</label>
                          <div className="relative">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="At least 6 characters"
                              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">Confirm Password *</label>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Repeat your password"
                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 pt-1">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">Password *</label>
                          <input
                            type="password"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder="Your password"
                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={isLoggingIn}
                          onClick={handleInlineLogin}
                          className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2"
                        >
                          {isLoggingIn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Sign In & Continue</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Step 1 Action Button: Proceed to Step 2 */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleProceedToPayment}
                    className="w-full py-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-2xl font-black text-sm transition-all shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer group"
                  >
                    <span>Proceed to Payment Information</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <p className="text-center text-[11px] text-slate-400 mt-2">
                    Next: Choose your preferred payment method and confirm reservation.
                  </p>
                </div>
              </>
            )}

            {/* ════════════ STEP 2: PAYMENT INFORMATION ════════════ */}
            {currentStep === 2 && (
              <>
                {/* Step 1 Summary Overview Card */}
                <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded">
                          Step 1 · Customer Info
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                        {firstName} {lastName}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>{email}</span>
                        <span>•</span>
                        <span>{countryCode} {mobileNumber}</span>
                        <span>•</span>
                        <span>{country}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(1);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-all self-start sm:self-center cursor-pointer shrink-0"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>Edit Details</span>
                  </button>
                </div>

                {/* Payment Options Card */}
                <div id="payment-info-section" className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4 scroll-mt-24">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">How would you like to pay?</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Select a secure payment option for your stay</p>
                  </div>

                  <div className="space-y-3">
                    {[
                      {
                        id: 'PayAtHotel',
                        title: 'Pay at the Hotel (Recommended)',
                        desc: 'No credit card or prepayment required today. Pay during check-in.',
                        badge: 'Popular',
                      },
                      {
                        id: 'CreditCard',
                        title: 'Credit / Debit Card',
                        desc: 'Instant confirmation. Visa, Mastercard, JCB accepted.',
                      },
                      {
                        id: 'GCash',
                        title: 'GCash / Maya E-Wallet',
                        desc: 'Fast local digital payment in Philippine Pesos.',
                      },
                    ].map(opt => (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer ${
                          paymentMethod === opt.id
                            ? 'border-blue-500 bg-blue-50/30 shadow-2xs ring-1 ring-blue-500/20'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={opt.id}
                          checked={paymentMethod === opt.id}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          className="mt-0.5 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-slate-900">{opt.title}</span>
                            {opt.badge && (
                              <span className="text-[10px] font-black uppercase text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Confirm Action Buttons */}
                <div className="space-y-3 pt-2">
                  <div className="flex flex-col-reverse sm:flex-row items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentStep(1);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="w-full sm:w-auto px-5 py-4 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-2xl font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back to Customer Details</span>
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 w-full py-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-2xl font-black text-sm transition-all shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Confirming your reservation...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>Confirm & Book Reservation (₱{totalAmount.toLocaleString()})</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-center text-[11px] text-slate-500">
                    By booking, you agree to AnaCom's terms and the property's check-in policies.
                  </p>
                </div>
              </>
            )}

          </div>

          {/* Right Column: Hotel & Reservation Summary (4 cols) */}
          <div className="lg:col-span-4 sticky top-6 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden">

              {/* Property Image & Details */}
              <div className="h-36 relative">
                <img
                  src={hotel.image}
                  alt={hotel.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <h3 className="font-extrabold text-sm leading-snug drop-shadow-sm">{hotel.name}</h3>
                  <p className="text-[11px] text-slate-200 flex items-center gap-1 drop-shadow-sm">
                    <MapPin className="w-3 h-3 text-white" /> {hotel.city}, {hotel.country}
                  </p>
                </div>
              </div>

              <div className="p-5 space-y-4">

                {/* Rating summary */}
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-black">
                    {hotel.rating || '4.5'}
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-slate-900">Excellent</span>
                    <span className="text-[11px] text-slate-400"> · {hotel.totalReviews || 48} reviews</span>
                  </div>
                </div>

                {/* Check-in / Checkout Grid */}
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Check-in</p>
                    <p className="font-extrabold text-slate-900 mt-0.5">{checkIn}</p>
                    <p className="text-[11px] text-slate-500">From 02:00 PM</p>
                  </div>
                  <div className="border-l border-slate-200 pl-3">
                    <p className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Checkout</p>
                    <p className="font-extrabold text-slate-900 mt-0.5">{checkOut}</p>
                    <p className="text-[11px] text-slate-500">Until 12:00 PM</p>
                  </div>
                </div>

                {/* Room Info */}
                <div className="space-y-1.5 text-xs pb-3 border-b border-slate-100">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span>Room Category:</span>
                    <span className="text-blue-600">{roomType.typeName}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Duration:</span>
                    <span>{nights} {nights === 1 ? 'night' : 'nights'}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Guests:</span>
                    <span>{guests} {guests === 1 ? 'Guest' : 'Guests'}</span>
                  </div>
                </div>

                {/* Price Breakdown */}
                <div className="space-y-2 text-xs text-slate-600 pb-3 border-b border-slate-100">
                  <div className="flex justify-between">
                    <span>₱{pricePerNight.toLocaleString()} × {nights} night(s)</span>
                    <span>₱{(pricePerNight * nights).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Taxes & Service Fees (12%)</span>
                    <span>Included</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 font-semibold">
                    <span>Free Cancellation</span>
                    <span>Included</span>
                  </div>
                </div>

                {/* Total */}
                <div className="flex items-baseline justify-between pt-1">
                  <div>
                    <span className="text-xs font-black uppercase text-slate-900">Total Due:</span>
                    <p className="text-[10px] text-slate-400">All fees included</p>
                  </div>
                  <span className="text-xl font-black text-[#2563eb]">₱{totalAmount.toLocaleString()}</span>
                </div>

              </div>
            </div>

            {/* Trust badge */}
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <p className="text-xs font-semibold text-emerald-800 leading-tight">
                Your reservation is backed by AnaCom’s verified booking guarantee.
              </p>
            </div>

          </div>

        </form>
      </div>
    </div>
  );
}
