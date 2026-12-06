import React, { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ArrowRight,
  Crop,
  Edit3,
  Eraser,
  ExternalLink,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileType2,
  Film,
  Image as ImageIcon,
  Images,
  Layers,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  PenTool,
  Presentation,
  Puzzle,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Sliders,
  Table2,
  Droplets,
  EyeOff,
  ImagePlus,
  Stamp,
  ScanLine,
  Building2,
  Briefcase,
  Wand2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { AppView } from './Navbar';
import { PdfToolTab } from './PdfToolsPanel';
import { ImageToolTab } from './ImageToolsPanel';
import { FeedbackSection } from './FeedbackSection';
import { NeonGlowMode } from './SettingsModal';
import { LiquidCrystalButton, LiquidCrystalCard } from './LiquidCrystal';
import { HeroLauncherCards } from './HeroLauncherCards';
import { HeroMarketingVideo } from './HeroMarketingVideo';
import { MiniAiRobot } from './MiniAiRobot';
import { PaperLinkLogo } from './PaperLinkLogo';

interface LandingPageProps {
  onNavigate: (view: AppView | 'batch' | 'library') => void;
  onOpenPdfTool: (tool: PdfToolTab) => void;
  onOpenImageTool: (tool: ImageToolTab) => void;
  onOpenLegal?: (page: 'privacy' | 'terms' | 'refund') => void;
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
  const [activeSuiteTab, setActiveSuiteTab] = useState<'pdf' | 'image'>('pdf');

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[var(--pl-bg)] text-zinc-900 dark:text-zinc-100 transition-colors overflow-x-clip">
        {/* 1. HERO + INTERACTIVE IPHONE PROMO VIDEO */}
        <section className="relative overflow-visible max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 lg:pt-5 lg:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left Entry Proposition */}
            <motion.div
              className={`${isVideoExpanded ? 'lg:col-span-6' : 'lg:col-span-7'} flex flex-col justify-center`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT_QUINT }}
            >
              <p className="text-xs font-mono tracking-wider text-amber-700 dark:text-yellow-400 uppercase mb-2.5 font-semibold">
                Smart Covers · PDF &amp; Office · Image &amp; Video Tools
              </p>

              <h1
                className="font-extrabold tracking-tight text-zinc-950 dark:text-white leading-[1.08] mb-3.5"
                style={{ fontSize: 'clamp(2rem, 3.3vw, 2.95rem)', textWrap: 'balance' }}
              >
                One Unified{' '}
                <span className="inline-block text-[1.16em] font-black tracking-tight align-baseline px-0.5 led-rainbow-text">
                  Workspace
                </span>{' '}
                to Create, Edit &amp; Manage All Your Documents.
              </h1>

              <p className="text-[14.5px] sm:text-[15px] text-zinc-700 dark:text-zinc-400 leading-relaxed max-w-xl mb-5">
                Create QR-linked Drive covers or offline{' '}
                <strong className="text-zinc-950 dark:text-white font-semibold">Clean Covers</strong>, build{' '}
                <strong className="text-zinc-950 dark:text-white font-semibold">Company Letterheads</strong>, and use{' '}
                <strong className="text-zinc-950 dark:text-white font-semibold">
                  {PDF_OFFICE_TOOLS.length + DESIGNER_IMAGE_TOOLS.length} browser-private tools
                </strong>{' '}
                for PDF editing, Word/PPT/Excel conversions, AI page auto-scanning, video watermarking &amp; HD enhancement, Vector/Photo upscaling, AI background removal, batch export, ID profiles, and cloud Drive sync.
              </p>

              {/* Primary Rounded-Square Infographic Launchers */}
              <HeroLauncherCards
                onOpenCoverStudio={() => onNavigate('studio')}
                onOpenPdfOffice={() => onOpenPdfTool('pdf-edit')}
                onOpenImageTools={() => onOpenImageTool('bg-remove')}
              />

              <div className="mt-6 pt-4 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-700 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-yellow-400" />
                  100% browser-private processing
                </span>
                <span aria-hidden="true">·</span>
                <a
                  href={CHROME_EXTENSION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-200 hover:text-amber-700 dark:hover:text-yellow-400 hover:underline transition-colors"
                >
                  <Puzzle className="w-3.5 h-3.5 text-amber-700 dark:text-yellow-400" />
                  <span>Add Chrome Extension on PC</span>
                  <ExternalLink className="w-3 h-3 opacity-75" />
                </a>
              </div>
            </motion.div>

            {/* Right iPhone Video Mockup with Animated Blue Glow */}
            <motion.div
              className={`${isVideoExpanded ? 'lg:col-span-6' : 'lg:col-span-5'} relative overflow-visible flex justify-center lg:-mt-1`}
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_QUINT }}
            >
              <HeroMarketingVideo
                onNavigate={onNavigate}
                onOpenPdfTool={onOpenPdfTool}
                onOpenImageTool={onOpenImageTool}
                neonGlowMode={neonGlowMode}
                isExpanded={isVideoExpanded}
                onToggleExpand={() => setIsVideoExpanded((v) => !v)}
              />
            </motion.div>
          </div>
        </section>

        {/* 2. UNIFIED ANIMATED TOOLKIT EXPLORER */}
        <section className="border-t border-zinc-200 dark:border-zinc-900 py-12 lg:py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
            <motion.div
              className="flex flex-col md:flex-row md:items-end justify-between gap-4"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.4, ease: EASE_OUT_QUINT }}
            >
              <div>
                <p className="text-xs font-mono text-amber-700 dark:text-yellow-400 uppercase tracking-wider mb-1.5 font-semibold">
                  {PDF_OFFICE_TOOLS.length + DESIGNER_IMAGE_TOOLS.length} Offline Document, Image &amp; Video Utilities
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-white tracking-tight">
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
                <div className="relative z-10 inline-grid grid-cols-2 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--pl-surface-soft)] dark:bg-zinc-950">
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
                            : 'text-zinc-700 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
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
                          accentGlow="yellow"
                          delay={Math.min(idx * 0.02, 0.24)}
                          onClick={() => onOpenPdfTool(tool.id)}
                          className={`group p-4 rounded-2xl ${
                            isFeaturedEdit
                              ? 'sm:col-span-2 lg:col-span-4 !border-2 !border-[var(--pl-accent)] !bg-blue-50/85 dark:!bg-yellow-400/[0.06] hover:!bg-blue-100/70'
                              : ''
                          }`}
                        >
                          <div className={`flex gap-3.5 ${isFeaturedEdit ? 'items-center justify-between' : 'items-start'}`}>
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                                  isFeaturedEdit
                                    ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] shadow-xs'
                                    : 'bg-[var(--pl-accent)]/14 text-blue-700 dark:text-yellow-400 border border-[var(--pl-accent)]/30'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h3 className="text-sm font-bold text-zinc-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-yellow-400 transition-colors truncate">
                                  {isFeaturedEdit ? 'Edit PDF — All-in-One Workspace' : tool.title}
                                </h3>
                                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-snug line-clamp-2">
                                  {isFeaturedEdit
                                    ? 'Work on a single PDF with every editing, watermark, scan/crop, organize, compress, security & export tool in one unified sidebar.'
                                    : tool.desc}
                                </p>
                              </div>
                            </div>
                            {isFeaturedEdit && (
                              <span className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs font-bold shrink-0 whitespace-nowrap shadow-[0_4px_14px_-4px_rgba(var(--pl-accent-rgb),0.45),inset_0_1px_0_rgba(255,255,255,0.4)]">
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
                        accentGlow="yellow"
                        delay={Math.min(idx * 0.025, 0.2)}
                        onClick={() => onOpenImageTool(tool.id)}
                        className={`group p-4 rounded-2xl ${
                          isFeatured
                            ? 'sm:col-span-2 !border-2 !border-[var(--pl-accent)] !bg-blue-50/85 dark:!bg-yellow-400/[0.06] hover:!border-blue-700'
                            : ''
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                              isFeatured
                                ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] shadow-xs'
                                : 'bg-[var(--pl-accent)]/14 text-blue-700 dark:text-yellow-400 border border-[var(--pl-accent)]/30'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-bold text-zinc-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-yellow-400 transition-colors truncate">
                              {tool.title}
                            </h3>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-snug line-clamp-2">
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

        {/* 3. DESKTOP CHROME EXTENSION COMPANION */}
        <section className="border-t border-zinc-200 dark:border-zinc-900 bg-[var(--pl-surface-soft)]/80 dark:bg-[var(--pl-surface-soft)] py-12 transition-colors">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.4, ease: EASE_OUT_QUINT }}
            >
              <LiquidCrystalCard interactive accentGlow="yellow" className="rounded-2xl p-6 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="space-y-1.5 max-w-2xl">
                    <p className="text-xs font-mono text-amber-700 dark:text-yellow-400 uppercase tracking-wider font-semibold">
                      Desktop Browser Extension
                    </p>
                    <h2
                      className="text-xl sm:text-2xl font-extrabold text-zinc-950 dark:text-white tracking-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      PaperLink Mini — PDF &amp; Image tools right in Chrome.
                    </h2>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Quickly convert, resize, compress, inspect metadata, and extract page text from any browser tab without opening the full studio.
                    </p>
                  </div>

                  <LiquidCrystalButton
                    variant="primary"
                    href={CHROME_EXTENSION_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-3 rounded-xl text-xs whitespace-nowrap shrink-0"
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

        {/* 5. USER FEEDBACK SECTION (Normal Ambient Glow) */}
        <FeedbackSection
          variant="landing"
          userEmail={user?.email || ''}
          accessToken={accessToken}
          sheetUrl={feedbackSheetUrl}
          webhookUrl={feedbackWebhookUrl}
          neonGlowMode={neonGlowMode}
          onTaskComplete={onTaskComplete}
        />

        {/* 6. QUIET FOOTER */}
        <footer className="border-t border-zinc-200 dark:border-zinc-900 py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-zinc-600 dark:text-zinc-500">
            <div>
              <PaperLinkLogo size="sm" showWordmark />
              <p className="mt-2">
                Developed by <span className="font-semibold text-zinc-800 dark:text-zinc-300">Team Terminators</span> (Pakistan) · Conversions run locally in your browser.
              </p>
              <p className="mt-1 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                Lead: Atif Ubed · 2. Sufyan Ali · 3. Muhammad Bilal · 4. Muhammad Arham · 5. Manahil Shamsi
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-zinc-600 dark:text-zinc-400">
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Cover Studio
              </button>
              <button
                type="button"
                onClick={() => onOpenPdfTool('pdf-edit')}
                className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                PDF Tools
              </button>
              <button
                type="button"
                onClick={() => onOpenImageTool('bg-remove')}
                className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Image &amp; Video Tools
              </button>
              <button
                type="button"
                onClick={() => onNavigate('batch')}
                className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Batch Queue
              </button>
              <a
                href={CHROME_EXTENSION_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <span>Chrome Extension</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('pricing')}
                className="font-semibold text-amber-700 dark:text-yellow-400 hover:underline transition-colors cursor-pointer"
              >
                Pricing ($2/yr)
              </button>
              <button
                type="button"
                onClick={() => (onOpenLegal ? onOpenLegal('privacy') : onNavigate('privacy'))}
                className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => (onOpenLegal ? onOpenLegal('terms') : onNavigate('terms'))}
                className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => (onOpenLegal ? onOpenLegal('refund') : onNavigate('refund'))}
                className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Refund Policy
              </button>
              {onOpenConsentSettings && (
                <button
                  type="button"
                  onClick={onOpenConsentSettings}
                  className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cookie &amp; privacy settings
                </button>
              )}
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
};
