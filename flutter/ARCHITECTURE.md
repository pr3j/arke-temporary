# ARK-E Mobile — Architecture Notes

Working notes for the Flutter rebuild, kept alongside the code so decisions
survive across sessions. Update this as choices change.

## Scope

Only the three views that are actually reachable in the cleaned-up web app
get rebuilt: black hole landing, constellation, single-memory view — plus
their supporting modals (add memory, edit memory, gift, menu drawer, about,
custom-mood form). The web app's orphaned globe/timeline/chaos-view code was
never wired up there and isn't being ported.

## State management: Riverpod (no codegen)

`flutter_riverpod`, plain `StateNotifierProvider`/`Provider` — not
`riverpod_generator`. Reason: codegen needs `dart run build_runner build` to
verify, and there's no Flutter SDK in the sandbox this was written in to run
that check. Plain providers are just as correct with zero build-step risk.
Worth switching to codegen later once you can build locally, if you want the
extra ergonomics.

## Local storage: Hive, hand-written JSON, no generated adapters

Memories, replies, and custom moods are stored as JSON-encoded strings in
Hive boxes, keyed by id — not as native Hive objects via generated
`TypeAdapter`s (`hive_generator` has the same build_runner verification
problem as above). Each model has hand-written `toJson()`/`fromJson()`
(see `lib/models/`), and the repository does
`box.put(id, jsonEncode(memory.toJson()))` /
`Memory.fromJson(jsonDecode(box.get(id)))`.

Why Hive over a single JSON index file: editing one memory or adding one
reply only touches that one record, not a full read-modify-write-everything
cycle the way the web app's single `localStorage` blob does. That matters
more here since the archive can reasonably grow into the thousands of
memories over years of use (this is a "whole life" archive, per the
project's own pitch document).

## Photos: local files, not base64

**This is the one place the mobile data model deliberately differs from the
web app's `Memory`/`Reply` types**, and it's the single most important
architectural decision to keep straight, since it affects almost every
other file:

- Web: `Memory.photoUrl` / `Memory.thumbnailUrl` and `Reply.images[]` are
  base64 data URLs, because that's what fits naturally into a browser's
  `localStorage` string value.
- Mobile: `Memory.photoPath` / `Memory.thumbnailPath` and
  `Reply.imagePaths[]` are relative file paths under the app's own media
  directory (`getApplicationDocumentsDirectory()/media/`). Actual image
  bytes live on disk as real files, written once via `image_picker` +
  `flutter_image_compress`, then just referenced by path everywhere else.

Reasoning: keeping megabytes of base64 text in a JSON index that gets
parsed on every app launch is slow and memory-heavy on a phone in a way it
isn't for a single browser tab holding one archive in memory. Real files
are cheap to enumerate, and `Image.file()` streams them without a decode
step for the whole index.

### Keeping `.arke` archives compatible with the web app anyway

The web app's ZIP export (`useArkE.ts`'s `exportArchiveAsZip`) writes:

- `memories.json` — the full `Archive` object, **with base64 data URLs
  still embedded inline** in every `photoUrl`/`thumbnailUrl`/reply image.
- `images/` — the *same* images written out as separate files
  (`{memoryId}_photo.<ext>`, `{memoryId}_thumb.<ext>`,
  `{memoryId}_reply_{replyId}_{index}.<ext>`), purely so a human can browse
  the archive without running any app. Import on web ignores this folder
  entirely and only reads `memories.json`.

So the mobile repository's export/import needs a translation layer between
the local (file-path) shape and this wire (base64-embedded) shape:

- **Export**: for each local file path, read the bytes, base64-encode them,
  and build a `memories.json` byte-for-byte compatible with what the web
  app itself would produce. Also copy the same files into `images/` in the
  zip (already have them as files — no re-encoding needed, unlike the
  `memories.json` step).
