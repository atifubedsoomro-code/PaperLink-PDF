import type { AppView } from '../components/Navbar';
import type { PdfToolTab } from '../components/PdfToolsPanel';
import type { ImageToolTab } from '../components/ImageToolsPanel';

export const CANONICAL_ORIGIN = 'https://paperlink-pdf.vercel.app';

export interface RouteMeta {
  title: string;
  description: string;
}

export interface SitemapRouteEntry {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority: string;
}

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export const HOME_SEO_FAQS: SeoFaqItem[] = [
  {
    question: 'Are my PDFs, invoices, or photos uploaded to a server?',
    answer:
      'No. Cover Studio, the 42 PDF, Office, Image, and Video tools, and the Invoice & 80mm Receipt builder process files locally inside your browser with zero server retention.',
  },
  {
    question: 'Can I generate an A4 invoice and an 80mm thermal receipt together?',
    answer:
      'Yes. Our 3-step Invoice & Receipt builder saves your business profile, client vault, and item catalog locally, then generates a matching A4 PDF invoice and a crisp black-and-white 80mm thermal receipt for the same customer.',
  },
  {
    question: 'How do QR-linked Google Drive cover pages work?',
    answer:
      'Cover Studio creates an executive print-ready PDF cover sheet stamped with a scannable QR code linked directly to your Google Drive file or folder, keeping printed binders synchronized with live updates.',
  },
  {
    question: 'Can I move a finished file straight into another PaperLink tool?',
    answer:
      'Yes. Cross-tool output handoffs let you send exported PDFs or edited images directly into Compress, Split, Sign & Stamp, or Images to PDF in one click without downloading and re-uploading.',
  },
];

