import React, { useEffect, useRef, useState } from 'react';
import { validateUploadedFile, classifyPdfError } from '../services/fileValidation';
import {
  Type,
  Image as ImageIcon,
  Highlighter,
  Square,
  PenTool,
  Trash2,
  Copy,
  Layers,
  Download,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Undo2,
  RotateCw,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Loader2,
  CheckCircle2,
  Upload,
  Maximize2,
  Eye,
  ShieldCheck,
  History,
  MousePointer2,
  ZoomIn,
  ZoomOut,
  PanelRightClose,
  PanelRightOpen,
  FileUp,
  GalleryHorizontalEnd,
  HelpCircle,
} from 'lucide-react';
import { PreviewTarget } from './DocumentPreviewModal';
import { ReadyDownloadPayload } from './RobotDownloadPopup';
import {
  PdfEditElement,
  PdfEditorFont,
  PdfTextEditElement,
  PdfImageEditElement,
  PdfShapeEditElement,
  PdfStampEditElement,
  PdfPageThumb,
  applyPdfEdits,
  inspectPdfThumbnails,
} from '../services/pdfToolkit';
import { renderPdfPages } from '../services/documentParser';
import {
  PdfEditorSidebarPanels,
  SIDEBAR_TOOL_GROUPS,
  SidebarToolSection,
} from './PdfEditorSidebarPanels';
import { FieldPreviewButton } from './FieldPreviewButton';
import {
  PdfEditorSpotlight,
  PDF_EDITOR_TOUR_STORAGE_KEY,
} from './PdfEditorSpotlight';
import { ToolEmptyHint } from './ToolEmptyHint';

interface PdfEditorToolProps {
  externalFile?: File | null;
  onExternalFileConsumed?: () => void;
  onOpenInCoverStudio: (blob: Blob, fileName: string) => void;
  onError: (msg: string | null) => void;
  onProgress: (prog: { percent: number; status: string } | null) => void;
  isWorking: boolean;
  setIsWorking: (val: boolean) => void;
  onTaskComplete?: (info: {
    headline: string;
    subtext: string;
    statusLabel?: string;
    downloadFile?: ReadyDownloadPayload;
  }) => void;
  onPreviewDocument?: (target: PreviewTarget) => void;
  savedSignatureUrl?: string;
  onOpenProfile?: () => void;
}

