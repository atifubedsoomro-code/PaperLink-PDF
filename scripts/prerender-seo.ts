import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  CANONICAL_ORIGIN,
  getIndexableSitemapRoutes,
  injectRouteSeoIntoHtml,
  renderSitemapXml,
} from '../src/constants/routeMeta.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const publicDir = path.join(rootDir, 'public');

function main() {
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error('dist/index.html not found. Run vite build before prerendering SEO pages.');
  }

  const baseTemplate = fs.readFileSync(indexHtmlPath, 'utf-8');
  const origin = (process.env.SEO_CANONICAL_ORIGIN || CANONICAL_ORIGIN).trim().replace(/\/+$/, '');

  // Neutral SPA fallback (no canonical pointing to / and noindex for unknown/private URLs)
  const fallbackHtml = baseTemplate
    .replace(/<link\s+rel="canonical"[^>]*\/?>\s*/i, '')
    .replace(
      /<meta\s+name="robots"[^>]*\/?>/i,
      '<meta name="robots" content="noindex, nofollow" />'
    );
  fs.writeFileSync(path.join(distDir, '_spa-fallback.html'), fallbackHtml, 'utf-8');

  // Generate clean canonical sitemap.xml in both public/ and dist/
  const todayIso = new Date().toISOString().slice(0, 10);
  const sitemapXml = renderSitemapXml(CANONICAL_ORIGIN, todayIso);
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf-8');
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');

  // Pre-render unique canonical, metadata, JSON-LD, and crawlable body HTML for every sitemap URL
  const routes = getIndexableSitemapRoutes();
  for (const route of routes) {
    const { html } = injectRouteSeoIntoHtml(baseTemplate, route.path, origin, {
      includeFallbackBody: true,
    });
    if (route.path === '/') {
      fs.writeFileSync(indexHtmlPath, html, 'utf-8');
      continue;
    }
    const cleanRel = route.path.replace(/^\/+|\/+$/g, '');
    const outPath = path.join(distDir, `${cleanRel}.html`);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html, 'utf-8');
  }

  console.log(
    `[prerender-seo] Generated ${routes.length} canonical route HTML files, _spa-fallback.html, and sitemap.xml (${routes.length} URLs).`
  );
}

main();
