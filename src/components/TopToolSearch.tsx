import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  Crop,
  Droplets,
  Edit3,
  Eraser,
  EyeOff,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileType2,
  Film,
  FolderOpen,
  Image as ImageIcon,
  ImagePlus,
  Images,
  Layers,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Palette,
  PenTool,
  Presentation,
  QrCode,
  RefreshCw,
  RotateCw,
  ScanLine,
  Scissors,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Stamp,
  Sun,
  Table2,
  Building2,
  Briefcase,
  User as UserIcon,
  Wand2,
  UserSquare2,
  Receipt,
  X,
} from 'lucide-react';
import { AppView } from './Navbar';
import { PdfToolTab } from './PdfToolsPanel';
import { ImageToolTab } from './ImageToolsPanel';
import type { ThemeMode } from './SettingsModal';

export interface SearchableToolItem {
  id: string;
  title: string;
  category: 'Cover Studio' | 'PDF Tools' | 'Office' | 'Image Tools' | 'Video Tools';
  description: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  target:
    | { kind: 'view'; view: AppView | 'batch' | 'library' }
    | { kind: 'pdf'; tool: PdfToolTab }
    | { kind: 'image'; tool: ImageToolTab };
}

export const ALL_SEARCHABLE_TOOLS: SearchableToolItem[] = [
  // Cover Studio & Workspace
  {
    id: 'studio-cover',
    title: 'QR Cover Studio',
    category: 'Cover Studio',
    description: 'Create custom cover sheets with Drive QR codes',
    keywords: 'cover page builder qr drive sync theme print studio',
    icon: QrCode,
    target: { kind: 'view', view: 'studio' },
  },
  {
    id: 'ai-workspace',
    title: 'PaperLink AI Workspace',
    category: 'Cover Studio',
    description: 'Full-screen AI workspace for chat, drafting, OCR & analysis',
    keywords: 'ai workspace chat assistant gemini prompt smart helper',
    icon: Sparkles,
    target: { kind: 'view', view: 'ai' },
  },
  {
    id: 'studio-batch',
    title: 'Batch Cover Queue',
    category: 'Cover Studio',
    description: 'Generate multiple QR cover packets in one batch',
    keywords: 'batch multiple documents queue zip bulk upload',
    icon: Layers,
    target: { kind: 'view', view: 'batch' },
  },
  {
    id: 'studio-library',
    title: 'Document Library',
    category: 'Cover Studio',
    description: 'View saved Drive links, QR history & sent emails',
    keywords: 'library history saved links email log drive',
    icon: FolderOpen,
    target: { kind: 'view', view: 'library' },
  },
  {
    id: 'reviews-page',
    title: 'Reviews & Write a Review',
    category: 'Cover Studio',
    description: 'View live community ratings, team solutions, and submit a review',
    keywords: 'review reviews rating ratings feedback write comment testimonial',
    icon: Sparkles,
    target: { kind: 'view', view: 'review' },
  },
  {
    id: 'marketing-page',
    title: 'Product Overview & Documentation PDF',
    category: 'Cover Studio',
    description: 'Courier-inspired tour of all 42 PaperLink engines + downloadable PDF overview',
    keywords: 'marketing overview docs documentation pdf guide share pitch deck',
    icon: FileText,
    target: { kind: 'view', view: 'marketing' },
  },

  // PDF Tools
  {
    id: 'pdf-edit',
    title: 'Edit PDF',
    category: 'PDF Tools',
    description: 'Add text, images, whiteout, shapes & freehand ink',
    keywords: 'editor annotate write draw whiteout insert picture',
    icon: Edit3,
    target: { kind: 'pdf', tool: 'pdf-edit' },
  },
  {
    id: 'pdf-letterhead',
    title: 'Company Letterhead Generator',
    category: 'PDF Tools',
    description: '12+ professional business letterhead templates & export',
    keywords: 'letterhead stationery company template header logo footer official pad',
    icon: Building2,
    target: { kind: 'pdf', tool: 'pdf-letterhead' },
  },
  {
    id: 'pdf-invoice',
    title: 'Invoice & Receipt Generator',
    category: 'PDF Tools',
    description: 'Create invoice & payment receipt together, download both & share on WhatsApp/Email',
    keywords: 'invoice receipt bill billing payment voucher whatsapp email preset autofill quote',
    icon: Receipt,
    target: { kind: 'pdf', tool: 'pdf-invoice' },
  },
  {
    id: 'pdf-cv',
    title: 'CV & Resume Designer',
    category: 'PDF Tools',
    description: '20 structured resume templates with multi-page PDF & Word export',
    keywords: 'cv resume curriculum vitae biodata portfolio template career job hiring ats docx',
    icon: Briefcase,
    target: { kind: 'pdf', tool: 'pdf-cv' },
  },
  {
    id: 'pdf-merge',
    title: 'PDF Merge & Arrange',
    category: 'PDF Tools',
    description: 'Combine multiple PDFs and rearrange pages directly',
    keywords: 'merge combine join bind pdf rearrange order',
    icon: Layers,
    target: { kind: 'pdf', tool: 'pdf-merge' },
  },
  {
    id: 'pdf-organize',
    title: 'Rearrange, Rotate & Delete Pages',
    category: 'PDF Tools',
    description: 'Reorder PDF sequence, rotate scans, or remove pages',
    keywords: 'rearrange reorder organize rotate delete pages turn',
    icon: RotateCw,
    target: { kind: 'pdf', tool: 'pdf-organize' },
  },
  {
    id: 'pdf-to-word',
    title: 'PDF to Word (.docx)',
    category: 'PDF Tools',
    description: 'Convert PDF pages into editable Word documents',
    keywords: 'pdf to word docx convert editable document',
    icon: FileType2,
    target: { kind: 'pdf', tool: 'pdf-to-word' },
  },
  {
    id: 'word-to-pdf',
    title: 'Word to PDF',
    category: 'PDF Tools',
    description: 'Turn .docx documents into clean print-ready PDFs',
    keywords: 'word to pdf docx doc convert',
    icon: FileText,
    target: { kind: 'pdf', tool: 'word-to-pdf' },
  },
  {
    id: 'pdf-compress',
    title: 'Compress PDF',
    category: 'PDF Tools',
    description: 'Reduce PDF file size with live size preview',
    keywords: 'compress shrink optimize reduce size mb kb',
    icon: Minimize2,
    target: { kind: 'pdf', tool: 'pdf-compress' },
  },
  {
    id: 'pdf-split',
    title: 'Split & Extract PDF',
    category: 'PDF Tools',
    description: 'Extract custom page ranges or burst individual pages',
    keywords: 'split extract cut burst pages range',
    icon: Scissors,
    target: { kind: 'pdf', tool: 'pdf-split' },
  },
  {
    id: 'pdf-to-image',
    title: 'PDF to Image',
    category: 'PDF Tools',
    description: 'Export PDF pages as crisp PNG, JPG, or WebP + ZIP',
    keywords: 'pdf to image png jpg webp zip render export',
    icon: FileImage,
    target: { kind: 'pdf', tool: 'pdf-to-image' },
  },
  {
    id: 'image-to-pdf',
    title: 'Images to PDF',
    category: 'PDF Tools',
    description: 'Combine photos and scans into an A4 or Letter PDF',
    keywords: 'images to pdf jpg png photos combine scan',
    icon: ImageIcon,
    target: { kind: 'pdf', tool: 'image-to-pdf' },
  },
  {
    id: 'pdf-add-images',
    title: 'Add Pictures to PDF',
    category: 'PDF Tools',
    description: 'Place photos, ID cards, or logos onto PDF pages',
    keywords: 'add pictures images photo id logo insert pdf',
    icon: ImagePlus,
    target: { kind: 'pdf', tool: 'pdf-add-images' },
  },
  {
    id: 'pdf-scan-crop',
    title: 'Crop & Auto-Scan PDF',
    category: 'PDF Tools',
    description: 'Flatten phone photos, fix skew & clean shadows',
    keywords: 'crop scan perspective deskew camscanner clean flatten',
    icon: ScanLine,
    target: { kind: 'pdf', tool: 'pdf-scan-crop' },
  },
  {
    id: 'pdf-watermark-remove',
    title: 'PDF Watermark Remover',
    category: 'PDF Tools',
    description: 'Clean diagonal stamps and scanner marks from PDFs',
    keywords: 'remove watermark clean stamp erase pdf',
    icon: Droplets,
    target: { kind: 'pdf', tool: 'pdf-watermark-remove' },
  },
  {
    id: 'pdf-watermark-add',
    title: 'Watermark & Page Numbers',
    category: 'PDF Tools',
    description: 'Stamp CONFIDENTIAL/DRAFT text and page numbers',
    keywords: 'add watermark stamp page numbers header footer',
    icon: Stamp,
    target: { kind: 'pdf', tool: 'pdf-watermark-add' },
  },
  {
    id: 'pdf-sign',
    title: 'Sign & Stamp PDF',
    category: 'PDF Tools',
    description: 'Draw or upload a signature and stamp pages cleanly',
    keywords: 'sign signature stamp initial approve e-sign',
    icon: PenTool,
    target: { kind: 'pdf', tool: 'pdf-sign' },
  },
  {
    id: 'pdf-protect',
    title: 'Protect / Unlock PDF',
    category: 'PDF Tools',
    description: 'Add password encryption or unlock protected PDFs',
    keywords: 'protect lock password encrypt unlock decrypt security',
    icon: Lock,
    target: { kind: 'pdf', tool: 'pdf-protect' },
  },

  // Office Utilities
  {
    id: 'office-ppt-to-pdf',
    title: 'PPT to PDF',
    category: 'Office',
    description: 'Convert PowerPoint (.pptx) presentations to PDF',
    keywords: 'ppt pptx powerpoint slides to pdf',
    icon: Presentation,
    target: { kind: 'pdf', tool: 'ppt-to-pdf' },
  },
  {
    id: 'office-ppt-to-image',
    title: 'PPT to Image',
    category: 'Office',
    description: 'Export presentation slides as HD PNG/JPG images',
    keywords: 'ppt pptx powerpoint slides to image png jpg',
    icon: ImageIcon,
    target: { kind: 'pdf', tool: 'ppt-to-image' },
  },
  {
    id: 'office-excel-to-pdf',
    title: 'Excel to PDF',
    category: 'Office',
    description: 'Convert .xlsx or .csv spreadsheets into PDF tables',
    keywords: 'excel xlsx csv spreadsheet to pdf table',
    icon: FileSpreadsheet,
    target: { kind: 'pdf', tool: 'excel-to-pdf' },
  },
  {
    id: 'office-excel-to-image',
    title: 'Excel to Image',
    category: 'Office',
    description: 'Render spreadsheet tables into crisp image cards',
    keywords: 'excel xlsx csv to image table png',
    icon: ImageIcon,
    target: { kind: 'pdf', tool: 'excel-to-image' },
  },
  {
    id: 'office-pdf-to-excel',
    title: 'PDF to Excel',
    category: 'Office',
    description: 'Extract PDF tables into .xlsx or .csv sheets',
    keywords: 'pdf to excel xlsx csv extract table',
    icon: Table2,
    target: { kind: 'pdf', tool: 'pdf-to-excel' },
  },
  {
    id: 'office-pdf-to-ppt',
    title: 'PDF to PPT',
    category: 'Office',
    description: 'Build editable PowerPoint decks from PDF sheets',
    keywords: 'pdf to ppt pptx powerpoint slides',
    icon: Presentation,
    target: { kind: 'pdf', tool: 'pdf-to-ppt' },
  },

  // Video Tools
  {
    id: 'vid-watermark',
    title: 'Video Watermark Studio',
    category: 'Video Tools',
    description: 'Overlay transparent logos or text on videos cleanly',
    keywords: 'video watermark logo transparent background remover stamp reel clip',
    icon: Stamp,
    target: { kind: 'image', tool: 'video-watermark' },
  },
  {
    id: 'vid-enhance',
    title: 'Video Quality Enhancer',
    category: 'Video Tools',
    description: 'Boost sharpness, denoise grain, HDR contrast & upscale HD/4K',
    keywords: 'video quality enhancer upscale hd 4k sharpen denoise hdr clarity',
    icon: Film,
    target: { kind: 'image', tool: 'video-enhance' },
  },
  {
    id: 'vid-trim',
    title: 'Trim, Crop & Speed Video',
    category: 'Video Tools',
    description: 'Cut video clips, reframe 9:16/16:9/1:1 & change speed',
    keywords: 'video trim cut crop aspect speed slow fast mute editor',
    icon: Scissors,
    target: { kind: 'image', tool: 'video-trim' },
  },
  {
    id: 'vid-compress',
    title: 'Video Compress & Convert',
    category: 'Video Tools',
    description: 'Save master bitrate or compress video cleanly for sharing',
    keywords: 'video compress shrink convert mp4 webm bitrate quality',
    icon: Minimize2,
    target: { kind: 'image', tool: 'video-compress' },
  },

  // Image Tools
  {
    id: 'img-quality-enhance',
    title: 'Vector & Photo Quality Enhancer',
    category: 'Image Tools',
    description: '2x/4x HD upscale, vector edge crispness & denoise',
    keywords: 'enhance quality upscale vector logo sharpen crisp clarity denoise hd',
    icon: Wand2,
    target: { kind: 'image', tool: 'quality-enhance' },
  },
  {
    id: 'img-bg-remove',
    title: 'Background Remover',
    category: 'Image Tools',
    description: 'Remove image backgrounds locally with split preview',
    keywords: 'bg background remover cutout transparent eraser ai',
    icon: Eraser,
    target: { kind: 'image', tool: 'bg-remove' },
  },
  {
    id: 'img-bulk-bg-remove',
    title: 'Bulk BG Remover',
    category: 'Image Tools',
    description: 'Remove backgrounds across multiple photos into a ZIP',
    keywords: 'bulk batch background remove product photos zip',
    icon: Layers,
    target: { kind: 'image', tool: 'bulk-bg-remove' },
  },
  {
    id: 'img-passport-photo',
    title: 'Passport Photo Maker',
    category: 'Image Tools',
    description: 'Auto face crop, enhance, outfits, blue/white BG & 4×6/A4 print sheets',
    keywords: 'passport photo maker id visa 35x45 2x2 300 dpi blue white background cutout suit print sheet 4x6 a4',
    icon: UserSquare2,
    target: { kind: 'image', tool: 'passport-photo' },
  },
  {
    id: 'img-photo-batch',
    title: 'Photo Batch Studio',
    category: 'Image Tools',
    description: 'Color looks, categorized presets, frames & ZIP export',
    keywords: 'photo batch studio presets filter frame watermark zip professional minimalist creative',
    icon: Images,
    target: { kind: 'image', tool: 'photo-batch' },
  },
  {
    id: 'img-watermark-remove',
    title: 'Image Watermark Remover',
    category: 'Image Tools',
    description: 'Brush or box-select unwanted text & marks from photos',
    keywords: 'watermark remover brush erase clean photo object',
    icon: Droplets,
    target: { kind: 'image', tool: 'watermark-remove' },
  },
  {
    id: 'img-blur-redact',
    title: 'Blur & Redact',
    category: 'Image Tools',
    description: 'Hide faces, phone numbers & sensitive areas',
    keywords: 'blur redact pixelate censor hide face phone privacy',
    icon: EyeOff,
    target: { kind: 'image', tool: 'blur-redact' },
  },
  {
    id: 'img-grid-collage',
    title: 'Photo Grid / IDs',
    category: 'Image Tools',
    description: 'Join front+back ID cards or build clean photo grids',
    keywords: 'grid collage id card front back combine photos',
    icon: LayoutGrid,
    target: { kind: 'image', tool: 'grid-collage' },
  },
  {
    id: 'img-resize',
    title: 'Image Resize',
    category: 'Image Tools',
    description: 'Resize photos for social, print, or custom pixels',
    keywords: 'resize dimensions width height pixels scale social',
    icon: Maximize2,
    target: { kind: 'image', tool: 'resize' },
  },
  {
    id: 'img-convert',
    title: 'Convert Image Format',
    category: 'Image Tools',
    description: 'Convert between PNG, JPG, WebP, BMP & ICO Favicons',
    keywords: 'convert format png jpg jpeg webp bmp ico favicon',
    icon: RefreshCw,
    target: { kind: 'image', tool: 'convert' },
  },
  {
    id: 'img-crop',
    title: 'Crop & Rotate Image',
    category: 'Image Tools',
    description: 'Crop 1:1, 4:5, 16:9 ratios, rotate or flip images',
    keywords: 'crop rotate flip aspect ratio trim',
    icon: Crop,
    target: { kind: 'image', tool: 'crop' },
  },
  {
    id: 'img-compress',
    title: 'Compress Image',
    category: 'Image Tools',
    description: 'Shrink JPG/WebP size with instant before/after preview',
    keywords: 'compress image shrink size quality optimize',
    icon: Minimize2,
    target: { kind: 'image', tool: 'compress' },
  },
  {
    id: 'img-filters',
    title: 'Filters & Hex Palette',
    category: 'Image Tools',
    description: 'Adjust color grading and extract top hex brand colors',
    keywords: 'filters hex color palette brightness contrast grade',
    icon: Sliders,
    target: { kind: 'image', tool: 'filters' },
  },
];

