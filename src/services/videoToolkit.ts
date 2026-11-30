/**
 * Client-Side Video Studio Engine (PaperLink Image & Video Tools)
 * - Preserves source resolution & high master bitrate (up to 30+ Mbps) so editors keep crisp quality.
 * - Supports live-synced audio track capture, GPU-accelerated clarity/HDR/sharpen filtering,
 *   PNG/transparent watermark compositing, trimming, aspect cropping, and playback speed scaling.
 */

export type VideoQualityTier = 'master' | 'studio-hd' | 'social-compact';
export type VideoAspectPreset = 'original' | '16:9' | '9:16' | '1:1' | '4:5';
export type VideoWatermarkPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'custom';

export interface VideoMetadata {
  width: number;
  height: number;
  durationSec: number;
  fileSizeBytes: number;
  fileName: string;
}

export interface VideoEnhanceSettings {
  presetName: 'none' | 'hd-cinema' | 'crisp-detail' | 'hdr-pop' | 'denoise-clean' | 'custom';
  upscaleTarget: 'original' | '1080p' | '2k' | '4k';
  clarity: number; // 0..100 (unsharp detail & edge crispness)
  contrast: number; // 70..145 (default 100)
  brightness: number; // 80..130 (default 100)
  vibrance: number; // 70..160 (default 100)
  denoise: number; // 0..100 (soft temporal/spatial noise smoothing)
  warmth: number; // -30..30 (color temperature shift)
}

export const DEFAULT_VIDEO_ENHANCE: VideoEnhanceSettings = {
  presetName: 'hd-cinema',
  upscaleTarget: 'original',
  clarity: 38,
  contrast: 108,
  brightness: 102,
  vibrance: 114,
  denoise: 12,
  warmth: 3,
};

export interface VideoWatermarkSettings {
  enabled: boolean;
  kind: 'image' | 'text' | 'both';
  imageElement?: HTMLImageElement | null;
  text: string;
  textColor: string;
  fontSizePct: number; // % of video height (2..12)
  scalePct: number; // % of video width (6..45)
  opacity: number; // 0.1..1
  rotationDeg: number; // -45..45
  marginPct: number; // 1..12
  position: VideoWatermarkPosition;
  customX: number; // 0..1 normalized center X
  customY: number; // 0..1 normalized center Y
  tilePattern?: boolean;
}

export interface VideoExportOptions {
  trimStartSec?: number;
  trimEndSec?: number;
  playbackSpeed?: number; // 0.5..2.0
  aspectRatio?: VideoAspectPreset;
  qualityTier?: VideoQualityTier;
  targetHeight?: 'original' | 1080 | 720 | 2160;
  muteAudio?: boolean;
  fps?: 24 | 30 | 60;
  watermark?: VideoWatermarkSettings;
  enhance?: VideoEnhanceSettings;
  onProgress?: (percent: number, statusText: string) => void;
  signal?: AbortSignal;
}

export interface VideoExportResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  fileName: string;
  width: number;
  height: number;
  durationSec: number;
  originalSizeBytes: number;
  outputSizeBytes: number;
  bitrateMbps: number;
}

export function isVideoFile(file: File): boolean {
  return (
    file.type.startsWith('video/') ||
    /\.(mp4|webm|mov|m4v|mkv|avi|ogv)$/i.test(file.name)
  );
}

/**
 * Inspect native video resolution and duration using an off-DOM video element.
 */
