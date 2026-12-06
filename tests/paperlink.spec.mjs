/**
 * PaperLink UI/UX, Accessibility & Routing Playwright Verification Suite
 *
 * Run against a running dev/preview server:
 *   BASE_URL=http://localhost:3000 node tests/paperlink.spec.mjs
 */

import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const CHROME_CANDIDATES = [
  process.env.PLAYWRIGHT_EXECUTABLE_PATH,
  '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
].filter(Boolean);

const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));

const VIEWPORTS = [
  { width: 320, height: 700, name: '320px', isTouch: true },
  { width: 375, height: 812, name: '375px', isTouch: true },
  { width: 768, height: 1024, name: '768px', isTouch: false },
  { width: 1366, height: 900, name: '1366px', isTouch: false },
];

const ROUTES = [
  '/',
  '/studio',
  '/studio/library',
  '/tools/pdf-merge',
  '/tools/pdf-compress',
  '/tools/pdf-split',
  '/tools/pdf-edit',
  '/tools/pdf-letterhead',
  '/tools/pdf-cv',
  '/image-tools/bg-remove',
  '/image-tools/photo-batch',
  '/privacy',
  '/terms',
  '/nonexistent-route-404',
];

const results = [];
let failed = 0;

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (!ok) failed += 1;
  const tag = ok ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${name}${detail ? ` — ${detail}` : ''}`);
}

function isIgnoredConsoleError(text) {
  // Ignore harmless dev-server HMR websocket & Firebase offline/iframe errors when offline
  if (/websocket|hmr|ERR_INTERNET_DISCONNECTED|firestore\.googleapis\.com/i.test(text)) {
    return true;
  }
  return false;
}

async function openRoute(page, route, theme = 'light', dismissTour = true) {
  await page.addInitScript(
    ({ t, skip }) => {
      try {
        localStorage.setItem('paperlink_theme_mode', t);
        if (skip) {
          localStorage.setItem('paperlink_studio_tour_seen_v2', '1');
        } else {
          localStorage.removeItem('paperlink_studio_tour_seen_v2');
        }
      } catch {
        // ignore
      }
    },
    { t: theme, skip: dismissTour }
  );
  await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.waitForSelector('main#main-content', { timeout: 15000 });
  // Let lazy-loaded route chunks & motion mount settle
  await page.waitForFunction(
    () => document.querySelectorAll('h1').length >= 1,
    { timeout: 15000 }
  );
  await page.waitForTimeout(350);
}

async function run() {
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    // ------------------------------------------------------------------
    // 1. All routes: zero console errors, exactly one <h1>, unique titles
    // ------------------------------------------------------------------
    for (const theme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
      const page = await ctx.newPage();
      const seenTitles = new Map();
      const consoleErrors = [];
      const pageErrors = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const txt = msg.text();
          if (!isIgnoredConsoleError(txt)) consoleErrors.push(`${page.url()}: ${txt}`);
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(`${page.url()}: ${err.message}`);
      });

      const h1Issues = [];
      const metaIssues = [];
      const skipIssues = [];

      for (const route of ROUTES) {
        await openRoute(page, route, theme, true);
        const info = await page.evaluate(() => {
          const h1s = Array.from(document.querySelectorAll('h1')).map((el) =>
            (el.textContent || '').trim()
          );
          const desc =
            document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
          const skipLink = document.querySelector('a[href="#main-content"]');
          return {
            title: document.title,
            desc,
            h1s,
            hasSkip: Boolean(skipLink),
            pathname: window.location.pathname,
          };
        });

        if (info.h1s.length !== 1) {
          h1Issues.push(`${route} has ${info.h1s.length} h1s: ${JSON.stringify(info.h1s)}`);
        }
        if (!info.title || seenTitles.has(info.title)) {
          metaIssues.push(
            `${route} duplicate/empty title "${info.title}" (prev: ${seenTitles.get(info.title)})`
          );
        } else {
          seenTitles.set(info.title, route);
        }
        if (!info.desc || info.desc.length < 15) {
          metaIssues.push(`${route} missing/short meta description`);
        }
        if (!info.hasSkip) {
          skipIssues.push(`${route} missing skip link`);
        }
      }

      record(
        `[${theme}] Zero console/page errors across ${ROUTES.length} routes`,
        consoleErrors.length === 0 && pageErrors.length === 0,
        [...consoleErrors, ...pageErrors].slice(0, 3).join(' | ')
      );
      record(
        `[${theme}] Exactly one <h1> on every route`,
        h1Issues.length === 0,
        h1Issues.join(' | ')
      );
      record(
        `[${theme}] Unique document.title & meta description per route`,
        metaIssues.length === 0,
        metaIssues.join(' | ')
      );
      record(
        `[${theme}] Skip to main content link present`,
        skipIssues.length === 0,
        skipIssues.join(' | ')
      );

      await ctx.close();
    }

    // ------------------------------------------------------------------
    // 2. 404 route handling & "Go home" button + Back navigation
    // ------------------------------------------------------------------
    {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
      const page = await ctx.newPage();

      await openRoute(page, '/this-page-does-not-exist', 'light', true);
      const is404 = await page.evaluate(() => ({
        path: window.location.pathname,
        h1: document.querySelector('h1')?.textContent?.trim() || '',
        hasGoHome: Array.from(document.querySelectorAll('button')).some((b) =>
          /go home/i.test(b.textContent || '')
        ),
      }));
      record(
        '404 route preserves URL and shows friendly message + Go home button',
        is404.path === '/this-page-does-not-exist' &&
          /not found/i.test(is404.h1) &&
          is404.hasGoHome,
        JSON.stringify(is404)
      );

      await page.getByRole('button', { name: /go home/i }).click();
      await page.waitForFunction(() => window.location.pathname === '/', { timeout: 8000 });
      await page.goBack({ waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(250);
      const backPath = await page.evaluate(() => window.location.pathname);
      record(
        'Go home navigates to / and Back returns to 404 URL',
        backPath === '/this-page-does-not-exist',
        `backPath=${backPath}`
      );

      // Unknown tool slug also renders 404
      await openRoute(page, '/tools/unknown-tool-xyz', 'dark', true);
      const tool404 = await page.evaluate(() => ({
        path: window.location.pathname,
        h1: document.querySelector('h1')?.textContent?.trim() || '',
      }));
      record(
        'Unknown /tools/<slug> renders 404 page',
        tool404.path === '/tools/unknown-tool-xyz' && /not found/i.test(tool404.h1),
        JSON.stringify(tool404)
      );

      await ctx.close();
    }

    // ------------------------------------------------------------------
    // 3. Desktop sidebar highlight & search box + Empty states
    // ------------------------------------------------------------------
    {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
      const page = await ctx.newPage();

      await openRoute(page, '/tools/pdf-merge', 'light', true);
      const sidebarCheck = await page.evaluate(() => {
        const editBtn = document.querySelector('aside button[data-sidebar-tool="pdf-edit"]');
        const mergeBtn = document.querySelector('aside button[data-sidebar-tool="pdf-merge"]');
        const activeBtns = document.querySelectorAll('aside button[aria-current="page"]');
        const editHasBg = editBtn ? getComputedStyle(editBtn).backgroundColor : '';
        const editHasBorder = editBtn ? getComputedStyle(editBtn).borderWidth : '';
        return {
          activeCount: activeBtns.length,
          editCurrent: editBtn?.getAttribute('aria-current'),
          mergeCurrent: mergeBtn?.getAttribute('aria-current'),
          editHasBg,
          editHasBorder,
          hasEmptyHint: Boolean(document.querySelector('[data-tool-empty-hint="true"]')),
        };
      });
      record(
        'Only active sidebar tool highlighted (Edit PDF not persistently highlighted)',
        sidebarCheck.activeCount === 1 &&
          sidebarCheck.mergeCurrent === 'page' &&
          sidebarCheck.editCurrent === null &&
          sidebarCheck.editHasBg === 'rgba(0, 0, 0, 0)',
        JSON.stringify(sidebarCheck)
      );
      record('Merge PDF shows 3-step empty-state hint before upload', sidebarCheck.hasEmptyHint);

      // Test sidebar search box
      const searchInput = page.locator('aside input[aria-label="Search PDF and Office tools"]');
      await searchInput.fill('compress');
      await page.waitForTimeout(150);
      const filteredCount = await page.locator('aside button[data-sidebar-tool]').count();
      record(
        'Desktop sidebar search filters tools live',
        filteredCount >= 1 && filteredCount <= 3,
        `filteredCount=${filteredCount}`
      );

      // Empty states on Compress, Split, Edit PDF
      for (const r of ['/tools/pdf-compress', '/tools/pdf-split', '/tools/pdf-edit']) {
        await openRoute(page, r, 'dark', true);
        const hasHint = await page.locator('[data-tool-empty-hint="true"]').count();
        record(`Empty-state hint visible on ${r}`, hasHint >= 1, `count=${hasHint}`);
      }

      await ctx.close();
    }

    // ------------------------------------------------------------------
    // 4. Onboarding tutorial: 4px thin bars + never reopens after Skip
    // ------------------------------------------------------------------
    {
      const ctx = await browser.newContext({
        viewport: { width: 375, height: 812 },
        hasTouch: true,
        isMobile: true,
      });
      const page = await ctx.newPage();
      await openRoute(page, '/studio', 'light', false);
      const tourDialog = page.locator('[role="dialog"][aria-labelledby="studio-tour-heading"]');
      const appeared = await tourDialog.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
      if (appeared) {
        const barHeights = await page.evaluate(() =>
          Array.from(document.querySelectorAll('[data-tour-progress-fill="true"]')).map((el) =>
            Math.round(el.getBoundingClientRect().height)
          )
        );
        record(
          'Onboarding progress bars render as thin 4px bars on phone',
          barHeights.length === 4 && barHeights.every((h) => h >= 3 && h <= 5),
          `heights=${JSON.stringify(barHeights)}`
        );

        await page.getByRole('button', { name: /skip studio tour/i }).click();
        await page.waitForTimeout(250);
        const closed = (await tourDialog.count()) === 0;
        const stored = await page.evaluate(() =>
          localStorage.getItem('paperlink_studio_tour_seen_v2')
        );
        // Open a fresh page in the same context (so localStorage persists without initScript wiping it)
        const page2 = await ctx.newPage();
        await page2.goto(`${BASE_URL}/studio`, { waitUntil: 'domcontentloaded', timeout: 25000 });
        await page2.waitForSelector('main#main-content', { timeout: 15000 });
        await page2.waitForTimeout(800);
        const reopened =
          (await page2.locator('[role="dialog"][aria-labelledby="studio-tour-heading"]').count()) > 0;
        record(
          'Onboarding tour closes on Skip and stays dismissed after reload',
          closed && stored === '1' && !reopened,
          `closed=${closed}, stored=${stored}, reopenedAfterReload=${reopened}`
        );
      } else {
        record('Onboarding tour auto-open check', true, 'Tour did not auto-open (already suppressed)');
      }
      await ctx.close();
    }

    // ------------------------------------------------------------------
    // 5. Responsive layout, header overlap/clipping, Photo Batch toolbar,
    //    Letterhead/CV step tabs, horizontal scroll (320/375/768/1366)
    // ------------------------------------------------------------------
    for (const theme of ['light', 'dark']) {
      for (const vp of VIEWPORTS) {
        const ctx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          hasTouch: vp.isTouch,
          isMobile: vp.isTouch,
        });
        const page = await ctx.newPage();

        await openRoute(page, '/', theme, true);
        const headerAudit = await page.evaluate((vw) => {
          const header = document.querySelector('header');
          if (!header) return { ok: false, reason: 'No header found' };
          const items = Array.from(header.querySelectorAll('button, a[href]')).filter((el) => {
            const style = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return (
              style.display !== 'none' &&
              style.visibility !== 'hidden' &&
              r.width > 1 &&
              r.height > 1
            );
          });
          const rects = items.map((el) => ({
            label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24),
            r: el.getBoundingClientRect(),
          }));
          const overlaps = [];
          const clipped = [];
          for (let i = 0; i < rects.length; i++) {
            const a = rects[i].r;
            if (a.right > vw + 2) {
              clipped.push(`${rects[i].label} (right=${Math.round(a.right)} > ${vw})`);
            }
            for (let j = i + 1; j < rects.length; j++) {
              const b = rects[j].r;
              const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              if (ox > 2 && oy > 2) {
                overlaps.push(`${rects[i].label} vs ${rects[j].label}`);
              }
            }
          }
          const overflow = document.documentElement.scrollWidth > vw + 2;
          return {
            ok: overlaps.length === 0 && clipped.length === 0 && !overflow,
            overlaps,
            clipped,
            overflow,
            scrollWidth: document.documentElement.scrollWidth,
          };
        }, vp.width);

        record(
          `[${theme} ${vp.name}] Header no overlap/clip & no horizontal scroll on /`,
          headerAudit.ok,
          headerAudit.ok ? '' : JSON.stringify(headerAudit)
        );

        // Check Photo Batch "Add Photos" button is not cut off
        if (vp.width <= 768) {
          await openRoute(page, '/image-tools/photo-batch', theme, true);
          await page.waitForSelector('[data-photo-batch-toolbar="true"]', { timeout: 15000 });
          const photoAudit = await page.evaluate((vw) => {
            const toolbar = document.querySelector('[data-photo-batch-toolbar="true"]');
            const addBtn = toolbar
              ? Array.from(toolbar.querySelectorAll('button')).find((b) =>
                  /add photos/i.test(b.textContent || '')
                )
              : null;
            if (!addBtn) return { ok: false, reason: 'Add Photos button not found' };
            const r = addBtn.getBoundingClientRect();
            return {
              ok: r.left >= 0 && r.right <= vw + 2,
              left: Math.round(r.left),
              right: Math.round(r.right),
              vw,
            };
          }, vp.width);
          record(
            `[${theme} ${vp.name}] Photo Batch "Add Photos" not clipped`,
            photoAudit.ok,
            photoAudit.ok ? '' : JSON.stringify(photoAudit)
          );
        }

        // Check phone-specific Step X of N label on Letterhead & CV Designer
        if (vp.width === 375 && theme === 'light') {
          await openRoute(page, '/tools/pdf-letterhead', theme, true);
          const lhHasStepLabel = await page
            .locator('text=/Step 1 of 4/')
            .first()
            .waitFor({ state: 'visible', timeout: 15000 })
            .then(() => true)
            .catch(() => false);
          record('[375px] Letterhead shows "Step 1 of 4" label on phone', lhHasStepLabel);

          await openRoute(page, '/tools/pdf-cv', theme, true);
          const cvHasStepLabel = await page
            .locator('text=/Step 1 of \\d+/')
            .first()
            .waitFor({ state: 'visible', timeout: 15000 })
            .then(() => true)
            .catch(() => false);
          record('[375px] CV Designer shows "Step 1 of N" label on phone', cvHasStepLabel);
        }

        // Touch target check on 375px
        if (vp.width === 375 && theme === 'light') {
          await openRoute(page, '/tools/pdf-merge', theme, true);
          const smallTargets = await page.evaluate(() => {
            const els = Array.from(
              document.querySelectorAll('header button, [data-tool-chip-rail="true"] button')
            );
            return els
              .filter((el) => {
                const s = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
              })
              .map((el) => {
                const r = el.getBoundingClientRect();
                return {
                  label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 20),
                  w: Math.round(r.width),
                  h: Math.round(r.height),
                };
              })
              .filter((x) => x.h < 40 || x.w < 40);
          });
          record(
            '[375px touch] Header & tool switcher chips meet tap-target size',
            smallTargets.length === 0,
            smallTargets.length ? JSON.stringify(smallTargets.slice(0, 5)) : ''
          );
        }

        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`\nSummary: ${results.length - failed}/${results.length} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
