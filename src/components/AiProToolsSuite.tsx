import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  FileCheck2,
  FileText,
  FolderGit2,
  Globe2,
  Linkedin,
  Loader2,
  Lock,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { callAiPro, fileToDownscaledBase64 } from '../services/aiProClient';
import { extractDocumentText } from '../services/documentParser';
import { triggerRobotToast } from '../services/robotToast';

export type AiProToolMode =
  | 'ai-linkedin'
  | 'ai-humanizer'
  | 'ai-grammar'
  | 'ai-assignments'
  | 'ai-summarize'
  | 'ai-translate';

interface AiProToolsSuiteProps {
  tool: AiProToolMode;
  isPro: boolean;
  onRequestUpgrade: (title: string, description: string) => void;
  onApplyCoverCopy?: (copy: { title: string; subtitle: string; summary: string }) => void;
}

const LANGUAGES = [
  'Spanish',
  'French',
  'German',
  'Urdu',
  'Arabic',
  'Hindi',
  'Chinese (Simplified)',
  'Japanese',
  'Korean',
  'Portuguese',
  'Italian',
  'Turkish',
  'Russian',
  'Dutch',
  'Polish',
  'Indonesian',
  'Malay',
  'Vietnamese',
  'Thai',
  'Bengali',
  'Persian (Farsi)',
  'Swedish',
  'Norwegian',
  'Greek',
  'English',
];

const TOOL_HEADERS: Record<
  AiProToolMode,
  {
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    badge: string;
  }
> = {
  'ai-linkedin': {
    title: 'AI LinkedIn Profile Analyzer',
    subtitle: 'Score your profile for recruiter search visibility and generate ready-to-paste headline, About, and experience edits.',
    icon: Linkedin,
    badge: 'Career Pro',
  },
  'ai-humanizer': {
    title: 'Document Humanizer & Originality Check',
    subtitle: 'Detect robotic/AI-like phrasing and originality risk signals, then rewrite into natural human cadence.',
    icon: FileCheck2,
    badge: 'Writing Pro',
  },
  'ai-grammar': {
    title: 'AI Grammar, Style & Tone Checker',
    subtitle: 'Catch grammar, spelling, punctuation, clarity, and passive-voice issues with itemized before/after explanations.',
    icon: Sparkles,
    badge: 'Editor Pro',
  },
  'ai-assignments': {
    title: 'Bulk Assignments Checker (AI-OCR)',
    subtitle: 'Upload multiple student submissions (scans, handwritten photos, PDFs, DOCX, TXT), grade against your rubric, and export a CSV gradebook.',
    icon: FolderGit2,
    badge: 'Educator Pro',
  },
  'ai-summarize': {
    title: 'AI Document Summarizer & Cover Copywriter',
    subtitle: 'Create executive summaries, study notes, action items, or polished cover-page titles and bullet outlines.',
    icon: FileText,
    badge: 'Docs Pro',
  },
  'ai-translate': {
    title: 'Multi-Language Document Translator',
    subtitle: 'Translate full documents into 25+ languages while preserving headings, bullets, and formatting.',
    icon: Globe2,
    badge: 'Global Pro',
  },
};

function ScoreRing({ label, score }: { label: string; score: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score || 0)));
  const color =
    clamped >= 80
      ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : clamped >= 60
        ? 'text-amber-700 dark:text-yellow-400 border-amber-400/40 bg-amber-400/10'
        : 'text-rose-600 dark:text-rose-400 border-rose-500/40 bg-rose-500/10';
  return (
    <div className={`rounded-xl border px-3 py-2.5 text-center ${color}`}>
      <p className="text-xl font-black leading-none">{clamped}</p>
      <p className="text-[11px] font-semibold mt-1 opacity-85">{label}</p>
    </div>
  );
}

interface GradedSubmission {
  id: string;
  fileName: string;
  status: 'pending' | 'grading' | 'done' | 'error';
  error?: string;
  studentName?: string;
  ocrExcerpt?: string;
  score?: number;
  maxMarks?: number;
  gradeLetter?: string;
  summary?: string;
  strengths?: string[];
  mistakes?: string[];
  feedback?: string;
  aiWritingNote?: string;
}

