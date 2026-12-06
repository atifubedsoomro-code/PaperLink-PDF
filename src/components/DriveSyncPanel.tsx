import React, { useEffect, useRef, useState } from 'react';
import {
  HardDrive,
  CheckCircle2,
  Globe2,
  Copy,
  Check,
  ArrowUpRight,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  Link2,
  ExternalLink,
  Download,
  Loader2,
  Clock,
  Smartphone,
  Sparkles,
  Tag,
  Crown,
} from 'lucide-react';
import { DriveUploadMode, DriveUploadResult } from '../types';
import { TokenExpiryInfo } from '../firebase';
import { TypewriterButton } from './TypewriterButton';
import { RobotProgressBar } from './RobotProgressBar';
import { FieldPreviewButton } from './FieldPreviewButton';
import { triggerRobotToast } from '../services/robotToast';
import { callAiPro } from '../services/aiProClient';

interface DriveSyncPanelProps {
  uploadResult: DriveUploadResult | null;
  isUploading: boolean;
  uploadProgress: { percent: number; status: string };
  onUploadClick: () => void;
  canUpload: boolean;
  needsAuth: boolean;
  onLoginClick: () => void;
  onManualLinkSubmit?: (link: string) => void;
  uploadError?: { code: string; message: string } | null;
  onDownloadMergedPdf?: () => void;
  isDownloadingMerged?: boolean;
  totalPages?: number;
  uploadMode?: DriveUploadMode;
  onUploadModeChange?: (mode: DriveUploadMode) => void;
  tokenExpiry?: TokenExpiryInfo;
  qrDataUrl?: string | null;
  onPreviewCover?: () => void;
  isPreparingPreview?: boolean;
  isPro?: boolean;
  onRequestUpgrade?: (title: string, description: string) => void;
  currentFileName?: string;
  coverTitle?: string;
  documentTextExcerpt?: string;
  onApplySmartDriveMeta?: (meta: { fileName: string; folder: string; tags: string[]; description: string }) => void;
}

