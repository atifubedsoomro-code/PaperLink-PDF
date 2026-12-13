import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ToolLoadingFallback } from './ToolLoadingFallback';
import DOMPurify from 'dompurify';
import {
  validateUploadedFile,
  validateUploadedFiles,
  classifyPdfError,
} from '../services/fileValidation';
import {
  FileType2,
  FileText,
  Layers,
  Minimize2,
  Scissors,
  Image as ImageIcon,
  RotateCw,
  PenTool,
  Upload,
  Download,
  ArrowUp,
  ArrowDown,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Plus,
  RotateCcw,
  Edit3,
  Lock,
  FileImage,
  Eye,
  ShieldCheck,
  Undo2,
  ArrowLeft,
  ArrowRight,
  Presentation,
  FileSpreadsheet,
  Table2,
  ImagePlus,
  Droplets,
  Stamp,
  ScanLine,
  ArrowLeftRight,
  Building2,
  Briefcase,
  Search,
  X,
  Award,
  Linkedin,
  FileCheck2,
  FolderGit2,
  Globe2,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronUp,
  Receipt,
} from 'lucide-react';
import { MergeRearrangeModal } from './MergeRearrangeModal';
import { PreviewTarget } from './DocumentPreviewModal';
import { RobotProgressBar } from './RobotProgressBar';
import { ReadyDownloadPayload } from './RobotDownloadPopup';
import { FieldPreviewButton } from './FieldPreviewButton';
import { ToolEmptyHint } from './ToolEmptyHint';
import {
  PdfToWordMode,
  CompressionLevel,
  SplitMode,
  PdfToWordResult,
  WordToPdfResult,
  PdfMergeSource,
  PdfMergeResult,
  PdfCompressResult,
  PdfSplitResult,
  ImagesToPdfResult,
  PdfPageThumb,
  PdfTransformResult,
  PdfSignResult,
  convertPdfToWord,
  convertWordToPdf,
  inspectPdfSource,
  mergeMultiplePdfs,
  compressPdfFile,
  splitPdfFile,
  convertImagesToPdf,
  inspectPdfThumbnails,
  transformPdfPages,
  signAndStampPdf,
  applyPdfEdits,
  PdfStampShape,
  estimateCompressedPdfSize,
  estimateCompressedPdfSizeByTrial,
  PdfCompressionEstimate,
  parsePageRange,
} from '../services/pdfToolkit';
import { renderPdfPages } from '../services/documentParser';
import type { OfficeUtilityTabId } from './OfficeUtilityTools';
import { LetterheadPresetRecord, UserProfileData } from '../types';

const PdfEditorTool = lazy(() =>
  import('./PdfEditorTool').then((m) => ({ default: m.PdfEditorTool }))
);
const PdfProtectTool = lazy(() =>
  import('./PdfProtectTool').then((m) => ({ default: m.PdfProtectTool }))
);
const PdfToImageTool = lazy(() =>
  import('./PdfToImageTool').then((m) => ({ default: m.PdfToImageTool }))
);
const PdfAddImagesTool = lazy(() =>
  import('./PdfAddImagesTool').then((m) => ({ default: m.PdfAddImagesTool }))
);
const PdfWatermarkTools = lazy(() =>
  import('./PdfWatermarkTools').then((m) => ({ default: m.PdfWatermarkTools }))
);
const PdfScanCropTool = lazy(() =>
  import('./PdfScanCropTool').then((m) => ({ default: m.PdfScanCropTool }))
);
const PdfLetterheadTool = lazy(() =>
  import('./PdfLetterheadTool').then((m) => ({ default: m.PdfLetterheadTool }))
);
const PdfCvDesignerTool = lazy(() =>
  import('./PdfCvDesignerTool').then((m) => ({ default: m.PdfCvDesignerTool }))
);
const OfficeUtilityTools = lazy(() =>
  import('./OfficeUtilityTools').then((m) => ({ default: m.OfficeUtilityTools }))
);
const CertificateGeneratorTool = lazy(() =>
  import('./CertificateGeneratorTool').then((m) => ({ default: m.CertificateGeneratorTool }))
);
const AiProToolsSuite = lazy(() =>
  import('./AiProToolsSuite').then((m) => ({ default: m.AiProToolsSuite }))
);
const PdfInvoiceTool = lazy(() =>
  import('./PdfInvoiceTool').then((m) => ({ default: m.PdfInvoiceTool }))
);

export type PdfToolTab =
  | 'pdf-to-word'
  | 'word-to-pdf'
  | 'pdf-to-image'
  | 'pdf-merge'
  | 'pdf-compress'
  | 'pdf-split'
  | 'image-to-pdf'
  | 'pdf-add-images'
  | 'pdf-watermark-remove'
  | 'pdf-watermark-add'
  | 'pdf-scan-crop'
  | 'pdf-organize'
  | 'pdf-sign'
  | 'pdf-edit'
  | 'pdf-letterhead'
  | 'pdf-invoice'
  | 'pdf-cv'
  | 'pdf-certificate'
  | 'ai-linkedin'
  | 'ai-humanizer'
  | 'ai-grammar'
  | 'ai-assignments'
  | 'ai-summarize'
  | 'ai-translate'
  | 'pdf-protect'
  | OfficeUtilityTabId;

const AI_PRO_TAB_IDS = new Set<PdfToolTab>([
  'ai-linkedin',
  'ai-humanizer',
  'ai-grammar',
  'ai-assignments',
  'ai-summarize',
  'ai-translate',
]);

interface PdfToolsPanelProps {
  activeTool: PdfToolTab;
  onToolChange: (tool: PdfToolTab) => void;
  onSendPdfToCoverStudio: (file: File) => void;
  onTaskComplete?: (info: {
    headline: string;
    subtext: string;
    statusLabel?: string;
    downloadFile?: ReadyDownloadPayload;
  }) => void;
  onPreviewDocument?: (target: PreviewTarget) => void;
  savedSignatureUrl?: string;
  userProfile?: UserProfileData | null;
  userEmail?: string;
  onOpenProfile?: () => void;
  initialLetterheadPreset?: LetterheadPresetRecord | null;
  onClearInitialLetterheadPreset?: () => void;
  onLetterheadPresetsChanged?: () => void;
  isPro?: boolean;
  onRequestUpgrade?: (title: string, description: string) => void;
  onApplyCoverCopy?: (copy: { title: string; subtitle: string; summary: string }) => void;
  pendingFileHandoff?: { file: File; targetTool?: PdfToolTab; id: string } | null;
  onClearPendingFileHandoff?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const PDF_TOOL_TABS: { id: PdfToolTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pdf-to-word', label: 'PDF to Word', icon: FileType2 },
  { id: 'word-to-pdf', label: 'Word to PDF', icon: FileText },
  { id: 'pdf-to-image', label: 'PDF to Image', icon: FileImage },
  { id: 'pdf-merge', label: 'PDF Merge', icon: Layers },
  { id: 'pdf-compress', label: 'Compress', icon: Minimize2 },
  { id: 'pdf-split', label: 'Split / Extract', icon: Scissors },
  { id: 'image-to-pdf', label: 'Images to PDF', icon: ImageIcon },
  { id: 'pdf-add-images', label: 'Add Pictures', icon: ImagePlus },
  { id: 'pdf-watermark-remove', label: 'Watermark Remover', icon: Droplets },
  { id: 'pdf-watermark-add', label: 'Watermark & Page #', icon: Stamp },
  { id: 'pdf-scan-crop', label: 'Crop & Auto-Scan', icon: ScanLine },
  { id: 'pdf-organize', label: 'Rotate & Delete', icon: RotateCw },
  { id: 'pdf-sign', label: 'Sign & Stamp', icon: PenTool },
  { id: 'pdf-letterhead', label: 'Letterhead', icon: Building2 },
  { id: 'pdf-invoice', label: 'Invoice & Receipt', icon: Receipt },
  { id: 'pdf-cv', label: 'CV Designer', icon: Briefcase },
  { id: 'pdf-certificate', label: 'Certificates', icon: Award },
  { id: 'ai-linkedin', label: 'LinkedIn AI', icon: Linkedin },
  { id: 'ai-humanizer', label: 'Humanizer & Plag', icon: FileCheck2 },
  { id: 'ai-grammar', label: 'Grammar AI', icon: Sparkles },
  { id: 'ai-assignments', label: 'Bulk OCR Grade', icon: FolderGit2 },
  { id: 'ai-summarize', label: 'Summary & Copy', icon: FileText },
  { id: 'ai-translate', label: 'Translator AI', icon: Globe2 },
  { id: 'pdf-protect', label: 'Protect PDF', icon: Lock },
];

const OFFICE_TOOL_TABS: { id: OfficeUtilityTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'ppt-to-pdf', label: 'PPT to PDF', icon: Presentation },
  { id: 'ppt-to-image', label: 'PPT to Image', icon: ImageIcon },
  { id: 'excel-to-pdf', label: 'Excel to PDF', icon: FileSpreadsheet },
  { id: 'excel-to-image', label: 'Excel to Image', icon: ImageIcon },
  { id: 'pdf-to-excel', label: 'PDF to Excel', icon: Table2 },
  { id: 'pdf-to-ppt', label: 'PDF to PPT', icon: Presentation },
];

const OFFICE_TAB_IDS = new Set<string>(OFFICE_TOOL_TABS.map((t) => t.id));