const QUICK_PICKS = new Set([
  'pdf-invoice',
  'pdf-merge',
  'pdf-edit',
  'pdf-organize',
  'pdf-to-word',
  'img-bg-remove',
  'img-photo-batch',
  'studio-cover',
  'ai-workspace',
]);

export const OPEN_COMMAND_PALETTE_EVENT = 'paperlink:open-command-palette';

export function openGlobalCommandPalette() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
}

export interface CommandQuickAction {
  id: string;
  title: string;
  subtitle: string;
  keywords: string;
  badge?: string;
  isActive?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

export interface GlobalCommandPaletteProps {
  onSelectTool: (tool: SearchableToolItem) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenAiWorkspace: () => void;
}

function scoreToolMatches(q: string): SearchableToolItem[] {
  const trimmed = q.trim().toLowerCase();
  if (!trimmed) {
    return ALL_SEARCHABLE_TOOLS.filter((t) => QUICK_PICKS.has(t.id));
  }
  const terms = trimmed.split(/\s+/).filter(Boolean);
  const scored = ALL_SEARCHABLE_TOOLS.map((tool) => {
    const titleLow = tool.title.toLowerCase();
    const catLow = tool.category.toLowerCase();
    const haystack = `${titleLow} ${catLow} ${tool.description.toLowerCase()} ${tool.keywords.toLowerCase()}`;
    if (!terms.every((t) => haystack.includes(t))) return null;

    let score = 0;
    if (titleLow === trimmed) score += 100;
    else if (titleLow.startsWith(trimmed)) score += 60;
    else if (titleLow.includes(trimmed)) score += 35;
    else if (catLow.includes(trimmed)) score += 15;
    else score += 5;
    return { tool, score };
  }).filter((x): x is { tool: SearchableToolItem; score: number } => x !== null);

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 8).map((s) => s.tool);
}

