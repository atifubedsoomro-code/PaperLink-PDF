import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  CANONICAL_ORIGIN,
  injectRouteSeoIntoHtml,
  renderSitemapXml,
} from './src/constants/routeMeta.ts';
import { executePaperLinkChat } from './api/chat.ts';
import type { ChatRequestBody } from './api/chat.ts';
import {
  executeFeedbackSubmission,
  executeFetchFeedbackEntries,
} from './api/feedback.ts';
import type { FeedbackSubmissionPayload } from './api/feedback.ts';
import { executeCoverSuggestions } from './api/cover-suggestions.ts';
import type { CoverSuggestionsStartRequest } from './api/cover-suggestions.ts';
import { executeDocumentSolve } from './api/solve-document.ts';
import type { SolveDocumentRequest } from './api/solve-document.ts';
import { executeAnalyzeDocument } from './api/analyze-document.ts';
import type { AnalyzeDocumentRequest } from './api/analyze-document.ts';
import { executeAiPro } from './api/ai-pro.ts';
import type { AiProRequest } from './api/ai-pro.ts';
import { executePaddleWebhook } from './api/paddle-webhook.ts';
import { extractVisitorCountry } from './api/geo.ts';

import {
  applyCorsHeaders,
  enforceRateLimit,
} from './api/_security.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

async function createAppServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Origin-restricted CORS & security headers on all /api routes
  app.use('/api', (req: Request, res: Response, next) => {
    const allowedMethods =
      req.path === '/feedback'
        ? 'GET, POST, OPTIONS'
        : req.path === '/geo'
          ? 'GET, OPTIONS'
          : 'POST, OPTIONS';
    if (!applyCorsHeaders(req, res, allowedMethods)) return;
    next();
  });

  // Preserve raw body for Paddle webhook HMAC-SHA256 verification before JSON parser
  app.use('/api/paddle-webhook', express.raw({ type: 'application/json', limit: '512kb' }));

  // Align JSON body cap with Vercel's 4.5 MB limit (4.2 MB safe margin)
  app.use('/api/feedback', express.json({ limit: '64kb' }));
  app.use(express.json({ limit: '4.2mb' }));

  // Friendly JSON error handler for oversized or malformed JSON bodies
  app.use((err: any, _req: Request, res: Response, next: express.NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({
        error: 'Request payload is too large (max 4.2 MB). Try attaching fewer or smaller images/pages.',
      });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    next(err);
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, { bucket: 'chat', max: 30, windowMs: 60_000 })) return;
    const body = (req.body || {}) as ChatRequestBody;
    const result = await executePaperLinkChat(body);
    res.status(result.status).json(result.payload);
  });

  app.post('/api/solve-document', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, { bucket: 'solve-document', max: 12, windowMs: 60_000 })) return;
    const body = (req.body || {}) as SolveDocumentRequest;
    const result = await executeDocumentSolve(body);
    res.status(result.status).json(result.payload);
  });

  app.post('/api/analyze-document', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, { bucket: 'analyze-document', max: 20, windowMs: 60_000 })) return;
    const body = (req.body || {}) as AnalyzeDocumentRequest;
    const result = await executeAnalyzeDocument(body);
    res.status(result.status).json(result.payload);
  });

  app.post('/api/cover-suggestions', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, { bucket: 'cover-suggestions', max: 15, windowMs: 60_000 })) return;
    const body = (req.body || {}) as CoverSuggestionsStartRequest;
    const result = await executeCoverSuggestions(body);
    res.status(result.status).json(result.payload);
  });

  app.post('/api/ai-pro', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, { bucket: 'ai-pro', max: 25, windowMs: 60_000 })) return;
    const body = (req.body || {}) as AiProRequest;
    const result = await executeAiPro(body);
    res.status(result.status).json(result.payload);
  });

  app.post('/api/paddle-webhook', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, { bucket: 'paddle-webhook', max: 120, windowMs: 60_000 })) return;
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body || {});
    const sigHeader = req.headers['paddle-signature'];
    const signature = Array.isArray(sigHeader) ? sigHeader[0] || '' : sigHeader || '';
    const result = await executePaddleWebhook(rawBody, signature);
    res.status(result.status).json(result.payload);
  });

  app.get('/api/geo', (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, { bucket: 'geo', max: 120, windowMs: 60_000 })) return;
    res.setHeader('Cache-Control', 'no-store, private');
    res.status(200).json({
      countryCode: extractVisitorCountry(req.headers),
    });
  });

  app.get('/api/feedback', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, { bucket: 'feedback-get', max: 60, windowMs: 60_000 })) return;
    const sheetUrl = typeof req.query.sheetUrl === 'string' ? req.query.sheetUrl : undefined;
    const webhookUrl = typeof req.query.webhookUrl === 'string' ? req.query.webhookUrl : undefined;
    const result = await executeFetchFeedbackEntries({ sheetUrl, webhookUrl });
    res.status(200).json(result);
  });

  app.post('/api/feedback', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, { bucket: 'feedback-post', max: 6, windowMs: 10 * 60_000 })) return;
    const body = (req.body || {}) as FeedbackSubmissionPayload;
    if (!body?.details || String(body.details).trim().length < 2) {
      res.status(400).json({ error: 'Feedback details are required.' });
      return;
    }
    const result = await executeFeedbackSubmission(body);
    res.status(result.status).json(result.body);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const rawPath = (req.originalUrl || req.url || '').split('?')[0];
    if (rawPath.endsWith('/')) {
      res.redirect(301, '/sitemap.xml');
      return;
    }
    const seoOrigin = (process.env.SEO_CANONICAL_ORIGIN || CANONICAL_ORIGIN).trim();
    const xml = renderSitemapXml(seoOrigin);
    res.status(200).set({ 'Content-Type': 'application/xml; charset=utf-8' }).end(xml);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req: Request, res: Response, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      const reqPath = req.path || '/';
      if (
        reqPath.startsWith('/api') ||
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/src/') ||
        reqPath.startsWith('/node_modules/') ||
        reqPath.startsWith('/assets/') ||
        reqPath.startsWith('/__') ||
        path.extname(reqPath)
      ) {
        return next();
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const seoOrigin = (process.env.SEO_CANONICAL_ORIGIN || CANONICAL_ORIGIN).trim();
        const { html } = injectRouteSeoIntoHtml(transformed, reqPath, seoOrigin, {
          includeFallbackBody: true,
        });
        res
          .status(200)
          .set({ 'Content-Type': 'text/html; charset=utf-8' })
          .end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      const template = fs.readFileSync(path.join(distPath, 'index.html'), 'utf-8');
      const seoOrigin = (process.env.SEO_CANONICAL_ORIGIN || CANONICAL_ORIGIN).trim();
      const { html } = injectRouteSeoIntoHtml(template, req.path || '/', seoOrigin, {
        includeFallbackBody: true,
      });
      res
        .status(200)
        .set({ 'Content-Type': 'text/html; charset=utf-8' })
        .end(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PaperLink server running on http://0.0.0.0:${PORT}`);
  });
}

createAppServer().catch((err) => {
  console.error('Failed to start PaperLink server:', err);
  process.exit(1);
});
