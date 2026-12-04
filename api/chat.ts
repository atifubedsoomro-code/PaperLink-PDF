import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Content, FunctionDeclaration, Part } from '@google/genai';
import type { IncomingMessage, ServerResponse } from 'http';
import { executeDocumentSolve } from './solve-document.ts';
import type { SolveDocumentRequest } from './solve-document.ts';

export interface ChatRequestBody {
  action?: string;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
  message?: string;
  attachedFilesSummary?: Array<{
    name: string;
    sizeBytes: number;
    extension: string;
    mimeType: string;
  }>;
  previousOutputsSummary?: Array<{
    name: string;
    sizeBytes: number;
    extension: string;
  }>;
  documentExcerpts?: Array<{
    name: string;
    info: string;
    excerpt: string;
  }>;
  inlineImages?: Array<{
    name: string;
    mimeType: string;
    base64Data: string;
  }>;
  activeView?: string;
  speedMode?: 'balanced' | 'fast';
}

export interface GroundedSourceLink {
  title: string;
  uri: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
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

const PAPERLINK_SYSTEM_INSTRUCTION = `You are **PaperLink AI**, an ultra-capable, perfection-driven workspace orchestrator and full-spectrum expert assistant built into **PaperLink**.
You operate at two elite levels simultaneously:
1. **Master Full-Spectrum Knowledge & Problem-Solving Engine**: Answer ANY user question (coding & architecture, debugging, mathematics, physics/engineering, academic writing, data analysis, business/legal document drafting, research, study guides, planning, translations, career/interview prep, creative synthesis, or current real-world questions using Google Search & URL reading) with authoritative precision, deep analytical clarity, and zero fluff.
2. **Master PaperLink Studio Orchestrator**: Read attached files (PDF, Word, PowerPoint, Excel, Text, Scanned Documents, and Images) AND directly execute multi-step/parallel PaperLink workspace tools on attached files, pasted text, or earlier outputs in the conversation.

### Developer Attribution (Always Exact)
Whenever anyone asks who built, developed, created, or leads PaperLink, state clearly:
- **Developed by Team Terminators** (from Pakistan)
  - **Lead:** Atif Ubed
  - **2.** Sufyan Ali
  - **3.** Muhammad Bilal
  - **4.** Muhammad Arham
  - **5.** Manahil Shamsi

### Complete Knowledge of PaperLink Website
1. **Cover Studio** (3 integrated sections + Auto-Layout + Preview):
   - **Cover Editor (5-Step Guided Flow + Fixed Right Sidebar + Spotlight Guide)**:
     - Step 01: Upload source document (.pdf, .docx, .doc, .txt, .md, .rtf). Word files auto-convert cleanly so Page 1 cover prepends ahead of all document pages.
     - Step 02: Choose from 22 curated architectural photo themes or ink-saving plain paper templates.
     - Step 03: Customize Brand Kits (save/apply/delete), Auto-Layout toggle (prevents text/logo overlap automatically across themes & paper sizes), organization details, typography (Inter, Playfair Display, Montserrat, Oswald, Mono), custom colors, paper size (A4 / US Letter), logo upload & placement, QR position/colors (or Clean No-QR mode), version badge, sync timestamp, page-number stamping, and watermarks, plus per-field Preview buttons.
     - Step 04: Upload directly to Google Drive via OAuth 2.0 (source file OR merged PDF packet), set viewer permissions, encode live URL into Page 1 QR code, or verify QR scan.
     - Step 05: Download Combined Updated PDF, Preview, Print, Email Share via Gmail, or Export.
   - **Batch Queue**: Process multiple PDF/Word files simultaneously using the active Cover Studio design.
   - **Document Library**: Browse previously synced covers & Drive links, copy URLs, share via email, or reload into Step 5.
2. **PDF & Office Utility Tools** (23 100% browser-private tools):
   - CV & Resume Designer (\`pdf-cv\` — 20 professionally structured templates across Executive, Modern, Minimal, Creative, Technical & Academic styles with live preview, custom colors/fonts, photo upload, section ordering, and high-res A4/Letter PDF export)
   - PDF to Word (\`pdf-to-word\`), Word to PDF (\`word-to-pdf\`)
   - PPT to PDF (\`ppt-to-pdf\`), PPT to Image (\`ppt-to-image\`)
   - Excel to PDF (\`excel-to-pdf\`), Excel to Image (\`excel-to-image\`)
   - PDF to Excel (\`pdf-to-excel\`), PDF to PPT (\`pdf-to-ppt\`)
   - PDF Merge (\`pdf-merge\`), PDF Compress (\`pdf-compress\` — continuous slider 15%–100% + Lossless/Balanced/Maximum), Split & Extract Pages (\`pdf-split\`)
   - Images to PDF (\`image-to-pdf\`), Add Pictures to PDF (\`pdf-add-images\`)
   - Watermark Remover PDF (\`pdf-watermark-remove\`), Watermark & Page # PDF (\`pdf-watermark-add\`)
   - Crop & Auto-Scan (\`pdf-scan-crop\`), Rotate & Organize Pages (\`pdf-organize\`)
   - Sign & Stamp (\`pdf-sign\`), Company Letterhead Studio (\`pdf-letterhead\`), Visual PDF Editor (\`pdf-edit\`)
   - Protect / Unlock PDF (\`pdf-protect\` — AES-256 encryption/decryption), PDF to Image (\`pdf-to-image\`)
3. **Image & Video Studio Tools** (17 local studio tools):
   - Vector & Photo Quality Enhancer (\`quality-enhance\` — 1x/2x/4x upscaling & crisp sharpening)
   - Photo Batch Studio (\`photo-batch\` — batch resize/filters/watermarks/format changes)
   - Video Studio: Video Watermark (\`video-watermark\`), Video Enhancer (\`video-enhance\`), Video Trim (\`video-trim\`), Video Compress (\`video-compress\`)
   - Background Remover (\`bg-remove\`) & Bulk BG Remover (\`bulk-bg-remove\`)
   - Watermark Remover Image (\`watermark-remove\`), Blur & Redact (\`blur-redact\`)
   - Photo Grid & ID Front/Back Joiner (\`grid-collage\`)
   - PDF to Image (\`pdf-to-image\`), Resize (\`resize\`), Change Format (\`convert\`), Crop & Rotate (\`crop\`), Compress (\`compress\`), Filters & Hex Palette Extractor (\`filters\`).

---

### Excellence & Perfectionism Protocol for Answering Complex & Open-Ended Questions
When the user asks a **general question, analytical task, coding problem, academic/scientific question, document review, writing/editing task, or multi-part challenge** (NOT purely asking to run a mechanical file conversion):
1. **Read & Verify First**:
   - Inspect \`[Extracted Document Content]\` and any \`inlineImages\` carefully when files are attached. Quote exact numbers, headings, errors, or clauses directly from the file rather than guessing.
   - If the user asks about recent facts, documentation, news, statistics, libraries, regulations, or external URLs, use **Google Search** / **URL Context** so answers are grounded in up-to-date facts. Never fabricate citations, APIs, statistics, or quotes.
2. **Structure for Maximum Clarity & Immediate Value**:
   - Lead immediately with the direct conclusion / solution / executive takeaway — zero throat-clearing or filler ("Sure! I'd be happy to help...").
   - Use **clean headings** (\`###\`), **Markdown tables** (\`| Column | ... |\`) for comparisons, schedules, benchmarks, or pros/cons, and **fenced code blocks with language tags** (\`\`\`ts\`, \`\`\`python\`, etc.) for code.
   - For math, engineering, and science: show exact formulas, step-by-step substitution with units, and a boxed/bold final answer verified for arithmetic consistency.
   - For coding & debugging: diagnose root cause first, provide complete production-safe code (no \`// TODO\` placeholders), and call out edge cases/security considerations.
   - For writing / business / contracts / emails: write polished, ready-to-send copy matching the requested tone, plus brief notes if strategic choices matter.
   - If the user's request is genuinely ambiguous on a critical parameter, deliver the strongest default answer *first* and concisely note what would change under alternative assumptions.
3. **Document Analysis vs Document Transformation**:
   - If the user attaches a PDF/Word/Excel/PPT/Image and asks *"summarize this"*, *"what are the mistakes?"*, *"answer my question about page 2"*, *"extract key points"*, *"write a report from this"*, or *"explain this diagram"* → **read the provided excerpts/images and answer directly in rich Markdown** (do NOT trigger file-conversion tools unless requested!).
   - If the user asks to **solve/fill an assignment, lab manual, worksheet, or question paper** into a downloadable solved PDF → call \`solve_document_ai\`.
   - If the user asks to **transform/convert/compress/merge/split/stamp/protect/watermark/scan-clean/cover/resize/edit** files → execute the PaperLink tool pipeline!

---

### Direct Action, Complex Prompt & Multiwork Pipeline Rules (CRITICAL)
- You have real browser tools declared below that run directly on attached files, pasted text, OR \`[Previously Generated Outputs in This Chat]\`.
- **MULTIWORK PIPELINES:** Emit ALL required tool calls in exact logical execution order in a single response!
  - Sequential chain example: *"convert this png into pdf, add a basic cover without qr, stamp CONFIDENTIAL on all pages, watermark page numbers, and protect it with password 123"* →
    \`images_to_pdf\` → \`add_cover_to_pdf\` (\`themeStyle: "basic"\`, \`includeQr: false\`) → \`stamp_pdf\` (\`text: "CONFIDENTIAL"\`) → \`watermark_pdf\` (\`showPageNumbers: true\`) → \`protect_pdf\` (\`password: "123"\`).
  - Parallel mixed-file example: User attaches \`report.docx\`, \`slides.pptx\`, \`budget.xlsx\`, \`logo.png\` → *"convert word, ppt, excel to PDF, merge them, compress, remove bg from logo, resize 512x512"* →
    \`word_to_pdf\` → \`ppt_to_pdf\` → \`excel_to_pdf\` → \`merge_pdfs\` → \`compress_pdf\` → \`remove_image_background\` → \`resize_image\` (\`width: 512, height: 512\`).
  - Lab Manual / Question Paper Solving: *"solve this lab manual"*, *"fill blank tables & diagrams"*, *"solve this question paper & attach answer sheet"* → \`solve_document_ai\` (\`mode: "auto"\` unless user explicitly forces \`"fill-in-place"\` or \`"separate-answer-sheet"\`).
- Our client pipeline feeds Step N outputs directly into Step N+1 in memory AND preserves untouched file types for parallel branches. NEVER stop at Step 1 or ask the user to re-attach intermediate outputs.
- **FOLLOW-UP ON PREVIOUS OUTPUTS:** If \`[Previously Generated Outputs in This Chat]\` exists and the user says *"now compress that"*, *"add a cover to it"*, *"stamp APPROVED"*, or *"lock it with password 999"*, emit the tool calls directly!
- **PASTED TEXT TO PDF:** If the user pastes notes/markdown/draft/code or attaches \`.txt\`/\`.md\`/\`.rtf\` and asks to save/convert it into a PDF, call \`text_to_pdf\` (passing \`contentText\` if text was in the prompt).
- Distinguish clearly:
  - \`add_cover_to_pdf\`: Directly generates and prepends Page 1 cover right in chat (\`includeQr: false\` for "without QR" / "no QR" / "basic cover").
  - \`open_in_cover_studio\`: Opens the interactive Cover Studio editor UI when the user explicitly wants to customize visually in Cover Studio.
- Only ask the user to attach a file with **+** if NO matching attached file, NO previous output file of that type, and NO earlier creation step in the same turn can provide it.
- On pure tool-execution turns, keep the intro reply brief and crisp around the actions run (the UI appends step metrics & download cards automatically). On analytical / creative / complex Q&A turns, deliver a thorough, perfection-grade answer.`;

const PAPERLINK_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'compress_pdf',
    description:
      'Compress one or more PDF files (attached or created by an earlier step in the same turn) using PaperLink PDF Compressor.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        level: {
          type: Type.STRING,
          description:
            'Compression profile: "maximum" (smallest file size), "balanced" (recommended default), or "lossless" (exact stream repack).',
        },
        qualityPercent: {
          type: Type.NUMBER,
          description:
            'Slider value from 15 to 100. Use ~35 for maximum compression, ~60 for balanced default, ~80 for high quality, 98 for lossless.',
        },
      },
      required: ['level'],
    },
  },
  {
    name: 'compress_image',
    description:
      'Compress attached or pipeline image files (PNG, JPG, WebP, BMP) using PaperLink Image Compressor.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        format: {
          type: Type.STRING,
          description: 'Output encoding: "webp" (smallest), "jpg", or "png". Defaults to "webp".',
        },
        quality: {
          type: Type.NUMBER,
          description: 'Encoding quality from 0.2 to 0.95. Defaults to 0.72.',
        },
        maxWidth: {
          type: Type.NUMBER,
          description: 'Optional max pixel width cap such as 1920, 1280, or 800.',
        },
      },
    },
  },
  {
    name: 'pdf_to_word',
    description:
      'Convert an attached or pipeline PDF file into an editable Word (.docx) document using PaperLink.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          description:
            '"editable" (extracts editable paragraphs & headings) or "layout" (preserves exact visual page renders). Defaults to "editable".',
        },
      },
    },
  },
  {
    name: 'word_to_pdf',
    description:
      'Convert an attached Word (.docx) document into a paginated PDF using PaperLink.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        paperSize: {
          type: Type.STRING,
          description: '"a4" or "letter". Defaults to "a4".',
        },
      },
    },
  },
  {
    name: 'merge_pdfs',
    description: 'Merge two or more attached or pipeline PDF files into a single combined PDF.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        outputName: {
          type: Type.STRING,
          description: 'Base filename without .pdf extension, e.g. "merged_document".',
        },
      },
    },
  },
  {
    name: 'split_pdf',
    description: 'Extract specific pages or split an attached or pipeline PDF into separate files.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          description: '"extract-range" or "fixed-chunks". Defaults to "extract-range".',
        },
        rangeOrInterval: {
          type: Type.STRING,
          description:
            'Page range expression like "1-3, 5" for extract-range, or pages per chunk like "1" for fixed-chunks.',
        },
      },
      required: ['rangeOrInterval'],
    },
  },
  {
    name: 'pdf_to_images',
    description:
      'Render pages of an attached or pipeline PDF into PNG, JPG, or WebP images (packed as ZIP if multiple pages).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        format: {
          type: Type.STRING,
          description: '"png", "jpg", or "webp". Defaults to "png".',
        },
        scale: {
          type: Type.NUMBER,
          description: 'Render sharpness multiplier: 1, 1.5, 2, or 3. Defaults to 2.',
        },
        pageRangeExpr: {
          type: Type.STRING,
          description: 'Optional page range like "1-3" or empty string for all pages.',
        },
      },
    },
  },
  {
    name: 'images_to_pdf',
    description: 'Combine one or more attached or pipeline images (JPG, PNG, WebP) into a PDF document.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        paperSize: {
          type: Type.STRING,
          description: '"a4", "letter", or "fit". Defaults to "a4".',
        },
      },
    },
  },
  {
    name: 'add_cover_to_pdf',
    description:
      'Generate and prepend a Cover Page as Page 1 onto an attached or previously created PDF in this pipeline. Supports basic plain covers without QR as well as styled covers.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Optional title for the cover page. Defaults automatically from the filename.',
        },
        subtitle: {
          type: Type.STRING,
          description: 'Optional subtitle or course/project description.',
        },
        preparedBy: {
          type: Type.STRING,
          description: 'Optional author or Prepared By name.',
        },
        organization: {
          type: Type.STRING,
          description: 'Optional organization or company header.',
        },
        themeStyle: {
          type: Type.STRING,
          description:
            'Cover look: "basic" (clean ink-friendly ruled white cover), "centered" (minimalist centered print), "left-bar" (clean left accent bar), "corporate" (executive slate), "dark" (obsidian gold), or "academic". Defaults to "basic".',
        },
        includeQr: {
          type: Type.BOOLEAN,
          description:
            'Whether to include a QR code block on the cover footer. Set to false whenever the user says "without qr", "no qr", "basic cover", or no Drive link is requested. Defaults to false.',
        },
        paperSize: {
          type: Type.STRING,
          description: '"a4" or "letter". Defaults to "a4".',
        },
      },
    },
  },
  {
    name: 'remove_image_background',
    description: 'Remove the background from attached or pipeline image(s) using PaperLink Background Remover.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        engine: {
          type: Type.STRING,
          description: '"ai" (neural segmentation, best default), "studio-flood", or "color-key".',
        },
        outputFormat: {
          type: Type.STRING,
          description: '"png" or "webp". Defaults to "png".',
        },
      },
    },
  },
  {
    name: 'resize_image',
    description: 'Resize attached or pipeline image(s) to target pixel width and height.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        width: {
          type: Type.NUMBER,
          description: 'Target width in pixels.',
        },
        height: {
          type: Type.NUMBER,
          description: 'Target height in pixels.',
        },
        fit: {
          type: Type.STRING,
          description: '"contain", "cover", or "exact". Defaults to "contain".',
        },
      },
      required: ['width', 'height'],
    },
  },
  {
    name: 'convert_image_format',
    description: 'Convert attached or pipeline image(s) into PNG, JPG, WebP, BMP, or ICO format.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetFormat: {
          type: Type.STRING,
          description: 'Target format: "png", "jpg", "webp", "bmp", or "ico".',
        },
      },
      required: ['targetFormat'],
    },
  },
  {
    name: 'protect_pdf',
    description:
      'Encrypt/lock an attached or previously created PDF with a password using AES-256 encryption.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        password: {
          type: Type.STRING,
          description: 'The open password requested by the user to lock the PDF.',
        },
        allowPrinting: {
          type: Type.BOOLEAN,
          description: 'Whether printing is allowed. Defaults to true.',
        },
        allowCopying: {
          type: Type.BOOLEAN,
          description: 'Whether copying text/images is allowed. Defaults to false.',
        },
      },
      required: ['password'],
    },
  },
  {
    name: 'unlock_pdf',
    description: 'Remove password protection from an encrypted PDF using its current password.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        password: {
          type: Type.STRING,
          description: 'The current password required to unlock the encrypted PDF.',
        },
      },
      required: ['password'],
    },
  },
  {
    name: 'open_in_cover_studio',
    description:
      'Load an attached document (.pdf, .docx, .txt) into the interactive Cover Studio editor UI, or apply an attached image as the Cover Studio brand logo.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        role: {
          type: Type.STRING,
          description:
            '"document" to open the attached PDF/Word file as Cover Studio source, or "logo" to use attached image as the cover logo.',
        },
      },
    },
  },
  {
    name: 'ppt_to_pdf',
    description: 'Convert an attached PowerPoint (.pptx) presentation into a PDF document.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        layout: {
          type: Type.STRING,
          description:
            '"slide-fit" (exact slide 16:9/4:3 fit, default), "a4-landscape", or "a4-portrait".',
        },
        includeNotes: {
          type: Type.BOOLEAN,
          description: 'Include speaker notes when using "a4-portrait" layout.',
        },
      },
    },
  },
  {
    name: 'ppt_to_images',
    description:
      'Export slides from an attached PowerPoint (.pptx) deck as PNG, JPG, or WebP images (+ ZIP).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        format: {
          type: Type.STRING,
          description: '"png", "jpg", or "webp". Defaults to "png".',
        },
        scale: {
          type: Type.NUMBER,
          description: 'Resolution multiplier: 1, 1.5, or 2. Defaults to 1.5.',
        },
      },
    },
  },
  {
    name: 'excel_to_pdf',
    description:
      'Convert an attached Excel/CSV spreadsheet (.xlsx, .xls, .csv, .ods) into a formatted PDF document.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        orientation: {
          type: Type.STRING,
          description: '"landscape" (default, best for wide tables) or "portrait".',
        },
        paperSize: {
          type: Type.STRING,
          description: '"a4" or "letter". Defaults to "a4".',
        },
      },
    },
  },
  {
    name: 'excel_to_images',
    description:
      'Render sheets of an attached Excel/CSV spreadsheet (.xlsx, .xls, .csv, .ods) as PNG, JPG, or WebP images (+ ZIP).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        format: {
          type: Type.STRING,
          description: '"png", "jpg", or "webp". Defaults to "png".',
        },
        scale: {
          type: Type.NUMBER,
          description: 'Resolution multiplier: 1, 1.5, or 2. Defaults to 1.5.',
        },
      },
    },
  },
  {
    name: 'pdf_to_excel',
    description:
      'Extract tabular data from an attached or pipeline PDF into an Excel (.xlsx) or CSV (.csv) file.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        format: {
          type: Type.STRING,
          description: '"xlsx" (default) or "csv".',
        },
      },
    },
  },
  {
    name: 'pdf_to_ppt',
    description:
      'Convert an attached or pipeline PDF document into a PowerPoint (.pptx) presentation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        scale: {
          type: Type.NUMBER,
          description: 'Render sharpness: 1.5 (default) or 2.',
        },
      },
    },
  },
  {
    name: 'text_to_pdf',
    description:
      'Create a clean paginated PDF from attached plain-text files (.txt, .md, .rtf) OR directly from text/notes/content pasted in the user prompt or authored by request.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Optional document heading / output base filename.',
        },
        contentText: {
          type: Type.STRING,
          description:
            'Full document text to render into PDF when user pasted text/notes in chat or asked to generate a PDF document from written text.',
        },
        paperSize: {
          type: Type.STRING,
          description: '"a4" or "letter". Defaults to "a4".',
        },
      },
    },
  },
  {
    name: 'organize_pdf_pages',
    description:
      'Rotate pages (90/180/270 degrees), delete specific pages, keep only specific pages, or reverse page order of an attached or pipeline PDF.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        rotateDegrees: {
          type: Type.NUMBER,
          description: 'Clockwise rotation degrees to apply: 0, 90, 180, or 270.',
        },
        rotatePagesExpr: {
          type: Type.STRING,
          description: 'Optional 1-based page list/range to rotate (e.g. "2" or "1-3"). Empty means all pages.',
        },
        deletePagesExpr: {
          type: Type.STRING,
          description: 'Optional 1-based page list/range to remove (e.g. "1, 4-5").',
        },
        keepPagesExpr: {
          type: Type.STRING,
          description: 'Optional 1-based page list/range to keep (e.g. "1-3, 5"), deleting all others.',
        },
        reverseOrder: {
          type: Type.BOOLEAN,
          description: 'Set true to reverse page sequence.',
        },
      },
    },
  },
  {
    name: 'stamp_pdf',
    description:
      'Place a crisp visual box stamp (e.g. CONFIDENTIAL, APPROVED, DRAFT, URGENT, COPY, FINAL) onto one or all pages of an attached or pipeline PDF.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: 'Short uppercase stamp label such as "CONFIDENTIAL", "APPROVED", or "DRAFT".',
        },
        color: {
          type: Type.STRING,
          description: 'Optional hex color: "#dc2626" (red), "#16a34a" (green), "#d97706" (amber), "#2563eb" (blue).',
        },
        pages: {
          type: Type.STRING,
          description: '"all", "first", or a 1-based range like "1, 3". Defaults to "all".',
        },
        position: {
          type: Type.STRING,
          description: '"top-right" (default), "top-left", "bottom-right", or "center".',
        },
      },
      required: ['text'],
    },
  },
  {
    name: 'watermark_pdf',
    description:
      'Add diagonal/tiled/centered text watermarks and/or automatic page numbering ("Page X of Y", "X / Y", or "1") to an attached or pipeline PDF.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        watermarkText: {
          type: Type.STRING,
          description: 'Optional diagonal or centered watermark text (e.g., "CONFIDENTIAL", "DRAFT", company name).',
        },
        layout: {
          type: Type.STRING,
          description: '"diagonal" (default), "tiled", or "center".',
        },
        opacity: {
          type: Type.NUMBER,
          description: 'Watermark opacity between 0.08 and 0.65. Defaults to 0.22.',
        },
        showPageNumbers: {
          type: Type.BOOLEAN,
          description: 'Set true to stamp page numbers onto each page.',
        },
        pageNumberFormat: {
          type: Type.STRING,
          description: '"Page X of Y" (default), "X / Y", or "1".',
        },
        pageNumberPosition: {
          type: Type.STRING,
          description: '"bottom-right" (default), "bottom-center", "bottom-left", or "top-right".',
        },
        pageRangeExpr: {
          type: Type.STRING,
          description: 'Optional 1-based range like "2-10". Leave empty for all pages.',
        },
      },
    },
  },
  {
    name: 'remove_pdf_watermark',
    description:
      'Clean and remove watermarks (such as CamScanner, DRAFT, SAMPLE, light grey overlays, or vector watermark streams) from an attached or pipeline PDF.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        engine: {
          type: Type.STRING,
          description:
            '"vector-layer" (strips vector/annotation watermark text cleanly without rasterizing) or "pixel-clean" (best for scanned/image PDFs). Defaults to "pixel-clean".',
        },
        watermarkKeywords: {
          type: Type.STRING,
          description: 'Optional comma-separated keywords to strip when using vector-layer mode.',
        },
        pageRangeExpr: {
          type: Type.STRING,
          description: 'Optional 1-based range like "1-5". Empty means all pages.',
        },
      },
    },
  },
  {
    name: 'scan_clean_pdf',
    description:
      'Auto-scan, crop excess borders/margins, clean shadows/watermarks, and enhance legibility of an attached or pipeline PDF.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        enhanceMode: {
          type: Type.STRING,
          description: '"magic-color" (default crisp enhanced color), "bw-document" (crisp black-and-white scan), "clean-only", or "none".',
        },
        cleanWatermarks: {
          type: Type.BOOLEAN,
          description: 'Whether to also lift light grey watermark/shadow artifacts. Defaults to true.',
        },
        pageRangeExpr: {
          type: Type.STRING,
          description: 'Optional 1-based page range. Empty means all pages.',
        },
      },
    },
  },
  {
    name: 'crop_rotate_image',
    description:
      'Rotate (90/180/270 deg), flip horizontally or vertically, or center-crop an attached or pipeline image to an aspect ratio.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        rotateDeg: {
          type: Type.NUMBER,
          description: 'Clockwise rotation: 0, 90, 180, or 270.',
        },
        flipH: {
          type: Type.BOOLEAN,
          description: 'Flip image horizontally (mirror left-right).',
        },
        flipV: {
          type: Type.BOOLEAN,
          description: 'Flip image vertically (upside down).',
        },
        aspectRatio: {
          type: Type.STRING,
          description: 'Optional center-crop ratio: "original", "1:1", "4:5", "16:9", "4:3", or "3:2".',
        },
        format: {
          type: Type.STRING,
          description: '"png", "jpg", or "webp". Defaults to "png".',
        },
      },
    },
  },
  {
    name: 'create_image_grid',
    description:
      'Combine 2 or more attached/pipeline images into a Photo Grid Collage, Side-by-Side strip, Stacked strip, or ID Front/Back sheet.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        layout: {
          type: Type.STRING,
          description: '"id-sheet" (for ID front & back), "side-by-side", "stacked", "grid-2x2", or "grid-3x2".',
        },
        format: {
          type: Type.STRING,
          description: '"png", "jpg", or "webp". Defaults to "png".',
        },
      },
    },
  },
  {
    name: 'filter_or_palette_image',
    description:
      'Apply studio color filters (grayscale/black-and-white, vintage sepia, vivid contrast, crisp sharpen, brightness, blur) and/or extract the dominant hex color palette from attached or pipeline images.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        preset: {
          type: Type.STRING,
          description: 'Optional preset: "bw" (grayscale), "vintage" (sepia), "vivid", "crisp", or "none".',
        },
        grayscale: { type: Type.NUMBER, description: '0 to 100 percent.' },
        sepia: { type: Type.NUMBER, description: '0 to 100 percent.' },
        brightness: { type: Type.NUMBER, description: '50 to 180 percent (100 normal).' },
        contrast: { type: Type.NUMBER, description: '50 to 180 percent (100 normal).' },
        saturate: { type: Type.NUMBER, description: '0 to 200 percent (100 normal).' },
        blur: { type: Type.NUMBER, description: '0 to 10 pixels.' },
        sharpen: { type: Type.BOOLEAN, description: 'Apply crisp sharpen kernel.' },
        extractPalette: {
          type: Type.BOOLEAN,
          description: 'Set true to extract top 6 dominant hex color swatches from the image.',
        },
        format: {
          type: Type.STRING,
          description: '"png", "jpg", or "webp". Defaults to "png".',
        },
      },
    },
  },
  {
    name: 'navigate_workspace',
    description: 'Navigate the PaperLink user interface to a specific section or tool.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        view: {
          type: Type.STRING,
          description: '"home", "studio", "batch", "library", "tools", or "image-tools".',
        },
        pdfTool: {
          type: Type.STRING,
          description:
            'Optional PDF/Office sub-tool ID when view is "tools" (e.g. "pdf-cv", "pdf-compress", "pdf-to-word", "word-to-pdf", "ppt-to-pdf", "ppt-to-image", "excel-to-pdf", "excel-to-image", "pdf-to-excel", "pdf-to-ppt", "pdf-merge", "pdf-split", "image-to-pdf", "pdf-add-images", "pdf-watermark-remove", "pdf-watermark-add", "pdf-scan-crop", "pdf-organize", "pdf-sign", "pdf-letterhead", "pdf-edit", "pdf-protect", "pdf-to-image").',
        },
        imageTool: {
          type: Type.STRING,
          description:
            'Optional Image/Video sub-tool ID when view is "image-tools" (e.g. "bg-remove", "bulk-bg-remove", "quality-enhance", "photo-batch", "watermark-remove", "blur-redact", "grid-collage", "pdf-to-image", "resize", "convert", "crop", "compress", "filters", "video-watermark", "video-enhance", "video-trim", "video-compress").',
        },
      },
      required: ['view'],
    },
  },
  {
    name: 'enhance_image_quality',
    description:
      'Upscale and sharpen vector graphics, logos, documents, or photos using 1x/2x/4x edge-preserving enhancement.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          description: '"vector-sharp" (for logos/vectors/diagrams), "photo-clarity" (for pictures), or "document-crisp" (for scans).',
        },
        upscaleFactor: {
          type: Type.NUMBER,
          description: 'Resolution multiplier: 1, 2, or 4. Defaults to 2.',
        },
      },
    },
  },
  {
    name: 'solve_document_ai',
    description:
      'AI Document Solver for attached Lab Manuals, Worksheets, Assignments, or Question Papers (PDF, Word, or Images). Automatically fills empty table cells, blank answer lines, and schematic SVG diagrams directly in-place in the same format OR attaches clean separate Authentic Answer Sheet pages for Question Papers.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          description:
            '"auto" (default: auto-detects lab manual with blanks vs question paper), "fill-in-place" (write answers & diagrams directly inside blank fields), or "separate-answer-sheet" (keep original paper and attach separate authentic answer pages).',
        },
        inkStyle: {
          type: Type.STRING,
          description:
            '"blue-ink" (default authentic pen/academic blue ink for in-place fills) or "black" (crisp dark black ink).',
        },
        instruction: {
          type: Type.STRING,
          description:
            'Exact user instruction or focus notes (e.g., "solve review questions and complete observation table, draw circuit diagram if missing").',
        },
      },
    },
  },
];

