import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileText,
  Globe,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Menu,
  Mic,
  MicOff,
  Minimize2,
  Moon,
  PanelLeft,
  PanelRight,
  Paperclip,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  Square,
  Sun,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ChatMarkdown } from './ChatMarkdown';
import { ClipingPapersLogo } from './ClipingPapersLogo';
import { extractDocumentText } from '../services/documentParser';
import { fileToDownscaledBase64 } from '../services/aiProClient';
import { validateUploadedFiles } from '../services/fileValidation';
import {
  fitChatPayloadToBudget,
  isFallbackModel,
} from '../services/aiReliability';
import {
  ChatArtifactKind,
  ChatToolCallInput,
  ChatToolStep,
  executePaperLinkToolPipeline,
} from '../services/chatbotToolRunner';
import type { AppView } from './Navbar';
import type { PdfToolTab } from './PdfToolsPanel';
import type { ImageToolTab } from './ImageToolsPanel';

interface AiWorkspacePageProps {
  user: User | null;
  theme?: 'light' | 'dark';
  defaultSpeedMode?: 'balanced' | 'fast';
  onSpeedModeChange?: (mode: 'balanced' | 'fast') => void;
  onCloseAi: () => void;
  onNavigateView?: (view: AppView | 'batch' | 'library') => void;
  onOpenPdfTool?: (tool: PdfToolTab) => void;
  onOpenImageTool?: (tool: ImageToolTab) => void;
  onOpenDocInCoverStudio?: (file: File) => void;
  onUseImageAsCoverLogo?: (dataUrl: string) => void;
}

interface SourceLink {
  title: string;
  uri: string;
}

interface ExtractedBlock {
  id: string;
  title: string;
  language: string;
  code: string;
  isHtmlPreviewable: boolean;
}

interface WorkspaceGeneratedFileMeta {
  id: string;
  fileName: string;
  summary: string;
  kind: ChatArtifactKind;
  extension: string;
  sizeBytes: number;
  palette?: string[];
}

interface WorkspaceMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
  attachedNames?: string[];
  sources?: SourceLink[];
  modelUsed?: string;
  isFallback?: boolean;
  isError?: boolean;
  retryPrompt?: string;
  payloadNotice?: string;
  toolSteps?: ChatToolStep[];
  generatedFiles?: WorkspaceGeneratedFileMeta[];
}

interface WorkspaceAttachedFile {
  id: string;
  name: string;
  info: string;
  sizeBytes: number;
  extension: string;
  mimeType: string;
  kind: 'document' | 'image' | 'video';
  excerpt?: string;
  inlineBase64?: string;
  uploadedAt: number;
  isGeneratedOutput?: boolean;
}

type RightPanelItem =
  | {
      type: 'artifact';
      id: string;
      msgId: string;
      title: string;
      language: string;
      code: string;
      isHtmlPreviewable: boolean;
      createdAt: number;
    }
  | {
      type: 'file';
      id: string;
      title: string;
      file: WorkspaceAttachedFile;
      createdAt: number;
    };

interface WorkspaceConversation {
  id: string;
  title: string;
  pinned?: boolean;
  updatedAt: number;
  messages: WorkspaceMessage[];
  savedFiles?: WorkspaceAttachedFile[];
}

interface SuggestionItem {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
}

const STORAGE_KEY = 'paperlink_ai_workspace_v1';
const SUGGESTIONS_KEY = 'paperlink_ai_suggestions_v2';
const HANDOFF_PROMPT_KEY = 'paperlink_ai_handoff_prompt';

const DEFAULT_SUGGESTIONS: SuggestionItem[] = [
  {
    id: 'pl-pdf-summary',
    title: 'Analyze & summarize a PDF',
    subtitle: 'Executive brief, key points & Q&A',
    prompt:
      'Analyze the attached document and deliver an executive brief, bulleted key takeaways, action items, and 5 likely review questions with answers.',
  },
  {
    id: 'pl-cover-studio',
    title: 'Draft a QR Cover Page brief',
    subtitle: 'Title, subtitle & abstract for Cover Studio',
    prompt:
      'Write a sharp Cover Studio cover-page package for a university capstone report on Smart Campus IoT: main title, subtitle, department header, document ID, and a concise 80-word abstract.',
  },
  {
    id: 'pl-cv-ats',
    title: 'Rewrite CV bullets & ATS score',
    subtitle: 'STAR-method impact for CV Designer',
    prompt:
      'Rewrite these resume bullets using strong action verbs and measurable results, then score them for ATS readiness: "Worked on React frontend", "Fixed backend bugs", "Helped team deploy updates".',
  },
  {
    id: 'pl-assignment',
    title: 'Solve assignment step-by-step',
    subtitle: 'Clear proofs & boxed final answers',
    prompt:
      'Explain and solve step by step, ending with clear boxed final answers: Find the derivative, critical points, and local extrema of f(x) = x^3 - 6x^2 + 9x + 2.',
  },
  {
    id: 'pl-humanize',
    title: 'Polish & humanize document text',
    subtitle: 'Grammar, clarity & natural flow',
    prompt:
      'Fix grammar, remove robotic phrasing, and humanize this paragraph while preserving its academic meaning: "In the contemporary era, the utilization of cloud-based document management facilitates enhanced operational efficiency for students."',
  },
  {
    id: 'pl-certificate-html',
    title: 'Generate certificate or HTML UI',
    subtitle: 'Live preview artifact on the right',
    prompt:
      'Build a responsive single-file HTML/CSS Certificate of Achievement layout for PaperLink Academy with clean gold-and-navy borders, recipient placeholder, date, and a QR verification block.',
  },
];

function extractCodeBlocks(markdown: string, messageId: string): ExtractedBlock[] {
  const blocks: ExtractedBlock[] = [];
  const regex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(markdown)) !== null) {
    const lang = (match[1] || 'text').trim().toLowerCase();
    const code = (match[2] || '').trim();
    if (!code) continue;
    idx += 1;
    const isHtml =
      lang === 'html' ||
      lang === 'htm' ||
      lang === 'svg' ||
      (lang === 'xml' && code.startsWith('<svg')) ||
      code.startsWith('<!doctype html') ||
      code.startsWith('<!DOCTYPE html') ||
      code.startsWith('<html');

    let title = `${lang.toUpperCase()} Snippet ${idx}`;
    const titleMatch = code.match(/<title>([^<]{2,60})<\/title>/i);
    if (titleMatch?.[1]) {
      title = titleMatch[1].trim();
    } else if (isHtml) {
      title = lang === 'svg' ? `SVG Graphic ${idx}` : `HTML Preview ${idx}`;
    }

    blocks.push({
      id: `${messageId}_blk_${idx}`,
      title,
      language: lang || 'text',
      code,
      isHtmlPreviewable: isHtml,
    });
  }

  return blocks;
}

function getFileExtensionForLang(lang: string): string {
  const map: Record<string, string> = {
    html: 'html',
    htm: 'html',
    svg: 'svg',
    css: 'css',
    js: 'js',
    javascript: 'js',
    ts: 'ts',
    typescript: 'ts',
    tsx: 'tsx',
    jsx: 'jsx',
    py: 'py',
    python: 'py',
    java: 'java',
    cpp: 'cpp',
    c: 'c',
    json: 'json',
    sql: 'sql',
    sh: 'sh',
    bash: 'sh',
    md: 'md',
    markdown: 'md',
    yaml: 'yaml',
    yml: 'yaml',
    xml: 'xml',
  };
  return map[lang.toLowerCase()] || 'txt';
}

function deriveTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').replace(/[#*`>_~]/g, '').trim();
  if (!clean) return 'New conversation';
  return clean.length > 44 ? `${clean.slice(0, 44).trim()}…` : clean;
}

function formatShortDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getGreeting(name?: string | null): string {
  const hr = new Date().getHours();
  const first = name ? name.trim().split(/\s+/)[0] : '';
  const salutation =
    hr < 5
      ? 'Late-night focus'
      : hr < 12
        ? 'Good morning'
        : hr < 17
          ? 'Good afternoon'
          : 'Good evening';
  return first ? `${salutation}, ${first}` : `${salutation}. What shall we work on?`;
}

function loadSavedConversations(): WorkspaceConversation[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (c) => c && typeof c.id === 'string' && Array.isArray(c.messages)
      );
    }
  } catch {
    // Ignore storage issues
  }
  return [];
}

function loadSavedSuggestions(): SuggestionItem[] {
  try {
    const raw = window.localStorage.getItem(SUGGESTIONS_KEY);
    if (!raw) return DEFAULT_SUGGESTIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === DEFAULT_SUGGESTIONS.length) {
      return parsed;
    }
  } catch {
    // Ignore storage issues
  }
  return DEFAULT_SUGGESTIONS;
}

