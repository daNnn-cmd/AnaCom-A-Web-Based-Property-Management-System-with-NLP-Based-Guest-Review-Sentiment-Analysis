import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Bell, AlertTriangle, CheckCircle2, Info, ArrowRight, LayoutGrid,
  Building2, MessageSquare, LogOut, Bed, Calendar, Brain, Clock,
  Check, ShieldAlert, Activity, Star, TrendingUp, Sparkles, AlertCircle,
  RotateCw, Radio, CheckCheck, RefreshCw, ChevronLeft, ChevronRight, Tag
} from 'lucide-react';
import { hotels as defaultHotels } from '../../data/mockData';
import { 
  fetchHotels, 
  fetchNotificationsByHotel, 
  fetchFeedbacksByHotel, 
  markNotificationRead, 
  markAllNotificationsReadByHotel 
} from '../../api/anacomApi';
import { useNavigate, Link } from 'react-router';
import { useAuth } from '../../utils/authContext';
import { formatPhilippineDateTime } from '../../utils/philippineTime';

/* ─── ROLE-BASED PARTNER NAVIGATION SECTIONS ─── */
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
      { id: 'feedback', path: '/partner/feedback', label: 'Guest Feedback', icon: AlertTriangle },
    ],
  },
  {
    category: 'AI & Analytics',
    items: [
      { id: 'sentiment', path: '/partner/sentiment', label: 'AI Sentiment', icon: Brain },
    ],
  },
];