export const GlobalCommandPalette: React.FC<GlobalCommandPaletteProps> = ({
  onSelectTool,
  themeMode,
  onChangeThemeMode,
  onOpenProfile,
  onOpenSettings,
  onOpenAiWorkspace,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const activeTag = (document.activeElement?.tagName || '').toLowerCase();
        const isEditable =
          activeTag === 'input' ||
          activeTag === 'textarea' ||
          activeTag === 'select' ||
          (document.activeElement as HTMLElement | null)?.isContentEditable;
        if (!isEditable) {
          e.preventDefault();
          setIsOpen(true);
        }
      }
    };

    const onCustomOpen = () => setIsOpen(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onCustomOpen);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setHighlightIdx(0);
      return;
    }
    const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen]);

  const quickActions: CommandQuickAction[] = useMemo(
    () => [
      {
        id: 'act-ai-workspace',
        title: 'Open PaperLink AI Workspace',
        subtitle: 'Full-screen AI assistant, summarizing & smart drafting',
        keywords: 'ai chat assistant workspace gemini draft open',
        badge: 'Workspace',
        icon: Sparkles,
        run: onOpenAiWorkspace,
      },
      {
        id: 'act-profile',
        title: 'Open Profile & Business Vault',
        subtitle: 'Manage saved business info, brand kits, stamps & biodata',
        keywords: 'profile business vault logo signature tax id account',
        badge: 'Account',
        icon: UserIcon,
        run: onOpenProfile,
      },
      {
        id: 'act-settings',
        title: 'Open Settings & Preferences',
        subtitle: 'Configure themes, layout size, tutorials & defaults',
        keywords: 'settings preferences defaults font paper size tutorial',
        badge: 'Prefs',
        icon: Settings,
        run: onOpenSettings,
      },
      {
        id: 'act-theme-system',
        title: 'Theme: Auto (System Light/Dark)',
        subtitle: 'Automatically match your device light or dark appearance',
        keywords: 'theme auto system dark light pc appearance mode',
        badge: 'Theme',
        isActive: themeMode === 'system',
        icon: Monitor,
        run: () => onChangeThemeMode('system'),
      },
      {
        id: 'act-theme-dark',
        title: 'Theme: Dark Cobalt',
        subtitle: 'Switch to low-glare dark workspace with crisp blue buttons',
        keywords: 'theme dark night mode cobalt blue appearance',
        badge: 'Theme',
        isActive: themeMode === 'dark',
        icon: Moon,
        run: () => onChangeThemeMode('dark'),
      },
      {
        id: 'act-theme-light',
        title: 'Theme: Clean Light',
        subtitle: 'Switch to high-contrast daylight workspace',
        keywords: 'theme light white day mode appearance',
        badge: 'Theme',
        isActive: themeMode === 'light',
        icon: Sun,
        run: () => onChangeThemeMode('light'),
      },
      {
        id: 'act-theme-studio',
        title: 'Theme: Studio Slate',
        subtitle: 'Switch to balanced studio slate & warm paper palette',
        keywords: 'theme studio slate gray palette mode appearance',
        badge: 'Theme',
        isActive: themeMode === 'studio',
        icon: Palette,
        run: () => onChangeThemeMode('studio'),
      },
    ],
    [onChangeThemeMode, onOpenAiWorkspace, onOpenProfile, onOpenSettings, themeMode]
  );

  const filteredTools = useMemo(() => scoreToolMatches(query), [query]);

  const filteredActions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return quickActions.slice(0, 6);
    }
    const terms = trimmed.split(/\s+/).filter(Boolean);
    return quickActions.filter((action) => {
      const haystack = `${action.title} ${action.subtitle} ${action.keywords} ${action.badge || ''}`.toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });
  }, [query, quickActions]);

  const combinedItems = useMemo(
    () => [
      ...filteredTools.map((tool) => ({ kind: 'tool' as const, tool })),
      ...filteredActions.map((action) => ({ kind: 'action' as const, action })),
    ],
    [filteredTools, filteredActions]
  );

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, isOpen]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-palette-idx="${highlightIdx}"]`) as HTMLElement | null;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [highlightIdx, isOpen]);

  const executeItem = (idx: number) => {
    const entry = combinedItems[idx];
    if (!entry) return;
    setIsOpen(false);
    if (entry.kind === 'tool') {
      onSelectTool(entry.tool);
    } else {
      entry.action.run();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (combinedItems.length > 0) {
        setHighlightIdx((prev) => (prev + 1) % combinedItems.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (combinedItems.length > 0) {
        setHighlightIdx((prev) => (prev - 1 + combinedItems.length) % combinedItems.length);
      }
      return;
    }
    if (e.key === 'Enter' && combinedItems.length > 0) {
      e.preventDefault();
      executeItem(highlightIdx);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] bg-slate-950/55 dark:bg-black/75 backdrop-blur-xs flex items-start justify-center px-3 pt-14 sm:pt-20 pb-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setIsOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global command palette"
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-[0_24px_70px_-16px_rgba(15,23,42,0.35)] dark:shadow-[0_28px_80px_-16px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        <div className="p-3 border-b border-slate-100 dark:border-zinc-800/80 bg-slate-50/75 dark:bg-zinc-900/50">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-3.5 text-blue-600 dark:text-blue-400 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search tools, Invoice & 80mm Receipt, themes, or settings..."
              aria-label="Search tools and quick actions"
              className="w-full h-11 pl-10 pr-20 rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-600/20 transition-all"
            />
            <div className="absolute right-2.5 flex items-center gap-1.5">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-900 text-[11px] font-mono text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                ESC
              </button>
            </div>
          </div>
        </div>

        <div ref={listRef} className="max-h-[62vh] overflow-y-auto p-2 space-y-3">
          {combinedItems.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
              No matching tools or actions. Try &ldquo;invoice&rdquo;, &ldquo;dark&rdquo;, &ldquo;merge&rdquo;, or &ldquo;profile&rdquo;.
            </div>
          ) : (
            <>
              {filteredTools.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    <span>{query.trim() ? 'Matching Tools' : 'Quick Jump Tools'}</span>
                    <span className="font-mono tabular-nums">{filteredTools.length}</span>
                  </div>
                  <div className="space-y-0.5">
                    {filteredTools.map((tool, toolIdx) => {
                      const Icon = tool.icon;
                      const active = toolIdx === highlightIdx;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          data-palette-idx={toolIdx}
                          onMouseEnter={() => setHighlightIdx(toolIdx)}
                          onClick={() => executeItem(toolIdx)}
                          className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-3 transition-colors cursor-pointer ${
                            active
                              ? 'bg-blue-50 dark:bg-blue-500/15 ring-1 ring-blue-200 dark:ring-blue-500/35'
                              : 'hover:bg-slate-50 dark:hover:bg-zinc-900/60'
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                              active
                                ? 'border-blue-300 dark:border-blue-500/40 bg-white dark:bg-zinc-950 text-blue-600 dark:text-blue-400 shadow-2xs'
                                : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white truncate">
                              <span className="truncate">{tool.title}</span>
                              <span className="text-slate-300 dark:text-zinc-600 font-normal shrink-0">·</span>
                              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 shrink-0">
                                {tool.category}
                              </span>
                            </span>
                            <span className="block text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                              {tool.description}
                            </span>
                          </span>
                          <ArrowRight
                            className={`w-3.5 h-3.5 shrink-0 transition-all ${
                              active
                                ? 'text-blue-600 dark:text-blue-400 translate-x-0 opacity-100'
                                : 'text-slate-300 dark:text-zinc-600 -translate-x-1 opacity-0'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredActions.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    <span>Quick Actions &amp; Themes</span>
                    <span className="font-mono tabular-nums">{filteredActions.length}</span>
                  </div>
                  <div className="space-y-0.5">
                    {filteredActions.map((action, actionOffset) => {
                      const idx = filteredTools.length + actionOffset;
                      const Icon = action.icon;
                      const active = idx === highlightIdx;
                      return (
                        <button
                          key={action.id}
                          type="button"
                          data-palette-idx={idx}
                          onMouseEnter={() => setHighlightIdx(idx)}
                          onClick={() => executeItem(idx)}
                          className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-3 transition-colors cursor-pointer ${
                            active
                              ? 'bg-blue-50 dark:bg-blue-500/15 ring-1 ring-blue-200 dark:ring-blue-500/35'
                              : 'hover:bg-slate-50 dark:hover:bg-zinc-900/60'
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                              active
                                ? 'border-blue-300 dark:border-blue-500/40 bg-white dark:bg-zinc-950 text-blue-600 dark:text-blue-400 shadow-2xs'
                                : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white truncate">
                              <span className="truncate">{action.title}</span>
                              {action.isActive && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold shrink-0">
                                  <Check className="w-2.5 h-2.5" />
                                  Active
                                </span>
                              )}
                            </span>
                            <span className="block text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                              {action.subtitle}
                            </span>
                          </span>
                          {action.badge && (
                            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-[10px] font-semibold text-slate-500 dark:text-zinc-400 shrink-0">
                              {action.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-3.5 py-2 border-t border-slate-100 dark:border-zinc-800/80 bg-slate-50/75 dark:bg-zinc-900/50 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-[10px]">
                ↑↓
              </kbd>{' '}
              Navigate
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-[10px]">
                Enter
              </kbd>{' '}
              Select
            </span>
          </div>
          <span>
            <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-[10px]">
              ⌘/Ctrl K
            </kbd>{' '}
            Toggle
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
};

interface TopToolSearchProps {
  onSelectTool: (tool: SearchableToolItem) => void;
  className?: string;
  autoFocus?: boolean;
  onAfterSelect?: () => void;
  variant?: 'inline' | 'mini';
}

export const TopToolSearch: React.FC<TopToolSearchProps> = ({
  onSelectTool,
  className = '',
  autoFocus = false,
  onAfterSelect,
  variant = 'inline',
}) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) {
      const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
      return () => window.cancelAnimationFrame(raf);
    }
  }, [autoFocus]);

  // Close dropdown on outside click (for inline fallback)
  useEffect(() => {
    if (variant === 'mini') return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [variant]);

  const filteredTools = useMemo(() => scoreToolMatches(query), [query]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, isOpen]);

  const handlePick = (item: SearchableToolItem) => {
    onSelectTool(item);
    setQuery('');
    setIsOpen(false);
    inputRef.current?.blur();
    onAfterSelect?.();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      setHighlightIdx((prev) =>
        filteredTools.length === 0 ? 0 : (prev + 1) % filteredTools.length
      );
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIsOpen(true);
      setHighlightIdx((prev) =>
        filteredTools.length === 0 ? 0 : (prev - 1 + filteredTools.length) % filteredTools.length
      );
      return;
    }
    if (e.key === 'Enter' && filteredTools.length > 0) {
      e.preventDefault();
      const target = filteredTools[highlightIdx] || filteredTools[0];
      if (target) handlePick(target);
    }
  };

  if (variant === 'mini') {
    return (
      <div ref={containerRef} className={`relative ${className}`}>
        <button
          type="button"
          onClick={() => openGlobalCommandPalette()}
          aria-label="Search tools and quick actions (Cmd+K)"
          title="Command Palette (Cmd/Ctrl + K or /)"
          className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-slate-200/95 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-50 dark:hover:bg-zinc-800/80 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-all duration-150 cursor-pointer shrink-0 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Search className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <Search className="w-4 h-4 absolute left-3.5 z-10 pointer-events-none text-slate-400 dark:text-zinc-500" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls="paperlink-tool-search-list"
          aria-label="Search tools"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder="Search PDF, Cover, Letterhead, or Image tools..."
          className="relative z-10 w-full h-10 pl-10 pr-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 transition-all duration-150"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear tool search"
            className="absolute right-2.5 z-10 p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 h-5 text-[11px] font-mono text-slate-400 dark:text-zinc-500 border border-slate-200 dark:border-zinc-800 rounded-md bg-white dark:bg-zinc-950 absolute right-2.5 z-10 pointer-events-none select-none">
            /
          </kbd>
        )}
      </div>

      {isOpen && (
        <div
          id="paperlink-tool-search-list"
          role="listbox"
          className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-full sm:w-[380px] rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.8)] z-50 overflow-hidden"
        >
          <div className="px-3.5 py-2 border-b border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
            <span className="font-semibold tracking-tight">
              {query.trim() ? `Results for "${query.trim()}"` : 'Quick Jump'}
            </span>
            <span className="tabular-nums font-mono text-[11px] text-slate-400 dark:text-zinc-500">
              {filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'}
            </span>
          </div>

          {filteredTools.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
              No matching tools. Try &ldquo;merge&rdquo;, &ldquo;letterhead&rdquo;, &ldquo;word&rdquo;, or &ldquo;enhance&rdquo;.
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
              {filteredTools.map((tool, idx) => {
                const Icon = tool.icon;
                const active = idx === highlightIdx;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setHighlightIdx(idx)}
                    onClick={() => handlePick(tool)}
                    className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-zinc-900/60'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        active
                          ? 'border-blue-300 dark:border-blue-500/40 bg-white dark:bg-zinc-950 text-blue-600 dark:text-blue-400 shadow-2xs'
                          : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white truncate">
                        <span className="truncate">{tool.title}</span>
                        <span className="text-slate-300 dark:text-zinc-600 font-normal shrink-0">·</span>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 shrink-0">
                          {tool.category}
                        </span>
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {tool.description}
                      </span>
                    </span>
                    <ArrowRight
                      className={`w-3.5 h-3.5 shrink-0 transition-all ${
                        active
                          ? 'text-blue-600 dark:text-blue-400 translate-x-0 opacity-100'
                          : 'text-slate-300 dark:text-zinc-600 -translate-x-1 opacity-0'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
