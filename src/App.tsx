import React, { Suspense, lazy, useEffect, useState, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import { MotionConfig } from 'motion/react';
import { fetchWithTimeoutAndRetry } from './services/aiReliability';
import { ToolLoadingFallback } from './components/ToolLoadingFallback';
import {
  initAuth,
  googleSignIn,
  connectGoogleDrive,
  logout,
  saveDocumentRecord,
  getSavedDocuments,
  setCachedToken,
  getTokenExpiryInfo,
  TokenExpiryInfo,
  saveBrandKit,
  getBrandKits,
  deleteBrandKit,
  saveStampPreset,
  getStampPresets,
  deleteStampPreset,
  getLetterheadPresets,
  deleteLetterheadPreset,
  isEmbeddedIframe,
  getSharedFeedbackSheetUrl,
  getUserProfile,
  saveUserProfile,
  getWelcomeCardConfig,
  DEFAULT_WELCOME_CARD_CONFIG,
} from './firebase';
import { Navbar, AppView } from './components/Navbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { GlobalCommandPalette, SearchableToolItem } from './components/TopToolSearch';
const CoverSuggestionsCard = lazy(() =>
  import('./components/CoverSuggestionsCard').then((m) => ({ default: m.CoverSuggestionsCard }))
);
const ThemeSelector = lazy(() =>
  import('./components/ThemeSelector').then((m) => ({ default: m.ThemeSelector }))
);
const ColorCarousel = lazy(() =>
  import('./components/ColorCarousel').then((m) => ({ default: m.ColorCarousel }))
);
const CoverPreview = lazy(() =>
  import('./components/CoverPreview').then((m) => ({ default: m.CoverPreview }))
);
const DriveSyncPanel = lazy(() =>
  import('./components/DriveSyncPanel').then((m) => ({ default: m.DriveSyncPanel }))
);
import type { PdfToolTab } from './components/PdfToolsPanel';
import type { ImageToolTab } from './components/ImageToolsPanel';
import { TypewriterWelcome } from './components/TypewriterWelcome';
import { TypewriterButton } from './components/TypewriterButton';

const LegalPagesView = lazy(() =>
  import('./components/LegalPagesView').then((m) => ({ default: m.LegalPagesView }))
);
const PricingPage = lazy(() =>
  import('./components/PricingPage').then((m) => ({ default: m.PricingPage }))
);
const CheckoutPage = lazy(() =>
  import('./components/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const WelcomePage = lazy(() =>
  import('./components/WelcomePage').then((m) => ({ default: m.WelcomePage }))
);
const ExtensionPolicyPage = lazy(() =>
  import('./components/ExtensionPolicyPage').then((m) => ({ default: m.ExtensionPolicyPage }))
);
const FeedbackSection = lazy(() =>
  import('./components/FeedbackSection').then((m) => ({ default: m.FeedbackSection }))
);
const AiWorkspacePage = lazy(() =>
  import('./components/AiWorkspacePage').then((m) => ({ default: m.AiWorkspacePage }))
);
const MarketingPage = lazy(() =>
  import('./components/MarketingPage').then((m) => ({ default: m.MarketingPage }))
);
const DeveloperAdminView = lazy(() =>
  import('./components/DeveloperAdminView').then((m) => ({ default: m.DeveloperAdminView }))
);
import { ProUpgradeModal } from './components/ProUpgradeModal';
import {
  BILLING_ENABLED,
  FREE_COVER_STUDIO_DOC_LIMIT,
  PRO_PRICE_LABEL,
  SubscriptionState,
  canUseCoverStudioGeneration,
  fetchUserSubscription,
  incrementCoverStudioGenCount,
} from './services/subscriptionService';
import { LandingPage } from './components/LandingPage';
const DocumentUploader = lazy(() =>
  import('./components/DocumentUploader').then((m) => ({ default: m.DocumentUploader }))
);
const ExportModal = lazy(() =>
  import('./components/ExportModal').then((m) => ({ default: m.ExportModal }))
);
const EmailShareModal = lazy(() =>
  import('./components/EmailShareModal').then((m) => ({ default: m.EmailShareModal }))
);
const HistoryDashboard = lazy(() =>
  import('./components/HistoryDashboard').then((m) => ({ default: m.HistoryDashboard }))
);
function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
  chunkKey: string
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      const mod = await loader();
      try {
        window.sessionStorage.removeItem(`paperlink_retry_${chunkKey}`);
      } catch {
        // ignore storage errors
      }
      return mod;
    } catch (firstErr) {
      await new Promise((r) => window.setTimeout(r, 350));
      try {
        return await loader();
      } catch (secondErr) {
        try {
          const key = `paperlink_retry_${chunkKey}`;
          if (!window.sessionStorage.getItem(key)) {
            window.sessionStorage.setItem(key, '1');
            window.location.reload();
            return new Promise(() => {});
          }
        } catch {
          // ignore storage errors
        }
        throw secondErr || firstErr;
      }
    }
  });
}

const PdfToolsPanel = lazyWithRetry(
  () => import('./components/PdfToolsPanel').then((m) => ({ default: m.PdfToolsPanel })),
  'pdf_tools'
);
const ImageToolsPanel = lazyWithRetry(
  () => import('./components/ImageToolsPanel').then((m) => ({ default: m.ImageToolsPanel })),
  'image_tools'
);
import { RobotDownloadPopup, ReadyDownloadPayload } from './components/RobotDownloadPopup';
import { RobotToastHost } from './components/RobotToastHost';
import { MiniAiRobot } from './components/MiniAiRobot';
import { AuthGateModal } from './components/AuthGateModal';
import { LiquidCrystalButton, LiquidCrystalCard } from './components/LiquidCrystal';
import type {
  ThemeMode,
  TextSizePreset,
  NeonGlowMode,
  AnimationPace,
  DefaultPaperSize,
  DefaultQrCorner,
  AiDefaultSpeed,
  ChatbotStartMode,
  SettingsTab,
} from './components/SettingsModal';
import { OnboardingTutorial } from './components/OnboardingTutorial';
import type { PreviewTarget } from './components/DocumentPreviewModal';
import { COVER_THEMES } from './constants/themes';
import { buildRouteJsonLd, getRouteMeta } from './constants/routeMeta';
import { ConsentBanner } from './components/ConsentBanner';
import { ConsentChoice, readConsentRecord, saveConsentChoice } from './services/consent';