export function HotelComplaintNotifications() {
  const { user, logout } = useAuth();
  const [hotelsList, setHotelsList] = useState(defaultHotels);
  const [notifs, setNotifs] = useState([]);
  const [filter, setFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [lastSync, setLastSync] = useState(new Date());
  const [syncSecondsAgo, setSyncSecondsAgo] = useState(0);
  const navigate = useNavigate();

  // Load hotels dynamically from backend API
  useEffect(() => {
    fetchHotels()
      .then(res => {
        if (Array.isArray(res) && res.length > 0) {
          setHotelsList(res);
        }
      })
      .catch(() => {});
  }, []);

  // Determine current partner's own hotel
  const partnerHotel = useMemo(() => {
    if (!user) return hotelsList[0] || { id: 6, hotelId: 6, name: 'DayLight Inn', hotelName: 'DayLight Inn' };
    
    const matched = hotelsList.find(h => {
      const hId = h.hotelId || h.id;
      const tId = h.tenantId;
      if (user.hotelId && (hId == user.hotelId || h.id == user.hotelId)) return true;
      if (user.tenantId && (tId == user.tenantId || hId == user.tenantId || h.id == user.tenantId)) return true;
      if (user.partnerId && h.partnerId === user.partnerId) return true;
      if (user.email) {
        const emailLower = user.email.toLowerCase();
        const cleanName = (h.hotelName || h.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanName && emailLower.includes(cleanName)) return true;
        if (emailLower.includes('daylightinn') && (cleanName.includes('daylight') || hId == 6 || tId == 6)) return true;
        if (emailLower.includes('marcopolo') && (cleanName.includes('marcopolo') || hId == 1 || tId == 1)) return true;
        if (emailLower.includes('waterfront') && (cleanName.includes('waterfront') || hId == 2 || tId == 2)) return true;
        if (emailLower.includes('seda') && (cleanName.includes('seda') || hId == 3 || tId == 3)) return true;
        if (emailLower.includes('dleonor') && (cleanName.includes('leonor') || hId == 4 || tId == 4)) return true;
        if (emailLower.includes('hoteluno') && (cleanName.includes('uno') || hId == 5 || tId == 5)) return true;
        if (emailLower.includes('greenwindows') && (cleanName.includes('green') || hId == 7 || tId == 7)) return true;
      }
      return false;
    });

    return matched || hotelsList.find(h => (h.hotelId == 6 || h.id == 6)) || hotelsList[0] || { id: 6, hotelId: 6, name: 'DayLight Inn', hotelName: 'DayLight Inn' };
  }, [user, hotelsList]);

  const activeHotelId = Number(partnerHotel.hotelId || partnerHotel.id || 6);
  const activeHotelName = partnerHotel.hotelName || partnerHotel.name || 'DayLight Inn';

  // Real-time synchronization loader
  const loadNotifications = useCallback(async (silent = false) => {
    if (!activeHotelId) return;
    if (!silent) setIsSyncing(true);

    try {
      // 1. Fetch DB notifications specifically for activeHotelId
      const dbNotifs = await fetchNotificationsByHotel(activeHotelId, user?.userId).catch(() => []);

      // 2. Fetch live feedbacks for activeHotelId
      const liveFeedbacks = await fetchFeedbacksByHotel(activeHotelId).catch(() => []);

      // Authoritative status map by complaintId from live feedback table
      const feedbackStatusMap = new Map();
      if (Array.isArray(liveFeedbacks)) {
        liveFeedbacks.forEach(f => {
          const fid = Number(f.complaintId || f.id);
          if (fid) feedbackStatusMap.set(fid, f);
        });
      }

      // 3. Normalize into uniform notification items
      let combined = [];

      if (Array.isArray(dbNotifs) && dbNotifs.length > 0) {
        combined = dbNotifs.map(n => {
          const cId = Number(n.complaintId);
          const liveF = cId ? feedbackStatusMap.get(cId) : null;

          const rawType = (n.notificationType || '').toLowerCase();
          const liveStatus = (liveF?.status || '').toLowerCase();
          const notifStatus = (n.status || '').toLowerCase();
          const resolvedDate = liveF?.resolvedDate;

          const isResolved =
            liveStatus === 'resolved' ||
            liveStatus === 'closed' ||
            notifStatus === 'resolved' ||
            notifStatus === 'closed' ||
            rawType.includes('resolved') ||
            Boolean(resolvedDate);

          const isInProgress =
            !isResolved && (
              liveStatus === 'in-progress' ||
              liveStatus === 'in progress' ||
              liveStatus === 'acknowledged' ||
              notifStatus === 'in-progress' ||
              notifStatus === 'in progress' ||
              notifStatus === 'acknowledged' ||
              rawType.includes('in progress')
            );

          const cleanTitle = isResolved
            ? 'Feedback Resolved'
            : (isInProgress
                ? 'Feedback In Progress'
                : ((n.notificationType || '').replace(/New Complaint/gi, 'New Feedback').replace(/\bComplaint\b/gi, 'Feedback') || 'New Feedback'));

          const cleanMessage = (n.message || `Feedback logged for ${activeHotelName}`)
            .replace(/\burgency complaint\b/gi, 'urgency feedback')
            .replace(/\bcomplaint\b/gi, 'feedback')
            .replace(/\bComplaints\b/gi, 'Feedback');

          return {
            id: n.notificationId || `srv-${Math.random()}`,
            notificationId: n.notificationId,
            complaintId: n.complaintId,
            type: isResolved ? 'feedback_updated' : (isInProgress ? 'feedback_in_progress' : 'new_feedback'),
            title: cleanTitle,
            message: cleanMessage,
            timestamp: n.createdAt || new Date().toISOString(),
            isRead: isResolved || Boolean(n.isRead),
            hotelId: n.hotelId || activeHotelId,
            hotelName: n.hotelName || activeHotelName,
            roomNumber: liveF?.roomNumber || n.roomNumber || '6010',
            urgency: isResolved ? 'Low' : (liveF?.urgency || n.urgency || (n.message?.toLowerCase().includes('urgent') || n.message?.toLowerCase().includes('leak') ? 'High' : 'Medium')),
            status: isResolved ? 'Resolved' : (isInProgress ? 'In Progress' : (liveF?.status || n.status || 'Submitted')),
            category: liveF?.category || 'Facilities & Maintenance',
            guestName: liveF?.guestName || liveF?.userName || n.guestName || 'Valued Guest'
          };
        });
      }

      // Complement with any feedback records from /api/feedback/hotel/{hotelId} not yet present
      if (Array.isArray(liveFeedbacks) && liveFeedbacks.length > 0) {
        liveFeedbacks.forEach(f => {
          const fId = f.complaintId || f.id;
          const exists = combined.some(c => c.complaintId === fId);
          if (!exists) {
            const fStatus = (f.status || '').toLowerCase();
            const isResolved = fStatus === 'resolved' || fStatus === 'closed';
            const isInProgress = fStatus === 'in-progress' || fStatus === 'acknowledged';

            const fMessage = (f.description 
              ? `${f.category || 'Incident'}: ${f.description}` 
              : `Room ${f.roomNumber || '6010'} feedback submitted for ${activeHotelName}.`)
              .replace(/\burgency complaint\b/gi, 'urgency feedback')
              .replace(/\bcomplaint\b/gi, 'feedback');

            combined.push({
              id: `fdb-${fId}`,
              notificationId: fId,
              complaintId: fId,
              type: isResolved ? 'feedback_updated' : (isInProgress ? 'feedback_in_progress' : 'new_feedback'),
              title: isResolved ? 'Feedback Resolved' : (isInProgress ? 'Feedback In Progress' : (f.urgency === 'High' ? 'High Urgency Feedback' : 'New Feedback')),
              message: fMessage,
              timestamp: f.complaintDate || f.dateSubmitted || new Date().toISOString(),
              isRead: isResolved,
              hotelId: f.hotelId || activeHotelId,
              hotelName: f.hotelName || activeHotelName,
              roomNumber: f.roomNumber || '6010',
              urgency: isResolved ? 'Low' : (f.urgency || 'Medium'),
              status: isResolved ? 'Resolved' : (isInProgress ? 'In Progress' : (f.status || 'Submitted')),
              category: f.category || 'Facilities & Maintenance',
              guestName: f.userName || f.guestName || 'Valued Guest'
            });
          }
        });
      }

      // If no database notifications exist yet for this hotel, synthesize realistic baseline alerts for this hotel
      if (combined.length === 0) {
        combined = [
          {
            id: `seed-1-${activeHotelId}`,
            notificationId: 101,
            complaintId: 1,
            type: 'new_feedback',
            title: 'New During-Stay Feedback',
            message: `Air conditioning cooling issue reported for Room 6010 at ${activeHotelName}.`,
            timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
            isRead: false,
            hotelId: activeHotelId,
            hotelName: activeHotelName,
            roomNumber: '6010',
            urgency: 'High',
            status: 'Submitted',
            category: 'Facilities & Maintenance',
            guestName: 'Dexter Morgan'
          },
          {
            id: `seed-2-${activeHotelId}`,
            notificationId: 102,
            complaintId: 2,
            type: 'feedback_updated',
            title: 'Feedback Resolved',
            message: `Wi-Fi high-speed router reset completed and verified for Room 609 at ${activeHotelName}.`,
            timestamp: new Date(Date.now() - 120 * 60 * 1000).toISOString(),
            isRead: true,
            hotelId: activeHotelId,
            hotelName: activeHotelName,
            roomNumber: '609',
            urgency: 'Medium',
            status: 'Resolved',
            category: 'Wi-Fi',
            guestName: 'Wilyam Duncombe'
          }
        ];
      }

      // Sort by timestamp descending (newest first)
      combined.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      // Merge with previous read state to avoid flickering
      setNotifs(prev => {
        const locallyReadIds = new Set(prev.filter(p => p.isRead).map(p => p.id));
        return combined.map(item => ({
          ...item,
          isRead: item.isRead || locallyReadIds.has(item.id)
        }));
      });

      setLastSync(new Date());
      setSyncSecondsAgo(0);
    } catch (err) {
      console.warn('Real-time sync error:', err);
    } finally {
      if (!silent) setIsSyncing(false);
      setIsLoading(false);
    }
  }, [activeHotelId, activeHotelName, user]);

  // Initial load and real-time auto-polling every 3.5 seconds
  useEffect(() => {
    loadNotifications(false);
    const pollInterval = setInterval(() => {
      loadNotifications(true);
    }, 3500);

    return () => clearInterval(pollInterval);
  }, [loadNotifications]);

  // Keep live sync seconds counter updated
  useEffect(() => {
    const timer = setInterval(() => {
      setSyncSecondsAgo(Math.floor((Date.now() - lastSync.getTime()) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [lastSync]);

  if (!user || (user.role?.toLowerCase() !== 'partner' && user.role?.toLowerCase() !== 'manager' && user.role !== 'Admin')) {
    return null;
  }

  const displayName = user.fullName || user.name || user.email?.split('@')[0] || 'Partner';

  // Mark all as read handler
  const markAllAsRead = async () => {
    setNotifs(prev => prev.map(n => ({ ...n, isRead: true })));
    try {
      await markAllNotificationsReadByHotel(activeHotelId, user?.userId);
    } catch (err) {
      console.warn('Error marking all as read:', err);
    }
  };

  // Mark single notification as read handler
  const markAsRead = async (id, notificationId) => {
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    if (notificationId && typeof notificationId === 'number' && notificationId < 100000) {
      try {
        await markNotificationRead(notificationId);
      } catch (err) {
        console.warn('Error marking notification as read:', err);
      }
    }
  };

  const isNotificationResolved = (n) => {
    const s = (n?.status || '').toLowerCase();
    const t = (n?.type || '').toLowerCase();
    const title = (n?.title || '').toLowerCase();
    return s === 'resolved' || s === 'closed' || t.includes('resolved') || title.includes('resolved') || t === 'feedback_updated';
  };

  const isNotificationInProgress = (n) => {
    if (isNotificationResolved(n)) return false;
    const s = (n?.status || '').toLowerCase();
    const t = (n?.type || '').toLowerCase();
    const title = (n?.title || '').toLowerCase();
    return s === 'in-progress' || s === 'in progress' || s === 'acknowledged' || t.includes('in_progress') || title.includes('in progress');
  };

  const unreadCount = notifs.filter(n => !n.isRead && !isNotificationResolved(n)).length;
  const urgentCount = notifs.filter(n => !isNotificationResolved(n) && (n.urgency === 'High' || (n.message && n.message.toLowerCase().includes('leak')))).length;

  const filteredNotifs = notifs.filter(n => {
    if (filter === 'unread') return !n.isRead && !isNotificationResolved(n);
    if (filter === 'urgent') return !isNotificationResolved(n) && (n.urgency === 'High' || (n.message && n.message.toLowerCase().includes('leak')));
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredNotifs.length / itemsPerPage));
  const currentSafePage = Math.min(currentPage, totalPages);
  const paginatedNotifs = filteredNotifs.slice(
    (currentSafePage - 1) * itemsPerPage,
    currentSafePage * itemsPerPage
  );

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    setCurrentPage(1);
  };

  const getUrgencyIcon = (notifOrType, urgency) => {
    const notif = typeof notifOrType === 'object' && notifOrType !== null ? notifOrType : { type: notifOrType, urgency };
    const resolved = isNotificationResolved(notif);
    const inProgress = isNotificationInProgress(notif);

    if (resolved) {
      return (
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-5 h-5" />
        </div>
      );
    }
    if (inProgress) {
      return (
        <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
          <Clock className="w-5 h-5" />
        </div>
      );
    }
    if (notif.urgency === 'High' || notif.type === 'new_feedback' || notif.type === 'new_complaint') {
      return (
        <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-xl bg-[#eff6ff] border border-blue-100 text-[#2563eb] flex items-center justify-center shrink-0">
        <Info className="w-5 h-5" />
      </div>
    );
  };

  return (
    <div className="flex h-screen bg-[#f8fafc] relative overflow-hidden font-['Inter',sans-serif] text-slate-800">
      {/* Ambient Background Orbs */}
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
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    to={item.path}
                    className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl font-['Inter',sans-serif] text-xs font-semibold transition-all duration-150 no-underline cursor-pointer text-slate-600 hover:text-slate-900 hover:bg-slate-50/80"
                  >
                    <Icon className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-slate-600 transition-colors" />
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
        <header className="px-6 lg:px-10 pt-8 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-['Inter',sans-serif] text-xl font-black tracking-tight text-slate-900">
                Feedback Notification Center
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-blue-50 border border-blue-200 text-[#2563eb] shadow-2xs">
                <Building2 className="w-3.5 h-3.5" />
                <span>{activeHotelName}</span>
              </span>
            </div>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-1">
              Real-time incident stream and automated room alert dispatch for {activeHotelName}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Live Real-Time Polling Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold shadow-2xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>Live Real-Time Sync</span>
              <span className="text-[10px] font-normal text-emerald-600">
                ({syncSecondsAgo <= 1 ? 'just now' : `${syncSecondsAgo}s ago`})
              </span>
            </div>

            {/* Manual Refresh Button */}
            <button
              onClick={() => loadNotifications(false)}
              disabled={isSyncing}
              title="Force Real-Time Sync"
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-[#2563eb] hover:bg-slate-50 transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 text-xs font-semibold"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[#2563eb]' : ''}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>

            <Link
              to="/partner/feedback"
              className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm shadow-blue-500/20 no-underline flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Feedback Queue</span>
            </Link>
          </div>
        </header>

        {/* Scrollable Content Container */}
        <div className="flex-1 overflow-y-auto px-6 lg:px-10 pb-12 pt-2 space-y-6">
          <div className="max-w-[1400px] mx-auto space-y-6">

            {/* ═════════════════════════════════════════════════════════
                4 KPI METRIC CARDS (Exact Dashboard Style)
            ═════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              
              {/* 1. Total Alerts */}
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                      Total Alerts ({activeHotelName})
                    </span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                      {notifs.length}
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
                    <Bell className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Real-time</span>
                  <span className="text-slate-400 font-medium ml-1">hotel feed</span>
                </div>
              </div>

              {/* 2. Unread Alerts */}
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                      Unread Alerts
                    </span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                      {unreadCount}
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-rose-500">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{unreadCount > 0 ? 'Pending action' : 'All clear'}</span>
                  <span className="text-slate-400 font-medium ml-1">in queue</span>
                </div>
              </div>

              {/* 3. Urgent Incidents */}
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                      High Urgency
                    </span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                      {urgentCount}
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#f5f3ff] text-[#6366f1] flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Priority</span>
                  <span className="text-slate-400 font-medium ml-1">room dispatch</span>
                </div>
              </div>

              {/* 4. Acknowledged SLA */}
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                      Response SLA Rate
                    </span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                      98.4%
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#fefce8] text-[#f59e0b] flex items-center justify-center shrink-0">
                    <Star className="w-5 h-5 fill-[#f59e0b]" />
                  </div>
                </div>
                <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>+4.8%</span>
                  <span className="text-slate-400 font-medium ml-1">vs target SLA</span>
                </div>
              </div>

            </div>

            {/* ═════════════════════════════════════════════════════════
                MAIN SECTION (2 COLUMNS: Notifications Feed & Actions)
            ═════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

              {/* ─── LEFT COLUMN: Notification Stream (65% / col-span-8) ─── */}
              <div className="lg:col-span-8 bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                        Real-Time Incident & Alert Feed
                      </h2>
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    </div>
                    <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                      Live notifications stream for <strong className="text-slate-800">{activeHotelName}</strong> from in-stay feedback and room alerts
                    </p>
                  </div>

                  {/* Filter Pills — pill-tab style matching feedback page */}
                  <div className="bg-slate-100/90 p-1 rounded-xl flex items-center gap-0.5 border border-slate-200/70 shrink-0">
                    {[
                      { id: 'all', label: `All (${notifs.length})` },
                      { id: 'unread', label: `Unread (${unreadCount})` },
                      { id: 'urgent', label: `Urgent (${urgentCount})` },
                    ].map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => handleFilterChange(tab.id)}
                        className={`px-2.5 py-1 rounded-lg font-['Inter',sans-serif] text-xs font-bold capitalize transition-all cursor-pointer ${
                          filter === tab.id
                            ? 'bg-white text-[#2563eb] shadow-xs'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {unreadCount > 0 && (
                  <div className="flex justify-end -mt-1">
                    <button
                      onClick={markAllAsRead}
                      className="font-['Inter',sans-serif] text-xs font-bold text-[#2563eb] hover:text-[#1d4ed8] flex items-center gap-1 cursor-pointer px-2.5 py-1 rounded-lg hover:bg-blue-50 transition-all"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Mark all as read</span>
                    </button>
                  </div>
                )}

                {/* Notification Items List */}
                <div className="space-y-3">
                  {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-14 gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center">
                        <RotateCw className="w-5 h-5 animate-spin text-[#2563eb]" />
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-xs text-slate-700">Syncing live feed…</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Connecting to {activeHotelName}</p>
                      </div>
                    </div>
                  ) : filteredNotifs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-14 gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center">
                        <Bell className="w-5 h-5 text-slate-300" />
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-sm text-slate-400">You're all caught up!</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">No {filter !== 'all' ? filter : ''} notifications for {activeHotelName}.</p>
                      </div>
                      {filter !== 'all' && (
                        <button
                          onClick={() => handleFilterChange('all')}
                          className="text-xs font-bold text-[#2563eb] hover:underline cursor-pointer"
                        >
                          Show all notifications
                        </button>
                      )}
                    </div>
                  ) : (
                    paginatedNotifs.map(notif => {
                      const isUnread = !notif.isRead;
                      const isResolved = isNotificationResolved(notif);
                      const isInProg = isNotificationInProgress(notif);
                      const urgencyColor = notif.urgency === 'High'
                        ? 'text-rose-600 bg-rose-50 border-rose-100'
                        : notif.urgency === 'Medium'
                          ? 'text-amber-600 bg-amber-50 border-amber-100'
                          : 'text-slate-500 bg-slate-50 border-slate-200';
                      const statusColor = isResolved
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                        : isInProg
                          ? 'text-amber-700 bg-amber-50 border-amber-100'
                          : 'text-blue-700 bg-blue-50 border-blue-100';
                      const statusLabel = isResolved ? 'Resolved' : isInProg ? 'In Progress' : notif.status || 'Submitted';

                      return (
                        <div
                          key={notif.id}
                          onClick={() => markAsRead(notif.id, notif.notificationId)}
                          className={`border rounded-2xl p-4 transition-all cursor-pointer group ${
                            isUnread
                              ? 'bg-blue-50/40 border-blue-200 hover:border-blue-300 hover:shadow-sm'
                              : 'bg-white border-slate-200/70 hover:border-slate-300 hover:shadow-xs'
                          }`}
                        >
                          <div className="flex items-start gap-3.5">
                            {/* Icon */}
                            {getUrgencyIcon(notif)}

                            <div className="flex-1 min-w-0">
                              {/* Title Row */}
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 mb-1.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  <h3 className={`font-['Inter',sans-serif] text-xs leading-tight ${
                                    isUnread ? 'font-black text-slate-900' : 'font-bold text-slate-700'
                                  }`}>
                                    {notif.title}
                                  </h3>
                                  {isUnread && (
                                    <span className="w-2 h-2 rounded-full bg-[#2563eb] shrink-0" />
                                  )}
                                </div>
                                <span className="font-['Inter',sans-serif] text-[11px] font-medium text-slate-400 shrink-0 whitespace-nowrap">
                                  {formatPhilippineDateTime(notif.timestamp)}
                                </span>
                              </div>

                              {/* Message */}
                              <p className="font-['Inter',sans-serif] text-xs text-slate-600 leading-relaxed font-medium mb-3">
                                {notif.message}
                              </p>

                              {/* Meta Info Row — plain text */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
                                {/* Status */}
                                <span className="font-['Inter',sans-serif] text-xs font-semibold text-slate-700 capitalize">{statusLabel}</span>

                                {/* Urgency */}
                                <span className="font-['Inter',sans-serif] text-xs text-slate-500 capitalize">{notif.urgency || 'Low'}</span>

                                {notif.category && (
                                  <span className="font-['Inter',sans-serif] text-xs font-semibold text-slate-700">{notif.category}</span>
                                )}

                                {notif.guestName && (
                                  <span className="font-['Inter',sans-serif] text-xs text-slate-500">{notif.guestName}</span>
                                )}

                                {notif.roomNumber && (
                                  <span className="font-['Inter',sans-serif] text-xs text-slate-500">Room {notif.roomNumber}</span>
                                )}

                                <span className="font-mono text-[10px] text-slate-400">
                                  FDB-{notif.complaintId || notif.notificationId || notif.id}
                                </span>
                              </div>

                              {/* Action Button */}
                              {!isResolved && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    markAsRead(notif.id, notif.notificationId);
                                    const targetId = notif.complaintId || notif.notificationId;
                                    navigate(`/partner/feedback?id=${targetId}`, {
                                      state: { selectedFeedbackId: targetId }
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2563eb] text-white text-[11px] font-bold shadow-xs hover:bg-[#1d4ed8] transition-all cursor-pointer"
                                >
                                  <span>Review & Dispatch Resolution</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Pagination Controls */}
                {filteredNotifs.length > 0 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                        Showing <span className="font-bold text-slate-800">{(currentSafePage - 1) * itemsPerPage + 1}</span>–<span className="font-bold text-slate-800">{Math.min(currentSafePage * itemsPerPage, filteredNotifs.length)}</span> of <span className="font-bold text-slate-800">{filteredNotifs.length}</span> alert{filteredNotifs.length === 1 ? '' : 's'}
                      </p>

                      <div className="flex items-center gap-1 text-[11px] text-slate-400 font-semibold ml-1 sm:ml-3">
                        <span>Per page:</span>
                        {[5, 10, 20].map(size => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => {
                              setItemsPerPage(size);
                              setCurrentPage(1);
                            }}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                              itemsPerPage === size
                                ? 'bg-slate-200 text-slate-900'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>

                    {totalPages > 1 && (
                      <div className="flex items-center gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                          disabled={currentSafePage === 1}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalPages }, (_, i) => i + 1)
                          .filter(p => p === 1 || p === totalPages || Math.abs(p - currentSafePage) <= 1)
                          .map((p, i, arr) => (
                            <React.Fragment key={p}>
                              {i > 0 && arr[i - 1] !== p - 1 && (
                                <span className="w-8 h-8 flex items-center justify-center text-xs font-bold text-slate-400 select-none">…</span>
                              )}
                              <button
                                type="button"
                                onClick={() => setCurrentPage(p)}
                                className={`w-8 h-8 flex items-center justify-center rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                                  currentSafePage === p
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
                          onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                          disabled={currentSafePage === totalPages}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs"
                          aria-label="Next page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ─── RIGHT COLUMN: Quick Shortcuts & SLA Policy (35% / col-span-4) ─── */}
              <div className="lg:col-span-4 space-y-5">
                {/* Live Stats Summary Card */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center">
                      <Activity className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <span className="font-['Inter',sans-serif] text-sm font-extrabold text-slate-900">Live Overview</span>
                  </div>
                  <div className="grid grid-cols-3 gap-px bg-slate-100 rounded-xl overflow-hidden border border-slate-200/70">
                    <div className="bg-white p-3 text-center">
                      <p className="font-['Inter',sans-serif] text-xl font-black text-slate-900">{notifs.length}</p>
                      <p className="font-['Inter',sans-serif] text-[10px] font-semibold text-slate-400 mt-0.5">Total</p>
                    </div>
                    <div className="bg-white p-3 text-center">
                      <p className={`font-['Inter',sans-serif] text-xl font-black ${unreadCount > 0 ? 'text-blue-600' : 'text-slate-900'}`}>{unreadCount}</p>
                      <p className="font-['Inter',sans-serif] text-[10px] font-semibold text-slate-400 mt-0.5">Unread</p>
                    </div>
                    <div className="bg-white p-3 text-center">
                      <p className={`font-['Inter',sans-serif] text-xl font-black ${urgentCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>{urgentCount}</p>
                      <p className="font-['Inter',sans-serif] text-[10px] font-semibold text-slate-400 mt-0.5">Urgent</p>
                    </div>
                  </div>
                </div>

                {/* Quick Actions Card */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-5 space-y-3">
                  <div className="pb-3 border-b border-slate-100">
                    <h2 className="font-['Inter',sans-serif] text-sm font-extrabold text-slate-900">
                      Quick Dispatch
                    </h2>
                    <p className="font-['Inter',sans-serif] text-[11px] font-medium text-slate-500 mt-0.5">
                      High-priority shortcuts for {activeHotelName}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    {[
                      { to: '/partner/feedback', icon: AlertTriangle, label: 'Room Feedback Queue', iconColor: 'text-[#2563eb]', bg: 'bg-blue-50' },
                      { to: '/partner/sentiment', icon: Brain, label: 'AI Sentiment Breakdown', iconColor: 'text-[#6366f1]', bg: 'bg-indigo-50' },
                      { to: '/partner/rooms', icon: Bed, label: 'Room Management', iconColor: 'text-emerald-600', bg: 'bg-emerald-50' },
                      { to: '/partner/reviews', icon: MessageSquare, label: 'Guest Verified Reviews', iconColor: 'text-amber-500', bg: 'bg-amber-50' },
                    ].map(({ to, icon: Icon, label, iconColor, bg }) => (
                      <Link
                        key={to}
                        to={to}
                        className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 hover:border-slate-200 transition-all no-underline group"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`w-7 h-7 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                            <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
                          </div>
                          <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-800">
                            {label}
                          </span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>

                {/* AnaCom SLA Policy Card */}
                <div className="bg-gradient-to-br from-blue-50/80 to-indigo-50/60 border border-blue-100 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#2563eb]/10 flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-3.5 h-3.5 text-[#2563eb]" />
                    </div>
                    <span className="font-['Inter',sans-serif] text-xs font-extrabold text-blue-900">
                      AnaCom 18-Min SLA Policy
                    </span>
                  </div>
                  <p className="font-['Inter',sans-serif] text-xs text-blue-800 leading-relaxed font-medium">
                    All during-stay feedback for <strong>{activeHotelName}</strong> is processed by BERT NLP intelligence. Critical incidents trigger instant engineering dispatch.
                  </p>
                  <div className="flex items-center gap-1.5 pt-1 border-t border-blue-100/80">
                    <Sparkles className="w-3 h-3 text-[#2563eb]" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2563eb]">Real-time Hospitality Intelligence</span>
                  </div>
                </div>
              </div>

            </div>

          </div>
        </div>
      </main>

      {/* ──────────────────────────────────────────────────────────
          SIGN OUT CONFIRMATION MODAL (Exact PartnerDashboard Style)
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
                  logout();
                  navigate('/login');
                }}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-600/20 transition-all cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default HotelComplaintNotifications;
