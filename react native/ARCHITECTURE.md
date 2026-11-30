# ARK-E Mobile — React Native Architecture Notes

Working notes for the React Native rebuild, kept alongside the code so
decisions survive across sessions. Update this as choices change. Sibling
document to `arke_flutter/ARCHITECTURE.md` — read that one too; a lot of
the *reasoning* (why local files not base64, why per-record storage, why
only three screens) is identical across both mobile ports and isn't
repeated in full here where a shorter cross-reference will do.

Started 2026-08-22, after the Flutter rebuild reached feature-complete —
per the user's explicit instruction, RN work was deliberately held until
Flutter was fully done, so this project doesn't exist in a half-started
state alongside a half-started Flutter one.

## Scope

Same as Flutter: only the three views actually reachable in the cleaned-up
web app — black hole landing (reimagined as an original "life review"
particle scene, see below), constellation, single-memory view — plus their
supporting modals (add memory, edit memory, gift, menu drawer, about,
custom-mood form). The web app's orphaned globe/timeline/chaos-view code
isn't being ported here either.

## A real advantage this project has over the Flutter one: it actually compiles here

The sandbox this is being built in has no Flutter SDK and can't reach
pub.dev, so the Flutter port has only ever been hand-reviewed — never
compiled. `npmjs.org`/`registry.npmjs.org` **are** reachable here, so
`npm install` and, critically, `npx tsc --noEmit` both actually run. Every
`.ts`/`.tsx` file in this project should be added to a real `npx tsc
--noEmit` pass before being considered done, not just eyeballed — that's a
strictly stronger verification bar than the Flutter side could hold itself
to, and there's no excuse not to use it. (This still isn't the same as
running on a real device/simulator — type-checking catches a lot, but
nothing about actual runtime behavior, native module linking, or how
something looks.)

## Unit tests — a further real advantage, and proof it's worth it

Also unlike Flutter (no test runner ever set up there — no SDK to run one
with, in this sandbox), this project has real `jest`/`jest-expo` unit
tests (`src/__tests__/`), covering the logic most likely to have a subtle,
review-proof bug: `lifeReviewMath.ts`'s animation phase boundaries
(checked against values worked out by hand from Flutter's original
numbers — bloom/hold/collapse timing, the pull-back envelope),
`linkUtils.ts`'s `detectLink`/`fetchOG` (real sample URLs, mocked-`fetch`
HTML fixtures), `lifeReviewMotes.ts`'s particle-count scaling, and
`moodRepository.ts`'s `slugify`. Run with `npm test`.

This isn't hypothetical value: the very first run of `fetchOG`'s tests
caught a real bug — `DESC_A_RE`/`DESC_B_RE` only handled the
attribute-before-content HTML ordering for a page's description meta tag,
unlike the image extraction two lines above it, which already handled
both orderings. A `content="..." name="description"` tag (a real,
common ordering on plenty of sites) silently lost its description. Fixed
here (added `DESC_C_RE`/`DESC_D_RE`), and the same fix was ported back to
web's `fetchOG` (the original source both mobile ports were built from)
and to Flutter's `link_utils.dart`, so the bug doesn't linger on two of
the three platforms while looking fixed on this one. Also cleaned up a
related small leak the tests surfaced: `fetchOG`'s 5-second abort timer
was only ever cleared on the success path — a rejected `fetch` or invalid
JSON response left it dangling. Now cleared in a `finally`, same fix
applied to web's version (which had the same gap, worse even — it never
stored the timer id at all, so it could never clear it under any
outcome).

The lesson worth keeping in mind for whatever comes after this file's
"Next up" list: hand-review is real verification, but it is not the same
as running code, and this is a concrete instance of a bug hand-review
missed on three separate occasions (once per platform) that a five-minute
test suite caught on its first run.

## State management: Zustand

Chosen over Redux (too much ceremony for an app this size), plain Context
(harder to compose derived state like `hasMemories` efficiently as the
store grows), and Recoil (less actively maintained). Zustand's hook-based
API (`useMemoriesStore()`) is the closest ergonomic match to how Riverpod's
providers read in the Flutter port and how `useArkE()`/`useMoods()` read on
web — a component just calls the hook, no context provider wrapping needed
at the tree root.

## Local storage: MMKV, hand-written JSON, one key per record