export const PdfToolsPanel: React.FC<PdfToolsPanelProps> = ({
  activeTool,
  onToolChange,
  onSendPdfToCoverStudio,
  onTaskComplete,
  onPreviewDocument,
  savedSignatureUrl,
  userProfile,
  userEmail,
  onOpenProfile,
  initialLetterheadPreset,
  onClearInitialLetterheadPreset,
  onLetterheadPresetsChanged,
  isPro = false,
  onRequestUpgrade,
  onApplyCoverCopy,
  pendingFileHandoff,
  onClearPendingFileHandoff,
}) => {
  // Common feedback states
  const [isWorking, setIsWorking] = useState(false);
  const [progress, setProgress] = useState<{ percent: number; status: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState<boolean>(false);
  const [railTooltip, setRailTooltip] = useState<{ label: string; top: number; left: number } | null>(null);

  const showRailTooltip = (e: React.MouseEvent<HTMLElement>, label: string) => {
    if (!sidebarCollapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setRailTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  };
  const hideRailTooltip = () => setRailTooltip(null);

  // Close transient mobile switcher & tooltips when changing tools (keep sidebar expanded by default)
  useEffect(() => {
    setMobileToolsOpen(false);
    setRailTooltip(null);
  }, [activeTool]);

  // 1. PDF -> Word
  const p2wInputRef = useRef<HTMLInputElement>(null);
  const [p2wFile, setP2wFile] = useState<File | null>(null);
  const [p2wMode, setP2wMode] = useState<PdfToWordMode>('editable');
  const [p2wResult, setP2wResult] = useState<PdfToWordResult | null>(null);

  // 2. Word -> PDF
  const w2pInputRef = useRef<HTMLInputElement>(null);
  const [w2pFile, setW2pFile] = useState<File | null>(null);
  const [w2pPaper, setW2pPaper] = useState<'a4' | 'letter'>('a4');
  const [w2pResult, setW2pResult] = useState<WordToPdfResult | null>(null);

  // 3. PDF Merge
  const mergeInputRef = useRef<HTMLInputElement>(null);
  const [mergeSources, setMergeSources] = useState<PdfMergeSource[]>([]);
  const [mergeOutputName, setMergeOutputName] = useState('merged_document');
  const [mergeResult, setMergeResult] = useState<PdfMergeResult | null>(null);
  const [mergeRearrangeOpen, setMergeRearrangeOpen] = useState(false);
  const mergePopupNotifyRef = useRef(false);

  // 4. PDF Compress
  const compressInputRef = useRef<HTMLInputElement>(null);
  const [compressFile, setCompressFile] = useState<File | null>(null);
  const [compressLevel, setCompressLevel] = useState<CompressionLevel>('balanced');
  const [compressQualityPct, setCompressQualityPct] = useState<number>(70);
  const [compressResult, setCompressResult] = useState<PdfCompressResult | null>(null);
  const [compressBeforeThumb, setCompressBeforeThumb] = useState<string | null>(null);
  const [compressAfterThumb, setCompressAfterThumb] = useState<string | null>(null);
  const [compressTrialEst, setCompressTrialEst] = useState<PdfCompressionEstimate | null>(null);
  const [compressTrialLoading, setCompressTrialLoading] = useState(false);

  useEffect(() => {
    if (!compressFile || activeTool !== 'pdf-compress') {
      setCompressTrialEst(null);
      setCompressTrialLoading(false);
      return;
    }
    const controller = new AbortController();
    setCompressTrialLoading(true);
    const timer = window.setTimeout(async () => {
      const est = await estimateCompressedPdfSizeByTrial(
        compressFile,
        compressQualityPct,
        compressLevel,
        controller.signal
      );
      if (!controller.signal.aborted) {
        setCompressTrialEst(est);
        setCompressTrialLoading(false);
      }
    }, 260);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [compressFile, compressQualityPct, compressLevel, activeTool]);

  // 5. PDF Split
  const splitInputRef = useRef<HTMLInputElement>(null);
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitPageCount, setSplitPageCount] = useState<number>(0);
  const [splitPageThumbs, setSplitPageThumbs] = useState<string[]>([]);
  const [splitMode, setSplitMode] = useState<SplitMode>('extract-range');
  const [splitExpr, setSplitExpr] = useState('1-3');
  const [splitResult, setSplitResult] = useState<PdfSplitResult | null>(null);

  // 6. Image to PDF
  const imgInputRef = useRef<HTMLInputElement>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imgPaper, setImgPaper] = useState<'a4' | 'letter' | 'fit'>('a4');
  const [imgResult, setImgResult] = useState<ImagesToPdfResult | null>(null);

  // 7. Rotate / Delete / Reorder Pages
  const orgInputRef = useRef<HTMLInputElement>(null);
  const [orgFile, setOrgFile] = useState<File | null>(null);
  const [orgThumbs, setOrgThumbs] = useState<PdfPageThumb[]>([]);
  const [orgInitialThumbs, setOrgInitialThumbs] = useState<PdfPageThumb[]>([]);
  const [orgUndoStack, setOrgUndoStack] = useState<PdfPageThumb[][]>([]);
  const [orgResult, setOrgResult] = useState<PdfTransformResult | null>(null);

  // 8. Sign & Stamp PDF
  const signInputRef = useRef<HTMLInputElement>(null);
  const stampImgInputRef = useRef<HTMLInputElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const [signFile, setSignFile] = useState<File | null>(null);
  const [signPagePreviews, setSignPagePreviews] = useState<string[]>([]);
  const [signTargetPage, setSignTargetPage] = useState<number>(1);
  const [sigPos, setSigPos] = useState<{ x: number; y: number }>({ x: 0.62, y: 0.78 });
  const [sigWidthFrac, setSigWidthFrac] = useState<number>(0.24);
  const [sigColor, setSigColor] = useState<string>('#0f172a');
  const [sigNote, setSigNote] = useState<string>('');
  const [uploadedStampUrl, setUploadedStampUrl] = useState<string | null>(null);
  const [hasDrawnSig, setHasDrawnSig] = useState(false);
  const [signResult, setSignResult] = useState<PdfSignResult | null>(null);
  const [signToolMode, setSignToolMode] = useState<'signature' | 'rubber-stamp'>('signature');
  const [stampText, setStampText] = useState('APPROVED');
  const [stampSubtext, setStampSubtext] = useState(() =>
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  );
  const [stampColor, setStampColor] = useState('#16a34a');
  const [stampShape, setStampShape] = useState<PdfStampShape>('double-rect');
  const [stampAngle, setStampAngle] = useState(-12);
  const [stampOpacity, setStampOpacity] = useState(0.92);
  const [stampAllPages, setStampAllPages] = useState(false);
  const isDrawingRef = useRef(false);

  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});
  const [isPreviewingField, setIsPreviewingField] = useState(false);
  const markDirty = (key: string) =>
    setDirtyFields((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

  const resetFeedback = () => {
    setErrorMsg(null);
    setProgress(null);
  };

  const openGeneratedPdfInStudio = (blob: Blob, fileName: string) => {
    const file = new File([blob], fileName, { type: 'application/pdf' });
    onSendPdfToCoverStudio(file);
  };

  const sendFileToPdfTool = (file: File, target: PdfToolTab) => {
    resetFeedback();
    onToolChange(target);
    if (target === 'pdf-compress') void handleSelectCompressFile(file);
    else if (target === 'pdf-split') void handleSelectSplitFile(file);
    else if (target === 'pdf-organize') void handleSelectOrganizeFile(file);
    else if (target === 'pdf-sign') void handleSelectSignFile(file);
    else if (target === 'pdf-merge') void handleAddMergeFiles([file]);
    else if (target === 'image-to-pdf') void handleAddImageFiles([file]);
    else if (target === 'pdf-to-word') {
      setP2wFile(file);
      setP2wResult(null);
    } else if (target === 'word-to-pdf') {
      setW2pFile(file);
      setW2pResult(null);
    }
  };

  const sendBlobToPdfTool = (blob: Blob, fileName: string, target: PdfToolTab) => {
    const file = new File([blob], fileName, { type: 'application/pdf' });
    sendFileToPdfTool(file, target);
  };

  const renderPdfHandoffStrip = (blob: Blob, fileName: string, exclude?: PdfToolTab) => {
    const targets: { id: PdfToolTab; label: string }[] = [
      { id: 'pdf-compress', label: 'Compress' },
      { id: 'pdf-split', label: 'Split' },
      { id: 'pdf-sign', label: 'Sign' },
      { id: 'pdf-organize', label: 'Organize' },
    ];
    return (
      <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mr-0.5">
          Continue in:
        </span>
        {targets
          .filter((t) => t.id !== exclude)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              data-compact-control="true"
              onClick={() => sendBlobToPdfTool(blob, fileName, t.id)}
              className="px-2 py-1 rounded-md border border-blue-200 dark:border-blue-800/80 bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-[11px] font-bold cursor-pointer transition-colors"
            >
              {t.label}
            </button>
          ))}
      </div>
    );
  };

  const lastHandledHandoffIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!pendingFileHandoff) return;
    if (lastHandledHandoffIdRef.current === pendingFileHandoff.id) return;
    lastHandledHandoffIdRef.current = pendingFileHandoff.id;
    const isImageFile = pendingFileHandoff.file.type.startsWith('image/');
    const resolvedTarget: PdfToolTab =
      pendingFileHandoff.targetTool || (isImageFile ? 'image-to-pdf' : activeTool);
    sendFileToPdfTool(pendingFileHandoff.file, resolvedTarget);
    onClearPendingFileHandoff?.();
  });

  const handlePreviewPdfToWord = async () => {
    if (!onPreviewDocument) return;
    if (!p2wFile) {
      setErrorMsg('Upload a PDF file first to preview your Word conversion.');
      return;
    }
    resetFeedback();
    setIsPreviewingField(true);
    try {
      const res = await convertPdfToWord(p2wFile, p2wMode, (percent, status) =>
        setProgress({ percent, status })
      );
      setP2wResult(res);
      onPreviewDocument({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `Converted Word Document (${res.mode === 'editable' ? 'Editable Text' : 'Preserve Layout'})`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not preview Word conversion.');
    } finally {
      setIsPreviewingField(false);
      setProgress(null);
    }
  };

  const handlePreviewWordToPdf = async () => {
    if (!onPreviewDocument) return;
    if (!w2pFile) {
      setErrorMsg('Upload a Word (.docx) file first to preview your PDF.');
      return;
    }
    resetFeedback();
    setIsPreviewingField(true);
    try {
      const res = await convertWordToPdf(w2pFile, w2pPaper, (percent, status) =>
        setProgress({ percent, status })
      );
      setW2pResult(res);
      onPreviewDocument({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.pageCount} pages · ${w2pPaper.toUpperCase()} preview`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not preview Word to PDF output.');
    } finally {
      setIsPreviewingField(false);
      setProgress(null);
    }
  };

  const handlePreviewMerge = async () => {
    if (!onPreviewDocument) return;
    if (mergeSources.length < 2) {
      setErrorMsg('Add at least 2 PDF files first to preview merged output.');
      return;
    }
    resetFeedback();
    setIsPreviewingField(true);
    try {
      const res = await mergeMultiplePdfs(mergeSources, mergeOutputName, (percent, status) =>
        setProgress({ percent, status })
      );
      setMergeResult(res);
      onPreviewDocument({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.totalPages} merged pages preview`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not preview merged PDF.');
    } finally {
      setIsPreviewingField(false);
      setProgress(null);
    }
  };

  const handlePreviewCompress = async () => {
    if (!onPreviewDocument) return;
    if (!compressFile) {
      setErrorMsg('Upload a PDF file first to preview compression settings.');
      return;
    }
    resetFeedback();
    setIsPreviewingField(true);
    try {
      const res = await compressPdfFile(
        compressFile,
        compressLevel,
        (percent, status) => setProgress({ percent, status }),
        compressQualityPct
      );
      setCompressResult(res);
      try {
        const afterBuf = await res.blob.arrayBuffer();
        const afterThumbs = await renderPdfPages(afterBuf, 1);
        if (afterThumbs[0]) setCompressAfterThumb(afterThumbs[0]);
      } catch {
        // Optional thumbnail preview
      }
      onPreviewDocument({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${formatBytes(res.compressedSize)} compressed preview (${compressQualityPct >= 96 ? 'Lossless' : `${compressQualityPct}%`})`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not preview compressed PDF.');
    } finally {
      setIsPreviewingField(false);
      setProgress(null);
    }
  };

  const handlePreviewSplit = async () => {
    if (!onPreviewDocument) return;
    if (!splitFile) {
      setErrorMsg('Upload a PDF file first to preview split pages.');
      return;
    }
    resetFeedback();
    setIsPreviewingField(true);
    try {
      const res = await splitPdfFile(splitFile, splitMode, splitExpr, (percent, status) =>
        setProgress({ percent, status })
      );
      setSplitResult(res);
      const first = res.files[0];
      if (first) {
        onPreviewDocument({
          title: first.fileName,
          fileName: first.fileName,
          blob: first.blob,
          subtitle: `${first.label} · ${first.pageCount} page(s)${res.files.length > 1 ? ` (Part 1 of ${res.files.length})` : ''}`,
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not preview split PDF.');
    } finally {
      setIsPreviewingField(false);
      setProgress(null);
    }
  };

  const handlePreviewImagesToPdf = async () => {
    if (!onPreviewDocument) return;
    if (imageFiles.length === 0) {
      setErrorMsg('Add at least 1 image first to preview the PDF.');
      return;
    }
    resetFeedback();
    setIsPreviewingField(true);
    try {
      const res = await convertImagesToPdf(imageFiles, imgPaper, (percent, status) =>
        setProgress({ percent, status })
      );
      setImgResult(res);
      onPreviewDocument({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.pageCount} pages · ${imgPaper.toUpperCase()} preview`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not preview image PDF.');
    } finally {
      setIsPreviewingField(false);
      setProgress(null);
    }
  };

  const handlePreviewTransform = async () => {
    if (!onPreviewDocument) return;
    if (!orgFile || orgThumbs.length === 0 || orgThumbs.every((t) => t.deleted)) {
      setErrorMsg('Keep at least one page to preview organized PDF.');
      return;
    }
    resetFeedback();
    setIsPreviewingField(true);
    try {
      const res = await transformPdfPages(orgFile, orgThumbs, (percent, status) =>
        setProgress({ percent, status })
      );
      setOrgResult(res);
      onPreviewDocument({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.pageCount} organized pages preview`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not preview organized PDF.');
    } finally {
      setIsPreviewingField(false);
      setProgress(null);
    }
  };

  const handlePreviewSignPdf = async () => {
    if (!onPreviewDocument) return;
    if (!signFile) {
      setErrorMsg('Select a PDF file first to preview your signature or stamp.');
      return;
    }
    if (signToolMode === 'rubber-stamp') {
      if (!stampText.trim()) {
        setErrorMsg('Enter a stamp label such as APPROVED or CONFIDENTIAL.');
        return;
      }
      resetFeedback();
      setIsPreviewingField(true);
      try {
        const totalTarget = Math.max(1, signPagePreviews.length);
        const targetPages = stampAllPages
          ? Array.from({ length: totalTarget }, (_, idx) => idx + 1)
          : [signTargetPage];
        const isRound = stampShape === 'round';
        const elements = targetPages.map((pg) => ({
          id: `stamp_${pg}_${Date.now()}`,
          kind: 'stamp' as const,
          pageNumber: pg,
          xFraction: Math.max(0.02, Math.min(0.92 - sigWidthFrac, sigPos.x)),
          yFraction: Math.max(0.02, Math.min(0.86, sigPos.y)),
          widthFraction: Math.max(0.16, sigWidthFrac),
          heightFraction: isRound ? Math.max(0.12, sigWidthFrac * 0.72) : 0.088,
          text: stampText.trim(),
          subtext: stampSubtext.trim() || undefined,
          color: stampColor,
          shape: stampShape,
          rotationDeg: stampAngle,
          opacity: stampOpacity,
        }));
        const res = await applyPdfEdits(signFile, elements, (percent, status) =>
          setProgress({ percent, status })
        );
        const fileName = `${signFile.name.replace(/\.pdf$/i, '')}_stamped.pdf`;
        setSignResult({
          blob: res.blob,
          bytes: res.bytes,
          fileName,
          pageCount: res.pageCount,
        });
        onPreviewDocument({
          title: fileName,
          fileName,
          blob: res.blob,
          subtitle: `Stamp preview (${stampText.toUpperCase()})`,
        });
      } catch (err: any) {
        setErrorMsg(err?.message || 'Could not preview stamped PDF.');
      } finally {
        setIsPreviewingField(false);
        setProgress(null);
      }
      return;
    }

    let sigDataUrl = uploadedStampUrl;
    if (!sigDataUrl && hasDrawnSig && sigCanvasRef.current) {
      sigDataUrl = sigCanvasRef.current.toDataURL('image/png');
    }
    if (!sigDataUrl) {
      setErrorMsg('Draw your signature or upload a stamp PNG first to preview.');
      return;
    }
    resetFeedback();
    setIsPreviewingField(true);
    try {
      const res = await signAndStampPdf(
        signFile,
        {
          pageNumber: signTargetPage,
          xFraction: sigPos.x,
          yFraction: sigPos.y,
          widthFraction: sigWidthFrac,
          dataUrl: sigDataUrl,
          signerNote: sigNote,
        },
        (percent, status) => setProgress({ percent, status })
      );
      setSignResult(res);
      onPreviewDocument({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `Signature preview on Page ${signTargetPage}`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not preview signed PDF.');
    } finally {
      setIsPreviewingField(false);
      setProgress(null);
    }
  };

  // --- Handlers: Tools 1..4 ---
  const handleRunPdfToWord = async () => {
    if (!p2wFile) return;
    resetFeedback();
    setP2wResult(null);
    setIsWorking(true);
    try {
      const res = await convertPdfToWord(p2wFile, p2wMode, (percent, status) =>
        setProgress({ percent, status })
      );
      setP2wResult(res);
      onTaskComplete?.({
        headline: 'PDF Converted to Word (.docx)',
        subtext: `${res.fileName} (${res.pageCount} pages) ready for download`,
        statusLabel: 'PDF to Word Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.blob.size,
          toolLabel: 'PDF to Word',
          openInStudio: false,
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to convert PDF to Word.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleRunWordToPdf = async () => {
    if (!w2pFile) return;
    resetFeedback();
    setW2pResult(null);
    setIsWorking(true);
    try {
      const res = await convertWordToPdf(w2pFile, w2pPaper, (percent, status) =>
        setProgress({ percent, status })
      );
      setW2pResult(res);
      onTaskComplete?.({
        headline: 'Word Converted to Paginated PDF',
        subtext: `${res.fileName} (${res.pageCount} pages) ready to save or add QR cover`,
        statusLabel: 'Word to PDF Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.blob.size,
          toolLabel: 'Word to PDF',
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to convert Word file to PDF.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleAddMergeFiles = async (fileList: FileList | File[]) => {
    resetFeedback();
    setMergeResult(null);
    const added: PdfMergeSource[] = [];
    const errors: string[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const check = await validateUploadedFile(file, ['pdf']);
      if (!check.ok) {
        errors.push(check.error || `Skipped "${file.name}" — invalid PDF.`);
        continue;
      }
      try {
        const info = await inspectPdfSource(file);
        added.push(info);
      } catch (err) {
        errors.push(classifyPdfError(err, file.name));
      }
    }
    if (errors.length > 0) setErrorMsg(errors.join(' '));
    if (added.length > 0) setMergeSources((prev) => [...prev, ...added]);
  };

  const moveMergeItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= mergeSources.length) return;
    setMergeSources((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setMergeResult(null);
    markDirty('merge-sources');
  };

  const handleRunMerge = async () => {
    if (mergeSources.length < 2) {
      setErrorMsg('Add at least 2 PDF files to merge.');
      return;
    }
    resetFeedback();
    setMergeResult(null);
    setIsWorking(true);
    try {
      const res = await mergeMultiplePdfs(mergeSources, mergeOutputName, (percent, status) =>
        setProgress({ percent, status })
      );
      setMergeResult(res);
      if (res.totalPages > 1) {
        mergePopupNotifyRef.current = true;
        setMergeRearrangeOpen(true);
      } else {
        onTaskComplete?.({
          headline: `Merged ${res.totalPages} Page Into Single PDF`,
          subtext: `${res.fileName} is ready for download or Cover Studio`,
          statusLabel: 'PDF Merge Complete',
          downloadFile: {
            blob: res.blob,
            fileName: res.fileName,
            fileSizeBytes: res.blob.size,
            toolLabel: 'PDF Merge',
          },
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to merge PDFs.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleCloseMergeRearrangeKeepCurrent = () => {
    setMergeRearrangeOpen(false);
    if (mergePopupNotifyRef.current && mergeResult) {
      mergePopupNotifyRef.current = false;
      onTaskComplete?.({
        headline: `Merged ${mergeResult.totalPages} Pages Into Single PDF`,
        subtext: `${mergeResult.fileName} is ready for download or Cover Studio`,
        statusLabel: 'PDF Merge Complete',
        downloadFile: {
          blob: mergeResult.blob,
          fileName: mergeResult.fileName,
          fileSizeBytes: mergeResult.blob.size,
          toolLabel: 'PDF Merge',
        },
      });
    }
  };

  const handleApplyMergeRearranged = (updatedRes: PdfMergeResult) => {
    setMergeResult(updatedRes);
    setMergeRearrangeOpen(false);
    mergePopupNotifyRef.current = false;
    onTaskComplete?.({
      headline: `Merged & Arranged ${updatedRes.totalPages} Pages`,
      subtext: `${updatedRes.fileName} is ready for download or Cover Studio`,
      statusLabel: 'PDF Merge & Arrange Complete',
      downloadFile: {
        blob: updatedRes.blob,
        fileName: updatedRes.fileName,
        fileSizeBytes: updatedRes.blob.size,
        toolLabel: 'PDF Merge & Arrange',
      },
    });
  };

  const handleSelectCompressFile = async (f: File) => {
    resetFeedback();
    const check = await validateUploadedFile(f, ['pdf']);
    if (!check.ok) {
      setCompressFile(null);
      setErrorMsg(check.error || `"${f.name}" is not a valid PDF.`);
      return;
    }
    try {
      await inspectPdfSource(f);
    } catch (err) {
      setCompressFile(null);
      setErrorMsg(classifyPdfError(err, f.name));
      return;
    }
    setCompressFile(f);
    setCompressResult(null);
    setCompressBeforeThumb(null);
    setCompressAfterThumb(null);
    try {
      const buf = await f.arrayBuffer();
      const thumbs = await renderPdfPages(buf, 1);
      if (thumbs[0]) setCompressBeforeThumb(thumbs[0]);
    } catch {
      // Optional visual thumbnail fallback
    }
  };

  const handleRunCompress = async () => {
    if (!compressFile) return;
    resetFeedback();
    setCompressResult(null);
    setCompressAfterThumb(null);
    setIsWorking(true);
    try {
      const res = await compressPdfFile(
        compressFile,
        compressLevel,
        (percent, status) => setProgress({ percent, status }),
        compressQualityPct
      );
      setCompressResult(res);
      try {
        const afterBuf = await res.blob.arrayBuffer();
        const afterThumbs = await renderPdfPages(afterBuf, 1);
        if (afterThumbs[0]) setCompressAfterThumb(afterThumbs[0]);
      } catch {
        // Ignore preview fallback error
      }
      const savedPct = Math.max(
        0,
        Math.round(((res.originalSize - res.compressedSize) / Math.max(1, res.originalSize)) * 100)
      );
      onTaskComplete?.({
        headline: 'PDF Compressed Successfully',
        subtext: res.keptOriginalBecauseSmaller
          ? `Already tightly packed — original ${formatBytes(res.originalSize)} preserved`
          : `Reduced by ${savedPct}% (${formatBytes(res.originalSize)} -> ${formatBytes(res.compressedSize)})`,
        statusLabel: 'PDF Compression Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.compressedSize,
          toolLabel: 'Compress PDF',
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to compress PDF.');
    } finally {
      setIsWorking(false);
    }
  };

  // --- Handlers: Tool 5 Split ---
  const handleSelectSplitFile = async (f: File) => {
    resetFeedback();
    const check = await validateUploadedFile(f, ['pdf']);
    if (!check.ok) {
      setSplitFile(null);
      setErrorMsg(check.error || `"${f.name}" is not a valid PDF.`);
      return;
    }
    setSplitResult(null);
    setSplitPageThumbs([]);
    try {
      const info = await inspectPdfSource(f);
      setSplitFile(f);
      setSplitPageCount(info.pageCount);
      setSplitExpr(info.pageCount > 1 ? `1-${Math.min(3, info.pageCount)}` : '1');
      try {
        const buf = await f.arrayBuffer();
        const thumbs = await renderPdfPages(buf, Math.min(info.pageCount, 18));
        setSplitPageThumbs(thumbs);
      } catch {
        // Optional thumbnails
      }
    } catch (err) {
      setSplitFile(null);
      setErrorMsg(classifyPdfError(err, f.name));
    }
  };

  const getSplitSelectedPageSet = (): Set<number> => {
    if (!splitPageCount) return new Set();
    try {
      if (splitMode === 'extract-range') {
        const indices = parsePageRange(splitExpr, splitPageCount);
        return new Set(indices.map((i) => i + 1));
      }
      const chunkSize = Math.max(1, parseInt(splitExpr, 10) || 1);
      const firstPart = new Set<number>();
      for (let p = 1; p <= Math.min(chunkSize, splitPageCount); p++) firstPart.add(p);
      return firstPart;
    } catch {
      return new Set();
    }
  };

  const handleToggleSplitPageThumb = (pageNum: number) => {
    if (splitMode !== 'extract-range' || !splitPageCount) return;
    const current = getSplitSelectedPageSet();
    if (current.has(pageNum)) {
      if (current.size <= 1) return; // keep at least 1 page selected
      current.delete(pageNum);
    } else {
      current.add(pageNum);
    }
    const sorted = Array.from(current).sort((a, b) => a - b);
    // Compact consecutive pages into readable ranges like 1-3, 5
    const parts: string[] = [];
    let rangeStart = sorted[0];
    let rangeEnd = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === rangeEnd + 1) {
        rangeEnd = sorted[i];
      } else {
        parts.push(rangeStart === rangeEnd ? `${rangeStart}` : `${rangeStart}-${rangeEnd}`);
        rangeStart = sorted[i];
        rangeEnd = sorted[i];
      }
    }
    parts.push(rangeStart === rangeEnd ? `${rangeStart}` : `${rangeStart}-${rangeEnd}`);
    setSplitExpr(parts.join(', '));
    setSplitResult(null);
    markDirty('split-expr');
  };

  const handleRunSplit = async () => {
    if (!splitFile) return;
    resetFeedback();
    setSplitResult(null);
    setIsWorking(true);
    try {
      const res = await splitPdfFile(splitFile, splitMode, splitExpr, (percent, status) =>
        setProgress({ percent, status })
      );
      setSplitResult(res);
      onTaskComplete?.({
        headline: `Extracted ${res.files.length} PDF File${res.files.length === 1 ? '' : 's'}`,
        subtext:
          res.files.length > 1
            ? `${res.files[0]?.fileName || 'Part 1'} is ready above — all ${res.files.length} files are also listed below.`
            : 'Your split PDF file is ready for instant download.',
        statusLabel: 'PDF Split Complete',
        downloadFile: res.files[0]
          ? {
              blob: res.files[0].blob,
              fileName: res.files[0].fileName,
              fileSizeBytes: res.files[0].blob.size,
              toolLabel: res.files.length > 1 ? `Split PDF (1 of ${res.files.length})` : 'Split PDF',
            }
          : undefined,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to split PDF.');
    } finally {
      setIsWorking(false);
    }
  };

  // --- Handlers: Tool 6 Image to PDF ---
  const handleAddImageFiles = async (list: FileList | File[]) => {
    resetFeedback();
    setImgResult(null);
    const { valid, errors } = await validateUploadedFiles(list, ['image']);
    if (errors.length > 0) {
      setErrorMsg(errors.join(' '));
    }
    if (valid.length === 0) return;
    setImageFiles((prev) => [...prev, ...valid]);
  };

  const moveImageItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= imageFiles.length) return;
    setImageFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setImgResult(null);
    markDirty('img-order');
  };

  const handleRunImagesToPdf = async () => {
    if (imageFiles.length === 0) return;
    resetFeedback();
    setImgResult(null);
    setIsWorking(true);
    try {
      const res = await convertImagesToPdf(imageFiles, imgPaper, (percent, status) =>
        setProgress({ percent, status })
      );
      setImgResult(res);
      onTaskComplete?.({
        headline: `Built ${res.pageCount}-Page PDF From Images`,
        subtext: `${res.fileName} is ready to download or open in Cover Studio`,
        statusLabel: 'Images to PDF Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.blob.size,
          toolLabel: 'Images to PDF',
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to build PDF from images.');
    } finally {
      setIsWorking(false);
    }
  };

  // --- Handlers: Tool 7 Rotate / Delete / Reorder ---
  const handleSelectOrganizeFile = async (f: File) => {
    resetFeedback();
    const check = await validateUploadedFile(f, ['pdf']);
    if (!check.ok) {
      setOrgFile(null);
      setErrorMsg(check.error || `"${f.name}" is not a valid PDF.`);
      return;
    }
    setOrgFile(f);
    setOrgThumbs([]);
    setOrgInitialThumbs([]);
    setOrgUndoStack([]);
    setOrgResult(null);
    setIsWorking(true);
    try {
      const thumbs = await inspectPdfThumbnails(f, (percent, status) =>
        setProgress({ percent, status })
      );
      setOrgThumbs(thumbs);
      setOrgInitialThumbs(thumbs.map((t) => ({ ...t })));
    } catch (err: any) {
      setOrgFile(null);
      setErrorMsg(classifyPdfError(err, f.name));
    } finally {
      setIsWorking(false);
      setProgress(null);
    }
  };

  const commitOrgChange = (updater: (prev: PdfPageThumb[]) => PdfPageThumb[]) => {
    setOrgThumbs((prev) => {
      const snapshot = prev.map((t) => ({ ...t }));
      setOrgUndoStack((stack) => [...stack.slice(-29), snapshot]);
      return updater(prev);
    });
    setOrgResult(null);
    markDirty('org-pages');
  };

  const handleOrgUndo = () => {
    if (orgUndoStack.length === 0) return;
    const previousState = orgUndoStack[orgUndoStack.length - 1];
    setOrgUndoStack((stack) => stack.slice(0, -1));
    setOrgThumbs(previousState);
    setOrgResult(null);
    markDirty('org-pages');
  };

  const handleOrgResetAll = () => {
    if (orgInitialThumbs.length === 0) return;
    setOrgUndoStack((stack) => [...stack.slice(-29), orgThumbs.map((t) => ({ ...t }))]);
    setOrgThumbs(orgInitialThumbs.map((t) => ({ ...t })));
    setOrgResult(null);
    markDirty('org-pages');
  };

  const handleRunTransform = async () => {
    if (!orgFile || orgThumbs.length === 0) return;
    resetFeedback();
    setOrgResult(null);
    setIsWorking(true);
    try {
      const res = await transformPdfPages(orgFile, orgThumbs, (percent, status) =>
        setProgress({ percent, status })
      );
      setOrgResult(res);
      onTaskComplete?.({
        headline: `Rebuilt ${res.pageCount}-Page PDF Document`,
        subtext: 'Page rotations and deletions applied cleanly',
        statusLabel: 'PDF Organize Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.blob.size,
          toolLabel: 'Rotate & Delete',
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to rebuild PDF pages.');
    } finally {
      setIsWorking(false);
    }
  };

  // --- Handlers: Tool 8 Sign & Stamp ---
  const handleSelectSignFile = async (f: File) => {
    resetFeedback();
    const check = await validateUploadedFile(f, ['pdf']);
    if (!check.ok) {
      setSignFile(null);
      setErrorMsg(check.error || `"${f.name}" is not a valid PDF.`);
      return;
    }
    setSignFile(f);
    setSignResult(null);
    setSignTargetPage(1);
    setIsWorking(true);
    try {
      const buf = await f.arrayBuffer();
      const previews = await renderPdfPages(buf, 12);
      setSignPagePreviews(previews);
    } catch (err: any) {
      setSignFile(null);
      setErrorMsg(classifyPdfError(err, f.name));
    } finally {
      setIsWorking(false);
    }
  };

  // Initialize signature canvas smoothly
  useEffect(() => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = sigColor;
    }
  }, [sigColor, activeTool]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const clearSignaturePad = () => {
    const canvas = sigCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasDrawnSig(false);
    setUploadedStampUrl(null);
  };

  const handleRunSignPdf = async () => {
    if (!signFile) return;

    if (signToolMode === 'rubber-stamp') {
      if (!stampText.trim()) {
        setErrorMsg('Enter a stamp label such as APPROVED or CONFIDENTIAL.');
        return;
      }
      resetFeedback();
      setSignResult(null);
      setIsWorking(true);
      try {
        const totalTarget = Math.max(1, signPagePreviews.length);
        const targetPages = stampAllPages
          ? Array.from({ length: totalTarget }, (_, idx) => idx + 1)
          : [signTargetPage];
        const isRound = stampShape === 'round';
        const elements = targetPages.map((pg) => ({
          id: `stamp_${pg}_${Date.now()}`,
          kind: 'stamp' as const,
          pageNumber: pg,
          xFraction: Math.max(0.02, Math.min(0.92 - sigWidthFrac, sigPos.x)),
          yFraction: Math.max(0.02, Math.min(0.86, sigPos.y)),
          widthFraction: Math.max(0.16, sigWidthFrac),
          heightFraction: isRound ? Math.max(0.12, sigWidthFrac * 0.72) : 0.088,
          text: stampText.trim(),
          subtext: stampSubtext.trim() || undefined,
          color: stampColor,
          shape: stampShape,
          rotationDeg: stampAngle,
          opacity: stampOpacity,
        }));
        const res = await applyPdfEdits(signFile, elements, (percent, status) =>
          setProgress({ percent, status })
        );
        const stampedResult: PdfSignResult = {
          blob: res.blob,
          bytes: res.bytes,
          fileName: `${signFile.name.replace(/\.pdf$/i, '')}_stamped.pdf`,
          pageCount: res.pageCount,
        };
        setSignResult(stampedResult);
        onTaskComplete?.({
          headline: 'Rubber Stamp Applied to PDF',
          subtext: `${stampedResult.fileName} (${stampText.toUpperCase()}) ready for download`,
          statusLabel: 'PDF Stamp Complete',
          downloadFile: {
            blob: stampedResult.blob,
            fileName: stampedResult.fileName,
            fileSizeBytes: stampedResult.blob.size,
            toolLabel: 'Stamp PDF',
          },
        });
      } catch (err: any) {
        setErrorMsg(err?.message || 'Failed to stamp PDF.');
      } finally {
        setIsWorking(false);
        setProgress(null);
      }
      return;
    }

    let sigDataUrl = uploadedStampUrl;
    if (!sigDataUrl && hasDrawnSig && sigCanvasRef.current) {
      sigDataUrl = sigCanvasRef.current.toDataURL('image/png');
    }
    if (!sigDataUrl) {
      setErrorMsg('Draw your signature or upload a stamp PNG first.');
      return;
    }

    resetFeedback();
    setSignResult(null);
    setIsWorking(true);
    try {
      const res = await signAndStampPdf(
        signFile,
        {
          pageNumber: signTargetPage,
          xFraction: sigPos.x,
          yFraction: sigPos.y,
          widthFraction: sigWidthFrac,
          dataUrl: sigDataUrl,
          signerNote: sigNote,
        },
        (percent, status) => setProgress({ percent, status })
      );
      setSignResult(res);
      onTaskComplete?.({
        headline: 'Signature Applied to PDF',
        subtext: `${res.fileName} is signed and ready for download`,
        statusLabel: 'PDF Signature Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.blob.size,
          toolLabel: 'Sign & Stamp',
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to stamp signature onto PDF.');
    } finally {
      setIsWorking(false);
    }
  };

  const normalizedSidebarQuery = sidebarQuery.trim().toLowerCase();
  const filteredPdfTabs = normalizedSidebarQuery
    ? PDF_TOOL_TABS.filter((t) => t.label.toLowerCase().includes(normalizedSidebarQuery) || t.id.includes(normalizedSidebarQuery))
    : PDF_TOOL_TABS;
  const filteredOfficeTabs = normalizedSidebarQuery
    ? OFFICE_TOOL_TABS.filter((t) => t.label.toLowerCase().includes(normalizedSidebarQuery) || t.id.includes(normalizedSidebarQuery))
    : OFFICE_TOOL_TABS;
  const showEditPdfInSidebar =
    !normalizedSidebarQuery || 'edit pdf editor annotate text'.includes(normalizedSidebarQuery);
  const activeToolLabel =
    activeTool === 'pdf-edit'
      ? 'Edit PDF'
      : [...PDF_TOOL_TABS, ...OFFICE_TOOL_TABS].find((t) => t.id === activeTool)?.label || 'PDF & Office Tools';

  const isEditPdfMode = activeTool === 'pdf-edit';

  return (
    <div
      className={`flex flex-col lg:flex-row lg:items-stretch ${
        isEditPdfMode ? 'gap-2.5' : 'gap-4'
      } lg:h-[calc(100vh-5.5rem)] lg:overflow-hidden`}
    >
      {/* Desktop Left Pro Studio Sidebar Navigation (auto-minimizes to slim icon rail on Edit PDF) */}
      <aside
        aria-label="PDF and Office tools"
        className={`hidden lg:flex shrink-0 lg:sticky lg:top-0 lg:h-full flex-col transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'lg:w-[54px]' : 'lg:w-[236px]'
        }`}
      >
        <div className="h-full rounded-xl bg-white dark:bg-[#14161c] border border-zinc-200 dark:border-zinc-800/90 flex flex-col overflow-hidden shadow-xs">
          {/* Sidebar Header */}
          <div
            className={`shrink-0 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center ${
              sidebarCollapsed ? 'justify-center py-2.5 px-1.5' : 'justify-between px-3 py-2.5 gap-2'
            }`}
          >
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 truncate">
                  PaperLink Studio
                </p>
                <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight truncate leading-tight">
                  PDF &amp; Office Tools
                </p>
              </div>
            )}
            <button
              type="button"
              data-compact-control="true"
              onClick={() => {
                setSidebarCollapsed((c) => !c);
                setRailTooltip(null);
              }}
              onMouseEnter={(e) =>
                showRailTooltip(e, sidebarCollapsed ? 'Expand PDF & Office tools' : 'Minimize sidebar')
              }
              onMouseLeave={hideRailTooltip}
              aria-label={sidebarCollapsed ? 'Expand PDF and Office tools' : 'Minimize tool sidebar'}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-all cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Search input (visible when expanded) */}
          {!sidebarCollapsed && (
            <div className="px-2.5 pt-2.5 pb-1.5 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={sidebarQuery}
                  onChange={(e) => setSidebarQuery(e.target.value)}
                  placeholder="Filter tools..."
                  aria-label="Search PDF and Office tools"
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg text-xs bg-zinc-50 dark:bg-[#0e1015] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-blue-500 dark:focus:border-blue-500 transition-colors"
                />
                {sidebarQuery && (
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => setSidebarQuery('')}
                    aria-label="Clear tool search"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Tool list */}
          <div
            onScroll={hideRailTooltip}
            className={`flex-1 min-h-0 overflow-y-auto no-scrollbar ${
              sidebarCollapsed ? 'p-1.5 space-y-1 flex flex-col items-center' : 'p-2 space-y-3'
            }`}
          >
            {showEditPdfInSidebar && (
              <button
                type="button"
                data-sidebar-tool="pdf-edit"
                data-compact-control="true"
                aria-label="Edit PDF"
                aria-current={activeTool === 'pdf-edit' ? 'page' : undefined}
                onMouseEnter={(e) => showRailTooltip(e, 'Edit PDF')}
                onMouseLeave={hideRailTooltip}
                onClick={() => {
                  resetFeedback();
                  onToolChange('pdf-edit');
                }}
                className={`shrink-0 flex items-center transition-all duration-150 cursor-pointer ${
                  sidebarCollapsed
                    ? 'w-9 h-9 justify-center rounded-lg hover:scale-105'
                    : 'w-full gap-2.5 px-2.5 py-2 rounded-lg text-xs text-left'
                } ${
                  activeTool === 'pdf-edit'
                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                    : 'font-medium text-zinc-700 dark:text-zinc-300 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                }`}
              >
                <Edit3 className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Edit PDF</span>}
              </button>
            )}

            {sidebarCollapsed && (
              <div className="w-6 h-px bg-zinc-200 dark:bg-zinc-800 my-1 shrink-0" aria-hidden="true" />
            )}

            {filteredPdfTabs.length > 0 && (
              <div className={sidebarCollapsed ? 'space-y-1 flex flex-col items-center w-full' : ''}>
                {!sidebarCollapsed && (
                  <p className="px-2.5 text-[11px] font-medium text-zinc-400 dark:text-zinc-500 mb-1">
                    PDF &amp; Word Core
                  </p>
                )}
                <div className={sidebarCollapsed ? 'space-y-1 flex flex-col items-center' : 'space-y-0.5'}>
                  {filteredPdfTabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTool === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        data-sidebar-tool={tab.id}
                        data-compact-control="true"
                        aria-label={tab.label}
                        aria-current={isActive ? 'page' : undefined}
                        onMouseEnter={(e) => showRailTooltip(e, tab.label)}
                        onMouseLeave={hideRailTooltip}
                        onClick={() => {
                          resetFeedback();
                          onToolChange(tab.id);
                        }}
                        className={`shrink-0 flex items-center transition-all duration-150 cursor-pointer ${
                          sidebarCollapsed
                            ? 'w-9 h-9 justify-center rounded-lg hover:scale-105'
                            : 'w-full gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-left'
                        } ${
                          isActive
                            ? 'bg-blue-600 text-white font-semibold shadow-xs'
                            : 'font-medium text-zinc-600 dark:text-zinc-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{tab.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {sidebarCollapsed && filteredOfficeTabs.length > 0 && (
              <div className="w-6 h-px bg-zinc-200 dark:bg-zinc-800 my-1 shrink-0" aria-hidden="true" />
            )}

            {filteredOfficeTabs.length > 0 && (
              <div className={sidebarCollapsed ? 'space-y-1 flex flex-col items-center w-full' : ''}>
                {!sidebarCollapsed && (
                  <p className="px-2.5 text-[11px] font-medium text-zinc-400 dark:text-zinc-500 mb-1">
                    Office Utilities
                  </p>
                )}
                <div className={sidebarCollapsed ? 'space-y-1 flex flex-col items-center' : 'space-y-0.5'}>
                  {filteredOfficeTabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTool === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        data-sidebar-tool={tab.id}
                        data-compact-control="true"
                        aria-label={tab.label}
                        aria-current={isActive ? 'page' : undefined}
                        onMouseEnter={(e) => showRailTooltip(e, tab.label)}
                        onMouseLeave={hideRailTooltip}
                        onClick={() => {
                          resetFeedback();
                          onToolChange(tab.id);
                        }}
                        className={`shrink-0 flex items-center transition-all duration-150 cursor-pointer ${
                          sidebarCollapsed
                            ? 'w-9 h-9 justify-center rounded-lg hover:scale-105'
                            : 'w-full gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-left'
                        } ${
                          isActive
                            ? 'bg-blue-600 text-white font-semibold shadow-xs'
                            : 'font-medium text-zinc-600 dark:text-zinc-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{tab.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!sidebarCollapsed &&
              !showEditPdfInSidebar &&
              filteredPdfTabs.length === 0 &&
              filteredOfficeTabs.length === 0 && (
                <p className="px-2 py-4 text-xs text-zinc-500 dark:text-zinc-400 text-center">
                  No tools match &ldquo;{sidebarQuery}&rdquo;.
                </p>
              )}
          </div>

          {!sidebarCollapsed && (
            <div className="shrink-0 px-3 py-2 border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Local &amp; private
              </span>
              <span className="tabular-nums">{PDF_TOOL_TABS.length + OFFICE_TOOL_TABS.length + 1} tools</span>
            </div>
          )}
        </div>

        {/* Fixed floating hover tooltip for minimized icon rail */}
        {sidebarCollapsed && railTooltip && (
          <div
            role="tooltip"
            style={{ top: railTooltip.top, left: railTooltip.left }}
            className="fixed -translate-y-1/2 z-[120] pointer-events-none px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium shadow-lg whitespace-nowrap flex items-center gap-1.5"
          >
            <span
              aria-hidden="true"
              className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-zinc-900 dark:bg-zinc-100"
            />
            <span className="relative">{railTooltip.label}</span>
          </div>
        )}
      </aside>

      {/* Mobile & Tablet Compact Switcher (< lg) — minimized to 1 slim bar on Edit PDF */}
      <div className="lg:hidden rounded-xl bg-white dark:bg-[#14161c] border border-zinc-200 dark:border-zinc-800/90 p-2.5 space-y-2 shrink-0 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {activeToolLabel}
            </span>
            <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              PDF &amp; Office
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isEditPdfMode && (
              <button
                type="button"
                data-compact-control="true"
                onClick={() => {
                  resetFeedback();
                  onToolChange('pdf-edit');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 whitespace-nowrap cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit PDF</span>
              </button>
            )}
            <button
              type="button"
              data-compact-control="true"
              onClick={() => setMobileToolsOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 whitespace-nowrap cursor-pointer"
            >
              <span>All Tools</span>
              {mobileToolsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {(mobileToolsOpen || !isEditPdfMode) && (
          <div
            data-tool-chip-rail="true"
            className={
              mobileToolsOpen
                ? 'grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 border-t border-zinc-200/80 dark:border-zinc-800/80 max-h-64 overflow-y-auto'
                : 'flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5'
            }
          >
            {[
              { id: 'pdf-edit' as PdfToolTab, label: 'Edit PDF', icon: Edit3 },
              ...PDF_TOOL_TABS,
              ...OFFICE_TOOL_TABS,
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTool === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-compact-control="true"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    resetFeedback();
                    onToolChange(tab.id);
                    setMobileToolsOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-zinc-600 dark:text-zinc-300 bg-zinc-100/80 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Scrollable Tool Stage */}
      <div
        data-tool-stage="true"
        className={`flex-1 min-w-0 lg:h-full ${
          isEditPdfMode ? 'lg:overflow-hidden flex flex-col' : 'lg:overflow-y-auto pr-0.5 space-y-4'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-2 px-0.5 ${
            isEditPdfMode ? 'shrink-0 pb-2' : ''
          }`}
        >
          <h1 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white tracking-tight truncate">
            {activeToolLabel}
          </h1>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Private · Runs locally</span>
          </span>
        </div>
        {/* Global Error / Progress Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="p-4 rounded-xl border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-200 text-xs flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isWorking && progress && (
          <RobotProgressBar
            percent={progress.percent}
            status={progress.status}
            subText="Running locally in your browser"
          />
        )}

      {/* TOOL 1: PDF TO WORD */}
      {activeTool === 'pdf-to-word' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                PDF to Word (.docx)
              </h2>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={p2wInputRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                resetFeedback();
                const check = await validateUploadedFile(f, ['pdf']);
                if (!check.ok) {
                  setErrorMsg(check.error || `"${f.name}" is not a valid PDF.`);
                  return;
                }
                setP2wFile(f);
                setP2wResult(null);
              }}
            />

            {p2wFile ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">{p2wFile.name}</span>
                  <span className="text-[11px] font-mono text-zinc-500 shrink-0 tabular-nums">{formatBytes(p2wFile.size)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => p2wInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-yellow-400 cursor-pointer shrink-0"
                >
                  Replace
                </button>
              </div>
            ) : (
              <div
                onClick={() => p2wInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={async (e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (!f) return;
                  resetFeedback();
                  const check = await validateUploadedFile(f, ['pdf']);
                  if (!check.ok) {
                    setErrorMsg(check.error || `"${f.name}" is not a valid PDF.`);
                    return;
                  }
                  setP2wFile(f);
                  setP2wResult(null);
                }}
                className="border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-blue-500 bg-zinc-50 dark:bg-zinc-950/60 rounded-xl py-9 px-5 text-center cursor-pointer transition-colors space-y-2.5"
              >
                <Upload className="w-7 h-7 text-blue-600 dark:text-blue-400 mx-auto" />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Drop a PDF here to convert
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Turns into an editable Microsoft Word (.docx) file
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  Choose PDF
                </span>
              </div>
            )}

            {p2wFile && (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      Mode
                    </span>
                    <FieldPreviewButton
                      visible={Boolean(dirtyFields['p2w-mode']) && Boolean(onPreviewDocument)}
                      loading={isPreviewingField}
                      onClick={() => void handlePreviewPdfToWord()}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setP2wMode('editable');
                        setP2wResult(null);
                        markDirty('p2w-mode');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        p2wMode === 'editable'
                          ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      <p className="text-xs font-bold">Editable Text</p>
                      <p className="text-[11px] opacity-80 mt-0.5">Headings &amp; paragraphs</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setP2wMode('layout');
                        setP2wResult(null);
                        markDirty('p2w-mode');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        p2wMode === 'layout'
                          ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      <p className="text-xs font-bold">Preserve Layout</p>
                      <p className="text-[11px] opacity-80 mt-0.5">Forms, tables &amp; scans</p>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRunPdfToWord}
                  disabled={!p2wFile || isWorking}
                  className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileType2 className="w-4 h-4" />}
                  <span>{isWorking ? 'Converting…' : 'Convert to Word'}</span>
                </button>
              </>
            )}
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col justify-between">
            {p2wResult ? (
              <div className="space-y-3.5">
                <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Word Document Ready</h3>
                </div>
                <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50 dark:bg-zinc-950 p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Output File</span>
                    <span className="font-mono text-zinc-900 dark:text-white truncate max-w-[200px]">
                      {p2wResult.fileName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Pages Processed</span>
                    <span className="font-mono text-zinc-900 dark:text-white tabular-nums">
                      {p2wResult.pageCount}
                    </span>
                  </div>
                  {p2wResult.mode === 'editable' && (
                    <div className="flex justify-between">
                      <span className="text-zinc-500 dark:text-zinc-400">Extracted Words</span>
                      <span className="font-mono text-zinc-900 dark:text-white tabular-nums">
                        {p2wResult.wordCount.toLocaleString()}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Generated Size</span>
                    <span className="font-mono text-amber-700 dark:text-yellow-400 tabular-nums">
                      {formatBytes(p2wResult.blob.size)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {onPreviewDocument && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewDocument({
                          title: p2wResult.fileName,
                          fileName: p2wResult.fileName,
                          blob: p2wResult.blob,
                          subtitle: 'Converted Word Document (.docx)',
                        })
                      }
                      className="py-3 px-4 rounded-xl border border-cyan-400/60 bg-cyan-50/70 dark:bg-cyan-950/30 hover:bg-cyan-400/20 text-cyan-700 dark:text-cyan-300 font-bold text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Preview</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(p2wResult.blob, p2wResult.fileName)}
                    className="flex-1 py-3 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download {p2wResult.fileName}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="my-auto text-center py-10 space-y-2">
                <FileType2 className="w-10 h-10 text-zinc-400 dark:text-zinc-700 mx-auto" />
                <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  No Conversion Output Yet
                </h3>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                  Upload a PDF on the left and run conversion to download a standard Microsoft Word (.docx) archive.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 2: WORD TO PDF */}
      {activeTool === 'word-to-pdf' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Word (.docx) to PDF
              </h2>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={w2pInputRef}
              type="file"
              accept=".docx"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                resetFeedback();
                const check = await validateUploadedFile(f, ['docx']);
                if (!check.ok) {
                  setErrorMsg(check.error || `"${f.name}" is not a valid Word (.docx) file.`);
                  return;
                }
                setW2pFile(f);
                setW2pResult(null);
              }}
            />

            {w2pFile ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                <div className="flex items-center gap-2 min-w-0">
                  <FileType2 className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">{w2pFile.name}</span>
                  <span className="text-[11px] font-mono text-zinc-500 shrink-0 tabular-nums">{formatBytes(w2pFile.size)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => w2pInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-yellow-400 cursor-pointer shrink-0"
                >
                  Replace
                </button>
              </div>
            ) : (
              <div
                onClick={() => w2pInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={async (e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (!f) return;
                  resetFeedback();
                  const check = await validateUploadedFile(f, ['docx']);
                  if (!check.ok) {
                    setErrorMsg(check.error || `"${f.name}" is not a valid Word (.docx) file.`);
                    return;
                  }
                  setW2pFile(f);
                  setW2pResult(null);
                }}
                className="border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-blue-500 bg-zinc-50 dark:bg-zinc-950/60 rounded-xl py-9 px-5 text-center cursor-pointer transition-colors space-y-2.5"
              >
                <Upload className="w-7 h-7 text-blue-600 dark:text-blue-400 mx-auto" />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Drop a Word (.docx) file here
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Converts cleanly to A4 or US Letter PDF
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  Choose Word File
                </span>
              </div>
            )}

            {w2pFile && (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      Page Size
                    </span>
                    <FieldPreviewButton
                      visible={Boolean(dirtyFields['w2p-paper']) && Boolean(onPreviewDocument)}
                      loading={isPreviewingField}
                      onClick={() => void handlePreviewWordToPdf()}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setW2pPaper('a4');
                        setW2pResult(null);
                        markDirty('w2p-paper');
                      }}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                        w2pPaper === 'a4'
                          ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      A4 (210 × 297 mm)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setW2pPaper('letter');
                        setW2pResult(null);
                        markDirty('w2p-paper');
                      }}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                        w2pPaper === 'letter'
                          ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      US Letter (8.5 × 11 in)
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRunWordToPdf}
                  disabled={!w2pFile || isWorking}
                  className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                  <span>{isWorking ? 'Converting…' : 'Convert to PDF'}</span>
                </button>
              </>
            )}
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col justify-between">
            {w2pResult ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-5 h-5" />
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white">PDF Created</h3>
                  </div>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {w2pResult.pageCount} pages · {formatBytes(w2pResult.blob.size)}
                  </span>
                </div>

                <div className="bg-zinc-50 dark:bg-white text-zinc-900 rounded-xl p-5 max-h-64 overflow-y-auto text-xs leading-relaxed border border-zinc-200 dark:border-zinc-300 prose prose-sm max-w-none">
                  <div
                    dangerouslySetInnerHTML={{
                      __html: DOMPurify.sanitize(w2pResult.previewHtml, {
                        USE_PROFILES: { html: true },
                      }),
                    }}
                  />
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {onPreviewDocument && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewDocument({
                          title: w2pResult.fileName,
                          fileName: w2pResult.fileName,
                          blob: w2pResult.blob,
                          subtitle: `${w2pResult.pageCount} pages · Word → PDF`,
                        })
                      }
                      className="py-3 px-3.5 rounded-xl border border-cyan-400/60 bg-cyan-50/70 dark:bg-cyan-950/30 hover:bg-cyan-400/20 text-cyan-700 dark:text-cyan-300 font-bold text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Preview PDF</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(w2pResult.blob, w2pResult.fileName)}
                    className="flex-1 py-3 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openGeneratedPdfInStudio(w2pResult.blob, w2pResult.fileName)}
                    className="flex-1 py-3 px-4 rounded-xl border border-yellow-500/40 bg-zinc-900 hover:bg-zinc-800 text-yellow-300 font-bold text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Add QR Cover in Studio</span>
                  </button>
                </div>
                {renderPdfHandoffStrip(w2pResult.blob, w2pResult.fileName)}
              </div>
            ) : (
              <div className="my-auto text-center py-10 space-y-2">
                <FileText className="w-10 h-10 text-zinc-400 dark:text-zinc-700 mx-auto" />
                <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  Ready for Word Conversion
                </h3>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                  Upload a .docx file to convert it into a paginated PDF—then either download or attach a QR Cover Page directly.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 3: PDF MERGE */}
      {activeTool === 'pdf-merge' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Merge PDFs</h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Reorder files &amp; set optional ranges (e.g. 1-3, 5)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <FieldPreviewButton
                  visible={Boolean(dirtyFields['merge-sources']) && Boolean(onPreviewDocument)}
                  loading={isPreviewingField}
                  onClick={() => void handlePreviewMerge()}
                />
                {mergeSources.length > 0 && (
                  <button
                    type="button"
                    onClick={() => mergeInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Add PDFs</span>
                  </button>
                )}
              </div>
              <input
                ref={mergeInputRef}
                type="file"
                accept=".pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    handleAddMergeFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
            </div>

            {mergeSources.length === 0 && (
              <ToolEmptyHint
                steps={[
                  'Add two or more PDF files (up to 50 MB each).',
                  'Drag or reorder files and optionally pick page ranges (e.g. 1-3, 5).',
                  'Click Merge PDFs to preview or download the combined document.',
                ]}
              />
            )}

            {mergeSources.length === 0 ? (
              <div
                onClick={() => mergeInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files?.length) handleAddMergeFiles(e.dataTransfer.files);
                }}
                className="border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-blue-500 bg-zinc-50 dark:bg-zinc-950/60 rounded-xl py-9 px-6 text-center cursor-pointer transition-colors space-y-2.5"
              >
                <Layers className="w-7 h-7 text-blue-600 dark:text-blue-400 mx-auto" />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Drop 2 or more PDF files to combine
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Reorder pages or set optional page ranges after adding
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  <Plus className="w-3.5 h-3.5" />
                  Choose PDFs
                </span>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50 dark:bg-zinc-950/60">
                {mergeSources.map((src, idx) => (
                  <div
                    key={src.id}
                    className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded bg-zinc-200 dark:bg-zinc-800 text-amber-700 dark:text-yellow-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">{src.name}</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {src.pageCount}p · {formatBytes(src.size)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="text"
                        value={src.pageRange || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMergeSources((prev) =>
                            prev.map((item) => (item.id === src.id ? { ...item, pageRange: val } : item))
                          );
                          setMergeResult(null);
                          markDirty('merge-sources');
                        }}
                        placeholder={`Pages (1-${src.pageCount})`}
                        aria-label={`Page range for ${src.name}`}
                        className="w-24 px-2 py-1 text-xs font-mono rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white focus:border-yellow-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => moveMergeItem(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMergeItem(idx, 1)}
                        disabled={idx === mergeSources.length - 1}
                        className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMergeSources((prev) => prev.filter((item) => item.id !== src.id));
                          setMergeResult(null);
                          markDirty('merge-sources');
                        }}
                        className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-red-500 dark:hover:text-red-400 cursor-pointer"
                        title="Remove file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col justify-between space-y-3.5">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Merge Output</h3>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    Output File Name
                  </label>
                  <FieldPreviewButton
                    visible={Boolean(dirtyFields['merge-output-name']) && Boolean(onPreviewDocument)}
                    loading={isPreviewingField}
                    onClick={() => void handlePreviewMerge()}
                  />
                </div>
                <input
                  type="text"
                  value={mergeOutputName}
                  onChange={(e) => {
                    setMergeOutputName(e.target.value);
                    setMergeResult(null);
                    markDirty('merge-output-name');
                  }}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white focus:border-yellow-400 focus:outline-none"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Queued PDFs</span>
                  <span className="font-mono text-zinc-900 dark:text-white tabular-nums">{mergeSources.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Source Pages Total</span>
                  <span className="font-mono text-zinc-900 dark:text-white tabular-nums">
                    {mergeSources.reduce((acc, s) => acc + s.pageCount, 0)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleRunMerge}
                disabled={mergeSources.length < 2 || isWorking}
                className="w-full py-3 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                <span>{isWorking ? 'Merging PDFs...' : 'Combine into Single PDF'}</span>
              </button>

              {mergeResult && (
                <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Merged ({mergeResult.totalPages} pages)
                    </span>
                    <span className="font-mono text-zinc-700 dark:text-zinc-300 tabular-nums">
                      {formatBytes(mergeResult.blob.size)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        mergePopupNotifyRef.current = false;
                        setMergeRearrangeOpen(true);
                      }}
                      className="py-2 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-yellow-400 text-zinc-900 dark:text-white font-semibold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Rearrange Pages</span>
                    </button>
                    {onPreviewDocument && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewDocument({
                            title: mergeResult.fileName,
                            fileName: mergeResult.fileName,
                            blob: mergeResult.blob,
                            subtitle: `${mergeResult.totalPages} merged pages`,
                          })
                        }
                        className="py-2 px-3 rounded-lg border border-cyan-400/60 bg-cyan-50/70 dark:bg-cyan-950/30 hover:bg-cyan-400/20 text-cyan-700 dark:text-cyan-300 font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => triggerBlobDownload(mergeResult.blob, mergeResult.fileName)}
                      className="flex-1 py-2 px-3 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {mergeResult.fileName}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openGeneratedPdfInStudio(mergeResult.blob, mergeResult.fileName)}
                    className="w-full py-2 px-3 rounded-lg border border-yellow-500/40 bg-zinc-900 hover:bg-zinc-800 text-yellow-300 font-semibold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Attach QR Cover in Studio</span>
                  </button>
                  {renderPdfHandoffStrip(mergeResult.blob, mergeResult.fileName)}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TOOL 4: PDF COMPRESS */}
      {activeTool === 'pdf-compress' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Compress PDF</h2>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={compressInputRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void handleSelectCompressFile(f);
              }}
            />

            {!compressFile && (
              <ToolEmptyHint
                steps={[
                  'Select or drop a PDF file to inspect its real size estimate.',
                  'Choose Light, Balanced, or Max compression quality.',
                  'Download your smaller PDF — already-optimized files are flagged automatically.',
                ]}
              />
            )}

            {compressFile ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                <div className="flex items-center gap-2 min-w-0">
                  <Minimize2 className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">{compressFile.name}</span>
                  <span className="text-[11px] font-mono text-zinc-500 shrink-0 tabular-nums">{formatBytes(compressFile.size)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => compressInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-yellow-400 cursor-pointer shrink-0"
                >
                  Replace
                </button>
              </div>
            ) : (
              <div
                onClick={() => compressInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleSelectCompressFile(f);
                }}
                className="border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-blue-500 bg-zinc-50 dark:bg-zinc-950/60 rounded-xl py-9 px-5 text-center cursor-pointer transition-colors space-y-2.5"
              >
                <Upload className="w-7 h-7 text-blue-600 dark:text-blue-400 mx-auto" />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Drop a PDF here to shrink its size
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Live size estimate before compressing
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  Choose PDF
                </span>
              </div>
            )}

            {compressFile && (
            <>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Compression Preset
                </span>
                <FieldPreviewButton
                  visible={Boolean(dirtyFields['compress-level']) && Boolean(onPreviewDocument)}
                  loading={isPreviewingField}
                  onClick={() => void handlePreviewCompress()}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'lossless' as CompressionLevel, pct: 100, title: 'Lossless', desc: 'Crisp vector text' },
                  { id: 'balanced' as CompressionLevel, pct: 70, title: 'Balanced', desc: '144 DPI share' },
                  { id: 'maximum' as CompressionLevel, pct: 35, title: 'Compact', desc: '100 DPI min' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setCompressLevel(opt.id);
                      setCompressQualityPct(opt.pct);
                      setCompressResult(null);
                      markDirty('compress-level');
                    }}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      compressLevel === opt.id
                        ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.title}</p>
                    <p className="text-[11px] opacity-80 mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>

              <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Quality &amp; DPI
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-amber-700 dark:text-yellow-400 tabular-nums">
                      {compressQualityPct >= 96 ? '100% (Lossless)' : `${compressQualityPct}% Quality`}
                    </span>
                    <FieldPreviewButton
                      visible={Boolean(dirtyFields['compress-quality']) && Boolean(onPreviewDocument)}
                      loading={isPreviewingField}
                      onClick={() => void handlePreviewCompress()}
                    />
                  </div>
                </div>

                <input
                  type="range"
                  min={15}
                  max={100}
                  step={1}
                  value={compressQualityPct}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setCompressQualityPct(val);
                    setCompressLevel(val >= 96 ? 'lossless' : val >= 55 ? 'balanced' : 'maximum');
                    setCompressResult(null);
                    markDirty('compress-quality');
                  }}
                  aria-label="PDF compression strength slider"
                  className="w-full accent-yellow-400 cursor-pointer"
                />

                {compressFile && (() => {
                  const est =
                    compressTrialEst ||
                    estimateCompressedPdfSize(
                      compressFile.size,
                      compressQualityPct,
                      compressLevel
                    );
                  const cappedEstBytes = Math.min(compressFile.size, est.estimatedBytes);
                  const isAlreadyOptimized = est.alreadyOptimized || est.reductionPct < 3;
                  const remainingPct = isAlreadyOptimized
                    ? 100
                    : Math.max(5, Math.min(100, 100 - est.reductionPct));
                  return (
                    <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-zinc-500 dark:text-zinc-400">
                          {compressTrialLoading
                            ? 'Sampling page 1…'
                            : est.fromTrial
                            ? 'Est. Output (page 1 trial)'
                            : 'Est. Output'}
                        </span>
                        <span className="font-mono font-bold text-zinc-900 dark:text-white tabular-nums text-right">
                          {isAlreadyOptimized ? (
                            <>
                              {formatBytes(compressFile.size)}{' '}
                              <span className="text-amber-600 dark:text-amber-400 font-sans font-semibold">
                                · Already optimized
                              </span>
                            </>
                          ) : (
                            <>
                              {formatBytes(compressFile.size)} → ~{formatBytes(cappedEstBytes)}{' '}
                              <span className="text-emerald-600 dark:text-emerald-400">
                                (-{est.reductionPct}%)
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${
                            isAlreadyOptimized
                              ? 'bg-amber-400 dark:bg-amber-500'
                              : 'bg-emerald-500 dark:bg-yellow-400'
                          }`}
                          style={{ width: `${remainingPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            <button
              type="button"
              onClick={handleRunCompress}
              disabled={!compressFile || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Minimize2 className="w-4 h-4" />}
              <span>{isWorking ? 'Compressing…' : 'Compress PDF'}</span>
            </button>
            </>
            )}
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col justify-between">
            {compressResult ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-5 h-5" />
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Before &amp; After Preview</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCompressResult(null);
                      setCompressAfterThumb(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 hover:text-amber-600 dark:hover:text-yellow-400 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Try different level</span>
                  </button>
                </div>

                {compressResult.keptOriginalBecauseSmaller && (
                  <p className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs leading-relaxed">
                    This PDF is already tightly packed—original bytes were preserved cleanly.
                  </p>
                )}

                {/* Visual Before vs After Page 1 Thumbnail & Size Comparison */}
                {(compressBeforeThumb || compressAfterThumb) && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-center space-y-1.5">
                      <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        Before · {formatBytes(compressResult.originalSize)}
                      </p>
                      <div className="aspect-[3/4] rounded-lg bg-white border border-zinc-200 dark:border-zinc-800 overflow-hidden flex items-center justify-center">
                        {compressBeforeThumb ? (
                          <img src={compressBeforeThumb} alt="Original Page 1" className="max-w-full max-h-full object-contain" />
                        ) : (
                          <span className="text-[11px] text-zinc-400">Original</span>
                        )}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20 text-center space-y-1.5">
                      <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        After · {formatBytes(compressResult.compressedSize)}
                      </p>
                      <div className="aspect-[3/4] rounded-lg bg-white border border-emerald-200 dark:border-emerald-500/30 overflow-hidden flex items-center justify-center">
                        {compressAfterThumb ? (
                          <img src={compressAfterThumb} alt="Compressed Page 1" className="max-w-full max-h-full object-contain" />
                        ) : (
                          <span className="text-[11px] text-zinc-400">Compressed</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50 dark:bg-zinc-950 p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Original Size</span>
                    <span className="font-mono text-zinc-800 dark:text-zinc-200 tabular-nums">
                      {formatBytes(compressResult.originalSize)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Compressed Size</span>
                    <span className="font-mono font-bold text-amber-700 dark:text-yellow-400 tabular-nums">
                      {formatBytes(compressResult.compressedSize)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400">Space Saved</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {compressResult.originalSize > 0
                        ? `${Math.max(
                            0,
                            Math.round(
                              ((compressResult.originalSize - compressResult.compressedSize) /
                                compressResult.originalSize) *
                                100
                            )
                          )}% smaller`
                        : '0%'}
                    </span>
                  </div>
                </div>
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    {onPreviewDocument && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewDocument({
                            title: compressResult.fileName,
                            fileName: compressResult.fileName,
                            blob: compressResult.blob,
                            subtitle: `${formatBytes(compressResult.compressedSize)} compressed`,
                          })
                        }
                        className="py-3 px-3.5 rounded-xl border border-cyan-400/60 bg-cyan-50/70 dark:bg-cyan-950/30 hover:bg-cyan-400/20 text-cyan-700 dark:text-cyan-300 font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Inspect All Pages</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => triggerBlobDownload(compressResult.blob, compressResult.fileName)}
                      className="flex-1 py-3 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openGeneratedPdfInStudio(compressResult.blob, compressResult.fileName)}
                    className="w-full py-2.5 px-4 rounded-xl border border-yellow-500/40 bg-zinc-900 hover:bg-zinc-800 text-yellow-300 font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Add QR Cover in Studio</span>
                  </button>
                  {renderPdfHandoffStrip(compressResult.blob, compressResult.fileName, 'pdf-compress')}
                </div>
              </div>
            ) : (
              <div className="my-auto text-center py-6 space-y-3">
                {compressBeforeThumb ? (
                  <>
                    <p className="text-xs font-bold text-zinc-900 dark:text-white">
                      Source Preview (Page 1 · {formatBytes(compressFile?.size || 0)})
                    </p>
                    <div className="max-w-[200px] mx-auto aspect-[3/4] rounded-xl bg-white border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs flex items-center justify-center">
                      <img src={compressBeforeThumb} alt="Source preview" className="max-w-full max-h-full object-contain" />
                    </div>
                    <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                      Click Compress PDF to compare Before vs After quality and file size before downloading.
                    </p>
                  </>
                ) : (
                  <>
                    <Minimize2 className="w-10 h-10 text-zinc-400 dark:text-zinc-700 mx-auto" />
                    <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                      Ready for Optimization
                    </h3>
                    <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                      Select any PDF to compare Before vs After size &amp; visual quality before downloading.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 5: PDF SPLIT & EXTRACT */}
      {activeTool === 'pdf-split' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Split PDF &amp; Extract</h2>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={splitInputRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void handleSelectSplitFile(f);
              }}
            />

            {!splitFile && (
              <ToolEmptyHint
                steps={[
                  'Upload a multi-page PDF document from your device.',
                  'Pick specific page ranges (e.g. 1-2, 4) or split every page.',
                  'Export extracted PDFs or download all pages in one click.',
                ]}
              />
            )}

            {splitFile ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                <div className="flex items-center gap-2 min-w-0">
                  <Scissors className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">{splitFile.name}</span>
                  <span className="text-[11px] font-mono text-zinc-500 shrink-0 tabular-nums">
                    {splitPageCount}p · {formatBytes(splitFile.size)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => splitInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-yellow-400 cursor-pointer shrink-0"
                >
                  Replace
                </button>
              </div>
            ) : (
              <div
                onClick={() => splitInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleSelectSplitFile(f);
                }}
                className="border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-blue-500 bg-zinc-50 dark:bg-zinc-950/60 rounded-xl py-9 px-5 text-center cursor-pointer transition-colors space-y-2.5"
              >
                <Scissors className="w-7 h-7 text-blue-600 dark:text-blue-400 mx-auto" />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Drop a multi-page PDF to split
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Extract custom ranges or split into equal parts
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  Choose PDF
                </span>
              </div>
            )}

            {splitFile && (
            <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Split Mode
                </span>
                <FieldPreviewButton
                  visible={Boolean(dirtyFields['split-mode']) && Boolean(onPreviewDocument)}
                  loading={isPreviewingField}
                  onClick={() => void handlePreviewSplit()}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSplitMode('extract-range');
                    setSplitExpr(splitPageCount > 1 ? `1-${Math.min(3, splitPageCount)}` : '1');
                    setSplitResult(null);
                    markDirty('split-mode');
                  }}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    splitMode === 'extract-range'
                      ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <p className="text-xs font-bold">Custom Pages</p>
                  <p className="text-[11px] opacity-80 mt-0.5">e.g. 1-3, 6</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSplitMode('fixed-chunks');
                    setSplitExpr('2');
                    setSplitResult(null);
                    markDirty('split-mode');
                  }}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    splitMode === 'fixed-chunks'
                      ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <p className="text-xs font-bold">Every N Pages</p>
                  <p className="text-[11px] opacity-80 mt-0.5">Multiple PDF parts</p>
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {splitMode === 'extract-range'
                    ? `Page Range (1–${splitPageCount || '?'})`
                    : 'Pages Per Part'}
                </label>
                <div className="flex items-center gap-2">
                  {splitFile && splitMode === 'extract-range' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSplitExpr(splitPageCount > 1 ? `1-${splitPageCount}` : '1');
                        setSplitResult(null);
                        markDirty('split-expr');
                      }}
                      className="text-[11px] font-semibold text-amber-700 dark:text-yellow-400 hover:underline cursor-pointer"
                    >
                      Select all
                    </button>
                  )}
                  <FieldPreviewButton
                    visible={Boolean(dirtyFields['split-expr']) && Boolean(onPreviewDocument)}
                    loading={isPreviewingField}
                    onClick={() => void handlePreviewSplit()}
                  />
                </div>
              </div>
              <input
                type={splitMode === 'fixed-chunks' ? 'number' : 'text'}
                min={1}
                value={splitExpr}
                onChange={(e) => {
                  setSplitExpr(e.target.value);
                  setSplitResult(null);
                  markDirty('split-expr');
                }}
                placeholder={splitMode === 'extract-range' ? '1-3, 5' : '2'}
                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white focus:border-yellow-400 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleRunSplit}
              disabled={!splitFile || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-black font-bold text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scissors className="w-4 h-4" />}
              <span>{splitMode === 'extract-range' ? 'Extract Pages' : 'Split PDF'}</span>
            </button>
            </>
            )}
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            {splitResult ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-5 h-5" />
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                      Generated {splitResult.files.length} PDF {splitResult.files.length === 1 ? 'File' : 'Files'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSplitResult(null)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 hover:text-amber-600 dark:hover:text-yellow-400 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Change selection</span>
                  </button>
                </div>

                {splitFile && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 tabular-nums">
                    Before: <span className="font-semibold text-zinc-900 dark:text-white">{splitPageCount} pages</span> ({formatBytes(splitFile.size)}) → Output: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{splitResult.files.length} PDF part(s)</span>
                  </p>
                )}

                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50 dark:bg-zinc-950 max-h-80 overflow-y-auto">
                  {splitResult.files.map((item) => (
                    <div key={item.fileName} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">{item.fileName}</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {item.label} · {item.pageCount} pages · {formatBytes(item.blob.size)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onPreviewDocument && (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewDocument({
                                title: item.fileName,
                                fileName: item.fileName,
                                blob: item.blob,
                                subtitle: `${item.label} · ${item.pageCount} page(s)`,
                              })
                            }
                            className="px-2.5 py-2 rounded-lg border border-cyan-400/50 bg-cyan-50/70 dark:bg-cyan-950/30 hover:bg-cyan-400/20 text-cyan-700 dark:text-cyan-300 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                            title="Preview PDF part before downloading"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => triggerBlobDownload(item.blob, item.fileName)}
                          className="p-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black cursor-pointer"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openGeneratedPdfInStudio(item.blob, item.fileName)}
                          className="px-2.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-yellow-300 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Cover</span>
                        </button>
                      </div>
                      <div className="w-full pt-1.5">
                        {renderPdfHandoffStrip(item.blob, item.fileName, 'pdf-split')}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : splitPageThumbs.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-900 dark:text-white">
                    {splitMode === 'extract-range'
                      ? 'Click pages to include or exclude'
                      : `Previewing source pages (${splitPageCount} total)`}
                  </span>
                  <span className="font-mono text-amber-700 dark:text-yellow-400 font-semibold tabular-nums">
                    {getSplitSelectedPageSet().size} selected
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-80 overflow-y-auto pr-1">
                  {splitPageThumbs.map((thumbUrl, i) => {
                    const pageNum = i + 1;
                    const selectedSet = getSplitSelectedPageSet();
                    const isSelected = selectedSet.has(pageNum);
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => handleToggleSplitPageThumb(pageNum)}
                        disabled={splitMode !== 'extract-range'}
                        className={`p-1.5 rounded-xl border text-left transition-all ${
                          splitMode === 'extract-range' ? 'cursor-pointer' : 'cursor-default'
                        } ${
                          isSelected
                            ? 'border-yellow-400 bg-yellow-400/15 ring-1 ring-yellow-400/50'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 opacity-55 hover:opacity-90'
                        }`}
                      >
                        <div className="aspect-[3/4] rounded-md bg-white overflow-hidden border border-zinc-200 dark:border-zinc-800 flex items-center justify-center">
                          <img src={thumbUrl} alt={`Page ${pageNum}`} className="max-w-full max-h-full object-contain" />
                        </div>
                        <p className="mt-1 text-[11px] font-mono font-bold text-center text-zinc-700 dark:text-zinc-300 tabular-nums">
                          Page {pageNum} {isSelected ? '✓' : ''}
                        </p>
                      </button>
                    );
                  })}
                </div>
                {splitPageCount > splitPageThumbs.length && (
                  <p className="text-[11px] text-zinc-500 text-center">
                    Showing first {splitPageThumbs.length} of {splitPageCount} page thumbnails — enter any page number up to {splitPageCount} in the range box.
                  </p>
                )}
              </div>
            ) : (
              <div className="my-auto text-center py-12 space-y-2">
                <Scissors className="w-10 h-10 text-zinc-400 dark:text-zinc-700 mx-auto" />
                <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Visual Page Picker Ready</h3>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                  Select a PDF on the left to preview page thumbnails, verify what gets kept, and inspect each split PDF before downloading.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 6: IMAGE TO PDF */}
      {activeTool === 'image-to-pdf' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Images to PDF</h2>
              <div className="flex items-center gap-2 shrink-0">
                <FieldPreviewButton
                  visible={Boolean(dirtyFields['img-order']) && Boolean(onPreviewDocument)}
                  loading={isPreviewingField}
                  onClick={() => void handlePreviewImagesToPdf()}
                />
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Images</span>
                </button>
              </div>
              <input
                ref={imgInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) handleAddImageFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>

            {imageFiles.length === 0 ? (
              <div
                onClick={() => imgInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files?.length) handleAddImageFiles(e.dataTransfer.files);
                }}
                className="border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-yellow-500/70 bg-zinc-50 dark:bg-zinc-950/60 rounded-xl p-5 text-center cursor-pointer transition-colors"
              >
                <ImageIcon className="w-6 h-6 text-amber-600 dark:text-yellow-400 mx-auto mb-1.5" />
                <p className="text-xs font-bold text-zinc-900 dark:text-white">Select or drop JPG, PNG, or WebP scans</p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50 dark:bg-zinc-950 max-h-60 overflow-y-auto">
                {imageFiles.map((file, idx) => (
                  <div key={`${file.name}-${idx}`} className="p-2 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded bg-zinc-200 dark:bg-zinc-800 text-amber-700 dark:text-yellow-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-zinc-900 dark:text-white truncate">{file.name}</span>
                      <span className="text-zinc-500 shrink-0 tabular-nums">{formatBytes(file.size)}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveImageItem(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImageItem(idx, 1)}
                        disabled={idx === imageFiles.length - 1}
                        className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setImageFiles((prev) => prev.filter((_, i) => i !== idx));
                          setImgResult(null);
                          markDirty('img-order');
                        }}
                        className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Page Layout
                </span>
                <FieldPreviewButton
                  visible={Boolean(dirtyFields['img-paper']) && Boolean(onPreviewDocument)}
                  loading={isPreviewingField}
                  onClick={() => void handlePreviewImagesToPdf()}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'a4', label: 'A4 Fit' },
                  { id: 'letter', label: 'US Letter' },
                  { id: 'fit', label: 'Original Size' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setImgPaper(opt.id);
                      setImgResult(null);
                      markDirty('img-paper');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      imgPaper === opt.id
                        ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleRunImagesToPdf}
              disabled={imageFiles.length === 0 || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-black font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
              <span>Build PDF ({imageFiles.length})</span>
            </button>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col justify-center">
            {imgResult ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Scan PDF Ready</h3>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                  {imgResult.pageCount} pages · {formatBytes(imgResult.blob.size)}
                </p>
                <div className="flex gap-2">
                  {onPreviewDocument && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewDocument({
                          title: imgResult.fileName,
                          fileName: imgResult.fileName,
                          blob: imgResult.blob,
                          subtitle: `${imgResult.pageCount} pages`,
                        })
                      }
                      className="py-3 px-3.5 rounded-xl border border-cyan-400/60 bg-cyan-50/70 dark:bg-cyan-950/30 hover:bg-cyan-400/20 text-cyan-700 dark:text-cyan-300 font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Preview</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(imgResult.blob, imgResult.fileName)}
                    className="flex-1 py-3 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download {imgResult.fileName}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => openGeneratedPdfInStudio(imgResult.blob, imgResult.fileName)}
                  className="w-full py-2.5 px-4 rounded-xl border border-yellow-500/40 bg-zinc-900 hover:bg-zinc-800 text-yellow-300 font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Attach QR Cover in Studio</span>
                </button>
                {renderPdfHandoffStrip(imgResult.blob, imgResult.fileName)}
              </div>
            ) : (
              <div className="text-center py-10 space-y-2">
                <ImageIcon className="w-10 h-10 text-zinc-400 dark:text-zinc-700 mx-auto" />
                <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                  Combine receipts, IDs, or whiteboard photos into one structured PDF ready for Drive sync.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 7: ROTATE, DELETE & REORDER PAGES */}
      {activeTool === 'pdf-organize' && (
        <div className="bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Rotate, Reorder &amp; Delete Pages</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={orgInputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSelectOrganizeFile(f);
                }}
              />
              {orgThumbs.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleOrgUndo}
                    disabled={orgUndoStack.length === 0 || isWorking}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:border-yellow-400 disabled:opacity-40 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo{orgUndoStack.length > 0 ? ` (${orgUndoStack.length})` : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOrgResetAll}
                    disabled={orgUndoStack.length === 0 || isWorking}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:border-yellow-400 disabled:opacity-40 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => orgInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 text-yellow-300 border border-zinc-700 text-xs font-bold cursor-pointer"
              >
                {orgFile ? 'Replace PDF' : 'Select PDF'}
              </button>
              {orgThumbs.length > 0 && (
                <button
                  type="button"
                  onClick={handleRunTransform}
                  disabled={isWorking || orgThumbs.every((t) => t.deleted)}
                  className="px-3.5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-black text-xs font-bold cursor-pointer"
                >
                  Save PDF
                </button>
              )}
            </div>
          </div>

          {orgThumbs.length === 0 ? (
            <div
              onClick={() => orgInputRef.current?.click()}
              className="border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-yellow-500/70 bg-zinc-50 dark:bg-zinc-950/60 rounded-xl p-6 text-center cursor-pointer transition-colors"
            >
              <RotateCw className="w-6 h-6 text-amber-600 dark:text-yellow-400 mx-auto mb-1.5" />
              <p className="text-xs font-bold text-zinc-900 dark:text-white">Select a PDF to inspect pages</p>
            </div>
          ) : (
            <>
              {(() => {
                const keptPages = orgThumbs.filter((t) => !t.deleted).length;
                const deletedPages = orgThumbs.length - keptPages;
                const rotatedPages = orgThumbs.filter((t) => !t.deleted && t.rotationDelta !== 0).length;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
                    <span className="text-zinc-700 dark:text-zinc-300 font-medium tabular-nums">
                      <strong className="text-zinc-950 dark:text-white">{keptPages}/{orgThumbs.length} kept</strong>
                      {rotatedPages > 0 ? ` · ${rotatedPages} rotated` : ''}
                      {deletedPages > 0 ? ` · ${deletedPages} removed` : ''}
                    </span>
                    <FieldPreviewButton
                      visible={Boolean(dirtyFields['org-pages']) && Boolean(onPreviewDocument)}
                      loading={isPreviewingField}
                      onClick={() => void handlePreviewTransform()}
                    />
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {orgThumbs.map((page, idx) => {
                  const newPosition = orgThumbs.slice(0, idx + 1).filter((t) => !t.deleted).length;
                  return (
                    <div
                      key={page.pageNumber}
                      className={`p-2 rounded-xl border transition-all flex flex-col gap-1.5 ${
                        page.deleted
                          ? 'opacity-45 border-red-400/50 bg-red-50/40 dark:bg-red-950/20'
                          : page.rotationDelta !== 0
                          ? 'border-amber-400/60 bg-amber-50/30 dark:bg-zinc-950'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950'
                      }`}
                    >
                      <div className="aspect-[3/4] bg-white rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 flex items-center justify-center relative">
                        <img
                          src={page.thumbnailUrl}
                          alt={`Page ${page.pageNumber}`}
                          style={{ transform: `rotate(${page.rotationDelta}deg)` }}
                          className="max-w-full max-h-full object-contain transition-transform"
                        />
                        {page.deleted && (
                          <span className="absolute inset-0 bg-red-950/45 flex items-center justify-center text-[11px] font-bold text-white uppercase tracking-wider">
                            Removed
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
                        <span>
                          {page.deleted ? `Orig P${page.pageNumber}` : `New P${newPosition} (Orig ${page.pageNumber})`}
                        </span>
                        {page.rotationDelta !== 0 && (
                          <span className="text-amber-600 dark:text-yellow-400 font-bold">{page.rotationDelta}°</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            commitOrgChange((prev) =>
                              prev.map((t, i) =>
                                i === idx ? { ...t, rotationDelta: (t.rotationDelta + 90) % 360 } : t
                              )
                            )
                          }
                          title="Rotate 90° clockwise"
                          className="p-1.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-yellow-400 cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (idx === 0) return;
                            commitOrgChange((prev) => {
                              const next = [...prev];
                              const [m] = next.splice(idx, 1);
                              next.splice(idx - 1, 0, m);
                              return next;
                            });
                          }}
                          disabled={idx === 0}
                          title="Move earlier"
                          className="p-1.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (idx === orgThumbs.length - 1) return;
                            commitOrgChange((prev) => {
                              const next = [...prev];
                              const [m] = next.splice(idx, 1);
                              next.splice(idx + 1, 0, m);
                              return next;
                            });
                          }}
                          disabled={idx === orgThumbs.length - 1}
                          title="Move later"
                          className="p-1.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            commitOrgChange((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, deleted: !t.deleted } : t))
                            )
                          }
                          title={page.deleted ? 'Restore page' : 'Delete page'}
                          className={`p-1.5 rounded border cursor-pointer ${
                            page.deleted
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-500'
                              : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:text-red-500'
                          }`}
                        >
                          {page.deleted ? <RotateCcw className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {orgResult && (
            <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 block">
                    Before → After Summary
                  </span>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 mt-0.5 tabular-nums">
                    Before: {orgThumbs.length} pages ({orgFile ? formatBytes(orgFile.size) : '—'}) → Output: <strong>{orgResult.pageCount} pages</strong> ({formatBytes(orgResult.blob.size)})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onPreviewDocument && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewDocument({
                          title: orgResult.fileName,
                          fileName: orgResult.fileName,
                          blob: orgResult.blob,
                          subtitle: `${orgResult.pageCount} organized pages`,
                        })
                      }
                      className="px-3 py-2 rounded-lg border border-cyan-400/60 bg-cyan-50/70 dark:bg-cyan-950/30 hover:bg-cyan-400/20 text-cyan-700 dark:text-cyan-300 font-bold text-xs cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview Result</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(orgResult.blob, orgResult.fileName)}
                    className="px-4 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openGeneratedPdfInStudio(orgResult.blob, orgResult.fileName)}
                    className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-yellow-300 font-bold text-xs cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Open in Cover Studio</span>
                  </button>
                </div>
              </div>
              {renderPdfHandoffStrip(orgResult.blob, orgResult.fileName, 'pdf-organize')}
            </div>
          )}
        </div>
      )}

      {/* TOOL 8: SIGN & STAMP PDF */}
      {activeTool === 'pdf-sign' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Sign &amp; Stamp PDF</h2>
              <input
                ref={signInputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSelectSignFile(f);
                }}
              />
              <button
                type="button"
                onClick={() => signInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs cursor-pointer shrink-0"
              >
                {signFile ? 'Replace PDF' : 'Select PDF'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Tool Mode
                </span>
                <FieldPreviewButton
                  visible={Boolean(dirtyFields['sign-mode']) && Boolean(onPreviewDocument)}
                  loading={isPreviewingField}
                  onClick={() => void handlePreviewSignPdf()}
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setSignToolMode('signature');
                    setSignResult(null);
                    markDirty('sign-mode');
                  }}
                  className={`py-1.5 px-3 rounded-lg font-bold cursor-pointer transition-colors ${
                    signToolMode === 'signature'
                      ? 'bg-yellow-400 text-black'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  Signature / PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSignToolMode('rubber-stamp');
                    setSignResult(null);
                    markDirty('sign-mode');
                  }}
                  className={`py-1.5 px-3 rounded-lg font-bold cursor-pointer transition-colors ${
                    signToolMode === 'rubber-stamp'
                      ? 'bg-yellow-400 text-black'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  Rubber Stamp
                </button>
              </div>
            </div>

            {signToolMode === 'signature' ? (
              <>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">Signature</span>
                <div className="flex flex-wrap items-center gap-2">
                  {['#0f172a', '#1d4ed8', '#991b1b'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setSigColor(c);
                        setSignResult(null);
                        markDirty('sign-signature');
                      }}
                      className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${sigColor === c ? 'ring-2 ring-yellow-400' : 'border-zinc-400'}`}
                      style={{ backgroundColor: c }}
                      aria-label={`Ink color ${c}`}
                    />
                  ))}
                  {savedSignatureUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUploadedStampUrl(savedSignatureUrl);
                        setSignResult(null);
                        markDirty('sign-signature');
                      }}
                      className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Use Profile
                    </button>
                  ) : onOpenProfile ? (
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Profile Sig
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => stampImgInputRef.current?.click()}
                    className="text-xs font-semibold text-amber-700 dark:text-yellow-400 hover:underline cursor-pointer"
                  >
                    Upload PNG
                  </button>
                  <input
                    ref={stampImgInputRef}
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={async (e) => {
                      const imgFile = e.target.files?.[0];
                      e.target.value = '';
                      if (!imgFile) return;
                      const check = await validateUploadedFile(imgFile, ['image']);
                      if (!check.ok) {
                        setErrorMsg(check.error || `"${imgFile.name}" is not a valid image.`);
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        if (ev.target?.result) {
                          setUploadedStampUrl(ev.target.result as string);
                          setSignResult(null);
                          markDirty('sign-signature');
                        }
                      };
                      reader.readAsDataURL(imgFile);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      clearSignaturePad();
                      setSignResult(null);
                    }}
                    className="text-xs text-zinc-500 hover:text-red-500 cursor-pointer"
                  >
                    Clear
                  </button>
                  <FieldPreviewButton
                    visible={Boolean(dirtyFields['sign-signature']) && Boolean(onPreviewDocument)}
                    loading={isPreviewingField}
                    onClick={() => void handlePreviewSignPdf()}
                  />
                </div>
              </div>

              {uploadedStampUrl ? (
                <div className="h-28 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white flex items-center justify-center p-3">
                  <img src={uploadedStampUrl} alt="Uploaded Stamp" className="max-h-full object-contain" />
                </div>
              ) : (
                <canvas
                  ref={sigCanvasRef}
                  width={480}
                  height={140}
                  onPointerDown={(e) => {
                    isDrawingRef.current = true;
                    const ctx = sigCanvasRef.current?.getContext('2d');
                    const pt = getCanvasPoint(e);
                    ctx?.beginPath();
                    ctx?.moveTo(pt.x, pt.y);
                  }}
                  onPointerMove={(e) => {
                    if (!isDrawingRef.current) return;
                    const ctx = sigCanvasRef.current?.getContext('2d');
                    const pt = getCanvasPoint(e);
                    ctx?.lineTo(pt.x, pt.y);
                    ctx?.stroke();
                    setHasDrawnSig(true);
                  }}
                  onPointerUp={() => {
                    if (isDrawingRef.current) {
                      isDrawingRef.current = false;
                      setSignResult(null);
                      markDirty('sign-signature');
                    }
                  }}
                  onPointerLeave={() => {
                    isDrawingRef.current = false;
                  }}
                  className="w-full h-28 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white touch-none cursor-crosshair"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-zinc-600 dark:text-zinc-400">
                    Signer Note / Date (Optional)
                  </label>
                  <FieldPreviewButton
                    visible={Boolean(dirtyFields['sign-note']) && Boolean(onPreviewDocument)}
                    loading={isPreviewingField}
                    onClick={() => void handlePreviewSignPdf()}
                  />
                </div>
                <input
                  type="text"
                  value={sigNote}
                  onChange={(e) => {
                    setSigNote(e.target.value);
                    setSignResult(null);
                    markDirty('sign-note');
                  }}
                  placeholder="e.g. Approved 15 Nov 2026"
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white focus:border-yellow-400 focus:outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-400 mb-1">
                  <span>Width</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums">{Math.round(sigWidthFrac * 100)}%</span>
                    <FieldPreviewButton
                      visible={Boolean(dirtyFields['sign-width']) && Boolean(onPreviewDocument)}
                      loading={isPreviewingField}
                      onClick={() => void handlePreviewSignPdf()}
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min="0.12"
                  max="0.45"
                  step="0.02"
                  value={sigWidthFrac}
                  onChange={(e) => {
                    setSigWidthFrac(parseFloat(e.target.value));
                    setSignResult(null);
                    markDirty('sign-width');
                  }}
                  className="w-full accent-yellow-400 mt-1.5 cursor-pointer"
                />
              </div>
            </div>
              </>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                      Stamp Presets
                    </span>
                    <FieldPreviewButton
                      visible={Boolean(dirtyFields['sign-stamp-preset']) && Boolean(onPreviewDocument)}
                      loading={isPreviewingField}
                      onClick={() => void handlePreviewSignPdf()}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { text: 'APPROVED', color: '#16a34a', shape: 'double-rect' as PdfStampShape },
                      { text: 'CONFIDENTIAL', color: '#dc2626', shape: 'rect' as PdfStampShape },
                      { text: 'PAID', color: '#059669', shape: 'round' as PdfStampShape },
                      { text: 'URGENT', color: '#ea580c', shape: 'solid-badge' as PdfStampShape },
                      { text: 'CERTIFIED', color: '#1d4ed8', shape: 'round' as PdfStampShape },
                      { text: 'DRAFT', color: '#d97706', shape: 'rect' as PdfStampShape },
                      { text: 'RECEIVED', color: '#0f766e', shape: 'rect' as PdfStampShape },
                      { text: 'FINAL', color: '#4f46e5', shape: 'solid-badge' as PdfStampShape },
                    ].map((st) => (
                      <button
                        key={st.text}
                        type="button"
                        onClick={() => {
                          setStampText(st.text);
                          setStampColor(st.color);
                          setStampShape(st.shape);
                          setSignResult(null);
                          markDirty('sign-stamp-preset');
                        }}
                        className="px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold cursor-pointer"
                        style={{
                          color: stampText === st.text ? '#ffffff' : st.color,
                          backgroundColor: stampText === st.text ? st.color : 'transparent',
                          borderColor: st.color,
                        }}
                      >
                        {st.text}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                        Stamp Text
                      </label>
                      <FieldPreviewButton
                        visible={Boolean(dirtyFields['sign-stamp-text']) && Boolean(onPreviewDocument)}
                        loading={isPreviewingField}
                        onClick={() => void handlePreviewSignPdf()}
                      />
                    </div>
                    <input
                      type="text"
                      value={stampText}
                      onChange={(e) => {
                        setStampText(e.target.value);
                        setSignResult(null);
                        markDirty('sign-stamp-text');
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 font-mono font-bold uppercase text-zinc-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                        Date / Author Subtext
                      </label>
                      <FieldPreviewButton
                        visible={Boolean(dirtyFields['sign-stamp-subtext']) && Boolean(onPreviewDocument)}
                        loading={isPreviewingField}
                        onClick={() => void handlePreviewSignPdf()}
                      />
                    </div>
                    <input
                      type="text"
                      value={stampSubtext}
                      onChange={(e) => {
                        setStampSubtext(e.target.value);
                        setSignResult(null);
                        markDirty('sign-stamp-subtext');
                      }}
                      placeholder="e.g. 28 NOV 2026"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 font-mono uppercase text-zinc-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                        Shape
                      </label>
                      <FieldPreviewButton
                        visible={Boolean(dirtyFields['sign-stamp-shape']) && Boolean(onPreviewDocument)}
                        loading={isPreviewingField}
                        onClick={() => void handlePreviewSignPdf()}
                      />
                    </div>
                    <select
                      value={stampShape}
                      onChange={(e) => {
                        setStampShape(e.target.value as PdfStampShape);
                        setSignResult(null);
                        markDirty('sign-stamp-shape');
                      }}
                      className="w-full px-2 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 cursor-pointer"
                    >
                      <option value="double-rect">Double Box</option>
                      <option value="rect">Clean Box</option>
                      <option value="round">Circular Seal</option>
                      <option value="solid-badge">Solid Badge</option>
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                        Rotation ({stampAngle}°)
                      </label>
                      <FieldPreviewButton
                        visible={Boolean(dirtyFields['sign-stamp-angle']) && Boolean(onPreviewDocument)}
                        loading={isPreviewingField}
                        onClick={() => void handlePreviewSignPdf()}
                      />
                    </div>
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      step={2}
                      value={stampAngle}
                      onChange={(e) => {
                        setStampAngle(Number(e.target.value));
                        setSignResult(null);
                        markDirty('sign-stamp-angle');
                      }}
                      className="w-full accent-yellow-400 mt-2 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                        Ink &amp; Opacity ({Math.round(stampOpacity * 100)}%)
                      </label>
                      <FieldPreviewButton
                        visible={Boolean(dirtyFields['sign-stamp-ink']) && Boolean(onPreviewDocument)}
                        loading={isPreviewingField}
                        onClick={() => void handlePreviewSignPdf()}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={stampColor}
                        onChange={(e) => {
                          setStampColor(e.target.value);
                          setSignResult(null);
                          markDirty('sign-stamp-ink');
                        }}
                        className="w-7 h-7 rounded border border-zinc-300 cursor-pointer bg-transparent shrink-0"
                      />
                      <input
                        type="range"
                        min={0.3}
                        max={1}
                        step={0.05}
                        value={stampOpacity}
                        onChange={(e) => {
                          setStampOpacity(Number(e.target.value));
                          setSignResult(null);
                          markDirty('sign-stamp-ink');
                        }}
                        className="w-full accent-yellow-400 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {signPagePreviews.length > 1 && (
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={stampAllPages}
                        onChange={(e) => {
                          setStampAllPages(e.target.checked);
                          setSignResult(null);
                          markDirty('sign-stamp-all');
                        }}
                        className="accent-yellow-400"
                      />
                      <span>Apply this rubber stamp to ALL {signPagePreviews.length} pages</span>
                    </label>
                    <FieldPreviewButton
                      visible={Boolean(dirtyFields['sign-stamp-all']) && Boolean(onPreviewDocument)}
                      loading={isPreviewingField}
                      onClick={() => void handlePreviewSignPdf()}
                    />
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleRunSignPdf}
              disabled={!signFile || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-black font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Stamp className="w-4 h-4" />}
              <span>
                {signToolMode === 'rubber-stamp'
                  ? stampAllPages && signPagePreviews.length > 1
                    ? `Stamp All ${signPagePreviews.length} Pages`
                    : `Apply Stamp to Page ${signTargetPage}`
                  : `Apply Signature to Page ${signTargetPage}`}
              </span>
            </button>

            {signResult && (
              <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Ready ({formatBytes(signResult.blob.size)})
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {onPreviewDocument && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewDocument({
                          title: signResult.fileName,
                          fileName: signResult.fileName,
                          blob: signResult.blob,
                          subtitle: 'Signed PDF Output',
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-cyan-400/60 bg-cyan-50/70 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-300 font-bold text-xs cursor-pointer inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(signResult.blob, signResult.fileName)}
                    className="px-2.5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs cursor-pointer"
                  >
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => openGeneratedPdfInStudio(signResult.blob, signResult.fileName)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 text-yellow-300 font-bold text-xs cursor-pointer"
                  >
                    QR Cover
                  </button>
                </div>
                {renderPdfHandoffStrip(signResult.blob, signResult.fileName, 'pdf-sign')}
              </div>
            )}
          </div>

          {/* Click-to-place PDF page preview */}
          <div className="lg:col-span-6 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-zinc-900 dark:text-white">
                Click page to place position
              </span>
              <div className="flex items-center gap-2">
                <FieldPreviewButton
                  visible={Boolean(dirtyFields['sign-pos']) && Boolean(onPreviewDocument)}
                  loading={isPreviewingField}
                  onClick={() => void handlePreviewSignPdf()}
                />
                {signPagePreviews.length > 1 && (
                  <select
                    value={signTargetPage}
                    onChange={(e) => {
                      setSignTargetPage(Number(e.target.value));
                      setSignResult(null);
                      markDirty('sign-pos');
                    }}
                    className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs font-mono"
                  >
                    {signPagePreviews.map((_, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        Page {idx + 1}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {signPagePreviews[signTargetPage - 1] ? (
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(0.02, Math.min(0.85, (e.clientX - rect.left) / rect.width - sigWidthFrac / 2));
                  const y = Math.max(0.02, Math.min(0.9, (e.clientY - rect.top) / rect.height - 0.05));
                  setSigPos({ x, y });
                  setSignResult(null);
                  markDirty('sign-pos');
                }}
                className="relative mx-auto border border-zinc-300 dark:border-zinc-700 rounded-xl overflow-hidden cursor-crosshair bg-white max-h-[420px]"
              >
                <img
                  src={signPagePreviews[signTargetPage - 1]}
                  alt={`Page ${signTargetPage} placement preview`}
                  className="max-h-[420px] w-auto object-contain select-none pointer-events-none"
                />
                <div
                  style={{
                    left: `${sigPos.x * 100}%`,
                    top: `${sigPos.y * 100}%`,
                    width: `${sigWidthFrac * 100}%`,
                  }}
                  className="absolute border-2 border-dashed border-amber-500 bg-yellow-400/20 rounded px-1.5 py-1 text-[11px] font-bold text-amber-900 pointer-events-none text-center"
                >
                  Signature Here
                </div>
              </div>
            ) : (
              <div
                onClick={() => signInputRef.current?.click()}
                className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-300 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
              >
                <PenTool className="w-6 h-6 text-zinc-400 dark:text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-500">Select a PDF to preview &amp; place signature.</p>
              </div>
            )}
          </div>
        </div>
      )}

      <Suspense
        fallback={
          <div className="space-y-3">
            {activeTool === 'pdf-edit' && (
              <ToolEmptyHint
                steps={[
                  'Drop or choose a PDF (or Word / image)',
                  'Add text, signatures, ink, or highlights',
                  'Export edited PDF with zero watermarks',
                ]}
                note="Runs locally in browser"
              />
            )}
            <ToolLoadingFallback compact label="Loading tool…" />
          </div>
        }
      >
      {/* TOOL 9: PDF EDITOR */}
      {activeTool === 'pdf-edit' && (
        <PdfEditorTool
          onOpenInCoverStudio={openGeneratedPdfInStudio}
          onError={setErrorMsg}
          onProgress={setProgress}
          isWorking={isWorking}
          setIsWorking={setIsWorking}
          onTaskComplete={onTaskComplete}
          onPreviewDocument={onPreviewDocument}
          savedSignatureUrl={savedSignatureUrl}
          onOpenProfile={onOpenProfile}
        />
      )}

      {/* TOOL 10: PDF PASSWORD PROTECTION */}
      {activeTool === 'pdf-protect' && (
        <PdfProtectTool
          onOpenInCoverStudio={openGeneratedPdfInStudio}
          onError={setErrorMsg}
          onProgress={setProgress}
          isWorking={isWorking}
          setIsWorking={setIsWorking}
          onTaskComplete={onTaskComplete}
          onPreviewDocument={onPreviewDocument}
        />
      )}

      {/* TOOL 11: PDF TO IMAGE */}
      {activeTool === 'pdf-to-image' && (
        <PdfToImageTool
          onError={setErrorMsg}
          onProgress={setProgress}
          isWorking={isWorking}
          setIsWorking={setIsWorking}
          onTaskComplete={onTaskComplete}
          onPreviewDocument={onPreviewDocument}
        />
      )}

      {/* TOOL 12: ADD PICTURES TO PDF */}
      {activeTool === 'pdf-add-images' && (
        <PdfAddImagesTool
          onOpenInCoverStudio={openGeneratedPdfInStudio}
          onError={setErrorMsg}
          onProgress={setProgress}
          isWorking={isWorking}
          setIsWorking={setIsWorking}
          onTaskComplete={onTaskComplete}
          onPreviewDocument={onPreviewDocument}
        />
      )}

      {/* TOOLS 13-14: PDF WATERMARK REMOVER & WATERMARK/PAGE # ADDER */}
      {(activeTool === 'pdf-watermark-remove' || activeTool === 'pdf-watermark-add') && (
        <PdfWatermarkTools
          mode={activeTool === 'pdf-watermark-remove' ? 'remove' : 'add'}
          onOpenInCoverStudio={openGeneratedPdfInStudio}
          onError={setErrorMsg}
          onProgress={setProgress}
          isWorking={isWorking}
          setIsWorking={setIsWorking}
          onTaskComplete={onTaskComplete}
          onPreviewDocument={onPreviewDocument}
        />
      )}

      {/* TOOL 14B: CROP & AUTO-SCAN PHONE PDF */}
      {activeTool === 'pdf-scan-crop' && (
        <PdfScanCropTool
          onOpenInCoverStudio={openGeneratedPdfInStudio}
          onError={setErrorMsg}
          onProgress={setProgress}
          isWorking={isWorking}
          setIsWorking={setIsWorking}
          onTaskComplete={onTaskComplete}
          onPreviewDocument={onPreviewDocument}
        />
      )}

      {/* TOOL 14C: COMPANY LETTERHEAD GENERATOR (12 TEMPLATES) */}
      {activeTool === 'pdf-letterhead' && (
        <PdfLetterheadTool
          userProfile={userProfile}
          userEmail={userEmail || userProfile?.userEmail || ''}
          onOpenInCoverStudio={openGeneratedPdfInStudio}
          onError={setErrorMsg}
          onProgress={setProgress}
          isWorking={isWorking}
          setIsWorking={setIsWorking}
          onTaskComplete={onTaskComplete}
          onPreviewDocument={onPreviewDocument}
          initialPresetToLoad={initialLetterheadPreset}
          onPresetLoaded={onClearInitialLetterheadPreset}
          onPresetsChanged={onLetterheadPresetsChanged}
        />
      )}

      {/* TOOL 14C-2: INVOICE & RECEIPT GENERATOR */}
      {activeTool === 'pdf-invoice' && (
        <PdfInvoiceTool
          userProfile={userProfile}
          userEmail={userEmail || userProfile?.userEmail || ''}
          onTaskComplete={onTaskComplete}
          onSendPdfToTool={(file, targetTool) => sendFileToPdfTool(file, targetTool)}
        />
      )}

      {/* TOOL 14D: CV & RESUME DESIGNER (20 TEMPLATES + AI/ATS PRO) */}
      {activeTool === 'pdf-cv' && (
        <PdfCvDesignerTool
          userProfile={userProfile}
          userEmail={userEmail || userProfile?.userEmail || ''}
          isPro={isPro}
          onRequestUpgrade={onRequestUpgrade}
          onOpenInCoverStudio={openGeneratedPdfInStudio}
          onError={setErrorMsg}
          onProgress={setProgress}
          isWorking={isWorking}
          setIsWorking={setIsWorking}
          onTaskComplete={onTaskComplete}
          onPreviewDocument={onPreviewDocument}
        />
      )}

      {/* TOOL 14E: SINGLE & BULK CERTIFICATE GENERATOR (20 TEMPLATES · PRO) */}
      {activeTool === 'pdf-certificate' && (
        <CertificateGeneratorTool
          isPro={isPro}
          onRequestUpgrade={(title, description) => onRequestUpgrade?.(title, description)}
        />
      )}

      {/* TOOLS 14F: AI PRO DOCUMENT SUITE */}
      {AI_PRO_TAB_IDS.has(activeTool) && (
        <AiProToolsSuite
          tool={activeTool as any}
          isPro={isPro}
          onRequestUpgrade={(title, description) => onRequestUpgrade?.(title, description)}
          onApplyCoverCopy={onApplyCoverCopy}
        />
      )}

      {/* TOOLS 15-20: OFFICE PRESENTATION & SPREADSHEET UTILITIES */}
      {OFFICE_TAB_IDS.has(activeTool) && (
        <OfficeUtilityTools
          activeTool={activeTool as OfficeUtilityTabId}
          onError={setErrorMsg}
          onProgress={setProgress}
          isWorking={isWorking}
          setIsWorking={setIsWorking}
          onOpenInCoverStudio={openGeneratedPdfInStudio}
          onTaskComplete={onTaskComplete}
          onPreviewDocument={onPreviewDocument}
        />
      )}
      </Suspense>
      </div>

      <MergeRearrangeModal
        isOpen={mergeRearrangeOpen}
        mergedResult={mergeResult}
        onCloseKeepCurrent={handleCloseMergeRearrangeKeepCurrent}
        onApplyRearranged={handleApplyMergeRearranged}
      />
    </div>
  );
};
