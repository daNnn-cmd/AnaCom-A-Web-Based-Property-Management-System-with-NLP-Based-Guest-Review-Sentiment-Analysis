import React, { useState, useEffect } from 'react';
import {
  Search, AlertCircle, MessageSquare, Send, LayoutGrid, Building2,
  LogOut, Bell, AlertTriangle, Bed, Calendar, Brain, CheckCircle2,
  Clock, TrendingUp, Activity, Star, ChevronLeft, ChevronRight, ShieldAlert, Sparkles, RefreshCw,
  Tag, X
} from 'lucide-react';
import { complaints as initialComplaints, hotels, reviews as allReviews } from '../../data/mockData';
import { fetchComplaints, fetchComplaintsByHotel, updateComplaintStatus, fetchFeedbacks, fetchFeedbacksByHotel, updateFeedbackStatus, fetchHotels } from '../../api/anacomApi';
import { useAuth } from '../../utils/authContext';
import { useNavigate, Link, useLocation } from 'react-router';
import { toast } from 'sonner';
import { formatPhilippineDateTime, formatPhilippineTime } from '../../utils/philippineTime';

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

export function HotelComplaintManagement() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [complaintPage, setComplaintPage] = useState(1);
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(true);

  if (!user || (user.role?.toLowerCase() !== 'partner' && user.role?.toLowerCase() !== 'manager' && user.role !== 'Admin')) {
    return null;
  }

  const displayName = user.fullName || user.name || user.email?.split('@')[0] || 'Partner';

  const [dbHotels, setDbHotels] = useState([]);

  useEffect(() => {
    fetchHotels()
      .then(res => {
        if (Array.isArray(res) && res.length > 0) {
          setDbHotels(res);
        }
      })
      .catch(() => {});
  }, []);

  // Determine current partner's specific hotel
  const partnerHotel = React.useMemo(() => {
    const list = dbHotels.length > 0 ? dbHotels : hotels;
    if (!user) return list[0] || null;

    const matched = list.find(h => {
      const hId = h.hotelId || h.id;
      const tId = h.tenantId;
      if (user.hotelId && (hId == user.hotelId || h.id == user.hotelId)) return true;
      if (user.tenantId && (tId == user.tenantId || hId == user.tenantId || h.id == user.tenantId)) return true;
      if (user.partnerId && h.partnerId === user.partnerId) return true;
      if (user.email) {
        const emailLower = user.email.toLowerCase();
        const cleanName = (h.hotelName || h.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanName && emailLower.includes(cleanName)) return true;
        if (emailLower.includes('daylight') && (cleanName.includes('daylight') || hId == 6 || tId == 6)) return true;
        if (emailLower.includes('marcopolo') && (cleanName.includes('marcopolo') || hId == 1 || tId == 1)) return true;
        if (emailLower.includes('waterfront') && (cleanName.includes('waterfront') || hId == 2 || tId == 2)) return true;
        if (emailLower.includes('seda') && (cleanName.includes('seda') || hId == 3 || tId == 3)) return true;
        if (emailLower.includes('dleonor') && (cleanName.includes('leonor') || hId == 4 || tId == 4)) return true;
        if (emailLower.includes('hoteluno') && (cleanName.includes('uno') || hId == 5 || tId == 5)) return true;
        if (emailLower.includes('greenwindows') && (cleanName.includes('green') || hId == 7 || tId == 7)) return true;
      }
      return false;
    });

    return matched || list[0] || null;
  }, [user, dbHotels]);

  const activeHotelId = partnerHotel ? Number(partnerHotel.hotelId || partnerHotel.id) : null;
  const activeHotelName = partnerHotel?.hotelName || partnerHotel?.name || 'Partner Hotel';

  const [complaintList, setComplaintList] = useState([]);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  const loadComplaints = async () => {
    setLoading(true);
    try {
      const isAdmin = user?.role === 'Admin';
      let data = [];

      if (isAdmin) {
        // Admins see all feedbacks across all hotels
        data = await fetchFeedbacks().catch(() => []);
      } else {
        // Partner/Manager: fetch ONLY for their assigned hotel
        const targetHotelId = activeHotelId || user?.tenantId || (user?.hotelId ? Number(user.hotelId) : null);
        if (targetHotelId) {
          const fetched = await fetchFeedbacksByHotel(targetHotelId).catch(() => []);
          // Strictly filter by targetHotelId to guarantee no other hotel's feedback is displayed
          data = (fetched || []).filter(c => Number(c.hotelId || c.hotel?.id || c.hotel?.hotelId) === Number(targetHotelId));
        } else {
          data = [];
        }
      }

      const allHotelsList = dbHotels.length > 0 ? dbHotels : hotels;
      const mapped = (data || []).map(c => {
        const hotelMatch = allHotelsList.find(h => 
          (h.id && Number(h.id) === Number(c.hotelId)) || (h.hotelId && Number(h.hotelId) === Number(c.hotelId))
        );
        return {
          ...c,
          id: c.complaintId || c.id,
          userName: c.guestName || c.userName || (c.userId ? `Guest #${c.userId}` : 'Guest'),
          guestName: c.guestName || c.userName || (c.userId ? `Guest #${c.userId}` : 'Guest'),
          roomNumber: c.roomNumber || (c.roomId ? String(c.roomId) : '—'),
          hotelName: c.hotelName || hotelMatch?.hotelName || hotelMatch?.name || activeHotelName,
          dateSubmitted: c.complaintDate || c.dateSubmitted || new Date().toISOString(),
          status: c.status || 'Pending'
        };
      });

      setComplaintList(mapped);

      // Check if there is a target feedback ID passed from URL query (?id=21 or ?ticketId=21) or route state
      const urlParams = new URLSearchParams(window.location.search);
      const requestedId = urlParams.get('id') || urlParams.get('ticketId') || location.state?.selectedFeedbackId;

      let targetFound = null;
      if (requestedId) {
        targetFound = mapped.find(m => String(m.id) === String(requestedId) || String(m.complaintId) === String(requestedId));
      }

      if (targetFound) {
        setSelectedComplaint(targetFound);
        setStatusFilter('all');
        const targetIndex = mapped.findIndex(m => String(m.id) === String(targetFound.id) || String(m.complaintId) === String(targetFound.complaintId));
        if (targetIndex !== -1) {
          setComplaintPage(Math.floor(targetIndex / COMPLAINTS_PER_PAGE) + 1);
        }
      } else {
        setSelectedComplaint(mapped[0] || null);
      }
    } catch (err) {
      console.warn('Could not load feedback:', err);
      setComplaintList([]);
      setSelectedComplaint(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComplaints();
  }, [user, activeHotelId]);

  // Reactively auto-select ticket or filter when navigated from notifications, dashboard charts, or URL query
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const requestedCategory = searchParams.get('category') || location.state?.categoryFilter;
    const requestedStatus = searchParams.get('status') || location.state?.statusFilter;
    if (requestedCategory) {
      setCategoryFilter(requestedCategory);
      setComplaintPage(1);
    }
    if (requestedStatus) {
      setStatusFilter(requestedStatus.toLowerCase());
      setComplaintPage(1);
    }

    const targetId = searchParams.get('id') || searchParams.get('ticketId') || location.state?.selectedFeedbackId;
    if (targetId && complaintList.length > 0) {
      const found = complaintList.find(m => String(m.id) === String(targetId) || String(m.complaintId) === String(targetId));
      if (found) {
        setSelectedComplaint(found);
        setStatusFilter('all');
        setCategoryFilter('all');
        const targetIndex = complaintList.findIndex(c => String(c.id) === String(found.id) || String(c.complaintId) === String(found.complaintId));
        if (targetIndex !== -1) {
          setComplaintPage(Math.floor(targetIndex / COMPLAINTS_PER_PAGE) + 1);
        }
      }
    } else if ((requestedCategory || requestedStatus) && complaintList.length > 0) {
      const firstMatch = complaintList.find(c => {
        const stMatch = !requestedStatus || requestedStatus.toLowerCase() === 'all' || (c.status || '').toLowerCase() === requestedStatus.toLowerCase();
        const catMatch = !requestedCategory || requestedCategory === 'all' || matchesFeedbackCategory(c, requestedCategory);
        return stMatch && catMatch;
      });
      setSelectedComplaint(firstMatch || null);
    }
  }, [location.search, location.state, complaintList]);

  const normalizeStatusKey = (status) => {
    const s = (status || '').trim().toLowerCase();
    if (s === 'resolved' || s === 'closed') return 'resolved';
    if (s === 'in-progress' || s === 'in progress' || s === 'acknowledged') return 'in-progress';
    return 'new';
  };

  const formatDisplayStatus = (status) => {
    const key = normalizeStatusKey(status);
    if (key === 'resolved') return 'Resolved';
    if (key === 'in-progress') return 'In Progress';
    return 'Submitted';
  };

  // Complaints calculations
  const totalComplaints = complaintList.length;
  const newComplaints = complaintList.filter(c => normalizeStatusKey(c.status) === 'new').length;
  const inProgressComplaints = complaintList.filter(c => normalizeStatusKey(c.status) === 'in-progress').length;
  const resolvedComplaints = complaintList.filter(c => normalizeStatusKey(c.status) === 'resolved').length;
  const resolvedPercentage = totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 0;

  const matchesFeedbackCategory = (c, filterLabel) => {
    if (!filterLabel || filterLabel === 'all') return true;
    const f = filterLabel.toLowerCase();
    const cat = (c.category || '').toLowerCase();
    const desc = (c.description || '').toLowerCase();
    if (cat.includes(f) || f.includes(cat)) return true;
    if (f.includes('wi-fi') || f.includes('wifi')) return cat.includes('wifi') || cat.includes('wi-fi') || desc.includes('wifi');
    if (f.includes('clean')) return cat.includes('clean') || desc.includes('clean') || desc.includes('dirty');
    if (f.includes('maint') || f.includes('facilit')) return cat.includes('maint') || cat.includes('facilit') || desc.includes('leak') || desc.includes('broken') || desc.includes('aircon') || desc.includes('ac');
    if (f.includes('staff')) return cat.includes('staff') || cat.includes('service') || desc.includes('staff') || desc.includes('reception');
    if (f.includes('noise') || f.includes('disturb')) return cat.includes('noise') || cat.includes('disturb') || desc.includes('loud') || desc.includes('sound');
    if (f.includes('amenit') || f.includes('suppl')) return cat.includes('amenit') || cat.includes('suppl') || desc.includes('towel') || desc.includes('soap');
    if (f.includes('bill') || f.includes('pric')) return cat.includes('bill') || cat.includes('price') || desc.includes('charge') || desc.includes('refund');
    if (f.includes('access')) return cat.includes('access') || desc.includes('wheelchair') || desc.includes('ramp') || desc.includes('elevator');
    return false;
  };

  const filteredComplaints = complaintList.filter(c => {
    const s = searchTerm.trim().toLowerCase();
    const matchesSearch = 
      !s ||
      (c.userName && c.userName.toLowerCase().includes(s)) ||
      (c.category && c.category.toLowerCase().includes(s)) ||
      (c.description && c.description.toLowerCase().includes(s)) ||
      (c.bookingId && String(c.bookingId).includes(s)) ||
      (c.id && String(c.id).includes(s)) ||
      (c.complaintId && String(c.complaintId).includes(s)) ||
      (c.roomId && String(c.roomId).includes(s));
    const matchesStatus = statusFilter === 'all' || normalizeStatusKey(c.status) === normalizeStatusKey(statusFilter);
    const matchesCategory = matchesFeedbackCategory(c, categoryFilter);
    return matchesSearch && matchesStatus && matchesCategory;
  });

  const COMPLAINTS_PER_PAGE = 7;
  const totalComplaintPages = Math.max(1, Math.ceil(filteredComplaints.length / COMPLAINTS_PER_PAGE));
  const currentComplaintPage = Math.min(complaintPage, totalComplaintPages);
  const paginatedComplaints = filteredComplaints.slice(
    (currentComplaintPage - 1) * COMPLAINTS_PER_PAGE,
    currentComplaintPage * COMPLAINTS_PER_PAGE
  );

  const getStatusBadge = (status) => {
    const s = (status || '').toLowerCase();
    switch (s) {
      case 'resolved':
        return (
          <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100">
            Resolved
          </span>
        );
      case 'in-progress':
      case 'in progress':
        return (
          <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-100">
            In Progress
          </span>
        );
      default:
        return (
          <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-[#2563eb] border border-blue-100">
            New Concern
          </span>
        );
    }
  };

  const getUrgencyBadge = (urgency) => {
    const u = (urgency || '').toLowerCase();
    switch (u) {
      case 'critical':
      case 'high':
        return (
          <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-100 flex items-center gap-1 w-fit">
            <AlertCircle className="w-3 h-3 text-rose-500 shrink-0" />
            <span>High</span>
          </span>
        );
      case 'medium':
        return (
          <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-100 flex items-center gap-1 w-fit">
            <AlertCircle className="w-3 h-3 text-amber-500 shrink-0" />
            <span>Medium</span>
          </span>
        );
      default:
        return (
          <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-[#2563eb] border border-blue-100 flex items-center gap-1 w-fit">
            <AlertCircle className="w-3 h-3 text-blue-500 shrink-0" />
            <span>Routine</span>
          </span>
        );
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!selectedComplaint) return;
    const complaintId = selectedComplaint.complaintId || selectedComplaint.id;
    const displayStatus = formatDisplayStatus(newStatus);
    const timeStr = formatPhilippineTime(new Date());
    const note = `[${timeStr} - ${displayName}]: Status updated to "${displayStatus.toUpperCase()}".`;
    
    try {
      await updateFeedbackStatus(complaintId, newStatus, note);
    } catch (err) {
      console.error('Could not update feedback on server:', err);
      toast.error(err.message || 'Failed to save feedback status. Please try again.');
      return;
    }

    const updated = {
      ...selectedComplaint,
      status: displayStatus,
      resolutionNotes: selectedComplaint.resolutionNotes ? `${selectedComplaint.resolutionNotes}\n\n${note}` : note
    };
    setComplaintList(prev => prev.map(c => (c.id === updated.id || c.complaintId === updated.id) ? updated : c));
    setSelectedComplaint(updated);
    toast.success(`Ticket #${complaintId} updated to ${displayStatus}`);
  };

  const handleSendReply = async () => {
    if (!replyText.trim() || !selectedComplaint) return;
    const complaintId = selectedComplaint.complaintId || selectedComplaint.id;
    const timeStr = formatPhilippineTime(new Date());
    const note = `[${timeStr} - ${displayName}]: ${replyText.trim()}`;
    const nextStatus = normalizeStatusKey(selectedComplaint.status) === 'new'
      ? 'In Progress'
      : selectedComplaint.status;

    try {
      await updateFeedbackStatus(complaintId, nextStatus, note);
    } catch (err) {
      console.error('Could not log feedback note on server:', err);
      toast.error(err.message || 'Failed to update feedback on server.');
      return;
    }

    const updated = {
      ...selectedComplaint,
      status: nextStatus,
      resolutionNotes: selectedComplaint.resolutionNotes ? `${selectedComplaint.resolutionNotes}\n\n${note}` : note
    };
    setComplaintList(prev => prev.map(c => (c.id === updated.id || c.complaintId === updated.id) ? updated : c));
    setSelectedComplaint(updated);
    setReplyText('');
    toast.success(`Note logged for Ticket #${complaintId}`);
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
                const isActive = item.id === 'complaints';
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    to={item.path}
                    className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl font-['Inter',sans-serif] text-xs font-semibold transition-all duration-150 no-underline cursor-pointer ${
                      isActive
                        ? 'bg-white shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-slate-100 text-[#2563eb] font-bold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50/80'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 transition-colors ${isActive ? 'text-[#2563eb]' : 'text-slate-400 group-hover:text-slate-600'}`} />
                    <span className="flex-1 text-left truncate">{item.label}</span>
                    {item.id === 'complaints' && newComplaints > 0 && (
                      <span className="bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full ml-auto">
                        {newComplaints}
                      </span>
                    )}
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
                Guest Feedback Management
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-blue-50 border border-blue-200 text-[#2563eb] shadow-2xs">
                <Building2 className="w-3.5 h-3.5" />
                <span>{activeHotelName}</span>
              </span>
            </div>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-1">
              Triage newly submitted during-stay feedback, acknowledge requests, and record resolution notes
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={loadComplaints}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-[#2563eb] hover:bg-slate-50 transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 text-xs font-semibold"
              title="Refresh Feedback"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#2563eb]' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button 
              onClick={() => navigate('/partner/notifications')} 
              className="w-10 h-10 flex items-center justify-center bg-white border border-slate-200/80 rounded-xl shadow-2xs relative cursor-pointer hover:bg-slate-50 hover:border-[#2563eb] transition-all"
              aria-label="View notifications"
            >
              <Bell className="w-4 h-4 text-slate-600" />
              {newComplaints > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white">{newComplaints}</span>
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Content Container */}
        <div className="flex-1 overflow-y-auto px-6 lg:px-10 pb-12 pt-2 space-y-6">
          <div className="max-w-[1400px] mx-auto space-y-6">

            {/* ═════════════════════════════════════════════════════════
                4 KPI METRIC CARDS (Exact Dashboard Style)
            ═════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              
              {/* 1. Total Complaints */}
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                      Total In-Stay Feedback
                    </span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                      {totalComplaints}
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>+12%</span>
                  <span className="text-slate-400 font-medium ml-1">vs last month</span>
                </div>
              </div>

              {/* 2. Avg Resolution Time */}
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                      Avg Resolution Time
                    </span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                      18 mins
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>-8.4%</span>
                  <span className="text-slate-400 font-medium ml-1">faster than target SLA</span>
                </div>
              </div>

              {/* 3. In-Progress Incidents */}
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                      In-Progress Triage
                    </span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                      {inProgressComplaints + newComplaints}
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#f5f3ff] text-[#6366f1] flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>+24%</span>
                  <span className="text-slate-400 font-medium ml-1">active dispatch rate</span>
                </div>
              </div>

              {/* 4. Resolved Rate */}
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                      Resolution Rate
                    </span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                      {resolvedPercentage}%
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#fefce8] text-[#f59e0b] flex items-center justify-center shrink-0">
                    <Star className="w-5 h-5 fill-[#f59e0b]" />
                  </div>
                </div>
                <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>+4.2%</span>
                  <span className="text-slate-400 font-medium ml-1">guest satisfaction</span>
                </div>
              </div>

            </div>

            {/* ═════════════════════════════════════════════════════════
                MAIN SECTION (2 COLUMNS: Master List & Resolution)
            ═════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

              {/* ─── LEFT COLUMN: Complaints Master Table (60% / col-span-7) ─── */}
              <div className="lg:col-span-7 bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900 tracking-tight">
                        In-Stay Feedback
                      </h2>
                      {categoryFilter !== 'all' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-purple-50 text-purple-700 border border-purple-200">
                          <span>{categoryFilter}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryFilter('all');
                              setComplaintPage(1);
                              navigate('/partner/feedback', { replace: true });
                            }}
                            className="hover:text-purple-950 cursor-pointer"
                            title="Clear category filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                    </div>
                    <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                      Verified incident queue ({filteredComplaints.length} tickets)
                    </p>
                  </div>

                  {/* Filter Pills */}
                  <div className="bg-slate-100/90 p-1 rounded-xl flex items-center gap-0.5 border border-slate-200/70 shrink-0">
                    {['all', 'new', 'in-progress', 'resolved'].map(f => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => { setStatusFilter(f); setComplaintPage(1); }}
                        className={`px-2.5 py-1 rounded-lg font-['Inter',sans-serif] text-xs font-bold capitalize transition-all cursor-pointer ${
                          statusFilter === f
                            ? 'bg-white text-[#2563eb] shadow-xs'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {f === 'in-progress' ? 'In Progress' : f}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); setComplaintPage(1); }}
                    placeholder="Search by room, guest, category, or ticket ID..."
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 text-slate-900 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-slate-400"
                  />
                </div>

                {/* Complaints Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-900 pb-3 pl-3">Ticket ID</th>
                        <th className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-900 pb-3">Guest & Room</th>
                        <th className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-900 pb-3">Category</th>
                        <th className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-900 pb-3">Urgency</th>
                        <th className="font-['Inter',sans-serif] text-[11px] font-extrabold uppercase tracking-wider text-slate-900 pb-3 pr-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedComplaints.length > 0 ? (
                        paginatedComplaints.map(c => {
                          const isSelected = selectedComplaint && (
                            String(selectedComplaint.id) === String(c.id) ||
                            String(selectedComplaint.complaintId) === String(c.complaintId) ||
                            String(selectedComplaint.complaintId) === String(c.id) ||
                            String(selectedComplaint.id) === String(c.complaintId)
                          );
                          const ticketNum = c.complaintId || c.id;
                          return (
                            <tr
                              key={c.id}
                              onClick={() => setSelectedComplaint(c)}
                              className={`transition-all duration-150 cursor-pointer group border-l-4 ${
                                isSelected
                                  ? 'bg-blue-50/90 border-l-[#2563eb] shadow-2xs'
                                  : 'border-l-transparent hover:bg-sky-50/70 hover:border-l-sky-500'
                              }`}
                            >
                              <td className="py-3.5 pl-3 whitespace-nowrap">
                                <span className="font-mono text-xs font-bold text-slate-800">
                                  #{ticketNum}
                                </span>
                              </td>
                              <td className="py-3.5">
                                <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 group-hover:text-[#2563eb] transition-colors block leading-tight">
                                  {c.guestName || c.userName || 'Alex Morgan'}
                                </span>
                                <span className="font-['Inter',sans-serif] text-[11px] font-medium text-slate-500">
                                  Room {c.roomNumber || c.roomId || '304'}
                                </span>
                              </td>
                              <td className="py-3.5">
                                <span className="font-['Inter',sans-serif] text-xs font-semibold text-slate-700">
                                  {c.category}
                                </span>
                              </td>
                              <td className="py-3.5">
                                <span className="font-['Inter',sans-serif] text-xs text-slate-700 capitalize">{c.urgency || 'Routine'}</span>
                              </td>
                              <td className="py-3.5 pr-3">
                                <span className="font-['Inter',sans-serif] text-xs text-slate-700 capitalize">{c.status || 'New'}</span>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="5" className="text-center py-12">
                            <div className="flex flex-col items-center justify-center gap-2">
                              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center">
                                <Search className="w-5 h-5 text-slate-300" />
                              </div>
                              <p className="text-sm font-bold text-slate-400">No feedback found</p>
                              <p className="text-xs text-slate-400">
                                {searchTerm ? `No results for "${searchTerm}"` : 'No feedback matching current filters.'}
                              </p>
                              {searchTerm && (
                                <button
                                  type="button"
                                  onClick={() => { setSearchTerm(''); setStatusFilter('all'); }}
                                  className="text-xs font-bold text-[#2563eb] hover:text-[#1d4ed8] underline mt-1 cursor-pointer"
                                >
                                  Clear search & filters
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Complaints Pagination Controls */}
                {totalComplaintPages > 1 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 mt-4 border-t border-slate-100">
                    <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                      Showing <span className="font-bold text-slate-900">{filteredComplaints.length === 0 ? 0 : (currentComplaintPage - 1) * COMPLAINTS_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentComplaintPage * COMPLAINTS_PER_PAGE, filteredComplaints.length)}</span> of <span className="font-bold text-slate-900">{filteredComplaints.length}</span> feedback entries
                    </p>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <button
                        type="button"
                        onClick={() => setComplaintPage(p => Math.max(p - 1, 1))}
                        disabled={currentComplaintPage === 1}
                        className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      {Array.from({ length: totalComplaintPages }, (_, i) => i + 1)
                        .filter(p => p === 1 || p === totalComplaintPages || Math.abs(p - currentComplaintPage) <= 2)
                        .map((p, i, arr) => (
                          <React.Fragment key={p}>
                            {i > 0 && arr[i - 1] !== p - 1 && (
                              <span className="w-8 h-8 flex items-center justify-center text-xs font-bold text-slate-400 select-none">…</span>
                            )}
                            <button
                              type="button"
                              onClick={() => setComplaintPage(p)}
                              className={`w-8 h-8 flex items-center justify-center rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                                currentComplaintPage === p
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
                        onClick={() => setComplaintPage(p => Math.min(p + 1, totalComplaintPages))}
                        disabled={currentComplaintPage === totalComplaintPages}
                        className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        aria-label="Next page"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* ─── RIGHT COLUMN: Resolution & Detail Interface (40% / col-span-5) ─── */}
              <div className="lg:col-span-5 bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col overflow-hidden">
                <div className="p-6 pb-4 border-b border-slate-100 shrink-0">
                  <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900 tracking-tight">
                    Feedback Details
                  </h2>
                  <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                    Incident triage, engineering response & audit notes
                  </p>
                </div>

                {selectedComplaint ? (
                  <div className="flex-1 overflow-y-auto p-6 pt-5 space-y-5">
                    {/* Ticket Header Bar */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="font-mono text-xs font-bold text-slate-800 shrink-0 whitespace-nowrap">
                          Ticket #{selectedComplaint.id}
                        </span>
                        <span className="font-['Inter',sans-serif] text-[11px] font-bold text-[#2563eb] truncate">
                          {selectedComplaint.hotelName || activeHotelName}
                        </span>
                      </div>
                      <div className="shrink-0">
                        <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-700">{selectedComplaint.status || 'New'}</span>
                      </div>
                    </div>

                    {/* Feedback Category Highlight */}
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Feedback Category</span>
                        <span className="font-['Inter',sans-serif] text-sm font-black text-[#2563eb]">{selectedComplaint.category || 'General In-Stay'}</span>
                      </div>
                      <span className="font-['Inter',sans-serif] text-xs text-slate-700 capitalize">{selectedComplaint.urgency || 'Routine'}</span>
                    </div>

                    {/* Action Workflow Controls */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus('in-progress')}
                        className={`py-2.5 px-3 rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          normalizeStatusKey(selectedComplaint.status) === 'in-progress'
                            ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/20'
                            : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200/80'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>Acknowledge</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus('resolved')}
                        className={`py-2.5 px-3 rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          normalizeStatusKey(selectedComplaint.status) === 'resolved'
                            ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/20'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Mark Resolved</span>
                      </button>
                    </div>

                    {/* Metadata Summary Strip */}
                    <div className="grid grid-cols-2 gap-px bg-slate-100 rounded-xl border border-slate-200/80 overflow-hidden">
                      <div className="bg-white p-3.5">
                        <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">Guest Name</span>
                        <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 block truncate">
                          {selectedComplaint.guestName || selectedComplaint.userName || 'Alex Morgan'}
                        </span>
                      </div>
                      <div className="bg-white p-3.5">
                        <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">Room & Booking</span>
                        <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 block truncate">
                          Room {selectedComplaint.roomNumber || selectedComplaint.roomId || '304'} {selectedComplaint.bookingId ? `(#${selectedComplaint.bookingId})` : '(Active)'}
                        </span>
                      </div>
                      <div className="bg-white p-3.5 col-span-2">
                        <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">Reported Time</span>
                        <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 block">
                          {selectedComplaint.dateSubmitted ? formatPhilippineDateTime(selectedComplaint.dateSubmitted) : '10:30 PM'}
                        </span>
                      </div>
                    </div>

                    {/* Problem Description */}
                    <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-1.5 mb-2">
                        <ShieldAlert className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          Concern Description
                        </span>
                      </div>
                      <p className="font-['Inter',sans-serif] text-xs text-slate-700 leading-relaxed font-medium">
                        {selectedComplaint.description}
                      </p>
                    </div>

                    {/* Photo Attachments (if any) */}
                    {selectedComplaint.photoUrls && selectedComplaint.photoUrls.length > 0 && (
                      <div>
                        <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-2">
                          <Sparkles className="w-3.5 h-3.5 text-[#2563eb]" />
                          Attached Evidence ({selectedComplaint.photoUrls.length})
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {selectedComplaint.photoUrls.map((url, idx) => (
                            <div key={idx} className="aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer hover:opacity-90 transition-opacity">
                              <img src={url} alt={`Evidence ${idx + 1}`} className="w-full h-full object-cover" />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Resolution Notes Thread */}
                    <div className="space-y-2">
                      <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5 text-[#2563eb]" />
                        Resolution Notes & Staff Log
                      </span>

                      {selectedComplaint.resolutionNotes ? (
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 text-xs font-medium text-slate-700 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                          {selectedComplaint.resolutionNotes}
                        </div>
                      ) : (
                        <div className="p-4 bg-slate-50/50 rounded-xl border border-dashed border-slate-200 text-center">
                          <p className="text-xs text-slate-400 italic">No resolution notes logged yet.</p>
                        </div>
                      )}

                      {/* Add Action Note */}
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSendReply()}
                          placeholder="Add internal staff resolution note..."
                          className="flex-1 bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100 transition-all"
                        />
                        <button
                          onClick={handleSendReply}
                          disabled={!replyText.trim()}
                          className="bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm shadow-blue-500/20 flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Log Note</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
                      <MessageSquare className="w-6 h-6 text-slate-300" />
                    </div>
                    <p className="text-sm font-bold text-slate-400">No ticket selected</p>
                    <p className="text-xs text-slate-400 mt-1">Select a feedback ticket on the left to review details and record actions.</p>
                  </div>
                )}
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

export default HotelComplaintManagement;
