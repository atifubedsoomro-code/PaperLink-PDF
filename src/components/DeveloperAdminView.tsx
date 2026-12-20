import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Compass,
  Download,
  Eye,
  FileText,
  Filter,
  Globe,
  Layers,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  RefreshCw,
  Reply,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sliders,
  Star,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import {
  DAILY_TOOL_OPTIONS,
  DISCOVERY_SOURCE_OPTIONS,
  VISITOR_ROLE_OPTIONS,
  VisitorEngagementRecord,
  WelcomeCardConfig,
} from '../types';
import {
  DEFAULT_WELCOME_CARD_CONFIG,
  FEEDBACK_ADMIN_EMAIL,
  deletePublicReviewAdmin,
  deleteVisitorEngagementAdmin,
  getWelcomeCardConfig,
  saveWelcomeCardConfig,
  subscribeToPublicReviews,
  subscribeToVisitorEngagementsAdmin,
  updatePublicReviewSolutionInFirestore,
} from '../firebase';
import {
  FeedbackEntry,
  TOOL_OPTIONS_BY_CATEGORY,
  ToolCategory,
  fetchLiveFeedbackEntries,
  getLocalFeedbackEntries,
  mergeFeedbackEntries,
} from '../services/feedbackSheets';
import { WELCOME_SEEN_STORAGE_KEY } from './FirstVisitWelcomeModal';

type DevTab = 'overview' | 'engagements' | 'reviews' | 'welcome-config';
type EngagementGroupMode = 'by-role' | 'by-source' | 'by-tool' | 'table';
type ReviewFilterMode = 'all' | 'open' | 'in-review' | 'resolved';

interface DeveloperAdminViewProps {
  user: User | null;
  isLoggingIn: boolean;
  onLogin: () => void;
  onLogout: () => void;
  onBackHome: () => void;
  onPreviewWelcomeCard: (config: WelcomeCardConfig) => void;
  sheetUrl: string;
  webhookUrl: string;
}

const TOOL_CATEGORIES = Object.keys(TOOL_OPTIONS_BY_CATEGORY) as ToolCategory[];

function formatActionLabel(action: VisitorEngagementRecord['action']): string {
  if (action === 'explore-marketing') return 'Explored /marketing';
  if (action === 'continue-docs') return 'Continued to Docs';
  return 'Dismissed';
}

function formatActionTone(action: VisitorEngagementRecord['action']): string {
  if (action === 'explore-marketing') {
    return 'text-blue-700 dark:text-sky-300';
  }
  if (action === 'continue-docs') {
    return 'text-emerald-700 dark:text-emerald-300';
  }
  return 'text-slate-500 dark:text-zinc-400';
}

