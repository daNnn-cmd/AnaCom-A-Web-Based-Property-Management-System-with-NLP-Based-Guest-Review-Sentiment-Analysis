import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutGrid, Building2, Brain, Calendar, LogOut, Bell,
  Star, TrendingUp, Activity, ChevronDown, Bed, MessageSquare,
  AlertTriangle, ChevronLeft, ChevronRight, BarChart3, CheckCircle2,
  ShieldCheck, Sparkles, Filter, ArrowUpDown, Clock, History,
  Plus, Trash2, Edit, X, RefreshCw, Archive, RotateCcw, Pencil, Check, Users, Eye, Receipt,
  Upload, Image, Camera, DollarSign, Globe, ExternalLink, Search
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../utils/authContext';
import {
  fetchHotels,
  fetchReviews,
  fetchHotelBookings,
  fetchComplaintsByHotel,
  fetchRoomTypes,
  fetchRoomTypesByHotel,
  createRoomType,
  updateRoomType,
  deleteRoomType,
  restoreRoomType,
  uploadRoomPhoto,
  deleteRoomPhoto,
  setPrimaryRoomPhoto,
  fetchRooms,
  createRoom,
  updateRoom,
  deleteRoom,
  restoreRoom,
  checkInBooking,
  earlyCheckoutBooking,
  extendStayBooking,
  updateHotel,
  uploadHotelPhoto
} from '../../api/anacomApi';
import {
  hotels as fallbackHotels,
  reviews as fallbackReviews,
  roomTypes as fallbackRoomTypes,
  rooms as fallbackRooms,
  bookings as fallbackBookings,
  complaints as fallbackComplaints
} from '../../data/mockData';
import { ReviewCard } from '../../components/ReviewCard';
import AgodaRatesAvailabilityGrid from '../../components/partner/AgodaRatesAvailabilityGrid';
import { calculateSentimentStats } from '../../utils/sentimentAnalysis';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { useNavigate, useLocation, Link } from 'react-router';

/* ─── TOKENS & PALETTE ─── */
const TOKENS = {
  brandBlue: '#2563eb',
  brandBlueHover: '#1d4ed8',
  brandBlueSubtle: '#eff6ff',
  aiIndigo: '#6366f1',
  aiPurple: '#8b5cf6',
  positive: '#10b981',
  neutral: '#f59e0b',
  negative: '#ef4444',
  canvas: '#f8fafc',
};

/* ─── ROLE-BASED PARTNER NAVIGATION SECTIONS ───
   Curated specifically for hotel partners managing their properties,
   rooms, bookings, reviews, sentiment, and guest disputes.
───────────────────────────────────────────────────────────── */
const NAV_SECTIONS = [
  {
    category: 'Overview',
    items: [
      { id: 'dashboard', path: '/partner/dashboard', label: 'Dashboard', icon: LayoutGrid },
    ],
  },
  {
    category: 'Operations',
    items: [
      { id: 'properties', path: '/partner/properties', label: 'My Properties', icon: Building2 },
      { id: 'rooms', path: '/partner/rooms', label: 'Room Management', icon: Bed },
      { id: 'bookings', path: '/partner/bookings', label: 'Bookings', icon: Calendar },
    ],
  },
  {
    category: 'Guest Services',
    items: [
      { id: 'reviews', path: '/partner/reviews', label: 'Guest Reviews', icon: MessageSquare },
      { id: 'complaints', path: '/partner/feedback', label: 'Guest Feedback', icon: AlertTriangle },
    ],
  },
  {
    category: 'AI & Analytics',
    items: [
      { id: 'sentiment', path: '/partner/sentiment', label: 'AI Sentiment', icon: Brain },
    ],
  },
];

const NAV_ITEMS = NAV_SECTIONS.flatMap(section => section.items);