const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const PaperLinkChatbot = lazy(() =>
  import('./components/PaperLinkChatbot').then((m) => ({ default: m.PaperLinkChatbot }))
);
const DocumentPreviewModal = lazy(() =>
  import('./components/DocumentPreviewModal').then((m) => ({ default: m.DocumentPreviewModal }))
);
const UserProfileModal = lazy(() =>
  import('./components/UserProfileModal').then((m) => ({ default: m.UserProfileModal }))
);
import {
  FirstVisitWelcomeModal,
  WELCOME_SEEN_STORAGE_KEY,
  WelcomeCornerPrompt,
} from './components/FirstVisitWelcomeModal';
import {
  FEEDBACK_SHEET_URL_KEY,
  FEEDBACK_WEBHOOK_URL_KEY,
  readStoredSheetUrl,
  readStoredWebhookUrl,
} from './services/feedbackSheets';
import {
  BrandKitPreset,
  CoverData,
  CoverPictureSuggestion,
  CoverSuggestionEngine,
  CoverTheme,
  CustomStampPreset,
  DriveUploadMode,
  DriveUploadResult,
  FontStyle,
  LetterheadPresetRecord,
  SavedDocRecord,
  UploadedDocInfo,
  UserProfileData,
  WelcomeCardConfig,
} from './types';
import { generateQRCodeDataUrl } from './services/qrService';
import {
  uploadDocumentToDrive,
  updateDriveFileContent,
  extractDriveFileId,
  DriveUploadError,
} from './services/googleDrive';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'motion/react';
import {
  HardDrive,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Download,
  Printer,
  Mail,
  RotateCcw,
  Palette,
  Layout,
  UploadCloud,
  FileCheck2,
  Layers,
  AlertCircle,
  Loader2,
  FolderOpen,
  Eye,
  Save,
  QrCode,
  ShieldCheck,
  HelpCircle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';

type Step = 1 | 2 | 3 | 4 | 5;
type StudioSection = 'editor' | 'library';
const STUDIO_SECTION_ORDER: StudioSection[] = ['editor', 'library'];

interface FooterAction {
  text: string;
  icon: React.ReactNode;
  onClick: () => void;
  variant: 'primary' | 'dark' | 'secondary';
  disabled?: boolean;
  loading?: boolean;
}

const STUDIO_TOUR_SEEN_KEY = 'paperlink_studio_tour_seen_v2';
const COVER_DRAFT_STORAGE_KEY = 'paperlink_cover_draft_v1';

interface StoredCoverDraft {
  savedAt: number;
  coverData: Partial<CoverData>;
}

function createDefaultCoverData(
  defaultPaperSize: DefaultPaperSize,
  defaultQrPosition: DefaultQrCorner,
  defaultIncludeQr = true
): CoverData {
  const initialTheme = COVER_THEMES.find((t) => t.id === 'plain-centered') || COVER_THEMES[0];
  return {
    title: '',
    subtitle: '',
    preparedBy: '',
    organization: '',
    documentId: '',
    date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    summary: '',
    qrCallToAction: 'Scan with phone camera to view full soft copy on Google Drive.',
    imageUrl: initialTheme.defaultImage,
    themeId: initialTheme.id,
    primaryColor: initialTheme.primaryColor,
    accentColor: initialTheme.accentColor,
    titleColor: undefined,
    subtitleColor: undefined,
    textColor: undefined,
    backgroundImageUrl: undefined,
    backgroundImageOpacity: 0.35,
    backgroundImageStyle: 'full',
    logoUrl: undefined,
    logoSize: 'medium',
    logoPosition: 'top-left',
    font: initialTheme.defaultFont,
    paperSize: defaultPaperSize,
    autoLayout: true,
    qrPosition: defaultQrPosition,
    qrColor: '#000000',
    qrBgColor: '#ffffff',
    showLogoInQR: false,
    includeQr: defaultIncludeQr,
    version: '',
    showSyncTimestamp: false,
    expiryNote: '',
    stampPageNumbers: false,
    watermarkText: '',
    watermarkOpacity: 0.1,
    documentPageScale: 100,
  };
}

function loadSavedCoverDraft(
  defaultPaperSize: DefaultPaperSize,
  defaultQrPosition: DefaultQrCorner,
  defaultIncludeQr = true
): { coverData: CoverData; savedAt: number | null } {
  const base = createDefaultCoverData(defaultPaperSize, defaultQrPosition, defaultIncludeQr);
  try {
    const raw = localStorage.getItem(COVER_DRAFT_STORAGE_KEY);
    if (!raw) return { coverData: base, savedAt: null };
    const parsed = JSON.parse(raw) as StoredCoverDraft | Partial<CoverData>;
    const draftFields =
      parsed && typeof parsed === 'object' && 'coverData' in parsed && parsed.coverData
        ? (parsed.coverData as Partial<CoverData>)
        : (parsed as Partial<CoverData>);
    const savedAt =
      parsed && typeof parsed === 'object' && 'savedAt' in parsed && typeof parsed.savedAt === 'number'
        ? parsed.savedAt
        : Date.now();
    if (!draftFields || typeof draftFields !== 'object') {
      return { coverData: base, savedAt: null };
    }
    return {
      coverData: {
        ...base,
        ...draftFields,
      },
      savedAt,
    };
  } catch {
    return { coverData: base, savedAt: null };
  }
}

function saveCoverDraftToStorage(data: CoverData): number | null {
  const now = Date.now();
  try {
    localStorage.setItem(COVER_DRAFT_STORAGE_KEY, JSON.stringify({ savedAt: now, coverData: data }));
    return now;
  } catch {
    // Fallback if a huge embedded background/logo data URL exceeds localStorage quota
    try {
      const compactData: CoverData = {
        ...data,
        backgroundImageUrl:
          data.backgroundImageUrl && data.backgroundImageUrl.length > 180_000
            ? undefined
            : data.backgroundImageUrl,
        logoUrl: data.logoUrl && data.logoUrl.length > 180_000 ? undefined : data.logoUrl,
      };
      localStorage.setItem(
        COVER_DRAFT_STORAGE_KEY,
        JSON.stringify({ savedAt: now, coverData: compactData })
      );
      return now;
    } catch {
      return null;
    }
  }
}

function clearCoverDraftFromStorage() {
  try {
    localStorage.removeItem(COVER_DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

const VALID_PDF_TOOLS: ReadonlySet<PdfToolTab> = new Set<PdfToolTab>([
  'pdf-to-word',
  'word-to-pdf',
  'pdf-to-image',
  'pdf-merge',
  'pdf-compress',
  'pdf-split',
  'image-to-pdf',
  'pdf-add-images',
  'pdf-watermark-remove',
  'pdf-watermark-add',
  'pdf-scan-crop',
  'pdf-organize',
  'pdf-sign',
  'pdf-edit',
  'pdf-letterhead',
  'pdf-invoice',
  'pdf-cv',
  'pdf-certificate',
  'ai-linkedin',
  'ai-humanizer',
  'ai-grammar',
  'ai-assignments',
  'ai-summarize',
  'ai-translate',
  'pdf-protect',
  'ppt-to-pdf',
  'ppt-to-image',
  'excel-to-pdf',
  'excel-to-image',
  'pdf-to-excel',
  'pdf-to-ppt',
]);

const PDF_TOOL_ALIASES: Record<string, PdfToolTab> = {
  compress: 'pdf-compress',
  merge: 'pdf-merge',
  split: 'pdf-split',
  sign: 'pdf-sign',
  edit: 'pdf-edit',
  protect: 'pdf-protect',
  organize: 'pdf-organize',
  letterhead: 'pdf-letterhead',
  invoice: 'pdf-invoice',
  receipt: 'pdf-invoice',
  billing: 'pdf-invoice',
  cv: 'pdf-cv',
  resume: 'pdf-cv',
  certificate: 'pdf-certificate',
  certificates: 'pdf-certificate',
  linkedin: 'ai-linkedin',
  humanizer: 'ai-humanizer',
  humanize: 'ai-humanizer',
  plagiarism: 'ai-humanizer',
  grammar: 'ai-grammar',
  assignments: 'ai-assignments',
  ocr: 'ai-assignments',
  summarize: 'ai-summarize',
  summary: 'ai-summarize',
  copywriter: 'ai-summarize',
  translate: 'ai-translate',
  translator: 'ai-translate',
  scan: 'pdf-scan-crop',
  'scan-crop': 'pdf-scan-crop',
  'watermark-add': 'pdf-watermark-add',
  'watermark-remove': 'pdf-watermark-remove',
  'add-images': 'pdf-add-images',
};

const VALID_IMAGE_TOOLS: ReadonlySet<ImageToolTab> = new Set<ImageToolTab>([
  'passport-photo',
  'quality-enhance',
  'video-watermark',
  'video-enhance',
  'video-trim',
  'video-compress',
  'photo-batch',
  'bg-remove',
  'bulk-bg-remove',
  'watermark-remove',
  'blur-redact',
  'grid-collage',
  'pdf-to-image',
  'resize',
  'convert',
  'crop',
  'compress',
  'filters',
]);

interface ParsedRoute {
  view: AppView;
  studioSection: StudioSection;
  pdfTool: PdfToolTab;
  imageTool: ImageToolTab;
  isNotFound: boolean;
  unknownPath?: string;
}

function readInitialRoute(): ParsedRoute {
  const fallback: ParsedRoute = {
    view: 'home',
    studioSection: 'editor',
    pdfTool: 'pdf-edit',
    imageTool: 'bg-remove',
    isNotFound: false,
  };
  if (typeof window === 'undefined') return fallback;
  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const path = rawPath.toLowerCase();

  if (path === '/' || path === '/index.html') {
    return fallback;
  }
  if (path === '/pricing' || path === '/pro' || path === '/plans') {
    return { ...fallback, view: 'pricing' };
  }
  if (path === '/checkout') {
    return { ...fallback, view: 'checkout' };
  }
  if (path === '/welcome') {
    return { ...fallback, view: 'welcome' };
  }
  if (path === '/privacy' || path === '/privacy-policy') {
    return { ...fallback, view: 'privacy' };
  }
  if (path === '/extensionpolicy' || path === '/extension-policy') {
    return { ...fallback, view: 'extensionpolicy' };
  }
  if (path === '/ai') {
    return { ...fallback, view: 'ai' };
  }
  if (path === '/marketing' || path === '/overview' || path === '/docs') {
    return { ...fallback, view: 'marketing' };
  }
  if (path === '/dev' || path === '/admin') {
    return { ...fallback, view: 'dev' };
  }
  if (path === '/review' || path === '/reviews') {
    return { ...fallback, view: 'review' };
  }
  if (path === '/terms' || path === '/terms-of-service') {
    return { ...fallback, view: 'terms' };
  }
  if (path === '/refund' || path === '/refund-policy' || path === '/refunds') {
    return { ...fallback, view: 'refund' };
  }
  if (path === '/studio') {
    return { ...fallback, view: 'studio', studioSection: 'editor' };
  }
  if (path === '/studio/library' || path === '/library') {
    return { ...fallback, view: 'studio', studioSection: 'library' };
  }
  if (path === '/batch') {
    return { ...fallback, view: 'tools', pdfTool: 'pdf-merge' };
  }
  if (path === '/tools' || path.startsWith('/tools/')) {
    const rest = path.slice('/tools'.length).replace(/^\/+/, '');
    if (!rest) {
      return { ...fallback, view: 'tools', pdfTool: 'pdf-edit' };
    }
    const slug = rest.split('/')[0] || '';
    const hasExtraSegments = rest.includes('/');
    const resolved =
      (VALID_PDF_TOOLS.has(slug as PdfToolTab) ? (slug as PdfToolTab) : undefined) ||
      PDF_TOOL_ALIASES[slug];
    if (!resolved || hasExtraSegments) {
      return { ...fallback, isNotFound: true, unknownPath: rawPath };
    }
    return { ...fallback, view: 'tools', pdfTool: resolved };
  }
  if (path === '/image-tools' || path.startsWith('/image-tools/')) {
    const rest = path.slice('/image-tools'.length).replace(/^\/+/, '');
    if (!rest) {
      return { ...fallback, view: 'image-tools', imageTool: 'bg-remove' };
    }
    const slug = rest.split('/')[0] || '';
    const hasExtraSegments = rest.includes('/');
    if (!VALID_IMAGE_TOOLS.has(slug as ImageToolTab) || hasExtraSegments) {
      return { ...fallback, isNotFound: true, unknownPath: rawPath };
    }
    return { ...fallback, view: 'image-tools', imageTool: slug as ImageToolTab };
  }
  return { ...fallback, isNotFound: true, unknownPath: rawPath };
}

function readInitialView(): AppView {
  return readInitialRoute().view;
}

function pushRoutePath(targetPath: string, state?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  try {
    const current = window.location.pathname.replace(/\/+$/, '') || '/';
    const normalized = targetPath.replace(/\/+$/, '') || '/';
    if (current !== normalized) {
      window.history.pushState(state || { path: normalized }, '', normalized);
    }
  } catch {
    // Ignore history restrictions in sandboxed preview environments
  }
}

function readInitialThemeMode(): ThemeMode {
  try {
    const v3 = localStorage.getItem('paperlink_theme_mode_v3');
    if (v3 === 'system' || v3 === 'light' || v3 === 'dark' || v3 === 'studio' || v3 === 'green') {
      return v3 === 'green' ? 'studio' : v3;
    }
    const v2 = localStorage.getItem('paperlink_theme_mode_v2');
    if (v2 === 'light' || v2 === 'dark') {
      return v2;
    }
    return 'system';
  } catch {
    return 'system';
  }
}

function readInitialTextSize(): TextSizePreset {
  try {
    const val = localStorage.getItem('paperlink_text_size') || localStorage.getItem('qrdrive_text_size');
    if (val === 'small' || val === 'large') return val;
  } catch {
    // ignore storage errors
  }
  return 'medium';
}

function readInitialNeonMode(): NeonGlowMode {
  try {
    const val = localStorage.getItem('paperlink_neon_mode');
    return val === 'subtle' ? 'subtle' : 'full';
  } catch {
    return 'full';
  }
}

function readInitialAnimationPace(): AnimationPace {
  try {
    const val = localStorage.getItem('paperlink_animation_pace');
    if (val === 'fast' || val === 'off') return val;
  } catch {
    // ignore
  }
  return 'smooth';
}

function readInitialPaperSize(): DefaultPaperSize {
  try {
    const val = localStorage.getItem('paperlink_default_paper_size');
    return val === 'letter' ? 'letter' : 'a4';
  } catch {
    return 'a4';
  }
}

function readInitialQrCorner(): DefaultQrCorner {
  try {
    const val = localStorage.getItem('paperlink_default_qr_pos');
    if (val === 'bottom-left' || val === 'bottom-center') return val;
  } catch {
    // ignore
  }
  return 'bottom-right';
}

function readInitialAiSpeed(): AiDefaultSpeed {
  try {
    const val = localStorage.getItem('paperlink_ai_speed');
    return val === 'fast' ? 'fast' : 'balanced';
  } catch {
    return 'balanced';
  }
}

function readInitialDefaultIncludeQr(): boolean {
  try {
    return localStorage.getItem('paperlink_default_include_qr') !== '0';
  } catch {
    return true;
  }
}

function readInitialChatbotStartMode(): ChatbotStartMode {
  try {
    return localStorage.getItem('paperlink_chatbot_start_mode') === 'dock' ? 'dock' : 'top-bar';
  } catch {
    return 'top-bar';
  }
}

function readInitialAiSound(): boolean {
  try {
    return localStorage.getItem('paperlink_chat_sound') !== 'muted';
  } catch {
    return true;
  }
}

function readInitialShowMiniRobot(): boolean {
  try {
    return localStorage.getItem('paperlink_show_mini_robot') !== '0';
  } catch {
    return true;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [tokenExpiry, setTokenExpiry] = useState<TokenExpiryInfo>(() => getTokenExpiryInfo());
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authErrorMsg, setAuthErrorMsg] = useState<string | null>(null);

  // PaperLink Pro Subscription & Upgrade Modal (Paddle Billing v2 — $2/year)
  const [subscription, setSubscription] = useState<SubscriptionState>({
    tier: BILLING_ENABLED ? 'free' : 'pro',
    status: BILLING_ENABLED ? 'none' : 'active',
    priceLabel: PRO_PRICE_LABEL,
    source: 'default',
  });
  const isPro = !BILLING_ENABLED || subscription.tier === 'pro';
  const [proModalState, setProModalState] = useState<{
    open: boolean;
    title?: string;
    description?: string;
  }>({ open: false });

  const openProUpgradeModal = useCallback((title?: string, description?: string) => {
    if (!BILLING_ENABLED) return;
    setProModalState({ open: true, title, description });
  }, []);

  const refreshSubscription = useCallback(() => {
    void fetchUserSubscription(user?.uid, user?.email).then(setSubscription);
  }, [user?.uid, user?.email]);

  useEffect(() => {
    refreshSubscription();
    const handler = () => refreshSubscription();
    window.addEventListener('paperlink:subscription-changed', handler);
    return () => window.removeEventListener('paperlink:subscription-changed', handler);
  }, [refreshSubscription]);

  // Display & Workspace Preferences
  const [themeMode, setThemeMode] = useState<ThemeMode>(readInitialThemeMode);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
        : false;
    } catch {
      return false;
    }
  });
  const [textSize, setTextSize] = useState<TextSizePreset>(readInitialTextSize);
  const [neonGlowMode, setNeonGlowMode] = useState<NeonGlowMode>(readInitialNeonMode);
  const [animationPace, setAnimationPace] = useState<AnimationPace>(readInitialAnimationPace);
  const [defaultPaperSize, setDefaultPaperSize] = useState<DefaultPaperSize>(readInitialPaperSize);
  const [defaultQrPosition, setDefaultQrPosition] = useState<DefaultQrCorner>(readInitialQrCorner);
  const [defaultIncludeQr, setDefaultIncludeQr] = useState<boolean>(readInitialDefaultIncludeQr);
  const [aiDefaultSpeed, setAiDefaultSpeed] = useState<AiDefaultSpeed>(readInitialAiSpeed);
  const [chatbotStartMode, setChatbotStartMode] = useState<ChatbotStartMode>(readInitialChatbotStartMode);
  const [aiSoundEnabled, setAiSoundEnabled] = useState<boolean>(readInitialAiSound);
  const [showMiniRobot, setShowMiniRobot] = useState<boolean>(readInitialShowMiniRobot);
  const [feedbackSheetUrl, setFeedbackSheetUrl] = useState<string>(readStoredSheetUrl);
  const [feedbackWebhookUrl, setFeedbackWebhookUrl] = useState<string>(readStoredWebhookUrl);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('preferences');
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);

  // User Identity Vault & Saved Biodata / Signature / Presets
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);

  // Shared Document Preview Modal State
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [isPreparingPreview, setIsPreparingPreview] = useState(false);

  // Tracks first-time entry into Cover Studio so spotlight tutorial triggers only there
  const studioTourCheckedRef = useRef(false);

  // Navigation State: initialized from URL so reload, deep links, and Back/Forward work
  const initialRouteRef = useRef<ParsedRoute | null>(null);
  if (!initialRouteRef.current) {
    initialRouteRef.current = readInitialRoute();
  }
  const [activeView, setActiveView] = useState<AppView>(() => initialRouteRef.current!.view);
  const [isNotFound, setIsNotFound] = useState<boolean>(() => initialRouteRef.current!.isNotFound);
  const [notFoundPath, setNotFoundPath] = useState<string>(() => initialRouteRef.current!.unknownPath || '');
  const [consentChoice, setConsentChoice] = useState<ConsentChoice | null>(
    () => readConsentRecord()?.choice ?? null
  );
  const [isConsentBannerOpen, setIsConsentBannerOpen] = useState<boolean>(
    () => readConsentRecord() === null
  );

  const handleSaveConsent = useCallback((choice: ConsentChoice) => {
    const saved = saveConsentChoice(choice);
    setConsentChoice(saved.choice);
    setIsConsentBannerOpen(false);
  }, []);

  // First-visit top-left corner prompt -> Full-screen 4-step Onboarding Wizard & Admin Live Preview state
  const [welcomeCardConfig, setWelcomeCardConfig] = useState<WelcomeCardConfig>(
    DEFAULT_WELCOME_CARD_CONFIG
  );
  const [isCornerPromptOpen, setIsCornerPromptOpen] = useState(false);
  const [isWelcomeModalOpen, setIsWelcomeModalOpen] = useState(false);
  const [isWelcomePreviewOpen, setIsWelcomePreviewOpen] = useState(false);
  const [isIntroLoaderDone, setIsIntroLoaderDone] = useState<boolean>(() => {
    try {
      return Boolean(window.sessionStorage.getItem('paperlink_intro_seen_v1'));
    } catch {
      return true;
    }
  });
  const [welcomePreviewConfig, setWelcomePreviewConfig] = useState<WelcomeCardConfig>(
    DEFAULT_WELCOME_CARD_CONFIG
  );
  const welcomeCheckedRef = useRef(false);

  useEffect(() => {
    if (welcomeCheckedRef.current) return;
    if (initialRouteRef.current?.isNotFound || initialRouteRef.current?.view !== 'home') {
      welcomeCheckedRef.current = true;
      return;
    }
    let seenBefore = false;
    let initialCfg: WelcomeCardConfig = DEFAULT_WELCOME_CARD_CONFIG;
    try {
      seenBefore = Boolean(window.localStorage.getItem(WELCOME_SEEN_STORAGE_KEY));
      const rawCfg = window.localStorage.getItem('paperlink_welcome_card_config_v1');
      if (rawCfg) {
        initialCfg = { ...DEFAULT_WELCOME_CARD_CONFIG, ...(JSON.parse(rawCfg) as Partial<WelcomeCardConfig>) };
      }
    } catch {
      seenBefore = false;
    }
    setWelcomeCardConfig(initialCfg);
    if (initialCfg.enabled && !seenBefore) {
      setIsCornerPromptOpen(true);
    }
    welcomeCheckedRef.current = true;
    let active = true;
    void getWelcomeCardConfig().then((cfg) => {
      if (!active) return;
      setWelcomeCardConfig(cfg);
      if (!cfg.enabled) {
        setIsCornerPromptOpen(false);
      } else if (!seenBefore) {
        setIsCornerPromptOpen(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const [studioSection, setStudioSection] = useState<StudioSection>(() => initialRouteRef.current!.studioSection);
  const [studioSlideDir, setStudioSlideDir] = useState<1 | -1>(1);
  const studioSectionRef = useRef<StudioSection>(studioSection);
  studioSectionRef.current = studioSection;

  const [activePdfTool, setActivePdfTool] = useState<PdfToolTab>(() => initialRouteRef.current!.pdfTool);
  const [activeImageTool, setActiveImageTool] = useState<ImageToolTab>(() => initialRouteRef.current!.imageTool);
  const activePdfToolRef = useRef<PdfToolTab>(activePdfTool);
  activePdfToolRef.current = activePdfTool;
  const activeImageToolRef = useRef<ImageToolTab>(activeImageTool);
  activeImageToolRef.current = activeImageTool;

  const selectStudioSection = useCallback((next: StudioSection, syncUrl = false) => {
    const prevIdx = STUDIO_SECTION_ORDER.indexOf(studioSectionRef.current);
    const nextIdx = STUDIO_SECTION_ORDER.indexOf(next);
    if (nextIdx !== prevIdx) {
      setStudioSlideDir(nextIdx > prevIdx ? 1 : -1);
    }
    setStudioSection(next);
    if (syncUrl) {
      pushRoutePath(next === 'library' ? '/studio/library' : '/studio', { view: 'studio', studioSection: next });
    }
  }, []);

  // Linear 5-Step Cover Studio Workflow + Compact Studio View Toggles
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [step2Tab, setStep2Tab] = useState<'themes' | 'ai-art'>('themes');
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  // Full-screen auto-hiding 3-4s typewriter feedback + center-screen Robot Download Popup
  const [downloadPopupPayload, setDownloadPopupPayload] = useState<ReadyDownloadPayload | null>(null);
  const pendingDownloadRef = useRef<ReadyDownloadPayload | null>(null);
  const [typewriterConfig, setTypewriterConfig] = useState<{
    isOpen: boolean;
    mode: 'login' | 'logout' | 'upload-success' | 'task-complete';
    targetUrl?: string;
    headline?: string;
    subtext?: string;
    statusLabel?: string;
    durationMs?: number;
  }>({
    isOpen: false,
    mode: 'login',
  });

  const getScaledDuration = useCallback(
    (_baseMs: number) => (animationPace === 'fast' ? 3000 : 3500),
    [animationPace]
  );

  const triggerTaskTypewriter = useCallback(
    (info: {
      headline: string;
      subtext: string;
      statusLabel?: string;
      downloadFile?: ReadyDownloadPayload;
    }) => {
      const enrichedDownload = info.downloadFile
        ? {
            ...info.downloadFile,
            headline: info.downloadFile.headline || info.headline,
            subtext: info.downloadFile.subtext || info.subtext,
          }
        : null;

      if (enrichedDownload) {
        pendingDownloadRef.current = null;
        setDownloadPopupPayload(enrichedDownload);
        return;
      }

      if (animationPace === 'off') {
        return;
      }

      pendingDownloadRef.current = null;
      setTypewriterConfig({
        isOpen: true,
        mode: 'task-complete',
        headline: info.headline,
        subtext: info.subtext,
        statusLabel: info.statusLabel,
        durationMs: getScaledDuration(3500),
      });
    },
    [animationPace, getScaledDuration]
  );

  // Chatbot minimize-to-top-bar state (defaults to top bar; also auto-docks inside Cover Studio)
  const [isChatbotMinimized, setIsChatbotMinimized] = useState<boolean>(
    () => readInitialChatbotStartMode() === 'top-bar'
  );
  const prevActiveViewRef = useRef<AppView>(activeView);
  const wasChatbotMinimizedBeforeStudioRef = useRef<boolean | null>(null);

  useEffect(() => {
    const prev = prevActiveViewRef.current;
    if (activeView === 'studio' && prev !== 'studio') {
      wasChatbotMinimizedBeforeStudioRef.current = isChatbotMinimized;
      setIsChatbotMinimized(true);
    } else if (activeView !== 'studio' && prev === 'studio') {
      if (wasChatbotMinimizedBeforeStudioRef.current === false) {
        setIsChatbotMinimized(false);
      }
      wasChatbotMinimizedBeforeStudioRef.current = null;
    }
    prevActiveViewRef.current = activeView;
  }, [activeView, isChatbotMinimized]);

  // Google Sign-In modal (only triggered by user intent, never on arrival)
  const [isAuthGateOpen, setIsAuthGateOpen] = useState(false);
  const [authGateAction, setAuthGateAction] = useState('Continue with Google Drive');
  const [forceConsent, setForceConsent] = useState(false);

  // Single Document state
  const [currentDoc, setCurrentDoc] = useState<UploadedDocInfo | null>(null);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);

  // Free Document-Tailored Cover Picture Suggestions state
  const [coverSuggestions, setCoverSuggestions] = useState<CoverPictureSuggestion[]>([]);
  const [suggestionCount, setSuggestionCount] = useState<1 | 2 | 3>(3);
  const [suggestionEngine, setSuggestionEngine] = useState<CoverSuggestionEngine>('ai');
  const [isGeneratingSuggestions, setIsGeneratingSuggestions] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState<string | null>(null);
  const [detectedSuggestionTopic, setDetectedSuggestionTopic] = useState<string | null>(null);
  const [isAnalyzingDoc, setIsAnalyzingDoc] = useState(false);
  const [analyzeStatusNote, setAnalyzeStatusNote] = useState<string | null>(null);
  const [analyzeUsedFallback, setAnalyzeUsedFallback] = useState(false);
  const lastSuggestedDocIdRef = useRef<string | null>(null);

  const initialDraft = useRef<{ coverData: CoverData; savedAt: number | null } | null>(null);
  if (initialDraft.current === null) {
    initialDraft.current = loadSavedCoverDraft(defaultPaperSize, defaultQrPosition, defaultIncludeQr);
  }

  const [coverData, setCoverData] = useState<CoverData>(() => initialDraft.current!.coverData);
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<number | null>(
    () => initialDraft.current!.savedAt
  );
  const coverDataRef = useRef<CoverData>(coverData);
  coverDataRef.current = coverData;

  const hasDraftEdits = Boolean(
    coverData.title.trim() ||
      coverData.subtitle.trim() ||
      coverData.preparedBy.trim() ||
      coverData.organization.trim() ||
      coverData.documentId.trim() ||
      coverData.summary.trim() ||
      coverData.watermarkText?.trim() ||
      coverData.version?.trim() ||
      coverData.expiryNote?.trim() ||
      coverData.logoUrl ||
      coverData.backgroundImageUrl
  );

  // Debounced auto-save whenever coverData changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedTs = saveCoverDraftToStorage(coverData);
      if (savedTs) setLastAutoSavedAt(savedTs);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [coverData]);

  // Periodic background auto-save (every 10 seconds) + flush before page refresh/unload
  useEffect(() => {
    const interval = window.setInterval(() => {
      const savedTs = saveCoverDraftToStorage(coverDataRef.current);
      if (savedTs) setLastAutoSavedAt(savedTs);
    }, 10_000);

    const handleBeforeUnload = () => {
      saveCoverDraftToStorage(coverDataRef.current);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  // Google Drive & QR state
  const [uploadMode, setUploadMode] = useState<DriveUploadMode>('merged');
  const [uploadResult, setUploadResult] = useState<DriveUploadResult | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ percent: 0, status: '' });
  const [uploadError, setUploadError] = useState<{ code: string; message: string } | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // Downloading state
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadSuccessMsg, setDownloadSuccessMsg] = useState<string | null>(null);
  const [downloadErrorMsg, setDownloadErrorMsg] = useState<string | null>(null);

  // Modals
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailShareTarget, setEmailShareTarget] = useState<{
    title: string;
    link: string;
    qrUrl?: string;
  } | null>(null);

  // Document Library, Brand Kits, Custom Stamps & Letterhead Presets
  const [savedDocs, setSavedDocs] = useState<SavedDocRecord[]>([]);
  const [brandKits, setBrandKits] = useState<BrandKitPreset[]>([]);
  const [stampPresets, setStampPresets] = useState<CustomStampPreset[]>([]);
  const [letterheadPresets, setLetterheadPresets] = useState<LetterheadPresetRecord[]>([]);
  const [pendingLetterheadPreset, setPendingLetterheadPreset] = useState<LetterheadPresetRecord | null>(null);
  const [pendingPdfHandoff, setPendingPdfHandoff] = useState<{ file: File; targetTool?: PdfToolTab; id: string } | null>(null);
  const [pendingImageHandoff, setPendingImageHandoff] = useState<{ file: File; targetTool?: ImageToolTab; id: string } | null>(null);

  // Route switcher syncing full URL paths for every view and tool
  const navigateView = useCallback((view: AppView | 'batch' | 'library') => {
    setAuthErrorMsg(null);
    setIsNotFound(false);
    setNotFoundPath('');
    let targetPath = '/';
    if (view === 'batch') {
      setActivePdfTool('pdf-merge');
      setActiveView('tools');
      targetPath = '/tools/pdf-merge';
    } else if (view === 'library') {
      setActiveView('studio');
      selectStudioSection('library');
      targetPath = '/studio/library';
    } else {
      setActiveView(view);
      if (view === 'studio') {
        selectStudioSection('editor');
        targetPath = '/studio';
      } else if (view === 'tools') {
        targetPath = `/tools/${activePdfToolRef.current}`;
      } else if (view === 'image-tools') {
        targetPath = `/image-tools/${activeImageToolRef.current}`;
      } else if (view === 'pricing') {
        targetPath = '/pricing';
      } else if (view === 'checkout') {
        targetPath = '/checkout';
      } else if (view === 'welcome') {
        targetPath = '/welcome';
      } else if (view === 'privacy') {
        targetPath = '/privacy';
      } else if (view === 'extensionpolicy') {
        targetPath = '/extensionpolicy';
      } else if (view === 'ai') {
        targetPath = '/ai';
      } else if (view === 'marketing') {
        targetPath = '/marketing';
      } else if (view === 'dev') {
        targetPath = '/dev';
      } else if (view === 'review') {
        targetPath = '/review';
      } else if (view === 'terms') {
        targetPath = '/terms';
      } else if (view === 'refund') {
        targetPath = '/refund';
      } else {
        targetPath = '/';
      }
    }

    pushRoutePath(targetPath, { view });
    if (
      typeof window !== 'undefined' &&
      (view === 'privacy' || view === 'extensionpolicy' || view === 'terms' || view === 'refund' || view === 'pricing' || view === 'checkout' || view === 'welcome' || view === 'review' || view === 'marketing' || view === 'dev')
    ) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [selectStudioSection]);

  const openPdfTool = useCallback((tool: PdfToolTab) => {
    setAuthErrorMsg(null);
    setIsNotFound(false);
    setNotFoundPath('');
    activePdfToolRef.current = tool;
    setActivePdfTool(tool);
    setActiveView('tools');
    pushRoutePath(`/tools/${tool}`, { view: 'tools', pdfTool: tool });
  }, []);

  const openImageTool = useCallback((tool: ImageToolTab) => {
    setAuthErrorMsg(null);
    setIsNotFound(false);
    setNotFoundPath('');
    activeImageToolRef.current = tool;
    setActiveImageTool(tool);
    setActiveView('image-tools');
    pushRoutePath(`/image-tools/${tool}`, { view: 'image-tools', imageTool: tool });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const parsed = readInitialRoute();
      setActiveView(parsed.view);
      setStudioSection(parsed.studioSection);
      setActivePdfTool(parsed.pdfTool);
      setActiveImageTool(parsed.imageTool);
      setIsNotFound(parsed.isNotFound);
      setNotFoundPath(parsed.unknownPath || '');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // PWA File Handling API: open OS-launched PDFs or Images directly in matching workspace tool
  useEffect(() => {
    const navWindow = window as Window & {
      launchQueue?: {
        setConsumer: (
          cb: (params: { files?: Array<{ getFile: () => Promise<File> }> }) => void
        ) => void;
      };
    };
    if (!navWindow.launchQueue || typeof navWindow.launchQueue.setConsumer !== 'function') {
      return;
    }
    navWindow.launchQueue.setConsumer(async (launchParams) => {
      const handles = launchParams?.files;
      if (!handles || handles.length === 0) return;
      try {
        const file = await handles[0].getFile();
        if (!file) return;
        const lowerName = file.name.toLowerCase();
        if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
          const target: PdfToolTab =
            activeView === 'tools' ? activePdfToolRef.current : 'pdf-sign';
          setPendingPdfHandoff({
            file,
            targetTool: target,
            id: `launch_pdf_${Date.now()}`,
          });
          openPdfTool(target);
        } else if (
          file.type.startsWith('image/') ||
          /\.(png|jpe?g|webp|bmp|gif)$/i.test(lowerName)
        ) {
          const target: ImageToolTab =
            activeView === 'image-tools' ? activeImageToolRef.current : 'bg-remove';
          setPendingImageHandoff({
            file,
            targetTool: target,
            id: `launch_img_${Date.now()}`,
          });
          openImageTool(target);
        }
      } catch (err) {
        console.warn('Could not open launched PWA file:', err);
      }
    });
  }, [activeView, openImageTool, openPdfTool]);

  // Update unique document.title and meta description on every route/tool change
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const meta = getRouteMeta({
      view: activeView,
      studioSection,
      pdfTool: activePdfTool,
      imageTool: activeImageTool,
      isNotFound,
    });
    document.title = meta.title;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    upsertMeta('name', 'description', meta.description);
    upsertMeta('property', 'og:site_name', 'PaperLink');
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('name', 'twitter:title', meta.title);
    upsertMeta('name', 'twitter:description', meta.description);
    const isNoIndex =
      isNotFound ||
      activeView === 'dev' ||
      activeView === 'checkout' ||
      activeView === 'welcome';
    upsertMeta('name', 'robots', isNoIndex ? 'noindex, nofollow' : 'index, follow');

    const canonicalOrigin = 'https://paperlink-pdf.vercel.app';
    let canonicalPath = '/';
    if (isNotFound) {
      canonicalPath = window.location.pathname || '/';
    } else if (activeView === 'studio') {
      canonicalPath = studioSection === 'library' ? '/studio/library' : '/studio';
    } else if (activeView === 'tools') {
      canonicalPath = `/tools/${activePdfTool}`;
    } else if (activeView === 'image-tools') {
      canonicalPath = `/image-tools/${activeImageTool}`;
    } else if (activeView !== 'home') {
      canonicalPath = `/${activeView}`;
    }
    const canonicalUrl = `${canonicalOrigin}${canonicalPath}`;
    upsertMeta('property', 'og:url', canonicalUrl);

    const existingCanonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (isNotFound) {
      existingCanonical?.remove();
    } else {
      const canonicalEl = existingCanonical || document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      canonicalEl.setAttribute('href', canonicalUrl);
      if (!existingCanonical) document.head.appendChild(canonicalEl);
    }

    let jsonLdEl = document.getElementById('paperlink-jsonld') as HTMLScriptElement | null;
    if (!jsonLdEl) {
      jsonLdEl = document.createElement('script');
      jsonLdEl.id = 'paperlink-jsonld';
      jsonLdEl.type = 'application/ld+json';
      document.head.appendChild(jsonLdEl);
    }
    jsonLdEl.textContent = JSON.stringify(
      buildRouteJsonLd({
        meta,
        canonicalUrl,
        includeHomeFaqs: !isNotFound && activeView === 'home',
      })
    );
  }, [activeView, studioSection, activePdfTool, activeImageTool, isNotFound]);

  // Track live PC/OS light & dark mode preference when Auto (system) is active
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const resolvedThemeMode: 'studio' | 'light' | 'dark' =
    themeMode === 'system'
      ? systemPrefersDark
        ? 'dark'
        : 'studio'
      : themeMode === 'light'
        ? 'light'
        : themeMode === 'dark'
          ? 'dark'
          : 'studio';

  // Sync Theme (Auto System, Studio Cobalt Light, Light Gold, Cobalt Dark) to document root
  useEffect(() => {
    const root = document.documentElement;
    if (resolvedThemeMode === 'light') {
      root.classList.remove('dark', 'theme-studio', 'theme-green', 'theme-dark');
      root.classList.add('theme-light');
      root.style.colorScheme = 'light';
    } else if (resolvedThemeMode === 'dark') {
      root.classList.add('dark', 'theme-dark');
      root.classList.remove('theme-studio', 'theme-green', 'theme-light');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark', 'theme-dark', 'theme-light', 'theme-green');
      root.classList.add('theme-studio');
      root.style.colorScheme = 'light';
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute(
        'content',
        resolvedThemeMode === 'light'
          ? '#fafafa'
          : resolvedThemeMode === 'dark'
            ? '#09090b'
            : '#f4f7fb'
      );
    }
    try {
      localStorage.setItem('paperlink_theme_mode_v3', themeMode);
    } catch {
      // ignore storage errors
    }
  }, [themeMode, resolvedThemeMode]);

  // Sync Text Size preset to document root
  useEffect(() => {
    const sizePx = textSize === 'small' ? '14px' : textSize === 'large' ? '18px' : '16px';
    document.documentElement.style.fontSize = sizePx;
    try {
      localStorage.setItem('paperlink_text_size', textSize);
    } catch {
      // ignore storage errors
    }
  }, [textSize]);

  // Persist expanded workspace customizations
  useEffect(() => {
    try {
      localStorage.setItem('paperlink_neon_mode', neonGlowMode);
      localStorage.setItem('paperlink_animation_pace', animationPace);
      localStorage.setItem('paperlink_default_paper_size', defaultPaperSize);
      localStorage.setItem('paperlink_default_qr_pos', defaultQrPosition);
      localStorage.setItem('paperlink_default_include_qr', defaultIncludeQr ? '1' : '0');
      localStorage.setItem('paperlink_ai_speed', aiDefaultSpeed);
      localStorage.setItem('paperlink_chatbot_start_mode', chatbotStartMode);
      localStorage.setItem('paperlink_chat_sound', aiSoundEnabled ? 'on' : 'muted');
      localStorage.setItem('paperlink_show_mini_robot', showMiniRobot ? '1' : '0');
      localStorage.setItem(FEEDBACK_SHEET_URL_KEY, feedbackSheetUrl);
      localStorage.setItem(FEEDBACK_WEBHOOK_URL_KEY, feedbackWebhookUrl);
    } catch {
      // ignore storage errors
    }
  }, [
    neonGlowMode,
    animationPace,
    defaultPaperSize,
    defaultQrPosition,
    defaultIncludeQr,
    aiDefaultSpeed,
    chatbotStartMode,
    aiSoundEnabled,
    showMiniRobot,
    feedbackSheetUrl,
    feedbackWebhookUrl,
  ]);

  // Hydrate shared Feedback Google Sheet URL from Firestore when not set locally
  useEffect(() => {
    if (feedbackSheetUrl.trim()) return;
    let active = true;
    getSharedFeedbackSheetUrl().then((sharedUrl) => {
      if (active && sharedUrl.trim()) {
        setFeedbackSheetUrl((prev) => prev.trim() || sharedUrl.trim());
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleChangeDefaultPaperSize = (size: DefaultPaperSize) => {
    setDefaultPaperSize(size);
    setCoverData((prev) => ({ ...prev, paperSize: size }));
  };

  const handleChangeDefaultQrPosition = (pos: DefaultQrCorner) => {
    setDefaultQrPosition(pos);
    setCoverData((prev) => ({ ...prev, qrPosition: pos }));
  };

  const handleChangeDefaultIncludeQr = (includeQr: boolean) => {
    setDefaultIncludeQr(includeQr);
    setCoverData((prev) => ({ ...prev, includeQr }));
  };

  const handleChangeChatbotStartMode = (mode: ChatbotStartMode) => {
    setChatbotStartMode(mode);
    if (mode === 'top-bar') {
      setIsChatbotMinimized(true);
    } else if (activeView !== 'studio') {
      setIsChatbotMinimized(false);
    }
  };

  const handleClearDrafts = () => {
    clearCoverDraftFromStorage();
    setLastAutoSavedAt(null);
  };

  const handleResetPreferences = () => {
    setThemeMode('system');
    setTextSize('medium');
    setNeonGlowMode('full');
    setAnimationPace('smooth');
    setDefaultPaperSize('a4');
    setDefaultQrPosition('bottom-right');
    setDefaultIncludeQr(true);
    setAiDefaultSpeed('balanced');
    setChatbotStartMode('top-bar');
    setIsChatbotMinimized(true);
    setAiSoundEnabled(true);
    setShowMiniRobot(true);
    setCoverData((prev) => ({ ...prev, paperSize: 'a4', qrPosition: 'bottom-right', includeQr: true }));
  };

  // Refresh OAuth token expiry status periodically & on window focus
  useEffect(() => {
    const syncExpiry = () => {
      const info = getTokenExpiryInfo();
      setTokenExpiry(info);
      if (info.isExpired && token) {
        setCachedToken(null);
        setToken(null);
      }
    };
    syncExpiry();
    const interval = setInterval(syncExpiry, 30000);
    window.addEventListener('focus', syncExpiry);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncExpiry);
    };
  }, [token]);

  // First-time Cover Studio contextual spotlight tour (only runs inside Cover Studio editor)
  useEffect(() => {
    if (activeView !== 'studio' || studioSection !== 'editor' || typewriterConfig.isOpen || studioTourCheckedRef.current) return;
    studioTourCheckedRef.current = true;
    try {
      const seen = localStorage.getItem(STUDIO_TOUR_SEEN_KEY) === '1';
      if (!seen) {
        const timer = setTimeout(() => {
          try {
            localStorage.setItem(STUDIO_TOUR_SEEN_KEY, '1');
          } catch {
            // ignore storage errors
          }
          setCurrentStep(1);
          setIsTutorialOpen(true);
        }, 350);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore storage errors
    }
  }, [activeView, studioSection, typewriterConfig.isOpen]);

  // Initialize auth
  useEffect(() => {
    const unsubscribe = initAuth(
      (authenticatedUser, accessToken) => {
        setUser(authenticatedUser);
        setToken(accessToken);
        setTokenExpiry(getTokenExpiryInfo());
        if (authenticatedUser.displayName) {
          setCoverData((prev) =>
            prev.preparedBy ? prev : { ...prev, preparedBy: authenticatedUser.displayName || '' }
          );
        }
      },
      () => {
        setUser(null);
        setToken(null);
        setTokenExpiry(getTokenExpiryInfo());
      }
    );

    return () => unsubscribe();
  }, []);

  // Load saved library records, brand kits, stamps & letterhead presets
  const refreshDocuments = useCallback(async () => {
    try {
      const email = user?.email || undefined;
      const [docs, kits, stamps, lhPresets] = await Promise.all([
        getSavedDocuments(email),
        getBrandKits(email),
        getStampPresets(email),
        getLetterheadPresets(email),
      ]);
      setSavedDocs(docs);
      setBrandKits(kits);
      setStampPresets(stamps);
      setLetterheadPresets(lhPresets);
    } catch (err) {
      console.warn('Could not load saved workspace data:', err);
    }
  }, [user]);

  useEffect(() => {
    refreshDocuments();
  }, [refreshDocuments]);

  // Hydrate or clear private UserProfile when auth state changes
  useEffect(() => {
    let active = true;
    if (!user) {
      setUserProfile(null);
      setIsLoadingProfile(false);
      return;
    }
    setIsLoadingProfile(true);
    getUserProfile(user)
      .then((prof) => {
        if (!active) return;
        setUserProfile(prof);
        const fallbackName = prof?.fullName?.trim() || user.displayName?.trim() || '';
        const fallbackOrg = prof?.organization?.trim() || '';
        const fallbackSig = prof?.signatureUrl || '';
        setCoverData((prev) => ({
          ...prev,
          preparedBy: prev.preparedBy?.trim() ? prev.preparedBy : fallbackName,
          organization: prev.organization?.trim() ? prev.organization : fallbackOrg,
          signatureUrl: prev.signatureUrl || fallbackSig || undefined,
          signatureLabel:
            prev.signatureLabel?.trim() || (fallbackSig && fallbackName ? fallbackName : ''),
        }));
      })
      .catch((err) => {
        console.warn('Could not load user profile:', err);
      })
      .finally(() => {
        if (active) setIsLoadingProfile(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleSaveUserProfile = async (next: UserProfileData) => {
    const saved = await saveUserProfile(next, user);
    setUserProfile(saved);
    const savedName = saved.fullName?.trim() || '';
    const savedOrg = saved.organization?.trim() || '';
    const savedSig = saved.signatureUrl || '';
    setCoverData((prev) => ({
      ...prev,
      preparedBy: prev.preparedBy?.trim() ? prev.preparedBy : savedName,
      organization: prev.organization?.trim() ? prev.organization : savedOrg,
      signatureUrl: prev.signatureUrl || savedSig || undefined,
      signatureLabel: prev.signatureLabel?.trim() || (savedSig && savedName ? savedName : ''),
    }));
  };

  const handleApplyProfileToCoverStudio = (opts: {
    preparedBy?: string;
    organization?: string;
    documentId?: string;
    summary?: string;
    title?: string;
    subtitle?: string;
    signatureUrl?: string;
    signatureLabel?: string;
  }) => {
    setCoverData((prev) => ({
      ...prev,
      ...(opts.preparedBy !== undefined ? { preparedBy: opts.preparedBy } : {}),
      ...(opts.organization !== undefined ? { organization: opts.organization } : {}),
      ...(opts.documentId !== undefined ? { documentId: opts.documentId } : {}),
      ...(opts.summary !== undefined ? { summary: opts.summary } : {}),
      ...(opts.title !== undefined ? { title: opts.title } : {}),
      ...(opts.subtitle !== undefined ? { subtitle: opts.subtitle } : {}),
      ...(opts.signatureUrl !== undefined ? { signatureUrl: opts.signatureUrl } : {}),
      ...(opts.signatureLabel !== undefined ? { signatureLabel: opts.signatureLabel } : {}),
    }));
    selectStudioSection('editor');
    navigateView('studio');
    setCurrentStep(3);
  };

  const hasSavedProfileData = Boolean(
    userProfile &&
      (userProfile.fullName ||
        userProfile.fatherName ||
        userProfile.contactNumber ||
        userProfile.nationalIdFrontUrl ||
        userProfile.passportImageUrl ||
        userProfile.signatureUrl ||
        userProfile.presets.length > 0)
  );

  const handleSaveBrandKit = async (name: string) => {
    const kit: BrandKitPreset = {
      id: `kit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name,
      organization: coverData.organization || '',
      preparedBy: coverData.preparedBy || '',
      themeId: coverData.themeId,
      primaryColor: coverData.primaryColor,
      accentColor: coverData.accentColor,
      titleColor: coverData.titleColor,
      subtitleColor: coverData.subtitleColor,
      textColor: coverData.textColor,
      font: coverData.font,
      logoUrl: coverData.logoUrl,
      logoSize: coverData.logoSize,
      logoPosition: coverData.logoPosition,
      qrColor: coverData.qrColor,
      qrBgColor: coverData.qrBgColor,
      qrPosition: coverData.qrPosition,
      showLogoInQR: coverData.showLogoInQR,
      createdAt: Date.now(),
      userEmail: user?.email || '',
    };
    await saveBrandKit(kit);
    refreshDocuments();
  };

  const handleApplyBrandKit = (kit: BrandKitPreset) => {
    setCoverData((prev) => ({
      ...prev,
      organization: kit.organization ?? prev.organization,
      preparedBy: kit.preparedBy ?? prev.preparedBy,
      primaryColor: kit.primaryColor,
      accentColor: kit.accentColor,
      titleColor: kit.titleColor,
      subtitleColor: kit.subtitleColor,
      textColor: kit.textColor,
      font: kit.font,
      logoUrl: kit.logoUrl,
      logoSize: kit.logoSize ?? prev.logoSize,
      logoPosition: kit.logoPosition ?? prev.logoPosition,
      qrColor: kit.qrColor ?? prev.qrColor,
      qrBgColor: kit.qrBgColor ?? prev.qrBgColor,
      qrPosition: kit.qrPosition ?? prev.qrPosition,
      showLogoInQR: kit.showLogoInQR ?? prev.showLogoInQR,
    }));
  };

  const handleDeleteBrandKit = async (kitId: string) => {
    await deleteBrandKit(kitId);
    refreshDocuments();
  };

  const handleSaveStampPreset = async (preset: CustomStampPreset): Promise<CustomStampPreset> => {
    const saved = await saveStampPreset(preset);
    refreshDocuments();
    return saved;
  };

  const handleDeleteStampPreset = async (presetId: string) => {
    await deleteStampPreset(presetId);
    refreshDocuments();
  };

  const handleApplyStampPresetToCover = (preset: CustomStampPreset) => {
    const newApplied = {
      id: `app_st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      presetId: preset.id,
      name: preset.name,
      kind: preset.kind,
      ...(preset.kind === 'image'
        ? { imageUrl: preset.imageUrl }
        : {
            text: preset.text,
            subtext: preset.subtext,
            shape: preset.shape,
            color: preset.color,
          }),
      position: preset.position,
      scale: preset.scale,
      opacity: preset.opacity,
      rotationDeg: preset.rotationDeg,
      pageScope: preset.pageScope,
    };
    setCoverData((prev) => ({
      ...prev,
      appliedStamps: [...(prev.appliedStamps || []), newApplied],
    }));
    selectStudioSection('editor');
    navigateView('studio');
    setCurrentStep(3);
  };

  const handleDeleteLetterheadPresetFromProfile = async (presetId: string) => {
    await deleteLetterheadPreset(presetId);
    refreshDocuments();
  };

  const handleOpenLetterheadPresetFromProfile = (preset: LetterheadPresetRecord) => {
    setPendingLetterheadPreset(preset);
    openPdfTool('pdf-letterhead');
  };

  // Generate QR code whenever link or styling changes
  useEffect(() => {
    const targetUrl = uploadResult?.webViewLink || 'https://drive.google.com';

    generateQRCodeDataUrl({
      url: targetUrl,
      colorDark: coverData.qrColor,
      colorLight: coverData.qrBgColor,
      width: 480,
      logoUrl: coverData.showLogoInQR ? coverData.logoUrl : undefined,
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch((err) => console.error('QR generation failed:', err));
  }, [
    uploadResult?.webViewLink,
    coverData.qrColor,
    coverData.qrBgColor,
    coverData.showLogoInQR,
    coverData.logoUrl,
  ]);

  // Account-only Google Sign-In (auto-persisted across visits; does not request Google Drive scope)
  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthErrorMsg(null);
    try {
      const res = await googleSignIn({ includeDriveScope: false });
      if (res) {
        setUser(res.user);
        setToken(res.accessToken);
        setTokenExpiry(getTokenExpiryInfo());
        setUploadError(null);

        if (res.user.displayName && !coverData.preparedBy) {
          setCoverData((prev) => ({
            ...prev,
            preparedBy: res.user.displayName || '',
          }));
        }

        if (animationPace !== 'off') {
          setTypewriterConfig({
            isOpen: true,
            mode: 'login',
            durationMs: getScaledDuration(3500),
          });
        }
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setAuthErrorMsg(err?.message || 'Sign-in could not complete. Enable popups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Explicit Google Drive OAuth connection triggered manually inside Cover Studio / Settings
  const handleConnectDrive = async () => {
    setIsLoggingIn(true);
    setAuthErrorMsg(null);
    try {
      const res = await connectGoogleDrive({ forceConsent });
      if (res) {
        setUser(res.user);
        setToken(res.accessToken);
        setTokenExpiry(getTokenExpiryInfo());
        setIsAuthGateOpen(false);
        setForceConsent(false);
        setUploadError(null);

        if (res.user.displayName && !coverData.preparedBy) {
          setCoverData((prev) => ({
            ...prev,
            preparedBy: res.user.displayName || '',
          }));
        }
      }
    } catch (err: any) {
      console.error('Drive connect error:', err);
      setAuthErrorMsg(err?.message || 'Could not connect Google Drive. Enable popups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleReconnectWithSheetsConsent = async () => {
    setIsLoggingIn(true);
    setAuthErrorMsg(null);
    try {
      const res = await connectGoogleDrive({ forceConsent: true });
      if (res) {
        setUser(res.user);
        setToken(res.accessToken);
        setTokenExpiry(getTokenExpiryInfo());
        setIsAuthGateOpen(false);
        setForceConsent(false);
        setUploadError(null);
      }
    } catch (err: any) {
      setAuthErrorMsg(err?.message || 'Could not refresh Google Drive permissions. Enable popups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setTokenExpiry(getTokenExpiryInfo());
    if (animationPace !== 'off') {
      setTypewriterConfig({
        isOpen: true,
        mode: 'logout',
        durationMs: getScaledDuration(3500),
      });
    }
  };

  const handleTypewriterComplete = () => {
    setTypewriterConfig((prev) => ({ ...prev, isOpen: false }));
    if (pendingDownloadRef.current) {
      const nextPayload = pendingDownloadRef.current;
      pendingDownloadRef.current = null;
      setDownloadPopupPayload(nextPayload);
    }
  };

  const handleUploadToDrive = async () => {
    if (!currentDoc) {
      setUploadError({ code: 'unknown', message: 'Upload a document first in Step 1.' });
      setCurrentStep(1);
      return;
    }

    const studioQuota = canUseCoverStudioGeneration(isPro, 0);
    if (!studioQuota.allowed) {
      openProUpgradeModal(
        `Free Cover Studio Limit Reached (${FREE_COVER_STUDIO_DOC_LIMIT}/${FREE_COVER_STUDIO_DOC_LIMIT})`,
        `The Free plan includes up to ${FREE_COVER_STUDIO_DOC_LIMIT} Cover Studio document generations. Upgrade to PaperLink Pro ($2/year) for unlimited generations and watermark-free QR cards.`
      );
      return;
    }

    const expiry = getTokenExpiryInfo();
    if (!token || expiry.isExpired) {
      if (expiry.isExpired) {
        setCachedToken(null);
        setToken(null);
      }
      setAuthGateAction(
        expiry.isExpired
          ? 'Refresh Google Drive Session (1-Hour Token Expired)'
          : 'Upload Document to Google Drive'
      );
      setIsAuthGateOpen(true);
      return;
    }

    setUploadError(null);
    setUploadProgress({ percent: 0, status: 'Starting upload...' });
    setIsUploading(true);
    try {
      const result = await uploadDocumentToDrive(
        currentDoc.file,
        currentDoc.name,
        token,
        (percent, status) => {
          const scaled = uploadMode === 'merged' ? Math.min(62, Math.round(percent * 0.62)) : percent;
          setUploadProgress({ percent: scaled, status });
        }
      );

      if (uploadMode === 'merged') {
        setUploadProgress({
          percent: 66,
          status: 'Generating merged PDF with live Drive QR cover...',
        });

        const liveQr = await generateQRCodeDataUrl({
          url: result.webViewLink,
          colorDark: coverData.qrColor,
          colorLight: coverData.qrBgColor,
          width: 480,
          logoUrl: coverData.showLogoInQR ? coverData.logoUrl : undefined,
        });

        let pdfBytes: Uint8Array;
        const { mergeCoverWithPdf, generateCoverPagePdf } = await import('./services/pdfService');
        const qrWmOpts = { includeFreeQrWatermark: !isPro };
        if (currentDoc.pdfArrayBuffer) {
          pdfBytes = await mergeCoverWithPdf(currentDoc.pdfArrayBuffer, coverData, liveQr, qrWmOpts);
        } else {
          const coverPdf = await generateCoverPagePdf(coverData, liveQr, qrWmOpts);
          pdfBytes = await coverPdf.save();
        }
        if (!isPro) incrementCoverStudioGenCount();

        const safeBuffer = new Uint8Array(pdfBytes).slice().buffer;
        const mergedBlob = new Blob([safeBuffer as ArrayBuffer], { type: 'application/pdf' });
        const baseName = currentDoc.name.replace(/\.[^/.]+$/, '');
        const mergedFileName = `${baseName}_with_QR_Cover.pdf`;

        await updateDriveFileContent(
          result.fileId,
          mergedBlob,
          mergedFileName,
          token,
          (percent, status) => {
            setUploadProgress({ percent, status });
          }
        );

        result.name = mergedFileName;
        result.uploadMode = 'merged';
        setUploadProgress({ percent: 100, status: 'Merged QR cover packet live on Google Drive' });
      } else {
        result.uploadMode = 'source';
      }

      setUploadResult(result);

      const record: SavedDocRecord = {
        id: `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        title: coverData.title || currentDoc.name,
        fileName: result.name || currentDoc.name,
        fileSize: currentDoc.size,
        fileType: uploadMode === 'merged' ? 'pdf' : currentDoc.extension,
        driveFileId: result.fileId,
        driveLink: result.webViewLink,
        coverData,
        createdAt: Date.now(),
        userEmail: user?.email || '',
      };

      await saveDocumentRecord(record);
      refreshDocuments();

      if (animationPace !== 'off') {
        setTypewriterConfig({
          isOpen: true,
          mode: 'upload-success',
          targetUrl: result.webViewLink,
          durationMs: getScaledDuration(3500),
        });
      }

      setCurrentStep(5);
    } catch (err: any) {
      console.error('Drive upload failed:', err);
      const code = err instanceof DriveUploadError ? err.code : 'unknown';
      setUploadError({ code, message: err?.message || 'Failed to upload to Google Drive.' });

      if (code === 'auth' || code === 'scope') {
        setCachedToken(null);
        setToken(null);
        setTokenExpiry(getTokenExpiryInfo());
        if (code === 'scope') setForceConsent(true);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleManualLinkSubmit = async (link: string) => {
    const fileId = extractDriveFileId(link) || 'manual';
    const result: DriveUploadResult = {
      fileId,
      name: currentDoc?.name || 'Document',
      webViewLink: link,
      publicPermissionGranted: true,
    };
    setUploadResult(result);

    if (currentDoc) {
      const record: SavedDocRecord = {
        id: `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        title: coverData.title || currentDoc.name,
        fileName: currentDoc.name,
        fileSize: currentDoc.size,
        fileType: currentDoc.extension,
        driveFileId: fileId,
        driveLink: link,
        coverData,
        createdAt: Date.now(),
        userEmail: user?.email || '',
      };
      await saveDocumentRecord(record);
      refreshDocuments();
    }

    if (animationPace !== 'off') {
      setTypewriterConfig({
        isOpen: true,
        mode: 'upload-success',
        targetUrl: link,
        durationMs: getScaledDuration(3500),
      });
    }

    setCurrentStep(5);
  };

  const handleGenerateCoverSuggestions = useCallback(
    async (opts?: {
      count?: 1 | 2 | 3;
      engine?: CoverSuggestionEngine;
      customPrompt?: string;
      docOverride?: UploadedDocInfo | null;
    }) => {
      const targetDoc = opts?.docOverride !== undefined ? opts.docOverride : currentDoc;
      const targetCount = opts?.count ?? suggestionCount;
      const targetEngine = opts?.engine ?? suggestionEngine;
      const activeTitle =
        coverDataRef.current.title?.trim() || targetDoc?.extractedTitle || targetDoc?.name || '';
      const activeSubtitle = coverDataRef.current.subtitle?.trim() || '';

      setIsGeneratingSuggestions(true);
      setSuggestionsError(null);

      try {
        const res = await fetchWithTimeoutAndRetry(
          '/api/cover-suggestions',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'start',
              title: activeTitle.slice(0, 400),
              subtitle: activeSubtitle.slice(0, 600),
              documentName: (targetDoc?.name || '').slice(0, 300),
              documentText: (targetDoc?.extractedText || '').slice(0, 24_000),
              customPrompt: (opts?.customPrompt || '').slice(0, 800),
              count: targetCount,
              preferredEngine: targetEngine,
            }),
          },
          {
            timeoutMs: 28_000,
            maxAttempts: 3,
            baseDelayMs: 900,
            onRetry: (attempt, maxAttempts, delayMs, reason) => {
              setSuggestionsError(
                `${reason}. Retrying automatically (${attempt}/${maxAttempts}) in ${(delayMs / 1000).toFixed(1)}s…`
              );
            },
          }
        );

        const payload = (await res.json().catch(() => ({}))) as {
          suggestions?: CoverPictureSuggestion[];
          detectedTopic?: string;
          error?: string;
        };

        if (!res.ok || !Array.isArray(payload?.suggestions)) {
          throw new Error(
            res.status === 413
              ? 'Document text was too large for cover suggestions. Try with a shorter prompt.'
              : payload?.error || 'Could not generate free cover background suggestions.'
          );
        }

        setSuggestionsError(null);
        setCoverSuggestions(payload.suggestions);
        setDetectedSuggestionTopic(payload.detectedTopic || null);
      } catch (err: any) {
        setSuggestionsError(err?.message || 'Unable to generate cover picture suggestions.');
      } finally {
        setIsGeneratingSuggestions(false);
      }
    },
    [currentDoc, suggestionCount, suggestionEngine]
  );

  const handleApplyCoverSuggestion = (suggestion: CoverPictureSuggestion) => {
    if (!suggestion.imageDataUrl) return;
    setCoverData((prev) => ({
      ...prev,
      backgroundImageUrl: suggestion.imageDataUrl,
      backgroundImageOpacity: prev.backgroundImageOpacity ?? 0.42,
    }));
  };

  const handleClearCoverBackground = () => {
    setCoverData((prev) => ({
      ...prev,
      backgroundImageUrl: undefined,
    }));
  };

  const analyzeAndApplyDocToCover = useCallback(
    async (doc: UploadedDocInfo, overwriteUserText = true) => {
      setIsAnalyzingDoc(true);
      setAnalyzeStatusNote(null);
      setAnalyzeUsedFallback(false);
      try {
        const cleanFileTitle = doc.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        let analysis: {
          category?: string;
          suggestedThemeId?: string;
          suggestedFont?: FontStyle;
          primaryColor?: string;
          accentColor?: string;
          title?: string;
          subtitle?: string;
          summary?: string;
        } | null = null;

        try {
          const resp = await fetchWithTimeoutAndRetry(
            '/api/analyze-document',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fileName: doc.name.slice(0, 300),
                extractedTitle: (doc.extractedTitle || '').slice(0, 400),
                documentText: (doc.extractedText || '').slice(0, 40_000),
                pageCount: doc.pageCount,
              }),
            },
            {
              timeoutMs: 18_000,
              maxAttempts: 3,
              baseDelayMs: 800,
              onRetry: (attempt, maxAttempts, delayMs, reason) => {
                setAnalyzeStatusNote(
                  `${reason} analyzing document — retrying (${attempt}/${maxAttempts}) in ${(delayMs / 1000).toFixed(1)}s…`
                );
              },
            }
          );
          if (resp.ok) {
            analysis = (await resp.json()) as typeof analysis;
            setAnalyzeStatusNote(null);
            setAnalyzeUsedFallback(false);
          } else {
            setAnalyzeUsedFallback(true);
            setAnalyzeStatusNote('Offline assistant - limited answers. Applied local cover heuristics.');
          }
        } catch {
          // Local heuristic fallback runs cleanly if API is unreachable
          setAnalyzeUsedFallback(true);
          setAnalyzeStatusNote('Offline assistant - limited answers. Applied local cover heuristics.');
        }

        if (!analysis) {
          const sample = `${doc.name}\n${(doc.extractedText || '').slice(0, 4000)}`.toLowerCase();
          const isAcademic =
            /\b(lab\s*task|lab\s*manual|experiment|semester|university|college|assignment|quiz|midterm|student|department)\b/i.test(
              sample
            );
          const isTech =
            /\b(architecture|api|algorithm|engineering|circuit|schematic|backend|database|software)\b/i.test(
              sample
            );
          const isFinance = /\b(invoice|budget|ledger|fiscal|audit|balance\s*sheet|revenue)\b/i.test(sample);
          const isLegal = /\b(agreement|contract|nda|clause|compliance|policy)\b/i.test(sample);

          const matchedLines = (doc.extractedText || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) =>
              /^(lab\s*task|task\s*#?\d|experiment|chapter\s+\d|section\s+\d|\d+[.)]\s+[A-Z])/i.test(l)
            )
            .slice(0, 6);

          analysis = {
            category: isAcademic
              ? 'Academic / Lab Report'
              : isTech
              ? 'Engineering & Technical'
              : isFinance
              ? 'Financial & Invoice'
              : isLegal
              ? 'Legal & Compliance'
              : 'General Document',
            suggestedThemeId: isAcademic
              ? 'academic-thesis'
              : isTech
              ? 'technical-blueprint'
              : isFinance
              ? 'emerald-chronicle'
              : isLegal
              ? 'legal-governance'
              : 'executive-horizon',
            suggestedFont: isAcademic ? 'merriweather' : isTech ? 'space' : 'inter',
            title: doc.extractedTitle?.trim() || cleanFileTitle || doc.name,
            subtitle: /\blab\b/i.test(sample)
              ? 'Lab Tasks, Practical Exercises & Observations'
              : isAcademic
              ? 'Academic Submission & Structured Outline'
              : 'Document Overview & Structured Contents',
            summary:
              matchedLines.length > 0
                ? matchedLines.map((l) => `• ${l.replace(/^[•*\-–]+\s*/, '')}`).join('\n')
                : `• Document: ${cleanFileTitle || doc.name}\n• ${doc.pageCount} page(s) compiled\n• Ready for review & signature`,
          };
        }

        const matchedTheme =
          COVER_THEMES.find((t) => t.id === analysis?.suggestedThemeId) ||
          COVER_THEMES.find((t) => t.id === 'academic-thesis') ||
          COVER_THEMES[0];

        setCoverData((prev) => ({
          ...prev,
          themeId: matchedTheme.id,
          imageUrl: matchedTheme.defaultImage,
          font: analysis?.suggestedFont || matchedTheme.defaultFont,
          primaryColor: analysis?.primaryColor || matchedTheme.primaryColor,
          accentColor: analysis?.accentColor || matchedTheme.accentColor,
          title:
            overwriteUserText || !prev.title.trim()
              ? analysis?.title || doc.extractedTitle || cleanFileTitle || doc.name
              : prev.title,
          subtitle:
            overwriteUserText || !prev.subtitle.trim()
              ? analysis?.subtitle || prev.subtitle
              : prev.subtitle,
          summary:
            overwriteUserText || !prev.summary.trim()
              ? analysis?.summary || prev.summary
              : prev.summary,
          preparedBy: prev.preparedBy?.trim()
            ? prev.preparedBy
            : userProfile?.fullName || user?.displayName || '',
          organization: prev.organization?.trim()
            ? prev.organization
            : userProfile?.organization || '',
          signatureUrl: prev.signatureUrl || userProfile?.signatureUrl,
          signatureLabel:
            prev.signatureLabel?.trim() ||
            (userProfile?.signatureUrl ? userProfile?.fullName || user?.displayName || '' : ''),
          aiAnalyzedCategory: analysis?.category || 'General Document',
        }));
      } finally {
        setIsAnalyzingDoc(false);
      }
    },
    [userProfile, user]
  );

  const handleDocumentParsed = (doc: UploadedDocInfo) => {
    setCurrentDoc(doc);
    setUploadResult(null);
    setUploadError(null);

    setCoverData((prev) => ({
      ...prev,
      title: doc.extractedTitle || doc.name,
      subtitle: '',
      organization: prev.organization || userProfile?.organization || '',
      preparedBy: prev.preparedBy || userProfile?.fullName || user?.displayName || '',
      signatureUrl: prev.signatureUrl || userProfile?.signatureUrl,
      summary: '',
      documentId: '',
    }));

    setCurrentStep(2);

    void analyzeAndApplyDocToCover(doc, true);

    if (lastSuggestedDocIdRef.current !== doc.id) {
      lastSuggestedDocIdRef.current = doc.id;
      void handleGenerateCoverSuggestions({ docOverride: doc });
    }
  };

  const handleReceivePdfFromTools = async (file: File) => {
    selectStudioSection('editor');
    navigateView('studio');
    setIsLoadingDoc(true);
    try {
      const { parseUploadedDocument } = await import('./services/documentParser');
      const parsed = await parseUploadedDocument(file);
      handleDocumentParsed(parsed);
    } catch (err) {
      console.error('Could not open converted file in Cover Studio:', err);
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleSelectTheme = (theme: CoverTheme) => {
    setCoverData((prev) => ({
      ...prev,
      themeId: theme.id,
      primaryColor: theme.primaryColor,
      accentColor: theme.accentColor,
      titleColor: undefined,
      subtitleColor: undefined,
      textColor: undefined,
      bannerHeightPx: undefined,
      elementOffsets: prev.autoLayout !== false ? undefined : prev.elementOffsets,
      font: theme.defaultFont,
      imageUrl: theme.defaultImage,
    }));
  };

  const handlePrint = () => {
    window.print();
  };

  const includeQr = coverData.includeQr !== false;

  const handleToggleQrMode = (nextIncludeQr: boolean) => {
    setCoverData((prev) => ({ ...prev, includeQr: nextIncludeQr }));
    if (!nextIncludeQr && currentStep === 4) {
      setCurrentStep(5);
    }
  };

  const handleDirectDownloadMergedPdf = async () => {
    if (includeQr && !qrDataUrl) {
      setDownloadErrorMsg('QR code is still preparing. Try again in a moment.');
      return;
    }

    const studioQuota = canUseCoverStudioGeneration(isPro, 0);
    if (!studioQuota.allowed) {
      openProUpgradeModal(
        `Free Cover Studio Limit Reached (${FREE_COVER_STUDIO_DOC_LIMIT}/${FREE_COVER_STUDIO_DOC_LIMIT})`,
        `The Free plan includes up to ${FREE_COVER_STUDIO_DOC_LIMIT} Cover Studio document generations. Upgrade to PaperLink Pro ($2/year) for unlimited generations and watermark-free QR cards.`
      );
      return;
    }

    setIsDownloading(true);
    setDownloadErrorMsg(null);
    setDownloadSuccessMsg(null);

    try {
      let pdfBytes: Uint8Array;

      const { mergeCoverWithPdf, generateCoverPagePdf } = await import('./services/pdfService');
      const qrWmOpts = { includeFreeQrWatermark: !isPro };
      if (currentDoc?.pdfArrayBuffer) {
        pdfBytes = await mergeCoverWithPdf(currentDoc.pdfArrayBuffer, coverData, qrDataUrl || '', qrWmOpts);
      } else {
        const coverPdf = await generateCoverPagePdf(coverData, qrDataUrl || '', qrWmOpts);
        pdfBytes = await coverPdf.save();
      }
      if (!isPro) incrementCoverStudioGenCount();

      const safeBuffer = new Uint8Array(pdfBytes).slice().buffer;
      const blob = new Blob([safeBuffer as ArrayBuffer], { type: 'application/pdf' });
      const safeFilename = (coverData.title || currentDoc?.name || 'Document').replace(/[^a-zA-Z0-9_-]/g, '_');
      const outFileName = includeQr ? `${safeFilename}_with_QR_Cover.pdf` : `${safeFilename}_with_Cover.pdf`;

      confetti({ particleCount: 60, spread: 70, origin: { y: 0.7 } });
      setDownloadSuccessMsg(
        includeQr
          ? 'PDF with QR Cover is prepared — click Download File Now to save.'
          : 'PDF with Clean Cover is prepared — click Download File Now to save.'
      );
      setTimeout(() => setDownloadSuccessMsg(null), 4000);
      triggerTaskTypewriter({
        headline: 'Cover + Document PDF Ready',
        subtext: `${outFileName} (${totalPages} pages) ready to save.`,
        statusLabel: 'Cover Studio Export Ready',
        downloadFile: {
          blob,
          fileName: outFileName,
          fileSizeBytes: blob.size,
          toolLabel: 'Cover Studio Export',
          openInStudio: false,
        },
      });
    } catch (err: any) {
      console.error('Download error:', err);
      setDownloadErrorMsg(err.message || 'Failed to generate PDF');
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePreviewMergedPdf = async () => {
    if (includeQr && !qrDataUrl) {
      setDownloadErrorMsg('QR code is still preparing. Try again in a moment.');
      return;
    }

    setIsPreparingPreview(true);
    setDownloadErrorMsg(null);
    try {
      let pdfBytes: Uint8Array;
      const { mergeCoverWithPdf, generateCoverPagePdf } = await import('./services/pdfService');
      const qrWmOpts = { includeFreeQrWatermark: !isPro };
      if (currentDoc?.pdfArrayBuffer) {
        pdfBytes = await mergeCoverWithPdf(currentDoc.pdfArrayBuffer, coverData, qrDataUrl || '', qrWmOpts);
      } else {
        const coverPdf = await generateCoverPagePdf(coverData, qrDataUrl || '', qrWmOpts);
        pdfBytes = await coverPdf.save();
      }
      const safeBuffer = new Uint8Array(pdfBytes).slice().buffer;
      const blob = new Blob([safeBuffer as ArrayBuffer], { type: 'application/pdf' });
      const safeFilename = (coverData.title || currentDoc?.name || 'Document').replace(/[^a-zA-Z0-9_-]/g, '_');
      setPreviewTarget({
        title: `${coverData.title || currentDoc?.name || 'Document'} (Full Packet Preview)`,
        fileName: includeQr ? `${safeFilename}_with_QR_Cover.pdf` : `${safeFilename}_with_Cover.pdf`,
        blob,
        subtitle: `${totalPages} pages · Cover Page + Original Pages`,
      });
    } catch (err: any) {
      setDownloadErrorMsg(err?.message || 'Unable to render merged PDF preview.');
    } finally {
      setIsPreparingPreview(false);
    }
  };

  const handleSelectFromLibrary = (docRecord: SavedDocRecord) => {
    setCoverData(docRecord.coverData);
    setUploadResult({
      fileId: docRecord.driveFileId,
      name: docRecord.fileName,
      webViewLink: docRecord.driveLink,
      publicPermissionGranted: true,
    });
    selectStudioSection('editor');
    navigateView('studio');
    setCurrentStep(5);
  };

  const handleStartOver = () => {
    setCurrentDoc(null);
    setUploadResult(null);
    setUploadError(null);
    setCoverSuggestions([]);
    setSuggestionsError(null);
    setDetectedSuggestionTopic(null);
    lastSuggestedDocIdRef.current = null;
    clearCoverDraftFromStorage();
    setLastAutoSavedAt(null);
    setCoverData(createDefaultCoverData(defaultPaperSize, defaultQrPosition));
    setCurrentStep(1);
  };

  const handleDiscardCoverDraft = () => {
    clearCoverDraftFromStorage();
    setLastAutoSavedAt(null);
    setCoverData(createDefaultCoverData(defaultPaperSize, defaultQrPosition));
  };

  const originalPagesCount =
    currentDoc?.pageCount || (currentDoc?.renderedPagePreviews?.length ?? (currentDoc ? 1 : 0));
  const totalPages = 1 + (currentDoc ? originalPagesCount : 0);

  const STEPS_NAV = includeQr
    ? [
        { num: 1 as Step, displayNum: 1, label: 'File', short: 'File', icon: UploadCloud },
        { num: 2 as Step, displayNum: 2, label: 'Theme', short: 'Theme', icon: Layout },
        { num: 3 as Step, displayNum: 3, label: 'Design', short: 'Design', icon: Palette },
        { num: 4 as Step, displayNum: 4, label: 'Drive QR', short: 'QR', icon: HardDrive },
        { num: 5 as Step, displayNum: 5, label: 'Export', short: 'Export', icon: FileCheck2 },
      ]
    : [
        { num: 1 as Step, displayNum: 1, label: 'File', short: 'File', icon: UploadCloud },
        { num: 2 as Step, displayNum: 2, label: 'Theme', short: 'Theme', icon: Layout },
        { num: 3 as Step, displayNum: 3, label: 'Design', short: 'Design', icon: Palette },
        { num: 5 as Step, displayNum: 4, label: 'Export', short: 'Export', icon: FileCheck2 },
      ];

  const currentDisplayStep =
    STEPS_NAV.find((s) => s.num === currentStep)?.displayNum ?? (includeQr ? currentStep : 4);
  const totalStudioSteps = STEPS_NAV.length;

  const goTo = (step: Step) => () => setCurrentStep(step);
  const nextIcon = <ArrowRight className="w-4 h-4 stroke-[2.5]" />;
  const backIcon = <ArrowLeft className="w-4 h-4" />;

  const footer: { back?: FooterAction; next?: FooterAction } = (() => {
    switch (currentStep) {
      case 1:
        return {
          next: {
            text: 'Next: Pick Cover Look',
            icon: nextIcon,
            onClick: goTo(2),
            variant: 'primary',
            disabled: !currentDoc,
          },
        };
      case 2:
        return {
          back: { text: 'Back: File', icon: backIcon, onClick: goTo(1), variant: 'dark' },
          next: { text: 'Next: Customize Cover', icon: nextIcon, onClick: goTo(3), variant: 'primary' },
        };
      case 3:
        return {
          back: { text: 'Back: Cover Look', icon: backIcon, onClick: goTo(2), variant: 'dark' },
          next: includeQr
            ? { text: 'Next: Save to Drive', icon: nextIcon, onClick: goTo(4), variant: 'primary' }
            : { text: 'Next: Download PDF', icon: nextIcon, onClick: goTo(5), variant: 'primary' },
        };
      case 4:
        return {
          back: { text: 'Back: Customize', icon: backIcon, onClick: goTo(3), variant: 'dark' },
          next: uploadResult
            ? { text: 'Next: Download PDF', icon: nextIcon, onClick: goTo(5), variant: 'primary' }
            : {
                text: isUploading ? 'Saving to Drive...' : 'Save & Create QR',
                icon: <HardDrive className="w-4 h-4" />,
                onClick: handleUploadToDrive,
                variant: 'primary',
                disabled: isUploading || !currentDoc,
                loading: isUploading,
              },
        };
      case 5:
      default:
        return {
          back: { text: 'Edit Design', icon: backIcon, onClick: goTo(3), variant: 'dark' },
          next: {
            text: 'Start Another File',
            icon: <RotateCcw className="w-3.5 h-3.5" />,
            onClick: handleStartOver,
            variant: 'secondary',
          },
        };
    }
  })();

  return (
    <MotionConfig reducedMotion={animationPace === 'off' ? 'always' : 'user'}>
      <div className="min-h-screen overflow-x-clip bg-zinc-50 text-zinc-900 dark:bg-[var(--pl-bg)] dark:text-white flex flex-col font-sans antialiased selection:bg-[var(--pl-accent)] selection:text-[var(--pl-cta-text)] transition-colors duration-200">
        <RobotDownloadPopup
          payload={downloadPopupPayload}
          isPreviewOpen={Boolean(previewTarget)}
          onClose={() => setDownloadPopupPayload(null)}
          onPreview={(p) =>
            setPreviewTarget({
              title: p.fileName,
              fileName: p.fileName,
              blob: p.blob,
              subtitle: p.toolLabel || 'Ready to Download',
            })
          }
          onSendToCoverStudio={(p) => {
            void handleReceivePdfFromTools(
              new File([p.blob], p.fileName, { type: 'application/pdf' })
            );
          }}
        />

        {previewTarget && (
          <Suspense fallback={null}>
            <DocumentPreviewModal target={previewTarget} onClose={() => setPreviewTarget(null)} />
          </Suspense>
        )}

        <RobotToastHost />

        {typewriterConfig.isOpen && (
          <TypewriterWelcome
            mode={typewriterConfig.mode}
            headline={typewriterConfig.headline}
            subtext={typewriterConfig.subtext}
            statusLabel={typewriterConfig.statusLabel}
            targetUrl={typewriterConfig.targetUrl}
            durationMs={typewriterConfig.durationMs ?? 3500}
            onComplete={handleTypewriterComplete}
          />
        )}

        <AuthGateModal
          isOpen={isAuthGateOpen}
          onClose={() => setIsAuthGateOpen(false)}
          onLogin={handleConnectDrive}
          isLoggingIn={isLoggingIn}
          actionTitle={authGateAction}
          errorMsg={authErrorMsg}
          onDismissError={() => setAuthErrorMsg(null)}
        />

        {isSettingsOpen && (
          <Suspense fallback={null}>
            <SettingsModal
          isOpen={isSettingsOpen}
          initialTab={settingsInitialTab}
          onClose={() => setIsSettingsOpen(false)}
          themeMode={themeMode}
          onChangeThemeMode={setThemeMode}
          textSize={textSize}
          onChangeTextSize={setTextSize}
          neonGlowMode={neonGlowMode}
          onChangeNeonGlowMode={setNeonGlowMode}
          animationPace={animationPace}
          onChangeAnimationPace={setAnimationPace}
          defaultPaperSize={defaultPaperSize}
          onChangeDefaultPaperSize={handleChangeDefaultPaperSize}
          defaultQrPosition={defaultQrPosition}
          onChangeDefaultQrPosition={handleChangeDefaultQrPosition}
          defaultIncludeQr={defaultIncludeQr}
          onChangeDefaultIncludeQr={handleChangeDefaultIncludeQr}
          aiDefaultSpeed={aiDefaultSpeed}
          onChangeAiDefaultSpeed={setAiDefaultSpeed}
          chatbotStartMode={chatbotStartMode}
          onChangeChatbotStartMode={handleChangeChatbotStartMode}
          aiSoundEnabled={aiSoundEnabled}
          onChangeAiSoundEnabled={setAiSoundEnabled}
          showMiniRobot={showMiniRobot}
          onChangeShowMiniRobot={setShowMiniRobot}
          onClearDrafts={handleClearDrafts}
          onResetPreferences={handleResetPreferences}
          onStartTutorial={() => {
            setIsSettingsOpen(false);
            selectStudioSection('editor');
            navigateView('studio');
            setCurrentStep(1);
            setTimeout(() => setIsTutorialOpen(true), 120);
          }}
          consentChoice={consentChoice}
          onOpenConsentSettings={() => setIsConsentBannerOpen(true)}
          user={user}
          accessToken={token}
          onLogin={handleLogin}
          onReconnectWithConsent={handleReconnectWithSheetsConsent}
          isLoggingIn={isLoggingIn}
          feedbackSheetUrl={feedbackSheetUrl}
          onChangeFeedbackSheetUrl={setFeedbackSheetUrl}
          feedbackWebhookUrl={feedbackWebhookUrl}
          onChangeFeedbackWebhookUrl={setFeedbackWebhookUrl}
          onTaskComplete={triggerTaskTypewriter}
        />
          </Suspense>
        )}

      <OnboardingTutorial
        isOpen={isTutorialOpen}
        onClose={() => {
          try {
            localStorage.setItem(STUDIO_TOUR_SEEN_KEY, '1');
          } catch {
            // ignore storage errors
          }
          setIsTutorialOpen(false);
        }}
        onSelectStudioStep={(step) => setCurrentStep(step)}
      />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-yellow-400 focus:text-zinc-950 focus:font-bold focus:text-sm focus:shadow-xl"
      >
        Skip to main content
      </a>

      {activeView !== 'ai' && (
        <>
          <Navbar
            user={user}
            hasDriveAccess={!!token}
            activeView={activeView}
            onNavigate={navigateView}
            onSelectPdfTool={openPdfTool}
            onSelectImageTool={openImageTool}
            onLogin={handleLogin}
            onLogout={handleLogout}
            onOpenSettings={() => {
              setSettingsInitialTab('preferences');
              setIsSettingsOpen(true);
            }}
            onOpenFeedback={() => {
              setSettingsInitialTab('feedback');
              setIsSettingsOpen(true);
            }}
            onOpenProfile={() => setIsProfileOpen(true)}
            hasSavedProfileData={hasSavedProfileData}
            profileAvatarUrl={userProfile?.avatarUrl}
            isLoggingIn={isLoggingIn}
            isChatbotMinimized={isChatbotMinimized}
            onRestoreChatbot={() => setIsChatbotMinimized(false)}
            showMiniRobot={showMiniRobot}
          />

          <OfflineIndicator />
        </>
      )}

      {authErrorMsg && !isAuthGateOpen && (
        <div className="no-print sticky top-[72px] z-35 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-2.5">
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50/95 dark:bg-red-950/95 backdrop-blur-md border border-red-200 dark:border-red-500/45 text-red-800 dark:text-red-100 text-xs shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <span className="flex items-start sm:items-center gap-2 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0 mt-0.5 sm:mt-0" />
              <span>{authErrorMsg}</span>
            </span>

            <div className="flex flex-wrap items-center gap-2 shrink-0 pl-6 sm:pl-0">
              <button
                type="button"
                onClick={handleLogin}
                disabled={isLoggingIn}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isLoggingIn ? 'animate-spin' : ''}`} />
                <span>{isLoggingIn ? 'Connecting...' : 'Try Again'}</span>
              </button>

              {isEmbeddedIframe() && typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-red-300 dark:border-red-500/40 text-zinc-900 dark:text-white font-semibold hover:border-blue-500 transition-colors"
                >
                  <span>Open in Full Tab</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}

              {activeView === 'studio' && includeQr && (
                <button
                  type="button"
                  onClick={() => {
                    handleToggleQrMode(false);
                    setAuthErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-zinc-900 border border-red-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-semibold hover:border-blue-500 cursor-pointer"
                >
                  <span>Use Clean Cover</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setAuthErrorMsg(null)}
                className="px-2 py-1 text-red-700 dark:text-red-300 hover:text-red-950 dark:hover:text-white font-semibold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: 404 NOT FOUND */}
      {isNotFound ? (
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-24 flex items-center justify-center focus:outline-none"
        >
          <LiquidCrystalCard accentGlow="yellow" className="w-full rounded-3xl p-6 sm:p-10 text-center space-y-5">
            <div className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-mono font-bold text-amber-700 dark:text-yellow-400">
              404 · Route Not Found
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
              Page not found
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-md mx-auto">
              We couldn&apos;t find a PaperLink page at{' '}
              <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 font-mono text-xs text-zinc-900 dark:text-zinc-100 break-all">
                {notFoundPath || '/'}
              </code>
              . It may have moved or the link may have a typo.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigateView('home')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-bold text-sm cursor-pointer transition-colors shadow-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Go home</span>
              </button>
              <button
                type="button"
                onClick={() => navigateView('studio')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 font-semibold text-sm cursor-pointer transition-colors"
              >
                <span>Open Cover Studio</span>
              </button>
              <button
                type="button"
                onClick={() => openPdfTool('pdf-merge')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 font-semibold text-sm cursor-pointer transition-colors"
              >
                <span>PDF &amp; Office Tools</span>
              </button>
            </div>
          </LiquidCrystalCard>
        </main>
      ) : activeView === 'ai' ? (
        <Suspense fallback={<ToolLoadingFallback label="Loading PaperLink AI…" />}>
          <AiWorkspacePage
            user={user}
            theme={resolvedThemeMode === 'dark' ? 'dark' : 'light'}
            defaultSpeedMode={aiDefaultSpeed}
            onSpeedModeChange={setAiDefaultSpeed}
            onCloseAi={() => navigateView('home')}
            onNavigateView={navigateView}
            onOpenPdfTool={openPdfTool}
            onOpenImageTool={openImageTool}
            onOpenDocInCoverStudio={handleReceivePdfFromTools}
            onUseImageAsCoverLogo={(dataUrl) => {
              setCoverData((prev) => ({ ...prev, logoUrl: dataUrl }));
              selectStudioSection('editor');
              navigateView('studio');
              setCurrentStep(3);
            }}
          />
        </Suspense>
      ) : activeView === 'marketing' ? (
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <Suspense fallback={<ToolLoadingFallback label="Loading PaperLink Overview…" />}>
            <MarketingPage
              onNavigate={navigateView}
              onOpenPdfTool={openPdfTool}
              onOpenImageTool={openImageTool}
              onOpenLegal={(page) => navigateView(page)}
              onOpenConsentSettings={() => setIsConsentBannerOpen(true)}
            />
          </Suspense>
        </main>
      ) : activeView === 'home' ? (
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <Suspense fallback={<ToolLoadingFallback label="Loading PaperLink…" />}>
            <LandingPage
              onNavigate={navigateView}
              onOpenPdfTool={openPdfTool}
              onOpenImageTool={openImageTool}
              onOpenLegal={(page) => navigateView(page)}
              onOpenConsentSettings={() => setIsConsentBannerOpen(true)}
              neonGlowMode={neonGlowMode}
              user={user}
              accessToken={token}
              onLogin={handleLogin}
              onReconnectWithConsent={handleReconnectWithSheetsConsent}
              isLoggingIn={isLoggingIn}
              feedbackSheetUrl={feedbackSheetUrl}
              onChangeFeedbackSheetUrl={setFeedbackSheetUrl}
              feedbackWebhookUrl={feedbackWebhookUrl}
              onChangeFeedbackWebhookUrl={setFeedbackWebhookUrl}
              onTaskComplete={triggerTaskTypewriter}
              aiSoundEnabled={aiSoundEnabled}
              onLoaderDone={() => setIsIntroLoaderDone(true)}
            />
          </Suspense>
        </main>
      ) : (
        <main
          id="main-content"
          tabIndex={-1}
          className={`flex-1 w-full mx-auto px-3 sm:px-6 focus:outline-none ${
            activeView === 'studio'
              ? studioSection === 'editor'
                ? 'max-w-[1660px] lg:px-6 py-2.5 pb-20 md:pb-3'
                : 'max-w-[1660px] lg:px-6 py-4 pb-12'
              : activeView === 'tools' || activeView === 'image-tools'
              ? 'max-w-[1600px] lg:px-6 py-3 pb-4'
              : 'max-w-7xl lg:px-8 py-5 pb-12'
          }`}
        >
          <Suspense fallback={<ToolLoadingFallback label="Loading tool workspace…" />}>
          {activeView === 'pricing' ? (
            <PricingPage
              user={user}
              subscription={subscription}
              theme={resolvedThemeMode === 'dark' ? 'dark' : 'light'}
              onBack={() => navigateView('home')}
              onLogin={() => void handleLogin()}
              onOpenLegal={(page) => navigateView(page)}
              onCheckoutComplete={() => navigateView('welcome')}
              onRefreshSubscription={refreshSubscription}
            />
          ) : activeView === 'checkout' ? (
            <CheckoutPage
              user={user}
              subscription={subscription}
              theme={resolvedThemeMode === 'dark' ? 'dark' : 'light'}
              onBackToPricing={() => navigateView('pricing')}
              onOpenStudio={() => navigateView('studio')}
              onOpenTools={() => navigateView('tools')}
              onLogin={() => void handleLogin()}
              onOpenLegal={(page) => navigateView(page)}
              onCheckoutComplete={() => navigateView('welcome')}
              onRefreshSubscription={refreshSubscription}
            />
          ) : activeView === 'welcome' ? (
            <WelcomePage
              user={user}
              subscription={subscription}
              onOpenStudio={() => navigateView('studio')}
              onOpenTools={() => navigateView('tools')}
              onOpenCertificates={() => openPdfTool('pdf-certificate')}
              onOpenPricing={() => navigateView('pricing')}
              onRefreshSubscription={refreshSubscription}
            />
          ) : activeView === 'extensionpolicy' ? (
            <ExtensionPolicyPage
              onBack={() => navigateView('home')}
              onSwitchLegal={(p) => navigateView(p)}
            />
          ) : activeView === 'dev' ? (
            <DeveloperAdminView
              user={user}
              isLoggingIn={isLoggingIn}
              onLogin={() => void handleLogin()}
              onLogout={() => void handleLogout()}
              onBackHome={() => navigateView('home')}
              onPreviewWelcomeCard={(cfg) => {
                setWelcomePreviewConfig(cfg);
                setIsWelcomePreviewOpen(true);
              }}
              sheetUrl={feedbackSheetUrl}
              webhookUrl={feedbackWebhookUrl}
            />
          ) : activeView === 'review' ? (
            <FeedbackSection
              variant="review"
              userEmail={user?.email || ''}
              accessToken={token}
              sheetUrl={feedbackSheetUrl}
              webhookUrl={feedbackWebhookUrl}
              neonGlowMode={neonGlowMode}
              onTaskComplete={triggerTaskTypewriter}
              onBackHome={() => navigateView('home')}
            />
          ) : activeView === 'privacy' || activeView === 'terms' || activeView === 'refund' ? (
            <LegalPagesView
              page={activeView}
              onBack={() => navigateView('home')}
              onSwitchPage={(p) => navigateView(p)}
            />
          ) : activeView === 'tools' ? (
            <PdfToolsPanel
              activeTool={activePdfTool}
              onToolChange={openPdfTool}
              onSendPdfToCoverStudio={handleReceivePdfFromTools}
              onTaskComplete={triggerTaskTypewriter}
              onPreviewDocument={setPreviewTarget}
              savedSignatureUrl={userProfile?.signatureUrl}
              userProfile={userProfile}
              userEmail={user?.email || userProfile?.userEmail || ''}
              onOpenProfile={() => setIsProfileOpen(true)}
              initialLetterheadPreset={pendingLetterheadPreset}
              onClearInitialLetterheadPreset={() => setPendingLetterheadPreset(null)}
              onLetterheadPresetsChanged={() => void refreshDocuments()}
              isPro={isPro}
              onRequestUpgrade={openProUpgradeModal}
              pendingFileHandoff={pendingPdfHandoff}
              onClearPendingFileHandoff={() => setPendingPdfHandoff(null)}
              onApplyCoverCopy={(copy) => {
                setCoverData((prev) => ({
                  ...prev,
                  title: copy.title || prev.title,
                  subtitle: copy.subtitle || prev.subtitle,
                  summary: copy.summary || prev.summary,
                }));
                selectStudioSection('editor');
                navigateView('studio');
                setCurrentStep(2);
              }}
            />
          ) : activeView === 'image-tools' ? (
            <ImageToolsPanel
              activeTool={activeImageTool}
              onToolChange={openImageTool}
              userEmail={user?.email || ''}
              onUseAsCoverLogo={(dataUrl) => {
                setCoverData((prev) => ({ ...prev, logoUrl: dataUrl }));
                selectStudioSection('editor');
                navigateView('studio');
                setCurrentStep(3);
              }}
              onTaskComplete={triggerTaskTypewriter}
              onPreviewDocument={setPreviewTarget}
              onSendImageToPdfTool={(file) => {
                setPendingPdfHandoff({
                  file,
                  targetTool: 'image-to-pdf',
                  id: `img2pdf_${Date.now()}`,
                });
                openPdfTool('image-to-pdf');
              }}
              pendingImageHandoff={pendingImageHandoff}
              onClearPendingImageHandoff={() => setPendingImageHandoff(null)}
            />
          ) : (
            /* COVER STUDIO WORKSPACE: ENLARGED FITTED PREVIEW + STREAMLINED EDITOR + COMPACT COVER STEPS */
            <div className="space-y-2">
              {/* Compact Studio Header */}
              <LiquidCrystalCard accentGlow="yellow" className="rounded-2xl px-3 py-1.5 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Left: Brand Title + Step Readout */}
                  <div className="flex items-center gap-2 min-w-0">
                    {showMiniRobot && (
                      <MiniAiRobot
                        variant="topbar"
                        popupPlacement="below-left"
                        externalPopup={null}
                        onFeedbackClick={() => {
                          setSettingsInitialTab('feedback');
                          setIsSettingsOpen(true);
                        }}
                        title="Click to say hi to PaperLink Bot!"
                        sizeClassName="w-7 h-7 overflow-visible drop-shadow-[0_4px_8px_rgba(0,0,0,0.2)]"
                      />
                    )}
                    <h1 className="text-sm font-extrabold tracking-tight text-zinc-900 dark:text-white whitespace-nowrap">
                      Cover Studio
                    </h1>
                    <span className="text-zinc-400 dark:text-zinc-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono font-semibold text-amber-700 dark:text-yellow-400 tabular-nums whitespace-nowrap">
                      {studioSection === 'library'
                        ? `Library (${savedDocs.length})`
                        : `Step ${currentDisplayStep}/${totalStudioSteps}`}
                    </span>
                  </div>

                  {/* Center: Simplified Editor / Library Switch */}
                  <div
                    role="tablist"
                    aria-label="Cover Studio workspace sections"
                    className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100/95 dark:bg-zinc-950/95 border border-slate-200/95 dark:border-zinc-700/85"
                  >
                    {[
                      { id: 'editor' as StudioSection, label: 'Editor', icon: Layout },
                      {
                        id: 'library' as StudioSection,
                        label: savedDocs.length > 0 ? `Library (${savedDocs.length})` : 'Library',
                        icon: FolderOpen,
                      },
                    ].map((tab) => {
                      const Icon = tab.icon;
                      const isActive = studioSection === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          aria-selected={isActive}
                          type="button"
                          onClick={() => selectStudioSection(tab.id, true)}
                          className={`relative px-2.5 sm:px-3 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            isActive
                              ? 'text-[var(--pl-cta-text)] border-[var(--pl-cta-border)]'
                              : 'text-slate-700 dark:text-zinc-300 border-transparent hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="studioSectionPill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-[7px] bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] shadow-xs"
                            />
                          )}
                          <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right: Compact Guide Icon + QR / Clean Cover Switch */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {studioSection === 'editor' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentStep(1);
                          setTimeout(() => setIsTutorialOpen(true), 80);
                        }}
                        title="Step Guide"
                        aria-label="Open Step Guide"
                        className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-100/90 dark:bg-zinc-900 text-amber-700 dark:text-yellow-400 hover:border-[var(--pl-accent)] transition-colors cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <div
                      data-tour-target="studio-mode-toggle"
                      role="group"
                      aria-label="Cover output mode"
                      className={`relative grid grid-cols-2 p-0.5 rounded-xl border bg-zinc-100/95 dark:bg-zinc-950 transition-shadow duration-300 shrink-0 ${
                        neonGlowMode === 'full'
                          ? includeQr
                            ? 'border-[var(--pl-accent)]/75 dark:border-yellow-400/75 shadow-[0_0_16px_-4px_rgba(var(--pl-accent-rgb),0.35)]'
                            : 'border-sky-600/70 dark:border-cyan-400/75 shadow-[0_0_16px_-4px_rgba(var(--pl-glow-rgb),0.35)]'
                          : 'border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleQrMode(true)}
                        aria-pressed={includeQr}
                        className={`relative z-10 px-2 py-1 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          includeQr ? 'text-[var(--pl-cta-text)]' : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                        }`}
                      >
                        {includeQr && (
                          <motion.span
                            layoutId="studioQrNeonThumb"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))]"
                          />
                        )}
                        <QrCode className="w-3 h-3 relative z-10 shrink-0 stroke-[2.25]" />
                        <span className="relative z-10 text-[11px] font-extrabold">QR Cover</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleQrMode(false)}
                        aria-pressed={!includeQr}
                        className={`relative z-10 px-2 py-1 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          !includeQr ? 'text-[var(--pl-cta-text)]' : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                        }`}
                      >
                        {!includeQr && (
                          <motion.span
                            layoutId="studioQrNeonThumb"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] dark:bg-cyan-400 dark:bg-none"
                          />
                        )}
                        <ShieldCheck className="w-3 h-3 relative z-10 shrink-0 stroke-[2.25]" />
                        <span className="relative z-10 text-[11px] font-extrabold">Clean</span>
                      </button>
                    </div>
                  </div>
                </div>
              </LiquidCrystalCard>

              {/* Mobile Collapsible Preview Toggle (< md) */}
              {studioSection === 'editor' && (
                <div className="md:hidden flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setMobilePreviewOpen((p) => !p)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-blue-700 dark:text-yellow-400" />
                    <span>{mobilePreviewOpen ? 'Hide Preview' : 'Show Live Preview'}</span>
                    {mobilePreviewOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  <span className="text-[11px] font-mono font-semibold text-amber-700 dark:text-yellow-400 tabular-nums">
                    {totalPages} {totalPages === 1 ? 'Pg' : 'Pgs'}
                  </span>
                </div>
              )}

              {/* 3-COLUMN WORKBENCH: LARGE FITTED LEFT PREVIEW · STREAMLINED CENTER · COMPACT COVER STEPS */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch lg:h-[calc(100vh-7.75rem)] lg:min-h-[560px]">
                {/* 1. ENLARGED FITTED COVER PREVIEW (Always pinned left on md+; collapsible on mobile) */}
                <div
                  data-tour-target="studio-preview"
                  className={`${
                    mobilePreviewOpen ? 'block h-[500px]' : 'hidden md:block'
                  } md:col-span-6 lg:col-span-5 md:h-[calc(100vh-8.75rem)] lg:h-full min-h-0 min-w-0`}
                >
                  <div className="h-full min-h-0 flex flex-col p-2 bg-[var(--pl-surface)] rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
                    <CoverPreview
                      coverData={coverData}
                      currentDoc={currentDoc}
                      driveLink={includeQr ? uploadResult?.webViewLink || null : null}
                      qrDataUrl={includeQr ? qrDataUrl : null}
                      onPrint={handlePrint}
                      onFullPreview={handlePreviewMergedPdf}
                      isPreparingFullPreview={isPreparingPreview}
                      isDriveUploaded={includeQr && !!uploadResult}
                      onUpdateCoverData={setCoverData}
                      isPro={isPro}
                      onRequestUpgrade={openProUpgradeModal}
                    />
                  </div>
                </div>

                {/* 2. CENTER WORKSPACE */}
                <div className="md:col-span-6 lg:col-span-5 lg:h-full flex flex-col min-h-0 min-w-0 overflow-hidden">
                  <AnimatePresence mode="wait" custom={studioSlideDir}>
                    <motion.div
                      key={studioSection}
                      custom={studioSlideDir}
                      initial={{ opacity: 0, x: studioSlideDir * 24 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: studioSlideDir * -16 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="flex-1 flex flex-col min-h-0 min-w-0"
                    >
                      {studioSection === 'library' ? (
                        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5">
                          <HistoryDashboard
                            documents={savedDocs}
                            onSelectDocument={handleSelectFromLibrary}
                            onRefresh={refreshDocuments}
                            onOpenEmailShare={(doc) => {
                              setEmailShareTarget({
                                title: doc.title,
                                link: doc.driveLink,
                              });
                              setIsEmailModalOpen(true);
                            }}
                            onPreviewDoc={(doc) =>
                              setPreviewTarget({
                                title: doc.title || doc.fileName,
                                fileName: doc.fileName,
                                driveUrl: doc.driveLink,
                                subtitle: 'Google Drive Document Preview',
                              })
                            }
                          />
                        </div>
                      ) : (
                        <LiquidCrystalCard
                          accentGlow="yellow"
                          className="flex-1 flex flex-col min-h-0 md:h-[calc(100vh-8.75rem)] lg:h-full rounded-2xl overflow-hidden"
                        >
                      {/* Compact Step Bar (< lg shows full step pills; lg+ shows minimal header since Cover Steps sidebar sits beside it) */}
                      {(hasDraftEdits || true) && (
                        <div
                          className={`shrink-0 px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/80 space-y-1.5 ${
                            !lastAutoSavedAt && !hasDraftEdits ? 'lg:hidden' : ''
                          }`}
                        >
                          <div className={`lg:hidden grid gap-1 ${STEPS_NAV.length === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}>
                            {STEPS_NAV.map((step) => {
                              const isActive = currentStep === step.num;
                              const isCompleted =
                                currentStep > step.num ||
                                (step.num === 1 && !!currentDoc) ||
                                (step.num === 4 && !!uploadResult);
                              const canOpen = step.num === 1 || !!currentDoc || isCompleted;

                              return (
                                <button
                                  key={step.num}
                                  type="button"
                                  disabled={!canOpen}
                                  onClick={() => setCurrentStep(step.num)}
                                  aria-current={isActive ? 'step' : undefined}
                                  className={`flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg border text-[11px] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                                    isActive
                                      ? 'border-[var(--pl-cta-border)] bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] font-bold shadow-xs'
                                      : isCompleted
                                      ? 'border-zinc-300 dark:border-zinc-700 bg-[var(--pl-surface)] text-zinc-900 dark:text-yellow-300 font-semibold'
                                      : 'border-zinc-200 dark:border-zinc-800/80 bg-zinc-50 dark:bg-zinc-950 text-zinc-400 dark:text-zinc-500 opacity-60'
                                  }`}
                                >
                                  <span className="tabular-nums font-bold">
                                    {isCompleted && !isActive ? '✓' : step.displayNum}
                                  </span>
                                  <span className="hidden sm:inline truncate">{step.short}</span>
                                </button>
                              );
                            })}
                          </div>

                          {(lastAutoSavedAt || hasDraftEdits) && (
                            <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
                              <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                                <Save className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="tabular-nums">
                                  Draft saved
                                  {lastAutoSavedAt
                                    ? ` · ${new Date(lastAutoSavedAt).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}`
                                    : ''}
                                </span>
                              </span>
                              {hasDraftEdits && (
                                <button
                                  type="button"
                                  onClick={handleDiscardCoverDraft}
                                  className="font-semibold text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 underline underline-offset-2 cursor-pointer"
                                >
                                  Reset
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Scrollable Step Canvas */}
                      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-3.5">
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={`studio-step-${currentStep}`}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                            className="space-y-3"
                          >
                            {currentStep === 1 && (
                              <div data-tour-target="studio-upload">
                                <DocumentUploader
                                  currentDoc={currentDoc}
                                  onDocumentParsed={handleDocumentParsed}
                                  isLoading={isLoadingDoc}
                                  setIsLoading={setIsLoadingDoc}
                                  onPreviewDoc={
                                    currentDoc
                                      ? () =>
                                          setPreviewTarget({
                                            title: currentDoc.name,
                                            fileName: currentDoc.name,
                                            blob: currentDoc.file,
                                            subtitle: `${currentDoc.pageCount || 1} page(s) · Source Upload`,
                                          })
                                      : undefined
                                  }
                                />
                              </div>
                            )}

                            {currentStep === 2 && (
                              <div className="space-y-3">
                                {/* Clean Sub-Tab Switcher so Step 2 Never Requires Giant Scrolling */}
                                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                                  <button
                                    type="button"
                                    onClick={() => setStep2Tab('themes')}
                                    className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                      step2Tab === 'themes'
                                        ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] shadow-xs'
                                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                                    }`}
                                  >
                                    <Layout className="w-3.5 h-3.5" />
                                    <span>Cover Themes ({COVER_THEMES.length})</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setStep2Tab('ai-art')}
                                    className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                      step2Tab === 'ai-art'
                                        ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] shadow-xs'
                                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                                    }`}
                                  >
                                    <Sparkles className="w-3.5 h-3.5" />
                                    <span>AI Art Backgrounds</span>
                                  </button>
                                </div>

                                {step2Tab === 'themes' ? (
                                  <ThemeSelector
                                    selectedThemeId={coverData.themeId}
                                    onSelectTheme={handleSelectTheme}
                                    onPreviewCover={handlePreviewMergedPdf}
                                    isPreparingPreview={isPreparingPreview}
                                  />
                                ) : (
                                  <CoverSuggestionsCard
                                    currentDoc={currentDoc}
                                    coverData={coverData}
                                    suggestions={coverSuggestions}
                                    setSuggestions={setCoverSuggestions}
                                    suggestionCount={suggestionCount}
                                    setSuggestionCount={setSuggestionCount}
                                    engine={suggestionEngine}
                                    setEngine={setSuggestionEngine}
                                    isLoading={isGeneratingSuggestions}
                                    errorMsg={suggestionsError}
                                    detectedTopic={detectedSuggestionTopic}
                                    onGenerate={(opts) => handleGenerateCoverSuggestions(opts)}
                                    onApplySuggestion={handleApplyCoverSuggestion}
                                    onClearBackground={handleClearCoverBackground}
                                    onChangeOpacity={(opacity) =>
                                      setCoverData((prev) => ({ ...prev, backgroundImageOpacity: opacity }))
                                    }
                                    onPreviewCover={handlePreviewMergedPdf}
                                    isPreparingPreview={isPreparingPreview}
                                  />
                                )}
                              </div>
                            )}

                            {currentStep === 3 && (
                              <div className="space-y-3">
                                {analyzeStatusNote && (
                                  <div
                                    role="status"
                                    className="px-3.5 py-2.5 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2"
                                  >
                                    <span>{analyzeStatusNote}</span>
                                    {analyzeUsedFallback && currentDoc && !isAnalyzingDoc && (
                                      <button
                                        type="button"
                                        onClick={() => void analyzeAndApplyDocToCover(currentDoc, true)}
                                        className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                                      >
                                        Retry AI analysis
                                      </button>
                                    )}
                                  </div>
                                )}
                                <ColorCarousel
                                  coverData={coverData}
                                  onChange={setCoverData}
                                  brandKits={brandKits}
                                  onSaveBrandKit={handleSaveBrandKit}
                                  onApplyBrandKit={handleApplyBrandKit}
                                  onDeleteBrandKit={handleDeleteBrandKit}
                                  stampPresets={stampPresets}
                                  onSaveStampPreset={handleSaveStampPreset}
                                  onDeleteStampPreset={handleDeleteStampPreset}
                                  userEmail={user?.email || ''}
                                  savedSignatureUrl={userProfile?.signatureUrl}
                                  savedProfileName={userProfile?.fullName || user?.displayName || undefined}
                                  onOpenProfile={() => setIsProfileOpen(true)}
                                  hasUploadedDoc={!!currentDoc}
                                  isAnalyzingDoc={isAnalyzingDoc}
                                  onAutoAnalyzeFromFile={() =>
                                    currentDoc && void analyzeAndApplyDocToCover(currentDoc, true)
                                  }
                                  onPreviewCover={handlePreviewMergedPdf}
                                  isPreparingPreview={isPreparingPreview}
                                />
                              </div>
                            )}

                            {currentStep === 4 && includeQr && (
                              <DriveSyncPanel
                                uploadResult={uploadResult}
                                isUploading={isUploading}
                                uploadProgress={uploadProgress}
                                uploadError={uploadError}
                                onUploadClick={handleUploadToDrive}
                                canUpload={!!currentDoc && !isUploading}
                                needsAuth={!token}
                                onLoginClick={() => {
                                  setAuthGateAction(
                                    forceConsent
                                      ? 'Reconnect Google Drive (Allow Drive File Permission)'
                                      : 'Connect Google Drive to Upload Document'
                                  );
                                  setIsAuthGateOpen(true);
                                }}
                                onManualLinkSubmit={handleManualLinkSubmit}
                                onDownloadMergedPdf={handleDirectDownloadMergedPdf}
                                isDownloadingMerged={isDownloading}
                                totalPages={totalPages}
                                uploadMode={uploadMode}
                                onUploadModeChange={setUploadMode}
                                tokenExpiry={tokenExpiry}
                                qrDataUrl={qrDataUrl}
                                onPreviewCover={handlePreviewMergedPdf}
                                isPreparingPreview={isPreparingPreview}
                                isPro={isPro}
                                onRequestUpgrade={openProUpgradeModal}
                                currentFileName={currentDoc?.name}
                                coverTitle={coverData.title}
                                documentTextExcerpt={coverData.summary}
                                onApplySmartDriveMeta={(meta) => {
                                  if (meta.fileName) {
                                    setCurrentDoc((prev) =>
                                      prev ? { ...prev, name: `${meta.fileName}.pdf` } : prev
                                    );
                                  }
                                }}
                              />
                            )}

                            {currentStep === 5 && (
                              <div className="bg-[var(--pl-surface)] rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3.5 shadow-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                                    Export PDF
                                  </h3>
                                  <span className="text-[11px] font-mono font-semibold text-amber-700 dark:text-yellow-400 tabular-nums">
                                    {totalPages} {totalPages === 1 ? 'Page' : 'Pages'}
                                  </span>
                                </div>

                                {downloadSuccessMsg && (
                                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/40 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                                    <span>{downloadSuccessMsg}</span>
                                  </div>
                                )}

                                {downloadErrorMsg && (
                                  <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/40 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                    <span>{downloadErrorMsg}</span>
                                  </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <TypewriterButton
                                    alwaysExpanded
                                    onClick={handleDirectDownloadMergedPdf}
                                    disabled={isDownloading}
                                    loading={isDownloading}
                                    variant="primary"
                                    size="lg"
                                    className="w-full"
                                    icon={<Download className="w-5 h-5 stroke-[2.5]" />}
                                    text={`Download PDF (${totalPages} Pages)`}
                                  />

                                  <TypewriterButton
                                    alwaysExpanded
                                    onClick={handlePreviewMergedPdf}
                                    disabled={isPreparingPreview || (includeQr && !qrDataUrl)}
                                    loading={isPreparingPreview}
                                    variant="dark"
                                    size="lg"
                                    className="w-full"
                                    icon={<Eye className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />}
                                    text={`Preview All ${totalPages} Pages`}
                                  />
                                </div>

                                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                  <TypewriterButton
                                    lingerMs={6500}
                                    onClick={handlePrint}
                                    variant="dark"
                                    icon={<Printer className="w-4 h-4 text-amber-700 dark:text-yellow-400" />}
                                    text="Print Packet"
                                  />

                                  {includeQr && (
                                    <TypewriterButton
                                      lingerMs={6500}
                                      onClick={() => {
                                        setEmailShareTarget({
                                          title: coverData.title || currentDoc?.name || 'Document',
                                          link: uploadResult?.webViewLink || 'https://drive.google.com',
                                          qrUrl: qrDataUrl || undefined,
                                        });
                                        setIsEmailModalOpen(true);
                                      }}
                                      variant="dark"
                                      icon={<Mail className="w-4 h-4 text-amber-700 dark:text-yellow-400" />}
                                      text="Share Email"
                                    />
                                  )}

                                  <TypewriterButton
                                    lingerMs={6500}
                                    onClick={() => setIsExportModalOpen(true)}
                                    variant="dark"
                                    icon={<Layers className="w-4 h-4 text-amber-700 dark:text-yellow-400" />}
                                    text="More Formats"
                                  />
                                </div>
                              </div>
                            )}
                          </motion.div>
                        </AnimatePresence>
                      </div>

                      {/* CONSTANT FIXED-POSITION BACK / NEXT FOOTER BAR ON DESKTOP (Exact same vertical coordinate across all steps) */}
                      {(footer.back || footer.next) && (
                        <div className="hidden md:flex shrink-0 items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-950/90 px-4 py-3">
                          {footer.back ? (
                            <LiquidCrystalButton
                              variant="neutral"
                              onClick={footer.back.onClick}
                              disabled={footer.back.disabled}
                              className="px-3.5 py-2 rounded-xl text-xs whitespace-nowrap"
                            >
                              {footer.back.icon}
                              <span>{footer.back.text}</span>
                            </LiquidCrystalButton>
                          ) : (
                            <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              {currentDoc ? 'File loaded — click Next to continue' : 'Pick a file to unlock next steps'}
                            </span>
                          )}

                          {footer.next && (
                            <LiquidCrystalButton
                              variant={footer.next.variant === 'primary' ? 'primary' : 'secondary'}
                              onClick={footer.next.onClick}
                              disabled={footer.next.disabled}
                              className="px-4 py-2 rounded-xl text-xs whitespace-nowrap"
                            >
                              <span>{footer.next.text}</span>
                              {footer.next.icon}
                            </LiquidCrystalButton>
                          )}
                        </div>
                      )}
                    </LiquidCrystalCard>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* 3. COMPACT RIGHT SIDEBAR: COVER STEPS */}
                <aside
                  data-tour-target="studio-sidebar"
                  aria-label="Cover Studio steps"
                  className="hidden lg:flex lg:col-span-2 lg:h-full lg:flex-col overflow-y-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-[var(--pl-surface)]/95 backdrop-blur-md p-2.5 space-y-2.5 min-w-0"
                >
                  {/* Compact Cover Steps */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
                        Cover Steps
                      </span>
                      <span className="text-[11px] font-mono font-bold text-amber-700 dark:text-yellow-400 tabular-nums">
                        {currentDisplayStep}/{totalStudioSteps}
                      </span>
                    </div>

                    <nav className="space-y-1" aria-label="Cover Studio steps">
                      {STEPS_NAV.map((step) => {
                        const Icon = step.icon;
                        const isActive = studioSection === 'editor' && currentStep === step.num;
                        const isCompleted =
                          currentStep > step.num ||
                          (step.num === 1 && !!currentDoc) ||
                          (step.num === 4 && !!uploadResult);
                        const canOpen = step.num === 1 || !!currentDoc || isCompleted;

                        return (
                          <button
                            key={step.num}
                            type="button"
                            disabled={!canOpen}
                            onClick={() => {
                              selectStudioSection('editor');
                              setCurrentStep(step.num);
                            }}
                            aria-current={isActive ? 'step' : undefined}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                              isActive
                                ? 'border-[var(--pl-cta-border)] bg-[var(--pl-accent)]/16 text-zinc-950 dark:text-yellow-200 font-bold'
                                : isCompleted
                                ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 text-zinc-900 dark:text-zinc-100 hover:border-[var(--pl-accent)]/60'
                                : 'border-zinc-200/80 dark:border-zinc-800/60 bg-zinc-50/50 dark:bg-zinc-950/50 text-zinc-400 dark:text-zinc-500 opacity-65'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-mono font-bold shrink-0 ${
                                isActive
                                  ? 'bg-[var(--pl-cta-via)] text-[var(--pl-cta-text)]'
                                  : isCompleted
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              {isCompleted && !isActive ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <Icon className="w-3 h-3" />
                              )}
                            </span>

                            <span className="text-xs font-semibold truncate">
                              {step.displayNum}. {step.label}
                            </span>
                          </button>
                        );
                      })}
                    </nav>
                  </div>

                  {/* Compact Summary */}
                  <div
                    data-tour-target="studio-sidebar-download"
                    className="p-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1 mt-auto text-[11px]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 dark:text-zinc-400">Pages</span>
                      <span className="font-mono font-bold text-zinc-900 dark:text-white tabular-nums">
                        {totalPages} · {coverData.paperSize.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 dark:text-zinc-400">Mode</span>
                      <span
                        className={`font-semibold ${
                          !includeQr
                            ? 'text-cyan-700 dark:text-cyan-400'
                            : uploadResult
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {!includeQr ? 'Clean Cover' : uploadResult ? 'Drive Linked' : 'QR Pending'}
                      </span>
                    </div>
                  </div>
                </aside>
              </div>

              {/* Mobile Constant Fixed-Bottom Next / Back Bar (< md, compact 56px height <= 10% mobile viewport) */}
              {studioSection === 'editor' && (footer.back || footer.next) && (
                <div className="no-print md:hidden fixed inset-x-0 bottom-0 z-30 h-14 px-3 bg-[var(--pl-surface)]/95 backdrop-blur-xl border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 shadow-[0_-8px_24px_-8px_rgba(0,0,0,0.18)]">
                  {footer.back ? (
                    <LiquidCrystalButton
                      variant="neutral"
                      onClick={footer.back.onClick}
                      disabled={footer.back.disabled}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs whitespace-nowrap"
                    >
                      {footer.back.icon}
                      <span>Back</span>
                    </LiquidCrystalButton>
                  ) : (
                    <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 truncate">
                      {currentDoc ? `Step 1/${totalStudioSteps} ready` : 'Pick a file first'}
                    </span>
                  )}

                  {footer.next && (
                    <LiquidCrystalButton
                      variant={footer.next.variant === 'primary' ? 'primary' : 'secondary'}
                      onClick={footer.next.onClick}
                      disabled={footer.next.disabled}
                      className="min-h-[40px] px-4 py-1.5 rounded-xl text-xs whitespace-nowrap ml-auto"
                    >
                      <span>{footer.next.text}</span>
                      {footer.next.icon}
                    </LiquidCrystalButton>
                  )}
                </div>
              )}
            </div>
          )}
          </Suspense>
        </main>
      )}

      <Suspense fallback={null}>

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        currentDoc={currentDoc}
        coverData={coverData}
        qrDataUrl={qrDataUrl}
        driveLink={uploadResult?.webViewLink || null}
        onPrint={handlePrint}
      />

      <EmailShareModal
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        user={user}
        documentTitle={emailShareTarget?.title || coverData.title || currentDoc?.name || 'Document'}
        driveLink={emailShareTarget?.link || uploadResult?.webViewLink || null}
        qrDataUrl={emailShareTarget?.qrUrl || qrDataUrl}
        onEmailSentSuccess={() => {
          refreshDocuments();
        }}
      />

      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={user}
        hasDriveAccess={!!token}
        isLoggingIn={isLoggingIn}
        onLogin={handleLogin}
        onConnectDrive={handleConnectDrive}
        onLogout={handleLogout}
        profile={userProfile}
        isLoading={isLoadingProfile}
        onSaveProfile={handleSaveUserProfile}
        onApplyToCoverStudio={handleApplyProfileToCoverStudio}
        brandKits={brandKits}
        onApplyBrandKit={(kit) => {
          handleApplyBrandKit(kit);
          selectStudioSection('editor');
          navigateView('studio');
          setCurrentStep(3);
        }}
        onDeleteBrandKit={handleDeleteBrandKit}
        letterheadPresets={letterheadPresets}
        onOpenLetterheadPreset={handleOpenLetterheadPresetFromProfile}
        onDeleteLetterheadPreset={handleDeleteLetterheadPresetFromProfile}
        stampPresets={stampPresets}
        onApplyStampPreset={handleApplyStampPresetToCover}
        onDeleteStampPreset={handleDeleteStampPreset}
      />

      {activeView !== 'ai' && (
        <PaperLinkChatbot
          activeView={activeView}
          onNavigateView={navigateView}
          onOpenPdfTool={openPdfTool}
          onOpenImageTool={openImageTool}
          onOpenDocInCoverStudio={handleReceivePdfFromTools}
          onUseImageAsCoverLogo={(dataUrl) => {
            setCoverData((prev) => ({ ...prev, logoUrl: dataUrl }));
            selectStudioSection('editor');
            navigateView('studio');
            setCurrentStep(3);
          }}
          onPreviewDocument={setPreviewTarget}
          neonGlowMode={neonGlowMode}
          defaultSpeedMode={aiDefaultSpeed}
          onSpeedModeChange={setAiDefaultSpeed}
          isMinimized={isChatbotMinimized}
          onMinimizeChange={setIsChatbotMinimized}
          soundEnabled={aiSoundEnabled}
          onSoundEnabledChange={setAiSoundEnabled}
          showMiniRobot={showMiniRobot}
          onOpenFeedback={() => {
            setSettingsInitialTab('feedback');
            setIsSettingsOpen(true);
          }}
          isPro={isPro}
          onRequestUpgrade={openProUpgradeModal}
        />
      )}

      {BILLING_ENABLED && (
        <ProUpgradeModal
          isOpen={proModalState.open}
          onClose={() => setProModalState({ open: false })}
          onViewPricing={() => navigateView('pricing')}
          reasonTitle={proModalState.title}
          reasonDescription={proModalState.description}
          userEmail={user?.email}
          userId={user?.uid}
          theme={resolvedThemeMode === 'dark' ? 'dark' : 'light'}
          onCheckoutCompleted={refreshSubscription}
        />
      )}
      </Suspense>

      <ConsentBanner
        isOpen={isConsentBannerOpen && !isWelcomeModalOpen && !isWelcomePreviewOpen}
        currentChoice={consentChoice}
        onAccept={() => handleSaveConsent('accepted')}
        onDecline={() => handleSaveConsent('declined')}
        onOpenPrivacy={() => navigateView('privacy')}
      />

      <WelcomeCornerPrompt
        isOpen={
          isCornerPromptOpen &&
          isIntroLoaderDone &&
          activeView === 'home' &&
          !isNotFound &&
          !isWelcomeModalOpen &&
          !isWelcomePreviewOpen
        }
        config={welcomeCardConfig}
        onStartSetup={() => {
          setIsCornerPromptOpen(false);
          setIsWelcomeModalOpen(true);
        }}
        onDismiss={() => setIsCornerPromptOpen(false)}
      />

      <FirstVisitWelcomeModal
        isOpen={isWelcomeModalOpen || isWelcomePreviewOpen}
        isPreview={isWelcomePreviewOpen}
        config={isWelcomePreviewOpen ? welcomePreviewConfig : welcomeCardConfig}
        onExploreMarketing={() => {
          setIsCornerPromptOpen(false);
          setIsWelcomeModalOpen(false);
          setIsWelcomePreviewOpen(false);
          navigateView('marketing');
        }}
        onContinueToDocuments={() => {
          setIsCornerPromptOpen(false);
          setIsWelcomeModalOpen(false);
          setIsWelcomePreviewOpen(false);
        }}
        onDismiss={() => {
          setIsCornerPromptOpen(false);
          setIsWelcomeModalOpen(false);
          setIsWelcomePreviewOpen(false);
        }}
      />

      <GlobalCommandPalette
        themeMode={themeMode}
        onChangeThemeMode={setThemeMode}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenSettings={() => {
          setSettingsInitialTab('preferences');
          setIsSettingsOpen(true);
        }}
        onOpenAiWorkspace={() => navigateView('ai')}
        onSelectTool={(item: SearchableToolItem) => {
          if (item.target.kind === 'pdf') {
            openPdfTool(item.target.tool);
          } else if (item.target.kind === 'image') {
            openImageTool(item.target.tool);
          } else {
            navigateView(item.target.view);
          }
        }}
      />
      </div>
    </MotionConfig>
  );
}
