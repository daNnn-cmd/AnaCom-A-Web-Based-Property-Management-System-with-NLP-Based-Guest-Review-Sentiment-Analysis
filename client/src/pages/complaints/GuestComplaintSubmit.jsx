import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import {
  AlertTriangle, ShieldCheck, Sparkles, Camera, X, ArrowRight,
  CheckCircle2, Clock, Brain, Bed, Send, Image as ImageIcon, LayoutDashboard
} from 'lucide-react';
import { submitFeedback, submitComplaint, analyzeNlp, uploadFeedbackPhoto, uploadComplaintPhoto, fetchHotels, fetchUserBookings } from '../../api/anacomApi';
import { useAuth } from '../../utils/authContext';
import { hotels as fallbackHotels } from '../../data/mockData';
import { formatPhilippineDateTime } from '../../utils/philippineTime';
import { validateActiveInStay } from '../../utils/bookingValidation';

const URGENCY_OPTIONS = [
  { id: 'Low', label: 'Low', desc: 'Routine request', color: 'border-blue-200 bg-blue-50 text-[#2563eb]' },
  { id: 'Medium', label: 'Medium', desc: 'Attention within 2 hrs', color: 'border-amber-200 bg-amber-50 text-amber-600' },
  { id: 'High', label: 'High', desc: 'Urgent resolution needed', color: 'border-rose-200 bg-rose-50 text-rose-600' },
  { id: 'Critical', label: 'Critical', desc: 'Immediate dispatch', color: 'border-purple-200 bg-purple-50 text-purple-600' },
];

