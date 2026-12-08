import type { AppView } from '../components/Navbar';
import type { PdfToolTab } from '../components/PdfToolsPanel';
import type { ImageToolTab } from '../components/ImageToolsPanel';

export interface RouteMeta {
  title: string;
  description: string;
}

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
        title: 'PaperLink - Smart Document Cover Studio & Local PDF, Image & Video Tools',
        description:
          'Design QR-linked document cover pages and edit, merge, compress, sign PDFs, resumes, images, and videos privately in your browser.',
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
