import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar, Clock, Bed, Users, DollarSign, Filter, ChevronLeft, ChevronRight,
  ChevronDown, ChevronUp, Search, Eye, CheckCircle2, AlertTriangle, X,
  Printer, LogOut, ArrowRight, ShieldCheck, Sparkles, Building2, Tag,
  Layers, RefreshCw, BarChart3, HelpCircle, FileText
} from 'lucide-react';
import BookingVoucherModal from '../BookingVoucherModal';

/**
 * AnaComRatesAvailabilityGrid (formerly Agoda ARI Grid Matrix)
 * Renamed to AnaCom Grid Matrix with Philippine Standard Time (PHT • UTC+8)
 * Availability, Rates, Inventory Matrix with Philippine Peso (₱) formatting.
 * Allows hoteliers to inspect who booked on each specific date, time start & end,
 * and what room was booked.
 */
export default function AgodaRatesAvailabilityGrid({
  partnerBookings = [],
  allPartnerRooms = [],
  allPartnerRoomTypes = [],
  activeHotels = [],
  selectedHotelId = 'all',
  setSelectedHotelId = () => {},
  onSelectBooking = null,
  onEarlyCheckout = null,
  onExtendStay = null,
  onCheckIn = null
}) {
  // ── Philippine Standard Time (PHT • UTC+8) Helpers ────────
  const getPhilippineDateStr = () => {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch {
      return new Date().toISOString().split('T')[0];
    }
  };

  const getPhilippineNow = () => {
    const phDateStr = getPhilippineDateStr();
    return new Date(`${phDateStr}T00:00:00`);
  };

  const [philippineTimeDisplay, setPhilippineTimeDisplay] = useState(() => {
    try {
      return new Date().toLocaleString('en-US', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return '';
    }
  });

  useEffect(() => {
    const timer = setInterval(() => {
      try {
        setPhilippineTimeDisplay(new Date().toLocaleString('en-US', {
          timeZone: 'Asia/Manila',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        }));
      } catch { /* ignore */ }
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  // ── Grid View Configuration ───────────────────────────────
  const [viewMode, setViewMode] = useState('ari'); // 'ari' (matrix) | 'timeline' | 'list'
  const [viewDays, setViewDays] = useState(14); // 7, 14 (default), 21, 30
  
  // Anchor date starts from current Philippine Time (e.g. Nov 21, 2026)
  const [anchorDate, setAnchorDate] = useState(() => {
    return getPhilippineNow();
  });

  const [expandedRoomTypes, setExpandedRoomTypes] = useState({}); // { [roomTypeId]: boolean }
  const [selectedRoomTypeFilter, setSelectedRoomTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDossierBooking, setSelectedDossierBooking] = useState(null);
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [hoveredCellInfo, setHoveredCellInfo] = useState(null);

  const handlePrintDossier = (bookingToPrint = null) => {
    const targetBooking = bookingToPrint || selectedDossierBooking;
    if (!targetBooking) return;
    const prevTitle = document.title;
    const sanitizedGuest = String(targetBooking.guestName || 'Guest').replace(/[^a-zA-Z0-9_-]/g, '_');
    document.title = `AnaCom-StayDossier-BK-${targetBooking.bookingId}-${sanitizedGuest}`;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 1000);
  };

  // ── Date Window Generation ─────────────────────────────────
  const dateColumns = useMemo(() => {
    const dates = [];
    const base = new Date(anchorDate);
    base.setHours(0, 0, 0, 0);

    const phTodayStr = getPhilippineDateStr();

    for (let i = 0; i < viewDays; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const isoDate = `${year}-${month}-${day}`;
      const dayOfWeek = d.getDay(); // 0 is Sun, 6 is Sat
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6 || dayOfWeek === 5; // Fri, Sat, Sun

      dates.push({
        date: d,
        isoDate,
        dayOfWeek,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        monthName: d.toLocaleDateString('en-US', { month: 'short' }),
        dayNum: d.getDate(),
        isWeekend,
        isToday: isoDate === phTodayStr
      });
    }
    return dates;
  }, [anchorDate, viewDays]);

  // ── Hotel & Room Type Filtering ────────────────────────────
  const filteredHotels = useMemo(() => {
    if (selectedHotelId === 'all') return activeHotels;
    return activeHotels.filter(h => (h.id && String(h.id) === String(selectedHotelId)) || (h.hotelId && String(h.hotelId) === String(selectedHotelId)));
  }, [activeHotels, selectedHotelId]);

  const activeHotelIds = useMemo(() => {
    return filteredHotels.map(h => String(h.id || h.hotelId));
  }, [filteredHotels]);

  const relevantRoomTypes = useMemo(() => {
    return allPartnerRoomTypes.filter(rt => {
      const matchHotel = activeHotelIds.includes(String(rt.hotelId));
      const matchType = selectedRoomTypeFilter === 'all' || String(rt.id || rt.roomTypeId) === String(selectedRoomTypeFilter);
      return matchHotel && matchType;
    });
  }, [allPartnerRoomTypes, activeHotelIds, selectedRoomTypeFilter]);

  // Toggle accordion for room type units
  const toggleRoomType = (typeId) => {
    setExpandedRoomTypes(prev => ({
      ...prev,
      [typeId]: prev[typeId] === undefined ? true : !prev[typeId]
    }));
  };

  // Expand all by default if not set
  const isTypeExpanded = (typeId) => {
    return expandedRoomTypes[typeId] !== false; // default open
  };

  // ── Booking Normalization & Matcher ─────────────────────────
  const normalizedBookings = useMemo(() => {
    return partnerBookings.map(b => {
      const id = b.bookingId || b.id || Math.floor(Math.random() * 1000);
      const checkInStr = b.checkInDate || b.checkIn || '';
      const checkOutStr = b.checkOutDate || b.checkOut || '';
      const nights = b.nights || Math.max(1, checkInStr && checkOutStr ? Math.round((new Date(checkOutStr) - new Date(checkInStr)) / (1000 * 60 * 60 * 24)) : 1);
      const pricePerNight = Number(b.pricePerNight || (b.totalAmount && nights ? b.totalAmount / nights : 3500));
      const totalAmount = Number(b.totalAmount || (pricePerNight * nights));
      
      // Resolve room number & room type
      const roomNumber = b.roomNumber ? String(b.roomNumber) : (b.room?.roomNumber ? String(b.room.roomNumber) : '');
      const roomTypeName = b.roomTypeName || b.roomType || b.room?.roomType?.typeName || 'Standard Room';
      const hotelName = b.hotelName || b.hotel?.name || (filteredHotels[0]?.name || filteredHotels[0]?.hotelName) || 'Hotel Uno';
      const guestName = b.guestName || b.userName || b.guestEmail || (b.user ? `${b.user.firstName || ''} ${b.user.lastName || ''}`.trim() : 'Guest User');
      
      // Standard hotel check-in time is 2:00 PM, check-out time is 12:00 PM
      const standardCheckInTime = '2:00 PM';
      const standardCheckOutTime = '12:00 PM';
      
      let actualCheckInFormatted = null;
      if (b.actualCheckInTime) {
        try {
          actualCheckInFormatted = new Date(b.actualCheckInTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        } catch { /* ignore */ }
      }

      let actualCheckOutFormatted = null;
      if (b.actualCheckOutTime) {
        try {
          actualCheckOutFormatted = new Date(b.actualCheckOutTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        } catch { /* ignore */ }
      }

      return {
        ...b,
        id,
        bookingId: id,
        checkInDate: checkInStr,
        checkOutDate: checkOutStr,
        nights,
        pricePerNight,
        totalAmount,
        roomNumber,
        roomId: b.roomId || (roomNumber ? `r-${roomNumber}` : null),
        roomTypeId: b.roomTypeId || b.room?.roomTypeId,
        roomTypeName,
        hotelName,
        guestName,
        guestEmail: b.guestEmail || b.user?.email || 'guest@anacom.com',
        guestPhone: b.guestPhone || b.user?.phone || '+63 917 000 0000',
        status: b.status || 'Confirmed',
        standardCheckInTime,
        standardCheckOutTime,
        actualCheckInFormatted,
        actualCheckOutFormatted,
        adults: b.adults || 1,
        children: b.children || 0,
        paymentMethod: b.paymentMethod || 'Cash upon Arrival / Front Desk',
        paymentStatus: (b.status === 'CheckedIn' || b.status === 'Completed' || b.status === 'CheckedOut' || b.paymentStatus === 'Completed' || b.paymentStatus === 'Settled')
          ? 'Settled'
          : (b.paymentStatus || (b.paymentMethod === 'Cash' ? 'Pending' : 'Settled'))
      };
    });
  }, [partnerBookings, filteredHotels]);

  // Search filter
  const searchedBookings = useMemo(() => {
    if (!searchQuery.trim()) return normalizedBookings;
    const q = searchQuery.toLowerCase();
    return normalizedBookings.filter(b => 
      b.guestName.toLowerCase().includes(q) ||
      String(b.bookingId).toLowerCase().includes(q) ||
      b.roomNumber.toLowerCase().includes(q) ||
      b.roomTypeName.toLowerCase().includes(q)
    );
  }, [normalizedBookings, searchQuery]);

  // Check if a room is booked on an exact ISO date string (YYYY-MM-DD)
  const getBookingForRoomAndDate = (room, dateStr) => {
    const roomNumStr = String(room.roomNumber || room.number || '');
    const roomIdStr = String(room.roomId || room.id || '');

    return searchedBookings.find(b => {
      if (b.status === 'Cancelled') return false;
      
      const matchRoom = (roomNumStr && String(b.roomNumber) === roomNumStr) ||
                        (roomIdStr && String(b.roomId) === roomIdStr);
      
      if (!matchRoom) return false;

      // Guest stays during: checkInDate <= dateStr < checkOutDate
      // On checkOutDate at 12:00 PM, guest departs so next guest can check in at 2:00 PM
      const isStayNight = b.checkInDate <= dateStr && dateStr < b.checkOutDate;
      const isCheckOutDay = b.checkOutDate === dateStr;
      
      return isStayNight || isCheckOutDay;
    });
  };

  // ── AnaCom Top Statistics (ARI Production for current window) ─
  const gridMetrics = useMemo(() => {
    let totalRoomNightsPossible = 0;
    let totalRoomNightsBooked = 0;
    let totalRevenueWindow = 0;
    let inHouseTodayCount = 0;

    const windowDateStrs = new Set(dateColumns.map(d => d.isoDate));
    const todayStr = getPhilippineDateStr();

    // Count physical rooms in view
    const roomsInScope = allPartnerRooms.filter(r => {
      return relevantRoomTypes.some(rt => String(rt.id || rt.roomTypeId) === String(r.roomTypeId));
    });

    totalRoomNightsPossible = roomsInScope.length * dateColumns.length;

    searchedBookings.forEach(b => {
      if (b.status === 'Cancelled') return;

      // Check overlap with window
      dateColumns.forEach(col => {
        if (b.checkInDate <= col.isoDate && col.isoDate < b.checkOutDate) {
          totalRoomNightsBooked++;
          totalRevenueWindow += (b.pricePerNight || 3500);
          if (col.isoDate === todayStr) {
            inHouseTodayCount++;
          }
        }
      });
    });

    const occupancyRate = totalRoomNightsPossible > 0
      ? Math.min(100, Math.round((totalRoomNightsBooked / totalRoomNightsPossible) * 100))
      : 0;

    const adr = totalRoomNightsBooked > 0
      ? Math.round(totalRevenueWindow / totalRoomNightsBooked)
      : 3500;

    return {
      totalRooms: roomsInScope.length,
      occupancyRate,
      adr,
      totalRevenueWindow,
      inHouseTodayCount,
      totalReservations: searchedBookings.length
    };
  }, [allPartnerRooms, relevantRoomTypes, dateColumns, searchedBookings]);

  // ── Date Navigation Handlers ────────────────────────────────
  const handleShiftDays = (days) => {
    setAnchorDate(prev => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  };

  const handleResetToday = () => {
    setAnchorDate(getPhilippineNow());
  };

  const handleDatePick = (e) => {
    if (e.target.value) {
      setAnchorDate(new Date(`${e.target.value}T00:00:00`));
    }
  };

  return (
    <div className="space-y-5 font-['Inter',sans-serif]">
      {/* ────────────────────────────────────────────────────────
          1. AGODA YCS HEADER: Controls, Hotel Filter, Range & Tabs
      ──────────────────────────────────────────────────────── */}
      <div className="bg-white/90 backdrop-blur-xl border border-slate-200/90 rounded-3xl p-6 shadow-sm relative overflow-hidden">
        {/* Subtle Agoda branding aura */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-blue-500/10 via-indigo-500/5 to-transparent rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/60 text-blue-700 text-xs font-bold mb-2">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>AnaCom PMS &bull; Rates & Availability (ARI Grid)</span>
              <span className="px-1.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-black uppercase">
                PHP (₱)
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                <Clock className="w-3 h-3 text-emerald-600" />
                <span>PHT (UTC+8): {philippineTimeDisplay}</span>
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <span>AnaCom Rates & Availability Calendar Matrix</span>
            </h1>
            <p className="text-slate-500 text-xs font-medium mt-0.5">
              Multi-day Availability, Rates, and Inventory (ARI) schedule with real-time guest stay details & room assignments
            </p>
          </div>

          {/* View Mode Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-slate-100/90 p-1 rounded-2xl flex items-center border border-slate-200/60 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('ari')}
                className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'ari'
                    ? 'bg-white text-blue-600 shadow-xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>ARI Matrix</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'timeline'
                    ? 'bg-white text-blue-600 shadow-xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Stays Timeline</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'list'
                    ? 'bg-white text-blue-600 shadow-xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Bookings List</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Sub-Controls: Property, Room Type, Date Nav, Window ── */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Left: Filters & Search */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Hotel Property Selector */}
            {activeHotels.length > 1 && (
              <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={selectedHotelId}
                  onChange={(e) => setSelectedHotelId(e.target.value)}
                  className="bg-transparent font-bold text-slate-700 outline-none cursor-pointer"
                >
                  <option value="all">All Properties ({activeHotels.length})</option>
                  {activeHotels.map(h => (
                    <option key={h.id || h.hotelId} value={h.id || h.hotelId}>
                      {h.name || h.hotelName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Room Type Selector */}
            <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
              <Bed className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedRoomTypeFilter}
                onChange={(e) => setSelectedRoomTypeFilter(e.target.value)}
                className="bg-transparent font-bold text-slate-700 outline-none cursor-pointer"
              >
                <option value="all">All Room Types ({allPartnerRoomTypes.length})</option>
                {allPartnerRoomTypes.map(rt => (
                  <option key={rt.id || rt.roomTypeId} value={rt.id || rt.roomTypeId}>
                    {rt.typeName || rt.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Search Guest / Room */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search guest, room #, or BK ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all w-48 sm:w-60"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Right: Date Navigation & Duration */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Duration Pills: 7D, 14D (Agoda standard), 21D, 30D */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              {[7, 14, 21, 30].map(days => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setViewDays(days)}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                    viewDays === days ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>

            {/* Date Nav Buttons */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleShiftDays(-viewDays)}
                title={`Previous ${viewDays} Days`}
                className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetToday}
                className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handleShiftDays(viewDays)}
                title={`Next ${viewDays} Days`}
                className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Jump to Specific Date */}
            <input
              type="date"
              value={anchorDate.toISOString().split('T')[0]}
              onChange={handleDatePick}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500"
              title="Jump to date"
            />
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────
          2. AGODA YCS KPI PERFORMANCE STRIP (Period Overview)
      ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Total Available Units</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black text-slate-900">{gridMetrics.totalRooms}</span>
            <span className="text-xs font-bold text-slate-400">physical units</span>
          </div>
          <span className="text-[10px] text-emerald-600 font-bold">100% synchronized</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Period Occupancy</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black text-blue-600">{gridMetrics.occupancyRate}%</span>
            <span className="text-xs font-bold text-slate-400">booked</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
            <div className="bg-blue-600 h-full rounded-full transition-all" style={{ width: `${gridMetrics.occupancyRate}%` }} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Average Daily Rate (ADR)</span>
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-black text-emerald-600">₱{Number(gridMetrics.adr).toLocaleString()}</span>
            <span className="text-[10px] text-slate-400 font-semibold">/ night</span>
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Philippine Peso Base</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Period Room Revenue</span>
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-black text-[#2563eb]">₱{Number(gridMetrics.totalRevenueWindow).toLocaleString()}</span>
          </div>
          <span className="text-[10px] text-blue-700 font-bold">{viewDays}-Day Projected Income</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs col-span-2 sm:col-span-1">
          <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">In-House Stays Today</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black text-purple-600">{gridMetrics.inHouseTodayCount}</span>
            <span className="text-xs font-bold text-slate-400">active guests</span>
          </div>
          <span className="text-[10px] text-purple-700 font-bold">Front desk active</span>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────
          3. MAIN VIEW: AGODA RATES & AVAILABILITY MATRIX (ARI)
      ──────────────────────────────────────────────────────── */}
      {viewMode === 'ari' && (
        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden animate-fade-in">
          {/* Matrix Top Ribbon / Legend */}
          <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-900">AnaCom Grid Matrix</span>
              <span className="text-slate-400 text-xs">&bull;</span>
              <span className="text-slate-500 font-medium">
                Window: <strong>{dateColumns[0]?.monthName} {dateColumns[0]?.dayNum}</strong> &rarr; <strong>{dateColumns[dateColumns.length - 1]?.monthName} {dateColumns[dateColumns.length - 1]?.dayNum}, {dateColumns[dateColumns.length - 1]?.date.getFullYear()}</strong> ({viewDays} Days)
              </span>
            </div>

            {/* AnaCom Legend */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <span className="text-slate-600">Available</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                <span className="text-slate-600">Booked Stay</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                <span className="text-slate-600">1 Unit Left</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                <span className="text-slate-600">0 Sold Out</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
                <span className="text-slate-600">Weekend Surcharge</span>
              </span>
            </div>
          </div>

          {/* Matrix Table Container with Sticky Left Column */}
          <div className="overflow-x-auto max-h-[750px] relative">
            <table className="w-full border-collapse text-left text-xs">
              {/* Header: Date Columns */}
              <thead className="sticky top-0 z-30 bg-slate-900 text-white shadow-sm">
                <tr>
                  {/* Sticky Corner Header */}
                  <th className="sticky left-0 z-40 bg-slate-900 p-3.5 w-64 min-w-[260px] border-r border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-300">
                    Room Type & Physical Units
                  </th>

                  {/* Date Column Headers */}
                  {dateColumns.map((col) => {
                    return (
                      <th
                        key={col.isoDate}
                        className={`p-2.5 text-center min-w-[90px] border-r border-slate-800 transition-colors select-none ${
                          col.isToday
                            ? 'bg-blue-600/90 text-white font-black'
                            : col.isWeekend
                            ? 'bg-slate-800/90 text-amber-200'
                            : 'text-slate-200'
                        }`}
                      >
                        <div className="text-[10px] font-black uppercase tracking-wider opacity-80">
                          {col.dayName}
                        </div>
                        <div className="text-sm font-black mt-0.5">
                          {col.dayNum} {col.monthName}
                        </div>
                        {col.isToday && (
                          <div className="mt-1">
                            <span className="px-1.5 py-0.5 rounded-full bg-white text-blue-700 text-[9px] font-black uppercase tracking-wider">
                              Today
                            </span>
                          </div>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>

              {/* Table Body: Grouped by Room Type */}
              <tbody className="divide-y divide-slate-100">
                {relevantRoomTypes.map((rt) => {
                  const typeId = String(rt.id || rt.roomTypeId);
                  const isExpanded = isTypeExpanded(typeId);
                  const basePrice = Number(rt.pricePerNight || rt.price || 3500);
                  
                  // Physical rooms belonging to this room type
                  const physicalRooms = allPartnerRooms.filter(r => 
                    String(r.roomTypeId) === typeId || 
                    String(r.roomTypeId) === String(rt.id) ||
                    String(r.roomTypeId) === String(rt.roomTypeId)
                  );

                  return (
                    <React.Fragment key={typeId}>
                      {/* ── ROOM TYPE HEADER ROW ── */}
                      <tr className="bg-slate-100/70 border-t-2 border-slate-300/80 font-bold">
                        <td className="sticky left-0 z-20 bg-slate-100 p-3 border-r border-slate-200 shadow-xs">
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => toggleRoomType(typeId)}
                              className="flex items-center gap-2 text-left cursor-pointer group"
                            >
                              <div className="w-5 h-5 rounded-md bg-white border border-slate-300 flex items-center justify-center text-slate-500 group-hover:text-blue-600 transition-colors">
                                {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                              </div>
                              <div>
                                <span className="font-black text-slate-900 group-hover:text-blue-600 transition-colors text-xs block">
                                  {rt.typeName || rt.name}
                                </span>
                                <span className="text-[10px] text-slate-500 font-semibold">
                                  {physicalRooms.length} Units &bull; Max {rt.capacity || 2} Guests
                                </span>
                              </div>
                            </button>
                            <span className="font-mono text-xs font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-100">
                              ₱{basePrice.toLocaleString()}
                            </span>
                          </div>
                        </td>

                        {/* Summary Across Dates for Room Type */}
                        {dateColumns.map(col => {
                          // Count bookings for this room type on this date
                          const bookedCount = physicalRooms.filter(r => {
                            const b = getBookingForRoomAndDate(r, col.isoDate);
                            return b && b.status !== 'Cancelled';
                          }).length;

                          const availableCount = Math.max(0, physicalRooms.length - bookedCount);
                          const isSoldOut = physicalRooms.length > 0 && availableCount === 0;
                          const isLowInventory = availableCount === 1;

                          return (
                            <td
                              key={col.isoDate}
                              className={`p-2 text-center border-r border-slate-200 text-xs select-none ${
                                col.isToday ? 'bg-blue-50/50' : col.isWeekend ? 'bg-amber-50/20' : ''
                              }`}
                            >
                              {physicalRooms.length > 0 ? (
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-black ${
                                    isSoldOut
                                      ? 'bg-rose-100 text-rose-800'
                                      : isLowInventory
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {isSoldOut ? 'Sold Out' : `${availableCount} left`}
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400 font-medium">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* ── ARI SUB-ROW 1: RATE PER NIGHT (₱) ── */}
                      <tr className="bg-white/70 hover:bg-slate-50/50 transition-colors border-b border-slate-100 text-[11px]">
                        <td className="sticky left-0 z-20 bg-white p-2.5 pl-9 border-r border-slate-200 flex items-center justify-between text-slate-600">
                          <span className="font-bold flex items-center gap-1.5 text-slate-700">
                            <Tag className="w-3 h-3 text-emerald-600" />
                            <span>Rate / Night (₱)</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-semibold">Standard</span>
                        </td>
                        {dateColumns.map(col => {
                          const dailyRate = col.isWeekend ? Math.round(basePrice * 1.1) : basePrice;
                          return (
                            <td
                              key={col.isoDate}
                              className={`p-2 text-center border-r border-slate-100 font-mono font-bold select-none ${
                                col.isToday ? 'bg-blue-50/30 text-blue-700 font-black' : col.isWeekend ? 'bg-purple-50/30 text-purple-700' : 'text-slate-800'
                              }`}
                            >
                              ₱{dailyRate.toLocaleString()}
                            </td>
                          );
                        })}
                      </tr>

                      {/* ── ARI SUB-ROW 2: AVAILABLE INVENTORY COUNT ── */}
                      <tr className="bg-white/70 hover:bg-slate-50/50 transition-colors border-b border-slate-100 text-[11px]">
                        <td className="sticky left-0 z-20 bg-white p-2.5 pl-9 border-r border-slate-200 flex items-center justify-between text-slate-600">
                          <span className="font-bold flex items-center gap-1.5 text-slate-700">
                            <Layers className="w-3 h-3 text-blue-600" />
                            <span>Available Units</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-semibold">Inventory</span>
                        </td>
                        {dateColumns.map(col => {
                          const bookedCount = physicalRooms.filter(r => {
                            const b = getBookingForRoomAndDate(r, col.isoDate);
                            return b && b.status !== 'Cancelled';
                          }).length;
                          const availableCount = Math.max(0, physicalRooms.length - bookedCount);

                          return (
                            <td
                              key={col.isoDate}
                              className={`p-2 text-center border-r border-slate-100 font-mono font-bold select-none ${
                                col.isToday ? 'bg-blue-50/30' : ''
                              }`}
                            >
                              <span className={availableCount === 0 ? 'text-rose-600 font-black' : availableCount === 1 ? 'text-amber-600 font-black' : 'text-emerald-700'}>
                                {availableCount} / {physicalRooms.length}
                              </span>
                            </td>
                          );
                        })}
                      </tr>

                      {/* ── PHYSICAL ROOM UNITS: WHO BOOKED, WHAT ROOM, START & END TIMES ── */}
                      {isExpanded && physicalRooms.map((room) => {
                        const roomNum = room.roomNumber || room.number || 'Unit';
                        const floor = room.floorNumber ? `Flr ${room.floorNumber}` : null;

                        return (
                          <tr key={room.roomId || room.id || roomNum} className="hover:bg-blue-50/20 transition-colors border-b border-slate-100">
                            {/* Sticky Room Unit Identification */}
                            <td className="sticky left-0 z-20 bg-slate-50/95 p-2.5 pl-11 border-r border-slate-200 shadow-2xs">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                                  <Bed className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Room {roomNum}</span>
                                </span>
                                {floor && (
                                  <span className="text-[10px] text-slate-400 font-medium bg-white px-1.5 py-0.5 rounded border border-slate-200">
                                    {floor}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Daily Schedule Cells for this Room */}
                            {dateColumns.map((col) => {
                              const booking = getBookingForRoomAndDate(room, col.isoDate);
                              
                              if (booking) {
                                const isStartDay = booking.checkInDate === col.isoDate;
                                const isEndDay = booking.checkOutDate === col.isoDate;
                                
                                const statusColor = 
                                  booking.status === 'CheckedIn' ? 'bg-blue-600 hover:bg-blue-700 text-white' :
                                  booking.status === 'Completed' ? 'bg-slate-600 hover:bg-slate-700 text-white' :
                                  booking.status === 'Confirmed' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' :
                                  'bg-amber-600 hover:bg-amber-700 text-white';

                                return (
                                  <td
                                    key={col.isoDate}
                                    className={`p-1 border-r border-slate-100 relative group cursor-pointer ${
                                      col.isToday ? 'bg-blue-50/40' : ''
                                    }`}
                                    onClick={() => setSelectedDossierBooking(booking)}
                                  >
                                    <div
                                      className={`p-1.5 rounded-xl shadow-xs transition-all transform hover:scale-[1.02] flex flex-col justify-between h-[58px] overflow-hidden ${statusColor}`}
                                      title={`Click to view stay details for ${booking.guestName}`}
                                    >
                                      {/* Guest Name & Booking ID */}
                                      <div className="flex items-center justify-between gap-1 min-w-0">
                                        <span className="font-extrabold text-[11px] truncate tracking-tight">
                                          {booking.guestName}
                                        </span>
                                      </div>

                                      {/* Times: Start & End */}
                                      <div className="text-[9px] font-semibold opacity-95 flex items-center gap-1 mt-0.5 min-w-0">
                                        <Clock className="w-2.5 h-2.5 shrink-0" />
                                        <span className="truncate">
                                          {isStartDay ? `In: ${booking.actualCheckInFormatted || booking.standardCheckInTime}` : 
                                           isEndDay ? `Out: ${booking.actualCheckOutFormatted || booking.standardCheckOutTime}` : 
                                           'In-house Stay'}
                                        </span>
                                      </div>

                                      {/* Room & Price Pill */}
                                      <div className="flex items-center justify-between text-[9px] font-bold mt-auto pt-1 border-t border-white/20 min-w-0">
                                        <span className="truncate">Rm {roomNum}</span>
                                        <span className="shrink-0">₱{Number(booking.pricePerNight).toLocaleString()}</span>
                                      </div>
                                    </div>
                                  </td>
                                );
                              }

                              // Vacant / Available Cell
                              return (
                                <td
                                  key={col.isoDate}
                                  className={`p-1.5 text-center border-r border-slate-100 select-none group transition-colors hover:bg-emerald-50/50 ${
                                    col.isToday ? 'bg-blue-50/30' : ''
                                  }`}
                                >
                                  <div className="h-full min-h-[52px] rounded-xl border border-dashed border-slate-200 group-hover:border-emerald-300 flex flex-col items-center justify-center p-1 transition-colors">
                                    <span className="text-[10px] font-bold text-emerald-600 opacity-80 group-hover:opacity-100">
                                      Available
                                    </span>
                                    <span className="text-[9px] font-mono text-slate-400 group-hover:text-slate-600 font-semibold mt-0.5">
                                      ₱{Number(col.isWeekend ? Math.round(basePrice * 1.1) : basePrice).toLocaleString()}
                                    </span>
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}

                      {physicalRooms.length === 0 && (
                        <tr>
                          <td colSpan={dateColumns.length + 1} className="p-3 pl-10 text-xs text-slate-400 italic bg-white">
                            No physical rooms assigned to {rt.typeName || rt.name} yet.
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}

                {relevantRoomTypes.length === 0 && (
                  <tr>
                    <td colSpan={dateColumns.length + 1} className="p-8 text-center text-xs text-slate-400 bg-white">
                      No room types found matching current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────
          4. VIEW 2: GUEST STAYS & ROOM SCHEDULE TIMELINE (GANTT)
      ──────────────────────────────────────────────────────── */}
      {viewMode === 'timeline' && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Room Schedule & Stays Timeline</h2>
              <p className="text-xs text-slate-500">Visual Gantt timeline of confirmed guest reservations across rooms</p>
            </div>
          </div>

          <div className="space-y-3">
            {allPartnerRooms.map((room) => {
              const roomNum = room.roomNumber || room.number || 'Unit';
              const roomType = allPartnerRoomTypes.find(rt => String(rt.id || rt.roomTypeId) === String(room.roomTypeId));
              const roomBookings = searchedBookings.filter(b => 
                (String(b.roomNumber) === String(roomNum) || String(b.roomId) === String(room.roomId || room.id)) &&
                b.status !== 'Cancelled'
              );

              return (
                <div key={room.roomId || room.id || roomNum} className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 hover:bg-slate-50 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 font-black text-xs flex items-center justify-center shrink-0">
                        {roomNum}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-slate-900 text-xs">Room {roomNum} &bull; {roomType?.typeName || 'Room'}</h4>
                        <p className="text-[11px] text-slate-400">Rate: ₱{Number(roomType?.pricePerNight || 3500).toLocaleString()} / night</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-[#1e2d52] text-slate-700 dark:text-blue-300 border border-transparent dark:border-[#27375e] self-start sm:self-auto">
                      {roomBookings.length} Active Stay(s) in View
                    </span>
                  </div>

                  {/* Booking Badges */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {roomBookings.map(b => (
                      <div
                        key={b.id || b.bookingId}
                        onClick={() => setSelectedDossierBooking(b)}
                        className="p-3 bg-white rounded-xl border border-slate-200 hover:border-blue-500 shadow-2xs hover:shadow-sm transition-all cursor-pointer group"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-black text-xs text-slate-900 group-hover:text-blue-600 transition-colors">
                            {b.guestName}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-blue-600">
                            #BK-{b.bookingId}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 space-y-0.5">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            <span>{b.checkInDate} &rarr; {b.checkOutDate} ({b.nights}N)</span>
                          </div>
                          <div className="flex items-center gap-1 text-[10px] text-slate-600 font-semibold">
                            <Clock className="w-3 h-3 text-emerald-600" />
                            <span>In: {b.actualCheckInFormatted || b.standardCheckInTime} | Out: {b.actualCheckOutFormatted || b.standardCheckOutTime}</span>
                          </div>
                          <div className="text-[10px] font-black text-emerald-700 pt-1">
                            Total: ₱{Number(b.totalAmount).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    ))}
                    {roomBookings.length === 0 && (
                      <div className="col-span-full p-2.5 text-center text-xs text-slate-400 font-medium">
                        No reservations for this room unit in the selected window.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────
          5. VIEW 3: RESERVATIONS TABULAR LIST
      ──────────────────────────────────────────────────────── */}
      {viewMode === 'list' && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm overflow-hidden animate-fade-in">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Reservations Master Roster</h2>
              <p className="text-xs text-slate-500">All guest bookings with room assignments and stay start & end times</p>
            </div>
            <span className="text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
              {searchedBookings.length} Total Bookings
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-black uppercase text-black tracking-wider">
                  <th className="pb-3 px-3 text-black font-black">Booking ID</th>
                  <th className="pb-3 px-3 text-black font-black">Guest Name (Who Booked)</th>
                  <th className="pb-3 px-3 text-black font-black">Assigned Room Unit</th>
                  <th className="pb-3 px-3 text-black font-black">Stay Dates & Duration</th>
                  <th className="pb-3 px-3 text-black font-black">Check-in / Check-out Times</th>
                  <th className="pb-3 px-3 text-right text-black font-black">Total Amount (₱)</th>
                  <th className="pb-3 px-3 text-center text-black font-black">Status</th>
                  <th className="pb-3 px-3 text-center text-black font-black">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {searchedBookings.map(b => (
                  <tr key={b.id || b.bookingId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-black">
                      #BK-{b.bookingId}
                    </td>
                    <td className="py-3 px-3 font-bold text-black">
                      <div className="text-black">{b.guestName}</div>
                      <div className="text-[11px] text-black font-normal">{b.guestEmail}</div>
                    </td>
                    <td className="py-3 px-3 text-black">
                      <span className="font-extrabold text-black">Room {b.roomNumber || '—'}</span>
                      <div className="text-[10px] text-black font-medium">{b.roomTypeName}</div>
                    </td>
                    <td className="py-3 px-3 text-black">
                      <span className="font-bold text-black">{b.checkInDate} &rarr; {b.checkOutDate}</span>
                      <div className="text-[10px] text-black font-medium">{b.nights} Night(s) Stay</div>
                    </td>
                    <td className="py-3 px-3 text-black">
                      <div className="text-[11px] text-black font-bold">Start: {b.actualCheckInFormatted || b.standardCheckInTime}</div>
                      <div className="text-[11px] text-black font-medium">End: {b.actualCheckOutFormatted || b.standardCheckOutTime}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-black">
                      ₱{Number(b.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-center text-black font-bold text-xs">
                      {b.status}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                        {(b.status === 'Confirmed' || b.status === 'Reserved') && onCheckIn && (
                          <button
                            type="button"
                            onClick={() => onCheckIn(b)}
                            className="h-[30px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shadow-xs"
                            title="Check in guest — confirms arrival and settles payment"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Check In</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedDossierBooking(b)}
                          className="h-[30px] px-2.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                          title="Inspect detailed reservation dossier"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDossierBooking(b);
                            setTimeout(() => {
                              handlePrintDossier(b);
                            }, 150);
                          }}
                          className="h-[30px] w-[30px] rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-blue-700 text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center shrink-0"
                          title="Print stay dossier in PDF"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────
          6. AGODA STAY DOSSIER MODAL: EXACT RESERVATION INSPECTOR
          "in calendar who booked that specific day date and time start and end and what room did he booked"
          Includes dedicated Print in PDF & Official Guest Voucher
      ──────────────────────────────────────────────────────── */}
      {selectedDossierBooking && createPortal(
        <div id="anacom-dossier-print-root">
          <style>{`
            @media print {
              @page {
                margin: 8mm 10mm;
                size: portrait;
              }
              * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
              }
              /* Hide all dashboard app elements outside this portal */
              #root, .no-print {
                display: none !important;
              }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                height: auto !important;
                min-height: auto !important;
                overflow: visible !important;
              }
              #anacom-dossier-print-root {
                display: block !important;
                position: static !important;
                width: 100% !important;
                height: auto !important;
                min-height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
              }
              .dossier-print-backdrop {
                position: static !important;
                display: block !important;
                padding: 0 !important;
                margin: 0 !important;
                background: transparent !important;
                backdrop-filter: none !important;
                overflow: visible !important;
                width: 100% !important;
                height: auto !important;
                min-height: auto !important;
                inset: auto !important;
                z-index: auto !important;
              }
              .dossier-print-card {
                position: static !important;
                display: block !important;
                box-shadow: none !important;
                border: 1px solid #cbd5e1 !important;
                border-radius: 16px !important;
                padding: 24px !important;
                margin: 0 !important;
                max-width: 100% !important;
                max-height: none !important;
                overflow: visible !important;
                width: 100% !important;
                height: auto !important;
              }
              .print-only-block {
                display: block !important;
              }
              .print-only-flex {
                display: flex !important;
              }
            }
            @media screen {
              .print-only-block, .print-only-flex {
                display: none !important;
              }
            }
          `}</style>

          <div
            className="dossier-print-backdrop fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in"
            onClick={() => setSelectedDossierBooking(null)}
          >
            <div
              className="dossier-print-card bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-100 relative my-auto max-h-[92vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Official Print-Only Header */}
              <div className="print-only-flex items-center justify-between pb-4 mb-4 border-b-2 border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 bg-[#1a2332] flex items-center justify-center shrink-0">
                    <img src="/logo.png" alt="AnaCom Logo" className="w-[125%] h-[125%] max-w-none object-cover" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900 tracking-tight">ANACOM HOSPITALITY MANAGEMENT SYSTEM</h2>
                    <p className="text-xs text-slate-600 font-semibold">
                      Official Guest Reservation & Stay Dossier &bull; {selectedDossierBooking.hotelName}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Booking Ref</div>
                  <div className="text-base font-black font-mono text-blue-700">#BK-{selectedDossierBooking.bookingId}</div>
                  <div className="text-[10px] text-slate-400">Printed: {new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                </div>
              </div>

              {/* Screen Modal Header */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                        AnaCom Verified Stay
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        selectedDossierBooking.status === 'Confirmed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                        selectedDossierBooking.status === 'CheckedIn' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                        'bg-slate-100 text-slate-700 border-slate-200'
                      }`}>
                        {selectedDossierBooking.status}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-slate-900 text-base mt-0.5">
                      Reservation Details & Stay Dossier
                    </h3>
                    <p className="text-xs text-slate-400">
                      Booking Reference: <span className="font-mono font-bold text-slate-700">#BK-{selectedDossierBooking.bookingId}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => setSelectedDossierBooking(null)}
                    className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Dossier Content */}
              <div className="py-5 space-y-4 text-xs">
                {/* Who Booked (Guest Info) */}
                <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-2">
                    Who Booked (Guest Information)
                  </span>
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900">
                        {selectedDossierBooking.guestName}
                      </h4>
                      <p className="text-slate-500 text-xs mt-0.5 flex items-center gap-1.5">
                        <span>{selectedDossierBooking.guestEmail}</span>
                        <span>&bull;</span>
                        <span>{selectedDossierBooking.guestPhone}</span>
                      </p>
                      <p className="text-slate-400 text-[11px] mt-1">
                        Party: <strong className="text-slate-700">{selectedDossierBooking.adults} Adult(s)</strong>
                        {selectedDossierBooking.children > 0 ? `, ${selectedDossierBooking.children} Child(ren)` : ''}
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 font-black text-sm flex items-center justify-center shrink-0">
                      {selectedDossierBooking.guestName.charAt(0)}
                    </div>
                  </div>
                </div>

                {/* What Room Did He Book */}
                <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100/80">
                  <span className="text-[10px] font-black uppercase text-blue-700 block mb-2">
                    What Room Did He Book (Room Assignment)
                  </span>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-black text-slate-900">
                          Room {selectedDossierBooking.roomNumber || 'Assigned on Arrival'}
                        </span>
                        {selectedDossierBooking.floorNumber && (
                          <span className="px-2 py-0.5 rounded bg-white text-slate-700 text-[10px] font-bold border border-blue-200">
                            Floor {selectedDossierBooking.floorNumber}
                          </span>
                        )}
                      </div>
                      <p className="text-blue-900 font-bold text-xs mt-1">
                        {selectedDossierBooking.roomTypeName}
                      </p>
                      <p className="text-slate-500 text-[11px] mt-0.5">
                        Property: <strong>{selectedDossierBooking.hotelName}</strong>
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Nightly Rate</span>
                      <span className="text-sm font-black text-emerald-700 font-mono">
                        ₱{Number(selectedDossierBooking.pricePerNight).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 block">/ night</span>
                    </div>
                  </div>
                </div>

                {/* Specific Day Date & Time (Start and End) */}
                <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-2.5">
                    Specific Day Date & Time (Start & End)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Start (Check-in) */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                      <span className="text-[10px] font-bold uppercase text-emerald-700 block">
                        Check-In Date & Start Time
                      </span>
                      <p className="text-sm font-black text-slate-900">
                        {selectedDossierBooking.checkInDate}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold pt-0.5">
                        <Clock className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Standard Start: <strong>{selectedDossierBooking.standardCheckInTime}</strong></span>
                      </div>
                      {selectedDossierBooking.actualCheckInFormatted && (
                        <p className="text-[10px] text-blue-700 font-bold">
                          Actual Check-in: {selectedDossierBooking.actualCheckInFormatted}
                        </p>
                      )}
                    </div>

                    {/* End (Check-out) */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                      <span className="text-[10px] font-bold uppercase text-rose-700 block">
                        Check-Out Date & End Time
                      </span>
                      <p className="text-sm font-black text-slate-900">
                        {selectedDossierBooking.checkOutDate}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold pt-0.5">
                        <Clock className="w-3.5 h-3.5 text-rose-600" />
                        <span>Standard End: <strong>{selectedDossierBooking.standardCheckOutTime}</strong></span>
                      </div>
                      {selectedDossierBooking.actualCheckOutFormatted && (
                        <p className="text-[10px] text-slate-500 font-bold">
                          Actual Check-out: {selectedDossierBooking.actualCheckOutFormatted}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                    <span>Total Duration: <strong>{selectedDossierBooking.nights} Night(s) Stay</strong></span>
                    <span className="text-emerald-700 font-bold">Guaranteed Reservation</span>
                  </div>
                </div>

                {/* Financials & Philippine Peso Pricing */}
                <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-2">
                  <span className="text-[10px] font-black uppercase text-slate-400 block">
                    Financial Breakdown (Philippine Peso ₱)
                  </span>
                  <div className="flex justify-between text-slate-600 text-xs">
                    <span>Room Charge ({selectedDossierBooking.nights} Nights &times; ₱{Number(selectedDossierBooking.pricePerNight).toLocaleString()})</span>
                    <span className="font-mono font-bold text-slate-800">
                      ₱{Number(selectedDossierBooking.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 text-xs">
                    <span>Payment Method</span>
                    <span className="font-bold text-slate-800">{selectedDossierBooking.paymentMethod}</span>
                  </div>
                  <div className="flex justify-between text-slate-600 text-xs">
                    <span>Payment Status</span>
                    <span className={`font-bold ${
                      (selectedDossierBooking.paymentStatus === 'Pending' && selectedDossierBooking.status !== 'CheckedIn' && selectedDossierBooking.status !== 'Completed')
                        ? 'text-amber-600'
                        : 'text-emerald-700'
                    }`}>
                      {(selectedDossierBooking.status === 'CheckedIn' || selectedDossierBooking.status === 'Completed' || selectedDossierBooking.paymentStatus === 'Completed' || selectedDossierBooking.paymentStatus === 'Settled')
                        ? 'Settled'
                        : (selectedDossierBooking.paymentStatus || 'Pending')}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                    <span className="font-black text-slate-900 text-xs">Total Booking Amount</span>
                    <span className="font-mono text-lg font-black text-blue-600">
                      ₱{Number(selectedDossierBooking.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* Official Print-Only Signatures & Acknowledgment */}
                <div className="print-only-block pt-6 mt-4 border-t border-slate-200">
                  <div className="grid grid-cols-2 gap-8 text-xs text-slate-700">
                    <div>
                      <div className="h-12 border-b border-dashed border-slate-400"></div>
                      <p className="mt-1 font-bold text-slate-800">Authorized Front Desk Officer</p>
                      <p className="text-[10px] text-slate-400">Signature over printed name &bull; {selectedDossierBooking.hotelName}</p>
                    </div>
                    <div>
                      <div className="h-12 border-b border-dashed border-slate-400"></div>
                      <p className="mt-1 font-bold text-slate-800">Guest Acknowledgment: {selectedDossierBooking.guestName}</p>
                      <p className="text-[10px] text-slate-400">Guest signature upon check-in / check-out</p>
                    </div>
                  </div>
                  <p className="text-[9px] text-slate-400 text-center mt-5">
                    AnaCom PMS Official Record &bull; This electronic stay dossier serves as official proof of reservation and room occupancy verification.
                  </p>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100 no-print">
                <button
                  type="button"
                  onClick={() => setShowVoucherModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  title="Open Official Guest Check-in Voucher"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>Guest Voucher</span>
                </button>

                <div className="flex items-center gap-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handlePrintDossier()}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md shadow-blue-500/20 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print in PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedDossierBooking(null)}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Close Dossier
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Official Guest Check-In Voucher Modal */}
      {showVoucherModal && selectedDossierBooking && (
        <BookingVoucherModal
          booking={selectedDossierBooking}
          hotel={activeHotels.find(h => String(h.id) === String(selectedDossierBooking.hotelId) || h.hotelName === selectedDossierBooking.hotelName) || activeHotels[0] || { hotelName: selectedDossierBooking.hotelName }}
          user={{
            fullName: selectedDossierBooking.guestName,
            email: selectedDossierBooking.guestEmail,
            phone: selectedDossierBooking.guestPhone
          }}
          onClose={() => setShowVoucherModal(false)}
          showPrint={false}
        />
      )}
    </div>
  );
}