export const AiProToolsSuite: React.FC<AiProToolsSuiteProps> = ({
  tool,
  isPro,
  onRequestUpgrade,
  onApplyCoverCopy,
}) => {
  const [inputText, setInputText] = useState('');
  const [secondaryText, setSecondaryText] = useState('');
  const [tone, setTone] = useState('professional');
  const [targetLang, setTargetLang] = useState('Spanish');
  const [summaryMode, setSummaryMode] = useState<'executive' | 'bullets' | 'study-notes' | 'action-items' | 'copywriter'>('executive');
  const [maxMarks, setMaxMarks] = useState(100);
  const [uploadedName, setUploadedName] = useState('');

  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Bulk assignment queue
  const [assignmentFiles, setAssignmentFiles] = useState<File[]>([]);
  const [gradedItems, setGradedItems] = useState<GradedSubmission[]>([]);
  const cancelBatchRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bulkInputRef = useRef<HTMLInputElement | null>(null);

  const meta = TOOL_HEADERS[tool];
  const HeaderIcon = meta.icon;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
      triggerRobotToast({
        message: 'Copied to clipboard!',
        expression: 'thumbs-up',
        durationMs: 2000,
      });
    } catch {
      triggerRobotToast({
        message: 'Could not copy automatically',
        subText: 'Select the text and press Ctrl+C / Cmd+C.',
        expression: 'curious',
        durationMs: 2400,
      });
    }
  };

  const downloadTxt = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleSingleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setError(`"${file.name}" exceeds the 50 MB upload limit.`);
      return;
    }
    setExtracting(true);
    setError(null);
    try {
      let text = '';
      if (file.type === 'text/plain' || /\.(txt|md|csv)$/i.test(file.name)) {
        text = await file.text();
      } else {
        const parsed = await extractDocumentText(file);
        text = parsed.text || '';
      }
      if (!text.trim()) {
        setError(`No selectable text was found in "${file.name}". For scanned images, use Bulk Assignments Checker (AI-OCR).`);
      } else {
        setInputText(text.slice(0, 48_000));
        setUploadedName(file.name);
        setResult(null);
      }
    } catch (err: any) {
      setError(err?.message || `Failed to read "${file.name}".`);
    } finally {
      setExtracting(false);
    }
  };

  const handleBulkFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    const valid = files.filter((f) => f.size <= 50 * 1024 * 1024);
    if (valid.length < files.length) {
      setError('Some files were skipped because they exceed 50 MB.');
    }
    setAssignmentFiles((prev) => [...prev, ...valid].slice(0, 40));
  };

  const runSingleTool = async () => {
    if (!isPro) {
      onRequestUpgrade(meta.title, `${meta.subtitle} Unlock all AI Pro tools for just $2/year.`);
      return;
    }
    if (!inputText.trim() && !(tool === 'ai-summarize' && summaryMode === 'copywriter' && uploadedName)) {
      setError('Please paste text or upload a document first.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      if (tool === 'ai-linkedin') {
        const res = await callAiPro({
          action: 'linkedin-analyze',
          text: inputText,
          secondaryText,
        });
        setResult(res);
      } else if (tool === 'ai-humanizer') {
        const res = await callAiPro({
          action: 'humanize-plagiarism',
          text: inputText,
          tone,
          mode: 'both',
        });
        setResult(res);
      } else if (tool === 'ai-grammar') {
        const res = await callAiPro({
          action: 'grammar-check',
          text: inputText,
          tone,
        });
        setResult(res);
      } else if (tool === 'ai-summarize') {
        if (summaryMode === 'copywriter') {
          const res = await callAiPro({
            action: 'cover-copywriter',
            text: inputText,
            secondaryText,
            tone,
            fileName: uploadedName,
          });
          setResult({ ...res, _isCopywriter: true });
        } else {
          const res = await callAiPro({
            action: 'doc-summarize',
            text: inputText,
            mode: summaryMode,
          });
          setResult(res);
        }
      } else if (tool === 'ai-translate') {
        const res = await callAiPro({
          action: 'doc-translate',
          text: inputText,
          targetLanguage: targetLang,
          tone,
        });
        setResult(res);
      }
    } catch (err: any) {
      setError(err?.message || 'AI analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const runBulkAssignments = async () => {
    if (!isPro) {
      onRequestUpgrade(meta.title, `${meta.subtitle} Upgrade to PaperLink Pro for $2/year.`);
      return;
    }
    if (assignmentFiles.length === 0) {
      setError('Upload at least one student assignment (image, PDF, DOCX, or TXT).');
      return;
    }

    cancelBatchRef.current = false;
    setLoading(true);
    setError(null);

    const initial: GradedSubmission[] = assignmentFiles.map((f, idx) => ({
      id: `${Date.now()}_${idx}`,
      fileName: f.name,
      status: 'pending',
    }));
    setGradedItems(initial);

    for (let i = 0; i < assignmentFiles.length; i++) {
      if (cancelBatchRef.current) break;
      const file = assignmentFiles[i];
      const itemId = initial[i].id;

      setGradedItems((prev) =>
        prev.map((it) => (it.id === itemId ? { ...it, status: 'grading' } : it))
      );

      try {
        let extractedText = '';
        let inlineImage: { mimeType: string; data: string } | undefined;

        if (file.type.startsWith('image/')) {
          inlineImage = await fileToDownscaledBase64(file, 1600, 0.82);
        } else if (file.type === 'text/plain' || /\.(txt|md)$/i.test(file.name)) {
          extractedText = (await file.text()).slice(0, 24_000);
        } else if (/\.(docx)$/i.test(file.name)) {
          const parsed = await extractDocumentText(file);
          extractedText = (parsed.text || '').slice(0, 24_000);
        } else if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
          try {
            const parsed = await extractDocumentText(file);
            extractedText = (parsed.text || '').slice(0, 24_000);
          } catch {
            extractedText = '';
          }
          // If scanned PDF with minimal selectable text, send inline PDF for Gemini multimodal OCR
          if (extractedText.trim().length < 60) {
            inlineImage = await fileToDownscaledBase64(file);
          }
        }

        const graded = await callAiPro({
          action: 'bulk-assignment-grade',
          fileName: file.name,
          text: extractedText,
          secondaryText,
          maxMarks,
          inlineImage,
        });

        setGradedItems((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  status: 'done',
                  studentName: graded.studentName || file.name,
                  ocrExcerpt: graded.ocrExcerpt || '',
                  score: graded.score,
                  maxMarks: graded.maxMarks || maxMarks,
                  gradeLetter: graded.gradeLetter || '',
                  summary: graded.summary || '',
                  strengths: graded.strengths || [],
                  mistakes: graded.mistakes || [],
                  feedback: graded.feedback || '',
                  aiWritingNote: graded.aiWritingNote || '',
                }
              : it
          )
        );
      } catch (err: any) {
        setGradedItems((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? { ...it, status: 'error', error: err?.message || 'Grading failed' }
              : it
          )
        );
      }
    }

    setLoading(false);
  };

  const exportGradebookCsv = () => {
    const done = gradedItems.filter((g) => g.status === 'done');
    if (done.length === 0) return;
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['File Name', 'Student Name', 'Score', 'Max Marks', 'Grade', 'Summary', 'Feedback', 'AI Note'].join(','),
      ...done.map((g) =>
        [
          esc(g.fileName),
          esc(g.studentName),
          esc(g.score),
          esc(g.maxMarks),
          esc(g.gradeLetter),
          esc(g.summary),
          esc(g.feedback),
          esc(g.aiWritingNote),
        ].join(',')
      ),
    ];
    downloadTxt(`paperlink-gradebook-${new Date().toISOString().slice(0, 10)}.csv`, rows.join('\n'));
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 border border-blue-500/20 dark:border-yellow-400/30 flex items-center justify-center shrink-0">
              <HeaderIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/12 dark:bg-yellow-400/15 border border-blue-500/25 dark:border-yellow-400/35 text-blue-800 dark:text-yellow-300 text-[11px] font-bold">
                  <Sparkles className="w-3 h-3" />
                  <span>{meta.badge}</span>
                </span>
                {isPro ? (
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Free &amp; Unlimited
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Locked</span>
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-zinc-950 dark:text-white mt-1">
                {meta.title}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                {meta.subtitle}
              </p>
            </div>
          </div>

          {!isPro && (
            <button
              type="button"
              onClick={() =>
                onRequestUpgrade(meta.title, `${meta.subtitle} Upgrade to PaperLink Pro for just $2/year.`)
              }
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Unlock Pro — $2/yr</span>
            </button>
          )}
        </div>
      </div>

      {/* BULK ASSIGNMENTS CHECKER (AI-OCR) */}
      {tool === 'ai-assignments' ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 sm:p-5 space-y-4 shadow-xs">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-3 space-y-1.5">
                <label className="text-xs font-bold text-zinc-800 dark:text-zinc-200 block">
                  Question Prompt / Grading Rubric (optional)
                </label>
                <textarea
                  rows={3}
                  value={secondaryText}
                  onChange={(e) => setSecondaryText(e.target.value)}
                  placeholder="Example: Question 1 (40 pts): Explain binary search time complexity. Question 2 (60 pts): Write clean pseudocode with edge cases."
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--pl-accent)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-800 dark:text-zinc-200 block">
                  Total Marks
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(Math.max(1, Math.min(1000, Number(e.target.value) || 100)))}
                  className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--pl-accent)]"
                />
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Up to 40 files / batch</p>
              </div>
            </div>

            <div className="rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-950/60 p-5 text-center space-y-2.5">
              <input
                ref={bulkInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.docx,.txt,.md"
                onChange={handleBulkFilesSelected}
                className="hidden"
              />
              <Upload className="w-6 h-6 mx-auto text-blue-600 dark:text-yellow-400" />
              <p className="text-xs font-bold text-zinc-900 dark:text-white">
                Drop scanned photos, handwritten pages, PDFs, DOCX, or TXT files
              </p>
              <button
                type="button"
                onClick={() => bulkInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-bold cursor-pointer hover:opacity-90"
              >
                Select Student Submissions
              </button>
            </div>

            {assignmentFiles.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-800 dark:text-zinc-200">
                    {assignmentFiles.length} submission{assignmentFiles.length === 1 ? '' : 's'} queued
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAssignmentFiles([]);
                      setGradedItems([]);
                    }}
                    disabled={loading}
                    className="text-rose-600 dark:text-rose-400 font-semibold hover:underline cursor-pointer disabled:opacity-50"
                  >
                    Clear All
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                  {assignmentFiles.map((f, idx) => (
                    <span
                      key={`${f.name}_${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      <span className="max-w-[180px] truncate">{f.name}</span>
                      {!loading && (
                        <button
                          type="button"
                          onClick={() => setAssignmentFiles((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove ${f.name}`}
                          className="text-zinc-500 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void runBulkAssignments()}
                disabled={loading || assignmentFiles.length === 0}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                <span>{loading ? 'Reading OCR & Grading…' : `Grade ${assignmentFiles.length || ''} Submission(s)`}</span>
              </button>

              {loading && (
                <button
                  type="button"
                  onClick={() => {
                    cancelBatchRef.current = true;
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Stop Batch</span>
                </button>
              )}

              {gradedItems.some((g) => g.status === 'done') && (
                <button
                  type="button"
                  onClick={exportGradebookCsv}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Gradebook CSV</span>
                </button>
              )}
            </div>
          </div>

          {gradedItems.length > 0 && (
            <div className="space-y-3">
              {gradedItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 space-y-2.5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-zinc-950 dark:text-white">
                        {item.studentName || item.fileName}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.fileName}</p>
                    </div>
                    {item.status === 'grading' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-yellow-400">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        OCR &amp; Grading…
                      </span>
                    )}
                    {item.status === 'pending' && (
                      <span className="text-xs text-zinc-500">Queued</span>
                    )}
                    {item.status === 'error' && (
                      <span className="text-xs font-bold text-rose-600 dark:text-rose-400">{item.error}</span>
                    )}
                    {item.status === 'done' && (
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-black">
                          {item.score} / {item.maxMarks} ({item.gradeLetter})
                        </span>
                      </div>
                    )}
                  </div>

                  {item.status === 'done' && (
                    <div className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 pt-1 border-t border-zinc-100 dark:border-zinc-800">
                      <p className="leading-relaxed">{item.summary}</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 p-3">
                          <p className="font-bold text-emerald-800 dark:text-emerald-300 mb-1">Strengths</p>
                          <ul className="list-disc pl-4 space-y-0.5">
                            {(item.strengths || []).map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60 p-3">
                          <p className="font-bold text-amber-800 dark:text-amber-300 mb-1">Areas to Improve</p>
                          <ul className="list-disc pl-4 space-y-0.5">
                            {(item.mistakes || []).map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      <p className="rounded-xl bg-zinc-50 dark:bg-zinc-900 p-2.5 border border-zinc-200 dark:border-zinc-800">
                        <strong className="text-zinc-900 dark:text-white">Teacher Feedback: </strong>
                        {item.feedback}
                      </p>
                      {item.aiWritingNote && (
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          <strong>Originality Note:</strong> {item.aiWritingNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* SINGLE-DOCUMENT AI PRO TOOLS */
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 sm:p-5 space-y-3.5 shadow-xs">
            {/* Sub-mode controls */}
            {tool === 'ai-summarize' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { id: 'executive', label: 'Executive Summary' },
                  { id: 'bullets', label: 'Key Bullets' },
                  { id: 'study-notes', label: 'Study Notes' },
                  { id: 'action-items', label: 'Action Items' },
                  { id: 'copywriter', label: 'Cover-Page Copywriter' },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSummaryMode(m.id);
                      setResult(null);
                    }}
                    className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      summaryMode === m.id
                        ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] border-transparent'
                        : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {tool === 'ai-linkedin' && (
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                    Target Role / Industry (optional)
                  </label>
                  <input
                    type="text"
                    value={secondaryText}
                    onChange={(e) => setSecondaryText(e.target.value)}
                    placeholder="e.g., Senior Frontend Engineer · FinTech, Product Manager, Data Analyst"
                    className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[var(--pl-accent)]"
                  />
                </div>
              )}

              {(tool === 'ai-humanizer' || tool === 'ai-grammar' || tool === 'ai-translate' || (tool === 'ai-summarize' && summaryMode === 'copywriter')) && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Tone / Style</label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  >
                    <option value="natural">Natural &amp; Human</option>
                    <option value="professional">Professional &amp; Clear</option>
                    <option value="academic">Academic &amp; Formal</option>
                    <option value="executive">Executive &amp; Crisp</option>
                    <option value="conversational">Warm &amp; Conversational</option>
                  </select>
                </div>
              )}

              {tool === 'ai-translate' && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                    Target Language
                  </label>
                  <select
                    value={targetLang}
                    onChange={(e) => setTargetLang(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  {tool === 'ai-linkedin'
                    ? 'Paste LinkedIn Headline, About, Experience & Skills (or upload LinkedIn PDF)'
                    : 'Paste Document Text or Upload PDF / DOCX / TXT'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md,.csv"
                    onChange={(e) => void handleSingleFileUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={extracting}
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-[11px] font-bold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--pl-accent)]"
                  >
                    {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>{extracting ? 'Reading…' : 'Upload File'}</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={8}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  tool === 'ai-linkedin'
                    ? 'Tip: On LinkedIn click "More → Save to PDF" on your profile and upload it here, or paste your headline, About section, and experience.'
                    : 'Paste your document text here (up to 48,000 characters in Pro)…'
                }
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed focus:outline-none focus:border-[var(--pl-accent)]"
              />
              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                <span>{uploadedName ? `Loaded: ${uploadedName}` : 'Ready for text or file input'}</span>
                <span>{inputText.length.toLocaleString()} / 48,000 chars</span>
              </div>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void runSingleTool()}
              disabled={loading}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>
                {loading
                  ? 'Analyzing with PaperLink AI…'
                  : tool === 'ai-linkedin'
                    ? 'Analyze LinkedIn Profile'
                    : tool === 'ai-humanizer'
                      ? 'Check Originality & Humanize'
                      : tool === 'ai-grammar'
                        ? 'Check Grammar & Style'
                        : tool === 'ai-translate'
                          ? `Translate to ${targetLang}`
                          : summaryMode === 'copywriter'
                            ? 'Generate Cover Copy'
                            : 'Summarize Document'}
              </span>
            </button>
          </div>

          {/* RESULTS AREA */}
          {result && tool === 'ai-linkedin' && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-5 shadow-xs">
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                <ScoreRing label="Overall" score={result.overallScore} />
                <ScoreRing label="Headline" score={result.sectionScores?.headline} />
                <ScoreRing label="About" score={result.sectionScores?.about} />
                <ScoreRing label="Experience" score={result.sectionScores?.experience} />
                <ScoreRing label="Skills" score={result.sectionScores?.skills} />
                <ScoreRing label="Keywords" score={result.sectionScores?.keywords} />
              </div>

              <p className="text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200 rounded-xl bg-zinc-50 dark:bg-zinc-900 p-3 border border-zinc-200 dark:border-zinc-800">
                <strong className="text-blue-700 dark:text-yellow-400">Recruiter Readiness: </strong>
                {result.recruiterReadiness}
              </p>

              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                  Suggested LinkedIn Headlines
                </h3>
                {(result.headlineSuggestions || []).map((hl: string, i: number) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                  >
                    <span>{hl}</span>
                    <button
                      type="button"
                      onClick={() => void copyText(`hl_${i}`, hl)}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {copiedKey === `hl_${i}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === `hl_${i}` ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                    Optimized &quot;About&quot; Section
                  </h3>
                  <button
                    type="button"
                    onClick={() => void copyText('about', result.rewrittenAbout || '')}
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'about' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy About</span>
                  </button>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {result.rewrittenAbout}
                </div>
              </div>

              {(result.experienceUpgrades || []).length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                    Specific Profile Edits
                  </h3>
                  <div className="space-y-2">
                    {result.experienceUpgrades.map((up: any, i: number) => (
                      <div key={i} className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 space-y-1 text-xs">
                        <p className="font-bold text-zinc-950 dark:text-white">{up.area}</p>
                        <p className="text-rose-600 dark:text-rose-400">Issue: {up.issue}</p>
                        <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                          Suggested Edit: {up.suggestedEdit}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {(result.recommendedKeywords || []).map((kw: string) => (
                  <span
                    key={kw}
                    className="px-2.5 py-1 rounded-lg bg-blue-500/10 dark:bg-yellow-400/12 border border-blue-500/25 dark:border-yellow-400/30 text-[11px] font-bold text-blue-800 dark:text-yellow-300"
                  >
                    + {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {result && tool === 'ai-humanizer' && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-4 shadow-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <ScoreRing label="Originality Signal" score={result.originalityScore} />
                <ScoreRing label="Human Cadence" score={result.humanLikelihoodScore} />
                <div className="col-span-2 sm:col-span-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2.5 flex flex-col items-center justify-center text-center">
                  <p className="text-sm font-black text-zinc-950 dark:text-white">{result.riskLevel}</p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Risk Level</p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">{result.summaryVerdict}</p>

              {(result.flaggedPassages || []).length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                    Flagged Robotic / Generic Passages
                  </h3>
                  {result.flaggedPassages.map((fp: any, i: number) => (
                    <div key={i} className="p-3 rounded-xl border border-amber-200 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 text-xs space-y-1">
                      <p className="font-mono text-zinc-900 dark:text-zinc-100">&ldquo;{fp.excerpt}&rdquo;</p>
                      <p className="text-amber-800 dark:text-amber-300">{fp.reason}</p>
                      <p className="text-emerald-700 dark:text-emerald-300 font-semibold">→ {fp.suggestion}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                    Humanized Rewrite
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText('human', result.humanizedText || '')}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'human' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTxt('humanized-document.txt', result.humanizedText || '')}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.TXT</span>
                    </button>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed text-zinc-900 dark:text-zinc-100">
                  {result.humanizedText}
                </div>
              </div>

              {result.disclaimer && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic">{result.disclaimer}</p>
              )}
            </div>
          )}

          {result && tool === 'ai-grammar' && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-4 shadow-xs">
              <div className="grid grid-cols-3 gap-3">
                <ScoreRing label="Writing Score" score={result.score} />
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-2.5 text-center flex flex-col justify-center">
                  <p className="text-sm font-black text-zinc-950 dark:text-white">{result.readabilityGrade}</p>
                  <p className="text-[11px] text-zinc-500">Readability</p>
                </div>
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-2.5 text-center flex flex-col justify-center">
                  <p className="text-sm font-black text-zinc-950 dark:text-white">{result.detectedTone}</p>
                  <p className="text-[11px] text-zinc-500">Detected Tone</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                    Polished Text
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText('grammar', result.correctedText || '')}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'grammar' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputText(result.correctedText || inputText)}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Apply to Editor
                    </button>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed text-zinc-900 dark:text-zinc-100">
                  {result.correctedText}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                  Issues Found ({(result.issues || []).length})
                </h3>
                {(result.issues || []).length === 0 ? (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    No grammar or spelling issues found!
                  </p>
                ) : (
                  result.issues.map((iss: any, i: number) => (
                    <div key={i} className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-300 font-bold text-[11px]">
                        {iss.category}
                      </span>
                      <p>
                        <span className="line-through text-rose-600 dark:text-rose-400">{iss.original}</span>{' '}
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">→ {iss.replacement}</span>
                      </p>
                      <p className="text-zinc-600 dark:text-zinc-400">{iss.explanation}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {result && tool === 'ai-summarize' && result._isCopywriter && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-4 shadow-xs">
              <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white">
                AI Cover-Page Variations
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(result.options || []).map((opt: any, i: number) => {
                  const summaryStr = (result.summaryBullets || [])
                    .map((b: string) => (b.startsWith('•') ? b : `• ${b}`))
                    .join('\n');
                  return (
                    <div key={i} className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-4 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold text-blue-700 dark:text-yellow-400 uppercase tracking-wider">
                          {opt.styleLabel}
                        </span>
                        <p className="text-base font-black text-zinc-950 dark:text-white leading-snug">
                          {opt.title}
                        </p>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300">{opt.subtitle}</p>
                        <p className="text-[11px] italic text-zinc-500 dark:text-zinc-400">{opt.tagline}</p>
                      </div>
                      {onApplyCoverCopy && (
                        <button
                          type="button"
                          onClick={() =>
                            onApplyCoverCopy({
                              title: opt.title,
                              subtitle: opt.subtitle,
                              summary: summaryStr,
                            })
                          }
                          className="min-h-[40px] w-full px-3 py-2 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs font-extrabold cursor-pointer"
                        >
                          Use in Cover Studio
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3.5 text-xs space-y-1">
                <p className="font-bold text-zinc-950 dark:text-white">Suggested Cover Bullets</p>
                {(result.summaryBullets || []).map((b: string, i: number) => (
                  <p key={i} className="text-zinc-700 dark:text-zinc-300">{b.startsWith('•') ? b : `• ${b}`}</p>
                ))}
              </div>
            </div>
          )}

          {result && tool === 'ai-summarize' && !result._isCopywriter && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-black text-zinc-950 dark:text-white">{result.headline}</h3>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      'summary',
                      `${result.headline}\n\n${result.executiveSummary}\n\nKey Takeaways:\n${(result.keyTakeaways || []).map((t: string) => `• ${t}`).join('\n')}`
                    )
                  }
                  className="min-h-[36px] px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'summary' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy Summary</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                {result.executiveSummary}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-1.5">
                  <p className="font-bold text-zinc-950 dark:text-white">Key Takeaways</p>
                  <ul className="list-disc pl-4 space-y-1 text-zinc-700 dark:text-zinc-300">
                    {(result.keyTakeaways || []).map((t: string, i: number) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-1.5">
                  <p className="font-bold text-zinc-950 dark:text-white">Action Items</p>
                  <ul className="list-disc pl-4 space-y-1 text-zinc-700 dark:text-zinc-300">
                    {(result.actionItems || []).length > 0
                      ? result.actionItems.map((a: string, i: number) => <li key={i}>{a}</li>)
                      : <li>No explicit action items detected.</li>}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {result && tool === 'ai-translate' && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-blue-700 dark:text-yellow-400">
                  {result.detectedSourceLanguage} → {result.targetLanguage}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText('trans', result.translatedText || '')}
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'trans' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTxt(`translated-${targetLang.toLowerCase()}.txt`, result.translatedText || '')
                    }
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .TXT</span>
                  </button>
                </div>
              </div>
              <div
                dir={/arabic|urdu|persian|farsi/i.test(targetLang) ? 'rtl' : 'ltr'}
                className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed text-zinc-900 dark:text-zinc-100"
              >
                {result.translatedText}
              </div>
              {result.notes && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{result.notes}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
