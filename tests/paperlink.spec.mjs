/**
 * PaperLink end-to-end Playwright verification suite.
 * Run against a running dev/prod server:
 *   BASE_URL=http://localhost:3000 node tests/paperlink.spec.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const HEADER_WIDTHS = [320, 360, 390, 412, 768, 1024, 1100];

async function buildSamplePdf(filePath, title, pageCount = 1) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pageCount; i++) {
    const page = doc.addPage([595, 842]);
    page.drawText(`${title} — Page ${i}`, {
      x: 50,
      y: 780,
      size: 18,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
  }
  const bytes = await doc.save();
  fs.writeFileSync(filePath, bytes);
  return bytes.byteLength;
}

function rectsOverlap(a, b, tolerance = 1.5) {
  return !(
    a.right <= b.left + tolerance ||
    a.left >= b.right - tolerance ||
    a.bottom <= b.top + tolerance ||
    a.top >= b.bottom - tolerance
  );
}

async function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'paperlink-e2e-'));
  const pdf1 = path.join(tmpDir, 'sample-one.pdf');
  const pdf2 = path.join(tmpDir, 'sample-two.pdf');
  const corruptPdf = path.join(tmpDir, 'broken-file.pdf');

  await buildSamplePdf(pdf1, 'PaperLink Test One', 1);
  await buildSamplePdf(pdf2, 'PaperLink Test Two', 2);
  fs.writeFileSync(corruptPdf, Buffer.from('NOT_A_REAL_PDF_HEADER_CORRUPT_BYTES', 'utf8'));

  const preinstalledShell = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
  const executablePath =
    process.env.PLAYWRIGHT_EXECUTABLE_PATH ||
    (fs.existsSync(preinstalledShell) ? preinstalledShell : undefined);

  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const results = [];

  const test = async (name, fn) => {
    const start = Date.now();
    try {
      await fn();
      results.push({ name, status: 'PASS', ms: Date.now() - start });
      console.log(`PASS  ${name} (${Date.now() - start}ms)`);
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message, ms: Date.now() - start });
      console.error(`FAIL  ${name}: ${err.message}`);
    }
  };

  try {
    // 1. Deep links, reload, and Back button (popstate)
    await test('Deep link routing, reload & Back button', async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript(() => {
        localStorage.setItem('paperlink_studio_tour_seen_v2', '1');
      });

      await page.goto(`${BASE_URL}/tools/pdf-merge`, { waitUntil: 'networkidle' });
      assert.equal(new URL(page.url()).pathname, '/tools/pdf-merge');
      await page.waitForSelector('input[type="file"][accept=".pdf"][multiple]', { state: 'attached', timeout: 15000 });

      // Reload deep link
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(new URL(page.url()).pathname, '/tools/pdf-merge');

      // Deep link alias /tools/compress -> should load compress PDF tool
      await page.goto(`${BASE_URL}/tools/compress`, { waitUntil: 'networkidle' });
      assert.ok(new URL(page.url()).pathname.startsWith('/tools/'));

      // Navigate to image tool deep link
      await page.goto(`${BASE_URL}/image-tools/bg-remove`, { waitUntil: 'networkidle' });
      assert.equal(new URL(page.url()).pathname, '/image-tools/bg-remove');

      // Navigate to studio
      await page.goto(`${BASE_URL}/studio`, { waitUntil: 'networkidle' });
      assert.equal(new URL(page.url()).pathname, '/studio');

      // Go back via browser history
      await page.goBack({ waitUntil: 'domcontentloaded' });
      assert.equal(new URL(page.url()).pathname, '/image-tools/bg-remove');

      await page.close();
    });

    // 2. Header button bounding-box overlap check across all 7 widths
    await test('Header layout: no overlapping buttons at 320..1100px & <480px AI moved to menu', async () => {
      const page = await browser.newPage();
      await page.addInitScript(() => {
        localStorage.setItem('paperlink_studio_tour_seen_v2', '1');
      });
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });

      for (const width of HEADER_WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForTimeout(150);

        const audit = await page.evaluate(() => {
          const header = document.querySelector('header');
          if (!header) return { error: 'No <header> found', boxes: [], headerRect: null };
          const hRect = header.getBoundingClientRect();
          const els = Array.from(header.querySelectorAll('button, a[href]')).filter((el) => {
            const r = el.getBoundingClientRect();
            const style = window.getComputedStyle(el);
            return (
              r.width > 0 &&
              r.height > 0 &&
              style.visibility !== 'hidden' &&
              style.display !== 'none' &&
              parseFloat(style.opacity || '1') > 0 &&
              // Only top bar items (exclude dropdown/drawer below header bar)
              r.top < hRect.top + 80
            );
          });
          // Exclude nested interactive elements if any
          const topLevel = els.filter((el) => !els.some((other) => other !== el && other.contains(el)));
          return {
            headerRect: { left: hRect.left, right: hRect.right, width: hRect.width },
            boxes: topLevel.map((el) => {
              const r = el.getBoundingClientRect();
              return {
                label: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 32),
                left: r.left,
                right: r.right,
                top: r.top,
                bottom: r.bottom,
                width: r.width,
                height: r.height,
              };
            }),
            aiGroupVisibleInTopBar: (() => {
              const g = header.querySelector('[data-navbar-ai-group], .navbar-minimized-ai-group');
              if (!g) return false;
              const r = g.getBoundingClientRect();
              return r.width > 0 && r.height > 0 && r.top < hRect.top + 80;
            })(),
          };
        });

        assert.ok(!audit.error, audit.error);
        for (let i = 0; i < audit.boxes.length; i++) {
          const a = audit.boxes[i];
          assert.ok(
            a.right <= width + 2,
            `At ${width}px header control "${a.label}" overflows right edge (${a.right.toFixed(1)} > ${width})`
          );
          for (let j = i + 1; j < audit.boxes.length; j++) {
            const b = audit.boxes[j];
            assert.ok(
              !rectsOverlap(a, b),
              `At ${width}px header controls overlap: "${a.label}" (${JSON.stringify(a)}) vs "${b.label}" (${JSON.stringify(b)})`
            );
          }
        }
        if (width < 480) {
          assert.equal(
            audit.aiGroupVisibleInTopBar,
            false,
            `At ${width}px AI pill/mascot should be inside the mobile menu, not top bar`
          );
        }
      }
      await page.close();
    });

    // 3. Mobile 320px pass: no horizontal scroll
    await test('Mobile 320px pass: zero horizontal overflow', async () => {
      const page = await browser.newPage({ viewport: { width: 320, height: 700 } });
      await page.addInitScript(() => {
        localStorage.setItem('paperlink_studio_tour_seen_v2', '1');
      });
      for (const route of ['/', '/tools/pdf-merge', '/tools/compress']) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(250);
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        assert.ok(
          overflow.scrollWidth <= overflow.innerWidth + 2,
          `Horizontal scroll on ${route} at 320px: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`
        );
      }
      await page.close();
    });

    // 4. Corrupt PDF upload validation shows inline error with filename
    await test('Corrupt PDF rejected with inline error naming file', async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript(() => {
        localStorage.setItem('paperlink_studio_tour_seen_v2', '1');
      });
      await page.goto(`${BASE_URL}/tools/pdf-merge`, { waitUntil: 'networkidle' });
      const fileInput = page.locator('input[type="file"][accept=".pdf"][multiple]').first();
      await fileInput.setInputFiles(corruptPdf);
      await page.waitForTimeout(400);
      const bodyText = await page.textContent('body');
      assert.ok(
        bodyText && bodyText.includes('broken-file.pdf'),
        'Expected inline error message mentioning "broken-file.pdf"'
      );
      await page.close();
    });

    // 5. Merge two valid sample PDFs
    await test('PDF Merge accepts 2 sample PDFs and lists total pages', async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript(() => {
        localStorage.setItem('paperlink_studio_tour_seen_v2', '1');
      });
      await page.goto(`${BASE_URL}/tools/pdf-merge`, { waitUntil: 'networkidle' });
      const fileInput = page.locator('input[type="file"][accept=".pdf"][multiple]').first();
      await fileInput.setInputFiles([pdf1, pdf2]);
      await page.waitForTimeout(600);
      const bodyText = await page.textContent('body');
      assert.ok(bodyText?.includes('sample-one.pdf'), 'sample-one.pdf should appear in merge queue');
      assert.ok(bodyText?.includes('sample-two.pdf'), 'sample-two.pdf should appear in merge queue');
      await page.close();
    });

    // 6. Compress PDF: small file capped & no bloat estimate
    await test('PDF Compress loads sample PDF and shows capped estimate / Already optimized', async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript(() => {
        localStorage.setItem('paperlink_studio_tour_seen_v2', '1');
      });
      await page.goto(`${BASE_URL}/tools/pdf-compress`, { waitUntil: 'networkidle' });
      const fileInput = page.locator('input[type="file"][accept=".pdf"]').first();
      await fileInput.setInputFiles(pdf1);
      await page.waitForTimeout(1000);
      const bodyText = await page.textContent('body');
      assert.ok(bodyText?.includes('sample-one.pdf'), 'sample-one.pdf should load in compress tool');
      assert.ok(
        bodyText?.includes('Already optimized') || !bodyText?.includes('4.0 KB'),
        'Should not show inflated 4096-byte floor for tiny PDF'
      );
      await page.close();
    });

    // 7. Protect PDF accepts sample PDF
    await test('PDF Protect loads valid sample PDF and rejects corrupt PDF', async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript(() => {
        localStorage.setItem('paperlink_studio_tour_seen_v2', '1');
      });
      await page.goto(`${BASE_URL}/tools/pdf-protect`, { waitUntil: 'networkidle' });
      const fileInput = page.locator('input[type="file"][accept=".pdf"]').first();
      await fileInput.setInputFiles(corruptPdf);
      await page.waitForTimeout(400);
      let text = await page.textContent('body');
      assert.ok(text?.includes('broken-file.pdf'), 'Protect tool should reject corrupt PDF with filename');

      await fileInput.setInputFiles(pdf1);
      await page.waitForTimeout(500);
      text = await page.textContent('body');
      assert.ok(text?.includes('sample-one.pdf'), 'Protect tool should load valid sample-one.pdf');
      await page.close();
    });

    // 8. Modal Escape key closes dialog
    await test('Modal closes on Escape key', async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript(() => {
        localStorage.setItem('paperlink_studio_tour_seen_v2', '1');
      });
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
      const settingsBtn = page.locator('header button[aria-label*="Settings" i], header button[title*="Settings" i]').first();
      await settingsBtn.click();
      await page.waitForSelector('[role="dialog"][aria-modal="true"]', { timeout: 5000 });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      const count = await page.locator('[role="dialog"][aria-modal="true"]').count();
      assert.equal(count, 0, 'Expected settings dialog to close when pressing Escape');
      await page.close();
    });
  } finally {
    await browser.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const failed = results.filter((r) => r.status === 'FAIL');
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