const PDF_TOOL_META: Record<PdfToolTab, RouteMeta> = {
  'pdf-edit': {
    title: 'Edit PDF - PaperLink',
    description: 'Annotate, type text, highlight, draw, and modify PDF pages directly in your browser.',
  },
  'pdf-merge': {
    title: 'Merge PDF - PaperLink',
    description: 'Combine multiple PDF documents into a single organized file locally in your browser.',
  },
  'pdf-compress': {
    title: 'Compress PDF - PaperLink',
    description: 'Reduce PDF file size locally with accurate size estimates and crisp visual quality.',
  },
  'pdf-split': {
    title: 'Split PDF - PaperLink',
    description: 'Extract specific pages or split a PDF document into separate files privately.',
  },
  'pdf-organize': {
    title: 'Organize & Rotate PDF - PaperLink',
    description: 'Reorder, rotate, duplicate, or delete PDF pages using a visual thumbnail workspace.',
  },
  'pdf-sign': {
    title: 'Sign & Stamp PDF - PaperLink',
    description: 'Draw or upload a signature and place approval stamps on any PDF page locally.',
  },
  'pdf-protect': {
    title: 'Protect PDF - PaperLink',
    description: 'Secure PDF documents with password protection and permission controls.',
  },
  'pdf-letterhead': {
    title: 'Company Letterhead Designer - PaperLink',
    description: 'Create and apply branded company letterheads to PDF documents with reusable presets.',
  },
  'pdf-cv': {
    title: 'CV & Resume Designer - PaperLink',
    description: 'Build polished resumes and CVs from 20 structured templates with AI bullet rewriting and ATS scoring.',
  },
  'pdf-invoice': {
    title: 'Invoice & Receipt Generator - PaperLink',
    description: 'Create matching invoices and payment receipts together with presets, profile auto-fill, one-click dual download, and direct WhatsApp or Email image sharing.',
  },
  'pdf-certificate': {
    title: 'Single & Bulk Certificate Generator - PaperLink',
    description: 'Design awards from 20+ certificate templates and font pairings, and batch-generate PDFs or ZIPs from CSV/Excel.',
  },
  'ai-linkedin': {
    title: 'AI LinkedIn Profile Analyzer - PaperLink',
    description: 'Score your LinkedIn profile for recruiter visibility and generate ready-to-paste headline, About, and experience edits.',
  },
  'ai-humanizer': {
    title: 'Document Humanizer & Originality Check - PaperLink',
    description: 'Detect robotic phrasing and originality risk signals, then rewrite documents into natural human tone.',
  },
  'ai-grammar': {
    title: 'AI Grammar & Style Checker - PaperLink',
    description: 'Proofread documents for grammar, spelling, punctuation, clarity, and tone with one-click fixes.',
  },
  'ai-assignments': {
    title: 'Bulk Assignments Checker (AI-OCR) - PaperLink',
    description: 'Grade batches of scanned or handwritten student assignments with AI-OCR and export a CSV gradebook.',
  },
  'ai-summarize': {
    title: 'AI Document Summarizer & Cover Copywriter - PaperLink',
    description: 'Summarize long documents into executive takeaways, study notes, or polished Cover Studio titles.',
  },
  'ai-translate': {
    title: 'Multi-Language Document Translator - PaperLink',
    description: 'Translate full documents naturally into 25+ languages while preserving structure and formatting.',
  },
  'pdf-to-word': {
    title: 'PDF to Word - PaperLink',
    description: 'Convert PDF documents into editable Word (.docx) files directly in your browser.',
  },
  'word-to-pdf': {
    title: 'Word to PDF - PaperLink',
    description: 'Convert Word (.docx) documents into clean, shareable PDF files locally.',
  },
  'pdf-to-image': {
    title: 'PDF to Image - PaperLink',
    description: 'Export PDF pages as high-resolution PNG or JPG images locally in your browser.',
  },
  'image-to-pdf': {
    title: 'Image to PDF - PaperLink',
    description: 'Convert JPG, PNG, and WebP photos into a clean, print-ready PDF document.',
  },
  'pdf-add-images': {
    title: 'Add Images to PDF - PaperLink',
    description: 'Insert, position, and resize images or logos onto existing PDF pages.',
  },
  'pdf-watermark-add': {
    title: 'Add Watermark to PDF - PaperLink',
    description: 'Stamp custom text or logo watermarks across PDF pages with opacity and angle controls.',
  },
  'pdf-watermark-remove': {
    title: 'Remove PDF Watermark - PaperLink',
    description: 'Cleanly remove or mask unwanted watermarks and overlays from PDF pages.',
  },
  'pdf-scan-crop': {
    title: 'Scan & Crop PDF - PaperLink',
    description: 'Trim margins, straighten scans, and enhance readability of scanned PDF documents.',
  },
  'ppt-to-pdf': {
    title: 'PowerPoint to PDF - PaperLink',
    description: 'Convert PowerPoint (.pptx) presentations into portable PDF files in your browser.',
  },
  'ppt-to-image': {
    title: 'PowerPoint to Image - PaperLink',
    description: 'Export PowerPoint slides as sharp PNG or JPG images locally.',
  },
  'excel-to-pdf': {
    title: 'Excel to PDF - PaperLink',
    description: 'Turn Excel spreadsheets (.xlsx) into neatly formatted PDF tables.',
  },
  'excel-to-image': {
    title: 'Excel to Image - PaperLink',
    description: 'Render Excel spreadsheet sheets as shareable high-resolution images.',
  },
  'pdf-to-excel': {
    title: 'PDF to Excel - PaperLink',
    description: 'Extract tables from PDF documents into editable Excel (.xlsx) spreadsheets.',
  },
  'pdf-to-ppt': {
    title: 'PDF to PowerPoint - PaperLink',
    description: 'Convert PDF pages into editable PowerPoint (.pptx) slide decks.',
  },
};