export async function probeVideoMetadata(file: File): Promise<VideoMetadata> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('Timed out reading video metadata.')), 12000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('Unsupported video codec or corrupted file. Try MP4 (H.264) or WebM.'));
      };
    });

    return {
      width: video.videoWidth || 1280,
      height: video.videoHeight || 720,
      durationSec: Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1,
      fileSizeBytes: file.size,
      fileName: file.name,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Pick the cleanest, highest-fidelity video container + codec supported by the current browser.
 */
export function selectBestVideoMime(): { mimeType: string; extension: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }
  const candidates: Array<{ mimeType: string; extension: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.4D401E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch {
      // continue checking
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

/**
 * Compute output dimensions preserving source aspect or matching selected social aspect ratio,
 * aligned to even integers so hardware video encoders never reject odd pixel widths/heights.
 */
export function computeOutputDimensions(
  srcW: number,
  srcH: number,
  aspect: VideoAspectPreset = 'original',
  targetHeight: 'original' | 1080 | 720 | 2160 = 'original',
  upscaleTarget: VideoEnhanceSettings['upscaleTarget'] = 'original'
): { width: number; height: number } {
  let baseW = Math.max(2, srcW);
  let baseH = Math.max(2, srcH);

  // Target aspect cropping ratio
  if (aspect !== 'original') {
    const [rw, rh] = aspect.split(':').map(Number);
    const targetRatio = rw / rh;
    const srcRatio = baseW / baseH;
    if (srcRatio > targetRatio) {
      baseW = Math.round(baseH * targetRatio);
    } else {
      baseH = Math.round(baseW / targetRatio);
    }
  }

  // Resolution scaling
  let desiredMaxH: number | null = null;
  if (upscaleTarget === '4k') desiredMaxH = Math.max(baseH, 2160);
  else if (upscaleTarget === '2k') desiredMaxH = Math.max(baseH, 1440);
  else if (upscaleTarget === '1080p') desiredMaxH = Math.max(baseH, 1080);

  if (targetHeight !== 'original') {
    desiredMaxH = targetHeight;
  }

  if (desiredMaxH && desiredMaxH !== baseH) {
    const scale = desiredMaxH / baseH;
    baseW = Math.round(baseW * scale);
    baseH = desiredMaxH;
  }

  // Cap ultra-extreme dimensions to 3840x2160 so browser encoder buffers stay healthy
  const maxLongEdge = 3840;
  if (Math.max(baseW, baseH) > maxLongEdge) {
    const clampScale = maxLongEdge / Math.max(baseW, baseH);
    baseW = Math.round(baseW * clampScale);
    baseH = Math.round(baseH * clampScale);
  }

  // Guarantee even integers >= 64
  const even = (n: number) => Math.max(64, Math.round(n / 2) * 2);
  return { width: even(baseW), height: even(baseH) };
}

/**
 * Compute optimal master bitrate in bits/sec so videos export cleanly without muddy block compression.
 */
export function computeTargetBitrate(
  width: number,
  height: number,
  tier: VideoQualityTier = 'master'
): number {
  const pixels = width * height;
  const is4k = pixels >= 3840 * 2000;
  const is1080p = pixels >= 1920 * 1000;

  if (tier === 'master') {
    if (is4k) return 32_000_000;
    if (is1080p) return 18_000_000;
    return 10_000_000;
  }
  if (tier === 'studio-hd') {
    if (is4k) return 18_000_000;
    if (is1080p) return 10_000_000;
    return 5_500_000;
  }
  // social-compact
  if (is4k) return 9_000_000;
  if (is1080p) return 4_800_000;
  return 2_500_000;
}

/**
 * Build GPU CSS/Canvas filter string for real-time frame enhancement without frame drops.
 */
export function buildEnhanceCanvasFilter(enhance?: VideoEnhanceSettings): string {
  if (!enhance || enhance.presetName === 'none') return 'none';
  const parts: string[] = [];

  // Clarity boosts local micro-contrast subtly alongside contrast
  const clarityBoost = 1 + (enhance.clarity / 100) * 0.14;
  const effectiveContrast = Math.round(enhance.contrast * clarityBoost);
  const denoiseBlurPx = enhance.denoise > 25 ? ((enhance.denoise - 25) / 75) * 0.45 : 0;

  if (enhance.brightness !== 100) parts.push(`brightness(${enhance.brightness}%)`);
  if (effectiveContrast !== 100) parts.push(`contrast(${effectiveContrast}%)`);
  if (enhance.vibrance !== 100) parts.push(`saturate(${enhance.vibrance}%)`);
  if (enhance.warmth > 0) parts.push(`sepia(${Math.min(18, Math.round(enhance.warmth * 0.45))}%)`);
  else if (enhance.warmth < 0) parts.push(`hue-rotate(${Math.round(enhance.warmth * 0.3)}deg)`);
  if (denoiseBlurPx > 0.05) parts.push(`blur(${denoiseBlurPx.toFixed(2)}px)`);

  return parts.length > 0 ? parts.join(' ') : 'none';
}

/**
 * Draw crisp enhanced frame + optional watermark overlay onto target 2D canvas.
 */
export function renderCompositeVideoFrame(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  outW: number,
  outH: number,
  enhance?: VideoEnhanceSettings,
  watermark?: VideoWatermarkSettings,
  sharpenSvgFilterId?: string
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Center-crop source coordinates to match outW / outH aspect cleanly without stretching
  const srcRatio = srcW / Math.max(1, srcH);
  const outRatio = outW / Math.max(1, outH);
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > outRatio) {
    sw = srcH * outRatio;
    sx = (srcW - sw) / 2;
  } else if (srcRatio < outRatio) {
    sh = srcW / outRatio;
    sy = (srcH - sh) / 2;
  }

  // Apply GPU enhance filters (+ optional SVG unsharp convolution filter when supported)
  const baseFilter = buildEnhanceCanvasFilter(enhance);
  const needsSharpen = Boolean(enhance && enhance.clarity >= 15 && sharpenSvgFilterId);
  const combinedFilter =
    needsSharpen && sharpenSvgFilterId
      ? baseFilter === 'none'
        ? `url(#${sharpenSvgFilterId})`
        : `${baseFilter} url(#${sharpenSvgFilterId})`
      : baseFilter;

  try {
    ctx.filter = combinedFilter;
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, outW, outH);
  } catch {
    // Fallback cleanly if browser rejects SVG url() filter inside canvas
    ctx.filter = baseFilter;
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, outW, outH);
  }

  // Optional subtle crisp vignette & highlight clarity finish when clarity > 45
  ctx.filter = 'none';
  if (enhance && enhance.clarity > 45 && enhance.presetName !== 'none') {
    const strength = Math.min(0.14, ((enhance.clarity - 45) / 55) * 0.12);
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = strength;
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, outW, outH);
    ctx.restore();
  }

  // Draw Watermark Overlay (Picture, Text, or Both)
  if (watermark && watermark.enabled) {
    drawWatermarkLayer(ctx, outW, outH, watermark);
  }

  ctx.restore();
}