interface PdfRevisionItem {
  file: File;
  label: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const STAMP_PRESETS = [
  { text: 'APPROVED', color: '#16a34a' },
  { text: 'CONFIDENTIAL', color: '#dc2626' },
  { text: 'PAID', color: '#059669' },
  { text: 'URGENT', color: '#ea580c' },
  { text: 'CERTIFIED', color: '#1d4ed8' },
  { text: 'DRAFT', color: '#d97706' },
  { text: 'VERIFIED', color: '#2563eb' },
  { text: 'RECEIVED', color: '#0f766e' },
];

export const PdfEditorTool: React.FC<PdfEditorToolProps> = ({
  externalFile,
  onExternalFileConsumed,
  onOpenInCoverStudio,
  onError,
  onProgress,
  isWorking,
  setIsWorking,
  onTaskComplete,
  onPreviewDocument,
  savedSignatureUrl,
  onOpenProfile,
}) => {
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const picInputRef = useRef<HTMLInputElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const drawPadRef = useRef<HTMLCanvasElement>(null);

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [revisionHistory, setRevisionHistory] = useState<PdfRevisionItem[]>([]);
  const [pagePreviews, setPagePreviews] = useState<string[]>([]);
  const [pageThumbs, setPageThumbs] = useState<PdfPageThumb[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [elements, setElements] = useState<PdfEditElement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sidebarSection, setSidebarSection] = useState<SidebarToolSection>('canvas');
  const [canvasWidthPx, setCanvasWidthPx] = useState(520);
  const [showDrawModal, setShowDrawModal] = useState(false);
  const [drawColor, setDrawColor] = useState('#0f172a');
  const [hasDrawnInk, setHasDrawnInk] = useState(false);
  const isDrawingInkRef = useRef(false);
  const [lastSavedStatus, setLastSavedStatus] = useState<string | null>(null);
  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});
  const [isPreviewingField, setIsPreviewingField] = useState(false);
  const [canvasZoom, setCanvasZoom] = useState<number>(100);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [showFilmstrip, setShowFilmstrip] = useState<boolean>(true);
  const [showEditorTour, setShowEditorTour] = useState<boolean>(false);
  const [toolbarTooltip, setToolbarTooltip] = useState<{
    label: string;
    hint?: string;
    top: number;
    left: number;
  } | null>(null);

  // Show one-time toolbar spotlight guide automatically for first-time PDF Editor users
  useEffect(() => {
    try {
      if (localStorage.getItem(PDF_EDITOR_TOUR_STORAGE_KEY) === '1') return;
    } catch {
      return;
    }
    const timer = setTimeout(() => {
      setShowEditorTour(true);
    }, 420);
    return () => clearTimeout(timer);
  }, []);

  const showToolTip = (
    e: React.MouseEvent<HTMLElement>,
    label: string,
    hint?: string
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clampedLeft = Math.max(
      76,
      Math.min(window.innerWidth - 76, rect.left + rect.width / 2)
    );
    setToolbarTooltip({
      label,
      hint,
      top: rect.bottom + 8,
      left: clampedLeft,
    });
  };
  const hideToolTip = () => setToolbarTooltip(null);

  const markDirty = (key: string) =>
    setDirtyFields((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

  const dragStateRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origFontSize?: number;
    kind: PdfEditElement['kind'];
    lockAspect: boolean;
  } | null>(null);

  const loadPdfVisualState = async (file: File, preservePage = false) => {
    const buf = await file.arrayBuffer();
    const previews = await renderPdfPages(buf, 30);
    if (previews.length === 0) {
      throw new Error('No renderable pages found in this PDF.');
    }
    const thumbs = await inspectPdfThumbnails(file);
    setSourceFile(file);
    setPagePreviews(previews);
    setPageThumbs(thumbs);
    setCurrentPage((prev) => (preservePage ? Math.min(previews.length, Math.max(1, prev)) : 1));
  };

  const handleLoadPdf = async (file: File) => {
    onError(null);
    const check = await validateUploadedFile(file, ['pdf']);
    if (!check.ok) {
      onError(check.error || `"${file.name}" is not a valid PDF.`);
      return;
    }
    setLastSavedStatus(null);
    setElements([]);
    setSelectedId(null);
    setRevisionHistory([]);
    setDirtyFields({});
    setIsWorking(true);
    onProgress({ percent: 25, status: 'Loading PDF into Parent Edit Studio...' });
    try {
      await loadPdfVisualState(file, false);
    } catch (err: any) {
      onError(classifyPdfError(err, file.name));
    } finally {
      setIsWorking(false);
      onProgress(null);
    }
  };

  // Accept handoffs from other standalone tabs
  useEffect(() => {
    if (externalFile) {
      void handleLoadPdf(externalFile);
      onExternalFileConsumed?.();
    }
  }, [externalFile]);

  // Measure rendered PDF canvas width so text font-size previews stay 1:1 with exported PDF points
  useEffect(() => {
    const el = canvasHostRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setCanvasWidthPx(rect.width);
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [pagePreviews.length, currentPage]);

  // Global pointer drag & resize handlers
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      const host = canvasHostRef.current;
      if (!ds || !host) return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const dxFrac = (e.clientX - ds.startX) / rect.width;
      const dyFrac = (e.clientY - ds.startY) / rect.height;

      setElements((prev) =>
        prev.map((item) => {
          if (item.id !== ds.id) return item;
          if (ds.mode === 'move') {
            const nx = Math.max(0, Math.min(1 - item.widthFraction, ds.origX + dxFrac));
            const ny = Math.max(0, Math.min(1 - item.heightFraction, ds.origY + dyFrac));
            return { ...item, xFraction: nx, yFraction: ny };
          }

          let nextW = Math.max(0.06, Math.min(1 - ds.origX, ds.origW + dxFrac));
          let nextH = Math.max(0.035, Math.min(1 - ds.origY, ds.origH + dyFrac));

          if (ds.lockAspect && ds.origW > 0) {
            const ratio = ds.origH / ds.origW;
            nextH = Math.max(0.035, nextW * ratio);
            if (ds.origY + nextH > 1) {
              nextH = 1 - ds.origY;
              nextW = nextH / ratio;
            }
          }

          if (item.kind === 'text' && ds.origFontSize) {
            const scaleFactor = nextW / Math.max(0.05, ds.origW);
            const scaledFont = Math.round(Math.max(8, Math.min(84, ds.origFontSize * scaleFactor)));
            return {
              ...item,
              widthFraction: nextW,
              heightFraction: nextH,
              fontSize: scaledFont,
            };
          }

          return {
            ...item,
            widthFraction: nextW,
            heightFraction: nextH,
          };
        })
      );
      setLastSavedStatus(null);
      setDirtyFields((prev) => (prev['canvas-stage'] ? prev : { ...prev, 'canvas-stage': true }));
    };

    const onPointerUp = () => {
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  // Keyboard shortcuts: Delete/Backspace deletes selected overlay, Escape deselects
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedId) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        setElements((prev) => prev.filter((item) => item.id !== selectedId));
        setSelectedId(null);
      } else if (e.key === 'Escape') {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId]);

  /**
   * Ensures all pending visual canvas overlays (text, pictures, ink, shapes, stamps)
   * are baked into a single unified workingFile before running sidebar transforms or exporting.
   */
  const ensureCommittedFile = async (): Promise<File | null> => {
    if (!sourceFile) return null;
    if (elements.length === 0) return sourceFile;

    onProgress({ percent: 20, status: 'Flattening visual edits onto active PDF...' });
    const res = await applyPdfEdits(sourceFile, elements, (percent, status) =>
      onProgress({ percent: Math.round(percent * 0.5), status })
    );
    const bakedFile = new File([res.blob], sourceFile.name, { type: 'application/pdf' });
    setRevisionHistory((prev) => [...prev, { file: sourceFile, label: 'Before visual overlay bake' }]);
    setElements([]);
    setSelectedId(null);
    await loadPdfVisualState(bakedFile, true);
    return bakedFile;
  };

  /**
   * Replaces workingFile after any sidebar transformation (Compress, Watermark Remove/Add,
   * Rotate/Delete, Merge, Split, Office Import) while pushing previous state onto Undo History.
   */
  const commitTransformedFile = async (newFile: File, historyLabel: string) => {
    if (sourceFile) {
      setRevisionHistory((prev) => [...prev, { file: sourceFile, label: historyLabel }]);
    }
    setElements([]);
    setSelectedId(null);
    await loadPdfVisualState(newFile, true);
    setLastSavedStatus(`${historyLabel} applied (${formatBytes(newFile.size)})`);
  };

  const handleUndoPdfRevision = async () => {
    if (revisionHistory.length === 0 || isWorking) return;
    const prevItem = revisionHistory[revisionHistory.length - 1];
    onError(null);
    setIsWorking(true);
    onProgress({ percent: 45, status: `Reverting "${prevItem.label}"...` });
    try {
      setRevisionHistory((prev) => prev.slice(0, -1));
      setElements([]);
      setSelectedId(null);
      await loadPdfVisualState(prevItem.file, true);
      setLastSavedStatus(`Reverted ${prevItem.label}`);
    } catch (err: any) {
      onError(err?.message || 'Could not revert PDF revision.');
    } finally {
      setIsWorking(false);
      onProgress(null);
    }
  };

  const selectedElement = elements.find((el) => el.id === selectedId) || null;
  const pageElements = elements.filter((el) => el.pageNumber === currentPage);

  const updateSelected = (updater: (el: PdfEditElement) => PdfEditElement) => {
    if (!selectedId) return;
    setElements((prev) => prev.map((el) => (el.id === selectedId ? updater(el) : el)));
    setLastSavedStatus(null);
  };

  const handleAddText = () => {
    if (!sourceFile) return;
    const id = `txt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const el: PdfTextEditElement = {
      id,
      kind: 'text',
      pageNumber: currentPage,
      xFraction: 0.14,
      yFraction: 0.18,
      widthFraction: 0.42,
      heightFraction: 0.08,
      text: 'New Text Block',
      fontSize: 18,
      fontFamily: 'helvetica',
      bold: false,
      italic: false,
      color: '#09090b',
      backgroundColor: 'transparent',
      align: 'left',
    };
    setElements((prev) => [...prev, el]);
    setSelectedId(id);
    setSidebarSection('canvas');
    setLastSavedStatus(null);
    markDirty('canvas-stage');
  };

  const handleAddPictureFile = (file: File) => {
    if (!sourceFile) {
      onError('Open or import a PDF first before placing pictures onto pages.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawUrl = ev.target?.result as string;
      if (!rawUrl) return;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 400;
        canvas.height = img.naturalHeight || 300;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0);
        const cleanDataUrl =
          file.type === 'image/jpeg' ? rawUrl : canvas.toDataURL('image/png');

        const wFrac = 0.32;
        const aspect = (img.naturalHeight || 300) / Math.max(1, img.naturalWidth || 400);
        const hFrac = Math.min(0.65, Math.max(0.06, wFrac * aspect * 0.707));
        const id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const newImg: PdfImageEditElement = {
          id,
          kind: 'image',
          pageNumber: currentPage,
          xFraction: 0.28,
          yFraction: 0.25,
          widthFraction: wFrac,
          heightFraction: hFrac,
          dataUrl: cleanDataUrl,
          opacity: 1,
          label: file.name,
        };
        setElements((prev) => [...prev, newImg]);
        setSelectedId(id);
        setSidebarSection('canvas');
        setLastSavedStatus(null);
        markDirty('canvas-stage');
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleInsertSignatureDataUrl = (sigUrl: string) => {
    if (!sourceFile) {
      onError('Open or import a PDF first before placing your saved signature.');
      return;
    }
    const img = new Image();
    img.onload = () => {
      const wFrac = 0.26;
      const aspect = (img.naturalHeight || 160) / Math.max(1, img.naturalWidth || 400);
      const hFrac = Math.min(0.4, Math.max(0.05, wFrac * aspect * 0.707));
      const id = `sig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newSig: PdfImageEditElement = {
        id,
        kind: 'image',
        pageNumber: currentPage,
        xFraction: 0.62,
        yFraction: 0.74,
        widthFraction: wFrac,
        heightFraction: hFrac,
        dataUrl: sigUrl,
        opacity: 1,
        label: 'Profile Signature',
      };
      setElements((prev) => [...prev, newSig]);
      setSelectedId(id);
      setSidebarSection('canvas');
      setLastSavedStatus(null);
      markDirty('canvas-stage');
    };
    img.src = sigUrl;
  };

  const handleRotateSelectedPicture = () => {
    if (!selectedElement || selectedElement.kind !== 'image') return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalHeight || img.height;
      canvas.height = img.naturalWidth || img.width;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      const rotatedUrl = canvas.toDataURL('image/png');
      updateSelected((el) =>
        el.kind === 'image'
          ? {
              ...el,
              dataUrl: rotatedUrl,
              widthFraction: Math.min(0.85, Math.max(0.08, el.heightFraction * 1.3)),
              heightFraction: Math.min(0.85, Math.max(0.06, el.widthFraction * 0.75)),
            }
          : el
      );
      markDirty(`${selectedElement.id}-rotate`);
    };
    img.src = selectedElement.dataUrl;
  };

  const handleAddShape = (kind: PdfShapeEditElement['shapeKind']) => {
    if (!sourceFile) return;
    const id = `shp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const defaults: Record<PdfShapeEditElement['shapeKind'], Partial<PdfShapeEditElement>> = {
      highlight: {
        fillColor: '#facc15',
        strokeColor: '#eab308',
        opacity: 0.38,
        widthFraction: 0.45,
        heightFraction: 0.045,
      },
      redact: {
        fillColor: '#ffffff',
        strokeColor: '#e4e4e7',
        opacity: 1,
        widthFraction: 0.35,
        heightFraction: 0.06,
      },
      outline: {
        fillColor: 'transparent',
        strokeColor: '#dc2626',
        strokeWidth: 2.5,
        opacity: 1,
        widthFraction: 0.36,
        heightFraction: 0.14,
      },
    };
    const cfg = defaults[kind];
    const el: PdfShapeEditElement = {
      id,
      kind: 'shape',
      pageNumber: currentPage,
      xFraction: 0.2,
      yFraction: 0.32,
      widthFraction: cfg.widthFraction || 0.35,
      heightFraction: cfg.heightFraction || 0.08,
      shapeKind: kind,
      fillColor: cfg.fillColor || '#ffffff',
      strokeColor: cfg.strokeColor || '#09090b',
      strokeWidth: cfg.strokeWidth || 2,
      opacity: cfg.opacity ?? 1,
    };
    setElements((prev) => [...prev, el]);
    setSelectedId(id);
    setSidebarSection('canvas');
    setLastSavedStatus(null);
    markDirty('canvas-stage');
  };

  const handleAddStamp = (preset: {
    text: string;
    color: string;
    subtext?: string;
    shape?: 'rect' | 'double-rect' | 'round' | 'solid-badge';
    rotationDeg?: number;
    opacity?: number;
  }) => {
    if (!sourceFile) return;
    const isRound = preset.shape === 'round';
    const id = `stm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const el: PdfStampEditElement = {
      id,
      kind: 'stamp',
      pageNumber: currentPage,
      xFraction: 0.58,
      yFraction: 0.12,
      widthFraction: isRound ? 0.2 : 0.29,
      heightFraction: isRound ? 0.14 : 0.085,
      text: preset.text,
      color: preset.color,
      subtext: preset.subtext,
      shape: preset.shape || 'double-rect',
      rotationDeg: preset.rotationDeg ?? -10,
      opacity: preset.opacity ?? 0.92,
    };
    setElements((prev) => [...prev, el]);
    setSelectedId(id);
    setSidebarSection('canvas');
    setLastSavedStatus(null);
    markDirty('canvas-stage');
  };

  const handleInsertInkDrawing = () => {
    const pad = drawPadRef.current;
    if (!pad || !hasDrawnInk) return;
    const dataUrl = pad.toDataURL('image/png');
    const id = `ink_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newInk: PdfImageEditElement = {
      id,
      kind: 'image',
      pageNumber: currentPage,
      xFraction: 0.3,
      yFraction: 0.65,
      widthFraction: 0.32,
      heightFraction: 0.12,
      dataUrl,
      opacity: 1,
      label: 'Freehand Annotation',
    };
    setElements((prev) => [...prev, newInk]);
    setSelectedId(id);
    setSidebarSection('canvas');
    setShowDrawModal(false);
    setHasDrawnInk(false);
    setLastSavedStatus(null);
    markDirty('canvas-stage');
  };

  const handleCopyToAllPages = () => {
    if (!selectedElement || pagePreviews.length <= 1) return;
    const copies: PdfEditElement[] = [];
    for (let p = 1; p <= pagePreviews.length; p++) {
      if (p === selectedElement.pageNumber) continue;
      copies.push({
        ...selectedElement,
        id: `${selectedElement.kind}_p${p}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        pageNumber: p,
      });
    }
    setElements((prev) => [...prev, ...copies]);
    setLastSavedStatus(null);
    markDirty('canvas-stage');
  };

  const handlePreviewCanvasEdits = async () => {
    if (!sourceFile) {
      onError('Open or drop a PDF first to preview your edits.');
      return;
    }
    if (!onPreviewDocument) return;
    onError(null);
    setIsPreviewingField(true);
    try {
      const previewBlob =
        elements.length > 0
          ? (await applyPdfEdits(sourceFile, elements)).blob
          : sourceFile;
      const outName = sourceFile.name.endsWith('.pdf')
        ? sourceFile.name.replace(/\.pdf$/i, '_preview.pdf')
        : `${sourceFile.name}_preview.pdf`;
      onPreviewDocument({
        title: outName,
        fileName: outName,
        blob: previewBlob,
        subtitle: `Edit PDF Preview · ${pagePreviews.length} page(s) · ${elements.length} overlay(s)`,
      });
    } catch (err: any) {
      onError(err?.message || 'Failed to render PDF preview.');
    } finally {
      setIsPreviewingField(false);
    }
  };

  const handleExportOrSavePdf = async (action: 'download' | 'preview' | 'cover' | 'bake') => {
    if (!sourceFile) return;
    onError(null);
    setIsWorking(true);
    try {
      const committed = await ensureCommittedFile();
      if (!committed) return;
      const outName = committed.name.endsWith('.pdf')
        ? committed.name.replace(/\.pdf$/i, '_edited.pdf')
        : `${committed.name}_edited.pdf`;

      if (action === 'bake') {
        setLastSavedStatus(`Visual overlays saved into active PDF (${formatBytes(committed.size)})`);
      } else if (action === 'download') {
        if (onTaskComplete) {
          setLastSavedStatus(`Ready to save ${outName} (${formatBytes(committed.size)})`);
          onTaskComplete({
            headline: 'Edited PDF Exported Successfully',
            subtext: `${outName} (${pagePreviews.length} pages) ready to save.`,
            statusLabel: 'PDF Editor Export',
            downloadFile: {
              blob: committed,
              fileName: outName,
              fileSizeBytes: committed.size,
              toolLabel: 'Edit PDF',
            },
          });
        } else {
          triggerDownload(committed, outName);
          setLastSavedStatus(`Downloaded ${outName}`);
        }
      } else if (action === 'preview' && onPreviewDocument) {
        onPreviewDocument({
          title: outName,
          fileName: outName,
          blob: committed,
          subtitle: `Edit PDF · ${pagePreviews.length} pages`,
        });
      } else if (action === 'cover') {
        onOpenInCoverStudio(committed, outName);
      }
    } catch (err: any) {
      onError(err?.message || 'Failed to finalize PDF.');
    } finally {
      setIsWorking(false);
      onProgress(null);
    }
  };

  const activeToolMeta =
    SIDEBAR_TOOL_GROUPS.flatMap((g) => g.items).find((it) => it.id === sidebarSection) ??
    SIDEBAR_TOOL_GROUPS[0].items[0];
  const ActiveToolIcon = activeToolMeta.icon;

  return (
    <div className="flex flex-col flex-1 min-h-0 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161c] overflow-hidden shadow-sm">
      {/* Hidden global inputs */}
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadPdf(f);
          e.target.value = '';
        }}
      />
      <input
        ref={picInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleAddPictureFile(f);
          e.target.value = '';
        }}
      />

      {/* ==================== TOP APPLICATION BAR (PHOTOSHOP / FIGMA STYLE) ==================== */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#16181f]">
        {/* Zone 1: Document Title & Open/Switch */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-compact-control="true"
            data-pdf-tour="open-pdf"
            onClick={() => pdfInputRef.current?.click()}
            title={sourceFile ? 'Switch PDF document' : 'Open PDF document'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>{sourceFile ? 'Open' : 'Open PDF'}</span>
          </button>

          <div className="min-w-0 flex items-center gap-1.5 text-xs">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[140px] sm:max-w-[240px]">
              {sourceFile ? sourceFile.name : 'PDF Editor'}
            </span>
            {sourceFile && (
              <span className="hidden sm:inline text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                · {pagePreviews.length}p · {formatBytes(sourceFile.size)}
              </span>
            )}
          </div>
        </div>

        {/* Zone 2: Center Zoom & Page Controls (when document loaded) */}
        {sourceFile && (
          <div className="hidden md:flex items-center gap-1 bg-zinc-100/90 dark:bg-[#0e1015] border border-zinc-200/80 dark:border-zinc-800 rounded-lg p-0.5">
            <button
              type="button"
              data-compact-control="true"
              onClick={() => setCanvasZoom((z) => Math.max(50, z - 15))}
              title="Zoom out"
              aria-label="Zoom out"
              className="w-6 h-6 rounded flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-compact-control="true"
              onClick={() => setCanvasZoom(100)}
              title="Reset zoom to 100%"
              className="px-1.5 h-6 rounded text-[11px] font-mono tabular-nums text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-800 cursor-pointer"
            >
              {canvasZoom}%
            </button>
            <button
              type="button"
              data-compact-control="true"
              onClick={() => setCanvasZoom((z) => Math.min(180, z + 15))}
              title="Zoom in"
              aria-label="Zoom in"
              className="w-6 h-6 rounded flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            <div className="w-px h-4 bg-zinc-300 dark:bg-zinc-700 mx-0.5" aria-hidden="true" />

            <button
              type="button"
              data-compact-control="true"
              disabled={currentPage <= 1}
              onClick={() => {
                setCurrentPage((p) => Math.max(1, p - 1));
                setSelectedId(null);
              }}
              aria-label="Previous page"
              title="Previous page"
              className="w-6 h-6 rounded flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800 disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-mono tabular-nums text-zinc-700 dark:text-zinc-200 whitespace-nowrap">
              {currentPage} / {pagePreviews.length}
            </span>
            <button
              type="button"
              data-compact-control="true"
              disabled={currentPage >= pagePreviews.length}
              onClick={() => {
                setCurrentPage((p) => Math.min(pagePreviews.length, p + 1));
                setSelectedId(null);
              }}
              aria-label="Next page"
              title="Next page"
              className="w-6 h-6 rounded flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800 disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Zone 3: History, Export Actions & Inspector Toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          {revisionHistory.length > 0 && (
            <button
              type="button"
              data-compact-control="true"
              disabled={isWorking}
              onClick={handleUndoPdfRevision}
              title={`Undo last PDF transform: ${revisionHistory[revisionHistory.length - 1]?.label}`}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <History className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden sm:inline tabular-nums">Undo ({revisionHistory.length})</span>
            </button>
          )}

          {sourceFile && (
            <>
              {onPreviewDocument && (
                <button
                  type="button"
                  data-compact-control="true"
                  disabled={isWorking}
                  onClick={() => void handleExportOrSavePdf('preview')}
                  title="Preview final PDF"
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
              )}

              <button
                type="button"
                data-compact-control="true"
                disabled={isWorking}
                onClick={() => void handleExportOrSavePdf('cover')}
                title="Send to QR Cover Studio"
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>QR Cover</span>
              </button>

              <button
                type="button"
                data-compact-control="true"
                disabled={isWorking}
                onClick={() => void handleExportOrSavePdf('download')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {isWorking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>
                  Export PDF{elements.length > 0 ? ` (${elements.length})` : ''}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            data-compact-control="true"
            onClick={() => setShowEditorTour(true)}
            onMouseEnter={(e) => showToolTip(e, 'Toolbar Guide', 'Replay quick spotlight tour')}
            onMouseLeave={hideToolTip}
            aria-label="Open PDF editor toolbar guide"
            className="inline-flex w-8 h-8 rounded-lg items-center justify-center border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400 text-zinc-500 dark:text-zinc-400 transition-colors cursor-pointer shrink-0"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-compact-control="true"
            onClick={() => setInspectorOpen((v) => !v)}
            title={inspectorOpen ? 'Hide properties panel' : 'Show properties panel'}
            aria-label={inspectorOpen ? 'Hide properties panel' : 'Show properties panel'}
            className="hidden lg:inline-flex w-8 h-8 rounded-lg items-center justify-center border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            {inspectorOpen ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {lastSavedStatus && (
        <div className="shrink-0 px-3 py-1.5 border-b border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{lastSavedStatus}</span>
        </div>
      )}

      {/* ==================== TOP HORIZONTAL PRO TOOLBAR (PHOTOSHOP / ILLUSTRATOR STYLE) ==================== */}
      <nav
        aria-label="PDF editor tools toolbar"
        onScroll={hideToolTip}
        className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 bg-zinc-50/95 dark:bg-[#1a1c24] border-b border-zinc-200 dark:border-zinc-800 overflow-x-auto no-scrollbar"
      >
        {/* Group 1: Direct Canvas Authoring Tools (always visible so users see full toolkit) */}
        <div data-pdf-tour="canvas-tools" className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            data-compact-control="true"
            aria-label="Select & Move"
            onMouseEnter={(e) => showToolTip(e, 'Select & Move', 'Canvas Inspector')}
            onMouseLeave={hideToolTip}
            onClick={() => {
              setSidebarSection('canvas');
              setInspectorOpen(true);
            }}
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all duration-150 cursor-pointer hover:scale-105 ${
              sidebarSection === 'canvas'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-700 dark:hover:text-blue-300'
            }`}
          >
            <MousePointer2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-compact-control="true"
            aria-label="Add Text"
            disabled={!sourceFile}
            onMouseEnter={(e) =>
              showToolTip(e, 'Add Text', sourceFile ? 'Insert editable text box' : 'Open a PDF first')
            }
            onMouseLeave={hideToolTip}
            onClick={() => {
              if (!sourceFile) return;
              handleAddText();
              setSidebarSection('canvas');
              setInspectorOpen(true);
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-zinc-700 dark:text-zinc-200 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-700 dark:hover:text-blue-300 hover:scale-105 transition-all duration-150 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:bg-transparent"
          >
            <Type className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-compact-control="true"
            aria-label="Insert Image"
            disabled={!sourceFile}
            onMouseEnter={(e) =>
              showToolTip(e, 'Insert Image', sourceFile ? 'Place photo or logo' : 'Open a PDF first')
            }
            onMouseLeave={hideToolTip}
            onClick={() => {
              if (!sourceFile) return;
              picInputRef.current?.click();
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-zinc-700 dark:text-zinc-200 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-700 dark:hover:text-blue-300 hover:scale-105 transition-all duration-150 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:bg-transparent"
          >
            <ImageIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-compact-control="true"
            aria-label="Highlight"
            disabled={!sourceFile}
            onMouseEnter={(e) =>
              showToolTip(e, 'Highlight', sourceFile ? 'Add translucent highlight' : 'Open a PDF first')
            }
            onMouseLeave={hideToolTip}
            onClick={() => {
              if (!sourceFile) return;
              handleAddShape('highlight');
              setSidebarSection('canvas');
              setInspectorOpen(true);
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:scale-105 transition-all duration-150 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:bg-transparent"
          >
            <Highlighter className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-compact-control="true"
            aria-label="Whiteout & Redact"
            disabled={!sourceFile}
            onMouseEnter={(e) =>
              showToolTip(e, 'Whiteout / Redact', sourceFile ? 'Cover text or area' : 'Open a PDF first')
            }
            onMouseLeave={hideToolTip}
            onClick={() => {
              if (!sourceFile) return;
              handleAddShape('redact');
              setSidebarSection('canvas');
              setInspectorOpen(true);
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-zinc-700 dark:text-zinc-200 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-700 dark:hover:text-blue-300 hover:scale-105 transition-all duration-150 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:bg-transparent"
          >
            <Square className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-compact-control="true"
            aria-label="Outline Box"
            disabled={!sourceFile}
            onMouseEnter={(e) =>
              showToolTip(e, 'Rectangle Box', sourceFile ? 'Draw bordered frame' : 'Open a PDF first')
            }
            onMouseLeave={hideToolTip}
            onClick={() => {
              if (!sourceFile) return;
              handleAddShape('outline');
              setSidebarSection('canvas');
              setInspectorOpen(true);
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:scale-105 transition-all duration-150 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:bg-transparent"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-compact-control="true"
            aria-label="Freehand Ink"
            disabled={!sourceFile}
            onMouseEnter={(e) =>
              showToolTip(e, 'Draw Ink / Sign', sourceFile ? 'Freehand pen annotation' : 'Open a PDF first')
            }
            onMouseLeave={hideToolTip}
            onClick={() => {
              if (!sourceFile) return;
              setShowDrawModal(true);
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:scale-105 transition-all duration-150 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:bg-transparent"
          >
            <PenTool className="w-4 h-4" />
          </button>
        </div>

        <div className="w-px h-5 bg-zinc-300 dark:bg-zinc-700 mx-1 shrink-0" aria-hidden="true" />

        {/* Group 2+: All PDF & Office Utility Tools */}
        {SIDEBAR_TOOL_GROUPS.map((group, gIdx) => {
          const nonCanvasItems = group.items.filter((it) => it.id !== 'canvas');
          if (nonCanvasItems.length === 0) return null;
          return (
            <React.Fragment key={group.groupLabel}>
              {gIdx > 0 && (
                <div
                  className="w-px h-5 bg-zinc-200 dark:bg-zinc-700/80 mx-1 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div data-pdf-tour={`group-${gIdx}`} className="flex items-center gap-0.5 shrink-0">
                {nonCanvasItems.map((item) => {
                  const Icon = item.icon;
                  const active = sidebarSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-compact-control="true"
                      aria-label={item.label}
                      onMouseEnter={(e) => showToolTip(e, item.label, group.groupLabel)}
                      onMouseLeave={hideToolTip}
                      onClick={() => {
                        setSidebarSection(item.id);
                        setInspectorOpen(true);
                      }}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all duration-150 cursor-pointer hover:scale-105 ${
                        active
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-700 dark:hover:text-blue-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </React.Fragment>
          );
        })}

        {/* Right-aligned quick canvas actions (Undo Layer, Pages strip toggle, Field Preview) */}
        {sourceFile && (
          <div className="ml-auto flex items-center gap-1 pl-2 shrink-0">
            <FieldPreviewButton
              visible={Boolean(dirtyFields['canvas-stage']) && Boolean(onPreviewDocument)}
              loading={isPreviewingField}
              onClick={() => void handlePreviewCanvasEdits()}
            />
            {elements.length > 0 && (
              <button
                type="button"
                data-compact-control="true"
                aria-label="Undo last layer"
                onMouseEnter={(e) => showToolTip(e, 'Undo Layer', 'Remove last added overlay')}
                onMouseLeave={hideToolTip}
                onClick={() => {
                  setElements((prev) => prev.slice(0, -1));
                  setSelectedId(null);
                }}
                className="inline-flex items-center gap-1 px-2 h-8 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/80 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Undo</span>
              </button>
            )}
            {pagePreviews.length > 1 && (
              <button
                type="button"
                data-compact-control="true"
                aria-label={showFilmstrip ? 'Hide page strip' : 'Show page strip'}
                onMouseEnter={(e) =>
                  showToolTip(e, showFilmstrip ? 'Hide Pages Strip' : 'Show Pages Strip')
                }
                onMouseLeave={hideToolTip}
                onClick={() => setShowFilmstrip((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 h-8 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  showFilmstrip
                    ? 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <GalleryHorizontalEnd className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Pages</span>
              </button>
            )}
          </div>
        )}
      </nav>

      {/* Instant Floating Hover Tooltip for Top Toolbar */}
      {toolbarTooltip && (
        <div
          role="tooltip"
          style={{ top: toolbarTooltip.top, left: toolbarTooltip.left }}
          className="fixed -translate-x-1/2 z-[120] pointer-events-none px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-lg whitespace-nowrap text-center"
        >
          <span
            aria-hidden="true"
            className="absolute left-1/2 -top-1 -translate-x-1/2 w-2 h-2 rotate-45 bg-zinc-900 dark:bg-zinc-100"
          />
          <p className="relative text-[11px] font-semibold leading-tight">
            {toolbarTooltip.label}
          </p>
          {toolbarTooltip.hint && (
            <p className="relative text-[10px] text-zinc-300 dark:text-zinc-600 leading-tight mt-0.5">
              {toolbarTooltip.hint}
            </p>
          )}
        </div>
      )}

      {/* ==================== 2-COLUMN EDITOR BODY (WIDE CANVAS + RIGHT INSPECTOR) ==================== */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        {/* DOCKED RIGHT: PROPERTIES, LAYERS & ACTIVE TOOL INSPECTOR */}
        <aside
          aria-label="Properties and tool inspector"
          className={`lg:order-2 shrink-0 bg-white dark:bg-[#16181f] border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800 flex flex-col lg:h-full lg:overflow-hidden ${
            inspectorOpen ? 'lg:w-[308px] xl:w-[328px]' : 'lg:hidden'
          }`}
        >
          {/* Compact Inspector Header with Tool Switcher Dropdown */}
          <div className="shrink-0 px-3 py-2.5 border-b border-zinc-200 dark:border-zinc-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <ActiveToolIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {sidebarSection === 'canvas' ? 'Properties & Layers' : activeToolMeta.label}
                </span>
              </div>
              {sidebarSection !== 'canvas' && (
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => setSidebarSection('canvas')}
                  className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer shrink-0"
                >
                  {selectedElement ? 'Edit Layer' : 'Inspector'}
                </button>
              )}
            </div>

            <select
              aria-label="Switch active PDF utility panel"
              value={sidebarSection}
              onChange={(e) => setSidebarSection(e.target.value as SidebarToolSection)}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-50 dark:bg-[#0e1015] border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 cursor-pointer focus:border-blue-500"
            >
              {SIDEBAR_TOOL_GROUPS.map((group) => (
                <optgroup key={group.groupLabel} label={group.groupLabel}>
                  {group.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id === 'canvas' ? 'Canvas Inspector & Layers' : item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            {!sourceFile && sidebarSection !== 'import-office' && sidebarSection !== 'canvas' && (
              <div className="p-2.5 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/80 dark:bg-blue-950/30 text-[11px] text-blue-900 dark:text-blue-200 leading-snug">
                Open or drop a PDF on the canvas first to run this tool directly on your document.
              </div>
            )}
            {sidebarSection !== 'canvas' ? (
              <PdfEditorSidebarPanels
                activeSection={sidebarSection}
                workingFile={sourceFile}
                pageCount={pagePreviews.length}
                currentPage={currentPage}
                pageThumbs={pageThumbs}
                setPageThumbs={setPageThumbs}
                isWorking={isWorking}
                setIsWorking={setIsWorking}
                onError={onError}
                onProgress={onProgress}
                ensureCommittedFile={ensureCommittedFile}
                commitTransformedFile={commitTransformedFile}
                onInsertPictureFile={handleAddPictureFile}
                onInsertSignatureDataUrl={handleInsertSignatureDataUrl}
                savedSignatureUrl={savedSignatureUrl}
                onOpenProfile={onOpenProfile}
                onOpenSignatureModal={() => setShowDrawModal(true)}
                onAddStampPreset={handleAddStamp}
                onPreviewDocument={onPreviewDocument}
                onTaskComplete={onTaskComplete}
              />
            ) : (
              /* CANVAS & ELEMENT INSPECTOR PANEL */
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                    {selectedElement
                      ? `Editing ${selectedElement.kind}`
                      : 'Element Inspector'}
                  </h3>
                  {selectedElement && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const clone: PdfEditElement = {
                            ...selectedElement,
                            id: `${selectedElement.kind}_${Date.now()}`,
                            xFraction: Math.min(0.8, selectedElement.xFraction + 0.03),
                            yFraction: Math.min(0.85, selectedElement.yFraction + 0.03),
                          };
                          setElements((prev) => [...prev, clone]);
                          setSelectedId(clone.id);
                        }}
                        title="Duplicate element"
                        className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-yellow-400 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {pagePreviews.length > 1 && (
                        <button
                          type="button"
                          onClick={handleCopyToAllPages}
                          title="Mirror to all pages"
                          className="px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-yellow-400 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Layers className="w-3 h-3" />
                          <span>All</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setElements((prev) => prev.filter((e) => e.id !== selectedElement.id));
                          setSelectedId(null);
                        }}
                        title="Delete element"
                        className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {!selectedElement ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {sourceFile
                        ? 'Use the toolbar above the page (+ Text, + Picture, Highlight, Whiteout, Freehand Ink) or click any overlay on the page to edit size, font, color, or press Delete to remove.'
                        : 'Open a PDF to start editing, or pick "Word / Img / PPT / XLS" above to convert & open another file format straight into this workspace.'}
                    </p>
                    {!sourceFile && (
                      <div className="space-y-3 pt-1">
                        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/50 p-3 space-y-2.5">
                          <p className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
                            Quick Start Guide
                          </p>
                          <ol className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400 leading-snug">
                            <li className="flex items-start gap-2.5">
                              <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                                1
                              </span>
                              <span>Open a PDF or convert a Word, image, PPT, or Excel file.</span>
                            </li>
                            <li className="flex items-start gap-2.5">
                              <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                                2
                              </span>
                              <span>Hover any tool in the top toolbar to add text, images, highlights, whiteout, or ink.</span>
                            </li>
                            <li className="flex items-start gap-2.5">
                              <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                                3
                              </span>
                              <span>Export your edited PDF locally with zero watermarks.</span>
                            </li>
                          </ol>
                        </div>
                        <button
                          type="button"
                          onClick={() => pdfInputRef.current?.click()}
                          className="w-full py-2.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Open PDF Document</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : selectedElement.kind === 'text' ? (
                  <div className="space-y-3 text-xs">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-semibold text-zinc-500">Text Content</span>
                        <FieldPreviewButton
                          visible={Boolean(dirtyFields[`${selectedElement.id}-text`]) && Boolean(onPreviewDocument)}
                          loading={isPreviewingField}
                          onClick={() => void handlePreviewCanvasEdits()}
                        />
                      </div>
                      <textarea
                        ref={textAreaRef}
                        rows={3}
                        value={selectedElement.text}
                        onChange={(e) => {
                          updateSelected((el) => (el.kind === 'text' ? { ...el, text: e.target.value } : el));
                          markDirty(`${selectedElement.id}-text`);
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white focus:border-yellow-400 focus:outline-none"
                        placeholder="Type text here..."
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <div className="flex items-center justify-between gap-1 text-zinc-600 dark:text-zinc-400 mb-1">
                          <span>Font Size</span>
                          <div className="flex items-center gap-1.5">
                            <FieldPreviewButton
                              visible={Boolean(dirtyFields[`${selectedElement.id}-fontSize`]) && Boolean(onPreviewDocument)}
                              loading={isPreviewingField}
                              onClick={() => void handlePreviewCanvasEdits()}
                            />
                            <span className="font-mono font-bold tabular-nums">{selectedElement.fontSize}pt</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min="8"
                          max="72"
                          value={selectedElement.fontSize}
                          onChange={(e) => {
                            updateSelected((el) =>
                              el.kind === 'text' ? { ...el, fontSize: Number(e.target.value) } : el
                            );
                            markDirty(`${selectedElement.id}-fontSize`);
                          }}
                          className="w-full accent-yellow-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between gap-1 text-zinc-600 dark:text-zinc-400 mb-1">
                          <span>Width</span>
                          <div className="flex items-center gap-1.5">
                            <FieldPreviewButton
                              visible={Boolean(dirtyFields[`${selectedElement.id}-width`]) && Boolean(onPreviewDocument)}
                              loading={isPreviewingField}
                              onClick={() => void handlePreviewCanvasEdits()}
                            />
                            <span className="font-mono font-bold tabular-nums">
                              {Math.round(selectedElement.widthFraction * 100)}%
                            </span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="92"
                          value={Math.round(selectedElement.widthFraction * 100)}
                          onChange={(e) => {
                            updateSelected((el) =>
                              el.kind === 'text'
                                ? { ...el, widthFraction: Number(e.target.value) / 100 }
                                : el
                            );
                            markDirty(`${selectedElement.id}-width`);
                          }}
                          className="w-full accent-yellow-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-zinc-500">Font &amp; Alignment</span>
                        <FieldPreviewButton
                          visible={Boolean(dirtyFields[`${selectedElement.id}-style`]) && Boolean(onPreviewDocument)}
                          loading={isPreviewingField}
                          onClick={() => void handlePreviewCanvasEdits()}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          value={selectedElement.fontFamily}
                          onChange={(e) => {
                            updateSelected((el) =>
                              el.kind === 'text'
                                ? { ...el, fontFamily: e.target.value as PdfEditorFont }
                                : el
                            );
                            markDirty(`${selectedElement.id}-style`);
                          }}
                          className="px-2 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-xs"
                        >
                          <option value="helvetica">Sans</option>
                          <option value="times">Serif</option>
                          <option value="courier">Mono</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => {
                            updateSelected((el) => (el.kind === 'text' ? { ...el, bold: !el.bold } : el));
                            markDirty(`${selectedElement.id}-style`);
                          }}
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            selectedElement.bold
                              ? 'bg-yellow-400 text-black border-yellow-400'
                              : 'border-zinc-200 dark:border-zinc-800'
                          }`}
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateSelected((el) =>
                              el.kind === 'text' ? { ...el, italic: !el.italic } : el
                            );
                            markDirty(`${selectedElement.id}-style`);
                          }}
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            selectedElement.italic
                              ? 'bg-yellow-400 text-black border-yellow-400'
                              : 'border-zinc-200 dark:border-zinc-800'
                          }`}
                        >
                          <Italic className="w-3.5 h-3.5" />
                        </button>

                        {(['left', 'center', 'right'] as const).map((al) => (
                          <button
                            key={al}
                            type="button"
                            onClick={() => {
                              updateSelected((el) => (el.kind === 'text' ? { ...el, align: al } : el));
                              markDirty(`${selectedElement.id}-style`);
                            }}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              selectedElement.align === al
                                ? 'bg-yellow-400 text-black border-yellow-400'
                                : 'border-zinc-200 dark:border-zinc-800'
                            }`}
                          >
                            {al === 'left' ? (
                              <AlignLeft className="w-3.5 h-3.5" />
                            ) : al === 'center' ? (
                              <AlignCenter className="w-3.5 h-3.5" />
                            ) : (
                              <AlignRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-zinc-500">Ink &amp; Background</span>
                        <FieldPreviewButton
                          visible={Boolean(dirtyFields[`${selectedElement.id}-colors`]) && Boolean(onPreviewDocument)}
                          loading={isPreviewingField}
                          onClick={() => void handlePreviewCanvasEdits()}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-zinc-500">Ink</span>
                          <input
                            type="color"
                            value={selectedElement.color}
                            onChange={(e) => {
                              updateSelected((el) =>
                                el.kind === 'text' ? { ...el, color: e.target.value } : el
                              );
                              markDirty(`${selectedElement.id}-colors`);
                            }}
                            className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          {[
                            { label: 'Clear', val: 'transparent' },
                            { label: 'White', val: '#ffffff' },
                            { label: 'Highlight', val: '#fef08a' },
                          ].map((bg) => (
                            <button
                              key={bg.label}
                              type="button"
                              onClick={() => {
                                updateSelected((el) =>
                                  el.kind === 'text' ? { ...el, backgroundColor: bg.val } : el
                                );
                                markDirty(`${selectedElement.id}-colors`);
                              }}
                              className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                                selectedElement.backgroundColor === bg.val
                                  ? 'border-yellow-400 bg-yellow-400/15 font-bold'
                                  : 'border-zinc-200 dark:border-zinc-800'
                              }`}
                            >
                              {bg.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : selectedElement.kind === 'image' ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-600 dark:text-zinc-400 truncate">
                        {selectedElement.label}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <FieldPreviewButton
                          visible={Boolean(dirtyFields[`${selectedElement.id}-rotate`]) && Boolean(onPreviewDocument)}
                          loading={isPreviewingField}
                          onClick={() => void handlePreviewCanvasEdits()}
                        />
                        <button
                          type="button"
                          onClick={handleRotateSelectedPicture}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-yellow-400 font-semibold cursor-pointer shrink-0"
                        >
                          <RotateCw className="w-3 h-3" />
                          <span>Rotate 90°</span>
                        </button>
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-400 mb-1">
                        <span>Width</span>
                        <div className="flex items-center gap-1.5">
                          <FieldPreviewButton
                            visible={Boolean(dirtyFields[`${selectedElement.id}-width`]) && Boolean(onPreviewDocument)}
                            loading={isPreviewingField}
                            onClick={() => void handlePreviewCanvasEdits()}
                          />
                          <span className="font-mono font-bold tabular-nums">
                            {Math.round(selectedElement.widthFraction * 100)}%
                          </span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min="8"
                        max="92"
                        value={Math.round(selectedElement.widthFraction * 100)}
                        onChange={(e) => {
                          const newW = Number(e.target.value) / 100;
                          updateSelected((el) => {
                            if (el.kind !== 'image') return el;
                            const ratio = el.heightFraction / Math.max(0.05, el.widthFraction);
                            return {
                              ...el,
                              widthFraction: newW,
                              heightFraction: Math.min(0.9, Math.max(0.04, newW * ratio)),
                            };
                          });
                          markDirty(`${selectedElement.id}-width`);
                        }}
                        className="w-full accent-yellow-400 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-400 mb-1">
                        <span>Opacity</span>
                        <div className="flex items-center gap-1.5">
                          <FieldPreviewButton
                            visible={Boolean(dirtyFields[`${selectedElement.id}-opacity`]) && Boolean(onPreviewDocument)}
                            loading={isPreviewingField}
                            onClick={() => void handlePreviewCanvasEdits()}
                          />
                          <span className="font-mono font-bold tabular-nums">
                            {Math.round(selectedElement.opacity * 100)}%
                          </span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min="15"
                        max="100"
                        value={Math.round(selectedElement.opacity * 100)}
                        onChange={(e) => {
                          updateSelected((el) =>
                            el.kind === 'image'
                              ? { ...el, opacity: Number(e.target.value) / 100 }
                              : el
                          );
                          markDirty(`${selectedElement.id}-opacity`);
                        }}
                        className="w-full accent-yellow-400 cursor-pointer"
                      />
                    </div>
                  </div>
                ) : selectedElement.kind === 'shape' ? (
                  <div className="space-y-3 text-xs">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-semibold text-zinc-500">Shape Style</span>
                        <FieldPreviewButton
                          visible={Boolean(dirtyFields[`${selectedElement.id}-kind`]) && Boolean(onPreviewDocument)}
                          loading={isPreviewingField}
                          onClick={() => void handlePreviewCanvasEdits()}
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'highlight' as const, label: 'Highlight', fill: '#facc15', op: 0.38 },
                          { id: 'redact' as const, label: 'Whiteout', fill: '#ffffff', op: 1 },
                          { id: 'outline' as const, label: 'Outline', fill: 'transparent', op: 1 },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              updateSelected((el) =>
                                el.kind === 'shape'
                                  ? { ...el, shapeKind: opt.id, fillColor: opt.fill, opacity: opt.op }
                                  : el
                              );
                              markDirty(`${selectedElement.id}-kind`);
                            }}
                            className={`py-1.5 px-2 rounded-lg border font-semibold cursor-pointer ${
                              selectedElement.shapeKind === opt.id
                                ? 'border-yellow-400 bg-yellow-400/15'
                                : 'border-zinc-200 dark:border-zinc-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-600 dark:text-zinc-400">
                        {selectedElement.shapeKind === 'outline' ? 'Border Color' : 'Fill Color'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <FieldPreviewButton
                          visible={Boolean(dirtyFields[`${selectedElement.id}-color`]) && Boolean(onPreviewDocument)}
                          loading={isPreviewingField}
                          onClick={() => void handlePreviewCanvasEdits()}
                        />
                        <input
                          type="color"
                          value={
                            selectedElement.shapeKind === 'outline'
                              ? selectedElement.strokeColor
                              : selectedElement.fillColor === 'transparent'
                              ? '#ffffff'
                              : selectedElement.fillColor
                          }
                          onChange={(e) => {
                            updateSelected((el) =>
                              el.kind === 'shape'
                                ? el.shapeKind === 'outline'
                                  ? { ...el, strokeColor: e.target.value }
                                  : { ...el, fillColor: e.target.value }
                                : el
                            );
                            markDirty(`${selectedElement.id}-color`);
                          }}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-400 mb-1">
                        <span>Opacity</span>
                        <div className="flex items-center gap-1.5">
                          <FieldPreviewButton
                            visible={Boolean(dirtyFields[`${selectedElement.id}-opacity`]) && Boolean(onPreviewDocument)}
                            loading={isPreviewingField}
                            onClick={() => void handlePreviewCanvasEdits()}
                          />
                          <span className="font-mono font-bold tabular-nums">
                            {Math.round(selectedElement.opacity * 100)}%
                          </span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min="15"
                        max="100"
                        value={Math.round(selectedElement.opacity * 100)}
                        onChange={(e) => {
                          updateSelected((el) =>
                            el.kind === 'shape'
                              ? { ...el, opacity: Number(e.target.value) / 100 }
                              : el
                          );
                          markDirty(`${selectedElement.id}-opacity`);
                        }}
                        className="w-full accent-yellow-400 cursor-pointer"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-semibold text-zinc-500">
                          Stamp Text
                        </label>
                        <FieldPreviewButton
                          visible={Boolean(dirtyFields[`${selectedElement.id}-text`]) && Boolean(onPreviewDocument)}
                          loading={isPreviewingField}
                          onClick={() => void handlePreviewCanvasEdits()}
                        />
                      </div>
                      <input
                        type="text"
                        value={selectedElement.text}
                        onChange={(e) => {
                          updateSelected((el) => (el.kind === 'stamp' ? { ...el, text: e.target.value } : el));
                          markDirty(`${selectedElement.id}-text`);
                        }}
                        className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 font-mono font-bold uppercase"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-semibold text-zinc-500">
                          Date / Subtext (Optional)
                        </label>
                        <div className="flex items-center gap-2">
                          <FieldPreviewButton
                            visible={Boolean(dirtyFields[`${selectedElement.id}-subtext`]) && Boolean(onPreviewDocument)}
                            loading={isPreviewingField}
                            onClick={() => void handlePreviewCanvasEdits()}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              updateSelected((el) =>
                                el.kind === 'stamp'
                                  ? {
                                      ...el,
                                      subtext: new Date().toLocaleDateString('en-GB', {
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric',
                                      }),
                                    }
                                  : el
                              );
                              markDirty(`${selectedElement.id}-subtext`);
                            }}
                            className="text-[11px] font-semibold text-amber-600 dark:text-yellow-400 hover:underline cursor-pointer"
                          >
                            Insert Today
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={selectedElement.subtext || ''}
                        placeholder="e.g. BY PAPERLINK · 28 NOV 2026"
                        onChange={(e) => {
                          updateSelected((el) => (el.kind === 'stamp' ? { ...el, subtext: e.target.value } : el));
                          markDirty(`${selectedElement.id}-subtext`);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 font-mono text-[11px] uppercase"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[11px] font-semibold text-zinc-500">
                            Stamp Style
                          </label>
                          <FieldPreviewButton
                            visible={Boolean(dirtyFields[`${selectedElement.id}-shape`]) && Boolean(onPreviewDocument)}
                            loading={isPreviewingField}
                            onClick={() => void handlePreviewCanvasEdits()}
                          />
                        </div>
                        <select
                          value={selectedElement.shape || 'double-rect'}
                          onChange={(e) => {
                            updateSelected((el) =>
                              el.kind === 'stamp'
                                ? { ...el, shape: e.target.value as PdfStampEditElement['shape'] }
                                : el
                            );
                            markDirty(`${selectedElement.id}-shape`);
                          }}
                          className="w-full px-2 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-[11px] cursor-pointer"
                        >
                          <option value="double-rect">Double Frame</option>
                          <option value="rect">Clean Box</option>
                          <option value="round">Circular Seal</option>
                          <option value="solid-badge">Solid Badge</option>
                        </select>
                      </div>
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[11px] font-semibold text-zinc-500">
                            Angle ({selectedElement.rotationDeg ?? 0}°)
                          </label>
                          <FieldPreviewButton
                            visible={Boolean(dirtyFields[`${selectedElement.id}-angle`]) && Boolean(onPreviewDocument)}
                            loading={isPreviewingField}
                            onClick={() => void handlePreviewCanvasEdits()}
                          />
                        </div>
                        <input
                          type="range"
                          min={-35}
                          max={35}
                          step={1}
                          value={selectedElement.rotationDeg ?? 0}
                          onChange={(e) => {
                            updateSelected((el) =>
                              el.kind === 'stamp' ? { ...el, rotationDeg: Number(e.target.value) } : el
                            );
                            markDirty(`${selectedElement.id}-angle`);
                          }}
                          className="w-full accent-yellow-400 cursor-pointer mt-2"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-semibold text-zinc-500">
                          Ink Opacity ({Math.round((selectedElement.opacity ?? 0.92) * 100)}%)
                        </label>
                        <FieldPreviewButton
                          visible={Boolean(dirtyFields[`${selectedElement.id}-opacity`]) && Boolean(onPreviewDocument)}
                          loading={isPreviewingField}
                          onClick={() => void handlePreviewCanvasEdits()}
                        />
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={1}
                        step={0.05}
                        value={selectedElement.opacity ?? 0.92}
                        onChange={(e) => {
                          updateSelected((el) =>
                            el.kind === 'stamp' ? { ...el, opacity: Number(e.target.value) } : el
                          );
                          markDirty(`${selectedElement.id}-opacity`);
                        }}
                        className="w-full accent-yellow-400 cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-zinc-500">Stamp Color &amp; Preset</span>
                        <FieldPreviewButton
                          visible={Boolean(dirtyFields[`${selectedElement.id}-color`]) && Boolean(onPreviewDocument)}
                          loading={isPreviewingField}
                          onClick={() => void handlePreviewCanvasEdits()}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {STAMP_PRESETS.map((st) => (
                          <button
                            key={st.text}
                            type="button"
                            onClick={() => {
                              updateSelected((el) =>
                                el.kind === 'stamp' ? { ...el, text: st.text, color: st.color } : el
                              );
                              markDirty(`${selectedElement.id}-color`);
                            }}
                            className="w-5 h-5 rounded-md border border-zinc-400 cursor-pointer"
                            style={{ backgroundColor: st.color }}
                            title={st.text}
                          />
                        ))}
                        <input
                          type="color"
                          value={selectedElement.color}
                          onChange={(e) => {
                            updateSelected((el) => (el.kind === 'stamp' ? { ...el, color: e.target.value } : el));
                            markDirty(`${selectedElement.id}-color`);
                          }}
                          className="w-6 h-6 rounded border border-zinc-300 cursor-pointer bg-transparent"
                          title="Custom ink color"
                        />
                      </div>
                    </div>
                    {pagePreviews.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const clones: PdfStampEditElement[] = [];
                          for (let p = 1; p <= pagePreviews.length; p++) {
                            if (p === selectedElement.pageNumber) continue;
                            clones.push({
                              ...selectedElement,
                              id: `stm_${Date.now()}_${p}_${Math.random().toString(36).slice(2, 5)}`,
                              pageNumber: p,
                            });
                          }
                          if (clones.length > 0) {
                            setElements((prev) => [...prev, ...clones]);
                            setLastSavedStatus(`Stamp copied to all ${pagePreviews.length} pages`);
                            markDirty('canvas-stage');
                          }
                        }}
                        className="w-full py-1.5 px-2.5 rounded-lg border border-yellow-400/50 bg-yellow-400/10 text-amber-800 dark:text-yellow-300 font-bold text-[11px] cursor-pointer"
                      >
                        Duplicate Stamp to All {pagePreviews.length} Pages
                      </button>
                    )}
                  </div>
                )}

                {pageElements.length > 0 && (
                  <div className="pt-2.5 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                      Page {currentPage} Overlays ({pageElements.length})
                    </span>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {pageElements.map((el) => (
                        <button
                          key={el.id}
                          type="button"
                          onClick={() => setSelectedId(el.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between cursor-pointer ${
                            el.id === selectedId
                              ? 'bg-blue-50 dark:bg-blue-950/40 border border-blue-500 font-semibold text-blue-900 dark:text-blue-100'
                              : 'bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <span className="truncate">
                            {el.kind === 'text'
                              ? `Text: ${el.text}`
                              : el.kind === 'image'
                              ? `Picture: ${el.label}`
                              : el.kind === 'stamp'
                              ? `Stamp: ${el.text}`
                              : `Shape (${el.shapeKind})`}
                          </span>
                          <span className="text-[10px] font-mono opacity-75 shrink-0 ml-2">
                            {el.kind}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {elements.length > 0 && (
                  <button
                    type="button"
                    disabled={isWorking}
                    onClick={() => void handleExportOrSavePdf('bake')}
                    className="w-full py-2 px-3 rounded-lg bg-zinc-900 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 text-white dark:text-zinc-950 font-semibold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Commit {elements.length} Overlay(s) into PDF</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* MAIN STAGE: INTERACTIVE DARKROOM PASTEBOARD */}
        <section className="lg:order-1 flex-1 min-w-0 flex flex-col bg-[#e5e7ec] dark:bg-[#0d0f14] lg:h-full lg:overflow-hidden">
          {!sourceFile ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 sm:p-10 min-h-[380px]">
              <div
                onClick={() => pdfInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleLoadPdf(f);
                }}
                className="w-full max-w-md bg-white dark:bg-[#16181f] border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-2xl p-8 sm:p-10 text-center cursor-pointer transition-colors shadow-sm"
              >
                <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3.5">
                  <Upload className="w-6 h-6" />
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">
                  Open or drop a PDF to start editing
                </h3>
                <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Add text, images, highlights, whiteout, signatures, or run PDF tools right on your canvas.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                    <FileUp className="w-3.5 h-3.5" />
                    Choose PDF
                  </span>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSidebarSection('import-office');
                      setInspectorOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    Import Word / Image / PPT
                  </button>
                </div>
                <p className="mt-4 text-[11px] text-zinc-500 dark:text-zinc-400 inline-flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>100% browser-private · Never uploaded</span>
                </p>
              </div>
              <div className="w-full max-w-md">
                <ToolEmptyHint
                  steps={[
                    'Drop or choose a PDF (or Word / image)',
                    'Add text, signatures, ink, or highlights',
                    'Export edited PDF with zero watermarks',
                  ]}
                  note="Runs locally in browser"
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Scrollable Darkroom Drafting Canvas */}
              <div
                className="flex-1 min-h-0 overflow-auto p-4 sm:p-6 flex items-start justify-center"
                style={{
                  backgroundImage:
                    'radial-gradient(circle, rgba(100,116,139,0.22) 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setSelectedId(null);
                }}
              >
                <div
                  ref={canvasHostRef}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setSelectedId(null);
                  }}
                  className="relative inline-block shadow-[0_20px_50px_-15px_rgba(0,0,0,0.45)] ring-1 ring-black/10 dark:ring-white/10 bg-white select-none touch-none my-auto"
                >
                  <img
                    src={pagePreviews[currentPage - 1]}
                    alt={`PDF page ${currentPage}`}
                    style={{
                      maxHeight: `${Math.round(620 * (canvasZoom / 100))}px`,
                    }}
                    className="w-auto max-w-none block pointer-events-none select-none"
                  />

                  {pageElements.map((el) => {
                    const isSelected = el.id === selectedId;
                    const previewFontPx =
                      el.kind === 'text' ? Math.max(7, el.fontSize * (canvasWidthPx / 595)) : 12;

                    return (
                      <div
                        key={el.id}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedId(el.id);
                          dragStateRef.current = {
                            id: el.id,
                            mode: 'move',
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: el.xFraction,
                            origY: el.yFraction,
                            origW: el.widthFraction,
                            origH: el.heightFraction,
                            kind: el.kind,
                            lockAspect: false,
                          };
                        }}
                        onDoubleClick={() => {
                          setSidebarSection('canvas');
                          if (el.kind === 'text') textAreaRef.current?.focus();
                        }}
                        style={{
                          left: `${el.xFraction * 100}%`,
                          top: `${el.yFraction * 100}%`,
                          width: `${el.widthFraction * 100}%`,
                          height: `${el.heightFraction * 100}%`,
                        }}
                        className={`absolute cursor-move transition-shadow ${
                          isSelected
                            ? 'ring-2 ring-blue-500 shadow-md z-20'
                            : 'hover:ring-1 hover:ring-blue-400/80 z-10'
                        }`}
                      >
                        {el.kind === 'text' && (
                          <div
                            style={{
                              fontSize: `${previewFontPx}px`,
                              lineHeight: 1.25,
                              color: el.color,
                              backgroundColor:
                                el.backgroundColor === 'transparent' ? 'transparent' : el.backgroundColor,
                              fontWeight: el.bold ? 700 : 400,
                              fontStyle: el.italic ? 'italic' : 'normal',
                              textAlign: el.align,
                              fontFamily:
                                el.fontFamily === 'times'
                                  ? 'Georgia, serif'
                                  : el.fontFamily === 'courier'
                                  ? 'monospace'
                                  : 'sans-serif',
                            }}
                            className="w-full h-full overflow-hidden p-[2px] whitespace-pre-wrap break-words"
                          >
                            {el.text || 'Empty text'}
                          </div>
                        )}

                        {el.kind === 'image' && (
                          <img
                            src={el.dataUrl}
                            alt={el.label}
                            style={{ opacity: el.opacity }}
                            className="w-full h-full object-fill pointer-events-none"
                          />
                        )}

                        {el.kind === 'shape' && (
                          <div
                            style={{
                              backgroundColor:
                                el.shapeKind === 'outline' ? 'transparent' : el.fillColor,
                              border:
                                el.shapeKind === 'outline'
                                  ? `${el.strokeWidth}px solid ${el.strokeColor}`
                                  : 'none',
                              opacity: el.opacity,
                            }}
                            className="w-full h-full"
                          />
                        )}

                        {el.kind === 'stamp' && (
                          <div
                            style={{
                              borderColor: el.color,
                              color: el.shape === 'solid-badge' ? '#ffffff' : el.color,
                              backgroundColor:
                                el.shape === 'solid-badge' ? el.color : 'rgba(255,255,255,0.9)',
                              opacity: el.opacity ?? 0.92,
                              transform: el.rotationDeg ? `rotate(${el.rotationDeg}deg)` : undefined,
                              borderRadius: el.shape === 'round' ? '9999px' : '6px',
                              outline:
                                el.shape === 'double-rect' || el.shape === 'round'
                                  ? `1.5px solid ${el.color}`
                                  : undefined,
                              outlineOffset: '-5px',
                            }}
                            className="w-full h-full border-2 flex flex-col items-center justify-center font-extrabold font-mono tracking-wider px-2 text-center select-none overflow-hidden"
                          >
                            <span className="text-xs leading-tight truncate max-w-full">
                              {el.text.toUpperCase()}
                            </span>
                            {el.subtext && (
                              <span className="text-[11px] font-bold opacity-85 leading-tight truncate max-w-full mt-0.5">
                                {el.subtext.toUpperCase()}
                              </span>
                            )}
                          </div>
                        )}

                        {isSelected && (
                          <div
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              dragStateRef.current = {
                                id: el.id,
                                mode: 'resize',
                                startX: e.clientX,
                                startY: e.clientY,
                                origX: el.xFraction,
                                origY: el.yFraction,
                                origW: el.widthFraction,
                                origH: el.heightFraction,
                                origFontSize: el.kind === 'text' ? el.fontSize : undefined,
                                kind: el.kind,
                                lockAspect: el.kind === 'image',
                              };
                            }}
                            title="Drag corner to resize"
                            className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-[3px] bg-white border-2 border-blue-600 cursor-nwse-resize shadow-sm"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Horizontal Thumbnail Filmstrip for Multi-Page Jump */}
              {pagePreviews.length > 1 && showFilmstrip && (
                <div className="shrink-0 px-3 py-2 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#16181f] flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {pagePreviews.map((thumbUrl, idx) => {
                    const pNum = idx + 1;
                    const active = currentPage === pNum;
                    return (
                      <button
                        key={pNum}
                        type="button"
                        data-compact-control="true"
                        onClick={() => {
                          setCurrentPage(pNum);
                          setSelectedId(null);
                        }}
                        className={`shrink-0 rounded-md border p-0.5 transition-all cursor-pointer ${
                          active
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 ring-1 ring-blue-600'
                            : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400'
                        }`}
                      >
                        <img
                          src={thumbUrl}
                          alt={`Thumbnail page ${pNum}`}
                          className="h-12 w-auto rounded-[2px] object-contain bg-white"
                        />
                        <span className="block text-[10px] font-mono text-center mt-0.5 tabular-nums text-zinc-600 dark:text-zinc-300">
                          {pNum}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Compact Bottom Mobile Page & Status Bar */}
              <div className="shrink-0 px-3 py-1 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161c] flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                <span>
                  Page {currentPage} of {pagePreviews.length} · {pageElements.length} layer{pageElements.length === 1 ? '' : 's'}
                </span>
                <div className="flex md:hidden items-center gap-1">
                  <button
                    type="button"
                    data-compact-control="true"
                    disabled={currentPage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      setSelectedId(null);
                    }}
                    aria-label="Previous page"
                    className="p-1 rounded border border-zinc-200 dark:border-zinc-700 disabled:opacity-35"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-compact-control="true"
                    disabled={currentPage >= pagePreviews.length}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(pagePreviews.length, p + 1));
                      setSelectedId(null);
                    }}
                    aria-label="Next page"
                    className="p-1 rounded border border-zinc-200 dark:border-zinc-700 disabled:opacity-35"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="hidden md:inline font-mono">{canvasZoom}%</span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Freehand Ink Drawing Modal */}
      {showDrawModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => {
            isDrawingInkRef.current = false;
            setShowDrawModal(false);
            setHasDrawnInk(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                Draw Freehand Annotation / Signature
              </h3>
              <div className="flex items-center gap-2">
                {['#0f172a', '#dc2626', '#2563eb', '#16a34a'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    data-compact-control="true"
                    data-color-swatch="true"
                    aria-label={`Ink color ${c}`}
                    onClick={() => setDrawColor(c)}
                    className={`w-5 h-5 rounded-full cursor-pointer shrink-0 ${
                      drawColor === c ? 'ring-2 ring-blue-500 ring-offset-1' : 'border border-zinc-400'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <canvas
              ref={drawPadRef}
              width={440}
              height={180}
              onPointerDown={(e) => {
                const canvas = drawPadRef.current;
                if (!canvas) return;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore unsupported pointer capture
                }
                const rect = canvas.getBoundingClientRect();
                ctx.strokeStyle = drawColor;
                ctx.lineWidth = 3;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(
                  ((e.clientX - rect.left) / rect.width) * canvas.width,
                  ((e.clientY - rect.top) / rect.height) * canvas.height
                );
                isDrawingInkRef.current = true;
              }}
              onPointerMove={(e) => {
                if (!isDrawingInkRef.current || !drawPadRef.current) return;
                const canvas = drawPadRef.current;
                const ctx = canvas.getContext('2d');
                const rect = canvas.getBoundingClientRect();
                ctx?.lineTo(
                  ((e.clientX - rect.left) / rect.width) * canvas.width,
                  ((e.clientY - rect.top) / rect.height) * canvas.height
                );
                ctx?.stroke();
                setHasDrawnInk(true);
              }}
              onPointerUp={(e) => {
                isDrawingInkRef.current = false;
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // ignore
                }
              }}
              onPointerCancel={() => {
                isDrawingInkRef.current = false;
              }}
              onPointerLeave={() => {
                isDrawingInkRef.current = false;
              }}
              className="w-full h-44 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white touch-none cursor-crosshair"
            />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const ctx = drawPadRef.current?.getContext('2d');
                  if (ctx && drawPadRef.current) {
                    ctx.clearRect(0, 0, drawPadRef.current.width, drawPadRef.current.height);
                  }
                  setHasDrawnInk(false);
                }}
                className="text-xs text-zinc-500 hover:text-red-500 cursor-pointer"
              >
                Clear Canvas
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowDrawModal(false);
                    setHasDrawnInk(false);
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-400 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleInsertInkDrawing}
                  disabled={!hasDrawnInk}
                  className="px-4 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-black font-bold text-xs cursor-pointer"
                >
                  Insert onto Page
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <PdfEditorSpotlight
        isOpen={showEditorTour}
        onClose={() => setShowEditorTour(false)}
      />
    </div>
  );
};
