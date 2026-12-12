import React, { useCallback, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Crop,
  Download,
  Edit3,
  Eraser,
  Eye,
  FileCheck2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileType2,
  Film,
  ImagePlus,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Minimize2,
  PenTool,
  Presentation,
  Puzzle,
  QrCode,
  Receipt,
  ScanLine,
  Scissors,
  Share2,
  ShieldCheck,
  Sparkles,
  Stamp,
  Terminal,
  UserSquare2,
  Wand2,
  Zap,
} from 'lucide-react';
import { AppView } from './Navbar';
import { PdfToolTab } from './PdfToolsPanel';
import { ImageToolTab } from './ImageToolsPanel';
import { PaperLinkLogo } from './PaperLinkLogo';
import { LiquidCrystalButton } from './LiquidCrystal';
import { LinkPaperRobotCursor } from './LinkPaperRobotCursor';
import { MiniAiRobot } from './MiniAiRobot';
import { HOME_SEO_FAQS } from '../constants/routeMeta';
import { generatePaperLinkDocumentationPdf } from '../services/marketingPdfGenerator';

interface MarketingPageProps {
  onNavigate: (view: AppView | 'batch' | 'library') => void;
  onOpenPdfTool: (tool: PdfToolTab) => void;
  onOpenImageTool: (tool: ImageToolTab) => void;
  onOpenLegal?: (page: 'privacy' | 'terms' | 'refund' | 'extensionpolicy') => void;
  onOpenConsentSettings?: () => void;
}

type HeroPresetId = 'cover' | 'invoice' | 'pdf' | 'media';
type ToolkitCategory = 'pdf' | 'media' | 'ai';
type RecipeId = 'billing' | 'onboarding' | 'creator';

interface HeroWorkflowPreset {
  id: HeroPresetId;
  tabLabel: string;
  routeSlug: string;
  engineBadge: string;
  specLines: Array<{ num: string; tokens: Array<{ text: string; tone: 'key' | 'val' | 'sym' | 'hi' }> }>;
  previewTitle: string;
  previewSubtitle: string;
  previewOutputA: string;
  previewOutputB: string;
  actionLabel: string;
  onLaunch: (actions: {
    onNavigate: MarketingPageProps['onNavigate'];
    onOpenPdfTool: MarketingPageProps['onOpenPdfTool'];
    onOpenImageTool: MarketingPageProps['onOpenImageTool'];
  }) => void;
}

const EASE_OUT_QUINT = [0.22, 1, 0.36, 1] as const;
const DOC_PDF_FILENAME = 'PaperLink-Complete-Documentation-2026.pdf';
const CHROME_EXTENSION_URL =
  'https://chromewebstore.google.com/detail/paperlink-mini-pdf-image/hihihdajfamblhemnmboanfdfegfhocj';