function resolveWatermarkCenter(
  outW: number,
  outH: number,
  boxW: number,
  boxH: number,
  wm: VideoWatermarkSettings
): { cx: number; cy: number } {
  const mx = (wm.marginPct / 100) * outW;
  const my = (wm.marginPct / 100) * outH;
  switch (wm.position) {
    case 'top-left':
      return { cx: mx + boxW / 2, cy: my + boxH / 2 };
    case 'top-center':
      return { cx: outW / 2, cy: my + boxH / 2 };
    case 'top-right':
      return { cx: outW - mx - boxW / 2, cy: my + boxH / 2 };
    case 'center':
      return { cx: outW / 2, cy: outH / 2 };
    case 'bottom-left':
      return { cx: mx + boxW / 2, cy: outH - my - boxH / 2 };
    case 'bottom-center':
      return { cx: outW / 2, cy: outH - my - boxH / 2 };
    case 'bottom-right':
      return { cx: outW - mx - boxW / 2, cy: outH - my - boxH / 2 };
    case 'custom':
    default:
      return {
        cx: Math.max(boxW / 2, Math.min(outW - boxW / 2, wm.customX * outW)),
        cy: Math.max(boxH / 2, Math.min(outH - boxH / 2, wm.customY * outH)),
      };
  }
}

