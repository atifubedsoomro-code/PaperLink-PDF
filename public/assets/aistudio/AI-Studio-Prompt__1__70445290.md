# Prompt for Google AI Studio

Attach **PaperLink Studio 3D.html** and your project, then paste everything below.

---

You are working in my existing PaperLink project (React 19, TypeScript, Vite, Tailwind 4, motion). Apply the design of the attached HTML file to my **home page only**. The HTML is a visual reference: rebuild it as React components, do not paste it in.

## Scope
- Change only `src/components/LandingPage.tsx` and add new files under `src/components/home3d/`.
- Do not change the top bar (`Navbar.tsx`), routes, other pages, or any tool logic.
- Do not push, commit or deploy. Show me the changes first.

## Content rules
- Keep every existing text, button, card, link and click handler, wired through React as they are now. Do not use the HTML's absolute `paperlink-pdf.vercel.app` links.
- Keep my live components (hero marketing video, feedback and reviews section, footer). The reviews in the HTML are empty placeholders: never copy those zeros.
- Do not copy the captured header, phone or footer markup from the HTML.

## Design
- Blue only: page `#040a22`, primary `#2563eb`, highlight `#7dd3fc`, light sections `#f1f5ff`.
- Section order: hero (text, 1/2 toggle and three launcher cards on the left; 3D robot on the right), video phone, capability cards, all tools, three-step workflow, extension banner, FAQ, reviews, footer.
- Normal page scrolling. No pinned or sticky sections, no smooth-scroll library, no scroll-linked transforms, no fixed backgrounds or floating overlays.
- All tools are visible at once: the "PDF & Office (24)" and "Image & Video (18)" buttons scroll to their group. The Edit PDF card is the featured card.

## 3D animations
- Every tool has its own CSS 3D scene. Copy the markup inside each card's `.t3` element and all the `.t3` / `.o` CSS rules exactly. Put them in `home3d/ToolScene.tsx` (scene chosen by tool id) and `home3d/toolScenes.css`.
- Scenes are paused unless the card is on screen (`.x-run` class set by one IntersectionObserver).
- Hero robot: `home3d/HeroRobot.tsx` using `three` (install it). Transparent canvas inside its own box, pixel ratio capped at 1.75, rendering stops when off screen or the tab is hidden, spins on tap, follows the pointer, and shows nothing broken if WebGL is unavailable. Dispose everything on unmount. Lazy-load it.
- Cards fade up once when they first appear.

## Loader, no sound
- Short loader: the word "Paperlink" with letters changing font and blue shade and a progress bar, about 1 second, then it fades out by itself with no buttons. Show it on the home page only, once per session.
- No sound effects anywhere: do not add any audio code, sound toggle or "Enter with sound" screen. The demo video keeps its own player controls.

## Quality
- Responsive at 360, 390, 820, 1024 and 1440 px and phone landscape, with no sideways scrolling and nothing overlapping. Two tool columns on phones.
- Respect `prefers-reduced-motion`.
- Keyboard accessible, with visible focus.
- Run the type check and build, and list the files you changed.