- **Import**: parse `memories.json`. For each image, **prefer copying the
  matching file straight out of the zip's `images/` folder** (cheap, no
  base64 decode) and only fall back to decoding the base64 embedded in
  `memories.json` if the `images/` entry is missing — e.g. an archive
  someone hand-edited, or an older/different export that skipped the
  folder. Either way, the result is a local file path stored in Hive, same
  as anything created natively on-device.

This makes `.zip` archives fully interchangeable between the web app and
this app in both directions, despite the two using different in-memory
representations. Implemented in `lib/data/arke_repository.dart`'s
`_memoryToArchiveJson()` / `importArchiveFromZip()`.

## i18n: easy_localization, same JSON files as web

`easy_localization` loads nested JSON translation files with the same key
structure `i18next` uses on web, so `src/i18n/locales/*.json` copied over
into `assets/translations/*.json` mostly unchanged — same keys, same
nesting, same 5 languages (en/de/tr/fa/ar), same RTL handling for fa/ar.
(One real difference: `assets/translations/` has the `exportFailed`/
`importFailed` keys the web files were missing — see the Status section's
i18n entry for the bug this fixed in both places.)

## Typography

The web app uses the system monospace stack everywhere (`font-mono` in
Tailwind → `ui-monospace, "SF Mono", "Cascadia Mono", "Roboto Mono", ...`) —
no custom web font is loaded. Matching that: `lib/theme/` uses Flutter's
platform monospace via `fontFamilyFallback` rather than pulling in
`google_fonts`, keeping the same "system mono" look without adding an extra
dependency purely for typography.

## Resolved this session

- **A real bug, found by testing, not review.** RN's port of this app
  added real unit tests for `fetchOG`'s regex parsing
  (`arke_native/src/__tests__/fetchOG.test.ts`) — something this Flutter
  project has no way to run at all (no test runner set up, and more
  fundamentally, no SDK in this sandbox to run one with). Those tests
  caught that `_kDescA`/`_kDescB` in `lib/utils/link_utils.dart` only
  handled the name/property-before-content attribute order for a page's
  description meta tag — unlike the image extraction just above it, which
  already handled both orders. A page whose meta tag writes
  `content="..." name="description"` (a real, common attribute-order
  variant across different sites/CMSes) silently lost its description.
  Fixed here by adding `_kDescC`/`_kDescD` for the reordered case, mirroring
  `_kOgImageB`'s existing pattern — and the same fix was made in web's
  `fetchOG` (the original source both ports were built from) and in RN's
  version, so a description isn't randomly missing depending on which
  client happens to load a given link. Worth remembering: this project's
  hand-review-only verification is real but not equivalent to actually
  running code — this is a concrete instance of a bug hand-review missed
  that a five-minute test suite caught on the very first run.
- **Black hole / landing scene rendering.** Went with a variant of option
  (c) from below — not the black hole itself, but an original scene built
  from a cinematic "life review" brief the user provided (see
  `lib/widgets/life_review_scene.dart`'s header for the full writeup):
  memory-fragments-as-light bloom outward from a point into a constellation,
  hold, then collapse back — looping endlessly rather than playing once,
  since this is a screen the person returns to every launch. `CustomPainter`
  + radial-gradient "glow" circles, no blur `MaskFilter` (cheaper at this
  particle count), particle count scales gently with the person's actual
  memory count (90–260), a handful of particles tinted with their own
  archive's mood colors. No drag-to-orbit interaction (unlike web's
  `OrbitControls`) — deliberate: the scene is ambient/witnessed, not
  piloted, which is both truer to the brief and avoids reimplementing 3D
  camera controls on a 2D canvas. Options (a) and (b) below were not
  pursued — (c) got something real, performant, and on-brief shipped
  without the risk either of those carried.
- Resolved the "Known follow-up: IndexedStack" note further down this file
  — `LandingScreen` now takes an `active` flag, threaded from
  `app_shell.dart`'s `_stage == _Stage.landing` check, and
  `LifeReviewScene` stops both its `AnimationController`s (`_cycle`,
  `_pulse`) whenever it isn't the visible stage. The `IndexedStack` itself
  is unchanged (still preserves constellation scroll position etc.) — only
  the landing scene's own ticking is gated now.

