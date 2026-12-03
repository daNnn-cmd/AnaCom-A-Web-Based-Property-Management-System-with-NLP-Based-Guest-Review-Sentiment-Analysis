import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { NlpTester } from '../NlpTester';
import { useNavigate, Link, useLocation } from 'react-router';
import { useAuth } from '../../utils/authContext';
import {
  fetchDashboardMetrics, updateComplaintStatus, checkDbStatus,
  fetchComplaints, fetchHotels, fetchUsers, createUser, deleteUser,
  archiveUser, restoreUser, createHotel, updateUser, updateHotel,
  fetchNotifications, markNotificationRead, deleteHotel,
  archiveHotel, restoreHotel,
  fetchReviews, fetchAllBookings, fetchAuditLogs,
  fetchLoyaltyTiers, createLoyaltyTier, updateLoyaltyTier, deleteLoyaltyTier,
  fetchUserLoyalties, updateUserLoyalty, deleteUserLoyalty
} from '../../api/anacomApi';
import {
  LayoutGrid, Building2, Brain, Users, Calendar, Award,
  ShieldCheck, CreditCard, Bell, LogOut, ChevronDown,
  TrendingUp, Star, DollarSign, Activity, Search, Filter,
  Trash2, QrCode, CheckCircle2, AlertTriangle, Clock,
  ArrowUpRight, Plus, RefreshCw, X, Menu, ExternalLink,
  Shield, Check, MessageSquare, FlaskConical,
  Archive, RotateCcw, ChevronLeft, ChevronRight,
  LogIn, History, UserCheck, UserPlus, Eye, EyeOff, Lock, Mail, MapPin, Pencil, Receipt, Printer, Download,
  Gift, Crown, Gem, Percent, Minus, UserX, ArrowUpDown, Sparkles
} from 'lucide-react';
import { ReviewCard } from '../../components/ReviewCard';
import PaymentReceiptModal from '../../components/PaymentReceiptModal';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar,
  Legend, LineChart, Line
} from 'recharts';
import { QRCodeSVG } from 'qrcode.react';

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
  categories: ['#2563eb', '#6366f1', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899']
};

/* ─── NAVIGATION SECTIONS ─── */
const NAV_SECTIONS = [
  {
    category: 'Overview',
    items: [
      { id: 'dashboard', path: '/admin/dashboard', label: 'Dashboard', icon: LayoutGrid },
    ],
  },
  {
    category: 'Management',
    items: [
      { id: 'properties', path: '/admin/properties', label: 'Properties', icon: Building2 },
      { id: 'bookings', path: '/admin/bookings', label: 'Bookings', icon: Calendar },
      { id: 'users', path: '/admin/users', label: 'Users', icon: Users },
    ],
  },
  {
    category: 'AI & Analytics',
    items: [
      { id: 'sentiment', path: '/admin/sentiment', label: 'AI Sentiment', icon: Brain },
      { id: 'nlp-tester', path: '/admin/nlp-tester', label: 'BERT NLP Tester', icon: FlaskConical },
    ],
  },
  {
    category: 'Finance & Security',
    items: [
      { id: 'payments', path: '/admin/payments', label: 'Payments & Taxes', icon: CreditCard },
      { id: 'loyalty', path: '/admin/loyalty', label: 'Loyalty Rewards', icon: Award },
      { id: 'security', path: '/admin/security', label: 'Security & Audits', icon: ShieldCheck },
    ],
  },
];

const NAV_ITEMS = NAV_SECTIONS.flatMap(section => section.items);

