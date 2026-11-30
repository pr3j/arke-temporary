# ARK-E – technical portfolio document

**prepared for:** visa application review
**applicant:** [your name]
**github:** [github.com/mh3nj](https://github.com/mh3nj)
**project repository:** [github.com/mh3nj/arke](https://github.com/mh3nj/arke)
**document date:** june 26, 2026
**development period:** june 2026

---

## what is ARK-E

ARK-E (ARK-E · personal memory archive) is a complete, private, browser-based memory preservation web application. it allows users to store photos with rich stories, mood tags, threaded replies, and geolocation data, and to explore their archive through three distinct 3D visualization modes: a black hole with orbiting memory nodes, a star constellation, and an interactive earth globe.

the project was conceived, designed, and built entirely by a solo developer in iran, under significant technical constraints due to internet restrictions.

it is not a prototype or a proof of concept. it is a complete, stable, production-ready web application used for real memory preservation.

**verified by cloning and running:**

```bash
git clone https://github.com/mh3nj/arke.git
cd arke
npm install
npm run dev
```

---

## the problem it solves

digital photos accumulate in camera rolls and cloud galleries, disconnected from the stories, moods, and contexts that gave them meaning. existing gallery apps show thumbnails but not the narrative thread connecting one moment to another — the mood you were in, the reply you would give your past self, the connection between two memories taken years apart in different cities.

ARK-E consolidates everything. a photo, a story, a mood, a location, and threaded replies — all in one entry. three 3D visualization modes reveal patterns and connections across your archive. full import and export means you own your data entirely.

the application was built because no existing solution combined private offline storage, rich threaded memory conversations, 3D spatial exploration, multi-language support including RTL, and complete privacy with zero network requests.

---

## technical scope

| metric | value |
|--------|-------|
| total lines of code | ~8,500 (TypeScript, TSX, CSS, JSON, GLSL) |
| TypeScript files | 27 |
| React components | 14 |
| GLSL shader files | 2 (vertex + fragment) |
| development period | june 2026 |
| platform | web (desktop, tablet, mobile) |
| primary language | TypeScript 5.8 |
| UI framework | React 19.2 |
| 3D engine | Three.js 0.178 |
| React-Three-Fiber | 9.6 (R3F renderer) |
| React-Three-Drei | 10.7 (R3F utilities) |
| build tool | Vite 7.2 |
| styling | Tailwind CSS 3 |
| animations | Framer Motion 12.40 |
| i18n | i18next 25.6 + react-i18next 15.5 |
| data storage | browser localStorage |
| image compression | custom WebP via canvas + browser-image-compression |
| export format | ZIP (JSON + embedded base64 images) |
| internet required | no (zero network requests at runtime) |

---

## what was built

### 3D landing experience — black hole

`BlackHoleLanding.tsx` (641 lines) renders a real-time 3D black hole using custom GLSL shaders:

- vertex shader with sinusoidal distortion for the accretion disk
- fragment shader with UV-based glow gradients and color sampling
- orbiting memory nodes rendered as small spheres with emissive materials
- a central event horizon with animated accretion disk rotation
- touch-to-rotate and drag hints for mobile onboarding

this component alone represents mastery of Three.js, GLSL shading, and React-Three-Fiber integration.

### constellation view

`MemoryConstellation.tsx` (437 lines) renders memories as stars in a 3D constellation:

- Fibonacci-sphere positioning for even node distribution across a sphere
- mood-colored curved connections between same-mood memories using quadratic bezier curves
- a search bar and mood filter buttons with instant client-side filtering
- mobile and desktop variants — mobile uses a card list, desktop uses 3D Canvas
- orbit controls for rotation, zoom, and auto-rotation

### atlas / globe view

`MemoryAtlas.tsx` (1,180 lines) renders an interactive 3D earth globe:

- textured earth with clouds, moon, city lights, and stars
- memory pins positioned by latitude/longitude with animated glow effects
- mood connection arcs drawn as curved lines between same-mood memories across continents
- real-time earth rotation synced to UTC
- time scrub slider to wind through the day
- a modal memory viewer with draggable image, reply input, and delete

### memory viewer with threaded replies

`MemoryView.tsx` (696 lines) and `ChaosMemoryView.tsx` (1,406 lines) provide two distinct full-screen memory experiences:

- expandable photo with tap-to-expand gesture
- story rendering with HTML line-break support
- mood badge with color dot and translated label
- mood editor with all 5 default moods plus user-created custom moods
- threaded reply system with:
  - **dream layers** — nested reply depth (configurable, default 3)
  - rich replies with embedded images and link previews (YouTube, Vimeo, image URLs)
  - reply-to-reply branching
  - edit and delete for each reply
- delete confirmation with poetic warning text
- location display when geotagged

### gift card generator

`TheGift.tsx` (340 lines) generates a stylized gift card from any memory:

- custom recipient name (or "You" if blank)
- personal message field with default poetic text
- font selector with 5 Google Font options
- color pickers for text and accent colors
- background style options (gradient, solid, pattern)
- image fit control (cover / contain)
- high-resolution PNG export via `html2canvas`

### memory timeline

`MemoryTimeline.tsx` (61 lines) provides a chronological scroll:

- memories grouped by year
- mood dots with translated labels
- reply counts per memory
- tap to navigate to full memory view

### add memory modal

`AddMemoryModal.tsx` (297 lines) handles new memory creation:

- photo upload with browser-image-compression and custom canvas WebP conversion
- compression progress indicator with before/after size display
- mood selector with default and custom moods
- optional location text input
- drag-and-drop support for photos
- step-by-step wizard (photo → story → done)

### transition screen

`BetweenScreen.tsx` (328 lines) animates the transition between two memories:

- mood-colored gradient background that shifts from source to destination
- animated connection reason text (same mood, same season, same time of day)
- orbiting rings and particle effects
- automatic exit after configurable duration

### custom mood system

`CreateMoodForm.tsx` (47 lines) + `useMoods.ts` hook (55 lines):

- create custom moods with name, emoji, and color
- edit and delete custom moods from any mood selector
- persisted in localStorage under `ark-e-custom-moods`
- custom moods appear in all selectors, constellation filters, atlas pins, and connection arcs
- custom mood colors are used for node rendering and connection lines

---

## internationalization

five languages are fully supported with complete translation files (297 key-value pairs each).

| language | code | RTL | completeness |
|----------|------|-----|-------------|
| english | en | no | 100% |
| german | de | no | 100% |
| turkish | tr | no | 100% |
| persian | fa | yes | 100% |
| arabic | ar | yes | 100% |

each translation file covers:
- app navigation and common UI elements
- landing screen (black hole hints and labels)
- atlas / globe view (HUD, tooltips)
- memory viewer (mood labels, reply actions, delete confirmations, photo controls)
- chaos memory view (all buttons, labels, modals, and status messages)
- gift card generator (all labels, placeholders, and action buttons)
- memory timeline (headers and reply counts)
- constellation view (filter buttons, search, instructions)
- add memory modal (form labels, placeholders, compression status)
- archive import/export dialogs

language switching is instant from the hamburger menu. the entire UI reflows for RTL — all flex directions, text alignments, margins, and animations mirror automatically.

---

## responsive design

mobile users represent the primary target audience. the interface was designed for phones first.

| screen size | layout | features |
|-------------|--------|----------|
| mobile (<640px) | single column | hamburger menu, bottom sheet modals, touch targets (min 44px), swipe gestures |
| tablet (640-1024px) | adaptable | 3D views scale proportionally, timeline adjusts column width |
| desktop (>1024px) | full layout | keyboard shortcuts, hover states, expanded 3D views, orbit controls |

hardware back button is fully supported on Android — pressing back navigates within the app (memory view → previous view) instead of exiting the browser.

---

## data privacy and security

| aspect | implementation |
|--------|----------------|
| data storage | browser localStorage only |
| network requests | zero |
| tracking | none |
| telemetry | none |
| analytics | none |
| external APIs | none |
| third-party cookies | none |
| data export | ZIP (JSON + images) |
| data import | ZIP restore with format validation |
| image handling | client-side compression to WebP before storage |
| data ownership | user's device, user's control |

no analytics. no tracking pixels. no third-party APIs. ARK-E makes zero network requests at runtime. all image processing (compression, resizing) happens in the browser via canvas APIs. your memories and photos never leave your device unless you explicitly export them.

---

## development context

this project was built under internet restrictions in iran, where access to GitHub, npm, Stack Overflow, and most development resources was blocked during extended periods.

dependencies were researched and downloaded during brief connectivity windows. documentation was consulted from locally cached copies. problems were solved from first principles when references were unavailable. version control pushes, dependency management, and documentation access required planning around unpredictable connectivity.

the application was built anyway. it works. it is documented. it can be cloned and run by anyone with a modern browser.

---

## code quality indicators

- full TypeScript with `strict: true` enabled
- zero `any` types in critical paths (exceptions for localStorage JSON parsing)
- consistent component architecture (props interface, hooks, handlers, JSX return)
- `react-i18next` integration throughout — not a single hardcoded user-facing string
- responsive design with Tailwind breakpoints
- RTL support with `document.dir` toggling and mirrored animations
- localStorage persistence with JSON serialization
- custom GLSL shaders for the black hole accretion disk
- Three.js scene management with proper cleanup and context loss handling
- image compression pipeline with fallback mechanisms
- ZIP export/import with format validation

---

## third-party dependencies

| library | version | purpose |
|---------|---------|---------|
| react | 19.2.0 | UI framework |
| react-dom | 19.2.0 | DOM rendering |
| typescript | 5.8 | type safety |
| vite | 7.2 | build tool |
| tailwindcss | 3 | styling |
| three | 0.178.0 | 3D engine |
| @react-three/fiber | 9.6.1 | React renderer for Three.js |
| @react-three/drei | 10.7.7 | R3F utilities (OrbitControls, Html, Line, Stars) |
| framer-motion | 12.40.0 | animations |
| i18next | 25.6.0 | internationalization |
| react-i18next | 15.5.2 | React bindings for i18next |
| i18next-browser-languagedetector | 8.0.5 | language detection |
| @fortawesome/react-fontawesome | free | icons |
| browser-image-compression | 2.0.2 | image compression |
| dompurify | 3.3.0 | HTML sanitization |
| file-saver | 2.0.5 | file download |
| html2canvas | 1.4.1 | gift card screenshot |
| jszip | 3.10.1 | archive export/import |
| vite-plugin-glsl | — | GLSL shader imports |

no proprietary libraries. no tracking libraries. no analytics libraries.

---

## verification instructions

the authenticity and functionality of this project can be verified directly:

1. clone the repository: `git clone https://github.com/mh3nj/arke.git`
2. install dependencies: `npm install` (or `pnpm install`)
3. run development server: `npm run dev`
4. open `http://localhost:5173` in a browser
5. verify the 3D black hole landing page loads with orbiting memory nodes
6. click "ENTER MEMORY" to access the constellation view
7. add a new memory with photo, story, and mood
8. verify the memory appears in constellation, timeline, and atlas views
9. open the memory, add a threaded reply, verify reply nesting
10. create a custom mood, verify it appears in all mood selectors
11. change language to Persian, verify RTL layout
12. export archive as ZIP, verify the file contains `archive.json` and `images/`
13. delete all memories, import the ZIP, verify full restoration
14. open the gift card generator, customize and export a PNG
15. on mobile device or DevTools mobile emulation, verify responsive layout and hardware back button

the full application launches and operates exactly as documented. every line of code is readable in the repository.

---

## known limitations

- localStorage has a ~5–10 MB limit per origin; archives with many high-resolution photos may approach this limit (image compression mitigates this)
- the gift card generator uses `html2canvas`, which has known limitations with WebGL content and certain CSS properties
- link previews detect YouTube and Vimeo URLs by regex pattern; other link types render as generic cards
- 3D views require WebGL support; older or low-powered devices may experience reduced performance
- proper cloud sync or multi-device synchronization is not implemented (all data is local by design)

---

## about the author

[your name] is a full-time web developer based in iran, with professional experience in frontend development, backend systems, and desktop applications. has been programming in TypeScript and React for several years.

ARK-E was built to solve a real need: a private, beautiful, offline-first memory archive that respects user privacy, supports Persian and Arabic, and works without any network connection. the result is a tool that is used personally, built entirely solo, that requires no subscription and no cloud dependency.

- github: [github.com/mh3nj](https://github.com/mh3nj)
- website: your-website

---

## declaration

i, [your name], confirm that the information in this document is accurate. ARK-E was built by me, solo, over the course of june 2026. the source code is available at the GitHub repository listed above. the application works as described.

---

*this project was built during internet restrictions in iran. no Stack Overflow. no npm. no GitHub. no reliable connectivity. just whatever was cached, whatever could be reasoned through, and the determination to ship something real.*

*one developer. three 3D views. five languages. threaded memories. custom moods. zero network requests.*

*proof that creativity and persistence do not require a stable connection.*