const IMAGE_TOOL_META: Record<ImageToolTab, RouteMeta> = {
  'passport-photo': {
    title: 'Passport Photo Maker (Free 300 DPI) - PaperLink',
    description:
      'Create print-ready passport and visa photos privately in your browser with auto face crop, 2x/4x enhance, free outfit overlays, background removal, and 4x6 or A4 print sheets.',
  },
  'bg-remove': {
    title: 'Remove Background - PaperLink',
    description: 'Remove image backgrounds locally in your browser with transparent or solid output.',
  },
  'bulk-bg-remove': {
    title: 'Bulk Background Remover - PaperLink',
    description: 'Batch-remove backgrounds from multiple photos at once right on your device.',
  },
  'photo-batch': {
    title: 'Photo Batch Studio - PaperLink',
    description: 'Resize, compress, rename, watermark, and convert multiple images in one batch.',
  },
  'quality-enhance': {
    title: 'Enhance Image Quality - PaperLink',
    description: 'Sharpen, upscale, and restore clarity to blurry or low-resolution photos.',
  },
  'watermark-remove': {
    title: 'Remove Image Watermark - PaperLink',
    description: 'Brush away unwanted marks, dates, or overlays from photos locally.',
  },
  'blur-redact': {
    title: 'Blur & Redact Image - PaperLink',
    description: 'Hide sensitive information, faces, or text with pixelate and blur brushes.',
  },
  'grid-collage': {
    title: 'Photo Grid & Collage - PaperLink',
    description: 'Arrange multiple photos into clean grid collages with custom spacing and frames.',
  },
  'pdf-to-image': {
    title: 'PDF to Image Converter - PaperLink',
    description: 'Render PDF pages into crisp PNG or JPG images ready for sharing.',
  },
  resize: {
    title: 'Resize Image - PaperLink',
    description: 'Resize photos to exact pixel dimensions or aspect ratios without losing quality.',
  },
  convert: {
    title: 'Convert Image Format - PaperLink',
    description: 'Convert images between PNG, JPG, WebP, and AVIF formats locally.',
  },
  crop: {
    title: 'Crop Image - PaperLink',
    description: 'Crop and rotate images with social, print, and freeform aspect ratio presets.',
  },
  compress: {
    title: 'Compress Image - PaperLink',
    description: 'Shrink image file sizes fast while keeping sharp detail and accurate colors.',
  },
  filters: {
    title: 'Image Filters & Adjustments - PaperLink',
    description: 'Fine-tune exposure, contrast, warmth, and editorial filters in real time.',
  },
  'video-watermark': {
    title: 'Video Watermark Tool - PaperLink',
    description: 'Add or mask watermarks on video clips directly inside your browser.',
  },
  'video-enhance': {
    title: 'Video HD Enhancer - PaperLink',
    description: 'Adjust sharpness, contrast, brightness, and color balance for cleaner video clips.',
  },
  'video-trim': {
    title: 'Trim Video - PaperLink',
    description: 'Cut and trim video clips precisely in your browser with no server uploads.',
  },
  'video-compress': {
    title: 'Compress Video - PaperLink',
    description: 'Reduce video file size for faster sharing while preserving playback clarity.',
  },
};

