import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  MapPin, Star, Wifi, Calendar, Users, DollarSign,
  Grid, Award, CheckCircle, Flag, Loader2, Bed, Check, ArrowRight, ShieldCheck, AlertCircle, ArrowLeft,
  X, ChevronLeft, ChevronRight, Image as ImageIcon, Camera, Eye,
  Snowflake, ShowerHead, Bath, Tv, User, Lock, Clock, AlertTriangle
} from 'lucide-react';
import { fetchHotelById, fetchReviews, submitReview, fetchRoomAvailability, fetchUserBookings } from '../../api/anacomApi';
import { findActiveCheckInForHotel, getReviewEligibilityForHotel } from '../../utils/bookingValidation';
import { ReviewCard } from '../../components/ReviewCard';
import { AIAnalysisPanel } from '../../components/AIAnalysisPanel';
import { useAuth } from '../../utils/authContext';
import { analyzeSentiment } from '../../utils/sentimentAnalysis';
import { calculatePointsForReview, calculatePointsForBooking } from '../../utils/loyaltySystem';
import { toast } from 'sonner';

export function HotelDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [hotel, setHotel] = useState(null);
  const [reviewsList, setReviewsList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Default dates: tomorrow -> 3 days from tomorrow
  const tomorrow = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }, []);

  const threeDaysLater = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  }, []);

  const [checkIn, setCheckIn] = useState(tomorrow);
  const [checkOut, setCheckOut] = useState(threeDaysLater);
  const [guests, setGuests] = useState(2);
  const [roomAvailability, setRoomAvailability] = useState([]);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState(null);

  // Agoda-style Room Photo Modal & Lightbox state
  const [selectedRoomForPhotos, setSelectedRoomForPhotos] = useState(null);
  const [roomActivePhotoIdx, setRoomActivePhotoIdx] = useState(0);
  const [activePreviewByRoom, setActivePreviewByRoom] = useState({});

  const [showReviewForm, setShowReviewForm] = useState(false);
  const [newReview, setNewReview] = useState({ rating: 5, comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [userBookings, setUserBookings] = useState([]);

  // Fetch logged-in user bookings to determine in-house stay eligibility
  useEffect(() => {
    if (user?.userId || user?.id) {
      const uid = user.userId || user.id;
      fetchUserBookings(uid)
        .then(data => setUserBookings(Array.isArray(data) ? data : []))
        .catch(() => setUserBookings([]));
    } else {
      setUserBookings([]);
    }
  }, [user]);

  // Check review eligibility: guest can write a review after the end date of their reservation (checkout),
  // but only for 2 days after their stay (e.g. stay dated 23 to 25 -> can review until date 27).
  const reviewEligibility = useMemo(() => {
    return getReviewEligibilityForHotel(userBookings, id);
  }, [userBookings, id]);

  const canWriteReview = reviewEligibility.canReview || user?.role?.toLowerCase() === 'admin';

  // Live Rating vs. Text Sentiment Discrepancy Detection (Rating-Sentiment Incongruence)
  const ratingSentimentMismatch = useMemo(() => {
    if (!newReview.comment || !newReview.comment.trim() || newReview.comment.trim().length < 6) return null;
    const { sentiment } = analyzeSentiment(newReview.comment);
    const r = Number(newReview.rating);

    if (r >= 4 && sentiment === 'negative') {
      return {
        type: 'high_rating_negative_text',
        title: 'Rating & Sentiment Discrepancy Detected',
        message: `You selected a high rating (${r} Stars), but your comment contains negative or critical remarks. Did you mean to select a lower rating, or is this intentional?`
      };
    }
    if (r <= 2 && sentiment === 'positive') {
      return {
        type: 'low_rating_positive_text',
        title: 'Rating & Sentiment Discrepancy Detected',
        message: `You selected a low rating (${r} Star), but your comment expresses positive praise. Did you mean to give a 5-star rating?`
      };
    }
    return null;
  }, [newReview.rating, newReview.comment]);

  // Load Hotel & Reviews
  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetchHotelById(id).catch(err => {
        console.error('Error fetching hotel from DB:', err);
        return null;
      }),
      fetchReviews().catch(err => {
        console.error('Error fetching reviews:', err);
        return [];
      })
    ]).then(([hotelData, allReviewsData]) => {
      if (hotelData) {
        setHotel(hotelData);
      }
      const rawReviews = Array.isArray(allReviewsData) ? allReviewsData : (allReviewsData?.value || []);
      const hotelRev = rawReviews.filter(r => String(r.hotelId) === String(id));
      setReviewsList(hotelRev);
      setLoading(false);
    });
  }, [id]);

  // Load room availability for this hotel & date range
  useEffect(() => {
    if (!id || !checkIn || !checkOut) return;
    setLoadingAvailability(true);
    fetchRoomAvailability(id, checkIn, checkOut, guests)
      .then(data => {
        const list = Array.isArray(data) ? data : [];
        setRoomAvailability(list);
        if (list.length > 0) {
          // Select first available room type or maintain existing selection
          const stillAvailable = list.find(r => r.roomTypeId === selectedRoomTypeId && r.isAvailable);
          if (!stillAvailable) {
            const firstAvail = list.find(r => r.isAvailable) || list[0];
            setSelectedRoomTypeId(firstAvail.roomTypeId);
          }
        }
      })
      .catch(err => {
        console.error('Failed to fetch room availability:', err);
      })
      .finally(() => {
        setLoadingAvailability(false);
      });
  }, [id, checkIn, checkOut, guests]);

  const hotelReviews = reviewsList;

  const getDays = () => {
    if (!checkIn || !checkOut) return 0;
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    return Math.max(0, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  };
  const nights = getDays();

  const selectedRoomType = roomAvailability.find(r => r.roomTypeId === selectedRoomTypeId) || roomAvailability[0];

  const currentPricePerNight = selectedRoomType ? Number(selectedRoomType.pricePerNight) : (hotel?.pricePerNight || 2000);
  const totalStayAmount = currentPricePerNight * Math.max(1, nights);

  const allHotelImages = useMemo(() => {
    const list = [];
    if (hotel?.image) list.push(hotel.image);
    if (Array.isArray(hotel?.images)) {
      hotel.images.forEach(img => {
        if (img && !list.includes(img)) list.push(img);
      });
    }
    if (Array.isArray(roomAvailability)) {
      roomAvailability.forEach(rt => {
        if (rt.imageUrl && !list.includes(rt.imageUrl)) list.push(rt.imageUrl);
      });
    }
    return list.length > 0 ? list : [hotel?.image || '/images/hotels/marcopolo_exterior.jpg'];
  }, [hotel, roomAvailability]);

  const displayImages = [0, 1, 2, 3].map(i => allHotelImages[i % allHotelImages.length]);

  useEffect(() => {
    if (!galleryOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setGalleryOpen(false);
      if (e.key === 'ArrowLeft') setActivePhotoIndex(prev => (prev > 0 ? prev - 1 : allHotelImages.length - 1));
      if (e.key === 'ArrowRight') setActivePhotoIndex(prev => (prev < allHotelImages.length - 1 ? prev + 1 : 0));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [galleryOpen, allHotelImages.length]);

  const selectedRoomPhotos = useMemo(() => {
    if (!selectedRoomForPhotos) return [];
    let list = [];
    if (Array.isArray(selectedRoomForPhotos.images)) {
      list = [...selectedRoomForPhotos.images];
    } else if (typeof selectedRoomForPhotos.images === 'string' && selectedRoomForPhotos.images.trim()) {
      try {
        list = JSON.parse(selectedRoomForPhotos.images);
      } catch {
        list = [selectedRoomForPhotos.images];
      }
    }
    if (selectedRoomForPhotos.imageUrl && !list.includes(selectedRoomForPhotos.imageUrl)) {
      list.unshift(selectedRoomForPhotos.imageUrl);
    }
    if (list.length === 0) {
      list = [hotel?.image || '/images/hotels/dleonor_bedroom.jpg'];
    }
    return list;
  }, [selectedRoomForPhotos, hotel]);

  useEffect(() => {
    if (!selectedRoomForPhotos) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedRoomForPhotos(null);
      if (e.key === 'ArrowLeft') setRoomActivePhotoIdx(prev => (prev > 0 ? prev - 1 : selectedRoomPhotos.length - 1));
      if (e.key === 'ArrowRight') setRoomActivePhotoIdx(prev => (prev < selectedRoomPhotos.length - 1 ? prev + 1 : 0));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedRoomForPhotos, selectedRoomPhotos.length]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-[#0095ff] animate-spin" />
        <p className="text-sm font-semibold text-slate-500">Loading property from database...</p>
      </div>
    );
  }

  if (!hotel || hotel.isArchived) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {!hotel ? 'Hotel not found' : 'Property Currently Unavailable'}
          </h2>
          <p className="text-gray-500 mb-4 text-sm">
            {!hotel ? 'The requested property could not be found.' : 'This property has been archived and is not accepting bookings.'}
          </p>
          <button
            onClick={() => navigate('/hotels')}
            className="text-blue-600 hover:underline font-semibold cursor-pointer"
          >
            Return to hotels
          </button>
        </div>
      </div>
    );
  }

  const handleProceedToCheckout = (chosenType = null) => {
    const targetType = chosenType || selectedRoomType;

    if (!checkIn || !checkOut || nights <= 0) {
      toast.error('Please select valid check-in and check-out dates.');
      return;
    }

    if (!targetType || !targetType.isAvailable) {
      toast.error('The selected room type is sold out for these dates. Please choose another option.');
      return;
    }

    const price = Number(targetType.pricePerNight);
    const total = price * nights;

    // Navigate to Agoda-style checkout page
    navigate('/checkout', {
      state: {
        hotel,
        roomType: targetType,
        roomId: targetType.availableRoomIds?.[0] || null,
        checkIn,
        checkOut,
        nights,
        guests,
        pricePerNight: price,
        totalAmount: total,
      },
    });
  };

  const handleSubmitReview = async () => {
    if (!isAuthenticated) {
      toast.error('Please sign in to submit a review.');
      navigate('/login');
      return;
    }

    const isAdmin = user?.role?.toLowerCase() === 'admin';
    if (!canWriteReview) {
      toast.error(reviewEligibility.reason || 'You can only write a guest review after the end date of your reservation and within 2 days after your stay.');
      return;
    }

    if (!newReview.comment.trim()) {
      toast.error('Please write a review comment');
      return;
    }

    setSubmittingReview(true);
    try {
      const payload = {
        hotelId: parseInt(id, 10),
        userId: user?.id || user?.userId || 0,
        bookingId: reviewEligibility.booking?.bookingId || (userBookings.find(b => String(b.hotelId) === String(id))?.bookingId) || null,
        rating: Number(newReview.rating) || 5,
        comment: newReview.comment.trim(),
        language: 'auto'
      };

      const createdReview = await submitReview(payload);
      const sentiment = analyzeSentiment(newReview.comment);
      const pointsEarned = calculatePointsForReview(newReview.comment);

      toast.success(
        `Review submitted and recorded! 🎉 You earned ${pointsEarned} loyalty points!`,
        { duration: 5000 }
      );

      // Prepend newly created review to the local reviews list
      setReviewsList(prev => [createdReview, ...prev]);

      // Re-fetch hotel to get updated rating and totalReviews from database
      fetchHotelById(id).then(updated => {
        if (updated) setHotel(updated);
      }).catch(console.error);

      setShowReviewForm(false);
      setNewReview({ rating: 5, comment: '' });
    } catch (err) {
      console.error('Failed to submit review:', err);
      toast.error(err.message || 'Failed to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="min-h-screen bg-white font-['Inter',sans-serif] pb-20 pt-6">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">

        {/* Navigation Breadcrumb / Back */}
        <div className="mb-4">
          <button
            onClick={() => {
              if (window.history.length > 2) {
                navigate(-1);
              } else {
                navigate(user?.role === 'Guest' || user?.role === 'User' ? '/guest/hotels' : '/hotels');
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-blue-600 transition-colors cursor-pointer bg-slate-50 hover:bg-slate-100 border border-slate-200/80 px-3 py-1.5 rounded-full"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{user?.role === 'Guest' || user?.role === 'User' ? 'Back to Guest Stays' : 'Back to Hotels'}</span>
          </button>
        </div>

        {/* Header Title */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-100">
              {hotel.type}
            </span>
            <span className="text-xs text-slate-500 font-medium">· {hotel.city}, {hotel.country}</span>
          </div>
          <h1 className="text-[26px] font-extrabold text-slate-900 mb-1 leading-tight">{hotel.name}</h1>
          <p className="text-xs text-slate-500 flex items-center gap-1 font-medium">
            <MapPin className="w-3.5 h-3.5 text-slate-400" /> {hotel.location || hotel.address}
          </p>
        </div>

        {/* Photo Gallery Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 md:grid-rows-2 gap-2 h-[280px] md:h-[420px] rounded-2xl overflow-hidden relative mb-10 shadow-sm border border-slate-100">
          <div
            onClick={() => { setActivePhotoIndex(0); setGalleryOpen(true); }}
            className="md:col-span-2 md:row-span-2 h-full cursor-pointer relative group overflow-hidden"
          >
            <img
              src={hotel.image}
              alt={hotel.name}
              className="w-full h-full object-cover group-hover:scale-[1.02] group-hover:brightness-95 transition-all duration-300"
            />
            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <span className="bg-black/70 text-white text-xs font-bold px-3 py-1.5 rounded-full backdrop-blur-xs flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" /> View Photo
              </span>
            </div>
          </div>
          {displayImages.map((img, i) => (
            <div
              key={i}
              onClick={() => { setActivePhotoIndex((i + 1) % allHotelImages.length); setGalleryOpen(true); }}
              className="hidden md:block h-full cursor-pointer relative group overflow-hidden"
            >
              <img
                src={img}
                alt={`${hotel.name} detail ${i}`}
                className="w-full h-full object-cover group-hover:scale-105 group-hover:brightness-95 transition-all duration-300"
              />
              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                <span className="bg-black/70 text-white text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur-xs">
                  View
                </span>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => { setActivePhotoIndex(0); setGalleryOpen(true); }}
            className="absolute bottom-5 right-5 bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-white hover:shadow-lg transition-all shadow-md z-10 cursor-pointer group"
          >
            <Grid className="w-4 h-4 text-blue-600 group-hover:scale-110 transition-transform" />
            <span>Show all {allHotelImages.length} photos</span>
          </button>
        </div>

        {/* Content & Sidebar */}
        <div className="grid lg:grid-cols-3 gap-10 lg:gap-14">

          {/* Left Column - Details & Room Selection */}
          <div className="lg:col-span-2 space-y-8">

            {/* Guest Favorite Banner */}
            {hotel.rating >= 4.5 && (
              <div className="border border-amber-200/80 bg-gradient-to-r from-amber-50/50 to-orange-50/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5" strokeWidth={2.2} />
                  </div>
                  <div>
                    <p className="font-extrabold text-slate-900 text-sm">Guest Favorite</p>
                    <p className="text-slate-500 text-xs mt-0.5">Top-rated property in {hotel.city} with verified reviews.</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 border-t sm:border-t-0 sm:border-l border-amber-200/60 pt-3 sm:pt-0 sm:pl-4">
                  <div className="text-center">
                    <div className="text-lg font-black text-slate-900">{hotel.rating}</div>
                    <div className="flex gap-0.5 justify-center mt-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={`w-2.5 h-2.5 ${i < Math.floor(hotel.rating) ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'}`} />
                      ))}
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-black text-slate-900">{hotel.totalReviews}</div>
                    <div className="text-[11px] font-bold text-slate-500 underline mt-0.5">Reviews</div>
                  </div>
                </div>
              </div>
            )}

            {/* ═════════════════════════════════════════════════════════
                AGODA-LIKE ROOM AVAILABILITY & SELECTION SECTION
                (Directly connected to /partner/rooms data for THIS property)
            ═════════════════════════════════════════════════════════ */}
            <div id="rooms-section" className="border border-slate-200/80 rounded-2xl p-6 bg-slate-50/50 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <Bed className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">Available Rooms & Rates</h2>
                    <p className="text-xs text-slate-500">Live availability from {hotel.name} inventory</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-600 bg-white border border-slate-200 px-3.5 py-1.5 rounded-full w-fit shrink-0 shadow-2xs">
                  {nights} {nights === 1 ? 'Night' : 'Nights'} Stay ({checkIn} → {checkOut})
                </span>
              </div>

              {loadingAvailability ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                  <p className="text-xs font-bold text-slate-500">Checking live room availability...</p>
                </div>
              ) : roomAvailability.length === 0 ? (
                <div className="py-10 text-center bg-white rounded-xl border border-slate-200 p-6">
                  <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-800">No rooms listed for this property</p>
                  <p className="text-xs text-slate-500 mt-1">Please check back later or contact the front desk.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {roomAvailability.map((rt) => {
                    const isSelected = selectedRoomTypeId === rt.roomTypeId;
                    const price = Number(rt.pricePerNight);
                    const totalForStay = price * nights;
                    const rawAmenities = Array.isArray(rt.amenities)
                      ? rt.amenities
                      : (rt.amenities ? String(rt.amenities).split(',') : []);
                    const cleanAmenities = rawAmenities.map(a => typeof a === 'string' ? a.trim() : a).filter(Boolean);

                    // Resolve photos
                    let roomImgs = [];
                    if (Array.isArray(rt.images)) roomImgs = [...rt.images];
                    else if (typeof rt.images === 'string' && rt.images.trim()) {
                      try { roomImgs = JSON.parse(rt.images); } catch { roomImgs = [rt.images]; }
                    }
                    if (rt.imageUrl && !roomImgs.includes(rt.imageUrl)) {
                      roomImgs.unshift(rt.imageUrl);
                    }
                    roomImgs = roomImgs.filter(Boolean);
                    if (roomImgs.length === 0) {
                      roomImgs = [
                        '/images/hotels/hotel_uno_room.jpg',
                        '/images/hotels/hotel_uno_bathroom.jpg',
                        '/images/hotels/hotel_uno_exterior.jpg'
                      ];
                    }

                    // Active cover photo
                    const activeCover = activePreviewByRoom[rt.roomTypeId]
                      || roomImgs.find(img => img.includes('room') || img.includes('bedroom'))
                      || roomImgs[0];

                    // 3 Thumbnails
                    const thumbnailList = roomImgs.slice(0, 3);
                    const fallbacks = [
                      '/images/hotels/hotel_uno_bathroom.jpg',
                      '/images/hotels/hotel_uno_exterior.jpg',
                      '/images/hotels/hotel_uno_desk.jpg'
                    ];
                    for (const fb of fallbacks) {
                      if (!thumbnailList.includes(fb) && thumbnailList.length < 3) {
                        thumbnailList.push(fb);
                      }
                    }

                    // Helper to get amenity icon and clean label
                    const getAmenityInfo = (str) => {
                      const lower = String(str || '').toLowerCase();
                      let IconComp = Check;
                      if (lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('internet')) {
                        IconComp = Wifi;
                      } else if (lower.includes('ac') || lower.includes('air') || lower.includes('condition')) {
                        IconComp = Snowflake;
                      } else if (lower.includes('bed') || lower.includes('queen') || lower.includes('king') || lower.includes('single') || lower.includes('double')) {
                        IconComp = Bed;
                      } else if (lower.includes('bath') || lower.includes('shower') || lower.includes('toilet')) {
                        IconComp = ShowerHead;
                      } else if (lower.includes('tv') || lower.includes('cable')) {
                        IconComp = Tv;
                      }
                      return { IconComp, label: str };
                    };

                    // Pick 4 tall amenity cards matching user's layout (Wi-Fi, AC, Bed, Bath)
                    const wifiItem = cleanAmenities.find(a => a.toLowerCase().includes('wi-fi') || a.toLowerCase().includes('wifi')) || 'Wi-Fi';
                    const acItem = cleanAmenities.find(a => a.toLowerCase().includes('ac') || a.toLowerCase().includes('air')) || 'AC';
                    const bedItem = cleanAmenities.find(a => a.toLowerCase().includes('bed')) || (rt.capacity > 2 ? 'Double Bed' : 'Single Bed');
                    const bathItem = cleanAmenities.find(a => a.toLowerCase().includes('bath') || a.toLowerCase().includes('shower')) || 'Private Bath';

                    const primaryCards = [wifiItem, acItem, bedItem, bathItem];

                    // Secondary amenities (like extra bed tag or other inclusions)
                    const secondaryCards = cleanAmenities.filter(a => !primaryCards.includes(a));
                    if (secondaryCards.length === 0 && bedItem) {
                      secondaryCards.push(bedItem);
                    }

                    return (
                      <div
                        key={rt.roomTypeId}
                        onClick={() => setSelectedRoomTypeId(rt.roomTypeId)}
                        className={`p-6 sm:p-7 rounded-[28px] border transition-all cursor-pointer bg-white ${isSelected
                          ? 'border-blue-600 shadow-md ring-2 ring-blue-500/15'
                          : 'border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
                          }`}
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7 items-start">
                          {/* Left Column: Photos & Thumbnails */}
                          <div className="flex flex-col">
                            {/* Main Room Photo */}
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedRoomForPhotos(rt);
                                setRoomActivePhotoIdx(0);
                              }}
                              className="w-full aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 group relative cursor-pointer shadow-2xs hover:shadow-md transition-all"
                              title="Click to view high-resolution gallery"
                            >
                              <img
                                src={activeCover}
                                alt={rt.typeName}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <span className="bg-white/95 text-slate-900 text-xs font-bold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 transform translate-y-1 group-hover:translate-y-0 transition-transform">
                                  <Eye className="w-3.5 h-3.5 text-blue-600" />
                                  View Full Gallery
                                </span>
                              </div>
                            </div>

                            {/* 3 Thumbnails Strip */}
                            <div className="grid grid-cols-3 gap-2.5 mt-3">
                              {thumbnailList.map((thumbImg, tIdx) => {
                                const isThumbActive = activeCover === thumbImg;
                                return (
                                  <div
                                    key={tIdx}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActivePreviewByRoom(prev => ({ ...prev, [rt.roomTypeId]: thumbImg }));
                                    }}
                                    className={`aspect-square rounded-xl overflow-hidden bg-slate-100 border-2 cursor-pointer transition-all ${isThumbActive
                                        ? 'border-blue-600 ring-2 ring-blue-500/20'
                                        : 'border-slate-200/90 hover:border-slate-400'
                                      }`}
                                  >
                                    <img
                                      src={thumbImg}
                                      alt={`${rt.typeName} thumbnail ${tIdx + 1}`}
                                      className="w-full h-full object-cover hover:scale-105 transition-transform"
                                    />
                                  </div>
                                );
                              })}
                            </div>

                            {/* Centered Underlined "See photos & room details" link */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedRoomForPhotos(rt);
                                setRoomActivePhotoIdx(0);
                              }}
                              className="w-full text-center text-xs sm:text-sm font-semibold text-slate-900 underline hover:text-blue-600 mt-3.5 cursor-pointer block"
                            >
                              See photos & room details
                            </button>
                          </div>

                          {/* Right Column: Title, Badges, Amenities, Pricing & CTA */}
                          <div className="flex flex-col justify-between h-full space-y-4">
                            <div>
                              {/* Room Title */}
                              <h3 className="text-2xl sm:text-[26px] font-black text-slate-900 tracking-tight leading-tight mb-3">
                                {rt.typeName}
                              </h3>

                              {/* Badges Row */}
                              <div className="flex flex-wrap items-center gap-2.5 mb-4">
                                {rt.isAvailable ? (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-[#eaf8f0] text-[#1d7c4d] border border-[#c6eed5]">
                                    <Check className="w-3.5 h-3.5 text-[#1d7c4d]" strokeWidth={2.5} />
                                    Available · {rt.availableRoomsCount} {rt.availableRoomsCount === 1 ? 'room' : 'rooms'} left
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                    Sold Out
                                  </span>
                                )}

                                <span className="inline-flex items-center gap-2 text-xs font-bold px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 text-slate-700">
                                  <User className="w-3.5 h-3.5 text-slate-500" /> Max {rt.capacity || 1} {rt.capacity === 1 ? 'Guest' : 'Guests'}
                                </span>
                              </div>

                              {/* Amenities Heading & Cards */}
                              <div className="mb-4">
                                <h4 className="text-sm font-bold text-slate-800 mb-2.5">
                                  Amenities
                                </h4>

                                {/* 4 Tall Icon Cards */}
                                <div className="grid grid-cols-4 gap-2">
                                  {primaryCards.map((item, idx) => {
                                    const { IconComp, label } = getAmenityInfo(item);
                                    return (
                                      <div
                                        key={idx}
                                        className="border border-slate-200 rounded-xl p-2.5 sm:p-3 flex flex-col items-center justify-center gap-1.5 text-center bg-white shadow-2xs min-h-[72px]"
                                      >
                                        <IconComp className="w-5 h-5 text-slate-700" strokeWidth={1.8} />
                                        <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                                          {label}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>

                                {/* Secondary Amenities Horizontal Chips */}
                                {secondaryCards.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-2 mt-2.5">
                                    {secondaryCards.slice(0, 3).map((item, idx) => {
                                      const { IconComp, label } = getAmenityInfo(item);
                                      return (
                                        <span
                                          key={idx}
                                          className="inline-flex items-center gap-1.5 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white shadow-2xs"
                                        >
                                          <IconComp className="w-3.5 h-3.5 text-slate-500" />
                                          {label}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Pricing & Booking Card */}
                            <div className="space-y-3 pt-1">
                              <div className="bg-[#f0f5fd] border border-blue-100/70 rounded-2xl p-4">
                                <div className="flex items-baseline gap-1.5">
                                  <span className="text-2xl sm:text-3xl font-black text-blue-600">₱{price.toLocaleString()}</span>
                                  <span className="text-sm font-semibold text-slate-500">/ night</span>
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-slate-800 mt-1">
                                  Total for {nights} night(s): ₱{totalForStay.toLocaleString()}
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={!rt.isAvailable}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleProceedToCheckout(rt);
                                }}
                                className={`w-full py-3.5 px-6 rounded-xl font-extrabold text-sm sm:text-base transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs ${rt.isAvailable
                                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20 hover:shadow-md'
                                    : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                                  }`}
                              >
                                <span>{rt.isAvailable ? 'Book This Room' : 'Unavailable'}</span>
                                {rt.isAvailable && <ArrowRight className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Description */}
            <div className="border-b border-slate-200 pb-7">
              <h3 className="font-extrabold text-slate-900 text-base mb-2.5">About this property</h3>
              <p className="text-slate-600 leading-relaxed text-xs sm:text-sm whitespace-pre-line font-normal">
                {hotel.description}
              </p>
            </div>

            {/* Features */}
            <div className="border-b border-slate-200 pb-7 space-y-4">
              <h3 className="font-extrabold text-slate-900 text-base">Key Amenities & Services</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(hotel.amenities || []).map((amenity, index) => (
                  <div key={index} className="flex gap-2.5 items-center p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <CheckCircle className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="font-semibold text-slate-800 text-xs">{amenity}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Reviews Section */}
            <div className="pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-lg">Guest Reviews</h3>
                  <p className="text-xs text-slate-500">Verified feedback from real in-house guests</p>
                </div>
                {canWriteReview ? (
                  <button
                    onClick={() => setShowReviewForm(!showReviewForm)}
                    className="bg-[#2563eb] text-white px-4 py-2 rounded-xl font-bold hover:bg-[#1d4ed8] transition-colors text-xs cursor-pointer flex items-center gap-1.5 shadow-sm shadow-blue-500/20"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{showReviewForm ? 'Close Review Form' : 'Write a Review'}</span>
                  </button>
                ) : reviewEligibility.status === 'STAY_NOT_ENDED' ? (
                  <button
                    type="button"
                    onClick={() => toast.info(reviewEligibility.reason)}
                    className="border border-blue-200 bg-blue-50 text-blue-700 px-4 py-2 rounded-xl font-bold hover:bg-blue-100 transition-colors text-xs cursor-pointer flex items-center gap-1.5"
                    title={reviewEligibility.reason}
                  >
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    <span>Review Available After Checkout</span>
                  </button>
                ) : reviewEligibility.status === 'WINDOW_EXPIRED' ? (
                  <button
                    type="button"
                    onClick={() => toast.error(reviewEligibility.reason)}
                    className="border border-slate-200 bg-slate-50 text-slate-400 px-4 py-2 rounded-xl font-bold text-xs cursor-not-allowed flex items-center gap-1.5"
                    title={reviewEligibility.reason}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Review Window Expired</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAuthenticated) {
                        toast.error('Please sign in to write a review.');
                        navigate('/login');
                        return;
                      }
                      toast.error(reviewEligibility.reason);
                    }}
                    className="border border-slate-200 bg-slate-50 text-slate-400 px-4 py-2 rounded-xl font-bold hover:bg-slate-100 hover:text-slate-600 transition-colors text-xs cursor-pointer flex items-center gap-1.5"
                    title="Available after stay checkout (within 2 days)"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Verified Guests Only</span>
                  </button>
                )}
              </div>

              {/* In-House Verification / 2-Day Post-Stay Status Banner */}
              {canWriteReview ? (
                <div className="mb-6 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      <strong>Verified Stay Completed:</strong> Your reservation ended on {reviewEligibility.checkOutDate || 'Checkout'}. Your 2-day guest review window is active until <strong>{reviewEligibility.reviewDeadline}</strong>.
                    </span>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0 self-start sm:self-auto">
                    Eligible to Review
                  </span>
                </div>
              ) : reviewEligibility.status === 'STAY_NOT_ENDED' ? (
                <div className="mb-6 p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 flex items-start gap-2.5 text-xs text-blue-900">
                  <Clock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Review Window Opens After Checkout ({reviewEligibility.checkOutDate})</p>
                    <p className="text-[11px] text-blue-700 mt-0.5">
                      You can write your guest review after the end date of your reservation ({reviewEligibility.checkOutDate}), open for up to 2 days after your stay (until {reviewEligibility.reviewDeadline}).
                    </p>
                  </div>
                </div>
              ) : reviewEligibility.status === 'WINDOW_EXPIRED' ? (
                <div className="mb-6 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-2.5 text-xs text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">2-Day Post-Stay Review Window Expired</p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Your reservation checkout was on {reviewEligibility.checkOutDate}. Reviews must be submitted within 2 days after checkout (window closed on {reviewEligibility.reviewDeadline}).
                    </p>
                  </div>
                </div>
              ) : null}

              {showReviewForm && (
                <div className="mb-8 p-6 bg-slate-50 border border-slate-200 rounded-2xl">
                  {/* Loyalty Points Incentive */}
                  <div className="bg-gradient-to-r from-sky-50 to-blue-50 border border-sky-100 rounded-xl p-4 mb-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-xs">
                          <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                        </div>
                        <span className="text-xs font-bold text-slate-900">Earn Loyalty Points!</span>
                      </div>
                      <span className="text-base font-extrabold text-sky-600">
                        {calculatePointsForReview(newReview.comment)} pts
                      </span>
                    </div>
                  </div>

                  <div className="mb-4">
                    <label className="block text-xs font-bold text-slate-700 mb-2">Rating</label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setNewReview({ ...newReview, rating: star })}
                          className="hover:scale-110 transition-transform focus:outline-none cursor-pointer"
                        >
                          <Star
                            className={`w-7 h-7 ${star <= newReview.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300'
                              }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mb-4">
                    <label className="block text-xs font-bold text-slate-700 mb-2">Your Review</label>
                    <textarea
                      value={newReview.comment}
                      onChange={(e) => setNewReview({ ...newReview, comment: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white font-medium text-xs text-slate-800"
                      rows={3}
                      placeholder="Share your stay experience..."
                    />
                  </div>

                  {newReview.comment.trim() && (
                    <div className="mb-4 border border-slate-200 rounded-xl overflow-hidden bg-white">
                      <AIAnalysisPanel text={newReview.comment} />
                    </div>
                  )}

                  {/* Rating vs. Sentiment Incongruence Real-Time Alert */}
                  {ratingSentimentMismatch && (
                    <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5 animate-fade-in shadow-xs">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-bold text-amber-950">
                            {ratingSentimentMismatch.title}
                          </span>
                          <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200">
                            AI Consistency Check
                          </span>
                        </div>
                        <p className="text-[11px] text-amber-800 leading-relaxed font-medium">
                          {ratingSentimentMismatch.message}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2.5">
                    <button
                      onClick={handleSubmitReview}
                      disabled={submittingReview}
                      className="bg-blue-600 text-white px-5 py-2 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                    >
                      {submittingReview && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{submittingReview ? 'Submitting...' : 'Submit Review'}</span>
                    </button>
                    <button
                      onClick={() => setShowReviewForm(false)}
                      disabled={submittingReview}
                      className="bg-white border border-slate-200 text-slate-700 px-5 py-2 rounded-xl text-xs font-bold hover:bg-slate-50 transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {hotelReviews.length > 0 ? (
                  hotelReviews.map(review => (
                    <ReviewCard key={review.id || review.reviewId} review={review} />
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No reviews recorded yet for this property.</p>
                )}
              </div>
            </div>

          </div>

          {/* Right Column - Booking Card Sticky Box */}
          <div className="lg:col-span-1 relative">
            <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-slate-200/90 p-6 sticky top-24 space-y-4">

              <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="text-2xl font-black text-slate-900">₱{currentPricePerNight.toLocaleString()}</span>
                  <span className="text-slate-500 text-xs font-normal"> / night</span>
                </div>
                {selectedRoomType && (
                  <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                    {selectedRoomType.typeName}
                  </span>
                )}
              </div>

              {/* Date Pickers */}
              <div className="border border-slate-300 rounded-xl overflow-hidden bg-white shadow-2xs">
                <div className="grid grid-cols-2 divide-x divide-slate-300 border-b border-slate-300">
                  {/* Check-in */}
                  <div
                    onClick={() => {
                      const el = document.getElementById('sticky-checkin-input');
                      if (el) {
                        try {
                          el.showPicker();
                        } catch (err) {
                          el.focus();
                        }
                      }
                    }}
                    className="relative p-2.5 sm:px-3 sm:py-2.5 hover:bg-slate-50 cursor-pointer min-w-0 flex flex-col justify-center select-none group"
                  >
                    <label className="block text-[9px] font-black uppercase text-slate-500 tracking-wider mb-0.5 pointer-events-none group-hover:text-blue-600 transition-colors">
                      Check-in
                    </label>
                    <div className="flex items-center justify-between gap-1 pointer-events-none">
                      <span className="text-[12px] sm:text-[13px] font-extrabold text-slate-900 tracking-tight truncate">
                        {(() => {
                          if (!checkIn) return 'Select date';
                          const parts = checkIn.split('-');
                          return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : checkIn;
                        })()}
                      </span>
                      <Calendar className="w-4 h-4 text-slate-700 group-hover:text-blue-600 transition-colors shrink-0" />
                    </div>
                    <input
                      id="sticky-checkin-input"
                      type="date"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                    />
                  </div>

                  {/* Checkout */}
                  <div
                    onClick={() => {
                      const el = document.getElementById('sticky-checkout-input');
                      if (el) {
                        try {
                          el.showPicker();
                        } catch (err) {
                          el.focus();
                        }
                      }
                    }}
                    className="relative p-2.5 sm:px-3 sm:py-2.5 hover:bg-slate-50 cursor-pointer min-w-0 flex flex-col justify-center select-none group"
                  >
                    <label className="block text-[9px] font-black uppercase text-slate-500 tracking-wider mb-0.5 pointer-events-none group-hover:text-blue-600 transition-colors">
                      Checkout
                    </label>
                    <div className="flex items-center justify-between gap-1 pointer-events-none">
                      <span className="text-[12px] sm:text-[13px] font-extrabold text-slate-900 tracking-tight truncate">
                        {(() => {
                          if (!checkOut) return 'Select date';
                          const parts = checkOut.split('-');
                          return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : checkOut;
                        })()}
                      </span>
                      <Calendar className="w-4 h-4 text-slate-700 group-hover:text-blue-600 transition-colors shrink-0" />
                    </div>
                    <input
                      id="sticky-checkout-input"
                      type="date"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      min={checkIn || new Date().toISOString().split('T')[0]}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                    />
                  </div>
                </div>

                <div className="p-2 sm:px-2.5 sm:py-2 hover:bg-slate-50 cursor-pointer">
                  <label className="block text-[9px] font-black uppercase text-slate-900 tracking-wider mb-0.5">Guests</label>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(parseInt(e.target.value, 10))}
                    className="w-full bg-transparent outline-none text-xs font-bold text-slate-800 cursor-pointer appearance-none"
                  >
                    {[1, 2, 3, 4, 5, 6].map(num => (
                      <option key={num} value={num}>{num} {num === 1 ? 'Guest' : 'Guests'}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Room Type Selector in Sticky Box */}
              {roomAvailability.length > 0 && (
                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Room Category</label>
                  <select
                    value={selectedRoomTypeId || ''}
                    onChange={(e) => setSelectedRoomTypeId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none cursor-pointer"
                  >
                    {roomAvailability.map(rt => (
                      <option key={rt.roomTypeId} value={rt.roomTypeId}>
                        {rt.typeName} {rt.isAvailable ? `(₱${Number(rt.pricePerNight).toLocaleString()}/nt)` : '(Sold Out)'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Reserve Button */}
              <button
                type="button"
                onClick={() => handleProceedToCheckout()}
                disabled={!selectedRoomType || !selectedRoomType.isAvailable}
                className={`w-full py-3.5 rounded-xl font-black text-sm transition-all cursor-pointer shadow-md flex items-center justify-center gap-2 ${selectedRoomType && selectedRoomType.isAvailable
                  ? 'bg-[#0095ff] hover:bg-[#0082e6] text-white shadow-blue-500/20'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200 shadow-none'
                  }`}
              >
                <span>{selectedRoomType?.isAvailable ? 'Reserve Now' : 'Select Another Room'}</span>
                {selectedRoomType?.isAvailable && <ArrowRight className="w-4 h-4" />}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-center text-slate-500 text-[11px] pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Instant Confirmation · No immediate charge</span>
              </div>

              {checkIn && checkOut && nights > 0 && (
                <div className="space-y-2.5 border-t border-slate-100 pt-4 text-xs font-medium text-slate-600">
                  <div className="flex justify-between">
                    <span>₱{currentPricePerNight.toLocaleString()} × {nights} {nights === 1 ? 'night' : 'nights'}</span>
                    <span>₱{totalStayAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600">
                    <span>Loyalty Points Earning</span>
                    <span className="font-bold">+{calculatePointsForBooking(totalStayAmount)} pts</span>
                  </div>
                  <div className="border-t border-slate-100 pt-2.5 flex justify-between font-extrabold text-slate-900 text-sm">
                    <span>Total Stay Estimate</span>
                    <span className="text-[#2563eb]">₱{totalStayAmount.toLocaleString()}</span>
                  </div>
                </div>
              )}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('rooms-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  View all rooms for {hotel.name}
                </button>
              </div>

            </div>
          </div>

        </div>
      </div>

      {/* Fullscreen Photo Gallery Lightbox Modal */}
      {galleryOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between animate-in fade-in duration-200"
          onClick={() => setGalleryOpen(false)}
        >
          {/* Top Bar */}
          <div
            className="flex items-center justify-between px-6 py-4 border-b border-white/10 text-white select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-extrabold text-base text-white">{hotel.name}</h3>
              <p className="text-xs text-slate-400">
                Photo {activePhotoIndex + 1} of {allHotelImages.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGalleryOpen(false)}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Close gallery (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Main Photo View Area */}
          <div
            className="relative flex-1 flex items-center justify-center p-4 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Prev Button */}
            {allHotelImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePhotoIndex(prev => (prev > 0 ? prev - 1 : allHotelImages.length - 1));
                }}
                className="absolute left-4 md:left-8 z-10 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/20 transition-all hover:scale-105 cursor-pointer shadow-lg"
                title="Previous photo (←)"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* Photo Container */}
            <div className="max-w-5xl max-h-[70vh] w-full h-full flex items-center justify-center">
              <img
                src={allHotelImages[activePhotoIndex]}
                alt={`${hotel.name} photo ${activePhotoIndex + 1}`}
                className="max-h-[70vh] max-w-full object-contain rounded-xl shadow-2xl transition-all duration-200 select-none"
              />
            </div>

            {/* Next Button */}
            {allHotelImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePhotoIndex(prev => (prev < allHotelImages.length - 1 ? prev + 1 : 0));
                }}
                className="absolute right-4 md:right-8 z-10 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/20 transition-all hover:scale-105 cursor-pointer shadow-lg"
                title="Next photo (→)"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Bottom Thumbnail Strip */}
          <div
            className="p-4 border-t border-white/10 bg-black/60 overflow-x-auto flex items-center justify-center gap-3 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {allHotelImages.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActivePhotoIndex(idx)}
                className={`relative w-16 h-12 md:w-20 md:h-14 rounded-lg overflow-hidden shrink-0 transition-all cursor-pointer ${idx === activePhotoIndex
                    ? 'ring-2 ring-blue-500 scale-105 opacity-100'
                    : 'opacity-50 hover:opacity-90 hover:scale-100'
                  }`}
              >
                <img src={img} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════
          AGODA-STYLE ROOM PHOTOS MODAL & LIGHTBOX
      ═════════════════════════════════════════════════════════ */}
      {selectedRoomForPhotos && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col justify-between animate-fade-in"
          onClick={() => setSelectedRoomForPhotos(null)}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between p-4 md:px-8 border-b border-white/10 bg-black/40 backdrop-blur-md select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider bg-blue-600 text-white px-2 py-0.5 rounded-md">
                  Room Photos
                </span>
                <h3 className="font-extrabold text-base md:text-lg text-white">
                  {selectedRoomForPhotos.typeName}
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {hotel?.name} · Photo {roomActivePhotoIdx + 1} of {selectedRoomPhotos.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedRoomForPhotos(null)}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Close room photos (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Main Photo View Area */}
          <div
            className="relative flex-1 flex items-center justify-center p-4 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Prev Button */}
            {selectedRoomPhotos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRoomActivePhotoIdx(prev => (prev > 0 ? prev - 1 : selectedRoomPhotos.length - 1));
                }}
                className="absolute left-4 md:left-8 z-10 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/20 transition-all hover:scale-105 cursor-pointer shadow-lg"
                title="Previous photo (←)"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* Photo Container */}
            <div className="max-w-4xl max-h-[65vh] w-full h-full flex items-center justify-center">
              <img
                src={selectedRoomPhotos[roomActivePhotoIdx]}
                alt={`${selectedRoomForPhotos.typeName} photo ${roomActivePhotoIdx + 1}`}
                className="max-h-[65vh] max-w-full object-contain rounded-2xl shadow-2xl transition-all duration-200 select-none"
              />
            </div>

            {/* Next Button */}
            {selectedRoomPhotos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRoomActivePhotoIdx(prev => (prev < selectedRoomPhotos.length - 1 ? prev + 1 : 0));
                }}
                className="absolute right-4 md:right-8 z-10 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/20 transition-all hover:scale-105 cursor-pointer shadow-lg"
                title="Next photo (→)"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Bottom Bar: Filmstrip + Room Info & Quick Book */}
          <div
            className="p-4 border-t border-white/10 bg-black/70 backdrop-blur-md flex flex-col md:flex-row items-center justify-between gap-4 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Filmstrip */}
            <div className="flex items-center gap-2 overflow-x-auto max-w-full md:max-w-xl py-1">
              {selectedRoomPhotos.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setRoomActivePhotoIdx(idx)}
                  className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 transition-all cursor-pointer ${idx === roomActivePhotoIdx
                      ? 'ring-2 ring-blue-500 scale-105 opacity-100'
                      : 'opacity-50 hover:opacity-90 hover:scale-100'
                    }`}
                >
                  <img src={img} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>

            {/* Quick Room Action Bar */}
            <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-3 md:pt-0 border-white/10">
              <div className="text-right">
                <div className="text-white text-base md:text-lg font-black">
                  ₱{Number(selectedRoomForPhotos.pricePerNight).toLocaleString()}
                  <span className="text-xs font-normal text-slate-400"> / night</span>
                </div>
                <div className="text-slate-400 text-xs">
                  Max {selectedRoomForPhotos.capacity || 2} Guests
                </div>
              </div>

              <button
                type="button"
                disabled={!selectedRoomForPhotos.isAvailable}
                onClick={() => {
                  const target = selectedRoomForPhotos;
                  setSelectedRoomForPhotos(null);
                  handleProceedToCheckout(target);
                }}
                className={`px-5 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-md ${selectedRoomForPhotos.isAvailable
                    ? 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-blue-500/30'
                    : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                  }`}
              >
                <span>{selectedRoomForPhotos.isAvailable ? 'Book This Room' : 'Sold Out'}</span>
                {selectedRoomForPhotos.isAvailable && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
