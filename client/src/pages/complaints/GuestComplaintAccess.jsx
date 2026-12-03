import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import {
  ShieldCheck, ArrowRight, AlertCircle, CheckCircle2, QrCode, Bed, Clock, Sparkles, Lock,
  Camera, Smartphone, X, ExternalLink, ChevronDown, ChevronUp, Check
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { fetchUserBookings, fetchHotels } from '../../api/anacomApi';
import { useAuth } from '../../utils/authContext';
import { hotels as fallbackHotels } from '../../data/mockData';
import { validateActiveInStay, getPhilippineTodayString } from '../../utils/bookingValidation';
import { toast } from 'sonner';

export function GuestComplaintAccess() {
  const [bookingRef, setBookingRef] = useState('');
  const [lastName, setLastName] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [status, setStatus] = useState('idle'); // idle, error, not_checked_in, success
  const [errorMsg, setErrorMsg] = useState('');
  const [verifiedBooking, setVerifiedBooking] = useState(null);
  const [userBookings, setUserBookings] = useState([]);
  const [activeHotel, setActiveHotel] = useState(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [processGuideOpen, setProcessGuideOpen] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const hotelIdFromQR = searchParams.get('hotelId');
  const bookingIdFromQR = searchParams.get('bookingId') || searchParams.get('bookingRef') || searchParams.get('ref');
  const roomFromQR = searchParams.get('room') || searchParams.get('roomNumber');

  useEffect(() => {
    // 1. Fetch live properties and bookings
    Promise.all([
      fetchHotels().catch(() => fallbackHotels),
      user?.userId ? fetchUserBookings(user.userId).catch(() => []) : Promise.resolve([])
    ]).then(([hotelsData, bList]) => {
      const allHotels = hotelsData && hotelsData.length > 0 ? hotelsData : fallbackHotels;
      
      let matchedHotel = null;
      if (bList && bList.length > 0) {
        setUserBookings(bList);
        // Find exclusively an active in-stay reservation (start to end date, not completed/done!)
        const active = bList.find(b => validateActiveInStay(b).isValid);
        if (active) {
          setBookingRef(String(active.bookingId));
          setRoomNumber(active.roomNumber || '507');
          setLastName(user?.fullName ? user.fullName.split(' ').slice(-1)[0] : '');
          
          matchedHotel = allHotels.find(h => 
            String(h.hotelId || h.id) === String(active.hotelId) ||
            (h.hotelName || h.name) === active.hotelName
          ) || {
            hotelId: active.hotelId || 5,
            hotelName: active.hotelName || 'Hotel Uno',
            name: active.hotelName || 'Hotel Uno'
          };
        } else {
          // If all bookings are completed, cancelled, or not currently active, do not auto-fill!
          setBookingRef('');
          setRoomNumber('');
          setLastName(user?.fullName ? user.fullName.split(' ').slice(-1)[0] : '');
        }
      }

      if (!matchedHotel && hotelIdFromQR) {
        matchedHotel = allHotels.find(h => String(h.hotelId || h.id) === String(hotelIdFromQR));
      }

      if (!matchedHotel) {
        matchedHotel = allHotels.find(h => String(h.hotelId || h.id) === '5') || {
          hotelId: 5,
          hotelName: 'Hotel Uno',
          name: 'Hotel Uno'
        };
      }

      if (bookingIdFromQR) {
        setBookingRef(bookingIdFromQR);
      }
      if (roomFromQR) {
        setRoomNumber(roomFromQR);
      }

      setActiveHotel(matchedHotel);
    });
  }, [user, hotelIdFromQR, bookingIdFromQR, roomFromQR]);

  const hotelDisplayName = activeHotel?.hotelName || activeHotel?.name || 'Hotel Uno';
  const hotelIdResolved = activeHotel?.hotelId || activeHotel?.id || 5;
  const qrPayload = `${typeof window !== 'undefined' ? window.location.origin : 'https://localhost:7038'}/feedback/access?hotelId=${hotelIdResolved}&room=${roomNumber || '6010'}${bookingRef ? `&bookingRef=${bookingRef}` : ''}`;

  const handleSimulateScan = (targetBooking = null) => {
    const target = targetBooking || activeBookings[0] || userBookings[0];
    if (target) {
      setBookingRef(String(target.bookingId));
      setRoomNumber(target.roomNumber || '6010');
      setLastName(user?.fullName ? user.fullName.split(' ').slice(-1)[0] : 'Guest');
      if (target.hotelName) {
        setActiveHotel({
          hotelId: target.hotelId || hotelIdResolved,
          hotelName: target.hotelName,
          name: target.hotelName
        });
      }
      toast.success(`Scanned Room ${target.roomNumber || '6010'} QR code for ${target.hotelName || hotelDisplayName}!`);
    } else {
      setBookingRef('30');
      setRoomNumber('6010');
      toast.success(`Scanned Room 6010 QR code for ${hotelDisplayName}!`);
    }
    setQrModalOpen(false);
    setScannerModalOpen(false);
  };

  const handleVerify = async (e) => {
    e?.preventDefault();
    setIsVerifying(true);
    setStatus('idle');
    setErrorMsg('');

    try {
      if (user?.userId && userBookings.length > 0) {
        const rawInput = bookingRef.trim();
        const numericId = rawInput.replace(/[^0-9]/g, '');

        const found = userBookings.find(b => {
          const bId = String(b.bookingId || b.id || '');
          const formattedRef = `ANA-RES-${bId.padStart(4, '0')}`;
          return (
            bId === rawInput ||
            (numericId && bId === numericId) ||
            formattedRef.toLowerCase() === rawInput.toLowerCase() ||
            `#${bId}` === rawInput ||
            `#${numericId}` === rawInput
          );
        });

        if (!found) {
          setStatus('error');
          setErrorMsg(`We couldn't find a reservation with reference "${bookingRef}" under your account. Please check your Booking # in My Bookings or your Check-In Voucher.`);
          return;
        }

        const validity = validateActiveInStay(found);
        if (!validity.isValid) {
          setStatus('error');
          setErrorMsg(validity.reason);
          return;
        }

        setVerifiedBooking({
          bookingId: found.bookingId,
          hotelId: found.hotelId || hotelIdResolved,
          hotelName: found.hotelName || hotelDisplayName,
          roomNumber: found.roomNumber || roomNumber || '507',
          guestName: user?.fullName || 'Guest'
        });
        setStatus('success');
      } else {
        if (!bookingRef.trim()) {
          setStatus('error');
          setErrorMsg('Please provide your booking reference ID.');
          return;
        }
        setStatus('error');
        setErrorMsg('Please log in with an account having an active in-stay reservation between check-in and check-out dates.');
      }
    } catch {
      setStatus('error');
      setErrorMsg('Could not verify reservation at this time. Please contact the hotel front desk.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSelectActiveBooking = (b) => {
    const validity = validateActiveInStay(b);
    if (!validity.isValid) {
      setStatus('error');
      setErrorMsg(validity.reason);
      return;
    }
    setBookingRef(String(b.bookingId));
    setRoomNumber(b.roomNumber || '507');
    setLastName(user?.fullName ? user.fullName.split(' ').slice(-1)[0] : '');
    setStatus('idle');
    setErrorMsg('');
    if (b.hotelName) {
      setActiveHotel({
        hotelId: b.hotelId || 5,
        hotelName: b.hotelName,
        name: b.hotelName
      });
    }
  };

  const activeBookings = userBookings.filter(b => validateActiveInStay(b).isValid);
  const inactiveBookings = userBookings.filter(b => !validateActiveInStay(b).isValid);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#f8fafc] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden font-['Inter',sans-serif] text-slate-800">
      {/* Ambient Glassmorphism Orbs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] rounded-full bg-blue-200/30 blur-[120px]"></div>
        <div className="absolute top-[60%] -right-[10%] w-[50%] h-[50%] rounded-full bg-sky-200/20 blur-[120px]"></div>
      </div>

      <div className="relative z-10 w-full max-w-lg bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-7 sm:p-10 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
        {/* Brand Header Icon */}
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-[#eff6ff] border border-blue-100 flex items-center justify-center text-[#2563eb] shadow-md shadow-blue-500/10">
            <QrCode className="w-8 h-8" />
          </div>
        </div>

        <div className="text-center mb-7">
          <span className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-[#2563eb] bg-[#eff6ff] px-3 py-1 rounded-full border border-blue-100 inline-block mb-2">
            In-House Guest Verification
          </span>
          <h1 className="font-['Inter',sans-serif] text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            Guest Feedback Access
          </h1>
          <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-1 max-w-sm mx-auto">
            Scan room QR code or verify your active reservation to submit immediate in-stay feedback.
          </p>
          <div className="mt-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600">
            <Bed className="w-3.5 h-3.5 text-[#2563eb]" />
            <span>{hotelDisplayName}</span>
          </div>
        </div>

        {/* QR Access & Scanner Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <button
            type="button"
            onClick={() => setScannerModalOpen(true)}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-50 text-[#2563eb] border border-blue-200 hover:bg-blue-100 transition-all text-xs font-bold cursor-pointer shadow-xs"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Scan Room QR</span>
          </button>
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 transition-all text-xs font-bold cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-slate-600" />
            <span>View Room QR Stand</span>
          </button>
        </div>

        {/* How It Works Explainer Accordion */}
        <div className="mb-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setProcessGuideOpen(!processGuideOpen)}
            className="w-full p-3 flex items-center justify-between text-left font-bold text-slate-700 hover:bg-slate-100/60 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Smartphone className="w-3.5 h-3.5 text-[#2563eb]" />
              <span>How In-Stay QR Feedback Works</span>
            </span>
            {processGuideOpen ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
          </button>
          {processGuideOpen && (
            <div className="p-3.5 pt-0 text-[11px] text-slate-600 space-y-2 border-t border-slate-200/60 font-medium">
              <div className="flex items-start gap-2 pt-2">
                <span className="w-4 h-4 rounded-full bg-blue-100 text-[#2563eb] font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">1</span>
                <p><strong>Scan In-Room QR Code:</strong> Each hotel room (table tent or keycard sleeve) provides an AnaCom QR code with direct access to this feedback interface.</p>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-100 text-[#2563eb] font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">2</span>
                <p><strong>Verify Active In-Stay:</strong> Confirms your stay dates (must be between check-in and checkout) so only accommodated guests submit live room concerns.</p>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-100 text-[#2563eb] font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">3</span>
                <p><strong>Submit with Multilingual AI:</strong> Type your issue in English, Tagalog, or Bisaya with optional photo. BERT NLP translates and classifies urgency in real time.</p>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-100 text-[#2563eb] font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">4</span>
                <p><strong>Real-Time Front-Desk Dispatch:</strong> Hotel operations triage within the 18-min SLA; track resolution stages live at <Link to="/feedback/status" className="text-[#2563eb] underline font-bold">/feedback/status</Link>.</p>
              </div>
            </div>
          )}
        </div>

        {status !== 'success' ? (
          <div className="space-y-5">
            {/* Active In-Stay Reservations List */}
            {activeBookings.length > 0 ? (
              <div className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-800 block mb-2">
                  Found Your Active In-Stay Reservations
                </span>
                <div className="space-y-1.5">
                  {activeBookings.map((b) => (
                    <button
                      key={b.bookingId}
                      type="button"
                      onClick={() => handleSelectActiveBooking(b)}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-center justify-between transition-all cursor-pointer ${String(b.bookingId) === bookingRef
                          ? 'bg-white border-[#2563eb] shadow-xs'
                          : 'bg-white/70 border-slate-200 hover:border-blue-300'
                        }`}
                    >
                      <div>
                        <span className="font-bold text-slate-900">Booking #{b.bookingId}</span>
                        <span className="text-slate-700 font-semibold ml-2">&bull; {b.hotelName || hotelDisplayName}</span>
                        <span className="text-slate-500 ml-2">Room {b.roomNumber || '507'}</span>
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100">
                        {b.status} (In-House)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : userBookings.length > 0 ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-amber-900">No Active In-Stay Reservation</h4>
                    <p className="text-[11px] text-amber-700 mt-0.5 leading-relaxed">
                      You cannot submit feedback when your booking is completed or inactive. In-stay guest feedback can only be submitted during an active stay (from check-in to check-out date).
                    </p>
                  </div>
                </div>

                {inactiveBookings.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-amber-200/60 space-y-1.5">
                    <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
                      Past / Inactive Stays:
                    </span>
                    {inactiveBookings.map(b => (
                      <div key={b.bookingId} className="flex items-center justify-between p-2 rounded-xl bg-white/60 border border-amber-200/60 text-xs text-slate-600">
                        <span>Booking #{b.bookingId} &bull; {b.hotelName || hotelDisplayName}</span>
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                          {b.status === 'Completed' ? 'Completed (Stay Ended)' : b.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
                    Booking Reference ID
                  </label>
                  <Link
                    to="/guest/bookings"
                    className="text-[11px] font-bold text-[#2563eb] hover:underline"
                  >
                    Find in My Bookings →
                  </Link>
                </div>
                <input
                  type="text"
                  value={bookingRef}
                  onChange={(e) => setBookingRef(e.target.value)}
                  placeholder="e.g. 30 or ANA-RES-0030"
                  className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100 transition-all placeholder-slate-400"
                  required
                />
                <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                  Found on your <strong>Check-In Voucher</strong> as <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700 font-mono text-[10px]">Confirmation Ref: ANA-RES-00XX</code> or as your <strong className="text-slate-700">Booking #</strong> under <Link to="/guest/bookings" className="text-[#2563eb] font-semibold hover:underline">My Bookings</Link>.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Room Number
                  </label>
                  <input
                    type="text"
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="e.g. 507"
                    className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100 transition-all placeholder-slate-400"
                  />
                </div>

                <div>
                  <label className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Guest Last Name
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Cruz"
                    className="w-full bg-slate-50/80 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100 transition-all placeholder-slate-400"
                  />
                </div>
              </div>

              {status === 'error' && (
                <div className="flex items-start gap-2.5 text-rose-600 text-xs bg-rose-50 p-3.5 rounded-xl border border-rose-100 animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="font-medium">{errorMsg}</span>
                </div>
              )}

              {status === 'not_checked_in' && (
                <div className="flex items-start gap-2.5 text-amber-700 text-xs bg-amber-50 p-3.5 rounded-xl border border-amber-200 animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                  <span className="font-medium">{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isVerifying}
                className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold py-3.5 px-6 rounded-xl text-xs transition-all flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
              >
                {isVerifying ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>Verifying Reservation...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Verify Stay & Continue</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Already submitted an issue?</span>
              <Link to="/feedback/status" className="font-bold text-[#2563eb] hover:underline flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Track Status</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-6 py-4 animate-fade-in">
            <div className="mx-auto w-20 h-20 bg-emerald-50 rounded-2xl flex items-center justify-center border border-emerald-100 text-emerald-600 shadow-md shadow-emerald-500/10">
              <CheckCircle2 className="w-10 h-10 text-emerald-500" />
            </div>

            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100">
                Verified In-House Reservation
              </span>
              <h3 className="font-['Inter',sans-serif] text-xl font-black text-slate-900 mt-2 mb-1">
                Access Granted
              </h3>
              <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                Welcome, <span className="font-bold text-slate-800">{verifiedBooking?.guestName}</span>. Your stay at <span className="font-bold text-slate-800">{verifiedBooking?.hotelName}</span> (Room {verifiedBooking?.roomNumber}) has been verified.
              </p>
            </div>

            <button
              onClick={() => navigate(`/feedback/submit?bookingId=${verifiedBooking?.bookingId || '29'}&hotelId=${verifiedBooking?.hotelId || '5'}&roomNumber=${verifiedBooking?.roomNumber || '507'}`)}
              className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold py-3.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Proceed to Feedback Submission</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* ─── MODAL 1: Hotel In-Room QR Code Stand Display ─── */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl border border-slate-100 text-center relative animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setQrModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-full cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* In-Room Acrylic Standee Badge */}
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563eb] border border-blue-100 flex items-center justify-center mx-auto mb-3 shadow-xs">
              <QrCode className="w-6 h-6" />
            </div>

            <span className="text-[10px] font-black uppercase tracking-wider text-[#2563eb] bg-[#eff6ff] px-2.5 py-1 rounded-full border border-blue-100 inline-block mb-1">
              Hotel In-Room Table Tent
            </span>
            <h3 className="font-['Inter',sans-serif] text-base font-black text-slate-900 tracking-tight">
              {hotelDisplayName}
            </h3>
            <p className="text-xs font-semibold text-slate-500 mb-4">
              Room {roomNumber || '6010'} &bull; Instant Feedback Stand
            </p>

            {/* Live Crisp QR Code Box */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 inline-block mx-auto mb-4 shadow-inner">
              <div className="p-3 bg-white rounded-xl shadow-xs">
                <QRCodeSVG
                  value={qrPayload}
                  size={160}
                  level="H"
                  fgColor="#0f172a"
                />
              </div>
              <span className="text-[10px] font-extrabold uppercase text-slate-700 tracking-wider block mt-2.5">
                Scan With Mobile Camera
              </span>
              <span className="text-[9px] text-slate-400 font-medium block">
                Direct mobile link to room triage
              </span>
            </div>

            <p className="text-[11px] text-slate-500 font-medium leading-relaxed mb-4">
              Point your smartphone camera at this screen or click below to simulate scanning this in-room QR stand.
            </p>

            <button
              type="button"
              onClick={() => handleSimulateScan()}
              className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold py-3 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Simulate Scanning Room QR</span>
            </button>
          </div>
        </div>
      )}

      {/* ─── MODAL 2: Camera Viewfinder / QR Scanner ─── */}
      {scannerModalOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
          onClick={() => setScannerModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-slate-100 text-center relative animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setScannerModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-full cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563eb] border border-blue-100 flex items-center justify-center mx-auto mb-3 shadow-xs">
              <Camera className="w-6 h-6" />
            </div>

            <h3 className="font-['Inter',sans-serif] text-base font-black text-slate-900 tracking-tight mb-1">
              Scan Room QR Code
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Point device camera at the hotel room card stand
            </p>

            {/* Simulated Viewfinder */}
            <div className="relative w-52 h-52 mx-auto rounded-2xl bg-slate-950 flex items-center justify-center overflow-hidden mb-4 border-2 border-slate-800">
              {/* Corner brackets */}
              <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-[#2563eb]"></div>
              <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-[#2563eb]"></div>
              <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-[#2563eb]"></div>
              <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-[#2563eb]"></div>

              {/* Pulsing scan laser */}
              <div className="absolute left-0 right-0 h-0.5 bg-blue-500 shadow-[0_0_12px_#3b82f6] animate-pulse"></div>

              <div className="text-center p-4">
                <QrCode className="w-12 h-12 text-slate-600 mx-auto mb-2 opacity-50" />
                <span className="text-[11px] text-slate-400 font-bold block">
                  Align In-Room QR Code Inside Frame
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSimulateScan()}
              className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold py-3 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Simulate Detection of Room QR</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default GuestComplaintAccess;