/* ─── CHART CUSTOM TOOLTIP ─── */
function CustomChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const displayLabel = payload[0]?.payload?.fullName || label;
  return (
    <div className="bg-white/95 backdrop-blur-md border border-slate-100 shadow-xl rounded-xl px-3.5 py-2.5 text-xs font-['Inter',sans-serif] pointer-events-none">
      <p className="font-bold text-slate-800 mb-1">{displayLabel}</p>
      {payload.map((entry, index) => (
        <div key={index} className="flex items-center gap-1.5 font-semibold text-slate-700">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || TOKENS.brandBlue }} />
          <span>{entry.name}:</span>
          <span className="font-black text-slate-900">{entry.value}</span>
          {entry.payload?.revenue > 0 && (
            <span className="text-[11px] text-emerald-600 font-bold ml-1">
              (₱{Number(entry.payload.revenue).toLocaleString()})
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const getActiveTab = () => {
    const path = location.pathname;
    if (path.includes('/nlp-tester')) return 'nlp-tester';
    if (path.includes('/properties') || path.includes('/hotels')) return 'properties';
    if (path.includes('/sentiment') || path.includes('/analytics')) return 'sentiment';
    if (path.includes('/users')) return 'users';
    if (path.includes('/bookings')) return 'bookings';
    if (path.includes('/loyalty')) return 'loyalty';
    if (path.includes('/security') || path.includes('/settings')) return 'security';
    if (path.includes('/payments')) return 'payments';
    if (path.includes('/complaints')) return 'sentiment';
    return 'dashboard';
  };
  const activeTab = getActiveTab();

  const [metrics, setMetrics] = useState(null);
  const [dbInfo, setDbInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  // Tab data states
  const [hotels, setHotels] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [bookingsList, setBookingsList] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [qrHotelId, setQrHotelId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const now = new Date();
  const [timePeriod, setTimePeriod] = useState('thisMonth');
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [archiveModalUser, setArchiveModalUser] = useState(null);
  const [archiving, setArchiving] = useState(false);
  const [restoreModalUser, setRestoreModalUser] = useState(null);
  const [restoringUser, setRestoringUser] = useState(false);
  const [userFilter, setUserFilter] = useState('active');
  const [userRoleFilter, setUserRoleFilter] = useState('guest'); // 'guest' (default), 'partner', 'admin', 'all'
  const [userRoleSort, setUserRoleSort] = useState('none'); // 'none', 'asc', 'desc', 'priority', 'guest-first'
  const [usersPage, setUsersPage] = useState(1);
  const [bookingsPage, setBookingsPage] = useState(1);
  const [bookingSearchQuery, setBookingSearchQuery] = useState('');
  const [bookingPeriodFilter, setBookingPeriodFilter] = useState(null); // { label: string, ids?: number[] } | null
  const [selectedBookingDetails, setSelectedBookingDetails] = useState(null);
  const [selectedReceiptBooking, setSelectedReceiptBooking] = useState(null);
  const [archiveModalHotel, setArchiveModalHotel] = useState(null);
  const [archivingHotel, setArchivingHotel] = useState(false);
  const [restoreModalHotel, setRestoreModalHotel] = useState(null);
  const [restoringHotel, setRestoringHotel] = useState(false);
  const [hotelFilter, setHotelFilter] = useState('active');
  const [hotelsPage, setHotelsPage] = useState(1);
  const [hotelSearchQuery, setHotelSearchQuery] = useState('');
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);
  const [auditFilter, setAuditFilter] = useState('all'); // 'all', 'sessions', 'actions'
  const [auditRoleFilter, setAuditRoleFilter] = useState('all');
  const [auditPage, setAuditPage] = useState(1);
  const [auditSearchQuery, setAuditSearchQuery] = useState('');
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsSearchQuery, setPaymentsSearchQuery] = useState('');
  const [paymentsStatusFilter, setPaymentsStatusFilter] = useState('all');
  const [complaintsPage, setComplaintsPage] = useState(1);
  const [complaintsSearchQuery, setComplaintsSearchQuery] = useState('');
  const [complaintsStatusFilter, setComplaintsStatusFilter] = useState('all');
  const [complaintsCategoryFilter, setComplaintsCategoryFilter] = useState('all');
  const [selectedSentimentFilter, setSelectedSentimentFilter] = useState('all'); // 'all' | 'positive' | 'neutral' | 'negative'
  const [sentimentViewMode, setSentimentViewMode] = useState('top10'); // 'top10' | 'all'
  const [sentimentReviewsPage, setSentimentReviewsPage] = useState(1);
  const [hoveredSentiment, setHoveredSentiment] = useState(null); // null | 'positive' | 'neutral' | 'negative'
  const [sentimentChartHovered, setSentimentChartHovered] = useState(false);

  // Loyalty Rewards State
  const [loyaltyTiers, setLoyaltyTiers] = useState([]);
  const [userLoyalties, setUserLoyalties] = useState([]);
  const [loadingLoyalty, setLoadingLoyalty] = useState(false);
  const [loyaltySubTab, setLoyaltySubTab] = useState('overview');
  const [loyaltyMembersPage, setLoyaltyMembersPage] = useState(1);
  const [loyaltyMembersSearch, setLoyaltyMembersSearch] = useState('');
  const [loyaltyTierFilter, setLoyaltyTierFilter] = useState('all');
  // Create/Edit Tier Modal
  const [showTierModal, setShowTierModal] = useState(false);
  const [editingTier, setEditingTier] = useState(null);
  const [tierForm, setTierForm] = useState({ tierName: '', minPoints: 0, discountPercent: 0 });
  const [savingTier, setSavingTier] = useState(false);
  const [tierError, setTierError] = useState('');
  // Adjust Points Modal
  const [adjustPointsModal, setAdjustPointsModal] = useState(null);
  const [adjustPointsValue, setAdjustPointsValue] = useState(0);
  const [adjustPointsReason, setAdjustPointsReason] = useState('manual');
  const [savingPoints, setSavingPoints] = useState(false);
  // Delete Tier Confirmation Modal
  const [deleteTierModal, setDeleteTierModal] = useState(null);
  const [deletingTier, setDeletingTier] = useState(false);
  // Remove Member Confirmation Modal
  const [removeMemberModal, setRemoveMemberModal] = useState(null);
  const [removingMember, setRemovingMember] = useState(false);

  // Create User Modal State
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createUserError, setCreateUserError] = useState('');
  const [createUserSuccess, setCreateUserSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'Guest',
    hotelId: ''
  });

  // Create Property Modal State
  const [showCreateHotelModal, setShowCreateHotelModal] = useState(false);
  const [creatingHotel, setCreatingHotel] = useState(false);
  const [createHotelError, setCreateHotelError] = useState('');
  const [createHotelSuccess, setCreateHotelSuccess] = useState('');
  const [newHotelForm, setNewHotelForm] = useState({
    hotelName: '',
    hotelType: 'Hotel',
    address: '',
    city: 'Davao City',
    country: 'Philippines',
    description: ''
  });

  // Edit User Modal State
  const [editUserModal, setEditUserModal] = useState(null);
  const [editingUser, setEditingUser] = useState(false);
  const [editUserError, setEditUserError] = useState('');
  const [editUserForm, setEditUserForm] = useState({ fullName: '', email: '', role: 'Guest' });

  // Edit Property Modal State
  const [editHotelModal, setEditHotelModal] = useState(null);
  const [editingHotel, setEditingHotel] = useState(false);
  const [editHotelError, setEditHotelError] = useState('');
  const [editHotelForm, setEditHotelForm] = useState({
    hotelName: '',
    hotelType: 'Hotel',
    address: '',
    city: 'Davao City',
    country: 'Philippines',
    description: ''
  });

  // Load KPI data
  const loadData = useCallback(async () => {
    try {
      const [m, db] = await Promise.all([
        fetchDashboardMetrics().catch(() => null),
        checkDbStatus().catch(() => null)
      ]);
      if (m) setMetrics(m);
      if (db) setDbInfo(db);
    } catch (err) {
      console.error('Failed to load metrics:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Load sub-tab specific data
  useEffect(() => {
    if (activeTab === 'properties') {
      fetchHotels().then(setHotels).catch(console.error);
    } else if (activeTab === 'users') {
      fetchUsers().then(setUsersList).catch(console.error);
      if (hotels.length === 0) {
        fetchHotels().then(setHotels).catch(console.error);
      }
    } else if (activeTab === 'sentiment') {
      Promise.all([
        fetchComplaints().catch(() => []),
        fetchReviews().catch(() => [])
      ]).then(([c, r]) => { setComplaints(c); setReviews(r); });
    } else if (activeTab === 'bookings' || activeTab === 'payments') {
      fetchAllBookings().then(setBookingsList).catch(console.error);
    } else if (activeTab === 'dashboard') {
      // Load ALL data needed for the dashboard
      Promise.all([
        fetchAllBookings().catch(() => []),
        fetchHotels().catch(() => []),
        fetchReviews().catch(() => []),
        fetchComplaints().catch(() => []),
        fetchAuditLogs().catch(() => []),
      ]).then(([b, h, r, c, a]) => {
        setBookingsList(b);
        setHotels(h);
        setReviews(r);
        setComplaints(c);
        setAuditLogs(a);
      });
    } else if (activeTab === 'security') {
      setLoadingAuditLogs(true);
      fetchAuditLogs()
        .then(setAuditLogs)
        .catch(console.error)
        .finally(() => setLoadingAuditLogs(false));
    } else if (activeTab === 'loyalty') {
      setLoadingLoyalty(true);
      Promise.all([
        fetchLoyaltyTiers().catch(() => []),
        fetchUserLoyalties().catch(() => []),
      ]).then(([tiers, members]) => {
        setLoyaltyTiers(tiers);
        setUserLoyalties(members);
      }).finally(() => setLoadingLoyalty(false));
    }

    if (user?.userId) {
      fetchNotifications(user.userId).then(setNotifications).catch(() => {});
    }
  }, [activeTab, user?.userId]);

  // Sync deep-linked filters from Overview chart clicks (?sentiment=, ?category=, ?period=)
  useEffect(() => {
    const params = new URLSearchParams(location.search);

    if (activeTab === 'sentiment') {
      const sentParam = (params.get('sentiment') || location.state?.sentimentFilter || '').toLowerCase();
      const catParam = params.get('category') || location.state?.categoryFilter || '';

      if (['positive', 'neutral', 'negative', 'all'].includes(sentParam)) {
        setSelectedSentimentFilter(sentParam);
        setSentimentViewMode(params.get('view') === 'all' ? 'all' : 'top10');
        setSentimentReviewsPage(1);
        setTimeout(() => {
          document.getElementById('admin-verified-reviews-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 150);
      }

      if (catParam) {
        setComplaintsCategoryFilter(catParam);
        setComplaintsPage(1);
        setTimeout(() => {
          document.getElementById('complaints-triage-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 150);
      }
    } else if (activeTab === 'bookings') {
      const periodParam = params.get('period');
      const stateIds = location.state?.bookingIds;
      const stateLabel = location.state?.periodFilterLabel;
      if (stateLabel || periodParam) {
        setBookingPeriodFilter({
          label: stateLabel || periodParam,
          ids: Array.isArray(stateIds) ? stateIds : null,
        });
        setBookingsPage(1);
      } else {
        setBookingPeriodFilter(null);
      }
    }
  }, [activeTab, location.search, location.state]);

  const reloadAuditLogs = async () => {
    setLoadingAuditLogs(true);
    try {
      const logs = await fetchAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      console.error('Failed to reload audit logs:', err);
    } finally {
      setLoadingAuditLogs(false);
    }
  };

  function handleLogout() {
    setLogoutModalOpen(true);
  }

  function confirmLogout() {
    setLogoutModalOpen(false);
    logout();
    window.location.replace('/login');
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setCreateUserError('');
    setCreateUserSuccess('');

    if (!newUserForm.fullName.trim()) {
      setCreateUserError('Please enter the user full name.');
      return;
    }
    if (!newUserForm.email.trim()) {
      setCreateUserError('Please enter a valid email address.');
      return;
    }
    if (!newUserForm.password || newUserForm.password.length < 6) {
      setCreateUserError('Password must be at least 6 characters long.');
      return;
    }
    if (newUserForm.role === 'Partner' && !newUserForm.hotelId) {
      setCreateUserError(`Please select an assigned hotel property for the ${newUserForm.role} account.`);
      return;
    }

    setCreatingUser(true);
    try {
      const payload = {
        fullName: newUserForm.fullName.trim(),
        email: newUserForm.email.trim().toLowerCase(),
        passwordHash: newUserForm.password,
        role: newUserForm.role,
        tenantId: newUserForm.role === 'Partner' && newUserForm.hotelId
          ? Number(newUserForm.hotelId)
          : 1
      };

      const created = await createUser(payload);
      setUsersList(prev => [created, ...prev]);
      setCreateUserSuccess(`User "${created.fullName}" (${created.role}) created successfully!`);
      toast.success(`User "${created.fullName}" (${created.role}) created successfully!`);
      fetchAuditLogs().then(setAuditLogs).catch(() => {});
      setTimeout(() => {
        setShowCreateUserModal(false);
        setCreateUserSuccess('');
        setNewUserForm({
          fullName: '',
          email: '',
          password: '',
          role: 'Guest',
          hotelId: ''
        });
        setShowPassword(false);
      }, 1300);
    } catch (err) {
      const msg = err.message || 'Failed to create system user.';
      setCreateUserError(msg);
      toast.error(msg);
    } finally {
      setCreatingUser(false);
    }
  }

  function handleOpenEditUserModal(targetUser) {
    setEditUserModal(targetUser);
    setEditUserError('');
    setEditUserForm({
      fullName: targetUser.fullName || '',
      email: targetUser.email || '',
      role: targetUser.role || 'Guest'
    });
  }

  async function handleConfirmEditUser(e) {
    e.preventDefault();
    if (!editUserModal) return;
    setEditingUser(true);
    setEditUserError('');
    try {
      await updateUser(editUserModal.userId, editUserForm);
      setUsersList(prev =>
        prev.map(u => u.userId === editUserModal.userId ? { ...u, ...editUserForm } : u)
      );
      toast.success(`User "${editUserForm.fullName}" updated successfully!`);
      setEditUserModal(null);
      fetchAuditLogs().then(setAuditLogs).catch(() => {});
    } catch (err) {
      const msg = err.message || 'Failed to update user account.';
      setEditUserError(msg);
      toast.error(msg);
    } finally {
      setEditingUser(false);
    }
  }

  async function handleCreateHotel(e) {
    e.preventDefault();
    setCreateHotelError('');
    setCreateHotelSuccess('');

    if (!newHotelForm.hotelName.trim()) {
      setCreateHotelError('Please provide the property name.');
      return;
    }
    if (!newHotelForm.address.trim()) {
      setCreateHotelError('Please provide the street address.');
      return;
    }
    if (!newHotelForm.city.trim()) {
      setCreateHotelError('Please specify the city.');
      return;
    }

    setCreatingHotel(true);
    try {
      const payload = {
        hotelName: newHotelForm.hotelName.trim(),
        hotelType: newHotelForm.hotelType,
        address: newHotelForm.address.trim(),
        city: newHotelForm.city.trim(),
        country: newHotelForm.country.trim() || 'Philippines',
        description: newHotelForm.description.trim() || undefined,
        tenantId: 0
      };

      const created = await createHotel(payload);
      setHotels(prev => [created, ...prev]);
      setCreateHotelSuccess(`Property "${created.hotelName}" registered successfully!`);
      toast.success(`Property "${created.hotelName}" registered successfully!`);
      fetchAuditLogs().then(setAuditLogs).catch(() => {});
      setTimeout(() => {
        setShowCreateHotelModal(false);
        setCreateHotelSuccess('');
        setNewHotelForm({
          hotelName: '',
          hotelType: 'Hotel',
          address: '',
          city: 'Davao City',
          country: 'Philippines',
          description: ''
        });
      }, 1300);
    } catch (err) {
      const msg = err.message || 'Failed to create property.';
      setCreateHotelError(msg);
      toast.error(msg);
    } finally {
      setCreatingHotel(false);
    }
  }

  function handleOpenEditHotelModal(targetHotel) {
    setEditHotelModal(targetHotel);
    setEditHotelError('');
    setEditHotelForm({
      hotelName: targetHotel.hotelName || '',
      hotelType: targetHotel.hotelType || 'Hotel',
      address: targetHotel.address || targetHotel.location || '',
      city: targetHotel.city || 'Davao City',
      country: targetHotel.country || 'Philippines',
      description: targetHotel.description || ''
    });
  }

  async function handleConfirmEditHotel(e) {
    e.preventDefault();
    if (!editHotelModal) return;
    setEditingHotel(true);
    setEditHotelError('');
    try {
      await updateHotel(editHotelModal.hotelId, editHotelForm);
      setHotels(prev =>
        prev.map(h => (h.hotelId === editHotelModal.hotelId || h.id === editHotelModal.hotelId) ? { ...h, ...editHotelForm } : h)
      );
      toast.success(`Property "${editHotelForm.hotelName}" updated successfully!`);
      setEditHotelModal(null);
      fetchAuditLogs().then(setAuditLogs).catch(() => {});
    } catch (err) {
      const msg = err.message || 'Failed to update property.';
      setEditHotelError(msg);
      toast.error(msg);
    } finally {
      setEditingHotel(false);
    }
  }

  function handleOpenArchiveModal(targetUser) {
    setArchiveModalUser(targetUser);
  }

  async function handleConfirmArchive() {
    if (!archiveModalUser) return;
    setArchiving(true);
    try {
      await archiveUser(archiveModalUser.userId);
      setUsersList(prev =>
        prev.map(u =>
          u.userId === archiveModalUser.userId
            ? { ...u, isArchived: true, archivedAt: new Date().toISOString() }
            : u
        )
      );
      toast.success(`User "${archiveModalUser.fullName || archiveModalUser.email}" archived successfully.`);
      setArchiveModalUser(null);
      fetchAuditLogs().then(setAuditLogs).catch(() => {});
    } catch (err) {
      const msg = err.message || 'Failed to archive user account.';
      toast.error(msg);
    } finally {
      setArchiving(false);
    }
  }

  function handleOpenRestoreUserModal(targetUser) {
    setRestoreModalUser(targetUser);
  }

  async function handleConfirmRestoreUser() {
    if (!restoreModalUser) return;
    setRestoringUser(true);
    try {
      await restoreUser(restoreModalUser.userId);
      setUsersList(prev =>
        prev.map(u =>
          u.userId === restoreModalUser.userId
            ? { ...u, isArchived: false, archivedAt: null }
            : u
        )
      );
      toast.success(`User "${restoreModalUser.fullName || restoreModalUser.email}" restored successfully.`);
      setRestoreModalUser(null);
      fetchAuditLogs().then(setAuditLogs).catch(() => {});
    } catch (err) {
      const msg = err.message || 'Failed to restore user account.';
      toast.error(msg);
    } finally {
      setRestoringUser(false);
    }
  }

  function handleOpenArchiveHotelModal(targetHotel) {
    setArchiveModalHotel(targetHotel);
  }

  async function handleConfirmArchiveHotel() {
    if (!archiveModalHotel) return;
    setArchivingHotel(true);
    try {
      await archiveHotel(archiveModalHotel.hotelId);
      setHotels(prev =>
        prev.map(h =>
          String(h.hotelId || h.id) === String(archiveModalHotel.hotelId || archiveModalHotel.id)
            ? { ...h, isArchived: true, archivedAt: new Date().toISOString() }
            : h
        )
      );
      toast.success(`Property "${archiveModalHotel.hotelName}" archived successfully.`);
      setArchiveModalHotel(null);
      fetchHotels().then(setHotels).catch(() => {});
      fetchAuditLogs().then(setAuditLogs).catch(() => {});
    } catch (err) {
      const msg = err.message || 'Failed to archive property.';
      toast.error(msg);
    } finally {
      setArchivingHotel(false);
    }
  }

  function handleOpenRestoreHotelModal(targetHotel) {
    setRestoreModalHotel(targetHotel);
  }

  async function handleConfirmRestoreHotel() {
    if (!restoreModalHotel) return;
    setRestoringHotel(true);
    try {
      await restoreHotel(restoreModalHotel.hotelId);
      setHotels(prev =>
        prev.map(h =>
          String(h.hotelId || h.id) === String(restoreModalHotel.hotelId || restoreModalHotel.id)
            ? { ...h, isArchived: false, archivedAt: null }
            : h
        )
      );
      toast.success(`Property "${restoreModalHotel.hotelName}" restored successfully.`);
      setRestoreModalHotel(null);
      fetchHotels().then(setHotels).catch(() => {});
      fetchAuditLogs().then(setAuditLogs).catch(() => {});
    } catch (err) {
      const msg = err.message || 'Failed to restore property.';
      toast.error(msg);
    } finally {
      setRestoringHotel(false);
    }
  }

  async function handleStatusChange(complaintId, newStatus) {
    try {
      setUpdatingId(complaintId);
      await updateComplaintStatus(complaintId, newStatus);
      const updated = await fetchComplaints();
      setComplaints(updated);
      await loadData();
    } catch (err) {
      alert('Status update failed: ' + err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  // Month name constants
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // Derive available years from bookings
  const availableYears = useMemo(() => {
    const yearSet = new Set();
    yearSet.add(now.getFullYear());
    bookingsList.forEach(b => {
      const d = b.bookingDate || b.checkInDate || b.createdAt;
      if (d) {
        const y = new Date(d).getFullYear();
        if (!isNaN(y) && y >= 2020 && y <= 2030) yearSet.add(y);
      }
    });
    return [...yearSet].sort((a, b) => b - a);
  }, [bookingsList]);

  // Filter bookings by selected time period
  const { filteredBookings, adminPeriodLabel } = useMemo(() => {
    const filtered = bookingsList.filter(b => {
      const d = b.bookingDate || b.checkInDate || b.createdAt;
      if (!d) return true;
      const parsed = new Date(d);
      if (isNaN(parsed)) return true;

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
      return true; // allTime
    });

    let label = '';
    if (timePeriod === 'thisWeek') label = 'This Week';
    else if (timePeriod === 'thisMonth') label = `${MONTH_FULL[now.getMonth()]} ${now.getFullYear()}`;
    else if (timePeriod === 'thisYear') label = `Year ${now.getFullYear()}`;
    else if (timePeriod === 'custom') label = `${MONTH_FULL[selectedMonth]} ${selectedYear}`;
    else label = 'All Time';

    return { filteredBookings: filtered, adminPeriodLabel: label };
  }, [bookingsList, timePeriod, selectedYear, selectedMonth]);

  // Dynamic booking volume chart data based on time period — 100% Real DB Data
  const bookingVolumeData = useMemo(() => {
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
      buckets = ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5'];
      getBucketIndex = (parsed) => Math.min(4, Math.floor((parsed.getDate() - 1) / 7));
    }

    const result = buckets.map(b => ({ day: b, requests: 0, revenue: 0, bookingIds: [] }));

    filteredBookings.forEach(b => {
      const d = b.bookingDate || b.checkInDate || b.createdAt;
      if (d) {
        const parsed = new Date(d);
        if (!isNaN(parsed)) {
          const idx = getBucketIndex(parsed);
          if (idx >= 0 && idx < result.length) {
            result[idx].requests += 1;
            const bId = b.bookingId || b.id;
            if (bId != null) result[idx].bookingIds.push(bId);
            const nights = Math.max(1, (b.checkOutDate && b.checkInDate
              ? (new Date(b.checkOutDate) - new Date(b.checkInDate)) / (1000 * 60 * 60 * 24)
              : 2));
            const amt = Number(b.totalAmount) || (Number(b.pricePerNight || 0) * nights) || (Number(b.amount) || 0);
            result[idx].revenue += isNaN(amt) ? 0 : amt;
          }
        }
      }
    });

    return result;
  }, [filteredBookings, timePeriod]);

  // Sentiment counts and distributions with dynamic fallback from live reviews
  const sentimentCounts = useMemo(() => {
    const pos = metrics?.sentimentDistribution?.Positive ?? reviews.filter(r => (r.sentiment || '').toLowerCase() === 'positive').length;
    const neu = metrics?.sentimentDistribution?.Neutral ?? reviews.filter(r => (r.sentiment || '').toLowerCase() === 'neutral').length;
    const neg = metrics?.sentimentDistribution?.Negative ?? reviews.filter(r => (r.sentiment || '').toLowerCase() === 'negative').length;
    const total = pos + neu + neg || reviews.length;
    return {
      positive: pos,
      neutral: neu,
      negative: neg,
      total,
      positivePercentage: total > 0 ? Math.round((pos / total) * 100) : 0,
      neutralPercentage: total > 0 ? Math.round((neu / total) * 100) : 0,
      negativePercentage: total > 0 ? Math.round((neg / total) * 100) : 0,
    };
  }, [metrics, reviews]);

  const sentimentTotal = sentimentCounts.total;

  const sentimentPieData = useMemo(() => [
    { name: 'Positive', value: sentimentCounts.positive || 0, key: 'positive' },
    { name: 'Neutral', value: sentimentCounts.neutral || 0, key: 'neutral' },
    { name: 'Negative', value: sentimentCounts.negative || 0, key: 'negative' },
  ].filter(d => d.value > 0), [sentimentCounts]);

  const categoryBarData = useMemo(() => {
    if (metrics?.categoryDistribution && Object.keys(metrics.categoryDistribution).length > 0) {
      return Object.entries(metrics.categoryDistribution).map(([name, value]) => ({
        name: name.length > 12 ? name.slice(0, 12) + '…' : name,
        fullName: name,
        value
      }));
    }
    const counts = {};
    complaints.forEach(c => {
      const cat = c.category || c.predictedCategory || 'General';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({
      name: name.length > 12 ? name.slice(0, 12) + '…' : name,
      fullName: name,
      value
    }));
  }, [metrics, complaints]);

  // Sentiment filtered reviews & Top 10 ranking for Admin AI Sentiment
  const filteredSentimentReviews = useMemo(() => {
    if (!selectedSentimentFilter || selectedSentimentFilter === 'all') {
      return reviews;
    }
    return reviews.filter(r => (r.sentiment || '').toLowerCase() === selectedSentimentFilter.toLowerCase());
  }, [reviews, selectedSentimentFilter]);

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

  const SENTIMENT_REVIEWS_PER_PAGE = 6;

  const displayedSentimentReviews = useMemo(() => {
    if (sentimentViewMode === 'top10') {
      return top10SentimentReviews;
    }
    const startIndex = (sentimentReviewsPage - 1) * SENTIMENT_REVIEWS_PER_PAGE;
    return filteredSentimentReviews.slice(startIndex, startIndex + SENTIMENT_REVIEWS_PER_PAGE);
  }, [sentimentViewMode, top10SentimentReviews, filteredSentimentReviews, sentimentReviewsPage]);

  const totalSentimentReviewsPages = useMemo(() => {
    if (sentimentViewMode === 'top10') return 1;
    return Math.max(1, Math.ceil(filteredSentimentReviews.length / SENTIMENT_REVIEWS_PER_PAGE));
  }, [sentimentViewMode, filteredSentimentReviews.length]);

  const handleSelectSentiment = (sentiment, viewMode = 'top10') => {
    setSelectedSentimentFilter(sentiment);
    setSentimentViewMode(viewMode);
    setSentimentReviewsPage(1);
    setTimeout(() => {
      document.getElementById('admin-verified-reviews-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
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

  const BertSentimentBreakdownTooltip = ({ active, payload }) => {
    if (!active) return null;
    const currentName = payload && payload.length
      ? (payload[0]?.name || payload[0]?.payload?.name || '').toLowerCase()
      : (hoveredSentiment || null);

    return (
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-3.5 font-['Inter',sans-serif] text-xs w-[260px] pointer-events-none z-50 animate-fade-in select-none">
        <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-100">
          <span className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5 whitespace-nowrap">
            <Brain className="w-4 h-4 text-[#2563eb] shrink-0" />
            BERT Sentiment Polarity
          </span>
          <span className="font-black text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100 shrink-0 whitespace-nowrap">
            Total: {sentimentCounts.total}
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
            <div className="flex items-center gap-1.5">
              <span className="font-black text-emerald-700 text-xs">{sentimentCounts.positive}</span>
              <span className="text-[10px] text-slate-400 font-semibold">({sentimentCounts.positivePercentage}%)</span>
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
            <div className="flex items-center gap-1.5">
              <span className="font-black text-amber-700 text-xs">{sentimentCounts.neutral}</span>
              <span className="text-[10px] text-slate-400 font-semibold">({sentimentCounts.neutralPercentage}%)</span>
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
            <div className="flex items-center gap-1.5">
              <span className="font-black text-rose-700 text-xs">{sentimentCounts.negative}</span>
              <span className="text-[10px] text-slate-400 font-semibold">({sentimentCounts.negativePercentage}%)</span>
            </div>
          </div>
        </div>

        <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
          <span>Verified Guest Reviews</span>
          <span className="font-bold text-slate-600">Softmax Distribution</span>
        </div>
      </div>
    );
  };

  const handleSelectCategory = (categoryName) => {
    setComplaintsCategoryFilter(prev => (prev === categoryName ? 'all' : categoryName));
    setComplaintsPage(1);
    setTimeout(() => {
      document.getElementById('complaints-triage-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  // ── Real-time Computed KPI Metrics from Database ──
  const totalProperties = useMemo(() => {
    const activeHotels = hotels.filter(h => !h.isArchived);
    return activeHotels.length || (metrics?.totalHotels || 0);
  }, [hotels, metrics]);

  // All-time total revenue from DB bookings
  const totalRevenue = useMemo(() => {
    return bookingsList.reduce((sum, b) => {
      if ((b.status || '').toLowerCase() === 'cancelled') return sum;
      const nights = Math.max(1, (b.checkOutDate && b.checkInDate
        ? (new Date(b.checkOutDate) - new Date(b.checkInDate)) / (1000 * 60 * 60 * 24)
        : 2));
      const amt = Number(b.totalAmount) || (Number(b.pricePerNight || 0) * nights) || (Number(b.amount) || 0);
      return sum + (isNaN(amt) ? 0 : amt);
    }, 0);
  }, [bookingsList]);

  // Selected period revenue from filtered DB bookings
  const periodRevenue = useMemo(() => {
    return filteredBookings.reduce((sum, b) => {
      if ((b.status || '').toLowerCase() === 'cancelled') return sum;
      const nights = Math.max(1, (b.checkOutDate && b.checkInDate
        ? (new Date(b.checkOutDate) - new Date(b.checkInDate)) / (1000 * 60 * 60 * 24)
        : 2));
      const amt = Number(b.totalAmount) || (Number(b.pricePerNight || 0) * nights) || (Number(b.amount) || 0);
      return sum + (isNaN(amt) ? 0 : amt);
    }, 0);
  }, [filteredBookings]);

  const activeBookingsCount = useMemo(() => {
    return bookingsList.filter(b =>
      (b.status || '').toLowerCase() !== 'cancelled'
    ).length;
  }, [bookingsList]);

  const periodActiveBookingsCount = useMemo(() => {
    return filteredBookings.filter(b =>
      (b.status || '').toLowerCase() !== 'cancelled'
    ).length;
  }, [filteredBookings]);

  const periodCancelledCount = useMemo(() => {
    return filteredBookings.filter(b =>
      (b.status || '').toLowerCase() === 'cancelled'
    ).length;
  }, [filteredBookings]);

  const avgRating = useMemo(() => {
    if (metrics?.averageRating) return metrics.averageRating;
    if (reviews.length > 0) {
      const avg = reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length;
      return Math.round(avg * 10) / 10;
    }
    return 0;
  }, [reviews, metrics]);

  const totalReviewsCount = metrics?.totalReviews || reviews.length;

  // Format revenue for display
  const formatRevenue = (amount) => {
    if (amount >= 1000000) return `₱${(amount / 1000000).toFixed(1)}M`;
    if (amount >= 10000) return `₱${(amount / 1000).toFixed(1)}k`;
    return `₱${amount.toLocaleString()}`;
  };

  // Build dynamic Recent Activity from real data
  const recentActivity = useMemo(() => {
    const items = [];

    // Add audit log entries (logins, actions)
    auditLogs.slice(0, 10).forEach(log => {
      const logDate = new Date(log.logDate || log.loginTime || log.timestamp || log.createdAt);
      items.push({
        type: log.action?.toLowerCase().includes('login') ? 'login'
            : log.action?.toLowerCase().includes('archive') ? 'archive'
            : log.action?.toLowerCase().includes('booking') ? 'booking'
            : 'action',
        title: log.action || 'System Action',
        subtitle: `by ${log.fullName || log.username || log.userName || 'System Admin'} • ${log.role || 'Admin'}`,
        detail: log.details || '',
        date: logDate,
        color: log.action?.toLowerCase().includes('login') ? '#2563eb'
             : log.action?.toLowerCase().includes('archive') ? '#f59e0b'
             : '#10b981'
      });
    });

    // Add recent bookings
    bookingsList.slice(0, 8).forEach(b => {
      const bDate = new Date(b.bookingDate || b.checkInDate || b.createdAt);
      const amt = Number(b.totalAmount) || (Number(b.pricePerNight || 0) * 2);
      items.push({
        type: 'booking',
        title: `Booking #${b.bookingId || b.id} — ₱${amt.toLocaleString()}`,
        subtitle: `by ${b.guestName || b.userName || 'Guest'} • ${b.status || 'Confirmed'}`,
        detail: b.hotelName ? `${b.hotelName}${b.roomTypeName ? ` (${b.roomTypeName})` : ''}` : '',
        date: bDate,
        color: '#2563eb'
      });
    });

    // Add recent reviews
    (metrics?.recentReviews || reviews.slice(0, 5)).forEach(r => {
      const rDate = new Date(r.reviewDate || r.createdAt || r.date);
      items.push({
        type: 'review',
        title: `${r.rating || r.Rating || 5}-Star Review`,
        subtitle: `by ${r.guestName || r.userName || r.author || 'Guest'}`,
        detail: r.comment ? `"${r.comment.length > 50 ? r.comment.slice(0, 50) + '…' : r.comment}"` : (r.hotelName || ''),
        date: rDate,
        color: (r.sentiment || r.Sentiment || '').toLowerCase() === 'negative' ? '#ef4444' : '#10b981'
      });
    });

    // Add recent feedback
    (metrics?.recentComplaints || complaints.slice(0, 5)).forEach(c => {
      const cDate = new Date(c.createdDate || c.complaintDate || c.feedbackDate || c.createdAt);
      items.push({
        type: 'feedback',
        title: `Feedback: ${c.title || c.category || 'Issue'}`,
        subtitle: `by ${c.guestName || 'Guest'} • ${c.status}`,
        detail: c.hotelName || c.description || '',
        date: cDate,
        color: c.urgency?.toLowerCase() === 'high' ? '#ef4444' : '#f59e0b'
      });
    });

    // Sort by date (newest first) and take top 5
    return items
      .filter(i => !isNaN(i.date?.getTime()))
      .sort((a, b) => b.date - a.date)
      .slice(0, 5);
  }, [auditLogs, bookingsList, reviews, complaints, metrics]);

  // Helper: relative time
  const relativeTime = (date) => {
    if (!date || isNaN(date.getTime())) return '';
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 30) return `${diffDay}d ago`;
    return date.toLocaleDateString();
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className="flex min-h-screen bg-[#f8fafc] font-['Inter',sans-serif] text-slate-800 antialiased selection:bg-blue-100 selection:text-blue-900">
      
      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ─────────────────────────────────────────────────────────────
          LEFT SIDEBAR (Matches Screenshot Reference Exactly)
      ───────────────────────────────────────────────────────────── */}
      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen z-50 w-[260px] flex flex-col justify-between bg-white border-r border-slate-100 px-4 py-6 transition-transform duration-200 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Brand Logo */}
          <div className="flex items-center justify-between px-2 mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-slate-100 shadow-md shadow-blue-500/10 flex items-center justify-center bg-[#1a2332] shrink-0">
                <img src="/logo.png" alt="AnaCom Logo" className="w-[120%] h-[120%] max-w-none object-cover" />
              </div>
              <span className="font-['Inter',sans-serif] text-xl font-black tracking-tight text-[#2563eb]">
                AnaCom
              </span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Items List Grouped by Section */}
          <nav className="flex-1 space-y-3.5 overflow-y-auto pr-1">
            {NAV_SECTIONS.map((section, sIdx) => (
              <div key={section.category || sIdx} className="space-y-0.5">
                {section.category && (
                  <p className="px-3.5 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 select-none">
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
                      className={`group flex items-center gap-3 px-3.5 py-2 rounded-xl font-['Inter',sans-serif] text-xs font-semibold transition-all duration-150 no-underline ${
                        isActive
                          ? 'bg-white text-[#2563eb] shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-slate-100 font-bold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50/80'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 transition-colors shrink-0 ${
                          isActive ? 'text-[#2563eb]' : 'text-slate-400 group-hover:text-slate-600'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* User Profile Card & Sign Out */}
          <div className="pt-3 border-t border-slate-100 space-y-2 shrink-0">
            <div className="bg-slate-50/80 border border-slate-200/60 rounded-xl p-3 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#2563eb] flex items-center justify-center shrink-0 font-bold text-xs overflow-hidden border border-blue-100">
                {user?.profilePictureUrl ? (
                  <img src={user.profilePictureUrl} alt={user?.fullName || 'Admin'} className="w-full h-full object-cover" />
                ) : (
                  user?.fullName?.charAt(0)?.toUpperCase() || 'A'
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 truncate leading-tight">
                  {user?.fullName || 'System Admin'}
                </p>
                <p className="font-['Inter',sans-serif] text-[10px] text-slate-400 truncate font-medium mt-0.5">
                  {user?.email || 'admin@anacom.com'}
                </p>
              </div>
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

      {/* ─────────────────────────────────────────────────────────────
          MAIN CONTENT AREA
      ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        
        {/* Header Bar */}
        <header className="px-6 lg:px-10 pt-8 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-slate-500 hover:text-slate-900 hover:bg-white rounded-xl shadow-xs border border-slate-200/60"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              {!['properties', 'bookings', 'users'].includes(activeTab) && (
                <>
                  <h1 className="font-['Inter',sans-serif] text-xl font-black tracking-tight text-slate-900">
                    {activeTab === 'dashboard' && 'Platform Overview'}
                    {activeTab === 'sentiment' && 'AI Sentiment Intelligence'}
                    {activeTab === 'loyalty' && 'Loyalty Rewards Program'}
                    {activeTab === 'security' && 'Security & Audit Logs'}
                    {activeTab === 'payments' && 'Payments & Transactions'}
                    {activeTab === 'nlp-tester' && 'BERT NLP Testing Laboratory'}
                  </h1>
                  <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                    {activeTab === 'dashboard' && "Monitor your luxury booking platform's performance"}
                    {activeTab === 'sentiment' && 'BERT-powered review sentiment analysis and automatic feedback classification'}
                    {activeTab === 'loyalty' && 'Configure member tiers, points multipliers, and reward perks'}
                    {activeTab === 'security' && 'System audit trails, JWT tokens, and security settings'}
                    {activeTab === 'payments' && 'Review transactions, room revenues, and tax compliance'}
                    {activeTab === 'nlp-tester' && 'Interactive BERT sentiment analysis and multilingual translation engine'}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Notification Bell with Badge */}
            <div className="relative">
              <button
                onClick={() => navigate('/admin/security')}
                className="w-10 h-10 bg-white rounded-2xl border border-slate-100 shadow-[0_4px_16px_rgba(0,0,0,0.02)] flex items-center justify-center text-slate-500 hover:text-slate-900 transition-all cursor-pointer relative"
              >
                <Bell className="w-4 h-4 text-slate-600" />
                {unreadCount > 0 ? (
                  <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
                ) : (
                  <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Dashboard Content Container */}
        <div className="px-6 lg:px-10 pb-12 pt-2 space-y-6">

          {/* ═════════════════════════════════════════════════════════
              TAB: DASHBOARD (Exact Screen from Reference Image)
          ═════════════════════════════════════════════════════════ */}
          {activeTab === 'dashboard' && (
            <>
              {/* 4 KPI Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                
                {/* 1. Total Properties */}
                <div
                  onClick={() => navigate('/admin/properties')}
                  className="bg-white/85 backdrop-blur-xl border border-white/90 hover:border-blue-200/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 group-hover:text-[#2563eb] transition-colors">
                        Total Properties
                      </span>
                      <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                        {totalProperties}
                      </h3>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <Building2 className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{hotels.filter(h => !h.isArchived).length} active</span>
                    <span className="text-slate-400 font-medium ml-1">{hotels.filter(h => h.isArchived).length} archived</span>
                  </div>
                </div>

                {/* 2. Platform Revenue */}
                <div
                  onClick={() => navigate('/admin/payments')}
                  className="bg-white/85 backdrop-blur-xl border border-white/90 hover:border-blue-200/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(37,99,235,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 group-hover:text-[#2563eb] transition-colors">
                        Platform Revenue
                      </span>
                      <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2" title={timePeriod === 'allTime' ? `Total: ₱${totalRevenue.toLocaleString()}` : `${adminPeriodLabel}: ₱${periodRevenue.toLocaleString()} (All-Time: ₱${totalRevenue.toLocaleString()})`}>
                        {formatRevenue(timePeriod === 'allTime' ? totalRevenue : periodRevenue)}
                      </h3>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0 font-black text-base group-hover:scale-110 transition-transform">
                      ₱
                    </div>
                  </div>
                  <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{filteredBookings.length} bookings</span>
                    <span className="text-slate-400 font-medium ml-1">
                      {timePeriod === 'allTime' ? 'all-time' : adminPeriodLabel}
                    </span>
                  </div>
                </div>

                {/* 3. Active Bookings */}
                <div
                  onClick={() => navigate('/admin/bookings')}
                  className="bg-white/85 backdrop-blur-xl border border-white/90 hover:border-indigo-200/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(99,102,241,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 group-hover:text-[#6366f1] transition-colors">
                        Active Bookings
                      </span>
                      <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                        {timePeriod === 'allTime' ? activeBookingsCount : periodActiveBookingsCount}
                      </h3>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[#f5f3ff] text-[#6366f1] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <Activity className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>
                      {timePeriod === 'allTime'
                        ? `${bookingsList.filter(b => (b.status || '').toLowerCase() === 'cancelled').length} cancelled`
                        : `${periodCancelledCount} cancelled`}
                    </span>
                    <span className="text-slate-400 font-medium ml-1">
                      of {timePeriod === 'allTime' ? bookingsList.length : filteredBookings.length} {timePeriod === 'allTime' ? 'total' : 'in period'}
                    </span>
                  </div>
                </div>

                {/* 4. Average Rating */}
                <div
                  onClick={() => navigate('/admin/sentiment')}
                  className="bg-white/85 backdrop-blur-xl border border-white/90 hover:border-amber-200/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(245,158,11,0.08)] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 group-hover:text-[#f59e0b] transition-colors">
                        Average Rating
                      </span>
                      <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">
                        {avgRating > 0 ? avgRating.toFixed(1) : '—'}
                      </h3>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[#fefce8] text-[#f59e0b] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <Star className="w-5 h-5 fill-current" />
                    </div>
                  </div>
                  <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{totalReviewsCount} verified reviews</span>
                    <span className="text-slate-400 font-medium ml-1">
                      ({sentimentPieData.find(s => s.name === 'Positive')?.value || 0} positive)
                    </span>
                  </div>
                </div>
              </div>

              {/* Main Section: Booking Volume Chart (Full Width) */}
              <div className="grid grid-cols-1 gap-5">
                
                {/* Booking Volume Area Chart */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                        Booking Volume
                      </h2>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                        Daily booking requests across all properties
                      </p>
                    </div>

                    {/* Time Period Filter */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowTimePicker(!showTimePicker)}
                        className="font-['Inter',sans-serif] text-xs font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#2563eb]" />
                        <span>{adminPeriodLabel}</span>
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
                                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                                    timePeriod === p.id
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
                              {filteredBookings.length} bookings in period
                            </span>
                            <span className="text-[10px] font-bold text-[#2563eb]">
                              {adminPeriodLabel}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Recharts Area Chart Matching Screenshot Blue Spline */}
                  <div className="w-full h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={bookingVolumeData}
                        margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                        className="cursor-pointer"
                        onClick={(state) => {
                          const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                          const bucket = idx >= 0
                            ? bookingVolumeData[idx]
                            : bookingVolumeData.find(b => b.day === state?.activeLabel);
                          if (bucket) {
                            navigate(`/admin/bookings?period=${encodeURIComponent(bucket.day)}`, {
                              state: {
                                periodFilterLabel: `${bucket.day} (${adminPeriodLabel})`,
                                bookingIds: bucket.bookingIds,
                              },
                            });
                          } else {
                            navigate('/admin/bookings');
                          }
                        }}
                      >
                        <defs>
                          <linearGradient id="bookingGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#2563eb" stopOpacity={0.35} />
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
                          dataKey="requests"
                          name="Requests"
                          stroke="#2563eb"
                          strokeWidth={3}
                          fillOpacity={1}
                          fill="url(#bookingGradient)"
                          style={{ cursor: 'pointer' }}
                          activeDot={{
                            r: 6,
                            fill: '#2563eb',
                            stroke: '#fff',
                            strokeWidth: 2,
                            style: { cursor: 'pointer' },
                            onClick: (e, dotData) => {
                              e?.stopPropagation?.();
                              const bucket = dotData?.payload;
                              if (bucket) {
                                navigate(`/admin/bookings?period=${encodeURIComponent(bucket.day)}`, {
                                  state: {
                                    periodFilterLabel: `${bucket.day} (${adminPeriodLabel})`,
                                    bookingIds: bucket.bookingIds,
                                  },
                                });
                              } else {
                                navigate('/admin/bookings');
                              }
                            },
                          }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* BERT Sentiment Polarity Pie Chart + Automated Issue Categorization Bar Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

                {/* BERT Sentiment Polarity Pie Chart */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                  <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
                    <div>
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900 mb-0.5">
                        BERT Sentiment Polarity
                      </h2>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                        NLP sentiment distribution from verified guest reviews
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/admin/sentiment?sentiment=all', { state: { sentimentFilter: 'all' } })}
                      className="font-['Inter',sans-serif] text-xs font-black text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-full border border-blue-100 transition-colors cursor-pointer"
                    >
                      {sentimentCounts.total} Reviews
                    </button>
                  </div>

                  <div className="flex items-center justify-center">
                    <div className="w-[220px] h-[220px] relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={sentimentPieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={95}
                            paddingAngle={3}
                            dataKey="value"
                            labelLine={false}
                            label={renderSentimentSliceLabel}
                            animationBegin={0}
                            animationDuration={800}
                            style={{ cursor: 'pointer' }}
                            onClick={(entry) => {
                              const key = (entry?.key || entry?.name || entry?.payload?.key || '').toLowerCase();
                              if (key) {
                                navigate(`/admin/sentiment?sentiment=${key}`, { state: { sentimentFilter: key } });
                              }
                            }}
                          >
                            {sentimentPieData.map((entry, i) => (
                              <Cell
                                key={i}
                                fill={entry.key === 'positive' ? TOKENS.positive : entry.key === 'neutral' ? TOKENS.neutral : TOKENS.negative}
                                stroke="#fff"
                                strokeWidth={2}
                                style={{ cursor: 'pointer' }}
                                className="transition-opacity hover:opacity-85 cursor-pointer"
                                onClick={(e) => {
                                  e?.stopPropagation?.();
                                  navigate(`/admin/sentiment?sentiment=${entry.key}`, { state: { sentimentFilter: entry.key } });
                                }}
                              />
                            ))}
                          </Pie>
                          <Tooltip content={<BertSentimentBreakdownTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                      {/* Center Total Label */}
                      <button
                        type="button"
                        onClick={() => navigate('/admin/sentiment?sentiment=all', { state: { sentimentFilter: 'all' } })}
                        className="absolute inset-0 m-auto w-24 h-24 rounded-full flex flex-col items-center justify-center cursor-pointer group hover:scale-105 transition-transform"
                        title="View all reviews in AI Sentiment"
                      >
                        <span className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 group-hover:text-blue-600 leading-none transition-colors">{sentimentCounts.total}</span>
                        <span className="font-['Inter',sans-serif] text-[10px] font-semibold text-slate-400 group-hover:text-blue-600 mt-0.5 transition-colors">Total</span>
                      </button>
                    </div>
                  </div>

                  {/* Legend */}
                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-3">
                    {[
                      { key: 'positive', label: 'Positive', count: sentimentCounts.positive, pct: sentimentCounts.positivePercentage, color: 'bg-emerald-500', text: 'text-emerald-700', hover: 'hover:bg-emerald-50/80 hover:border-emerald-200' },
                      { key: 'neutral', label: 'Neutral', count: sentimentCounts.neutral, pct: sentimentCounts.neutralPercentage, color: 'bg-amber-500', text: 'text-amber-700', hover: 'hover:bg-amber-50/80 hover:border-amber-200' },
                      { key: 'negative', label: 'Negative', count: sentimentCounts.negative, pct: sentimentCounts.negativePercentage, color: 'bg-rose-500', text: 'text-rose-700', hover: 'hover:bg-rose-50/80 hover:border-rose-200' },
                    ].map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => navigate(`/admin/sentiment?sentiment=${s.key}`, { state: { sentimentFilter: s.key } })}
                        className={`flex items-center gap-2 p-2 rounded-xl bg-slate-50/70 border border-transparent ${s.hover} transition-all cursor-pointer text-left`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${s.color} shrink-0`}></span>
                        <div className="min-w-0">
                          <span className="font-['Inter',sans-serif] text-[11px] font-bold text-slate-800 block">{s.label}</span>
                          <span className={`font-['Inter',sans-serif] text-[10px] font-black ${s.text}`}>{s.count} ({s.pct}%)</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Automated Issue Categorization Bar Chart */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
                      <div>
                        <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900 mb-0.5">
                          Automated Issue Categorization
                        </h2>
                        <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                          Multi-class NLP tagging of guest feedback
                        </p>
                      </div>
                    </div>

                    {/* Bar Chart */}
                    <div className="h-[220px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={categoryBarData}
                          barSize={26}
                          className="cursor-pointer"
                          onClick={(state) => {
                            const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                            const cat = idx >= 0
                              ? categoryBarData[idx]
                              : categoryBarData.find(c => c.name === state?.activeLabel || c.fullName === state?.activeLabel);
                            if (cat) {
                              const catName = cat.fullName || cat.name;
                              navigate(`/admin/sentiment?category=${encodeURIComponent(catName)}`, {
                                state: { categoryFilter: catName },
                              });
                            }
                          }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                          <XAxis
                            dataKey="name"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'Inter' }}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'Inter' }}
                            allowDecimals={false}
                          />
                          <Tooltip content={<CustomChartTooltip />} cursor={{ fill: 'rgba(37, 99, 235, 0.05)' }} />
                          <Bar
                            dataKey="value"
                            name="Volume"
                            radius={[6, 6, 0, 0]}
                            style={{ cursor: 'pointer' }}
                            onClick={(barData) => {
                              const catName = barData?.fullName || barData?.payload?.fullName || barData?.name || barData?.payload?.name;
                              if (catName) {
                                navigate(`/admin/sentiment?category=${encodeURIComponent(catName)}`, {
                                  state: { categoryFilter: catName },
                                });
                              }
                            }}
                          >
                            {categoryBarData.map((entry, i) => (
                              <Cell
                                key={i}
                                fill={TOKENS.categories[i % TOKENS.categories.length]}
                                style={{ cursor: 'pointer' }}
                                className="transition-opacity hover:opacity-85 cursor-pointer"
                                onClick={(e) => {
                                  e?.stopPropagation?.();
                                  const catName = entry.fullName || entry.name;
                                  navigate(`/admin/sentiment?category=${encodeURIComponent(catName)}`, {
                                    state: { categoryFilter: catName },
                                  });
                                }}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Category Legend */}
                  <div className="pt-3 mt-2 border-t border-slate-100">
                    <div className="flex flex-wrap gap-1.5">
                      {categoryBarData.map((cat, i) => {
                        const catName = cat.fullName || cat.name;
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => navigate(`/admin/sentiment?category=${encodeURIComponent(catName)}`, {
                              state: { categoryFilter: catName },
                            })}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-50 hover:bg-purple-50 border border-slate-100 hover:border-purple-200 text-[10px] font-bold text-slate-700 hover:text-purple-800 transition-colors cursor-pointer"
                          >
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: TOKENS.categories[i % TOKENS.categories.length] }}></span>
                            {catName} ({cat.value})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ═════════════════════════════════════════════════════════
              TAB: PROPERTIES & ROOMS
          ═════════════════════════════════════════════════════════ */}
          {/* ═════════════════════════════════════════════════════════
              TAB: PROPERTIES & ROOMS
          ═════════════════════════════════════════════════════════ */}
          {activeTab === 'properties' && (() => {
            const filteredHotels = hotels
              .filter((h) => {
                if (hotelFilter === 'active' && h.isArchived) return false;
                if (hotelFilter === 'archived' && !h.isArchived) return false;
                if (!hotelSearchQuery) return true;
                const q = hotelSearchQuery.toLowerCase();
                return (
                  h.hotelName?.toLowerCase().includes(q) ||
                  h.hotelType?.toLowerCase().includes(q) ||
                  h.city?.toLowerCase().includes(q) ||
                  h.country?.toLowerCase().includes(q)
                );
              })
              .sort((a, b) => {
                const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                if (dateA && dateB && dateA !== dateB) return dateB - dateA;
                return (b.hotelId || b.id || 0) - (a.hotelId || a.id || 0);
              });

            const HOTELS_PER_PAGE = 8;
            const totalHotelsPages = Math.max(1, Math.ceil(filteredHotels.length / HOTELS_PER_PAGE));
            const currentHotelsPage = Math.min(hotelsPage, totalHotelsPages);
            const paginatedHotels = filteredHotels.slice(
              (currentHotelsPage - 1) * HOTELS_PER_PAGE,
              currentHotelsPage * HOTELS_PER_PAGE
            );

            const activeCount = hotels.filter(h => !h.isArchived).length;
            const archivedCount = hotels.filter(h => h.isArchived).length;

            return (
              <div className="space-y-6">
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                    <div>
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                        Managed Properties
                      </h2>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                        {hotels.length} total listings across the platform • {activeCount} active, {archivedCount} archived
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      {/* Add Property Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setCreateHotelError('');
                          setCreateHotelSuccess('');
                          setShowCreateHotelModal(true);
                        }}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] shadow-sm shadow-blue-500/25 transition-all cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Property</span>
                      </button>

                      {/* Status Filter Tabs */}
                      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                        {[
                          { id: 'active', label: `Active (${activeCount})` },
                          { id: 'archived', label: `Archived (${archivedCount})` },
                        ].map(pill => (
                          <button
                            key={pill.id}
                            type="button"
                            onClick={() => {
                              setHotelFilter(pill.id);
                              setHotelsPage(1);
                            }}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              hotelFilter === pill.id
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-500 hover:text-slate-900'
                            }`}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>

                      {/* Search Bar */}
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={hotelSearchQuery}
                          onChange={(e) => {
                            setHotelSearchQuery(e.target.value);
                            setHotelsPage(1);
                          }}
                          placeholder="Search properties..."
                          className="pl-9 pr-4 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 w-full sm:w-56"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto mt-4">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th style={{ textAlign: 'left' }} className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-left !text-left">Property Name</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Type</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Location</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Rating</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">QR Check-in</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {paginatedHotels.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-12 text-center text-xs text-slate-400 font-medium">
                              No properties found matching your search and filter criteria.
                            </td>
                          </tr>
                        ) : (
                          paginatedHotels.map((h) => (
                            <tr key={h.hotelId} className="hover:bg-slate-50/50 transition-colors">
                              <td style={{ textAlign: 'left' }} className="py-3.5 px-4 text-xs font-semibold text-black text-left !text-left">
                                {h.hotelName}
                              </td>
                              <td className="py-3.5 px-4 text-xs font-medium text-black text-center">
                                {h.hotelType || 'Hotel'}
                              </td>
                              <td className="py-3.5 px-4 text-xs font-medium text-black text-center">
                                {h.city}, {h.country}
                              </td>
                              <td className="py-3.5 px-4 text-xs font-bold text-center">
                                {Number(h.rating) > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-amber-500 font-bold">
                                    ★ {Number(h.rating).toFixed(1)}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center text-slate-400 font-semibold bg-slate-100 px-2 py-0.5 rounded-full text-[11px]">
                                    New
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <button
                                  type="button"
                                  onClick={() => setQrHotelId(qrHotelId === h.hotelId ? null : h.hotelId)}
                                  className="text-xs font-semibold text-[#2563eb] hover:bg-[#eff6ff] px-2.5 py-1 rounded-lg transition-colors inline-flex items-center justify-center gap-1 cursor-pointer mx-auto"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  <span>{qrHotelId === h.hotelId ? 'Hide QR' : 'View QR'}</span>
                                </button>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5 mx-auto">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditHotelModal(h)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all cursor-pointer shadow-2xs"
                                    title="Edit Property Details"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-slate-600" />
                                    <span>Edit</span>
                                  </button>
                                  {h.isArchived ? (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenRestoreHotelModal(h)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/70 transition-all cursor-pointer shadow-2xs"
                                      title="Restore / Reactivate Property"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                                      <span>Restore</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenArchiveHotelModal(h)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 transition-all cursor-pointer shadow-2xs"
                                      title="Archive Property"
                                    >
                                      <Archive className="w-3.5 h-3.5 text-amber-600" />
                                      <span>Archive</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Controls */}
                  {totalHotelsPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                      <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                        Showing <span className="font-bold text-slate-900">{filteredHotels.length === 0 ? 0 : (currentHotelsPage - 1) * HOTELS_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentHotelsPage * HOTELS_PER_PAGE, filteredHotels.length)}</span> of <span className="font-bold text-slate-900">{filteredHotels.length}</span> properties
                      </p>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <button
                          type="button"
                          onClick={() => setHotelsPage(p => Math.max(p - 1, 1))}
                          disabled={currentHotelsPage === 1}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalHotelsPages }, (_, i) => i + 1)
                          .filter(p => p === 1 || p === totalHotelsPages || Math.abs(p - currentHotelsPage) <= 2)
                          .map((p, i, arr) => (
                            <React.Fragment key={p}>
                              {i > 0 && arr[i - 1] !== p - 1 && (
                                <span className="w-8 h-8 flex items-center justify-center text-xs font-bold text-slate-400 select-none">…</span>
                              )}
                              <button
                                type="button"
                                onClick={() => setHotelsPage(p)}
                                className={`w-8 h-8 flex items-center justify-center rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                                  currentHotelsPage === p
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
                          onClick={() => setHotelsPage(p => Math.min(p + 1, totalHotelsPages))}
                          disabled={currentHotelsPage === totalHotelsPages}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Next page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* QR Code Modal Display */}
                  {qrHotelId && (
                    <div className="mt-6 p-6 rounded-2xl bg-slate-50 border border-slate-200/80 text-center animate-fade-in-up">
                      <h4 className="text-sm font-extrabold text-slate-900 mb-1">
                        Guest Support & Complaint QR Code
                      </h4>
                      <p className="text-xs font-medium text-slate-500 mb-4">
                        Display this in rooms or front desk for instant during-stay guest reporting
                      </p>
                      <div className="inline-block p-4 bg-white rounded-2xl shadow-sm border border-slate-200">
                        <QRCodeSVG
                          value={`${window.location.origin}/complaint/access?hotelId=${qrHotelId}`}
                          size={180}
                          level="H"
                          fgColor="#0f172a"
                        />
                      </div>
                      <p className="text-xs font-mono font-bold text-slate-500 mt-3">
                        {window.location.origin}/complaint/access?hotelId={qrHotelId}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ═════════════════════════════════════════════════════════
              TAB: AI SENTIMENT & NLP
          ═════════════════════════════════════════════════════════ */}
          {activeTab === 'sentiment' && (() => {
            const filteredComplaints = complaints.filter((c) => {
              if (complaintsStatusFilter !== 'all') {
                if ((c.status || '').toLowerCase() !== complaintsStatusFilter.toLowerCase()) return false;
              }
              if (complaintsCategoryFilter !== 'all') {
                const compCat = (c.category || c.predictedCategory || '').toLowerCase();
                const filterCat = complaintsCategoryFilter.toLowerCase();
                if (!compCat.includes(filterCat) && !filterCat.includes(compCat)) return false;
              }
              if (!complaintsSearchQuery) return true;
              const q = complaintsSearchQuery.toLowerCase();
              return (
                c.description?.toLowerCase().includes(q) ||
                c.category?.toLowerCase().includes(q) ||
                c.guestName?.toLowerCase().includes(q) ||
                c.urgency?.toLowerCase().includes(q) ||
                c.sentiment?.toLowerCase().includes(q)
              );
            });

            const COMPLAINTS_PER_PAGE = 8;
            const totalComplaintsPages = Math.max(1, Math.ceil(filteredComplaints.length / COMPLAINTS_PER_PAGE));
            const currentComplaintsPage = Math.min(complaintsPage, totalComplaintsPages);
            const paginatedComplaints = filteredComplaints.slice(
              (currentComplaintsPage - 1) * COMPLAINTS_PER_PAGE,
              currentComplaintsPage * COMPLAINTS_PER_PAGE
            );

            const pendingCount = complaints.filter(c => (c.status || '').toLowerCase() === 'pending').length;
            const inProgressCount = complaints.filter(c => (c.status || '').toLowerCase() === 'in progress').length;
            const resolvedCount = complaints.filter(c => (c.status || '').toLowerCase() === 'resolved').length;

            return (
              <div className="space-y-6">
                
                {/* Top AI Sentiment & Category Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  
                  {/* ── Left Card: BERT Sentiment Polarity ── */}
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
                      <div>
                        <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900 mb-0.5">
                          BERT Sentiment Polarity
                        </h2>
                        <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                          Softmax distribution across verified guest feedback
                        </p>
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

                    {/* Donut Chart with clickable slices */}
                    <div
                      className="h-[220px] w-full mb-3 relative"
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
                            {selectedSentimentFilter === 'all' ? sentimentCounts.total : (
                              selectedSentimentFilter === 'positive' ? sentimentCounts.positive :
                              selectedSentimentFilter === 'neutral' ? sentimentCounts.neutral :
                              sentimentCounts.negative
                            )}
                          </span>
                          <span className="font-['Inter',sans-serif] text-[10px] font-extrabold text-slate-400 group-hover:text-blue-600 uppercase tracking-widest transition-colors">
                            {selectedSentimentFilter === 'all' ? 'Reviews' : `${selectedSentimentFilter}`}
                          </span>
                          <span className="text-[9px] font-bold text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                            View All
                          </span>
                        </div>
                      </div>

                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={sentimentPieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={88}
                            paddingAngle={sentimentCounts.total > 0 ? 4 : 0}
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
                            {sentimentPieData.map((entry, index) => {
                              const isSelected = selectedSentimentFilter === entry.name.toLowerCase();
                              const isHovered = hoveredSentiment === entry.name.toLowerCase();
                              const isDimmed = (selectedSentimentFilter !== 'all' && selectedSentimentFilter !== null && !isSelected && !isHovered) || (hoveredSentiment && !isHovered);
                              const fillColor = entry.name === 'Positive'
                                ? TOKENS.positive
                                : entry.name === 'Neutral'
                                ? TOKENS.neutral
                                : TOKENS.negative;
                              const strokeColor = entry.name === 'Positive'
                                ? '#047857'
                                : entry.name === 'Neutral'
                                ? '#b45309'
                                : '#b91c1c';

                              return (
                                <Cell
                                  key={index}
                                  fill={fillColor}
                                  opacity={isDimmed ? 0.35 : 1}
                                  stroke={isSelected || isHovered ? strokeColor : '#ffffff'}
                                  strokeWidth={isSelected || isHovered ? 3 : 2}
                                  style={{ cursor: 'pointer' }}
                                  className="transition-all hover:opacity-100 cursor-pointer"
                                  onMouseEnter={() => setHoveredSentiment(entry.name.toLowerCase())}
                                  onClick={(e) => {
                                    e?.stopPropagation?.();
                                    handleSelectSentiment(entry.name.toLowerCase(), 'top10');
                                  }}
                                />
                              );
                            })}
                          </Pie>
                          <Tooltip
                            wrapperStyle={{ zIndex: 9999, pointerEvents: 'none' }}
                            allowEscapeViewBox={{ x: false, y: true }}
                            content={<BertSentimentBreakdownTooltip />}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Quick Numbers Bar: Displays total counts of positive, neutral, and negative */}
                    <div className="grid grid-cols-3 gap-2 mb-3 text-center">
                      <div 
                        onClick={() => handleSelectSentiment('positive', 'top10')}
                        onMouseEnter={() => setHoveredSentiment('positive')}
                        onMouseLeave={() => setHoveredSentiment(null)}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'positive' || hoveredSentiment === 'positive'
                            ? 'bg-emerald-100/90 border-emerald-400 shadow-2xs ring-1 ring-emerald-500/20'
                            : 'bg-emerald-50/70 hover:bg-emerald-100/70 border-emerald-100'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Positive</div>
                        <div className="text-base font-black text-emerald-700">{sentimentCounts.positive}</div>
                        <div className="text-[10px] font-semibold text-emerald-600">({sentimentCounts.positivePercentage}%)</div>
                      </div>

                      <div 
                        onClick={() => handleSelectSentiment('neutral', 'top10')}
                        onMouseEnter={() => setHoveredSentiment('neutral')}
                        onMouseLeave={() => setHoveredSentiment(null)}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'neutral' || hoveredSentiment === 'neutral'
                            ? 'bg-amber-100/90 border-amber-400 shadow-2xs ring-1 ring-amber-500/20'
                            : 'bg-amber-50/70 hover:bg-amber-100/70 border-amber-100'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Neutral</div>
                        <div className="text-base font-black text-amber-700">{sentimentCounts.neutral}</div>
                        <div className="text-[10px] font-semibold text-amber-600">({sentimentCounts.neutralPercentage}%)</div>
                      </div>

                      <div 
                        onClick={() => handleSelectSentiment('negative', 'top10')}
                        onMouseEnter={() => setHoveredSentiment('negative')}
                        onMouseLeave={() => setHoveredSentiment(null)}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'negative' || hoveredSentiment === 'negative'
                            ? 'bg-rose-100/90 border-rose-400 shadow-2xs ring-1 ring-rose-500/20'
                            : 'bg-rose-50/70 hover:bg-rose-100/70 border-rose-100'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-rose-800 uppercase tracking-wider">Negative</div>
                        <div className="text-base font-black text-rose-700">{sentimentCounts.negative}</div>
                        <div className="text-[10px] font-semibold text-rose-600">({sentimentCounts.negativePercentage}%)</div>
                      </div>
                    </div>

                    <p className="text-[11px] font-medium text-slate-500 mb-3 text-center">
                      Click a chart slice or sentiment below to view <strong className="font-bold text-slate-800">Top 10</strong> & <strong className="font-bold text-slate-800">All</strong> reviews.
                    </p>

                    {/* Interactive Legend with Top 10 and All buttons */}
                    <div className="space-y-2">
                      {/* Positive Card */}
                      <div
                        onClick={() => handleSelectSentiment('positive', 'top10')}
                        onMouseEnter={() => setHoveredSentiment('positive')}
                        onMouseLeave={() => setHoveredSentiment(null)}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'positive' || hoveredSentiment === 'positive'
                            ? 'bg-emerald-50 border-emerald-500 shadow-xs ring-2 ring-emerald-500/30'
                            : 'bg-emerald-50/50 hover:bg-emerald-50 border-emerald-100 hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-1.5">
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-xs"></div>
                            <span className="font-['Inter',sans-serif] text-xs font-bold text-emerald-950">Positive Feedback</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-['Inter',sans-serif] text-xs font-black text-emerald-800">{sentimentCounts.positivePercentage}%</span>
                            <span className="text-[10px] font-semibold text-emerald-700 bg-white/70 px-1.5 py-0.2 rounded border border-emerald-200">
                              {sentimentCounts.positive}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 pt-1 border-t border-emerald-200/50">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('positive', 'top10'); }}
                            className={`flex-1 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'positive' && sentimentViewMode === 'top10'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-white text-emerald-800 hover:bg-emerald-100/80 border border-emerald-200'
                            }`}
                          >
                            Top 10
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('positive', 'all'); }}
                            className={`flex-1 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'positive' && sentimentViewMode === 'all'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-white text-emerald-800 hover:bg-emerald-100/80 border border-emerald-200'
                            }`}
                          >
                            All ({sentimentCounts.positive})
                          </button>
                        </div>
                      </div>

                      {/* Neutral Card */}
                      <div
                        onClick={() => handleSelectSentiment('neutral', 'top10')}
                        onMouseEnter={() => setHoveredSentiment('neutral')}
                        onMouseLeave={() => setHoveredSentiment(null)}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'neutral' || hoveredSentiment === 'neutral'
                            ? 'bg-amber-50 border-amber-500 shadow-xs ring-2 ring-amber-500/30'
                            : 'bg-amber-50/50 hover:bg-amber-50 border-amber-100 hover:border-amber-300'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-1.5">
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-xs"></div>
                            <span className="font-['Inter',sans-serif] text-xs font-bold text-amber-950">Neutral Feedback</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-['Inter',sans-serif] text-xs font-black text-amber-800">{sentimentCounts.neutralPercentage}%</span>
                            <span className="text-[10px] font-semibold text-amber-700 bg-white/70 px-1.5 py-0.2 rounded border border-amber-200">
                              {sentimentCounts.neutral}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 pt-1 border-t border-amber-200/50">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('neutral', 'top10'); }}
                            className={`flex-1 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'neutral' && sentimentViewMode === 'top10'
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'bg-white text-amber-800 hover:bg-amber-100/80 border border-amber-200'
                            }`}
                          >
                            Top 10
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('neutral', 'all'); }}
                            className={`flex-1 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'neutral' && sentimentViewMode === 'all'
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'bg-white text-amber-800 hover:bg-amber-100/80 border border-amber-200'
                            }`}
                          >
                            All ({sentimentCounts.neutral})
                          </button>
                        </div>
                      </div>

                      {/* Negative Card */}
                      <div
                        onClick={() => handleSelectSentiment('negative', 'top10')}
                        onMouseEnter={() => setHoveredSentiment('negative')}
                        onMouseLeave={() => setHoveredSentiment(null)}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                          selectedSentimentFilter === 'negative' || hoveredSentiment === 'negative'
                            ? 'bg-rose-50 border-rose-500 shadow-xs ring-2 ring-rose-500/30'
                            : 'bg-rose-50/50 hover:bg-rose-50 border-rose-100 hover:border-rose-300'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-1.5">
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-xs"></div>
                            <span className="font-['Inter',sans-serif] text-xs font-bold text-rose-950">Negative Feedback</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-['Inter',sans-serif] text-xs font-black text-rose-800">{sentimentCounts.negativePercentage}%</span>
                            <span className="text-[10px] font-semibold text-rose-700 bg-white/70 px-1.5 py-0.2 rounded border border-rose-200">
                              {sentimentCounts.negative}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 pt-1 border-t border-rose-200/50">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('negative', 'top10'); }}
                            className={`flex-1 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'negative' && sentimentViewMode === 'top10'
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-white text-rose-800 hover:bg-rose-100/80 border border-rose-200'
                            }`}
                          >
                            Top 10
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSelectSentiment('negative', 'all'); }}
                            className={`flex-1 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer text-center ${
                              selectedSentimentFilter === 'negative' && sentimentViewMode === 'all'
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-white text-rose-800 hover:bg-rose-100/80 border border-rose-200'
                            }`}
                          >
                            All ({sentimentCounts.negative})
                          </button>
                        </div>
                      </div>

                      {/* All Reviews Row */}
                      <button
                        type="button"
                        onClick={() => handleSelectSentiment('all', 'top10')}
                        className={`w-full flex justify-between items-center p-2 rounded-xl text-left transition-all cursor-pointer ${
                          selectedSentimentFilter === 'all'
                            ? 'bg-blue-50 border-2 border-blue-500 shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100/80 border border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full bg-blue-600"></div>
                          <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-800">All Guest Reviews</span>
                        </div>
                        <span className="font-['Inter',sans-serif] text-xs font-black text-blue-700 bg-white px-2 py-0.5 rounded-lg border border-blue-100">
                          {sentimentCounts.total} Total
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* ── Right Card: Automated Issue Categorization ── */}
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
                        <div>
                          <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900 mb-0.5">
                            Automated Issue Categorization
                          </h2>
                          <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                            Multi-class NLP tagging of guest feedback
                          </p>
                        </div>
                        {complaintsCategoryFilter !== 'all' && (
                          <button
                            type="button"
                            onClick={() => handleSelectCategory('all')}
                            className="text-[11px] font-bold text-purple-600 hover:text-purple-800 bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded-lg border border-purple-100 transition-all cursor-pointer"
                          >
                            Reset Filter
                          </button>
                        )}
                      </div>

                      {/* Interactive Bar Chart */}
                      <div className="h-[220px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={categoryBarData}
                            barSize={26}
                            style={{ cursor: 'pointer' }}
                            onClick={(state) => {
                              const payload = state?.activePayload?.[0]?.payload;
                              const cat = payload?.fullName || payload?.name;
                              if (cat) {
                                handleSelectCategory(cat);
                              }
                            }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis
                              dataKey="name"
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'Inter' }}
                            />
                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'Inter' }}
                              allowDecimals={false}
                            />
                            <Tooltip content={<CustomChartTooltip />} />
                            <Bar
                              dataKey="value"
                              name="Volume"
                              radius={[6, 6, 0, 0]}
                              className="cursor-pointer"
                              style={{ cursor: 'pointer' }}
                              onClick={(entry) => {
                                const cat = entry?.payload?.fullName || entry?.payload?.name || entry?.fullName || entry?.name;
                                if (cat) {
                                  handleSelectCategory(cat);
                                }
                              }}
                            >
                              {categoryBarData.map((entry, i) => {
                                const catName = entry.fullName || entry.name;
                                const isSelected = complaintsCategoryFilter.toLowerCase() === catName.toLowerCase();
                                const isDimmed = complaintsCategoryFilter !== 'all' && !isSelected;
                                return (
                                  <Cell
                                    key={i}
                                    fill={TOKENS.categories[i % TOKENS.categories.length]}
                                    opacity={isDimmed ? 0.35 : 1}
                                    stroke={isSelected ? '#1e293b' : 'none'}
                                    strokeWidth={isSelected ? 2 : 0}
                                    style={{ cursor: 'pointer' }}
                                    className="transition-all hover:opacity-100 cursor-pointer"
                                    onClick={(e) => {
                                      e?.stopPropagation?.();
                                      handleSelectCategory(catName);
                                    }}
                                  />
                                );
                              })}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Interactive Category Chips below Bar Chart */}
                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-[11px] font-semibold text-slate-500 mb-2">
                        Click any category bar or chip to filter the Live Feedback Triage list:
                      </p>
                      <div className="flex flex-wrap gap-1.5 max-h-[85px] overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => handleSelectCategory('all')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                            complaintsCategoryFilter === 'all'
                              ? 'bg-purple-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          All ({complaints.length})
                        </button>
                        {categoryBarData.map((cat, i) => {
                          const isSelected = complaintsCategoryFilter.toLowerCase() === (cat.fullName || cat.name).toLowerCase();
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => handleSelectCategory(cat.fullName || cat.name)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-purple-600 text-white shadow-xs ring-2 ring-purple-400/40'
                                  : 'bg-purple-50/80 hover:bg-purple-100 text-purple-700 border border-purple-100'
                              }`}
                            >
                              <span>{cat.fullName || cat.name}</span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-purple-800 text-white' : 'bg-white text-purple-800'}`}>
                                {cat.value}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── Middle Card: Verified Guest Reviews Feed (Top 10 & All Reviews) ── */}
                <div id="admin-verified-reviews-section" className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                  <div className="pb-4 mb-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                          Verified Guest Reviews Breakdown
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
                          ? `Displaying Top 10 ${selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} guest reviews (ranked by star rating & BERT confidence)`
                          : `Showing all ${filteredSentimentReviews.length} ${selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} guest reviews`
                        }
                      </p>
                    </div>

                    {/* View Mode Controls: Top 10 vs All */}
                    <div className="flex items-center gap-2">
                      <div className="flex items-center bg-slate-100/80 p-1 rounded-xl border border-slate-200">
                        <button
                          type="button"
                          onClick={() => { setSentimentViewMode('top10'); setSentimentReviewsPage(1); }}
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
                          onClick={() => { setSentimentViewMode('all'); setSentimentReviewsPage(1); }}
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
                          <span className="hidden sm:inline">Reset</span>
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
                          Top 10 {selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} reviews ranked by guest rating and BERT NLP confidence score.
                        </span>
                      </div>
                      {filteredSentimentReviews.length > 10 && (
                        <button
                          type="button"
                          onClick={() => { setSentimentViewMode('all'); setSentimentReviewsPage(1); }}
                          className="text-xs font-bold text-blue-600 hover:text-blue-800 underline shrink-0 cursor-pointer"
                        >
                          View All {filteredSentimentReviews.length} →
                        </button>
                      )}
                    </div>
                  )}

                  {/* Review Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {displayedSentimentReviews.length > 0 ? displayedSentimentReviews.map((review, index) => {
                      const hotel = hotels.find(h => (h.id && h.id == review.hotelId) || (h.hotelId && h.hotelId == review.hotelId));
                      const isPositive = (review.sentiment || '').toLowerCase() === 'positive';
                      const isNegative = (review.sentiment || '').toLowerCase() === 'negative';
                      const rankNumber = sentimentViewMode === 'top10' ? index + 1 : ((sentimentReviewsPage - 1) * SENTIMENT_REVIEWS_PER_PAGE + index + 1);

                      return (
                        <div key={review.id || review.reviewId || index} className="bg-slate-50/50 rounded-2xl p-5 border border-slate-100 hover:border-slate-200 transition-colors flex flex-col justify-between">
                          <div>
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
                                  <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-900 block">{hotel?.name || hotel?.hotelName || 'Verified Hotel'}</span>
                                  <span className="font-['Inter',sans-serif] text-[11px] text-slate-500">By <span className="font-semibold text-slate-700">{review.userName || review.author || 'Guest'}</span></span>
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
                        </div>
                      );
                    }) : (
                      <div className="col-span-full text-center py-12 bg-white rounded-2xl border border-dashed border-slate-200">
                        <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                        <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-800">
                          No {selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} reviews found
                        </h3>
                        <p className="font-['Inter',sans-serif] text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                          No guest reviews currently match this sentiment filter.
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

                  {/* Footer Prompt when in Top 10 mode and more exist */}
                  {sentimentViewMode === 'top10' && filteredSentimentReviews.length > 10 && (
                    <div className="pt-4 mt-4 border-t border-slate-100 text-center">
                      <button
                        type="button"
                        onClick={() => { setSentimentViewMode('all'); setSentimentReviewsPage(1); }}
                        className="text-xs font-bold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1.5 cursor-pointer hover:underline"
                      >
                        <span>Displaying Top 10 of {filteredSentimentReviews.length} {selectedSentimentFilter !== 'all' ? selectedSentimentFilter : ''} reviews. Click to browse all {filteredSentimentReviews.length} reviews →</span>
                      </button>
                    </div>
                  )}

                  {/* Pagination Controls when in All mode */}
                  {sentimentViewMode === 'all' && totalSentimentReviewsPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                      <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                        Showing <span className="font-bold text-slate-900">{(sentimentReviewsPage - 1) * SENTIMENT_REVIEWS_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(sentimentReviewsPage * SENTIMENT_REVIEWS_PER_PAGE, filteredSentimentReviews.length)}</span> of <span className="font-bold text-slate-900">{filteredSentimentReviews.length}</span> reviews
                      </p>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setSentimentReviewsPage(p => Math.max(p - 1, 1))}
                          disabled={sentimentReviewsPage === 1}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalSentimentReviewsPages }, (_, i) => i + 1).map(page => (
                          <button
                            key={page}
                            onClick={() => setSentimentReviewsPage(page)}
                            className={`w-8 h-8 rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                              sentimentReviewsPage === page
                                ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-500/20'
                                : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {page}
                          </button>
                        ))}

                        <button
                          onClick={() => setSentimentReviewsPage(p => Math.min(p + 1, totalSentimentReviewsPages))}
                          disabled={sentimentReviewsPage === totalSentimentReviewsPages}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Next page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* ── Bottom Card: Live Feedback Triage Table ── */}
                <div id="complaints-triage-table" className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                          Live Feedback Triage
                        </h2>
                        {complaintsCategoryFilter !== 'all' && (
                          <span className="text-[11px] font-extrabold uppercase tracking-wide bg-purple-50 text-purple-700 px-2.5 py-0.5 rounded-full border border-purple-200 flex items-center gap-1.5">
                            <span>Category: {complaintsCategoryFilter} ({filteredComplaints.length})</span>
                            <button
                              type="button"
                              onClick={() => handleSelectCategory('all')}
                              className="hover:text-purple-900 cursor-pointer"
                              title="Clear category filter"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        )}
                      </div>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                        {complaintsCategoryFilter !== 'all'
                          ? `Displaying feedback tagged as "${complaintsCategoryFilter}" by NLP classification`
                          : 'Real-time guest feedback with BERT sentiment rating'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {/* Status Filter Buttons */}
                      <div className="flex items-center bg-slate-100/80 p-1 rounded-xl">
                        {[
                          { id: 'all', label: 'All', count: complaints.length },
                          { id: 'pending', label: 'Pending', count: pendingCount },
                          { id: 'in progress', label: 'In Progress', count: inProgressCount },
                          { id: 'resolved', label: 'Resolved', count: resolvedCount },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => { setComplaintsStatusFilter(tab.id); setComplaintsPage(1); }}
                            className={`px-3 py-1.5 rounded-lg font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                              complaintsStatusFilter === tab.id
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                          >
                            {tab.label} <span className="text-[11px] font-semibold opacity-60">({tab.count})</span>
                          </button>
                        ))}
                      </div>

                      {/* Search Bar */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search feedback..."
                          value={complaintsSearchQuery}
                          onChange={(e) => { setComplaintsSearchQuery(e.target.value); setComplaintsPage(1); }}
                          className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#2563eb] w-48 transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto mt-4">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Description</th>
                          <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Category</th>
                          <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Urgency</th>
                          <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Sentiment</th>
                          <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {paginatedComplaints.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-xs text-slate-400 font-medium">
                              No feedback found matching your criteria.
                            </td>
                          </tr>
                        ) : (
                          paginatedComplaints.map((c) => (
                            <tr key={c.complaintId} className="hover:bg-slate-50/50 transition-colors">
                              <td className="py-3.5 text-xs font-medium text-slate-700 max-w-[280px] truncate">
                                {c.description}
                              </td>
                              <td className="py-3.5">
                                <span className="text-xs font-semibold text-slate-700">
                                  {c.category || 'General'}
                                </span>
                              </td>
                              <td className="py-3.5">
                                <span
                                  className={`text-xs font-semibold ${
                                    c.urgency === 'High'
                                      ? 'text-rose-600'
                                      : c.urgency === 'Medium'
                                      ? 'text-amber-600'
                                      : 'text-emerald-600'
                                  }`}
                                >
                                  {c.urgency}
                                </span>
                              </td>
                              <td className="py-3.5">
                                <span
                                  className={`text-xs font-semibold ${
                                    c.sentiment === 'Positive'
                                      ? 'text-emerald-600'
                                      : c.sentiment === 'Negative'
                                      ? 'text-rose-600'
                                      : 'text-slate-600'
                                  }`}
                                >
                                  {c.sentiment || 'Evaluated'}
                                </span>
                              </td>
                              <td className="py-3.5">
                                <span className="text-xs font-semibold text-slate-700">
                                  {c.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Controls */}
                  {totalComplaintsPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                      <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                        Showing <span className="font-bold text-slate-900">{filteredComplaints.length === 0 ? 0 : (currentComplaintsPage - 1) * COMPLAINTS_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentComplaintsPage * COMPLAINTS_PER_PAGE, filteredComplaints.length)}</span> of <span className="font-bold text-slate-900">{filteredComplaints.length}</span> feedback entries
                      </p>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setComplaintsPage(p => Math.max(p - 1, 1))}
                          disabled={currentComplaintsPage === 1}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalComplaintsPages }, (_, i) => i + 1).map(page => (
                          <button
                            key={page}
                            type="button"
                            onClick={() => setComplaintsPage(page)}
                            className={`w-8 h-8 rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                              currentComplaintsPage === page
                                ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-500/20'
                                : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {page}
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => setComplaintsPage(p => Math.min(p + 1, totalComplaintsPages))}
                          disabled={currentComplaintsPage === totalComplaintsPages}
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
            );
          })()}

          {/* ═════════════════════════════════════════════════════════
              TAB: USERS MANAGEMENT
          ═════════════════════════════════════════════════════════ */}
          {activeTab === 'users' && (() => {
            const activeCount = usersList.filter(u => !u.isArchived).length;
            const archivedCount = usersList.filter(u => u.isArchived).length;

            const currentStatusUsers = usersList.filter(u => {
              if (userFilter === 'active' && u.isArchived) return false;
              if (userFilter === 'archived' && !u.isArchived) return false;
              return true;
            });
            const guestCount = currentStatusUsers.filter(u => u.role?.toLowerCase() === 'guest').length;
            const partnerCount = currentStatusUsers.filter(u => u.role?.toLowerCase() === 'partner').length;
            const adminCount = currentStatusUsers.filter(u => u.role?.toLowerCase() === 'admin').length;
            const allRoleCount = currentStatusUsers.length;

            const filteredUsers = usersList
              .filter((u) => {
                if (userFilter === 'active' && u.isArchived) return false;
                if (userFilter === 'archived' && !u.isArchived) return false;
                if (userRoleFilter !== 'all' && u.role?.toLowerCase() !== userRoleFilter.toLowerCase()) return false;
                if (!searchQuery) return true;
                const q = searchQuery.toLowerCase();
                return (
                  u.fullName?.toLowerCase().includes(q) ||
                  u.email?.toLowerCase().includes(q) ||
                  u.role?.toLowerCase().includes(q) ||
                  String(u.userId).includes(q)
                );
              })
              .sort((a, b) => {
                if (userRoleSort === 'asc') {
                  const roleCompare = (a.role || '').localeCompare(b.role || '');
                  if (roleCompare !== 0) return roleCompare;
                } else if (userRoleSort === 'desc') {
                  const roleCompare = (b.role || '').localeCompare(a.role || '');
                  if (roleCompare !== 0) return roleCompare;
                } else if (userRoleSort === 'priority') {
                  const priority = { admin: 1, partner: 2, staff: 3, guest: 4 };
                  const pA = priority[a.role?.toLowerCase()] || 99;
                  const pB = priority[b.role?.toLowerCase()] || 99;
                  if (pA !== pB) return pA - pB;
                } else if (userRoleSort === 'guest-first') {
                  const priority = { guest: 1, partner: 2, admin: 3, staff: 4 };
                  const pA = priority[a.role?.toLowerCase()] || 99;
                  const pB = priority[b.role?.toLowerCase()] || 99;
                  if (pA !== pB) return pA - pB;
                }
                const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                if (dateA && dateB && dateA !== dateB) return dateB - dateA;
                return (b.userId || 0) - (a.userId || 0);
              });

            const USERS_PER_PAGE = 8;
            const totalUsersPages = Math.max(1, Math.ceil(filteredUsers.length / USERS_PER_PAGE));
            const currentUsersPage = Math.min(usersPage, totalUsersPages);
            const paginatedUsers = filteredUsers.slice(
              (currentUsersPage - 1) * USERS_PER_PAGE,
              currentUsersPage * USERS_PER_PAGE
            );

            return (
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                      System Accounts
                    </h2>
                    <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                      {filteredUsers.length} {userRoleFilter === 'all' ? 'total' : userRoleFilter.toLowerCase()} accounts • {activeCount} active, {archivedCount} archived
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Add User Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setCreateUserError('');
                        setCreateUserSuccess('');
                        setShowCreateUserModal(true);
                        if (hotels.length === 0) fetchHotels().then(setHotels).catch(console.error);
                      }}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] shadow-sm shadow-blue-500/25 transition-all cursor-pointer shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Add System User</span>
                    </button>

                    {/* Search Bar */}
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setUsersPage(1);
                        }}
                        placeholder="Search accounts..."
                        className="pl-9 pr-4 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 w-full sm:w-56"
                      />
                    </div>
                  </div>
                </div>

                {/* Filter and Sort Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 pb-2 border-b border-slate-50">
                  {/* Role Filter Tabs (Guest default) */}
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    {[
                      { id: 'guest', label: `Guests (${guestCount})` },
                      { id: 'partner', label: `Partners (${partnerCount})` },
                      { id: 'admin', label: `Admins (${adminCount})` },
                      { id: 'all', label: `All Roles (${allRoleCount})` },
                    ].map(pill => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => {
                          setUserRoleFilter(pill.id);
                          setUsersPage(1);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          userRoleFilter === pill.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Sort Role Selector */}
                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 px-2.5 py-1 rounded-xl">
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-[11px] font-bold text-slate-500">Sort:</span>
                      <select
                        value={userRoleSort}
                        onChange={(e) => {
                          setUserRoleSort(e.target.value);
                          setUsersPage(1);
                        }}
                        className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer pr-1"
                      >
                        <option value="none">Newest First</option>
                        <option value="priority">Admin → Partner → Guest</option>
                        <option value="guest-first">Guest → Partner → Admin</option>
                        <option value="asc">Role (A-Z)</option>
                        <option value="desc">Role (Z-A)</option>
                      </select>
                    </div>

                    {/* Status Filter Tabs */}
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                      {[
                        { id: 'active', label: `Active (${activeCount})` },
                        { id: 'archived', label: `Archived (${archivedCount})` },
                      ].map(pill => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => {
                            setUserFilter(pill.id);
                            setUsersPage(1);
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            userFilter === pill.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto mt-4">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th style={{ textAlign: 'left' }} className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-left !text-left">Full Name</th>
                        <th style={{ textAlign: 'left' }} className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-left !text-left">Email Address</th>
                        <th
                          onClick={() => {
                            if (userRoleSort === 'none') setUserRoleSort('priority');
                            else if (userRoleSort === 'priority') setUserRoleSort('guest-first');
                            else if (userRoleSort === 'guest-first') setUserRoleSort('asc');
                            else if (userRoleSort === 'asc') setUserRoleSort('desc');
                            else setUserRoleSort('none');
                            setUsersPage(1);
                          }}
                          className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black cursor-pointer select-none hover:text-[#2563eb] transition-colors text-center"
                          title="Click to sort by Role"
                        >
                          <div className="flex items-center justify-center gap-1">
                            <span>Role</span>
                            <ArrowUpDown className={`w-3 h-3 ${userRoleSort !== 'none' ? 'text-[#2563eb]' : 'text-slate-400'}`} />
                          </div>
                        </th>
                        <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Status</th>
                        <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Joined</th>
                        <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {paginatedUsers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-xs text-slate-400 font-medium">
                            No accounts found matching your search and filter criteria.
                          </td>
                        </tr>
                      ) : (
                        paginatedUsers.map((u) => (
                          <tr key={u.userId} className="hover:bg-slate-50/50 transition-colors">
                            <td style={{ textAlign: 'left' }} className="py-3.5 px-4 text-xs font-semibold text-black text-left !text-left">
                              {u.fullName}
                            </td>
                            <td style={{ textAlign: 'left' }} className="py-3.5 px-4 text-xs font-medium text-black text-left !text-left">
                              {u.email}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-medium text-black capitalize text-center">
                              {u.role}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-medium text-black text-center">
                              {u.isArchived ? 'Archived' : 'Active'}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-medium text-black text-center">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <div className="flex items-center justify-center gap-1.5 mx-auto">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditUserModal(u)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all cursor-pointer shadow-2xs"
                                  title="Edit User Details"
                                >
                                  <Pencil className="w-3.5 h-3.5 text-slate-600" />
                                  <span>Edit</span>
                                </button>
                                {u.isArchived ? (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenRestoreUserModal(u)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/70 transition-all cursor-pointer shadow-2xs"
                                    title="Restore / Reactivate User"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                                    <span>Restore</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenArchiveModal(u)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 transition-all cursor-pointer shadow-2xs"
                                    title="Archive User Account"
                                  >
                                    <Archive className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Archive</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                {totalUsersPages > 1 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                    <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                      Showing <span className="font-bold text-slate-900">{filteredUsers.length === 0 ? 0 : (currentUsersPage - 1) * USERS_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentUsersPage * USERS_PER_PAGE, filteredUsers.length)}</span> of <span className="font-bold text-slate-900">{filteredUsers.length}</span> accounts
                    </p>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <button
                        type="button"
                        onClick={() => setUsersPage(p => Math.max(p - 1, 1))}
                        disabled={currentUsersPage === 1}
                        className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      {Array.from({ length: totalUsersPages }, (_, i) => i + 1)
                        .filter(p => p === 1 || p === totalUsersPages || Math.abs(p - currentUsersPage) <= 2)
                        .map((p, i, arr) => (
                          <React.Fragment key={p}>
                            {i > 0 && arr[i - 1] !== p - 1 && (
                              <span className="w-8 h-8 flex items-center justify-center text-xs font-bold text-slate-400 select-none">…</span>
                            )}
                            <button
                              type="button"
                              onClick={() => setUsersPage(p)}
                              className={`w-8 h-8 flex items-center justify-center rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                                currentUsersPage === p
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
                        onClick={() => setUsersPage(p => Math.min(p + 1, totalUsersPages))}
                        disabled={currentUsersPage === totalUsersPages}
                        className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        aria-label="Next page"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ═════════════════════════════════════════════════════════
              TAB: BOOKINGS
          ═════════════════════════════════════════════════════════ */}
          {activeTab === 'bookings' && (() => {
            const activePeriodIds = bookingPeriodFilter
              ? (bookingPeriodFilter.ids || bookingVolumeData.find(v => v.day === bookingPeriodFilter.label)?.bookingIds || null)
              : null;

            const tabFilteredBookings = bookingsList
              .filter((b) => {
                if (activePeriodIds && !activePeriodIds.includes(b.bookingId || b.id)) {
                  return false;
                }
                if (!bookingSearchQuery) return true;
                const q = bookingSearchQuery.toLowerCase();
                return (
                  b.hotelName?.toLowerCase().includes(q) ||
                  b.guestName?.toLowerCase().includes(q) ||
                  b.status?.toLowerCase().includes(q) ||
                  String(b.totalAmount).includes(q) ||
                  String(b.bookingId).includes(q)
                );
              })
              .sort((a, b) => {
                const dateA = a.bookingDate ? new Date(a.bookingDate).getTime() : (a.checkInDate ? new Date(a.checkInDate).getTime() : 0);
                const dateB = b.bookingDate ? new Date(b.bookingDate).getTime() : (b.checkInDate ? new Date(b.checkInDate).getTime() : 0);
                if (dateA && dateB && dateA !== dateB) return dateB - dateA;
                return (b.bookingId || 0) - (a.bookingId || 0);
              });

            const BOOKINGS_PER_PAGE = 8;
            const totalBookingsPages = Math.max(1, Math.ceil(tabFilteredBookings.length / BOOKINGS_PER_PAGE));
            const currentBookingsPage = Math.min(bookingsPage, totalBookingsPages);
            const paginatedBookings = tabFilteredBookings.slice(
              (currentBookingsPage - 1) * BOOKINGS_PER_PAGE,
              currentBookingsPage * BOOKINGS_PER_PAGE
            );

            return (
              <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                        Booking Logs
                      </h2>
                      {bookingPeriodFilter && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
                          <span>Period: {bookingPeriodFilter.label} ({tabFilteredBookings.length})</span>
                          <button
                            type="button"
                            onClick={() => {
                              setBookingPeriodFilter(null);
                              setBookingsPage(1);
                              navigate('/admin/bookings', { replace: true });
                            }}
                            className="hover:text-blue-950 cursor-pointer"
                            title="Clear period filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                    </div>
                    <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                      {bookingPeriodFilter
                        ? `Showing ${tabFilteredBookings.length} reservation${tabFilteredBookings.length === 1 ? '' : 's'} for ${bookingPeriodFilter.label}`
                        : `${bookingsList.length} total reservations • Live stay check-in states`}
                    </p>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={bookingSearchQuery}
                      onChange={(e) => {
                        setBookingSearchQuery(e.target.value);
                        setBookingsPage(1);
                      }}
                      placeholder="Search bookings..."
                      className="pl-9 pr-4 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 w-full sm:w-56"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto mt-4">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Property</th>
                        <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Guest</th>
                        <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Check-In</th>
                        <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Check-Out</th>
                        <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Amount</th>
                        <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black">Status</th>
                        <th className="pb-3 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {paginatedBookings.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-xs text-slate-400 font-medium">
                            No bookings found matching your search criteria.
                          </td>
                        </tr>
                      ) : (
                        paginatedBookings.map((b) => (
                          <tr key={b.bookingId} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-3.5 text-xs font-semibold text-black">
                              {b.hotelName || 'Grand Luxury Hotel'}
                            </td>
                            <td className="py-3.5 text-xs font-medium text-black">
                              {b.guestName || `User #${b.userId}`}
                            </td>
                            <td className="py-3.5 text-xs font-medium text-black">
                              {new Date(b.checkInDate).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 text-xs font-medium text-black">
                              {new Date(b.checkOutDate).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 font-mono text-xs font-bold text-black">
                              ₱{Number(b.totalAmount || 0).toLocaleString()}
                            </td>
                            <td className="py-3.5 text-xs font-medium text-black">
                              {b.status}
                            </td>
                            <td className="py-3.5 text-center">
                              <button
                                type="button"
                                onClick={() => setSelectedBookingDetails(b)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                {totalBookingsPages > 1 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                    <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                      Showing <span className="font-bold text-slate-900">{tabFilteredBookings.length === 0 ? 0 : (currentBookingsPage - 1) * BOOKINGS_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentBookingsPage * BOOKINGS_PER_PAGE, tabFilteredBookings.length)}</span> of <span className="font-bold text-slate-900">{tabFilteredBookings.length}</span> bookings
                    </p>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBookingsPage(p => Math.max(p - 1, 1))}
                        disabled={currentBookingsPage === 1}
                        className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      {Array.from({ length: totalBookingsPages }, (_, i) => i + 1).map(page => (
                        <button
                          key={page}
                          type="button"
                          onClick={() => setBookingsPage(page)}
                          className={`w-8 h-8 rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                            currentBookingsPage === page
                              ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-500/20'
                              : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {page}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => setBookingsPage(p => Math.min(p + 1, totalBookingsPages))}
                        disabled={currentBookingsPage === totalBookingsPages}
                        className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        aria-label="Next page"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ═════════════════════════════════════════════════════════
              TAB: LOYALTY REWARDS
          ═════════════════════════════════════════════════════════ */}
          {activeTab === 'loyalty' && (() => {
            /* ── Tier color mapping for visual distinction ── */
            const TIER_COLORS = [
              { bg: 'bg-gradient-to-br from-slate-100 to-slate-200', border: 'border-slate-300', text: 'text-slate-700', icon: 'text-slate-600', badge: 'bg-slate-100 text-slate-700', iconBg: 'bg-slate-200' },
              { bg: 'bg-gradient-to-br from-amber-50 to-amber-100', border: 'border-amber-300', text: 'text-amber-700', icon: 'text-amber-600', badge: 'bg-amber-100 text-amber-700', iconBg: 'bg-amber-200' },
              { bg: 'bg-gradient-to-br from-blue-50 to-indigo-100', border: 'border-blue-300', text: 'text-blue-700', icon: 'text-blue-600', badge: 'bg-blue-100 text-blue-700', iconBg: 'bg-blue-200' },
              { bg: 'bg-gradient-to-br from-purple-50 to-purple-100', border: 'border-purple-300', text: 'text-purple-700', icon: 'text-purple-600', badge: 'bg-purple-100 text-purple-700', iconBg: 'bg-purple-200' },
              { bg: 'bg-gradient-to-br from-emerald-50 to-emerald-100', border: 'border-emerald-300', text: 'text-emerald-700', icon: 'text-emerald-600', badge: 'bg-emerald-100 text-emerald-700', iconBg: 'bg-emerald-200' },
            ];
            const TIER_ICONS = [Award, Crown, Gem, Star, Gift];
            const getTierStyle = (idx) => TIER_COLORS[idx % TIER_COLORS.length];
            const getTierIcon = (idx) => TIER_ICONS[idx % TIER_ICONS.length];

            /* ── Stats computed from real data ── */
            const totalMembers = userLoyalties.length;
            const totalPointsIssued = userLoyalties.reduce((sum, m) => sum + (m.points || 0), 0);
            const avgDiscount = loyaltyTiers.length > 0
              ? (loyaltyTiers.reduce((s, t) => s + (t.discountPercent || 0), 0) / loyaltyTiers.length).toFixed(1)
              : '0';
            const activeTiersCount = loyaltyTiers.length;

            /* ── Members filtering & pagination ── */
            const filteredMembers = userLoyalties.filter(m => {
              if (loyaltyTierFilter !== 'all' && m.tierName !== loyaltyTierFilter) return false;
              if (loyaltyMembersSearch) {
                const q = loyaltyMembersSearch.toLowerCase();
                return (m.fullName?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q) || m.tierName?.toLowerCase().includes(q));
              }
              return true;
            });
            const MEMBERS_PER_PAGE = 8;
            const totalMembersPages = Math.max(1, Math.ceil(filteredMembers.length / MEMBERS_PER_PAGE));
            const currentMembersPage = Math.min(loyaltyMembersPage, totalMembersPages);
            const paginatedMembers = filteredMembers.slice(
              (currentMembersPage - 1) * MEMBERS_PER_PAGE,
              currentMembersPage * MEMBERS_PER_PAGE
            );

            /* ── Tier CRUD handlers ── */
            const openCreateTier = () => {
              setEditingTier(null);
              setTierForm({ tierName: '', minPoints: 0, discountPercent: 0 });
              setTierError('');
              setShowTierModal(true);
            };
            const openEditTier = (tier) => {
              setEditingTier(tier);
              setTierForm({ tierName: tier.tierName, minPoints: tier.minPoints, discountPercent: tier.discountPercent });
              setTierError('');
              setShowTierModal(true);
            };
            const handleSaveTier = async () => {
              if (!tierForm.tierName.trim()) { setTierError('Tier name is required'); return; }
              setSavingTier(true);
              setTierError('');
              try {
                if (editingTier) {
                  await updateLoyaltyTier(editingTier.tierId, tierForm);
                  toast.success(`Tier "${tierForm.tierName}" updated successfully`);
                } else {
                  await createLoyaltyTier(tierForm);
                  toast.success(`Tier "${tierForm.tierName}" created successfully`);
                }
                const tiers = await fetchLoyaltyTiers();
                setLoyaltyTiers(tiers);
                setShowTierModal(false);
              } catch (err) {
                setTierError(err.message || 'Failed to save tier');
                toast.error(err.message || 'Failed to save tier');
              } finally {
                setSavingTier(false);
              }
            };
            const handleDeleteTier = async () => {
              if (!deleteTierModal) return;
              setDeletingTier(true);
              try {
                await deleteLoyaltyTier(deleteTierModal.tierId);
                toast.success(`Tier "${deleteTierModal.tierName}" archived successfully`);
                const tiers = await fetchLoyaltyTiers();
                setLoyaltyTiers(tiers);
                setDeleteTierModal(null);
              } catch (err) {
                toast.error(err.message || 'Failed to delete tier');
              } finally {
                setDeletingTier(false);
              }
            };

            /* ── Adjust Points handler ── */
            const handleAdjustPoints = async () => {
              if (!adjustPointsModal) return;
              setSavingPoints(true);
              try {
                const newPoints = Math.max(0, adjustPointsValue);
                await updateUserLoyalty(adjustPointsModal.loyaltyId, {
                  tierId: 0, // auto-determine tier based on points
                  points: newPoints
                });
                toast.success(`Points for "${adjustPointsModal.fullName}" adjusted to ${newPoints.toLocaleString()}`);
                const members = await fetchUserLoyalties();
                setUserLoyalties(members);
                // Also refresh tiers in case counts changed
                const tiers = await fetchLoyaltyTiers();
                setLoyaltyTiers(tiers);
                setAdjustPointsModal(null);
              } catch (err) {
                toast.error(err.message || 'Failed to adjust points');
              } finally {
                setSavingPoints(false);
              }
            };

            /* ── Remove Member handler ── */
            const handleRemoveMember = async () => {
              if (!removeMemberModal) return;
              setRemovingMember(true);
              try {
                await deleteUserLoyalty(removeMemberModal.loyaltyId);
                toast.success(`Removed "${removeMemberModal.fullName}" from loyalty program`);
                const members = await fetchUserLoyalties();
                setUserLoyalties(members);
                setRemoveMemberModal(null);
              } catch (err) {
                toast.error(err.message || 'Failed to remove member');
              } finally {
                setRemovingMember(false);
              }
            };

            /* ── Tier distribution for chart ── */
            const tierDistribution = loyaltyTiers.map((tier, idx) => {
              const count = userLoyalties.filter(m => m.tierName === tier.tierName).length;
              return { name: tier.tierName, value: count, color: TOKENS.categories[idx % TOKENS.categories.length] };
            }).filter(t => t.value > 0);

            return (
              <div className="space-y-6">

                {/* ── KPI Summary Cards ── */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">Total Members</span>
                        <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">{totalMembers.toLocaleString()}</h3>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Enrolled guests</span>
                    </div>
                  </div>

                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">Total Points Issued</span>
                        <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">{totalPointsIssued.toLocaleString()}</h3>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#fef3c7] text-[#d97706] flex items-center justify-center shrink-0">
                        <Star className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-amber-500">
                      <Activity className="w-3.5 h-3.5" />
                      <span>Across all members</span>
                    </div>
                  </div>

                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">Avg. Tier Discount</span>
                        <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">{avgDiscount}%</h3>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#f5f3ff] text-[#6366f1] flex items-center justify-center shrink-0">
                        <Percent className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-indigo-500">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Mean tier benefit</span>
                    </div>
                  </div>

                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">Active Tiers</span>
                        <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1 mb-2">{activeTiersCount}</h3>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#ecfdf5] text-[#10b981] flex items-center justify-center shrink-0">
                        <Crown className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 font-['Inter',sans-serif] text-xs font-semibold text-emerald-500">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Configured tiers</span>
                    </div>
                  </div>
                </div>

                {/* ── Sub-Tab Navigation ── */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] overflow-hidden">
                  <div className="flex border-b border-slate-100">
                    {[
                      { id: 'overview', label: 'Overview', icon: LayoutGrid },
                      { id: 'tiers', label: 'Tier Management', icon: Crown },
                      { id: 'members', label: 'Members', icon: Users },
                    ].map(tab => {
                      const TabIcon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => { setLoyaltySubTab(tab.id); setLoyaltyMembersPage(1); }}
                          className={`flex items-center gap-2 px-6 py-3.5 font-['Inter',sans-serif] text-sm font-semibold transition-all border-b-2 cursor-pointer ${
                            loyaltySubTab === tab.id
                              ? 'border-[#2563eb] text-[#2563eb] bg-[#eff6ff]/50'
                              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <TabIcon className="w-4 h-4" />
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-6">

                    {/* ═══ SUB-TAB: OVERVIEW ═══ */}
                    {loyaltySubTab === 'overview' && (
                      <div className="space-y-6">
                        {/* Tier Cards Visual */}
                        <div>
                          <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <Award className="w-4 h-4 text-[#2563eb]" />
                            Loyalty Tier Structure
                          </h3>
                          {loadingLoyalty ? (
                            <div className="flex items-center justify-center py-12">
                              <RefreshCw className="w-5 h-5 animate-spin text-slate-400 mr-2" />
                              <span className="font-['Inter',sans-serif] text-sm text-slate-500">Loading tiers...</span>
                            </div>
                          ) : loyaltyTiers.length === 0 ? (
                            <div className="text-center py-12 text-slate-400">
                              <Award className="w-10 h-10 mx-auto mb-3 opacity-40" />
                              <p className="font-['Inter',sans-serif] text-sm">No loyalty tiers configured yet.</p>
                              <button onClick={openCreateTier} className="mt-3 text-[#2563eb] font-semibold text-sm hover:underline cursor-pointer">
                                + Create your first tier
                              </button>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {loyaltyTiers
                                .sort((a, b) => a.minPoints - b.minPoints)
                                .map((tier, idx) => {
                                  const style = getTierStyle(idx);
                                  const TIcon = getTierIcon(idx);
                                  const membersInTier = userLoyalties.filter(m => m.tierName === tier.tierName).length;
                                  return (
                                    <div key={tier.tierId} className={`${style.bg} border ${style.border} rounded-2xl p-5 relative overflow-hidden`}>
                                      <div className="absolute top-0 right-0 w-24 h-24 opacity-5">
                                        <TIcon className="w-full h-full" />
                                      </div>
                                      <div className={`w-10 h-10 rounded-xl ${style.iconBg} ${style.icon} flex items-center justify-center mb-3`}>
                                        <TIcon className="w-5 h-5" />
                                      </div>
                                      <h4 className={`font-['Inter',sans-serif] text-base font-extrabold ${style.text}`}>
                                        {tier.tierName}
                                      </h4>
                                      <div className="mt-2 space-y-1">
                                        <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-600">
                                          Min Points: <span className="font-bold text-slate-800">{tier.minPoints.toLocaleString()}</span>
                                        </p>
                                        <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-600">
                                          Discount: <span className="font-bold text-emerald-600">{tier.discountPercent}%</span>
                                        </p>
                                        <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-600">
                                          Members: <span className="font-bold text-slate-800">{membersInTier}</span>
                                        </p>
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          )}
                        </div>

                        {/* Tier Distribution Chart */}
                        {tierDistribution.length > 0 && (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                              <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-800 mb-4">
                                Member Distribution by Tier
                              </h3>
                              <ResponsiveContainer width="100%" height={220}>
                                <PieChart>
                                  <Pie
                                    data={tierDistribution}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={55}
                                    outerRadius={85}
                                    paddingAngle={4}
                                    dataKey="value"
                                    label={({ name, value }) => `${name} (${value})`}
                                  >
                                    {tierDistribution.map((entry, index) => (
                                      <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                  </Pie>
                                  <Tooltip content={<CustomChartTooltip />} />
                                </PieChart>
                              </ResponsiveContainer>
                            </div>

                            <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                              <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-800 mb-4">
                                Points Distribution by Tier
                              </h3>
                              <ResponsiveContainer width="100%" height={220}>
                                <BarChart data={loyaltyTiers.sort((a, b) => a.minPoints - b.minPoints).map((tier, idx) => {
                                  const members = userLoyalties.filter(m => m.tierName === tier.tierName);
                                  const avgPoints = members.length > 0 ? Math.round(members.reduce((s, m) => s + m.points, 0) / members.length) : 0;
                                  return { name: tier.tierName, avgPoints, members: members.length };
                                })}>
                                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                  <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: 'Inter' }} />
                                  <YAxis tick={{ fontSize: 11, fontFamily: 'Inter' }} />
                                  <Tooltip content={<CustomChartTooltip />} />
                                  <Bar dataKey="avgPoints" name="Avg Points" fill="#2563eb" radius={[6, 6, 0, 0]} />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}

                        {/* Top Members Quick View */}
                        {userLoyalties.length > 0 && (
                          <div>
                            <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                              <Crown className="w-4 h-4 text-amber-500" />
                              Top Loyalty Members
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                              {userLoyalties.slice(0, 4).map((member, idx) => {
                                const tierIdx = loyaltyTiers.findIndex(t => t.tierName === member.tierName);
                                const style = getTierStyle(Math.max(0, tierIdx));
                                return (
                                  <div key={member.loyaltyId} className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-xl p-4 shadow-[0_4px_16px_rgba(0,0,0,0.03)]">
                                    <div className="flex items-center gap-3 mb-2">
                                      <div className={`w-9 h-9 rounded-full ${style.iconBg} ${style.icon} flex items-center justify-center text-xs font-black`}>
                                        #{idx + 1}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="font-['Inter',sans-serif] text-sm font-bold text-slate-900 truncate">{member.fullName || 'Guest'}</p>
                                        <p className="font-['Inter',sans-serif] text-[11px] text-slate-500 truncate">{member.email}</p>
                                      </div>
                                    </div>
                                    <div className="flex items-center justify-between mt-2">
                                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${style.badge}`}>
                                        <Award className="w-3 h-3" />
                                        {member.tierName}
                                      </span>
                                      <span className="font-['Inter',sans-serif] text-xs font-black text-slate-800">
                                        {member.points.toLocaleString()} pts
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* ═══ SUB-TAB: TIER MANAGEMENT ═══ */}
                    {loyaltySubTab === 'tiers' && (
                      <div className="space-y-5">
                        <div className="flex items-center justify-between">
                          <h3 className="font-['Inter',sans-serif] text-sm font-bold text-slate-800 flex items-center gap-2">
                            <Crown className="w-4 h-4 text-[#2563eb]" />
                            Manage Loyalty Tiers
                          </h3>
                          <button
                            onClick={openCreateTier}
                            className="flex items-center gap-2 px-4 py-2 bg-[#2563eb] text-white rounded-xl font-['Inter',sans-serif] text-xs font-bold hover:bg-[#1d4ed8] transition-all shadow-lg shadow-blue-500/20 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            Add Tier
                          </button>
                        </div>

                        {loadingLoyalty ? (
                          <div className="flex items-center justify-center py-12">
                            <RefreshCw className="w-5 h-5 animate-spin text-slate-400 mr-2" />
                            <span className="font-['Inter',sans-serif] text-sm text-slate-500">Loading...</span>
                          </div>
                        ) : loyaltyTiers.length === 0 ? (
                          <div className="text-center py-16 text-slate-400">
                            <Crown className="w-12 h-12 mx-auto mb-3 opacity-30" />
                            <p className="font-['Inter',sans-serif] text-sm font-medium">No tiers configured</p>
                            <p className="font-['Inter',sans-serif] text-xs mt-1">Create your first loyalty tier to get started.</p>
                          </div>
                        ) : (
                          <div className="overflow-x-auto rounded-xl border border-slate-100">
                            <table className="w-full">
                              <thead>
                                <tr className="bg-slate-50/80">
                                  <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-black uppercase tracking-wider">Tier</th>
                                  <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-black uppercase tracking-wider">Min Points</th>
                                  <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-black uppercase tracking-wider">Discount</th>
                                  <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-black uppercase tracking-wider">Members</th>
                                  <th className="text-right px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-black uppercase tracking-wider">Actions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-50">
                                {loyaltyTiers
                                  .sort((a, b) => a.minPoints - b.minPoints)
                                  .map((tier, idx) => {
                                    const style = getTierStyle(idx);
                                    const TIcon = getTierIcon(idx);
                                    const membersInTier = userLoyalties.filter(m => m.tierName === tier.tierName).length;
                                    return (
                                      <tr key={tier.tierId} className="hover:bg-slate-50/60 transition-colors">
                                        <td className="px-5 py-3.5">
                                          <div className="flex items-center gap-3">
                                            <div className={`w-9 h-9 rounded-lg ${style.iconBg} ${style.icon} flex items-center justify-center`}>
                                              <TIcon className="w-4 h-4" />
                                            </div>
                                            <span className="font-['Inter',sans-serif] text-sm font-bold text-slate-900">{tier.tierName}</span>
                                          </div>
                                        </td>
                                        <td className="px-5 py-3.5 font-['Inter',sans-serif] text-sm font-semibold text-slate-700">
                                          {tier.minPoints.toLocaleString()} pts
                                        </td>
                                        <td className="px-5 py-3.5">
                                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-['Inter',sans-serif] text-xs font-bold">
                                            <Percent className="w-3 h-3" />
                                            {tier.discountPercent}%
                                          </span>
                                        </td>
                                        <td className="px-5 py-3.5 font-['Inter',sans-serif] text-sm font-semibold text-slate-700">
                                          {membersInTier}
                                        </td>
                                        <td className="px-5 py-3.5 text-right">
                                          <div className="flex items-center justify-end gap-2">
                                            <button
                                              onClick={() => openEditTier(tier)}
                                              className="w-8 h-8 flex items-center justify-center rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors cursor-pointer"
                                              title="Edit tier"
                                            >
                                              <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              onClick={() => setDeleteTierModal(tier)}
                                              className="w-8 h-8 flex items-center justify-center rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 transition-colors cursor-pointer"
                                              title="Archive tier"
                                            >
                                              <Archive className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}

                    {/* ═══ SUB-TAB: MEMBERS ═══ */}
                    {loyaltySubTab === 'members' && (
                      <div className="space-y-5">
                        {/* Search & Filter Bar */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                          <div className="relative flex-1 w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                              type="text"
                              placeholder="Search members by name or email..."
                              value={loyaltyMembersSearch}
                              onChange={e => { setLoyaltyMembersSearch(e.target.value); setLoyaltyMembersPage(1); }}
                              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 bg-white/80"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <Filter className="w-4 h-4 text-slate-400" />
                            <select
                              value={loyaltyTierFilter}
                              onChange={e => { setLoyaltyTierFilter(e.target.value); setLoyaltyMembersPage(1); }}
                              className="px-3 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 bg-white/80 cursor-pointer"
                            >
                              <option value="all">All Tiers</option>
                              {loyaltyTiers.sort((a, b) => a.minPoints - b.minPoints).map(t => (
                                <option key={t.tierId} value={t.tierName}>{t.tierName}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Members Table */}
                        {loadingLoyalty ? (
                          <div className="flex items-center justify-center py-12">
                            <RefreshCw className="w-5 h-5 animate-spin text-slate-400 mr-2" />
                            <span className="font-['Inter',sans-serif] text-sm text-slate-500">Loading members...</span>
                          </div>
                        ) : filteredMembers.length === 0 ? (
                          <div className="text-center py-16 text-slate-400">
                            <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
                            <p className="font-['Inter',sans-serif] text-sm font-medium">No members found</p>
                            <p className="font-['Inter',sans-serif] text-xs mt-1">
                              {loyaltyMembersSearch || loyaltyTierFilter !== 'all' ? 'Try adjusting your search or filter.' : 'Guests will be auto-enrolled when they register.'}
                            </p>
                          </div>
                        ) : (
                          <>
                            <div className="overflow-x-auto rounded-xl border border-slate-100">
                              <table className="w-full">
                                <thead>
                                  <tr className="bg-slate-50/80">
                                    <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-slate-500 uppercase tracking-wider">Member</th>
                                    <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-slate-500 uppercase tracking-wider">Email</th>
                                    <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tier</th>
                                    <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-slate-500 uppercase tracking-wider">Points</th>
                                    <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-slate-500 uppercase tracking-wider">Discount</th>
                                    <th className="text-left px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-slate-500 uppercase tracking-wider">Next Tier</th>
                                    <th className="text-right px-5 py-3 font-['Inter',sans-serif] text-[11px] font-bold text-slate-500 uppercase tracking-wider">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {paginatedMembers.map((member) => {
                                    const tierIdx = loyaltyTiers.sort((a, b) => a.minPoints - b.minPoints).findIndex(t => t.tierName === member.tierName);
                                    const style = getTierStyle(Math.max(0, tierIdx));
                                    const sortedTiers = [...loyaltyTiers].sort((a, b) => a.minPoints - b.minPoints);
                                    const nextTier = sortedTiers.find(t => t.minPoints > member.points);
                                    const pointsToNext = nextTier ? nextTier.minPoints - member.points : 0;
                                    const progressPct = nextTier
                                      ? Math.min(100, Math.round((member.points / nextTier.minPoints) * 100))
                                      : 100;

                                    return (
                                      <tr key={member.loyaltyId} className="hover:bg-slate-50/60 transition-colors">
                                        <td className="px-5 py-3.5">
                                          <span className="font-['Inter',sans-serif] text-sm font-bold text-slate-900">{member.fullName || 'Guest'}</span>
                                        </td>
                                        <td className="px-5 py-3.5 font-['Inter',sans-serif] text-xs text-slate-500">{member.email}</td>
                                        <td className="px-5 py-3.5">
                                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${style.badge}`}>
                                            <Award className="w-3 h-3" />
                                            {member.tierName}
                                          </span>
                                        </td>
                                        <td className="px-5 py-3.5 font-['Inter',sans-serif] text-sm font-black text-slate-800">
                                          {member.points.toLocaleString()}
                                        </td>
                                        <td className="px-5 py-3.5">
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-['Inter',sans-serif] text-xs font-bold">
                                            {member.discountPercent}%
                                          </span>
                                        </td>
                                        <td className="px-5 py-3.5">
                                          {nextTier ? (
                                            <div className="min-w-[120px]">
                                              <div className="flex items-center justify-between mb-1">
                                                <span className="font-['Inter',sans-serif] text-[10px] font-semibold text-slate-500">{nextTier.tierName}</span>
                                                <span className="font-['Inter',sans-serif] text-[10px] font-bold text-slate-600">{pointsToNext.toLocaleString()} pts</span>
                                              </div>
                                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                <div className="h-full bg-[#2563eb] rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                                              </div>
                                            </div>
                                          ) : (
                                            <span className="font-['Inter',sans-serif] text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                                              <CheckCircle2 className="w-3 h-3" /> Max Tier
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-5 py-3.5 text-right">
                                          <div className="flex items-center justify-end gap-2">
                                            <button
                                              onClick={() => {
                                                setAdjustPointsModal(member);
                                                setAdjustPointsValue(member.points);
                                                setAdjustPointsReason('manual');
                                              }}
                                              className="w-8 h-8 flex items-center justify-center rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 transition-colors cursor-pointer"
                                              title="Adjust points"
                                            >
                                              <Star className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              onClick={() => setRemoveMemberModal(member)}
                                              className="w-8 h-8 flex items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-100 transition-colors cursor-pointer"
                                              title="Remove from loyalty"
                                            >
                                              <UserX className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {/* Pagination */}
                            {totalMembersPages > 1 && (
                              <div className="flex items-center justify-between pt-2">
                                <span className="font-['Inter',sans-serif] text-xs text-slate-500">
                                  Showing {((currentMembersPage - 1) * MEMBERS_PER_PAGE) + 1}–{Math.min(currentMembersPage * MEMBERS_PER_PAGE, filteredMembers.length)} of {filteredMembers.length}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => setLoyaltyMembersPage(p => Math.max(1, p - 1))}
                                    disabled={currentMembersPage === 1}
                                    className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                                  >
                                    <ChevronLeft className="w-4 h-4" />
                                  </button>
                                  {Array.from({ length: totalMembersPages }, (_, i) => i + 1)
                                    .filter(p => p === 1 || p === totalMembersPages || Math.abs(p - currentMembersPage) <= 1)
                                    .map((p, i, arr) => (
                                      <React.Fragment key={p}>
                                        {i > 0 && arr[i - 1] !== p - 1 && <span className="text-slate-300 text-xs px-1">…</span>}
                                        <button
                                          onClick={() => setLoyaltyMembersPage(p)}
                                          className={`w-8 h-8 flex items-center justify-center rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                            p === currentMembersPage
                                              ? 'bg-[#2563eb] text-white shadow-lg shadow-blue-500/20'
                                              : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                                          }`}
                                        >
                                          {p}
                                        </button>
                                      </React.Fragment>
                                    ))}
                                  <button
                                    onClick={() => setLoyaltyMembersPage(p => Math.min(totalMembersPages, p + 1))}
                                    disabled={currentMembersPage === totalMembersPages}
                                    className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                                  >
                                    <ChevronRight className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}

                  </div>
                </div>

                {/* ══════════════════════════════════════════
                    MODALS
                ══════════════════════════════════════════ */}

                {/* ── Create / Edit Tier Modal ── */}
                {showTierModal && (
                  <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
                      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                        <h3 className="font-['Inter',sans-serif] text-lg font-extrabold text-slate-900">
                          {editingTier ? 'Edit Loyalty Tier' : 'Create New Tier'}
                        </h3>
                        <button onClick={() => setShowTierModal(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="p-6 space-y-4">
                        {tierError && (
                          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 font-['Inter',sans-serif] text-xs font-semibold flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4" />
                            {tierError}
                          </div>
                        )}
                        <div>
                          <label className="block font-['Inter',sans-serif] text-xs font-bold text-slate-700 mb-1.5">Tier Name *</label>
                          <input
                            type="text"
                            value={tierForm.tierName}
                            onChange={e => setTierForm(f => ({ ...f, tierName: e.target.value }))}
                            placeholder="e.g. Gold VIP"
                            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block font-['Inter',sans-serif] text-xs font-bold text-slate-700 mb-1.5">Min Points *</label>
                            <input
                              type="number"
                              min="0"
                              value={tierForm.minPoints}
                              onChange={e => setTierForm(f => ({ ...f, minPoints: parseInt(e.target.value) || 0 }))}
                              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
                            />
                          </div>
                          <div>
                            <label className="block font-['Inter',sans-serif] text-xs font-bold text-slate-700 mb-1.5">Discount % *</label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              value={tierForm.discountPercent}
                              onChange={e => setTierForm(f => ({ ...f, discountPercent: parseFloat(e.target.value) || 0 }))}
                              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
                            />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                        <button
                          onClick={() => setShowTierModal(false)}
                          className="px-5 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleSaveTier}
                          disabled={savingTier}
                          className="px-5 py-2.5 bg-[#2563eb] text-white rounded-xl font-['Inter',sans-serif] text-xs font-bold hover:bg-[#1d4ed8] transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 cursor-pointer flex items-center gap-2"
                        >
                          {savingTier && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                          {editingTier ? 'Update Tier' : 'Create Tier'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Delete Tier Confirmation Modal ── */}
                {deleteTierModal && (
                  <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
                      <div className="p-6 text-center">
                        <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-amber-50 flex items-center justify-center">
                          <Archive className="w-6 h-6 text-amber-600" />
                        </div>
                        <h3 className="font-['Inter',sans-serif] text-lg font-extrabold text-slate-900 mb-2">Archive Tier</h3>
                        <p className="font-['Inter',sans-serif] text-sm text-slate-500">
                          Are you sure you want to archive <strong>"{deleteTierModal.tierName}"</strong>? Members in this tier will need to be reassigned.
                        </p>
                      </div>
                      <div className="flex items-center gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                        <button
                          onClick={() => setDeleteTierModal(null)}
                          className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleDeleteTier}
                          disabled={deletingTier}
                          className="flex-1 px-4 py-2.5 bg-amber-500 text-white rounded-xl font-['Inter',sans-serif] text-xs font-bold hover:bg-amber-600 transition-all cursor-pointer flex items-center justify-center gap-2"
                        >
                          {deletingTier && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                          Archive
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Adjust Points Modal ── */}
                {adjustPointsModal && (
                  <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
                      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                        <h3 className="font-['Inter',sans-serif] text-lg font-extrabold text-slate-900">Adjust Points</h3>
                        <button onClick={() => setAdjustPointsModal(null)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="p-6 space-y-4">
                        <div className="bg-slate-50 rounded-xl p-4 flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-black">
                            {(adjustPointsModal.fullName || 'G').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-['Inter',sans-serif] text-sm font-bold text-slate-900">{adjustPointsModal.fullName}</p>
                            <p className="font-['Inter',sans-serif] text-xs text-slate-500">
                              Current: {adjustPointsModal.points.toLocaleString()} pts · {adjustPointsModal.tierName}
                            </p>
                          </div>
                        </div>
                        <div>
                          <label className="block font-['Inter',sans-serif] text-xs font-bold text-slate-700 mb-1.5">New Points Total</label>
                          <input
                            type="number"
                            min="0"
                            value={adjustPointsValue}
                            onChange={e => setAdjustPointsValue(parseInt(e.target.value) || 0)}
                            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
                          />
                          <p className="font-['Inter',sans-serif] text-[11px] text-slate-400 mt-1">
                            {adjustPointsValue > adjustPointsModal.points
                              ? `+${(adjustPointsValue - adjustPointsModal.points).toLocaleString()} pts added`
                              : adjustPointsValue < adjustPointsModal.points
                                ? `−${(adjustPointsModal.points - adjustPointsValue).toLocaleString()} pts deducted`
                                : 'No change'}
                          </p>
                        </div>
                        <div>
                          <label className="block font-['Inter',sans-serif] text-xs font-bold text-slate-700 mb-1.5">Reason</label>
                          <select
                            value={adjustPointsReason}
                            onChange={e => setAdjustPointsReason(e.target.value)}
                            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 bg-white cursor-pointer"
                          >
                            <option value="manual">Manual Adjustment</option>
                            <option value="booking">Booking Reward</option>
                            <option value="promotion">Promotional Bonus</option>
                            <option value="correction">Points Correction</option>
                            <option value="refund">Refund / Reversal</option>
                          </select>
                        </div>
                        {/* Auto tier preview */}
                        {(() => {
                          const sortedT = [...loyaltyTiers].sort((a, b) => a.minPoints - b.minPoints);
                          const eligible = sortedT.filter(t => t.minPoints <= adjustPointsValue);
                          const newTier = eligible.length > 0 ? eligible[eligible.length - 1] : null;
                          if (newTier && newTier.tierName !== adjustPointsModal.tierName) {
                            return (
                              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-700 font-['Inter',sans-serif] text-xs font-semibold flex items-center gap-2">
                                <TrendingUp className="w-4 h-4" />
                                Tier will auto-update to <strong>{newTier.tierName}</strong> ({newTier.discountPercent}% discount)
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                        <button
                          onClick={() => setAdjustPointsModal(null)}
                          className="px-5 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleAdjustPoints}
                          disabled={savingPoints}
                          className="px-5 py-2.5 bg-[#2563eb] text-white rounded-xl font-['Inter',sans-serif] text-xs font-bold hover:bg-[#1d4ed8] transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 cursor-pointer flex items-center gap-2"
                        >
                          {savingPoints && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                          Save Points
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Remove Member Confirmation Modal ── */}
                {removeMemberModal && (
                  <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
                      <div className="p-6 text-center">
                        <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-red-50 flex items-center justify-center">
                          <UserX className="w-6 h-6 text-red-500" />
                        </div>
                        <h3 className="font-['Inter',sans-serif] text-lg font-extrabold text-slate-900 mb-2">Remove from Loyalty</h3>
                        <p className="font-['Inter',sans-serif] text-sm text-slate-500">
                          Remove <strong>"{removeMemberModal.fullName}"</strong> from the loyalty program? Their <strong>{removeMemberModal.points.toLocaleString()}</strong> points will be lost.
                        </p>
                      </div>
                      <div className="flex items-center gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                        <button
                          onClick={() => setRemoveMemberModal(null)}
                          className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl font-['Inter',sans-serif] text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleRemoveMember}
                          disabled={removingMember}
                          className="flex-1 px-4 py-2.5 bg-red-500 text-white rounded-xl font-['Inter',sans-serif] text-xs font-bold hover:bg-red-600 transition-all cursor-pointer flex items-center justify-center gap-2"
                        >
                          {removingMember && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            );
          })()}

          {/* ═════════════════════════════════════════════════════════
          {/* ═════════════════════════════════════════════════════════
              TAB: SECURITY & AUDITS
          ═════════════════════════════════════════════════════════ */}
          {activeTab === 'security' && (() => {
            const formatPhilippineDateTime = (dateInput) => {
              if (!dateInput) return '—';
              let dateStr = typeof dateInput === 'string' ? dateInput.trim() : dateInput;
              if (typeof dateStr === 'string' && !dateStr.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(dateStr)) {
                dateStr += 'Z';
              }
              const d = new Date(dateStr);
              if (isNaN(d.getTime())) return '—';

              return d.toLocaleString('en-US', {
                timeZone: 'Asia/Manila',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
                second: '2-digit',
                hour12: true,
              });
            };

            const filteredAuditLogs = auditLogs.filter((log) => {
              // Activity filter
              if (auditFilter === 'sessions') {
                if (log.action !== 'User Login' && log.action !== 'User Logout') return false;
              } else if (auditFilter === 'actions') {
                if (log.action === 'User Login' || log.action === 'User Logout') return false;
              }

              // Role filter
              if (auditRoleFilter !== 'all') {
                if (log.role?.toLowerCase() !== auditRoleFilter.toLowerCase()) return false;
              }

              // Search query
              if (auditSearchQuery) {
                const q = auditSearchQuery.toLowerCase();
                const matchesUser = log.username?.toLowerCase().includes(q) || log.fullName?.toLowerCase().includes(q);
                const matchesAction = log.action?.toLowerCase().includes(q);
                const matchesDetails = log.details?.toLowerCase().includes(q);
                const matchesIp = log.ipAddress?.toLowerCase().includes(q);
                const matchesRole = log.role?.toLowerCase().includes(q);
                if (!matchesUser && !matchesAction && !matchesDetails && !matchesIp && !matchesRole) return false;
              }

              return true;
            });

            const AUDIT_PER_PAGE = 8;
            const totalAuditPages = Math.max(1, Math.ceil(filteredAuditLogs.length / AUDIT_PER_PAGE));
            const currentAuditPage = Math.min(auditPage, totalAuditPages);
            const paginatedAuditLogs = filteredAuditLogs.slice(
              (currentAuditPage - 1) * AUDIT_PER_PAGE,
              currentAuditPage * AUDIT_PER_PAGE
            );

            const activeSessionsCount = auditLogs.filter(a => a.action === 'User Login' && !a.logoutTime).length;
            const totalLoginsCount = auditLogs.filter(a => a.action === 'User Login').length;
            const systemActionsCount = auditLogs.filter(a => a.action !== 'User Login' && a.action !== 'User Logout').length;

            const handleExportAuditLogsCsv = () => {
              const logsToExport = filteredAuditLogs;
              if (!logsToExport || logsToExport.length === 0) {
                toast.error('No audit records to export.');
                return;
              }

              const escapeCsvField = (field) => {
                if (field === null || field === undefined) return '""';
                const str = String(field).replace(/"/g, '""');
                return `"${str}"`;
              };

              const headers = [
                'Log ID',
                'Timestamp (PHT)',
                'User / Performer',
                'Full Name',
                'Role',
                'Action / Event',
                'Activity Details',
                'IP Address',
                'Session Activity',
                'Status'
              ];

              const rows = logsToExport.map((log) => {
                const isLogin = log.action === 'User Login';
                const isLogout = log.action === 'User Logout';
                const hasActiveSession = isLogin && !log.logoutTime;
                const sessionActivity = isLogin
                  ? (hasActiveSession ? 'Active Now' : `Ended: ${formatPhilippineDateTime(log.logoutTime)}`)
                  : isLogout
                  ? 'Logged out'
                  : 'Logged';

                return [
                  escapeCsvField(log.logId || log.id || ''),
                  escapeCsvField(formatPhilippineDateTime(log.logDate)),
                  escapeCsvField(log.username || ''),
                  escapeCsvField(log.fullName || log.user?.fullName || ''),
                  escapeCsvField(log.role || 'Guest'),
                  escapeCsvField(log.action || ''),
                  escapeCsvField(log.details || log.action || ''),
                  escapeCsvField(log.ipAddress || log.ipaddress || '—'),
                  escapeCsvField(sessionActivity),
                  escapeCsvField(log.status || 'Success')
                ].join(',');
              });

              const csvContent = '\uFEFF' + [headers.map(h => `"${h}"`).join(','), ...rows].join('\r\n');
              const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              const dateStr = new Date().toISOString().slice(0, 10);
              link.href = url;
              link.setAttribute('download', `AnaCom-Security-Audit-Logs-${dateStr}.csv`);
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
              toast.success(`Successfully exported ${logsToExport.length} audit logs to CSV.`);
            };

            const handlePrintAuditLogs = () => {
              if (filteredAuditLogs.length === 0) {
                toast.error('No audit records to print.');
                return;
              }
              const prevTitle = document.title;
              document.title = `AnaCom-Security-Audit-Logs-${new Date().toISOString().slice(0, 10)}`;
              window.print();
              setTimeout(() => {
                document.title = prevTitle;
              }, 1500);
            };

            return (
              <div className="space-y-6">
                {/* Print Stylesheet */}
                <style>{`
                  @media print {
                    @page {
                      size: landscape;
                      margin: 8mm 10mm;
                    }
                    * {
                      -webkit-print-color-adjust: exact !important;
                      print-color-adjust: exact !important;
                    }
                    html, body, #root, #root > div {
                      overflow: visible !important;
                      height: auto !important;
                      min-height: 0 !important;
                      background: #ffffff !important;
                    }
                    aside, header, nav, footer, .no-print {
                      display: none !important;
                    }
                    main {
                      overflow: visible !important;
                      display: block !important;
                      height: auto !important;
                      min-height: 0 !important;
                      width: 100% !important;
                      margin: 0 !important;
                      padding: 0 !important;
                    }
                    .audit-screen-only {
                      display: none !important;
                    }
                    .audit-print-only {
                      display: block !important;
                      width: 100% !important;
                      background: #ffffff !important;
                      color: #000000 !important;
                    }
                  }
                `}</style>

                {/* ── SCREEN VIEW ONLY ── */}
                <div className="space-y-6 audit-screen-only">
                {/* ── Top Metric Summary Cards ── */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">Total Audit Events</span>
                      <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <History className="w-4 h-4" />
                      </div>
                    </div>
                    <p className="text-2xl font-black text-slate-900 mt-2">{auditLogs.length}</p>
                    <p className="text-[11px] font-medium text-slate-400 mt-1">Recorded audit trails</p>
                  </div>

                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">Active Sessions</span>
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <UserCheck className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="flex items-baseline gap-2 mt-2">
                      <p className="text-2xl font-black text-slate-900">{activeSessionsCount}</p>
                      {activeSessionsCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live Now
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-slate-400 mt-1">Currently logged-in users</p>
                  </div>

                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">Login Records</span>
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <LogIn className="w-4 h-4" />
                      </div>
                    </div>
                    <p className="text-2xl font-black text-slate-900 mt-2">{totalLoginsCount}</p>
                    <p className="text-[11px] font-medium text-slate-400 mt-1">Total login sessions</p>
                  </div>

                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">System Operations</span>
                      <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                        <Activity className="w-4 h-4" />
                      </div>
                    </div>
                    <p className="text-2xl font-black text-slate-900 mt-2">{systemActionsCount}</p>
                    <p className="text-[11px] font-medium text-slate-400 mt-1">Data modifications & actions</p>
                  </div>
                </div>

                {/* ── Main Audit Logs Table Card ── */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                  {/* Card Header: Title + Subtitle on Left, Print PDF & CSV Buttons on Right */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900 whitespace-nowrap">
                          Security Audits & User Activity Logs
                        </h2>
                        <button
                          type="button"
                          onClick={reloadAuditLogs}
                          disabled={loadingAuditLogs}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                          title="Refresh Audit Logs"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${loadingAuditLogs ? 'animate-spin text-blue-600' : ''}`} />
                        </button>
                      </div>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                        {auditLogs.length} total logged events • Tracking login/logout times and actions across all user roles
                      </p>
                    </div>

                    {/* Export & Print Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handlePrintAuditLogs}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 shadow-xs transition-all cursor-pointer active:scale-95"
                        title="Print or Save as PDF"
                      >
                        <Printer className="w-3.5 h-3.5 text-blue-600" />
                        <span>Print PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleExportAuditLogsCsv}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 shadow-xs transition-all cursor-pointer active:scale-95"
                        title="Export to CSV spreadsheet"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-600" />
                        <span>CSV</span>
                      </button>
                    </div>
                  </div>

                  {/* Filter and Search Toolbar */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-4 pb-2 border-b border-slate-50">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Activity Category Filter */}
                      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                        {[
                          { id: 'all', label: `All (${auditLogs.length})` },
                          { id: 'sessions', label: `Logins (${totalLoginsCount})` },
                          { id: 'actions', label: `Actions (${systemActionsCount})` },
                        ].map(pill => (
                          <button
                            key={pill.id}
                            type="button"
                            onClick={() => {
                              setAuditFilter(pill.id);
                              setAuditPage(1);
                            }}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              auditFilter === pill.id
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-500 hover:text-slate-900'
                            }`}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>

                      {/* Role Filter */}
                      <select
                        value={auditRoleFilter}
                        onChange={(e) => {
                          setAuditRoleFilter(e.target.value);
                          setAuditPage(1);
                        }}
                        className="py-1.5 px-3 text-xs rounded-xl bg-slate-50 border border-slate-200/80 font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 cursor-pointer"
                      >
                        <option value="all">All Roles</option>
                        <option value="Admin">Admin</option>
                        <option value="Partner">Partner</option>
                        <option value="Staff">Staff</option>
                        <option value="Guest">Guest</option>
                      </select>
                    </div>

                    {/* Search Bar */}
                    <div className="relative w-full md:w-64">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={auditSearchQuery}
                        onChange={(e) => {
                          setAuditSearchQuery(e.target.value);
                          setAuditPage(1);
                        }}
                        placeholder="Search audits..."
                        className="pl-9 pr-4 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 w-full"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto mt-4">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th style={{ textAlign: 'left' }} className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-left !text-left">User / Performer</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Role</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Action</th>
                          <th style={{ textAlign: 'left' }} className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-left !text-left">Activity Details</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Real-Time Timestamp</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Session Activity</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {paginatedAuditLogs.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-xs text-slate-400 font-medium">
                              No audit records found matching the current search or filters.
                            </td>
                          </tr>
                        ) : (
                          paginatedAuditLogs.map((log) => {
                            const isLogin = log.action === 'User Login';
                            const isLogout = log.action === 'User Logout';
                            const hasActiveSession = isLogin && !log.logoutTime;

                            return (
                              <tr key={log.logId} className="hover:bg-slate-50/50 transition-colors">
                                <td style={{ textAlign: 'left' }} className="py-3.5 px-4 text-xs font-semibold text-black text-left !text-left">
                                  <div>{log.username}</div>
                                  {log.fullName && (
                                    <span className="text-[11px] font-normal text-slate-500 block">
                                      {log.fullName}
                                    </span>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 text-xs font-medium text-black capitalize text-center">
                                  {log.role || 'Guest'}
                                </td>

                                <td className="py-3.5 px-4 text-xs font-semibold text-black text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    {isLogin && <LogIn className="w-3.5 h-3.5 text-blue-600" />}
                                    {isLogout && <LogOut className="w-3.5 h-3.5 text-slate-500" />}
                                    {!isLogin && !isLogout && <Activity className="w-3.5 h-3.5 text-indigo-600" />}
                                    <span>{log.action}</span>
                                  </div>
                                </td>

                                <td style={{ textAlign: 'left' }} className="py-3.5 px-4 text-xs font-medium text-black text-left !text-left">
                                  <span className="line-clamp-2" title={log.details}>
                                    {log.details || log.action}
                                  </span>
                                </td>

                                <td className="py-3.5 px-4 text-xs font-bold text-slate-900 whitespace-nowrap text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                    <span>{formatPhilippineDateTime(log.logDate)}</span>
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 text-xs font-medium text-black whitespace-nowrap text-center">
                                  {isLogin ? (
                                    hasActiveSession ? 'Active Now' : `Ended: ${formatPhilippineDateTime(log.logoutTime)}`
                                  ) : isLogout ? (
                                    'Logged out'
                                  ) : (
                                    'Logged'
                                  )}
                                </td>

                                <td className="py-3.5 px-4 text-xs font-medium text-black text-center">
                                  {log.status || 'Success'}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Controls */}
                  {totalAuditPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                      <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                        Showing <span className="font-bold text-slate-900">{filteredAuditLogs.length === 0 ? 0 : (currentAuditPage - 1) * AUDIT_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentAuditPage * AUDIT_PER_PAGE, filteredAuditLogs.length)}</span> of <span className="font-bold text-slate-900">{filteredAuditLogs.length}</span> audit events
                      </p>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <button
                          type="button"
                          onClick={() => setAuditPage(p => Math.max(p - 1, 1))}
                          disabled={currentAuditPage === 1}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalAuditPages }, (_, i) => i + 1)
                          .filter(p => p === 1 || p === totalAuditPages || Math.abs(p - currentAuditPage) <= 2)
                          .map((p, i, arr) => (
                            <React.Fragment key={p}>
                              {i > 0 && arr[i - 1] !== p - 1 && (
                                <span className="w-8 h-8 flex items-center justify-center text-xs font-bold text-slate-400 select-none">…</span>
                              )}
                              <button
                                type="button"
                                onClick={() => setAuditPage(p)}
                                className={`w-8 h-8 flex items-center justify-center rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                                  currentAuditPage === p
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
                          onClick={() => setAuditPage(p => Math.min(p + 1, totalAuditPages))}
                          disabled={currentAuditPage === totalAuditPages}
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
              {/* ── END SCREEN VIEW ONLY ── */}

              {/* ── PRINT VIEW ONLY (RENDERED IN PRINT / PDF) ── */}
              <div className="hidden print:block audit-print-only w-full">
                {/* Document Header */}
                <div className="border-b-2 border-slate-900 pb-3 mb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-black text-sm">
                        A
                      </div>
                      <div>
                        <h1 className="text-base font-black text-slate-900 tracking-tight leading-none">
                          AnaCom Hospitality Management System
                        </h1>
                        <p className="text-[11px] text-slate-600 font-semibold mt-1">
                          Security Audits & System Activity Trail Report
                        </p>
                      </div>
                    </div>

                    <div className="text-right text-[10px] text-slate-600 space-y-0.5">
                      <div>
                        <span className="font-bold text-slate-900">Printed: </span>
                        {new Date().toLocaleString('en-US', {
                          timeZone: 'Asia/Manila',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                          hour12: true
                        })} (PHT)
                      </div>
                      <div>
                        <span className="font-bold text-slate-900">Administrator: </span>
                        {user?.fullName || user?.username || 'System Administrator'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-700">
                    <div className="flex items-center gap-4">
                      <span>
                        <strong className="text-slate-900">Scope: </strong>
                        {auditFilter === 'all' ? 'All Activities' : auditFilter === 'sessions' ? 'Logins Only' : 'System Actions Only'}
                      </span>
                      <span>
                        <strong className="text-slate-900">Role Filter: </strong>
                        {auditRoleFilter === 'all' ? 'All Roles' : auditRoleFilter}
                      </span>
                      {auditSearchQuery && (
                        <span>
                          <strong className="text-slate-900">Search: </strong>
                          &ldquo;{auditSearchQuery}&rdquo;
                        </span>
                      )}
                    </div>
                    <div>
                      <strong className="text-slate-900 font-bold">{filteredAuditLogs.length}</strong> total records in this report
                    </div>
                  </div>
                </div>

                {/* Printable Audit Table */}
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="border-b-2 border-slate-900 bg-slate-100">
                      <th className="py-2 px-2 text-left font-extrabold text-slate-900 uppercase tracking-wider w-8">#</th>
                      <th className="py-2 px-2 text-left font-extrabold text-slate-900 uppercase tracking-wider whitespace-nowrap">Timestamp (PHT)</th>
                      <th className="py-2 px-2 text-left font-extrabold text-slate-900 uppercase tracking-wider">User / Performer</th>
                      <th className="py-2 px-2 text-center font-extrabold text-slate-900 uppercase tracking-wider">Role</th>
                      <th className="py-2 px-2 text-left font-extrabold text-slate-900 uppercase tracking-wider">Action / Event</th>
                      <th className="py-2 px-2 text-left font-extrabold text-slate-900 uppercase tracking-wider">Activity Details</th>
                      <th className="py-2 px-2 text-left font-extrabold text-slate-900 uppercase tracking-wider whitespace-nowrap">IP Address</th>
                      <th className="py-2 px-2 text-center font-extrabold text-slate-900 uppercase tracking-wider whitespace-nowrap">Session Activity</th>
                      <th className="py-2 px-2 text-center font-extrabold text-slate-900 uppercase tracking-wider">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredAuditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-6 text-center text-slate-500 font-medium">
                          No audit records found matching the specified parameters.
                        </td>
                      </tr>
                    ) : (
                      filteredAuditLogs.map((log, index) => {
                        const isLogin = log.action === 'User Login';
                        const isLogout = log.action === 'User Logout';
                        const hasActiveSession = isLogin && !log.logoutTime;

                        return (
                          <tr key={log.logId || index} className="border-b border-slate-100">
                            <td className="py-1.5 px-2 text-slate-500 font-mono text-[9px]">{index + 1}</td>
                            <td className="py-1.5 px-2 font-semibold text-slate-900 whitespace-nowrap">
                              {formatPhilippineDateTime(log.logDate)}
                            </td>
                            <td className="py-1.5 px-2">
                              <span className="font-bold text-slate-900">{log.username}</span>
                              {log.fullName && (
                                <span className="text-slate-500 block text-[9px] font-normal">{log.fullName}</span>
                              )}
                            </td>
                            <td className="py-1.5 px-2 text-center font-semibold text-slate-700 capitalize">
                              {log.role || 'Guest'}
                            </td>
                            <td className="py-1.5 px-2 font-bold text-slate-900">
                              {log.action}
                            </td>
                            <td className="py-1.5 px-2 text-slate-700 break-words max-w-xs">
                              {log.details || log.action}
                            </td>
                            <td className="py-1.5 px-2 font-mono text-slate-600 whitespace-nowrap text-[9px]">
                              {log.ipAddress || log.ipaddress || '—'}
                            </td>
                            <td className="py-1.5 px-2 text-center whitespace-nowrap text-slate-700">
                              {isLogin
                                ? (hasActiveSession ? 'Active Now' : `Ended: ${formatPhilippineDateTime(log.logoutTime)}`)
                                : isLogout
                                ? 'Logged out'
                                : 'Logged'}
                            </td>
                            <td className="py-1.5 px-2 text-center font-semibold text-slate-900">
                              {log.status || 'Success'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>

                {/* Document Footer */}
                <div className="mt-6 pt-3 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-500">
                  <span>AnaCom Enterprise Security & Governance • Official System Audit Trail</span>
                  <span>Confidential • Electronically Generated Document</span>
                </div>
              </div>
            </div>
          );
          })()}

          {/* ═════════════════════════════════════════════════════════
              TAB: PAYMENTS & TAXES
          ═════════════════════════════════════════════════════════ */}
          {/* ═════════════════════════════════════════════════════════
              TAB: PAYMENTS & TAXES
          ═════════════════════════════════════════════════════════ */}
          {activeTab === 'payments' && (() => {
            const filteredPayments = bookingsList
              .filter((b) => {
                const isCancelled = (b.status || '').toLowerCase() === 'cancelled';
                const isPending = (b.status || '').toLowerCase() === 'pending';
                const isSettled = !isCancelled && !isPending;

                if (paymentsStatusFilter === 'settled' && !isSettled) return false;
                if (paymentsStatusFilter === 'refunded' && !isCancelled) return false;
                if (paymentsStatusFilter === 'pending' && !isPending) return false;

                if (!paymentsSearchQuery) return true;
                const q = paymentsSearchQuery.toLowerCase();
                return (
                  b.guestName?.toLowerCase().includes(q) ||
                  b.guestEmail?.toLowerCase().includes(q) ||
                  b.hotelName?.toLowerCase().includes(q) ||
                  b.roomTypeName?.toLowerCase().includes(q) ||
                  String(b.bookingId).includes(q)
                );
              })
              .sort((a, b) => {
                const dateA = a.bookingDate ? new Date(a.bookingDate).getTime() : (a.checkInDate ? new Date(a.checkInDate).getTime() : 0);
                const dateB = b.bookingDate ? new Date(b.bookingDate).getTime() : (b.checkInDate ? new Date(b.checkInDate).getTime() : 0);
                if (dateA && dateB && dateA !== dateB) return dateB - dateA;
                return (b.bookingId || 0) - (a.bookingId || 0);
              });

            const PAYMENTS_PER_PAGE = 8;
            const totalPaymentsPages = Math.max(1, Math.ceil(filteredPayments.length / PAYMENTS_PER_PAGE));
            const currentPaymentsPage = Math.min(paymentsPage, totalPaymentsPages);
            const paginatedPayments = filteredPayments.slice(
              (currentPaymentsPage - 1) * PAYMENTS_PER_PAGE,
              currentPaymentsPage * PAYMENTS_PER_PAGE
            );

            const settledCount = bookingsList.filter(b => {
              const s = (b.status || '').toLowerCase();
              return s !== 'cancelled' && s !== 'pending';
            }).length;
            const pendingCount = bookingsList.filter(b => (b.status || '').toLowerCase() === 'pending').length;
            const refundedCount = bookingsList.filter(b => (b.status || '').toLowerCase() === 'cancelled').length;

            return (
              <div className="space-y-6">
                {/* Payment KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">Gross Booking Revenue</span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1">
                      ₱{totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </h3>
                    <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" /> All verified bookings
                    </p>
                  </div>
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">VAT (12% Tax)</span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1">
                      ₱{(totalRevenue * 0.12).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-semibold mt-1">Bureau of Internal Revenue compliant</p>
                  </div>
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">Net Remittance (88%)</span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1">
                      ₱{(totalRevenue * 0.88).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </h3>
                    <p className="text-[11px] text-blue-600 font-semibold mt-1">Payable to partner properties</p>
                  </div>
                  <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                    <span className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">Total Transactions</span>
                    <h3 className="font-['Inter',sans-serif] text-2xl font-black text-slate-900 tracking-tight mt-1">
                      {bookingsList.length}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-semibold mt-1">
                      {bookingsList.filter(b => (b.status || '').toLowerCase() !== 'cancelled').length} active bookings
                    </p>
                  </div>
                </div>

                {/* Transactions Ledger */}
                <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                    <div>
                      <h2 className="font-['Inter',sans-serif] text-base font-extrabold text-slate-900">
                        Transaction Ledger & Receipts
                      </h2>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-0.5">
                        Live transaction records reconciled with guest payment receipts
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {/* Status Filter Buttons */}
                      <div className="flex items-center bg-slate-100/80 p-1 rounded-xl">
                        {[
                          { id: 'all', label: 'All', count: bookingsList.length },
                          { id: 'settled', label: 'Settled', count: settledCount },
                          { id: 'pending', label: 'Pending', count: pendingCount },
                          { id: 'refunded', label: 'Refunded', count: refundedCount },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => { setPaymentsStatusFilter(tab.id); setPaymentsPage(1); }}
                            className={`px-3 py-1.5 rounded-lg font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                              paymentsStatusFilter === tab.id
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                          >
                            {tab.label} <span className="text-[11px] font-semibold opacity-60">({tab.count})</span>
                          </button>
                        ))}
                      </div>

                      {/* Search Bar */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search guest or property..."
                          value={paymentsSearchQuery}
                          onChange={(e) => { setPaymentsSearchQuery(e.target.value); setPaymentsPage(1); }}
                          className="pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 w-56 transition-all shadow-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Table */}
                  <div className="overflow-x-auto mt-4">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th style={{ textAlign: 'left' }} className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-left !text-left">Guest</th>
                          <th style={{ textAlign: 'left' }} className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-left !text-left">Property</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Dates</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Gross</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">VAT (12%)</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Status</th>
                          <th className="pb-3 px-4 text-[11px] font-extrabold uppercase tracking-wider text-black text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {paginatedPayments.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-xs text-slate-400 font-medium">
                              No payment transactions found matching your criteria.
                            </td>
                          </tr>
                        ) : (
                          paginatedPayments.map((b) => {
                            const nights = Math.max(1, (b.checkOutDate && b.checkInDate
                              ? (new Date(b.checkOutDate) - new Date(b.checkInDate)) / (1000 * 60 * 60 * 24)
                              : 2));
                            const amt = Number(b.totalAmount) || (Number(b.pricePerNight || 0) * nights) || 0;
                            const isCancelled = (b.status || '').toLowerCase() === 'cancelled';
                            const isPending = (b.status || '').toLowerCase() === 'pending';
                            return (
                              <tr key={b.bookingId} className="hover:bg-slate-50/50 transition-colors">
                                <td style={{ textAlign: 'left' }} className="py-3.5 px-4 text-left !text-left">
                                  <p className="text-xs font-bold text-black">{b.guestName || 'Guest'}</p>
                                  <p className="text-[11px] text-slate-500">{b.guestEmail || '—'}</p>
                                </td>
                                <td style={{ textAlign: 'left' }} className="py-3.5 px-4 text-left !text-left">
                                  <p className="text-xs font-semibold text-black">{b.hotelName || `Hotel #${b.hotelId}`}</p>
                                  <p className="text-[11px] text-slate-500">{b.roomTypeName || `Room ${b.roomNumber || ''}`}</p>
                                </td>
                                <td className="py-3.5 px-4 text-xs text-black font-medium whitespace-nowrap text-center">
                                  {b.checkInDate} → {b.checkOutDate}
                                </td>
                                <td className="py-3.5 px-4 font-mono text-xs font-bold text-black text-center">
                                  ₱{amt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-3.5 px-4 font-mono text-xs text-black font-medium text-center">
                                  ₱{(amt * 0.12).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-3.5 px-4 text-center font-['Inter',sans-serif] text-xs font-medium text-slate-800">
                                  {isCancelled ? 'Refunded' : isPending ? 'Pending' : 'Settled'}
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedReceiptBooking(b)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold transition-colors cursor-pointer"
                                  >
                                    <Receipt className="w-3.5 h-3.5" />
                                    <span>Receipt</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Controls */}
                  {totalPaymentsPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 mt-5 border-t border-slate-100">
                      <p className="font-['Inter',sans-serif] text-xs text-slate-500 font-medium">
                        Showing <span className="font-bold text-slate-900">{filteredPayments.length === 0 ? 0 : (currentPaymentsPage - 1) * PAYMENTS_PER_PAGE + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentPaymentsPage * PAYMENTS_PER_PAGE, filteredPayments.length)}</span> of <span className="font-bold text-slate-900">{filteredPayments.length}</span> transactions
                      </p>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <button
                          type="button"
                          onClick={() => setPaymentsPage(p => Math.max(p - 1, 1))}
                          disabled={currentPaymentsPage === 1}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalPaymentsPages }, (_, i) => i + 1)
                          .filter(p => p === 1 || p === totalPaymentsPages || Math.abs(p - currentPaymentsPage) <= 2)
                          .map((p, i, arr) => (
                            <React.Fragment key={p}>
                              {i > 0 && arr[i - 1] !== p - 1 && (
                                <span className="w-8 h-8 flex items-center justify-center text-xs font-bold text-slate-400 select-none">…</span>
                              )}
                              <button
                                type="button"
                                onClick={() => setPaymentsPage(p)}
                                className={`w-8 h-8 flex items-center justify-center rounded-xl font-['Inter',sans-serif] text-xs font-bold transition-all cursor-pointer ${
                                  currentPaymentsPage === p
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
                          onClick={() => setPaymentsPage(p => Math.min(p + 1, totalPaymentsPages))}
                          disabled={currentPaymentsPage === totalPaymentsPages}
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
            );
          })()}

          {/* ═════════════════════════════════════════════════════════
              TAB: BERT NLP TESTER
          ═════════════════════════════════════════════════════════ */}
          {activeTab === 'nlp-tester' && (
            <div className="space-y-6">
              <NlpTester embedded />
            </div>
          )}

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
              Sign Out of Admin Console?
            </h3>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 leading-relaxed mb-6">
              Are you sure you want to end your administrative session? You will need to enter your credentials to access system control again.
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
          ARCHIVE ACCOUNT CONFIRMATION MODAL
      ────────────────────────────────────────────────────────── */}
      {archiveModalUser && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
          onClick={() => !archiving && setArchiveModalUser(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
              <Archive className="w-7 h-7 text-amber-600" />
            </div>

            <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
              Archive User Account?
            </h3>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
              This will soft-delete the user account. The user will be deactivated and unable to sign in, but all historical bookings, complaints, and audit records will remain safely preserved in the database.
            </p>

            {/* Target User Info Summary */}
            <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Name:</span>
                <span className="font-bold text-slate-900">{archiveModalUser.fullName}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Email:</span>
                <span className="font-semibold text-slate-700">{archiveModalUser.email}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Role:</span>
                <span className="font-mono text-[11px] font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {archiveModalUser.role}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={archiving}
                onClick={() => setArchiveModalUser(null)}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={archiving}
                onClick={handleConfirmArchive}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-md shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {archiving ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Archiving...</span>
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5" />
                    <span>Yes, Archive Account</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          ARCHIVE PROPERTY CONFIRMATION MODAL
      ────────────────────────────────────────────────────────── */}
      {archiveModalHotel && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
          onClick={() => !archivingHotel && setArchiveModalHotel(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
              <Archive className="w-7 h-7 text-amber-600" />
            </div>

            <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
              Archive Property?
            </h3>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
              This will soft-delete the property listing. It will be hidden from guests and public booking pages, but all historical bookings, guest complaints, and sentiment analytics will remain safely preserved in the database.
            </p>

            {/* Target Hotel Info Summary */}
            <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Property:</span>
                <span className="font-bold text-slate-900">{archiveModalHotel.hotelName}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Location:</span>
                <span className="font-semibold text-slate-700">{archiveModalHotel.city}, {archiveModalHotel.country}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Type:</span>
                <span className="font-mono text-[11px] font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {archiveModalHotel.hotelType || 'Hotel'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={archivingHotel}
                onClick={() => setArchiveModalHotel(null)}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={archivingHotel}
                onClick={handleConfirmArchiveHotel}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-md shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {archivingHotel ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Archiving...</span>
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5" />
                    <span>Yes, Archive Property</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          RESTORE USER CONFIRMATION MODAL
      ────────────────────────────────────────────────────────── */}
      {restoreModalUser && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
          onClick={() => !restoringUser && setRestoreModalUser(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
              <RotateCcw className="w-7 h-7 text-blue-600" />
            </div>

            <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
              Restore User Account?
            </h3>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
              This will reactivate the user account. They will be able to sign in, make reservations or manage properties according to their role permissions.
            </p>

            {/* Target User Info Summary */}
            <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Full Name:</span>
                <span className="font-bold text-slate-900">{restoreModalUser.fullName || '—'}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Email:</span>
                <span className="font-semibold text-slate-700">{restoreModalUser.email}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Role:</span>
                <span className="font-mono text-[11px] font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {restoreModalUser.role}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={restoringUser}
                onClick={() => setRestoreModalUser(null)}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={restoringUser}
                onClick={handleConfirmRestoreUser}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {restoringUser ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Restoring...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Yes, Restore Account</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          RESTORE PROPERTY CONFIRMATION MODAL
      ────────────────────────────────────────────────────────── */}
      {restoreModalHotel && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity animate-fade-in"
          onClick={() => !restoringHotel && setRestoreModalHotel(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 relative animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
              <RotateCcw className="w-7 h-7 text-blue-600" />
            </div>

            <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight text-center mb-1.5">
              Restore Property?
            </h3>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 text-center leading-relaxed mb-5">
              This will reactivate the hotel listing. It will immediately reappear in the public search catalogue and become available for guest reservations and check-ins.
            </p>

            {/* Target Hotel Info Summary */}
            <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 mb-6 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Property:</span>
                <span className="font-bold text-slate-900">{restoreModalHotel.hotelName}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Location:</span>
                <span className="font-semibold text-slate-700">{restoreModalHotel.city}, {restoreModalHotel.country}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Type:</span>
                <span className="font-mono text-[11px] font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {restoreModalHotel.hotelType || 'Hotel'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={restoringHotel}
                onClick={() => setRestoreModalHotel(null)}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={restoringHotel}
                onClick={handleConfirmRestoreHotel}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {restoringHotel ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Restoring...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Yes, Restore Property</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          ADD SYSTEM USER & ROLE-BASED ACCESS MODAL
      ────────────────────────────────────────────────────────── */}
      {showCreateUserModal && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity overflow-y-auto animate-fade-in"
          onClick={() => !creatingUser && setShowCreateUserModal(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100 relative my-8 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              disabled={creatingUser}
              onClick={() => setShowCreateUserModal(false)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shadow-xs shrink-0">
                <UserPlus className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight">
                  Add System User
                </h3>
                <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                  Configure role-based access for separate portals and dashboards.
                </p>
              </div>
            </div>

            {/* Error Message */}
            {createUserError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                <span>{createUserError}</span>
              </div>
            )}

            {/* Success Message */}
            {createUserSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{createUserSuccess}</span>
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-4">
              {/* Role Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Select User Role & Access Level
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { role: 'Admin', label: 'Admin', sub: 'Full System', color: 'border-blue-500 bg-blue-50/60 text-blue-700' },
                    { role: 'Partner', label: 'Partner', sub: 'Hotel Portal', color: 'border-purple-500 bg-purple-50/60 text-purple-700' },
                    { role: 'Guest', label: 'Guest', sub: 'Guest Portal', color: 'border-emerald-500 bg-emerald-50/60 text-emerald-700' },
                  ].map((r) => {
                    const isSelected = newUserForm.role === r.role;
                    return (
                      <button
                        key={r.role}
                        type="button"
                        onClick={() => setNewUserForm(f => ({ ...f, role: r.role }))}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? `${r.color} font-bold ring-2 ring-blue-500/20 shadow-xs`
                            : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                        }`}
                      >
                        <span className="block text-xs font-bold">{r.label}</span>
                        <span className="block text-[10px] text-slate-400 font-medium">{r.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newUserForm.fullName}
                  onChange={(e) => setNewUserForm(f => ({ ...f, fullName: e.target.value }))}
                  placeholder="e.g., Alex Johnson"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={newUserForm.email}
                    onChange={(e) => setNewUserForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="user@anacom.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Initial Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={newUserForm.password}
                    onChange={(e) => setNewUserForm(f => ({ ...f, password: e.target.value }))}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-10 pr-10 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Hashed securely with BCrypt for immediate login at /login.
                </p>
              </div>

              {/* Hotel Property Assignment (only for Partner) */}
              {newUserForm.role === 'Partner' && (
                <div className="animate-fade-in bg-purple-50/40 p-3.5 rounded-2xl border border-purple-100">
                  <label className="block text-xs font-bold text-purple-900 mb-1">
                    Assigned Hotel Property <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={newUserForm.hotelId}
                    onChange={(e) => setNewUserForm(f => ({ ...f, hotelId: e.target.value }))}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-purple-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-medium"
                    required
                  >
                    <option value="">-- Choose Hotel Property --</option>
                    {hotels.filter(h => !h.isArchived).map(h => (
                      <option key={h.hotelId} value={h.hotelId}>
                        {h.hotelName} ({h.city}, {h.country})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-purple-700 font-medium mt-1">
                    This links the partner's account directly to this hotel's bookings, revenue, and triage on their dashboard.
                  </p>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex items-center gap-3 pt-3">
                <button
                  type="button"
                  disabled={creatingUser}
                  onClick={() => setShowCreateUserModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {creatingUser ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating User...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Create Account</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          ADD PROPERTY / HOTEL MODAL
      ────────────────────────────────────────────────────────── */}
      {showCreateHotelModal && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity overflow-y-auto animate-fade-in"
          onClick={() => !creatingHotel && setShowCreateHotelModal(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100 relative my-8 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              disabled={creatingHotel}
              onClick={() => setShowCreateHotelModal(false)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shadow-xs shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight">
                  Add New Property
                </h3>
                <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                  Register a hotel or inn into the AnaCom platform.
                </p>
              </div>
            </div>

            {/* Error Message */}
            {createHotelError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                <span>{createHotelError}</span>
              </div>
            )}

            {/* Success Message */}
            {createHotelSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{createHotelSuccess}</span>
              </div>
            )}

            <form onSubmit={handleCreateHotel} className="space-y-4">
              {/* Property Type Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Property Classification <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { type: 'Hotel', label: 'Hotel', icon: '🏨' },
                    { type: 'Inn', label: 'Inn', icon: '🛏️' },
                  ].map((t) => {
                    const isSelected = newHotelForm.hotelType === t.type;
                    return (
                      <button
                        key={t.type}
                        type="button"
                        onClick={() => setNewHotelForm(f => ({ ...f, hotelType: t.type }))}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/70 text-blue-700 font-bold ring-2 ring-blue-500/20 shadow-xs'
                            : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                        }`}
                      >
                        <span className="text-base block mb-0.5">{t.icon}</span>
                        <span className="block text-xs font-bold">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Property Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Property Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newHotelForm.hotelName}
                  onChange={(e) => setNewHotelForm(f => ({ ...f, hotelName: e.target.value }))}
                  placeholder="e.g., Grand Regal Hotel Davao"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                />
              </div>

              {/* Street Address */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Street Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={newHotelForm.address}
                    onChange={(e) => setNewHotelForm(f => ({ ...f, address: e.target.value }))}
                    placeholder="e.g., J.P. Laurel Avenue, Bajada"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                  />
                </div>
              </div>

              {/* City & Country */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    City <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newHotelForm.city}
                    onChange={(e) => setNewHotelForm(f => ({ ...f, city: e.target.value }))}
                    placeholder="Davao City"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={newHotelForm.country}
                    onChange={(e) => setNewHotelForm(f => ({ ...f, country: e.target.value }))}
                    placeholder="Philippines"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Property Description
                </label>
                <textarea
                  rows={3}
                  value={newHotelForm.description}
                  onChange={(e) => setNewHotelForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Highlight key amenities, ambiance, target guests, and neighborhood features..."
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all resize-none"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center gap-3 pt-3">
                <button
                  type="button"
                  disabled={creatingHotel}
                  onClick={() => setShowCreateHotelModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingHotel}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {creatingHotel ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating Property...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create Property</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          EDIT USER MODAL
      ────────────────────────────────────────────────────────── */}
      {editUserModal && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity overflow-y-auto animate-fade-in"
          onClick={() => !editingUser && setEditUserModal(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 relative my-8 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={editingUser}
              onClick={() => setEditUserModal(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shadow-xs shrink-0">
                <Pencil className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight">
                  Edit User Account
                </h3>
                <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                  Update account profile, credentials, and access role.
                </p>
              </div>
            </div>

            {editUserError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                <span>{editUserError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmEditUser} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editUserForm.fullName}
                  onChange={(e) => setEditUserForm(f => ({ ...f, fullName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={editUserForm.email}
                    onChange={(e) => setEditUserForm(f => ({ ...f, email: e.target.value }))}
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Role & Access Permission <span className="text-red-500">*</span>
                </label>
                <select
                  value={editUserForm.role}
                  onChange={(e) => setEditUserForm(f => ({ ...f, role: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20"
                >
                  <option value="Admin">Admin</option>
                  <option value="Partner">Partner</option>
                  <option value="Guest">Guest</option>
                </select>
              </div>

              <div className="flex items-center gap-3 pt-3">
                <button
                  type="button"
                  disabled={editingUser}
                  onClick={() => setEditUserModal(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editingUser}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {editingUser ? (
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

      {/* ──────────────────────────────────────────────────────────
          EDIT PROPERTY MODAL
      ────────────────────────────────────────────────────────── */}
      {editHotelModal && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 transition-opacity overflow-y-auto animate-fade-in"
          onClick={() => !editingHotel && setEditHotelModal(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100 relative my-8 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={editingHotel}
              onClick={() => setEditHotelModal(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shadow-xs shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 tracking-tight">
                  Edit Property Details
                </h3>
                <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500">
                  Modify property name, address, classification, and summary.
                </p>
              </div>
            </div>

            {editHotelError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                <span>{editHotelError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmEditHotel} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Property Classification <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { type: 'Hotel', label: 'Hotel', icon: '🏨' },
                    { type: 'Inn', label: 'Inn', icon: '🛏️' },
                  ].map((t) => {
                    const isSelected = editHotelForm.hotelType === t.type;
                    return (
                      <button
                        key={t.type}
                        type="button"
                        onClick={() => setEditHotelForm(f => ({ ...f, hotelType: t.type }))}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/70 text-blue-700 font-bold ring-2 ring-blue-500/20 shadow-xs'
                            : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                        }`}
                      >
                        <span className="text-base block mb-0.5">{t.icon}</span>
                        <span className="block text-xs font-bold">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Property Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editHotelForm.hotelName}
                  onChange={(e) => setEditHotelForm(f => ({ ...f, hotelName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Street Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={editHotelForm.address}
                    onChange={(e) => setEditHotelForm(f => ({ ...f, address: e.target.value }))}
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    City <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editHotelForm.city}
                    onChange={(e) => setEditHotelForm(f => ({ ...f, city: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={editHotelForm.country}
                    onChange={(e) => setEditHotelForm(f => ({ ...f, country: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Property Description
                </label>
                <textarea
                  rows={3}
                  value={editHotelForm.description}
                  onChange={(e) => setEditHotelForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all resize-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-3">
                <button
                  type="button"
                  disabled={editingHotel}
                  onClick={() => setEditHotelModal(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editingHotel}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {editingHotel ? (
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

      {/* ── Admin Booking & Transaction Details Modal ── */}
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
                    Booking & Transaction Details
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
                  <span className="text-[10px] font-extrabold uppercase text-slate-400">Guest Information</span>
                  <p className="font-bold text-slate-900">{selectedBookingDetails.guestName || `User #${selectedBookingDetails.userId}`}</p>
                  <p className="text-slate-500 text-[11px]">{selectedBookingDetails.guestEmail || '—'}</p>
                  <p className="text-slate-500 text-[11px]">{selectedBookingDetails.guestPhone || '—'}</p>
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
                <span className="text-[10px] font-extrabold uppercase text-slate-400">Financial Ledger Breakdown</span>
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
                  <span>VAT (12% Tax)</span>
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

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  const b = selectedBookingDetails;
                  setSelectedBookingDetails(null);
                  setSelectedReceiptBooking(b);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-sm shadow-emerald-600/20 transition-all cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF Receipt</span>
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

      {/* ── Official Payment Receipt & Tax Invoice Modal ── */}
      {selectedReceiptBooking && (
        <PaymentReceiptModal
          booking={selectedReceiptBooking}
          onClose={() => setSelectedReceiptBooking(null)}
        />
      )}

    </div>
  );
}

export default AdminDashboard;