function drawWatermarkLayer(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  wm: VideoWatermarkSettings
): void {
  const hasImg = (wm.kind === 'image' || wm.kind === 'both') && Boolean(wm.imageElement);
  const hasText = (wm.kind === 'text' || wm.kind === 'both') && wm.text.trim().length > 0;
  if (!hasImg && !hasText) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, wm.opacity));

  let imgW = 0;
  let imgH = 0;
  if (hasImg && wm.imageElement) {
    const natW = wm.imageElement.naturalWidth || wm.imageElement.width || 200;
    const natH = wm.imageElement.naturalHeight || wm.imageElement.height || 200;
    imgW = (wm.scalePct / 100) * outW;
    imgH = (imgW * natH) / Math.max(1, natW);
  }

  let textW = 0;
  let textH = 0;
  const fontPx = Math.max(12, Math.round((wm.fontSizePct / 100) * outH));
  if (hasText) {
    ctx.font = `700 ${fontPx}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
    const metrics = ctx.measureText(wm.text.trim());
    textW = metrics.width;
    textH = fontPx * 1.15;
  }

  const gap = hasImg && hasText ? Math.max(6, fontPx * 0.35) : 0;
  const totalW = Math.max(imgW, textW);
  const totalH = imgH + gap + textH;

  const drawSingleStamp = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    if (wm.rotationDeg !== 0) {
      ctx.rotate((wm.rotationDeg * Math.PI) / 180);
    }

    let cursorY = -totalH / 2;
    if (hasImg && wm.imageElement) {
      ctx.drawImage(wm.imageElement, -imgW / 2, cursorY, imgW, imgH);
      cursorY += imgH + gap;
    }

    if (hasText) {
      ctx.font = `700 ${fontPx}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0,0,0,0.42)';
      ctx.shadowBlur = Math.max(3, fontPx * 0.18);
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = wm.textColor || '#FFFFFF';
      ctx.fillText(wm.text.trim(), 0, cursorY);
    }
    ctx.restore();
  };

  if (wm.tilePattern) {
    const stepX = Math.max(totalW * 1.9, outW * 0.34);
    const stepY = Math.max(totalH * 2.2, outH * 0.34);
    for (let y = stepY * 0.45; y < outH; y += stepY) {
      for (let x = stepX * 0.45; x < outW; x += stepX) {
        drawSingleStamp(x, y);
      }
    }
  } else {
    const { cx, cy } = resolveWatermarkCenter(outW, outH, totalW, totalH, wm);
    drawSingleStamp(cx, cy);
  }

  ctx.restore();
}

/**
 * Full High-Quality Video Export Pipeline:
 * Plays source file offscreen into a full-resolution compositing canvas with live audio capture
 * and exports a crisp MP4 or WebM video without degrading picture sharpness.
 */
