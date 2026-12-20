import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  Puzzle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { AppView } from './Navbar';
import { PdfToolTab } from './PdfToolsPanel';
import { ImageToolTab } from './ImageToolsPanel';
import { NeonGlowMode } from './SettingsModal';
import { HeroLauncherCards } from './HeroLauncherCards';
import { HeroMarketingVideo } from './HeroMarketingVideo';
import { PaperLinkLogo } from './PaperLinkLogo';
import { HOME_SEO_FAQS } from '../constants/routeMeta';
import { ToolScene } from './home3d/ToolScene';
import { StartingLoader } from './home3d/StartingLoader';
import './home3d/toolScenes.css';

const HeroRobot = lazy(() =>
  import('./home3d/HeroRobot').then((m) => ({ default: m.HeroRobot }))
);

const FeedbackSection = lazy(() =>
  import('./FeedbackSection').then((m) => ({ default: m.FeedbackSection }))
);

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
  aiSoundEnabled?: boolean;
  onLoaderDone?: () => void;
}

const EASE_OUT_QUINT = [0.22, 1, 0.36, 1] as const;
const CHROME_EXTENSION_URL =
  'https://chromewebstore.google.com/detail/paperlink-mini-pdf-image/hihihdajfamblhemnmboanfdfegfhocj';

export const PDF_OFFICE_TOOLS: Array<{
  id: PdfToolTab;
  title: string;
  desc: string;
}> = [
  { id: 'pdf-to-word', title: 'PDF to Word', desc: 'Editable .docx text or layout export.' },
  { id: 'word-to-pdf', title: 'Word to PDF', desc: 'Convert .docx into paginated PDF.' },
  { id: 'ppt-to-pdf', title: 'PPT to PDF', desc: 'Turn .pptx decks into print PDFs.' },
  { id: 'ppt-to-image', title: 'PPT to Image', desc: 'Export slides as HD PNG/JPG + ZIP.' },
  { id: 'excel-to-pdf', title: 'Excel to PDF', desc: 'Convert .xlsx/.csv into clean tables.' },
  { id: 'excel-to-image', title: 'Excel to Image', desc: 'Render sheets to crisp table cards.' },
  { id: 'pdf-to-excel', title: 'PDF to Excel', desc: 'Extract tables to .xlsx or .csv.' },
  { id: 'pdf-to-ppt', title: 'PDF to PPT', desc: 'Build .pptx decks from PDF sheets.' },
  { id: 'pdf-merge', title: 'PDF Merge', desc: 'Combine multiple PDFs in sequence.' },
  { id: 'pdf-compress', title: 'PDF Compress', desc: 'Live size slider before shrinking.' },
  { id: 'pdf-split', title: 'Split & Extract', desc: 'Extract custom ranges or burst pages.' },
  { id: 'pdf-edit', title: 'PDF Editor', desc: 'Resizeable text, images, whiteout & ink.' },
  { id: 'pdf-letterhead', title: 'Company Letterhead', desc: '12+ pro stationery templates & brand PDFs.' },
  { id: 'pdf-invoice', title: 'Invoice & Receipt', desc: 'Generate both together, auto-fill & share PNG.' },
  { id: 'pdf-cv', title: 'CV & Resume Designer', desc: '20 structured templates with PDF & DOCX export.' },
  { id: 'pdf-sign', title: 'Sign & Stamp', desc: 'Add signatures or official rubber stamps.' },
  { id: 'pdf-protect', title: 'Protect / Unlock', desc: 'Lock with passwords or unlock PDFs.' },
  { id: 'pdf-organize', title: 'Organize Pages', desc: 'Rotate 90°, delete, and reorder sheets.' },
  { id: 'pdf-to-image', title: 'PDF to Image', desc: 'Up to 3× sharp PNG/JPG/WebP + ZIP.' },
  { id: 'image-to-pdf', title: 'Images to PDF', desc: 'Combine scans into A4/Letter PDF.' },
  { id: 'pdf-add-images', title: 'Add Pictures to PDF', desc: 'Place photos, IDs & logos onto pages.' },
  { id: 'pdf-watermark-remove', title: 'PDF Watermark Remover', desc: 'Clean diagonal stamps & scanner logos.' },
  { id: 'pdf-watermark-add', title: 'Watermark & Page #', desc: 'Stamp CONFIDENTIAL/DRAFT & page numbers.' },
  { id: 'pdf-scan-crop', title: 'Crop & Auto-Scan PDF', desc: 'Crop phone photos, flatten shadows & remove watermarks.' },
];