const HERO_PRESETS: HeroWorkflowPreset[] = [
  {
    id: 'cover',
    tabLabel: 'QR Cover',
    routeSlug: '/studio',
    engineBadge: 'Drive + PDF Vector',
    specLines: [
      {
        num: '01',
        tokens: [
          { text: 'paperlink', tone: 'key' },
          { text: '.', tone: 'sym' },
          { text: 'createCover', tone: 'hi' },
          { text: '({', tone: 'sym' },
        ],
      },
      {
        num: '02',
        tokens: [
          { text: '  sheet', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '"A4 Executive Cover + Fold"', tone: 'val' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '03',
        tokens: [
          { text: '  qrTarget', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: 'drive.liveUrl("Board-Pack")', tone: 'hi' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '04',
        tokens: [
          { text: '  watermark', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '"CONFIDENTIAL · REV 4"', tone: 'val' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '05',
        tokens: [
          { text: '  routing', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '"zero-upload-browser-ram"', tone: 'val' },
        ],
      },
      {
        num: '06',
        tokens: [{ text: '});', tone: 'sym' }],
      },
    ],
    previewTitle: 'Q4 Engineering Audit & Spec Binder',
    previewSubtitle: 'QR-Linked to Google Drive · Clean Cover Mode Ready',
    previewOutputA: 'PaperLink A4 PDF + Embedded QR Node',
    previewOutputB: 'Synced Live Drive URL (Zero Reprinting)',
    actionLabel: 'Open Cover Studio',
    onLaunch: ({ onNavigate }) => onNavigate('studio'),
  },
  {
    id: 'invoice',
    tabLabel: 'Invoice + 80mm',
    routeSlug: '/tools/pdf-invoice',
    engineBadge: '3-Step Dual Billing',
    specLines: [
      {
        num: '01',
        tokens: [
          { text: 'billing', tone: 'key' },
          { text: '.', tone: 'sym' },
          { text: 'issuePair', tone: 'hi' },
          { text: '({', tone: 'sym' },
        ],
      },
      {
        num: '02',
        tokens: [
          { text: '  wizard', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '["1. Brand", "2. Client", "3. Export"]', tone: 'val' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '03',
        tokens: [
          { text: '  outputs', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '["A4-PDF", "80mm-BW-Thermal"]', tone: 'hi' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '04',
        tokens: [
          { text: '  shareChannels', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '["WhatsApp PNG", "Email"]', tone: 'val' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '05',
        tokens: [
          { text: '  mockData', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: 'false', tone: 'hi' },
        ],
      },
      {
        num: '06',
        tokens: [{ text: '});', tone: 'sym' }],
      },
    ],
    previewTitle: 'INV-4092 · Client A4 + POS Slip',
    previewSubtitle: 'Same Customer Vault Entry · Pure Monochrome 80mm',
    previewOutputA: 'Executive A4 Tax Invoice PDF',
    previewOutputB: '80mm B&W Thermal POS Slip',
    actionLabel: 'Open Invoice Builder',
    onLaunch: ({ onOpenPdfTool }) => onOpenPdfTool('pdf-invoice'),
  },
  {
    id: 'pdf',
    tabLabel: 'PDF & Office',
    routeSlug: '/tools/pdf-edit',
    engineBadge: '24 Document Tools',
    specLines: [
      {
        num: '01',
        tokens: [
          { text: 'router', tone: 'key' },
          { text: '.', tone: 'sym' },
          { text: 'transformLocal', tone: 'hi' },
          { text: '({', tone: 'sym' },
        ],
      },
      {
        num: '02',
        tokens: [
          { text: '  formats', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '["PDF", "DOCX", "XLSX", "PPTX"]', tone: 'val' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '03',
        tokens: [
          { text: '  chain', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '"Compress -> Sign -> QR-Cover"', tone: 'hi' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '04',
        tokens: [
          { text: '  templates', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '["12 Letterheads", "20 CVs", "20 Certs"]', tone: 'val' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '05',
        tokens: [
          { text: '  cloudUploadBytes', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '0', tone: 'hi' },
        ],
      },
      {
        num: '06',
        tokens: [{ text: '});', tone: 'sym' }],
      },
    ],
    previewTitle: '24 Bidirectional PDF & Office Engines',
    previewSubtitle: 'Memory-Isolated WebAssembly & Canvas Workers',
    previewOutputA: 'Edit, Merge, Split, Protect & Auto-Scan',
    previewOutputB: 'CSV/Excel Bulk Certificates into 1 ZIP',
    actionLabel: 'Launch PDF Workspace',
    onLaunch: ({ onOpenPdfTool }) => onOpenPdfTool('pdf-edit'),
  },
  {
    id: 'media',
    tabLabel: 'Image & Video',
    routeSlug: '/image-tools/bg-remove',
    engineBadge: '18 Media Tools',
    specLines: [
      {
        num: '01',
        tokens: [
          { text: 'media', tone: 'key' },
          { text: '.', tone: 'sym' },
          { text: 'renderStudio', tone: 'hi' },
          { text: '({', tone: 'sym' },
        ],
      },
      {
        num: '02',
        tokens: [
          { text: '  bgRemover', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '"Single + Bulk Folder ZIP"', tone: 'val' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '03',
        tokens: [
          { text: '  passport', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '"300 DPI + Formal Attire"', tone: 'hi' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '04',
        tokens: [
          { text: '  video', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '["Watermark", "4K HDR", "9:16 Trim"]', tone: 'val' },
          { text: ',', tone: 'sym' },
        ],
      },
      {
        num: '05',
        tokens: [
          { text: '  upscale', tone: 'key' },
          { text: ': ', tone: 'sym' },
          { text: '"2x / 4x Sharp Vector"', tone: 'val' },
        ],
      },
      {
        num: '06',
        tokens: [{ text: '});', tone: 'sym' }],
      },
    ],
    previewTitle: 'Client-Side AI Photo, ID & 4K Video Suite',
    previewSubtitle: 'WebCodecs & Offscreen Canvas Acceleration',
    previewOutputA: '300 DPI Biometric IDs & Clean PNGs',
    previewOutputB: 'Logo-Stamped & 4K Upscaled Clips',
    actionLabel: 'Open Media Studio',
    onLaunch: ({ onOpenImageTool }) => onOpenImageTool('bg-remove'),
  },
];

const SCROLL_CHAPTERS = [
  {
    id: 'trigger',
    step: '01',
    tag: 'INGEST · ZERO UPLOAD',
    title: 'Drop any document, photo, or clip directly into browser RAM.',
    desc: 'Unlike cloud converters that upload contracts or national ID photos onto remote disks, PaperLink mounts every file into isolated client memory in under 15ms.',
    metrics: ['0 KB external storage', 'PWA OS double-click launch', 'Works offline in-tab'],
    nodeTitle: 'Input Trigger Router',
    nodeStatus: 'Verified Local Memory',
    branches: ['PDF / DOCX / XLSX', 'Camera Scan JPG', 'MP4 / WebM Clip'],
  },
  {
    id: 'orchestrate',
    step: '02',
    tag: 'ORCHESTRATE · 42 ENGINES',
    title: 'Transform, compress, OCR, upscale, or bill in guided steps.',
    desc: 'Move cleanly through distraction-free guided stages—from 3-step A4 + 80mm invoicing to 5-step QR Cover design, 20 CV templates, and 4K HDR video watermarking.',
    metrics: ['pdf-lib + PDF.js workers', '300 DPI Passport outfits', 'Smart live MB slider'],
    nodeTitle: 'Parallel WASM Core',
    nodeStatus: 'Executing Client Pipeline',
    branches: ['PDF & Office (24)', 'Photo & Video (18)', 'AI Suite & Vault'],
  },
  {
    id: 'handoff',
    step: '03',
    tag: 'HANDOFF · SINGLE SESSION',
    title: 'Chain outputs across tools without saving or re-uploading.',
    desc: 'Move a finished A4 invoice directly into Sign & Stamp or Compress PDF, or route a background-removed brand cutout straight into your Cover Studio logo slot.',
    metrics: ['Invoice -> Sign -> Cover', 'BG Remove -> Cover Logo', 'Profile Auto-Fill'],
    nodeTitle: 'Cross-Tool Signal Bus',
    nodeStatus: 'Handoff Ready',
    branches: ['To Cover Studio', 'To Compress PDF', 'To Brand Vault'],
  },
  {
    id: 'deliver',
    step: '04',
    tag: 'DELIVER · MULTI-SURFACE',
    title: 'Ship print A4 sheets, 80mm POS slips, ZIPs & live Drive QRs.',
    desc: 'Print straight to counter thermal printers, export WhatsApp PNG invoice cards, download bulk CSV certificate ZIPs, or sync dynamic QR covers to Google Drive.',
    metrics: ['80mm B&W Thermal Spec', 'WhatsApp & Email PNG', 'Live Google Drive QR'],
    nodeTitle: 'Multi-Surface Delivery',
    nodeStatus: 'All Channels Ready',
    branches: ['A4 PDF + QR', '80mm Thermal POS', 'Google Drive Sync'],
  },
];

const PIPELINE_RECIPES: Array<{
  id: RecipeId;
  label: string;
  subtitle: string;
  steps: Array<{ num: string; title: string; detail: string }>;
  ctaLabel: string;
  onRun: (actions: {
    onNavigate: MarketingPageProps['onNavigate'];
    onOpenPdfTool: MarketingPageProps['onOpenPdfTool'];
    onOpenImageTool: MarketingPageProps['onOpenImageTool'];
  }) => void;
}> = [
  {
    id: 'billing',
    label: 'Client Billing & Delivery',
    subtitle: 'Finish counter receipts, signed invoices, and QR binders in one tab.',
    steps: [
      { num: '01', title: '3-Step Invoice + 80mm', detail: 'Generate A4 PDF & B&W POS slip together' },
      { num: '02', title: 'Compress PDF', detail: 'Target compact MB without losing sharpness' },
      { num: '03', title: 'Sign & Official Stamp', detail: 'Apply saved signature & PAID rubber seal' },
      { num: '04', title: 'QR Cover + Drive', detail: 'Bind packet with scannable live Drive link' },
    ],
    ctaLabel: 'Start with Invoice & 80mm',
    onRun: ({ onOpenPdfTool }) => onOpenPdfTool('pdf-invoice'),
  },
  {
    id: 'onboarding',
    label: 'HR Onboarding & ID Packet',
    subtitle: 'Assemble biometric photos, official offer letters, and locked PDF bundles.',
    steps: [
      { num: '01', title: '300 DPI Passport Studio', detail: 'Auto-crop face + sky/white studio backdrop' },
      { num: '02', title: 'Company Letterhead', detail: 'Draft offer letter on saved brand theme' },
      { num: '03', title: 'PDF Merge Sequencer', detail: 'Combine offer letter, CV & ID sheet in order' },
      { num: '04', title: 'Protect PDF Lock', detail: 'Encrypt final HR dossier with password' },
    ],
    ctaLabel: 'Start with Passport Studio',
    onRun: ({ onOpenImageTool }) => onOpenImageTool('passport-photo'),
  },
  {
    id: 'creator',
    label: 'Brand & Video Publishing',
    subtitle: 'Prep clean logos, upscaled thumbnails, and branded 4K videos offline.',
    steps: [
      { num: '01', title: 'AI BG Remover', detail: 'Extract clean transparent PNG brand logo' },
      { num: '02', title: '2x / 4x Vector Upscale', detail: 'Restore sharp edges for HD playback' },
      { num: '03', title: 'Video Watermark Studio', detail: 'Anchor logo onto MP4/WebM with opacity slider' },
      { num: '04', title: '4K HDR & Size Shrink', detail: 'Boost clarity and optimize final video MB' },
    ],
    ctaLabel: 'Start with BG Remover',
    onRun: ({ onOpenImageTool }) => onOpenImageTool('bg-remove'),
  },
];

const LOG_EVENTS = [
  {
    id: 'l1',
    type: 'QR_SYNC',
    ts: '00:00.14',
    title: 'Cover Studio -> Google Drive QR Linked',
    detail: 'Attached 3-page PDF, stamped bottom-right QR vector, synced folder URL without altering existing QR link.',
  },
  {
    id: 'l2',
    type: '80MM_POS',
    ts: '00:00.42',
    title: 'Dual Invoice Pair -> A4 PDF + 80mm B&W Slip',
    detail: 'Synced customer record from vault -> rendered pure monochrome thermal slip (76mm print width) + WhatsApp PNG.',
  },
  {
    id: 'l3',
    type: 'WASM_MEDIA',
    ts: '00:01.08',
    title: 'Passport Photo + Video Watermark -> Zero Cloud Upload',
    detail: 'Processed 300 DPI sky-blue ID cutout and stamped transparent brand logo onto 1080p MP4 clip locally.',
  },
  {
    id: 'l4',
    type: 'QR_SYNC',
    ts: '00:01.39',
    title: 'Bulk Certificates CSV -> 48 PDFs in Single ZIP',
    detail: 'Parsed Excel roster locally -> stamped official signatures -> bundled 48 personalized A4 awards.',
  },
];

const TICKER_ROW_A = [
  'PDF-LIB VECTOR',
  '80MM B&W POS',
  'GOOGLE DRIVE QR',
  'WORD DOCX',
  'EXCEL XLSX',
  'PPTX DECKS',
  '300 DPI PASSPORT',
  '4K VIDEO STUDIO',
];

const TICKER_ROW_B = [
  'OCR GRADING AI',
  'CHROME MINI',
  'ZERO CLOUD UPLOAD',
  '20 CV TEMPLATES',
  'BULK ZIP CERTS',
  'PASSWORDS & PROTECT',
  'CLEAN OFFLINE COVERS',
  '10-PAGE MANUAL PDF',
];

export const MarketingPage: React.FC<MarketingPageProps> = ({
  onNavigate,
  onOpenPdfTool,
  onOpenImageTool,
  onOpenLegal,
  onOpenConsentSettings,
}) => {
  const [cursorActive, setCursorActive] = useState(false);
  const [activePreset, setActivePreset] = useState<HeroPresetId>('cover');
  const [heroViewMode, setHeroViewMode] = useState<'spec' | 'preview'>('spec');
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [activeRecipeId, setActiveRecipeId] = useState<RecipeId>('billing');
  const [activeToolkitCat, setActiveToolkitCat] = useState<ToolkitCategory>('pdf');
  const [logFilter, setLogFilter] = useState<'ALL' | 'QR_SYNC' | '80MM_POS' | 'WASM_MEDIA'>('ALL');

  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfDownloaded, setPdfDownloaded] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [copiedSpec, setCopiedSpec] = useState(false);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const studioShowcaseRef = useRef<HTMLDivElement | null>(null);
  const docsSectionRef = useRef<HTMLDivElement | null>(null);

  // Page-wide PaperLink scroll progress spine
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 190,
    damping: 26,
    restDelta: 0.001,
  });

  // Scroll-driven depth transform on the Design Studio + 80mm showcase cards
  const { scrollYProgress: studioScroll } = useScroll({
    target: studioShowcaseRef,
    offset: ['start end', 'end start'],
  });
  const cardLiftLeft = useTransform(studioScroll, [0, 0.5, 1], [36, 0, -22]);
  const cardLiftRight = useTransform(studioScroll, [0, 0.5, 1], [66, -6, -32]);

  // Scroll-driven fanning animation for the 10-page documentation brochure stack
  const { scrollYProgress: docsScroll } = useScroll({
    target: docsSectionRef,
    offset: ['start end', 'center center'],
  });
  const stackRotateBack = useTransform(docsScroll, [0, 1], [-12, -4]);
  const stackRotateMid = useTransform(docsScroll, [0, 1], [10, 3]);

  const selectedPreset = HERO_PRESETS.find((p) => p.id === activePreset) || HERO_PRESETS[0];
  const activeChapter = SCROLL_CHAPTERS[activeChapterIdx] || SCROLL_CHAPTERS[0];
  const selectedRecipe = PIPELINE_RECIPES.find((r) => r.id === activeRecipeId) || PIPELINE_RECIPES[0];

  const handleDownloadDocumentationPdf = useCallback(async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    setPdfError(null);
    setPdfDownloaded(false);

    try {
      const origin =
        typeof window !== 'undefined' && window.location.origin
          ? window.location.origin
          : 'https://paperlink-pdf.vercel.app';
      const pdfBytes = await generatePaperLinkDocumentationPdf(origin);
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = DOC_PDF_FILENAME;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 4000);

      setPdfDownloaded(true);
      window.setTimeout(() => setPdfDownloaded(false), 5500);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Unable to generate 10-page PDF.');
    } finally {
      setIsDownloadingPdf(false);
    }
  }, [isDownloadingPdf]);

  const handleCopyShareLink = useCallback(async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/marketing`
        : 'https://paperlink-pdf.vercel.app/marketing';
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2600);
    } catch {
      // Clipboard fallback unavailable
    }
  }, []);

  const handleCopySpec = useCallback(async () => {
    const plain = selectedPreset.specLines
      .map((line) => line.tokens.map((t) => t.text).join(''))
      .join('\n');
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedSpec(true);
      window.setTimeout(() => setCopiedSpec(false), 2200);
    } catch {
      // Clipboard unavailable
    }
  }, [selectedPreset]);

  const filteredLogs =
    logFilter === 'ALL' ? LOG_EVENTS : LOG_EVENTS.filter((item) => item.type === logFilter);

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={pageRef}
        className={`relative min-h-screen overflow-x-clip bg-[#f4f7fb] dark:bg-[#070912] text-slate-900 dark:text-white transition-colors duration-200 ${
          cursorActive ? 'md:[&_*]:cursor-none' : ''
        }`}
      >
        {/* Fixed Top Scroll Progress Spine (PaperLink Royal Cobalt -> Sky Cyan) */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
          className="fixed inset-x-0 top-0 z-50 h-[3px] bg-gradient-to-r from-[#2563eb] via-[#38bdf8] to-[#1d4ed8] shadow-[0_0_16px_rgba(37,99,235,0.75)]"
        />

        {/* Smooth "Link on the Paper / Robot" Desktop Custom Cursor */}
        <LinkPaperRobotCursor enabled onActiveChange={setCursorActive} />

        {/* Ambient Drifting PaperLink Cobalt & Sky Optical Mesh */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[920px] overflow-hidden"
        >
          <div
            className="absolute inset-0 opacity-35 dark:opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(37,99,235,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(37,99,235,0.12) 1px, transparent 1px)',
              backgroundSize: '56px 56px',
              maskImage: 'radial-gradient(ellipse at top center, black 38%, transparent 82%)',
              WebkitMaskImage: 'radial-gradient(ellipse at top center, black 38%, transparent 82%)',
            }}
          />
          <motion.div
            animate={{ x: [0, 36, -18, 0], y: [0, -24, 18, 0], scale: [1, 1.08, 0.96, 1] }}
            transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-36 left-[12%] h-[500px] w-[560px] rounded-full bg-blue-500/16 dark:bg-blue-600/24 blur-[135px]"
          />
          <motion.div
            animate={{ x: [0, -28, 22, 0], y: [0, 22, -16, 0], scale: [1, 0.95, 1.07, 1] }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute top-28 right-[8%] h-[420px] w-[520px] rounded-full bg-sky-400/14 dark:bg-sky-500/18 blur-[130px]"
          />
        </div>

        {/* ================================================================= */}
        {/* 1. KINETIC COURIER-LAYOUT SPLIT HERO + ANIMATED ROUTING GRAPH     */}
        {/* ================================================================= */}
        <section
          aria-labelledby="marketing-hero-heading"
          className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 pb-20 lg:pb-28"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy & Royal Cobalt Primary CTA */}
            <motion.div
              className="lg:col-span-6 space-y-6"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, ease: EASE_OUT_QUINT }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, ease: EASE_OUT_QUINT }}
                className="inline-flex items-center gap-2.5 rounded-xl border border-blue-500/25 dark:border-white/15 bg-white/90 dark:bg-[#0d1424]/90 px-3.5 py-1.5 shadow-xs"
              >
                <PaperLinkLogo size="xs" />
                <span className="font-mono text-xs font-semibold tracking-tight text-blue-700 dark:text-sky-300">
                  What is PaperLink? · Zero-Upload Platform Tour
                </span>
              </motion.div>

              <h1
                id="marketing-hero-heading"
                className="font-display text-4xl sm:text-5xl xl:text-[3.55rem] font-extrabold tracking-[-0.03em] leading-[1.04] text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                The browser workspace for every{' '}
                <span className="bg-gradient-to-r from-[#2563eb] via-[#0ea5e9] to-[#38bdf8] bg-clip-text text-transparent">
                  document, bill &amp; QR link
                </span>
                .
              </h1>

              <p className="text-base sm:text-[17px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                Design QR-linked Google Drive covers, issue full A4 invoices paired with 80mm black-and-white receipts in 3 steps, convert Word/Excel/PPT files, and enhance IDs or 4K video—privately inside your tab.
              </p>

              {/* Hero Actions: Shiny Royal Cobalt PDF Download + Cover Studio */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <LiquidCrystalButton
                  variant="primary"
                  data-cursor="robot"
                  data-cursor-label="10-Page PDF"
                  onClick={handleDownloadDocumentationPdf}
                  disabled={isDownloadingPdf}
                  className="px-6 py-3.5 rounded-xl text-sm font-bold gap-2.5 shadow-[0_14px_34px_-8px_rgba(37,99,235,0.6)]"
                >
                  {isDownloadingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : pdfDownloaded ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4 stroke-[2.3]" />
                  )}
                  <span>
                    {isDownloadingPdf
                      ? 'Building 10-Page PDF...'
                      : pdfDownloaded
                      ? 'Downloaded 10-Page PDF!'
                      : 'Download 10-Page Documentation (PDF)'}
                  </span>
                </LiquidCrystalButton>

                <button
                  type="button"
                  data-cursor="robot"
                  data-cursor-label="Open Studio"
                  onClick={() => onNavigate('studio')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0d1424] hover:border-blue-500/70 hover:bg-blue-50/40 dark:hover:bg-[#131d33] text-sm font-bold text-slate-900 dark:text-white transition-all cursor-pointer shadow-xs"
                >
                  <span>Open Cover Studio</span>
                  <ArrowRight className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                </button>
              </div>

              {pdfError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{pdfError}</p>
              )}

              {/* Staggered KPI Bar */}
              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-slate-200 dark:border-white/10 max-w-lg">
                {[
                  { val: '42+', label: 'Browser-Local Engines', color: 'text-slate-950 dark:text-white' },
                  { val: '10 Pages', label: 'Illustrated PDF Manual', color: 'text-blue-600 dark:text-sky-400' },
                  { val: '0 KB', label: 'Cloud Queue Uploads', color: 'text-slate-950 dark:text-white' },
                ].map((stat, idx) => (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.2 + idx * 0.08 }}
                  >
                    <div className={`font-display text-2xl font-extrabold tabular-nums ${stat.color}`}>
                      {stat.val}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</div>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            {/* Right Interactive Routing Node Graph + Spec/Output Console */}
            <motion.div
              className="lg:col-span-6 space-y-4"
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.56, delay: 0.1, ease: EASE_OUT_QUINT }}
            >
              {/* Animated Signal Fan-Out Graph (Cobalt -> Sky Beams) */}
              <div className="rounded-2xl border border-slate-200/95 dark:border-white/15 bg-white/95 dark:bg-[#0b101d] p-4 shadow-[0_24px_70px_-24px_rgba(37,99,235,0.22)] dark:shadow-[0_24px_70px_-24px_rgba(37,99,235,0.42)]">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-3">
                  <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
                    paperlink.route(&quot;{selectedPreset.routeSlug}&quot;)
                  </span>
                  <span className="text-blue-600 dark:text-sky-400 font-semibold">
                    {selectedPreset.engineBadge}
                  </span>
                </div>

                {/* Source Hub -> Animated Optical Pulse Lines -> 4 Engine Nodes */}
                <div className="grid grid-cols-12 items-center gap-2">
                  <motion.div
                    whileHover={{ scale: 1.03 }}
                    className="col-span-4 rounded-xl border border-blue-500/40 bg-blue-50/75 dark:bg-[#111a2e] p-3 text-center"
                  >
                    <div className="inline-flex p-2 rounded-lg bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] text-white mb-1.5 shadow-sm">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-bold text-slate-950 dark:text-white">
                      Any File Input
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      RAM Sandbox
                    </div>
                  </motion.div>

                  {/* Animated Travelling Cobalt/Sky Beams */}
                  <div className="col-span-3 flex flex-col gap-3 px-1">
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="relative h-[2.5px] w-full bg-slate-200 dark:bg-slate-800 overflow-hidden rounded-full"
                      >
                        <motion.span
                          animate={{ x: ['-100%', '220%'] }}
                          transition={{
                            duration: 1.45,
                            repeat: Infinity,
                            delay: idx * 0.32,
                            ease: 'linear',
                          }}
                          className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#2563eb] to-[#38bdf8]"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="col-span-5 grid grid-cols-2 gap-1.5">
                    {HERO_PRESETS.map((preset) => {
                      const active = preset.id === activePreset;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setActivePreset(preset.id)}
                          className={`rounded-lg border px-2.5 py-2 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-blue-600 dark:border-sky-400 bg-blue-600 text-white shadow-[0_8px_22px_-6px_rgba(37,99,235,0.65)]'
                              : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121a2d] text-slate-700 dark:text-slate-300 hover:border-blue-500/60 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          <div className="text-[11px] font-bold truncate">{preset.tabLabel}</div>
                          <div
                            className={`font-mono text-[9px] truncate ${
                              active ? 'text-sky-100' : 'text-blue-600 dark:text-sky-400'
                            }`}
                          >
                            {preset.routeSlug}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Interactive Code / Output Console */}
              <div
                data-cursor="robot"
                data-cursor-label="Inspect Engine"
                className="rounded-2xl border border-slate-200/95 dark:border-white/15 bg-[#0b101d] text-white shadow-[0_28px_80px_-24px_rgba(15,23,42,0.35)] dark:shadow-[0_28px_80px_-24px_rgba(0,0,0,0.85)] overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-[#090d18]">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-600" />
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                    <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                      workflow{selectedPreset.routeSlug}
                    </span>
                  </div>

                  <div className="inline-grid grid-cols-2 rounded-lg p-0.5 border border-white/10 bg-[#11192c]">
                    <button
                      type="button"
                      onClick={() => setHeroViewMode('spec')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        heroViewMode === 'spec'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Code2 className="w-3 h-3" />
                      <span>Spec</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeroViewMode('preview')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        heroViewMode === 'preview'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Eye className="w-3 h-3" />
                      <span>Output</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 min-h-[225px]">
                  <AnimatePresence mode="wait">
                    {heroViewMode === 'spec' ? (
                      <motion.div
                        key={`spec-${selectedPreset.id}`}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.18 }}
                        className="space-y-3"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                          <span>Client Memory Orchestration</span>
                          <button
                            type="button"
                            onClick={handleCopySpec}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-white cursor-pointer transition-colors"
                          >
                            {copiedSpec ? (
                              <>
                                <Check className="w-3 h-3 text-sky-400" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>

                        <pre className="font-mono text-xs sm:text-[13px] leading-relaxed overflow-x-auto">
                          <code>
                            {selectedPreset.specLines.map((line) => (
                              <div key={line.num} className="flex gap-4">
                                <span className="select-none text-slate-600 tabular-nums">
                                  {line.num}
                                </span>
                                <span>
                                  {line.tokens.map((tok, idx) => (
                                    <span
                                      key={idx}
                                      className={
                                        tok.tone === 'key'
                                          ? 'text-sky-300'
                                          : tok.tone === 'val'
                                          ? 'text-emerald-300'
                                          : tok.tone === 'hi'
                                          ? 'text-blue-400 font-semibold'
                                          : 'text-slate-400'
                                      }
                                    >
                                      {tok.text}
                                    </span>
                                  ))}
                                </span>
                              </div>
                            ))}
                          </code>
                        </pre>
                      </motion.div>
                    ) : (
                      <motion.div
                        key={`preview-${selectedPreset.id}`}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.18 }}
                        className="space-y-3.5"
                      >
                        <div className="rounded-xl border border-white/12 bg-white/[0.04] p-4 flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="font-mono text-[11px] text-sky-400 font-bold">
                              RENDERED DELIVERABLE
                            </div>
                            <div className="font-display text-base font-bold text-white">
                              {selectedPreset.previewTitle}
                            </div>
                            <p className="text-xs text-slate-400">
                              {selectedPreset.previewSubtitle}
                            </p>
                          </div>
                          <PaperLinkLogo size="sm" animated={false} />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-xl border border-blue-500/45 bg-blue-500/10 p-3.5">
                            <div className="text-[10px] font-mono text-sky-300 mb-1">PRIMARY</div>
                            <div className="text-xs font-bold text-white">
                              {selectedPreset.previewOutputA}
                            </div>
                          </div>
                          <div className="rounded-xl border border-white/15 bg-white/[0.04] p-3.5">
                            <div className="text-[10px] font-mono text-slate-400 mb-1">PAIRED</div>
                            <div className="text-xs font-bold text-white">
                              {selectedPreset.previewOutputB}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-white/10 bg-[#090d18]">
                  <span className="text-xs text-slate-400">
                    Instant tab execution · zero signup barrier
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      selectedPreset.onLaunch({
                        onNavigate,
                        onOpenPdfTool,
                        onOpenImageTool,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white transition-colors cursor-pointer shrink-0"
                  >
                    <span>{selectedPreset.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 2. DUAL-TRACK CONTINUOUS CAPABILITY MARQUEE TICKER                */}
        {/* ================================================================= */}
        <div className="border-y border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0b101d] py-6 overflow-hidden space-y-3">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-sky-400 text-center">
              Built for Modern Teams · Unifying Paper, Cloud, Billing &amp; Media
            </p>
          </div>

          {/* Row A scrolling Left */}
          <div className="flex w-max gap-3">
            <motion.div
              animate={{ x: ['0%', '-50%'] }}
              transition={{ duration: 26, repeat: Infinity, ease: 'linear' }}
              className="flex shrink-0 items-center gap-3 pr-3"
            >
              {[...TICKER_ROW_A, ...TICKER_ROW_A].map((item, idx) => (
                <span
                  key={`a-${item}-${idx}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111a2e] px-4 py-2 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-sky-400" />
                  {item}
                </span>
              ))}
            </motion.div>
          </div>

          {/* Row B scrolling Right */}
          <div className="flex w-max gap-3">
            <motion.div
              animate={{ x: ['-50%', '0%'] }}
              transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
              className="flex shrink-0 items-center gap-3 pr-3"
            >
              {[...TICKER_ROW_B, ...TICKER_ROW_B].map((item, idx) => (
                <span
                  key={`b-${item}-${idx}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-500/20 dark:border-blue-500/25 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-2 font-mono text-xs font-semibold text-blue-800 dark:text-sky-300 whitespace-nowrap"
                >
                  <Zap className="w-3 h-3 text-blue-600 dark:text-sky-400" />
                  {item}
                </span>
              ))}
            </motion.div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* 3. SPRING-ANIMATED IMPACT METRICS GRID                            */}
        {/* ================================================================= */}
        <section
          aria-labelledby="metrics-strip-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-20 pb-8"
        >
          <h2 id="metrics-strip-heading" className="sr-only">
            PaperLink Core Capabilities Summary
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            {[
              { val: '42 Tools', label: 'Document, Billing & Media Engines', badge: 'UNIFIED' },
              { val: '0 KB', label: 'Files Left on External Servers', badge: 'PRIVATE' },
              { val: 'A4 + 80mm', label: 'Dual PDF & Monochrome Counter Slip', badge: 'POS READY' },
              { val: '300 DPI', label: 'Print & Biometric Passport Export', badge: 'PRO PRINT' },
              { val: '10 Pages', label: 'Illustrated PDF Product Guide', badge: 'SHAREABLE' },
            ].map((item, idx) => (
              <motion.div
                key={item.val}
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.4, delay: idx * 0.06, ease: EASE_OUT_QUINT }}
                whileHover={{ y: -4 }}
                className={`rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#0b101d] p-5 shadow-xs transition-colors hover:border-blue-500/55 ${
                  idx === 4 ? 'col-span-2 lg:col-span-1' : ''
                }`}
              >
                <span className="font-mono text-[10px] font-bold tracking-wider text-blue-600 dark:text-sky-400">
                  {item.badge}
                </span>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white mt-1 tabular-nums">
                  {item.val}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                  {item.label}
                </p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ================================================================= */}
        {/* 4. STICKY SCROLLYTELLING WORKFLOW WALKTHROUGH (PAPERLINK COURIER) */}
        {/* ================================================================= */}
        <section
          aria-labelledby="scroll-story-heading"
          className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24"
        >
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.45, ease: EASE_OUT_QUINT }}
            className="max-w-3xl mb-14"
          >
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 mb-2.5">
              How PaperLink Works
            </p>
            <h2
              id="scroll-story-heading"
              className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Scroll through our zero-upload document routing pipeline.
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Scroll Chapters */}
            <div className="lg:col-span-6 space-y-6">
              {SCROLL_CHAPTERS.map((chap, idx) => {
                const isActive = idx === activeChapterIdx;
                return (
                  <motion.div
                    key={chap.id}
                    onViewportEnter={() => setActiveChapterIdx(idx)}
                    viewport={{ amount: 0.52 }}
                    onClick={() => setActiveChapterIdx(idx)}
                    data-cursor="robot"
                    data-cursor-label={`Chapter ${chap.step}`}
                    whileHover={{ x: 4 }}
                    className={`rounded-2xl border p-6 sm:p-7 transition-all duration-300 cursor-pointer ${
                      isActive
                        ? 'border-blue-600 dark:border-sky-400 bg-white dark:bg-[#0d1527] shadow-[0_20px_50px_-20px_rgba(37,99,235,0.32)]'
                        : 'border-slate-200/90 dark:border-white/10 bg-white/75 dark:bg-[#0b101d]/75 opacity-80 hover:opacity-100 hover:border-blue-500/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="font-mono text-xs font-bold text-blue-600 dark:text-sky-400">
                        {chap.step} · {chap.tag}
                      </span>
                      <span
                        className={`h-2.5 w-2.5 rounded-full transition-colors ${
                          isActive
                            ? 'bg-blue-600 dark:bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.85)]'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                    </div>

                    <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
                      {chap.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {chap.desc}
                    </p>

                    <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap gap-2">
                      {chap.metrics.map((m) => (
                        <span
                          key={m}
                          className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-slate-700 dark:text-slate-300"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Right Sticky Visual Morphing Stage */}
            <div className="lg:col-span-6 lg:sticky lg:top-28">
              <div className="rounded-3xl border border-blue-500/35 bg-[#0b101d] text-white p-6 sm:p-8 shadow-[0_30px_90px_-30px_rgba(37,99,235,0.45)] space-y-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    <PaperLinkLogo size="sm" animated={false} />
                    <div>
                      <div className="font-mono text-[11px] font-bold text-sky-400">
                        ACTIVE STAGE · 0{activeChapterIdx + 1} / 04
                      </div>
                      <div className="font-display text-lg font-bold text-white">
                        {activeChapter.nodeTitle}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-lg border border-sky-400/40 bg-blue-500/20 px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-300">
                    {activeChapter.nodeStatus}
                  </span>
                </div>

                {/* Morphing Animated Pipeline Nodes */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeChapter.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.24, ease: EASE_OUT_QUINT }}
                    className="space-y-4"
                  >
                    <div className="rounded-2xl border border-blue-500/35 bg-[#070912] p-5 space-y-4">
                      <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                        <span>Routing Graph Execution</span>
                        <span className="text-emerald-400 font-semibold">100% Client-Side</span>
                      </div>

                      <div className="space-y-2.5">
                        {activeChapter.branches.map((branch, bIdx) => (
                          <motion.div
                            key={branch}
                            initial={{ opacity: 0, x: -12 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.22, delay: bIdx * 0.06 }}
                            className="flex items-center justify-between rounded-xl border border-white/10 bg-[#10182b] px-4 py-3"
                          >
                            <div className="flex items-center gap-3">
                              <span className="grid h-7 w-7 place-items-center rounded-lg bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] font-mono text-xs font-bold text-white">
                                {bIdx + 1}
                              </span>
                              <span className="text-sm font-bold text-white">{branch}</span>
                            </div>
                            <span className="font-mono text-[11px] text-emerald-400">READY</span>
                          </motion.div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-slate-400">
                        Explore chapter inside live app:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          activeChapterIdx === 0
                            ? onNavigate('studio')
                            : activeChapterIdx === 1
                            ? onOpenPdfTool('pdf-edit')
                            : activeChapterIdx === 2
                            ? onOpenImageTool('bg-remove')
                            : onOpenPdfTool('pdf-invoice')
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] hover:opacity-95 px-4 py-2 text-xs font-bold text-white shadow-md transition-opacity cursor-pointer"
                      >
                        <span>Open Live Workspace</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 5. SCROLL-PARALLAX STUDIO SHOWCASE (COVER STUDIO + 80MM RECEIPT)  */}
        {/* ================================================================= */}
        <section
          ref={studioShowcaseRef}
          aria-labelledby="studio-band-heading"
          className="bg-white dark:bg-[#0b101d] border-y border-slate-200/90 dark:border-white/10 py-20 lg:py-28 transition-colors"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, ease: EASE_OUT_QUINT }}
              className="max-w-3xl"
            >
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 mb-2.5">
                Design Studio &amp; Dual Billing Pair
              </p>
              <h2
                id="studio-band-heading"
                className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Executive QR covers &amp; monochrome 80mm thermal receipts built pixel-sharp.
              </h2>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Every layout mirrors real physical print geometry before export—so printed covers align cleanly with binders and thermal counter slips print crisp pure black-on-white.
              </p>
            </motion.div>

            {/* Parallax Dual Surface Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-20 lg:gap-8 items-start">
              {/* Card 1: QR Cover Sheet Preview with Animated Laser Sweep */}
              <motion.div
                style={{ y: cardLiftLeft }}
                data-cursor="robot"
                data-cursor-label="Cover Studio"
                className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-white/12 bg-slate-50/90 dark:bg-[#0f172a] p-6 sm:p-8 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.16)] dark:shadow-[0_24px_70px_-24px_rgba(0,0,0,0.75)] space-y-6"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-sky-400">
                      01 · QR COVER STUDIO (/STUDIO)
                    </span>
                    <h3 className="font-display text-2xl font-extrabold text-slate-950 dark:text-white mt-1">
                      Printed Binder + Live Cloud Bridge
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('studio')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 dark:bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-bold text-white transition-colors cursor-pointer shrink-0"
                  >
                    <span>Try Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Live Cover Mockup Canvas */}
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#090d16] p-6 relative overflow-hidden">
                  <div className="flex items-center justify-between mb-6">
                    <PaperLinkLogo size="sm" showWordmark animated={false} />
                    <span className="rounded-md border border-blue-500/30 bg-blue-50 dark:bg-blue-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-blue-700 dark:text-sky-300">
                      CONFIDENTIAL · A4
                    </span>
                  </div>
                  <div className="space-y-2 max-w-md">
                    <div className="font-display text-xl font-extrabold text-slate-950 dark:text-white">
                      Annual Architecture &amp; Compliance Dossier
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Prepared by Team Terminators · Auto-synced with Google Drive Revision v4.2.
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-slate-950 dark:text-white">
                        Scan QR for Live Soft Copy
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        Updates in Drive without reprinting
                      </div>
                    </div>
                    {/* QR Box with Animated Scanner Laser Beam */}
                    <div className="relative rounded-xl border-2 border-blue-600 dark:border-sky-400 bg-white p-2 shrink-0 overflow-hidden">
                      <QrCode className="w-10 h-10 text-slate-950" />
                      <motion.span
                        aria-hidden="true"
                        animate={{ y: [-4, 44, -4] }}
                        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-blue-500 shadow-[0_0_8px_#38bdf8]"
                      />
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Card 2: 3-Step A4 Invoice + 80mm Monochrome Thermal Receipt */}
              <motion.div
                style={{ y: cardLiftRight }}
                data-cursor="robot"
                data-cursor-label="80mm Receipt"
                className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-white/12 bg-slate-50/90 dark:bg-[#0f172a] p-6 sm:p-8 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.16)] dark:shadow-[0_24px_70px_-24px_rgba(0,0,0,0.75)] space-y-6"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-sky-400">
                      02 · 3-STEP INVOICE &amp; 80MM SLIP
                    </span>
                    <h3 className="font-display text-2xl font-extrabold text-slate-950 dark:text-white mt-1">
                      Same Customer · Both A4 &amp; 80mm POS
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPdfTool('pdf-invoice')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] px-3.5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-95 cursor-pointer shrink-0"
                  >
                    <span>Open Billing</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Live 80mm Thermal B&W Receipt Preview */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-5 space-y-2.5">
                    {[
                      ['Step 1', 'Company Brand & Currency'],
                      ['Step 2', 'Client Vault + Catalog Items'],
                      ['Step 3', 'A4 PDF + 80mm Print & PNG'],
                    ].map(([st, desc], sIdx) => (
                      <motion.div
                        key={st}
                        initial={{ opacity: 0, x: -10 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, amount: 0.4 }}
                        transition={{ duration: 0.3, delay: sIdx * 0.08 }}
                        className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#090d16] p-3"
                      >
                        <div className="font-mono text-[11px] font-bold text-blue-600 dark:text-sky-400">
                          {st}
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                          {desc}
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  {/* Pure Black & White 80mm Receipt Card */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 0.4, ease: EASE_OUT_QUINT }}
                    className="sm:col-span-7 mx-auto w-full max-w-[260px] rounded-xl border-2 border-black bg-white text-black p-4 font-mono text-[11px] shadow-md"
                  >
                    <div className="text-center border-b border-dashed border-black pb-2.5">
                      <div className="font-extrabold text-sm tracking-tight">METRO STUDIO POS</div>
                      <div className="text-[10px]">80MM B&amp;W THERMAL RECEIPT</div>
                    </div>
                    <div className="py-2.5 space-y-1 border-b border-dashed border-black">
                      <div className="flex justify-between">
                        <span>Client:</span>
                        <span className="font-bold">A. Rahman</span>
                      </div>
                      <div className="flex justify-between">
                        <span>INV #:</span>
                        <span>INV-4092</span>
                      </div>
                    </div>
                    <div className="py-2.5 space-y-1 border-b border-dashed border-black">
                      <div className="flex justify-between">
                        <span>Cover Print x2</span>
                        <span>$40.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>ID Sheet 300DPI</span>
                        <span>$15.00</span>
                      </div>
                    </div>
                    <div className="pt-2.5 flex justify-between font-extrabold text-xs">
                      <span>TOTAL PAID</span>
                      <span>$55.00</span>
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 6. INTERACTIVE CROSS-TOOL PIPELINE RECIPE SIMULATOR               */}
        {/* ================================================================= */}
        <section
          aria-labelledby="recipes-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24 space-y-10"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 mb-2">
                Cross-Tool Automation Pipelines
              </p>
              <h2
                id="recipes-heading"
                className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white"
              >
                Watch outputs flow seamlessly from one engine to the next.
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {PIPELINE_RECIPES.map((rec) => {
                const active = rec.id === activeRecipeId;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => setActiveRecipeId(rec.id)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] text-slate-700 dark:text-slate-300 hover:border-blue-500/50'
                    }`}
                  >
                    {rec.label}
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={selectedRecipe.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: EASE_OUT_QUINT }}
              className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-6 sm:p-8 shadow-sm space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-white/10 pb-5">
                <p className="text-sm text-slate-600 dark:text-slate-300">{selectedRecipe.subtitle}</p>
                <button
                  type="button"
                  data-cursor="robot"
                  data-cursor-label="Run Pipeline"
                  onClick={() =>
                    selectedRecipe.onRun({ onNavigate, onOpenPdfTool, onOpenImageTool })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <span>{selectedRecipe.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {selectedRecipe.steps.map((st, idx) => (
                  <motion.div
                    key={st.num}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: idx * 0.08 }}
                    className="relative rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#11192d] p-5"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono text-xs font-bold text-blue-600 dark:text-sky-400">
                        NODE {st.num}
                      </span>
                      <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-sky-400" />
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                      {st.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {st.detail}
                    </p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </section>

        {/* ================================================================= */}
        {/* 7. ANIMATED INTERACTIVE FULL TOOLKIT BENTO DIRECTORY              */}
        {/* ================================================================= */}
        <section
          aria-labelledby="bento-toolkit-heading"
          className="border-t border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#090d18] py-20 lg:py-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 mb-2">
                  Complete Workspace Architecture
                </p>
                <h2
                  id="bento-toolkit-heading"
                  className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white"
                >
                  Click any utility below to launch directly inside the workspace.
                </h2>
              </div>

              <div className="inline-grid grid-cols-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-1 self-start md:self-auto shrink-0">
                {[
                  { id: 'pdf' as const, label: 'PDF & Office' },
                  { id: 'media' as const, label: 'Image & Video' },
                  { id: 'ai' as const, label: 'AI & Chrome' },
                ].map((tab) => {
                  const active = activeToolkitCat === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveToolkitCat(tab.id)}
                      className={`relative px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="marketingToolkitPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-[linear-gradient(135deg,#2563eb,#1d4ed8)]"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence mode="wait">
              {activeToolkitCat === 'pdf' && (
                <motion.div
                  key="cat-pdf"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
                >
                  {[
                    { id: 'pdf-edit' as PdfToolTab, label: 'Visual PDF Editor', desc: 'Text, shapes, ink, images & whiteout', icon: Edit3 },
                    { id: 'pdf-invoice' as PdfToolTab, label: 'Invoice & 80mm Receipt', desc: 'Dual A4 PDF + monochrome POS slip', icon: Receipt },
                    { id: 'pdf-letterhead' as PdfToolTab, label: 'Company Letterhead', desc: '12+ executive stationery templates', icon: FileCheck2 },
                    { id: 'pdf-cv' as PdfToolTab, label: 'CV & Resume Designer', desc: '20 layouts with DOCX & PDF export', icon: Briefcase },
                    { id: 'pdf-certificate' as PdfToolTab, label: 'Certificates + Bulk ZIP', desc: '20 themes + CSV/Excel automation', icon: Stamp },
                    { id: 'word-to-pdf' as PdfToolTab, label: 'Word <-> PDF Converter', desc: 'Bidirectional editable .docx engine', icon: FileType2 },
                    { id: 'excel-to-pdf' as PdfToolTab, label: 'Excel & PPT Converters', desc: 'Clean tables, slide decks & PNGs', icon: FileSpreadsheet },
                    { id: 'pdf-compress' as PdfToolTab, label: 'Compress & Protect PDF', desc: 'Live target MB slider + passwords', icon: Minimize2 },
                    { id: 'pdf-merge' as PdfToolTab, label: 'Merge & Split PDF', desc: 'Combine files or extract custom pages', icon: Layers },
                    { id: 'pdf-scan-crop' as PdfToolTab, label: 'Auto-Scan & Watermark Clean', desc: 'Flatten shadows & clear marks', icon: ScanLine },
                    { id: 'pdf-sign' as PdfToolTab, label: 'Sign & Official Stamp', desc: 'Saved signatures & rubber seals', icon: PenTool },
                    { id: 'pdf-to-image' as PdfToolTab, label: 'PDF to 3x Image + ZIP', desc: 'High-DPI PNG/JPG/WebP export', icon: FileImage },
                  ].map((tool, idx) => {
                    const Icon = tool.icon;
                    return (
                      <motion.button
                        key={tool.id}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: idx * 0.025 }}
                        whileHover={{ y: -3 }}
                        data-cursor="robot"
                        data-cursor-label={tool.label}
                        onClick={() => onOpenPdfTool(tool.id)}
                        className="group text-left rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#0d1424] hover:border-blue-500/65 p-5 transition-all cursor-pointer shadow-xs"
                      >
                        <div className="w-9 h-9 rounded-xl bg-blue-500/12 text-blue-600 dark:text-sky-400 flex items-center justify-center mb-3.5 group-hover:scale-105 transition-transform">
                          <Icon className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                          {tool.label}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                          {tool.desc}
                        </p>
                      </motion.button>
                    );
                  })}
                </motion.div>
              )}

              {activeToolkitCat === 'media' && (
                <motion.div
                  key="cat-media"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
                >
                  {[
                    { id: 'passport-photo' as ImageToolTab, label: '300 DPI Passport Studio', desc: 'Auto face crop, outfits & visa sizes', icon: UserSquare2 },
                    { id: 'bg-remove' as ImageToolTab, label: 'AI Background Remover', desc: 'Instant transparent PNG & cover logo', icon: Eraser },
                    { id: 'bulk-bg-remove' as ImageToolTab, label: 'Bulk BG Remover ZIP', desc: 'Batch product cutouts in one click', icon: LayoutGrid },
                    { id: 'quality-enhance' as ImageToolTab, label: '2x / 4x Vector Upscaler', desc: 'Denoise & sharpen blurry artwork', icon: Wand2 },
                    { id: 'video-watermark' as ImageToolTab, label: 'Video Watermark Studio', desc: 'Stamp logos + auto BG removal', icon: Stamp },
                    { id: 'video-enhance' as ImageToolTab, label: 'Video 4K HDR Enhancer', desc: 'Clarity, HDR tone & crisp export', icon: Film },
                    { id: 'video-trim' as ImageToolTab, label: 'Trim, Crop & Video Shrink', desc: '9:16 Reels framing & size compress', icon: Scissors },
                    { id: 'photo-batch' as ImageToolTab, label: 'Photo Batch, Crop & Convert', desc: 'Resize, redact & PNG/JPG/WebP/ICO', icon: ImagePlus },
                  ].map((tool, idx) => {
                    const Icon = tool.icon;
                    return (
                      <motion.button
                        key={tool.id}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: idx * 0.03 }}
                        whileHover={{ y: -3 }}
                        data-cursor="robot"
                        data-cursor-label={tool.label}
                        onClick={() => onOpenImageTool(tool.id)}
                        className="group text-left rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#0d1424] hover:border-blue-500/65 p-5 transition-all cursor-pointer shadow-xs"
                      >
                        <div className="w-9 h-9 rounded-xl bg-blue-500/12 text-blue-600 dark:text-sky-400 flex items-center justify-center mb-3.5 group-hover:scale-105 transition-transform">
                          <Icon className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                          {tool.label}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                          {tool.desc}
                        </p>
                      </motion.button>
                    );
                  })}
                </motion.div>
              )}

              {activeToolkitCat === 'ai' && (
                <motion.div
                  key="cat-ai"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  {[
                    {
                      title: 'PaperLink AI Full Workspace (/ai)',
                      desc: 'Dedicated intelligent copilot for drafting covers, inspecting documents & running automated workflows.',
                      icon: Bot,
                      onClick: () => onNavigate('ai'),
                    },
                    {
                      title: 'LinkedIn & ATS Analyzer',
                      desc: 'Evaluate headlines, resume match keywords, and recruiter readability locally.',
                      icon: Presentation,
                      onClick: () => onOpenPdfTool('ai-linkedin'),
                    },
                    {
                      title: 'Humanizer, Grammar & Translator',
                      desc: 'Polish tone, clear mechanical phrasing & translate multi-page text smoothly.',
                      icon: Sparkles,
                      onClick: () => onOpenPdfTool('ai-humanizer'),
                    },
                    {
                      title: 'Bulk Assignments AI-OCR Grading',
                      desc: 'Run optical recognition on scanned student submissions against structured rubrics.',
                      icon: Crop,
                      onClick: () => onOpenPdfTool('ai-assignments'),
                    },
                    {
                      title: 'Document Summarizer & Protect',
                      desc: 'Distill executive highlights or password-lock PDF packages locally.',
                      icon: Lock,
                      onClick: () => onOpenPdfTool('ai-summarize'),
                    },
                    {
                      title: 'PaperLink Mini Chrome Extension',
                      desc: 'Quick convert, resize, inspect metadata & extract tab text right inside Chrome.',
                      icon: Puzzle,
                      onClick: () => {
                        const a = document.createElement('a');
                        a.href = CHROME_EXTENSION_URL;
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                        a.click();
                      },
                    },
                  ].map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <motion.button
                        key={item.title}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: idx * 0.03 }}
                        whileHover={{ y: -3 }}
                        onClick={item.onClick}
                        className="group text-left rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#0d1424] hover:border-blue-500/65 p-5 transition-all cursor-pointer shadow-xs"
                      >
                        <div className="w-9 h-9 rounded-xl bg-blue-500/12 text-blue-600 dark:text-sky-400 flex items-center justify-center mb-3.5">
                          <Icon className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                          {item.desc}
                        </p>
                      </motion.button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 8. LIVE OBSERVABILITY & ZERO-UPLOAD TRACE STREAM BAND             */}
        {/* ================================================================= */}
        <section
          aria-labelledby="observability-heading"
          className="border-t border-slate-200/80 dark:border-white/10 bg-[#0b101d] text-white py-20 lg:py-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              className="lg:col-span-5 space-y-4"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.45, ease: EASE_OUT_QUINT }}
            >
              <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-sky-400">
                <Terminal className="w-4 h-4" />
                <span>OBSERVABILITY &amp; ZERO-UPLOAD PROOF</span>
              </div>
              <h2
                id="observability-heading"
                className="font-display text-3xl sm:text-4xl font-extrabold text-white"
              >
                Every export runs under transparent local verification.
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Track every pipeline transformation inside your session—from dynamic Google Drive QR bindings to monochrome 80mm thermal renders—without waiting in remote server queues.
              </p>

              <div className="flex flex-wrap gap-2 pt-2">
                {(['ALL', 'QR_SYNC', '80MM_POS', 'WASM_MEDIA'] as const).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setLogFilter(tag)}
                    className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                      logFilter === tag
                        ? 'bg-blue-600 text-white'
                        : 'border border-white/15 bg-white/[0.04] text-slate-300 hover:text-white'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </motion.div>

            <div className="lg:col-span-7 space-y-3">
              {filteredLogs.map((log, idx) => (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: 14 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.32, delay: idx * 0.06, ease: EASE_OUT_QUINT }}
                  className="rounded-2xl border border-white/12 bg-[#11192d] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="text-emerald-400 font-bold">OK</span>
                      <span className="text-slate-400 tabular-nums">{log.ts}</span>
                      <span className="rounded bg-blue-500/20 px-2 py-0.5 text-sky-300">
                        {log.type}
                      </span>
                    </div>
                    <div className="font-display text-sm sm:text-base font-bold text-white">
                      {log.title}
                    </div>
                    <p className="text-xs text-slate-300">{log.detail}</p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0 hidden sm:block" />
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 9. ANIMATED PLATFORM COMPARISON & COMPANION SPOTLIGHT             */}
        {/* ================================================================= */}
        <section
          aria-labelledby="comparison-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24 space-y-10"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400 mb-2">
                Why Teams Switch to PaperLink
              </p>
              <h2
                id="comparison-heading"
                className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white"
              >
                Replace 6 disconnected utilities with one private operating hub.
              </h2>
            </div>

            <div className="hidden sm:flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] px-4 py-3">
              <MiniAiRobot
                variant="topbar"
                expressionOverride="dance"
                popupPlacement="below-left"
                externalPopup={null}
                sizeClassName="w-10 h-10 overflow-visible"
              />
              <div className="text-xs">
                <div className="font-bold text-slate-950 dark:text-white">PaperLink AI Ready</div>
                <button
                  type="button"
                  onClick={() => onNavigate('ai')}
                  className="text-blue-600 dark:text-sky-400 font-semibold hover:underline cursor-pointer"
                >
                  Open Assistant -&gt;
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                legacy: 'Server-Upload PDF Websites',
                modern: '100% Client RAM Processing',
                desc: 'Keep sensitive IDs, legal PDFs, and spreadsheets completely off third-party conversion queues.',
              },
              {
                legacy: 'Separate POS & A4 Invoice Tools',
                modern: '3-Step Dual Invoice + 80mm Receipt',
                desc: 'Enter customer and items once; download full A4 tax invoice and 80mm B&W thermal slip together.',
              },
              {
                legacy: 'Static Printed Binders',
                modern: 'Dynamic Google Drive QR Covers',
                desc: 'Swap underlying PDF revisions in Drive anytime while printed cover QR codes stay valid.',
              },
            ].map((row, idx) => (
              <motion.div
                key={row.modern}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.38, delay: idx * 0.08, ease: EASE_OUT_QUINT }}
                className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b101d] p-6 space-y-3"
              >
                <div className="text-xs font-mono text-slate-400 line-through">{row.legacy}</div>
                <div className="font-display text-lg font-extrabold text-blue-600 dark:text-sky-400">
                  {row.modern}
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {row.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ================================================================= */}
        {/* 10. QUICK ANSWERS FAQ ACCORDION                                   */}
        {/* ================================================================= */}
        <section
          aria-labelledby="marketing-faq-heading"
          className="border-t border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-[#0b101d]/80 py-16 lg:py-20"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="text-center space-y-2">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                Platform Questions
              </p>
              <h2
                id="marketing-faq-heading"
                className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white"
              >
                Everything Teams Ask Before Adopting PaperLink
              </h2>
            </div>

            <div className="space-y-3">
              {HOME_SEO_FAQS.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f172a] px-5 py-4 transition-colors open:border-blue-500/50"
                >
                  <summary className="flex items-center justify-between gap-4 list-none cursor-pointer font-display text-sm sm:text-base font-bold text-slate-950 dark:text-white [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <ChevronDown className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 11. GRAND FINALE 10-PAGE DOCUMENTATION PDF KIT & FANNED STACK     */}
        {/* ================================================================= */}
        <section
          ref={docsSectionRef}
          id="marketing-documentation-pdf"
          aria-labelledby="doc-pdf-heading"
          className="border-t border-slate-200/80 dark:border-white/10 py-20 lg:py-28"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-3xl border border-blue-500/40 bg-[#0b101d] text-white p-7 sm:p-10 lg:p-14 overflow-hidden shadow-[0_32px_100px_-30px_rgba(37,99,235,0.45)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-600/28 blur-[95px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-sky-500/20 blur-[95px]"
              />

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 space-y-5">
                  <div className="inline-flex items-center gap-2.5">
                    <PaperLinkLogo size="xs" animated={false} />
                    <span className="font-mono text-xs font-bold text-sky-300">
                      COMPLETE 10-PAGE DOCUMENTATION BROCHURE
                    </span>
                  </div>

                  <h2
                    id="doc-pdf-heading"
                    className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white"
                    style={{ textWrap: 'balance' }}
                  >
                    Share all of PaperLink in one 10-page illustrated PDF manual.
                  </h2>

                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    Features the exact PaperLink logo used on this page, a live scannable QR code, architecture diagrams, 3-step Invoice &amp; 80mm receipt specs, AI/Extension guides, and every route across Pages 1–10—ready for WhatsApp, Slack, LinkedIn, Email, or print.
                  </p>

                  <div className="grid grid-cols-2 gap-2.5 text-xs font-mono text-slate-200 pt-1">
                    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                      Pages 1–3: Cover Studio &amp; Security
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                      Pages 4–6: 80mm POS, PDF &amp; Office
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                      Pages 7–8: 4K Media, ID &amp; AI Suite
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                      Pages 9–10: Chrome Mini &amp; Routes
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <LiquidCrystalButton
                      variant="primary"
                      data-cursor="robot"
                      data-cursor-label="Save 10-Page PDF"
                      onClick={handleDownloadDocumentationPdf}
                      disabled={isDownloadingPdf}
                      className="px-6 py-3.5 rounded-xl text-sm font-bold gap-2 shadow-[0_14px_34px_-8px_rgba(37,99,235,0.75)]"
                    >
                      {isDownloadingPdf ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : pdfDownloaded ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <BookOpen className="w-4 h-4" />
                      )}
                      <span>
                        {isDownloadingPdf
                          ? 'Generating 10 Pages...'
                          : pdfDownloaded
                          ? 'Saved 10-Page PDF!'
                          : 'Download 10-Page Documentation (PDF)'}
                      </span>
                    </LiquidCrystalButton>

                    <button
                      type="button"
                      data-cursor="robot"
                      data-cursor-label="Copy URL"
                      onClick={handleCopyShareLink}
                      className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl border border-white/20 bg-white/[0.06] hover:bg-white/[0.12] text-sm font-semibold text-white transition-colors cursor-pointer"
                    >
                      {copiedShareLink ? (
                        <>
                          <Check className="w-4 h-4 text-sky-400" />
                          <span>Copied /marketing URL!</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4 text-sky-400" />
                          <span>Copy Shareable Link</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Right Animated 10-Page Fanned Stack Card */}
                <div className="lg:col-span-6 relative py-4 flex items-center justify-center">
                  <motion.div
                    aria-hidden="true"
                    style={{ rotate: stackRotateBack }}
                    className="hidden sm:block absolute w-[88%] h-[92%] rounded-2xl border border-blue-500/30 bg-[#10182b] shadow-2xl"
                  />
                  <motion.div
                    aria-hidden="true"
                    style={{ rotate: stackRotateMid }}
                    className="hidden sm:block absolute w-[92%] h-[94%] rounded-2xl border border-sky-400/35 bg-[#16223d] shadow-2xl"
                  />

                  <div
                    data-cursor="robot"
                    data-cursor-label="Click to Download"
                    onClick={handleDownloadDocumentationPdf}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void handleDownloadDocumentationPdf();
                      }
                    }}
                    className="relative z-10 w-full max-w-md rounded-2xl border border-white/20 bg-white text-slate-950 p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85)] transition-transform hover:-translate-y-1 cursor-pointer"
                  >
                    <div className="rounded-xl bg-[#0b101d] text-white p-4 border-b-2 border-blue-600 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <PaperLinkLogo
                          size="md"
                          showWordmark
                          animated={false}
                          className="[&_span]:text-white"
                        />
                        <p className="mt-2 font-display text-xs font-bold text-slate-200 truncate">
                          Official 10-Page Documentation Edition
                        </p>
                      </div>
                      <div className="shrink-0 rounded-lg bg-white p-1.5 border border-sky-400">
                        <QrCode className="w-8 h-8 text-slate-950" />
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                      {[
                        ['P. 01–03', 'Cover & Arch'],
                        ['P. 04–07', '80mm & Media'],
                        ['P. 08–10', 'AI & Routes'],
                      ].map(([pg, label]) => (
                        <div key={pg} className="rounded-lg bg-slate-50 border border-slate-200 p-2">
                          <div className="font-mono text-[10px] font-bold text-blue-600">{pg}</div>
                          <div className="text-[11px] font-bold text-slate-900 mt-0.5">{label}</div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                      <span className="font-mono truncate">{DOC_PDF_FILENAME}</span>
                      <span className="inline-flex items-center gap-1 text-blue-600 font-bold shrink-0">
                        <span>10 Pages · Save</span>
                        <Download className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 12. MULTI-COLUMN FOOTER MATCHING PAPERLINK THEME                  */}
        {/* ================================================================= */}
        <footer className="border-t border-slate-200/80 dark:border-white/10 bg-slate-50/85 dark:bg-[#090d18] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-12 gap-8 text-xs text-slate-600 dark:text-slate-400">
            <div className="md:col-span-5 space-y-3">
              <PaperLinkLogo size="sm" showWordmark animated={false} />
              <p className="leading-relaxed max-w-sm">
                One unified workspace to bridge printed paper, Google Drive QRs, 3-step A4 + 80mm billing, Office conversions, and 4K local media.
              </p>
              <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Developed by Team Terminators · Lead: Atif Ubed, Sufyan Ali, Muhammad Bilal, Muhammad Arham, Manahil Shamsi
              </p>
            </div>

            <div className="md:col-span-2 space-y-2.5">
              <div className="font-mono text-[11px] font-bold uppercase text-slate-950 dark:text-white">
                Platform
              </div>
              <div className="flex flex-col gap-2 items-start">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  Home Workspace
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('studio')}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  QR Cover Studio
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('ai')}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  PaperLink AI
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('review')}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  Community Reviews
                </button>
              </div>
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <div className="font-mono text-[11px] font-bold uppercase text-slate-950 dark:text-white">
                Popular Tools
              </div>
              <div className="flex flex-col gap-2 items-start">
                <button
                  type="button"
                  onClick={() => onOpenPdfTool('pdf-invoice')}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  Invoice &amp; 80mm Receipt
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPdfTool('pdf-edit')}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  Visual PDF Editor
                </button>
                <button
                  type="button"
                  onClick={() => onOpenImageTool('passport-photo')}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  300 DPI Passport ID
                </button>
                <button
                  type="button"
                  onClick={() => onOpenImageTool('video-watermark')}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  Video Watermark &amp; 4K
                </button>
              </div>
            </div>

            <div className="md:col-span-2 space-y-2.5">
              <div className="font-mono text-[11px] font-bold uppercase text-slate-950 dark:text-white">
                Trust &amp; Legal
              </div>
              <div className="flex flex-col gap-2 items-start">
                <button
                  type="button"
                  onClick={() => (onOpenLegal ? onOpenLegal('privacy') : onNavigate('privacy'))}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => (onOpenLegal ? onOpenLegal('terms') : onNavigate('terms'))}
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  Terms of Service
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenLegal ? onOpenLegal('extensionpolicy') : onNavigate('extensionpolicy')
                  }
                  className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  Extension Privacy
                </button>
                {onOpenConsentSettings && (
                  <button
                    type="button"
                    onClick={onOpenConsentSettings}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Cookie Settings
                  </button>
                )}
              </div>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
};