Same reasoning as Flutter's Hive choice (see that file's section) — one
`react-native-mmkv` instance per collection (`memories`, `custom_moods`),
one key per record (memory id / mood value), value = `JSON.stringify(...)`.
Editing one memory only touches that one key, not a full
read-modify-write-everything cycle the way web's single `localStorage` blob
needs.

One genuine simplification over Flutter: Hive's `Box.open()` is async, so
the Flutter port needs a dedicated file
(`providers/repository_providers.dart`) just to thread already-opened
repository instances into the provider graph before `runApp`. MMKV opens
synchronously, so `src/data/arkeRepository.ts` and `moodRepository.ts` are
just plain function exports backed by a module-level `MMKV` instance —
usable immediately on import, no async-init-then-override step. See
`src/state/memoriesStore.ts`'s header for where this shows up concretely.

## Photos: local files, not base64

Identical decision and reasoning to the Flutter port — see
`arke_flutter/ARCHITECTURE.md`'s section of the same name. `Memory.photoPath`
/ `thumbnailPath` and `Reply.imagePaths[]` are relative paths under the
app's own media directory (`FileSystem.documentDirectory + 'media/'`), not
base64 data URLs. Real files, written once via `expo-image-picker` +
`expo-image-manipulator`, referenced by path everywhere else.

Compression numbers are byte-for-byte the same as web's
`useCompression.ts` "mobile" branch and Flutter's port: 800px longest edge
/ quality 0.7 for the master image, 300px / 0.7 for the thumbnail, WebP
attempted first with a JPEG fallback (and a raw-copy fallback below that).
See `src/data/mediaStore.ts`'s header for the one real bug this pattern can
introduce if handled carelessly (mislabeling a JPEG-fallback file's
extension as `.webp`) — already avoided here the same way it was fixed in
Flutter, by deriving the mime subtype and the file extension from one
single source of truth (`mimeSubtypeFor`) rather than assuming.

## Archive export/import: directory-based zip, not an in-memory Archive object

The one place the RN port's *mechanics* genuinely differ from Flutter's,
not just its syntax: Dart's `archive` package builds a zip from an
in-memory byte model (`Archive`/`ArchiveFile` objects, encoded all at
once). `react-native-zip-archive` (the RN equivalent used here) works on
real directories on disk instead — `zip(sourceDir, targetZipPath)` /
`unzip(sourceZipPath, targetDir)`.

So `exportArchiveAsZip()` in `src/data/arkeRepository.ts` stages
`memories.json` + an `images/` folder in a temp cache directory first, then
zips that whole directory — rather than assembling an `Archive` object in
memory the way Flutter's does. Same end result: byte-identical
`memories.json` structure (same keys, same nesting, images embedded as
base64 data URLs under `photoUrl`/`thumbnailUrl`/`images`), same
`images/<id>_photo.<ext>` naming convention inside the zip. A `.arke`
archive exported from web, Flutter, or this RN app should all be mutually
importable — that interoperability is load-bearing for the whole "your
memories, not a platform's" pitch, so any future change to this format
needs to be made in all three places at once, and re-verified against a
real cross-export/import round trip once there's a way to actually run
this.

## i18n: reused directly, not re-authored

Unlike Flutter (which had to move to a different library, `easy_localization`,
entirely), this reuses the *exact same* JSON translation files as web —
copied verbatim into `src/i18n/locales/` — and the same underlying library
web already uses, `i18next`/`react-i18next`. This is the one part of the
whole three-way rebuild where "port" really does mean "reuse directly."
`expo-localization` detects the device's language at startup, same role
`navigator.language` plays on web.

**RTL is not solved yet.** fa/ar render right-to-left on web (`dir="rtl"` +
CSS logical properties) and in Flutter (`Directionality`/`*Directional`
widgets, handled per-widget, no OS-level flag). React Native's RTL support
is more centralized and more disruptive: `I18nManager.forceRTL()` flips
*all* `flexDirection: 'row'` layouts app-wide and needs an app reload to
take effect — there's no "just mirror this one widget" opt-in the way
Flutter's `BorderDirectional`/`matchTextDirection` allowed. `src/i18n/index.ts`
exports `RTL_LANGUAGES` for whatever screen ends up handling the language
picker to use, but the actual reload-prompt flow isn't built yet. Worth a
deliberate pass once screens are being built — likely: on switching to/from
an RTL language, show a "restart to apply" prompt (a very common pattern in
production RN apps for exactly this reason) rather than trying to force a
live remount.