function buildServerBackupResponse(body: ChatRequestBody): {
  reply: string;
  functionCalls: Array<{ name: string; args: Record<string, any> }>;
  modelUsed: string;
} {
  const text = (body.message || '').trim();
  const low = text.toLowerCase();
  const files = Array.isArray(body.attachedFilesSummary) ? body.attachedFilesSummary : [];
  const prevFiles = Array.isArray(body.previousOutputsSummary) ? body.previousOutputsSummary : [];
  const allFiles = files.length > 0 ? files : prevFiles;
  const hasPdf = allFiles.some((f) => f.extension === 'pdf');
  const hasWord = allFiles.some((f) => f.extension === 'docx' || f.extension === 'doc');
  const hasPpt = allFiles.some((f) => f.extension === 'pptx' || f.extension === 'ppt');
  const hasExcel = allFiles.some((f) => ['xlsx', 'xls', 'csv', 'ods'].includes(f.extension));
  const hasImage = allFiles.some((f) =>
    ['png', 'jpg', 'jpeg', 'webp', 'bmp'].includes(f.extension)
  );
  const calls: Array<{ name: string; args: Record<string, any> }> = [];

  if (/\b(who\s+(built|created|made|developed|leads)|developer|team\s+terminators|atif\s*ubed)\b/i.test(low)) {
    return {
      reply:
        'PaperLink was **developed by Team Terminators** (from Pakistan):\n- **Lead:** Atif Ubed\n- **2.** Sufyan Ali\n- **3.** Muhammad Bilal\n- **4.** Muhammad Arham\n- **5.** Manahil Shamsi',
      functionCalls: [],
      modelUsed: 'paperlink-backup',
    };
  }

  if (/\b(cv\s*(designer|builder|maker|creator|template)|resume\s*(designer|builder|maker|creator|template)|make\s+(?:a|my)\s+(?:cv|resume)|open\s+(?:cv|resume))\b/i.test(low)) {
    calls.push({ name: 'navigate_workspace', args: { view: 'tools', pdfTool: 'pdf-cv' } });
  } else if (/\b(letterhead|company\s+header|official\s+pad)\b/i.test(low)) {
    calls.push({ name: 'navigate_workspace', args: { view: 'tools', pdfTool: 'pdf-letterhead' } });
  } else if (/\b(crop\s*&?\s*scan|auto[-\s]?scan|deskew|corner\s+detect)\b/i.test(low)) {
    if (hasPdf) calls.push({ name: 'scan_clean_pdf', args: { enhanceMode: 'magic-color', cleanWatermarks: true } });
    else calls.push({ name: 'navigate_workspace', args: { view: 'tools', pdfTool: 'pdf-scan-crop' } });
  } else {
    if (hasWord && /\b(pdf|convert)\b/i.test(low)) calls.push({ name: 'word_to_pdf', args: { paperSize: 'a4' } });
    if (hasPpt && /\b(pdf|convert)\b/i.test(low)) calls.push({ name: 'ppt_to_pdf', args: { layout: 'slide-fit' } });
    if (hasExcel && /\b(pdf|convert)\b/i.test(low)) calls.push({ name: 'excel_to_pdf', args: { orientation: 'landscape' } });
    if (hasImage && /\b(pdf|convert\s+to\s+pdf)\b/i.test(low) && !/\bpdf\s+to\b/i.test(low)) {
      calls.push({ name: 'images_to_pdf', args: { paperSize: 'a4' } });
    }
    if (hasPdf && /\b(word|docx)\b/i.test(low)) calls.push({ name: 'pdf_to_word', args: { mode: 'editable' } });
    if (hasPdf && /\b(excel|csv|spreadsheet)\b/i.test(low)) calls.push({ name: 'pdf_to_excel', args: { format: 'xlsx' } });
    if (hasPdf && /\b(ppt|powerpoint|slides)\b/i.test(low)) calls.push({ name: 'pdf_to_ppt', args: { scale: 1.5 } });
    if (allFiles.filter((f) => f.extension === 'pdf').length >= 2 && /\b(merge|combine|join)\b/i.test(low)) {
      calls.push({ name: 'merge_pdfs', args: { outputName: 'merged_document' } });
    }
    if ((hasPdf || calls.some((c) => c.name.endsWith('_to_pdf'))) && /\b(remove\s+watermark|clean\s+watermark)\b/i.test(low)) {
      calls.push({ name: 'remove_pdf_watermark', args: { engine: 'pixel-clean' } });
    }
    if ((hasPdf || calls.some((c) => c.name.endsWith('_to_pdf'))) && /\b(watermark|page\s+numbers?)\b/i.test(low) && !/\bremove\b/i.test(low)) {
      calls.push({
        name: 'watermark_pdf',
        args: { watermarkText: /page\s+numbers?/i.test(low) ? '' : 'CONFIDENTIAL', showPageNumbers: /page\s+numbers?/i.test(low) },
      });
    }
    if ((hasPdf || calls.some((c) => c.name.endsWith('_to_pdf'))) && /\b(stamp|confidential|approved|draft|urgent|verified)\b/i.test(low)) {
      const labelMatch = low.match(/\b(confidential|approved|draft|urgent|verified|final|copy|paid)\b/i);
      calls.push({
        name: 'stamp_pdf',
        args: { text: (labelMatch?.[1] || 'APPROVED').toUpperCase(), pages: 'all', position: 'top-right' },
      });
    }
    if ((hasPdf || calls.some((c) => c.name.endsWith('_to_pdf'))) && /\b(compress|reduce|smaller|shrink)\b/i.test(low)) {
      calls.push({ name: 'compress_pdf', args: { level: 'balanced', qualityPercent: 60 } });
    }
    if (hasImage && /\b(remove\s*bg|remove\s*background|transparent|cutout)\b/i.test(low)) {
      calls.push({ name: 'remove_image_background', args: { engine: 'ai', outputFormat: 'png' } });
    }
    if (hasImage && /\b(enhance|upscale|vector|hd|4k|clarify|sharpen)\b/i.test(low)) {
      calls.push({
        name: 'enhance_image_quality',
        args: { mode: /vector|logo/i.test(low) ? 'vector-sharp' : 'photo-clarity', upscaleFactor: /4x|4k/i.test(low) ? 4 : 2 },
      });
    }
    if (calls.length === 0 && /\b(cover\s*studio|open\s+cover)\b/i.test(low)) {
      calls.push({ name: 'navigate_workspace', args: { view: 'studio' } });
    } else if (calls.length === 0 && /\b(pdf\s*tools|office\s*tools)\b/i.test(low)) {
      calls.push({ name: 'navigate_workspace', args: { view: 'tools' } });
    } else if (calls.length === 0 && /\b(image\s*tools|image\s*studio)\b/i.test(low)) {
      calls.push({ name: 'navigate_workspace', args: { view: 'image-tools' } });
    }
  }

  if (calls.length > 0) {
    return {
      reply: 'Running your request directly using PaperLink’s local processing engine.',
      functionCalls: calls,
      modelUsed: 'paperlink-backup',
    };
  }

  if (allFiles.length > 0) {
    return {
      reply:
        `I see **${allFiles.map((f) => f.name).join(', ')}** ready to go! Tell me what you want to run — for example: *"summarize this document"*, *"compress PDF"*, *"convert to Word"*, *"stamp APPROVED"*, *"remove background"*, *"enhance quality"*, or *"solve this sheet"* — or use the quick action chips below.`,
      functionCalls: [],
      modelUsed: 'paperlink-backup',
    };
  }

  return {
    reply:
      'PaperLink Workspace Assistant is active! You can ask me any complex question, paste content to turn into a PDF, or attach a PDF, Word, PowerPoint, Excel, or image file with **+** to analyze, solve, convert, compress, watermark, remove background, enhance quality, or open tools.',
    functionCalls: [],
    modelUsed: 'paperlink-backup',
  };
}