## Not decided yet

- Whether the 3D constellation view gets a true 3D treatment on mobile too,
  or ships as the card-list layout the web app already uses on its own
  mobile breakpoint (which would be the pragmatic choice — that layout is
  already effectively "mobile-designed", and is what's actually built —
  see Status below).

## Status

- [x] `pubspec.yaml`
- [x] Models: `Mood`, `MemoryLocation`, `LinkPreview`, `Reply`, `Memory`
- [x] Theme (`lib/theme/app_colors.dart`, `lib/theme/app_text_styles.dart`)
      — added `white90` this session (title text on the landing scene
      matches web's literal `text-white/90`; every other opacity step
      already had a constant, this one just hadn't been needed yet).
- [x] `MediaStore` (`lib/data/media_store.dart`)
- [x] `MoodRepository` (`lib/data/mood_repository.dart`)
- [x] `ArkERepository` (`lib/data/arke_repository.dart`) — including the
      export/import translation layer. Worth knowing: while writing this,
      caught and fixed three real bugs before they shipped anywhere —
      (1) `updateMemory`'s old-file cleanup could delete a file still in use
      when photo and thumbnail shared one image, (2) `_compress` always
      named files `.webp` even when it had silently fallen back to JPEG,
      mislabeling the actual bytes on disk, (3) that same fallback case
      would've produced a `.zip` where a file's on-disk extension and its
      embedded mime type disagreed (`.jpg` file, `image/jpeg` in JSON),
      which would silently break re-import. All three are fixed — the mime
      subtype used in a photo's base64 data URL and the extension used for
      its `images/` filename in a `.zip` now both come from the single
      `MediaStore.mimeSubtypeFor()` source of truth, so they can't drift
      apart again.
- [x] Riverpod providers (`lib/providers/`) — `repository_providers.dart`
      (DI-via-override, see its header for why), `memories_provider.dart`,
      `mood_provider.dart`
- [x] i18n JSON files copied into `assets/translations/`. Also fixed a real
      bug found while wiring these up: `app.toasts.exportFailed` /
      `importFailed` were referenced in App.tsx but never defined in *any*
      of the 5 web locale files — a failed export/import would have shown
      the user a raw untranslated key. Fixed in **both** the web app (all 5
      `src/i18n/locales/*.json`, redelivered) and here, so the Flutter port
      doesn't carry the bug forward. Re-verified in this session: all 5
      Flutter translation files still have 100% key parity with their web
      counterparts (0 missing keys each), including every key the newly
      built screens below reference.
- [x] `main.dart` bootstrap — Hive.initFlutter(), opens both repositories,
      constructs MediaStore, wires it all into ProviderScope overrides,
      EasyLocalization + dark MaterialApp theme setup.
- [x] `lib/screens/app_shell.dart` — top-level stage machine (landing /
      constellation / memory), header chrome, modal layer (add-memory,
      menu, about, gift), all wired to real providers. Export uses
      `share_plus` to hand the `.zip` off to the OS share sheet (mobile
      equivalent of the web app's file-saver download); import uses
      `file_picker`. **Changed this session:** the memory stage now tracks
      a `String? _currentMemoryId` instead of a `Memory?` snapshot —
      `MemoryViewScreen` reads the live memory from `memoriesProvider` by
      id, so edits/replies made inside it are reflected immediately with
      no separate "keep currentMemory in sync" step needed (web needs a
      dedicated `useEffect` in `App.tsx` for exactly this; the id-based
      approach here doesn't need the equivalent). Also now wires up
      `GiftScreen` (new this session) as an overlay, triggered from
      `MemoryViewScreen`'s gift button.
- [x] `lib/widgets/menu_drawer.dart` — full port of App.tsx's MenuDrawer,
      including the language picker and reset-archive confirmation.
- [x] `lib/screens/about_modal.dart` — full port, using the real logo
      (`assets/images/logo_mark.png`) and the exact credit text/links the
      user specified (developer: github.com/mh3nj + mh3n.com · logo design:
      parsegan.com · sponsored by: dahgan.com). Verified this session
      against the freshly re-read web `App.tsx` — byte-identical credit
      groups, links, and copy; nothing to change.
- [x] `lib/widgets/toast.dart` — full port of ToastBar/toast(), same 3s
      auto-dismiss.
- [x] App icon configured (`flutter_launcher_icons` in pubspec.yaml,
      pointed at `assets/images/logo_icon.png`). Verified this session:
      the user re-uploaded both logo files (Asset_8.png/Asset_9.png) and
      they're byte-identical (md5) to what's already at
      `assets/images/logo_icon.png` / `logo_mark.png` — no update needed.
      **Still not run** — needs `dart run flutter_launcher_icons` with a
      real Flutter SDK, which this sandbox doesn't have.
- [x] `lib/screens/landing_screen.dart` + `lib/widgets/life_review_scene.dart`
      — **done this session**, replacing the plain-circle placeholder. See
      "Resolved this session" above for the full story. This was the last
      remaining placeholder screen — every screen in the app is now a real
      implementation.
- [x] `lib/screens/constellation_screen.dart` — **done this session.**
      Was a working card list with no search/filter; now has both, full
      port of web's `MobileView` (search box, filter-chip row incl. custom
      moods, result count + clear, empty-state vs no-matches-state
      messaging). Also fixed a real bug caught while rewriting it: the
      placeholder's `_MemoryCard` called `Image.file(File(memory.thumbnailPath))`
      directly on the *relative* path stored in the model — works by
      accident only if the CWD happens to be the media dir. Now goes
      through `MediaStore.fileFor()` like every other image in the app
      (`add_memory_modal.dart` already did this correctly; this was the
      one place that hadn't caught up).
- [x] `lib/screens/add_memory_modal.dart` + `lib/widgets/create_mood_form.dart`
      — real implementation, full port of AddMemoryModal.tsx/
      CreateMoodForm.tsx. Camera/gallery choice via `image_picker` (native
      mobile needs an explicit source; web's plain file input didn't) — new
      UI with no web equivalent, so it got new i18n keys
      (`addMemory.camera`/`photoLibrary`, all 5 languages) rather than
      hardcoded English, matching how seriously i18n is treated everywhere
      else in this app. Custom-mood edit/delete became a long-press action
      sheet (mobile has no hover state, unlike web's two hover-revealed
      icon buttons) — same two actions, touch-appropriate trigger. Two
      deliberate improvements over web, both documented in code comments:
      (1) the modal now owns its own close timing after save instead of
      racing the parent's immediate close — the "done" checkmark animation
      is actually visible now, where on web it's rarely seen; (2) deleting
      the currently-selected custom mood now resets selection to the
      default rather than leaving the memory pointing at a mood that no
      longer exists (a latent bug web has too, just not fixed there since
      it's out of scope for this rebuild).
- [x] `lib/screens/memory_view_screen.dart` — **done this session,**
      replacing the old photo+plain-text-only placeholder. Full port of
      `MemoryView.tsx`: mood badge, date, location, expand/collapse photo,
      views/reply counts, reply-to-self action bar, gift trigger, edit/
      delete via action sheet, and the full threaded-reply system below.
      New supporting files, all new this session:
  - `lib/utils/link_utils.dart` — `detectLink()`/`fetchOG()`, byte-for-byte
    logic port of web's regex-based link classification and the one
    documented network exception (api.allorigins.win OG scrape for a
    pasted generic link — see README's data-privacy table). Added `http`
    as a new pubspec dependency for this, the only new dependency this
    session.
  - `lib/widgets/rich_link_card.dart` — image/generic link cards render
    exactly as on web. YouTube/Vimeo is a **deliberate mobile adaptation**:
    web embeds an inline `<iframe>` on tap; this opens the video
    externally via `url_launcher` instead of adding a WebView dependency
    for one feature.
  - `lib/widgets/reply_composer.dart` — text + image attach (via
    `image_picker`, compressed immediately through `MediaStore` like
    everywhere else in this app rather than held as base64 until submit)
    + link attach (via `detectLink()`), shared across "reply to memory",
    "reply to reply", and "edit reply", matching web's one-component-three-
    uses design.
  - `lib/widgets/reply_card.dart` — recursive threading up to `maxDepth`
    (3), long-content collapse, image grid (tap for a fullscreen dialog),
    link previews. Web's hover-revealed "⋯" actions become a tap-to-open
    action sheet (same established pattern as custom-mood edit/delete).
  - `lib/screens/edit_memory_modal.dart` — full port of `MemoryView.tsx`'s
    `EditMemoryModal`: photo replace, story, mood (incl. custom-mood
    create/edit/delete), location.
- [x] `lib/screens/gift_screen.dart` — **new this session**, full port of
      `TheGift.tsx`. Recipient/message fields, font choice (mapped to
      Flutter generic font-family fallbacks — mono/sans/serif — since
      matching web's exact five options 1:1 would mean bundling font
      assets the web app itself doesn't ship either), text/accent color
      (swatch-picker bottom sheet, same pattern as `create_mood_form.dart`'s
      color picker), background style (dark/light/gradient), image fit
      (cover/contain/none). Two deliberate simplifications from web,
      documented in the file's header: (1) one `RepaintBoundary` capture
      instead of web's two-pass preview-then-download (the card is already
      live on-screen at full fidelity here, so a separate low-res preview
      pass shows nothing new); (2) shares the generated PNG via
      `share_plus` (already a dependency, used for archive export) instead
      of a browser-style file download, letting the person save to Photos,
      AirDrop it, etc.

Every file above marked done was cross-checked by hand against the actual
current web source (freshly re-read from the user's latest upload this
session, not from memory) and passed a manual review pass for import
correctness (every relative import resolved, every `package:` import
matched against `pubspec.yaml`, brace/paren balance), i18n key existence
(all 5 languages, 0 missing keys against every key referenced by the new
code), model field consistency, and RTL behavior. **No Dart/Flutter SDK is
available in this sandbox** — pub.dev isn't reachable from its network
allowlist even if the SDK itself were installed — so this manual pass is
still the only verification that exists. **Treat this whole project as
unverified until you can run `flutter pub get` and `flutter analyze`
locally — please report back whatever that turns up.** Previously-caught
RTL bugs (documented in earlier sessions): `MenuDrawer`'s edge border used
a physical `Border(left:)` instead of a `BorderDirectional(start:)`, and
the memory-view back arrow needed `matchTextDirection: true`.

## Next up

Every screen is now a real implementation — **Flutter's scope is
functionally complete**, pending the one thing this sandbox genuinely
cannot do: compiling it. Nothing further should be built here until that
happens.

1. **Run it for real.** `flutter pub get && flutter analyze`, then an
   actual device/simulator run, especially through: the landing scene's
   particle animation (performance on a real GPU, not just "looks
   reasonable in review"), the full add-memory → reply → edit → gift →
   export/import loop, and RTL (`fa`/`ar`) end to end. Report back whatever
   turns up — there will be things a hand-review across sessions can't
   catch.
2. **React Native rebuild** — not started at all yet, and per the user's
   explicit instruction, deliberately held until Flutter is fully done
   (i.e., now — modulo #1 above). Worth deciding once picked back up:
   mirror this same file-by-file order (data layer → screens in the same
   priority order used here), and whether to wait for #1's results first
   so any bugs #1 surfaces get designed around from the start rather than
   ported into a second codebase and found twice.