## Rendering: Skia via `@shopify/react-native-skia`, not `CustomPainter`

The Flutter port's landing scene uses `CustomPainter`/`Canvas` — RN's
closest equivalent (a real, GPU-accelerated 2D canvas, actively
maintained, works with an Expo dev client) is `@shopify/react-native-skia`.
Not built yet this session (see Status) — when it is, it should port the
exact same particle/phase math from
`arke_flutter/lib/widgets/life_review_scene.dart` (the bloom → hold →
collapse timing curves, the mote generation, the central breathing point)
rather than re-deriving it from the original cinematic brief a second
time, so the two mobile apps' landing scenes actually look and feel the
same, not just similar in concept. That file's header has the full
reasoning for what's being rendered and why (an original "life review"
scene inspired by a brief the user wrote, not a literal 3D black hole
port, looping continuously rather than playing once) — that reasoning
applies unchanged here.

## Gift-card image generation: `react-native-view-shot`

RN equivalent of Flutter's `RepaintBoundary` + `toImage()` — captures a
`View` subtree to a PNG file, then handed to `expo-sharing` the same way
Flutter hands its capture to `share_plus`. Not built yet.

## Navigation: React Navigation native-stack (planned, not yet wired up)

Web/Flutter both use a hand-rolled stage enum (landing → constellation →
memory) with modals as conditionally-rendered overlays, not real routes.
For RN, planned approach is `@react-navigation/native-stack` for the three
main stages specifically *because* it gets native Android back-button /
iOS swipe-back handling for free — hand-rolling that correctly is a common
source of subtle bugs, and it's cheap to add properly from the start rather
than retrofit later. Modals (add-memory, edit-memory, gift, menu, about)
stay as local-state overlays, not routes — same as both other platforms,
since they were never URL-addressable on web either. `expo-router` is
listed in `package.json` but not yet wired as the app's entry point (still
`node_modules/expo/AppEntry.js`) — that switch, plus the actual `app/`
directory structure, is part of "build the screens," not this session.

## Status

- [x] `package.json` — full intended dependency set declared up front (Expo
      SDK 52, Skia, Reanimated/gesture-handler/screens (for future
      navigation), MMKV, zip-archive, view-shot, image-picker/manipulator,
      i18next/react-i18next, zustand, react-native-uuid), matching how
      Flutter's `pubspec.yaml` declared its full set in session 1 even
      before every screen existed. `npm install` verified clean (954
      packages).
- [x] `tsconfig.json` — strict mode on, `@/*` path alias to `src/`.
- [x] Models (`src/models/types.ts`) — `Memory`/`Reply`/`LinkPreview`/
      `MoodDefinition`/`MemoryLocation`, plus the distinct `Archive`/
      `ArchiveMemory`/`ArchiveReply` wire-format types (kept separate from
      the in-app shape on purpose — see that file's header — so the two
      are never accidentally conflated the way a single shared type could
      invite).
- [x] Theme (`src/theme/colors.ts`, `textStyles.ts`) — same opacity-step
      palette as Flutter's `AppColors`, same "no bundled font, system
      monospace only" philosophy as both other platforms.
- [x] `src/data/mediaStore.ts` — compression, file I/O, base64 bridging.
- [x] `src/data/moodRepository.ts` — default + custom moods, same slugify
      rule as web/Flutter.
- [x] `src/data/arkeRepository.ts` — full CRUD, cascading reply delete,
      export/import. See "Archive export/import" above for the one place
      this genuinely works differently from Flutter's version, mechanically.
- [x] `src/state/memoriesStore.ts`, `moodsStore.ts` — Zustand wrappers.
- [x] `src/i18n/` — i18next setup + web's translation JSON files copied in
      verbatim (all 5 languages).
- [x] **All of the above passes `npx tsc --noEmit` with zero errors** —
      real compiler verification, not just hand-review. Re-run this after
      every future change to anything under `src/`; there's no reason for
      this project to ever carry a type error into a session boundary the
      way the Flutter one has no choice but to risk.
- [x] App entry point (`App.tsx`) + navigation scaffold
      (`src/navigation/RootNavigator.tsx`, React Navigation native-stack,
      three routes: Landing/Constellation/MemoryView). i18next initialized
      as a side effect of importing `src/i18n`, dark status bar,
      `GestureHandlerRootView` + `SafeAreaProvider` wrapping. No loading
      gate needed before the navigator renders — see "Local storage"
      above for why. `babel.config.js` (reanimated plugin) and `app.json`
      (Expo config, dark background, image-picker permission strings)
      added alongside.
