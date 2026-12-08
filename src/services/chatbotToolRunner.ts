import { AppView } from '../components/Navbar';
import { PdfToolTab } from '../components/PdfToolsPanel';
import { ImageToolTab } from '../components/ImageToolsPanel';
import { COVER_THEMES } from '../constants/themes';
import { CoverData } from '../types';
import {
  CompressionLevel,
  PdfPageThumb,
  PdfPicturePlacement,
  PdfStampEditElement,
  PdfToWordMode,
  PictureCornerStyle,
  SplitMode,
  applyPdfEdits,
  applyPdfWatermarkAndNumbers,
  applyPicturesToPdf,
  compressPdfFile,
  convertImagesToPdf,
  convertPdfToWord,
  convertTextToPdf,
  convertWordToPdf,
  inspectPdfSource,
  mergeMultiplePdfs,
  parsePageRange,
  removePdfWatermark,
  scanCropAndCleanPdf,
  splitPdfFile,
  transformPdfPages,
} from './pdfToolkit';
import {
  BgRemoveEngine,
  DEFAULT_IMAGE_FILTERS,
  ImageEnhanceMode,
  ImageFiltersConfig,
  ImageOutputFormat,
  ImageResizeFit,
  ImageWatermarkRemoveMode,
  PdfToImageFormat,
  PdfToImageScale,
  PhotoGridLayout,
  RedactBlurRegion,
  applyImageFilters,
  blurAndRedactImage,
  compressImageFile,
  convertImageFormat,
  convertPdfToImages,
  createImagesZip,
  createPhotoGridCollage,
  cropRotateFlipImage,
  enhanceImageQuality,
  extractDominantPalette,
  loadImageElement,
  removeImageBackground,
  removeImageWatermark,
  resizeImageFile,
} from './imageToolkit';
import { protectPdfWithPassword, unlockPdfWithPassword } from './pdfSecurity';
import { mergeCoverWithPdf } from './pdfService';
import { generateQRCodeDataUrl, generateQRCodeSvg } from './qrService';
import {
  convertExcelToImages,
  convertExcelToPdf,
  convertPdfToExcel,
  convertPdfToPpt,
  convertPptToImages,
  convertPptToPdf,
} from './officeToolkit';
import { solveDocumentWithAI, SolverInkStyle } from './pdfSolverService';
import {
  BulkRecipientRow,
  CERTIFICATE_FONT_OPTIONS,
  CERTIFICATE_TEMPLATES,
  CertificateData,
  exportBulkCertificatesMergedPdf,
  exportBulkCertificatesZip,
  exportSingleCertificatePdf,
  exportSingleCertificatePng,
} from './certificateService';
import {
  CvData,
  CvTemplateId,
  createBlankCvData,
  generateCvDocx,
  generateCvPdf,
  getCvTemplate,
  uid as cvUid,
} from './cvService';
import {
  LETTERHEAD_TEMPLATES,
  LetterheadConfig,
  LetterheadTemplateId,
  generateLetterheadDocx,
  generateLetterheadPdf,
} from './letterheadService';
import {
  DEFAULT_VIDEO_ENHANCE,
  VideoAspectPreset,
  VideoEnhanceSettings,
  VideoQualityTier,
  VideoWatermarkPosition,
  exportProcessedVideo,
  isVideoFile,
} from './videoToolkit';

export type ChatArtifactKind = 'pdf' | 'word' | 'image' | 'zip' | 'excel' | 'ppt' | 'video' | 'other';

export type PipelineMediaKind =
  | 'pdf'
  | 'word'
  | 'ppt'
  | 'excel'
  | 'text'
  | 'image'
  | 'video'
  | 'zip'
  | 'none';

export interface ChatToolArtifact {
  id: string;
  fileName: string;
  summary: string;
  blob: Blob;
  kind: ChatArtifactKind;
  fileObj: File;
  mimeType: string;
  extension: string;
  palette?: string[];
}

export interface ChatToolStep {
  name: string;
  label: string;
  status: 'done' | 'error';
  detail: string;
}

export interface ChatToolCallInput {
  id?: string;
  name: string;
  args: Record<string, any>;
}

export interface SingleToolExecResult {
  summaryText: string;
  artifacts: ChatToolArtifact[];
  badge: string;
  producedFiles: File[];
  consumedKind: PipelineMediaKind;
  producedKind: PipelineMediaKind;
}

export interface WorkspaceToolCallbacks {
  onNavigateView?: (view: AppView | 'batch' | 'library') => void;
  onOpenPdfTool?: (tool: PdfToolTab) => void;
  onOpenImageTool?: (tool: ImageToolTab) => void;
  onOpenDocInCoverStudio?: (file: File) => void;
  onUseImageAsCoverLogo?: (dataUrl: string) => void;
}

export function formatToolBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function safeBaseName(raw: string, fallback = 'output'): string {
  const cleaned = String(raw || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

function getExt(name: string): string {
  return (name.split('.').pop() || '').toLowerCase();
}

function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file data.'));
    reader.readAsDataURL(file);
  });
}

function classifyFiles(files: File[]) {
  const pdfs: File[] = [];
  const words: File[] = [];
  const ppts: File[] = [];
  const excels: File[] = [];
  const texts: File[] = [];
  const images: File[] = [];
  const videos: File[] = [];

  for (const f of files) {
    const ext = getExt(f.name);
    if (ext === 'pdf' || f.type === 'application/pdf') pdfs.push(f);
    else if (ext === 'docx' || ext === 'doc') words.push(f);
    else if (ext === 'pptx' || ext === 'ppt') ppts.push(f);
    else if (['xlsx', 'xls', 'csv', 'ods'].includes(ext)) excels.push(f);
    else if (['txt', 'md', 'rtf', 'json', 'log'].includes(ext) || f.type.startsWith('text/')) texts.push(f);
    else if (isVideoFile(f)) videos.push(f);
    else if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'ico', 'svg'].includes(ext) || f.type.startsWith('image/')) {
      images.push(f);
    }
  }
  return { pdfs, words, ppts, excels, texts, images, videos };
}