export async function exportProcessedVideo(
  file: File,
  options: VideoExportOptions
): Promise<VideoExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Your browser does not support in-browser video recording (MediaRecorder). Please use Chrome, Edge, Firefox, or Safari.');
  }

  const {
    trimStartSec = 0,
    trimEndSec,
    playbackSpeed = 1,
    aspectRatio = 'original',
    qualityTier = 'master',
    targetHeight = 'original',
    muteAudio = false,
    fps = 30,
    watermark,
    enhance,
    onProgress,
    signal,
  } = options;

  onProgress?.(2, 'Preparing high-resolution video pipeline...');

  const srcUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = srcUrl;
  video.crossOrigin = 'anonymous';
  video.playsInline = true;
  video.preload = 'auto';
  video.muted = muteAudio;

  // Attach hidden offscreen video element briefly so Chromium reliably pumps frames & audio
  video.style.position = 'fixed';
  video.style.left = '-9999px';
  video.style.top = '-9999px';
  video.style.width = '2px';
  video.style.height = '2px';
  video.style.opacity = '0.001';
  video.style.pointerEvents = 'none';
  document.body.appendChild(video);

  // Inject SVG Sharpen convolution filter cleanly when clarity enhancement is enabled
  let svgFilterEl: SVGSVGElement | null = null;
  const sharpenId = `pl-vid-sharp-${Math.random().toString(36).slice(2, 8)}`;
  if (enhance && enhance.presetName !== 'none' && enhance.clarity >= 15) {
    const amt = Math.min(0.85, (enhance.clarity / 100) * 0.72);
    const center = (1 + 4 * amt).toFixed(3);
    const side = (-amt).toFixed(3);
    const ns = 'http://www.w3.org/2000/svg';
    svgFilterEl = document.createElementNS(ns, 'svg');
    svgFilterEl.setAttribute('width', '0');
    svgFilterEl.setAttribute('height', '0');
    svgFilterEl.style.position = 'absolute';
    svgFilterEl.style.pointerEvents = 'none';
    svgFilterEl.innerHTML = `<defs><filter id="${sharpenId}" color-interpolation-filters="sRGB"><feConvolveMatrix order="3" kernelMatrix="0 ${side} 0 ${side} ${center} ${side} 0 ${side} 0" preserveAlpha="true"/></filter></defs>`;
    document.body.appendChild(svgFilterEl);
  }

  let audioCtx: AudioContext | null = null;
  let capturedAudioTrack: MediaStreamTrack | null = null;
  let recorder: MediaRecorder | null = null;
  let canvasStream: MediaStream | null = null;

  const cleanup = () => {
    try {
      video.pause();
    } catch {
      // ignore
    }
    canvasStream?.getTracks().forEach((t) => t.stop());
    if (capturedAudioTrack) {
      try {
        capturedAudioTrack.stop();
      } catch {
        // ignore
      }
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
    }
    if (video.parentNode) video.parentNode.removeChild(video);
    if (svgFilterEl?.parentNode) svgFilterEl.parentNode.removeChild(svgFilterEl);
    URL.revokeObjectURL(srcUrl);
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(
        () => reject(new Error('Timed out loading video for rendering.')),
        15000
      );
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('Could not decode video stream.'));
      };
    });

    if (signal?.aborted) throw new Error('Video export cancelled.');

    const srcW = video.videoWidth || 1280;
    const srcH = video.videoHeight || 720;
    const totalDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const safeStart = Math.max(0, Math.min(totalDur - 0.1, trimStartSec));
    const safeEnd =
      trimEndSec && trimEndSec > safeStart + 0.15
        ? Math.min(totalDur, trimEndSec)
        : totalDur;
    const clipDuration = Math.max(0.2, safeEnd - safeStart);

    const { width: outW, height: outH } = computeOutputDimensions(
      srcW,
      srcH,
      aspectRatio,
      targetHeight,
      enhance?.upscaleTarget || 'original'
    );

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D video rendering context is unavailable.');

    // Seek to start point cleanly before recording starts
    video.currentTime = safeStart;
    await new Promise<void>((resolve) => {
      const done = () => {
        video.onseeked = null;
        resolve();
      };
      video.onseeked = done;
      window.setTimeout(done, 1500);
    });

    // Paint initial frame so stream begins with crisp picture
    renderCompositeVideoFrame(
      ctx,
      video,
      srcW,
      srcH,
      outW,
      outH,
      enhance,
      watermark,
      svgFilterEl ? sharpenId : undefined
    );

    canvasStream = canvas.captureStream(fps);
    const composedStream = new MediaStream();
    canvasStream.getVideoTracks().forEach((vt) => composedStream.addTrack(vt));

    // Preserve audio cleanly without distorting pitch/clipping when unmuted
    if (!muteAudio) {
      try {
        const videoStream =
          typeof (video as any).captureStream === 'function'
            ? ((video as any).captureStream() as MediaStream)
            : typeof (video as any).mozCaptureStream === 'function'
            ? ((video as any).mozCaptureStream() as MediaStream)
            : null;
        const vidAudio = videoStream?.getAudioTracks()?.[0];
        if (vidAudio) {
          capturedAudioTrack = vidAudio;
          composedStream.addTrack(vidAudio);
          video.volume = 0.001; // Keeps browser decoder actively pumping audio silently without blasting speakers
        } else {
          // Fallback: Web Audio destination capture
          const Ctx = window.AudioContext || (window as any).webkitAudioContext;
          if (Ctx) {
            audioCtx = new Ctx();
            const sourceNode = audioCtx.createMediaElementSource(video);
            const destNode = audioCtx.createMediaStreamDestination();
            sourceNode.connect(destNode);
            const track = destNode.stream.getAudioTracks()[0];
            if (track) {
              capturedAudioTrack = track;
              composedStream.addTrack(track);
            }
          }
        }
      } catch {
        // Video may have no audio stream; proceed smoothly with video-only output
      }
    }

    const { mimeType, extension } = selectBestVideoMime();
    const targetBps = computeTargetBitrate(outW, outH, qualityTier);
    const chunks: BlobPart[] = [];

    try {
      recorder = new MediaRecorder(composedStream, {
        mimeType,
        videoBitsPerSecond: targetBps,
        audioBitsPerSecond: 192_000,
      });
    } catch {
      recorder = new MediaRecorder(composedStream, { videoBitsPerSecond: targetBps });
    }

    const recordedPromise = new Promise<Blob>((resolve, reject) => {
      if (!recorder) {
        reject(new Error('Failed to initialize video encoder.'));
        return;
      }
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onerror = () => reject(new Error('Browser video encoder encountered an error.'));
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: recorder?.mimeType || mimeType }));
      };
    });

    video.playbackRate = Math.max(0.5, Math.min(2.0, playbackSpeed));

    onProgress?.(6, `Encoding at ${outW}×${outH} (${Math.round(targetBps / 1_000_000)} Mbps)...`);
    recorder.start(250);

    await video.play();

    await new Promise<void>((resolve, reject) => {
      let stopped = false;
      let rafId = 0;

      const stopRender = (err?: Error) => {
        if (stopped) return;
        stopped = true;
        window.cancelAnimationFrame(rafId);
        try {
          video.pause();
        } catch {
          // ignore
        }
        if (recorder && recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
        if (err) reject(err);
        else resolve();
      };

      const abortHandler = () => stopRender(new Error('Video export cancelled.'));
      signal?.addEventListener('abort', abortHandler, { once: true });

      const pumpFrame = () => {
        if (stopped) return;
        if (signal?.aborted) {
          stopRender(new Error('Video export cancelled.'));
          return;
        }

        const now = video.currentTime;
        renderCompositeVideoFrame(
          ctx,
          video,
          srcW,
          srcH,
          outW,
          outH,
          enhance,
          watermark,
          svgFilterEl ? sharpenId : undefined
        );

        const elapsed = Math.max(0, now - safeStart);
        const pct = Math.min(97, Math.max(6, Math.round(6 + (elapsed / clipDuration) * 90)));
        onProgress?.(
          pct,
          `Rendering frames (${elapsed.toFixed(1)}s / ${clipDuration.toFixed(1)}s) · ${outW}×${outH}`
        );

        if (now >= safeEnd - 0.03 || video.ended) {
          signal?.removeEventListener('abort', abortHandler);
          stopRender();
          return;
        }

        if (typeof (video as any).requestVideoFrameCallback === 'function') {
          (video as any).requestVideoFrameCallback(() => {
            if (!stopped) pumpFrame();
          });
        } else {
          rafId = window.requestAnimationFrame(pumpFrame);
        }
      };

      video.onended = () => {
        signal?.removeEventListener('abort', abortHandler);
        stopRender();
      };

      pumpFrame();
    });

    onProgress?.(98, 'Finalizing master video container...');
    const outBlob = await recordedPromise;
    const outUrl = URL.createObjectURL(outBlob);
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    const tag = watermark?.enabled ? 'watermarked' : enhance?.presetName && enhance.presetName !== 'none' ? 'enhanced-hd' : 'edited';
    const fileName = `${baseName}-${tag}.${extension}`;

    onProgress?.(100, 'Done!');

    return {
      blob: outBlob,
      url: outUrl,
      mimeType: outBlob.type || mimeType,
      extension,
      fileName,
      width: outW,
      height: outH,
      durationSec: Number((clipDuration / playbackSpeed).toFixed(1)),
      originalSizeBytes: file.size,
      outputSizeBytes: outBlob.size,
      bitrateMbps: Number((targetBps / 1_000_000).toFixed(1)),
    };
  } finally {
    cleanup();
  }
}