export const DriveSyncPanel: React.FC<DriveSyncPanelProps> = ({
  uploadResult,
  isUploading,
  uploadProgress,
  onUploadClick,
  canUpload,
  needsAuth,
  onLoginClick,
  onManualLinkSubmit,
  uploadError,
  onDownloadMergedPdf,
  isDownloadingMerged = false,
  totalPages = 1,
  uploadMode = 'merged',
  onUploadModeChange,
  tokenExpiry,
  qrDataUrl,
  onPreviewCover,
  isPreparingPreview = false,
  isPro = false,
  onRequestUpgrade,
  currentFileName,
  coverTitle,
  documentTextExcerpt,
  onApplySmartDriveMeta,
}) => {
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const [manualUrl, setManualUrl] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const [smartBusy, setSmartBusy] = useState(false);
  const [smartMeta, setSmartMeta] = useState<{
    suggestedFileName: string;
    suggestedFolder: string;
    tags: string[];
    description: string;
  } | null>(null);
  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});
  const markDirty = (key: string) =>
    setDirtyFields((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyLink = async () => {
    const linkToCopy = uploadResult?.webViewLink;
    if (!linkToCopy) return;

    let didCopy = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(linkToCopy);
        didCopy = true;
      }
    } catch {
      didCopy = false;
    }

    if (!didCopy) {
      try {
        const tempInput = document.createElement('textarea');
        tempInput.value = linkToCopy;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        didCopy = document.execCommand('copy');
        document.body.removeChild(tempInput);
      } catch {
        didCopy = false;
      }
    }

    if (didCopy) {
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2200);
      triggerRobotToast({
        message: 'Google Drive link copied!',
        subText: 'Ready to paste or share anywhere.',
        expression: 'thumbs-up',
        durationMs: 2800,
      });
    } else {
      triggerRobotToast({
        message: 'Could not copy automatically',
        subText: 'Select the link box and press Ctrl+C / Cmd+C.',
        expression: 'curious',
        durationMs: 3200,
      });
    }
  };

  const handleApplyManualLink = (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);
    const trimmed = manualUrl.trim();

    if (!trimmed.startsWith('https://drive.google.com') && !trimmed.startsWith('http://drive.google.com')) {
      setManualError('Enter a valid Google Drive share URL (starting with https://drive.google.com).');
      return;
    }

    if (onManualLinkSubmit) {
      onManualLinkSubmit(trimmed);
    }
  };

  const handleGenerateSmartDriveName = async () => {
    if (!isPro) {
      onRequestUpgrade?.(
        'Smart Google Drive Auto-Naming & Auto-Tagging (Pro)',
        'Upgrade to PaperLink Pro ($2/year) to auto-generate clean normalized Google Drive filenames, folder categories, and searchable tags.'
      );
      return;
    }
    setSmartBusy(true);
    try {
      const res = await callAiPro({
        action: 'drive-smart-name',
        fileName: currentFileName || 'document.pdf',
        secondaryText: coverTitle || '',
        text: documentTextExcerpt || '',
      });
      setSmartMeta(res);
      onApplySmartDriveMeta?.({
        fileName: res.suggestedFileName,
        folder: res.suggestedFolder,
        tags: res.tags || [],
        description: res.description || '',
      });
      triggerRobotToast({
        message: 'Smart Drive name & tags ready!',
        subText: `${res.suggestedFileName}.pdf`,
        expression: 'happy',
        durationMs: 2800,
      });
    } catch (err: any) {
      triggerRobotToast({
        message: 'Could not generate smart tags',
        subText: err?.message || 'Try again in a moment.',
        expression: 'curious',
        durationMs: 3200,
      });
    } finally {
      setSmartBusy(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[var(--pl-surface)] rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3 shadow-xs">
      {/* Step Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-yellow-400/15 text-amber-700 dark:text-yellow-400 border border-yellow-400/30">
            Step 4
          </span>
          <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
            Google Drive &amp; QR Sync
          </h3>
        </div>

        {uploadResult && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Link Ready
          </span>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-zinc-200 dark:border-zinc-800 pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              markDirty('viewMode');
              setMode('auto');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              mode === 'auto'
                ? 'bg-yellow-400 text-black'
                : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white border border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>Auto Upload</span>
          </button>

          <button
            type="button"
            onClick={() => {
              markDirty('viewMode');
              setMode('manual');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              mode === 'manual'
                ? 'bg-yellow-400 text-black'
                : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white border border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Paste Drive Link</span>
          </button>
        </div>

        {onPreviewCover && (
          <FieldPreviewButton
            visible={Boolean(dirtyFields.viewMode)}
            loading={isPreparingPreview}
            onClick={onPreviewCover}
          />
        )}
      </div>

      {/* OAuth 1-Hour Expiry Notice */}
      {tokenExpiry?.hasToken && (tokenExpiry.isExpiringSoon || tokenExpiry.isExpired) && (
        <div
          role="status"
          className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200"
        >
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              {tokenExpiry.isExpired
                ? 'Google session expired. Refresh to upload.'
                : `Google session expires in ~${tokenExpiry.remainingMinutes} min.`}
            </span>
          </div>
          <button
            type="button"
            onClick={onLoginClick}
            className="px-2.5 py-1 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs shrink-0 cursor-pointer"
          >
            Refresh Session
          </button>
        </div>
      )}

      {/* Upload failure details */}
      {uploadError && mode === 'auto' && !isUploading && (
        <div
          role="alert"
          className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/40 rounded-xl flex items-start gap-2 text-xs text-red-700 dark:text-red-200"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-500 dark:text-red-400" />
          <div className="space-y-1.5 min-w-0">
            <p className="font-bold text-red-800 dark:text-red-300">Drive upload failed</p>
            <p className="break-words leading-relaxed">{uploadError.message}</p>
            {uploadError.code === 'api-disabled' && (
              <a
                href="https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=245248622910"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-amber-700 dark:text-yellow-400 hover:underline font-semibold"
              >
                <span>Enable Drive API in Cloud Console</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* AUTO MODE */}
      {mode === 'auto' ? (
        <>
          {/* Upload Content Mode Choice: Source vs Merged Packet */}
          {onUploadModeChange && !isUploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                  Drive QR File Target
                </span>
                {onPreviewCover && (
                  <FieldPreviewButton
                    visible={Boolean(dirtyFields.uploadMode)}
                    loading={isPreparingPreview}
                    onClick={onPreviewCover}
                  />
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    markDirty('uploadMode');
                    onUploadModeChange('merged');
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    uploadMode === 'merged'
                      ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <p className="text-xs font-bold">Merged PDF ({totalPages}p)</p>
                  <p className="text-[11px] opacity-75">QR opens cover + document</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markDirty('uploadMode');
                    onUploadModeChange('source');
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    uploadMode === 'source'
                      ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <p className="text-xs font-bold">Source File Only</p>
                  <p className="text-[11px] opacity-75">QR opens original soft copy</p>
                </button>
              </div>
            </div>
          )}

          {/* Smart Auto-Naming & Auto-Tagging for Google Drive (Pro) */}
          {!isUploading && (currentFileName || coverTitle) && (
            <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/70 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />
                  <span>Smart Drive Auto-Name &amp; Tags</span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-700 dark:text-yellow-300 text-[10px] font-extrabold">
                    <Crown className="w-2.5 h-2.5" />
                    PRO
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleGenerateSmartDriveName()}
                  disabled={smartBusy}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-amber-400/50 bg-amber-400/15 hover:bg-amber-400/25 text-amber-900 dark:text-yellow-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {smartBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Tag className="w-3 h-3" />}
                  <span>{smartBusy ? 'Generating…' : smartMeta ? 'Regenerate' : 'Auto-Name & Tag'}</span>
                </button>
              </div>
              {smartMeta && (
                <div className="text-[11px] space-y-1.5 pt-1 border-t border-zinc-200 dark:border-zinc-800">
                  <p className="font-mono text-zinc-900 dark:text-zinc-100 truncate">
                    <strong>File:</strong> {smartMeta.suggestedFileName}.pdf
                  </p>
                  <p className="text-zinc-600 dark:text-zinc-400">
                    <strong>Suggested Folder:</strong> {smartMeta.suggestedFolder}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {(smartMeta.tags || []).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded bg-blue-500/10 dark:bg-yellow-400/12 text-blue-700 dark:text-yellow-300 font-semibold"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {isUploading ? (
            <RobotProgressBar
              percent={uploadProgress.percent}
              status={uploadProgress.status || 'Uploading to Google Drive…'}
              subText="Streaming document bytes & applying viewer permissions"
            />
          ) : uploadResult ? (
            <div className="space-y-3">
              {uploadResult.permissionWarning && (
                <div
                  role="alert"
                  className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/40 rounded-xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div className="space-y-1 min-w-0">
                    <p className="font-bold text-amber-900 dark:text-amber-300">
                      Uploaded, but public viewer access is restricted
                    </p>
                    <p className="break-words leading-relaxed">{uploadResult.permissionWarning}</p>
                  </div>
                </div>
              )}

              <div className="p-4 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-700 dark:text-yellow-400 flex items-center gap-1.5">
                    <Globe2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                    Verified Drive Link (Encoded in QR)
                  </span>
                  <div className="flex items-center gap-2">
                    {onPreviewCover && (
                      <FieldPreviewButton
                        visible
                        loading={isPreparingPreview}
                        onClick={onPreviewCover}
                      />
                    )}
                    <a
                      href={uploadResult.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-amber-700 dark:text-yellow-400 hover:underline font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Verify Link</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={uploadResult.webViewLink}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-zinc-900 rounded-lg border border-zinc-300 dark:border-zinc-700 font-mono text-zinc-800 dark:text-zinc-200 focus:outline-none select-all"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyLink();
                    }}
                    aria-label="Copy Google Drive link to clipboard"
                    className="px-3.5 py-2 bg-yellow-400 hover:bg-yellow-300 text-black rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    title="Copy Google Drive link"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                  </button>
                </div>

                {/* Pre-Print QR Scan Verification Card */}
                {qrDataUrl && (
                  <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-3">
                    <img
                      src={qrDataUrl}
                      alt="Verify QR before printing"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-lg border border-zinc-200 dark:border-zinc-700 shrink-0 bg-white p-1"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />
                        Pre-Print Phone Camera Check
                      </p>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                        Scan with your phone camera or test the link in an incognito tab before printing bulk copies.
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyLink();
                          }}
                          className="text-amber-700 dark:text-yellow-400 hover:underline font-semibold cursor-pointer"
                        >
                          {copied ? 'Public Link Copied' : 'Copy Public Link'}
                        </button>
                        <a
                          href={uploadResult.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 dark:text-emerald-400 hover:underline font-semibold inline-flex items-center gap-1"
                        >
                          <span>Open in New Tab</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                )}

                {onDownloadMergedPdf && (
                  <button
                    type="button"
                    onClick={onDownloadMergedPdf}
                    disabled={isDownloadingMerged}
                    className="w-full py-2.5 px-4 bg-yellow-400 hover:bg-yellow-300 disabled:opacity-50 text-black font-bold rounded-xl text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {isDownloadingMerged ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4 stroke-[2.5]" />
                    )}
                    <span>
                      {isDownloadingMerged
                        ? 'Building Updated PDF...'
                        : `Download Updated PDF (${totalPages} ${totalPages === 1 ? 'Page' : 'Pages'})`}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 pt-1">
                <span
                  className={`flex items-center gap-1.5 font-semibold ${
                    uploadResult.publicPermissionGranted
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {uploadResult.publicPermissionGranted
                    ? `Anyone with link can view (${uploadResult.uploadMode === 'merged' ? 'Merged PDF' : 'Source file'})`
                    : 'Sharing restricted (see notice above)'}
                </span>
                <button
                  type="button"
                  onClick={onUploadClick}
                  className="text-zinc-600 dark:text-zinc-400 hover:text-amber-600 dark:hover:text-yellow-400 inline-flex items-center gap-1 font-semibold text-xs cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Re-upload
                </button>
              </div>
            </div>
          ) : needsAuth ? (
            <div className="p-4 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-zinc-900 dark:text-white">
                    Sign in with Google to upload to Drive
                  </p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                    Connect your account to save this document in Drive and bind its share link to your QR code.
                  </p>
                </div>
              </div>
              <TypewriterButton
                onClick={onLoginClick}
                variant="primary"
                size="sm"
                icon={<HardDrive className="w-3.5 h-3.5" />}
                text="Connect Drive"
              />
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-yellow-400/15 text-amber-600 dark:text-yellow-400 flex items-center justify-center border border-yellow-400/30">
                  <HardDrive className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-zinc-900 dark:text-white">
                    Ready to Sync With Google Drive
                  </p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {uploadMode === 'merged'
                      ? 'Uploads your Cover + Document PDF, sets public access, and updates QR'
                      : 'Uploads your source file, sets public viewer permissions, and updates QR'}
                  </p>
                </div>
              </div>

              <TypewriterButton
                onClick={onUploadClick}
                disabled={!canUpload}
                variant="primary"
                icon={<HardDrive className="w-4 h-4" />}
                text="Upload & Generate QR"
              />
            </div>
          )}
        </>
      ) : (
        /* MANUAL LINK MODE */
        <form
          onSubmit={handleApplyManualLink}
          className="space-y-3 p-4 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-bold text-amber-700 dark:text-yellow-400">
                Paste Google Drive Share Link
              </label>
              {onPreviewCover && (
                <FieldPreviewButton
                  visible={Boolean(dirtyFields.manualUrl)}
                  loading={isPreparingPreview}
                  onClick={onPreviewCover}
                />
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="url"
                required
                value={manualUrl}
                onChange={(e) => {
                  markDirty('manualUrl');
                  setManualUrl(e.target.value);
                }}
                placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-zinc-900 rounded-lg border border-zinc-300 dark:border-zinc-700 font-mono text-zinc-900 dark:text-zinc-200 focus:border-yellow-400 focus:outline-none"
              />
              <TypewriterButton
                type="submit"
                variant="primary"
                size="sm"
                icon={<Link2 className="w-3.5 h-3.5" />}
                text="Apply Link"
              />
            </div>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1.5">
              Ensure sharing on that file is set to &quot;Anyone with the link can view&quot;.
            </p>
          </div>

          {manualError && (
            <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/40 rounded-lg flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{manualError}</span>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
