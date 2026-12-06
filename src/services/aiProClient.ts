import type { AiProAction, AiProRequest } from '../../api/ai-pro';

export async function callAiPro<T = any>(
  payload: AiProRequest & { action: AiProAction },
  timeoutMs = 55_000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('/api/ai-pro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof data?.error === 'string' && data.error.trim()
          ? data.error
          : `AI request failed (${res.status}). Please try again.`
      );
    }
    return data as T;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('The AI request timed out. Try with shorter text or retry in a moment.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fileToDownscaledBase64(
  file: File,
  maxDim = 1600,
  quality = 0.82
): Promise<{ mimeType: string; data: string }> {
  if (file.type === 'application/pdf') {
    const buf = await file.arrayBuffer();
    if (buf.byteLength > 2.8 * 1024 * 1024) {
      throw new Error(`"${file.name}" is larger than 2.8 MB for direct PDF OCR. Extract text or compress it first.`);
    }
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return { mimeType: 'application/pdf', data: btoa(binary) };
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Unable to read "${file.name}".`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Unable to decode image "${file.name}".`));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ mimeType: 'image/jpeg', data: base64 });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