function makeArtifact(
  prefix: string,
  fileName: string,
  blob: Blob,
  kind: ChatArtifactKind,
  summary: string,
  palette?: string[]
): ChatToolArtifact {
  const ext = getExt(fileName) || (kind === 'pdf' ? 'pdf' : kind === 'zip' ? 'zip' : 'bin');
  const mime = blob.type || (kind === 'pdf' ? 'application/pdf' : 'application/octet-stream');
  const fileObj = new File([blob], fileName, { type: mime });
  return {
    id: `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    fileName,
    summary,
    blob,
    kind,
    fileObj,
    mimeType: mime,
    extension: ext,
    ...(palette ? { palette } : {}),
  };
}

function isMediaKind(file: File, kind: PipelineMediaKind): boolean {
  const ext = getExt(file.name);
  switch (kind) {
    case 'pdf': return ext === 'pdf' || file.type === 'application/pdf';
    case 'word': return ext === 'docx' || ext === 'doc';
    case 'ppt': return ext === 'pptx' || ext === 'ppt';
    case 'excel': return ['xlsx', 'xls', 'csv', 'ods'].includes(ext);
    case 'text': return ['txt', 'md', 'rtf'].includes(ext) || file.type.startsWith('text/');
    case 'video': return isVideoFile(file);
    case 'image': return ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'ico', 'svg'].includes(ext) || file.type.startsWith('image/');
    case 'zip': return ext === 'zip';
    default: return false;
  }
}

const VALID_CV_TEMPLATES = new Set<CvTemplateId>([
  'executive-navy', 'obsidian-gold', 'wall-street', 'boardroom-slate',
  'nordic-sidebar', 'cobalt-banner', 'emerald-split', 'metro-right',
  'swiss-grid', 'harvard-classic', 'monochrome-line', 'paper-editorial',
  'atelier-coral', 'indigo-asymmetric', 'sage-portfolio', 'terminal-dev',
  'silicon-compact', 'blueprint-eng', 'cambridge-cv', 'medical-scholar',
]);

const VALID_LETTERHEAD_TEMPLATES = new Set<LetterheadTemplateId>([
  'executive-navy', 'gold-monogram', 'minimal-hairline', 'diagonal-studio',
  'dual-accent-bar', 'classic-chartered', 'emerald-crest', 'obsidian-tech',
  'medical-clean', 'sidebar-strip', 'archival-double', 'royal-indigo',
]);

function resolveRegionBox(regionRaw: string): { x: number; y: number; w: number; h: number } {
  switch (String(regionRaw || 'center').toLowerCase()) {
    case 'full': return { x: 0, y: 0, w: 1, h: 1 };
    case 'top': return { x: 0.02, y: 0.02, w: 0.96, h: 0.28 };
    case 'bottom':
    case 'bottom-bar': return { x: 0.02, y: 0.72, w: 0.96, h: 0.26 };
    case 'left': return { x: 0.02, y: 0.05, w: 0.35, h: 0.9 };
    case 'right': return { x: 0.63, y: 0.05, w: 0.35, h: 0.9 };
    case 'top-left': return { x: 0.02, y: 0.02, w: 0.36, h: 0.24 };
    case 'top-right': return { x: 0.62, y: 0.02, w: 0.36, h: 0.24 };
    case 'bottom-left': return { x: 0.02, y: 0.74, w: 0.36, h: 0.24 };
    case 'bottom-right': return { x: 0.62, y: 0.74, w: 0.36, h: 0.24 };
    default: return { x: 0.22, y: 0.34, w: 0.56, h: 0.32 };
  }
}

/**
 * Execute one of the 8 newly added Studio / Generation / Video tools.
 * Also reusable directly from PaperLinkChatbot.tsx.
 */
export async function executeNewStudioTool(
  name: string,
  args: Record<string, any>,
  workingFiles: File[],
  onStatus?: (status: string) => void
): Promise<SingleToolExecResult | null> {
  const { pdfs, images, videos } = classifyFiles(workingFiles);
  const artifacts: ChatToolArtifact[] = [];
  const producedFiles: File[] = [];
  const notes: string[] = [];

  switch (name) {
    case 'generate_certificate': {
      const tplId = CERTIFICATE_TEMPLATES.some((t) => t.id === args.templateId)
        ? String(args.templateId)
        : 'classic-gold-diploma';
      const fontId = CERTIFICATE_FONT_OPTIONS.some((f) => f.id === args.fontOptionId)
        ? String(args.fontOptionId)
        : 'classic-serif';
      const orientation = args.orientation === 'portrait' ? 'portrait' : 'landscape';
      const paperSize = args.paperSize === 'letter' ? 'letter' : 'a4';
      const todayStr = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      const logoUrl = images.length > 0 ? await fileToDataUrl(images[0]) : undefined;

      const baseData: CertificateData = {
        templateId: tplId,
        fontOptionId: fontId,
        orientation,
        paperSize,
        organization: String(args.organization || 'PaperLink Academy').trim().slice(0, 120),
        certificateTitle: String(args.certificateTitle || 'CERTIFICATE OF ACHIEVEMENT').trim().slice(0, 90),
        subtitle: String(args.subtitle || 'HONORING EXCELLENCE & DEDICATION').trim().slice(0, 120),
        presentedToLabel: 'PROUDLY PRESENTED TO',
        recipientName: String(args.recipientName || 'Recipient Name').trim().slice(0, 100),
        description: String(
          args.description || 'In recognition of outstanding performance and successful completion of'
        )
          .trim()
          .slice(0, 260),
        courseOrAward: String(args.courseOrAward || 'Professional Excellence Program').trim().slice(0, 140),
        dateText: String(args.dateText || todayStr).trim().slice(0, 60),
        certificateId: `PL-${Date.now().toString(36).toUpperCase().slice(-6)}`,
        gradeOrHours: args.gradeOrHours ? String(args.gradeOrHours).trim().slice(0, 80) : undefined,
        signer1Name: String(args.signer1Name || 'Director of Programs').trim().slice(0, 80),
        signer1Title: String(args.signer1Title || 'Authorized Signatory').trim().slice(0, 80),
        signer2Name: String(args.signer2Name || '').trim().slice(0, 80),
        signer2Title: String(args.signer2Title || '').trim().slice(0, 80),
        logoUrl,
        sealText: 'VERIFIED',
        includeQr: args.includeQr === true,
        qrBaseUrl: String(args.qrBaseUrl || 'https://paperlink.app/verify').trim(),
      };

      const bulkRaw = Array.isArray(args.recipients)
        ? args.recipients
            .filter((r: any) => r && typeof r.recipientName === 'string' && r.recipientName.trim())
            .slice(0, 100)
        : [];

      const outFmt = String(args.outputFormat || (bulkRaw.length > 1 ? 'merged-pdf' : 'pdf')).toLowerCase();

      if (bulkRaw.length > 1) {
        const recipients: BulkRecipientRow[] = bulkRaw.map((r: any) => ({
          recipientName: String(r.recipientName).trim().slice(0, 100),
          courseOrAward: r.courseOrAward ? String(r.courseOrAward).trim().slice(0, 140) : undefined,
          dateText: r.dateText ? String(r.dateText).trim().slice(0, 60) : undefined,
          certificateId: r.certificateId ? String(r.certificateId).trim().slice(0, 40) : undefined,
          gradeOrHours: r.gradeOrHours ? String(r.gradeOrHours).trim().slice(0, 80) : undefined,
        }));

        if (outFmt === 'zip-pdf' || outFmt === 'zip-png') {
          const itemFmt = outFmt === 'zip-png' ? 'png' : 'pdf';
          onStatus?.(`Generating ${recipients.length} certificates as ZIP (${itemFmt.toUpperCase()})...`);
          const zipBlob = await exportBulkCertificatesZip(baseData, recipients, itemFmt, (cur, tot) =>
            onStatus?.(`Rendering certificate ${cur}/${tot}...`)
          );
          const outName = `Certificates_${safeBaseName(baseData.courseOrAward, 'Bulk')}_${recipients.length}.zip`;
          const art = makeArtifact(
            'certzip',
            outName,
            zipBlob,
            'zip',
            `${recipients.length} certificates (${itemFmt.toUpperCase()} ZIP) · ${formatToolBytes(zipBlob.size)}`
          );
          artifacts.push(art);
          producedFiles.push(art.fileObj);
          return {
            summaryText: `Generated **${recipients.length} certificates** using **${tplId}** and packaged them as **${outName}**.`,
            artifacts,
            badge: `${recipients.length} Certificates (ZIP)`,
            producedFiles,
            consumedKind: 'none',
            producedKind: 'zip',
          };
        }

        onStatus?.(`Generating merged PDF for ${recipients.length} certificates...`);
        const pdfBytes = await exportBulkCertificatesMergedPdf(baseData, recipients, (cur, tot) =>
          onStatus?.(`Rendering certificate ${cur}/${tot}...`)
        );
        const blob = new Blob([new Uint8Array(pdfBytes).slice().buffer], { type: 'application/pdf' });
        const outName = `Certificates_${safeBaseName(baseData.courseOrAward, 'Bulk')}_${recipients.length}.pdf`;
        const art = makeArtifact(
          'certpdf',
          outName,
          blob,
          'pdf',
          `${recipients.length} certificates (merged PDF) · ${formatToolBytes(blob.size)}`
        );
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        return {
          summaryText: `Generated **${recipients.length} certificates** in one print-ready merged PDF (**${outName}**, template \`${tplId}\`).`,
          artifacts,
          badge: `${recipients.length} Certificates (PDF)`,
          producedFiles,
          consumedKind: 'none',
          producedKind: 'pdf',
        };
      }

      if (bulkRaw.length === 1) {
        baseData.recipientName = String(bulkRaw[0].recipientName).trim();
        if (bulkRaw[0].courseOrAward) baseData.courseOrAward = String(bulkRaw[0].courseOrAward).trim();
      }

      if (outFmt === 'png') {
        onStatus?.(`Rendering PNG certificate for ${baseData.recipientName}...`);
        const pngBlob = await exportSingleCertificatePng(baseData);
        const outName = `Certificate_${safeBaseName(baseData.recipientName, 'Award')}.png`;
        const art = makeArtifact('certpng', outName, pngBlob, 'image', `PNG Certificate · ${formatToolBytes(pngBlob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        return {
          summaryText: `Created high-res PNG certificate for **${baseData.recipientName}** (**${baseData.courseOrAward}**, template \`${tplId}\`).`,
          artifacts,
          badge: 'Certificate PNG',
          producedFiles,
          consumedKind: 'none',
          producedKind: 'image',
        };
      }

      onStatus?.(`Rendering PDF certificate for ${baseData.recipientName}...`);
      const pdfBytes = await exportSingleCertificatePdf(baseData);
      const pdfBlob = new Blob([new Uint8Array(pdfBytes).slice().buffer], { type: 'application/pdf' });
      const outName = `Certificate_${safeBaseName(baseData.recipientName, 'Award')}.pdf`;
      const art = makeArtifact('certpdf', outName, pdfBlob, 'pdf', `PDF Certificate · ${formatToolBytes(pdfBlob.size)}`);
      artifacts.push(art);
      producedFiles.push(art.fileObj);
      return {
        summaryText: `Created print-ready PDF certificate for **${baseData.recipientName}** (**${baseData.courseOrAward}**, template \`${tplId}\`).`,
        artifacts,
        badge: 'Certificate PDF',
        producedFiles,
        consumedKind: 'none',
        producedKind: 'pdf',
      };
    }

    case 'generate_cv_pdf': {
      const tplRaw = String(args.templateId || 'executive-navy') as CvTemplateId;
      const templateId: CvTemplateId = VALID_CV_TEMPLATES.has(tplRaw) ? tplRaw : 'executive-navy';
      const spec = getCvTemplate(templateId);
      const data: CvData = createBlankCvData(templateId);
      data.paperSize = args.paperSize === 'letter' ? 'letter' : 'a4';
      data.primaryColor = spec.primaryColor;
      data.accentColor = spec.accentColor;

      const photoUrl = images.length > 0 ? await fileToDataUrl(images[0]) : '';
      data.showPhoto = Boolean(photoUrl);
      data.personal = {
        fullName: String(args.fullName || 'Your Name').trim(),
        jobTitle: String(args.jobTitle || '').trim(),
        email: String(args.email || '').trim(),
        phone: String(args.phone || '').trim(),
        location: String(args.location || '').trim(),
        website: String(args.website || '').trim(),
        linkedin: String(args.linkedin || '').trim(),
        github: String(args.github || '').trim(),
        photoUrl,
        summary: String(args.summary || '').trim(),
      };

      if (Array.isArray(args.experience)) {
        data.experience = args.experience.slice(0, 12).map((e: any) => ({
          id: cvUid('exp'),
          role: String(e?.role || '').trim(),
          company: String(e?.company || '').trim(),
          location: String(e?.location || '').trim(),
          startDate: String(e?.startDate || '').trim(),
          endDate: e?.current ? 'Present' : String(e?.endDate || '').trim(),
          current: Boolean(e?.current),
          bullets: Array.isArray(e?.bullets)
            ? e.bullets.map((b: unknown) => String(b || '').trim()).filter(Boolean).slice(0, 8)
            : [],
        }));
      }
      if (Array.isArray(args.education)) {
        data.education = args.education.slice(0, 8).map((ed: any) => ({
          id: cvUid('edu'),
          degree: String(ed?.degree || '').trim(),
          institution: String(ed?.institution || '').trim(),
          location: String(ed?.location || '').trim(),
          startDate: String(ed?.startDate || '').trim(),
          endDate: String(ed?.endDate || '').trim(),
          gpa: String(ed?.gpa || '').trim(),
          details: String(ed?.details || '').trim(),
        }));
      }
      if (Array.isArray(args.skills)) {
        data.skills = args.skills
          .map((s: any) => (typeof s === 'string' ? s : String(s?.name || '')))
          .map((s: string) => s.trim())
          .filter(Boolean)
          .slice(0, 30)
          .map((nameStr: string) => ({
            id: cvUid('sk'),
            name: nameStr,
            category: 'Core',
            level: 4 as const,
          }));
      }
      if (Array.isArray(args.projects)) {
        data.projects = args.projects.slice(0, 8).map((p: any) => ({
          id: cvUid('prj'),
          name: String(p?.name || '').trim(),
          role: String(p?.role || '').trim(),
          period: String(p?.period || '').trim(),
          link: String(p?.link || '').trim(),
          tech: String(p?.tech || '').trim(),
          description: String(p?.description || '').trim(),
        }));
      }
      if (Array.isArray(args.certifications)) {
        data.certifications = args.certifications.slice(0, 10).map((c: any) => ({
          id: cvUid('cert'),
          name: String(c?.name || '').trim(),
          issuer: String(c?.issuer || '').trim(),
          year: String(c?.year || '').trim(),
        }));
      }
      if (Array.isArray(args.languages)) {
        data.languages = args.languages.slice(0, 8).map((l: any) => ({
          id: cvUid('lang'),
          name: String(l?.name || '').trim(),
          proficiency: String(l?.proficiency || 'Fluent').trim(),
        }));
      }

      data.showSections = {
        ...data.showSections,
        summary: Boolean(data.personal.summary),
        experience: data.experience.length > 0,
        education: data.education.length > 0,
        skills: data.skills.length > 0,
        projects: data.projects.length > 0,
        certifications: data.certifications.length > 0,
        languages: data.languages.length > 0,
        awards: false,
        references: false,
      };

      const fmt = String(args.format || 'pdf').toLowerCase();
      if (fmt === 'pdf' || fmt === 'both') {
        onStatus?.(`Designing CV PDF (${spec.name}) for ${data.personal.fullName}...`);
        const pdfRes = await generateCvPdf(data, (_pct, st) => onStatus?.(st));
        const art = makeArtifact(
          'cvpdf',
          pdfRes.fileName,
          pdfRes.blob,
          'pdf',
          `${spec.name} · ${pdfRes.pageCount} page(s) · ${formatToolBytes(pdfRes.blob.size)}`
        );
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Built **${pdfRes.fileName}** (${pdfRes.pageCount} page PDF, **${spec.name}** template).`);
      }
      if (fmt === 'docx' || fmt === 'both') {
        onStatus?.(`Exporting editable Word CV (.docx) for ${data.personal.fullName}...`);
        const docxRes = await generateCvDocx(data);
        const art = makeArtifact(
          'cvdocx',
          docxRes.fileName,
          docxRes.blob,
          'word',
          `Editable Word CV · ${formatToolBytes(docxRes.blob.size)}`
        );
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Built editable Word file **${docxRes.fileName}**.`);
      }

      return {
        summaryText: notes.join('\n'),
        artifacts,
        badge: 'CV Generated',
        producedFiles,
        consumedKind: 'none',
        producedKind: fmt === 'docx' ? 'word' : 'pdf',
      };
    }

    case 'generate_letterhead': {
      const tplRaw = String(args.templateId || 'executive-navy') as LetterheadTemplateId;
      const templateId: LetterheadTemplateId = VALID_LETTERHEAD_TEMPLATES.has(tplRaw)
        ? tplRaw
        : 'executive-navy';
      const tpl = LETTERHEAD_TEMPLATES.find((t) => t.id === templateId) || LETTERHEAD_TEMPLATES[0];
      const logoUrl = images.length > 0 ? await fileToDataUrl(images[0]) : undefined;
      const bodyText = String(args.bodyText || '').trim();
      const hasBody = Boolean(bodyText || args.subjectLine || args.recipientBlock);

      const config: LetterheadConfig = {
        templateId,
        primaryColor: tpl.primaryColor,
        accentColor: tpl.accentColor,
        paperSize: args.paperSize === 'letter' ? 'letter' : 'a4',
        companyName: String(args.companyName || 'Company Name').trim(),
        tagline: String(args.tagline || '').trim(),
        registrationNo: String(args.registrationNo || '').trim(),
        phone: String(args.phone || '').trim(),
        email: String(args.email || '').trim(),
        website: String(args.website || '').trim(),
        address: String(args.address || '').trim(),
        logoUrl,
        showWatermark: args.showWatermark !== false,
        showPageBorder: false,
        includeSampleContent: hasBody,
        refNumber: String(args.refNumber || '').trim(),
        dateText: String(
          args.dateText ||
            new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
        ).trim(),
        recipientBlock: String(args.recipientBlock || '').trim(),
        subjectLine: String(args.subjectLine || '').trim(),
        bodyText,
        signerName: String(args.signerName || '').trim(),
        signerTitle: String(args.signerTitle || '').trim(),
      };

      const fmt = String(args.format || 'pdf').toLowerCase();
      if (fmt === 'pdf' || fmt === 'both') {
        onStatus?.(`Generating letterhead PDF for ${config.companyName}...`);
        const pdfRes = await generateLetterheadPdf(config);
        const art = makeArtifact(
          'lhpdf',
          pdfRes.fileName,
          pdfRes.blob,
          'pdf',
          `${tpl.name} · ${formatToolBytes(pdfRes.blob.size)}`
        );
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Generated **${pdfRes.fileName}** (**${tpl.name}** template).`);
      }
      if (fmt === 'docx' || fmt === 'both') {
        onStatus?.(`Generating editable Word letterhead (.docx)...`);
        const docxRes = await generateLetterheadDocx(config);
        const art = makeArtifact(
          'lhdocx',
          docxRes.fileName,
          docxRes.blob,
          'word',
          `Editable Word Letterhead · ${formatToolBytes(docxRes.blob.size)}`
        );
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Generated editable Word file **${docxRes.fileName}**.`);
      }

      return {
        summaryText: notes.join('\n'),
        artifacts,
        badge: 'Letterhead Ready',
        producedFiles,
        consumedKind: 'none',
        producedKind: fmt === 'docx' ? 'word' : 'pdf',
      };
    }

    case 'generate_qr_code': {
      const content = String(args.content || '').trim();
      if (!content) throw new Error('Provide a URL or text to encode into the QR code.');
      const fmt = String(args.format || 'png').toLowerCase() === 'svg' ? 'svg' : 'png';
      const colorDark = /^#[0-9a-fA-F]{6}$/.test(String(args.colorDark || '')) ? String(args.colorDark) : '#000000';
      const colorLight = /^#[0-9a-fA-F]{6}$/.test(String(args.colorLight || '')) ? String(args.colorLight) : '#ffffff';
      const base = safeBaseName(args.fileName || 'paperlink_qr', 'paperlink_qr');

      if (fmt === 'svg') {
        onStatus?.('Generating vector SVG QR code...');
        const svg = await generateQRCodeSvg({ url: content, colorDark, colorLight });
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const outName = `${base}.svg`;
        const art = makeArtifact('qrsvg', outName, blob, 'image', `Vector SVG QR · ${formatToolBytes(blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        return {
          summaryText: `Generated scalable vector **QR code (SVG)** encoding \`${content.slice(0, 120)}\`.`,
          artifacts,
          badge: 'QR Code (SVG)',
          producedFiles,
          consumedKind: 'none',
          producedKind: 'image',
        };
      }

      const size = Math.min(2048, Math.max(256, Math.round(Number(args.size) || 800)));
      const logoUrl = args.embedAttachedLogo && images.length > 0 ? await fileToDataUrl(images[0]) : undefined;
      onStatus?.(`Generating ${size}×${size}px PNG QR code...`);
      const dataUrl = await generateQRCodeDataUrl({ url: content, colorDark, colorLight, width: size, logoUrl });
      const blob = await fetch(dataUrl).then((r) => r.blob());
      const outName = `${base}.png`;
      const art = makeArtifact('qrpng', outName, blob, 'image', `${size}×${size}px PNG QR · ${formatToolBytes(blob.size)}`);
      artifacts.push(art);
      producedFiles.push(art.fileObj);
      return {
        summaryText: `Generated **${size}×${size}px PNG QR code**${logoUrl ? ' with embedded logo' : ''} encoding \`${content.slice(0, 120)}\`.`,
        artifacts,
        badge: 'QR Code (PNG)',
        producedFiles,
        consumedKind: 'none',
        producedKind: 'image',
      };
    }

    case 'add_images_to_pdf': {
      if (pdfs.length === 0) throw new Error('Attach a PDF file to embed image(s) into.');
      if (images.length === 0) throw new Error('Attach at least one image (PNG/JPG/WebP) to add to the PDF.');

      const pageNumber = Math.max(1, Math.round(Number(args.pageNumber) || 1));
      const pos = String(args.position || 'bottom-right').toLowerCase();
      const widthFrac = Math.min(0.85, Math.max(0.08, (Number(args.widthPercent) || 28) / 100));
      const cornerStyle: PictureCornerStyle =
        args.cornerStyle === 'rounded' || args.cornerStyle === 'circle' ? args.cornerStyle : 'square';
      const opacity = Math.min(1, Math.max(0.1, Number(args.opacity) || 1));

      const placements: PdfPicturePlacement[] = [];
      for (let i = 0; i < images.length; i++) {
        const imgFile = images[i];
        const loaded = await loadImageElement(imgFile);
        const aspect = loaded.height / Math.max(1, loaded.width);
        if (loaded.objectUrl) URL.revokeObjectURL(loaded.objectUrl);
        const heightFrac = Math.min(0.8, Math.max(0.06, widthFrac * aspect * 0.72));
        const dataUrl = await fileToDataUrl(imgFile);

        let xFrac = 0.94 - widthFrac;
        let yFrac = 0.94 - heightFrac;
        if (pos === 'top-left') { xFrac = 0.06; yFrac = 0.06; }
        else if (pos === 'top-right') { xFrac = 0.94 - widthFrac; yFrac = 0.06; }
        else if (pos === 'top-center') { xFrac = (1 - widthFrac) / 2; yFrac = 0.06; }
        else if (pos === 'bottom-left') { xFrac = 0.06; yFrac = 0.94 - heightFrac; }
        else if (pos === 'center') { xFrac = (1 - widthFrac) / 2; yFrac = (1 - heightFrac) / 2; }

        placements.push({
          id: `pic_${i}_${Date.now()}`,
          pageNumber: images.length > 1 ? pageNumber + i : pageNumber,
          xFraction: Math.max(0.02, Math.min(0.95 - widthFrac, xFrac)),
          yFraction: Math.max(0.02, Math.min(0.95 - heightFrac, yFrac)),
          widthFraction: widthFrac,
          heightFraction: heightFrac,
          dataUrl,
          rotationDeg: 0,
          opacity,
          cornerStyle,
          borderWidth: 0,
          borderColor: '#0f172a',
          label: imgFile.name,
        });
      }

      onStatus?.(`Embedding ${placements.length} image(s) into ${pdfs[0].name}...`);
      const res = await applyPicturesToPdf(pdfs[0], placements, (_p, st) => onStatus?.(st));
      const art = makeArtifact(
        'addpic',
        res.fileName,
        res.blob,
        'pdf',
        `${res.picturesCount} image(s) embedded · ${formatToolBytes(res.blob.size)}`
      );
      artifacts.push(art);
      producedFiles.push(art.fileObj);
      return {
        summaryText: `Embedded **${res.picturesCount} image(s)** into **${pdfs[0].name}** at **${pos}** (starting page ${pageNumber}).`,
        artifacts,
        badge: 'Images Added to PDF',
        producedFiles,
        consumedKind: 'pdf',
        producedKind: 'pdf',
      };
    }

    case 'remove_image_watermark': {
      if (images.length === 0) throw new Error('Attach an image first to remove its watermark.');
      const modeRaw = String(args.mode || 'document-paper');
      const mode: ImageWatermarkRemoveMode =
        modeRaw === 'inpaint' || modeRaw === 'deblend' ? modeRaw : 'document-paper';
      const regionKey = String(args.region || (mode === 'inpaint' ? 'bottom-right' : 'full'));
      const box = resolveRegionBox(regionKey);
      const strength = Math.min(100, Math.max(1, Number(args.strength) || 75));
      const format: 'png' | 'jpg' | 'webp' =
        args.format === 'jpg' || args.format === 'webp' ? args.format : 'png';

      for (const imgFile of images) {
        onStatus?.(`Cleaning watermark on ${imgFile.name} (${mode})...`);
        const loaded = await loadImageElement(imgFile);
        const mask = document.createElement('canvas');
        mask.width = loaded.width;
        mask.height = loaded.height;
        if (loaded.objectUrl) URL.revokeObjectURL(loaded.objectUrl);
        const mctx = mask.getContext('2d');
        if (mctx) {
          mctx.fillStyle = '#ffffff';
          mctx.fillRect(
            Math.round(box.x * mask.width),
            Math.round(box.y * mask.height),
            Math.round(box.w * mask.width),
            Math.round(box.h * mask.height)
          );
        }
        const res = await removeImageWatermark(
          imgFile,
          mask,
          { mode, strength, format, quality: 0.92 },
          (_p, st) => onStatus?.(st)
        );
        const art = makeArtifact(
          'imgwm',
          res.fileName,
          res.blob,
          'image',
          `${mode} cleaned (${regionKey}) · ${formatToolBytes(res.blob.size)}`
        );
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Cleaned watermark on **${imgFile.name}** using \`${mode}\` mode.`);
      }
      return {
        summaryText: notes.join('\n'),
        artifacts,
        badge: 'Image Watermark Cleaned',
        producedFiles,
        consumedKind: 'image',
        producedKind: 'image',
      };
    }

    case 'blur_redact_image': {
      if (images.length === 0) throw new Error('Attach an image first to blur or redact.');
      const mode: 'blur' | 'pixelate' | 'redact' =
        args.mode === 'pixelate' || args.mode === 'redact' ? args.mode : 'blur';
      const regionKey = String(args.region || 'center');
      const box = resolveRegionBox(regionKey);
      const intensity = Math.min(40, Math.max(4, Number(args.intensity) || 18));
      const format: 'png' | 'jpg' | 'webp' =
        args.format === 'jpg' || args.format === 'webp' ? args.format : 'png';

      const region: RedactBlurRegion = {
        id: 'r1',
        xFrac: box.x,
        yFrac: box.y,
        wFrac: box.w,
        hFrac: box.h,
        mode,
        intensity,
        color: '#000000',
      };

      for (const imgFile of images) {
        onStatus?.(`Applying ${mode} to ${regionKey} of ${imgFile.name}...`);
        const res = await blurAndRedactImage(imgFile, [region], { format, quality: 0.92 });
        const art = makeArtifact(
          'redact',
          res.fileName,
          res.blob,
          'image',
          `${mode} (${regionKey}) · ${formatToolBytes(res.blob.size)}`
        );
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Applied **${mode}** to **${regionKey}** region of **${imgFile.name}**.`);
      }
      return {
        summaryText: notes.join('\n'),
        artifacts,
        badge: `Image ${mode === 'redact' ? 'Redacted' : mode === 'pixelate' ? 'Pixelated' : 'Blurred'}`,
        producedFiles,
        consumedKind: 'image',
        producedKind: 'image',
      };
    }

    case 'process_video': {
      if (videos.length === 0) {
        throw new Error('Attach a video file (MP4, WebM, MOV) first to trim, compress, enhance, or watermark it.');
      }
      const target = videos[0];
      const qualityTier: VideoQualityTier =
        args.qualityTier === 'master' || args.qualityTier === 'social-compact'
          ? args.qualityTier
          : 'studio-hd';
      const aspectRatio: VideoAspectPreset =
        ['16:9', '9:16', '1:1', '4:5'].includes(String(args.aspectRatio))
          ? (args.aspectRatio as VideoAspectPreset)
          : 'original';
      const targetHeight: 'original' | 1080 | 720 =
        String(args.targetHeight) === '720'
          ? 720
          : String(args.targetHeight) === '1080'
            ? 1080
            : 'original';
      const playbackSpeed = Math.min(2, Math.max(0.5, Number(args.playbackSpeed) || 1));

      const enhancePreset = String(args.enhancePreset || 'none');
      let enhance: VideoEnhanceSettings | undefined;
      if (enhancePreset !== 'none') {
        enhance = {
          ...DEFAULT_VIDEO_ENHANCE,
          presetName:
            (['hd-cinema', 'crisp-detail', 'hdr-pop', 'denoise-clean'].includes(enhancePreset)
              ? enhancePreset
              : 'hd-cinema') as VideoEnhanceSettings['presetName'],
        };
      }

      const wmText = String(args.watermarkText || '').trim();
      const wmPos: VideoWatermarkPosition =
        ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'].includes(String(args.watermarkPosition))
          ? (args.watermarkPosition as VideoWatermarkPosition)
          : 'bottom-right';

      onStatus?.(`Processing video ${target.name}...`);
      const res = await exportProcessedVideo(target, {
        trimStartSec: typeof args.trimStartSec === 'number' ? Math.max(0, args.trimStartSec) : undefined,
        trimEndSec: typeof args.trimEndSec === 'number' ? Math.max(0.5, args.trimEndSec) : undefined,
        qualityTier,
        aspectRatio,
        targetHeight,
        playbackSpeed,
        muteAudio: args.muteAudio === true,
        enhance,
        watermark: wmText
          ? {
              enabled: true,
              kind: 'text',
              text: wmText,
              textColor: '#ffffff',
              fontSizePct: 4.5,
              scalePct: 20,
              opacity: 0.78,
              rotationDeg: 0,
              marginPct: 4,
              position: wmPos,
              customX: 0.5,
              customY: 0.5,
            }
          : undefined,
        onProgress: (pct, st) => onStatus?.(`Video (${Math.round(pct)}%): ${st}`),
      });

      const art = makeArtifact(
        'vid',
        res.fileName,
        res.blob,
        'video',
        `${res.width}×${res.height} · ${res.durationSec.toFixed(1)}s · ${formatToolBytes(res.outputSizeBytes)}`
      );
      artifacts.push(art);
      producedFiles.push(art.fileObj);
      return {
        summaryText: `Processed **${target.name}** → **${res.fileName}** (${res.width}×${res.height}, ${res.durationSec.toFixed(1)}s, ${formatToolBytes(res.outputSizeBytes)}).`,
        artifacts,
        badge: 'Video Exported',
        producedFiles,
        consumedKind: 'video',
        producedKind: 'video',
      };
    }

    default:
      return null;
  }
}

/**
 * Execute ANY single client-side PaperLink tool (all 41 tools).
 */
export async function executeSingleClientTool(
  call: ChatToolCallInput,
  workingFiles: File[],
  callbacks: WorkspaceToolCallbacks = {},
  onStatus?: (status: string) => void
): Promise<SingleToolExecResult> {
  const { name, args = {} } = call;

  // Try the 8 new studio/generation/video tools first
  const newRes = await executeNewStudioTool(name, args, workingFiles, onStatus);
  if (newRes) return newRes;

  const { pdfs, words, ppts, excels, texts, images } = classifyFiles(workingFiles);
  const artifacts: ChatToolArtifact[] = [];
  const producedFiles: File[] = [];
  const notes: string[] = [];

  switch (name) {
    case 'compress_pdf': {
      if (pdfs.length === 0) throw new Error('Attach or create a PDF file first to compress it.');
      const lvlRaw = String(args.level || 'balanced').toLowerCase();
      const level: CompressionLevel =
        lvlRaw === 'maximum' || lvlRaw === 'lossless' ? lvlRaw : 'balanced';
      const qualityPercent =
        typeof args.qualityPercent === 'number'
          ? Math.min(100, Math.max(15, Math.round(args.qualityPercent)))
          : level === 'maximum'
            ? 35
            : level === 'lossless'
              ? 98
              : 60;

      for (const pdf of pdfs) {
        onStatus?.(`Compressing ${pdf.name} (${level})...`);
        const res = await compressPdfFile(pdf, level, (_p, st) => onStatus?.(st), qualityPercent);
        const savedPct = Math.max(0, Math.round(((pdf.size - res.blob.size) / Math.max(1, pdf.size)) * 100));
        const art = makeArtifact(
          'cmp',
          res.fileName,
          res.blob,
          'pdf',
          `${formatToolBytes(pdf.size)} → ${formatToolBytes(res.blob.size)} (${savedPct}% smaller)`
        );
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Compressed **${pdf.name}** (${formatToolBytes(pdf.size)} → **${formatToolBytes(res.blob.size)}**, saved ${savedPct}%).`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'PDF Compressed', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'compress_image': {
      if (images.length === 0) throw new Error('Attach image(s) first to compress.');
      const format: 'webp' | 'jpg' | 'png' =
        args.format === 'jpg' || args.format === 'png' ? args.format : 'webp';
      const quality = Math.min(0.95, Math.max(0.2, Number(args.quality) || 0.72));
      const maxWidth = typeof args.maxWidth === 'number' && args.maxWidth >= 64 ? Math.round(args.maxWidth) : undefined;
      for (const img of images) {
        onStatus?.(`Compressing ${img.name}...`);
        const res = await compressImageFile(img, { format, quality, maxWidth });
        const art = makeArtifact('imgcmp', res.fileName, res.blob, 'image', `${formatToolBytes(img.size)} → ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Compressed **${img.name}** → **${res.fileName}** (${formatToolBytes(res.blob.size)}).`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Image Compressed', producedFiles, consumedKind: 'image', producedKind: 'image' };
    }

    case 'pdf_to_word': {
      if (pdfs.length === 0) throw new Error('Attach a PDF file to convert to Word (.docx).');
      const mode: PdfToWordMode = args.mode === 'layout' ? 'layout' : 'editable';
      for (const pdf of pdfs) {
        onStatus?.(`Converting ${pdf.name} to Word (${mode})...`);
        const res = await convertPdfToWord(pdf, mode, (_p, st) => onStatus?.(st));
        const art = makeArtifact('p2w', res.fileName, res.blob, 'word', `${mode} .docx · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Converted **${pdf.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'PDF → Word', producedFiles, consumedKind: 'pdf', producedKind: 'word' };
    }

    case 'word_to_pdf': {
      if (words.length === 0) throw new Error('Attach a Word (.docx) file to convert to PDF.');
      const paperSize: 'a4' | 'letter' = args.paperSize === 'letter' ? 'letter' : 'a4';
      for (const doc of words) {
        onStatus?.(`Converting ${doc.name} to PDF...`);
        const res = await convertWordToPdf(doc, paperSize, (_p, st) => onStatus?.(st));
        const art = makeArtifact('w2p', res.fileName, res.blob, 'pdf', `${paperSize.toUpperCase()} PDF · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Converted **${doc.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Word → PDF', producedFiles, consumedKind: 'word', producedKind: 'pdf' };
    }

    case 'merge_pdfs': {
      if (pdfs.length < 2) throw new Error('Attach or create at least 2 PDF files to merge.');
      onStatus?.(`Inspecting ${pdfs.length} PDFs for merge...`);
      const sources = await Promise.all(pdfs.map((f) => inspectPdfSource(f)));
      const outBase = safeBaseName(args.outputName || 'merged_document', 'merged_document');
      onStatus?.(`Merging ${sources.length} PDFs...`);
      const res = await mergeMultiplePdfs(sources, outBase, (_p, st) => onStatus?.(st));
      const art = makeArtifact('mrg', res.fileName, res.blob, 'pdf', `${sources.length} PDFs merged · ${res.totalPages} pages · ${formatToolBytes(res.blob.size)}`);
      artifacts.push(art);
      producedFiles.push(art.fileObj);
      return { summaryText: `Merged **${sources.length} PDFs** into **${res.fileName}** (${res.totalPages} pages).`, artifacts, badge: 'PDFs Merged', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'split_pdf': {
      if (pdfs.length === 0) throw new Error('Attach a PDF file to split or extract pages.');
      const mode: SplitMode = args.mode === 'fixed-chunks' ? 'fixed-chunks' : 'extract-range';
      const expr = String(args.rangeOrInterval || '1').trim();
      for (const pdf of pdfs) {
        onStatus?.(`Splitting ${pdf.name} (${expr})...`);
        const splitRes = await splitPdfFile(pdf, mode, expr, (_p, st) => onStatus?.(st));
        for (const r of splitRes.files) {
          const art = makeArtifact('spl', r.fileName, r.blob, 'pdf', `${r.pageCount} page(s) · ${formatToolBytes(r.blob.size)}`);
          artifacts.push(art);
          producedFiles.push(art.fileObj);
        }
        notes.push(`Split **${pdf.name}** into **${splitRes.files.length} file(s)** (\`${expr}\`).`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'PDF Split', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'pdf_to_images': {
      if (pdfs.length === 0) throw new Error('Attach a PDF file to render as images.');
      const format: PdfToImageFormat = args.format === 'jpg' || args.format === 'webp' ? args.format : 'png';
      const scaleRaw = Number(args.scale) || 2;
      const scale: PdfToImageScale = scaleRaw <= 1 ? 1 : scaleRaw <= 1.5 ? 1.5 : scaleRaw >= 3 ? 3 : 2;
      const range = typeof args.pageRangeExpr === 'string' ? args.pageRangeExpr.trim() : '';
      for (const pdf of pdfs) {
        onStatus?.(`Rendering ${pdf.name} pages to ${format.toUpperCase()}...`);
        const imgRes = await convertPdfToImages(pdf, { format, scale, quality: 0.92, pageRangeExpr: range }, (_p, st) => onStatus?.(st));
        const pages = imgRes.pages;
        if (pages.length === 1) {
          const art = makeArtifact('p2i', pages[0].fileName, pages[0].blob, 'image', `1 page · ${format.toUpperCase()} · ${formatToolBytes(pages[0].blob.size)}`);
          artifacts.push(art);
          producedFiles.push(art.fileObj);
        } else if (pages.length > 1) {
          const zipBlob = imgRes.zipBlob || await createImagesZip(pages.map((p) => ({ fileName: p.fileName, blob: p.blob })));
          const outName = imgRes.zipFileName || `${safeBaseName(pdf.name)}_pages_${format}.zip`;
          const art = makeArtifact('p2iz', outName, zipBlob, 'zip', `${pages.length} ${format.toUpperCase()} pages (ZIP) · ${formatToolBytes(zipBlob.size)}`);
          artifacts.push(art);
          producedFiles.push(art.fileObj);
        }
        notes.push(`Exported **${pages.length} page(s)** from **${pdf.name}** as ${format.toUpperCase()}.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'PDF → Images', producedFiles, consumedKind: 'pdf', producedKind: artifacts[0]?.kind === 'zip' ? 'zip' : 'image' };
    }

    case 'images_to_pdf': {
      if (images.length === 0) throw new Error('Attach one or more images to convert into a PDF.');
      const paperSize: 'a4' | 'letter' | 'fit' =
        args.paperSize === 'letter' || args.paperSize === 'fit' ? args.paperSize : 'a4';
      onStatus?.(`Combining ${images.length} image(s) into PDF...`);
      const res = await convertImagesToPdf(images, paperSize, (_p, st) => onStatus?.(st));
      const art = makeArtifact('i2p', res.fileName, res.blob, 'pdf', `${images.length} image(s) · ${paperSize.toUpperCase()} · ${formatToolBytes(res.blob.size)}`);
      artifacts.push(art);
      producedFiles.push(art.fileObj);
      return { summaryText: `Combined **${images.length} image(s)** into **${res.fileName}**.`, artifacts, badge: 'Images → PDF', producedFiles, consumedKind: 'image', producedKind: 'pdf' };
    }

    case 'add_cover_to_pdf': {
      if (pdfs.length === 0) throw new Error('Attach or create a PDF first before adding a cover page.');
      const styleKey = String(args.themeStyle || 'basic').toLowerCase();
      const themeLookupId =
        styleKey === 'dark' ? 'cyber-slate'
          : styleKey === 'corporate' ? 'executive-horizon'
            : styleKey === 'academic' ? 'academic-thesis'
              : styleKey === 'left-bar' ? 'plain-side-bar'
                : 'plain-centered';
      const chosenTheme = COVER_THEMES.find((t) => t.id === themeLookupId) || COVER_THEMES[0];
      const includeQr = args.includeQr === true;
      const paperSize: 'a4' | 'letter' = args.paperSize === 'letter' ? 'letter' : 'a4';

      for (const pdf of pdfs) {
        onStatus?.(`Adding ${chosenTheme.name} cover to ${pdf.name}...`);
        const baseClean = pdf.name.replace(/\.pdf$/i, '');
        const derivedTitle =
          String(args.title || '').trim() ||
          baseClean.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
        const coverConfig: CoverData = {
          title: derivedTitle || 'Document Cover',
          subtitle: String(args.subtitle || '').trim(),
          preparedBy: String(args.preparedBy || '').trim(),
          organization: String(args.organization || '').trim(),
          documentId: '',
          date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
          summary: '',
          qrCallToAction: includeQr ? 'Scan with phone camera to view soft copy.' : '',
          imageUrl: chosenTheme.defaultImage || '',
          themeId: chosenTheme.id,
          primaryColor: chosenTheme.primaryColor,
          accentColor: chosenTheme.accentColor,
          font: chosenTheme.defaultFont,
          paperSize,
          qrPosition: 'bottom-right',
          qrColor: chosenTheme.primaryColor,
          qrBgColor: '#ffffff',
          showLogoInQR: false,
          includeQr,
        };
        const qrUrl = includeQr
          ? await generateQRCodeDataUrl({ url: 'https://drive.google.com', colorDark: coverConfig.qrColor, colorLight: '#ffffff', width: 480 })
          : '';
        const mergedBytes = await mergeCoverWithPdf(await pdf.arrayBuffer(), coverConfig, qrUrl);
        const outBlob = new Blob([new Uint8Array(mergedBytes).slice().buffer], { type: 'application/pdf' });
        const outName = `${safeBaseName(baseClean)}_with_cover.pdf`;
        const art = makeArtifact('cov', outName, outBlob, 'pdf', `${chosenTheme.name} · ${formatToolBytes(outBlob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Prepended **${chosenTheme.name}** cover (${includeQr ? 'with QR' : 'no QR'}) to **${pdf.name}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Cover Added', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'remove_image_background': {
      if (images.length === 0) throw new Error('Attach image(s) to remove background.');
      const engine: BgRemoveEngine =
        args.engine === 'studio-flood' || args.engine === 'color-key' ? args.engine : 'ai';
      const outputFormat: 'png' | 'webp' = args.outputFormat === 'webp' ? 'webp' : 'png';
      for (const img of images) {
        onStatus?.(`Removing background from ${img.name} (${engine})...`);
        const res = await removeImageBackground(img, { engine, outputFormat, tolerance: 36, feather: 2 }, (_p, st) => onStatus?.(st));
        const art = makeArtifact('bg', res.fileName, res.blob, 'image', `Transparent ${outputFormat.toUpperCase()} · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Removed background from **${img.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Background Removed', producedFiles, consumedKind: 'image', producedKind: 'image' };
    }

    case 'resize_image': {
      if (images.length === 0) throw new Error('Attach image(s) to resize.');
      const width = Math.min(8000, Math.max(16, Math.round(Number(args.width) || 1024)));
      const height = Math.min(8000, Math.max(16, Math.round(Number(args.height) || 1024)));
      const fit: ImageResizeFit = args.fit === 'cover' || args.fit === 'exact' ? args.fit : 'contain';
      for (const img of images) {
        onStatus?.(`Resizing ${img.name} to ${width}×${height}...`);
        const res = await resizeImageFile(img, { width, height, fit, format: 'png', quality: 0.92, padColor: '#ffffff' });
        const art = makeArtifact('rsz', res.fileName, res.blob, 'image', `${res.width}×${res.height}px · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Resized **${img.name}** to **${res.width}×${res.height}px**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: `Resized ${width}×${height}`, producedFiles, consumedKind: 'image', producedKind: 'image' };
    }

    case 'convert_image_format': {
      if (images.length === 0) throw new Error('Attach image(s) to convert format.');
      const tfRaw = String(args.targetFormat || 'png').toLowerCase();
      const targetFormat: ImageOutputFormat =
        (['png', 'jpg', 'webp', 'bmp', 'ico'].includes(tfRaw) ? tfRaw : 'png') as ImageOutputFormat;
      for (const img of images) {
        onStatus?.(`Converting ${img.name} to ${targetFormat.toUpperCase()}...`);
        const res = await convertImageFormat(img, { targetFormat, quality: 0.92, backgroundColor: '#ffffff' });
        const art = makeArtifact('cvt', res.fileName, res.blob, 'image', `${targetFormat.toUpperCase()} · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Converted **${img.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: `Image → ${targetFormat.toUpperCase()}`, producedFiles, consumedKind: 'image', producedKind: 'image' };
    }

    case 'protect_pdf': {
      if (pdfs.length === 0) throw new Error('Attach or create a PDF first to lock with a password.');
      const password = String(args.password || '');
      if (!password) throw new Error('Provide a password to encrypt the PDF.');
      for (const pdf of pdfs) {
        onStatus?.(`Encrypting ${pdf.name} (AES-256)...`);
        const res = await protectPdfWithPassword(pdf, {
          userPassword: password,
          ownerPassword: password,
          permissions: {
            printing: args.allowPrinting === false ? false : 'highResolution',
            modifying: false,
            copying: args.allowCopying === true,
            annotating: false,
            fillingForms: true,
            contentAccessibility: true,
            documentAssembly: false,
          },
        });
        const art = makeArtifact('lock', res.fileName, res.blob, 'pdf', `AES-256 Protected · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Locked **${pdf.name}** with AES-256 password protection.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'PDF Locked', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'unlock_pdf': {
      if (pdfs.length === 0) throw new Error('Attach an encrypted PDF to unlock.');
      const password = String(args.password || '');
      if (!password) throw new Error('Provide the current PDF password to unlock it.');
      for (const pdf of pdfs) {
        onStatus?.(`Unlocking ${pdf.name}...`);
        const res = await unlockPdfWithPassword(pdf, password);
        const art = makeArtifact('unlk', res.fileName, res.blob, 'pdf', `Unlocked PDF · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Unlocked **${pdf.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'PDF Unlocked', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'open_in_cover_studio': {
      const role = args.role === 'logo' ? 'logo' : 'document';
      if (role === 'logo') {
        if (images.length === 0) throw new Error('Attach an image to use as the Cover Studio logo.');
        const dataUrl = await fileToDataUrl(images[0]);
        callbacks.onUseImageAsCoverLogo?.(dataUrl);
        return { summaryText: `Applied **${images[0].name}** as your Cover Studio brand logo.`, artifacts: [], badge: 'Logo Applied', producedFiles: [], consumedKind: 'none', producedKind: 'none' };
      }
      const doc = pdfs[0] || words[0] || texts[0];
      if (!doc) throw new Error('Attach a PDF, Word, or text document to open in Cover Studio.');
      callbacks.onOpenDocInCoverStudio?.(doc);
      return { summaryText: `Loaded **${doc.name}** into Cover Studio.`, artifacts: [], badge: 'Opened Cover Studio', producedFiles: [], consumedKind: 'none', producedKind: 'none' };
    }

    case 'ppt_to_pdf': {
      if (ppts.length === 0) throw new Error('Attach a PowerPoint (.pptx) file to convert to PDF.');
      const layout = args.layout === 'a4-landscape' || args.layout === 'a4-portrait' ? args.layout : 'slide-fit';
      for (const ppt of ppts) {
        onStatus?.(`Converting ${ppt.name} to PDF...`);
        const res = await convertPptToPdf(ppt, { layout, includeNotes: args.includeNotes === true }, (_p, st) => onStatus?.(st));
        const art = makeArtifact('ppt2p', res.fileName, res.blob, 'pdf', `${res.slideCount} slides · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Converted **${ppt.name}** (${res.slideCount} slides) → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'PPT → PDF', producedFiles, consumedKind: 'ppt', producedKind: 'pdf' };
    }

    case 'ppt_to_images': {
      if (ppts.length === 0) throw new Error('Attach a PowerPoint (.pptx) file to export slide images.');
      const format: 'png' | 'jpg' | 'webp' = args.format === 'jpg' || args.format === 'webp' ? args.format : 'png';
      const scale = Number(args.scale) >= 2 ? 2 : Number(args.scale) <= 1 ? 1 : 1.5;
      for (const ppt of ppts) {
        onStatus?.(`Exporting slides from ${ppt.name}...`);
        const res = await convertPptToImages(ppt, { format, scale, quality: 0.92 }, (_p, st) => onStatus?.(st));
        const zipBlob = await createImagesZip(res.slides.map((s) => ({ fileName: s.fileName, blob: s.blob })));
        const outName = `${safeBaseName(ppt.name)}_slides_${format}.zip`;
        const art = makeArtifact('ppt2i', outName, zipBlob, 'zip', `${res.slides.length} slide images (ZIP) · ${formatToolBytes(zipBlob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Exported **${res.slides.length} slides** from **${ppt.name}** as ZIP.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'PPT → Images', producedFiles, consumedKind: 'ppt', producedKind: 'zip' };
    }

    case 'excel_to_pdf': {
      if (excels.length === 0) throw new Error('Attach an Excel/CSV file to convert to PDF.');
      const orientation: 'landscape' | 'portrait' = args.orientation === 'portrait' ? 'portrait' : 'landscape';
      const paperSize: 'a4' | 'letter' = args.paperSize === 'letter' ? 'letter' : 'a4';
      for (const xls of excels) {
        onStatus?.(`Converting ${xls.name} to PDF...`);
        const res = await convertExcelToPdf(xls, { orientation, paperSize }, (_p, st) => onStatus?.(st));
        const art = makeArtifact('x2p', res.fileName, res.blob, 'pdf', `${res.sheetCount} sheet(s) · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Converted **${xls.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Excel → PDF', producedFiles, consumedKind: 'excel', producedKind: 'pdf' };
    }

    case 'excel_to_images': {
      if (excels.length === 0) throw new Error('Attach an Excel/CSV file to export sheet images.');
      const format: 'png' | 'jpg' | 'webp' = args.format === 'jpg' || args.format === 'webp' ? args.format : 'png';
      const scale = Number(args.scale) >= 2 ? 2 : Number(args.scale) <= 1 ? 1 : 1.5;
      for (const xls of excels) {
        onStatus?.(`Rendering sheets from ${xls.name}...`);
        const res = await convertExcelToImages(xls, { format, scale, quality: 0.92 }, (_p, st) => onStatus?.(st));
        const zipBlob = res.zipBlob || await createImagesZip(res.pages.map((s) => ({ fileName: s.fileName, blob: s.blob })));
        const outName = res.zipFileName || `${safeBaseName(xls.name)}_sheets_${format}.zip`;
        const art = makeArtifact('x2i', outName, zipBlob, 'zip', `${res.pages.length} sheet image(s) · ${formatToolBytes(zipBlob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Exported **${res.pages.length} sheet image(s)** from **${xls.name}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Excel → Images', producedFiles, consumedKind: 'excel', producedKind: 'zip' };
    }

    case 'pdf_to_excel': {
      if (pdfs.length === 0) throw new Error('Attach a PDF file to extract tables to Excel/CSV.');
      const format: 'xlsx' | 'csv' = args.format === 'csv' ? 'csv' : 'xlsx';
      for (const pdf of pdfs) {
        onStatus?.(`Extracting tables from ${pdf.name}...`);
        const res = await convertPdfToExcel(pdf, { format }, (_p, st) => onStatus?.(st));
        const art = makeArtifact('p2x', res.fileName, res.blob, 'excel', `${format.toUpperCase()} · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Extracted **${pdf.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: `PDF → ${format.toUpperCase()}`, producedFiles, consumedKind: 'pdf', producedKind: 'excel' };
    }

    case 'pdf_to_ppt': {
      if (pdfs.length === 0) throw new Error('Attach a PDF file to convert to PowerPoint.');
      const scale = Number(args.scale) >= 2 ? 2 : 1.5;
      for (const pdf of pdfs) {
        onStatus?.(`Converting ${pdf.name} to PowerPoint...`);
        const res = await convertPdfToPpt(pdf, { scale }, (_p, st) => onStatus?.(st));
        const art = makeArtifact('p2ppt', res.fileName, res.blob, 'ppt', `${res.slideCount} slides · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Converted **${pdf.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'PDF → PPT', producedFiles, consumedKind: 'pdf', producedKind: 'ppt' };
    }

    case 'text_to_pdf': {
      const paperSize: 'a4' | 'letter' = args.paperSize === 'letter' ? 'letter' : 'a4';
      const title = String(args.title || '').trim();
      const contentText = typeof args.contentText === 'string' ? args.contentText.trim() : '';

      if (contentText) {
        const base = safeBaseName(title || 'document', 'document');
        const outName = `${base}.pdf`;
        onStatus?.(`Creating PDF "${outName}"...`);
        const res = await convertTextToPdf(
          title ? `${title}\n\n${contentText}` : contentText,
          outName,
          paperSize
        );
        const blob = new Blob([new Uint8Array(res.bytes).slice().buffer], { type: 'application/pdf' });
        const art = makeArtifact('t2p', outName, blob, 'pdf', `${res.pageCount} page(s) · ${paperSize.toUpperCase()} PDF · ${formatToolBytes(blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        return { summaryText: `Created **${outName}** (${res.pageCount} pages, ${formatToolBytes(blob.size)}).`, artifacts, badge: 'Text → PDF', producedFiles, consumedKind: 'none', producedKind: 'pdf' };
      }

      if (texts.length === 0) throw new Error('Paste text or attach a .txt / .md file to create a PDF.');
      for (const t of texts) {
        onStatus?.(`Converting ${t.name} to PDF...`);
        const rawText = await t.text();
        const outName = `${safeBaseName(t.name)}.pdf`;
        const res = await convertTextToPdf(rawText, outName, paperSize);
        const blob = new Blob([new Uint8Array(res.bytes).slice().buffer], { type: 'application/pdf' });
        const art = makeArtifact('t2p', outName, blob, 'pdf', `${res.pageCount} page(s) · ${paperSize.toUpperCase()} PDF · ${formatToolBytes(blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Converted **${t.name}** → **${outName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Text → PDF', producedFiles, consumedKind: 'text', producedKind: 'pdf' };
    }

    case 'organize_pdf_pages': {
      if (pdfs.length === 0) throw new Error('Attach a PDF file to rotate, delete, or reorder pages.');
      const rotDegRaw = Number(args.rotateDegrees) || 0;
      const rotDeg = ((rotDegRaw % 360) + 360) % 360;
      const rotNorm: 0 | 90 | 180 | 270 = rotDeg === 90 ? 90 : rotDeg === 180 ? 180 : rotDeg === 270 ? 270 : 0;

      for (const pdf of pdfs) {
        onStatus?.(`Organizing pages in ${pdf.name}...`);
        const meta = await inspectPdfSource(pdf);
        const total = meta.pageCount;
        const rotSet = args.rotatePagesExpr
          ? new Set(parsePageRange(String(args.rotatePagesExpr), total))
          : new Set(Array.from({ length: total }, (_, i) => i + 1));
        const delSet = args.deletePagesExpr ? new Set(parsePageRange(String(args.deletePagesExpr), total)) : new Set<number>();
        const keepSet = args.keepPagesExpr ? new Set(parsePageRange(String(args.keepPagesExpr), total)) : null;

        let plan: PdfPageThumb[] = Array.from({ length: total }, (_, i) => {
          const pNum = i + 1;
          const deleted = keepSet ? !keepSet.has(pNum) : delSet.has(pNum);
          return {
            originalIndex: i,
            pageNumber: pNum,
            rotationDelta: rotSet.has(pNum) ? rotNorm : 0,
            deleted,
            thumbnailUrl: '',
          };
        });
        if (args.reverseOrder === true) plan = [...plan].reverse();

        const res = await transformPdfPages(pdf, plan, (_p, st) => onStatus?.(st));
        const art = makeArtifact('org', res.fileName, res.blob, 'pdf', `${res.pageCount} page(s) · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Organized **${pdf.name}** → **${res.fileName}** (${res.pageCount} pages).`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Pages Organized', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'stamp_pdf': {
      if (pdfs.length === 0) throw new Error('Attach or create a PDF first to stamp.');
      const text = String(args.text || 'APPROVED').trim().toUpperCase().slice(0, 36);
      const color = /^#[0-9a-fA-F]{6}$/.test(String(args.color || '')) ? String(args.color) : '#dc2626';
      const pagesArg = String(args.pages || 'all').toLowerCase();
      const pos = String(args.position || 'top-right').toLowerCase();
      const xFrac = pos === 'top-left' ? 0.06 : pos === 'center' ? 0.34 : 0.64;
      const yFrac = pos === 'bottom-right' ? 0.86 : pos === 'center' ? 0.45 : 0.05;

      for (const pdf of pdfs) {
        onStatus?.(`Stamping "${text}" on ${pdf.name}...`);
        const meta = await inspectPdfSource(pdf);
        const pageNums =
          pagesArg === 'first' ? [1]
            : pagesArg === 'all' ? Array.from({ length: meta.pageCount }, (_, i) => i + 1)
              : parsePageRange(pagesArg, meta.pageCount);

        const edits: PdfStampEditElement[] = pageNums.map((pNum) => ({
          id: `st_${pNum}_${Date.now()}`,
          kind: 'stamp',
          pageNumber: pNum,
          xFraction: xFrac,
          yFraction: yFrac,
          widthFraction: 0.3,
          heightFraction: 0.075,
          text,
          color,
          opacity: 0.85,
          rotationDeg: -8,
        }));
        const res = await applyPdfEdits(pdf, edits, (_p, st) => onStatus?.(st));
        const art = makeArtifact('stmp', res.fileName, res.blob, 'pdf', `Stamped "${text}" · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Stamped **${text}** on ${pageNums.length} page(s) of **${pdf.name}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: `Stamped: ${text}`, producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'watermark_pdf': {
      if (pdfs.length === 0) throw new Error('Attach or create a PDF first to watermark.');
      const watermarkText = String(args.watermarkText || '').trim();
      const showPageNumbers = args.showPageNumbers === true || !watermarkText;
      const layout = args.layout === 'tiled' || args.layout === 'center' ? args.layout : 'diagonal';
      const opacity = Math.min(0.65, Math.max(0.08, Number(args.opacity) || 0.22));
      const fmtRaw = String(args.pageNumberFormat || 'Page X of Y');
      const pageNumberFormat: 'Page X of Y' | 'X / Y' | 'X' =
        fmtRaw === 'X / Y' ? 'X / Y' : fmtRaw === '1' || fmtRaw === 'X' ? 'X' : 'Page X of Y';
      const posRaw = String(args.pageNumberPosition || 'bottom-right');
      const pageNumberPosition =
        posRaw === 'bottom-center' || posRaw === 'bottom-left' || posRaw === 'top-right'
          ? posRaw
          : 'bottom-right';

      for (const pdf of pdfs) {
        onStatus?.(`Watermarking ${pdf.name}...`);
        const res = await applyPdfWatermarkAndNumbers(
          pdf,
          {
            watermarkText,
            layout,
            fontSize: 42,
            colorHex: '#64748b',
            opacity,
            rotationDeg: layout === 'diagonal' ? -35 : 0,
            showPageNumbers,
            pageNumberFormat,
            pageNumberPosition,
            pageRangeExpr: typeof args.pageRangeExpr === 'string' ? args.pageRangeExpr : undefined,
          },
          (_p, st) => onStatus?.(st)
        );
        const art = makeArtifact('wm', res.fileName, res.blob, 'pdf', `${watermarkText ? `"${watermarkText}"` : 'Page #'}${watermarkText && showPageNumbers ? ' + Page #' : ''} · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Updated **${pdf.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Watermark Applied', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'remove_pdf_watermark': {
      if (pdfs.length === 0) throw new Error('Attach a PDF file to remove watermarks.');
      const engine = args.engine === 'vector-layer' ? 'vector-layer' : 'pixel-clean';
      const keywords = typeof args.watermarkKeywords === 'string'
        ? args.watermarkKeywords.split(',').map((k: string) => k.trim()).filter(Boolean)
        : [];
      for (const pdf of pdfs) {
        onStatus?.(`Removing watermarks from ${pdf.name}...`);
        const res = await removePdfWatermark(
          pdf,
          {
            engine,
            aggressiveness: 'balanced',
            removeGrayWatermarks: true,
            removeColorWatermarks: true,
            keywords,
            pageRangeExpr: typeof args.pageRangeExpr === 'string' ? args.pageRangeExpr : undefined,
          } as any,
          (_p, st) => onStatus?.(st)
        );
        const art = makeArtifact('rwm', res.fileName, res.blob, 'pdf', `Cleaned PDF · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Removed watermarks from **${pdf.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Watermark Removed', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'scan_clean_pdf': {
      if (pdfs.length === 0) throw new Error('Attach a PDF file to auto-scan and clean.');
      const enhanceMode =
        args.enhanceMode === 'bw-document' || args.enhanceMode === 'clean-only' || args.enhanceMode === 'none'
          ? args.enhanceMode
          : 'magic-color';
      for (const pdf of pdfs) {
        onStatus?.(`Auto-scanning & cleaning ${pdf.name}...`);
        const res = await scanCropAndCleanPdf(
          pdf,
          {
            autoDetectCrop: true,
            enhanceMode,
            cleanWatermarks: args.cleanWatermarks !== false,
            marginPaddingPct: 2,
            pageRangeExpr: typeof args.pageRangeExpr === 'string' ? args.pageRangeExpr : undefined,
          } as any,
          (_p, st) => onStatus?.(st)
        );
        const art = makeArtifact('scan', res.fileName, res.blob, 'pdf', `Auto-Scan (${enhanceMode}) · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Auto-scanned and cleaned **${pdf.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Auto-Scan Cleaned', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'crop_rotate_image': {
      if (images.length === 0) throw new Error('Attach image(s) to crop or rotate.');
      const degRaw = ((Number(args.rotateDeg) || 0) % 360 + 360) % 360;
      const rotateDeg: 0 | 90 | 180 | 270 = degRaw === 90 ? 90 : degRaw === 180 ? 180 : degRaw === 270 ? 270 : 0;
      const format: 'png' | 'jpg' | 'webp' = args.format === 'jpg' || args.format === 'webp' ? args.format : 'png';
      for (const img of images) {
        onStatus?.(`Transforming ${img.name}...`);
        const res = await cropRotateFlipImage(img, {
          rotateDeg,
          flipH: args.flipH === true,
          flipV: args.flipV === true,
          aspectRatio: typeof args.aspectRatio === 'string' ? args.aspectRatio : 'original',
          format,
          quality: 0.92,
        } as any);
        const art = makeArtifact('crp', res.fileName, res.blob, 'image', `${res.width}×${res.height}px · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Transformed **${img.name}** → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'Image Transformed', producedFiles, consumedKind: 'image', producedKind: 'image' };
    }

    case 'create_image_grid': {
      if (images.length < 2) throw new Error('Attach at least 2 images to create a grid or ID sheet.');
      const layoutRaw = String(args.layout || 'side-by-side');
      const layout: PhotoGridLayout =
        (['id-sheet', 'side-by-side', 'stacked', 'grid-2x2', 'grid-3x2'].includes(layoutRaw)
          ? layoutRaw
          : 'side-by-side') as PhotoGridLayout;
      const format: 'png' | 'jpg' | 'webp' = args.format === 'jpg' || args.format === 'webp' ? args.format : 'png';
      onStatus?.(`Building ${layout} collage from ${images.length} images...`);
      const res = await createPhotoGridCollage(images, {
        layout,
        gapPx: 20,
        paddingPx: 28,
        backgroundColor: '#ffffff',
        borderRadiusPx: 12,
        format,
        quality: 0.92,
      } as any);
      const art = makeArtifact('grd', res.fileName, res.blob, 'image', `${layout} · ${res.width}×${res.height}px · ${formatToolBytes(res.blob.size)}`);
      artifacts.push(art);
      producedFiles.push(art.fileObj);
      return { summaryText: `Combined **${images.length} images** into a **${layout}** sheet (**${res.fileName}**).`, artifacts, badge: 'Photo Grid Ready', producedFiles, consumedKind: 'image', producedKind: 'image' };
    }

    case 'filter_or_palette_image': {
      if (images.length === 0) throw new Error('Attach image(s) to apply filters or extract colors.');
      const preset = String(args.preset || 'none').toLowerCase();
      const filters: ImageFiltersConfig = {
        ...DEFAULT_IMAGE_FILTERS,
        ...(preset === 'bw' ? { grayscale: 100, contrast: 112 } : {}),
        ...(preset === 'vintage' ? { sepia: 72, contrast: 96, brightness: 104 } : {}),
        ...(preset === 'vivid' ? { saturate: 145, contrast: 115 } : {}),
        ...(preset === 'crisp' ? { contrast: 116, sharpen: true } : {}),
        ...(typeof args.grayscale === 'number' ? { grayscale: args.grayscale } : {}),
        ...(typeof args.sepia === 'number' ? { sepia: args.sepia } : {}),
        ...(typeof args.brightness === 'number' ? { brightness: args.brightness } : {}),
        ...(typeof args.contrast === 'number' ? { contrast: args.contrast } : {}),
        ...(typeof args.saturate === 'number' ? { saturate: args.saturate } : {}),
        ...(typeof args.blur === 'number' ? { blur: args.blur } : {}),
        ...(args.sharpen === true ? { sharpen: true } : {}),
      };
      const format: 'png' | 'jpg' | 'webp' = args.format === 'jpg' || args.format === 'webp' ? args.format : 'png';
      const wantsPalette = args.extractPalette === true;

      for (const img of images) {
        let palette: string[] | undefined;
        if (wantsPalette) {
          onStatus?.(`Extracting color palette from ${img.name}...`);
          const swatches = await extractDominantPalette(img, 6);
          palette = swatches.map((s: any) => (typeof s === 'string' ? s : s.hex));
          notes.push(`**${img.name} Palette:** ${palette.map((h) => `\`${h}\``).join(' ')}`);
        }
        const hasFilter =
          preset !== 'none' ||
          typeof args.grayscale === 'number' ||
          typeof args.sepia === 'number' ||
          typeof args.brightness === 'number' ||
          typeof args.contrast === 'number' ||
          typeof args.saturate === 'number' ||
          typeof args.blur === 'number' ||
          args.sharpen === true;

        if (hasFilter || !wantsPalette) {
          onStatus?.(`Applying filters to ${img.name}...`);
          const res = await applyImageFilters(img, filters, format, 0.92);
          const art = makeArtifact('flt', res.fileName, res.blob, 'image', `Filtered ${format.toUpperCase()} · ${formatToolBytes(res.blob.size)}`, palette);
          artifacts.push(art);
          producedFiles.push(art.fileObj);
          notes.push(`Filtered **${img.name}** → **${res.fileName}**.`);
        }
      }
      return { summaryText: notes.join('\n'), artifacts, badge: wantsPalette ? 'Palette & Filter' : 'Filter Applied', producedFiles, consumedKind: 'image', producedKind: 'image' };
    }

    case 'enhance_image_quality': {
      if (images.length === 0) throw new Error('Attach image(s) to enhance or upscale.');
      const mode: ImageEnhanceMode =
        args.mode === 'vector-sharp' || args.mode === 'document-crisp' ? args.mode : 'photo-clarity';
      const factorRaw = Number(args.upscaleFactor) || 2;
      const upscaleFactor: 1 | 2 | 4 = factorRaw >= 4 ? 4 : factorRaw <= 1 ? 1 : 2;
      for (const img of images) {
        onStatus?.(`Enhancing ${img.name} (${upscaleFactor}x ${mode})...`);
        const res = await enhanceImageQuality(img, {
          mode,
          upscaleFactor,
          sharpness: 65,
          denoise: 25,
          contrastBoost: 14,
          format: 'png',
          quality: 0.95,
        } as any, (_p, st) => onStatus?.(st));
        const art = makeArtifact('enh', res.fileName, res.blob, 'image', `${upscaleFactor}x ${mode} · ${res.width}×${res.height}px · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Enhanced **${img.name}** (${upscaleFactor}x) → **${res.fileName}**.`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: `Enhanced ${upscaleFactor}x`, producedFiles, consumedKind: 'image', producedKind: 'image' };
    }

    case 'solve_document_ai': {
      const solvable = [...pdfs, ...words, ...images];
      if (solvable.length === 0) throw new Error('Attach a Lab Manual, Worksheet, or Question Paper (PDF, Word, or Image) first.');
      const modeRaw = String(args.mode || 'auto').toLowerCase();
      const mode: 'auto' | 'fill-in-place' | 'separate-answer-sheet' =
        modeRaw === 'fill-in-place' ? 'fill-in-place'
          : modeRaw === 'separate-answer-sheet' ? 'separate-answer-sheet'
            : 'auto';
      const inkStyle: SolverInkStyle = args.inkStyle === 'black' ? 'black' : 'blue-ink';
      const instruction = typeof args.instruction === 'string' && args.instruction.trim() ? args.instruction.trim() : undefined;

      for (const f of solvable) {
        onStatus?.(`AI Solving ${f.name}...`);
        const res = await solveDocumentWithAI(f, { userInstruction: instruction, mode, inkStyle }, (st) => onStatus?.(st));
        const art = makeArtifact('solve', res.fileName, res.blob, 'pdf', `${res.outputPageCount} pages · ${formatToolBytes(res.blob.size)}`);
        artifacts.push(art);
        producedFiles.push(art.fileObj);
        notes.push(`Solved **${f.name}** → **${res.fileName}** (${res.fillsApplied} filled, ${res.answerSectionsCount} answer sheet Qs).`);
      }
      return { summaryText: notes.join('\n'), artifacts, badge: 'AI Document Solved', producedFiles, consumedKind: 'pdf', producedKind: 'pdf' };
    }

    case 'navigate_workspace': {
      const view = String(args.view || 'home');
      if (view === 'tools' && typeof args.pdfTool === 'string' && callbacks.onOpenPdfTool) {
        callbacks.onOpenPdfTool(args.pdfTool as PdfToolTab);
        return { summaryText: `Opened **${args.pdfTool}** in PDF & Office Tools.`, artifacts: [], badge: `Opened ${args.pdfTool}`, producedFiles: [], consumedKind: 'none', producedKind: 'none' };
      }
      if (view === 'image-tools' && typeof args.imageTool === 'string' && callbacks.onOpenImageTool) {
        callbacks.onOpenImageTool(args.imageTool as ImageToolTab);
        return { summaryText: `Opened **${args.imageTool}** in Image & Video Studio.`, artifacts: [], badge: `Opened ${args.imageTool}`, producedFiles: [], consumedKind: 'none', producedKind: 'none' };
      }
      callbacks.onNavigateView?.(view as AppView | 'batch' | 'library');
      return { summaryText: `Navigated to **${view}**.`, artifacts: [], badge: `Opened ${view}`, producedFiles: [], consumedKind: 'none', producedKind: 'none' };
    }

    default:
      throw new Error(`Unsupported tool "${name}".`);
  }
}

/**
 * Run a full multi-step sequential/parallel tool pipeline across attached & previously generated files.
 */
export async function executePaperLinkToolPipeline(
  calls: ChatToolCallInput[],
  initialFiles: File[],
  callbacks: WorkspaceToolCallbacks = {},
  onStatus?: (status: string) => void
): Promise<{
  steps: ChatToolStep[];
  summaryLines: string[];
  finalArtifacts: ChatToolArtifact[];
  producedFiles: File[];
}> {
  let workingPool: File[] = [...initialFiles];
  const steps: ChatToolStep[] = [];
  const summaryLines: string[] = [];
  const artifactsByStep: ChatToolArtifact[][] = [];
  const finalProduced: File[] = [];

  for (let i = 0; i < calls.length; i++) {
    const call = calls[i];
    const prefix = calls.length > 1 ? `[Step ${i + 1}/${calls.length}] ` : '';
    try {
      const res = await executeSingleClientTool(
        call,
        workingPool,
        callbacks,
        (st) => onStatus?.(`${prefix}${st}`)
      );
      steps.push({
        name: call.name,
        label: res.badge || call.name,
        status: 'done',
        detail: res.artifacts.length > 0
          ? `${res.artifacts.length} file${res.artifacts.length > 1 ? 's' : ''} ready`
          : 'Completed',
      });
      if (res.summaryText) summaryLines.push(`${prefix}${res.summaryText}`);
      artifactsByStep.push(res.artifacts);

      if (res.producedFiles.length > 0) {
        // Replace consumed media kind in pool while preserving other parallel file types
        if (res.consumedKind !== 'none') {
          workingPool = workingPool.filter((f) => !isMediaKind(f, res.consumedKind));
        }
        workingPool = [...workingPool, ...res.producedFiles];
        finalProduced.push(...res.producedFiles);
      }
    } catch (err: any) {
      const msg = err?.message || 'Step failed';
      steps.push({
        name: call.name,
        label: call.name.replace(/_/g, ' '),
        status: 'error',
        detail: msg,
      });
      summaryLines.push(`${prefix}**Error (${call.name}):** ${msg}`);
      artifactsByStep.push([]);
    }
  }

  // Prefer final artifacts (for sequential chains) while keeping parallel branch outputs
  const seenNames = new Set<string>();
  const finalArtifacts: ChatToolArtifact[] = [];
  const lastStepProducedNames = new Set(workingPool.map((f) => f.name));
  for (const list of artifactsByStep) {
    for (const art of list) {
      if (
        (calls.length === 1 || lastStepProducedNames.has(art.fileName)) &&
        !seenNames.has(art.fileName)
      ) {
        seenNames.add(art.fileName);
        finalArtifacts.push(art);
      }
    }
  }
  if (finalArtifacts.length === 0) {
    for (const list of artifactsByStep) {
      for (const art of list) {
        if (!seenNames.has(art.fileName)) {
          seenNames.add(art.fileName);
          finalArtifacts.push(art);
        }
      }
    }
  }

  return { steps, summaryLines, finalArtifacts, producedFiles: finalProduced };
}
