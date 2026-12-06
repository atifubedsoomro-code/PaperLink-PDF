export const CONSENT_STORAGE_KEY = 'paperlink_consent_v1';

export type ConsentChoice = 'accepted' | 'declined';

export interface ConsentRecord {
  choice: ConsentChoice;
  date: string;
}

const CONSENT_EVENT_NAME = 'paperlink:consent-updated';

/**
 * Reads the persisted first-visit consent record from localStorage.
 * Returns null if no valid choice has been saved yet or if storage is unavailable.
 */
export function readConsentRecord(): ConsentRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConsentRecord> | null;
    if (
      parsed &&
      typeof parsed === 'object' &&
      (parsed.choice === 'accepted' || parsed.choice === 'declined') &&
      typeof parsed.date === 'string' &&
      parsed.date.length > 0
    ) {
      return { choice: parsed.choice, date: parsed.date };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Saves the user's consent choice under `paperlink_consent_v1` with an ISO timestamp.
 * Strictly necessary storage (theme, drafts, sign-in) always remains enabled regardless of choice.
 */
export function saveConsentChoice(choice: ConsentChoice): ConsentRecord {
  const record: ConsentRecord = {
    choice,
    date: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage quota / private-browsing errors
    }
    try {
      window.dispatchEvent(new CustomEvent<ConsentRecord>(CONSENT_EVENT_NAME, { detail: record }));
    } catch {
      // Ignore event dispatch errors
    }
  }
  return record;
}

/**
 * Returns true only if the user explicitly accepted optional/analytics scripts.
 */
export function hasAcceptedOptionalConsent(): boolean {
  return readConsentRecord()?.choice === 'accepted';
}

/**
 * Gates any optional or analytics script so it never runs unless consent is "accepted".
 * Returns an unsubscribe function.
 */
export function onOptionalConsentAccepted(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  if (hasAcceptedOptionalConsent()) {
    callback();
    return () => {};
  }
  let fired = false;
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<ConsentRecord>).detail;
    if (!fired && detail?.choice === 'accepted') {
      fired = true;
      callback();
      window.removeEventListener(CONSENT_EVENT_NAME, handler);
    }
  };
  window.addEventListener(CONSENT_EVENT_NAME, handler);
  return () => window.removeEventListener(CONSENT_EVENT_NAME, handler);
}
