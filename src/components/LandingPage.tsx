import React, { Suspense, lazy, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Crop,
  Droplets,
  Edit3,
  Eraser,
  ExternalLink,
  EyeOff,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileType2,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Images,
  Layers,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  PenTool,
  Presentation,
  Printer,
  Puzzle,
  QrCode,
  Receipt,
  RefreshCw,
  ScanLine,
  Scissors,
  ShieldCheck,
  Sliders,
  Stamp,
  Table2,
  UploadCloud,
  UserSquare2,
  Wand2,
  Building2,
  Briefcase,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { AppView } from './Navbar';
import { PdfToolTab } from './PdfToolsPanel';
import { ImageToolTab } from './ImageToolsPanel';
const FeedbackSection = lazy(() =>
  import('./FeedbackSection').then((m) => ({ default: m.FeedbackSection }))
);
import { NeonGlowMode } from './SettingsModal';
import { LiquidCrystalButton, LiquidCrystalCard } from './LiquidCrystal';
import { HeroLauncherCards } from './HeroLauncherCards';
import { HeroMarketingVideo } from './HeroMarketingVideo';
import { MiniAiRobot } from './MiniAiRobot';
import { PaperLinkLogo } from './PaperLinkLogo';
import { HOME_SEO_FAQS } from '../constants/routeMeta';

interface LandingPageProps {
  onNavigate: (view: AppView | 'batch' | 'library') => void;
  onOpenPdfTool: (tool: PdfToolTab) => void;
  onOpenImageTool: (tool: ImageToolTab) => void;
  onOpenLegal?: (page: 'privacy' | 'terms' | 'refund' | 'extensionpolicy') => void;
  onOpenConsentSettings?: () => void;
  neonGlowMode?: NeonGlowMode;
  user: User | null;
  accessToken: string | null;
  onLogin: () => void;
  onReconnectWithConsent: () => void;
  isLoggingIn?: boolean;
  feedbackSheetUrl: string;
  onChangeFeedbackSheetUrl: (url: string) => void;
  feedbackWebhookUrl: string;
  onChangeFeedbackWebhookUrl: (url: string) => void;
  onTaskComplete?: (info: { headline: string; subtext: string; statusLabel?: string }) => void;
}

const EASE_OUT_QUINT = [0.22, 1, 0.36, 1] as const;
const CHROME_EXTENSION_URL =
  'https://chromewebstore.google.com/detail/paperlink-mini-pdf-image/hihihdajfamblhemnmboanfdfegfhocj';

const PDF_OFFICE_TOOLS: Array<{
  id: PdfToolTab;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'pdf-to-word', title: 'PDF to Word', desc: 'Editable .docx text or layout export.', icon: FileType2 },
  { id: 'word-to-pdf', title: 'Word to PDF', desc: 'Convert .docx into paginated PDF.', icon: FileText },
  { id: 'ppt-to-pdf', title: 'PPT to PDF', desc: 'Turn .pptx decks into print PDFs.', icon: Presentation },
  { id: 'ppt-to-image', title: 'PPT to Image', desc: 'Export slides as HD PNG/JPG + ZIP.', icon: ImageIcon },
  { id: 'excel-to-pdf', title: 'Excel to PDF', desc: 'Convert .xlsx/.csv into clean tables.', icon: FileSpreadsheet },
  { id: 'excel-to-image', title: 'Excel to Image', desc: 'Render sheets to crisp table cards.', icon: ImageIcon },
  { id: 'pdf-to-excel', title: 'PDF to Excel', desc: 'Extract tables to .xlsx or .csv.', icon: Table2 },
  { id: 'pdf-to-ppt', title: 'PDF to PPT', desc: 'Build .pptx decks from PDF sheets.', icon: Presentation },
  { id: 'pdf-merge', title: 'PDF Merge', desc: 'Combine multiple PDFs in sequence.', icon: Layers },
  { id: 'pdf-compress', title: 'PDF Compress', desc: 'Live size slider before shrinking.', icon: Minimize2 },
  { id: 'pdf-split', title: 'Split & Extract', desc: 'Extract custom ranges or burst pages.', icon: Scissors },
  { id: 'pdf-edit', title: 'PDF Editor', desc: 'Resizeable text, images, whiteout & ink.', icon: Edit3 },
  { id: 'pdf-letterhead', title: 'Company Letterhead', desc: '12+ pro stationery templates & brand PDFs.', icon: Building2 },
  { id: 'pdf-invoice', title: 'Invoice & Receipt', desc: 'Generate both together, auto-fill & share PNG.', icon: Receipt },
  { id: 'pdf-cv', title: 'CV & Resume Designer', desc: '20 structured templates with PDF & DOCX export.', icon: Briefcase },
  { id: 'pdf-sign', title: 'Sign & Stamp', desc: 'Add signatures or official rubber stamps.', icon: PenTool },
  { id: 'pdf-protect', title: 'Protect / Unlock', desc: 'Lock with passwords or unlock PDFs.', icon: Lock },
  { id: 'pdf-organize', title: 'Organize Pages', desc: 'Rotate 90°, delete, and reorder sheets.', icon: LayoutGrid },
  { id: 'pdf-to-image', title: 'PDF to Image', desc: 'Up to 3× sharp PNG/JPG/WebP + ZIP.', icon: FileImage },
  { id: 'image-to-pdf', title: 'Images to PDF', desc: 'Combine scans into A4/Letter PDF.', icon: ImageIcon },
  { id: 'pdf-add-images', title: 'Add Pictures to PDF', desc: 'Place photos, IDs & logos onto pages.', icon: ImagePlus },
  { id: 'pdf-watermark-remove', title: 'PDF Watermark Remover', desc: 'Clean diagonal stamps & scanner logos.', icon: Droplets },
  { id: 'pdf-watermark-add', title: 'Watermark & Page #', desc: 'Stamp CONFIDENTIAL/DRAFT & page numbers.', icon: Stamp },
  { id: 'pdf-scan-crop', title: 'Crop & Auto-Scan PDF', desc: 'Crop phone photos, flatten shadows & remove watermarks.', icon: ScanLine },
];