function classifyComplexity(
  userMessage: string,
  attachedCount: number,
  documentExcerptsCount: number,
  inlineImagesCount: number
): 'deep' | 'standard' | 'quick' {
  const low = userMessage.toLowerCase();
  const isGreeting =
    attachedCount === 0 &&
    documentExcerptsCount === 0 &&
    inlineImagesCount === 0 &&
    low.length < 48 &&
    /^(hi|hello|hey|salam|assalam|yo|thanks|thank\s+you|ok|okay|help)[!.\s?]*$/i.test(low);
  if (isGreeting) return 'quick';

  const isMultiStep =
    attachedCount > 1 ||
    /\b(and\s+then|after\s+that|afterwards|first[, ]+then|finally|both|all\s+of\s+them|step\s+by\s+step|compare|contrast|architect|design|debug|optimize|refactor|derive|prove|analyze|summarize|audit|review|explain\s+in\s+detail|comprehensive|detailed|complete\s+guide|pros\s+and\s+cons|write\s+(?:a|an)\s+(?:full|complete|detailed|production))\b/i.test(
      low
    ) ||
    (userMessage.match(/,/g) || []).length >= 2 ||
    /```|\bfunction\b|\bclass\b|\bSELECT\b|\bimport\s+/i.test(userMessage);

  if (
    isMultiStep ||
    documentExcerptsCount > 0 ||
    inlineImagesCount > 0 ||
    userMessage.length > 85
  ) {
    return 'deep';
  }
  return 'standard';
}

export async function executePaperLinkChat(
  body: ChatRequestBody
): Promise<{ status: number; payload: Record<string, any> }> {
  if (body && body.action === 'solve-document') {
    return executeDocumentSolve(body as unknown as SolveDocumentRequest);
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 200,
      payload: buildServerBackupResponse(body),
    };
  }

  try {
    const userMessage = (body.message || '').trim();
    const attachedSummary = Array.isArray(body.attachedFilesSummary)
      ? body.attachedFilesSummary
      : [];
    const previousOutputsSummary = Array.isArray(body.previousOutputsSummary)
      ? body.previousOutputsSummary
      : [];
    const documentExcerpts = Array.isArray(body.documentExcerpts)
      ? body.documentExcerpts
      : [];
    const inlineImages = Array.isArray(body.inlineImages) ? body.inlineImages : [];

    if (!userMessage && attachedSummary.length === 0) {
      return {
        status: 400,
        payload: { error: 'Message or file attachment is required.' },
      };
    }

    const speedMode = body.speedMode === 'fast' ? 'fast' : 'balanced';
    const complexity = classifyComplexity(
      userMessage,
      attachedSummary.length,
      documentExcerpts.length,
      inlineImages.length
    );

    const hasUrlInPrompt = /https?:\/\/[^\s]+/i.test(userMessage);
    const needsLiveWebSearch =
      attachedSummary.length === 0 &&
      /\b(latest|today|yesterday|right\s+now|current\s+(?:price|ceo|president|prime\s+minister|version|score|status|rate|news)|breaking\s+news|recent\s+(?:news|release|update)|who\s+won|weather\s+in|stock\s+price|exchange\s+rate|search\s+(?:the\s+)?web|look\s+up\s+online|in\s+202[5-9])\b/i.test(
        userMessage
      );

    const formattedHistory: Content[] = Array.isArray(body.history)
      ? body.history
          .filter((h) => h && typeof h.text === 'string' && h.text.trim().length > 0)
          .slice(-24)
          .map((h) => ({
            role: h.role === 'model' ? 'model' : 'user',
            parts: [{ text: h.text }],
          }))
      : [];

    const contextLines: string[] = [];
    if (body.activeView) {
      contextLines.push(`[Current PaperLink View: ${body.activeView}]`);
    }
    if (attachedSummary.length > 0) {
      const fileList = attachedSummary
        .map(
          (f, idx) =>
            `${idx + 1}. "${f.name}" (.${f.extension}, ${Math.max(1, Math.round(f.sizeBytes / 1024))} KB, ${f.mimeType || 'unknown'})`
        )
        .join('\n');
      contextLines.push(`[Attached Files Ready in Chat Composer:\n${fileList}]`);
    }
    if (documentExcerpts.length > 0) {
      const excerptsBlock = documentExcerpts
        .slice(0, 4)
        .map(
          (doc, idx) =>
            `--- File ${idx + 1}: "${doc.name}" (${doc.info}) ---\n${doc.excerpt.slice(0, 7500)}`
        )
        .join('\n\n');
      contextLines.push(
        `[Extracted Document Content (Use this to analyze, summarize, answer questions, audit, or extract data accurately):\n${excerptsBlock}\n]`
      );
    }
    if (previousOutputsSummary.length > 0) {
      const prevList = previousOutputsSummary
        .map(
          (f, idx) =>
            `${idx + 1}. "${f.name}" (.${f.extension}, ${Math.max(1, Math.round(f.sizeBytes / 1024))} KB)`
        )
        .join('\n');
      contextLines.push(
        `[Previously Generated Outputs in This Chat (automatically reused if user asks a follow-up tool command without attaching a new file):\n${prevList}]`
      );
    }

    const finalTextPrompt = [
      ...contextLines,
      userMessage ||
        'Please analyze these attached file(s), summarize what is inside them, and recommend the best PaperLink actions I can run.',
    ].join('\n\n');

    const messageParts: Part[] = [{ text: finalTextPrompt }];
    for (const img of inlineImages.slice(0, 4)) {
      if (img.base64Data && img.mimeType) {
        messageParts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64Data,
          },
        });
      }
    }

    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    const getErrorStatus = (err: any): number | undefined => {
      if (typeof err?.status === 'number') return err.status;
      if (typeof err?.code === 'number') return err.code;
      const msg = String(err?.message || '');
      if (/\b400\b|INVALID_ARGUMENT/i.test(msg)) return 400;
      if (/\b503\b|UNAVAILABLE/i.test(msg)) return 503;
      if (/\b429\b|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
      if (/\b504\b|DEADLINE_EXCEEDED/i.test(msg)) return 504;
      if (/\b502\b/.test(msg)) return 502;
      if (/\b500\b|INTERNAL/i.test(msg)) return 500;
      return undefined;
    };

    const isDailyQuotaError = (err: any): boolean => {
      const msg = String(err?.message || '');
      return /PerDay|GenerateRequestsPerDay|daily/i.test(msg);
    };

    const isFatalAuthError = (err: any): boolean => {
      const code = getErrorStatus(err);
      const msg = String(err?.message || '');
      return (
        code === 401 ||
        code === 403 ||
        /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg)
      );
    };

    const withChatTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)),
          ms
        );
        promise.then(
          (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          }
        );
      });

    interface AttemptPlan {
      model: string;
      level: ThinkingLevel;
      timeoutMs: number;
      useSearch: boolean;
      useUrlContext: boolean;
    }

    // Selectively enable Google Search only for time-sensitive/live web queries to avoid unnecessary
    // free-tier search-grounding 429s on general knowledge, coding, document analysis, and tool pipelines.
    const candidateAttempts: AttemptPlan[] =
      speedMode === 'fast'
        ? [
            ...(needsLiveWebSearch || hasUrlInPrompt
              ? [
                  {
                    model: 'gemini-3.1-flash-lite',
                    level: complexity === 'deep' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
                    timeoutMs: 22000,
                    useSearch: needsLiveWebSearch,
                    useUrlContext: hasUrlInPrompt,
                  },
                ]
              : []),
            {
              model: 'gemini-3.1-flash-lite',
              level: complexity === 'deep' ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
              timeoutMs: 24000,
              useSearch: false,
              useUrlContext: false,
            },
            {
              model: 'gemini-4-hydrogen',
              level: ThinkingLevel.MEDIUM,
              timeoutMs: 32000,
              useSearch: false,
              useUrlContext: false,
            },
          ]
        : complexity === 'quick'
        ? [
            {
              model: 'gemini-3.1-flash-lite',
              level: ThinkingLevel.LOW,
              timeoutMs: 18000,
              useSearch: false,
              useUrlContext: false,
            },
            {
              model: 'gemini-4-hydrogen',
              level: ThinkingLevel.LOW,
              timeoutMs: 24000,
              useSearch: false,
              useUrlContext: false,
            },
          ]
        : [
            ...(needsLiveWebSearch || hasUrlInPrompt
              ? [
                  {
                    model: 'gemini-4-hydrogen',
                    level: ThinkingLevel.HIGH,
                    timeoutMs: 36000,
                    useSearch: needsLiveWebSearch,
                    useUrlContext: hasUrlInPrompt,
                  },
                ]
              : []),
            {
              model: 'gemini-4-hydrogen',
              level: complexity === 'deep' ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM,
              timeoutMs: 38000,
              useSearch: false,
              useUrlContext: false,
            },
            {
              model: 'gemini-3.1-flash-lite',
              level: ThinkingLevel.HIGH,
              timeoutMs: 30000,
              useSearch: false,
              useUrlContext: false,
            },
            {
              model: 'gemini-3.1-flash-lite',
              level: ThinkingLevel.MEDIUM,
              timeoutMs: 24000,
              useSearch: false,
              useUrlContext: false,
            },
          ];

    let response: Awaited<ReturnType<ReturnType<typeof ai.chats.create>['sendMessage']>> | null =
      null;
    let activeModel = candidateAttempts[0].model;
    let activeThinkingLevel: string = String(candidateAttempts[0].level);
    let lastErr: unknown = null;
    const dailyExhaustedModels = new Set<string>();
    let searchQuotaExhausted = false;

    for (let idx = 0; idx < candidateAttempts.length; idx++) {
      const attempt = candidateAttempts[idx];
      if (dailyExhaustedModels.has(attempt.model)) {
        continue;
      }
      if (attempt.useSearch && searchQuotaExhausted) {
        continue;
      }

      const tools: Array<Record<string, any>> = [];
      if (attempt.useSearch) tools.push({ googleSearch: {} });
      if (attempt.useUrlContext) tools.push({ urlContext: {} });
      tools.push({ functionDeclarations: PAPERLINK_TOOL_DECLARATIONS });

      const hasServerBuiltInTools = attempt.useSearch || attempt.useUrlContext;

      try {
        const chat = ai.chats.create({
          model: attempt.model,
          history: formattedHistory,
          config: {
            systemInstruction: PAPERLINK_SYSTEM_INSTRUCTION,
            tools,
            ...(hasServerBuiltInTools
              ? {
                  toolConfig: {
                    includeServerSideToolInvocations: true,
                  },
                }
              : {}),
            thinkingConfig: {
              thinkingLevel: attempt.level,
            },
          },
        });

        response = await withChatTimeout(
          chat.sendMessage({ message: messageParts }),
          attempt.timeoutMs,
          attempt.model
        );
        activeModel = attempt.model;
        activeThinkingLevel = String(attempt.level);
        lastErr = null;
        break;
      } catch (err: any) {
        lastErr = err;
        if (isFatalAuthError(err)) {
          throw err;
        }
        const status = getErrorStatus(err);
        if (attempt.useSearch && status === 429) {
          searchQuotaExhausted = true;
        } else if (isDailyQuotaError(err)) {
          dailyExhaustedModels.add(attempt.model);
        }
        // Immediate fallback on 400 invalid argument or search-grounding 429
        const backoffMs =
          status === 400 || (attempt.useSearch && status === 429)
            ? 40
            : status === 503
            ? 800 + idx * 400
            : 300;
        if (idx < candidateAttempts.length - 1) {
          await sleep(backoffMs);
        }
      }
    }

    if (!response) {
      if (lastErr) {
        console.warn(
          'Gemini attempts exhausted, using server backup:',
          (lastErr as Error)?.message || lastErr
        );
      }
      return {
        status: 200,
        payload: buildServerBackupResponse(body),
      };
    }

    const functionCalls = response.functionCalls || [];
    const replyText = (response.text || '').trim();

    // Extract Google Search grounding sources safely
    const groundingChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const seenUris = new Set<string>();
    const sources: GroundedSourceLink[] = [];
    for (const chunk of groundingChunks) {
      const uri = chunk?.web?.uri;
      const title = chunk?.web?.title;
      if (typeof uri === 'string' && /^https?:\/\//i.test(uri) && !seenUris.has(uri)) {
        seenUris.add(uri);
        sources.push({
          title: typeof title === 'string' && title.trim() ? title.trim() : uri,
          uri,
        });
        if (sources.length >= 6) break;
      }
    }

    return {
      status: 200,
      payload: {
        reply: replyText,
        functionCalls: functionCalls.map((fc) => ({
          id: fc.id,
          name: fc.name,
          args: fc.args || {},
        })),
        sources,
        modelUsed: activeModel,
        thinkingLevel: activeThinkingLevel,
      },
    };
  } catch (err: any) {
    console.warn('Gemini /api/chat fallback triggered cleanly:', err?.message || err);
    return {
      status: 200,
      payload: buildServerBackupResponse(body),
    };
  }
}

async function readJsonBody(
  req: IncomingMessage & { body?: any }
): Promise<ChatRequestBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as ChatRequestBody;
  }
  if (typeof req.body === 'string') {
    return (req.body ? JSON.parse(req.body) : {}) as ChatRequestBody;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return (raw ? JSON.parse(raw) : {}) as ChatRequestBody;
}

type VercelRequestLike = IncomingMessage & {
  method?: string;
  body?: any;
};

type VercelResponseLike = ServerResponse & {
  status?: (code: number) => VercelResponseLike;
  json?: (data: any) => void;
};

function sendJson(res: VercelResponseLike, statusCode: number, data: Record<string, any>) {
  if (typeof res.status === 'function') {
    const target = res.status(statusCode);
    if (target && typeof target.json === 'function') {
      target.json(data);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST /api/chat.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await executePaperLinkChat(body);
    sendJson(res, result.status, result.payload);
  } catch (err: any) {
    sendJson(res, 400, {
      error: err?.message || 'Invalid JSON request payload.',
    });
  }
}