export function getRouteMeta(params: {
  view: AppView;
  studioSection: 'editor' | 'library';
  pdfTool: PdfToolTab;
  imageTool: ImageToolTab;
  isNotFound?: boolean;
}): RouteMeta {
  if (params.isNotFound) {
    return {
      title: 'Page Not Found (404) - PaperLink',
      description: 'The page you requested could not be found on PaperLink.',
    };
  }
  switch (params.view) {
    case 'home':
      return {
        title: 'PaperLink – QR Cover Studio, Invoice, PDF & Image Tools',
        description:
          'Design QR-linked document covers, paired A4 invoices with 80mm thermal receipts, and edit, merge, or compress PDFs, images, and videos locally.',
      };
    case 'studio':
      return params.studioSection === 'library'
        ? {
            title: 'Document Library - PaperLink',
            description: 'Browse, reopen, and manage your saved PaperLink cover pages, brand kits, and presets.',
          }
        : {
            title: 'Cover Studio - PaperLink',
            description: 'Design executive, print-ready document cover pages linked to Google Drive via QR code.',
          };
    case 'tools':
      return (
        PDF_TOOL_META[params.pdfTool] || {
          title: 'PDF & Office Tools - PaperLink',
          description: 'Local browser-based PDF, Word, Excel, PowerPoint, letterhead, and CV tools.',
        }
      );
    case 'image-tools':
      return (
        IMAGE_TOOL_META[params.imageTool] || {
          title: 'Image & Video Tools - PaperLink',
          description: 'Client-side photo batch editing, background removal, and video utility suite.',
        }
      );
    case 'pricing':
      return {
        title: 'Pricing (Starter, Pro & Advanced) - PaperLink',
        description: 'Compare PaperLink Starter, Pro, and Advanced plans with localized Paddle pricing and monthly or yearly billing.',
      };
    case 'checkout':
      return {
        title: 'Checkout - PaperLink',
        description: 'Complete your PaperLink subscription securely through Paddle Billing.',
      };
    case 'welcome':
      return {
        title: 'Welcome to PaperLink',
        description: 'Your PaperLink subscription is confirmed. Start using AI tools, Cover Studio, and bulk certificates.',
      };
    case 'privacy':
      return {
        title: 'Privacy Policy - PaperLink',
        description: 'Learn how PaperLink handles local document processing, authentication, and data privacy.',
      };
    case 'extensionpolicy':
      return {
        title: 'PaperLink Mini Privacy Policy - PaperLink',
        description: 'Privacy policy for the PaperLink Mini Chrome extension covering local storage, user-triggered autofill, permissions, and data control.',
      };
    case 'ai':
      return {
        title: 'PaperLink AI - Full Workspace',
        description: 'Full-screen AI workspace with split-pane artifacts, live output panel, document analysis, and draggable suggestions.',
      };
    case 'review':
      return {
        title: 'Reviews & Ratings - PaperLink',
        description: 'Read live verified PaperLink user ratings and team solutions, or write an anonymous review for Cover Studio, PDF, Invoice, and Image tools.',
      };
    case 'marketing':
      return {
        title: 'PaperLink Product Tour & Documentation PDF',
        description:
          'Explore the PaperLink document infrastructure: QR Cover Studio, 3-step Invoice & 80mm Receipt builder, 42 browser-private PDF & Image tools, and shareable PDF overview.',
      };
    case 'dev':
      return {
        title: 'Developer Console - PaperLink',
        description:
          'Restricted developer analytics, categorized visitor engagements, Welcome Card settings, and review moderation.',
      };
    case 'terms':
      return {
        title: 'Terms of Service - PaperLink',
        description: 'Read the PaperLink terms of service and acceptable use guidelines.',
      };
    case 'refund':
      return {
        title: 'Refund Policy - PaperLink',
        description: '14-day money-back guarantee and Paddle billing refund policy for PaperLink Pro.',
      };
    default:
      return {
        title: 'PaperLink - Smart Document Studio',
        description: 'Design print-ready document covers and process PDF, Office, image, and video files locally.',
      };
  }
}

const VALID_PDF_ROUTE_SLUGS = new Set<string>(Object.keys(PDF_TOOL_META));
const VALID_IMAGE_ROUTE_SLUGS = new Set<string>(Object.keys(IMAGE_TOOL_META));

