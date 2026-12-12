import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';

/**
 * Draws the exact architectural PaperLink vector mark (matching PaperLinkLogo.tsx geometry)
 * natively on any pdf-lib page at (x, topY) in PDF coordinates (bottom-up).
 */
function drawPaperLinkVectorLogo(
  page: PDFPage,
  x: number,
  topY: number,
  boxSize: number
): void {
  const bottomY = topY - boxSize;
  const s = boxSize / 32; // SVG 32x32 viewBox scale

  // Outer Cobalt Blue badge container matching PaperLinkLogo.tsx
  page.drawRectangle({
    x,
    y: bottomY,
    width: boxSize,
    height: boxSize,
    color: rgb(37 / 255, 99 / 255, 235 / 255),
    borderColor: rgb(96 / 255, 165 / 255, 250 / 255),
    borderWidth: 1.2,
  });

  // Inner darker Cobalt diagonal depth strip
  page.drawRectangle({
    x,
    y: bottomY,
    width: boxSize * 0.45,
    height: boxSize,
    color: rgb(29 / 255, 78 / 255, 216 / 255),
    opacity: 0.45,
  });

  const px = (svgX: number) => x + svgX * s;
  const py = (svgY: number) => topY - svgY * s;

  // Document Silhouette with Dog-Ear Fold
  page.drawSvgPath(
    'M 7.5 5.25 L 18.4 5.25 L 24.5 11.35 L 24.5 25 Q 24.5 27.25 22.25 27.25 L 7.5 27.25 Q 5.25 27.25 5.25 25 L 5.25 7.5 Q 5.25 5.25 7.5 5.25 Z',
    {
      x: px(0),
      y: py(0),
      scale: s,
      color: rgb(1, 1, 1),
    }
  );

  // Dog-Ear Fold Triangle (#93C5FD Sky)
  page.drawSvgPath(
    'M 18.4 5.25 L 18.4 10.6 Q 18.4 11.35 19.15 11.35 L 24.5 11.35 Z',
    {
      x: px(0),
      y: py(0),
      scale: s,
      color: rgb(147 / 255, 197 / 255, 253 / 255),
    }
  );

  // Interlocking Cobalt Link Clasp (#2563EB)
  page.drawSvgPath(
    'M 10.2 12.2 L 14.5 12.2 C 15.6 12.2 16.5 13.1 16.5 14.2 C 16.5 15.3 15.6 16.2 14.5 16.2 L 11.6 16.2',
    {
      x: px(0),
      y: py(0),
      scale: s,
      borderColor: rgb(37 / 255, 99 / 255, 235 / 255),
      borderWidth: 2.1 * s,
    }
  );

  // Document Text Lines
  page.drawLine({
    start: { x: px(10), y: py(19.6) },
    end: { x: px(13.8), y: py(19.6) },
    thickness: 1.9 * s,
    color: rgb(15 / 255, 23 / 255, 42 / 255),
  });
  page.drawLine({
    start: { x: px(10), y: py(22.8) },
    end: { x: px(12.6), y: py(22.8) },
    thickness: 1.8 * s,
    color: rgb(100 / 255, 116 / 255, 139 / 255),
  });

  // Precision QR Finder Node at Bottom-Right
  page.drawRectangle({
    x: px(15.8),
    y: py(24.0),
    width: 6.2 * s,
    height: 6.2 * s,
    color: rgb(15 / 255, 23 / 255, 42 / 255),
  });
  page.drawRectangle({
    x: px(17.5),
    y: py(22.3),
    width: 2.8 * s,
    height: 2.8 * s,
    color: rgb(56 / 255, 189 / 255, 248 / 255),
  });
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if ((current + ' ' + word).length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

const PALETTE = {
  midnight: rgb(11 / 255, 16 / 255, 29 / 255),       // #0b101d PaperLink Obsidian
  plum: rgb(19 / 255, 28 / 255, 50 / 255),           // #131c32 Navy Obsidian Surface
  plumSoft: rgb(244 / 255, 247 / 255, 251 / 255),    // #f4f7fb PaperLink Alabaster Mist
  inkDark: rgb(15 / 255, 23 / 255, 42 / 255),        // #0f172a Oxford Ink
  slateMuted: rgb(71 / 255, 85 / 255, 105 / 255),    // #475569 Cool Slate
  borderLight: rgb(226 / 255, 232 / 255, 240 / 255), // #e2e8f0 Slate Border
  magenta: rgb(37 / 255, 99 / 255, 235 / 255),       // #2563eb Royal Cobalt Primary
  violet: rgb(29 / 255, 78 / 255, 216 / 255),        // #1d4ed8 Deep Cobalt
  sky: rgb(56 / 255, 189 / 255, 248 / 255),          // #38bdf8 Sky Cyan Highlight
  emerald: rgb(16 / 255, 185 / 255, 129 / 255),
  white: rgb(1, 1, 1),
};

interface ChapterPageHeaderOpts {
  page: PDFPage;
  pageNum: number;
  totalPages: number;
  chapterCode: string;
  chapterTitle: string;
  subtitle: string;
  fontBold: PDFFont;
  fontRegular: PDFFont;
  cleanOrigin: string;
}

function drawChapterHeaderAndFooter(opts: ChapterPageHeaderOpts): number {
  const { page, pageNum, totalPages, chapterCode, chapterTitle, subtitle, fontBold, fontRegular, cleanOrigin } = opts;
  const { width: w, height: h } = page.getSize();

  // Top PaperLink Obsidian Header Bar
  page.drawRectangle({
    x: 0,
    y: h - 94,
    width: w,
    height: 94,
    color: PALETTE.midnight,
  });
  // Dual Accent Divider (Royal Cobalt + Sky Cyan)
  page.drawRectangle({
    x: 0,
    y: h - 97,
    width: w * 0.58,
    height: 3,
    color: PALETTE.magenta,
  });
  page.drawRectangle({
    x: w * 0.58,
    y: h - 97,
    width: w * 0.42,
    height: 3,
    color: PALETTE.sky,
  });

  drawPaperLinkVectorLogo(page, 40, h - 22, 34);

  page.drawText(chapterCode, {
    x: 86,
    y: h - 34,
    size: 8.5,
    font: fontBold,
    color: PALETTE.sky,
  });
  page.drawText(chapterTitle, {
    x: 86,
    y: h - 54,
    size: 16,
    font: fontBold,
    color: PALETTE.white,
  });
  page.drawText(subtitle, {
    x: 86,
    y: h - 71,
    size: 9,
    font: fontRegular,
    color: rgb(203 / 255, 213 / 255, 225 / 255),
  });

  // Footer
  page.drawLine({
    start: { x: 40, y: 48 },
    end: { x: w - 40, y: 48 },
    thickness: 0.8,
    color: PALETTE.borderLight,
  });
  page.drawText(`PaperLink Complete Documentation  ·  ${cleanOrigin}/marketing`, {
    x: 40,
    y: 31,
    size: 8.5,
    font: fontRegular,
    color: PALETTE.slateMuted,
  });
  page.drawText(`Page ${pageNum} of ${totalPages}`, {
    x: w - 92,
    y: 31,
    size: 8.5,
    font: fontBold,
    color: PALETTE.inkDark,
  });

  return h - 120; // Starting content Y
}

function drawFeatureBlock(
  page: PDFPage,
  x: number,
  topY: number,
  width: number,
  tag: string,
  title: string,
  body: string,
  fontBold: PDFFont,
  fontRegular: PDFFont,
  maxChars = 88
): number {
  const lines = wrapText(body, maxChars);
  const boxH = 38 + lines.length * 13;
  page.drawRectangle({
    x,
    y: topY - boxH,
    width,
    height: boxH,
    color: PALETTE.plumSoft,
    borderColor: PALETTE.borderLight,
    borderWidth: 1,
  });
  // Left vertical accent stripe
  page.drawRectangle({
    x,
    y: topY - boxH,
    width: 4,
    height: boxH,
    color: PALETTE.violet,
  });
  page.drawText(tag, {
    x: x + 14,
    y: topY - 15,
    size: 8,
    font: fontBold,
    color: PALETTE.magenta,
  });
  page.drawText(title, {
    x: x + 14,
    y: topY - 29,
    size: 11,
    font: fontBold,
    color: PALETTE.inkDark,
  });
  lines.forEach((line, idx) => {
    page.drawText(line, {
      x: x + 14,
      y: topY - 45 - idx * 13,
      size: 9.2,
      font: fontRegular,
      color: PALETTE.slateMuted,
    });
  });
  return topY - boxH - 11;
}

function drawTwoColCards(
  page: PDFPage,
  topY: number,
  marginX: number,
  pageW: number,
  cards: Array<{ badge: string; title: string; body: string }>,
  fontBold: PDFFont,
  fontRegular: PDFFont
): number {
  const gap = 12;
  const colW = (pageW - marginX * 2 - gap) / 2;
  let yLeft = topY;
  let yRight = topY;

  cards.forEach((card, idx) => {
    const isLeft = idx % 2 === 0;
    const x = isLeft ? marginX : marginX + colW + gap;
    const curY = isLeft ? yLeft : yRight;
    const lines = wrapText(card.body, 40);
    const boxH = 40 + lines.length * 12;

    page.drawRectangle({
      x,
      y: curY - boxH,
      width: colW,
      height: boxH,
      color: PALETTE.white,
      borderColor: PALETTE.borderLight,
      borderWidth: 1,
    });
    page.drawText(card.badge, {
      x: x + 12,
      y: curY - 15,
      size: 7.8,
      font: fontBold,
      color: PALETTE.magenta,
    });
    page.drawText(card.title, {
      x: x + 12,
      y: curY - 28,
      size: 10.2,
      font: fontBold,
      color: PALETTE.inkDark,
    });
    lines.forEach((line, lIdx) => {
      page.drawText(line, {
        x: x + 12,
        y: curY - 43 - lIdx * 12,
        size: 8.6,
        font: fontRegular,
        color: PALETTE.slateMuted,
      });
    });

    const nextY = curY - boxH - 10;
    if (isLeft) yLeft = nextY;
    else yRight = nextY;
  });

  return Math.min(yLeft, yRight);
}

export async function generatePaperLinkDocumentationPdf(
  siteOrigin = 'https://paperlink-pdf.vercel.app'
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle('PaperLink — Complete 10-Page Platform Documentation & Tool Manual');
  pdfDoc.setSubject(
    'QR Cover Studio, 3-Step Invoice & 80mm Receipt, 42 PDF/Office/Media Tools, AI Workspace & Chrome Extension'
  );
  pdfDoc.setAuthor('PaperLink · Team Terminators');
  pdfDoc.setCreator('PaperLink Browser Documentation Engine');

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const cleanOrigin = siteOrigin.replace(/\/+$/, '');
  const qrDataUrl = await QRCode.toDataURL(`${cleanOrigin}/marketing`, {
    width: 280,
    margin: 1,
    color: { dark: '#120d21', light: '#ffffff' },
  });
  const qrBytes = Uint8Array.from(atob(qrDataUrl.split(',')[1]), (c) => c.charCodeAt(0));
  const qrImage: PDFImage = await pdfDoc.embedPng(qrBytes);

  const TOTAL_PAGES = 10;
  const A4: [number, number] = [595.28, 841.89];

  // =========================================================================
  // PAGE 1: EXECUTIVE COVER, PAPERLINK LOGO, QR & 10-PAGE TABLE OF CONTENTS
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w, height: h } = p.getSize();

    // Courier-inspired Full Midnight Header Hero
    p.drawRectangle({ x: 0, y: h - 256, width: w, height: 256, color: PALETTE.midnight });
    p.drawRectangle({ x: 0, y: h - 260, width: w * 0.6, height: 4, color: PALETTE.magenta });
    p.drawRectangle({ x: w * 0.6, y: h - 260, width: w * 0.4, height: 4, color: PALETTE.violet });

    // Subtle Purple Glow Strip
    p.drawRectangle({
      x: 40,
      y: h - 235,
      width: w - 80,
      height: 195,
      color: PALETTE.plum,
      opacity: 0.45,
      borderColor: PALETTE.violet,
      borderWidth: 0.8,
    });

    // Exact Vector Logo + Wordmark matching /marketing page
    drawPaperLinkVectorLogo(p, 56, h - 54, 46);
    p.drawText('Paper', {
      x: 114,
      y: h - 81,
      size: 26,
      font: fontBold,
      color: PALETTE.white,
    });
    p.drawText('Link', {
      x: 114 + fontBold.widthOfTextAtSize('Paper', 26),
      y: h - 81,
      size: 26,
      font: fontBold,
      color: PALETTE.sky,
    });
    p.drawText('OFFICIAL PLATFORM DOCUMENTATION  ·  10-PAGE EDITION', {
      x: 114,
      y: h - 98,
      size: 8.5,
      font: fontBold,
      color: PALETTE.magenta,
    });

    p.drawText('One Unified Workspace for Paper,', {
      x: 56,
      y: h - 140,
      size: 22,
      font: fontBold,
      color: PALETTE.white,
    });
    p.drawText('PDF, Billing & Local Media Pipelines.', {
      x: 56,
      y: h - 165,
      size: 22,
      font: fontBold,
      color: PALETTE.sky,
    });

    const heroLines = wrapText(
      'Design QR-linked Google Drive cover sheets, issue A4 invoices paired with monochrome 80mm thermal POS receipts in 3 steps, convert Word/Excel/PowerPoint files, and run 42 browser-private engines with zero file uploads.',
      72
    );
    heroLines.forEach((line, idx) => {
      p.drawText(line, {
        x: 56,
        y: h - 190 - idx * 14,
        size: 9.8,
        font: fontRegular,
        color: rgb(218 / 255, 212 / 255, 240 / 255),
      });
    });

    // Scannable QR Box at Top-Right
    p.drawRectangle({
      x: w - 148,
      y: h - 148,
      width: 92,
      height: 92,
      color: PALETTE.white,
      borderColor: PALETTE.magenta,
      borderWidth: 1.6,
    });
    p.drawImage(qrImage, { x: w - 142, y: h - 142, width: 80, height: 80 });
    p.drawText('SCAN FOR LIVE TOUR', {
      x: w - 147,
      y: h - 162,
      size: 7.5,
      font: fontBold,
      color: PALETTE.sky,
    });

    // 4 Executive KPI Cards
    const kpiY = h - 335;
    const gap = 10;
    const kpiW = (w - 80 - gap * 3) / 4;
    const kpis = [
      { val: '42 Tools', label: 'Browser-Local Suite' },
      { val: '0 KB', label: 'Files Left on Cloud' },
      { val: 'A4 + 80mm', label: 'Dual Invoice & Slip' },
      { val: '10 Pages', label: 'Complete Tech Guide' },
    ];
    kpis.forEach((k, idx) => {
      const kx = 40 + idx * (kpiW + gap);
      p.drawRectangle({
        x: kx,
        y: kpiY,
        width: kpiW,
        height: 54,
        color: PALETTE.plumSoft,
        borderColor: PALETTE.borderLight,
        borderWidth: 1,
      });
      p.drawText(k.val, { x: kx + 10, y: kpiY + 30, size: 13.5, font: fontBold, color: PALETTE.violet });
      p.drawText(k.label, { x: kx + 10, y: kpiY + 13, size: 8.2, font: fontRegular, color: PALETTE.slateMuted });
    });

    // 10-Page Index / Table of Contents
    let tocY = kpiY - 30;
    p.drawText('Documentation Index & Navigation Map (Pages 1 - 10)', {
      x: 40,
      y: tocY,
      size: 13.5,
      font: fontBold,
      color: PALETTE.inkDark,
    });
    tocY -= 16;

    const chapters = [
      ['Page 01', 'Executive Overview, Brand Identity & Platform KPIs', 'Cover & Index'],
      ['Page 02', 'Zero-Upload Architecture, WebAssembly Compute & Drive Auth', 'Security Model'],
      ['Page 03', 'QR Cover Studio, Dynamic Drive Sync & Clean Offline Covers', '/studio'],
      ['Page 04', '3-Step A4 Invoice & 80mm B&W Thermal POS Receipt Builder', '/tools/pdf-invoice'],
      ['Page 05', 'Core PDF Manipulation: Edit, Merge, Compress, Sign & Auto-Scan', '/tools/pdf-edit'],
      ['Page 06', 'Bidirectional Office Converters, Letterheads, CVs & Bulk Certs', '/tools/*'],
      ['Page 07', 'Image AI Cutouts, 300 DPI Passport Studio & 4K Video Studio', '/image-tools/*'],
      ['Page 08', 'PaperLink AI Workspace, OCR Grading & Document Intelligence', '/ai'],
      ['Page 09', 'Chrome Extension (PaperLink Mini), PWA & Routing Pipelines', 'Automation'],
      ['Page 10', 'Complete Route Reference, Team Terminators & Shareable QR Sheet', 'Quick Links'],
    ];

    chapters.forEach(([pg, title, tag], idx) => {
      const rowH = 34;
      p.drawRectangle({
        x: 40,
        y: tocY - rowH,
        width: w - 80,
        height: rowH,
        color: idx % 2 === 0 ? PALETTE.plumSoft : PALETTE.white,
        borderColor: PALETTE.borderLight,
        borderWidth: 0.7,
      });
      p.drawText(pg, { x: 50, y: tocY - 21, size: 9.2, font: fontBold, color: PALETTE.magenta });
      p.drawText(title, { x: 108, y: tocY - 21, size: 9.2, font: fontBold, color: PALETTE.inkDark });
      p.drawText(tag, { x: w - 132, y: tocY - 21, size: 8.5, font: fontRegular, color: PALETTE.violet });
      tocY -= rowH + 4;
    });

    p.drawLine({ start: { x: 40, y: 48 }, end: { x: w - 40, y: 48 }, thickness: 0.8, color: PALETTE.borderLight });
    p.drawText(`PaperLink Complete Documentation  ·  ${cleanOrigin}/marketing`, {
      x: 40,
      y: 31,
      size: 8.5,
      font: fontRegular,
      color: PALETTE.slateMuted,
    });
    p.drawText(`Page 1 of ${TOTAL_PAGES}`, { x: w - 92, y: 31, size: 8.5, font: fontBold, color: PALETTE.inkDark });
  }

  // =========================================================================
  // PAGE 2: ZERO-UPLOAD ARCHITECTURE & BROWSER SECURITY MODEL
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w } = p.getSize();
    let y = drawChapterHeaderAndFooter({
      page: p,
      pageNum: 2,
      totalPages: TOTAL_PAGES,
      chapterCode: 'CHAPTER 01  ·  SYSTEM ARCHITECTURE',
      chapterTitle: 'Browser-Private Execution & Routing Model',
      subtitle: 'How PaperLink processes confidential PDFs, spreadsheets, IDs & 4K video in local memory',
      fontBold,
      fontRegular,
      cleanOrigin,
    });

    // Visual 4-Node Routing Schematic Drawn in Vector
    const boxW = (w - 80 - 30) / 4;
    const stages = [
      ['INPUT', 'Local File Drop', 'PDF, DOCX, MP4'],
      ['ENGINE', 'Client Worker', 'WASM + Canvas 2D'],
      ['HANDOFF', 'Cross-Tool Bus', 'Zero Disk Bounce'],
      ['DELIVERY', 'Final Export', 'A4, 80mm, ZIP, QR'],
    ];
    stages.forEach(([code, head, sub], i) => {
      const bx = 40 + i * (boxW + 10);
      p.drawRectangle({
        x: bx,
        y: y - 76,
        width: boxW,
        height: 76,
        color: i === 1 ? PALETTE.midnight : PALETTE.plumSoft,
        borderColor: i === 1 ? PALETTE.magenta : PALETTE.borderLight,
        borderWidth: i === 1 ? 1.5 : 1,
      });
      p.drawText(code, { x: bx + 10, y: y - 18, size: 7.5, font: fontBold, color: PALETTE.magenta });
      p.drawText(head, {
        x: bx + 10,
        y: y - 36,
        size: 10,
        font: fontBold,
        color: i === 1 ? PALETTE.white : PALETTE.inkDark,
      });
      p.drawText(sub, {
        x: bx + 10,
        y: y - 54,
        size: 8.2,
        font: fontRegular,
        color: i === 1 ? PALETTE.sky : PALETTE.slateMuted,
      });
    });
    y -= 98;

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'PRIVACY GUARANTEE',
      'Zero File Uploads to Third-Party Conversion Servers',
      'Every PDF merge, Word conversion, compression pass, passport ID crop, watermark removal, and invoice render executes directly inside your browser sandbox using pdf-lib, PDF.js, Canvas WebCodecs, and SheetJS. Confidential contracts and national ID photos never touch third-party server disks.',
      fontBold,
      fontRegular
    );

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'ROUTING BUS',
      'One-Click Cross-Tool Memory Handoffs',
      'Outputs do not require manual save-and-reupload cycles. Generate an invoice -> compress the PDF -> sign with a saved rubber stamp -> attach a QR Google Drive cover in one uninterrupted tab session using PaperLink memory handoffs.',
      fontBold,
      fontRegular
    );

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'GOOGLE DRIVE & FIRESTORE',
      'Explicit User-Controlled Cloud Sync',
      'Optional Google OAuth grants least-privilege access purely when you click Sign in with Google to upload QR-linked documents to your own Google Drive folder, or sync Brand Kits, Business Profiles, Saved Customers, and Item Catalogs across devices via Firestore.',
      fontBold,
      fontRegular
    );

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'INSTALLABLE PWA & OFFLINE LAUNCHER',
      'OS File Handling & Auto System Theme Adaptation',
      'Install PaperLink as a standalone desktop or mobile Progressive Web App. Double-clicking PDF or image files opens them directly in the matching workspace tool, while appearance automatically adapts to your OS light or dark preference.',
      fontBold,
      fontRegular
    );
  }

  // =========================================================================
  // PAGE 3: ENGINE 01 — QR COVER STUDIO & GOOGLE DRIVE SYNC
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w } = p.getSize();
    let y = drawChapterHeaderAndFooter({
      page: p,
      pageNum: 3,
      totalPages: TOTAL_PAGES,
      chapterCode: 'CHAPTER 02  ·  /STUDIO WORKSPACE',
      chapterTitle: 'QR Cover Studio & Google Drive Live Sync',
      subtitle: 'Turn printed binders, tenders, and reports into scannable live portals',
      fontBold,
      fontRegular,
      cleanOrigin,
    });

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'CORE CONCEPT',
      'Why Physical Paper Needs a Dynamic Digital Link',
      'Once a binder or project report is printed, static information starts aging immediately. PaperLink creates an executive cover sheet featuring a precision QR node linked to your live Google Drive file or folder, so scanning the page with any phone camera always opens the latest soft copy.',
      fontBold,
      fontRegular
    );

    y = drawTwoColCards(
      p,
      y,
      40,
      w,
      [
        {
          badge: '5-STEP WIZARD',
          title: 'Upload -> Style -> QR -> Layout -> Export',
          body: 'Step smoothly through optional PDF attachment, visual theme selection, branding & QR customization, corner positioning, and print/Drive delivery.',
        },
        {
          badge: 'DUAL MODES',
          title: 'QR-Linked Drive or Clean Offline Cover',
          body: 'Attach a Google Drive URL with custom QR colors and call-to-action captions, or disable the QR toggle to produce crisp Clean Covers offline.',
        },
        {
          badge: 'REUSABLE KITS',
          title: 'Saved Brand Kits & Custom Stamps',
          body: 'Store company logos, primary/accent colors, default typography, paper sizes (A4 / Letter), and official rubber stamps for instant one-click reuse.',
        },
        {
          badge: 'LIVE VERSIONING',
          title: 'Replace Drive PDF Without Reprinting',
          body: 'Update the underlying file inside Google Drive using PaperLink Sync History while keeping the exact same QR code URL printed on distributed copies.',
        },
        {
          badge: 'PRINT POLISH',
          title: 'Auto Page Numbers & Watermarks',
          body: 'Stamp CONFIDENTIAL, DRAFT, or version tags diagonally across attached pages alongside clean bottom-corner pagination.',
        },
        {
          badge: 'RECOVERY',
          title: 'Background Draft Auto-Save',
          body: 'Cover edits are saved continuously in local browser storage so refreshing your tab or switching tools never loses in-progress cover work.',
        },
      ],
      fontBold,
      fontRegular
    );

    drawFeatureBlock(
      p,
      40,
      y - 6,
      w - 80,
      'COVER AI ART',
      'Document-Tailored Cover Illustrations & Summary Extraction',
      'Upload a report PDF and generate tailored minimalist editorial art matched to the document subject plus auto-extracted titles, subtitles, and executive summaries.',
      fontBold,
      fontRegular
    );
  }

  // =========================================================================
  // PAGE 4: ENGINE 02 — 3-STEP INVOICE & 80MM B&W THERMAL RECEIPT BUILDER
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w } = p.getSize();
    let y = drawChapterHeaderAndFooter({
      page: p,
      pageNum: 4,
      totalPages: TOTAL_PAGES,
      chapterCode: 'CHAPTER 03  ·  /TOOLS/PDF-INVOICE',
      chapterTitle: '3-Step A4 Invoice & 80mm B&W Receipt Builder',
      subtitle: 'Built for shops, freelancers, studios, and clinics — zero mock data, instant dual print',
      fontBold,
      fontRegular,
      cleanOrigin,
    });

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'DUAL FORMAT OUTPUT',
      'One Single Entry Generates Both Full A4 PDF and 80mm POS Slip',
      'Instead of filling separate forms for formal A4 billing and thermal counter receipts, PaperLink mirrors every customer detail, line item, discount, tax rule, paid stamp, and total live onto both an A4 PDF invoice and a sharp high-contrast monochrome 80mm thermal slip.',
      fontBold,
      fontRegular
    );

    y = drawTwoColCards(
      p,
      y,
      40,
      w,
      [
        {
          badge: 'STEP 01',
          title: 'Business Identity & Brand Logo',
          body: 'Set business name, address, phone, currency (USD, PKR, EUR, GBP, AED, INR, etc.), invoice number, status, and logo once—auto-remembered for next time.',
        },
        {
          badge: 'STEP 02',
          title: 'Customer Vault & Reusable Item Catalog',
          body: 'Start clean with zero placeholder bloat. Pick saved clients in one click and add catalog products with automatic quantity x unit-price totals.',
        },
        {
          badge: 'STEP 03',
          title: 'Live Dual Preview, Print & Share',
          body: 'Toggle seamlessly between A4 Executive Invoice and 80mm Black & White Thermal Receipt, apply tax/discounts, download PDF, or export PNG slips.',
        },
        {
          badge: 'INSTANT SHARE',
          title: 'WhatsApp & Email PNG Image Cards',
          body: 'Export crisp high-DPI PNG images of either the A4 invoice or 80mm receipt to send straight to clients via WhatsApp, Slack, or email.',
        },
      ],
      fontBold,
      fontRegular
    );

    // 80mm Thermal Print Spec Callout Box
    const specH = 124;
    p.drawRectangle({
      x: 40,
      y: y - specH,
      width: w - 80,
      height: specH,
      color: PALETTE.midnight,
      borderColor: PALETTE.violet,
      borderWidth: 1.2,
    });
    p.drawText('80MM THERMAL RECEIPT PRINT SPECIFICATION', {
      x: 56,
      y: y - 22,
      size: 9.5,
      font: fontBold,
      color: PALETTE.magenta,
    });
    const specs = [
      '• Media Target: @page receipt80mm (76mm safe printable width inside 80mm thermal rolls)',
      '• Contrast Profile: Pure #000000 ink on #ffffff paper for crisp Epson / Star / Xprinter thermal output',
      '• Monospace Totals Alignment: Fixed tabular numerals so item qty, unit rate, tax & balance align cleanly',
      '• Dual Print Isolation: Dedicated #paperlink-print-stage ensures web chrome never prints on thermal paper',
    ];
    specs.forEach((s, i) => {
      p.drawText(s, {
        x: 56,
        y: y - 46 - i * 18,
        size: 9,
        font: fontRegular,
        color: PALETTE.white,
      });
    });
  }

  // =========================================================================
  // PAGE 5: ENGINE 03 — CORE PDF SUITE (EDIT, MERGE, COMPRESS, SIGN, SCAN)
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w } = p.getSize();
    let y = drawChapterHeaderAndFooter({
      page: p,
      pageNum: 5,
      totalPages: TOTAL_PAGES,
      chapterCode: 'CHAPTER 04  ·  /TOOLS PDF ENGINE',
      chapterTitle: 'Core PDF Editing, Compression, Signing & Auto-Scan',
      subtitle: 'Complete vector-grade PDF toolkit running directly inside browser memory',
      fontBold,
      fontRegular,
      cleanOrigin,
    });

    y = drawTwoColCards(
      p,
      y,
      40,
      w,
      [
        {
          badge: '/TOOLS/PDF-EDIT',
          title: 'All-in-One Visual PDF Editor',
          body: 'Place resizeable text annotations, whiteout blocks, shapes, freehand ink, imported signatures, logos, and pictures directly onto multi-page PDFs.',
        },
        {
          badge: '/TOOLS/PDF-COMPRESS',
          title: 'Live Target Size Compression Slider',
          body: 'Preview estimated output MB before shrinking. Re-encode heavy raster images and optimize object streams without breaking text legibility.',
        },
        {
          badge: '/TOOLS/PDF-MERGE',
          title: 'Multi-PDF Sequencer & Combiner',
          body: 'Reorder multiple PDFs via clean drag-and-drop sequence cards, inspect page counts live, and merge into one clean downloadable packet.',
        },
        {
          badge: '/TOOLS/PDF-SPLIT',
          title: 'Custom Range Extract & Page Burst',
          body: 'Extract exact page ranges (e.g., 1-4, 8, 12-15) or split every page into individual numbered PDF files packed neatly in a ZIP archive.',
        },
        {
          badge: '/TOOLS/PDF-SIGN',
          title: 'Signatures & Official Rubber Stamps',
          body: 'Draw, upload, or load your saved User Profile signature alongside circular/rectangular PAID, APPROVED, or CONFIDENTIAL rubber stamps.',
        },
        {
          badge: '/TOOLS/PDF-SCAN-CROP',
          title: 'Phone Auto-Scan, Skew & Shadow Clean',
          body: 'Turn skewed smartphone camera photos of paper sheets into bright, high-contrast flattened scans and clean out unwanted scanner logos.',
        },
        {
          badge: '/TOOLS/PDF-PROTECT',
          title: 'Password Encryption & Unlock',
          body: 'Protect sensitive documents with strong user/owner password permissions or unlock authorized PDFs cleanly.',
        },
        {
          badge: '/TOOLS/PDF-ORGANIZE',
          title: 'Rotate 90 deg, Reorder & Delete Pages',
          body: 'Visual thumbnail sheet manager to fix upside-down scans, reorder binder sheets, and remove blank pages in seconds.',
        },
      ],
      fontBold,
      fontRegular
    );

    drawFeatureBlock(
      p,
      40,
      y - 4,
      w - 80,
      'WATERMARK ENGINE',
      'Add Diagonal Watermarks & Remove Scanner Stamps (/tools/pdf-watermark-add & remove)',
      'Stamp dynamic CONFIDENTIAL / COPY watermarks + running page numbers across whole documents, or selectively erase repetitive overlay marks and watermarks locally.',
      fontBold,
      fontRegular
    );
  }

  // =========================================================================
  // PAGE 6: ENGINE 04 — OFFICE CONVERTERS, LETTERHEADS, CVS & CERTIFICATES
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w } = p.getSize();
    let y = drawChapterHeaderAndFooter({
      page: p,
      pageNum: 6,
      totalPages: TOTAL_PAGES,
      chapterCode: 'CHAPTER 05  ·  OFFICE & STATIONERY',
      chapterTitle: 'Word, Excel, PowerPoint, Letterheads, CVs & Bulk Certs',
      subtitle: 'Bidirectional document conversion and automated business stationery studios',
      fontBold,
      fontRegular,
      cleanOrigin,
    });

    y = drawTwoColCards(
      p,
      y,
      40,
      w,
      [
        {
          badge: 'WORD SUITE',
          title: 'PDF to Word (.docx) & Word to PDF',
          body: 'Convert PDFs into structured editable .docx Word files (with text or crisp layout modes) and turn .docx contracts into paginated print PDFs.',
        },
        {
          badge: 'EXCEL SUITE',
          title: 'Excel to PDF / Image & PDF to Excel',
          body: 'Parse .xlsx and .csv workbooks into clean paginated PDF tables or table PNG cards, and extract structured PDF tables back into spreadsheets.',
        },
        {
          badge: 'POWERPOINT SUITE',
          title: 'PPT to PDF / Image & PDF to PPT',
          body: 'Turn .pptx slide decks into crisp handouts or high-res slide PNG packs, or rebuild editable .pptx presentations from PDF sheets.',
        },
        {
          badge: 'COMPANY LETTERHEAD',
          title: '12+ Business Stationery Templates',
          body: 'Author official memos, offer letters, and agreements using reusable Letterhead Presets synced with your organization address, logo, and stamp.',
        },
        {
          badge: 'CV & RESUME STUDIO',
          title: '20 Structured Resume Templates',
          body: 'Create ATS-ready resumes with instant auto-fill from your User Identity Vault, customizable color palettes, and clean PDF + Word .docx export.',
        },
        {
          badge: 'CERTIFICATES + BULK ZIP',
          title: '20 Award Themes + CSV/Excel Batch',
          body: 'Generate single honor certificates or upload a CSV/XLSX roster to render hundreds of personalized certificate PDFs inside a single ZIP archive.',
        },
      ],
      fontBold,
      fontRegular
    );

    drawFeatureBlock(
      p,
      40,
      y - 6,
      w - 80,
      'RASTER PACKETS',
      'PDF to 3x HD Images (/tools/pdf-to-image) & Images to PDF (/tools/image-to-pdf)',
      'Render PDF pages at up to 3x retina clarity into PNG, JPG, or WebP bundles (with automatic ZIP download), or combine multiple phone scans into uniform A4/Letter PDF booklets.',
      fontBold,
      fontRegular
    );
  }

  // =========================================================================
  // PAGE 7: ENGINE 05 — IMAGE AI, 300 DPI PASSPORT STUDIO & 4K VIDEO SUITE
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w } = p.getSize();
    let y = drawChapterHeaderAndFooter({
      page: p,
      pageNum: 7,
      totalPages: TOTAL_PAGES,
      chapterCode: 'CHAPTER 06  ·  /IMAGE-TOOLS STUDIO',
      chapterTitle: 'AI Photo Cutouts, 300 DPI Passport IDs & Video Suite',
      subtitle: '18 browser-accelerated visual & video engines with zero cloud media uploads',
      fontBold,
      fontRegular,
      cleanOrigin,
    });

    y = drawTwoColCards(
      p,
      y,
      40,
      w,
      [
        {
          badge: 'PASSPORT PHOTO MAKER',
          title: '300 DPI Biometric ID & Suit Overlays',
          body: 'Auto-crop faces to official passport/visa dimensions (US, UK, EU, UAE, Pakistan), swap sky-blue/white backgrounds, add formal outfits, and export 4x6 print grids.',
        },
        {
          badge: 'AI CUTOUTS',
          title: 'Single & Bulk Background Remover',
          body: 'Extract clean foreground subjects from portraits or product photos and batch-process entire folders into transparent PNGs packaged in a ZIP.',
        },
        {
          badge: 'UPSCALE & CLEAN',
          title: '2x / 4x Quality Enhancer & Brush Redact',
          body: 'Sharpen compressed graphics, restore crisp edges for printing, remove photo watermarks, or Gaussian-blur confidential CNIC/credit-card digits.',
        },
        {
          badge: 'BATCH STUDIO',
          title: 'Resize, Crop, Filters & Photo Grids',
          body: 'Convert between PNG, JPG, WebP, BMP, and ICO, tune hex palettes, assemble collage sheets, or apply batch brand watermarks across 50+ photos.',
        },
        {
          badge: 'VIDEO WATERMARK',
          title: 'Stamp Brand Logos on Video + Auto BG Clean',
          body: 'Overlay studio logos on MP4/WebM clips with automatic background removal on the logo artwork, position anchors, opacity sliders & crisp re-encoding.',
        },
        {
          badge: '4K HDR & TRIM',
          title: 'Video HD Enhancer, Trim, Crop & Shrink',
          body: 'Boost clarity and HDR contrast up to 4K resolution, trim clips precisely, reframe to 9:16 Reels or 16:9 widescreen, change speed & shrink file MB.',
        },
      ],
      fontBold,
      fontRegular
    );

    drawFeatureBlock(
      p,
      40,
      y - 6,
      w - 80,
      'COVER LOGO PIPELINE',
      'Instant Transfer to Cover Studio',
      'Every transparent cutout or enhanced logo created in /image-tools includes a 1-click "Use as Cover Logo" button that injects your artwork directly into your Cover Studio branding.',
      fontBold,
      fontRegular
    );
  }

  // =========================================================================
  // PAGE 8: ENGINE 06 — PAPERLINK AI WORKSPACE (/AI) & SMART DOCUMENT TOOLS
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w } = p.getSize();
    let y = drawChapterHeaderAndFooter({
      page: p,
      pageNum: 8,
      totalPages: TOTAL_PAGES,
      chapterCode: 'CHAPTER 07  ·  /AI & DOCUMENT INTELLIGENCE',
      chapterTitle: 'PaperLink AI Workspace & 6 Specialized AI Engines',
      subtitle: 'Dedicated full-screen AI studio plus domain-focused tools for teams, students & pros',
      fontBold,
      fontRegular,
      cleanOrigin,
    });

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'DEDICATED ASSISTANT',
      'Full-Screen PaperLink AI Workspace (/ai) & Top-Bar Companion',
      'Launch the dedicated /ai workspace for deep document analysis, cover copywriting, multi-file synthesis, and interactive guidance, or keep the mini assistant docked cleanly inside the top navigation bar without blocking your document canvas.',
      fontBold,
      fontRegular
    );

    y = drawTwoColCards(
      p,
      y,
      40,
      w,
      [
        {
          badge: '/TOOLS/AI-LINKEDIN',
          title: 'LinkedIn Profile & Resume Analyzer',
          body: 'Score headlines, summaries, keyword density, and ATS readiness against target roles with concrete section-by-section improvements.',
        },
        {
          badge: '/TOOLS/AI-HUMANIZER',
          title: 'Text Humanizer & Originality Check',
          body: 'Refine robotic phrasing into natural human cadence while flagging repetitive patterns prior to academic or editorial submission.',
        },
        {
          badge: '/TOOLS/AI-GRAMMAR',
          title: 'AI Grammar & Tone Editor',
          body: 'Fix punctuation, clarity, and executive register across proposals, cover letters, and company memos in one pass.',
        },
        {
          badge: '/TOOLS/AI-ASSIGNMENTS',
          title: 'Bulk Assignments OCR & Grading',
          body: 'Batch-inspect scanned student submissions via optical recognition, compare against rubrics, and accelerate structured grading feedback.',
        },
        {
          badge: '/TOOLS/AI-SUMMARIZE',
          title: 'Document Summarizer & Copywriter',
          body: 'Distill long multi-page PDF reports into crisp executive bullet summaries or ready-to-paste cover sheet titles and subtitles.',
        },
        {
          badge: '/TOOLS/AI-TRANSLATE',
          title: 'Multi-Language Document Translator',
          body: 'Translate extracted PDF & Office document sections cleanly while preserving logical section structure and key headings.',
        },
      ],
      fontBold,
      fontRegular
    );
  }

  // =========================================================================
  // PAGE 9: CHROME EXTENSION, IDENTITY VAULT & ROUTING AUTOMATION RECIPES
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w } = p.getSize();
    let y = drawChapterHeaderAndFooter({
      page: p,
      pageNum: 9,
      totalPages: TOTAL_PAGES,
      chapterCode: 'CHAPTER 08  ·  ECOSYSTEM & WORKFLOW RECIPES',
      chapterTitle: 'Chrome Extension, Identity Vault & End-to-End Pipelines',
      subtitle: 'Connect tools together to finish multi-step document jobs in under 60 seconds',
      fontBold,
      fontRegular,
      cleanOrigin,
    });

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'CHROME WEB STORE EXTENSION',
      'PaperLink Mini — PDF & Image Tools Inside Any Browser Tab',
      'Install PaperLink Mini directly in Chrome for quick metadata checks, image resizing, file compression, and instant page text extraction without switching away from your active portal or email client.',
      fontBold,
      fontRegular
    );

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'USER IDENTITY VAULT',
      'Save Personal Biodata, Signature & Company Details Once',
      'Your User Identity Vault stores your full name, designation, company name, contact details, address, avatar photo, and drawn/uploaded signature securely—auto-filling Cover Studio, CVs, Letterheads, and Invoices in one tap.',
      fontBold,
      fontRegular
    );

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'RECIPE 01 · CLIENT DELIVERY PACK',
      'Invoice + Compress + Sign + QR Drive Cover Sheet',
      '1) Build A4 Invoice + 80mm Receipt in 3 steps -> 2) Hand off PDF to Compress if bulky -> 3) Stamp official company seal in Sign & Stamp -> 4) Attach inside Cover Studio with Google Drive QR so clients can scan printed copies anytime.',
      fontBold,
      fontRegular
    );

    y = drawFeatureBlock(
      p,
      40,
      y,
      w - 80,
      'RECIPE 02 · ONBOARDING & ID PACKET',
      'Passport ID Photo + Letterhead Offer + Protected CV PDF',
      '1) Generate 300 DPI Passport photo -> 2) Design offer letter on Company Letterhead -> 3) Merge applicant CV and ID sheet via PDF Merge -> 4) Lock packet with a password using Protect PDF before emailing.',
      fontBold,
      fontRegular
    );
  }

  // =========================================================================
  // PAGE 10: COMPLETE URL ROUTE DIRECTORY, CREDITS & SHAREABLE QR SHEET
  // =========================================================================
  {
    const p = pdfDoc.addPage(A4);
    const { width: w } = p.getSize();
    let y = drawChapterHeaderAndFooter({
      page: p,
      pageNum: 10,
      totalPages: TOTAL_PAGES,
      chapterCode: 'CHAPTER 09  ·  QUICK REFERENCE & SHARING KIT',
      chapterTitle: 'Direct Route Map, Credits & Instant Share Sheet',
      subtitle: 'Bookmark or share direct links to every PaperLink workspace and utility',
      fontBold,
      fontRegular,
      cleanOrigin,
    });

    const routeRows = [
      ['/', 'Main Workspace Hub, Live Ratings & 42-Tool Explorer'],
      ['/marketing', 'Courier-Style Product Tour & Shareable Documentation Download'],
      ['/studio', '5-Step QR Cover Studio (Google Drive Sync & Clean Covers)'],
      ['/studio/library', 'Saved Documents, Brand Kits, Custom Stamps & Letterheads'],
      ['/tools/pdf-invoice', '3-Step A4 Invoice & 80mm B&W Thermal Receipt Builder'],
      ['/tools/pdf-edit', 'Unified Visual PDF Editor (Text, Ink, Shapes, Whiteout)'],
      ['/tools/pdf-letterhead', 'Company Letterhead Designer (12+ Stationery Themes)'],
      ['/tools/pdf-cv', 'CV & Resume Studio (20 Templates + PDF/DOCX Export)'],
      ['/tools/pdf-certificate', 'Certificate Studio + CSV/Excel Bulk ZIP Generator'],
      ['/image-tools/passport-photo', '300 DPI Passport ID Photo & Formal Attire Studio'],
      ['/image-tools/bg-remove', 'AI Background Remover & Bulk Folder ZIP Cutouts'],
      ['/image-tools/video-watermark', 'Video Watermark Studio, 4K HDR Enhancer & Trim'],
      ['/ai', 'Dedicated Full-Screen PaperLink AI Assistant Workspace'],
      ['/review', 'Community Rating Distribution & Verified User Reviews'],
    ];

    routeRows.forEach(([route, desc], idx) => {
      const rh = 24;
      p.drawRectangle({
        x: 40,
        y: y - rh,
        width: w - 80,
        height: rh,
        color: idx % 2 === 0 ? PALETTE.plumSoft : PALETTE.white,
        borderColor: PALETTE.borderLight,
        borderWidth: 0.6,
      });
      p.drawText(route, { x: 50, y: y - 15, size: 8.8, font: fontBold, color: PALETTE.violet });
      p.drawText(desc, { x: 192, y: y - 15, size: 8.6, font: fontRegular, color: PALETTE.inkDark });
      y -= rh + 3;
    });

    // Bottom Midnight Share Card with Matching Logo + QR Code + Team Credits
    const cardH = 148;
    const cardTopY = y - 14;
    p.drawRectangle({
      x: 40,
      y: cardTopY - cardH,
      width: w - 80,
      height: cardH,
      color: PALETTE.midnight,
      borderColor: PALETTE.magenta,
      borderWidth: 1.5,
    });

    drawPaperLinkVectorLogo(p, 58, cardTopY - 22, 36);
    p.drawText('PaperLink — Ready to Share Everywhere', {
      x: 104,
      y: cardTopY - 38,
      size: 13.5,
      font: fontBold,
      color: PALETTE.white,
    });
    p.drawText(`Tour URL: ${cleanOrigin}/marketing`, {
      x: 104,
      y: cardTopY - 56,
      size: 9.2,
      font: fontBold,
      color: PALETTE.sky,
    });

    p.drawText('Developed by Team Terminators (Pakistan)', {
      x: 58,
      y: cardTopY - 86,
      size: 9.8,
      font: fontBold,
      color: PALETTE.magenta,
    });
    p.drawText(
      'Team Lead: Atif Ubed  ·  2. Sufyan Ali  ·  3. Muhammad Bilal  ·  4. Muhammad Arham  ·  5. Manahil Shamsi',
      {
        x: 58,
        y: cardTopY - 104,
        size: 8.4,
        font: fontRegular,
        color: rgb(218 / 255, 212 / 255, 240 / 255),
      }
    );
    p.drawText(
      'Share this 10-page PDF on WhatsApp, Slack, LinkedIn, Email, or print with complete confidence.',
      {
        x: 58,
        y: cardTopY - 122,
        size: 8.2,
        font: fontRegular,
        color: rgb(166 / 255, 158 / 255, 196 / 255),
      }
    );

    // QR Code at Right inside Final Card
    p.drawRectangle({
      x: w - 146,
      y: cardTopY - 124,
      width: 90,
      height: 90,
      color: PALETTE.white,
      borderColor: PALETTE.sky,
      borderWidth: 1.4,
    });
    p.drawImage(qrImage, { x: w - 140, y: cardTopY - 118, width: 78, height: 78 });
  }

  return pdfDoc.save();
}
