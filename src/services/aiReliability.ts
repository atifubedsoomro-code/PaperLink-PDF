/**
 * Client-side AI request reliability helpers:
 * - Safe payload sizing under Vercel's 4.5 MB serverless body limit (target ~3.5 MB).
 * - AbortController timeout + exponential backoff retries for transient failures.
 * - Fallback model detection so UI labels offline/backup answers clearly.
 */

export const MAX_AI_PAYLOAD_BYTES = Math.floor(3.5 * 1024 * 1024); // 3.5 MB safe cap

export function utf8ByteLength(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).byteLength;
  }
  return str.length * 2;
}

export function isFallbackModel(modelUsed?: string): boolean {
  if (!modelUsed) return false;
  const lower = modelUsed.toLowerCase();
  return (
    lower === 'paperlink-local-backup' ||
    lower === 'paperlink-backup' ||
    lower.includes('backup') ||
    lower.includes('offline') ||
    lower.includes('fallback')
  );
}

export interface ChatPayloadDraft {
  history: Array<{ role: 'user' | 'model'; text: string }>;
  message: string;
  attachedFilesSummary: Array<Record<string, unknown>>;
  previousOutputsSummary: Array<Record<string, unknown>>;
  documentExcerpts: Array<{ name: string; info: string; excerpt: string }>;
  inlineImages: Array<{ name: string; mimeType: string; base64Data: string }>;
  activeView: string;
  speedMode: string;
}

export interface FittedChatPayload {
  payloadStr: string;
  byteLength: number;
  wasTrimmed: boolean;
  trimReasons: string[];
  oversized: boolean;
}

/**
 * Ensures the serialized /api/chat JSON payload fits inside ~3.5 MB by
 * progressively trimming document excerpts, older chat history, and oversized
 * inline images instead of failing silently with HTTP 413 on Vercel.
 */
export function fitChatPayloadToBudget(
  draft: ChatPayloadDraft,
  maxBytes = MAX_AI_PAYLOAD_BYTES
): FittedChatPayload {
  const working: ChatPayloadDraft = {
    ...draft,
    history: draft.history.map((h) => ({ ...h })),
    documentExcerpts: draft.documentExcerpts.map((d) => ({ ...d })),
    inlineImages: draft.inlineImages.map((img) => ({ ...img })),
  };
  const trimReasons: string[] = [];

  const measure = () => {
    const str = JSON.stringify(working);
    return { str, bytes: utf8ByteLength(str) };
  };

  let current = measure();
  if (current.bytes <= maxBytes) {
    return {
      payloadStr: current.str,
      byteLength: current.bytes,
      wasTrimmed: false,
      trimReasons,
      oversized: false,
    };
  }

  // 1. Cap individual document excerpts to 18k chars, then 8k chars, then 3k chars
  for (const cap of [18_000, 8_000, 3_000]) {
    if (current.bytes <= maxBytes) break;
    let changed = false;
    working.documentExcerpts = working.documentExcerpts.map((d) => {
      if (d.excerpt.length > cap) {
        changed = true;
        return {
          ...d,
          excerpt: `${d.excerpt.slice(0, cap)}\n[…excerpt trimmed to fit 3.5 MB upload limit]`,
        };
      }
      return d;
    });
    if (changed) {
      if (!trimReasons.includes('document text')) trimReasons.push('document text');
      current = measure();
    }
  }

  // 2. Trim older history messages and very long single messages in history
  if (current.bytes > maxBytes && working.history.length > 0) {
    working.history = working.history.slice(-10).map((h) => ({
      ...h,
      text: h.text.length > 2500 ? `${h.text.slice(0, 2500)}…` : h.text,
    }));
    trimReasons.push('older chat history');
    current = measure();
  }

  // 3. Drop inline images from the end until under budget
  let droppedImages = 0;
  while (current.bytes > maxBytes && working.inlineImages.length > 0) {
    working.inlineImages.pop();
    droppedImages++;
    current = measure();
  }
  if (droppedImages > 0) {
    trimReasons.push(`${droppedImages} inline image preview${droppedImages > 1 ? 's' : ''}`);
  }

  // 4. Last resort: drop extra document excerpts
  let droppedDocs = 0;
  while (current.bytes > maxBytes && working.documentExcerpts.length > 0) {
    working.documentExcerpts.pop();
    droppedDocs++;
    current = measure();
  }
  if (droppedDocs > 0) {
    trimReasons.push(`${droppedDocs} document excerpt${droppedDocs > 1 ? 's' : ''}`);
  }

  // 5. Trim history completely if still over
  if (current.bytes > maxBytes && working.history.length > 0) {
    working.history = [];
    current = measure();
  }

  return {
    payloadStr: current.str,
    byteLength: current.bytes,
    wasTrimmed: trimReasons.length > 0,
    trimReasons,
    oversized: current.bytes > maxBytes,
  };
}

export interface RetryFetchOptions {
  timeoutMs?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
  onRetry?: (attempt: number, maxAttempts: number, delayMs: number, reason: string) => void;
}

/**
 * Fetches JSON/text endpoints with an AbortController timeout and exponential
 * backoff retries on network errors, timeouts, HTTP 429, and 5xx responses.
 */
export async function fetchWithTimeoutAndRetry(
  url: string,
  init: RequestInit,
  options: RetryFetchOptions = {}
): Promise<Response> {
  const {
    timeoutMs = 25_000,
    maxAttempts = 3,
    baseDelayMs = 800,
    signal: externalSignal,
    onRetry,
  } = options;

  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (externalSignal?.aborted) {
      throw new DOMException('Request cancelled.', 'AbortError');
    }

    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const resp = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      const isTransientStatus = resp.status === 429 || (resp.status >= 500 && resp.status <= 504);
      if (isTransientStatus && attempt < maxAttempts) {
        const retryAfterHeader = resp.headers.get('retry-after');
        const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
        const delayMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0 && retryAfterSec <= 15
            ? retryAfterSec * 1000
            : Math.round(baseDelayMs * Math.pow(2, attempt - 1));
        onRetry?.(
          attempt + 1,
          maxAttempts,
          delayMs,
          resp.status === 429 ? 'Rate limited' : `Server error (${resp.status})`
        );
        await sleepWithSignal(delayMs, externalSignal);
        continue;
      }

      return resp;
    } catch (err: any) {
      lastError = err;
      if (externalSignal?.aborted && !timedOut) {
        throw err;
      }
      if (attempt < maxAttempts) {
        const delayMs = Math.round(baseDelayMs * Math.pow(2, attempt - 1));
        onRetry?.(
          attempt + 1,
          maxAttempts,
          delayMs,
          timedOut ? 'Request timed out' : 'Network issue'
        );
        await sleepWithSignal(delayMs, externalSignal);
        continue;
      }
      if (timedOut) {
        throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`);
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Request failed after retries.');
}

function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Request cancelled.', 'AbortError'));
      return;
    }
    const id = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(id);
      reject(new DOMException('Request cancelled.', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
