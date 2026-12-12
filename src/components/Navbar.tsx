import React, { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Menu,
  X,
  Settings,
  Bot,
  BookOpen,
  Search,
  User as UserIcon,
  ChevronDown,
  ArrowRight,
  FileType2,
  FileText,
  Layers,
  Minimize2,
  Scissors,
  Image as ImageIcon,
  RotateCw,
  PenTool,
  Lock,
  FileImage,
  Presentation,
  FileSpreadsheet,
  Table2,
  ImagePlus,
  Droplets,
  Stamp,
  ScanLine,
  Building2,
  Briefcase,
  Edit3,
  Eraser,
  Maximize2,
  RefreshCw,
  Crop,
  Sliders,
  EyeOff,
  LayoutGrid,
  Images,
  Wand2,
  Film,
  Award,
  Linkedin,
  FileCheck2,
  FolderGit2,
  Globe2,
  Sparkles,
  UserSquare2,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { PWAInstallButton } from './PWAInstallButton';
import { MiniAiRobot, RobotExpression, RobotPromptItem } from './MiniAiRobot';
import { PaperLinkLogo } from './PaperLinkLogo';
import { SearchableToolItem, TopToolSearch, openGlobalCommandPalette } from './TopToolSearch';
import type { PdfToolTab } from './PdfToolsPanel';
import type { ImageToolTab } from './ImageToolsPanel';
import { BILLING_ENABLED } from '../services/subscriptionService';
import { FEEDBACK_ADMIN_EMAIL } from '../firebase';

export type AppView = 'home' | 'studio' | 'tools' | 'image-tools' | 'pricing' | 'checkout' | 'welcome' | 'privacy' | 'terms' | 'refund' | 'extensionpolicy' | 'ai' | 'review' | 'marketing' | 'dev';

interface NavbarProps {
  user: User | null;
  hasDriveAccess: boolean;
  activeView: AppView;
  onNavigate: (view: AppView | 'batch' | 'library') => void;
  onSelectPdfTool?: (tool: PdfToolTab) => void;
  onSelectImageTool?: (tool: ImageToolTab) => void;
  onLogin: () => void;
  onLogout?: () => void;
  onOpenSettings: () => void;
  onOpenProfile?: () => void;
  hasSavedProfileData?: boolean;
  profileAvatarUrl?: string;
  isLoggingIn: boolean;
  isChatbotMinimized?: boolean;
  onRestoreChatbot?: () => void;
  showMiniRobot?: boolean;
  onOpenFeedback?: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'studio', label: 'Cover Studio' },
  { id: 'tools', label: 'PDF & Office' },
  { id: 'image-tools', label: 'Image & Video Tools' },
  ...(BILLING_ENABLED ? [{ id: 'pricing' as const, label: 'Pricing' }] : []),
];