const DESIGNER_IMAGE_TOOLS: Array<{
  id: ImageToolTab;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'video-watermark', title: 'Video Watermark Studio', desc: 'Stamp logos on videos with auto BG removal.', icon: Stamp },
  { id: 'video-enhance', title: 'Video Quality Enhancer', desc: 'Boost sharpness, HDR contrast & up to 4K HD.', icon: Film },
  { id: 'video-trim', title: 'Trim, Crop & Speed Video', desc: 'Lightweight clip cutter, 9:16 crop & speed.', icon: Scissors },
  { id: 'video-compress', title: 'Video Compress & Convert', desc: 'Master bitrate or shrink clips without blur.', icon: Minimize2 },
  { id: 'passport-photo', title: 'Passport Photo Maker', desc: 'Auto face crop, outfits, blue/white BG & 300 DPI sheets.', icon: UserSquare2 },
  { id: 'quality-enhance', title: 'Vector & Photo Enhancer', desc: '2x/4x HD upscale, edge sharpen & denoise.', icon: Wand2 },
  { id: 'bg-remove', title: 'Background Remover', desc: 'Strip backgrounds cleanly with split preview.', icon: Eraser },
  { id: 'bulk-bg-remove', title: 'Bulk BG Remover', desc: 'Batch-cut product shots into one ZIP.', icon: Layers },
  { id: 'photo-batch', title: 'Photo Batch Studio', desc: 'Looks, presets, frames, watermarks & ZIP.', icon: Images },
  { id: 'watermark-remove', title: 'Watermark Remover', desc: 'Brush or box erase unwanted text & logos.', icon: Droplets },
  { id: 'blur-redact', title: 'Blur & Redact', desc: 'Hide faces, phones & sensitive info.', icon: EyeOff },
  { id: 'grid-collage', title: 'Photo Grid / IDs', desc: 'Join ID front+back or photo collages.', icon: LayoutGrid },
  { id: 'pdf-to-image', title: 'PDF to Image', desc: 'Render PDF flyers into sharp images.', icon: FileImage },
  { id: 'resize', title: 'Image Resize', desc: 'Social, print & custom pixel presets.', icon: Maximize2 },
  { id: 'convert', title: 'Format Converter', desc: 'PNG, JPG, WebP, BMP & ICO Favicons.', icon: RefreshCw },
  { id: 'crop', title: 'Crop & Rotate', desc: 'Frame 1:1, 4:5, 16:9, rotate or flip.', icon: Crop },
  { id: 'compress', title: 'Image Compress', desc: 'Live size savings slider to WebP/JPG.', icon: Minimize2 },
  { id: 'filters', title: 'Filters & Palette', desc: 'Color grade & extract top 6 hex codes.', icon: Sliders },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  onOpenPdfTool,
  onOpenImageTool,
  onOpenLegal,
  onOpenConsentSettings,
  neonGlowMode = 'full',
  user,
  accessToken,
  feedbackSheetUrl,
  feedbackWebhookUrl,
  onTaskComplete,
}) => {
  const [isVideoExpanded, setIsVideoExpanded] = useState(false);
  const [heroCopySlide, setHeroCopySlide] = useState<1 | 2>(1);
  const [activeSuiteTab, setActiveSuiteTab] = useState<'pdf' | 'image'>('pdf');

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[var(--pl-bg)] text-zinc-900 dark:text-zinc-100 transition-colors overflow-x-clip">
        {/* ================================================================= */}
        {/* 1. ATMOSPHERIC HERO + DIRECT MARKETING VIDEO TOUR                 */}
        {/* ================================================================= */}
        <section aria-labelledby="hero-heading" className="relative overflow-hidden pt-6 pb-14 md:pt-10 md:pb-20">
          {/* Layered Subtle Grid + Radial Spotlight + Vertical Hairline Beams */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.42] dark:opacity-[0.28]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
              maskImage: 'radial-gradient(ellipse 80% 70% at 50% 25%, black 35%, transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 80% 70% at 50% 25%, black 35%, transparent 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[-120px] h-[520px] w-[760px] -translate-x-1/2 rounded-full opacity-25 dark:opacity-30 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(37,99,235,0.45) 0%, rgba(14,165,233,0.22) 45%, transparent 72%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute inset-y-0 left-[9%] w-px bg-gradient-to-b from-transparent via-blue-500/25 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute inset-y-0 right-[11%] w-px bg-gradient-to-b from-transparent via-sky-400/25 to-transparent"
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Proposition Column */}
              <div className={`${isVideoExpanded ? 'lg:col-span-6' : 'lg:col-span-7'} flex flex-col justify-center`}>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-mono tracking-wide text-blue-700 dark:text-blue-400 font-semibold">
                    Cover Studio · {PDF_OFFICE_TOOLS.length} PDF &amp; Office Tools · {DESIGNER_IMAGE_TOOLS.length} Image &amp; Video Tools
                  </p>

                  <div
                    role="group"
                    aria-label="Hero description view"
                    className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-100/90 dark:bg-[#0d1424]/90 shrink-0"
                  >
                    {([1, 2] as const).map((num) => {
                      const active = heroCopySlide === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setHeroCopySlide(num)}
                          aria-pressed={active}
                          aria-label={num === 1 ? 'Full workspace overview' : 'Quick workflow summary'}
                          className={`relative px-2.5 py-1 rounded-lg font-mono text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                            active
                              ? 'text-[var(--pl-cta-text)]'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="heroCopyModeTab"
                              transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                              className="absolute inset-0 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] shadow-xs"
                            />
                          )}
                          <span className="relative z-10">{num}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  {heroCopySlide === 1 ? (
                    <motion.div
                      key="hero-copy-1"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_QUINT }}
                    >
                      <h1
                        id="hero-heading"
                        className="font-display font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.08] mb-4"
                        style={{ fontSize: 'clamp(1.95rem, 3.25vw, 2.95rem)', textWrap: 'balance' }}
                      >
                        One Unified Workspace to Create, Edit &amp; Manage{' '}
                        <span className="bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-500 dark:from-blue-400 dark:via-sky-300 dark:to-cyan-300 bg-clip-text text-transparent">
                          All Your Documents.
                        </span>
                      </h1>

                      <p className="text-[15px] sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mb-6">
                        Create QR-linked Drive covers or offline Clean Covers, build Company Letterheads, A4 Invoices &amp; 80mm thermal receipts, CVs &amp; bulk Certificates, and use {PDF_OFFICE_TOOLS.length + DESIGNER_IMAGE_TOOLS.length} browser-private tools for PDF editing, Word/PPT/Excel conversions, AI page auto-scanning, video watermarking &amp; HD enhancement, Vector/Photo upscaling, AI background removal, batch export, passport ID profiles, and cloud Drive sync.
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="hero-copy-2"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_QUINT }}
                    >
                      <h1
                        id="hero-heading"
                        className="font-display font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.06] mb-4"
                        style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.45rem)', textWrap: 'balance' }}
                      >
                        Document workflows that{' '}
                        <span className="bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-500 dark:from-blue-400 dark:via-sky-300 dark:to-cyan-300 bg-clip-text text-transparent">
                          just work.
                        </span>
                      </h1>

                      <p className="text-[15px] sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-6">
                        Design QR-linked Google Drive covers, generate A4 invoices paired with 80mm thermal receipts, convert Word/Excel/PPT files, and edit photos or videos locally inside your browser.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Unboxed Trust Metadata Line */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400 mb-6 pb-5 border-b border-slate-200/80 dark:border-white/10">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                    <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    100% client-side processing
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>No watermarks on exports</span>
                  <span aria-hidden="true">·</span>
                  <span>Direct PDF &amp; Image chaining</span>
                </div>

                {/* Primary 3-Tile Workspace Launchers */}
                <HeroLauncherCards
                  onOpenCoverStudio={() => onNavigate('studio')}
                  onOpenPdfOffice={() => onOpenPdfTool('pdf-edit')}
                  onOpenImageTools={() => onOpenImageTool('bg-remove')}
                />
              </div>

              {/* Right Column: Studio Marketing Video Tour Only */}
              <div className={`${isVideoExpanded ? 'lg:col-span-6' : 'lg:col-span-5'} relative flex items-center justify-center`}>
                <HeroMarketingVideo
                  onNavigate={onNavigate}
                  onOpenPdfTool={onOpenPdfTool}
                  onOpenImageTool={onOpenImageTool}
                  neonGlowMode={neonGlowMode}
                  isExpanded={isVideoExpanded}
                  onToggleExpand={() => setIsVideoExpanded((v) => !v)}
                />
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 2. ASYMMETRIC BENTO SHOWCASE (CAPABILITY GRID)                   */}
        {/* ================================================================= */}
        <section aria-labelledby="capabilities-heading" className="relative border-t border-slate-200/80 dark:border-white/10 py-14 md:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-mono tracking-wide text-blue-600 dark:text-blue-400 font-semibold mb-2">
                Core Capabilities
              </p>
              <h2
                id="capabilities-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Built to ship finished documents.{' '}
                <span className="bg-gradient-to-r from-blue-600 to-sky-500 dark:from-blue-400 dark:to-cyan-300 bg-clip-text text-transparent">
                  Zero file uploads required.
                </span>
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                Every utility shares one workspace — chain conversions cleanly without bouncing between dozens of websites.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Bento Card 1 (Marquee Wide): Dual Invoice + 80mm Receipt */}
              <div className="group relative lg:col-span-2 overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0d1424]/75 backdrop-blur-md p-6 transition-all hover:border-blue-500/45">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-500/60 to-transparent"
                />
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 max-w-sm">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                      <Receipt className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                      Invoice + 80mm B&amp;W Receipt Together
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      3-step builder auto-fills saved clients and reusable item catalogs, prints direct 80mm thermal slips, and shares PNGs over WhatsApp or Email.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenPdfTool('pdf-invoice')}
                      className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <span>Open Invoice Builder</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Clean Stylized A4 + 80mm Dual Mini Graphic */}
                  <div className="shrink-0 flex items-end gap-2.5 self-end sm:self-center pt-2 sm:pt-0" aria-hidden="true">
                    <div className="w-24 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-zinc-900 p-2.5 shadow-sm space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="w-8 h-2 rounded bg-blue-600" />
                        <div className="w-5 h-1.5 rounded bg-slate-200 dark:bg-zinc-700" />
                      </div>
                      <div className="h-1.5 w-full rounded bg-slate-100 dark:bg-zinc-800" />
                      <div className="h-1.5 w-3/4 rounded bg-slate-100 dark:bg-zinc-800" />
                      <div className="pt-1 border-t border-slate-100 dark:border-zinc-800 flex justify-between">
                        <div className="w-6 h-1.5 rounded bg-slate-300 dark:bg-zinc-600" />
                        <div className="w-7 h-2 rounded bg-blue-600/80" />
                      </div>
                    </div>
                    <div className="w-16 rounded-md border border-dashed border-zinc-400 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-950 p-2 font-mono text-[8px] text-zinc-800 dark:text-zinc-200 space-y-1 shadow-sm">
                      <div className="text-center font-bold border-b border-dashed border-zinc-300 dark:border-zinc-700 pb-0.5">
                        80mm B&amp;W
                      </div>
                      <div className="flex justify-between tabular-nums">
                        <span>Item</span>
                        <span>$150</span>
                      </div>
                      <div className="border-t border-dashed border-zinc-300 dark:border-zinc-700 pt-0.5 flex justify-between font-bold tabular-nums">
                        <span>PAID</span>
                        <span>$150</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bento Card 2: Zero-Upload Privacy */}
              <button
                type="button"
                onClick={() => onOpenPdfTool('pdf-edit')}
                className="group text-left rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0d1424]/75 backdrop-blur-md p-6 transition-all hover:border-blue-500/45 hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400 mb-4">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  Browser-Private by Default
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  PDFs, contracts, ID photos, and spreadsheets stay inside your device memory — no server queues or retention logs.
                </p>
              </button>

              {/* Bento Card 3: QR Drive Cover Studio */}
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="group text-left rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0d1424]/75 backdrop-blur-md p-6 transition-all hover:border-blue-500/45 hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400 mb-4">
                  <QrCode className="w-5 h-5" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  QR-Linked Cover Studio
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Turn plain folders and reports into executive printed covers with scannable Google Drive QR links.
                </p>
              </button>

              {/* Bento Card 4: 24 Office & PDF Converters */}
              <button
                type="button"
                onClick={() => onOpenPdfTool('pdf-to-word')}
                className="group text-left rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0d1424]/75 backdrop-blur-md p-6 transition-all hover:border-blue-500/45 hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <FileType2 className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                    24 tools
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  PDF &amp; Office Converters
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Word, Excel, PowerPoint, Merge, Split, Auto-Scan, CV Designer, and Company Letterheads.
                </p>
              </button>

              {/* Bento Card 5: 18 Image & Video Engines */}
              <button
                type="button"
                onClick={() => onOpenImageTool('bg-remove')}
                className="group text-left rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0d1424]/75 backdrop-blur-md p-6 transition-all hover:border-blue-500/45 hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400">
                    <Wand2 className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                    18 tools
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  Image &amp; Video Studio
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Clean background removal, 2x/4x upscaling, passport photos, and video watermarking.
                </p>
              </button>

              {/* Bento Card 6 (Marquee Wide): Interactive Cross-Tool Output Handoffs */}
              <div className="relative lg:col-span-2 overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0d1424]/75 backdrop-blur-md p-6">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-500/50 to-transparent"
                />
                <div className="flex flex-col justify-between h-full space-y-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                      Cross-Tool Output Handoffs
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Send generated PDFs or edited images straight to the next tool with one click — zero downloading and re-uploading.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { label: 'Invoice PDF', action: () => onOpenPdfTool('pdf-invoice') },
                        { label: 'Compress', action: () => onOpenPdfTool('pdf-compress') },
                        { label: 'Sign & Stamp', action: () => onOpenPdfTool('pdf-sign') },
                        { label: 'Split Pages', action: () => onOpenPdfTool('pdf-split') },
                        { label: 'Cover Studio', action: () => onNavigate('studio') },
                      ] as const
                    ).map((node, idx) => (
                      <React.Fragment key={node.label}>
                        <button
                          type="button"
                          onClick={node.action}
                          className="px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-500/10 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {node.label}
                        </button>
                        {idx < 4 && (
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 3. THREE-STEP CONNECTING BEAM WORKFLOW                            */}
        {/* ================================================================= */}
        <section aria-labelledby="workflow-heading" className="relative border-t border-slate-200/80 dark:border-white/10 py-14 md:py-20 bg-slate-50/60 dark:bg-white/[0.015]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center mb-12">
              <p className="text-xs font-mono tracking-wide text-blue-600 dark:text-blue-400 font-semibold mb-2">
                Three-Step Workflow
              </p>
              <h2
                id="workflow-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                From raw file to finished packet in{' '}
                <span className="bg-gradient-to-r from-blue-600 to-sky-500 dark:from-blue-400 dark:to-cyan-300 bg-clip-text text-transparent">
                  three clean steps.
                </span>
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                No messy forms or cluttered menus. Pick a file, process locally, and export anywhere.
              </p>
            </div>

            <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Connecting Horizontal Hairline Light Beam (Desktop md+) */}
              <div
                aria-hidden="true"
                className="pointer-events-none hidden md:block absolute left-[12%] right-[12%] top-[52px] h-px bg-gradient-to-r from-transparent via-blue-500/45 to-transparent"
              />

              {[
                {
                  num: '01',
                  title: 'Drop or Create Your Document',
                  desc: 'Open any PDF, Word, Excel, PowerPoint, or media file — or start blank inside Cover Studio or Invoice Builder.',
                  icon: UploadCloud,
                  actionLabel: 'Open PDF Editor',
                  onClick: () => onOpenPdfTool('pdf-edit'),
                },
                {
                  num: '02',
                  title: 'Edit, Convert & Chain Tools',
                  desc: 'Edit pages, erase backgrounds, apply stamps, or continue right into Compress, Split, or Sign without leaving the tab.',
                  icon: Layers,
                  actionLabel: 'Open Image Studio',
                  onClick: () => onOpenImageTool('bg-remove'),
                },
                {
                  num: '03',
                  title: 'Download, Print 80mm or Sync',
                  desc: 'Save final PDFs, ZIP image packs, share dual PNG invoices on WhatsApp/Email, print 80mm thermal slips, or link Drive QR.',
                  icon: Printer,
                  actionLabel: 'Open Cover Studio',
                  onClick: () => onNavigate('studio'),
                },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="group relative rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-[#0d1424]/80 backdrop-blur-md p-6 transition-all hover:-translate-y-1 hover:border-blue-500/50"
                  >
                    <div className="relative inline-flex mb-5">
                      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[linear-gradient(135deg,#2563eb,#0ea5e9)] text-white shadow-[0_12px_30px_-8px_rgba(37,99,235,0.5)]">
                        <Icon className="w-7 h-7" />
                      </span>
                      <span className="font-mono absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#090d16] text-[11px] font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                        {step.num}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {step.desc}
                    </p>

                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/10">
                      <button
                        type="button"
                        onClick={step.onClick}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <span>{step.actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 4. UNIFIED 42-TOOL INTERACTIVE EXPLORER                           */}
        {/* ================================================================= */}
        <section id="toolkit-explorer" aria-labelledby="explorer-heading" className="border-t border-slate-200/80 dark:border-white/10 py-14 md:py-18">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
            <motion.div
              className="flex flex-col md:flex-row md:items-end justify-between gap-4"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.4, ease: EASE_OUT_QUINT }}
            >
              <div>
                <p className="text-xs font-mono text-blue-600 dark:text-blue-400 tracking-wide mb-1.5 font-semibold">
                  {PDF_OFFICE_TOOLS.length + DESIGNER_IMAGE_TOOLS.length} Offline Document, Image &amp; Video Utilities
                </p>
                <h2 id="explorer-heading" className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white tracking-tight">
                  Switch tools below — everything runs inside your browser.
                </h2>
              </div>

              {/* Animated Category Switcher + Peeking Companion Robot */}
              <div className="relative inline-flex items-center gap-2 shrink-0 self-start md:self-auto">
                <div className="hidden sm:block relative -mr-3 -mt-2 z-0 pointer-events-auto">
                  <MiniAiRobot
                    variant="topbar"
                    expressionOverride={activeSuiteTab === 'pdf' ? 'child-peek' : 'dance'}
                    popupPlacement="below-left"
                    externalPopup={null}
                    title="Click to say hi!"
                    sizeClassName="w-10 h-10 overflow-visible drop-shadow-[0_4px_10px_rgba(0,0,0,0.22)]"
                  />
                </div>
                <div className="relative z-10 inline-grid grid-cols-2 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-[#0d1424]">
                  {[
                    { id: 'pdf' as const, label: `PDF & Office (${PDF_OFFICE_TOOLS.length})` },
                    { id: 'image' as const, label: `Image & Video (${DESIGNER_IMAGE_TOOLS.length})` },
                  ].map((tab) => {
                    const isActive = activeSuiteTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveSuiteTab(tab.id)}
                        className={`relative px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'text-[var(--pl-cta-text)]'
                            : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="landingToolkitTab"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>

            <AnimatePresence mode="wait">
              {activeSuiteTab === 'pdf' ? (
                <motion.div
                  key="pdf-suite-grid"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_QUINT }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
                >
                  {PDF_OFFICE_TOOLS.slice()
                    .sort((a, b) => (a.id === 'pdf-edit' ? -1 : b.id === 'pdf-edit' ? 1 : 0))
                    .map((tool, idx) => {
                      const Icon = tool.icon;
                      const isFeaturedEdit = tool.id === 'pdf-edit';
                      return (
                        <LiquidCrystalCard
                          key={tool.id}
                          asButton
                          interactive
                          accentGlow="crystal"
                          delay={Math.min(idx * 0.02, 0.24)}
                          onClick={() => onOpenPdfTool(tool.id)}
                          className={`group p-4 rounded-2xl ${
                            isFeaturedEdit
                              ? 'sm:col-span-2 lg:col-span-4 !border !border-blue-500/60 !bg-blue-50/85 dark:!bg-blue-500/[0.08] hover:!bg-blue-100/70'
                              : ''
                          }`}
                        >
                          <div className={`flex gap-3.5 ${isFeaturedEdit ? 'items-center justify-between' : 'items-start'}`}>
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                                  isFeaturedEdit
                                    ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] shadow-xs'
                                    : 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border border-blue-500/25'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h3 className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                                  {isFeaturedEdit ? 'Edit PDF — All-in-One Workspace' : tool.title}
                                </h3>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-snug line-clamp-2">
                                  {isFeaturedEdit
                                    ? 'Work on a single PDF with every editing, watermark, scan/crop, organize, compress, security & export tool in one unified workspace.'
                                    : tool.desc}
                                </p>
                              </div>
                            </div>
                            {isFeaturedEdit && (
                              <span className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs font-bold shrink-0 whitespace-nowrap shadow-[0_4px_14px_-4px_rgba(37,99,235,0.45),inset_0_1px_0_rgba(255,255,255,0.4)]">
                                <span>Open PDF Editor</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                        </LiquidCrystalCard>
                      );
                    })}
                </motion.div>
              ) : (
                <motion.div
                  key="image-suite-grid"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_QUINT }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
                >
                  {DESIGNER_IMAGE_TOOLS.map((tool, idx) => {
                    const Icon = tool.icon;
                    const isFeatured = tool.id === 'bg-remove';
                    return (
                      <LiquidCrystalCard
                        key={tool.id}
                        asButton
                        interactive
                        accentGlow="crystal"
                        delay={Math.min(idx * 0.025, 0.2)}
                        onClick={() => onOpenImageTool(tool.id)}
                        className={`group p-4 rounded-2xl ${
                          isFeatured
                            ? 'sm:col-span-2 !border !border-blue-500/60 !bg-blue-50/85 dark:!bg-blue-500/[0.08] hover:!border-blue-600'
                            : ''
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                              isFeatured
                                ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] shadow-xs'
                                : 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border border-blue-500/25'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                              {tool.title}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-snug line-clamp-2">
                              {tool.desc}
                            </p>
                          </div>
                        </div>
                      </LiquidCrystalCard>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 5. DESKTOP CHROME EXTENSION COMPANION + READY CTA BANNER           */}
        {/* ================================================================= */}
        <section aria-labelledby="extension-heading" className="border-t border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.015] py-12 transition-colors">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.4, ease: EASE_OUT_QUINT }}
            >
              <LiquidCrystalCard interactive accentGlow="crystal" className="rounded-2xl p-6 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="space-y-1.5 max-w-2xl">
                    <p className="text-xs font-mono text-blue-600 dark:text-blue-400 tracking-wide font-semibold">
                      Desktop Browser Extension
                    </p>
                    <h2
                      id="extension-heading"
                      className="font-display text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white tracking-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      PaperLink Mini — PDF &amp; Image tools right in Chrome.
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Quickly convert, resize, compress, inspect metadata, and extract page text from any browser tab without opening the full studio.
                    </p>
                  </div>

                  <LiquidCrystalButton
                    variant="primary"
                    href={CHROME_EXTENSION_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-3 rounded-xl text-xs whitespace-nowrap shrink-0 gap-2"
                  >
                    <Puzzle className="w-4 h-4 stroke-[2.25]" />
                    <span>Add Chrome Extension</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </LiquidCrystalButton>
                </div>
              </LiquidCrystalCard>
            </motion.div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 6. FREQUENTLY ASKED QUESTIONS (SEO & USER CLARITY)                */}
        {/* ================================================================= */}
        <section aria-labelledby="faq-heading" className="border-t border-slate-200/80 dark:border-white/10 py-12 md:py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-8">
              <p className="text-xs font-mono tracking-wide text-blue-600 dark:text-blue-400 font-semibold mb-2">
                Quick Answers
              </p>
              <h2
                id="faq-heading"
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
              >
                Frequently Asked Questions
              </h2>
            </div>

            <div className="space-y-3">
              {HOME_SEO_FAQS.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0d1424]/75 backdrop-blur-md px-5 py-4 transition-colors open:border-blue-500/45"
                >
                  <summary className="flex items-center justify-between gap-4 list-none cursor-pointer font-display text-sm sm:text-base font-bold text-slate-950 dark:text-white [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <ChevronDown className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 7. USER FEEDBACK & LIVE RATINGS SECTION (Lazy-loaded below the fold) */}
        <div style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 500px' }}>
          <Suspense fallback={null}>
            <FeedbackSection
              variant="landing"
              userEmail={user?.email || ''}
              accessToken={accessToken}
              sheetUrl={feedbackSheetUrl}
              webhookUrl={feedbackWebhookUrl}
              neonGlowMode={neonGlowMode}
              onTaskComplete={onTaskComplete}
              onOpenReviewPage={() => onNavigate('review')}
            />
          </Suspense>
        </div>

        {/* 7. HIGHLIGHTED BOTTOM BAR & FOOTER */}
        <footer className="border-t border-slate-200/80 dark:border-white/10 bg-slate-50/75 dark:bg-[#090d18] py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            {/* Highlighted Bottom Bar CTA for "What is PaperLink?" -> /marketing */}
            <div className="rounded-2xl border border-blue-500/35 dark:border-sky-400/30 bg-[linear-gradient(135deg,rgba(37,99,235,0.08),rgba(124,58,237,0.08))] dark:bg-[linear-gradient(135deg,rgba(37,99,235,0.16),rgba(124,58,237,0.16))] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_12px_32px_-14px_rgba(37,99,235,0.28)]">
              <div className="flex items-start sm:items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[linear-gradient(135deg,#2563eb,#7c3aed)] text-white shadow-sm shrink-0">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">
                    New to PaperLink or want to share our full platform?
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Explore our interactive architecture tour and download the 10-page PaperLink Documentation PDF.
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-what-is-paperlink-btn="true"
                onClick={() => onNavigate('marketing')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[linear-gradient(135deg,#2563eb,#7c3aed)] hover:opacity-95 text-xs sm:text-sm font-bold text-white shadow-[0_10px_26px_-6px_rgba(37,99,235,0.6)] ring-2 ring-blue-400/30 transition-all hover:-translate-y-0.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>What is PaperLink?</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-slate-600 dark:text-slate-400">
              <div>
                <PaperLinkLogo size="sm" showWordmark />
                <p className="mt-2">
                  Developed by <span className="font-semibold text-slate-800 dark:text-slate-200">Team Terminators</span> (Pakistan) · Conversions run locally in your browser.
                </p>
                <p className="mt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Lead: Atif Ubed · 2. Sufyan Ali · 3. Muhammad Bilal · 4. Muhammad Arham · 5. Manahil Shamsi
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-slate-600 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => onNavigate('marketing')}
                  className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-sky-400 hover:underline transition-colors cursor-pointer"
                >
                  <span>What is PaperLink?</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('studio')}
                  className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cover Studio
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPdfTool('pdf-edit')}
                  className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  PDF Tools
                </button>
                <button
                  type="button"
                  onClick={() => onOpenImageTool('bg-remove')}
                  className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Image &amp; Video Tools
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('batch')}
                  className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Batch Queue
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('review')}
                  className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Reviews
                </button>
                <a
                  href={CHROME_EXTENSION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-slate-950 dark:hover:text-white transition-colors"
                >
                  <span>Chrome Extension</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span className="text-slate-300 dark:text-zinc-700" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => (onOpenLegal ? onOpenLegal('extensionpolicy') : onNavigate('extensionpolicy'))}
                  className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Extension Privacy
                </button>
                <button
                  type="button"
                  onClick={() => (onOpenLegal ? onOpenLegal('privacy') : onNavigate('privacy'))}
                  className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => (onOpenLegal ? onOpenLegal('terms') : onNavigate('terms'))}
                  className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Terms of Service
                </button>
                {onOpenConsentSettings && (
                  <button
                    type="button"
                    onClick={onOpenConsentSettings}
                    className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Cookie &amp; privacy settings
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