export const DESIGNER_IMAGE_TOOLS: Array<{
  id: ImageToolTab;
  title: string;
  desc: string;
}> = [
  { id: 'video-watermark', title: 'Video Watermark Studio', desc: 'Stamp logos on videos with auto BG removal.' },
  { id: 'video-enhance', title: 'Video Quality Enhancer', desc: 'Boost sharpness, HDR contrast & up to 4K HD.' },
  { id: 'video-trim', title: 'Trim, Crop & Speed Video', desc: 'Lightweight clip cutter, 9:16 crop & speed.' },
  { id: 'video-compress', title: 'Video Compress & Convert', desc: 'Master bitrate or shrink clips without blur.' },
  { id: 'passport-photo', title: 'Passport Photo Maker', desc: 'Auto face crop, outfits, blue/white BG & 300 DPI sheets.' },
  { id: 'quality-enhance', title: 'Vector & Photo Enhancer', desc: '2x/4x HD upscale, edge sharpen & denoise.' },
  { id: 'bg-remove', title: 'Background Remover', desc: 'Strip backgrounds cleanly with split preview.' },
  { id: 'bulk-bg-remove', title: 'Bulk BG Remover', desc: 'Batch-cut product shots into one ZIP.' },
  { id: 'photo-batch', title: 'Photo Batch Studio', desc: 'Looks, presets, frames, watermarks & ZIP.' },
  { id: 'watermark-remove', title: 'Watermark Remover', desc: 'Brush or box erase unwanted text & logos.' },
  { id: 'blur-redact', title: 'Blur & Redact', desc: 'Hide faces, phones & sensitive info.' },
  { id: 'grid-collage', title: 'Photo Grid / IDs', desc: 'Join ID front+back or photo collages.' },
  { id: 'pdf-to-image', title: 'PDF to Image', desc: 'Render PDF flyers into sharp images.' },
  { id: 'resize', title: 'Image Resize', desc: 'Social, print & custom pixel presets.' },
  { id: 'convert', title: 'Format Converter', desc: 'PNG, JPG, WebP, BMP & ICO Favicons.' },
  { id: 'crop', title: 'Crop & Rotate', desc: 'Frame 1:1, 4:5, 16:9, rotate or flip.' },
  { id: 'compress', title: 'Image Compress', desc: 'Live size savings slider to WebP/JPG.' },
  { id: 'filters', title: 'Filters & Palette', desc: 'Color grade & extract top 6 hex codes.' },
];

