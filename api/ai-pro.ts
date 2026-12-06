import { GoogleGenAI, Type } from '@google/genai';
import type { IncomingMessage, ServerResponse } from 'http';
import {
  applyCorsHeaders,
  checkContentLength,
  DEFAULT_MAX_BODY_BYTES,
  enforceRateLimit,
  readBoundedJsonBody,
} from './_security.ts';

export type AiProAction =
  | 'cv-rewrite'
  | 'cv-ats'
  | 'linkedin-analyze'
  | 'humanize-plagiarism'
  | 'grammar-check'
  | 'bulk-assignment-grade'
  | 'cover-copywriter'
  | 'doc-summarize'
  | 'doc-translate'
  | 'drive-smart-name';

export interface AiProRequest {
  action?: AiProAction;
  text?: string;
  secondaryText?: string; // e.g., job description, rubric, target role
  tone?: string; // e.g., executive, academic, natural, concise
  targetLanguage?: string;
  fileName?: string;
  maxMarks?: number;
  mode?: 'analyze' | 'humanize' | 'both' | 'executive' | 'bullets' | 'study-notes' | 'action-items';
  bullets?: string[];
  inlineImage?: {
    mimeType: string;
    data: string; // base64 without data: prefix
  };
}

const VALID_ACTIONS = new Set<AiProAction>([
  'cv-rewrite',
  'cv-ats',
  'linkedin-analyze',
  'humanize-plagiarism',
  'grammar-check',
  'bulk-assignment-grade',
  'cover-copywriter',
  'doc-summarize',
  'doc-translate',
  'drive-smart-name',
]);

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/pdf']);

function getAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeJsonParse(raw: string | undefined, fallback: null): Record<string, unknown> | null;
function safeJsonParse<T extends Record<string, unknown>>(raw: string | undefined, fallback: T): T;
function safeJsonParse(
  raw: string | undefined,
  fallback: Record<string, unknown> | null
): Record<string, unknown> | null {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw.trim());
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export async function executeAiPro(
  req: AiProRequest
): Promise<{ status: number; payload: Record<string, unknown> }> {
  const action = req?.action;
  if (!action || !VALID_ACTIONS.has(action)) {
    return { status: 400, payload: { error: 'Invalid or missing AI Pro action.' } };
  }

  const ai = getAiClient();
  if (!ai) {
    return {
      status: 503,
      payload: {
        error: 'Gemini AI service is currently unavailable. Please configure GEMINI_API_KEY in Settings > Secrets.',
      },
    };
  }

  const text = String(req.text || '').trim().slice(0, 48_000);
  const secondaryText = String(req.secondaryText || '').trim().slice(0, 12_000);
  const tone = String(req.tone || 'professional').trim().slice(0, 40);
  const fileName = String(req.fileName || '').trim().slice(0, 180);

  try {
    switch (action) {
      case 'cv-rewrite': {
        const bulletsInput = Array.isArray(req.bullets)
          ? req.bullets.map((b) => String(b || '').trim()).filter(Boolean).slice(0, 12)
          : [];
        if (!text && bulletsInput.length === 0) {
          return { status: 400, payload: { error: 'Provide CV text or bullet points to rewrite.' } };
        }
        const prompt = [
          'You are an executive resume coach and ATS optimization specialist.',
          secondaryText ? `Target Role / Context: ${secondaryText}` : '',
          `Desired Tone: ${tone}`,
          bulletsInput.length > 0
            ? `Rewrite these CV bullet points into punchy, quantified, STAR-format achievement bullets starting with strong action verbs. Do not invent fake numbers; use clean phrasing like "streamlined", "accelerated", or bracketed placeholders like [X%] only when metric data is absent:\n${bulletsInput.map((b, i) => `${i + 1}. ${b}`).join('\n')}`
            : `Rewrite this CV professional summary into a crisp, recruiter-ready 2-3 sentence summary:\n"""\n${text}\n"""`,
        ]
          .filter(Boolean)
          .join('\n\n');

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                rewrittenSummary: { type: Type.STRING },
                rewrittenBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['rewrittenBullets', 'improvements'],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, {
          rewrittenSummary: text,
          rewrittenBullets: bulletsInput,
          improvements: [],
        });
        return { status: 200, payload: { action, ...parsed } };
      }

      case 'cv-ats': {
        if (!text) {
          return { status: 400, payload: { error: 'Provide your CV content for ATS scoring.' } };
        }
        const prompt = [
          'You are an Applicant Tracking System (ATS) analyzer and senior technical recruiter.',
          'Evaluate the following CV/Resume thoroughly and return an honest 0-100 ATS score and actionable feedback.',
          secondaryText
            ? `Target Job Description:\n"""\n${secondaryText}\n"""`
            : 'No specific job description provided; evaluate against general modern ATS best practices for the candidate’s apparent field.',
          `Candidate CV:\n"""\n${text}\n"""`,
        ].join('\n\n');

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallScore: { type: Type.INTEGER },
                keywordScore: { type: Type.INTEGER },
                impactScore: { type: Type.INTEGER },
                formattingScore: { type: Type.INTEGER },
                clarityScore: { type: Type.INTEGER },
                verdict: { type: Type.STRING },
                matchedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                fixes: { type: Type.ARRAY, items: { type: Type.STRING } },
                suggestedSummary: { type: Type.STRING },
              },
              required: [
                'overallScore',
                'keywordScore',
                'impactScore',
                'formattingScore',
                'clarityScore',
                'verdict',
                'matchedKeywords',
                'missingKeywords',
                'strengths',
                'fixes',
                'suggestedSummary',
              ],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, null);
        if (!parsed) return { status: 502, payload: { error: 'Could not parse ATS evaluation.' } };
        return { status: 200, payload: { action, ...parsed } };
      }

      case 'linkedin-analyze': {
        if (!text) {
          return { status: 400, payload: { error: 'Paste your LinkedIn profile text or upload a LinkedIn PDF export.' } };
        }
        const prompt = [
          'You are a world-class LinkedIn Career Strategist & Executive Recruiter.',
          'Analyze this LinkedIn profile and give specific, high-impact, ready-to-paste edits that increase recruiter search impressions and conversion.',
          secondaryText ? `Target Role / Industry Goal: ${secondaryText}` : '',
          `LinkedIn Profile Content:\n"""\n${text}\n"""`,
        ]
          .filter(Boolean)
          .join('\n\n');

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallScore: { type: Type.INTEGER },
                recruiterReadiness: { type: Type.STRING },
                sectionScores: {
                  type: Type.OBJECT,
                  properties: {
                    headline: { type: Type.INTEGER },
                    about: { type: Type.INTEGER },
                    experience: { type: Type.INTEGER },
                    skills: { type: Type.INTEGER },
                    keywords: { type: Type.INTEGER },
                  },
                  required: ['headline', 'about', 'experience', 'skills', 'keywords'],
                },
                headlineSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                rewrittenAbout: { type: Type.STRING },
                experienceUpgrades: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      area: { type: Type.STRING },
                      issue: { type: Type.STRING },
                      suggestedEdit: { type: Type.STRING },
                    },
                    required: ['area', 'issue', 'suggestedEdit'],
                  },
                },
                recommendedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
                quickWins: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'overallScore',
                'recruiterReadiness',
                'sectionScores',
                'headlineSuggestions',
                'rewrittenAbout',
                'experienceUpgrades',
                'recommendedKeywords',
                'quickWins',
              ],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, null);
        if (!parsed) return { status: 502, payload: { error: 'Could not parse LinkedIn analysis.' } };
        return { status: 200, payload: { action, ...parsed } };
      }

      case 'humanize-plagiarism': {
        if (!text) {
          return { status: 400, payload: { error: 'Enter or upload document text to analyze and humanize.' } };
        }
        const mode = req.mode || 'both';
        const prompt = [
          'You are an editorial writing analyst and originality reviewer.',
          'Note: You cannot crawl closed web databases, so evaluate *stylistic originality signals*, generic/templated AI phrasing, repetitive structures, clichés, and unattributed-claim risks honestly. Always state clearly that external web-index citation matching should also be verified for academic submissions.',
          `Mode: ${mode}`,
          `Target Humanize Tone: ${tone} (keep meaning, facts, and structure intact; vary sentence cadence; remove robotic transitions like "delve into", "in the ever-evolving landscape", "testament to", "it is worth noting").`,
          `Document Text:\n"""\n${text}\n"""`,
        ].join('\n\n');

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                originalityScore: { type: Type.INTEGER },
                humanLikelihoodScore: { type: Type.INTEGER },
                riskLevel: { type: Type.STRING },
                summaryVerdict: { type: Type.STRING },
                flaggedPassages: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      excerpt: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      suggestion: { type: Type.STRING },
                    },
                    required: ['excerpt', 'reason', 'suggestion'],
                  },
                },
                humanizedText: { type: Type.STRING },
                changesApplied: { type: Type.ARRAY, items: { type: Type.STRING } },
                disclaimer: { type: Type.STRING },
              },
              required: [
                'originalityScore',
                'humanLikelihoodScore',
                'riskLevel',
                'summaryVerdict',
                'flaggedPassages',
                'humanizedText',
                'changesApplied',
                'disclaimer',
              ],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, null);
        if (!parsed) return { status: 502, payload: { error: 'Could not parse originality & humanize result.' } };
        return { status: 200, payload: { action, ...parsed } };
      }

      case 'grammar-check': {
        if (!text) {
          return { status: 400, payload: { error: 'Enter or upload text to check grammar and style.' } };
        }
        const prompt = [
          'You are a meticulous copyeditor and writing coach.',
          `Proofread the text below for grammar, spelling, punctuation, clarity, wordiness, and tone (${tone}).`,
          'Return every concrete issue with original snippet, corrected replacement, category (Grammar | Spelling | Punctuation | Clarity | Tone), and brief reason, plus the complete polished text.',
          `Text:\n"""\n${text}\n"""`,
        ].join('\n\n');

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.INTEGER },
                readabilityGrade: { type: Type.STRING },
                detectedTone: { type: Type.STRING },
                correctedText: { type: Type.STRING },
                issues: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: { type: Type.STRING },
                      original: { type: Type.STRING },
                      replacement: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: ['category', 'original', 'replacement', 'explanation'],
                  },
                },
              },
              required: ['score', 'readabilityGrade', 'detectedTone', 'correctedText', 'issues'],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, null);
        if (!parsed) return { status: 502, payload: { error: 'Could not parse grammar check result.' } };
        return { status: 200, payload: { action, ...parsed } };
      }

      case 'bulk-assignment-grade': {
        const maxMarks = Math.min(1000, Math.max(1, Number(req.maxMarks) || 100));
        const hasInline =
          req.inlineImage &&
          typeof req.inlineImage.data === 'string' &&
          req.inlineImage.data.length > 0 &&
          ALLOWED_IMAGE_MIMES.has(req.inlineImage.mimeType);

        if (!text && !hasInline) {
          return { status: 400, payload: { error: 'Provide assignment text or a scanned image/PDF.' } };
        }

        const promptText = [
          'You are a fair, thorough academic teaching assistant performing AI-OCR and rubric-based grading on a student assignment submission.',
          `File Name: ${fileName || 'submission'}`,
          `Maximum Marks: ${maxMarks}`,
          secondaryText
            ? `Question Prompt / Grading Rubric:\n"""\n${secondaryText}\n"""`
            : 'No custom rubric provided; evaluate accuracy, completeness, reasoning clarity, and presentation fairly.',
          text
            ? `Extracted Submission Text:\n"""\n${text}\n"""`
            : 'Read the attached scanned image/PDF carefully using OCR first, including any handwritten text or equations.',
          'Extract the student name/roll number if visible in the document or filename. Give constructive, specific feedback.',
        ].join('\n\n');

        const parts: any[] = [];
        if (hasInline && req.inlineImage) {
          parts.push({
            inlineData: {
              mimeType: req.inlineImage.mimeType,
              data: req.inlineImage.data,
            },
          });
        }
        parts.push({ text: promptText });

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                studentName: { type: Type.STRING },
                ocrExcerpt: { type: Type.STRING },
                score: { type: Type.NUMBER },
                maxMarks: { type: Type.NUMBER },
                gradeLetter: { type: Type.STRING },
                summary: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                mistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
                feedback: { type: Type.STRING },
                aiWritingNote: { type: Type.STRING },
              },
              required: [
                'studentName',
                'ocrExcerpt',
                'score',
                'maxMarks',
                'gradeLetter',
                'summary',
                'strengths',
                'mistakes',
                'feedback',
                'aiWritingNote',
              ],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, null);
        if (!parsed) return { status: 502, payload: { error: 'Could not parse assignment grading result.' } };
        return { status: 200, payload: { action, ...parsed } };
      }

      case 'cover-copywriter': {
        if (!text && !fileName) {
          return { status: 400, payload: { error: 'Provide a topic, filename, or document excerpt.' } };
        }
        const prompt = [
          'You are an editorial document designer and executive copywriter.',
          `Write polished cover-page copy in a "${tone}" style for this document.`,
          fileName ? `Filename: ${fileName}` : '',
          secondaryText ? `Audience / Notes: ${secondaryText}` : '',
          text ? `Content / Topic:\n"""\n${text.slice(0, 14_000)}\n"""` : '',
          'Return 3 distinct title/subtitle variations plus 1 clean 4-6 bullet cover summary (each bullet starting with "• ").',
        ]
          .filter(Boolean)
          .join('\n\n');

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                options: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      styleLabel: { type: Type.STRING },
                      title: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      tagline: { type: Type.STRING },
                    },
                    required: ['styleLabel', 'title', 'subtitle', 'tagline'],
                  },
                },
                summaryBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['options', 'summaryBullets'],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, null);
        if (!parsed) return { status: 502, payload: { error: 'Could not generate cover copy.' } };
        return { status: 200, payload: { action, ...parsed } };
      }

      case 'doc-summarize': {
        if (!text) {
          return { status: 400, payload: { error: 'Provide document text to summarize.' } };
        }
        const mode = req.mode || 'executive';
        const prompt = [
          'You are an executive document analyst.',
          `Summarize the document below using format style: "${mode}".`,
          'Provide a crisp headline, an executive paragraph, key takeaways, action items (if any), and important figures/dates/terms.',
          `Document:\n"""\n${text}\n"""`,
        ].join('\n\n');

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                executiveSummary: { type: Type.STRING },
                keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
                actionItems: { type: Type.ARRAY, items: { type: Type.STRING } },
                keyTerms: { type: Type.ARRAY, items: { type: Type.STRING } },
                readingTimeMinutes: { type: Type.INTEGER },
              },
              required: [
                'headline',
                'executiveSummary',
                'keyTakeaways',
                'actionItems',
                'keyTerms',
                'readingTimeMinutes',
              ],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, null);
        if (!parsed) return { status: 502, payload: { error: 'Could not parse document summary.' } };
        return { status: 200, payload: { action, ...parsed } };
      }

      case 'doc-translate': {
        const targetLanguage = String(req.targetLanguage || 'Spanish').trim().slice(0, 60);
        if (!text) {
          return { status: 400, payload: { error: 'Provide document text to translate.' } };
        }
        const prompt = [
          `Translate the following document into natural, accurate, publication-ready ${targetLanguage}.`,
          `Preserve headings, bullet lists, paragraph breaks, numbers, and proper nouns. Tone: ${tone}.`,
          `Document:\n"""\n${text}\n"""`,
        ].join('\n\n');

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedSourceLanguage: { type: Type.STRING },
                targetLanguage: { type: Type.STRING },
                translatedText: { type: Type.STRING },
                notes: { type: Type.STRING },
              },
              required: ['detectedSourceLanguage', 'targetLanguage', 'translatedText'],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, null);
        if (!parsed) return { status: 502, payload: { error: 'Could not parse translation result.' } };
        return { status: 200, payload: { action, ...parsed } };
      }

      case 'drive-smart-name': {
        const prompt = [
          'Generate a clean, professional Google Drive file name (without extension, using hyphens or spaces, optional YYYY-MM date prefix), suggested folder name, concise Drive description, and 4-6 searchable tags for this document.',
          `Original Filename: ${fileName || 'document.pdf'}`,
          secondaryText ? `Cover Title/Subtitle: ${secondaryText}` : '',
          text ? `Document Excerpt:\n"""\n${text.slice(0, 5000)}\n"""` : '',
        ]
          .filter(Boolean)
          .join('\n\n');

        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                suggestedFileName: { type: Type.STRING },
                suggestedFolder: { type: Type.STRING },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                description: { type: Type.STRING },
              },
              required: ['suggestedFileName', 'suggestedFolder', 'tags', 'description'],
            },
          },
        });

        const parsed = safeJsonParse(resp.text, null);
        if (!parsed) return { status: 502, payload: { error: 'Could not generate smart Drive name.' } };
        return { status: 200, payload: { action, ...parsed } };
      }
    }
  } catch (err: any) {
    console.error(`ai-pro [${action}] error:`, err?.message || err);
    return {
      status: 502,
      payload: {
        error: err?.message || 'AI request failed. Please try again in a moment.',
      },
    };
  }
}

export default async function handler(
  req: IncomingMessage & { body?: any },
  res: ServerResponse
) {
  res.setHeader('Content-Type', 'application/json');
  if (!applyCorsHeaders(req as any, res as any, 'POST, OPTIONS')) return;
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed. Use POST /api/ai-pro.' }));
    return;
  }
  if (!enforceRateLimit(req as any, res as any, { bucket: 'ai-pro', max: 25, windowMs: 60_000 })) {
    return;
  }
  if (!checkContentLength(req as any, res as any, DEFAULT_MAX_BODY_BYTES)) return;

  try {
    const body = await readBoundedJsonBody<AiProRequest>(req as any, DEFAULT_MAX_BODY_BYTES);
    const result = await executeAiPro(body);
    res.statusCode = result.status;
    res.end(JSON.stringify(result.payload));
  } catch (err: any) {
    res.statusCode = err?.statusCode === 413 ? 413 : 400;
    res.end(JSON.stringify({ error: err?.message || 'Invalid JSON request payload.' }));
  }
}