/** Static Double PaperLink emblem: paired overlapping cobalt-blue & gold paper badges */
const PaperLinkDoubleLogo: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  dark?: boolean;
  className?: string;
}> = ({ size = 'sm', dark = true, className = '' }) => {
  const dims = {
    xs: { wrap: 'h-5 w-6', card: 'h-4 w-4 rounded-[5px]', svg: 11, shift: 'translate-x-1.5 -translate-y-0.5' },
    sm: { wrap: 'h-7 w-9', card: 'h-6 w-6 rounded-lg', svg: 15, shift: 'translate-x-2.5 -translate-y-0.5' },
    md: { wrap: 'h-10 w-12', card: 'h-8 w-8 rounded-xl', svg: 20, shift: 'translate-x-3.5 -translate-y-1' },
    lg: { wrap: 'h-12 w-16', card: 'h-10 w-10 rounded-xl', svg: 24, shift: 'translate-x-5 -translate-y-1' },
  }[size];

  const backSheetStyle = dark
    ? 'bg-gradient-to-br from-blue-500 via-blue-600 to-cyan-500 border-cyan-300/60 shadow-[0_6px_18px_-4px_rgba(56,189,248,0.45)]'
    : 'bg-gradient-to-br from-yellow-300 via-yellow-400 to-amber-400 border-amber-500/40 shadow-[0_6px_14px_-4px_rgba(234,179,8,0.4)]';

  const frontSheetStyle = dark
    ? 'bg-gradient-to-b from-yellow-300 via-yellow-400 to-amber-400 border-yellow-200/80 shadow-[0_8px_20px_-4px_rgba(250,204,21,0.45)]'
    : 'bg-gradient-to-br from-blue-800 via-blue-600 to-sky-500 border-blue-400/70 shadow-[0_8px_20px_-4px_rgba(37,99,235,0.4)]';

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center ${dims.wrap} ${className}`}
    >
      {/* Back tilted PaperLink badge */}
      <span
        className={`absolute left-0 top-1/2 -translate-y-1/2 -rotate-10 flex items-center justify-center border ${dims.card} ${backSheetStyle}`}
      >
        <svg width={dims.svg} height={dims.svg} viewBox="0 0 24 24" fill="none">
          <rect
            x="5"
            y="4"
            width="14"
            height="16"
            rx="2.5"
            fill="white"
            fillOpacity={dark ? '0.92' : '0.95'}
            stroke="#0f172a"
            strokeWidth="1.6"
          />
          <line x1="8.2" y1="9.5" x2="15.8" y2="9.5" stroke="#0f172a" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="8.2" y1="13" x2="14.2" y2="13" stroke="#0f172a" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </span>

      {/* Front crisp PaperLink badge */}
      <span
        className={`relative z-10 rotate-6 ${dims.shift} flex items-center justify-center border ${dims.card} ${frontSheetStyle}`}
      >
        <svg width={dims.svg} height={dims.svg} viewBox="0 0 24 24" fill="none">
          <rect
            x="4.5"
            y="4"
            width="13.5"
            height="16"
            rx="2.4"
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="1.65"
          />
          <line x1="7.5" y1="9.2" x2="14.6" y2="9.2" stroke="#0f172a" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="7.5" y1="12.6" x2="13.8" y2="12.6" stroke="#0f172a" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="7.5" y1="16" x2="12.2" y2="16" stroke="#2563eb" strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M15.6 8.6V4.6C15.6 3.4 16.55 2.45 17.75 2.45C18.95 2.45 19.9 3.4 19.9 4.6V9.2C19.9 10 19.25 10.65 18.45 10.65C17.65 10.65 17 10 17 9.2V5.1"
            stroke={dark ? '#0f172a' : '#facc15'}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
};

export const AiWorkspacePage: React.FC<AiWorkspacePageProps> = ({
  user,
  theme = 'dark',
  defaultSpeedMode = 'balanced',
  onSpeedModeChange,
  onCloseAi,
  onNavigateView,
  onOpenPdfTool,
  onOpenImageTool,
  onOpenDocInCoverStudio,
  onUseImageAsCoverLogo,
}) => {
  // Default to dark warm-charcoal matching the reference screenshot, with instant toggle
  const [workspaceDark, setWorkspaceDark] = useState<boolean>(true);
  const [conversations, setConversations] = useState<WorkspaceConversation[]>(() =>
    typeof window !== 'undefined' ? loadSavedConversations() : []
  );
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>(() =>
    typeof window !== 'undefined' ? loadSavedSuggestions() : DEFAULT_SUGGESTIONS
  );
  const [draggingSugId, setDraggingSugId] = useState<string | null>(null);

  const [speedMode, setSpeedMode] = useState<'balanced' | 'fast'>(defaultSpeedMode);
  const [input, setInput] = useState<string>(() => {
    try {
      const handoff = window.sessionStorage.getItem(HANDOFF_PROMPT_KEY);
      if (handoff) {
        window.sessionStorage.removeItem(HANDOFF_PROMPT_KEY);
        return handoff;
      }
    } catch {
      // ignore
    }
    return '';
  });
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [execStatus, setExecStatus] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Voice dictation
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Sidebar & Panels
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [isMobileView, setIsMobileView] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );
  const [sidebarWidth, setSidebarWidth] = useState<number>(260);
  const [pinnedExpanded, setPinnedExpanded] = useState(true);
  const [recentsExpanded, setRecentsExpanded] = useState(true);

  // Search & Artifacts modals
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [artifactsGalleryOpen, setArtifactsGalleryOpen] = useState(false);

  // Right-side Files & Generated Artifacts Split Panel (Draggable — ONLY files/artifacts, never duplicate plain chat text)
  const [outputPanelOpen, setOutputPanelOpen] = useState<boolean>(false);
  const [outputPanelExpanded, setOutputPanelExpanded] = useState<boolean>(false);
  const [outputSplitPct, setOutputSplitPct] = useState<number>(46); // % of main area width
  const [selectedPanelItemId, setSelectedPanelItemId] = useState<string | null>(null);
  const [outputViewMode, setOutputViewMode] = useState<'preview' | 'source'>('preview');
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);

  const mainContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sessionFileUrlsRef = useRef<Map<string, string>>(new Map());
  const sessionFileObjectsRef = useRef<Map<string, File>>(new Map());
  const convOutputsRef = useRef<Map<string, File[]>>(new Map());

  // Track mobile breakpoint so only one composer is mounted at a time
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobileView(e.matches);
    setIsMobileView(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Clean up object URLs on unmount
  useEffect(() => {
    const map = sessionFileUrlsRef.current;
    return () => {
      map.forEach((url) => URL.revokeObjectURL(url));
      map.clear();
    };
  }, []);

  // Sync optional initial theme prop only if user hasn't toggled (keep dark default)
  useEffect(() => {
    void theme;
  }, [theme]);

  // Persist conversations (strip large base64 blobs & cap stored text excerpts to avoid quota overflow)
  useEffect(() => {
    try {
      const serializable = conversations.slice(0, 60).map((c) => ({
        ...c,
        savedFiles: c.savedFiles?.map((f) => ({
          id: f.id,
          name: f.name,
          info: f.info,
          sizeBytes: f.sizeBytes,
          extension: f.extension,
          mimeType: f.mimeType,
          kind: f.kind,
          excerpt: f.excerpt ? f.excerpt.slice(0, 18_000) : undefined,
          uploadedAt: f.uploadedAt,
        })),
      }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore quota exceeded
    }
  }, [conversations]);

  // Persist reordered suggestions
  useEffect(() => {
    try {
      window.localStorage.setItem(SUGGESTIONS_KEY, JSON.stringify(suggestions));
    } catch {
      // Ignore
    }
  }, [suggestions]);

  // Keyboard shortcuts (Escape closes overlays, Cmd/Ctrl+K toggles search)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (searchOpen) setSearchOpen(false);
        else if (artifactsGalleryOpen) setArtifactsGalleryOpen(false);
        else if (mobileSidebarOpen) setMobileSidebarOpen(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [artifactsGalleryOpen, mobileSidebarOpen, searchOpen]);

  // Active conversation & its right-panel items (ONLY generated code/HTML/SVG artifacts + attached files)
  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) || null,
    [activeConvId, conversations]
  );

  const conversationPanelItems = useMemo<RightPanelItem[]>(() => {
    if (!activeConversation) return [];
    const items: RightPanelItem[] = [];

    for (const msg of activeConversation.messages) {
      if (msg.role !== 'model' || msg.isError) continue;
      const blocks = extractCodeBlocks(msg.text, msg.id);
      for (const blk of blocks) {
        items.push({
          type: 'artifact',
          id: blk.id,
          msgId: msg.id,
          title: blk.title,
          language: blk.language,
          code: blk.code,
          isHtmlPreviewable: blk.isHtmlPreviewable,
          createdAt: msg.createdAt,
        });
      }
    }

    for (const file of activeConversation.savedFiles || []) {
      items.push({
        type: 'file',
        id: file.id,
        title: file.name,
        file,
        createdAt: file.uploadedAt,
      });
    }

    return items;
  }, [activeConversation]);

  const activePanelItem = useMemo<RightPanelItem | null>(() => {
    if (conversationPanelItems.length === 0) return null;
    if (selectedPanelItemId) {
      const found = conversationPanelItems.find((item) => item.id === selectedPanelItemId);
      if (found) return found;
    }
    // Prefer the latest generated artifact, otherwise latest attached file
    const latestArtifact = [...conversationPanelItems]
      .reverse()
      .find((item) => item.type === 'artifact');
    return latestArtifact || conversationPanelItems[conversationPanelItems.length - 1];
  }, [conversationPanelItems, selectedPanelItemId]);

  const activePanelItemIdx = useMemo(() => {
    if (!activePanelItem) return -1;
    return conversationPanelItems.findIndex((item) => item.id === activePanelItem.id);
  }, [activePanelItem, conversationPanelItems]);

  // Recent real generated artifacts across all conversations (excludes plain text chat replies)
  const recentArtifacts = useMemo(() => {
    const items: Array<{
      id: string;
      convId: string;
      msgId: string;
      title: string;
      kind: string;
      snippet: string;
      updatedAt: number;
      isHtml: boolean;
    }> = [];

    for (const conv of conversations) {
      for (let i = conv.messages.length - 1; i >= 0; i--) {
        const msg = conv.messages[i];
        if (msg.role !== 'model' || msg.isError || !msg.text.trim()) continue;
        const blocks = extractCodeBlocks(msg.text, msg.id);
        for (const blk of blocks) {
          items.push({
            id: blk.id,
            convId: conv.id,
            msgId: msg.id,
            title: blk.title,
            kind: blk.language.toUpperCase(),
            snippet: blk.code.slice(0, 180),
            updatedAt: msg.createdAt || conv.updatedAt,
            isHtml: blk.isHtmlPreviewable,
          });
        }
      }
    }

    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [conversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, isBusy]);

  // Auto-resize composer textarea
  const adjustComposerHeight = useCallback(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, []);

  useEffect(() => {
    adjustComposerHeight();
  }, [input, adjustComposerHeight]);

  // Sidebar width drag resize
  const startSidebarResize = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsResizingSidebar(true);
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    const onMove = (ev: PointerEvent) => {
      const next = Math.max(210, Math.min(360, startWidth + (ev.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      setIsResizingSidebar(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Split divider drag resize between Chat & Output panel
  const startSplitResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const container = mainContainerRef.current;
    if (!container) return;
    setIsResizingSplit(true);
    const rect = container.getBoundingClientRect();

    const onMove = (ev: PointerEvent) => {
      const rightPx = rect.right - ev.clientX;
      const pct = (rightPx / Math.max(1, rect.width)) * 100;
      setOutputSplitPct(Math.max(28, Math.min(68, pct)));
    };
    const onUp = () => {
      setIsResizingSplit(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // File attachment validation
  const handleFilesSelected = async (incoming: FileList | File[]) => {
    setFileError(null);
    const list = Array.from(incoming);
    if (list.length === 0) return;

    const { valid, errors } = await validateUploadedFiles(list, [
      'pdf',
      'docx',
      'doc',
      'pptx',
      'ppt',
      'xlsx',
      'xls',
      'text',
      'image',
      'video',
    ]);
    if (errors.length > 0) {
      setFileError(errors.join(' '));
    }
    if (valid.length > 0) {
      setAttachedFiles((prev) => [...prev, ...valid].slice(0, 10));
    }
  };

  const handleToggleVoice = () => {
    if (typeof window === 'undefined') return;
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setFileError('Voice dictation is not supported in this browser.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    try {
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    try {
      void navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadPanelItem = () => {
    if (!activePanelItem) return;

    if (activePanelItem.type === 'artifact') {
      const ext = getFileExtensionForLang(activePanelItem.language);
      const baseName =
        activePanelItem.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 48) || 'paperlink-artifact';
      const blob = new Blob([activePanelItem.code], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      return;
    }

    const sessionUrl = sessionFileUrlsRef.current.get(activePanelItem.id);
    if (sessionUrl) {
      const a = document.createElement('a');
      a.href = sessionUrl;
      a.download = activePanelItem.file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    if (activePanelItem.file.excerpt) {
      const blob = new Blob([activePanelItem.file.excerpt], {
        type: 'text/plain;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activePanelItem.file.name.replace(/\.[^.]+$/, '')}-extracted.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
  };

  const openPanelItem = (itemId: string, preferPreview = false) => {
    setSelectedPanelItemId(itemId);
    setOutputViewMode(preferPreview ? 'preview' : 'source');
    setOutputPanelOpen(true);
  };

  const handleRemoveSavedFile = (convId: string, fileId: string) => {
    const existingUrl = sessionFileUrlsRef.current.get(fileId);
    if (existingUrl) {
      URL.revokeObjectURL(existingUrl);
      sessionFileUrlsRef.current.delete(fileId);
    }
    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? { ...c, savedFiles: (c.savedFiles || []).filter((f) => f.id !== fileId) }
          : c
      )
    );
    if (selectedPanelItemId === fileId) {
      setSelectedPanelItemId(null);
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsBusy(false);
  };

  const handleNewChat = () => {
    handleStop();
    setActiveConvId(null);
    setSelectedPanelItemId(null);
    setOutputPanelOpen(false);
    setOutputPanelExpanded(false);
    setAttachedFiles([]);
    setFileError(null);
    setMobileSidebarOpen(false);
    window.setTimeout(() => composerRef.current?.focus(), 60);
  };

  const handleSelectConversation = (conv: WorkspaceConversation) => {
    handleStop();
    setActiveConvId(conv.id);
    // Only auto-open the right panel on desktop if the conversation has actual generated file/code artifacts
    let latestArtifact: ExtractedBlock | null = null;
    for (let i = conv.messages.length - 1; i >= 0; i--) {
      const m = conv.messages[i];
      if (m.role !== 'model' || m.isError) continue;
      const blocks = extractCodeBlocks(m.text, m.id);
      if (blocks.length > 0) {
        latestArtifact = blocks.find((b) => b.isHtmlPreviewable) || blocks[0];
        break;
      }
    }
    if (latestArtifact) {
      setSelectedPanelItemId(latestArtifact.id);
      setOutputViewMode(latestArtifact.isHtmlPreviewable ? 'preview' : 'source');
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        setOutputPanelOpen(true);
      }
    } else {
      setSelectedPanelItemId(null);
      setOutputPanelOpen(false);
      setOutputPanelExpanded(false);
    }
    setMobileSidebarOpen(false);
    setSearchOpen(false);
    setArtifactsGalleryOpen(false);
  };

  const handleTogglePin = (convId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, pinned: !c.pinned } : c))
    );
  };

  const handleDeleteConversation = (convId: string) => {
    const target = conversations.find((c) => c.id === convId);
    target?.savedFiles?.forEach((f) => {
      const url = sessionFileUrlsRef.current.get(f.id);
      if (url) {
        URL.revokeObjectURL(url);
        sessionFileUrlsRef.current.delete(f.id);
      }
    });
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (activeConvId === convId) {
      setActiveConvId(null);
      setSelectedPanelItemId(null);
      setOutputPanelOpen(false);
    }
  };

  const handleSend = async (customPrompt?: string) => {
    const promptText = (customPrompt ?? input).trim();
    const filesToSend = [...attachedFiles];
    if ((!promptText && filesToSend.length === 0) || isBusy) return;

    setFileError(null);
    const effectivePrompt =
      promptText || `Analyze and summarize the attached file${filesToSend.length > 1 ? 's' : ''}.`;

    const now = Date.now();
    const userMsg: WorkspaceMessage = {
      id: `u_${now}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: effectivePrompt,
      createdAt: now,
      attachedNames: filesToSend.map((f) => f.name),
    };

    let targetConvId = activeConvId;
    let priorMessages: WorkspaceMessage[] = [];
    let priorSavedFiles: WorkspaceAttachedFile[] = [];

    if (!targetConvId) {
      targetConvId = `conv_${now}_${Math.random().toString(36).slice(2, 7)}`;
      const newConv: WorkspaceConversation = {
        id: targetConvId,
        title: deriveTitle(effectivePrompt),
        updatedAt: now,
        messages: [userMsg],
        savedFiles: [],
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConvId(targetConvId);
    } else {
      const existing = conversations.find((c) => c.id === targetConvId);
      priorMessages = existing?.messages || [];
      priorSavedFiles = existing?.savedFiles || [];
      setConversations((prev) =>
        prev
          .map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  title: c.messages.length === 0 ? deriveTitle(effectivePrompt) : c.title,
                  updatedAt: now,
                  messages: [...c.messages, userMsg],
                }
              : c
          )
          .sort((a, b) => b.updatedAt - a.updatedAt)
      );
    }

    setInput('');
    setAttachedFiles([]);
    setIsBusy(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const newlySavedFiles: WorkspaceAttachedFile[] = [];
      const extractionWarnings: string[] = [];

      for (const file of filesToSend) {
        const fileId = `f_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const extension = file.name.split('.').pop()?.toLowerCase() || '';
        const mimeType = file.type || 'application/octet-stream';

        // Keep raw File object in memory so tools can process it now AND in follow-up turns
        sessionFileObjectsRef.current.set(fileId, file);

        // Keep an in-session object URL so PDFs, images & videos preview/download live
        if (typeof URL !== 'undefined') {
          try {
            sessionFileUrlsRef.current.set(fileId, URL.createObjectURL(file));
          } catch {
            // ignore
          }
        }

        const isVideo =
          mimeType.startsWith('video/') ||
          ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi'].includes(extension);

        if (isVideo) {
          newlySavedFiles.push({
            id: fileId,
            name: file.name,
            info: `Video · ${formatBytes(file.size)}`,
            sizeBytes: file.size,
            extension,
            mimeType,
            kind: 'video',
            uploadedAt: Date.now(),
          });
        } else if (mimeType.startsWith('image/')) {
          try {
            const img = await fileToDownscaledBase64(file, 1400, 0.8);
            newlySavedFiles.push({
              id: fileId,
              name: file.name,
              info: formatBytes(file.size),
              sizeBytes: file.size,
              extension,
              mimeType: img.mimeType,
              kind: 'image',
              inlineBase64: img.data,
              uploadedAt: Date.now(),
            });
          } catch {
            extractionWarnings.push(`Could not read image "${file.name}".`);
          }
        } else {
          try {
            const parsed = await extractDocumentText(file, 36_000, 25);
            const cleanText = parsed.text.trim();
            if (!cleanText) {
              extractionWarnings.push(
                `"${file.name}" appears to have no selectable text (it may be a scanned/image-only PDF).`
              );
            }
            newlySavedFiles.push({
              id: fileId,
              name: file.name,
              info: parsed.pageCount ? `${parsed.pageCount} pages` : formatBytes(file.size),
              sizeBytes: file.size,
              extension,
              mimeType,
              kind: 'document',
              excerpt: cleanText || undefined,
              uploadedAt: Date.now(),
            });
          } catch {
            extractionWarnings.push(`Could not extract text from "${file.name}".`);
            newlySavedFiles.push({
              id: fileId,
              name: file.name,
              info: formatBytes(file.size),
              sizeBytes: file.size,
              extension,
              mimeType,
              kind: 'document',
              uploadedAt: Date.now(),
            });
          }
        }
      }

      if (extractionWarnings.length > 0) {
        setFileError(extractionWarnings.join(' '));
      }

      // Merge newly uploaded files with previously attached files in this conversation (dedupe by name)
      const mergedMap = new Map<string, WorkspaceAttachedFile>();
      for (const f of priorSavedFiles) {
        mergedMap.set(f.name.toLowerCase(), f);
      }
      for (const f of newlySavedFiles) {
        const prev = mergedMap.get(f.name.toLowerCase());
        if (prev && prev.id !== f.id) {
          const oldUrl = sessionFileUrlsRef.current.get(prev.id);
          if (oldUrl) {
            URL.revokeObjectURL(oldUrl);
            sessionFileUrlsRef.current.delete(prev.id);
          }
        }
        mergedMap.set(f.name.toLowerCase(), f);
      }
      const allSavedFiles = Array.from(mergedMap.values()).slice(-6);

      if (newlySavedFiles.length > 0) {
        setConversations((prev) =>
          prev.map((c) => (c.id === targetConvId ? { ...c, savedFiles: allSavedFiles } : c))
        );
      }

      // Include ALL active conversation files so follow-up questions remember uploaded PDFs/docs/images!
      const documentExcerpts = allSavedFiles
        .filter((f) => f.kind === 'document' && f.excerpt)
        .map((f) => ({
          name: f.name,
          info: f.info,
          excerpt: f.excerpt!,
        }));

      const inlineImages = allSavedFiles
        .filter((f) => f.kind === 'image' && f.inlineBase64)
        .map((f) => ({
          name: f.name,
          mimeType: f.mimeType,
          base64Data: f.inlineBase64!,
        }));

      const historyPayload = priorMessages
        .filter((m) => !m.isError)
        .slice(-14)
        .map((m) => ({ role: m.role, text: m.text }));

      const priorOutputs = convOutputsRef.current.get(targetConvId) || [];

      const fitted = fitChatPayloadToBudget({
        history: historyPayload,
        message: effectivePrompt,
        attachedFilesSummary: allSavedFiles.map((f) => ({
          name: f.name,
          sizeBytes: f.sizeBytes,
          extension: f.extension,
          mimeType: f.mimeType,
        })),
        previousOutputsSummary: priorOutputs.map((f) => ({
          name: f.name,
          sizeBytes: f.size,
          extension: f.name.split('.').pop()?.toLowerCase() || '',
        })),
        documentExcerpts,
        inlineImages,
        activeView: 'ai',
        speedMode,
      });

      if (fitted.oversized) {
        throw new Error(
          'Attached files exceed the 3.5 MB request size limit. Try removing older files from context or attaching smaller files.'
        );
      }

      const payloadNotice = fitted.wasTrimmed
        ? `Trimmed to fit upload budget: ${fitted.trimReasons.join('; ')}`
        : undefined;

      setExecStatus('Thinking & planning actions…');
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: fitted.payloadStr,
        signal: controller.signal,
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || `Server responded with status ${resp.status}.`);
      }

      const serverToolSteps: ChatToolStep[] = Array.isArray(data?.serverToolSteps)
        ? data.serverToolSteps
        : [];
      const clientCalls: ChatToolCallInput[] = Array.isArray(data?.functionCalls)
        ? data.functionCalls.filter((fc: any) => fc && typeof fc.name === 'string')
        : [];

      let allToolSteps: ChatToolStep[] = [...serverToolSteps];
      const generatedFilesMeta: WorkspaceGeneratedFileMeta[] = [];
      const generatedSavedFiles: WorkspaceAttachedFile[] = [];
      let pipelineNotes: string[] = [];

      if (clientCalls.length > 0) {
        // Gather live File objects: freshly attached > all saved files in conversation > previous outputs
        const savedLiveFiles: File[] = [];
        for (const sf of allSavedFiles) {
          const obj = sessionFileObjectsRef.current.get(sf.id);
          if (obj) savedLiveFiles.push(obj);
        }
        const initialPool =
          filesToSend.length > 0
            ? filesToSend
            : priorOutputs.length > 0 && savedLiveFiles.length === 0
              ? priorOutputs
              : savedLiveFiles.length > 0
                ? savedLiveFiles
                : priorOutputs;

        const pipeRes = await executePaperLinkToolPipeline(
          clientCalls,
          initialPool,
          {
            onNavigateView,
            onOpenPdfTool,
            onOpenImageTool,
            onOpenDocInCoverStudio,
            onUseImageAsCoverLogo,
          },
          (st) => setExecStatus(st)
        );

        allToolSteps = [...allToolSteps, ...pipeRes.steps];
        pipelineNotes = pipeRes.summaryLines;

        if (pipeRes.producedFiles.length > 0) {
          convOutputsRef.current.set(targetConvId, pipeRes.producedFiles);
        }

        for (const art of pipeRes.finalArtifacts) {
          sessionFileObjectsRef.current.set(art.id, art.fileObj);
          if (typeof URL !== 'undefined') {
            try {
              sessionFileUrlsRef.current.set(art.id, URL.createObjectURL(art.blob));
            } catch {
              // ignore
            }
          }
          generatedFilesMeta.push({
            id: art.id,
            fileName: art.fileName,
            summary: art.summary,
            kind: art.kind,
            extension: art.extension,
            sizeBytes: art.blob.size,
            ...(art.palette ? { palette: art.palette } : {}),
          });
          generatedSavedFiles.push({
            id: art.id,
            name: art.fileName,
            info: art.summary,
            sizeBytes: art.blob.size,
            extension: art.extension,
            mimeType: art.mimeType,
            kind:
              art.kind === 'image'
                ? 'image'
                : art.kind === 'video'
                  ? 'video'
                  : 'document',
            uploadedAt: Date.now(),
            isGeneratedOutput: true,
          });
        }
      }

      let replyText = typeof data?.reply === 'string' ? data.reply.trim() : '';
      if (pipelineNotes.length > 0) {
        const notesBlock = pipelineNotes.join('\n\n');
        replyText = replyText ? `${replyText}\n\n${notesBlock}` : notesBlock;
      }
      if (!replyText) {
        replyText =
          allToolSteps.length > 0
            ? 'All requested PaperLink actions are complete.'
            : 'I could not generate a response for that request. Please try rephrasing or retrying.';
      }

      const modelUsed = typeof data?.modelUsed === 'string' ? data.modelUsed : undefined;
      const fallback = isFallbackModel(modelUsed) || Boolean(data?.isFallback);
      const sources: SourceLink[] = Array.isArray(data?.sources) ? data.sources : [];

      const modelMsg: WorkspaceMessage = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'model',
        text: replyText,
        createdAt: Date.now(),
        sources,
        modelUsed,
        isFallback: fallback,
        retryPrompt: fallback ? effectivePrompt : undefined,
        payloadNotice: payloadNotice || undefined,
        ...(allToolSteps.length > 0 ? { toolSteps: allToolSteps } : {}),
        ...(generatedFilesMeta.length > 0 ? { generatedFiles: generatedFilesMeta } : {}),
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...c.messages, modelMsg],
                savedFiles:
                  generatedSavedFiles.length > 0
                    ? [...(c.savedFiles || []), ...generatedSavedFiles]
                    : c.savedFiles,
              }
            : c
        )
      );

      // Right-side panel auto-opens for generated output files OR generated code/HTML artifacts
      if (generatedSavedFiles.length > 0) {
        const latestGen = generatedSavedFiles[generatedSavedFiles.length - 1];
        const previewable =
          latestGen.kind === 'image' ||
          latestGen.kind === 'video' ||
          latestGen.extension === 'pdf';
        setSelectedPanelItemId(latestGen.id);
        setOutputViewMode(previewable ? 'preview' : 'source');
        if (typeof window !== 'undefined' && window.innerWidth >= 1024 && previewable) {
          setOutputPanelOpen(true);
        }
      } else {
        const blocks = extractCodeBlocks(replyText, modelMsg.id);
        if (blocks.length > 0) {
          const htmlBlock = blocks.find((b) => b.isHtmlPreviewable);
          const target = htmlBlock || blocks[0];
          setSelectedPanelItemId(target.id);
          setOutputViewMode(target.isHtmlPreviewable ? 'preview' : 'source');
          if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
            setOutputPanelOpen(true);
          }
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      const errMsg: WorkspaceMessage = {
        id: `err_${Date.now()}`,
        role: 'model',
        text:
          err?.message ||
          'Could not reach PaperLink AI right now. Check your connection and try again.',
        createdAt: Date.now(),
        isError: true,
        isFallback: true,
        retryPrompt: effectivePrompt,
      };
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? { ...c, updatedAt: Date.now(), messages: [...c.messages, errMsg] }
            : c
        )
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setExecStatus('');
      setIsBusy(false);
    }
  };

  // Drag-and-drop reorder for suggestion cards
  const handleSuggestionDrop = (targetId: string) => {
    if (!draggingSugId || draggingSugId === targetId) return;
    setSuggestions((prev) => {
      const fromIdx = prev.findIndex((s) => s.id === draggingSugId);
      const toIdx = prev.findIndex((s) => s.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
    setDraggingSugId(null);
  };

  const pinnedConvs = useMemo(() => conversations.filter((c) => c.pinned), [conversations]);
  const recentConvs = useMemo(() => conversations.filter((c) => !c.pinned), [conversations]);

  const filteredSearchConvs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations.slice(0, 12);
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const userInitial = (user?.displayName || user?.email || 'G').trim().charAt(0).toUpperCase();
  const userLabel = user?.displayName || user?.email?.split('@')[0] || 'Guest';

  // PaperLink bespoke workspace theme tokens (obsidian-slate + electric blue & gold-yellow)
  const bgCanvas = workspaceDark ? 'bg-[#0B0F17] text-[#F1F5F9]' : 'bg-[#F4F7FB] text-[#0F172A]';
  const bgSidebar = workspaceDark
    ? 'bg-[#101521] border-white/[0.10] text-[#E6ECF5]'
    : 'bg-[#EBF0F7] border-slate-900/[0.09] text-[#0F172A]';
  const bgComposer = workspaceDark
    ? 'bg-[#141B2A]/95 border-white/[0.16] text-[#F8FAFC] shadow-[0_14px_40px_-14px_rgba(2,6,23,0.85)]'
    : 'bg-white/95 border-slate-900/[0.14] text-[#0F172A] shadow-[0_12px_32px_-12px_rgba(37,99,235,0.18)]';
  const bgCard = workspaceDark
    ? 'bg-[#121926]/95 hover:bg-[#192336] border-white/[0.10] hover:border-sky-400/45 text-[#F1F5F9]'
    : 'bg-white/95 hover:bg-blue-50/70 border-slate-900/[0.10] hover:border-blue-500/40 text-[#0F172A]';
  const mutedText = workspaceDark ? 'text-[#A3B1C6]' : 'text-[#4B5870]';
  const hoverItem = workspaceDark ? 'hover:bg-white/[0.08]' : 'hover:bg-slate-900/[0.06]';
  const activeItem = workspaceDark
    ? 'bg-sky-500/20 text-white border border-sky-400/30'
    : 'bg-blue-600/12 text-blue-950 border border-blue-600/20';
  const borderSubtle = workspaceDark ? 'border-white/[0.10]' : 'border-slate-900/[0.10]';
  const accentText = workspaceDark ? 'text-[#facc15]' : 'text-blue-600';
  const accentHoverText = workspaceDark ? 'hover:text-[#fde047]' : 'hover:text-blue-600';
  const accentLink = workspaceDark ? 'text-sky-300' : 'text-blue-700';

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col select-none">
      {/* Sidebar Top Brand & Collapse */}
      <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2">
        <button
          type="button"
          onClick={handleNewChat}
          className={`inline-flex items-center gap-2.5 text-left rounded-lg px-1 py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
            workspaceDark ? 'focus-visible:outline-yellow-400' : 'focus-visible:outline-blue-600'
          }`}
        >
          <PaperLinkDoubleLogo size="sm" dark={workspaceDark} />
          <span className="flex items-baseline gap-1 leading-none">
            <span className="text-[17px] font-extrabold tracking-tight">PaperLink</span>
            <span className={`text-[11px] font-bold uppercase tracking-wider ${accentText}`}>
              AI
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => (isMobile ? setMobileSidebarOpen(false) : setSidebarOpen(false))}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          className={`flex h-9 w-9 items-center justify-center rounded-lg ${mutedText} ${hoverItem} transition-colors cursor-pointer`}
        >
          {isMobile ? <X className="w-4 h-4" /> : <PanelLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Primary New Chat + Nav Items */}
      <div className="px-2.5 pt-2 space-y-0.5">
        <button
          type="button"
          onClick={handleNewChat}
          className={`flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
            !activeConvId
              ? workspaceDark
                ? 'bg-gradient-to-r from-blue-600/20 to-yellow-400/10 text-white border border-white/[0.10]'
                : 'bg-blue-600/10 text-blue-950 border border-blue-600/15'
              : `${hoverItem}`
          }`}
        >
          <Plus className={`w-4 h-4 ${accentText}`} />
          <span>New chat</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSearchOpen(true);
            setMobileSidebarOpen(false);
          }}
          className={`flex w-full min-h-[38px] items-center justify-between rounded-xl px-3 py-1.5 text-[13px] ${hoverItem} transition-colors cursor-pointer`}
        >
          <span className="inline-flex items-center gap-2.5">
            <Search className={`w-4 h-4 ${mutedText}`} />
            <span>Search</span>
          </span>
          <span className={`text-[11px] ${mutedText} hidden sm:inline`}>⌘K</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setArtifactsGalleryOpen(true);
            setMobileSidebarOpen(false);
          }}
          className={`flex w-full min-h-[38px] items-center justify-between rounded-xl px-3 py-1.5 text-[13px] ${hoverItem} transition-colors cursor-pointer`}
        >
          <span className="inline-flex items-center gap-2.5">
            <Layers className={`w-4 h-4 ${mutedText}`} />
            <span>Artifacts</span>
          </span>
          {recentArtifacts.length > 0 && (
            <span className={`text-[11px] tabular-nums ${mutedText}`}>
              {recentArtifacts.length}
            </span>
          )}
        </button>
      </div>

      {/* Scrollable Pinned & Recents Lists */}
      <div className="mt-4 flex-1 overflow-y-auto px-2.5 pb-4 space-y-4">
        {pinnedConvs.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setPinnedExpanded((p) => !p)}
              className={`flex items-center gap-1 px-2.5 pb-1.5 text-[11px] font-medium ${mutedText} hover:opacity-100 cursor-pointer`}
            >
              <span>Pinned</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform ${pinnedExpanded ? '' : '-rotate-90'}`}
              />
            </button>
            {pinnedExpanded && (
              <div className="space-y-0.5">
                {pinnedConvs.map((conv) => (
                  <div
                    key={conv.id}
                    className={`group flex items-center gap-1 rounded-lg pr-1 transition-colors ${
                      activeConvId === conv.id ? activeItem : hoverItem
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(conv)}
                      className="flex-1 min-w-0 truncate px-2.5 py-2 text-left text-[13px] cursor-pointer"
                    >
                      {conv.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePin(conv.id)}
                      aria-label="Unpin conversation"
                      title="Unpin"
                      className={`opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded ${mutedText} ${accentHoverText} cursor-pointer`}
                    >
                      <PinOff className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteConversation(conv.id)}
                      aria-label="Delete conversation"
                      title="Delete"
                      className={`opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded ${mutedText} hover:text-red-400 cursor-pointer`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={() => setRecentsExpanded((p) => !p)}
            className={`flex items-center gap-1 px-2.5 pb-1.5 text-[11px] font-medium ${mutedText} hover:opacity-100 cursor-pointer`}
          >
            <span>Recents</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${recentsExpanded ? '' : '-rotate-90'}`}
            />
          </button>
          {recentsExpanded &&
            (recentConvs.length === 0 ? (
              <p className={`px-2.5 py-2 text-xs ${mutedText}`}>
                No conversations yet. Start typing to create one.
              </p>
            ) : (
              <div className="space-y-0.5">
                {recentConvs.map((conv) => {
                  const hasCode = conv.messages.some(
                    (m) => m.role === 'model' && m.text.includes('```')
                  );
                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-center gap-1 rounded-lg pr-1 transition-colors ${
                        activeConvId === conv.id ? activeItem : hoverItem
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectConversation(conv)}
                        className="flex-1 min-w-0 flex items-center justify-between gap-2 px-2.5 py-2 text-left text-[13px] cursor-pointer"
                      >
                        <span className="truncate">{conv.title}</span>
                        {hasCode && (
                          <Layers className={`w-3.5 h-3.5 shrink-0 ${mutedText} group-hover:hidden`} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePin(conv.id)}
                        aria-label="Pin conversation"
                        title="Pin"
                        className={`opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded ${mutedText} ${accentHoverText} cursor-pointer`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteConversation(conv.id)}
                        aria-label="Delete conversation"
                        title="Delete"
                        className={`opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded ${mutedText} hover:text-red-400 cursor-pointer`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
        </div>
      </div>

      {/* Bottom User & Theme Bar */}
      <div className={`border-t ${borderSubtle} px-3 py-2.5 flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-zinc-950">
            {userInitial}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium leading-tight">{userLabel}</div>
            <div className={`text-[11px] leading-tight ${mutedText}`}>PaperLink AI</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setWorkspaceDark((d) => !d)}
          aria-label={workspaceDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={workspaceDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${mutedText} ${hoverItem} transition-colors cursor-pointer`}
        >
          {workspaceDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  const renderComposer = (isCentered: boolean) => (
    <div className={`w-full ${isCentered ? 'max-w-[700px] mx-auto' : 'max-w-3xl mx-auto'}`}>
      {fileError && (
        <div
          role="alert"
          className={`mb-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
            workspaceDark
              ? 'border-red-400/45 bg-red-500/15 text-red-200'
              : 'border-red-300 bg-red-50 text-red-700'
          }`}
        >
          <span>{fileError}</span>
          <button
            type="button"
            onClick={() => setFileError(null)}
            aria-label="Dismiss error"
            className="p-0.5 hover:opacity-80 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active conversation files remembered across follow-up turns */}
      {!isCentered && activeConversation?.savedFiles && activeConversation.savedFiles.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5 px-0.5">
          <span className={`text-[11px] font-medium ${mutedText}`}>In context:</span>
          {activeConversation.savedFiles.map((sf) => {
            const hasLivePreview = Boolean(sessionFileUrlsRef.current.get(sf.id));
            return (
              <div
                key={sf.id}
                className={`inline-flex items-center gap-1.5 rounded-lg border ${borderSubtle} ${
                  workspaceDark
                    ? 'bg-[#121926] text-[#E6ECF5]'
                    : 'bg-white text-[#0F172A]'
                } px-2 py-1 text-[11px] max-w-[220px]`}
              >
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => openPanelItem(sf.id, hasLivePreview)}
                  title={`Open ${sf.name} in right panel`}
                  className="inline-flex items-center gap-1.5 min-w-0 hover:underline cursor-pointer"
                >
                  {sf.kind === 'image' ? (
                    <ImageIcon className={`w-3 h-3 shrink-0 ${accentText}`} />
                  ) : (
                    <FileText className={`w-3 h-3 shrink-0 ${accentText}`} />
                  )}
                  <span className="truncate font-medium">{sf.name}</span>
                </button>
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => handleRemoveSavedFile(activeConversation.id, sf.id)}
                  aria-label={`Remove ${sf.name} from conversation context`}
                  title="Remove from follow-up context"
                  className={`${mutedText} hover:text-red-400 cursor-pointer shrink-0 p-0.5`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="relative group/composer">
        {/* Soft Neon Ambient Lights Behind Chat Card */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-3xl blur-2xl transition-opacity duration-500 ${
            isCentered
              ? workspaceDark
                ? '-inset-x-2 -inset-y-2 sm:-inset-x-5 sm:-inset-y-4 opacity-75 group-focus-within/composer:opacity-100'
                : '-inset-x-2 -inset-y-2 sm:-inset-x-4 sm:-inset-y-3 opacity-50 group-focus-within/composer:opacity-80'
              : workspaceDark
                ? '-inset-x-1.5 -inset-y-1.5 sm:-inset-x-3 sm:-inset-y-2 opacity-40 group-focus-within/composer:opacity-75'
                : '-inset-x-1.5 -inset-y-1.5 sm:-inset-x-3 sm:-inset-y-2 opacity-25 group-focus-within/composer:opacity-55'
          }`}
        >
          <div
            className={`absolute -left-2 top-0 h-full w-3/5 rounded-full ${
              workspaceDark
                ? 'bg-[radial-gradient(ellipse_at_center,rgba(37,99,235,0.48)_0%,rgba(6,182,212,0.22)_48%,transparent_75%)]'
                : 'bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.28)_0%,rgba(56,189,248,0.14)_50%,transparent_75%)]'
            }`}
          />
          <div
            className={`absolute -right-2 bottom-0 h-full w-3/5 rounded-full ${
              workspaceDark
                ? 'bg-[radial-gradient(ellipse_at_center,rgba(250,204,21,0.34)_0%,rgba(56,189,248,0.18)_48%,transparent_75%)]'
                : 'bg-[radial-gradient(ellipse_at_center,rgba(250,204,21,0.24)_0%,rgba(96,165,250,0.14)_50%,transparent_75%)]'
            }`}
          />
        </div>

        {/* Crisp 1px Neon Edge Halo on Hover / Focus */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[1px] rounded-[17px] transition-opacity duration-300 ${
            workspaceDark
              ? 'bg-gradient-to-r from-blue-500/65 via-cyan-400/55 to-yellow-400/65 opacity-45 group-focus-within/composer:opacity-95'
              : 'bg-gradient-to-r from-blue-600/45 via-sky-400/40 to-amber-400/45 opacity-30 group-focus-within/composer:opacity-80'
          }`}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className={`relative z-10 rounded-2xl border backdrop-blur-xl ${bgComposer} transition-colors ${
            workspaceDark
              ? 'focus-within:border-sky-400/50'
              : 'focus-within:border-blue-500/45'
          }`}
        >
          {attachedFiles.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-3.5 pt-3">
              {attachedFiles.map((file, idx) => (
                <div
                  key={`${file.name}_${idx}`}
                  className={`inline-flex items-center gap-1.5 rounded-lg border ${borderSubtle} ${
                    workspaceDark ? 'bg-white/[0.06]' : 'bg-slate-900/[0.04]'
                  } px-2.5 py-1 text-xs max-w-[210px]`}
                >
                  <FileText className={`w-3.5 h-3.5 shrink-0 ${accentText}`} />
                  <span className="truncate font-medium">{file.name}</span>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() =>
                      setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label={`Remove ${file.name}`}
                    className={`${mutedText} hover:text-red-400 cursor-pointer p-0.5`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            ref={composerRef}
            rows={isCentered ? 2 : 1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!isBusy && (input.trim() || attachedFiles.length > 0)) {
                  void handleSend();
                }
              }
            }}
            placeholder="Message PaperLink AI…"
            aria-label="Message PaperLink AI"
            className={`w-full resize-none bg-transparent px-3.5 sm:px-4 pt-3 sm:pt-3.5 pb-1.5 sm:pb-2 text-base sm:text-[15px] leading-relaxed focus:outline-none max-h-[150px] sm:max-h-[180px] overflow-y-auto ${
              workspaceDark ? 'placeholder:text-[#8E9DB6]' : 'placeholder:text-[#64748B]'
            }`}
          />

          <div className="flex items-center justify-between gap-2 px-2 sm:px-2.5 pb-2 sm:pb-2.5 pt-0.5 sm:pt-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-compact-control="true"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach document or image"
                title="Attach PDF, Word, Text, or Image"
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${mutedText} ${hoverItem} transition-colors cursor-pointer`}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                data-compact-control="true"
                onClick={() => {
                  const next = speedMode === 'balanced' ? 'fast' : 'balanced';
                  setSpeedMode(next);
                  onSpeedModeChange?.(next);
                }}
                title="Toggle response mode"
                className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 sm:px-2.5 text-xs font-medium ${mutedText} ${hoverItem} transition-colors cursor-pointer`}
              >
                <span>{speedMode === 'fast' ? 'Fast' : 'Smart'}</span>
                <span className="hidden sm:inline opacity-50">·</span>
                <span className="hidden sm:inline opacity-80">
                  {speedMode === 'fast' ? 'Quick' : 'Deep'}
                </span>
              </button>

              <button
                type="button"
                data-compact-control="true"
                onClick={handleToggleVoice}
                aria-label={isListening ? 'Stop dictation' : 'Voice dictation'}
                title={isListening ? 'Stop dictation' : 'Voice input'}
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                  isListening
                    ? 'bg-red-500/20 text-red-400'
                    : `${mutedText} ${hoverItem}`
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              {isBusy ? (
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={handleStop}
                  aria-label="Stop generating"
                  title="Stop"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  data-compact-control="true"
                  disabled={!input.trim() && attachedFiles.length === 0}
                  aria-label="Send message"
                  title="Send (Enter)"
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    workspaceDark
                      ? 'bg-yellow-400 hover:bg-yellow-300 text-slate-950 shadow-[0_0_16px_-2px_rgba(250,204,21,0.55)]'
                      : 'bg-blue-600 hover:bg-blue-700 text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)]'
                  }`}
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );

  return (
    <div
      id="paperlink-ai-workspace"
      className={`${workspaceDark ? 'dark ' : ''}fixed inset-0 z-50 flex h-dvh w-full max-w-full overflow-hidden ${bgCanvas} ${
        isResizingSplit || isResizingSidebar ? 'select-none cursor-col-resize' : ''
      }`}
      onDragOver={(e) => {
        if (draggingSugId) return;
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={(e) => {
        if (draggingSugId) return;
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer?.files?.length) {
          void handleFilesSelected(e.dataTransfer.files);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.doc,.pptx,.ppt,.xlsx,.xls,.csv,.txt,.md,.rtf,.png,.jpg,.jpeg,.webp,.bmp,.gif,.mp4,.webm,.mov,.m4v"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleFilesSelected(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Global File Drop Overlay */}
      {isDragOver && (
        <div className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm">
          <div className="rounded-2xl border-2 border-dashed border-sky-400 bg-[#101521]/95 px-8 py-6 text-center text-[#EEF2F7] shadow-[0_0_40px_-8px_rgba(56,189,248,0.45)]">
            <Paperclip className="mx-auto mb-2 h-7 w-7 text-yellow-400" />
            <p className="text-sm font-semibold">Drop files to attach to PaperLink AI</p>
            <p className="mt-1 text-xs text-[#8F9BB3]">PDF, Word, PowerPoint, Excel, Text, Images, or Videos</p>
          </div>
        </div>
      )}

      {/* Desktop Left Resizable Sidebar */}
      {sidebarOpen && (
        <aside
          style={{ width: `${sidebarWidth}px` }}
          className={`relative hidden md:flex h-full shrink-0 flex-col border-r ${bgSidebar}`}
        >
          {renderSidebarContent(false)}
          {/* Draggable right border handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            onPointerDown={startSidebarResize}
            onDoubleClick={() => setSidebarWidth(260)}
            title="Drag to resize sidebar (double-click to reset)"
            className={`absolute top-0 right-0 h-full w-1.5 cursor-col-resize transition-colors touch-none ${
              workspaceDark ? 'hover:bg-sky-400/50' : 'hover:bg-blue-500/45'
            }`}
          />
        </aside>
      )}

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-[60] flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside
            className={`relative z-10 flex h-full w-[280px] max-w-[84vw] flex-col border-r ${bgSidebar} pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl`}
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Workspace Area (No PaperLink Navbar — only floating sidebar reopen, files toggle & red Close AI button) */}
      <div className="relative flex flex-1 min-w-0 flex-col h-full">
        {/* Minimal Corner Action Controls (soft fade on mobile so scrolled text never clashes, NO full top bar) */}
        <div
          className={`pointer-events-none absolute top-0 left-0 right-0 z-30 flex items-center justify-between gap-2 px-3 pt-[max(0.65rem,env(safe-area-inset-top))] pb-4 md:pb-0 md:bg-none ${
            workspaceDark
              ? 'bg-gradient-to-b from-[#0B0F17] via-[#0B0F17]/88 to-transparent'
              : 'bg-gradient-to-b from-[#F4F7FB] via-[#F4F7FB]/88 to-transparent'
          }`}
        >
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              data-compact-control="true"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open conversations"
              className={`md:hidden flex h-10 w-10 items-center justify-center rounded-xl border ${borderSubtle} ${
                workspaceDark ? 'bg-[#101521]/95' : 'bg-white/95'
              } backdrop-blur-md ${hoverItem} cursor-pointer`}
            >
              <Menu className="w-4 h-4" />
            </button>

            {activeConversation && (
              <button
                type="button"
                data-compact-control="true"
                onClick={handleNewChat}
                aria-label="New chat"
                title="New chat"
                className={`md:hidden flex h-10 w-10 items-center justify-center rounded-xl border ${borderSubtle} ${
                  workspaceDark ? 'bg-[#101521]/95' : 'bg-white/95'
                } backdrop-blur-md ${hoverItem} cursor-pointer`}
              >
                <Plus className={`w-4 h-4 ${accentText}`} />
              </button>
            )}

            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                title="Open sidebar"
                className={`hidden md:flex h-10 w-10 items-center justify-center rounded-xl border ${borderSubtle} ${
                  workspaceDark ? 'bg-[#101521]/90' : 'bg-white/90'
                } backdrop-blur-md ${hoverItem} cursor-pointer`}
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
            {conversationPanelItems.length > 0 && !outputPanelOpen && (
              <button
                type="button"
                data-compact-control="true"
                onClick={() => {
                  if (activePanelItem) {
                    const preferPreview =
                      activePanelItem.type === 'artifact'
                        ? activePanelItem.isHtmlPreviewable
                        : Boolean(sessionFileUrlsRef.current.get(activePanelItem.id));
                    openPanelItem(activePanelItem.id, preferPreview);
                  } else {
                    setOutputPanelOpen(true);
                  }
                }}
                aria-label={`Open files (${conversationPanelItems.length})`}
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl border ${borderSubtle} ${
                  workspaceDark ? 'bg-[#101521]/95 text-[#F1F5F9]' : 'bg-white/95 text-[#0F172A]'
                } backdrop-blur-md px-2.5 sm:px-3 text-xs font-medium ${hoverItem} transition-colors cursor-pointer`}
              >
                <PanelRight className={`w-3.5 h-3.5 ${accentText}`} />
                <span className="sm:hidden tabular-nums">{conversationPanelItems.length}</span>
                <span className="hidden sm:inline">
                  Files ({conversationPanelItems.length})
                </span>
              </button>
            )}

            {/* Compact Red Close AI ("X") Button */}
            <button
              type="button"
              data-compact-control="true"
              onClick={onCloseAi}
              aria-label="Close AI"
              title="Close AI"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-sm transition-colors cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Split Container: Chat Pane + Draggable Right-Side Files/Artifacts Panel */}
        <div ref={mainContainerRef} className="flex flex-1 min-h-0 w-full overflow-hidden">
          {/* LEFT / CENTER: Landing or Active Chat */}
          <main
            id="main-content"
            tabIndex={-1}
            className={`flex flex-1 min-w-0 flex-col h-full focus:outline-none ${
              outputPanelOpen && outputPanelExpanded ? 'hidden' : 'flex'
            }`}
          >
            {!activeConversation ? (
              /* Simple bottom-docked layout on mobile phones; centered hero + draggable cards on desktop */
              <div className="relative flex flex-1 min-h-0 flex-col overflow-hidden">
                {/* Subtle Ambient Background Lights */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none fixed inset-0 overflow-hidden"
                >
                  <div
                    className={`absolute left-1/4 top-1/4 h-56 w-56 sm:h-72 sm:w-72 rounded-full blur-3xl ${
                      workspaceDark ? 'bg-blue-600/12' : 'bg-blue-400/12'
                    }`}
                  />
                  <div
                    className={`absolute right-1/4 top-1/3 h-48 w-48 sm:h-64 sm:w-64 rounded-full blur-3xl ${
                      workspaceDark ? 'bg-yellow-400/8' : 'bg-amber-300/14'
                    }`}
                  />
                </div>

                {isMobileView ? (
                  /* MOBILE (< md): Clean centered greeting + simple swipeable quick chips + bottom-pinned composer */
                  <div className="relative z-10 flex flex-1 min-h-0 flex-col justify-between">
                    <div className="flex flex-1 flex-col items-center justify-center px-5 pt-16 pb-4 text-center">
                      <PaperLinkDoubleLogo size="lg" dark={workspaceDark} className="mb-4" />
                      <div className="text-[11px] font-bold uppercase tracking-[0.18em] opacity-85 mb-1.5">
                        <span className={workspaceDark ? 'text-sky-400' : 'text-blue-600'}>
                          PaperLink
                        </span>{' '}
                        <span className={workspaceDark ? 'text-[#facc15]' : 'text-amber-600'}>
                          AI
                        </span>
                      </div>
                      <h1 className="text-2xl font-bold tracking-tight text-balance max-w-[280px]">
                        {getGreeting(user?.displayName)}
                      </h1>
                      <p className={`mt-2 text-xs max-w-[260px] ${mutedText}`}>
                        Attach a PDF, ask anything, or pick a quick start below.
                      </p>
                    </div>

                    <div className="shrink-0 space-y-2.5 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
                      {/* Simple horizontal swipeable suggestion chips */}
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-3">
                        {suggestions.slice(0, 5).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-compact-control="true"
                            onClick={() => {
                              setInput(item.prompt);
                              composerRef.current?.focus();
                            }}
                            className={`shrink-0 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors active:scale-[0.98] cursor-pointer ${bgCard}`}
                          >
                            {item.title}
                          </button>
                        ))}
                      </div>

                      <div className="px-3">
                        {renderComposer(false)}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* DESKTOP (md+): Full centered hero, neon composer, draggable suggestion cards & recent artifacts */
                  <div className="relative z-10 flex flex-1 flex-col items-center overflow-y-auto px-6 pt-16 pb-10">
                  <div className="my-auto w-full max-w-[740px] space-y-7">
                    {/* Double PaperLink Branded Greeting */}
                    <div className="flex flex-col items-center justify-center gap-3 text-center">
                      <div className="inline-flex items-center gap-3">
                        <PaperLinkDoubleLogo size="lg" dark={workspaceDark} />
                        <div className="text-left leading-tight">
                          <div className="text-xs font-bold uppercase tracking-[0.18em] opacity-80">
                            <span className={workspaceDark ? 'text-sky-400' : 'text-blue-600'}>
                              PaperLink
                            </span>{' '}
                            <span className={workspaceDark ? 'text-[#facc15]' : 'text-amber-600'}>
                              Studio AI
                            </span>
                          </div>
                          <div className={`text-[11px] ${mutedText}`}>
                            Docs · Cover Studio · CV · Code
                          </div>
                        </div>
                      </div>

                      <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-balance">
                        {getGreeting(user?.displayName)}
                      </h1>
                    </div>

                    {/* Neon-Lit Composer */}
                    {renderComposer(true)}

                    {/* Draggable PaperLink AI Suggestion Cards */}
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between px-0.5">
                        <span className={`text-xs font-medium ${mutedText}`}>
                          PaperLink AI suggestions · Drag to reorder
                        </span>
                      </div>
                      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {suggestions.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            draggable
                            onDragStart={() => setDraggingSugId(item.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => handleSuggestionDrop(item.id)}
                            onDragEnd={() => setDraggingSugId(null)}
                            onClick={() => {
                              setInput(item.prompt);
                              composerRef.current?.focus();
                            }}
                            className={`group flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer ${bgCard} ${
                              draggingSugId === item.id ? 'opacity-50 scale-[0.98]' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium leading-snug truncate">
                                {item.title}
                              </div>
                              <div className={`mt-0.5 text-[11px] truncate ${mutedText}`}>
                                {item.subtitle}
                              </div>
                            </div>
                            <GripVertical
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 opacity-0 group-hover:opacity-60 transition-opacity ${mutedText}`}
                              aria-hidden="true"
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Recent Artifacts Row */}
                    {recentArtifacts.length > 0 && (
                      <div className="space-y-2.5 pt-2">
                        <div className="flex items-center justify-between px-0.5">
                          <span className={`text-xs font-medium ${mutedText}`}>
                            Recent artifacts
                          </span>
                          <button
                            type="button"
                            onClick={() => setArtifactsGalleryOpen(true)}
                            className={`text-xs font-medium ${mutedText} hover:underline cursor-pointer`}
                          >
                            View all
                          </button>
                        </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {recentArtifacts.slice(0, 3).map((art) => (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => {
                              const conv = conversations.find((c) => c.id === art.convId);
                              if (!conv) return;
                              setActiveConvId(conv.id);
                              openPanelItem(art.id, art.isHtml);
                            }}
                            className={`flex flex-col justify-between overflow-hidden rounded-2xl border p-3 text-left transition-colors cursor-pointer ${bgCard}`}
                          >
                            <div
                              className={`h-24 overflow-hidden rounded-lg border ${borderSubtle} ${
                                workspaceDark ? 'bg-[#0A0E16]' : 'bg-[#F4F7FB]'
                              } p-2.5 font-mono text-[10px] leading-relaxed ${mutedText}`}
                            >
                              {art.snippet}
                            </div>
                            <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-medium">{art.title}</span>
                              <span className={`shrink-0 text-[11px] tabular-nums ${mutedText}`}>
                                {formatShortDate(art.updatedAt)}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                    )}
                  </div>
                  </div>
                )}
              </div>
            ) : (
              /* Active Multi-Turn Conversation Thread */
              <>
                <div className="flex-1 overflow-y-auto overscroll-y-contain px-3.5 sm:px-6 pt-[calc(4.15rem+env(safe-area-inset-top))] pb-4 sm:pb-6">
                  <div className="mx-auto max-w-3xl space-y-5 sm:space-y-6">
                    {activeConversation.messages.map((msg) => {
                      const isUser = msg.role === 'user';
                      const blocks = !isUser && !msg.isError ? extractCodeBlocks(msg.text, msg.id) : [];

                      return (
                        <article
                          key={msg.id}
                          className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                        >
                          {isUser ? (
                            <div
                              className={`max-w-[85%] rounded-2xl border px-4 py-2.5 text-[15px] leading-relaxed ${
                                workspaceDark
                                  ? 'bg-[#1B253A] border-sky-400/25 text-[#F8FAFC]'
                                  : 'bg-blue-600/10 border-blue-600/20 text-[#0F172A]'
                              }`}
                            >
                              {msg.attachedNames && msg.attachedNames.length > 0 && (
                                <div className="mb-2 flex flex-wrap gap-1.5">
                                  {msg.attachedNames.map((fileName, fIdx) => {
                                    const matched = activeConversation.savedFiles?.find(
                                      (sf) => sf.name.toLowerCase() === fileName.toLowerCase()
                                    );
                                    const canOpen = Boolean(matched);
                                    const hasLiveUrl = matched
                                      ? Boolean(sessionFileUrlsRef.current.get(matched.id))
                                      : false;
                                    return canOpen && matched ? (
                                      <button
                                        key={`${fileName}_${fIdx}`}
                                        type="button"
                                        data-compact-control="true"
                                        onClick={() => openPanelItem(matched.id, hasLiveUrl)}
                                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                                          workspaceDark
                                            ? 'border-white/15 bg-white/10 text-sky-200 hover:bg-white/15'
                                            : 'border-blue-600/25 bg-white/80 text-blue-800 hover:bg-white'
                                        }`}
                                      >
                                        <FileText className="w-3 h-3 shrink-0" />
                                        <span className="truncate max-w-[180px]">{fileName}</span>
                                      </button>
                                    ) : (
                                      <span
                                        key={`${fileName}_${fIdx}`}
                                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] ${borderSubtle} ${mutedText}`}
                                      >
                                        <FileText className="w-3 h-3 shrink-0" />
                                        <span className="truncate max-w-[180px]">{fileName}</span>
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                              <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                            </div>
                          ) : (
                            <div className="w-full space-y-2.5">
                              <div className="flex items-center gap-2">
                                <PaperLinkDoubleLogo size="xs" dark={workspaceDark} />
                                <span
                                  className={`text-xs font-semibold ${
                                    workspaceDark ? 'text-slate-200' : 'text-slate-700'
                                  }`}
                                >
                                  PaperLink AI
                                </span>
                                {msg.isFallback && (
                                  <span
                                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                      workspaceDark ? 'text-amber-300' : 'text-amber-700'
                                    }`}
                                  >
                                    <WifiOff className="w-3 h-3" />
                                    Offline fallback
                                  </span>
                                )}
                              </div>

                              {msg.payloadNotice && (
                                <p className={`text-[11px] ${mutedText}`}>{msg.payloadNotice}</p>
                              )}

                              {msg.toolSteps && msg.toolSteps.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pb-0.5">
                                  {msg.toolSteps.map((st, sIdx) => (
                                    <span
                                      key={`${st.name}_${sIdx}`}
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                                        st.status === 'done'
                                          ? workspaceDark
                                            ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200'
                                            : 'border-emerald-600/30 bg-emerald-50 text-emerald-800'
                                          : workspaceDark
                                            ? 'border-rose-400/30 bg-rose-500/12 text-rose-200'
                                            : 'border-rose-600/30 bg-rose-50 text-rose-800'
                                      }`}
                                    >
                                      {st.status === 'done' ? (
                                        <Check className="w-3 h-3 shrink-0" />
                                      ) : (
                                        <X className="w-3 h-3 shrink-0" />
                                      )}
                                      <span>{st.label}</span>
                                      {st.detail && (
                                        <span className="opacity-75">· {st.detail}</span>
                                      )}
                                    </span>
                                  ))}
                                </div>
                              )}

                              <div
                                className={`text-[15px] leading-[1.7] break-words ${
                                  msg.isError
                                    ? workspaceDark
                                      ? 'text-red-300'
                                      : 'text-red-700'
                                    : workspaceDark
                                      ? 'text-[#E6ECF5]'
                                      : 'text-[#1E293B]'
                                }`}
                              >
                                <ChatMarkdown content={msg.text} dark={workspaceDark} />
                              </div>

                              {/* Generated Downloadable Tool Output Files */}
                              {msg.generatedFiles && msg.generatedFiles.length > 0 && (
                                <div className="flex flex-col gap-2 pt-1">
                                  {msg.generatedFiles.map((gf) => {
                                    const liveUrl = sessionFileUrlsRef.current.get(gf.id);
                                    const canPrev =
                                      Boolean(liveUrl) &&
                                      (gf.kind === 'image' ||
                                        gf.kind === 'video' ||
                                        gf.extension === 'pdf');
                                    return (
                                      <div
                                        key={gf.id}
                                        className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 ${
                                          workspaceDark
                                            ? 'border-sky-400/25 bg-[#121A2B] text-slate-100'
                                            : 'border-blue-600/20 bg-white text-slate-900 shadow-xs'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                          <span
                                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-[10px] font-bold uppercase ${
                                              workspaceDark
                                                ? 'border-yellow-400/30 bg-yellow-400/12 text-yellow-300'
                                                : 'border-blue-600/20 bg-blue-50 text-blue-700'
                                            }`}
                                          >
                                            {gf.extension || gf.kind}
                                          </span>
                                          <div className="min-w-0">
                                            <div className="truncate text-xs font-semibold">
                                              {gf.fileName}
                                            </div>
                                            <div className={`truncate text-[11px] ${mutedText}`}>
                                              {gf.summary}
                                            </div>
                                            {gf.palette && gf.palette.length > 0 && (
                                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                                {gf.palette.map((hex) => (
                                                  <span
                                                    key={hex}
                                                    title={hex}
                                                    className="inline-flex items-center gap-1 rounded border border-white/15 px-1.5 py-0.5 text-[10px] font-mono"
                                                  >
                                                    <span
                                                      className="h-2.5 w-2.5 rounded-sm"
                                                      style={{ backgroundColor: hex }}
                                                    />
                                                    {hex}
                                                  </span>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          {canPrev && (
                                            <button
                                              type="button"
                                              data-compact-control="true"
                                              onClick={() => openPanelItem(gf.id, true)}
                                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${borderSubtle} ${hoverItem}`}
                                            >
                                              <Eye className="w-3.5 h-3.5" />
                                              Preview
                                            </button>
                                          )}
                                          {liveUrl ? (
                                            <a
                                              href={liveUrl}
                                              download={gf.fileName}
                                              data-compact-control="true"
                                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                                                workspaceDark
                                                  ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                                                  : 'bg-blue-600 text-white hover:bg-blue-700'
                                              }`}
                                            >
                                              <Download className="w-3.5 h-3.5" />
                                              Download
                                            </a>
                                          ) : (
                                            <span className={`text-[10px] ${mutedText}`}>
                                              Session expired
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Generated File / Artifact quick-open cards (opens right-side Files panel) */}
                              {blocks.length > 0 && (
                                <div className="flex flex-wrap gap-2 pt-1">
                                  {blocks.map((blk) => {
                                    const isActive =
                                      outputPanelOpen && activePanelItem?.id === blk.id;
                                    return (
                                      <button
                                        key={blk.id}
                                        type="button"
                                        onClick={() =>
                                          openPanelItem(blk.id, blk.isHtmlPreviewable)
                                        }
                                        className={`inline-flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                          isActive
                                            ? workspaceDark
                                              ? 'border-yellow-400/75 bg-yellow-400/12 text-white'
                                              : 'border-blue-600 bg-blue-600/10 text-blue-950'
                                            : bgCard
                                        }`}
                                      >
                                        <FileCode2 className={`w-4 h-4 shrink-0 ${accentText}`} />
                                        <div className="min-w-0">
                                          <div className="font-semibold truncate max-w-[200px]">
                                            {blk.title}
                                          </div>
                                          <div className={`text-[11px] ${mutedText}`}>
                                            {blk.isHtmlPreviewable
                                              ? 'Live preview · Open file'
                                              : `${blk.language.toUpperCase()} file · Open on right`}
                                          </div>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Grounded web sources */}
                              {msg.sources && msg.sources.length > 0 && (
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs">
                                  <span className={`inline-flex items-center gap-1 ${mutedText}`}>
                                    <Globe className="w-3 h-3" />
                                    Sources:
                                  </span>
                                  {msg.sources.slice(0, 4).map((src, i) => (
                                    <a
                                      key={`${src.uri}_${i}`}
                                      href={src.uri}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`${accentLink} hover:underline truncate max-w-[200px]`}
                                    >
                                      {src.title || src.uri}
                                    </a>
                                  ))}
                                </div>
                              )}

                              {/* Quiet message action strip */}
                              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                <button
                                  type="button"
                                  data-compact-control="true"
                                  onClick={() => handleCopy(msg.text, msg.id)}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] ${mutedText} ${hoverItem} cursor-pointer`}
                                >
                                  {copiedId === msg.id ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-400" />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      Copy
                                    </>
                                  )}
                                </button>

                                {msg.retryPrompt && (
                                  <button
                                    type="button"
                                    data-compact-control="true"
                                    disabled={isBusy}
                                    onClick={() => void handleSend(msg.retryPrompt)}
                                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] ${
                                      workspaceDark ? 'text-amber-300' : 'text-amber-700'
                                    } ${hoverItem} cursor-pointer disabled:opacity-50`}
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    Retry
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}

                    {isBusy && (
                      <div className="flex items-center gap-2.5 py-2 text-sm">
                        <ClipingPapersLogo size="xs" showWordmark={false} />
                        <span className={mutedText}>
                          {execStatus || 'PaperLink AI is thinking…'}
                        </span>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                </div>

                {/* Bottom Docked Composer */}
                <div className="shrink-0 px-3 sm:px-6 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-2">
                  {renderComposer(false)}
                </div>
              </>
            )}
          </main>

          {/* Draggable Center Divider (Desktop only when Files/Artifacts Panel is open) */}
          {outputPanelOpen && !outputPanelExpanded && activePanelItem && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize chat and files panel"
              onPointerDown={startSplitResize}
              onDoubleClick={() => setOutputSplitPct(46)}
              title="Drag to resize panels (double-click to reset)"
              className="hidden lg:flex w-2 shrink-0 cursor-col-resize items-center justify-center group touch-none"
            >
              <div
                className={`h-10 w-1 rounded-full transition-colors ${
                  workspaceDark
                    ? 'bg-white/20 group-hover:bg-sky-400'
                    : 'bg-slate-900/20 group-hover:bg-blue-600'
                }`}
              />
            </div>
          )}

          {/* RIGHT-SIDE FILES & GENERATED ARTIFACTS PANEL (Never duplicates plain center chat text) */}
          {outputPanelOpen && activePanelItem && (() => {
            const isArtifact = activePanelItem.type === 'artifact';
            const liveFileUrl = !isArtifact
              ? sessionFileUrlsRef.current.get(activePanelItem.id)
              : undefined;
            const isLiveImage = !isArtifact && activePanelItem.file.kind === 'image' && Boolean(liveFileUrl);
            const isLiveVideo = !isArtifact && activePanelItem.file.kind === 'video' && Boolean(liveFileUrl);
            const isLivePdf = !isArtifact && activePanelItem.file.extension === 'pdf' && Boolean(liveFileUrl);
            const canPreview = isArtifact ? activePanelItem.isHtmlPreviewable : isLiveImage || isLiveVideo || isLivePdf;
            const copyText = isArtifact
              ? activePanelItem.code
              : activePanelItem.file.excerpt || '';
            const canDownload = isArtifact || Boolean(liveFileUrl) || Boolean(activePanelItem.file.excerpt);

            return (
              <aside
                style={
                  !outputPanelExpanded
                    ? ({ '--split-w': `${outputSplitPct}%` } as React.CSSProperties)
                    : undefined
                }
                aria-label="Files and Artifacts Panel"
                className={`${
                  outputPanelExpanded
                    ? 'flex-1 w-full'
                    : 'fixed inset-0 z-40 lg:static lg:z-auto w-full lg:w-[var(--split-w)] lg:shrink-0'
                } flex flex-col h-full border-l ${bgSidebar} pt-[calc(3.85rem+env(safe-area-inset-top))] pb-[env(safe-area-inset-bottom)] lg:pt-14 lg:pb-0`}
              >
                {/* Panel Header */}
                <div className={`flex flex-wrap items-center justify-between gap-2 border-b ${borderSubtle} px-3 sm:px-4 py-2.5`}>
                  <div className="flex items-center gap-2 min-w-0">
                    {isArtifact ? (
                      <Code2 className={`w-4 h-4 shrink-0 ${accentText}`} />
                    ) : activePanelItem.file.kind === 'image' ? (
                      <ImageIcon className={`w-4 h-4 shrink-0 ${accentText}`} />
                    ) : (
                      <FileText className={`w-4 h-4 shrink-0 ${accentText}`} />
                    )}
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold leading-tight">
                        {activePanelItem.title}
                      </h2>
                      <p className={`text-[11px] leading-tight ${mutedText}`}>
                        {isArtifact
                          ? `Generated ${activePanelItem.language.toUpperCase()} file`
                          : `Attached · ${activePanelItem.file.info}`}
                      </p>
                    </div>

                    {conversationPanelItems.length > 1 && (
                      <div className={`ml-1 inline-flex items-center gap-0.5 text-[11px] tabular-nums ${mutedText}`}>
                        <button
                          type="button"
                          disabled={activePanelItemIdx <= 0}
                          onClick={() => {
                            const prev = conversationPanelItems[activePanelItemIdx - 1];
                            if (!prev) return;
                            const preferPrev =
                              prev.type === 'artifact'
                                ? prev.isHtmlPreviewable
                                : Boolean(sessionFileUrlsRef.current.get(prev.id));
                            openPanelItem(prev.id, preferPrev);
                          }}
                          aria-label="Previous file"
                          className={`p-1 rounded ${hoverItem} disabled:opacity-30 cursor-pointer`}
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span>
                          {activePanelItemIdx + 1} / {conversationPanelItems.length}
                        </span>
                        <button
                          type="button"
                          disabled={activePanelItemIdx >= conversationPanelItems.length - 1}
                          onClick={() => {
                            const next = conversationPanelItems[activePanelItemIdx + 1];
                            if (!next) return;
                            const preferNext =
                              next.type === 'artifact'
                                ? next.isHtmlPreviewable
                                : Boolean(sessionFileUrlsRef.current.get(next.id));
                            openPanelItem(next.id, preferNext);
                          }}
                          aria-label="Next file"
                          className={`p-1 rounded ${hoverItem} disabled:opacity-30 cursor-pointer`}
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Preview / Code or Text switch */}
                    {canPreview && (
                      <div
                        className={`inline-flex items-center rounded-lg border ${borderSubtle} p-0.5 text-[11px]`}
                      >
                        <button
                          type="button"
                          data-compact-control="true"
                          onClick={() => setOutputViewMode('preview')}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium cursor-pointer ${
                            outputViewMode === 'preview' ? activeItem : mutedText
                          }`}
                        >
                          <Eye className="w-3 h-3" />
                          Preview
                        </button>
                        {(isArtifact || activePanelItem.file.excerpt) && (
                          <button
                            type="button"
                            data-compact-control="true"
                            onClick={() => setOutputViewMode('source')}
                            className={`rounded-md px-2 py-1 font-medium cursor-pointer ${
                              outputViewMode === 'source' ? activeItem : mutedText
                            }`}
                          >
                            {isArtifact ? 'Code' : 'Text'}
                          </button>
                        )}
                      </div>
                    )}

                    {copyText && (
                      <button
                        type="button"
                        data-compact-control="true"
                        onClick={() => handleCopy(copyText, 'output_panel')}
                        title="Copy content"
                        aria-label="Copy content"
                        className={`flex h-8 w-8 items-center justify-center rounded-lg ${mutedText} ${hoverItem} cursor-pointer`}
                      >
                        {copiedId === 'output_panel' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    {canDownload && (
                      <button
                        type="button"
                        data-compact-control="true"
                        onClick={handleDownloadPanelItem}
                        title="Download file"
                        aria-label="Download file"
                        className={`flex h-8 w-8 items-center justify-center rounded-lg ${mutedText} ${hoverItem} cursor-pointer`}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => setOutputPanelExpanded((e) => !e)}
                      title={outputPanelExpanded ? 'Split view' : 'Expand panel'}
                      aria-label={outputPanelExpanded ? 'Restore split view' : 'Expand panel'}
                      className={`hidden lg:flex h-8 w-8 items-center justify-center rounded-lg ${mutedText} ${hoverItem} cursor-pointer`}
                    >
                      {outputPanelExpanded ? (
                        <Minimize2 className="w-3.5 h-3.5" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => {
                        setOutputPanelOpen(false);
                        setOutputPanelExpanded(false);
                      }}
                      title="Close files panel"
                      aria-label="Close files panel"
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${mutedText} ${hoverItem} cursor-pointer`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* File & Artifact Tabs */}
                {conversationPanelItems.length > 1 && (
                  <div className={`flex items-center gap-1 overflow-x-auto border-b ${borderSubtle} px-3 py-1.5 no-scrollbar`}>
                    {conversationPanelItems.map((item) => {
                      const isSel = activePanelItem.id === item.id;
                      const preferPrev =
                        item.type === 'artifact'
                          ? item.isHtmlPreviewable
                          : Boolean(sessionFileUrlsRef.current.get(item.id));
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openPanelItem(item.id, preferPrev)}
                          className={`inline-flex items-center gap-1.5 shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer max-w-[180px] ${
                            isSel ? activeItem : `${mutedText} ${hoverItem}`
                          }`}
                        >
                          {item.type === 'artifact' ? (
                            <Code2 className="w-3 h-3 shrink-0" />
                          ) : (
                            <FileText className="w-3 h-3 shrink-0" />
                          )}
                          <span className="truncate">{item.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Panel Body */}
                <div className="flex-1 overflow-y-auto p-4">
                  {isArtifact ? (
                    outputViewMode === 'preview' && activePanelItem.isHtmlPreviewable ? (
                      <iframe
                        title={activePanelItem.title}
                        sandbox=""
                        srcDoc={activePanelItem.code}
                        className="h-full min-h-[460px] w-full rounded-xl border border-black/15 bg-white"
                      />
                    ) : (
                      <pre
                        className={`overflow-x-auto rounded-xl border ${borderSubtle} ${
                          workspaceDark
                            ? 'bg-[#080C14] text-[#F1F5F9]'
                            : 'bg-white text-[#0F172A]'
                        } p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words`}
                      >
                        <code>{activePanelItem.code}</code>
                      </pre>
                    )
                  ) : isLiveImage && outputViewMode === 'preview' ? (
                    <div className="flex h-full items-center justify-center rounded-xl border border-white/10 bg-black/20 p-3">
                      <img
                        src={liveFileUrl}
                        alt={activePanelItem.file.name}
                        className="max-h-full max-w-full rounded-lg object-contain shadow-lg"
                      />
                    </div>
                  ) : isLiveVideo && outputViewMode === 'preview' ? (
                    <div className="flex h-full items-center justify-center rounded-xl border border-white/10 bg-black/40 p-3">
                      <video
                        src={liveFileUrl}
                        controls
                        playsInline
                        className="max-h-full max-w-full rounded-lg shadow-lg"
                      />
                    </div>
                  ) : isLivePdf && outputViewMode === 'preview' ? (
                    <iframe
                      title={activePanelItem.file.name}
                      src={liveFileUrl}
                      className="h-full min-h-[500px] w-full rounded-xl border border-white/10 bg-white"
                    />
                  ) : activePanelItem.file.excerpt ? (
                    <pre
                      className={`overflow-x-auto rounded-xl border ${borderSubtle} ${
                        workspaceDark
                          ? 'bg-[#080C14] text-[#E6ECF5]'
                          : 'bg-white text-[#0F172A]'
                      } p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words`}
                    >
                      {activePanelItem.file.excerpt}
                    </pre>
                  ) : (
                    <div
                      className={`flex h-full min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed ${borderSubtle} p-6 text-center`}
                    >
                      <FileText className={`mb-2 h-7 w-7 ${mutedText}`} />
                      <p className="text-sm font-medium">{activePanelItem.file.name}</p>
                      <p className={`mt-1 max-w-xs text-xs ${mutedText}`}>
                        Preview is unavailable after reloading or for scanned image-only PDFs. Re-attach the file to preview it live.
                      </p>
                    </div>
                  )}
                </div>
              </aside>
            );
          })()}
        </div>
      </div>

      {/* Search Conversations Modal */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search conversations"
          className="fixed inset-0 z-[70] flex items-start justify-center bg-black/55 backdrop-blur-xs pt-20 px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg overflow-hidden rounded-2xl border ${borderSubtle} ${
              workspaceDark ? 'bg-[#101521]' : 'bg-white'
            } shadow-2xl`}
          >
            <div className={`flex items-center gap-2.5 border-b ${borderSubtle} px-4 py-3`}>
              <Search className={`w-4 h-4 ${mutedText}`} />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search past chats…"
                className="flex-1 bg-transparent text-sm focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className={`p-1 rounded-lg ${mutedText} ${hoverItem} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
              {filteredSearchConvs.length === 0 ? (
                <p className={`px-3 py-8 text-center text-xs ${mutedText}`}>
                  No matching conversations found.
                </p>
              ) : (
                filteredSearchConvs.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${hoverItem} cursor-pointer`}
                  >
                    <span className="truncate font-medium">{conv.title}</span>
                    <span className={`shrink-0 text-[11px] tabular-nums ${mutedText}`}>
                      {formatShortDate(conv.updatedAt)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Artifacts Gallery Modal */}
      {artifactsGalleryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Generated artifacts"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={() => setArtifactsGalleryOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border ${borderSubtle} ${
              workspaceDark ? 'bg-[#101521]' : 'bg-white'
            } shadow-2xl`}
          >
            <div className={`flex items-center justify-between border-b ${borderSubtle} px-5 py-3.5`}>
              <div className="flex items-center gap-2">
                <Layers className={`w-4 h-4 ${accentText}`} />
                <h2 className="text-sm font-semibold">Artifacts &amp; Outputs</h2>
              </div>
              <button
                type="button"
                onClick={() => setArtifactsGalleryOpen(false)}
                aria-label="Close artifacts gallery"
                className={`p-1.5 rounded-lg ${mutedText} ${hoverItem} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {recentArtifacts.length === 0 ? (
                <p className={`py-14 text-center text-sm ${mutedText}`}>
                  Generated code files, certificates, and live HTML/SVG previews will appear here.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {recentArtifacts.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => {
                        setActiveConvId(art.convId);
                        openPanelItem(art.id, art.isHtml);
                        setArtifactsGalleryOpen(false);
                      }}
                      className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer ${bgCard}`}
                    >
                      <div
                        className={`h-24 overflow-hidden rounded-lg border ${borderSubtle} ${
                          workspaceDark ? 'bg-[#0A0E16]' : 'bg-[#F4F7FB]'
                        } p-2 font-mono text-[10px] leading-relaxed ${mutedText}`}
                      >
                        {art.snippet}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium">{art.title}</span>
                        <span className={`shrink-0 text-[11px] ${mutedText}`}>{art.kind}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