function formatDateTime(ts: number): string {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function exportEngagementsCsv(rows: VisitorEngagementRecord[]): void {
  const header = [
    'ID',
    'Date',
    'Timestamp',
    'Visitor Name',
    'Role',
    'Discovery Source',
    'Website / Detail',
    'Daily Tools',
    'Daily Tools Note',
    'Action',
    'Device',
    'Entry Path',
  ].join(',');
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = rows.map((r) =>
    [
      r.id,
      r.date,
      new Date(r.createdAt || Date.now()).toISOString(),
      r.visitorName,
      r.role,
      r.sourceCategory,
      r.sourceDetail,
      (r.dailyTools || []).join(' | '),
      r.dailyToolsNote || '',
      r.action,
      r.deviceType,
      r.entryPath,
    ]
      .map(esc)
      .join(',')
  );
  const blob = new Blob([[header, ...lines].join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PaperLink_Visitor_Engagements_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const DeveloperAdminView: React.FC<DeveloperAdminViewProps> = ({
  user,
  isLoggingIn,
  onLogin,
  onLogout,
  onBackHome,
  onPreviewWelcomeCard,
  sheetUrl,
  webhookUrl,
}) => {
  const isDevAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email?.trim().toLowerCase() === FEEDBACK_ADMIN_EMAIL.toLowerCase()
  );

  const [activeTab, setActiveTab] = useState<DevTab>('overview');
  const [groupMode, setGroupMode] = useState<EngagementGroupMode>('by-role');
  const [engagementSearch, setEngagementSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [toolFilter, setToolFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState<'ALL' | VisitorEngagementRecord['action']>('ALL');

  const [engagements, setEngagements] = useState<VisitorEngagementRecord[]>([]);
  const [engagementsLoaded, setEngagementsLoaded] = useState(false);
  const [engagementError, setEngagementError] = useState<string | null>(null);
  const [deletingEngagementId, setDeletingEngagementId] = useState<string | null>(null);

  // Reviews + Team Replies state
  const [cloudReviews, setCloudReviews] = useState<FeedbackEntry[]>([]);
  const [sheetReviews, setSheetReviews] = useState<FeedbackEntry[]>([]);
  const [localReviews, setLocalReviews] = useState<FeedbackEntry[]>(() => getLocalFeedbackEntries());
  const [reviewFilter, setReviewFilter] = useState<ReviewFilterMode>('all');
  const [reviewCategoryFilter, setReviewCategoryFilter] = useState<string>('ALL');
  const [reviewSearch, setReviewSearch] = useState('');
  const [isRefreshingReviews, setIsRefreshingReviews] = useState(false);

  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<'In Review' | 'Resolved'>('Resolved');
  const [draftReply, setDraftReply] = useState('');
  const [savingReviewId, setSavingReviewId] = useState<string | null>(null);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [reviewActionNotice, setReviewActionNotice] = useState<string | null>(null);
  const [reviewActionError, setReviewActionError] = useState<string | null>(null);

  // Welcome Card Configuration state
  const [welcomeConfig, setWelcomeConfig] = useState<WelcomeCardConfig>(DEFAULT_WELCOME_CARD_CONFIG);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [configMessage, setConfigMessage] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  // Subscribe strictly when verified developer admin is active
  useEffect(() => {
    if (!isDevAdmin) {
      setEngagements([]);
      setEngagementsLoaded(false);
      return;
    }

    setEngagementError(null);
    const unsubscribe = subscribeToVisitorEngagementsAdmin(
      (rows) => {
        setEngagements(rows);
        setEngagementsLoaded(true);
      },
      (err) => {
        setEngagementError(
          err instanceof Error ? err.message : 'Unable to stream live engagement analytics.'
        );
        setEngagementsLoaded(true);
      }
    );
    return () => unsubscribe();
  }, [isDevAdmin]);

  // Subscribe to publicReviews + load sheet/api reviews
  const refreshReviewsFeed = useCallback(async () => {
    setIsRefreshingReviews(true);
    try {
      const res = await fetchLiveFeedbackEntries({ sheetUrl, webhookUrl });
      setSheetReviews(res.entries);
      setLocalReviews(getLocalFeedbackEntries());
    } finally {
      setIsRefreshingReviews(false);
    }
  }, [sheetUrl, webhookUrl]);

  useEffect(() => {
    if (!isDevAdmin) return;
    const unsubscribe = subscribeToPublicReviews(
      (rows) => {
        setCloudReviews(rows.map((r) => ({ ...r, syncedToFirestore: true })));
      },
      () => {
        // Fallback relies on sheet + local entries
      }
    );
    void refreshReviewsFeed();
    return () => unsubscribe();
  }, [isDevAdmin, refreshReviewsFeed]);

  // Load Welcome Card configuration
  useEffect(() => {
    if (!isDevAdmin) return;
    let active = true;
    setIsLoadingConfig(true);
    void getWelcomeCardConfig()
      .then((cfg) => {
        if (active) setWelcomeConfig(cfg);
      })
      .finally(() => {
        if (active) setIsLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, [isDevAdmin]);

  const allReviews = useMemo(
    () => mergeFeedbackEntries(cloudReviews, mergeFeedbackEntries(sheetReviews, localReviews)),
    [cloudReviews, sheetReviews, localReviews]
  );

  // Analytics calculations
  const engagementMetrics = useMemo(() => {
    const total = engagements.length;
    const exploreCount = engagements.filter((e) => e.action === 'explore-marketing').length;
    const continueCount = engagements.filter((e) => e.action === 'continue-docs').length;
    const dismissedCount = engagements.filter((e) => e.action === 'dismissed').length;

    const exploreRate = total > 0 ? Math.round((exploreCount / total) * 100) : 0;
    const continueRate = total > 0 ? Math.round((continueCount / total) * 100) : 0;

    const roleMap = new Map<string, number>();
    const sourceMap = new Map<string, number>();
    const toolsMap = new Map<string, number>();
    const websiteHighlights: Array<{ name: string; source: string; detail: string; createdAt: number }> = [];
    const customToolNotes: Array<{ name: string; role: string; note: string; tools: string[]; createdAt: number }> = [];

    for (const item of engagements) {
      const rKey = item.role || 'Prefer not to say';
      roleMap.set(rKey, (roleMap.get(rKey) || 0) + 1);

      const sKey = item.sourceCategory || 'Direct / Unspecified';
      sourceMap.set(sKey, (sourceMap.get(sKey) || 0) + 1);

      const selectedTools = Array.isArray(item.dailyTools) ? item.dailyTools : [];
      for (const toolName of selectedTools) {
        if (!toolName) continue;
        toolsMap.set(toolName, (toolsMap.get(toolName) || 0) + 1);
      }

      if (item.sourceDetail?.trim()) {
        websiteHighlights.push({
          name: item.visitorName || 'Guest',
          source: sKey,
          detail: item.sourceDetail.trim(),
          createdAt: item.createdAt,
        });
      }

      if (item.dailyToolsNote?.trim() || selectedTools.length > 0) {
        customToolNotes.push({
          name: item.visitorName || 'Guest',
          role: rKey,
          note: (item.dailyToolsNote || '').trim(),
          tools: selectedTools,
          createdAt: item.createdAt,
        });
      }
    }

    const byRole = Array.from(roleMap.entries())
      .map(([label, count]) => ({
        label,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const bySource = Array.from(sourceMap.entries())
      .map(([label, count]) => ({
        label,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const respondentsWithTools = engagements.filter(
      (e) => (e.dailyTools && e.dailyTools.length > 0) || Boolean(e.dailyToolsNote?.trim())
    ).length;
    const toolDenominator = Math.max(1, respondentsWithTools || total);
    const byTool = Array.from(toolsMap.entries())
      .map(([label, count]) => ({
        label,
        count,
        pct: Math.round((count / toolDenominator) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    return {
      total,
      exploreCount,
      continueCount,
      dismissedCount,
      exploreRate,
      continueRate,
      dismissedRate: total > 0 ? Math.round((dismissedCount / total) * 100) : 0,
      respondentsWithTools,
      byRole,
      bySource,
      byTool,
      websiteHighlights: websiteHighlights.slice(0, 12),
      customToolNotes: customToolNotes.slice(0, 12),
    };
  }, [engagements]);

  const reviewMetrics = useMemo(() => {
    const total = allReviews.length;
    const avg =
      total > 0
        ? (allReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / total).toFixed(1)
        : '0.0';
    const resolved = allReviews.filter((r) => {
      const st = (r.status || '').toLowerCase();
      return st.includes('resolv') || Boolean((r.resolutionNotes || '').trim());
    }).length;
    const inReview = allReviews.filter((r) =>
      (r.status || '').toLowerCase().includes('review')
    ).length;
    const needsReply = Math.max(0, total - resolved);
    return { total, avg, resolved, inReview, needsReply };
  }, [allReviews]);

  const filteredEngagements = useMemo(() => {
    const q = engagementSearch.trim().toLowerCase();
    return engagements.filter((item) => {
      if (roleFilter !== 'ALL' && item.role !== roleFilter) return false;
      if (sourceFilter !== 'ALL' && item.sourceCategory !== sourceFilter) return false;
      if (toolFilter !== 'ALL' && !(item.dailyTools || []).includes(toolFilter)) return false;
      if (actionFilter !== 'ALL' && item.action !== actionFilter) return false;
      if (!q) return true;
      return (
        item.visitorName.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q) ||
        item.sourceCategory.toLowerCase().includes(q) ||
        item.sourceDetail.toLowerCase().includes(q) ||
        (item.dailyTools || []).some((t) => t.toLowerCase().includes(q)) ||
        (item.dailyToolsNote || '').toLowerCase().includes(q)
      );
    });
  }, [engagements, engagementSearch, roleFilter, sourceFilter, toolFilter, actionFilter]);

  const groupedEngagements = useMemo(() => {
    const map = new Map<string, VisitorEngagementRecord[]>();
    for (const item of filteredEngagements) {
      if (groupMode === 'by-tool') {
        const tools = item.dailyTools && item.dailyTools.length > 0 ? item.dailyTools : ['General / Unspecified'];
        for (const t of tools) {
          const arr = map.get(t) || [];
          arr.push(item);
          map.set(t, arr);
        }
      } else {
        const key =
          groupMode === 'by-source'
            ? item.sourceCategory || 'Direct / Unspecified'
            : item.role || 'Prefer not to say';
        const arr = map.get(key) || [];
        arr.push(item);
        map.set(key, arr);
      }
    }
    return Array.from(map.entries())
      .map(([group, items]) => ({ group, items }))
      .sort((a, b) => b.items.length - a.items.length);
  }, [filteredEngagements, groupMode]);

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return allReviews.filter((r) => {
      const st = (r.status || '').toLowerCase();
      const hasSolution = Boolean((r.resolutionNotes || '').trim());
      const isResolved = st.includes('resolv') || hasSolution;
      const isInReview = st.includes('review');

      if (reviewFilter === 'resolved' && !isResolved) return false;
      if (reviewFilter === 'in-review' && !isInReview) return false;
      if (reviewFilter === 'open' && isResolved) return false;

      if (reviewCategoryFilter !== 'ALL' && r.toolCategory !== reviewCategoryFilter) return false;
      if (!q) return true;
      return (
        (r.userName || '').toLowerCase().includes(q) ||
        (r.toolCategory || '').toLowerCase().includes(q) ||
        (r.specificTool || '').toLowerCase().includes(q) ||
        (r.details || '').toLowerCase().includes(q) ||
        (r.resolutionNotes || '').toLowerCase().includes(q)
      );
    });
  }, [allReviews, reviewFilter, reviewCategoryFilter, reviewSearch]);

  const handleOpenReplyEditor = (entry: FeedbackEntry) => {
    setEditingReviewId(entry.feedbackId);
    setDraftStatus(entry.status === 'In Review' ? 'In Review' : 'Resolved');
    setDraftReply(entry.resolutionNotes || '');
    setReviewActionError(null);
    setReviewActionNotice(null);
  };

  const handleSaveReviewReply = async (entry: FeedbackEntry) => {
    setSavingReviewId(entry.feedbackId);
    setReviewActionError(null);
    setReviewActionNotice(null);
    try {
      await updatePublicReviewSolutionInFirestore(entry, {
        status: draftStatus,
        resolutionNotes: draftReply.trim(),
        syncedToGoogleSheet: entry.syncedToGoogleSheet,
      });
      setEditingReviewId(null);
      setReviewActionNotice(`Saved reply for ${entry.feedbackId}.`);
    } catch (err) {
      setReviewActionError(
        err instanceof Error ? err.message : 'Could not save reply to Firestore.'
      );
    } finally {
      setSavingReviewId(null);
    }
  };

  const handleDeleteReview = async (entry: FeedbackEntry) => {
    setDeletingReviewId(entry.feedbackId);
    setReviewActionError(null);
    setReviewActionNotice(null);
    try {
      await deletePublicReviewAdmin(entry.feedbackId);
      try {
        const remaining = getLocalFeedbackEntries().filter(
          (item) => item.feedbackId !== entry.feedbackId
        );
        window.localStorage.setItem('paperlink_feedback_entries_v1', JSON.stringify(remaining));
        setLocalReviews(remaining);
      } catch {
        // ignore storage errors
      }
      setSheetReviews((prev) => prev.filter((item) => item.feedbackId !== entry.feedbackId));
      setReviewActionNotice(`Deleted review ${entry.feedbackId}.`);
    } catch (err) {
      setReviewActionError(err instanceof Error ? err.message : 'Failed to delete review.');
    } finally {
      setDeletingReviewId(null);
    }
  };

  const handleDeleteEngagement = async (id: string) => {
    setDeletingEngagementId(id);
    setEngagementError(null);
    try {
      await deleteVisitorEngagementAdmin(id);
    } catch (err) {
      setEngagementError(
        err instanceof Error ? err.message : 'Could not remove engagement entry.'
      );
    } finally {
      setDeletingEngagementId(null);
    }
  };

  const handleSaveWelcomeSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConfig(true);
    setConfigMessage(null);
    setConfigError(null);
    try {
      const saved = await saveWelcomeCardConfig(welcomeConfig);
      setWelcomeConfig(saved);
      setConfigMessage('Welcome Card settings saved and synced globally.');
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleResetSeenFlag = () => {
    try {
      window.localStorage.removeItem(WELCOME_SEEN_STORAGE_KEY);
      setConfigMessage('Cleared first-visit flag on this browser. Visiting / will show the Welcome Card.');
    } catch {
      setConfigError('Could not clear local browser storage.');
    }
  };

  // Restricted Gate when signed-out or signed into a non-developer email
  if (!isDevAdmin) {
    return (
      <div className="max-w-xl mx-auto py-12 px-4">
        <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-7 sm:p-9 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.2)] space-y-5 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl border border-blue-200 dark:border-sky-500/30 bg-blue-50 dark:bg-sky-950/40 text-blue-600 dark:text-sky-400 flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              Developer Admin Access Only
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
              This Dev console displays live visitor engagement analytics, Welcome Card controls,
              and review moderation strictly for the authorized developer account.
            </p>
          </div>

          {user ? (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070912] p-4 text-xs text-slate-600 dark:text-zinc-300 space-y-2">
              <p>
                Signed in as <strong className="text-slate-900 dark:text-white">{user.email}</strong>
              </p>
              <p>Sign out and sign in with the authorized developer Google account to unlock.</p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onBackHome}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to PaperLink</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out &amp; Switch Account</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isLoggingIn}
                onClick={onLogin}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] hover:brightness-110 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isLoggingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{isLoggingIn ? 'Signing in...' : 'Sign in as Developer'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Developer Console · {user?.email}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              Engagements, Reviews &amp; Welcome Card
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-300">
              Categorized visitor check-ins by role and discovery website, live review replies, and first-visit onboarding settings.
            </p>
          </div>

            <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPreviewWelcomeCard(welcomeConfig)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Preview 4-Step Onboarding</span>
            </button>
            <button
              type="button"
              onClick={() => exportEngagementsCsv(filteredEngagements)}
              disabled={filteredEngagements.length === 0}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV ({filteredEngagements.length})</span>
            </button>
          </div>
        </div>

        {/* 4 Single-Elevation KPI Strip */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-[#070912] p-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Total Visitor Check-Ins
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-950 dark:text-white tabular-nums">
              {engagementMetrics.total}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400 tabular-nums">
              {engagementMetrics.exploreCount} explored · {engagementMetrics.continueCount} docs
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-[#070912] p-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Explore /marketing Rate
            </p>
            <p className="mt-1 text-2xl font-extrabold text-blue-600 dark:text-sky-400 tabular-nums">
              {engagementMetrics.exploreRate}%
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
              Clicked &ldquo;Explore What is PaperLink&rdquo;
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-[#070912] p-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Continue to Documents
            </p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {engagementMetrics.continueRate}%
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
              Started working directly on /
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-[#070912] p-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Reviews &amp; Reply Queue
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-950 dark:text-white tabular-nums">
              {reviewMetrics.avg}★ · {reviewMetrics.needsReply} open
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400 tabular-nums">
              {reviewMetrics.total} total · {reviewMetrics.resolved} resolved
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Developer dashboard sections"
          className="mt-5 pt-4 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap gap-1.5"
        >
          {[
            { id: 'overview' as DevTab, label: 'Graphical & Text Overview', icon: BarChart3 },
            {
              id: 'engagements' as DevTab,
              label: `Categorized Answers (${engagements.length})`,
              icon: Users,
            },
            {
              id: 'reviews' as DevTab,
              label: `Reviews & Replies (${reviewMetrics.needsReply} open)`,
              icon: MessageSquare,
            },
            { id: 'welcome-config' as DevTab, label: 'Onboarding Config', icon: Sliders },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                    : 'border-slate-200 dark:border-white/12 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {engagementError && (
        <div className="rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-800 dark:text-rose-200">
          {engagementError}
        </div>
      )}

      {/* TAB 1: GRAPHICAL & TEXT OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Graphical Donut Chart: Visitor Destination & Action Split */}
          <section className="lg:col-span-12 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              {/* SVG Donut Chart */}
              <div className="flex items-center gap-5 shrink-0">
                <div className="relative w-32 h-32">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" role="img" aria-label="Onboarding destination distribution chart">
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="14"
                      className="text-slate-100 dark:text-white/10"
                    />
                    {(() => {
                      const total = Math.max(1, engagementMetrics.total);
                      const circ = 2 * Math.PI * 46;
                      const exploreLen = (engagementMetrics.exploreCount / total) * circ;
                      const continueLen = (engagementMetrics.continueCount / total) * circ;
                      const dismissLen = (engagementMetrics.dismissedCount / total) * circ;
                      return (
                        <>
                          {engagementMetrics.exploreCount > 0 && (
                            <circle
                              cx="60"
                              cy="60"
                              r="46"
                              fill="none"
                              stroke="#2563eb"
                              strokeWidth="14"
                              strokeDasharray={`${exploreLen} ${circ}`}
                              strokeDashoffset={0}
                            />
                          )}
                          {engagementMetrics.continueCount > 0 && (
                            <circle
                              cx="60"
                              cy="60"
                              r="46"
                              fill="none"
                              stroke="#10b981"
                              strokeWidth="14"
                              strokeDasharray={`${continueLen} ${circ}`}
                              strokeDashoffset={-exploreLen}
                            />
                          )}
                          {engagementMetrics.dismissedCount > 0 && (
                            <circle
                              cx="60"
                              cy="60"
                              r="46"
                              fill="none"
                              stroke="#94a3b8"
                              strokeWidth="14"
                              strokeDasharray={`${dismissLen} ${circ}`}
                              strokeDashoffset={-(exploreLen + continueLen)}
                            />
                          )}
                        </>
                      );
                    })()}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-extrabold text-slate-950 dark:text-white tabular-nums">
                      {engagementMetrics.total}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Total
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                    <span className="font-bold text-slate-800 dark:text-zinc-100">
                      Explore /marketing:
                    </span>
                    <span className="font-mono text-slate-600 dark:text-zinc-300 tabular-nums">
                      {engagementMetrics.exploreCount} ({engagementMetrics.exploreRate}%)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                    <span className="font-bold text-slate-800 dark:text-zinc-100">
                      Work on Documents:
                    </span>
                    <span className="font-mono text-slate-600 dark:text-zinc-300 tabular-nums">
                      {engagementMetrics.continueCount} ({engagementMetrics.continueRate}%)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0" />
                    <span className="font-bold text-slate-800 dark:text-zinc-100">
                      Dismissed / Skipped:
                    </span>
                    <span className="font-mono text-slate-600 dark:text-zinc-300 tabular-nums">
                      {engagementMetrics.dismissedCount} ({engagementMetrics.dismissedRate}%)
                    </span>
                  </div>
                </div>
              </div>

              {/* Step-Wise Graphical Funnel Readout */}
              <div className="flex-1 md:border-l md:border-slate-200/80 dark:md:border-white/10 md:pl-6 space-y-2">
                <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
                  4-Step Onboarding Funnel Summary (Graphic + Text)
                </h2>
                <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                  Visitors see the non-blocking top-left corner card first, then complete{' '}
                  <strong>Step 1 (Name)</strong> &rarr; <strong>Step 2 (Role)</strong> &rarr;{' '}
                  <strong>Step 3 (Discovery Source)</strong> &rarr;{' '}
                  <strong>Step 4 (Daily Tools Used)</strong>.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                  <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#070912] p-2.5">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">Unique Roles</span>
                    <div className="font-extrabold text-slate-950 dark:text-white tabular-nums">
                      {engagementMetrics.byRole.length}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#070912] p-2.5">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">Sources Tracked</span>
                    <div className="font-extrabold text-slate-950 dark:text-white tabular-nums">
                      {engagementMetrics.bySource.length}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#070912] p-2.5">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">Tool Responders</span>
                    <div className="font-extrabold text-blue-600 dark:text-sky-400 tabular-nums">
                      {engagementMetrics.respondentsWithTools}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#070912] p-2.5">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">Top Tool Need</span>
                    <div className="font-extrabold text-slate-950 dark:text-white truncate">
                      {engagementMetrics.byTool[0]?.label || '—'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Daily Tools Used: Graphical Chart + Text Notes */}
          <section className="lg:col-span-12 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <span>Step 4: Daily Tools Used (Graphical Demand &amp; Written Notes)</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Visualizes which tools visitors rely on daily alongside their exact text answers
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGroupMode('by-tool');
                  setActiveTab('engagements');
                }}
                className="text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Group Answers by Tool
              </button>
            </div>

            {engagementMetrics.byTool.length === 0 && engagementMetrics.customToolNotes.length === 0 ? (
              <p className="py-5 text-xs text-slate-500 dark:text-zinc-400">
                No daily-tool answers recorded yet. Completed 4-step wizard submissions will populate this chart and text feed automatically.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left: Graphical Bar Chart */}
                <div className="lg:col-span-7 space-y-3">
                  {engagementMetrics.byTool.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Visitors only entered custom notes so far.
                    </p>
                  ) : (
                    engagementMetrics.byTool.map((tool) => (
                      <div key={tool.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold gap-2">
                          <span className="text-slate-900 dark:text-zinc-100 truncate">{tool.label}</span>
                          <span className="text-slate-500 dark:text-zinc-400 tabular-nums shrink-0">
                            {tool.count} {tool.count === 1 ? 'user' : 'users'} · {tool.pct}%
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[linear-gradient(90deg,#6366f1,#2563eb,#38bdf8)]"
                            style={{ width: `${Math.max(tool.pct, 6)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Right: Structured Text Feed of Selected Tools & Notes */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Exact tool answers and visitor notes"
                  className="lg:col-span-5 rounded-2xl border border-slate-200/85 dark:border-white/10 bg-slate-50/70 dark:bg-[#070912] p-4 space-y-2.5 max-h-[300px] overflow-y-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                    Exact Tool Answers &amp; Notes
                  </h3>
                  <div className="divide-y divide-slate-200/70 dark:divide-white/8">
                    {engagementMetrics.customToolNotes.map((entry, idx) => (
                      <div key={`${entry.createdAt}-${idx}`} className="py-2 space-y-0.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-950 dark:text-white">
                            {entry.name} · <span className="font-normal text-slate-500 dark:text-zinc-400">{entry.role}</span>
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                            {formatDateTime(entry.createdAt)}
                          </span>
                        </div>
                        {entry.tools.length > 0 && (
                          <p className="text-[11px] text-blue-700 dark:text-sky-300 font-medium">
                            Tools: {entry.tools.join(', ')}
                          </p>
                        )}
                        {entry.note && (
                          <p className="text-[11px] text-slate-600 dark:text-zinc-300">
                            Note: &ldquo;{entry.note}&rdquo;
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Breakdown by Role */}
          <section className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
                  Step 2: Visitors by Role
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Student, Officer, Teacher, Government, and business roles
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGroupMode('by-role');
                  setActiveTab('engagements');
                }}
                className="text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Inspect All
              </button>
            </div>

            {!engagementsLoaded ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading role analytics...</span>
              </div>
            ) : engagementMetrics.byRole.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-zinc-400">
                No visitor check-ins recorded yet. When first-time users finish the onboarding wizard,
                categorized role counts appear live here.
              </p>
            ) : (
              <div className="space-y-3">
                {engagementMetrics.byRole.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-800 dark:text-zinc-100">{item.label}</span>
                      <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
                        {item.count} · {item.pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[linear-gradient(90deg,#2563eb,#38bdf8)]"
                        style={{ width: `${Math.max(item.pct, 4)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Breakdown by Discovery Source & Websites */}
          <section className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
                  Step 3: Where Visitors Found PaperLink
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Websites, search engines, videos, and referrals
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGroupMode('by-source');
                  setActiveTab('engagements');
                }}
                className="text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Group by Source
              </button>
            </div>

            {engagementMetrics.bySource.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-zinc-400">
                Discovery website breakdown will appear once visitors respond.
              </p>
            ) : (
              <div className="space-y-3">
                {engagementMetrics.bySource.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-800 dark:text-zinc-100">{item.label}</span>
                      <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
                        {item.count} · {item.pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[linear-gradient(90deg,#0ea5e9,#10b981)]"
                        style={{ width: `${Math.max(item.pct, 4)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Custom Websites & Recent Activity + Open Reviews Preview */}
          <section className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>Exact Websites &amp; Channels Mentioned</span>
            </h2>
            {engagementMetrics.websiteHighlights.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400 py-4">
                No custom website links or referral notes entered yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/8">
                {engagementMetrics.websiteHighlights.map((w, idx) => (
                  <div key={`${w.createdAt}-${idx}`} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {w.detail}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                        {w.name} · {w.source}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500 shrink-0 tabular-nums">
                      {formatDateTime(w.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <span>Recent Reviews Needing Attention</span>
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('reviews')}
                className="text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Reply to Reviews
              </button>
            </div>
            {allReviews.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400 py-4">
                No reviews loaded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/8">
                {allReviews.slice(0, 5).map((r) => {
                  const hasReply = Boolean((r.resolutionNotes || '').trim());
                  return (
                    <div key={r.feedbackId} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {r.userName || 'Anonymous'} · {r.rating}★ · {r.toolCategory}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-zinc-300 line-clamp-2">
                          {r.details}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('reviews');
                          handleOpenReplyEditor(r);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/12 text-[11px] font-bold text-blue-600 dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-white/5 shrink-0 cursor-pointer"
                      >
                        {hasReply ? 'Edit Reply' : 'Reply'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: CATEGORIZED ENGAGEMENTS */}
      {activeTab === 'engagements' && (
        <section className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6 space-y-5">
          {/* Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'by-role' as EngagementGroupMode, label: 'Categorized by Role', icon: Users },
                { id: 'by-source' as EngagementGroupMode, label: 'Categorized by Website / Source', icon: Globe },
                { id: 'by-tool' as EngagementGroupMode, label: 'Categorized by Daily Tools', icon: Wrench },
                { id: 'table' as EngagementGroupMode, label: 'Table View', icon: Layers },
              ].map((m) => {
                const Icon = m.icon;
                const active = groupMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setGroupMode(m.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                        : 'border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-zinc-200 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={engagementSearch}
                  onChange={(e) => setEngagementSearch(e.target.value)}
                  placeholder="Search name, website, tool, role..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070912] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <select
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070912] text-xs text-slate-800 dark:text-zinc-100"
              >
                <option value="ALL">All Roles</option>
                {VISITOR_ROLE_OPTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by discovery source"
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070912] text-xs text-slate-800 dark:text-zinc-100"
              >
                <option value="ALL">All Sources</option>
                {DISCOVERY_SOURCE_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
                <option value="Direct / Unspecified">Direct / Unspecified</option>
              </select>

              <select
                aria-label="Filter by daily tool"
                value={toolFilter}
                onChange={(e) => setToolFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070912] text-xs text-slate-800 dark:text-zinc-100"
              >
                <option value="ALL">All Daily Tools</option>
                {DAILY_TOOL_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.shortLabel}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by action"
                value={actionFilter}
                onChange={(e) =>
                  setActionFilter(e.target.value as 'ALL' | VisitorEngagementRecord['action'])
                }
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070912] text-xs text-slate-800 dark:text-zinc-100"
              >
                <option value="ALL">All Actions</option>
                <option value="explore-marketing">Explored /marketing</option>
                <option value="continue-docs">Continued to Docs</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>
          </div>

          {filteredEngagements.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-zinc-400">
              No engagement records match the current filters.
            </div>
          ) : groupMode === 'table' ? (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070912] text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3.5 font-bold">Visitor</th>
                    <th className="py-2.5 px-3.5 font-bold">Role</th>
                    <th className="py-2.5 px-3.5 font-bold">Source &amp; Website</th>
                    <th className="py-2.5 px-3.5 font-bold">Daily Tools</th>
                    <th className="py-2.5 px-3.5 font-bold">Outcome</th>
                    <th className="py-2.5 px-3.5 font-bold">Device · Date</th>
                    <th className="py-2.5 px-3.5 font-bold text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/8">
                  {filteredEngagements.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                      <td className="py-2.5 px-3.5 font-bold text-slate-900 dark:text-white">
                        {row.visitorName}
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-700 dark:text-zinc-200">{row.role}</td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold text-slate-800 dark:text-zinc-100">
                          {row.sourceCategory}
                        </div>
                        {row.sourceDetail && (
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 break-all">
                            {row.sourceDetail}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 max-w-[240px]">
                        <div className="text-slate-800 dark:text-zinc-200 font-medium">
                          {row.dailyTools && row.dailyTools.length > 0
                            ? row.dailyTools.join(', ')
                            : '—'}
                        </div>
                        {row.dailyToolsNote && (
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 break-words">
                            Note: {row.dailyToolsNote}
                          </div>
                        )}
                      </td>
                      <td className={`py-2.5 px-3.5 font-bold ${formatActionTone(row.action)}`}>
                        {formatActionLabel(row.action)}
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-500 dark:text-zinc-400 tabular-nums">
                        {row.deviceType} · {formatDateTime(row.createdAt)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <button
                          type="button"
                          disabled={deletingEngagementId === row.id}
                          onClick={() => void handleDeleteEngagement(row.id)}
                          aria-label={`Delete engagement from ${row.visitorName}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {groupedEngagements.map((bucket) => (
                <div
                  key={bucket.group}
                  className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#070912] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-white/10">
                    <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                      {bucket.group}
                    </h3>
                    <span className="text-xs font-bold text-blue-600 dark:text-sky-400 tabular-nums">
                      {bucket.items.length} {bucket.items.length === 1 ? 'visitor' : 'visitors'}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200/70 dark:divide-white/8 max-h-[340px] overflow-y-auto pr-1">
                    {bucket.items.map((item) => (
                      <div key={item.id} className="py-2.5 flex items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {item.visitorName}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600 dark:text-zinc-300">
                              {groupMode === 'by-role'
                                ? item.sourceCategory
                                : groupMode === 'by-tool'
                                  ? `${item.role} · ${item.sourceCategory}`
                                  : item.role}
                            </span>
                          </div>
                          {item.sourceDetail && (
                            <p className="text-[11px] text-slate-600 dark:text-zinc-400 break-words">
                              Website/Note: {item.sourceDetail}
                            </p>
                          )}
                          {(item.dailyTools?.length > 0 || item.dailyToolsNote) && (
                            <p className="text-[11px] text-blue-700 dark:text-sky-300 break-words">
                              Daily tools:{' '}
                              {item.dailyTools?.length > 0 ? item.dailyTools.join(', ') : 'General'}
                              {item.dailyToolsNote ? ` (${item.dailyToolsNote})` : ''}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                            <span className={`font-semibold inline-flex items-center gap-1 ${formatActionTone(item.action)}`}>
                              {item.action === 'explore-marketing' ? (
                                <Compass className="w-3 h-3" />
                              ) : item.action === 'continue-docs' ? (
                                <FileText className="w-3 h-3" />
                              ) : null}
                              {formatActionLabel(item.action)}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500 dark:text-zinc-400">
                              {item.deviceType} · {formatDateTime(item.createdAt)}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={deletingEngagementId === item.id}
                          onClick={() => void handleDeleteEngagement(item.id)}
                          aria-label={`Delete ${item.visitorName}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: REVIEWS & TEAM REPLIES */}
      {activeTab === 'reviews' && (
        <section className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all' as ReviewFilterMode, label: `All (${allReviews.length})` },
                { id: 'open' as ReviewFilterMode, label: `Needs Reply (${reviewMetrics.needsReply})` },
                { id: 'in-review' as ReviewFilterMode, label: `In Review (${reviewMetrics.inReview})` },
                { id: 'resolved' as ReviewFilterMode, label: `Resolved (${reviewMetrics.resolved})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReviewFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                    reviewFilter === tab.id
                      ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                      : 'border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={reviewSearch}
                  onChange={(e) => setReviewSearch(e.target.value)}
                  placeholder="Search review text or user..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070912] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="inline-flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  aria-label="Filter reviews by tool category"
                  value={reviewCategoryFilter}
                  onChange={(e) => setReviewCategoryFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070912] text-xs text-slate-800 dark:text-zinc-100"
                >
                  <option value="ALL">All Categories</option>
                  {TOOL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={isRefreshingReviews}
                onClick={() => void refreshReviewsFeed()}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 text-xs font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingReviews ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {reviewActionNotice && (
            <div className="rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{reviewActionNotice}</span>
            </div>
          )}
          {reviewActionError && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
              {reviewActionError}
            </div>
          )}

          {filteredReviews.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
              No reviews match the selected filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReviews.map((entry) => {
                const isEditing = editingReviewId === entry.feedbackId;
                const hasReply = Boolean((entry.resolutionNotes || '').trim());
                return (
                  <div
                    key={entry.feedbackId}
                    className="rounded-2xl border border-slate-200/95 dark:border-white/10 bg-slate-50/60 dark:bg-[#070912] p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-extrabold text-slate-950 dark:text-white">
                            {entry.userName || 'Anonymous'}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-current" />
                            {entry.rating}/5
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="font-semibold text-slate-700 dark:text-zinc-200">
                            {entry.toolCategory}
                            {entry.specificTool ? ` / ${entry.specificTool}` : ''}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 dark:text-zinc-400">
                            {entry.feedbackType} · {entry.priority} · {entry.date}
                          </span>
                        </div>
                        <p className="text-sm text-slate-800 dark:text-zinc-200 leading-relaxed">
                          {entry.details}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setEditingReviewId(null) : handleOpenReplyEditor(entry)
                          }
                          className="px-3 py-1.5 rounded-lg border border-blue-200 dark:border-sky-500/30 bg-blue-50 hover:bg-blue-100 dark:bg-sky-950/40 text-blue-700 dark:text-sky-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Reply className="w-3.5 h-3.5" />
                          <span>{isEditing ? 'Cancel' : hasReply ? 'Edit Reply' : 'Write Reply'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingReviewId === entry.feedbackId}
                          onClick={() => void handleDeleteReview(entry)}
                          aria-label={`Delete review ${entry.feedbackId}`}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-white/12 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {hasReply && !isEditing && (
                      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/20 px-3.5 py-2.5 text-xs space-y-1">
                        <div className="font-bold text-emerald-800 dark:text-emerald-300">
                          Developer Reply · {entry.status}
                        </div>
                        <p className="text-slate-700 dark:text-zinc-200 leading-relaxed">
                          {entry.resolutionNotes}
                        </p>
                      </div>
                    )}

                    {isEditing && (
                      <div className="rounded-xl border border-blue-200 dark:border-sky-500/30 bg-white dark:bg-[#0b101d] p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-zinc-100">
                            Post Public Solution / Reply ({entry.feedbackId})
                          </span>
                          <div className="flex items-center gap-1.5">
                            {(['In Review', 'Resolved'] as const).map((statusOpt) => (
                              <button
                                key={statusOpt}
                                type="button"
                                onClick={() => setDraftStatus(statusOpt)}
                                className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                                  draftStatus === statusOpt
                                    ? 'border-blue-600 bg-blue-600 text-white'
                                    : 'border-slate-200 dark:border-white/15 text-slate-600 dark:text-zinc-300'
                                }`}
                              >
                                {statusOpt}
                              </button>
                            ))}
                          </div>
                        </div>

                        <textarea
                          rows={3}
                          maxLength={800}
                          value={draftReply}
                          onChange={(e) => setDraftReply(e.target.value)}
                          placeholder="Write an official answer, fix summary, or thank-you reply..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#070912] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                        />

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingReviewId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-600 dark:text-zinc-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingReviewId === entry.feedbackId}
                            onClick={() => void handleSaveReviewReply(entry)}
                            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {savingReviewId === entry.feedbackId ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            <span>Save Reply</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: WELCOME CARD CONFIG */}
      {activeTab === 'welcome-config' && (
        <section className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 sm:p-6 max-w-3xl">
              <div className="space-y-1 pb-4 border-b border-slate-200/80 dark:border-white/10">
            <h2 className="text-lg font-extrabold text-slate-950 dark:text-white">
              First-Visit Corner Prompt &amp; 4-Step Onboarding
            </h2>
            <p className="text-xs text-slate-600 dark:text-zinc-300">
              First-time visitors on <code className="font-mono">/</code> see a non-blocking top-left corner popup
              that launches the full-screen 4-step wizard (Name, Role, Source, Daily Tools). Use{' '}
              <code className="font-mono">{'{name}'}</code> in the headline template.
            </p>
          </div>

          {isLoadingConfig ? (
            <div className="py-8 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading onboarding configuration...</span>
            </div>
          ) : (
            <form onSubmit={handleSaveWelcomeSettings} className="pt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#070912] p-3.5 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Enable Arrival Prompt
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Show top-left corner popup on first visit to /
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={welcomeConfig.enabled}
                    onChange={(e) =>
                      setWelcomeConfig((prev) => ({ ...prev, enabled: e.target.checked }))
                    }
                    className="w-4 h-4 accent-blue-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#070912] p-3.5 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Require Visitor Name
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Require Step 1 name before advancing
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={welcomeConfig.requireName}
                    onChange={(e) =>
                      setWelcomeConfig((prev) => ({ ...prev, requireName: e.target.checked }))
                    }
                    className="w-4 h-4 accent-blue-600 cursor-pointer"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dev-welcome-headline"
                  className="text-xs font-bold text-slate-700 dark:text-zinc-200"
                >
                  Headline Template
                </label>
                <input
                  id="dev-welcome-headline"
                  type="text"
                  maxLength={140}
                  value={welcomeConfig.headlineTemplate}
                  onChange={(e) =>
                    setWelcomeConfig((prev) => ({ ...prev, headlineTemplate: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070912] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dev-welcome-subtext"
                  className="text-xs font-bold text-slate-700 dark:text-zinc-200"
                >
                  Subtext Description
                </label>
                <textarea
                  id="dev-welcome-subtext"
                  rows={3}
                  maxLength={280}
                  value={welcomeConfig.subtext}
                  onChange={(e) =>
                    setWelcomeConfig((prev) => ({ ...prev, subtext: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070912] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              {configMessage && (
                <div className="rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  {configMessage}
                </div>
              )}
              {configError && (
                <div className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
                  {configError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={isSavingConfig}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSavingConfig ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save Settings</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPreviewWelcomeCard(welcomeConfig)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview 4-Step Wizard</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetSeenFlag}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white hover:bg-slate-50 dark:bg-transparent dark:hover:bg-white/5 text-slate-700 dark:text-zinc-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Seen Flag on This Browser</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
};