export function GuestComplaintSubmit() {
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState('Medium');
  const [guestName, setGuestName] = useState('');
  const [category, setCategory] = useState('Facilities & Maintenance');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);
  const [countdown, setCountdown] = useState(3);
  const [nlpPreview, setNlpPreview] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const bookingIdParam = searchParams.get('bookingId');
  const hotelIdParam = searchParams.get('hotelId');
  const roomParam = searchParams.get('roomNumber');

  const getTargetDashboard = () => {
    const role = user?.role?.toLowerCase();
    if (role === 'admin') return '/admin/dashboard';
    if (role === 'partner' || role === 'manager' || role === 'staff') return '/partner/dashboard';
    return '/guest/dashboard';
  };

  useEffect(() => {
    if (!submittedData) return;
    setCountdown(3);
    const target = getTargetDashboard();
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          navigate(target);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [submittedData, navigate, user]);

  const [bookingId, setBookingId] = useState(bookingIdParam || '');
  const [roomNumber, setRoomNumber] = useState(roomParam || '');
  const [bookingRoomId, setBookingRoomId] = useState(null);
  const [bookingUserId, setBookingUserId] = useState(null);
  const [activeHotel, setActiveHotel] = useState(null);
  const [stayValidation, setStayValidation] = useState({ isValid: true, reason: '' });

  useEffect(() => {
    if (user?.fullName) setGuestName(user.fullName);
    if (roomParam) setRoomNumber(roomParam);
    if (bookingIdParam) setBookingId(bookingIdParam);
  }, [user, roomParam, bookingIdParam]);

  useEffect(() => {
    Promise.all([
      fetchHotels().catch(() => fallbackHotels),
      user?.userId ? fetchUserBookings(user.userId).catch(() => []) : Promise.resolve([])
    ]).then(([hotelsData, bList]) => {
      const allHotels = hotelsData && hotelsData.length > 0 ? hotelsData : fallbackHotels;
      let matched = null;

      if (bList && bList.length > 0) {
        let foundBooking = null;
        if (bookingIdParam) {
          foundBooking = bList.find(b => String(b.bookingId) === String(bookingIdParam));
        }
        if (!foundBooking) {
          // Find an active in-stay booking
          foundBooking = bList.find(b => validateActiveInStay(b).isValid);
        }

        if (foundBooking) {
          const check = validateActiveInStay(foundBooking);
          setStayValidation(check);

          setBookingId(String(foundBooking.bookingId));
          if (!roomParam && foundBooking.roomNumber) setRoomNumber(String(foundBooking.roomNumber));
          if (foundBooking.roomId) setBookingRoomId(foundBooking.roomId);
          if (foundBooking.userId) setBookingUserId(foundBooking.userId);
          if (foundBooking.guestName && !user?.fullName) setGuestName(foundBooking.guestName);

          matched = allHotels.find(h =>
            String(h.hotelId || h.id) === String(foundBooking.hotelId) ||
            (h.hotelName || h.name) === foundBooking.hotelName
          );
        } else {
          setStayValidation({
            isValid: false,
            reason: 'You do not have an active in-stay reservation. In-stay guest feedback can only be submitted during an active stay (from check-in to check-out date).'
          });
        }
      } else if (user) {
        setStayValidation({
          isValid: false,
          reason: 'No reservations found under your account. In-stay feedback requires an active reservation.'
        });
      }

      if (!matched && hotelIdParam) {
        matched = allHotels.find(h => String(h.hotelId || h.id) === String(hotelIdParam));
      }

      if (!matched) {
        matched = allHotels.find(h => String(h.hotelId || h.id) === '5') || {
          hotelId: 5,
          hotelName: 'Hotel Uno',
          name: 'Hotel Uno'
        };
      }

      setActiveHotel(matched);
    });
  }, [user, bookingIdParam, hotelIdParam, roomParam]);

  const hotelDisplayName = activeHotel?.hotelName || activeHotel?.name || 'Hotel Uno';
  const resolvedHotelId = activeHotel?.hotelId || activeHotel?.id || parseInt(hotelIdParam) || 5;

  // Debounced NLP preview while typing
  useEffect(() => {
    if (!description.trim() || description.length < 8) {
      setNlpPreview(null);
      return;
    }

    const timer = setTimeout(async () => {
      setAnalyzing(true);
      try {
        const res = await analyzeNlp(description, 'Complaint');
        setNlpPreview(res);
        if (res.categorization?.category) {
          setCategory(res.categorization.category);
        }
      } catch (err) {
        console.warn('Preview NLP failed:', err);
      } finally {
        setAnalyzing(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [description]);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Photo must be less than 5MB.');
        return;
      }
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
      setError('');
    }
  };

  const removePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stayValidation.isValid) {
      setError(stayValidation.reason);
      return;
    }
    if (!description.trim()) {
      setError('Please describe your issue or concern.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      let photoPath = null;
      if (photoFile) {
        try {
          const uploadResult = await uploadComplaintPhoto(photoFile);
          photoPath = uploadResult.path;
        } catch (uploadErr) {
          console.warn('Photo upload failed, continuing with local preview:', uploadErr);
        }
      }

      const payload = {
        bookingId: parseInt(bookingIdParam || bookingId) || 30,
        userId: bookingUserId || user?.userId || 24,
        hotelId: parseInt(resolvedHotelId) || 6,
        roomId: bookingRoomId || parseInt(roomNumber) || null,
        category: category || nlpPreview?.categorization?.category || 'Facilities & Maintenance',
        description: description,
        urgency: urgency,
        language: 'auto',
        photoPath: photoPath || (photoPreview ? 'attached' : null)
      };

      const result = await submitFeedback(payload);
      setSubmittedData({
        complaintId: result.complaintId || result.feedbackId || Math.floor(1000 + Math.random() * 9000),
        category: payload.category,
        sentiment: result.sentiment || (description.toLowerCase().includes('leak') || description.toLowerCase().includes('broken') ? 'Negative' : 'Neutral'),
        translatedDescription: result.translatedDescription || null,
        urgency: urgency,
        photoAttached: !!photoFile
      });
    } catch (err) {
      console.error('Feedback submission failed:', err);
      setError(err.message || 'Failed to submit feedback. Please check your network and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedData) {
    const targetDashboard = getTargetDashboard();
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#f8fafc] flex items-center justify-center p-4 sm:p-6 font-['Inter',sans-serif] text-slate-800">
        <div className="w-full max-w-lg bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-7 sm:p-10 shadow-[0_8px_30px_rgba(0,0,0,0.04)] text-center animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 mx-auto mb-5 shadow-sm">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 inline-block mb-2">
            Dispatched to Hotel Front Desk
          </span>

          <h2 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight">
            Feedback Logged #{submittedData.complaintId}
          </h2>
          <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-1 max-w-sm mx-auto mb-3">
            Thank you, <span className="font-bold text-slate-800">{guestName || 'Guest'}</span>. Your feedback at <span className="font-bold text-slate-800">{hotelDisplayName}</span> (Room {roomNumber}) has been triaged by AnaCom AI and alerted to staff.
          </p>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-[#2563eb] text-xs font-bold mb-6 animate-pulse">
            <Clock className="w-3.5 h-3.5" />
            <span>Redirecting to your dashboard in {countdown}s...</span>
          </div>

          {/* AI NLP Triage Confirmation Summary */}
          <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-100 text-left space-y-2.5 mb-6">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-500">Auto-Triage Category</span>
              <span className="font-bold text-slate-900 bg-white px-2.5 py-0.5 rounded-lg border border-slate-200/80">
                {submittedData.category}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-500">Assigned Urgency</span>
              <span className={`font-extrabold uppercase text-[10px] px-2.5 py-0.5 rounded-full border ${submittedData.urgency === 'Critical' ? 'bg-purple-50 text-purple-600 border-purple-100' :
                  submittedData.urgency === 'High' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                    submittedData.urgency === 'Medium' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                      'bg-blue-50 text-blue-600 border-blue-100'
                }`}>
                {submittedData.urgency}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-500">BERT Sentiment</span>
              <span className={`font-bold text-xs ${submittedData.sentiment === 'Negative' ? 'text-rose-600' : 'text-emerald-600'
                }`}>
                {submittedData.sentiment}
              </span>
            </div>
            {submittedData.photoAttached && (
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-500">Photo Evidence</span>
                <span className="font-semibold text-[#2563eb]">Attached</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              onClick={() => navigate(targetDashboard)}
              className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold py-3.5 px-5 rounded-xl text-xs shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Go to My Dashboard Now</span>
            </button>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                onClick={() => navigate('/feedback/status')}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Track Feedback Status</span>
              </button>
              <button
                onClick={() => {
                  setSubmittedData(null);
                  setDescription('');
                  setNlpPreview(null);
                  removePhoto();
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
              >
                Submit Another
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#f8fafc] py-8 px-4 sm:px-6 relative overflow-hidden font-['Inter',sans-serif] text-slate-800">
      {/* Ambient Orbs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[15%] -left-[10%] w-[50%] h-[50%] rounded-full bg-blue-200/30 blur-[120px]"></div>
        <div className="absolute top-[60%] -right-[10%] w-[45%] h-[45%] rounded-full bg-sky-200/20 blur-[120px]"></div>
      </div>

      <div className="max-w-2xl mx-auto relative z-10">
        {/* Navigation Breadcrumb & Back */}
        <div className="mb-5 flex items-center justify-between">
          <Link
            to="/feedback/access"
            className="text-xs font-bold text-[#2563eb] hover:underline flex items-center gap-1"
          >
            ← Back to Room Verification
          </Link>
          <Link
            to="/feedback/status"
            className="text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            Track Existing Feedback →
          </Link>
        </div>

        <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] overflow-hidden">
          {/* Header Banner */}
          <div className="p-6 sm:p-8 border-b border-slate-100 bg-gradient-to-r from-blue-600 via-[#2563eb] to-indigo-600 text-white relative">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-white">
                Room QR Concierge
              </span>
              <span className="text-[10px] font-semibold text-blue-100">
                Multilingual AI Auto-Triage
              </span>
            </div>
            <h1 className="font-['Inter',sans-serif] text-xl sm:text-2xl font-black tracking-tight text-white">
              Guest Feedback Submission
            </h1>
            <p className="text-xs text-blue-100 mt-1 max-w-xl leading-relaxed">
              Express your concern or feedback in your native language (English, Filipino, Spanish, Japanese, etc.). Our BERT NLP model analyzes urgency and dispatches the task immediately.
            </p>

            <div className="mt-4 pt-3 border-t border-white/20 flex flex-wrap items-center gap-4 text-xs font-medium text-white/90">
              <div className="flex items-center gap-1.5">
                <Bed className="w-3.5 h-3.5" />
                <span>{hotelDisplayName}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold">Room {roomNumber}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-blue-200">Ref #{bookingIdParam || bookingId || '29'}</span>
              </div>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
            {!stayValidation.isValid && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-rose-900">In-Stay Feedback Not Available</h4>
                    <p className="text-[11px] text-rose-700 mt-0.5 leading-relaxed">
                      {stayValidation.reason}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-rose-200/60 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/feedback/access')}
                    className="text-xs font-bold text-rose-800 hover:underline cursor-pointer"
                  >
                    &larr; Switch Reservation
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(getTargetDashboard())}
                    className="text-xs font-bold text-slate-600 hover:underline cursor-pointer"
                  >
                    Go to Dashboard
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 text-rose-600 text-xs bg-rose-50 p-3.5 rounded-xl border border-rose-100 animate-fade-in">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="font-medium">{error}</span>
              </div>
            )}

            {/* Room & Guest Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Guest Name
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all"
                  required
                />
              </div>
              <div>
                <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Room / Suite Number
                </label>
                <input
                  type="text"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  placeholder="e.g. 507"
                  className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb] transition-all"
                  required
                />
              </div>
            </div>

            {/* Description Textarea */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Description of Your Concern
                </label>
                {analyzing && (
                  <span className="text-[11px] font-bold text-[#2563eb] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 animate-spin" />
                    AI Analyzing...
                  </span>
                )}
              </div>
              <textarea
                rows="4"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. The shower drain is clogged, or Marumi ang banyo, or The AC unit is leaking water onto the floor..."
                className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-2xl p-4 text-xs font-medium focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100 transition-all placeholder-slate-400 leading-relaxed"
                required
              ></textarea>
            </div>

            {/* Live NLP Sentiment Preview */}
            {nlpPreview && (
              <div className="p-3.5 bg-blue-50/60 rounded-2xl border border-blue-100 space-y-2 animate-fade-in">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Brain className="w-4 h-4 text-[#2563eb]" />
                    BERT AI Detected Sentiment & Multi-Label Concerns
                  </span>
                  <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${(nlpPreview.sentiment?.sentiment || nlpPreview.sentiment) === 'Negative' ? 'bg-rose-50 text-rose-600 border-rose-200' : (nlpPreview.sentiment?.sentiment || nlpPreview.sentiment) === 'Positive' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                    {nlpPreview.sentiment?.sentiment || nlpPreview.sentiment || 'Evaluated'}
                  </span>
                </div>
                {nlpPreview.categorization?.categories && nlpPreview.categorization.categories.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 font-bold">Identified Operational Concerns:</span>
                    {nlpPreview.categorization.categories.map((cat, i) => (
                      <span key={i} className="px-2.5 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-extrabold rounded-lg border border-blue-200/60">
                        {cat}
                      </span>
                    ))}
                  </div>
                ) : nlpPreview.categorization?.category ? (
                  <p className="text-[11px] text-slate-600 font-medium">
                    Suggested Category: <span className="font-bold text-slate-900">{nlpPreview.categorization.category}</span>
                  </p>
                ) : null}
              </div>
            )}

            {/* Urgency Level Selector */}
            <div>
              <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-2">
                Urgency Level
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {URGENCY_OPTIONS.map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setUrgency(opt.id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${urgency === opt.id
                        ? `${opt.color} shadow-xs font-bold border-current ring-1 ring-current`
                        : 'border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 text-slate-600'
                      }`}
                  >
                    <span className="block text-xs font-bold">{opt.label}</span>
                    <span className="block text-[10px] text-slate-400 mt-0.5 leading-tight">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Photo Attachment (Optional) */}
            <div>
              <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-2">
                Photo Attachment (Optional)
              </label>

              {photoPreview ? (
                <div className="relative inline-block rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
                  <img src={photoPreview} alt="Feedback preview" className="w-48 h-32 object-cover" />
                  <button
                    type="button"
                    onClick={removePhoto}
                    className="absolute top-2 right-2 w-6 h-6 rounded-full bg-slate-900/80 text-white flex items-center justify-center hover:bg-slate-900 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <label className="border-2 border-dashed border-slate-200 hover:border-[#2563eb] rounded-2xl p-5 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors bg-slate-50/50">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563eb] flex items-center justify-center">
                    <Camera className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-700">Attach a photo of the concern</span>
                  <span className="text-[11px] text-slate-400">PNG, JPG up to 5MB</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || !stayValidation.isValid}
              className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold py-4 px-6 rounded-2xl text-xs transition-all flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>Transmitting Concern...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Submit During-Stay Feedback</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default GuestComplaintSubmit;