- [x] `AddMemoryModal` (`src/components/AddMemoryModal.tsx`) +
      `CreateMoodForm` (`src/components/CreateMoodForm.tsx`) — real
      implementations, full port of both other platforms' versions. Camera/
      gallery choice via `expo-image-picker` + a new `BottomSheet` primitive
      (`src/components/BottomSheet.tsx` — RN has no built-in
      `showModalBottomSheet` equivalent, so this is now the shared sheet
      component every future modal/action-sheet in this app should reuse,
      not just AddMemoryModal's). Custom-mood edit/delete uses `Alert.alert`
      (RN's standard native confirm/action dialog) rather than a themed
      custom sheet — a reasonable platform-native trade-off, flagged here
      since it's a slightly different choice than Flutter's themed
      `AlertDialog`/action-sheet-for-everything approach.
- [x] `ConstellationScreen` (`src/screens/ConstellationScreen.tsx`) — real
      implementation, not a placeholder: search, mood filter chips, card
      list (`FlatList`), empty state, wired to `AddMemoryModal`. Built
      alongside `AddMemoryModal` specifically because together they're
      enough to exercise the whole data layer end to end (add a memory,
      see it appear, filter for it) — the same "prove the foundation
      actually works" motivation, not just screen-count progress.
- [x] `LandingScreen` (`src/screens/LandingScreen.tsx`) — was a thin
      placeholder (just `hasMemories` + an enter button); now the real
      implementation, wired to `LifeReviewScene` (see below) plus the
      menu button and `AppMenu`.
- [x] `MemoryViewScreen` (`src/screens/MemoryViewScreen.tsx`) — **done this
      session**, replacing the earlier photo+story-only placeholder. Full
      port: mood badge, date, location, expand/collapse photo, views/reply
      counts, reply-to-self action bar, gift trigger, edit/delete via
      action sheet, and the full threaded-reply system. New supporting
      files, all this session:
  - `src/utils/linkUtils.ts` — `detectLink()`/`fetchOG()`, direct port of
    Flutter's/web's regex-based link classification and the one documented
    network exception (`api.allorigins.win` OG scrape). Uses the platform's
    built-in `fetch`/`AbortController` — no new dependency needed here,
    unlike Flutter which added the `http` package for this.
  - `src/components/RichLinkCard.tsx` — image/generic link cards render as
    on web. YouTube/Vimeo opens externally via RN's built-in `Linking` API
    (simpler than Flutter's version, which needed the separate
    `url_launcher` package for this) rather than embedding inline.
  - `src/components/ReplyComposer.tsx` — text + image attach (compressed
    immediately via `mediaStore`, not held as base64) + link attach, shared
    across "reply to memory" / "reply to reply" / "edit reply."
  - `src/components/ReplyCard.tsx` — recursive threading to `maxDepth` (3),
    long-content collapse, image grid with a fullscreen tap-to-view modal,
    link previews. Web's hover-revealed "⋯" actions become a `BottomSheet`
    action sheet.
  - `src/components/EditMemoryModal.tsx` — photo replace, story, mood
    (incl. custom-mood create/edit/delete), location.
  - `src/components/ToastOverlay.tsx` + `src/state/toastStore.ts` — needed
    for reply-added/updated/deleted and memory-updated/forgotten feedback;
    didn't exist before this screen needed them. Mounted once at the root
    in `App.tsx`.
- [x] `GiftScreen` (`src/components/GiftScreen.tsx`) — **done this
      session**, full port of `TheGift.tsx`. Recipient/message, font choice
      (single `fontFamily` per platform via `Platform.select`, not a
      fallback list — see that file's header), text/accent color
      (swatch-picker `BottomSheet`, same pattern as `CreateMoodForm`'s),
      background style, image fit. Uses `react-native-view-shot` (already
      a declared dependency) to capture the live card + `expo-sharing` to
      hand the PNG to the OS share sheet — same two simplifications over
      web's two-pass html2canvas approach that Flutter's version
      documents. Wired into `MemoryViewScreen` as a local-state overlay,
      same as `EditMemoryModal`.
- [x] The Skia life-review scene for `LandingScreen`
      (`src/components/LifeReviewScene.tsx`) — **done this session**.
      Number-for-number port of Flutter's `life_review_scene.dart` phase
      math, split into its own files for clarity: `src/utils/lifeReviewMath.ts`
      (the bloom/hold/collapse timing curves, pull-back, all marked
      `'worklet'` so they run on the UI thread inside Reanimated
      `useDerivedValue`s — same mechanism that lets ~90-260 animated
      particles update every frame without touching the JS thread) and
      `src/utils/lifeReviewMotes.ts` (mote generation, same warm-dominant
      palette, same archive-size-scales-particle-count touch). Rendering
      itself necessarily differs from Flutter's imperative `CustomPainter`
      (Skia's React API is declarative) — each mote is its own tiny
      component with a soft outer glow (`BlurMask`, cheaper here than
      Flutter's radial-gradient shader at this particle count) plus a
      crisp core circle, same two-layer look. One genuine simplification,
      not a missing feature: Flutter needed an explicit `active` prop to
      pause its animation when `IndexedStack` kept this screen mounted in
      the background; React Navigation's native-stack fully unmounts
      `LandingScreen` on `navigation.replace`, tearing down the whole
      Canvas automatically — nothing to explicitly pause here. This was
      the single remaining screen-level gap versus Flutter; **RN now has
      every screen Flutter has.**
- [x] `MenuDrawer` (`src/components/MenuDrawer.tsx`) + `AboutModal`
      (`src/components/AboutModal.tsx`) — **done this session**. Add
      memory, export/import (`expo-document-picker` +
      `arkeRepository`'s zip functions + `expo-sharing`), back-to-landing,
      language picker (`i18n.changeLanguage`), reset-archive confirmation,
      about credits — same content as Flutter's, confirmed correct
      already, not re-decided here. Logo assets (`Asset_8.png`/
      `Asset_9.png`, confirmed byte-identical to Flutter's copies) copied
      into `assets/images/`.
  - New this session, not present in the plan before: `AppMenu.tsx`, a
    host component wiring `MenuDrawer` + `AddMemoryModal` + `AboutModal` +
    the export/import/reset handlers together in one place. Neither web
    nor Flutter needed an equivalent file — they each have exactly one
    app-shell root to put this logic in. RN's per-screen stack navigation
    doesn't have that one shared root, so without `AppMenu` this logic
    would've had to be duplicated three times (Landing, Constellation,
    MemoryView all need a working hamburger menu). Worth knowing about if
    a menu-related bug ever needs fixing — fix it once, here.
  - **RTL gap made concrete**: switching to fa/ar in the language picker
    now actually works (strings translate), but confirmed by building this
    that it does NOT mirror the drawer to the left side, or anything else
    on screen — `MenuDrawer.tsx`'s header documents this plainly. This was
    a known gap before (see "i18n" section above); now there's a first
    real, visible instance of it.
- [x] App icon (`app.json`'s icon/splash config) — wired up this session
      to the now-present logo assets (`logo_icon.png` for the main icon,
      `logo_mark.png` — transparent background — for Android's adaptive
      icon foreground).

Every file above marked done passes `npx tsc --noEmit` with zero errors —
**37 files, the entire project**, real compiler verification the same way
every session's work has been checked here. **RN's screen coverage now
matches Flutter's exactly**: landing, constellation, memory view (full
reply system), add/edit memory, gift, menu, about — nothing left unbuilt.
- [x] Unit tests (`src/__tests__/`, `npm test`) — **added this session**,
      see "Unit tests" section above for what's covered and the real bug
      (+ a related timer-leak cleanup) they caught and got fixed across
      all three platforms on their first run. 49 tests, all passing.

## Next up

1. The RTL gap flagged above — decide and build the restart-prompt flow
   `src/i18n/index.ts` describes, now that there's a concrete place
   (the language picker inside `MenuDrawer`) it needs to live.
2. More unit tests, if there's appetite — `arkeRepository.ts`'s cascading
   reply delete and the archive export/import round-trip are the next
   highest-value targets, but need `expo-file-system`/`react-native-mmkv`
   mocked rather than testing pure functions directly like the current
   suite does. Untried so far.
3. Once there's something to actually run: get this onto a real device or
   simulator (`npx expo prebuild` then a dev client build — this project's
   native modules mean it can't run in plain Expo Go). That closes the one
   verification gap neither `tsc` nor unit tests can: does it actually
   look and behave right, and do the native modules (MMKV, Skia, zip-
   archive, view-shot) actually link and work together on a device.
