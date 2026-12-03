import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router';
import {
  Clock, Search, Plus, RotateCw, CheckCircle2, AlertCircle,
  ShieldCheck, MessageSquare, Bed, ArrowRight, ChevronRight,
  AlertTriangle, Check, Sparkles, User
} from 'lucide-react';
import { fetchFeedbacks, fetchComplaints, fetchFeedbacksByUser } from '../../api/anacomApi';
import { complaints as mockComplaints } from '../../data/mockData';
import { useAuth } from '../../utils/authContext';
import { formatPhilippineDateTime } from '../../utils/philippineTime';

export function GuestComplaintStatus() {
  const [complaintsList, setComplaintsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchId, setSearchId] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    loadComplaints();
  }, [user?.userId]);

  async function loadComplaints() {
    setLoading(true);
    try {
      if (user?.userId) {
        // Fetch only feedbacks belonging to the currently logged in user
        const data = await fetchFeedbacksByUser(user.userId).catch(async () => {
          // Fallback: fetch all and strictly filter by userId
          const all = await fetchFeedbacks().catch(() => []);
          return all.filter(c => Number(c.userId) === Number(user.userId));
        });
        setComplaintsList(data || []);
      } else {
        setComplaintsList([]);
      }
    } catch (err) {
      console.warn('Error loading user feedback:', err);
      setComplaintsList([]);
    } finally {
      setLoading(false);
    }
  }

  // Strictly filter to only the current logged-in user's complaints
  const userFiltered = complaintsList.filter((c) => {
    if (!user?.userId) return false;
    const matchId = Number(c.userId) === Number(user.userId);
    const matchEmail = user.email && c.userEmail && c.userEmail.toLowerCase() === user.email.toLowerCase();
    return matchId || matchEmail;
  });

  const displayedComplaints = userFiltered.filter((c) => {
    const term = searchId.trim().toLowerCase();
    const idMatch = c.complaintId ? String(c.complaintId).includes(term) : String(c.id).includes(term);
    const textMatch =
      (c.description && c.description.toLowerCase().includes(term)) ||
      (c.category && c.category.toLowerCase().includes(term)) ||
      (c.hotelName && c.hotelName.toLowerCase().includes(term));
    const statusMatch = statusFilter === 'all' || (c.status || '').toLowerCase() === statusFilter.toLowerCase();
    return (idMatch || textMatch) && statusMatch;
  });

  const getStatusBadge = (status) => {
    const s = (status || '').toLowerCase();
    switch (s) {
      case 'resolved':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Resolved</span>
          </span>
        );
      case 'in progress':
      case 'in-progress':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600 animate-spin" />
            <span>In Progress</span>
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-50 text-[#2563eb] border border-blue-200">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2563eb]" />
            <span>Submitted / Pending</span>
          </span>
        );
    }
  };

  const getUrgencyBadge = (urgency) => {
    const u = (urgency || '').toLowerCase();
    switch (u) {
      case 'critical':
      case 'high':
        return <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-100">High Urgency</span>;
      case 'medium':
        return <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-100">Medium Urgency</span>;
      default:
        return <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100">Routine</span>;
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#f8fafc] py-8 px-4 sm:px-6 relative overflow-hidden font-['Inter',sans-serif] text-slate-800">
      {/* Ambient Orbs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] rounded-full bg-blue-200/30 blur-[120px]"></div>
        <div className="absolute top-[60%] -right-[10%] w-[50%] h-[50%] rounded-full bg-sky-200/20 blur-[120px]"></div>
      </div>

      <div className="max-w-4xl mx-auto relative z-10 space-y-6">
        {/* Top Header Card */}
        <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2563eb] bg-[#eff6ff] px-3 py-1 rounded-full border border-blue-100 inline-block">
                Live Resolution Dispatch
              </span>
              {user && (
                <span className="text-[10px] font-extrabold text-slate-700 bg-slate-100 px-3 py-1 rounded-full border border-slate-200 inline-flex items-center gap-1.5">
                  <User className="w-3 h-3 text-[#2563eb]" />
                  <span>Account: {user.fullName || user.email}</span>
                </span>
              )}
            </div>
            <h1 className="font-['Inter',sans-serif] text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
              During-Stay Feedback Status
            </h1>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 mt-1">
              Monitor active in-house requests, front desk acknowledgments, and resolution logs in real time.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={loadComplaints}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              to="/feedback/access"
              className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 flex items-center gap-1.5 no-underline cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Feedback</span>
            </Link>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-2xl p-4 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by ticket ID, room, or issue category..."
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#2563eb]"
            />
          </div>

          <div className="flex items-center gap-1.5 self-start sm:self-auto shrink-0">
            {['all', 'in-progress', 'resolved'].map(f => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${statusFilter === f
                    ? 'bg-[#2563eb] text-white shadow-xs'
                    : 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
              >
                {f.replace('-', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Complaints Feed */}
        {loading ? (
          <div className="text-center py-16 bg-white/60 backdrop-blur-md rounded-3xl border border-white/80">
            <div className="w-8 h-8 border-2 border-[#2563eb] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="font-['Inter',sans-serif] text-xs font-semibold text-slate-500">
              Retrieving live feedback and triage status...
            </p>
          </div>
        ) : !user ? (
          <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-12 text-center shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <div className="w-16 h-16 bg-blue-50 text-[#2563eb] rounded-2xl flex items-center justify-center mx-auto mb-4">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 mb-1">
              Sign In to Track Your Feedback
            </h3>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 max-w-sm mx-auto mb-5">
              Please sign in with your guest account to view and monitor your submitted in-stay requests and resolutions.
            </p>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 no-underline cursor-pointer"
            >
              <span>Sign In to Continue</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : displayedComplaints.length === 0 ? (
          <div className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-12 text-center shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <div className="w-16 h-16 bg-blue-50 text-[#2563eb] rounded-2xl flex items-center justify-center mx-auto mb-4">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h3 className="font-['Inter',sans-serif] text-lg font-black text-slate-900 mb-1">
              No Active Feedback on Record
            </h3>
            <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-500 max-w-sm mx-auto mb-5">
              {searchId || statusFilter !== 'all'
                ? "No feedback submitted by your account matches your current search or filter."
                : `You (${user.fullName || user.email}) haven't submitted any in-stay feedback yet.`}
            </p>
            <Link
              to="/feedback/access"
              className="inline-flex items-center gap-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 no-underline cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Submit Room Feedback</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {displayedComplaints.map((c) => {
              const ticketId = c.complaintId || c.id;
              const isResolved = (c.status || '').toLowerCase() === 'resolved';
              const isInProgress = (c.status || '').toLowerCase() === 'in progress' || (c.status || '').toLowerCase() === 'in-progress';
              return (
                <div
                  key={ticketId}
                  className="bg-white/85 backdrop-blur-xl border border-white/90 rounded-3xl p-6 sm:p-7 shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:shadow-md transition-all space-y-4"
                >
                  {/* Top Bar: Ticket ID, Hotel, Category & Status */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                        #{ticketId}
                      </span>
                      {c.hotelName && (
                        <span className="font-['Inter',sans-serif] text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                          {c.hotelName}
                        </span>
                      )}
                      <span className="font-['Inter',sans-serif] text-xs font-extrabold text-[#2563eb] bg-blue-50 px-3 py-1 rounded-lg border border-blue-100">
                        {c.category || 'Maintenance'}
                      </span>
                      {getUrgencyBadge(c.urgency)}
                    </div>
                    <div>{getStatusBadge(c.status)}</div>
                  </div>

                  {/* Description & Multilingual Translation */}
                  <div>
                    <p className="font-['Inter',sans-serif] text-xs font-medium text-slate-700 leading-relaxed">
                      {c.description}
                    </p>
                    {c.translatedDescription && (
                      <div className="mt-2 p-2.5 bg-blue-50/50 rounded-xl border border-blue-100 text-[11px] text-blue-900 font-medium">
                        <span className="font-bold">English Translation: </span>
                        {c.translatedDescription}
                      </div>
                    )}
                  </div>

                  {/* Visual 4-Stage Progress Bar */}
                  <div className="pt-2">
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="flex flex-col items-center">
                        <div className="w-6 h-6 rounded-full bg-[#2563eb] text-white flex items-center justify-center text-[10px] font-bold mb-1">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-['Inter',sans-serif] text-[10px] font-extrabold text-[#2563eb]">Submitted</span>
                      </div>

                      <div className="flex flex-col items-center">
                        <div className="w-6 h-6 rounded-full bg-[#2563eb] text-white flex items-center justify-center text-[10px] font-bold mb-1">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-['Inter',sans-serif] text-[10px] font-extrabold text-[#2563eb]">AI Triaged</span>
                      </div>

                      <div className="flex flex-col items-center">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold mb-1 ${isInProgress || isResolved
                            ? 'bg-amber-500 text-white'
                            : 'bg-slate-100 text-slate-400'
                          }`}>
                          {isInProgress || isResolved ? <Check className="w-3.5 h-3.5" /> : '3'}
                        </div>
                        <span className={`font-['Inter',sans-serif] text-[10px] font-extrabold ${isInProgress || isResolved ? 'text-amber-600' : 'text-slate-400'
                          }`}>
                          In Progress
                        </span>
                      </div>

                      <div className="flex flex-col items-center">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold mb-1 ${isResolved
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-100 text-slate-400'
                          }`}>
                          {isResolved ? <Check className="w-3.5 h-3.5" /> : '4'}
                        </div>
                        <span className={`font-['Inter',sans-serif] text-[10px] font-extrabold ${isResolved ? 'text-emerald-600' : 'text-slate-400'
                          }`}>
                          Resolved
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Resolution Notes Log (if available) */}
                  {c.resolutionNotes && (
                    <div className="p-3.5 bg-emerald-50/60 rounded-2xl border border-emerald-100/80 space-y-1">
                      <span className="font-['Inter',sans-serif] text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Front Desk & Engineering Response
                      </span>
                      <p className="font-['Inter',sans-serif] text-xs font-medium text-emerald-950 whitespace-pre-wrap leading-relaxed">
                        {c.resolutionNotes}
                      </p>
                    </div>
                  )}

                  {/* Footer Timestamp & Stay Reference */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-medium text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Reported on {formatPhilippineDateTime(c.complaintDate || c.feedbackDate || c.dateSubmitted || Date.now())}</span>
                    </div>
                    <span className="font-bold text-slate-600">
                      Room {c.roomNumber || c.roomId || '507'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default GuestComplaintStatus;
