# PaperLink

PaperLink is a local-first web workspace for designing print-ready PDF cover pages with optional Google Drive QR links, converting and editing PDF/Office files, processing images and videos in the browser, building CVs and company letterheads, and running an AI document assistant.

## Features

- **Smart Cover Studio (`/studio`, `/studio/library`)**: Upload PDF, Word (`.docx`), or plain-text files; choose themes, typography, auto-layout, custom stamps, and AI-suggested backgrounds; bind optional Google Drive QR links; preview 1:1 A4/US Letter sheets and export merged PDFs.
- **PDF & Office Tools (`/tools/<tool>`)**:
  - Merge, split, compress (with live page-1 trial estimate), rotate/reorder/delete pages, protect/unlock with AES-256 passwords
  - Visual PDF editor, add images, sign & stamp, add/remove watermarks, phone scan & edge crop
  - PDF ↔ Word conversion, Images → PDF, PDF → Images
  - PowerPoint & Excel utilities (Office suite)
  - Company Letterhead Generator (12 templates) and CV & Resume Designer (20 templates)
- **Image & Video Studio (`/image-tools/<tool>`)**: Single and bulk AI background removal, quality enhancer, resize, format converter, crop/rotate/flip, compress, filters, watermark remover, blur/redact, photo grid collage, Photo Batch Studio, and Video Studio (trim, compress, enhance, watermark).
- **PaperLink AI Assistant**: Docked assistant powered by `/api/chat` and `/api/solve-document` with local tool execution, client-side payload capping (3.5 MB safe budget under Vercel's 4.5 MB limit), and clear offline fallback labeling with one-click retry.
- **Deep-Link Routing**: Every view and tool maps to a bookmarkable URL with browser Back/Forward (`popstate`) support.
- **Security & Privacy**: All core file operations run locally in the browser. PDF rendering uses a locally bundled, patched `pdfjs-dist` worker with `isEvalSupported: false`. Word HTML previews are sanitized with `DOMPurify`. API endpoints enforce origin-restricted CORS, per-IP rate limiting, and request body-size limits. Uploads enforce a 50 MB limit with magic-byte validation.
- **PWA Support**: Installable Progressive Web App with offline caching for app shells (excluding large media assets).

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Motion, Lucide Icons
- **PDF / Office / Media**: `pdf-lib` (`@cantoo/pdf-lib`), `pdfjs-dist`, `mammoth`, `docx`, `xlsx`, `jszip`, `dompurify`, `@imgly/background-removal`
- **Backend / Serverless**: Express dev/prod server (`server.ts`) and Vercel serverless functions (`/api/*.ts`)
- **Auth & Persistence**: Firebase Authentication (Google Sign-In) & Cloud Firestore (`firestore.rules`)

## Environment Variables

Copy `.env.example` to `.env` and configure the variables you need:

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For AI endpoints | Server-side Gemini API key used by `/api/chat`, `/api/solve-document`, `/api/cover-suggestions`, and `/api/analyze-document`. |
| `APP_URL` | Recommended | Public base URL of the deployment (used for CORS allowlist and self-referential links). |
| `ALLOWED_ORIGINS` | Optional | Comma-separated list of additional allowed CORS origins. |
| `FEEDBACK_SHEET_WEBHOOK_URL` | Optional | Server-side Google Apps Script webhook URL for anonymous feedback submissions. |
| `VITE_FEEDBACK_SHEET_ID` | Optional | Default Google Spreadsheet ID or URL for the feedback tracker. |
| `VITE_FEEDBACK_WEBHOOK_URL` | Optional | Client-side fallback webhook URL for feedback. |
| `VITE_FIREBASE_API_KEY` | Optional* | Firebase web config override (*defaults are loaded from `firebase-applet-config.json`). |
| `VITE_FIREBASE_AUTH_DOMAIN` | Optional* | Firebase Auth domain override. |
| `VITE_FIREBASE_PROJECT_ID` | Optional* | Firebase project ID override. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Optional* | Firebase storage bucket override. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Optional* | Firebase sender ID override. |
| `VITE_FIREBASE_APP_ID` | Optional* | Firebase app ID override. |

## Local Development

```bash
npm install
npm run dev
```

The Express + Vite middleware server runs on **http://localhost:3000**.

## Type Check, Build & Production Run

```bash
npm run lint    # TypeScript check (tsc --noEmit)
npm run build   # Production Vite build -> dist/
npm start       # Serves dist/ and /api routes via server.ts on port 3000
```

## Deployment

### Vercel
1. Connect the repository to Vercel.
2. Add the required environment variables (`GEMINI_API_KEY`, `APP_URL`, and optional Firebase/feedback keys).
3. `vercel.json` handles SPA rewrites (`/((?!api/|assets/|.*\\..*).*) -> /index.html`) while serving `/api/*.ts` as serverless functions.

### Firebase Rules
Firestore security rules live in `firestore.rules`. Deploy updates with:

```bash
firebase deploy --only firestore:rules
```

## Automated Verification

End-to-end Playwright checks live in `tests/paperlink.spec.mjs` covering deep links & Back navigation, responsive header overlap checks across 7 viewport widths, PDF merge/compress/protect + corrupt PDF handling, modal Escape dismissal, and 320px horizontal-scroll validation.
