# ARK-E – Personal Memory Archive

![Version](https://img.shields.io/badge/version-1.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![React](https://img.shields.io/badge/react-19.2-61dafb)
![TypeScript](https://img.shields.io/badge/typescript-5.8-3178c6)
![Three.js](https://img.shields.io/badge/three.js-0.178-000000)
![Offline](https://img.shields.io/badge/works-offline-brightgreen)
![RTL](https://img.shields.io/badge/rtl-ready-8b5cf6)
![Built in Iran](https://img.shields.io/badge/built%20in-iran-orange)

> a personal, private, browser-based memory archive. store photos with stories, mood tags, threaded replies, and geo-locations. explore your past through a 3D constellation. all data stays on your device.

---

## what is ARK-E

ARK-E is a complete personal memory archive web application. it lets you preserve memories as rich entries — a photo paired with a story, tagged with a mood, optionally geotagged, and open for threaded conversations with your past self. you enter through a 3D black hole scene and browse your archive as a 3D constellation (a card-list on mobile). you can gift a memory as a stylized card. you can import and export your entire archive as a ZIP file.

the project was conceived, designed, and built entirely by a solo developer in iran as a poetic tool for preserving what matters.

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

memories fade. photos sit in camera rolls, disconnected from the stories that give them meaning. existing gallery apps show you thumbnails but not context — the mood you were in, the replies you'd have with your future self, the connections between moments separated by years and continents.

ARK-E was built to solve this. one archive. photos, stories, moods, replies, locations. the ability to export everything you've saved, or import a backup from another device. no account. no subscription. no cloud dependency.

your memories never leave your device unless you explicitly export them. you own them. you control them.

---

## what's inside

### two views on your past

| view | component | experience |
|------|-----------|------------|
| **black hole** | `BlackHoleLanding.tsx` | a 3D black hole scene (custom shaders on desktop, a lighter build on mobile). memory nodes orbit the event horizon. the entry point to your archive. |
| **constellation** | `MemoryConstellation.tsx` | desktop: memories as stars in a 3D constellation, same-mood memories connected with colored arcs, filter by mood, search by text. mobile: the same data as a scrollable card list. |

### single memory experience

| component | features |
|-----------|----------|
| `MemoryView.tsx` | full-screen photo with expand/collapse, story text, mood badge, location, threaded replies (up to 3 levels deep), link previews (YouTube, Vimeo, images, and a generic rich-link card), reply composer, edit/delete |

### threading & replies

- replies are threaded up to 3 levels deep, each level indented under its parent
- replies support embedded images and link previews (YouTube, Vimeo, image URLs, or a generic link)
- reply to a reply creates a branching conversation thread

### gifting memories

`TheGift.tsx` lets you generate a stylized gift card from any memory. customize:

- recipient name
- personal message
- font selection
- text / accent colors
- background style
- image fit (cover or contain)

exported as a high-resolution PNG via `html2canvas`.

### moods & custom moods

five default moods with individual colors and emoji:

| mood | color | emoji |
|------|-------|-------|
| melancholy | `#4a6fa5` | 🌧 |
| quiet joy | `#6bc577` | 🌿 |
| golden hour | `#d4a53c` | 🌅 |
| lonely machine | `#9999bb` | 🤖 |
| forgotten detail | `#c57bb5` | 🔮 |

**you can also create custom moods** with your own name, emoji, and color, via the shared `CreateMoodForm.tsx`. custom moods persist in `localStorage`, show up in every mood selector, and appear in constellation connections with their chosen color.

### import & export

| action | format | contents |
|--------|--------|----------|
| export | ZIP | `archive.json` (all memories with metadata) + `images/` folder (base64 encoded per memory) |
| import | ZIP | validates format, restores entire archive with all replies, moods, locations, view counts |

---

## data privacy

| aspect | implementation |
|--------|----------------|
| storage | browser `localStorage` only (key: `arke-archive`) |
| tracking | none |
| telemetry | none |
| analytics | none |
| data export | ZIP (JSON + images) |
| data import | ZIP restore |
| data ownership | your device, your control |

no analytics. no tracking pixels. your memories never leave your device unless you explicitly export them.

**one exception:** when you paste a generic (non-YouTube/Vimeo/image) link into a memory or reply, `MemoryView.tsx` optionally fetches a title/description/preview image for that specific URL through a public CORS proxy (`api.allorigins.win`), so the link renders as a rich card instead of a bare URL. this only happens for links you paste, only for that one URL, and rendered HTML from that response is sanitized (DOMPurify) before it ever reaches the DOM. no other feature makes network requests — everything else works fully offline.

---

## internationalization

five languages are fully supported. farsi and arabic include full RTL layout.

| language | code | RTL | completeness |
|----------|------|-----|-------------|
| english | `en` | no | 100% |
| german | `de` | no | 100% |
| turkish | `tr` | no | 100% |
| persian | `fa` | yes | 100% |
| arabic | `ar` | yes | 100% |

language switching is instant from the hamburger menu. the entire UI reflows for RTL languages — layout, text alignment, animations, and swipe directions all flip automatically.

---

## responsive design

| screen | layout | features |
|--------|--------|----------|
| mobile | single column | hamburger menu, bottom sheet modals, touch targets, card-list constellation view |
| tablet / desktop | full layout | keyboard shortcuts, mouse hover states, 3D constellation view |

---

## technical scope

| metric | value |
|--------|-------|
| TypeScript/TSX files | 18 |
| components | 7 |
| locales | 5 (297 keys each) |
| platform | web (desktop, tablet, mobile) |
| primary language | TypeScript 5.8 |
| UI framework | React 19.2 |
| 3D engine | Three.js 0.178 + @react-three/fiber 9.6 + @react-three/drei 10.7 (lazy-loaded — only fetched once you leave the black hole landing screen) |
| build tool | Vite 7.2 |
| styling | Tailwind CSS 3 |
| animations | Framer Motion 12.40 |
| i18n | i18next 25.6 |
| data storage | browser `localStorage` |
| internet required | no (one opt-in exception — see *data privacy* above) |

---

## getting started

### web deployment

ARK-E is a static web application. build once, host anywhere.

```bash
git clone https://github.com/mh3nj/arke.git
cd arke
npm install
npm run build
```

the `dist` folder contains the complete production build. upload to any static hosting service.

### development

```bash
# install dependencies
npm install

# run development server
npm run dev

# build for production
npm run build

# preview production build
npm run preview

# lint
npm run lint
```

### requirements

- Node.js 20 or higher
- npm (or pnpm)
- modern browser (Chrome, Firefox, Safari, Edge)
- works offline after initial load (see the one opt-in exception under *data privacy*)

---

## project structure

```
arke/
├── src/
│   ├── components/
│   │   ├── constellation/
│   │   │   └── MemoryConstellation.tsx
│   │   ├── gift/
│   │   │   └── TheGift.tsx
│   │   ├── landing/
│   │   │   └── BlackHoleLanding.tsx
│   │   ├── memory/
│   │   │   └── MemoryView.tsx
│   │   ├── modals/
│   │   │   └── AddMemoryModal.tsx
│   │   └── ui/
│   │       ├── CreateMoodForm.tsx
│   │       └── icons.tsx
│   ├── hooks/
│   │   ├── useArkE.ts
│   │   ├── useCompression.ts
│   │   ├── useMobile.ts
│   │   └── useMoods.ts
│   ├── i18n/
│   │   ├── index.ts
│   │   └── locales/
│   │       ├── en.json
│   │       ├── de.json
│   │       ├── tr.json
│   │       ├── fa.json
│   │       └── ar.json
│   ├── types/
│   │   └── index.ts
│   ├── utils/
│   │   ├── id.ts
│   │   └── sanitize.ts
│   ├── App.tsx
│   ├── main.tsx
│   ├── vite-env.d.ts
│   └── index.css
├── public/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── eslint.config.js
├── README.md
└── visaOfficer.md
```

---

## dependencies

```
react 19.2.0
react-dom 19.2.0
typescript 5.8
vite 7.2
@vitejs/plugin-react
tailwindcss 3
postcss + autoprefixer
three 0.178.0
@react-three/fiber 9.6.1
@react-three/drei 10.7.7
framer-motion 12.40.0
i18next 25.6.0
react-i18next 15.5.2
i18next-browser-languagedetector 8.0.5
@fortawesome/react-fontawesome + free-solid-svg-icons
browser-image-compression 2.0.2
dompurify 3.3.0
file-saver 2.0.5
html2canvas 1.4.1
jszip 3.10.1
```

all dependencies are open source. no proprietary libraries. no tracking.

---

## about the author

a full-time web developer based in iran, with experience in frontend development, backend systems, and desktop applications. ARK-E was built to solve a personal need: a private, beautiful way to preserve memories without relying on any cloud service.

- developer: [github.com/mh3nj](https://github.com/mh3nj) · [mh3n.com](https://mh3n.com)
- logo designed by [parsegan.com](https://parsegan.com)
- sponsored by [dahgan.com](https://dahgan.com)

---

## license

MIT. use it, fork it, modify it, ship it. attribution appreciated but not required.

---

## the story behind this

this project was built during internet restrictions in iran. no stack overflow. no npm registry access during extended periods. no reliable connectivity to the tools most developers take for granted. just whatever was cached locally, whatever could be reasoned through from first principles, and the determination to ship something real.

one developer. one archive. two 3D views. five languages.

**ARK-E · preserve what matters.**
