export type BillingCycle = 'month' | 'year';

export interface Tier {
  name: 'Starter' | 'Pro' | 'Advanced';
  description: string;
  features: string[];
  priceId: { month: string; year: string };
  featured?: boolean;
  badge?: string;
}

const env = ((import.meta as any).env || {}) as Record<string, string | undefined>;

function readPriceId(key: string, fallbackKey?: string): string {
  const primary = String(env[key] || '').trim();
  if (primary) return primary;
  if (fallbackKey) {
    const secondary = String(env[fallbackKey] || '').trim();
    if (secondary) return secondary;
  }
  return '';
}

/**
 * Editable 3-tier pricing configuration.
 * Set your live Paddle `pri_...` IDs in `.env` (see `.env.example`),
 * or replace the `readPriceId(...)` calls below with your exact `pri_...` strings.
 */
export const PRICING_TIERS: Tier[] = [
  {
    name: 'Starter',
    description: 'Essential document workflows for students and everyday personal use.',
    priceId: {
      month: readPriceId('VITE_PADDLE_PRICE_STARTER_MONTH'),
      year: readPriceId('VITE_PADDLE_PRICE_STARTER_YEAR'),
    },
    features: [
      'Higher daily PaperLink AI chat allowance',
      'All local PDF, Office, Image & Video tools',
      '20 structured CV & Resume Designer templates',
      'Cover Studio QR-linked document covers',
      'AI Grammar & clarity proofreading',
      'Google Drive QR link sync',
    ],
  },
  {
    name: 'Pro',
    description: 'Full AI power, watermark-free Cover Studio, and bulk certificate tools.',
    featured: true,
    badge: 'Most Popular',
    priceId: {
      month: readPriceId('VITE_PADDLE_PRICE_PRO_MONTH'),
      year: readPriceId('VITE_PADDLE_PRICE_PRO_YEAR', 'VITE_PADDLE_PRICE_ID'),
    },
    features: [
      'Unlimited daily PaperLink AI messages & long-doc analysis',
      'One-click AI CV bullet rewriter & ATS score checker',
      'AI LinkedIn Profile Analyzer & ready-to-paste edits',
      'Document Humanizer & originality/plagiarism signals',
      'AI Cover Copywriter, Summarizer & 25+ Language Translator',
      'Unlimited Cover Studio documents — QR watermark removed',
      'Smart Google Drive auto-naming & auto-tagging',
      'Single & Bulk Certificate Generator (20+ themes & fonts)',
    ],
  },
  {
    name: 'Advanced',
    description: 'High-volume automation for educators, departments, and growing teams.',
    badge: 'Power & Teams',
    priceId: {
      month: readPriceId('VITE_PADDLE_PRICE_ADVANCED_MONTH'),
      year: readPriceId('VITE_PADDLE_PRICE_ADVANCED_YEAR'),
    },
    features: [
      'Everything included in Pro',
      'Priority Bulk Assignments Checker (AI-OCR + CSV gradebook)',
      'High-volume batch certificate PDF & ZIP generation',
      'Extended document analysis & translation windows',
      'Reusable department letterheads, brand kits & presets',
      'Priority support & early access to new AI workflows',
    ],
  },
];

export function isValidPaddlePriceId(priceId: string): boolean {
  return /^pri_[a-zA-Z0-9]{10,}$/.test(priceId.trim());
}

export function getAllConfiguredPriceIds(tiers: Tier[] = PRICING_TIERS): string[] {
  const ids = new Set<string>();
  for (const tier of tiers) {
    if (isValidPaddlePriceId(tier.priceId.month)) ids.add(tier.priceId.month.trim());
    if (isValidPaddlePriceId(tier.priceId.year)) ids.add(tier.priceId.year.trim());
  }
  return Array.from(ids);
}