interface NavToolCategory<T extends string> {
  category: string;
  items: {
    id: T;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const PDF_NAV_CATEGORIES: NavToolCategory<PdfToolTab>[] = [
  {
    category: 'Edit, Sign & Branding',
    items: [
      { id: 'pdf-edit', label: 'PDF Editor', icon: Edit3 },
      { id: 'pdf-letterhead', label: 'Company Letterhead', icon: Building2 },
      { id: 'pdf-invoice', label: 'Invoice & Receipt', icon: Receipt },
      { id: 'pdf-cv', label: 'CV Designer (20 Templates)', icon: Briefcase },
      { id: 'pdf-certificate', label: BILLING_ENABLED ? 'Certificates (20 · Pro)' : 'Certificates (20)', icon: Award },
      { id: 'pdf-sign', label: 'Sign & Stamp', icon: PenTool },
      { id: 'pdf-add-images', label: 'Add Pictures', icon: ImagePlus },
    ],
  },
  {
    category: BILLING_ENABLED ? 'AI Pro Power Suite' : 'AI Document Suite',
    items: [
      { id: 'ai-linkedin', label: 'LinkedIn Profile Analyzer', icon: Linkedin },
      { id: 'ai-humanizer', label: 'Humanizer & Plagiarism', icon: FileCheck2 },
      { id: 'ai-grammar', label: 'AI Grammar Checker', icon: Sparkles },
      { id: 'ai-assignments', label: 'Bulk Assignments AI-OCR', icon: FolderGit2 },
      { id: 'ai-summarize', label: 'Summarizer & Copywriter', icon: FileText },
      { id: 'ai-translate', label: 'Document Translator', icon: Globe2 },
    ],
  },
  {
    category: 'Organize & Security',
    items: [
      { id: 'pdf-merge', label: 'PDF Merge', icon: Layers },
      { id: 'pdf-split', label: 'Split / Extract', icon: Scissors },
      { id: 'pdf-organize', label: 'Rotate & Delete', icon: RotateCw },
      { id: 'pdf-compress', label: 'Compress PDF', icon: Minimize2 },
      { id: 'pdf-protect', label: 'Protect PDF', icon: Lock },
    ],
  },
  {
    category: 'Scan & Watermark',
    items: [
      { id: 'pdf-scan-crop', label: 'Crop & Auto-Scan', icon: ScanLine },
      { id: 'pdf-watermark-remove', label: 'Watermark Remover', icon: Droplets },
      { id: 'pdf-watermark-add', label: 'Watermark & Page #', icon: Stamp },
    ],
  },
  {
    category: 'Office & Image Convert',
    items: [
      { id: 'pdf-to-word', label: 'PDF to Word', icon: FileType2 },
      { id: 'word-to-pdf', label: 'Word to PDF', icon: FileText },
      { id: 'pdf-to-excel', label: 'PDF to Excel', icon: Table2 },
      { id: 'excel-to-pdf', label: 'Excel to PDF', icon: FileSpreadsheet },
      { id: 'excel-to-image', label: 'Excel to Image', icon: ImageIcon },
      { id: 'pdf-to-ppt', label: 'PDF to PPT', icon: Presentation },
      { id: 'ppt-to-pdf', label: 'PPT to PDF', icon: Presentation },
      { id: 'ppt-to-image', label: 'PPT to Image', icon: ImageIcon },
      { id: 'pdf-to-image', label: 'PDF to Image', icon: FileImage },
      { id: 'image-to-pdf', label: 'Images to PDF', icon: ImageIcon },
    ],
  },
];

const IMAGE_NAV_CATEGORIES: NavToolCategory<ImageToolTab>[] = [
  {
    category: 'Video Studio',
    items: [
      { id: 'video-watermark', label: 'Video Watermark', icon: Stamp },
      { id: 'video-enhance', label: 'Video HD Enhancer', icon: Film },
      { id: 'video-trim', label: 'Trim, Crop & Speed', icon: Scissors },
      { id: 'video-compress', label: 'Video Compress', icon: Minimize2 },
    ],
  },
  {
    category: 'AI Cutouts & Cleanup',
    items: [
      { id: 'passport-photo', label: 'Passport Photo Maker', icon: UserSquare2 },
      { id: 'bg-remove', label: 'BG Remover', icon: Eraser },
      { id: 'bulk-bg-remove', label: 'Bulk BG Remover', icon: Layers },
      { id: 'quality-enhance', label: 'Quality Enhancer', icon: Wand2 },
      { id: 'watermark-remove', label: 'Watermark Remover', icon: Droplets },
      { id: 'blur-redact', label: 'Blur & Redact', icon: EyeOff },
    ],
  },
  {
    category: 'Batch, Grids & PDF',
    items: [
      { id: 'photo-batch', label: 'Photo Batch Studio', icon: Images },
      { id: 'grid-collage', label: 'Photo Grid / IDs', icon: LayoutGrid },
      { id: 'pdf-to-image', label: 'PDF to Image', icon: FileImage },
    ],
  },
  {
    category: 'Resize, Convert & Adjust',
    items: [
      { id: 'resize', label: 'Resize', icon: Maximize2 },
      { id: 'convert', label: 'Convert Format', icon: RefreshCw },
      { id: 'crop', label: 'Crop & Rotate', icon: Crop },
      { id: 'compress', label: 'Compress', icon: Minimize2 },
      { id: 'filters', label: 'Filters & Palette', icon: Sliders },
    ],
  },
];

type RobotPoseKind =
  | 'beside-ai'
  | 'walk-to-nav'
  | 'peek-nav-left'
  | 'gap-dance'
  | 'point-google'
  | 'peek-nav-right'
  | 'spiderman-tools'
  | 'walk-home'
  | 'hop-home';

interface RobotStage {
  kind: RobotPoseKind;
  anchor: 'ai' | 'logo' | 'home' | 'studio' | 'tools' | 'image-tools' | 'google' | 'nav-dock' | 'search';
  zIndex: number;
  duckBehind: boolean;
  expression: RobotExpression;
  facing?: 'right' | 'left';
  leanDeg?: number;
  ropeLength?: number;
  popupPlacement?: 'below-left' | 'below-right' | 'below-center';
  durationMs: number;
}

const ROAM_STAGES: RobotStage[] = [
  // 0: Wave warmly right beside PaperLink AI pill (or Brand logo)
  {
    kind: 'beside-ai',
    anchor: 'ai',
    zIndex: 18,
    duckBehind: false,
    expression: 'wave',
    facing: 'right',
    popupPlacement: 'below-left',
    durationMs: 3600,
  },
  // 1: Brisk stride toward the main navigation rail
  {
    kind: 'walk-to-nav',
    anchor: 'nav-dock',
    zIndex: 18,
    duckBehind: false,
    expression: 'funny-walk',
    facing: 'right',
    durationMs: 1650,
  },
  // 2: Curious side-peek tucked cleanly around the top-left corner of the nav pill
  {
    kind: 'peek-nav-left',
    anchor: 'nav-dock',
    zIndex: 14,
    duckBehind: true,
    expression: 'child-peek',
    facing: 'right',
    leanDeg: -14,
    popupPlacement: 'below-center',
    durationMs: 3400,
  },
  // 3: Cheerful groove dance in the open gap beside Image Tools (collision-free around search bar)
  {
    kind: 'gap-dance',
    anchor: 'image-tools',
    zIndex: 18,
    duckBehind: false,
    expression: 'dance',
    facing: 'right',
    popupPlacement: 'below-center',
    durationMs: 3600,
  },
  // 4: Point politely from safe open space toward right-side Google/Studio controls (never overlapping Settings)
  {
    kind: 'point-google',
    anchor: 'search',
    zIndex: 18,
    duckBehind: false,
    expression: 'point-right',
    facing: 'right',
    popupPlacement: 'below-center',
    durationMs: 2800,
  },
  // 5: Playful side-peek tucked cleanly behind the right edge of the nav pill
  {
    kind: 'peek-nav-right',
    anchor: 'nav-dock',
    zIndex: 14,
    duckBehind: true,
    expression: 'child-peek',
    facing: 'left',
    leanDeg: -14,
    popupPlacement: 'below-center',
    durationMs: 3200,
  },
  // 6: Spider-Man web drop anchored directly onto the bottom rim of PDF & Office
  {
    kind: 'spiderman-tools',
    anchor: 'tools',
    zIndex: 18,
    duckBehind: false,
    expression: 'spiderman-hang',
    facing: 'right',
    ropeLength: 22,
    popupPlacement: 'below-center',
    durationMs: 3400,
  },
  // 7: Brisk leftward walk returning toward Home / AI pill
  {
    kind: 'walk-home',
    anchor: 'home',
    zIndex: 18,
    duckBehind: false,
    expression: 'funny-walk',
    facing: 'left',
    durationMs: 1650,
  },
  // 8: Joyful squash-and-stretch celebration hop beside Home before restarting loop
  {
    kind: 'hop-home',
    anchor: 'ai',
    zIndex: 18,
    duckBehind: false,
    expression: 'hop',
    facing: 'right',
    popupPlacement: 'below-left',
    durationMs: 3200,
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  user,
  hasDriveAccess,
  activeView,
  onNavigate,
  onSelectPdfTool,
  onSelectImageTool,
  onLogin,
  onLogout: _onLogout,
  onOpenSettings,
  onOpenProfile,
  hasSavedProfileData = false,
  profileAvatarUrl,
  isLoggingIn,
  isChatbotMinimized = false,
  onRestoreChatbot,
  showMiniRobot = true,
  onOpenFeedback,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'tools' | 'image-tools' | null>(null);
  const [expandedMobileNav, setExpandedMobileNav] = useState<'tools' | 'image-tools' | null>(null);
  const [googleBtnHovered, setGoogleBtnHovered] = useState(false);
  const [aiPillHovered, setAiPillHovered] = useState(false);
  const [roamingHovered, setRoamingHovered] = useState(false);
  const [rightControlsHovered, setRightControlsHovered] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [engageToggle, setEngageToggle] = useState(false);
  const [robotCoords, setRobotCoords] = useState<{ x: number; y: number } | null>(null);

  const barRef = useRef<HTMLDivElement | null>(null);
  const navDockRef = useRef<HTMLElement | null>(null);
  const googleLingerTimerRef = useRef<number | null>(null);
  const googleTypeTimerRef = useRef<number | null>(null);
  const [googleTypedLabel, setGoogleTypedLabel] = useState('Sign in with Google');
  const isConnected = !!user && hasDriveAccess;

  const activateGoogleHover = useCallback(() => {
    if (googleLingerTimerRef.current) {
      window.clearTimeout(googleLingerTimerRef.current);
      googleLingerTimerRef.current = null;
    }
    setGoogleBtnHovered(true);
  }, []);

  const deactivateGoogleHover = useCallback(() => {
    if (googleLingerTimerRef.current) {
      window.clearTimeout(googleLingerTimerRef.current);
    }
    googleLingerTimerRef.current = window.setTimeout(() => {
      setGoogleBtnHovered(false);
    }, 6500);
  }, []);

  useEffect(() => {
    if (googleTypeTimerRef.current) window.clearInterval(googleTypeTimerRef.current);
    if (!googleBtnHovered || isLoggingIn || prefersReducedMotion) {
      setGoogleTypedLabel(isLoggingIn ? 'Connecting...' : 'Sign in with Google');
      return;
    }
    const target = 'Sign in with Google';
    let idx = 0;
    setGoogleTypedLabel('');
    googleTypeTimerRef.current = window.setInterval(() => {
      idx += 1;
      setGoogleTypedLabel(target.slice(0, idx));
      if (idx >= target.length && googleTypeTimerRef.current) {
        window.clearInterval(googleTypeTimerRef.current);
      }
    }, 24);
    return () => {
      if (googleTypeTimerRef.current) window.clearInterval(googleTypeTimerRef.current);
    };
  }, [googleBtnHovered, isLoggingIn, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (googleLingerTimerRef.current) window.clearTimeout(googleLingerTimerRef.current);
      if (googleTypeTimerRef.current) window.clearInterval(googleTypeTimerRef.current);
    };
  }, []);

  // Dismiss compact tool dropdown on outside click or Escape key
  useEffect(() => {
    if (!openDropdown) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (navDockRef.current && !navDockRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdown]);

  const handleNavClick = (view: AppView | 'batch' | 'library') => {
    onNavigate(view);
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    setExpandedMobileNav(null);
  };

  const handleSelectPdfMenuTool = (tool: PdfToolTab) => {
    if (onSelectPdfTool) onSelectPdfTool(tool);
    else onNavigate('tools');
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    setExpandedMobileNav(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectImageMenuTool = (tool: ImageToolTab) => {
    if (onSelectImageTool) onSelectImageTool(tool);
    else onNavigate('image-tools');
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    setExpandedMobileNav(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSearchTool = (item: SearchableToolItem) => {
    if (item.target.kind === 'pdf') {
      if (onSelectPdfTool) onSelectPdfTool(item.target.tool);
      else onNavigate('tools');
    } else if (item.target.kind === 'image') {
      if (onSelectImageTool) onSelectImageTool(item.target.tool);
      else onNavigate('image-tools');
    } else {
      onNavigate(item.target.view);
    }
    setOpenDropdown(null);
    setMobileMenuOpen(false);
  };

  // Measure exact button/rail landmarks inside barRef so the robot aligns cleanly without clipping
  const measureAnchorPosition = useCallback(
    (stage: RobotStage) => {
      const container = barRef.current;
      if (!container) return;
      const barRect = container.getBoundingClientRect();
      if (barRect.width < 740) {
        setRobotCoords(null);
        return;
      }

      const robotW = 44;
      const robotH = 44;
      const getRect = (anchor: RobotStage['anchor']): DOMRect | null => {
        const el = container.querySelector(`[data-robot-anchor="${anchor}"]`) as HTMLElement | null;
        return el ? el.getBoundingClientRect() : null;
      };

      const aiRect = getRect('ai') ?? getRect('logo');
      const navRect = getRect('nav-dock');
      const toolsRect = getRect('tools');
      const searchRect = getRect('search');
      const googleRect = getRect('google');
      const homeRect = getRect('home');
      const controlsZone = container.querySelector('[data-robot-exclusion="right-controls"]') as HTMLElement | null;
      const controlsRect = controlsZone ? controlsZone.getBoundingClientRect() : null;

      // Never allow the roaming robot body to enter or cover the right-side controls (Install / Google / Settings / Profile)
      const hardMaxRightX = controlsRect
        ? Math.max(24, controlsRect.left - barRect.left - robotW - 10)
        : barRect.width - robotW - 8;

      let nextX = 24;
      let nextY = Math.round((barRect.height - robotH) / 2);

      switch (stage.kind) {
        case 'beside-ai':
        case 'hop-home': {
          if (aiRect && navRect) {
            const gapLeft = aiRect.right - barRect.left;
            const gapRight = navRect.left - barRect.left;
            const idealX = gapLeft + 6;
            nextX = gapRight - gapLeft >= robotW + 10 ? idealX : Math.max(10, (gapLeft + gapRight - robotW) / 2);
            nextY = Math.round(aiRect.top - barRect.top + (aiRect.height - robotH) / 2);
          } else if (aiRect) {
            nextX = aiRect.right - barRect.left + 8;
          }
          break;
        }
        case 'walk-to-nav': {
          if (navRect) {
            nextX = Math.max(12, navRect.left - barRect.left - robotW + 4);
            nextY = Math.round(navRect.top - barRect.top + (navRect.height - robotH) / 2 + 2);
          }
          break;
        }
        case 'peek-nav-left': {
          if (navRect) {
            nextX = navRect.left - barRect.left - 20;
            nextY = Math.max(3, Math.round(navRect.top - barRect.top - 2));
          }
          break;
        }
        case 'gap-dance': {
          if (navRect && searchRect) {
            const gapLeft = navRect.right - barRect.left;
            const gapRight = searchRect.left - barRect.left;
            const gapWidth = gapRight - gapLeft;
            if (gapWidth >= robotW + 4) {
              nextX = gapLeft + (gapWidth - robotW) / 2;
              nextY = Math.round(navRect.top - barRect.top + (navRect.height - robotH) / 2);
            } else {
              nextX = gapLeft - 14;
              nextY = Math.round(navRect.top - barRect.top + 3);
            }
          } else if (navRect) {
            nextX = navRect.right - barRect.left + 6;
          }
          break;
        }
        case 'point-google': {
          // Stay cleanly left of the right-side controls exclusion boundary so Install, Settings & Profile are never covered
          if (!user && googleRect && searchRect) {
            const googleLeft = googleRect.left - barRect.left;
            const searchRight = searchRect.right - barRect.left;
            const safeGap = googleLeft - searchRight;
            if (safeGap >= robotW + 8) {
              nextX = googleLeft - robotW - 6;
              nextY = Math.round(googleRect.top - barRect.top + (googleRect.height - robotH) / 2);
            } else if (navRect) {
              nextX = Math.min(hardMaxRightX, navRect.right - barRect.left + 8);
              nextY = Math.round(navRect.top - barRect.top + (navRect.height - robotH) / 2);
            }
          } else if (searchRect && navRect) {
            const gapLeft = navRect.right - barRect.left;
            const gapRight = searchRect.left - barRect.left;
            nextX = gapRight - gapLeft >= robotW + 4
              ? gapLeft + (gapRight - gapLeft - robotW) / 2
              : hardMaxRightX;
            nextY = Math.round(navRect.top - barRect.top + (navRect.height - robotH) / 2);
          }
          break;
        }
        case 'peek-nav-right': {
          if (navRect) {
            nextX = Math.min(hardMaxRightX, navRect.right - barRect.left - 22);
            nextY = Math.max(3, Math.round(navRect.top - barRect.top - 2));
          }
          break;
        }
        case 'spiderman-tools': {
          if (toolsRect) {
            nextX = toolsRect.left - barRect.left + toolsRect.width / 2 - robotW / 2;
            nextY = Math.round(toolsRect.bottom - barRect.top + 15);
          }
          break;
        }
        case 'walk-home': {
          if (homeRect && aiRect) {
            const gapMid = ((aiRect.right - barRect.left) + (homeRect.left - barRect.left)) / 2;
            nextX = gapMid - robotW / 2 + 8;
            nextY = Math.round(homeRect.top - barRect.top + (homeRect.height - robotH) / 2 + 2);
          } else if (navRect) {
            nextX = navRect.left - barRect.left - 24;
          }
          break;
        }
      }

      const clampedX = Math.round(Math.max(8, Math.min(hardMaxRightX, nextX)));
      setRobotCoords({ x: clampedX, y: nextY });
    },
    [user]
  );

  // Advance roaming choreography timeline (pauses on hover for easy clicking)
  useEffect(() => {
    if (!showMiniRobot || prefersReducedMotion || roamingHovered) return;
    const stage = ROAM_STAGES[stageIdx];
    const timer = window.setTimeout(() => {
      setStageIdx((prev) => {
        const next = (prev + 1) % ROAM_STAGES.length;
        if (ROAM_STAGES[next]?.kind === 'spiderman-tools') setEngageToggle((t) => !t);
        return next;
      });
    }, stage.durationMs);
    return () => window.clearTimeout(timer);
  }, [stageIdx, showMiniRobot, prefersReducedMotion, roamingHovered]);

  // Re-measure anchor coordinates on stage/layout/auth changes, window resize, and bar ResizeObserver
  useEffect(() => {
    if (!showMiniRobot || prefersReducedMotion) return;
    const stage = ROAM_STAGES[stageIdx];
    const raf = window.requestAnimationFrame(() => measureAnchorPosition(stage));
    const onResize = () => measureAnchorPosition(ROAM_STAGES[stageIdx]);
    window.addEventListener('resize', onResize);

    const observer =
      typeof ResizeObserver !== 'undefined' && barRef.current
        ? new ResizeObserver(() => measureAnchorPosition(ROAM_STAGES[stageIdx]))
        : null;
    if (observer && barRef.current) {
      observer.observe(barRef.current);
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [stageIdx, showMiniRobot, prefersReducedMotion, isChatbotMinimized, isConnected, activeView, googleBtnHovered, measureAnchorPosition]);

  const currentStage = ROAM_STAGES[stageIdx];
  const isDevAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email?.trim().toLowerCase() === FEEDBACK_ADMIN_EMAIL.toLowerCase()
  );
  const visibleNavItems = isDevAdmin
    ? [...NAV_ITEMS, { id: 'dev' as AppView, label: 'Dev' }]
    : NAV_ITEMS;

  const contextTip =
    activeView === 'studio'
      ? { text: 'Try Crop/Scan or AI Art covers!', actionLabel: 'Ask AI' }
      : activeView === 'tools'
      ? { text: 'Need help with a PDF task?', actionLabel: 'Open AI' }
      : activeView === 'image-tools'
      ? { text: 'Remove backgrounds locally!', actionLabel: 'Open AI' }
      : { text: 'Create QR covers in seconds!', actionLabel: 'Cover Studio' };

  const roamingPopup: RobotPromptItem | null = (() => {
    if (rightControlsHovered) {
      return null;
    }
    if (currentStage.kind === 'point-google' && !isConnected && roamingHovered) {
      return { text: 'Sign in with Google to Explore Cover Studio!', actionLabel: 'Sign in' };
    }
    if (currentStage.kind === 'spiderman-tools' && (engageToggle || roamingHovered)) {
      return engageToggle && onOpenFeedback
        ? { text: 'Are you loving PaperLink? Tell us!', isFeedback: true, actionLabel: 'Feedback' }
        : { text: `Try ${PDF_NAV_CATEGORIES.reduce((n, c) => n + c.items.length, 0)} PDF & Office Tools!`, actionLabel: 'Explore' };
    }
    if (!roamingHovered) {
      return null;
    }
    if (currentStage.kind === 'beside-ai') {
      return { text: 'Hi! Need help from PaperLink AI?', actionLabel: 'Chat' };
    }
    if (currentStage.kind === 'point-google' && isConnected) {
      return { text: 'Drive Ready! Explore Cover Studio!', actionLabel: 'Open Studio' };
    }
    if (
      currentStage.kind === 'peek-nav-left' ||
      currentStage.kind === 'gap-dance' ||
      currentStage.kind === 'peek-nav-right'
    ) {
      return contextTip;
    }
    return { text: 'All tools run fast & private!', actionLabel: 'Studio' };
  })();

  const handleRoamingPopupClick = () => {
    if (currentStage.kind === 'gap-dance') {
      if (activeView === 'home') onNavigate('studio');
      else onRestoreChatbot?.();
      return;
    }
    if (currentStage.kind === 'point-google') {
      if (isConnected) onNavigate('studio');
      else onLogin();
      return;
    }
    if (currentStage.kind === 'spiderman-tools') {
      if (engageToggle && onOpenFeedback) onOpenFeedback();
      else onNavigate('tools');
      return;
    }
    if (currentStage.kind === 'hop-home') {
      onNavigate('studio');
      return;
    }
    onRestoreChatbot?.();
  };

  const robotQuickActions = [
    ...(onRestoreChatbot ? [{ label: 'Ask AI', onClick: onRestoreChatbot }] : []),
    { label: 'Studio', onClick: () => onNavigate('studio') },
    { label: 'PDF Tools', onClick: () => onNavigate('tools') },
    ...(onOpenFeedback ? [{ label: 'Feedback', onClick: onOpenFeedback }] : []),
  ];

  return (
    <header className="no-print sticky top-0 z-40 px-2.5 sm:px-5 pt-2 sm:pt-3 pointer-events-none">
      <div
        ref={barRef}
        className="pointer-events-auto relative max-w-7xl mx-auto px-3 sm:px-4 xl:px-5 h-14 sm:h-[60px] flex items-center justify-between gap-1.5 sm:gap-2.5 xl:gap-4 rounded-2xl border border-slate-200/85 dark:border-white/10 bg-white/85 dark:bg-[#0b101d]/78 backdrop-blur-xl backdrop-saturate-[165%] shadow-[0_10px_35px_-14px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_14px_45px_-16px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors"
      >
        {/* Subtle Emitlo-style electric top hairline shimmer */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 -top-px h-px bg-gradient-to-r from-transparent via-blue-500/55 dark:via-sky-400/60 to-transparent"
        />
        {/* Choreographed Desktop Roaming Mini Robot (xl+ where rail spacing is generous) */}
        {showMiniRobot && !prefersReducedMotion && robotCoords && (
          <motion.div
            onMouseEnter={() => setRoamingHovered(true)}
            onMouseLeave={() => setRoamingHovered(false)}
            initial={false}
            animate={{
              x: robotCoords.x,
              y: roamingHovered && currentStage.duckBehind ? robotCoords.y - 3 : robotCoords.y,
            }}
            transition={{
              x: { type: 'spring', stiffness: 105, damping: 18, mass: 0.9 },
              y: { type: 'spring', stiffness: 180, damping: 20 },
            }}
            style={{ zIndex: roamingHovered && !rightControlsHovered ? 28 : currentStage.zIndex }}
            className="hidden xl:flex items-center absolute left-0 top-0 pointer-events-auto"
          >
            <MiniAiRobot
              variant="topbar"
              isHovered={roamingHovered}
              expressionOverride={currentStage.expression}
              duckBehind={roamingHovered ? false : currentStage.duckBehind}
              facing={currentStage.facing ?? 'right'}
              leanDeg={roamingHovered && currentStage.duckBehind ? 0 : currentStage.leanDeg}
              hideShadow
              ropeLength={currentStage.ropeLength ?? 0}
              externalPopup={roamingPopup}
              quickActions={robotQuickActions}
              popupPlacement={currentStage.popupPlacement ?? 'below-center'}
              onPopupClick={handleRoamingPopupClick}
              onFeedbackClick={onOpenFeedback}
              suppressPopup={rightControlsHovered || Boolean(openDropdown)}
              title="Click to say hi (or poke 3x if you dare!)"
            />
          </motion.div>
        )}

        {/* Zone 1: Brand Wordmark + Minimized PaperLink AI Dock (AI pill + mascot move to menu below 480px) */}
        <div className="relative z-20 flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <button
            type="button"
            data-robot-anchor="logo"
            data-paperlink-brand-anchor="true"
            onClick={() => handleNavClick('home')}
            className="relative z-10 flex items-center whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)] rounded-lg py-1 min-h-[44px]"
          >
            <PaperLinkLogo size="md" showWordmark />
          </button>

          <AnimatePresence>
            {isChatbotMinimized && (
              <div
                key="navbar-minimized-ai-group"
                data-robot-anchor="ai"
                onMouseEnter={() => setAiPillHovered(true)}
                onMouseLeave={() => setAiPillHovered(false)}
                className="relative z-10 hidden min-[480px]:inline-flex items-center gap-1 shrink-0"
              >
                <motion.button
                  type="button"
                  data-paperlink-minimized-btn="true"
                  onClick={onRestoreChatbot}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.14 } }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  title={
                    activeView === 'studio'
                      ? 'PaperLink AI is in the top bar — click to open assistant'
                      : 'Open PaperLink AI assistant'
                  }
                  aria-label="Open PaperLink AI assistant"
                  className={`relative z-10 inline-flex items-center gap-1.5 h-9 px-2.5 xl:px-3 rounded-full border text-xs font-semibold transition-all duration-150 cursor-pointer shrink-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)] ${
                    activeView === 'studio'
                      ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)] shadow-xs'
                      : 'bg-white dark:bg-zinc-900 border-slate-200/95 dark:border-zinc-800 text-slate-800 dark:text-zinc-100 hover:border-slate-300 dark:hover:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800/80 shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline lg:hidden xl:inline whitespace-nowrap">PaperLink AI</span>
                  <span className="sm:hidden lg:inline xl:hidden whitespace-nowrap">AI</span>
                </motion.button>

                {/* Compact docked robot for 480px–1023px (xl+ uses the roaming robot; <480px lives in drawer) */}
                {showMiniRobot && (
                  <div className="lg:hidden relative z-0 flex items-center shrink-0">
                    <MiniAiRobot
                      variant="topbar"
                      hideShadow
                      isHovered={aiPillHovered}
                      onPopupClick={onRestoreChatbot}
                      onFeedbackClick={onOpenFeedback}
                      title="Say hi to PaperLink Bot"
                      sizeClassName="w-8 h-8 overflow-visible drop-shadow-[0_3px_6px_rgba(0,0,0,0.24)]"
                    />
                  </div>
                )}
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* Zone 2: Clean Floating Pill Navigation Links (Desktop lg: 1024px+) */}
        <nav
          ref={navDockRef}
          data-robot-anchor="nav-dock"
          aria-label="Main navigation"
          className={`relative ${openDropdown ? 'z-40' : 'z-20'} hidden lg:flex items-center gap-0.5 xl:gap-1 shrink-0`}
        >
          {visibleNavItems.map((item) => {
            const isActive = activeView === item.id;
            const hasExtendArrow = item.id === 'tools' || item.id === 'image-tools';
            const isDropdownOpen = openDropdown === item.id;

            if (!hasExtendArrow) {
              return (
                <button
                  key={item.id}
                  type="button"
                  data-robot-anchor={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`relative z-10 px-3 xl:px-3.5 py-1.5 rounded-full text-xs xl:text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)] inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[var(--pl-cta-text)] font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.05] dark:hover:bg-white/10'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="paperlinkNavPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] shadow-xs"
                    />
                  )}
                  {item.id === 'dev' && (
                    <ShieldCheck className="w-3.5 h-3.5 relative z-10 shrink-0 text-blue-600 dark:text-sky-400" />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            }

            const dropdownKey = item.id as 'tools' | 'image-tools';
            return (
              <div
                key={item.id}
                data-robot-anchor={item.id}
                className={`relative z-10 inline-flex items-center rounded-full transition-colors duration-150 shrink-0 ${
                  isActive
                    ? 'text-[var(--pl-cta-text)] font-semibold'
                    : isDropdownOpen
                    ? 'text-slate-950 dark:text-white bg-slate-900/[0.06] dark:bg-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.05] dark:hover:bg-white/10'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="paperlinkNavPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] shadow-xs"
                  />
                )}
                <button
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className="relative z-10 pl-3 xl:pl-3.5 pr-1 py-1.5 text-xs xl:text-sm font-medium whitespace-nowrap cursor-pointer rounded-l-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)]"
                >
                  {item.label}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenDropdown((prev) => (prev === dropdownKey ? null : dropdownKey));
                  }}
                  aria-label={`Extend ${item.label} categorized tools list`}
                  aria-expanded={isDropdownOpen}
                  aria-haspopup="menu"
                  title={`Browse categorized ${item.label}`}
                  className={`relative z-10 pr-2.5 pl-1 py-1.5 inline-flex items-center justify-center rounded-r-full cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)] ${
                    isActive
                      ? 'hover:bg-black/10 dark:hover:bg-white/10'
                      : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      isDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            );
          })}

          {/* Compact Non-Fullscreen Categorized Tool Dropdown anchored under Nav Rail */}
          <AnimatePresence>
            {openDropdown && (
              <motion.div
                key={`nav-dropdown-${openDropdown}`}
                role="menu"
                aria-label={openDropdown === 'tools' ? 'PDF & Office categorized tools' : 'Image & Video categorized tools'}
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98, transition: { duration: 0.12 } }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className={`absolute top-[calc(100%+10px)] z-50 w-[min(92vw,540px)] max-h-[min(70vh,430px)] overflow-y-auto rounded-2xl border border-slate-200/95 dark:border-zinc-800 bg-white/98 dark:bg-zinc-950/98 backdrop-blur-xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.68)] p-3.5 ${
                  openDropdown === 'tools' ? 'left-1/2 -translate-x-1/2 lg:left-6 lg:translate-x-0' : 'right-0'
                }`}
              >
                <div className="flex items-center justify-between gap-3 pb-2.5 mb-2.5 border-b border-slate-200/80 dark:border-zinc-800/80">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">
                      {openDropdown === 'tools' ? 'PDF & Office Tools' : 'Image & Video Tools'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {openDropdown === 'tools'
                        ? `${PDF_NAV_CATEGORIES.reduce((n, c) => n + c.items.length, 0)} document utilities organized by workflow`
                        : `${IMAGE_NAV_CATEGORIES.reduce((n, c) => n + c.items.length, 0)} photo, batch & video tools organized by workflow`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavClick(openDropdown)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200/90 dark:border-zinc-700/80 transition-colors cursor-pointer shrink-0"
                  >
                    <span>Open Hub</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                {openDropdown === 'tools' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-3">
                      {PDF_NAV_CATEGORIES.slice(0, 3).map((cat) => (
                        <div key={cat.category}>
                          <h4 className="px-2 pb-1 mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 border-b border-slate-100 dark:border-zinc-800/75">
                            {cat.category}
                          </h4>
                          <div className="space-y-0.5">
                            {cat.items.map((tool) => {
                              const Icon = tool.icon;
                              return (
                                <button
                                  key={tool.id}
                                  type="button"
                                  role="menuitem"
                                  onClick={() => handleSelectPdfMenuTool(tool.id)}
                                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/85 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                                >
                                  <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" />
                                  <span className="truncate">{tool.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3">
                      {PDF_NAV_CATEGORIES.slice(3).map((cat) => (
                        <div key={cat.category}>
                          <h4 className="px-2 pb-1 mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 border-b border-slate-100 dark:border-zinc-800/75">
                            {cat.category}
                          </h4>
                          <div className="space-y-0.5">
                            {cat.items.map((tool) => {
                              const Icon = tool.icon;
                              return (
                                <button
                                  key={tool.id}
                                  type="button"
                                  role="menuitem"
                                  onClick={() => handleSelectPdfMenuTool(tool.id)}
                                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/85 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                                >
                                  <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" />
                                  <span className="truncate">{tool.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {IMAGE_NAV_CATEGORIES.map((cat) => (
                      <div key={cat.category}>
                        <h4 className="px-2 pb-1 mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 border-b border-slate-100 dark:border-zinc-800/75">
                          {cat.category}
                        </h4>
                        <div className="space-y-0.5">
                          {cat.items.map((tool) => {
                            const Icon = tool.icon;
                            return (
                              <button
                                key={tool.id}
                                type="button"
                                role="menuitem"
                                onClick={() => handleSelectImageMenuTool(tool.id)}
                                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/85 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                              >
                                <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" />
                                <span className="truncate">{tool.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </nav>

        {/* Mini Circular Tool Search Button */}
        <div
          data-robot-anchor="search"
          className="relative z-45 hidden lg:flex items-center shrink-0"
        >
          <TopToolSearch variant="mini" onSelectTool={handleSelectSearchTool} />
        </div>

        {/* Zone 3: Connection Status + Install + Settings + Profile + Mobile Toggle */}
        <div
          data-robot-exclusion="right-controls"
          onMouseEnter={() => {
            setRightControlsHovered(true);
            setRoamingHovered(false);
            if (stageIdx === 4 || stageIdx === 5) {
              setStageIdx(7); // Gently scoot back toward Home/AI so right-side buttons stay clear
            }
          }}
          onMouseLeave={() => setRightControlsHovered(false)}
          className="relative z-35 flex items-center gap-1 sm:gap-1.5 xl:gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              openGlobalCommandPalette();
            }}
            className="lg:hidden w-11 h-11 min-[480px]:w-9 min-[480px]:h-9 inline-flex items-center justify-center border border-slate-200/95 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400 rounded-full shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-all duration-150 cursor-pointer shrink-0 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            aria-label="Open command palette and tool search"
            title="Command Palette (Cmd/Ctrl + K)"
          >
            <Search className="w-4 h-4" />
          </button>

          <div className="hidden min-[480px]:inline-flex items-center shrink-0">
            <PWAInstallButton />
          </div>

          {!user && (
            <button
              type="button"
              data-robot-anchor="google"
              onClick={onLogin}
              disabled={isLoggingIn}
              onMouseEnter={activateGoogleHover}
              onMouseLeave={deactivateGoogleHover}
              onFocus={activateGoogleHover}
              onBlur={deactivateGoogleHover}
              aria-label="Sign in with Google to upload documents on your Drive"
              title="Sign in with Google — Save & Sync to your Drive"
              className={`group relative z-20 hidden min-[480px]:inline-flex items-center overflow-hidden border transition-all duration-200 cursor-pointer shrink-0 disabled:opacity-60 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)] ${
                googleBtnHovered || isLoggingIn
                  ? 'h-9 px-3 rounded-full gap-2 bg-white dark:bg-zinc-900 border-slate-300 dark:border-zinc-700 shadow-[0_4px_14px_-4px_rgba(15,23,42,0.16)]'
                  : `w-9 h-9 justify-center rounded-full bg-white dark:bg-zinc-900 shadow-[0_1px_2px_rgba(15,23,42,0.05)] ${
                      showMiniRobot && currentStage.kind === 'point-google'
                        ? 'border-[var(--pl-accent)] ring-2 ring-[var(--pl-accent)]/25'
                        : 'border-slate-200/95 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                    }`
              }`}
            >
              {/* Google Multi-Color "G" Emblem */}
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="w-4 h-4 shrink-0"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>

              {(googleBtnHovered || isLoggingIn) && (
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-100 whitespace-nowrap pr-0.5">
                  {isLoggingIn ? 'Connecting...' : googleTypedLabel}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings (Themes, layout, shortcuts & tutorial)"
            aria-label="Workspace settings"
            className="group relative z-20 hidden min-[480px]:inline-flex w-9 h-9 items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800/80 border border-slate-200/95 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 rounded-full shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-all duration-150 cursor-pointer shrink-0 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)]"
          >
            <Settings className="w-4 h-4 transition-transform duration-300 group-hover:rotate-45" />
          </button>

          {/* Profile Button (Top-Right Corner) */}
          {onOpenProfile && (() => {
            const avatarSrc = profileAvatarUrl || user?.photoURL || '';
            const initial = (user?.displayName || user?.email || 'U').trim().charAt(0).toUpperCase();
            return (
              <button
                type="button"
                data-robot-anchor={user ? 'google' : undefined}
                onClick={onOpenProfile}
                title={
                  user
                    ? `Signed in (${user.displayName || user.email || 'Account'}) · Open Profile Vault & Logout`
                    : 'Profile, Biodata, IDs & Presets'
                }
                aria-label="Open User Profile Vault"
                className={`relative z-20 w-11 h-11 min-[480px]:w-9 min-[480px]:h-9 inline-flex items-center justify-center rounded-full transition-all duration-150 cursor-pointer shrink-0 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  user
                    ? 'border-2 border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/20 ring-offset-1 ring-offset-white dark:ring-offset-zinc-950 bg-white dark:bg-zinc-900 hover:scale-[1.04]'
                    : 'border border-slate-200/95 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:border-slate-300 dark:hover:border-zinc-700 hover:text-slate-950 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-800/80 shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                }`}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={user?.displayName || 'Profile'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : user ? (
                  <span className="w-full h-full rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center">
                    {initial}
                  </span>
                ) : (
                  <UserIcon className="w-4 h-4" />
                )}
                {hasSavedProfileData && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-950"
                  />
                )}
              </button>
            );
          })()}

          {/* Mobile / Tablet Menu Trigger (<1024px) */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((prev) => !prev);
            }}
            className="lg:hidden w-11 h-11 min-[480px]:w-9 min-[480px]:h-9 inline-flex items-center justify-center text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white border border-slate-200/95 dark:border-zinc-800 rounded-full bg-white dark:bg-zinc-900 shadow-[0_1px_2px_rgba(15,23,42,0.05)] cursor-pointer shrink-0 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)]"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Collapsible Floating Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="pointer-events-auto lg:hidden max-w-7xl mx-auto mt-2 rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/95 dark:bg-[#0b101d]/95 backdrop-blur-xl shadow-[0_20px_50px_-14px_rgba(15,23,42,0.28)] px-4 py-3 space-y-1.5 max-h-[78vh] overflow-y-auto">
          {/* Quick Actions moved from header below 480px: PaperLink AI + Mascot + Settings + Sign in */}
          <div className="min-[480px]:hidden pb-2.5 mb-2 border-b border-zinc-200 dark:border-zinc-800 space-y-2">
            {onRestoreChatbot && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRestoreChatbot();
                    setMobileMenuOpen(false);
                  }}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)] text-xs font-bold shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)]"
                >
                  <Bot className="w-4 h-4 shrink-0" />
                  <span>PaperLink AI</span>
                </button>
                {showMiniRobot && (
                  <div className="shrink-0 w-11 h-11 flex items-center justify-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900">
                    <MiniAiRobot
                      variant="topbar"
                      hideShadow
                      onPopupClick={() => {
                        onRestoreChatbot();
                        setMobileMenuOpen(false);
                      }}
                      onFeedbackClick={onOpenFeedback}
                      title="PaperLink Bot mascot"
                      sizeClassName="w-8 h-8 overflow-visible"
                    />
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              {!user && (
                <button
                  type="button"
                  onClick={() => {
                    onLogin();
                    setMobileMenuOpen(false);
                  }}
                  disabled={isLoggingIn}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-800 dark:text-zinc-100 cursor-pointer disabled:opacity-60"
                >
                  <span>{isLoggingIn ? 'Connecting...' : 'Sign in with Google'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onOpenSettings();
                  setMobileMenuOpen(false);
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </button>
              <PWAInstallButton />
            </div>
          </div>

          {visibleNavItems.map((item) => {
            const isActive = activeView === item.id;
            const hasExtendArrow = item.id === 'tools' || item.id === 'image-tools';

            if (!hasExtendArrow) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 ${
                    isActive
                      ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)] font-bold'
                      : 'border-transparent text-zinc-700 dark:text-zinc-300 hover:border-slate-200 dark:hover:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {item.id === 'dev' && (
                    <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            }

            const key = item.id as 'tools' | 'image-tools';
            const isExpanded = expandedMobileNav === key;
            return (
              <div key={item.id} className="space-y-1">
                <div
                  className={`flex items-center rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)] font-bold'
                      : 'border-transparent text-zinc-700 dark:text-zinc-300 hover:border-slate-200 dark:hover:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className="flex-1 text-left px-3 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    {item.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedMobileNav((prev) => (prev === key ? null : key))}
                    aria-label={`Extend ${item.label} tools list`}
                    aria-expanded={isExpanded}
                    className="px-3 py-2.5 inline-flex items-center justify-center cursor-pointer rounded-r-xl hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {isExpanded && (
                  <div className="ml-2 pl-2.5 border-l-2 border-slate-200 dark:border-zinc-800 py-1.5 space-y-2.5">
                    {key === 'tools'
                      ? PDF_NAV_CATEGORIES.map((cat) => (
                          <div key={cat.category}>
                            <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                              {cat.category}
                            </p>
                            <div className="grid grid-cols-2 gap-1">
                              {cat.items.map((tool) => {
                                const Icon = tool.icon;
                                return (
                                  <button
                                    key={tool.id}
                                    type="button"
                                    onClick={() => handleSelectPdfMenuTool(tool.id)}
                                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" />
                                    <span className="truncate">{tool.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      : IMAGE_NAV_CATEGORIES.map((cat) => (
                          <div key={cat.category}>
                            <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                              {cat.category}
                            </p>
                            <div className="grid grid-cols-2 gap-1">
                              {cat.items.map((tool) => {
                                const Icon = tool.icon;
                                return (
                                  <button
                                    key={tool.id}
                                    type="button"
                                    onClick={() => handleSelectImageMenuTool(tool.id)}
                                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" />
                                    <span className="truncate">{tool.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="pt-2 border-t border-slate-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => handleNavClick('marketing')}
              className="w-full inline-flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[linear-gradient(135deg,#2563eb,#7c3aed)] text-xs font-bold text-white shadow-sm cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>What is PaperLink?</span>
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