const PDF_GRID_TOOLS = PDF_OFFICE_TOOLS.filter((tool) => tool.id !== 'pdf-edit');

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
  aiSoundEnabled = true,
  onLoaderDone,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const spaNav = (fn: () => void) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    fn();
  };
  const [isVideoExpanded, setIsVideoExpanded] = useState(false);
  const [heroCopySlide, setHeroCopySlide] = useState<1 | 2>(1);
  const [activeSuiteTab, setActiveSuiteTab] = useState<'pdf' | 'image'>('pdf');

  // Toggle .x-run ONLY when a 3D mini-scene is near/in viewport (performance optimization)
  useEffect(() => {
    const container = rootRef.current;
    if (!container) return;

    const animTargets = Array.from(container.querySelectorAll('.x-tool, .x-tool-f'));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('x-run', entry.isIntersecting);
        });
      },
      { rootMargin: '80px' }
    );
    animTargets.forEach((el) => io.observe(el));

    // Gentle scroll reveal on below-fold elements with reduced-motion guard
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let riseObserver: IntersectionObserver | null = null;
    if (!reducedMotion) {
      const revealEls = Array.from(
        container.querySelectorAll('.x-card, .x-step, .x-tool, .x-banner, .x-faq details, .x-feature')
      ) as HTMLElement[];
      riseObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const target = entry.target as HTMLElement;
            riseObserver?.unobserve(target);
            target.classList.add('in');
            window.setTimeout(() => {
              target.classList.remove('x-rise', 'in');
              target.style.transitionDelay = '';
            }, 900);
          });
        },
        { rootMargin: '0px 0px -30px' }
      );
      revealEls.forEach((el, idx) => {
        el.classList.add('x-rise');
        el.style.transitionDelay = `${(idx % 4) * 55}ms`;
        riseObserver?.observe(el);
      });
    }

    return () => {
      io.disconnect();
      riseObserver?.disconnect();
    };
  }, []);

  const scrollToToolkitGroup = (tab: 'pdf' | 'image') => {
    setActiveSuiteTab(tab);
    const id = tab === 'pdf' ? 'g-pdf' : 'g-img';
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <StartingLoader soundEnabled={aiSoundEnabled} onComplete={onLoaderDone} />

      <div ref={rootRef} className="overflow-x-clip bg-[var(--pl-bg)]">
        <div className="x">
          {/* ================================================================= */}
          {/* 1. 3D INTERACTIVE ROBOT HERO + DUAL DESCRIPTION TOGGLE            */}
          {/* ================================================================= */}
          <section aria-labelledby="hero-heading" className="x-sec x-hero">
            <div className="x-in x-hgrid">
              <div>
                <p className="x-kick">
                  Cover Studio &middot; {PDF_OFFICE_TOOLS.length} PDF &amp; Office Tools &middot;{' '}
                  {DESIGNER_IMAGE_TOOLS.length} Image &amp; Video Tools
                </p>

                <div className="x-toggle" role="group" aria-label="Hero description view">
                  {([1, 2] as const).map((num) => {
                    const active = heroCopySlide === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setHeroCopySlide(num)}
                        aria-pressed={active}
                        title={num === 1 ? '1 – Full workspace overview' : '2 – Quick workflow summary'}
                        aria-label={num === 1 ? '1 Full workspace overview' : '2 Quick workflow summary'}
                        className={active ? 'on' : ''}
                      >
                        {num}
                      </button>
                    );
                  })}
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
                      <h1 id="hero-heading">
                        One Unified Workspace to Create, Edit &amp; Manage{' '}
                        <span>All Your Documents.</span>
                      </h1>

                      <p className="x-sub">
                        Create QR-linked Drive covers or offline Clean Covers, build Company
                        Letterheads, A4 Invoices &amp; 80mm thermal receipts, CVs &amp; bulk
                        Certificates, and use {PDF_OFFICE_TOOLS.length + DESIGNER_IMAGE_TOOLS.length}{' '}
                        browser-private tools for PDF editing, Word/PPT/Excel conversions, AI page
                        auto-scanning, video watermarking &amp; HD enhancement, Vector/Photo
                        upscaling, AI background removal, batch export, passport ID profiles, and
                        cloud Drive sync.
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
                      <h1 id="hero-heading">
                        Document workflows that <span>just work.</span>
                      </h1>

                      <p className="x-sub">
                        Design QR-linked Google Drive covers, generate A4 invoices paired with 80mm
                        thermal receipts, convert Word/Excel/PPT files, and edit photos or videos
                        locally inside your browser.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="x-facts">
                  <span>100% client-side processing</span>
                  <span>No watermarks on exports</span>
                  <span>Direct PDF &amp; Image chaining</span>
                </div>

                <div className="mt-6">
                  <HeroLauncherCards
                    onOpenCoverStudio={() => onNavigate('studio')}
                    onOpenPdfOffice={() => onOpenPdfTool('pdf-edit')}
                    onOpenImageTools={() => onOpenImageTool('bg-remove')}
                  />
                </div>
              </div>

              <Suspense
                fallback={
                  <div
                    id="x-stage"
                    aria-hidden="true"
                    className="flex items-center justify-center text-xs font-mono text-sky-300"
                  >
                    Loading 3D Companion...
                  </div>
                }
              >
                <HeroRobot />
              </Suspense>
            </div>
          </section>

          {/* ================================================================= */}
          {/* 2. 3D AUTO-PLAYING MOBILE DEMO SHOWCASE                           */}
          {/* ================================================================= */}
          <section aria-labelledby="demo-heading" className="x-sec x-demo">
            <div className="x-in text-center max-w-2xl">
              <p className="x-kick">Interactive Mobile Tour</p>
              <h2 id="demo-heading" className="x-h2">
                Full PDF, Image &amp; Cover Studio <span>right in your pocket.</span>
              </h2>
              <p className="x-sub mx-auto">
                Plays automatically as you pause on the mobile tour. Tap anywhere on the screen to
                pause, scrub timelines, unmute audio, or expand view.
              </p>
            </div>

            <HeroMarketingVideo
              onNavigate={onNavigate}
              onOpenPdfTool={onOpenPdfTool}
              onOpenImageTool={onOpenImageTool}
              neonGlowMode={neonGlowMode}
              isExpanded={isVideoExpanded}
              onToggleExpand={() => setIsVideoExpanded((v) => !v)}
              enable3DTilt
            />
          </section>

          {/* ================================================================= */}
          {/* 3. CORE CAPABILITIES 3D BENTO SHOWCASE                            */}
          {/* ================================================================= */}
          <section aria-labelledby="capabilities-heading" className="x-sec x-cap">
            <div className="x-in">
              <p className="x-kick">Core Capabilities</p>
              <h2 id="capabilities-heading" className="x-h2">
                Built to ship finished documents. <span>Zero file uploads required.</span>
              </h2>
              <p className="x-sub">
                Every utility shares one workspace — chain conversions cleanly without bouncing
                between dozens of websites.
              </p>

              <div className="x-bento">
                {/* Wide Card 1: Invoice + 80mm Receipt */}
                <article className="x-card x-wide hi">
                  <div className="x-emb" aria-hidden="true">
                    <i />
                    <i />
                    <b>80mm</b>
                  </div>
                  <h3>Invoice + 80mm B&amp;W Receipt Together</h3>
                  <p>
                    3-step builder auto-fills saved clients and reusable item catalogs, prints
                    direct 80mm thermal slips, and shares PNGs over WhatsApp or Email.
                  </p>
                  <div className="x-mini" aria-hidden="true">
                    <span>A4 PDF INVOICE</span>
                    <span>80mm PAID $150</span>
                  </div>
                  <a
                    href="/tools/pdf-invoice"
                    className="x-link"
                    onClick={spaNav(() => onOpenPdfTool('pdf-invoice'))}
                  >
                    Open Invoice Builder &rarr;
                  </a>
                </article>

                {/* Card 2: Privacy */}
                <article className="x-card">
                  <div className="x-emb" aria-hidden="true">
                    <i />
                    <i />
                    <b>0kb</b>
                  </div>
                  <h3>Browser-Private by Default</h3>
                  <p>
                    PDFs, contracts, ID photos, and spreadsheets stay inside your device memory —
                    no server queues or retention logs.
                  </p>
                  <a
                    href="/tools/pdf-edit"
                    className="x-link"
                    onClick={spaNav(() => onOpenPdfTool('pdf-edit'))}
                  >
                    Try PDF Editor &rarr;
                  </a>
                </article>

                {/* Card 3: QR Cover Studio */}
                <article className="x-card">
                  <div className="x-emb" aria-hidden="true">
                    <i />
                    <i />
                    <b>QR</b>
                  </div>
                  <h3>QR-Linked Cover Studio</h3>
                  <p>
                    Turn plain folders and reports into executive printed covers with scannable
                    Google Drive QR links.
                  </p>
                  <a href="/studio" className="x-link" onClick={spaNav(() => onNavigate('studio'))}>
                    Open Cover Studio &rarr;
                  </a>
                </article>

                {/* Card 4: 24 Office Converters */}
                <article className="x-card">
                  <span className="x-count">24 TOOLS</span>
                  <h3>PDF &amp; Office Converters</h3>
                  <p>
                    Word, Excel, PowerPoint, Merge, Split, Auto-Scan, CV Designer, and Company
                    Letterheads.
                  </p>
                  <a
                    href="/tools/pdf-to-word"
                    className="x-link"
                    onClick={spaNav(() => onOpenPdfTool('pdf-to-word'))}
                  >
                    PDF to Word &rarr;
                  </a>
                </article>

                {/* Card 5: 18 Image & Video Engines */}
                <article className="x-card">
                  <span className="x-count">18 TOOLS</span>
                  <h3>Image &amp; Video Studio</h3>
                  <p>
                    Clean background removal, 2x/4x upscaling, passport photos, and video
                    watermarking.
                  </p>
                  <a
                    href="/image-tools/bg-remove"
                    className="x-link"
                    onClick={spaNav(() => onOpenImageTool('bg-remove'))}
                  >
                    Remove Background &rarr;
                  </a>
                </article>

                {/* Wide Card 6: Interactive Cross-Tool Handoffs */}
                <article className="x-card x-wide">
                  <h3>Cross-Tool Output Handoffs</h3>
                  <p>
                    Send generated PDFs or edited images straight to the next tool with one click
                    — zero downloading and re-uploading.
                  </p>
                  <div className="x-chips">
                    <button type="button" onClick={() => onOpenPdfTool('pdf-invoice')}>
                      Invoice PDF
                    </button>
                    <button type="button" onClick={() => onOpenPdfTool('pdf-compress')}>
                      Compress
                    </button>
                    <button type="button" onClick={() => onOpenPdfTool('pdf-sign')}>
                      Sign &amp; Stamp
                    </button>
                    <button type="button" onClick={() => onOpenPdfTool('pdf-split')}>
                      Split Pages
                    </button>
                    <button type="button" onClick={() => onNavigate('studio')}>
                      Cover Studio
                    </button>
                  </div>
                </article>
              </div>
            </div>
          </section>

          {/* ================================================================= */}
          {/* 4. ALL 42 INTERACTIVE 3D TOOLS GRID                               */}
          {/* ================================================================= */}
          <section id="toolkit-explorer" aria-labelledby="explorer-heading" className="x-sec x-tools">
            <div className="x-in">
              <p className="x-kick">
                {PDF_OFFICE_TOOLS.length + DESIGNER_IMAGE_TOOLS.length} Offline Document, Image
                &amp; Video Utilities
              </p>
              <h2 id="explorer-heading" className="x-h2">
                Switch tools below — everything runs <span>inside your browser.</span>
              </h2>

              <div className="x-tabs" role="navigation" aria-label="Jump to tool suite">
                <button
                  type="button"
                  className={activeSuiteTab === 'pdf' ? 'on' : ''}
                  onClick={() => scrollToToolkitGroup('pdf')}
                >
                  PDF &amp; Office ({PDF_OFFICE_TOOLS.length})
                </button>
                <button
                  type="button"
                  className={activeSuiteTab === 'image' ? 'on' : ''}
                  onClick={() => scrollToToolkitGroup('image')}
                >
                  Image &amp; Video ({DESIGNER_IMAGE_TOOLS.length})
                </button>
              </div>

              {/* Featured All-in-One Edit PDF Banner */}
              <div className="x-feature x-tool-f">
                <ToolScene toolId="pdf-edit" />
                <div>
                  <h3>Edit PDF &mdash; All-in-One Workspace</h3>
                  <p>
                    Work on a single PDF with every editing, watermark, scan/crop, organize,
                    compress, security &amp; export tool in one unified workspace.
                  </p>
                </div>
                <a
                  href="/tools/pdf-edit"
                  className="x-btn"
                  onClick={spaNav(() => onOpenPdfTool('pdf-edit'))}
                >
                  Open PDF Editor &rarr;
                </a>
              </div>

              <h3 className="x-group" id="g-pdf">
                PDF &amp; Office Tools ({PDF_OFFICE_TOOLS.length})
              </h3>
              <div className="x-grid">
                {PDF_GRID_TOOLS.map((tool) => (
                  <a
                    key={tool.id}
                    href={`/tools/${tool.id}`}
                    className="x-tool"
                    onClick={spaNav(() => onOpenPdfTool(tool.id))}
                  >
                    <ToolScene toolId={tool.id} section="pdf" />
                    <strong>{tool.title}</strong>
                    <small>{tool.desc}</small>
                  </a>
                ))}
              </div>

              <h3 className="x-group" id="g-img">
                Image &amp; Video Studio ({DESIGNER_IMAGE_TOOLS.length})
              </h3>
              <div className="x-grid">
                {DESIGNER_IMAGE_TOOLS.map((tool) => (
                  <a
                    key={tool.id}
                    href={`/image-tools/${tool.id}`}
                    className="x-tool"
                    onClick={spaNav(() => onOpenImageTool(tool.id))}
                  >
                    <ToolScene toolId={tool.id} section="image" />
                    <strong>{tool.title}</strong>
                    <small>{tool.desc}</small>
                  </a>
                ))}
              </div>
            </div>
          </section>

          {/* ================================================================= */}
          {/* 5. THREE-STEP 3D WORKFLOW                                         */}
          {/* ================================================================= */}
          <section aria-labelledby="workflow-heading" className="x-sec x-flow">
            <div className="x-in">
              <p className="x-kick">Three-Step Workflow</p>
              <h2 id="workflow-heading" className="x-h2">
                From raw file to finished packet in <span>three clean steps.</span>
              </h2>
              <p className="x-sub">
                No messy forms or cluttered menus. Pick a file, process locally, and export
                anywhere.
              </p>

              <div className="x-steps">
                <article className="x-step">
                  <span className="x-num">01</span>
                  <h3>Drop or Create Your Document</h3>
                  <p>
                    Open any PDF, Word, Excel, PowerPoint, or media file — or start blank inside
                    Cover Studio or Invoice Builder.
                  </p>
                  <a
                    href="/tools/pdf-edit"
                    className="x-btn"
                    onClick={spaNav(() => onOpenPdfTool('pdf-edit'))}
                  >
                    Open PDF Editor &rarr;
                  </a>
                </article>

                <article className="x-step">
                  <span className="x-num">02</span>
                  <h3>Edit, Convert &amp; Chain Tools</h3>
                  <p>
                    Edit pages, erase backgrounds, apply stamps, or continue right into Compress,
                    Split, or Sign without leaving the tab.
                  </p>
                  <a
                    href="/image-tools/bg-remove"
                    className="x-btn"
                    onClick={spaNav(() => onOpenImageTool('bg-remove'))}
                  >
                    Open Image Studio &rarr;
                  </a>
                </article>

                <article className="x-step">
                  <span className="x-num">03</span>
                  <h3>Download, Print 80mm or Sync</h3>
                  <p>
                    Save final PDFs, ZIP image packs, share dual PNG invoices on WhatsApp/Email,
                    print 80mm thermal slips, or link Drive QR.
                  </p>
                  <a href="/studio" className="x-btn" onClick={spaNav(() => onNavigate('studio'))}>
                    Open Cover Studio &rarr;
                  </a>
                </article>
              </div>
            </div>
          </section>

          {/* ================================================================= */}
          {/* 6. CHROME EXTENSION COMPANION BANNER                              */}
          {/* ================================================================= */}
          <section aria-labelledby="extension-heading" className="x-sec x-ext">
            <div className="x-in x-banner">
              <div>
                <p className="x-kick">Desktop Browser Extension</p>
                <h2 id="extension-heading">
                  PaperLink Mini &mdash; PDF &amp; Image tools right in Chrome.
                </h2>
                <p className="x-sub">
                  Quickly convert, resize, compress, inspect metadata, and extract page text from
                  any browser tab without opening the full studio.
                </p>
              </div>
              <a
                className="x-btn"
                href={CHROME_EXTENSION_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Puzzle className="w-4 h-4 shrink-0" />
                <span>Add Chrome Extension</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </section>

          {/* ================================================================= */}
          {/* 7. FREQUENTLY ASKED QUESTIONS                                     */}
          {/* ================================================================= */}
          <section aria-labelledby="faq-heading" className="x-sec x-faq">
            <div className="x-in x-faqg">
              <div>
                <p className="x-kick">Quick Answers</p>
                <h2 id="faq-heading" className="x-h2">
                  Frequently Asked Questions
                </h2>
              </div>

              <div>
                {HOME_SEO_FAQS.map((faq) => (
                  <details key={faq.question}>
                    <summary>{faq.question}</summary>
                    <p>{faq.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* ================================================================= */}
        {/* 8. LIVE REVIEWS & RATINGS SECTION (Light/Dark Theme-Aware)        */}
        {/* ================================================================= */}
        <div
          className="bg-[var(--pl-bg)] text-zinc-900 dark:text-zinc-100"
          style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 500px' }}
        >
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

        {/* ================================================================= */}
        {/* 9. HIGHLIGHTED "WHAT IS PAPERLINK?" BAR & FOOTER                  */}
        {/* ================================================================= */}
        <footer className="border-t border-blue-900/60 bg-[#040a22] text-white py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="rounded-2xl border border-sky-400/35 bg-[linear-gradient(135deg,rgba(37,99,235,0.22),rgba(124,58,237,0.2))] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_14px_34px_-14px_rgba(37,99,235,0.5)]">
              <div className="flex items-start sm:items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[linear-gradient(135deg,#2563eb,#38bdf8)] text-white shadow-sm shrink-0">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">
                    New to PaperLink or want to share our full platform?
                  </p>
                  <p className="text-xs text-blue-100/85">
                    Explore our interactive architecture tour and download the 10-page PaperLink
                    Documentation PDF.
                  </p>
                </div>
              </div>

              <a
                href="/marketing"
                data-what-is-paperlink-btn="true"
                onClick={spaNav(() => onNavigate('marketing'))}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[linear-gradient(135deg,#2563eb,#7c3aed)] hover:opacity-95 text-xs sm:text-sm font-bold text-white shadow-[0_10px_26px_-6px_rgba(37,99,235,0.65)] ring-2 ring-sky-400/35 transition-all hover:-translate-y-0.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>What is PaperLink?</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-blue-100/80">
              <div>
                <PaperLinkLogo size="sm" showWordmark />
                <p className="mt-2">
                  Developed by <span className="font-semibold text-white">Team Terminators</span>{' '}
                  (Pakistan) &middot; Conversions run locally in your browser.
                </p>
                <p className="mt-1 text-[11px] font-mono text-blue-200/75">
                  Lead: Atif Ubed &middot; 2. Sufyan Ali &middot; 3. Muhammad Bilal &middot; 4.
                  Muhammad Arham &middot; 5. Manahil Shamsi
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-blue-100/80">
                <a
                  href="/marketing"
                  onClick={spaNav(() => onNavigate('marketing'))}
                  className="inline-flex items-center gap-1 min-h-[26px] font-bold text-sky-300 hover:underline transition-colors cursor-pointer"
                >
                  <span>What is PaperLink?</span>
                </a>
                <a
                  href="/studio"
                  onClick={spaNav(() => onNavigate('studio'))}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  Cover Studio
                </a>
                <a
                  href="/tools/pdf-edit"
                  onClick={spaNav(() => onOpenPdfTool('pdf-edit'))}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  PDF Tools
                </a>
                <a
                  href="/image-tools/bg-remove"
                  onClick={spaNav(() => onOpenImageTool('bg-remove'))}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  Image &amp; Video Tools
                </a>
                <a
                  href="/tools/pdf-merge"
                  onClick={spaNav(() => onNavigate('batch'))}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  Batch Queue
                </a>
                <a
                  href="/ai"
                  onClick={spaNav(() => onNavigate('ai'))}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  PaperLink AI
                </a>
                <a
                  href="/pricing"
                  onClick={spaNav(() => onNavigate('pricing'))}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  Pricing
                </a>
                <a
                  href="/review"
                  onClick={spaNav(() => onNavigate('review'))}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  Reviews
                </a>
                <a
                  href={CHROME_EXTENSION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 min-h-[26px] hover:text-white transition-colors"
                >
                  <span>Chrome Extension</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span className="text-blue-400/40" aria-hidden="true">
                  &middot;
                </span>
                <a
                  href="/extensionpolicy"
                  onClick={spaNav(() =>
                    onOpenLegal ? onOpenLegal('extensionpolicy') : onNavigate('extensionpolicy')
                  )}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  Extension Privacy
                </a>
                <a
                  href="/privacy"
                  onClick={spaNav(() =>
                    onOpenLegal ? onOpenLegal('privacy') : onNavigate('privacy')
                  )}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  Privacy Policy
                </a>
                <a
                  href="/terms"
                  onClick={spaNav(() => (onOpenLegal ? onOpenLegal('terms') : onNavigate('terms')))}
                  className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
                >
                  Terms of Service
                </a>
                {onOpenConsentSettings && (
                  <button
                    type="button"
                    onClick={onOpenConsentSettings}
                    className="inline-flex items-center min-h-[26px] hover:text-white transition-colors cursor-pointer"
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