const PDF_ROUTE_ALIASES: Record<string, PdfToolTab> = {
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

export interface ResolvedServerRoute {
  view: AppView;
  studioSection: 'editor' | 'library';
  pdfTool: PdfToolTab;
  imageTool: ImageToolTab;
  isNotFound: boolean;
  canonicalPath: string;
}

export function resolveRouteFromPathname(rawPathname: string): ResolvedServerRoute {
  const base: ResolvedServerRoute = {
    view: 'home',
    studioSection: 'editor',
    pdfTool: 'pdf-edit',
    imageTool: 'bg-remove',
    isNotFound: false,
    canonicalPath: '/',
  };
  const clean = (rawPathname || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const lower = clean.toLowerCase();

  if (lower === '/' || lower === '/index.html') return base;
  if (lower === '/pricing' || lower === '/pro' || lower === '/plans') {
    return { ...base, view: 'pricing', canonicalPath: '/pricing' };
  }
  if (lower === '/checkout') return { ...base, view: 'checkout', canonicalPath: '/checkout' };
  if (lower === '/welcome') return { ...base, view: 'welcome', canonicalPath: '/welcome' };
  if (lower === '/privacy' || lower === '/privacy-policy') {
    return { ...base, view: 'privacy', canonicalPath: '/privacy' };
  }
  if (lower === '/extensionpolicy' || lower === '/extension-policy') {
    return { ...base, view: 'extensionpolicy', canonicalPath: '/extensionpolicy' };
  }
  if (lower === '/ai') return { ...base, view: 'ai', canonicalPath: '/ai' };
  if (lower === '/review' || lower === '/reviews') {
    return { ...base, view: 'review', canonicalPath: '/review' };
  }
  if (lower === '/marketing' || lower === '/overview' || lower === '/docs') {
    return { ...base, view: 'marketing', canonicalPath: '/marketing' };
  }
  if (lower === '/dev' || lower === '/admin') {
    return { ...base, view: 'dev', canonicalPath: '/dev' };
  }
  if (lower === '/terms' || lower === '/terms-of-service') {
    return { ...base, view: 'terms', canonicalPath: '/terms' };
  }
  if (lower === '/refund' || lower === '/refund-policy' || lower === '/refunds') {
    return { ...base, view: 'refund', canonicalPath: '/refund' };
  }
  if (lower === '/studio') {
    return { ...base, view: 'studio', studioSection: 'editor', canonicalPath: '/studio' };
  }
  if (lower === '/studio/library' || lower === '/library') {
    return { ...base, view: 'studio', studioSection: 'library', canonicalPath: '/studio/library' };
  }
  if (lower === '/batch') {
    return { ...base, view: 'tools', pdfTool: 'pdf-merge', canonicalPath: '/tools/pdf-merge' };
  }
  if (lower === '/tools' || lower.startsWith('/tools/')) {
    const rest = lower.slice('/tools'.length).replace(/^\/+/, '');
    if (!rest) {
      return { ...base, view: 'tools', pdfTool: 'pdf-edit', canonicalPath: '/tools/pdf-edit' };
    }
    const slug = rest.split('/')[0] || '';
    const hasExtra = rest.includes('/');
    const resolved = (VALID_PDF_ROUTE_SLUGS.has(slug) ? (slug as PdfToolTab) : undefined) || PDF_ROUTE_ALIASES[slug];
    if (!resolved || hasExtra) {
      return { ...base, isNotFound: true, canonicalPath: clean };
    }
    return { ...base, view: 'tools', pdfTool: resolved, canonicalPath: `/tools/${resolved}` };
  }
  if (lower === '/image-tools' || lower.startsWith('/image-tools/')) {
    const rest = lower.slice('/image-tools'.length).replace(/^\/+/, '');
    if (!rest) {
      return { ...base, view: 'image-tools', imageTool: 'bg-remove', canonicalPath: '/image-tools/bg-remove' };
    }
    const slug = rest.split('/')[0] || '';
    const hasExtra = rest.includes('/');
    if (!VALID_IMAGE_ROUTE_SLUGS.has(slug) || hasExtra) {
      return { ...base, isNotFound: true, canonicalPath: clean };
    }
    return { ...base, view: 'image-tools', imageTool: slug as ImageToolTab, canonicalPath: `/image-tools/${slug}` };
  }
  return { ...base, isNotFound: true, canonicalPath: clean };
}

const HIGH_PRIORITY_PDF_TOOLS = new Set<PdfToolTab>([
  'pdf-edit',
  'pdf-to-word',
  'word-to-pdf',
  'pdf-merge',
  'pdf-compress',
  'pdf-split',
  'pdf-organize',
  'pdf-sign',
  'pdf-protect',
  'pdf-to-image',
  'image-to-pdf',
  'pdf-invoice',
  'pdf-cv',
  'pdf-certificate',
]);

const HIGH_PRIORITY_IMAGE_TOOLS = new Set<ImageToolTab>([
  'bg-remove',
  'passport-photo',
  'bulk-bg-remove',
  'quality-enhance',
  'resize',
  'convert',
  'compress',
]);

export function getIndexableSitemapRoutes(): SitemapRouteEntry[] {
  const core: SitemapRouteEntry[] = [
    { path: '/', changefreq: 'weekly', priority: '1.0' },
    { path: '/studio', changefreq: 'weekly', priority: '0.9' },
    { path: '/studio/library', changefreq: 'weekly', priority: '0.8' },
    { path: '/pricing', changefreq: 'weekly', priority: '0.8' },
    { path: '/ai', changefreq: 'weekly', priority: '0.9' },
    { path: '/review', changefreq: 'weekly', priority: '0.8' },
    { path: '/marketing', changefreq: 'weekly', priority: '0.9' },
  ];

  const pdfTools: SitemapRouteEntry[] = (Object.keys(PDF_TOOL_META) as PdfToolTab[]).map((slug) => ({
    path: `/tools/${slug}`,
    changefreq: HIGH_PRIORITY_PDF_TOOLS.has(slug) ? 'weekly' : 'monthly',
    priority: slug === 'pdf-edit' ? '0.9' : HIGH_PRIORITY_PDF_TOOLS.has(slug) ? '0.8' : '0.7',
  }));

  const imageTools: SitemapRouteEntry[] = (Object.keys(IMAGE_TOOL_META) as ImageToolTab[]).map((slug) => ({
    path: `/image-tools/${slug}`,
    changefreq: HIGH_PRIORITY_IMAGE_TOOLS.has(slug) ? 'weekly' : 'monthly',
    priority:
      slug === 'bg-remove' || slug === 'passport-photo'
        ? '0.9'
        : HIGH_PRIORITY_IMAGE_TOOLS.has(slug)
          ? '0.8'
          : '0.7',
  }));

  const legal: SitemapRouteEntry[] = [
    { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
    { path: '/terms', changefreq: 'yearly', priority: '0.3' },
    { path: '/refund', changefreq: 'yearly', priority: '0.3' },
    { path: '/extensionpolicy', changefreq: 'yearly', priority: '0.3' },
  ];

  return [...core, ...pdfTools, ...imageTools, ...legal];
}

export function renderSitemapXml(
  origin: string = CANONICAL_ORIGIN,
  lastmod = '2026-12-20'
): string {
  const baseOrigin = origin.replace(/\/+$/, '');
  const routes = getIndexableSitemapRoutes();
  const entries = routes
    .map(
      (entry) =>
        `  <url>\n` +
        `    <loc>${baseOrigin}${entry.path === '/' ? '/' : entry.path}</loc>\n` +
        `    <lastmod>${lastmod}</lastmod>\n` +
        `    <changefreq>${entry.changefreq}</changefreq>\n` +
        `    <priority>${entry.priority}</priority>\n` +
        `  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildRouteJsonLd(params: {
  meta: RouteMeta;
  canonicalUrl: string;
  includeHomeFaqs?: boolean;
}): Record<string, unknown> {
  const webAppNode: Record<string, unknown> = {
    '@type': 'WebApplication',
    name: params.includeHomeFaqs ? 'PaperLink' : params.meta.title,
    description: params.meta.description,
    url: params.canonicalUrl,
    image: `${CANONICAL_ORIGIN}/og-image.png`,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  if (!params.includeHomeFaqs) {
    return {
      '@context': 'https://schema.org',
      ...webAppNode,
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        ...webAppNode,
        featureList: [
          'QR-linked Google Drive Document Cover Studio',
          '3-step A4 Invoice and 80mm Black & White Thermal Receipt Generator',
          'Client-side PDF Editor, Merger, Compressor, Splitter, Signer & Office Converter',
          'Image Background Remover, 300 DPI Passport Photo Maker & Video Utilities',
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: HOME_SEO_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
    ],
  };
}

function upsertHtmlHeadTag(html: string, pattern: RegExp, tagHtml: string): string {
  if (pattern.test(html)) {
    return html.replace(pattern, tagHtml);
  }
  return html.replace('</head>', `    ${tagHtml}\n  </head>`);
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderSeoFallbackMarkup(resolved: ResolvedServerRoute, meta: RouteMeta): string {
  if (resolved.isNotFound || resolved.view === 'dev' || resolved.view === 'checkout' || resolved.view === 'welcome') {
    return (
      `<section aria-label="PaperLink status" style="max-width:720px;margin:48px auto;padding:24px;font-family:sans-serif">` +
      `<h2>${escapeHtmlText(meta.title)}</h2>` +
      `<p>${escapeHtmlText(meta.description)}</p>` +
      `<p><a href="/">Return to PaperLink Home</a></p>` +
      `</section>`
    );
  }

  const relatedLinks = [
    { href: '/', label: 'PaperLink Home' },
    { href: '/studio', label: 'QR Drive Cover Studio' },
    { href: '/tools/pdf-edit', label: 'Edit PDF' },
    { href: '/tools/pdf-merge', label: 'Merge PDF' },
    { href: '/tools/pdf-compress', label: 'Compress PDF' },
    { href: '/tools/pdf-invoice', label: 'A4 Invoice & 80mm Receipt Builder' },
    { href: '/tools/pdf-cv', label: 'CV & Resume Designer' },
    { href: '/tools/pdf-letterhead', label: 'Company Letterhead Designer' },
    { href: '/tools/pdf-to-word', label: 'PDF to Word' },
    { href: '/tools/word-to-pdf', label: 'Word to PDF' },
    { href: '/image-tools/bg-remove', label: 'Background Remover' },
    { href: '/image-tools/passport-photo', label: 'Passport Photo Maker (300 DPI)' },
    { href: '/ai', label: 'PaperLink AI Workspace' },
    { href: '/marketing', label: 'What is PaperLink? (Overview & PDF Guide)' },
    { href: '/review', label: 'User Reviews & Ratings' },
    { href: '/pricing', label: 'Pricing Plans' },
  ];

  const allRoutes = getIndexableSitemapRoutes()
    .filter((r) => r.path !== resolved.canonicalPath)
    .slice(0, 64)
    .map((r) => {
      const routeResolved = resolveRouteFromPathname(r.path);
      const routeMeta = getRouteMeta(routeResolved);
      return `<a href="${escapeHtmlAttr(r.path)}">${escapeHtmlText(routeMeta.title.replace(/\s*-\s*PaperLink$/, ''))}</a>`;
    })
    .join(' · ');

  const faqMarkup =
    resolved.view === 'home' || resolved.view === 'marketing'
      ? `<section aria-label="Frequently Asked Questions">` +
        `<h3>Frequently Asked Questions</h3>` +
        HOME_SEO_FAQS.map(
          (f) => `<div><strong>${escapeHtmlText(f.question)}</strong><p>${escapeHtmlText(f.answer)}</p></div>`
        ).join('') +
        `</section>`
      : '';

  const navMarkup = relatedLinks
    .map((item) => `<a href="${escapeHtmlAttr(item.href)}">${escapeHtmlText(item.label)}</a>`)
    .join(' · ');

  return (
    `<section aria-label="PaperLink page overview" style="max-width:960px;margin:40px auto;padding:24px;font-family:sans-serif;line-height:1.6">` +
    `<h2>${escapeHtmlText(meta.title)}</h2>` +
    `<p>${escapeHtmlText(meta.description)}</p>` +
    `<p>All PaperLink document, PDF, image, video, invoice, and QR cover workflows run privately inside your browser with zero server uploads.</p>` +
    faqMarkup +
    `<nav aria-label="Core PaperLink tools">${navMarkup}</nav>` +
    `<nav aria-label="All PaperLink tools directory" style="margin-top:16px;font-size:13px">${allRoutes}</nav>` +
    `</section>`
  );
}

export function injectRouteSeoIntoHtml(
  html: string,
  rawPathname: string,
  origin = CANONICAL_ORIGIN,
  options?: { includeFallbackBody?: boolean }
): { html: string; isNotFound: boolean } {
  const resolved = resolveRouteFromPathname(rawPathname);
  const meta = getRouteMeta(resolved);
  const baseOrigin = origin.replace(/\/+$/, '');
  const canonicalUrl = `${baseOrigin}${resolved.canonicalPath}`;
  const titleEsc = escapeHtmlText(meta.title);
  const titleAttr = escapeHtmlAttr(meta.title);
  const descAttr = escapeHtmlAttr(meta.description);
  const canonicalAttr = escapeHtmlAttr(canonicalUrl);
  const isNoIndex =
    resolved.isNotFound ||
    resolved.view === 'dev' ||
    resolved.view === 'checkout' ||
    resolved.view === 'welcome';
  const robotsValue = isNoIndex ? 'noindex, nofollow' : 'index, follow';

  const jsonLd = JSON.stringify(
    buildRouteJsonLd({
      meta,
      canonicalUrl,
      includeHomeFaqs: !resolved.isNotFound && resolved.view === 'home',
    })
  ).replace(/</g, '\\u003c');

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${titleEsc}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?content="[^"]*"[\s\S]*?\/?>/i,
      `<meta name="description" content="${descAttr}" />`
    );

  out = upsertHtmlHeadTag(
    out,
    /<meta\s+property="og:title"[\s\S]*?content="[^"]*"[\s\S]*?\/?>/i,
    `<meta property="og:title" content="${titleAttr}" />`
  );
  out = upsertHtmlHeadTag(
    out,
    /<meta\s+property="og:description"[\s\S]*?content="[^"]*"[\s\S]*?\/?>/i,
    `<meta property="og:description" content="${descAttr}" />`
  );
  out = upsertHtmlHeadTag(
    out,
    /<meta\s+property="og:url"[\s\S]*?content="[^"]*"[\s\S]*?\/?>/i,
    `<meta property="og:url" content="${canonicalAttr}" />`
  );
  out = upsertHtmlHeadTag(
    out,
    /<meta\s+property="og:site_name"[\s\S]*?content="[^"]*"[\s\S]*?\/?>/i,
    `<meta property="og:site_name" content="PaperLink" />`
  );
  out = upsertHtmlHeadTag(
    out,
    /<meta\s+name="twitter:title"[\s\S]*?content="[^"]*"[\s\S]*?\/?>/i,
    `<meta name="twitter:title" content="${titleAttr}" />`
  );
  out = upsertHtmlHeadTag(
    out,
    /<meta\s+name="twitter:description"[\s\S]*?content="[^"]*"[\s\S]*?\/?>/i,
    `<meta name="twitter:description" content="${descAttr}" />`
  );
  if (resolved.isNotFound) {
    out = out.replace(/<link\s+rel="canonical"[^>]*\/?>\s*/i, '');
  } else {
    out = upsertHtmlHeadTag(
      out,
      /<link\s+rel="canonical"[\s\S]*?href="[^"]*"[\s\S]*?\/?>/i,
      `<link rel="canonical" href="${canonicalAttr}" />`
    );
  }
  out = upsertHtmlHeadTag(
    out,
    /<meta\s+name="robots"[^>]*\/?>/i,
    `<meta name="robots" content="${robotsValue}" />`
  );
  out = upsertHtmlHeadTag(
    out,
    /<script[^>]+id="paperlink-jsonld"[^>]*>[\s\S]*?<\/script>/i,
    `<script id="paperlink-jsonld" type="application/ld+json">${jsonLd}</script>`
  );

  if (options?.includeFallbackBody) {
    const fallbackHtml = renderSeoFallbackMarkup(resolved, meta);
    out = out.replace(/<div id="root"><\/div>/i, `<div id="root">${fallbackHtml}</div>`);
  }

  return { html: out, isNotFound: resolved.isNotFound };
}