/* ─── CHART CUSTOM TOOLTIP ─── */
function CustomChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const periodLabel = payload[0]?.payload?.fullName || payload[0]?.payload?.periodLabel || label;
  return (
    <div className="bg-white/95 backdrop-blur-md border border-slate-100 shadow-xl rounded-xl px-3.5 py-2.5 text-xs font-['Inter',sans-serif] min-w-[190px] pointer-events-none">
      <div className="border-b border-slate-100 pb-1 mb-1.5 flex items-center justify-between gap-2">
        <p className="font-extrabold text-slate-900 truncate">{periodLabel}</p>
      </div>
      <div className="space-y-1">
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center justify-between gap-3 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5" style={{ color: entry.color || TOKENS.brandBlue }}>
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color || TOKENS.brandBlue }} />
              <span className="truncate">{entry.name}:</span>
            </span>
            <span className="font-black text-slate-900">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PartnerDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Active tab driven by actual browser pathname
  const getActiveTab = () => {
    const path = location.pathname;
    if (path.includes('/properties')) return 'properties';
    if (path.includes('/rooms')) return 'rooms';
    if (path.includes('/bookings')) return 'bookings';
    if (path.includes('/reviews')) return 'reviews';
    if (path.includes('/sentiment')) return 'sentiment';
    return 'dashboard';
  };
  const activeTab = getActiveTab();

  const now = new Date();
  const [timePeriod, setTimePeriod] = useState('thisMonth');
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [feedbackPage, setFeedbackPage] = useState(1);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [roomTypesPage, setRoomTypesPage] = useState(1);
  const [roomsPage, setRoomsPage] = useState(1);
  const [bookingsPage, setBookingsPage] = useState(1);
  const [selectedSentimentFilter, setSelectedSentimentFilter] = useState('all'); // 'all' | 'positive' | 'neutral' | 'negative'
  const [sentimentViewMode, setSentimentViewMode] = useState('top10'); // 'top10' | 'all'
  const [hoveredSentiment, setHoveredSentiment] = useState(null); // null | 'positive' | 'neutral' | 'negative'
  const [sentimentChartHovered, setSentimentChartHovered] = useState(false);
  const sentimentSeriesClickedRef = useRef(false);
  const FEEDBACK_PER_PAGE = 3;

  if (!user || (user.role?.toLowerCase() !== 'partner' && user.role?.toLowerCase() !== 'manager' && user.role !== 'Admin')) {
    return null;
  }

  const [dbHotels, setDbHotels] = useState([]);
  const [dbReviews, setDbReviews] = useState([]);
  const [dbBookings, setDbBookings] = useState([]);
  const [dbComplaints, setDbComplaints] = useState([]);
  const [dbRoomTypes, setDbRoomTypes] = useState([]);
  const [dbRooms, setDbRooms] = useState([]);
  const [selectedHotelId, setSelectedHotelId] = useState('all');
  const [roomFilter, setRoomFilter] = useState('active'); // 'active' | 'archived'
  const [roomSearchQuery, setRoomSearchQuery] = useState('');

  // Room Management Modals
  const [addTypeModalOpen, setAddTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [savingType, setSavingType] = useState(false);
  const [typeForm, setTypeForm] = useState({
    hotelId: '',
    typeName: '',
    description: '',
    pricePerNight: '',
    capacity: 2,
    amenities: 'Wi-Fi, AC, Flat-Screen TV, Private Bath',
    imageUrl: '',
    images: [],
  });

  // Dedicated Room Photo Gallery Modal State
  const [photoModalType, setPhotoModalType] = useState(null);
  const [uploadingRoomPhoto, setUploadingRoomPhoto] = useState(false);
  const [newRoomPhotoUrlInput, setNewRoomPhotoUrlInput] = useState('');

  const [addRoomModalOpen, setAddRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [savingRoom, setSavingRoom] = useState(false);
  const [roomForm, setRoomForm] = useState({
    hotelId: '',
    roomTypeId: '',
    roomNumber: '',
    floorNumber: 1,
    status: 'Available',
  });

  // Archive Confirmation Modals
  const [archiveModalType, setArchiveModalType] = useState(null);
  const [archivingType, setArchivingType] = useState(false);
  const [archiveModalRoom, setArchiveModalRoom] = useState(null);
  const [archivingRoom, setArchivingRoom] = useState(false);

  // Restore Confirmation Modals
  const [restoreModalType, setRestoreModalType] = useState(null);
  const [restoringType, setRestoringType] = useState(false);
  const [restoreModalRoom, setRestoreModalRoom] = useState(null);
  const [restoringRoom, setRestoringRoom] = useState(false);

  // Room Lifecycle Action Modals (Check-In, Early Checkout, Extend Stay)
  const [checkInModalRoom, setCheckInModalRoom] = useState(null);
  const [processingCheckIn, setProcessingCheckIn] = useState(false);

  const [earlyCheckoutModalRoom, setEarlyCheckoutModalRoom] = useState(null);
  const [processingEarlyCheckout, setProcessingEarlyCheckout] = useState(false);

  const [extendStayModalRoom, setExtendStayModalRoom] = useState(null);
  const [extendNewDate, setExtendNewDate] = useState('');
  const [processingExtendStay, setProcessingExtendStay] = useState(false);

  const [selectedBookingForDetails, setSelectedBookingForDetails] = useState(null);

  // Property Management State (/partner/properties)
  const [editPropertyModalOpen, setEditPropertyModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState(null);
  const [propertyActiveTab, setPropertyActiveTab] = useState('listing'); // 'listing' | 'gallery'
  const [savingProperty, setSavingProperty] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [newPhotoUrlInput, setNewPhotoUrlInput] = useState('');
  const propertyFileInputRef = useRef(null);

  const [propertyForm, setPropertyForm] = useState({
    name: '',
    hotelType: 'Hotel',
    address: '',
    city: 'Davao City',
    country: 'Philippines',
    description: '',
    pricePerNight: '',
    imageUrl: '',
    images: [],
  });

  const handleOpenEditProperty = (hotel, initialTab = 'listing') => {
    setEditingProperty(hotel);
    setPropertyActiveTab(initialTab);
    const gallery = Array.isArray(hotel.images) && hotel.images.length > 0
      ? [...hotel.images]
      : (hotel.image ? [hotel.image] : []);

    setPropertyForm({
      name: hotel.name || hotel.hotelName || '',
      hotelType: hotel.type || hotel.hotelType || 'Hotel',
      address: hotel.address || hotel.location || '',
      city: hotel.city || 'Davao City',
      country: hotel.country || 'Philippines',
      description: hotel.description || '',
      pricePerNight: hotel.pricePerNight || hotel.price || 2500,
      imageUrl: hotel.image || hotel.imageUrl || (gallery[0] || ''),
      images: gallery,
    });
    setNewPhotoUrlInput('');
    setEditPropertyModalOpen(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingPhoto(true);
      const res = await uploadHotelPhoto(editingProperty?.id || editingProperty?.hotelId, file);
      const uploadedUrl = res.url;
      toast.success('Photo uploaded successfully!');

      setPropertyForm(prev => {
        const nextImages = prev.images.includes(uploadedUrl) ? prev.images : [...prev.images, uploadedUrl];
        return {
          ...prev,
          imageUrl: prev.imageUrl || uploadedUrl,
          images: nextImages,
        };
      });
    } catch (err) {
      toast.error(err.message || 'Failed to upload photo.');
    } finally {
      setUploadingPhoto(false);
      if (propertyFileInputRef.current) {
        propertyFileInputRef.current.value = '';
      }
    }
  };

  const handleAddPhotoByUrl = () => {
    if (!newPhotoUrlInput.trim()) return;
    const url = newPhotoUrlInput.trim();
    setPropertyForm(prev => {
      const nextImages = prev.images.includes(url) ? prev.images : [...prev.images, url];
      return {
        ...prev,
        imageUrl: prev.imageUrl || url,
        images: nextImages,
      };
    });
    setNewPhotoUrlInput('');
    toast.success('Photo added to gallery!');
  };

  const handleSetPrimaryPhoto = (imgUrl) => {
    setPropertyForm(prev => {
      const remaining = prev.images.filter(img => img !== imgUrl);
      return {
        ...prev,
        imageUrl: imgUrl,
        images: [imgUrl, ...remaining],
      };
    });
    toast.success('Cover photo updated!');
  };

  const handleRemoveGalleryPhoto = (imgUrl) => {
    setPropertyForm(prev => {
      const filtered = prev.images.filter(img => img !== imgUrl);
      const nextPrimary = prev.imageUrl === imgUrl ? (filtered[0] || '') : prev.imageUrl;
      return {
        ...prev,
        imageUrl: nextPrimary,
        images: filtered,
      };
    });
    toast.success('Photo removed from gallery.');
  };

  const handleSaveProperty = async (e) => {
    e.preventDefault();
    if (!editingProperty) return;

    try {
      setSavingProperty(true);
      const hotelId = editingProperty.id || editingProperty.hotelId;

      const payload = {
        hotelName: propertyForm.name,
        hotelType: propertyForm.hotelType,
        address: propertyForm.address,
        city: propertyForm.city,
        country: propertyForm.country,
        description: propertyForm.description,
        imageUrl: propertyForm.imageUrl,
        images: JSON.stringify(propertyForm.images),
        pricePerNight: parseFloat(propertyForm.pricePerNight) || 0,
      };

      const updated = await updateHotel(hotelId, payload);
      toast.success(`Property "${updated.name}" updated successfully!`);

      // Update state in dbHotels
      setDbHotels(prev => prev.map(h => ((h.id == hotelId || h.hotelId == hotelId) ? updated : h)));

      // Reload room types and rooms data to keep room prices in sync in Partner Portal
      await loadRoomData();

      setEditPropertyModalOpen(false);
    } catch (err) {
      toast.error(err.message || 'Failed to save property listing.');
    } finally {
      setSavingProperty(false);
    }
  };

  const [loading, setLoading] = useState(true);

  const loadRoomData = async () => {
    try {
      const [rt, rm] = await Promise.all([
        fetchRoomTypes().catch(() => []),
        fetchRooms().catch(() => []),
      ]);
      setDbRoomTypes(rt || []);
      setDbRooms(rm || []);
    } catch (err) {
      console.warn('Error refreshing room data:', err);
    }
  };

  useEffect(() => {
    if (activeTab === 'sentiment') {
      const params = new URLSearchParams(location.search);
      const urlSent = (params.get('sentiment') || location.state?.sentimentFilter || '').toLowerCase();
      if (['positive', 'neutral', 'negative', 'all'].includes(urlSent)) {
        setSelectedSentimentFilter(urlSent);
        setSentimentViewMode(params.get('view') === 'all' ? 'all' : 'top10');
        setFeedbackPage(1);
      }
    }
  }, [activeTab, location.search, location.state]);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const [hotelsData, reviewsData, roomTypesData, roomsData] = await Promise.all([
          fetchHotels().catch(err => {
            console.error('Error fetching database hotels:', err);
            return fallbackHotels;
          }),
          fetchReviews().catch(err => {
            console.error('Error fetching reviews:', err);
            return fallbackReviews;
          }),
          fetchRoomTypes().catch(err => {
            console.warn('Error fetching database room types:', err);
            return [];
          }),
          fetchRooms().catch(err => {
            console.warn('Error fetching database rooms:', err);
            return [];
          })
        ]);

        const rawHotels = Array.isArray(hotelsData) && hotelsData.length > 0 ? hotelsData : fallbackHotels;
        const revs = Array.isArray(reviewsData) ? reviewsData : (reviewsData?.value || fallbackReviews);

        if (!isMounted) return;
        setDbHotels(rawHotels);
        setDbReviews(revs.length > 0 ? revs : fallbackReviews);
        setDbRoomTypes(Array.isArray(roomTypesData) ? roomTypesData : []);
        setDbRooms(Array.isArray(roomsData) ? roomsData : []);

        // Filter this partner's hotels
        const myHotels = rawHotels.filter(h =>
          (user.tenantId && (h.tenantId == user.tenantId || h.hotelId == user.tenantId || h.id == user.tenantId)) ||
          (user.partnerId && h.partnerId === user.partnerId) ||
          (user.email && user.email.includes('marcopolo') && (h.name?.toLowerCase().includes('marco polo') || h.id == 1)) ||
          (user.email && user.email.includes('waterfront') && (h.name?.toLowerCase().includes('waterfront') || h.id == 2)) ||
          (user.email && user.email.includes('seda') && (h.name?.toLowerCase().includes('seda') || h.id == 3)) ||
          (user.email && user.email.includes('dleonor') && (h.name?.toLowerCase().includes('leonor') || h.id == 4)) ||
          (user.email && user.email.includes('hoteluno') && (h.name?.toLowerCase().includes('uno') || h.id == 5)) ||
          (user.email && user.email.includes('daylight') && (h.name?.toLowerCase().includes('daylight') || h.id == 6)) ||
          (user.email && user.email.includes('greenwindows') && (h.name?.toLowerCase().includes('green windows') || h.id == 7))
        );

        const targetHotels = myHotels.length > 0 ? myHotels : (user.role === 'Admin' ? rawHotels : []);

        const bookingPromises = targetHotels.map(h =>
          fetchHotelBookings(h.id || h.hotelId).catch(err => {
            console.warn(`Error fetching bookings for hotel ${h.id}:`, err);
            return [];
          })
        );
        const complaintPromises = targetHotels.map(h =>
          fetchComplaintsByHotel(h.id || h.hotelId).catch(err => {
            console.warn(`Error fetching complaints for hotel ${h.id}:`, err);
            return [];
          })
        );

        const [bookingResults, complaintResults] = await Promise.all([
          Promise.all(bookingPromises),
          Promise.all(complaintPromises)
        ]);

        if (!isMounted) return;
        setDbBookings(bookingResults.flat());
        setDbComplaints(complaintResults.flat());
      } catch (err) {
        console.error('Failed to load partner dashboard data:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => { isMounted = false; };
  }, [user]);

  const hotelsList = dbHotels.length > 0 ? dbHotels : fallbackHotels;
  const reviewsList = dbReviews.length > 0 ? dbReviews : fallbackReviews;

  const displayName = user.fullName || user.name || user.email?.split('@')[0] || 'Partner';
  const partnerHotels = hotelsList.filter(h =>
    (user.tenantId && (h.tenantId == user.tenantId || h.hotelId == user.tenantId || h.id == user.tenantId)) ||
    (user.partnerId && h.partnerId === user.partnerId) ||
    (user.email && user.email.includes('marcopolo') && (h.name?.toLowerCase().includes('marco polo') || h.id == 1)) ||
    (user.email && user.email.includes('waterfront') && (h.name?.toLowerCase().includes('waterfront') || h.id == 2)) ||
    (user.email && user.email.includes('seda') && (h.name?.toLowerCase().includes('seda') || h.id == 3)) ||
    (user.email && user.email.includes('dleonor') && (h.name?.toLowerCase().includes('leonor') || h.id == 4)) ||
    (user.email && user.email.includes('hoteluno') && (h.name?.toLowerCase().includes('uno') || h.id == 5)) ||
    (user.email && user.email.includes('daylight') && (h.name?.toLowerCase().includes('daylight') || h.id == 6)) ||
    (user.email && user.email.includes('greenwindows') && (h.name?.toLowerCase().includes('green windows') || h.id == 7))
  );
  const activeHotels = partnerHotels.length > 0 ? partnerHotels : hotelsList;

  const partnerReviews = reviewsList.filter(r =>
    activeHotels.some(h => (h.id && h.id == r.hotelId) || (h.hotelId && h.hotelId == r.hotelId))
  );

  const partnerBookings = dbBookings.length > 0
    ? dbBookings
    : (fallbackBookings || []).filter(b =>
      activeHotels.some(h => (h.id && h.id == b.hotelId) || (h.hotelId && h.hotelId == b.hotelId))
    );

  const partnerComplaints = dbComplaints.length > 0
    ? dbComplaints
    : (fallbackComplaints || []).filter(c =>
      activeHotels.some(h => (h.id && h.id == c.hotelId) || (h.hotelId && h.hotelId == c.hotelId))
    );

  // Room Types & Rooms filtering
  const currentHotelId = (selectedHotelId && selectedHotelId !== 'all')
    ? selectedHotelId
    : (activeHotels[0]?.id || activeHotels[0]?.hotelId || '');

  const allPartnerRoomTypes = (dbRoomTypes.length > 0 ? dbRoomTypes : fallbackRoomTypes).filter(rt =>
    activeHotels.some(h => (h.id && Number(h.id) === Number(rt.hotelId)) || (h.hotelId && Number(h.hotelId) === Number(rt.hotelId)))
  );

  const partnerRoomTypesForHotel = currentHotelId
    ? allPartnerRoomTypes.filter(rt => Number(rt.hotelId) === Number(currentHotelId))
    : allPartnerRoomTypes;

  const allPartnerRooms = (dbRooms.length > 0 ? dbRooms : fallbackRooms).filter(r =>
    allPartnerRoomTypes.some(rt => (rt.id && Number(rt.id) === Number(r.roomTypeId)) || (rt.roomTypeId && Number(rt.roomTypeId) === Number(r.roomTypeId))) ||
    activeHotels.some(h => r.hotelId && Number(r.hotelId) === Number(h.id || h.hotelId))
  );

  const partnerRoomsForHotel = currentHotelId
    ? allPartnerRooms.filter(r => {
      if (r.hotelId) return Number(r.hotelId) === Number(currentHotelId);
      const rt = allPartnerRoomTypes.find(t => (t.id && Number(t.id) === Number(r.roomTypeId)) || (t.roomTypeId && Number(t.roomTypeId) === Number(r.roomTypeId)));
      return rt && Number(rt.hotelId) === Number(currentHotelId);
    })
    : allPartnerRooms;

  const activeTypesCount = partnerRoomTypesForHotel.filter(rt => !rt.isArchived).length;
  const archivedTypesCount = partnerRoomTypesForHotel.filter(rt => Boolean(rt.isArchived)).length;
  const activeRoomsCount = partnerRoomsForHotel.filter(r => !r.isArchived).length;
  const archivedRoomsCount = partnerRoomsForHotel.filter(r => Boolean(r.isArchived)).length;

  const activeTotalCount = activeTypesCount + activeRoomsCount;
  const archivedTotalCount = archivedTypesCount + archivedRoomsCount;

  const partnerRoomTypes = partnerRoomTypesForHotel.filter(rt =>
    roomFilter === 'archived' ? Boolean(rt.isArchived) : !rt.isArchived
  );

  const partnerRooms = partnerRoomsForHotel.filter(r =>
    roomFilter === 'archived' ? Boolean(r.isArchived) : !r.isArchived
  );

  const filteredRoomTypes = useMemo(() => {
    if (!roomSearchQuery.trim()) return partnerRoomTypes;
    const q = roomSearchQuery.toLowerCase().trim();
    return partnerRoomTypes.filter(rt => {
      const typeName = String(rt.typeName || rt.name || '').toLowerCase();
      const hotel = activeHotels.find(h => (h.id && Number(h.id) === Number(rt.hotelId)) || (h.hotelId && Number(h.hotelId) === Number(rt.hotelId)));
      const hotelName = String(hotel?.name || '').toLowerCase();
      const price = String(rt.pricePerNight ?? rt.price ?? rt.basePrice ?? '').toLowerCase();
      const capacity = String(rt.capacity || '').toLowerCase();
      const amenities = (Array.isArray(rt.amenities) ? rt.amenities.join(' ') : String(rt.amenities || '')).toLowerCase();
      const desc = String(rt.description || '').toLowerCase();

      return typeName.includes(q) ||
        hotelName.includes(q) ||
        price.includes(q) ||
        capacity.includes(q) ||
        amenities.includes(q) ||
        desc.includes(q);
    });
  }, [partnerRoomTypes, roomSearchQuery, activeHotels]);

  const filteredRooms = useMemo(() => {
    if (!roomSearchQuery.trim()) return partnerRooms;
    const q = roomSearchQuery.toLowerCase().trim();
    return partnerRooms.filter(room => {
      const roomNum = String(room.roomNumber || room.number || room.id || '').toLowerCase();
      const floor = String(room.floorNumber || (room.roomNumber ? room.roomNumber.charAt(0) : '')).toLowerCase();
      const type = allPartnerRoomTypes.find(rt => (rt.id && Number(rt.id) === Number(room.roomTypeId)) || (rt.roomTypeId && Number(rt.roomTypeId) === Number(room.roomTypeId)));
      const typeName = String(room.typeName || type?.typeName || type?.name || '').toLowerCase();
      const hotel = activeHotels.find(h =>
        (room.hotelId && (Number(h.id) === Number(room.hotelId) || Number(h.hotelId) === Number(room.hotelId))) ||
        (type && (Number(h.id) === Number(type.hotelId) || Number(h.hotelId) === Number(type.hotelId)))
      );
      const hotelName = String(hotel?.name || '').toLowerCase();
      const status = String(room.status || 'Available').toLowerCase();
      const occupiedBy = String(room.occupiedBy || '').toLowerCase();
      const checkIn = String(room.checkInDate || '').toLowerCase();
      const checkOut = String(room.checkOutDate || '').toLowerCase();

      return roomNum.includes(q) ||
        `room ${roomNum}`.includes(q) ||
        floor.includes(q) ||
        `floor ${floor}`.includes(q) ||
        typeName.includes(q) ||
        hotelName.includes(q) ||
        status.includes(q) ||
        occupiedBy.includes(q) ||
        checkIn.includes(q) ||
        checkOut.includes(q);
    });
  }, [partnerRooms, roomSearchQuery, allPartnerRoomTypes, activeHotels]);

  const ROOM_TYPES_PER_PAGE = 8;
  const totalRoomTypesPages = Math.max(1, Math.ceil(filteredRoomTypes.length / ROOM_TYPES_PER_PAGE));
  const currentRoomTypesPage = Math.min(roomTypesPage, totalRoomTypesPages);
  const paginatedRoomTypes = filteredRoomTypes.slice(
    (currentRoomTypesPage - 1) * ROOM_TYPES_PER_PAGE,
    currentRoomTypesPage * ROOM_TYPES_PER_PAGE
  );

  const ROOMS_PER_PAGE = 8;
  const totalRoomsPages = Math.max(1, Math.ceil(filteredRooms.length / ROOMS_PER_PAGE));
  const currentRoomsPage = Math.min(roomsPage, totalRoomsPages);
  const paginatedRooms = filteredRooms.slice(
    (currentRoomsPage - 1) * ROOMS_PER_PAGE,
    currentRoomsPage * ROOMS_PER_PAGE
  );

  const BOOKINGS_PER_PAGE = 8;
  const totalBookingsPages = Math.max(1, Math.ceil(partnerBookings.length / BOOKINGS_PER_PAGE));
  const currentBookingsPage = Math.min(bookingsPage, totalBookingsPages);
  const paginatedBookings = partnerBookings.slice(
    (currentBookingsPage - 1) * BOOKINGS_PER_PAGE,
    currentBookingsPage * BOOKINGS_PER_PAGE
  );

  // Room Management Handlers
  const handleOpenAddType = () => {
    setEditingType(null);
    const defaultHotelId = currentHotelId || (activeHotels[0]?.id || activeHotels[0]?.hotelId || '');
    setTypeForm({
      hotelId: defaultHotelId,
      typeName: '',
      description: '',
      pricePerNight: '',
      capacity: 2,
      amenities: 'Free Wi-Fi, Air Conditioning, Flat-Screen TV, Private Bath',
      imageUrl: '',
      images: [],
    });
    setAddTypeModalOpen(true);
  };

  const handleOpenEditType = (type) => {
    setEditingType(type);
    let parsedImages = [];
    if (Array.isArray(type.images)) {
      parsedImages = [...type.images];
    } else if (typeof type.images === 'string' && type.images.trim()) {
      try {
        parsedImages = JSON.parse(type.images);
      } catch {
        parsedImages = [type.images];
      }
    }
    if (type.imageUrl && !parsedImages.includes(type.imageUrl)) {
      parsedImages = [type.imageUrl, ...parsedImages];
    }

    setTypeForm({
      hotelId: type.hotelId,
      typeName: type.typeName || type.name || '',
      description: type.description || '',
      pricePerNight: type.pricePerNight ?? type.price ?? type.basePrice ?? '',
      capacity: type.capacity || 2,
      amenities: Array.isArray(type.amenities) ? type.amenities.join(', ') : (type.amenities || ''),
      imageUrl: type.imageUrl || parsedImages[0] || '',
      images: parsedImages,
    });
    setAddTypeModalOpen(true);
  };

  const handleSaveType = async (e) => {
    e.preventDefault();
    if (!typeForm.hotelId || !typeForm.typeName || !typeForm.pricePerNight) {
      toast.error('Please complete all required fields.');
      return;
    }
    setSavingType(true);
    try {
      const payload = {
        hotelId: parseInt(typeForm.hotelId, 10),
        typeName: typeForm.typeName.trim(),
        description: typeForm.description?.trim() || null,
        pricePerNight: parseFloat(typeForm.pricePerNight),
        capacity: parseInt(typeForm.capacity, 10) || 2,
        amenities: typeForm.amenities?.trim() || null,
        imageUrl: typeForm.imageUrl || (typeForm.images?.[0] ?? null),
        images: typeForm.images || [],
      };
      if (editingType) {
        await updateRoomType(editingType.id || editingType.roomTypeId, payload);
        toast.success('Room type updated successfully!');
      } else {
        await createRoomType(payload);
        toast.success('Room type added successfully!');
      }
      setAddTypeModalOpen(false);
      await loadRoomData();
    } catch (err) {
      console.error('Error saving room type:', err);
      toast.error(err.message || 'Failed to save room type.');
    } finally {
      setSavingType(false);
    }
  };

  const handleUploadRoomPhotoAction = async (file, targetRoomTypeId = null) => {
    if (!file) return;
    setUploadingRoomPhoto(true);
    try {
      const res = await uploadRoomPhoto(file, targetRoomTypeId);
      toast.success('Room photo uploaded successfully!');
      
      // If uploading inside Add/Edit modal:
      setTypeForm(prev => {
        const nextImages = prev.images.includes(res.url) ? prev.images : [...prev.images, res.url];
        return {
          ...prev,
          imageUrl: prev.imageUrl || res.url,
          images: nextImages,
        };
      });

      // If in dedicated photo modal:
      if (photoModalType && ((photoModalType.id && photoModalType.id === targetRoomTypeId) || (photoModalType.roomTypeId && photoModalType.roomTypeId === targetRoomTypeId))) {
        setPhotoModalType(prev => {
          let list = [];
          if (Array.isArray(prev.images)) list = [...prev.images];
          else if (typeof prev.images === 'string' && prev.images.trim()) {
            try { list = JSON.parse(prev.images); } catch { list = [prev.images]; }
          }
          if (!list.includes(res.url)) list.push(res.url);
          return {
            ...prev,
            imageUrl: prev.imageUrl || res.url,
            images: list,
          };
        });
      }

      await loadRoomData();
    } catch (err) {
      console.error('Failed to upload room photo:', err);
      toast.error(err.message || 'Failed to upload photo.');
    } finally {
      setUploadingRoomPhoto(false);
    }
  };

  const handleDeleteRoomPhotoAction = async (photoUrl, targetRoomTypeId = null) => {
    if (!photoUrl) return;
    try {
      if (targetRoomTypeId) {
        await deleteRoomPhoto(targetRoomTypeId, photoUrl);
        toast.success('Photo removed from room.');
        if (photoModalType && ((photoModalType.id && photoModalType.id === targetRoomTypeId) || (photoModalType.roomTypeId && photoModalType.roomTypeId === targetRoomTypeId))) {
          setPhotoModalType(prev => {
            let list = [];
            if (Array.isArray(prev.images)) list = [...prev.images];
            else if (typeof prev.images === 'string' && prev.images.trim()) {
              try { list = JSON.parse(prev.images); } catch { list = [prev.images]; }
            }
            list = list.filter(p => p !== photoUrl);
            return {
              ...prev,
              imageUrl: prev.imageUrl === photoUrl ? (list[0] || null) : prev.imageUrl,
              images: list,
            };
          });
        }
        await loadRoomData();
      } else {
        // Just remove from local typeForm in modal
        setTypeForm(prev => {
          const nextImages = prev.images.filter(p => p !== photoUrl);
          return {
            ...prev,
            imageUrl: prev.imageUrl === photoUrl ? (nextImages[0] || '') : prev.imageUrl,
            images: nextImages,
          };
        });
        toast.success('Photo removed.');
      }
    } catch (err) {
      console.error('Failed to delete room photo:', err);
      toast.error(err.message || 'Failed to delete photo.');
    }
  };

  const handleSetPrimaryRoomPhotoAction = async (photoUrl, targetRoomTypeId = null) => {
    if (!photoUrl) return;
    try {
      if (targetRoomTypeId) {
        await setPrimaryRoomPhoto(targetRoomTypeId, photoUrl);
        toast.success('Primary cover photo updated!');
        if (photoModalType && ((photoModalType.id && photoModalType.id === targetRoomTypeId) || (photoModalType.roomTypeId && photoModalType.roomTypeId === targetRoomTypeId))) {
          setPhotoModalType(prev => ({
            ...prev,
            imageUrl: photoUrl
          }));
        }
        await loadRoomData();
      } else {
        setTypeForm(prev => ({
          ...prev,
          imageUrl: photoUrl
        }));
        toast.success('Cover photo set.');
      }
    } catch (err) {
      console.error('Failed to set primary photo:', err);
      toast.error(err.message || 'Failed to set cover photo.');
    }
  };

  const handleAddManualPhotoUrl = async (url, targetRoomTypeId = null) => {
    if (!url || !url.trim()) return;
    const cleanUrl = url.trim();
    try {
      if (targetRoomTypeId) {
        const current = partnerRoomTypes.find(rt => (rt.id || rt.roomTypeId) === targetRoomTypeId) || photoModalType;
        if (current) {
          let list = [];
          if (Array.isArray(current.images)) list = [...current.images];
          else if (typeof current.images === 'string' && current.images.trim()) {
            try { list = JSON.parse(current.images); } catch { list = [current.images]; }
          }
          if (!list.includes(cleanUrl)) list.push(cleanUrl);
          await updateRoomType(targetRoomTypeId, {
            typeName: current.typeName || current.name,
            description: current.description || '',
            pricePerNight: current.pricePerNight ?? current.price ?? 1500,
            capacity: current.capacity || 2,
            amenities: current.amenities || '',
            imageUrl: current.imageUrl || cleanUrl,
            images: list,
          });
          toast.success('Photo added to room gallery!');
          setPhotoModalType(prev => ({
            ...prev,
            imageUrl: prev?.imageUrl || cleanUrl,
            images: list,
          }));
          await loadRoomData();
        }
      } else {
        setTypeForm(prev => {
          const next = prev.images.includes(cleanUrl) ? prev.images : [...prev.images, cleanUrl];
          return {
            ...prev,
            imageUrl: prev.imageUrl || cleanUrl,
            images: next,
          };
        });
        toast.success('Photo added to gallery preview.');
      }
      setNewRoomPhotoUrlInput('');
    } catch (err) {
      console.error('Failed to add photo URL:', err);
      toast.error(err.message || 'Failed to add photo URL.');
    }
  };

  const handleConfirmArchiveType = async () => {
    if (!archiveModalType) return;
    const typeId = archiveModalType.id || archiveModalType.roomTypeId;
    setArchivingType(true);
    try {
      await deleteRoomType(typeId);
      toast.success('Room type archived successfully.');
      setArchiveModalType(null);
      await loadRoomData();
    } catch (err) {
      console.error('Error archiving room type:', err);
      toast.error(err.message || 'Failed to archive room type.');
    } finally {
      setArchivingType(false);
    }
  };

  const handleConfirmRestoreType = async () => {
    if (!restoreModalType) return;
    const typeId = restoreModalType.id || restoreModalType.roomTypeId;
    setRestoringType(true);
    try {
      await restoreRoomType(typeId);
      toast.success('Room type and associated rooms restored successfully.');
      setRestoreModalType(null);
      await loadRoomData();
    } catch (err) {
      console.error('Error restoring room type:', err);
      toast.error(err.message || 'Failed to restore room type.');
    } finally {
      setRestoringType(false);
    }
  };

  const handleOpenAddRoom = () => {
    setEditingRoom(null);
    const defaultHotelId = currentHotelId || (activeHotels[0]?.id || activeHotels[0]?.hotelId || '');
    const typesForHotel = allPartnerRoomTypes.filter(rt => !rt.isArchived && Number(rt.hotelId) === Number(defaultHotelId));
    setRoomForm({
      hotelId: defaultHotelId,
      roomTypeId: typesForHotel[0]?.id || typesForHotel[0]?.roomTypeId || '',
      roomNumber: '',
      floorNumber: 1,
      status: 'Available',
    });
    setAddRoomModalOpen(true);
  };

  const handleOpenEditRoom = (room) => {
    setEditingRoom(room);
    const hotel = activeHotels.find(h =>
      (room.hotelId && (Number(h.id) === Number(room.hotelId) || Number(h.hotelId) === Number(room.hotelId)))
    );
    const defaultHotelId = room.hotelId || (hotel?.id || hotel?.hotelId) || currentHotelId;
    setRoomForm({
      hotelId: defaultHotelId,
      roomTypeId: room.roomTypeId || '',
      roomNumber: room.roomNumber || room.number || '',
      floorNumber: room.floorNumber || 1,
      status: room.status || 'Available',
    });
    setAddRoomModalOpen(true);
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    if (!roomForm.roomTypeId || !roomForm.roomNumber) {
      toast.error('Please enter a room number and select a room type.');
      return;
    }
    setSavingRoom(true);
    try {
      const payload = {
        roomTypeId: parseInt(roomForm.roomTypeId, 10),
        roomNumber: String(roomForm.roomNumber).trim(),
        floorNumber: parseInt(roomForm.floorNumber, 10) || 1,
        status: roomForm.status || 'Available',
      };
      if (editingRoom) {
        await updateRoom(editingRoom.id || editingRoom.roomId, payload);
        toast.success('Physical room updated successfully!');
      } else {
        await createRoom(payload);
        toast.success('Physical room added successfully!');
      }
      setAddRoomModalOpen(false);
      await loadRoomData();
    } catch (err) {
      console.error('Error saving room:', err);
      toast.error(err.message || 'Failed to save room.');
    } finally {
      setSavingRoom(false);
    }
  };

  const handleConfirmArchiveRoom = async () => {
    if (!archiveModalRoom) return;
    const roomId = archiveModalRoom.id || archiveModalRoom.roomId;
    setArchivingRoom(true);
    try {
      await deleteRoom(roomId);
      toast.success('Physical room archived successfully.');
      setArchiveModalRoom(null);
      await loadRoomData();
    } catch (err) {
      console.error('Error archiving room:', err);
      toast.error(err.message || 'Failed to archive room.');
    } finally {
      setArchivingRoom(false);
    }
  };

  const handleConfirmRestoreRoom = async () => {
    if (!restoreModalRoom) return;
    const roomId = restoreModalRoom.id || restoreModalRoom.roomId;
    setRestoringRoom(true);
    try {
      await restoreRoom(roomId);
      toast.success('Physical room restored successfully.');
      setRestoreModalRoom(null);
      await loadRoomData();
    } catch (err) {
      console.error('Error restoring room:', err);
      toast.error(err.message || 'Failed to restore room.');
    } finally {
      setRestoringRoom(false);
    }
  };

  const handleRoomStatusChange = async (room, newStatus) => {
    try {
      if (newStatus === 'Available' && room.currentBookingId) {
        await earlyCheckoutBooking(room.currentBookingId);
        toast.success(`Guest checked out! Room ${room.roomNumber || room.number} is now Available.`);
        await loadRoomData();
        return;
      }
      const payload = {
        roomTypeId: room.roomTypeId,
        roomNumber: room.roomNumber || room.number,
        floorNumber: room.floorNumber || 1,
        status: newStatus,
      };
      await updateRoom(room.id || room.roomId, payload);
      toast.success(`Room ${room.roomNumber || room.number} is now marked ${newStatus}`);
      await loadRoomData();
    } catch (err) {
      console.error('Error updating room status:', err);
      toast.error(err.message || 'Failed to update status.');
    }
  };

  const handleConfirmCheckIn = async () => {
    if (!checkInModalRoom || !checkInModalRoom.currentBookingId) return;
    setProcessingCheckIn(true);
    try {
      await checkInBooking(checkInModalRoom.currentBookingId);
      toast.success(`Guest checked in! Room ${checkInModalRoom.roomNumber} is now Occupied.`);
      setCheckInModalRoom(null);
      await loadRoomData();
    } catch (err) {
      console.error('Check-in error:', err);
      toast.error(err.message || 'Failed to check in guest.');
    } finally {
      setProcessingCheckIn(false);
    }
  };

  const handleConfirmEarlyCheckout = async () => {
    if (!earlyCheckoutModalRoom || !earlyCheckoutModalRoom.currentBookingId) return;
    setProcessingEarlyCheckout(true);
    try {
      await earlyCheckoutBooking(earlyCheckoutModalRoom.currentBookingId);
      toast.success(`Early checkout completed! Room ${earlyCheckoutModalRoom.roomNumber} is now Available.`);
      setEarlyCheckoutModalRoom(null);
      await loadRoomData();
    } catch (err) {
      console.error('Early checkout error:', err);
      toast.error(err.message || 'Failed to process early checkout.');
    } finally {
      setProcessingEarlyCheckout(false);
    }
  };

  const handleConfirmExtendStay = async (e) => {
    e?.preventDefault();
    if (!extendStayModalRoom || !extendStayModalRoom.currentBookingId || !extendNewDate) {
      toast.error('Please select a new checkout date.');
      return;
    }
    setProcessingExtendStay(true);
    try {
      await extendStayBooking(extendStayModalRoom.currentBookingId, extendNewDate);
      toast.success(`Stay extended successfully until ${extendNewDate}!`);
      setExtendStayModalRoom(null);
      setExtendNewDate('');
      await loadRoomData();
    } catch (err) {
      console.error('Extend stay error:', err);
      toast.error(err.message || 'Failed to extend stay.');
    } finally {
      setProcessingExtendStay(false);
    }
  };

  const sentimentStats = calculateSentimentStats(partnerReviews);
  const negativeReviews = partnerReviews.filter(r => (r.sentiment || '').toLowerCase() === 'negative');

  // Real-time KPI Card Metrics for this partner only
  const totalRevenue = partnerBookings.reduce((sum, b) => {
    if ((b.status || '').toLowerCase() === 'cancelled') return sum;
    const nights = Math.max(1, (b.checkOutDate && b.checkInDate ? (new Date(b.checkOutDate) - new Date(b.checkInDate)) / (1000 * 60 * 60 * 24) : 2));
    const amt = Number(b.totalAmount) || (Number(b.pricePerNight || 0) * nights) || (Number(b.amount) || 0);
    return sum + (isNaN(amt) ? 0 : amt);
  }, 0);

  const activeBookingsCount = partnerBookings.filter(b => (b.status || '').toLowerCase() !== 'cancelled').length;

  const avgRating = partnerReviews.length > 0
    ? partnerReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / partnerReviews.length
    : (activeHotels.length > 0 && activeHotels[0].rating ? activeHotels[0].rating : 4.5);

  const resolvedComplaintsCount = partnerComplaints.filter(c => (c.status || '').toLowerCase() === 'resolved').length;

  // Sentiment filtered reviews & Top 10 ranking for AI Sentiment Breakdown
  const filteredSentimentReviews = useMemo(() => {
    if (!selectedSentimentFilter || selectedSentimentFilter === 'all') {
      return partnerReviews;
    }
    return partnerReviews.filter(r => (r.sentiment || '').toLowerCase() === selectedSentimentFilter.toLowerCase());
  }, [partnerReviews, selectedSentimentFilter]);

  const top10SentimentReviews = useMemo(() => {
    const list = [...filteredSentimentReviews];
    if (selectedSentimentFilter === 'negative') {
      list.sort((a, b) => {
        const ratingA = Number(a.rating) || 1;
        const ratingB = Number(b.rating) || 1;
        if (ratingA !== ratingB) return ratingA - ratingB;
        const scoreA = Number(a.confidenceScore ?? a.sentimentScore ?? 0);
        const scoreB = Number(b.confidenceScore ?? b.sentimentScore ?? 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return new Date(b.reviewDate || b.date || 0) - new Date(a.reviewDate || a.date || 0);
      });
    } else if (selectedSentimentFilter === 'positive') {
      list.sort((a, b) => {
        const ratingA = Number(a.rating) || 5;
        const ratingB = Number(b.rating) || 5;
        if (ratingB !== ratingA) return ratingB - ratingA;
        const scoreA = Number(a.confidenceScore ?? a.sentimentScore ?? 0);
        const scoreB = Number(b.confidenceScore ?? b.sentimentScore ?? 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return new Date(b.reviewDate || b.date || 0) - new Date(a.reviewDate || a.date || 0);
      });
    } else {
      list.sort((a, b) => {
        const scoreA = Number(a.confidenceScore ?? a.sentimentScore ?? 0);
        const scoreB = Number(b.confidenceScore ?? b.sentimentScore ?? 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return new Date(b.reviewDate || b.date || 0) - new Date(a.reviewDate || a.date || 0);
      });
    }
    return list.slice(0, 10);
  }, [filteredSentimentReviews, selectedSentimentFilter]);

  const SENTIMENT_PER_PAGE = 5;

  const currentFeedbackReviews = useMemo(() => {
    if (sentimentViewMode === 'top10') {
      return top10SentimentReviews;
    }
    const startIndex = (feedbackPage - 1) * SENTIMENT_PER_PAGE;
    return filteredSentimentReviews.slice(startIndex, startIndex + SENTIMENT_PER_PAGE);
  }, [sentimentViewMode, top10SentimentReviews, filteredSentimentReviews, feedbackPage]);

  const totalFeedbackPages = useMemo(() => {
    if (sentimentViewMode === 'top10') return 1;
    return Math.max(1, Math.ceil(filteredSentimentReviews.length / SENTIMENT_PER_PAGE));
  }, [sentimentViewMode, filteredSentimentReviews.length]);

  const handleSelectSentiment = (sentiment, viewMode = 'top10') => {
    setSelectedSentimentFilter(sentiment);
    setSentimentViewMode(viewMode);
    setFeedbackPage(1);
  };

  const renderSentimentSliceLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, value }) => {
    if (!value || value === 0) return null;
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text
        x={x}
        y={y}
        fill="#ffffff"
        textAnchor="middle"
        dominantBaseline="central"
        className="font-black text-xs pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]"
        style={{ fontWeight: 900, fontSize: '13px' }}
      >
        {value}
      </text>
    );
  };

  const SentimentBreakdownTooltip = ({ active, payload }) => {
    if (!active) return null;
    const currentName = payload && payload.length
      ? (payload[0]?.name || payload[0]?.payload?.name || '').toLowerCase()
      : (hoveredSentiment || null);
    return (
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 p-3.5 font-['Inter',sans-serif] text-xs w-[260px] pointer-events-none z-50 animate-fade-in select-none">
        <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-100">
          <span className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5 whitespace-nowrap">
            <Brain className="w-4 h-4 text-[#2563eb] shrink-0" />
            AI Sentiment Breakdown
          </span>
          <span className="font-black text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100 shrink-0 whitespace-nowrap">
            Total: {sentimentStats.total}
          </span>
        </div>

        <div className="space-y-1.5">
          {/* Positive */}
          <div className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-all ${
            currentName === 'positive' || hoveredSentiment === 'positive' ? 'bg-emerald-50 border border-emerald-300 font-bold shadow-2xs ring-1 ring-emerald-500/20' : 'bg-slate-50/70 border border-transparent'
          }`}>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-2xs shrink-0"></span>
              <span className="text-slate-800 font-semibold">Positive</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-black text-emerald-700 text-xs">{sentimentStats.positive}</span>
              <span className="text-[10px] text-slate-400 font-semibold">({sentimentStats.positivePercentage}%)</span>
            </div>
          </div>

          {/* Neutral */}
          <div className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-all ${
            currentName === 'neutral' || hoveredSentiment === 'neutral' ? 'bg-amber-50 border border-amber-300 font-bold shadow-2xs ring-1 ring-amber-500/20' : 'bg-slate-50/70 border border-transparent'
          }`}>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-2xs shrink-0"></span>
              <span className="text-slate-800 font-semibold">Neutral</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-black text-amber-700 text-xs">{sentimentStats.neutral}</span>
              <span className="text-[10px] text-slate-400 font-semibold">({sentimentStats.neutralPercentage}%)</span>
            </div>
          </div>

          {/* Negative */}
          <div className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-all ${
            currentName === 'negative' || hoveredSentiment === 'negative' ? 'bg-rose-50 border border-rose-300 font-bold shadow-2xs ring-1 ring-rose-500/20' : 'bg-slate-50/70 border border-transparent'
          }`}>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-2xs shrink-0"></span>
              <span className="text-slate-800 font-semibold">Negative</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-black text-rose-700 text-xs">{sentimentStats.negative}</span>
              <span className="text-[10px] text-slate-400 font-semibold">({sentimentStats.negativePercentage}%)</span>
            </div>
          </div>
        </div>

        <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span>Total Verified Reviews</span>
          <span className="font-bold text-slate-900 shrink-0">{sentimentStats.total}</span>
        </div>
      </div>
    );
  };

  const totalReviewsPages = Math.max(1, Math.ceil(partnerReviews.length / FEEDBACK_PER_PAGE));
  const currentReviewsList = partnerReviews.slice(
    (reviewsPage - 1) * FEEDBACK_PER_PAGE,
    reviewsPage * FEEDBACK_PER_PAGE
  );

  // Chart view toggle: 'sentiment' vs 'categories'
  const [chartView, setChartView] = useState('sentiment');

  // Month names for display
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // Derive available years from reviews + complaints
  const availableYears = useMemo(() => {
    const yearSet = new Set();
    yearSet.add(now.getFullYear());
    [...partnerReviews, ...partnerComplaints].forEach(item => {
      const d = item.reviewDate || item.complaintDate || item.createdAt || item.date;
      if (d) {
        const y = new Date(d).getFullYear();
        if (!isNaN(y) && y >= 2020 && y <= 2030) yearSet.add(y);
      }
    });
    return [...yearSet].sort((a, b) => b - a);
  }, [partnerReviews, partnerComplaints]);

  // Filter reviews & complaints by selected time period
  const { filteredReviews, filteredComplaints, periodLabel } = useMemo(() => {
    const filterByDate = (items, dateKey) => items.filter(item => {
      const d = item[dateKey] || item.createdAt || item.date;
      if (!d) return false;
      const parsed = new Date(d);
      if (isNaN(parsed)) return false;

      if (timePeriod === 'thisWeek') {
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);
        return parsed >= startOfWeek;
      }
      if (timePeriod === 'thisMonth') {
        return parsed.getFullYear() === now.getFullYear() && parsed.getMonth() === now.getMonth();
      }
      if (timePeriod === 'thisYear') {
        return parsed.getFullYear() === now.getFullYear();
      }
      if (timePeriod === 'custom') {
        return parsed.getFullYear() === selectedYear && parsed.getMonth() === selectedMonth;
      }
      return true; // 'allTime'
    });

    let label = '';
    if (timePeriod === 'thisWeek') label = 'This Week';
    else if (timePeriod === 'thisMonth') label = `${MONTH_FULL[now.getMonth()]} ${now.getFullYear()}`;
    else if (timePeriod === 'thisYear') label = `Year ${now.getFullYear()}`;
    else if (timePeriod === 'custom') label = `${MONTH_FULL[selectedMonth]} ${selectedYear}`;
    else label = 'All Time';

    return {
      filteredReviews: filterByDate(partnerReviews, 'reviewDate'),
      filteredComplaints: filterByDate(partnerComplaints, 'complaintDate'),
      periodLabel: label,
    };
  }, [partnerReviews, partnerComplaints, timePeriod, selectedYear, selectedMonth]);

  // Dynamic Partner-Specific Sentiment Trajectory
  const currentSentimentData = useMemo(() => {
    // Determine bucket type based on period
    const isYearly = timePeriod === 'thisYear' || timePeriod === 'allTime';
    const isWeekly = timePeriod === 'thisWeek';

    let buckets, getBucketIndex;
    if (isYearly) {
      buckets = MONTH_NAMES.slice();
      getBucketIndex = (parsed) => parsed.getMonth();
    } else if (isWeekly) {
      buckets = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      getBucketIndex = (parsed) => (parsed.getDay() + 6) % 7;
    } else {
      // Monthly view -> weeks
      buckets = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
      getBucketIndex = (parsed) => Math.min(3, Math.floor((parsed.getDate() - 1) / 7));
    }

    const result = buckets.map(b => ({
      day: b,
      positive: 0,
      neutral: 0,
      negative: 0,
      resolvedComplaints: 0,
      matchedReviews: [],
      matchedComplaints: [],
      isFallback: false,
    }));

    let hasDated = false;
    filteredReviews.forEach(r => {
      const d = r.reviewDate || r.createdAt || r.date;
      if (d) {
        const parsed = new Date(d);
        if (!isNaN(parsed)) {
          hasDated = true;
          const sent = (r.sentiment || '').toLowerCase();
          const idx = getBucketIndex(parsed);
          if (idx >= 0 && idx < result.length) {
            result[idx].matchedReviews.push(r);
            if (sent === 'positive') result[idx].positive += 1;
            else if (sent === 'negative') result[idx].negative += 1;
            else result[idx].neutral += 1;
          }
        }
      }
    });

    filteredComplaints.forEach(c => {
      const d = c.complaintDate || c.createdAt || c.date;
      if (d) {
        const parsed = new Date(d);
        if (!isNaN(parsed)) {
          hasDated = true;
          const idx = getBucketIndex(parsed);
          if (idx >= 0 && idx < result.length) {
            result[idx].matchedComplaints.push(c);
            if ((c.status || '').toLowerCase() === 'resolved') {
              result[idx].resolvedComplaints += 1;
            } else {
              result[idx].negative += 1;
            }
          }
        }
      }
    });

    // Fallback distribution if no dated entries
    const totalEvents = result.reduce((s, r) => s + r.positive + r.neutral + r.negative + r.resolvedComplaints, 0);
    if (!hasDated || totalEvents === 0) {
      const fallbackReviewsPool = filteredReviews.length > 0 ? filteredReviews : partnerReviews;
      const fallbackComplaintsPool = filteredComplaints.length > 0 ? filteredComplaints : partnerComplaints;
      const pos = fallbackReviewsPool.filter(r => (r.sentiment || '').toLowerCase() === 'positive').length;
      const neu = fallbackReviewsPool.filter(r => (r.sentiment || '').toLowerCase() === 'neutral').length;
      const neg = fallbackReviewsPool.filter(r => (r.sentiment || '').toLowerCase() === 'negative').length;
      const res = fallbackComplaintsPool.filter(c => (c.status || '').toLowerCase() === 'resolved').length;
      const unres = fallbackComplaintsPool.filter(c => (c.status || '').toLowerCase() !== 'resolved').length;

      const len = buckets.length;
      return buckets.map((day, idx) => {
        const w = 1 / len;
        return {
          day,
          positive: Math.round(pos * w) || (pos > 0 && idx % 2 === 1 ? 1 : 0),
          neutral: Math.round(neu * w) || 0,
          negative: Math.round((neg + unres) * w) || ((neg + unres) > 0 && idx === 2 ? 1 : 0),
          resolvedComplaints: Math.round(res * w) || 0,
          matchedReviews: fallbackReviewsPool,
          matchedComplaints: fallbackComplaintsPool,
          isFallback: true,
        };
      });
    }

    return result;
  }, [filteredReviews, filteredComplaints, partnerReviews, partnerComplaints, timePeriod]);

  // 8 Predefined Operational Complaint Categories (Table 18) - Computed Real-Time from Partner Complaints
  const CATEGORY_META = [
    { key: 'wifi', category: 'Wi-Fi', fullName: 'Wi-Fi Connectivity', color: '#ef4444' },
    { key: 'cleanliness', category: 'Cleanliness', fullName: 'Room Cleanliness', color: '#f59e0b' },
    { key: 'maintenance', category: 'Maintenance', fullName: 'Facilities & Maintenance', color: '#2563eb' },
    { key: 'staff', category: 'Staff', fullName: 'Staff Service', color: '#6366f1' },
    { key: 'noise', category: 'Noise', fullName: 'Noise & Disturbance', color: '#8b5cf6' },
    { key: 'amenities', category: 'Amenities', fullName: 'Amenities & Supplies', color: '#10b981' },
    { key: 'billing', category: 'Billing', fullName: 'Billing & Pricing', color: '#06b6d4' },
    { key: 'accessibility', category: 'Accessibility', fullName: 'Accessibility', color: '#64748b' },
  ];

  const matchesCategoryMeta = (c, metaKey) => {
    const cat = (c.category || '').toLowerCase();
    const desc = (c.description || '').toLowerCase();
    if (metaKey === 'wifi') return cat.includes('wifi') || cat.includes('wi-fi') || desc.includes('wifi');
    if (metaKey === 'cleanliness') return cat.includes('clean') || desc.includes('clean') || desc.includes('dirty');
    if (metaKey === 'maintenance') return cat.includes('maint') || cat.includes('facilit') || desc.includes('leak') || desc.includes('broken') || desc.includes('aircon') || desc.includes('ac');
    if (metaKey === 'staff') return cat.includes('staff') || cat.includes('service') || desc.includes('staff') || desc.includes('reception');
    if (metaKey === 'noise') return cat.includes('noise') || cat.includes('disturb') || desc.includes('loud') || desc.includes('sound');
    if (metaKey === 'amenities') return cat.includes('amenit') || cat.includes('suppl') || desc.includes('towel') || desc.includes('soap');
    if (metaKey === 'billing') return cat.includes('bill') || cat.includes('price') || desc.includes('charge') || desc.includes('refund');
    if (metaKey === 'accessibility') return cat.includes('access') || desc.includes('wheelchair') || desc.includes('ramp') || desc.includes('elevator');
    return false;
  };

  const categoryFrequencyData = useMemo(() => {
    const total = partnerComplaints.length;
    return CATEGORY_META.map(meta => {
      const count = partnerComplaints.filter(c => matchesCategoryMeta(c, meta.key)).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return {
        ...meta,
        count,
        pct,
      };
    });
  }, [partnerComplaints]);

  const topCategories = useMemo(() =>
    [...categoryFrequencyData].filter(c => c.count > 0).sort((a, b) => b.count - a.count),
    [categoryFrequencyData]
  );

  const navigateToSentimentSeries = (series) => {
    sentimentSeriesClickedRef.current = true;
    setTimeout(() => {
      sentimentSeriesClickedRef.current = false;
    }, 100);
    if (series === 'resolved') {
      navigate('/partner/feedback?status=resolved', { state: { statusFilter: 'resolved' } });
    } else if (series === 'positive') {
      navigate('/partner/sentiment?sentiment=positive', { state: { sentimentFilter: 'positive' } });
    } else if (series === 'negative') {
      navigate('/partner/sentiment?sentiment=negative', { state: { sentimentFilter: 'negative' } });
    } else {
      navigate('/partner/sentiment?sentiment=all', { state: { sentimentFilter: 'all' } });
    }
  };

  const navigateToCategoryFilter = (categoryName) => {
    if (!categoryName) return;
    navigate(`/partner/feedback?category=${encodeURIComponent(categoryName)}`, {
      state: { categoryFilter: categoryName }
    });
  };

  return (
    <div className="flex h-screen bg-[#f8fafc] relative overflow-hidden font-['Inter',sans-serif] text-slate-800">
      {/* Ambient Background Orbs for Glassmorphism */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] rounded-full bg-blue-200/30 blur-[120px]"></div>
        <div className="absolute top-[60%] -right-[10%] w-[50%] h-[50%] rounded-full bg-sky-200/20 blur-[120px]"></div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SIDEBAR NAVIGATION (Role-based for Hotel Partner)
      ───────────────────────────────────────────────────────────── */}
      <aside className="w-[260px] h-full flex flex-col z-10 border-r border-slate-100 bg-white shrink-0">
        {/* Brand Header */}
        <div className="h-[70px] sm:h-[76px] flex items-center px-6 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-slate-100 shadow-md shadow-blue-500/10 flex items-center justify-center bg-[#1a2332] shrink-0">
              <img src="/logo.png" alt="AnaCom Logo" className="w-[120%] h-[120%] max-w-none object-cover" />
            </div>
            <div>
              <span className="font-['Inter',sans-serif] text-xl font-black tracking-tight text-[#2563eb] leading-none block">
                AnaCom
              </span>
              <span className="text-[10px] font-extrabold text-slate-400 tracking-wider uppercase mt-1 block">
                Partner Portal
              </span>
            </div>
          </div>
        </div>

        {/* Navigation List Grouped by Category */}
        <nav className="px-3 py-3 space-y-3 flex-1 overflow-y-auto">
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
                    className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl font-['Inter',sans-serif] text-xs font-semibold transition-all duration-150 no-underline cursor-pointer ${isActive
                        ? 'bg-white shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-slate-100 text-[#2563eb] font-bold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50/80'
                      }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 transition-colors ${isActive ? 'text-[#2563eb]' : 'text-slate-400 group-hover:text-slate-600'}`} />
                    <span className="flex-1 text-left truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom User Profile Card & Sign Out */}
        <div className="p-3.5 border-t border-slate-100 shrink-0 space-y-2">
          <div className="bg-slate-50/80 border border-slate-200/60 rounded-xl p-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#eff6ff] border border-blue-100 flex items-center justify-center text-[#2563eb] font-bold text-xs shrink-0 overflow-hidden">
              {user.profilePictureUrl ? (
                <img src={user.profilePictureUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 truncate leading-tight">{displayName}</p>
              <p className="font-['Inter',sans-serif] text-[10px] text-slate-400 truncate mt-0.5">{user.email}</p>
            </div>
            <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#2563eb] bg-[#eff6ff] px-1.5 py-0.5 rounded-md border border-blue-100 shrink-0">
              {user.role || 'Partner'}
            </span>
          </div>

          <button
            onClick={() => setLogoutModalOpen(true)}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50/70 transition-colors cursor-pointer rounded-xl"
          >
            <LogOut className="w-4 h-4 text-slate-400 group-hover:text-rose-600" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* ─────────────────────────────────────────────────────────────
          MAIN CONTENT AREA
      ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden relative">
        {/* Top Header */}
        <header className="px-6 lg:px-10 pt-8 pb-4 flex items-center justify-between shrink-0">
          <div>
            {!['properties', 'bookings', 'reviews'].includes(activeTab) && (
              <>
                <h1 className="font-['Inter',sans-serif] text-xl font-black tracking-tight text-slate-900">
                  {activeTab === 'dashboard' && 'Partner Overview'}
                  {activeTab === 'sentiment' && 'AI Sentiment Intelligence'}
                </h1>
                <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                  {activeTab === 'dashboard' && "Monitor your property performance, reservations, and guest satisfaction"}
                  {activeTab === 'sentiment' && 'Natural Language Processing sentiment analytics on guest reviews'}
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            {activeHotels.length === 1 && (
              <div className="hidden sm:flex items-center gap-2 bg-sky-50 border border-sky-200/80 px-3.5 py-1.5 rounded-full text-xs font-bold text-sky-700 shadow-xs">
                <Building2 className="w-3.5 h-3.5 text-sky-600" />
                <span>{activeHotels[0].name || activeHotels[0].hotelName}</span>
              </div>
            )}
            <button
              onClick={() => navigate('/partner/notifications')}
              className="w-10 h-10 flex items-center justify-center bg-white border border-slate-200/80 rounded-xl shadow-xs text-slate-500 hover:text-[#2563eb] transition-colors relative cursor-pointer"
              aria-label="View notifications"
            >
              <Bell className="w-4 h-4" />
              {negativeReviews.length > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Content Container */}
        <div className="flex-1 overflow-y-auto px-6 lg:px-10 pb-12 pt-2 space-y-6">
          <div className="max-w-[1400px] mx-auto">

            {/* ═════════════════════════════════════════════════════════
                TAB: DASHBOARD
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6 animate-fade-in">
                {/* 4 KPI Metric Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

                  {/* 1. Total Properties */}
                  <div
                    onClick={() => navigate('/partner/properties')}
                    className="bg-white/85 backdrop-blur-xl border border-white/90 hover:border-blue-200/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 group-hover:text-[#2563eb] transition-colors">
                          Total Properties
                        </span>
                        <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                          {activeHotels.length > 0 ? activeHotels.length : 1}
                        </h3>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                        <Building2 className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>+12%</span>
                      <span className="text-slate-400 font-medium ml-1">vs last month</span>
                    </div>
                  </div>

                  {/* 2. Platform Revenue */}
                  <div
                    onClick={() => navigate('/partner/bookings')}
                    className="bg-white/85 backdrop-blur-xl border border-white/90 hover:border-blue-200/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 group-hover:text-[#2563eb] transition-colors">
                          Monthly Revenue
                        </span>
                        <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2" title={`₱${totalRevenue.toLocaleString()}`}>
                          {totalRevenue >= 1000000
                            ? `₱${(totalRevenue / 1000000).toFixed(1)}M`
                            : totalRevenue >= 10000
                              ? `₱${(totalRevenue / 1000).toFixed(1)}k`
                              : `₱${totalRevenue.toLocaleString()}`}
                        </h3>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0 font-black text-sm group-hover:scale-110 transition-transform">
                        ₱
                      </div>
                    </div>
                    <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>{partnerBookings.length > 0 ? `${partnerBookings.length} bookings` : 'Live'}</span>
                      <span className="text-slate-400 font-medium ml-1">real-time sync</span>
                    </div>
                  </div>

                  {/* 3. Active Bookings */}
                  <div
                    onClick={() => navigate('/partner/bookings')}
                    className="bg-white/85 backdrop-blur-xl border border-white/90 hover:border-indigo-200/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(99,102,241,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 group-hover:text-[#6366f1] transition-colors">
                          Active Bookings
                        </span>
                        <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                          {activeBookingsCount}
                        </h3>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#f5f3ff] text-[#6366f1] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                        <Activity className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Active</span>
                      <span className="text-slate-400 font-medium ml-1">reservations</span>
                    </div>
                  </div>

                  {/* 4. Average Rating */}
                  <div
                    onClick={() => navigate('/partner/reviews')}
                    className="bg-white/85 backdrop-blur-xl border border-white/90 hover:border-amber-200/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(245,158,11,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 group-hover:text-[#f59e0b] transition-colors">
                          Average Rating
                        </span>
                        <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                          {avgRating > 0 ? avgRating.toFixed(1) : '4.5'}
                        </h3>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#fefce8] text-[#f59e0b] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                        <Star className="w-5 h-5 fill-current" />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>{partnerReviews.length}</span>
                      <span className="text-slate-400 font-medium ml-1">verified reviews</span>
                    </div>
                  </div>
                </div>

                {/* Main Section: Booking Volume Chart (Left 65%) + Recent Activity (Right 35%) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

                  {/* Option 2: Guest Sentiment & Operational Performance Chart (Figure 13 & Table 18) */}
                  <div className="lg:col-span-8 bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">

                    {/* Header with Clean Typography Hierarchy */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                      <div>
                        <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900 tracking-tight">
                          {chartView === 'sentiment' ? 'Guest Sentiment Trends' : 'Feedback Categories'}
                        </h2>
                        <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                          {chartView === 'sentiment'
                            ? 'Daily sentiment distribution and in-stay resolution trajectory'
                            : 'Incident frequency across 8 operational service domains'}
                        </p>
                      </div>

                      {/* Right Controls: Segmented Switcher + Time Period Filter */}
                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <div className="bg-slate-100/90 p-1 rounded-xl flex items-center gap-0.5 border border-slate-200/70">
                          <button
                            type="button"
                            onClick={() => setChartView('sentiment')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${chartView === 'sentiment'
                                ? 'bg-white text-[#2563eb] shadow-xs'
                                : 'text-slate-500 hover:text-slate-800'
                              }`}
                          >
                            <Brain className="w-3.5 h-3.5" />
                            <span>Sentiment</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setChartView('categories')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${chartView === 'categories'
                                ? 'bg-white text-[#2563eb] shadow-xs'
                                : 'text-slate-500 hover:text-slate-800'
                              }`}
                          >
                            <BarChart3 className="w-3.5 h-3.5" />
                            <span>Categories</span>
                          </button>
                        </div>

                        {/* Time Period Filter */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setShowTimePicker(!showTimePicker)}
                            className="font-['Inter',sans-serif] text-xs font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Calendar className="w-3.5 h-3.5 text-[#2563eb]" />
                            <span>{periodLabel}</span>
                            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showTimePicker ? 'rotate-180' : ''}`} />
                          </button>

                          {/* Time Period Dropdown Panel */}
                          {showTimePicker && (
                            <div className="absolute right-0 top-full mt-2 w-[280px] bg-white/98 backdrop-blur-xl border border-slate-200/80 rounded-2xl shadow-[0_16px_48px_rgba(0,0,0,0.12)] z-50 overflow-hidden animate-fade-in">
                              {/* Preset Periods */}
                              <div className="p-3 border-b border-slate-100">
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2 px-1">Quick Periods</p>
                                <div className="grid grid-cols-2 gap-1.5">
                                  {[
                                    { id: 'thisWeek', label: 'This Week', icon: '📅' },
                                    { id: 'thisMonth', label: 'This Month', icon: '📆' },
                                    { id: 'thisYear', label: 'This Year', icon: '📊' },
                                    { id: 'allTime', label: 'All Time', icon: '🕐' },
                                  ].map(p => (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => { setTimePeriod(p.id); setShowTimePicker(false); }}
                                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${timePeriod === p.id
                                          ? 'bg-[#eff6ff] text-[#2563eb] border border-blue-200/80 shadow-xs'
                                          : 'text-slate-600 hover:bg-slate-50 border border-transparent'
                                        }`}
                                    >
                                      <span>{p.icon}</span>
                                      <span>{p.label}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Custom Year & Month Picker */}
                              <div className="p-3">
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2 px-1">Custom Period</p>
                                <div className="flex items-center gap-2">
                                  {/* Year Selector */}
                                  <select
                                    value={selectedYear}
                                    onChange={(e) => { setSelectedYear(Number(e.target.value)); setTimePeriod('custom'); }}
                                    className="flex-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200/80 cursor-pointer focus:outline-none focus:border-[#2563eb] focus:ring-1 focus:ring-[#2563eb]/20 transition-all appearance-none"
                                    style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%2394a3b8\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M6 9l6 6 6-6\'/%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 8px center', paddingRight: '24px' }}
                                  >
                                    {availableYears.map(y => (
                                      <option key={y} value={y}>{y}</option>
                                    ))}
                                  </select>

                                  {/* Month Selector */}
                                  <select
                                    value={selectedMonth}
                                    onChange={(e) => { setSelectedMonth(Number(e.target.value)); setTimePeriod('custom'); }}
                                    className="flex-[1.3] px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200/80 cursor-pointer focus:outline-none focus:border-[#2563eb] focus:ring-1 focus:ring-[#2563eb]/20 transition-all appearance-none"
                                    style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%2394a3b8\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M6 9l6 6 6-6\'/%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 8px center', paddingRight: '24px' }}
                                  >
                                    {MONTH_FULL.map((m, idx) => (
                                      <option key={m} value={idx}>{m}</option>
                                    ))}
                                  </select>
                                </div>

                                {/* Apply Custom Button */}
                                <button
                                  type="button"
                                  onClick={() => { setTimePeriod('custom'); setShowTimePicker(false); }}
                                  className="mt-2.5 w-full px-3 py-2 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                                >
                                  <Filter className="w-3.5 h-3.5" />
                                  <span>Apply — {MONTH_FULL[selectedMonth]} {selectedYear}</span>
                                </button>
                              </div>

                              {/* Data Summary Footer */}
                              <div className="px-3 py-2 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-[10px] font-semibold text-slate-400">
                                  {filteredReviews.length} reviews • {filteredComplaints.length} complaints
                                </span>
                                <span className="text-[10px] font-bold text-[#2563eb]">
                                  {periodLabel}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Recharts Performance Visualizer */}
                    <div className="w-full h-[260px]">
                      <ResponsiveContainer width="100%" height="100%">
                        {chartView === 'sentiment' ? (
                          <AreaChart
                            data={currentSentimentData}
                            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                            className="cursor-pointer"
                            onClick={(state) => {
                              if (sentimentSeriesClickedRef.current) return;
                              const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                              const bucket = idx >= 0
                                ? currentSentimentData[idx]
                                : currentSentimentData.find(b => b.day === state?.activeLabel);
                              if (bucket) {
                                navigate('/partner/sentiment?sentiment=all', {
                                  state: { sentimentFilter: 'all', periodLabel: bucket.day }
                                });
                              } else {
                                navigate('/partner/sentiment');
                              }
                            }}
                          >
                            <defs>
                              <linearGradient id="positiveGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                                <stop offset="100%" stopColor="#10b981" stopOpacity={0.0} />
                              </linearGradient>
                              <linearGradient id="negativeGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#ef4444" stopOpacity={0.30} />
                                <stop offset="100%" stopColor="#ef4444" stopOpacity={0.0} />
                              </linearGradient>
                              <linearGradient id="resolvedGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#2563eb" stopOpacity={0.25} />
                                <stop offset="100%" stopColor="#2563eb" stopOpacity={0.0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis
                              dataKey="day"
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'Inter' }}
                              dy={8}
                            />
                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'Inter' }}
                              allowDecimals={false}
                            />
                            <Tooltip content={<CustomChartTooltip />} />
                            <Area
                              type="monotone"
                              dataKey="positive"
                              name="Positive Sentiment"
                              stroke="#10b981"
                              strokeWidth={2.5}
                              fillOpacity={1}
                              fill="url(#positiveGradient)"
                              style={{ cursor: 'pointer' }}
                              onClick={() => navigateToSentimentSeries('positive')}
                              activeDot={{
                                r: 6,
                                fill: '#10b981',
                                stroke: '#fff',
                                strokeWidth: 2,
                                style: { cursor: 'pointer' },
                                onClick: (e) => {
                                  e?.stopPropagation?.();
                                  navigateToSentimentSeries('positive');
                                },
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="resolvedComplaints"
                              name="Resolved In-Stay Issues"
                              stroke="#2563eb"
                              strokeWidth={2}
                              fillOpacity={1}
                              fill="url(#resolvedGradient)"
                              style={{ cursor: 'pointer' }}
                              onClick={() => navigateToSentimentSeries('resolved')}
                              activeDot={{
                                r: 5,
                                fill: '#2563eb',
                                stroke: '#fff',
                                strokeWidth: 2,
                                style: { cursor: 'pointer' },
                                onClick: (e) => {
                                  e?.stopPropagation?.();
                                  navigateToSentimentSeries('resolved');
                                },
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="negative"
                              name="Negative Concerns"
                              stroke="#ef4444"
                              strokeWidth={2}
                              fillOpacity={1}
                              fill="url(#negativeGradient)"
                              style={{ cursor: 'pointer' }}
                              onClick={() => navigateToSentimentSeries('negative')}
                              activeDot={{
                                r: 5,
                                fill: '#ef4444',
                                stroke: '#fff',
                                strokeWidth: 2,
                                style: { cursor: 'pointer' },
                                onClick: (e) => {
                                  e?.stopPropagation?.();
                                  navigateToSentimentSeries('negative');
                                },
                              }}
                            />
                          </AreaChart>
                        ) : (
                          <BarChart
                            data={categoryFrequencyData}
                            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                            className="cursor-pointer"
                            onClick={(state) => {
                              const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                              const entry = idx >= 0
                                ? categoryFrequencyData[idx]
                                : categoryFrequencyData.find(c => c.category === state?.activeLabel);
                              if (entry) {
                                navigateToCategoryFilter(entry.fullName || entry.category);
                              }
                            }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis
                              dataKey="category"
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'Inter', fontWeight: 600 }}
                              dy={8}
                              interval={0}
                            />
                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'Inter' }}
                              allowDecimals={false}
                            />
                            <Tooltip content={<CustomChartTooltip />} cursor={{ fill: 'rgba(37, 99, 235, 0.05)' }} />
                            <Bar
                              dataKey="count"
                              name="Reported Incidents"
                              radius={[6, 6, 0, 0]}
                              style={{ cursor: 'pointer' }}
                              onClick={(barData) => {
                                const name = barData?.fullName || barData?.payload?.fullName || barData?.category || barData?.payload?.category;
                                if (name) navigateToCategoryFilter(name);
                              }}
                            >
                              {categoryFrequencyData.map((entry, index) => (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={entry.color}
                                  style={{ cursor: 'pointer' }}
                                  className="transition-opacity hover:opacity-85 cursor-pointer"
                                  onClick={(e) => {
                                    e?.stopPropagation?.();
                                    navigateToCategoryFilter(entry.fullName || entry.category);
                                  }}
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        )}
                      </ResponsiveContainer>
                    </div>

                    {/* Dynamic Footer Legend / KPI Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-slate-100 text-xs font-semibold">
                      {chartView === 'sentiment' ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => navigateToSentimentSeries('positive')}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-transparent bg-slate-50/70 hover:bg-emerald-50 hover:border-emerald-200 text-emerald-600 transition-all cursor-pointer"
                            >
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                              <span>Positive ({sentimentStats.positivePercentage}%)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => navigateToSentimentSeries('resolved')}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-transparent bg-slate-50/70 hover:bg-blue-50 hover:border-blue-200 text-[#2563eb] transition-all cursor-pointer"
                            >
                              <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" />
                              <span>Resolved In-Stay Concerns ({partnerComplaints.length > 0 ? Math.round((resolvedComplaintsCount / partnerComplaints.length) * 100) : 100}% SLA)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => navigateToSentimentSeries('negative')}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-transparent bg-slate-50/70 hover:bg-rose-50 hover:border-rose-200 text-rose-500 transition-all cursor-pointer"
                            >
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                              <span>Negative Feedback ({sentimentStats.negativePercentage}%)</span>
                            </button>
                          </div>
                          <Link
                            to="/partner/sentiment"
                            className="text-[#2563eb] hover:underline font-bold text-xs no-underline flex items-center gap-1 shrink-0"
                          >
                            <span>View AI Sentiment →</span>
                          </Link>
                        </>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-slate-500 font-medium text-xs">Top Recurring Issues:</span>
                            {topCategories.length > 0 ? (
                              topCategories.slice(0, 4).map((item, idx) => (
                                <button
                                  key={item.category}
                                  type="button"
                                  onClick={() => navigateToCategoryFilter(item.fullName || item.category)}
                                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition-all cursor-pointer flex items-center gap-1.5 ${
                                    idx === 0
                                      ? 'bg-red-50 hover:bg-red-100 text-red-600 border-red-100'
                                      : idx === 1
                                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-600 border-amber-100'
                                        : 'bg-blue-50 hover:bg-blue-100 text-blue-600 border-blue-100'
                                  }`}
                                >
                                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                  <span>{idx + 1}. {item.fullName || item.category} ({item.pct}%)</span>
                                </button>
                              ))
                            ) : (
                              <span className="text-[11px] text-slate-400 font-medium italic">
                                No incident reports logged for this property
                              </span>
                            )}
                          </div>
                          <Link
                            to="/partner/feedback"
                            className="text-[#2563eb] hover:underline font-bold text-xs no-underline flex items-center gap-1 shrink-0"
                          >
                            <span>Triage Feedback →</span>
                          </Link>
                        </>
                      )}
                    </div>

                  </div>

                  {/* Recent Activity Timeline */}
                  <div className="lg:col-span-4 bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                    <div>
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900 mb-5">
                        Recent Activity
                      </h2>

                      <div className="relative">
                        {/* Vertical Connecting Line running right through dot centers */}
                        <div className="absolute left-[17px] top-3.5 bottom-3.5 w-[2px] bg-slate-100 z-0" />

                        <div className="space-y-2 relative z-10">
                          {/* 1. Platform Login */}
                          <div className="flex items-start gap-3 p-2 rounded-xl">
                            <div className="w-5 flex items-center justify-center shrink-0 pt-0.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb] ring-4 ring-white shadow-xs" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 leading-tight">
                                Partner Session Login
                              </p>
                              <p className="font-['Inter',sans-serif] text-[11px] text-slate-400 font-medium mt-0.5">
                                by {displayName} • Just now
                              </p>
                            </div>
                          </div>

                          {/* 2. Latest Partner Reservation */}
                          {partnerBookings.length > 0 ? (
                            <div
                              onClick={() => navigate('/partner/bookings')}
                              className="flex items-start gap-3 p-2 rounded-xl cursor-pointer hover:bg-slate-50/80 transition-all group"
                            >
                              <div className="w-5 flex items-center justify-center shrink-0 pt-0.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb] ring-4 ring-white shadow-xs group-hover:scale-110 transition-transform" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 group-hover:text-[#2563eb] transition-colors leading-tight">
                                  Latest Reservation (#{partnerBookings[0].bookingId || partnerBookings[0].id || '101'})
                                </p>
                                <p className="font-['Inter',sans-serif] text-[11px] text-slate-400 font-medium mt-0.5">
                                  by {partnerBookings[0].guestName || 'Guest User'} • {partnerBookings[0].status || 'Confirmed'}
                                </p>
                                <span className="font-['Inter',sans-serif] text-xs font-semibold text-[#2563eb] group-hover:underline block mt-0.5 text-left">
                                  {partnerBookings[0].hotelName || activeHotels[0]?.name || 'Property Unit'} (Room {partnerBookings[0].roomNumber || '1'})
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start gap-3 p-2 rounded-xl">
                              <div className="w-5 flex items-center justify-center shrink-0 pt-0.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 ring-4 ring-white shadow-xs" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-['Inter',sans-serif] text-xs font-bold text-slate-700 leading-tight">
                                  Reservation Desk Ready
                                </p>
                                <p className="font-['Inter',sans-serif] text-[11px] text-slate-400 font-medium mt-0.5">
                                  Awaiting incoming guest bookings
                                </p>
                              </div>
                            </div>
                          )}

                          {/* 3. Latest Verified Guest Review */}
                          {partnerReviews.length > 0 ? (
                            <div
                              onClick={() => navigate('/partner/reviews')}
                              className="flex items-start gap-3 p-2 rounded-xl cursor-pointer hover:bg-slate-50/80 transition-all group"
                            >
                              <div className="w-5 flex items-center justify-center shrink-0 pt-0.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] ring-4 ring-white shadow-xs group-hover:scale-110 transition-transform" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 group-hover:text-emerald-600 transition-colors leading-tight flex items-center gap-1.5 flex-wrap">
                                  <span>{partnerReviews[0].rating}-Star Guest Review</span>
                                  <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-extrabold">{partnerReviews[0].sentiment || 'Positive'}</span>
                                </p>
                                <p className="font-['Inter',sans-serif] text-[11px] text-slate-500 font-medium mt-0.5 truncate max-w-[210px]">
                                  "{partnerReviews[0].comment || partnerReviews[0].text || 'Great stay!'}"
                                </p>
                                <p className="font-['Inter',sans-serif] text-[10px] text-slate-400 font-medium mt-0.5">
                                  by {partnerReviews[0].userName || partnerReviews[0].author || 'Guest'}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start gap-3 p-2 rounded-xl">
                              <div className="w-5 flex items-center justify-center shrink-0 pt-0.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 ring-4 ring-white shadow-xs" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-['Inter',sans-serif] text-xs font-bold text-slate-700 leading-tight">
                                  Review Monitoring Active
                                </p>
                                <p className="font-['Inter',sans-serif] text-[11px] text-slate-400 font-medium mt-0.5">
                                  Real-time NLP sentiment enabled
                                </p>
                              </div>
                            </div>
                          )}

                          {/* 4. Latest Incident / Operational Status */}
                          {partnerComplaints.length > 0 ? (
                            <div
                              onClick={() => {
                                const targetId = partnerComplaints[0].complaintId || partnerComplaints[0].id;
                                navigate(`/partner/feedback?id=${targetId}`, {
                                  state: { selectedFeedbackId: targetId }
                                });
                              }}
                              className="flex items-start gap-3 p-2 rounded-xl cursor-pointer hover:bg-slate-50/80 transition-all group"
                            >
                              <div className="w-5 flex items-center justify-center shrink-0 pt-0.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b] ring-4 ring-white shadow-xs group-hover:scale-110 transition-transform" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 group-hover:text-amber-600 transition-colors leading-tight">
                                  Feedback Category: <span className="text-[#2563eb]">{partnerComplaints[0].category || 'General In-Stay'}</span>
                                </p>
                                <p className="font-['Inter',sans-serif] text-[11px] text-slate-400 font-medium mt-0.5">
                                  Ref #{partnerComplaints[0].complaintId || partnerComplaints[0].id} • Status: <span className="font-semibold text-slate-700">{partnerComplaints[0].status || 'Pending'}</span> ({partnerComplaints[0].urgency || 'Normal'})
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start gap-3 p-2 rounded-xl">
                              <div className="w-5 flex items-center justify-center shrink-0 pt-0.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] ring-4 ring-white shadow-xs" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 leading-tight">
                                  Property Operating Normally
                                </p>
                                <p className="font-['Inter',sans-serif] text-[11px] text-slate-400 font-medium mt-0.5">
                                  0 active operational incidents
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ═════════════════════════════════════════════════════════
                TAB: PROPERTIES
            ═════════════════════════════════════════════════════════ */}
            {/* ═════════════════════════════════════════════════════════
                TAB: PROPERTIES (/partner/properties)
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'properties' && (
              <div className="space-y-6 animate-fade-in">
                {/* Header Banner */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0 shadow-xs">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[#2563eb] font-bold text-[10px] uppercase tracking-widest">Inventory Portfolio</span>
                      <h2 className="font-['Inter',sans-serif] text-xl font-black text-slate-900 tracking-tight mt-0.5">
                        My Properties & Listings
                      </h2>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                        Manage hotel listings, descriptions, photo galleries, and base nightly rates published across Davao City.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3.5 py-1.5 rounded-full border border-slate-200">
                      {activeHotels.length} {activeHotels.length === 1 ? 'Property' : 'Properties'} Managed
                    </span>
                  </div>
                </div>

                {/* Property Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {activeHotels.map((hotel, idx) => {
                    const gallery = Array.isArray(hotel.images) && hotel.images.length > 0
                      ? hotel.images
                      : (hotel.image ? [hotel.image] : []);
                    const coverPhoto = hotel.image || hotel.imageUrl || gallery[0] || '/images/hotels/marcopolo_exterior.jpg';
                    const baseRate = Number(hotel.pricePerNight || hotel.price || 2500);

                    return (
                      <div
                        key={hotel.id || hotel.hotelId || idx}
                        className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-xl transition-all duration-300 flex flex-col group"
                      >
                        {/* Cover Image & Gallery Overlay */}
                        <div className="h-56 overflow-hidden relative bg-slate-100">
                          <img
                            src={coverPhoto}
                            alt={hotel.name || hotel.hotelName}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = '/images/hotels/marcopolo_exterior.jpg';
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-black/20" />

                          {/* Top Badges */}
                          <div className="absolute top-3 left-3 flex items-center gap-1.5">
                            <span className="bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-full font-black text-[10px] uppercase tracking-wider text-slate-900 shadow-sm">
                              {hotel.type || hotel.hotelType || 'Hotel'}
                            </span>
                            <span className="bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-full font-bold text-[10px] text-white flex items-center gap-1 shadow-sm">
                              <Camera className="w-3 h-3 text-cyan-300" />
                              {gallery.length} {gallery.length === 1 ? 'Photo' : 'Photos'}
                            </span>
                          </div>

                          <div className="absolute top-3 right-3 bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-xl flex items-center gap-1.5 shadow-sm border border-slate-100">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            <span className="font-['Inter',sans-serif] font-black text-slate-900 text-xs">{hotel.rating || 4.5}</span>
                            <span className="text-[10px] text-slate-400 font-medium">({hotel.totalReviews || 0})</span>
                          </div>

                          {/* Bottom Info over Image */}
                          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
                            <div>
                              <p className="text-[10px] uppercase font-bold text-cyan-300 tracking-wider">Base Nightly Rate</p>
                              <div className="flex items-baseline gap-1">
                                <span className="text-xl font-black text-white drop-shadow">₱{baseRate.toLocaleString()}</span>
                                <span className="text-[11px] text-slate-200">/ night</span>
                              </div>
                            </div>
                            <span className="text-[10px] bg-emerald-500/90 text-white font-bold px-2 py-0.5 rounded-md shadow-xs">
                              Active Listing
                            </span>
                          </div>
                        </div>

                        {/* Card Body */}
                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          <div>
                            <h3 className="font-['Inter',sans-serif] font-black text-base text-slate-900 leading-tight">
                              {hotel.name || hotel.hotelName}
                            </h3>
                            <p className="font-['Inter',sans-serif] text-xs font-semibold text-slate-500 mt-1 flex items-center gap-1 truncate">
                              <Globe className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                              {hotel.location || hotel.address || 'Downtown'}, {hotel.city || 'Davao City'}
                            </p>

                            <p className="font-['Inter',sans-serif] text-xs text-slate-600 font-medium mt-2.5 line-clamp-2 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                              {hotel.description || 'Verified accommodation with modern hospitality services in Davao City.'}
                            </p>
                          </div>

                          {/* Gallery Thumbnails Strip */}
                          {gallery.length > 1 && (
                            <div className="pt-2">
                              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                                <span>Gallery Preview</span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditProperty(hotel, 'gallery')}
                                  className="text-[#2563eb] hover:underline font-semibold cursor-pointer"
                                >
                                  Manage All ({gallery.length})
                                </button>
                              </div>
                              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                {gallery.slice(0, 5).map((img, i) => (
                                  <div
                                    key={i}
                                    className={`w-12 h-12 rounded-lg overflow-hidden shrink-0 border relative ${
                                      img === coverPhoto ? 'border-[#2563eb] ring-2 ring-blue-500/30' : 'border-slate-200'
                                    }`}
                                  >
                                    <img
                                      src={img}
                                      alt="preview"
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        e.currentTarget.src = '/images/hotels/marcopolo_exterior.jpg';
                                      }}
                                    />
                                    {img === coverPhoto && (
                                      <span className="absolute bottom-0 inset-x-0 bg-blue-600 text-white text-[8px] font-black text-center uppercase">
                                        Cover
                                      </span>
                                    )}
                                  </div>
                                ))}
                                {gallery.length > 5 && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditProperty(hotel, 'gallery')}
                                    className="w-12 h-12 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs flex items-center justify-center shrink-0 border border-slate-200 cursor-pointer"
                                  >
                                    +{gallery.length - 5}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Action Buttons */}
                          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => handleOpenEditProperty(hotel, 'listing')}
                              className="w-full h-9 px-2.5 sm:px-3 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-xl text-xs font-bold transition-all shadow-sm shadow-blue-500/20 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Pencil className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">Edit Listing</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEditProperty(hotel, 'gallery')}
                              className="w-full h-9 px-2.5 sm:px-3 bg-slate-100 hover:bg-slate-200/80 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Camera className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <span className="truncate">Add Photos</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ═════════════════════════════════════════════════════════
                TAB: ROOM MANAGEMENT (/partner/rooms)
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'rooms' && (
              <div className="space-y-6 animate-fade-in">
                {/* Hotel Filter & Quick Controls Bar */}
                <div className="p-5 bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                        <Bed className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">Room & Suite Inventory</h2>
                        <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">Manage room categories, pricing, and physical room statuses</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-500">Property:</span>
                        <select
                          value={currentHotelId}
                          onChange={(e) => setSelectedHotelId(e.target.value)}
                          className="px-3 py-2 text-xs font-bold text-slate-800 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer min-w-[200px]"
                        >
                          {activeHotels.map(h => (
                            <option key={h.id || h.hotelId} value={h.id || h.hotelId}>
                              {h.name || h.hotelName}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Status Filter Tabs */}
                      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                        {[
                          { id: 'active', label: `Active (${activeTotalCount})` },
                          { id: 'archived', label: `Archived (${archivedTotalCount})` },
                        ].map(pill => (
                          <button
                            key={pill.id}
                            type="button"
                            onClick={() => setRoomFilter(pill.id)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              roomFilter === pill.id
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-500 hover:text-slate-900'
                            }`}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={loadRoomData}
                        title="Refresh Room Data"
                        className="p-2 text-slate-600 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-xl transition-all cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>

                      <button
                        onClick={handleOpenAddType}
                        className="px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        Add Type
                      </button>

                      <button
                        onClick={handleOpenAddRoom}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-md shadow-slate-900/10 transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        Add Room
                      </button>
                    </div>
                  </div>

                  {/* ── Search Bar for Room Types & Physical Rooms ── */}
                  <div className="pt-3 border-t border-slate-100">
                    <div className="relative w-full">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Search Room Types & Physical Rooms (by type name, room #, floor, amenities, nightly rate, status, or guest)..."
                        value={roomSearchQuery}
                        onChange={(e) => {
                          setRoomSearchQuery(e.target.value);
                          setRoomTypesPage(1);
                          setRoomsPage(1);
                        }}
                        className="w-full pl-10 pr-9 py-2.5 text-xs font-medium text-slate-900 bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all shadow-2xs"
                      />
                      {roomSearchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setRoomSearchQuery('');
                            setRoomTypesPage(1);
                            setRoomsPage(1);
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-200 transition-colors cursor-pointer"
                          title="Clear search"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Room Types Section */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-6 border-b border-slate-100">
                    <div>
                      <h3 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">Room Types & Pricing Tiers</h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">Rate categories available for guest bookings</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-['Inter',sans-serif] text-xs font-black text-black bg-slate-100 border border-slate-300 px-3 py-1 rounded-full">
                        {filteredRoomTypes.length} {filteredRoomTypes.length === 1 ? 'Type' : 'Types'}
                        {roomSearchQuery && ` (of ${partnerRoomTypes.length})`}
                      </span>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="pb-3 px-3 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center w-24">Photo</th>
                          <th style={{ textAlign: 'left' }} className="pb-3 px-4 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-left !text-left">Type Name</th>
                          <th style={{ textAlign: 'left' }} className="pb-3 px-4 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-left !text-left">Hotel</th>
                          <th className="pb-3 px-4 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center">Nightly Rate</th>
                          <th className="pb-3 px-4 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center">Capacity</th>
                          <th className="pb-3 px-4 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center">Amenities</th>
                          <th className="pb-3 px-4 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {paginatedRoomTypes.map(rt => {
                          const typeId = rt.id || rt.roomTypeId;
                          const typeName = rt.typeName || rt.name || 'Standard Suite';
                          const hotel = activeHotels.find(h => (h.id && Number(h.id) === Number(rt.hotelId)) || (h.hotelId && Number(h.hotelId) === Number(rt.hotelId)));
                          const hotelName = hotel?.name || `Hotel #${rt.hotelId}`;
                          const price = rt.pricePerNight ?? rt.price ?? rt.basePrice ?? 150;
                          const amenitiesList = Array.isArray(rt.amenities)
                            ? rt.amenities
                            : (rt.amenities ? String(rt.amenities).split(',') : []);

                          let roomImgs = [];
                          if (Array.isArray(rt.images)) roomImgs = [...rt.images];
                          else if (typeof rt.images === 'string' && rt.images.trim()) {
                            try { roomImgs = JSON.parse(rt.images); } catch { roomImgs = [rt.images]; }
                          }
                          const coverPhoto = rt.imageUrl || roomImgs[0];
                          const photoCount = roomImgs.length || (coverPhoto ? 1 : 0);

                          return (
                            <tr key={typeId} className="hover:bg-slate-50/50 transition-colors">
                              {/* Photo Preview Cell */}
                              <td className="py-3.5 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => setPhotoModalType(rt)}
                                  className="relative group w-16 h-12 rounded-xl overflow-hidden border border-slate-200 hover:border-blue-500 bg-slate-100 flex items-center justify-center transition-all shadow-2xs hover:shadow-md cursor-pointer mx-auto"
                                  title="Click to manage room pictures"
                                >
                                  {coverPhoto ? (
                                    <img src={coverPhoto} alt={typeName} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                  ) : (
                                    <div className="flex flex-col items-center justify-center text-slate-400 group-hover:text-blue-600">
                                      <Camera className="w-4 h-4" />
                                      <span className="text-[9px] font-bold mt-0.5">Add</span>
                                    </div>
                                  )}
                                  {photoCount > 0 && (
                                    <span className="absolute bottom-0.5 right-0.5 bg-black/75 text-white text-[9px] font-bold px-1 rounded-sm leading-tight flex items-center gap-0.5 shadow-2xs">
                                      <Camera className="w-2.5 h-2.5" />
                                      {photoCount}
                                    </span>
                                  )}
                                  <div className="absolute inset-0 bg-blue-600/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-[10px] font-bold">
                                    <Camera className="w-4 h-4" />
                                  </div>
                                </button>
                              </td>

                              <td style={{ textAlign: 'left' }} className="py-3.5 px-4 text-left !text-left">
                                <span className="font-['Inter',sans-serif] text-xs font-extrabold text-slate-900 block">{typeName}</span>
                                {rt.description && (
                                  <span className="font-['Inter',sans-serif] text-[11px] text-slate-400 line-clamp-1 max-w-[220px]">{rt.description}</span>
                                )}
                              </td>
                              <td style={{ textAlign: 'left' }} className="py-3.5 px-4 font-['Inter',sans-serif] text-xs font-semibold text-slate-700 text-left !text-left">{hotelName}</td>
                              <td className="py-3.5 px-4 font-['Inter',sans-serif] text-xs font-black text-[#2563eb] text-center">₱{Number(price).toLocaleString()}</td>
                              <td className="py-3.5 px-4 font-['Inter',sans-serif] text-xs text-slate-600 text-center">{rt.capacity || 2} Guests</td>
                              <td className="py-3.5 px-4 text-center">
                                <div className="flex flex-wrap gap-1 max-w-[260px] justify-center mx-auto">
                                  {amenitiesList.map((a, i) => (
                                    <span key={i} className="text-[10px] font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                                      {typeof a === 'string' ? a.trim() : a}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5 mx-auto">
                                  <button
                                    type="button"
                                    onClick={() => setPhotoModalType(rt)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200/70 rounded-lg transition-all cursor-pointer shadow-2xs"
                                    title="Manage Room Pictures"
                                  >
                                    <Camera className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Photos</span>
                                  </button>
                                  <button
                                    onClick={() => handleOpenEditType(rt)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100/80 border border-blue-200/60 rounded-lg transition-all cursor-pointer"
                                    title="Edit Room Type"
                                  >
                                    <Edit className="w-3.5 h-3.5 text-blue-600" />
                                    <span>Edit</span>
                                  </button>
                                  {rt.isArchived ? (
                                    <button
                                      type="button"
                                      onClick={() => setRestoreModalType(rt)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-700 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200/70 rounded-lg transition-all cursor-pointer shadow-2xs"
                                      title="Restore Room Type"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                                      <span>Restore</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setArchiveModalType(rt)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200/60 rounded-lg transition-all cursor-pointer"
                                      title="Archive Room Type"
                                    >
                                      <Archive className="w-3.5 h-3.5 text-amber-600" />
                                      <span>Archive</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {paginatedRoomTypes.length === 0 && (
                          <tr>
                            <td colSpan="7" className="py-10 text-center font-['Inter',sans-serif] text-xs text-slate-500">
                              {roomSearchQuery ? (
                                <div className="flex flex-col items-center justify-center gap-1.5">
                                  <Search className="w-5 h-5 text-slate-400" />
                                  <span>No room types match "<strong>{roomSearchQuery}</strong>".</span>
                                  <button
                                    type="button"
                                    onClick={() => setRoomSearchQuery('')}
                                    className="text-xs font-bold text-blue-600 hover:text-blue-700 underline mt-1 cursor-pointer"
                                  >
                                    Reset search
                                  </button>
                                </div>
                              ) : roomFilter === 'archived'
                                ? 'No archived room types found.'
                                : 'No room types found for this selection. Click "+ Add Type" to create one.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Room Types Pagination Controls */}
                  {totalRoomTypesPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                      <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                        Showing <span className="font-bold text-slate-900">{filteredRoomTypes.length === 0 ? 0 : (currentRoomTypesPage - 1) * ROOM_TYPES_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentRoomTypesPage * ROOM_TYPES_PER_PAGE, filteredRoomTypes.length)}</span> of <span className="font-bold text-slate-900">{filteredRoomTypes.length}</span> room types
                      </p>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <button
                          type="button"
                          onClick={() => setRoomTypesPage(p => Math.max(p - 1, 1))}
                          disabled={currentRoomTypesPage === 1}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalRoomTypesPages }, (_, i) => i + 1)
                          .filter(p => p === 1 || p === totalRoomTypesPages || Math.abs(p - currentRoomTypesPage) <= 2)
                          .map((p, i, arr) => (
                            <React.Fragment key={p}>
                              {i > 0 && arr[i - 1] !== p - 1 && (
                                <span className="w-8 h-8 flex items-center justify-center text-xs font-bold text-slate-400 select-none">…</span>
                              )}
                              <button
                                type="button"
                                onClick={() => setRoomTypesPage(p)}
                                className={`w-8 h-8 flex items-center justify-center rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                                  currentRoomTypesPage === p
                                    ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-500/20'
                                    : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {p}
                              </button>
                            </React.Fragment>
                          ))}

                        <button
                          type="button"
                          onClick={() => setRoomTypesPage(p => Math.min(p + 1, totalRoomTypesPages))}
                          disabled={currentRoomTypesPage === totalRoomTypesPages}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Next page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Physical Rooms Section */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-6 border-b border-slate-100">
                    <div>
                      <h3 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">Physical Rooms Inventory</h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">Individual unit availability, assignment, and housekeeping states</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-['Inter',sans-serif] text-xs font-black text-black bg-slate-100 border border-slate-300 px-3 py-1 rounded-full">
                        {filteredRooms.length} {filteredRooms.length === 1 ? 'Unit' : 'Units'}
                        {roomSearchQuery && ` (of ${partnerRooms.length})`}
                      </span>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="pb-3 px-2 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center whitespace-nowrap">Room No.</th>
                          <th className="pb-3 px-1.5 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center whitespace-nowrap">Floor</th>
                          <th className="pb-3 px-2 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center whitespace-nowrap">Room Type</th>
                          <th className="pb-3 px-2 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center whitespace-nowrap">Hotel</th>
                          <th className="pb-3 px-2 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center whitespace-nowrap">Status</th>
                          <th className="pb-3 px-2 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center whitespace-nowrap">Occupied By</th>
                          <th className="pb-3 px-2 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center whitespace-nowrap">Check-in</th>
                          <th className="pb-3 px-2 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-center whitespace-nowrap">Check-out</th>
                          <th className="pb-3 px-2 font-['Inter',sans-serif] text-[11px] font-black uppercase tracking-wider text-black text-left whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {paginatedRooms.map(room => {
                          const roomId = room.id || room.roomId;
                          const type = allPartnerRoomTypes.find(rt => (rt.id && Number(rt.id) === Number(room.roomTypeId)) || (rt.roomTypeId && Number(rt.roomTypeId) === Number(room.roomTypeId)));
                          const typeName = room.typeName || type?.typeName || type?.name || 'Standard Room';
                          const hotel = activeHotels.find(h =>
                            (room.hotelId && (Number(h.id) === Number(room.hotelId) || Number(h.hotelId) === Number(room.hotelId))) ||
                            (type && (Number(h.id) === Number(type.hotelId) || Number(h.hotelId) === Number(type.hotelId)))
                          );
                          const hotelName = hotel?.name || `Hotel`;
                          const roomNum = room.roomNumber || room.number || `${roomId}`;
                          const floor = room.floorNumber || (room.roomNumber ? room.roomNumber.charAt(0) : '1');
                          const status = room.status || 'Available';

                          return (
                            <tr key={roomId} className="hover:bg-slate-50/50 transition-colors">
                              <td className="py-2.5 px-2 font-bold text-xs text-slate-900 text-center whitespace-nowrap align-middle">Room {roomNum}</td>
                              <td className="py-2.5 px-1.5 font-['Inter',sans-serif] text-xs text-slate-600 text-center whitespace-nowrap align-middle">Floor {floor}</td>
                              <td className="py-2.5 px-2 font-['Inter',sans-serif] text-xs text-slate-800 font-semibold text-center whitespace-nowrap align-middle">{typeName}</td>
                              <td className="py-2.5 px-2 font-['Inter',sans-serif] text-xs text-slate-600 text-center whitespace-nowrap align-middle">{hotelName}</td>
                              <td className="py-2.5 px-2 text-center whitespace-nowrap align-middle">
                                {room.isArchived ? (
                                  <span className="inline-flex items-center justify-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 mx-auto">
                                    <Archive className="w-3 h-3 text-slate-400" /> Archived
                                  </span>
                                ) : (
                                  <select
                                    value={status}
                                    onChange={(e) => handleRoomStatusChange(room, e.target.value)}
                                    className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md border focus:outline-none transition-all cursor-pointer mx-auto ${status === 'Available'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : status === 'Occupied'
                                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                                          : status === 'Reserved'
                                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                                            : status === 'Maintenance'
                                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                                              : 'bg-orange-50 text-orange-700 border-orange-200'
                                      }`}
                                  >
                                    <option value="Available">Available</option>
                                    <option value="Reserved">Reserved</option>
                                    <option value="Occupied">Occupied</option>
                                    <option value="Maintenance">Maintenance</option>
                                    <option value="Cleaning">Cleaning</option>
                                  </select>
                                )}
                              </td>
                              <td className="py-2.5 px-2 font-['Inter',sans-serif] text-xs text-center whitespace-nowrap align-middle">
                                {room.occupiedBy ? (
                                  <span className="inline-flex items-center gap-1 font-bold text-slate-900 bg-slate-100/90 border border-slate-200/80 px-2 py-0.5 rounded-md text-[11px]">
                                    <Users className="w-3 h-3 text-slate-500" />
                                    {room.occupiedBy}
                                  </span>
                                ) : (
                                  <span className="text-slate-300 font-mono">-</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2 font-['Inter',sans-serif] text-xs text-center whitespace-nowrap align-middle">
                                {room.checkInDate ? (
                                  <span className="font-semibold text-slate-700 font-mono text-xs">{room.checkInDate}</span>
                                ) : (
                                  <span className="text-slate-300 font-mono">-</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2 font-['Inter',sans-serif] text-xs text-center whitespace-nowrap align-middle">
                                {room.checkOutDate ? (
                                  <span className="font-semibold text-slate-700 font-mono text-xs">{room.checkOutDate}</span>
                                ) : (
                                  <span className="text-slate-300 font-mono">-</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-left whitespace-nowrap align-middle">
                                {status === 'Occupied' && room.currentBookingId ? (
                                  <div className="grid grid-cols-2 gap-1.5 py-0.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setExtendStayModalRoom(room);
                                        setExtendNewDate(room.checkOutDate || '');
                                      }}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-sky-700 hover:text-sky-800 bg-sky-50 hover:bg-sky-100/90 border border-sky-200/80 rounded-lg transition-all cursor-pointer shadow-2xs"
                                      title="Extend Stay"
                                    >
                                      <Calendar className="w-3.5 h-3.5 text-sky-600" />
                                      <span>Extend</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEarlyCheckoutModalRoom(room)}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-900 hover:text-amber-950 bg-amber-100/80 hover:bg-amber-200/90 border border-amber-300/80 rounded-lg transition-all cursor-pointer shadow-2xs"
                                      title="Guest Checkout"
                                    >
                                      <LogOut className="w-3.5 h-3.5 text-amber-700" />
                                      <span>Checkout</span>
                                    </button>
                                    <button
                                      onClick={() => handleOpenEditRoom(room)}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100/80 border border-blue-200/60 rounded-lg transition-all cursor-pointer shadow-2xs"
                                      title="Edit Physical Room"
                                    >
                                      <Edit className="w-3.5 h-3.5 text-blue-600" />
                                      <span>Edit</span>
                                    </button>
                                    {room.isArchived ? (
                                      <button
                                        type="button"
                                        onClick={() => setRestoreModalRoom(room)}
                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/70 rounded-lg transition-all cursor-pointer shadow-2xs"
                                        title="Restore Physical Room"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>Restore</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setArchiveModalRoom(room)}
                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 rounded-lg transition-all cursor-pointer shadow-2xs"
                                        title="Archive Physical Room"
                                      >
                                        <Archive className="w-3.5 h-3.5 text-amber-600" />
                                        <span>Archive</span>
                                      </button>
                                    )}
                                  </div>
                                ) : status === 'Reserved' && room.currentBookingId ? (
                                  <div className="grid grid-cols-2 gap-1.5 py-0.5">
                                    <button
                                      type="button"
                                      onClick={() => setCheckInModalRoom(room)}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-all cursor-pointer shadow-2xs col-span-2"
                                      title="Check In Guest"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Check-In</span>
                                    </button>
                                    <button
                                      onClick={() => handleOpenEditRoom(room)}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100/80 border border-blue-200/60 rounded-lg transition-all cursor-pointer shadow-2xs"
                                      title="Edit Physical Room"
                                    >
                                      <Edit className="w-3.5 h-3.5 text-blue-600" />
                                      <span>Edit</span>
                                    </button>
                                    {room.isArchived ? (
                                      <button
                                        type="button"
                                        onClick={() => setRestoreModalRoom(room)}
                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/70 rounded-lg transition-all cursor-pointer shadow-2xs"
                                        title="Restore Physical Room"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>Restore</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setArchiveModalRoom(room)}
                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 rounded-lg transition-all cursor-pointer shadow-2xs"
                                        title="Archive Physical Room"
                                      >
                                        <Archive className="w-3.5 h-3.5 text-amber-600" />
                                        <span>Archive</span>
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-2 gap-1.5 py-0.5">
                                    <button
                                      onClick={() => handleOpenEditRoom(room)}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100/80 border border-blue-200/60 rounded-lg transition-all cursor-pointer shadow-2xs"
                                      title="Edit Physical Room"
                                    >
                                      <Edit className="w-3.5 h-3.5 text-blue-600" />
                                      <span>Edit</span>
                                    </button>
                                    {room.isArchived ? (
                                      <button
                                        type="button"
                                        onClick={() => setRestoreModalRoom(room)}
                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/70 rounded-lg transition-all cursor-pointer shadow-2xs"
                                        title="Restore Physical Room"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>Restore</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setArchiveModalRoom(room)}
                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 rounded-lg transition-all cursor-pointer shadow-2xs"
                                        title="Archive Physical Room"
                                      >
                                        <Archive className="w-3.5 h-3.5 text-amber-600" />
                                        <span>Archive</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        {paginatedRooms.length === 0 && (
                          <tr>
                            <td colSpan="9" className="py-10 text-center font-['Inter',sans-serif] text-xs text-slate-500">
                              {roomSearchQuery ? (
                                <div className="flex flex-col items-center justify-center gap-1.5">
                                  <Search className="w-5 h-5 text-slate-400" />
                                  <span>No physical rooms match "<strong>{roomSearchQuery}</strong>".</span>
                                  <button
                                    type="button"
                                    onClick={() => setRoomSearchQuery('')}
                                    className="text-xs font-bold text-blue-600 hover:text-blue-700 underline mt-1 cursor-pointer"
                                  >
                                    Reset search
                                  </button>
                                </div>
                              ) : roomFilter === 'archived'
                                ? 'No archived rooms found.'
                                : 'No rooms found for this selection. Click "+ Add Room" to add inventory.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Physical Rooms Pagination Controls */}
                  {totalRoomsPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                      <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                        Showing <span className="font-bold text-slate-900">{filteredRooms.length === 0 ? 0 : (currentRoomsPage - 1) * ROOMS_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentRoomsPage * ROOMS_PER_PAGE, filteredRooms.length)}</span> of <span className="font-bold text-slate-900">{filteredRooms.length}</span> rooms
                      </p>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <button
                          type="button"
                          onClick={() => setRoomsPage(p => Math.max(p - 1, 1))}
                          disabled={currentRoomsPage === 1}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalRoomsPages }, (_, i) => i + 1)
                          .filter(p => p === 1 || p === totalRoomsPages || Math.abs(p - currentRoomsPage) <= 2)
                          .map((p, i, arr) => (
                            <React.Fragment key={p}>
                              {i > 0 && arr[i - 1] !== p - 1 && (
                                <span className="w-8 h-8 flex items-center justify-center text-xs font-bold text-slate-400 select-none">…</span>
                              )}
                              <button
                                type="button"
                                onClick={() => setRoomsPage(p)}
                                className={`w-8 h-8 flex items-center justify-center rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                                  currentRoomsPage === p
                                    ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-500/20'
                                    : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {p}
                              </button>
                            </React.Fragment>
                          ))}

                        <button
                          type="button"
                          onClick={() => setRoomsPage(p => Math.min(p + 1, totalRoomsPages))}
                          disabled={currentRoomsPage === totalRoomsPages}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Next page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* ─── MODAL: ADD / EDIT ROOM TYPE ─── */}
                {addTypeModalOpen && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity overflow-y-auto animate-fade-in"
                    onClick={() => !savingType && setAddTypeModalOpen(false)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100 relative my-8 animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={savingType}
                        onClick={() => setAddTypeModalOpen(false)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="flex items-center gap-3.5 mb-5">
                        <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shadow-xs shrink-0">
                          {editingType ? <Pencil className="w-5 h-5" /> : <Bed className="w-5 h-5" />}
                        </div>
                        <div>
                          <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight">
                            {editingType ? 'Edit Room Type' : 'Add New Room Type'}
                          </h3>
                          <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                            Configure rate details and specifications
                          </p>
                        </div>
                      </div>

                      <form onSubmit={handleSaveType} className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Hotel Property <span className="text-red-500">*</span>
                          </label>
                          <select
                            value={typeForm.hotelId}
                            onChange={(e) => setTypeForm({ ...typeForm, hotelId: e.target.value })}
                            required
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900 cursor-pointer"
                          >
                            <option value="" disabled>Select Hotel Property</option>
                            {activeHotels.map(h => (
                              <option key={h.id || h.hotelId} value={h.id || h.hotelId}>
                                {h.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Room Type Name <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g., Economy Single Room, Deluxe King Suite"
                            value={typeForm.typeName}
                            onChange={(e) => setTypeForm({ ...typeForm, typeName: e.target.value })}
                            required
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Nightly Rate (₱) <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="number"
                              min="1"
                              step="0.01"
                              placeholder="2500"
                              value={typeForm.pricePerNight}
                              onChange={(e) => setTypeForm({ ...typeForm, pricePerNight: e.target.value })}
                              required
                              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Guest Capacity <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="12"
                              value={typeForm.capacity}
                              onChange={(e) => setTypeForm({ ...typeForm, capacity: e.target.value })}
                              required
                              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Amenities (comma-separated)
                          </label>
                          <input
                            type="text"
                            placeholder="Wi-Fi, AC, Single Bed, Private Bath"
                            value={typeForm.amenities}
                            onChange={(e) => setTypeForm({ ...typeForm, amenities: e.target.value })}
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Description
                          </label>
                          <textarea
                            rows={2}
                            placeholder="Brief description of the room type, bed layout, or views..."
                            value={typeForm.description}
                            onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
                            className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all resize-none font-medium text-slate-900"
                          />
                        </div>



                        <div className="flex items-center gap-3 pt-3">
                          <button
                            type="button"
                            disabled={savingType}
                            onClick={() => setAddTypeModalOpen(false)}
                            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={savingType}
                            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                            {savingType ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                <span>Saving Changes...</span>
                              </>
                            ) : (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Save Changes</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* ─── MODAL: DEDICATED ROOM PHOTO GALLERY MANAGEMENT ─── */}
                {photoModalType && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity overflow-y-auto animate-fade-in"
                    onClick={() => setPhotoModalType(null)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-100 relative my-8 animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setPhotoModalType(null)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="flex items-center gap-3.5 mb-5">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shadow-xs shrink-0">
                          <Camera className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight">
                            {photoModalType.typeName || photoModalType.name || 'Room Pictures'}
                          </h3>
                          <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                            Room gallery photos for {activeHotels.find(h => (h.id || h.hotelId) === photoModalType.hotelId)?.name || 'Hotel'}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-4">
                        {/* Upload Controls */}
                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                          <div className="flex flex-col sm:flex-row items-center gap-2.5">
                            <label className="w-full flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border-2 border-dashed border-emerald-300 hover:border-emerald-500 rounded-xl bg-white hover:bg-emerald-50/50 transition-all cursor-pointer text-xs font-bold text-emerald-700 shadow-2xs">
                              <Upload className="w-4 h-4" />
                              <span>{uploadingRoomPhoto ? 'Uploading Photo...' : 'Upload Photos (JPG, PNG, WEBP)'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                disabled={uploadingRoomPhoto}
                                onChange={(e) => {
                                  const files = Array.from(e.target.files || []);
                                  files.forEach(f => handleUploadRoomPhotoAction(f, photoModalType.id || photoModalType.roomTypeId));
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Or enter direct photo URL..."
                              value={newRoomPhotoUrlInput}
                              onChange={(e) => setNewRoomPhotoUrlInput(e.target.value)}
                              className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-900 font-medium"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddManualPhotoUrl(newRoomPhotoUrlInput, photoModalType.id || photoModalType.roomTypeId)}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 shadow-xs"
                            >
                              Add Photo
                            </button>
                          </div>
                        </div>

                        {/* Photos Gallery */}
                        {(() => {
                          let roomImgs = [];
                          if (Array.isArray(photoModalType.images)) roomImgs = [...photoModalType.images];
                          else if (typeof photoModalType.images === 'string' && photoModalType.images.trim()) {
                            try { roomImgs = JSON.parse(photoModalType.images); } catch { roomImgs = [photoModalType.images]; }
                          }
                          const coverPhoto = photoModalType.imageUrl || roomImgs[0];

                          if (roomImgs.length === 0 && !coverPhoto) {
                            return (
                              <div className="py-12 text-center border-2 border-dashed border-slate-200 rounded-2xl p-6">
                                <Camera className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                <p className="text-xs font-bold text-slate-700">No photos in this room gallery</p>
                                <p className="text-[11px] text-slate-400 mt-0.5">Upload photos above to display them on the hotel room selection page.</p>
                              </div>
                            );
                          }

                          const allImgs = coverPhoto && !roomImgs.includes(coverPhoto) ? [coverPhoto, ...roomImgs] : roomImgs;

                          return (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-700">Current Room Photos ({allImgs.length})</span>
                                <span className="text-[11px] text-slate-400">Click red trash icon to delete photo &bull; Star to set cover</span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
                                {allImgs.map((imgUrl, idx) => {
                                  const isCover = (photoModalType.imageUrl === imgUrl) || (!photoModalType.imageUrl && idx === 0);
                                  return (
                                    <div key={idx} className={`relative group rounded-2xl overflow-hidden aspect-4/3 border-2 transition-all ${isCover ? 'border-[#2563eb] shadow-md ring-2 ring-blue-500/20' : 'border-slate-200 hover:border-slate-300'}`}>
                                      <img src={imgUrl} alt="Room" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                      {isCover && (
                                        <span className="absolute top-2 left-2 bg-[#2563eb] text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1 z-10">
                                          <Star className="w-3 h-3 fill-current" /> Cover
                                        </span>
                                      )}

                                      {/* Always-visible Delete Button on top-right */}
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteRoomPhotoAction(imgUrl, photoModalType.id || photoModalType.roomTypeId);
                                        }}
                                        className="absolute top-2 right-2 w-7 h-7 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-md transition-all cursor-pointer z-20"
                                        title="Delete Photo"
                                        aria-label="Delete Photo"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>

                                      <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                                        {!isCover && (
                                          <button
                                            type="button"
                                            onClick={() => handleSetPrimaryRoomPhotoAction(imgUrl, photoModalType.id || photoModalType.roomTypeId)}
                                            title="Set as Main Cover Photo"
                                            className="px-2.5 py-1.5 rounded-xl bg-white text-slate-800 hover:text-blue-600 text-[11px] font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                                          >
                                            <Star className="w-3 h-3" /> Make Cover
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteRoomPhotoAction(imgUrl, photoModalType.id || photoModalType.roomTypeId)}
                                          title="Delete Photo"
                                          className="p-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" /> Delete
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        <div className="pt-3 border-t border-slate-100 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setPhotoModalType(null)}
                            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-xs"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ─── MODAL: ADD / EDIT PHYSICAL ROOM ─── */}
                {addRoomModalOpen && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity overflow-y-auto animate-fade-in"
                    onClick={() => !savingRoom && setAddRoomModalOpen(false)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 relative my-8 animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={savingRoom}
                        onClick={() => setAddRoomModalOpen(false)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="flex items-center gap-3.5 mb-5">
                        <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shadow-xs shrink-0">
                          {editingRoom ? <Pencil className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                        </div>
                        <div>
                          <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight">
                            {editingRoom ? 'Edit Physical Room' : 'Add Physical Room'}
                          </h3>
                          <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                            {editingRoom ? 'Update unit assignment, floor, and housekeeping status.' : 'Register a specific unit in your hotel inventory.'}
                          </p>
                        </div>
                      </div>

                      <form onSubmit={handleSaveRoom} className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Target Hotel Property <span className="text-red-500">*</span>
                          </label>
                          <select
                            value={roomForm.hotelId}
                            onChange={(e) => {
                              const newHotelId = e.target.value;
                              const availableTypes = allPartnerRoomTypes.filter(rt => Number(rt.hotelId) === Number(newHotelId));
                              setRoomForm({
                                ...roomForm,
                                hotelId: newHotelId,
                                roomTypeId: availableTypes[0]?.id || availableTypes[0]?.roomTypeId || ''
                              });
                            }}
                            required
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900 cursor-pointer"
                          >
                            <option value="" disabled>Select Hotel Property</option>
                            {activeHotels.map(h => (
                              <option key={h.id || h.hotelId} value={h.id || h.hotelId}>
                                {h.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Assign Room Type <span className="text-red-500">*</span>
                          </label>
                          <select
                            value={roomForm.roomTypeId}
                            onChange={(e) => setRoomForm({ ...roomForm, roomTypeId: e.target.value })}
                            required
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900 cursor-pointer"
                          >
                            <option value="" disabled>Select Room Type</option>
                            {allPartnerRoomTypes
                              .filter(rt => !roomForm.hotelId || Number(rt.hotelId) === Number(roomForm.hotelId))
                              .map(rt => (
                                <option key={rt.id || rt.roomTypeId} value={rt.id || rt.roomTypeId}>
                                  {rt.typeName || rt.name} (₱{Number(rt.pricePerNight ?? rt.price ?? 0).toLocaleString()}/night)
                                </option>
                              ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Room Number <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              placeholder="e.g., 101, 204B"
                              value={roomForm.roomNumber}
                              onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })}
                              required
                              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Floor Number <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="50"
                              value={roomForm.floorNumber}
                              onChange={(e) => setRoomForm({ ...roomForm, floorNumber: e.target.value })}
                              required
                              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Initial Status
                          </label>
                          <select
                            value={roomForm.status}
                            onChange={(e) => setRoomForm({ ...roomForm, status: e.target.value })}
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium text-slate-900 cursor-pointer"
                          >
                            <option value="Available">Available</option>
                            <option value="Occupied">Occupied</option>
                            <option value="Maintenance">Maintenance</option>
                            <option value="Cleaning">Cleaning</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-3 pt-3">
                          <button
                            type="button"
                            disabled={savingRoom}
                            onClick={() => setAddRoomModalOpen(false)}
                            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={savingRoom}
                            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                            {savingRoom ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                <span>Saving Changes...</span>
                              </>
                            ) : (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Save Changes</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* ─── MODAL: ARCHIVE ROOM TYPE CONFIRMATION ─── */}
                {archiveModalType && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
                    onClick={() => !archivingType && setArchiveModalType(null)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={archivingType}
                        onClick={() => setArchiveModalType(null)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
                        <Archive className="w-7 h-7 text-amber-600" />
                      </div>

                      <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
                        Archive Room Type?
                      </h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
                        This will soft-archive this room type. It will be hidden from guest booking catalogues, and any associated physical rooms will also be archived. Historical bookings remain safely preserved.
                      </p>

                      {/* Target Info Summary */}
                      <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Room Type:</span>
                          <span className="font-bold text-slate-900">{archiveModalType.typeName || archiveModalType.name}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Hotel Property:</span>
                          <span className="font-semibold text-slate-700">
                            {activeHotels.find(h => Number(h.id || h.hotelId) === Number(archiveModalType.hotelId))?.name || 'Hotel Property'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Nightly Rate:</span>
                          <span className="font-bold text-blue-600">
                            ₱{Number(archiveModalType.pricePerNight ?? archiveModalType.price ?? 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Capacity:</span>
                          <span className="font-mono text-[11px] font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {archiveModalType.capacity || 2} Guests
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={archivingType}
                          onClick={() => setArchiveModalType(null)}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={archivingType}
                          onClick={handleConfirmArchiveType}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-md shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                        >
                          {archivingType ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Archiving...</span>
                            </>
                          ) : (
                            <>
                              <Archive className="w-3.5 h-3.5" />
                              <span>Yes, Archive Room Type</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ─── MODAL: ARCHIVE PHYSICAL ROOM CONFIRMATION ─── */}
                {archiveModalRoom && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
                    onClick={() => !archivingRoom && setArchiveModalRoom(null)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={archivingRoom}
                        onClick={() => setArchiveModalRoom(null)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
                        <Archive className="w-7 h-7 text-amber-600" />
                      </div>

                      <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
                        Archive Physical Room?
                      </h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
                        This will soft-archive this physical room unit from active inventory. It will not be assigned to new guest reservations, but historical stay data is safely preserved.
                      </p>

                      {/* Target Info Summary */}
                      <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Room Number:</span>
                          <span className="font-bold text-slate-900">{archiveModalRoom.roomNumber || archiveModalRoom.number}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Floor:</span>
                          <span className="font-semibold text-slate-700">Floor {archiveModalRoom.floorNumber || 1}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Room Type:</span>
                          <span className="font-bold text-blue-600">
                            {allPartnerRoomTypes.find(rt => Number(rt.id || rt.roomTypeId) === Number(archiveModalRoom.roomTypeId))?.typeName ||
                             allPartnerRoomTypes.find(rt => Number(rt.id || rt.roomTypeId) === Number(archiveModalRoom.roomTypeId))?.name || 'Standard'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Status:</span>
                          <span className="font-mono text-[11px] font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {archiveModalRoom.status || 'Available'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={archivingRoom}
                          onClick={() => setArchiveModalRoom(null)}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={archivingRoom}
                          onClick={handleConfirmArchiveRoom}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-md shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                        >
                          {archivingRoom ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Archiving...</span>
                            </>
                          ) : (
                            <>
                              <Archive className="w-3.5 h-3.5" />
                              <span>Yes, Archive Room</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ─── MODAL: RESTORE ROOM TYPE CONFIRMATION ─── */}
                {restoreModalType && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
                    onClick={() => !restoringType && setRestoreModalType(null)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={restoringType}
                        onClick={() => setRestoreModalType(null)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
                        <RotateCcw className="w-7 h-7 text-blue-600" />
                      </div>

                      <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
                        Restore Room Type?
                      </h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
                        This will reactivate this room type and its associated physical rooms. It will immediately reappear in the public search catalogue and become available for guest reservations.
                      </p>

                      {/* Target Info Summary */}
                      <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Room Type:</span>
                          <span className="font-bold text-slate-900">{restoreModalType.typeName || restoreModalType.name}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Hotel Property:</span>
                          <span className="font-semibold text-slate-700">
                            {activeHotels.find(h => Number(h.id || h.hotelId) === Number(restoreModalType.hotelId))?.name || 'Hotel Property'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Nightly Rate:</span>
                          <span className="font-bold text-blue-600">
                            ₱{Number(restoreModalType.pricePerNight ?? restoreModalType.price ?? 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Capacity:</span>
                          <span className="font-mono text-[11px] font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {restoreModalType.capacity || 2} Guests
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={restoringType}
                          onClick={() => setRestoreModalType(null)}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={restoringType}
                          onClick={handleConfirmRestoreType}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          {restoringType ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Restoring...</span>
                            </>
                          ) : (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Yes, Restore Room Type</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ─── MODAL: RESTORE PHYSICAL ROOM CONFIRMATION ─── */}
                {restoreModalRoom && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
                    onClick={() => !restoringRoom && setRestoreModalRoom(null)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={restoringRoom}
                        onClick={() => setRestoreModalRoom(null)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
                        <RotateCcw className="w-7 h-7 text-blue-600" />
                      </div>

                      <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
                        Restore Physical Room?
                      </h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
                        This will reactivate this physical room unit in active inventory. It will immediately become available for assignment to guest reservations.
                      </p>

                      {/* Target Info Summary */}
                      <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Room Number:</span>
                          <span className="font-bold text-slate-900">{restoreModalRoom.roomNumber || archiveModalRoom?.number || restoreModalRoom.number}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Floor:</span>
                          <span className="font-semibold text-slate-700">Floor {restoreModalRoom.floorNumber || 1}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Room Type:</span>
                          <span className="font-bold text-blue-600">
                            {allPartnerRoomTypes.find(rt => Number(rt.id || rt.roomTypeId) === Number(restoreModalRoom.roomTypeId))?.typeName ||
                             allPartnerRoomTypes.find(rt => Number(rt.id || rt.roomTypeId) === Number(restoreModalRoom.roomTypeId))?.name || 'Standard'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Status:</span>
                          <span className="font-mono text-[11px] font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {restoreModalRoom.status || 'Available'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={restoringRoom}
                          onClick={() => setRestoreModalRoom(null)}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={restoringRoom}
                          onClick={handleConfirmRestoreRoom}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          {restoringRoom ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Restoring...</span>
                            </>
                          ) : (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Yes, Restore Room</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ─── MODAL: CHECK-IN CONFIRMATION ─── */}
                {checkInModalRoom && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
                    onClick={() => !processingCheckIn && setCheckInModalRoom(null)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={processingCheckIn}
                        onClick={() => setCheckInModalRoom(null)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
                        <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                      </div>

                      <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
                        Check In Guest?
                      </h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
                        Confirm guest arrival and room handover. Room status will change from <span className="font-bold text-amber-700">Reserved</span> to <span className="font-bold text-blue-700">Occupied</span> with an active check-in timestamp.
                      </p>

                      <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Room Unit:</span>
                          <span className="font-bold text-slate-900">Room {checkInModalRoom.roomNumber}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Guest:</span>
                          <span className="font-bold text-slate-900">{checkInModalRoom.occupiedBy || 'Reserved Guest'}</span>
                        </div>
                        {checkInModalRoom.guestEmail && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400 font-medium">Email:</span>
                            <span className="font-mono text-slate-600 text-[11px]">{checkInModalRoom.guestEmail}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Booking Reference:</span>
                          <span className="font-mono text-xs font-bold text-blue-600">#{checkInModalRoom.currentBookingId}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Expected Stay:</span>
                          <span className="font-semibold text-slate-700">{checkInModalRoom.checkInDate} → {checkInModalRoom.checkOutDate}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={processingCheckIn}
                          onClick={() => setCheckInModalRoom(null)}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={processingCheckIn}
                          onClick={handleConfirmCheckIn}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                        >
                          {processingCheckIn ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Processing...</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Confirm Check-In</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ─── MODAL: EARLY CHECKOUT CONFIRMATION ─── */}
                {earlyCheckoutModalRoom && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
                    onClick={() => !processingEarlyCheckout && setEarlyCheckoutModalRoom(null)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={processingEarlyCheckout}
                        onClick={() => setEarlyCheckoutModalRoom(null)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
                        <LogOut className="w-7 h-7 text-amber-600" />
                      </div>

                      <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
                        Process Early Checkout?
                      </h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
                        This will mark the stay as completed today and immediately release Room {earlyCheckoutModalRoom.roomNumber} back to <span className="font-bold text-emerald-700">Available</span> status. Reservation history is preserved.
                      </p>

                      <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Room Unit:</span>
                          <span className="font-bold text-slate-900">Room {earlyCheckoutModalRoom.roomNumber}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Guest:</span>
                          <span className="font-bold text-slate-900">{earlyCheckoutModalRoom.occupiedBy || 'Guest'}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Booking Reference:</span>
                          <span className="font-mono text-xs font-bold text-blue-600">#{earlyCheckoutModalRoom.currentBookingId}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">Original Checkout:</span>
                          <span className="font-semibold text-slate-500 line-through">{earlyCheckoutModalRoom.checkOutDate}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">New Checkout Date:</span>
                          <span className="font-bold text-emerald-600">Today ({new Date().toISOString().split('T')[0]})</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={processingEarlyCheckout}
                          onClick={() => setEarlyCheckoutModalRoom(null)}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={processingEarlyCheckout}
                          onClick={handleConfirmEarlyCheckout}
                          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-md shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                        >
                          {processingEarlyCheckout ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Processing...</span>
                            </>
                          ) : (
                            <>
                              <LogOut className="w-3.5 h-3.5" />
                              <span>Confirm & Release Room</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ─── MODAL: EXTEND STAY ─── */}
                {extendStayModalRoom && (
                  <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
                    onClick={() => !processingExtendStay && setExtendStayModalRoom(null)}
                  >
                    <div
                      className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={processingExtendStay}
                        onClick={() => setExtendStayModalRoom(null)}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
                        <Calendar className="w-7 h-7 text-blue-600" />
                      </div>

                      <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
                        Extend Guest Stay
                      </h3>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
                        Select a new checkout date for Room {extendStayModalRoom.roomNumber}. The system automatically checks for conflicting upcoming reservations.
                      </p>

                      <form onSubmit={handleConfirmExtendStay} className="space-y-4">
                        <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-medium">Room Unit:</span>
                            <span className="font-bold text-slate-900">Room {extendStayModalRoom.roomNumber}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-medium">Guest:</span>
                            <span className="font-bold text-slate-900">{extendStayModalRoom.occupiedBy || 'Guest'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-medium">Current Checkout:</span>
                            <span className="font-bold text-slate-700">{extendStayModalRoom.checkOutDate}</span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">
                            New Checkout Date <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="date"
                            required
                            min={extendStayModalRoom.checkOutDate || new Date().toISOString().split('T')[0]}
                            value={extendNewDate}
                            onChange={(e) => setExtendNewDate(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-bold text-slate-900 cursor-pointer"
                          />
                          <p className="text-[11px] text-slate-400 mt-1">Must be after {extendStayModalRoom.checkOutDate}.</p>
                        </div>

                        <div className="flex items-center gap-3 pt-2">
                          <button
                            type="button"
                            disabled={processingExtendStay}
                            onClick={() => setExtendStayModalRoom(null)}
                            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={processingExtendStay}
                            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                            {processingExtendStay ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                <span>Verifying...</span>
                              </>
                            ) : (
                              <>
                                <Calendar className="w-3.5 h-3.5" />
                                <span>Extend Stay</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            )}


            {/* ═════════════════════════════════════════════════════════
                TAB: BOOKINGS (/partner/bookings)
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'bookings' && (
              <div className="space-y-6 animate-fade-in">
                <AgodaRatesAvailabilityGrid
                  partnerBookings={partnerBookings}
                  allPartnerRooms={allPartnerRooms}
                  allPartnerRoomTypes={allPartnerRoomTypes}
                  activeHotels={activeHotels}
                  selectedHotelId={selectedHotelId}
                  setSelectedHotelId={setSelectedHotelId}
                  onSelectBooking={(b) => setSelectedBookingForDetails(b)}
                  onCheckIn={async (b) => {
                    const bookingId = b.bookingId || b.id;
                    setProcessingCheckIn(true);
                    try {
                      await checkInBooking(bookingId);
                      toast.success(`Guest "${b.guestName}" checked in! Payment is now settled.`);
                      // Reload bookings data
                      const targetHotels = activeHotels;
                      const bookingPromises = targetHotels.map(h =>
                        fetchHotelBookings(h.id || h.hotelId).catch(() => [])
                      );
                      const bookingResults = await Promise.all(bookingPromises);
                      setDbBookings(bookingResults.flat());
                      await loadRoomData();
                    } catch (err) {
                      console.error('Check-in error:', err);
                      toast.error(err.message || 'Failed to check in guest.');
                    } finally {
                      setProcessingCheckIn(false);
                    }
                  }}
                  onEarlyCheckout={(roomInfo) => setEarlyCheckoutModalRoom(roomInfo)}
                  onExtendStay={(roomInfo) => setExtendStayModalRoom(roomInfo)}
                />
              </div>
            )}

            {/* ═════════════════════════════════════════════════════════
                TAB: GUEST REVIEWS (/partner/reviews)
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'reviews' && (
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6 animate-fade-in">
                <div className="pb-4 mb-6 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">Guest Reviews Feed</h2>
                    <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">Real-time verified guest review feedback and satisfaction scores ({partnerReviews.length} total)</p>
                  </div>
                </div>

                <div className="space-y-4">
                  {currentReviewsList.length > 0 ? currentReviewsList.map(review => {
                    const hotel = activeHotels.find(h => (h.id && h.id === review.hotelId) || (h.hotelId && h.hotelId === review.hotelId));
                    const isPositive = (review.sentiment || '').toLowerCase() === 'positive';
                    const isNegative = (review.sentiment || '').toLowerCase() === 'negative';
                    return (
                      <div key={review.id} className="bg-slate-50/50 rounded-2xl p-5 border border-slate-100 hover:border-slate-200 transition-colors">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 block">{hotel?.name || hotel?.hotelName}</span>
                            <span className="font-['Inter',sans-serif] text-[11px] text-slate-500">Reviewed by <span className="font-semibold text-slate-700">{review.userName || review.author}</span></span>
                          </div>
                          <span className={`font-['Inter',sans-serif] text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider border ${isPositive ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                              isNegative ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                'bg-amber-50 text-amber-600 border-amber-100'
                            }`}>
                            {review.sentiment}
                          </span>
                        </div>
                        <ReviewCard review={review} />
                      </div>
                    );
                  }) : (
                    <div className="text-center py-12">
                      <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                      <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-800">No reviews yet</h3>
                      <p className="font-['Inter',sans-serif] text-xs text-slate-500 mt-1">When guests review your properties, they'll appear here.</p>
                    </div>
                  )}
                </div>

                {/* Pagination Controls for Reviews Tab */}
                {totalReviewsPages > 1 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                    <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                      Showing <span className="font-bold text-slate-900">{(reviewsPage - 1) * FEEDBACK_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(reviewsPage * FEEDBACK_PER_PAGE, partnerReviews.length)}</span> of <span className="font-bold text-slate-900">{partnerReviews.length}</span> reviews
                    </p>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setReviewsPage(p => Math.max(p - 1, 1))}
                        disabled={reviewsPage === 1}
                        className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      {Array.from({ length: totalReviewsPages }, (_, i) => i + 1).map(page => (
                        <button
                          key={page}
                          onClick={() => setReviewsPage(page)}
                          className={`w-8 h-8 rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${reviewsPage === page
                              ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-500/20'
                              : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                          {page}
                        </button>
                      ))}

                      <button
                        onClick={() => setReviewsPage(p => Math.min(p + 1, totalReviewsPages))}
                        disabled={reviewsPage === totalReviewsPages}
                        className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        aria-label="Next page"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ═════════════════════════════════════════════════════════
                TAB: AI SENTIMENT (/partner/sentiment)
            ═════════════════════════════════════════════════════════ */}
            {/* ═════════════════════════════════════════════════════════
                TAB: AI SENTIMENT (/partner/sentiment)
            ═════════════════════════════════════════════════════════ */}
            {activeTab === 'sentiment' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
                {/* ── Left Column: AI Sentiment Breakdown Doughnut Chart & Legend ── */}
                <div className="lg:col-span-1 space-y-6 relative z-30">
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6 relative z-30">
                    <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-[#2563eb] flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
                          <Brain className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">AI Sentiment Breakdown</h2>
                          <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">Natural Language Intelligence</p>
                        </div>
                      </div>
                      {selectedSentimentFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => handleSelectSentiment('all', 'top10')}
                          className="text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-100 transition-all cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    {/* Doughnut Chart Card / Widget */}
                    <div
                      className="h-[220px] w-full mb-4 relative z-30"
                      onMouseEnter={() => setSentimentChartHovered(true)}
                      onMouseLeave={() => {
                        setSentimentChartHovered(false);
                        setHoveredSentiment(null);
                      }}
                    >
                      {/* Center Donut Hole Overlay (rendered at bottom z-0 so tooltip stays above it) */}
                      <div className={`absolute inset-0 flex items-center justify-center pointer-events-none z-0 transition-opacity duration-150 ${(hoveredSentiment || sentimentChartHovered) ? 'opacity-0 pointer-events-none hidden' : 'opacity-100'}`}>
                        <div
                          onClick={() => handleSelectSentiment('all', 'top10')}
                          className="w-24 h-24 rounded-full flex flex-col items-center justify-center cursor-pointer group pointer-events-auto transition-transform hover:scale-105"
                          title="Click to view all reviews"
                        >
                          <span className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 group-hover:text-blue-600 transition-colors">
                            {selectedSentimentFilter === 'all' ? partnerReviews.length : (
                              selectedSentimentFilter === 'positive' ? sentimentStats.positive :
                              selectedSentimentFilter === 'neutral' ? sentimentStats.neutral :
                              sentimentStats.negative
                            )}
                          </span>
                          <span className="font-['Inter',sans-serif] text-[10px] font-extrabold text-slate-400 group-hover:text-blue-600 uppercase tracking-widest transition-colors">
                            {selectedSentimentFilter === 'all' ? 'Total' : selectedSentimentFilter}
                          </span>
                          <span className="text-[9px] font-bold text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                            View All
                          </span>
                        </div>
                      </div>

                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: 'Positive', value: sentimentStats.positive || 0, key: 'positive' },
                              { name: 'Neutral', value: sentimentStats.neutral || 0, key: 'neutral' },
                              { name: 'Negative', value: sentimentStats.negative || 0, key: 'negative' },
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={88}
                            paddingAngle={partnerReviews.length > 0 ? 4 : 0}
                            dataKey="value"
                            stroke="#ffffff"
                            strokeWidth={2}
                            cursor="pointer"
                            style={{ cursor: 'pointer' }}
                            label={renderSentimentSliceLabel}
                            labelLine={false}
                            onMouseEnter={(entry) => {
                              const name = entry?.name || entry?.payload?.name;
                              if (name) setHoveredSentiment(name.toLowerCase());
                            }}
                            onClick={(entry) => {
                              const name = entry?.name || entry?.payload?.name;
                              if (name) {
                                handleSelectSentiment(name.toLowerCase(), 'top10');
                              }
                            }}
                          >
                            <Cell
                              fill="#10b981"
                              opacity={selectedSentimentFilter === 'all' || selectedSentimentFilter === 'positive' || hoveredSentiment === 'positive' ? 1 : 0.35}
                              stroke={selectedSentimentFilter === 'positive' || hoveredSentiment === 'positive' ? '#047857' : '#ffffff'}
                              strokeWidth={selectedSentimentFilter === 'positive' || hoveredSentiment === 'positive' ? 3 : 2}
                              style={{ cursor: 'pointer' }}
                              className="transition-all hover:opacity-100 cursor-pointer"
                              onMouseEnter={() => setHoveredSentiment('positive')}
                              onClick={(e) => {
                                e?.stopPropagation?.();
                                handleSelectSentiment('positive', 'top10');
                              }}
                            />
                            <Cell
                              fill="#f59e0b"
                              opacity={selectedSentimentFilter === 'all' || selectedSentimentFilter === 'neutral' || hoveredSentiment === 'neutral' ? 1 : 0.35}
                              stroke={selectedSentimentFilter === 'neutral' || hoveredSentiment === 'neutral' ? '#b45309' : '#ffffff'}
                              strokeWidth={selectedSentimentFilter === 'neutral' || hoveredSentiment === 'neutral' ? 3 : 2}
                              style={{ cursor: 'pointer' }}
                              className="transition-all hover:opacity-100 cursor-pointer"
                              onMouseEnter={() => setHoveredSentiment('neutral')}
                              onClick={(e) => {
                                e?.stopPropagation?.();
                                handleSelectSentiment('neutral', 'top10');
                              }}
                            />
                            <Cell
                              fill="#ef4444"
                              opacity={selectedSentimentFilter === 'all' || selectedSentimentFilter === 'negative' || hoveredSentiment === 'negative' ? 1 : 0.35}
                              stroke={selectedSentimentFilter === 'negative' || hoveredSentiment === 'negative' ? '#b91c1c' : '#ffffff'}
                              strokeWidth={selectedSentimentFilter === 'negative' || hoveredSentiment === 'negative' ? 3 : 2}
                              style={{ cursor: 'pointer' }}
                              className="transition-all hover:opacity-100 cursor-pointer"
                              onMouseEnter={() => setHoveredSentiment('negative')}
                              onClick={(e) => {
                                e?.stopPropagation?.();
                                handleSelectSentiment('negative', 'top10');
                              }}
                            />
                          </Pie>
                          <Tooltip
                            wrapperStyle={{ zIndex: 9999, pointerEvents: 'none' }}
                            allowEscapeViewBox={{ x: false, y: true }}
                            content={<SentimentBreakdownTooltip />}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Quick Numbers Bar: Displays total counts of positive, neutral, and negative */}
                    <div className="grid grid-cols-3 gap-2 mb-4 text-center">
                      <div 
                        onClick={() => handleSelectSentiment('positive', 'top10')}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'positive'
                            ? 'bg-emerald-100/90 border-emerald-400 shadow-2xs ring-1 ring-emerald-500/20'
                            : 'bg-emerald-50/70 hover:bg-emerald-100/70 border-emerald-100'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Positive</div>
                        <div className="text-base font-black text-emerald-700">{sentimentStats.positive}</div>
                        <div className="text-[10px] font-semibold text-emerald-600">{sentimentStats.positivePercentage}%</div>
                      </div>
                      <div 
                        onClick={() => handleSelectSentiment('neutral', 'top10')}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'neutral'
                            ? 'bg-amber-100/90 border-amber-400 shadow-2xs ring-1 ring-amber-500/20'
                            : 'bg-amber-50/70 hover:bg-amber-100/70 border-amber-100'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Neutral</div>
                        <div className="text-base font-black text-amber-700">{sentimentStats.neutral}</div>
                        <div className="text-[10px] font-semibold text-amber-600">{sentimentStats.neutralPercentage}%</div>
                      </div>
                      <div 
                        onClick={() => handleSelectSentiment('negative', 'top10')}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'negative'
                            ? 'bg-rose-100/90 border-rose-400 shadow-2xs ring-1 ring-rose-500/20'
                            : 'bg-rose-50/70 hover:bg-rose-100/70 border-rose-100'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-rose-800 uppercase tracking-wider">Negative</div>
                        <div className="text-base font-black text-rose-700">{sentimentStats.negative}</div>
                        <div className="text-[10px] font-semibold text-rose-600">{sentimentStats.negativePercentage}%</div>
                      </div>
                    </div>

                    <p className="text-[11px] font-medium text-slate-500 mb-3 text-center">
                      Click a chart slice or sentiment below to view <strong className="font-bold text-slate-800">Top 10</strong> & <strong className="font-bold text-slate-800">All</strong> reviews.
                    </p>

                    {/* Interactive Legend Block */}
                    <div className="space-y-2.5">
                      {/* Positive Reviews Legend Card */}
                      <div
                        onClick={() => handleSelectSentiment('positive', 'top10')}
                        className={`p-3 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'positive'
                            ? 'bg-emerald-50 border-emerald-500 shadow-xs ring-2 ring-emerald-500/30'
                            : 'bg-emerald-50/60 hover:bg-emerald-50 border-emerald-100/90 hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-xs"></div>
                            <span className="font-['Inter',sans-serif] text-xs font-bold text-emerald-950">Positive Reviews</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-['Inter',sans-serif] text-xs font-black text-emerald-800">{sentimentStats.positivePercentage}%</span>
                            <span className="text-[11px] font-semibold text-emerald-700 bg-white/70 px-1.5 py-0.2 rounded border border-emerald-200">
                              {sentimentStats.positive}
                            </span>
                          </div>
                        </div>

                        {/* Direct action pills: Top 10 and All */}
                        <div className="flex items-center gap-1.5 pt-1.5 border-t border-emerald-200/50">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('positive', 'top10'); }}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'positive' && sentimentViewMode === 'top10'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-white text-emerald-800 hover:bg-emerald-100/80 border border-emerald-200'
                            }`}
                          >
                            Top 10 Positive
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('positive', 'all'); }}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'positive' && sentimentViewMode === 'all'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-white text-emerald-800 hover:bg-emerald-100/80 border border-emerald-200'
                            }`}
                          >
                            All Positive ({sentimentStats.positive})
                          </button>
                        </div>
                      </div>

                      {/* Neutral Reviews Legend Card */}
                      <div
                        onClick={() => handleSelectSentiment('neutral', 'top10')}
                        className={`p-3 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'neutral'
                            ? 'bg-amber-50 border-amber-500 shadow-xs ring-2 ring-amber-500/30'
                            : 'bg-amber-50/60 hover:bg-amber-50 border-amber-100/90 hover:border-amber-300'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-3 h-3 rounded-full bg-amber-500 shadow-xs"></div>
                            <span className="font-['Inter',sans-serif] text-xs font-bold text-amber-950">Neutral Reviews</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-['Inter',sans-serif] text-xs font-black text-amber-800">{sentimentStats.neutralPercentage}%</span>
                            <span className="text-[11px] font-semibold text-amber-700 bg-white/70 px-1.5 py-0.2 rounded border border-amber-200">
                              {sentimentStats.neutral}
                            </span>
                          </div>
                        </div>

                        {/* Direct action pills: Top 10 and All */}
                        <div className="flex items-center gap-1.5 pt-1.5 border-t border-amber-200/50">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('neutral', 'top10'); }}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'neutral' && sentimentViewMode === 'top10'
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'bg-white text-amber-800 hover:bg-amber-100/80 border border-amber-200'
                            }`}
                          >
                            Top 10 Neutral
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('neutral', 'all'); }}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'neutral' && sentimentViewMode === 'all'
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'bg-white text-amber-800 hover:bg-amber-100/80 border border-amber-200'
                            }`}
                          >
                            All Neutral ({sentimentStats.neutral})
                          </button>
                        </div>
                      </div>

                      {/* Negative Reviews Legend Card */}
                      <div
                        onClick={() => handleSelectSentiment('negative', 'top10')}
                        className={`p-3 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'negative'
                            ? 'bg-rose-50 border-rose-500 shadow-xs ring-2 ring-rose-500/30'
                            : 'bg-rose-50/60 hover:bg-rose-50 border-rose-100/90 hover:border-rose-300'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-3 h-3 rounded-full bg-rose-500 shadow-xs"></div>
                            <span className="font-['Inter',sans-serif] text-xs font-bold text-rose-950">Negative Reviews</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-['Inter',sans-serif] text-xs font-black text-rose-800">{sentimentStats.negativePercentage}%</span>
                            <span className="text-[11px] font-semibold text-rose-700 bg-white/70 px-1.5 py-0.2 rounded border border-rose-200">
                              {sentimentStats.negative}
                            </span>
                          </div>
                        </div>

                        {/* Direct action pills: Top 10 and All */}
                        <div className="flex items-center gap-1.5 pt-1.5 border-t border-rose-200/50">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('negative', 'top10'); }}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'negative' && sentimentViewMode === 'top10'
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-white text-rose-800 hover:bg-rose-100/80 border border-rose-200'
                            }`}
                          >
                            Top 10 Negative
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('negative', 'all'); }}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'negative' && sentimentViewMode === 'all'
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-white text-rose-800 hover:bg-rose-100/80 border border-rose-200'
                            }`}
                          >
                            All Negative ({sentimentStats.negative})
                          </button>
                        </div>
                      </div>

                      {/* All Reviews Row */}
                      <button
                        type="button"
                        onClick={() => handleSelectSentiment('all', 'top10')}
                        className={`w-full flex justify-between items-center p-2.5 rounded-xl text-left transition-all cursor-pointer ${
                          selectedSentimentFilter === 'all'
                            ? 'bg-blue-50 border-2 border-blue-500 shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100/80 border border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full bg-blue-600"></div>
                          <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-800">All Reviews Overview</span>
                        </div>
                        <span className="font-['Inter',sans-serif] text-xs font-black text-blue-700 bg-white px-2 py-0.5 rounded-lg border border-blue-100">
                          {partnerReviews.length} Reviews
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* ── Right Column: Guest Reviews (Top 10 & All Reviews) ── */}
                <div className="lg:col-span-2 relative z-10">
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6">
                    <div className="pb-4 mb-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                            Guest Reviews
                          </h2>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide border ${
                            selectedSentimentFilter === 'positive' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            selectedSentimentFilter === 'neutral' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            selectedSentimentFilter === 'negative' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                            'bg-blue-50 text-blue-700 border-blue-200'
                          }`}>
                            {selectedSentimentFilter === 'all' ? 'All Reviews' : `${selectedSentimentFilter} Reviews`}
                          </span>
                        </div>
                        <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                          {sentimentViewMode === 'top10'
                            ? `Displaying Top 10 ${selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} guest reviews`
                            : `Showing all ${filteredSentimentReviews.length} ${selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} guest reviews`
                          }
                        </p>
                      </div>

                      {/* View Mode Controls: Top 10 vs All */}
                      <div className="flex items-center gap-2">
                        <div className="flex items-center bg-slate-100/80 p-1 rounded-xl border border-slate-200">
                          <button
                            type="button"
                            onClick={() => { setSentimentViewMode('top10'); setFeedbackPage(1); }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              sentimentViewMode === 'top10'
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            <span>Top 10</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => { setSentimentViewMode('all'); setFeedbackPage(1); }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              sentimentViewMode === 'all'
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#2563eb]" />
                            <span>All ({filteredSentimentReviews.length})</span>
                          </button>
                        </div>

                        {selectedSentimentFilter !== 'all' && (
                          <button
                            type="button"
                            onClick={() => handleSelectSentiment('all', 'top10')}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all cursor-pointer flex items-center gap-1"
                            title="Clear sentiment filter"
                          >
                            <X className="w-3.5 h-3.5 text-slate-500" />
                            <span className="hidden sm:inline">Clear</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Top 10 Context Banner */}
                    {sentimentViewMode === 'top10' && filteredSentimentReviews.length > 0 && (
                      <div className="mb-4 bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200/80 rounded-xl p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="text-xs font-semibold text-slate-800">
                            Ranked Top 10 {selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} reviews based on star rating and BERT confidence score.
                          </span>
                        </div>
                        {filteredSentimentReviews.length > 10 && (
                          <button
                            type="button"
                            onClick={() => { setSentimentViewMode('all'); setFeedbackPage(1); }}
                            className="text-xs font-bold text-blue-600 hover:text-blue-800 underline shrink-0 cursor-pointer"
                          >
                            View All {filteredSentimentReviews.length} →
                          </button>
                        )}
                      </div>
                    )}

                    {/* Review Cards Feed */}
                    <div className="space-y-4">
                      {currentFeedbackReviews.length > 0 ? currentFeedbackReviews.map((review, index) => {
                        const hotel = activeHotels.find(h => (h.id && h.id == review.hotelId) || (h.hotelId && h.hotelId == review.hotelId));
                        const isPositive = (review.sentiment || '').toLowerCase() === 'positive';
                        const isNegative = (review.sentiment || '').toLowerCase() === 'negative';
                        const rankNumber = sentimentViewMode === 'top10' ? index + 1 : ((feedbackPage - 1) * SENTIMENT_PER_PAGE + index + 1);

                        return (
                          <div key={review.id || review.reviewId || index} className="bg-slate-50/50 rounded-2xl p-5 border border-slate-100 hover:border-slate-200 transition-colors">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2">
                                {sentimentViewMode === 'top10' && (
                                  <span className={`w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 shadow-xs ${
                                    index === 0 ? 'bg-amber-400 text-slate-950 font-black' :
                                    index === 1 ? 'bg-slate-300 text-slate-800' :
                                    index === 2 ? 'bg-amber-700/20 text-amber-800 font-bold border border-amber-300' :
                                    'bg-white text-slate-700 border border-slate-200'
                                  }`}>
                                    #{rankNumber}
                                  </span>
                                )}
                                <div>
                                  <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 block">{hotel?.name || hotel?.hotelName || 'Property Review'}</span>
                                  <span className="font-['Inter',sans-serif] text-[11px] text-slate-500">Reviewed by <span className="font-semibold text-slate-700">{review.userName || review.author || 'Verified Guest'}</span></span>
                                </div>
                              </div>
                              <span className={`font-['Inter',sans-serif] text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider border ${isPositive ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                  isNegative ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                    'bg-amber-50 text-amber-600 border-amber-100'
                                }`}>
                                {review.sentiment}
                              </span>
                            </div>
                            <ReviewCard review={review} />
                          </div>
                        );
                      }) : (
                        <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-200">
                          <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                          <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-800">
                            No {selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} reviews found
                          </h3>
                          <p className="font-['Inter',sans-serif] text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                            {selectedSentimentFilter === 'negative'
                              ? 'Great news! There are currently no negative reviews recorded for your properties.'
                              : 'No guest reviews match this sentiment filter.'}
                          </p>
                          {selectedSentimentFilter !== 'all' && (
                            <button
                              type="button"
                              onClick={() => handleSelectSentiment('all', 'top10')}
                              className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                            >
                              View All Reviews
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Footer Prompt when Top 10 has more reviews available */}
                    {sentimentViewMode === 'top10' && filteredSentimentReviews.length > 10 && (
                      <div className="pt-4 mt-4 border-t border-slate-100 text-center">
                        <button
                          type="button"
                          onClick={() => { setSentimentViewMode('all'); setFeedbackPage(1); }}
                          className="text-xs font-bold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1.5 cursor-pointer hover:underline"
                        >
                          <span>Displaying Top 10 of {filteredSentimentReviews.length} {selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} reviews. Click to browse all {filteredSentimentReviews.length} reviews →</span>
                        </button>
                      </div>
                    )}

                    {/* Pagination Controls when in All Mode */}
                    {sentimentViewMode === 'all' && totalFeedbackPages > 1 && (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                        <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                          Showing <span className="font-bold text-slate-900">{(feedbackPage - 1) * SENTIMENT_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(feedbackPage * SENTIMENT_PER_PAGE, filteredSentimentReviews.length)}</span> of <span className="font-bold text-slate-900">{filteredSentimentReviews.length}</span> reviews
                        </p>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setFeedbackPage(p => Math.max(p - 1, 1))}
                            disabled={feedbackPage === 1}
                            className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                            aria-label="Previous page"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>

                          {Array.from({ length: totalFeedbackPages }, (_, i) => i + 1).map(page => (
                            <button
                              key={page}
                              onClick={() => setFeedbackPage(page)}
                              className={`w-8 h-8 rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${feedbackPage === page
                                  ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-500/20'
                                  : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                              {page}
                            </button>
                          ))}

                          <button
                            onClick={() => setFeedbackPage(p => Math.min(p + 1, totalFeedbackPages))}
                            disabled={feedbackPage === totalFeedbackPages}
                            className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                            aria-label="Next page"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </main>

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
              Sign Out of Partner Portal?
            </h3>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 leading-relaxed mb-6">
              Are you sure you want to end your session? You will need to enter your credentials to manage your hotel properties again.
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
                onClick={() => {
                  setLogoutModalOpen(false);
                  logout();
                  window.location.replace('/login');
                }}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-500/20 transition-all cursor-pointer"
              >
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Partner Booking / Transaction Details Modal ── */}
      {selectedBookingForDetails && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in"
          onClick={() => setSelectedBookingForDetails(null)}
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
                    Booking & Transaction Details
                  </h3>
                  <p className="text-xs text-slate-400">Ref: #BK-{selectedBookingForDetails.bookingId || selectedBookingForDetails.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBookingForDetails(null)}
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
                    <h4 className="font-extrabold text-slate-900 text-sm">{selectedBookingForDetails.hotelName || activeHotels[0]?.name || 'AnaCom Property'}</h4>
                    <p className="text-slate-500 text-[11px] mt-0.5">
                      {selectedBookingForDetails.roomTypeName || 'Room Category'} &bull; {selectedBookingForDetails.roomNumber ? `Room No. ${selectedBookingForDetails.roomNumber}` : 'Room Assigned on Arrival'}
                      {selectedBookingForDetails.floorNumber ? ` (Floor ${selectedBookingForDetails.floorNumber})` : ''}
                    </p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    selectedBookingForDetails.status === 'Confirmed' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                    selectedBookingForDetails.status === 'CheckedIn' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                    selectedBookingForDetails.status === 'Cancelled' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                    'bg-amber-50 text-amber-600 border-amber-100'
                  }`}>
                    {selectedBookingForDetails.status || 'Confirmed'}
                  </span>
                </div>
              </div>

              {/* Guest & Schedule Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400">Guest Information</span>
                  <p className="font-bold text-slate-900">{selectedBookingForDetails.guestName || 'Guest User'}</p>
                  <p className="text-slate-500 text-[11px]">{selectedBookingForDetails.guestEmail || '—'}</p>
                  <p className="text-slate-500 text-[11px]">{selectedBookingForDetails.guestPhone || '—'}</p>
                </div>

                <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400">Stay Dates & Party</span>
                  <p className="font-bold text-slate-900">{selectedBookingForDetails.checkInDate} &rarr; {selectedBookingForDetails.checkOutDate}</p>
                  <p className="text-slate-500 text-[11px]">
                    {Math.max(1, (selectedBookingForDetails.checkOutDate && selectedBookingForDetails.checkInDate ? (new Date(selectedBookingForDetails.checkOutDate) - new Date(selectedBookingForDetails.checkInDate)) / (1000 * 60 * 60 * 24) : 1))} Night(s) &bull; {selectedBookingForDetails.adults || 1} Adult(s) {selectedBookingForDetails.children > 0 ? `, ${selectedBookingForDetails.children} Child(ren)` : ''}
                  </p>
                  <p className="text-[10px] text-slate-400">Booked on: {selectedBookingForDetails.bookingDate ? new Date(selectedBookingForDetails.bookingDate).toLocaleDateString() : 'Recent'}</p>
                </div>
              </div>

              {/* Financial & Transaction Breakdown */}
              <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-2.5">
                <span className="text-[10px] font-extrabold uppercase text-slate-400">Financial & Payment Information</span>
                <div className="flex justify-between text-slate-600">
                  <span>Payment Method</span>
                  <span className="font-bold text-slate-900">{selectedBookingForDetails.paymentMethod || 'Cash upon Arrival / Front Desk'}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Payment Status</span>
                  <span className={`font-bold ${
                    (selectedBookingForDetails.paymentStatus === 'Pending' && selectedBookingForDetails.status !== 'CheckedIn' && selectedBookingForDetails.status !== 'Completed')
                      ? 'text-amber-600'
                      : 'text-emerald-700'
                  }`}>
                    {(selectedBookingForDetails.status === 'CheckedIn' || selectedBookingForDetails.status === 'Completed' || selectedBookingForDetails.paymentStatus === 'Completed' || selectedBookingForDetails.paymentStatus === 'Settled')
                      ? 'Settled'
                      : (selectedBookingForDetails.paymentStatus || 'Pending')}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                  <span className="font-bold text-slate-900 text-xs">Total Transaction Amount</span>
                  <span className="font-black text-[#2563eb] text-base">
                    ₱{Number(selectedBookingForDetails.totalAmount || (selectedBookingForDetails.pricePerNight ? selectedBookingForDetails.pricePerNight * Math.max(1, (new Date(selectedBookingForDetails.checkOutDate) - new Date(selectedBookingForDetails.checkInDate)) / (1000 * 60 * 60 * 24)) : 2500)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 gap-3">
              {/* Check-In Button — only for Confirmed bookings (payment pending) */}
              {(selectedBookingForDetails.status === 'Confirmed' || selectedBookingForDetails.status === 'Reserved') && (
                <button
                  type="button"
                  disabled={processingCheckIn}
                  onClick={async () => {
                    const bookingId = selectedBookingForDetails.bookingId || selectedBookingForDetails.id;
                    setProcessingCheckIn(true);
                    try {
                      await checkInBooking(bookingId);
                      toast.success(`Guest checked in! Payment is now settled.`);
                      setSelectedBookingForDetails(null);
                      // Reload bookings data
                      const targetHotels = activeHotels;
                      const bookingPromises = targetHotels.map(h =>
                        fetchHotelBookings(h.id || h.hotelId).catch(() => [])
                      );
                      const bookingResults = await Promise.all(bookingPromises);
                      setDbBookings(bookingResults.flat());
                      await loadRoomData();
                    } catch (err) {
                      console.error('Check-in error:', err);
                      toast.error(err.message || 'Failed to check in guest.');
                    } finally {
                      setProcessingCheckIn(false);
                    }
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-all cursor-pointer shadow-md shadow-emerald-500/20 disabled:opacity-50"
                >
                  {processingCheckIn ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Check In Guest</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedBookingForDetails(null)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          MANAGE PROPERTY LISTING & PHOTO GALLERY MODAL
      ────────────────────────────────────────────────────────── */}
      {editPropertyModalOpen && editingProperty && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in"
          onClick={() => setEditPropertyModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-slate-100 relative my-auto max-h-[92vh] overflow-y-auto font-['Inter',sans-serif]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-[#2563eb] flex items-center justify-center shadow-xs">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
                    Manage Property Listing
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {editingProperty.name || editingProperty.hotelName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditPropertyModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sub-Tabs: Listing Details vs Photo Gallery */}
            <div className="flex items-center gap-2 pt-4 pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => setPropertyActiveTab('listing')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  propertyActiveTab === 'listing'
                    ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-500/20'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Listing Details & Rates</span>
              </button>

              <button
                type="button"
                onClick={() => setPropertyActiveTab('gallery')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  propertyActiveTab === 'gallery'
                    ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-500/20'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Photo Gallery ({propertyForm.images.length})</span>
              </button>
            </div>

            <form onSubmit={handleSaveProperty} className="pt-4 space-y-5">
              {/* TAB 1: LISTING DETAILS & RATES */}
              {propertyActiveTab === 'listing' && (
                <div className="space-y-4 animate-fade-in text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Property Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={propertyForm.name}
                        onChange={(e) => setPropertyForm({ ...propertyForm, name: e.target.value })}
                        required
                        placeholder="e.g., Marco Polo Davao, DayLight Inn"
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] font-semibold text-slate-900 transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Property Category <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={propertyForm.hotelType}
                        onChange={(e) => setPropertyForm({ ...propertyForm, hotelType: e.target.value })}
                        required
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] font-semibold text-slate-900 transition-all cursor-pointer"
                      >
                        <option value="Hotel">Hotel</option>
                        <option value="Inn">Inn</option>
                      </select>
                    </div>
                  </div>

                  {/* Base Nightly Rate */}
                  <div className="p-4 bg-blue-50/60 rounded-2xl border border-blue-100">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <label className="block text-xs font-black text-blue-950 mb-0.5">
                          Base Starting Rate (₱ / night) <span className="text-red-500">*</span>
                        </label>
                        <p className="text-[11px] text-blue-700/80 font-medium">
                          Displayed as the 'Starting from' rate on public directories and the home page.
                        </p>
                      </div>
                      <div className="w-40 shrink-0">
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">₱</span>
                          <input
                            type="number"
                            min="100"
                            step="10"
                            value={propertyForm.pricePerNight}
                            onChange={(e) => setPropertyForm({ ...propertyForm, pricePerNight: e.target.value })}
                            required
                            className="w-full pl-7 pr-3 py-2 text-sm font-black rounded-xl bg-white border border-blue-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-[#2563eb]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Address & City */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Street Address / Landmark <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={propertyForm.address}
                        onChange={(e) => setPropertyForm({ ...propertyForm, address: e.target.value })}
                        required
                        placeholder="e.g., C.M. Recto Street"
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] font-medium text-slate-900 transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        City <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={propertyForm.city}
                        onChange={(e) => setPropertyForm({ ...propertyForm, city: e.target.value })}
                        required
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] font-medium text-slate-900 transition-all"
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Property Description & Highlights
                      </label>
                      <span className="text-[10px] text-slate-400">
                        {propertyForm.description?.length || 0} / 1000 characters
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      value={propertyForm.description}
                      onChange={(e) => setPropertyForm({ ...propertyForm, description: e.target.value })}
                      maxLength={1000}
                      placeholder="Describe the property ambiance, unique amenities, location convenience, and guest service standard..."
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] font-medium text-slate-900 transition-all leading-relaxed"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: PHOTO GALLERY & MEDIA */}
              {propertyActiveTab === 'gallery' && (
                <div className="space-y-5 animate-fade-in text-xs">
                  {/* Featured Cover Photo Callout */}
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-300">
                      <img
                        src={propertyForm.imageUrl || propertyForm.images[0] || '/images/hotels/marcopolo_exterior.jpg'}
                        alt="Current Cover"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/images/hotels/marcopolo_exterior.jpg';
                        }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] uppercase font-black tracking-wider text-[#2563eb] bg-blue-50 px-2 py-0.5 rounded">
                        Current Primary Cover Photo
                      </span>
                      <p className="font-semibold text-slate-800 text-xs truncate mt-1">
                        {propertyForm.imageUrl || propertyForm.images[0] || 'No primary photo set'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        This image appears as the main banner on cards and search listings.
                      </p>
                    </div>
                  </div>

                  {/* Upload Box */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Upload Property Photos
                    </label>

                    <input
                      type="file"
                      ref={propertyFileInputRef}
                      onChange={handleFileUpload}
                      accept="image/png,image/jpeg,image/webp,image/jpg"
                      className="hidden"
                    />

                    <div
                      onClick={() => !uploadingPhoto && propertyFileInputRef.current?.click()}
                      className={`border-2 border-dashed border-slate-200 hover:border-[#2563eb] rounded-2xl p-6 text-center cursor-pointer transition-all bg-slate-50/50 hover:bg-blue-50/30 ${
                        uploadingPhoto ? 'opacity-60 cursor-not-allowed' : ''
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563eb] flex items-center justify-center mx-auto mb-2">
                        {uploadingPhoto ? (
                          <RefreshCw className="w-5 h-5 animate-spin text-[#2563eb]" />
                        ) : (
                          <Upload className="w-5 h-5" />
                        )}
                      </div>
                      <p className="font-bold text-slate-800 text-xs">
                        {uploadingPhoto ? 'Uploading and optimizing photo...' : 'Click to upload property photo'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Supports JPEG, PNG, WebP up to 15MB. Automatically saved and added to gallery.
                      </p>
                    </div>
                  </div>

                  {/* Or Add via Image URL */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Or Add by Image URL / Local Path
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newPhotoUrlInput}
                        onChange={(e) => setNewPhotoUrlInput(e.target.value)}
                        placeholder="e.g. /images/hotels/seda_room.jpg or https://..."
                        className="flex-1 px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={handleAddPhotoByUrl}
                        className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                      >
                        Add to Gallery
                      </button>
                    </div>
                  </div>

                  {/* Gallery Grid */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-extrabold text-slate-800 text-xs">
                        Gallery Collection ({propertyForm.images.length} Photos)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Click red trash icon to delete photo &bull; Click 'Set Cover' for main photo
                      </span>
                    </div>

                    {propertyForm.images.length === 0 ? (
                      <div className="text-center py-8 text-slate-400 bg-slate-50 rounded-2xl border border-slate-100">
                        <Camera className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="font-semibold text-xs">No photos in this property gallery yet.</p>
                        <p className="text-[11px] mt-0.5">Upload high-resolution photos to attract more bookings.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {propertyForm.images.map((imgUrl, i) => {
                          const isPrimary = imgUrl === propertyForm.imageUrl || (i === 0 && !propertyForm.imageUrl);

                          return (
                            <div
                              key={i}
                              onClick={() => !isPrimary && handleSetPrimaryPhoto(imgUrl)}
                              className={`relative rounded-2xl overflow-hidden group border bg-slate-100 aspect-4/3 transition-all ${
                                isPrimary
                                  ? 'border-[#2563eb] ring-2 ring-blue-500/40 shadow-sm'
                                  : 'border-slate-200 hover:border-[#2563eb]/60 hover:shadow-md cursor-pointer'
                              }`}
                            >
                              <img
                                src={imgUrl}
                                alt={`Gallery ${i + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = '/images/hotels/marcopolo_exterior.jpg';
                                }}
                              />

                              {/* Top-Left Primary Cover Badge */}
                              {isPrimary ? (
                                <span className="absolute top-2 left-2 bg-blue-600 text-white font-black text-[9px] px-2.5 py-1 rounded-full shadow-md uppercase tracking-wider z-20 flex items-center gap-1">
                                  <Star className="w-3 h-3 fill-white text-white" />
                                  <span>Primary Cover</span>
                                </span>
                              ) : null}

                              {/* Top-Right Delete Button */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveGalleryPhoto(imgUrl);
                                }}
                                className="absolute top-2 right-2 w-7 h-7 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-md transition-all cursor-pointer z-20"
                                title="Delete this photo"
                                aria-label="Delete this photo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>

                              {/* Bottom Always-Visible 'Set as Cover' Button */}
                              {!isPrimary && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSetPrimaryPhoto(imgUrl);
                                  }}
                                  className="absolute bottom-2 inset-x-2 py-1.5 px-2 bg-white/95 hover:bg-[#2563eb] hover:text-white text-slate-800 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer shadow-md text-center flex items-center justify-center gap-1 z-20 group-hover:bg-[#2563eb] group-hover:text-white"
                                >
                                  <Star className="w-3 h-3 text-amber-500 fill-amber-500 group-hover:fill-white group-hover:text-white" />
                                  <span>Set as Cover</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditPropertyModalOpen(false)}
                  disabled={savingProperty}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={savingProperty}
                  className="px-6 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-xl font-bold text-xs shadow-md shadow-blue-500/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {savingProperty ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Changes...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Save & Publish Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default PartnerDashboard;
