# Loom — Complete Feature, UI & UX Catalog

> A structured reference of every feature, screen, UI component, UX pattern, interaction, animation, and accessibility behavior in the Loom codebase.
>
> Generated from a full read of `App.tsx`, all files under `src/`, and the project configuration. No runtime code was modified by this document.

---

## Table of contents

1. [Project at a glance](#1-project-at-a-glance)
2. [Product feature catalog](#2-product-feature-catalog)
3. [Domain model, data & utilities](#3-domain-model-data--utilities)
4. [Screens](#4-screens)
5. [Design-system & infrastructure components](#5-design-system--infrastructure-components)
6. [Feed UI components](#6-feed-ui-components)
7. [Video system](#7-video-system)
8. [Discover components](#8-discover-components)
9. [Grid & access components](#9-grid--access-components)
10. [Auth, create & drop composers](#10-auth-create--drop-composers)
11. [Profile & creator components](#11-profile--creator-components)
12. [Plain comment components](#12-plain-comment-components)
13. [App-level state machine & UX arbitration](#13-app-level-state-machine--ux-arbitration)
14. [Legacy / orphan files](#14-legacy--orphan-files)
15. [Appendix: source file index](#15-appendix-source-file-index)

---

## 1. Project at a glance

**What it is:** A client-side React Native + Expo application (Expo 58, React 19, RN 0.88, Reanimated 4, `react-native-gesture-handler` 3, `expo-blur`, `expo-linear-gradient`, `expo-haptics`, `expo-clipboard`, `expo-splash-screen`, `expo-system-ui`, Plus Jakarta Sans) that runs on iOS, Android and Web. There is **no backend** — `App.tsx` holds a mutable in-memory "database" (`channelsState`) and one auth flag (`user === null` means Guest Mode). Every action is handled locally and routed through a centralized state machine.

**Configuration (`app.json`):** Portrait orientation, dark user-interface style, new architecture enabled, edge-to-edge Android, tablet support on iOS, Metro bundler for web.

**Application shell:** `GestureHandlerRootView → SafeAreaProvider → LoomAppContent`. On web the root viewport uses `height: 100dvh; overflow: hidden; position: relative`. `StatusBar` is light, native system UI background is obsidian, and the native splash is held until the five Plus Jakarta Sans font weights finish loading.

**Persistent tabs:** `PersistentTabScene` keeps the Home, Discover and Profile scenes permanently mounted. Tab switching is a **120 ms GPU opacity fade** (`Easing.out(Easing.quad)`; native driver on device, `willChange`/`backfaceVisibility` hints on web) that preserves scroll offsets. Inactive scenes receive `pointerEvents: none`, `accessibilityElementsHidden`, `importantForAccessibility: 'no-hide-descendants'`, and on web `visibility: hidden` after the fade. The `create` tab is **not a screen** — it opens `CreateLoomModal` (or the auth sheet for guests).

**Design language:** Obsidian canvas `#09090B`; translucent charcoal "glass" surfaces `rgba(18,18,22,0.58–0.84)` with 12–22 % white borders; coral accent `#FF4F2B` / `#FF7A59`; Plus Jakarta Sans in five weights; pill radii up to `999`; native blur on iOS and CSS `backdrop-filter` on web (solid translucent fallback inside overlays and on Android); GPU-composited transforms only; light haptics on meaningful taps (no-op on web).

**Seed data scale:** 8 Looms, 55 Drops, 5 plain comments, 22 known creators, 7 mock followers, 2 initial followed creators (`@rafiq`, `@nadia`), 2 initial tune-ins (`cta-workspace`, `cta-city`), 3 initial recent searches.

---

## 2. Product feature catalog

| # | Feature | Description |
|---|---|---|
| 1 | **2D Home feed** | Vertical pages are CTA "Looms"; horizontal pages within each are that Loom's Drops. Trending / Fresh / Tuned In feed scopes. |
| 2 | **Sparks** | Upvote Drops and comments; the state feeds views and metrics. Guests are routed through JIT auth and the Spark is applied automatically afterwards. |
| 3 | **Follow creators / Tune into Looms** | Two distinct relationship vocabularies with dedicated button components; both JIT-gated and reflected across every surface. |
| 4 | **Quick Drop** | Compose a Photo / Reel / Video / text Drop into an existing Loom using a unified composer with a simulated camera and gallery. |
| 5 | **Create Loom (CTA Architect)** | Two-step wizard: design the prompt (title, instruction, category, access, duplicate detection) → seed Drop #1 → publish a new Loom into the Fresh feed. |
| 6 | **CTA Grid Destination** | Full-screen collection page with sorting, format and near-me filters, a two-column visual grid, and a bottom dock whose CTA adapts to drop-access eligibility. |
| 7 | **Reading view** | Distraction-free full-text Drop reader with inline media and a compact action bar. |
| 8 | **Fullscreen video "cinema"** | Speed cycling (1× / 1.25× / 1.5× / 2×), ±10 s double-tap edge skip, scrubbing, mute, auto-hiding controls, and playback sync back to the inline player. |
| 9 | **Media preview** | Full-screen photo/reel preview with Ken Burns motion and a reel scrubber. |
| 10 | **Plain Comments** | Flat text / photo / GIF comments on any Drop; inline media thumbnails with a lightweight preview; comment sparks; live count sync across feed, collection viewer and reading view. |
| 11 | **Discover** | Dual-entity (Looms + creators) search with exact/fuzzy matching, categories, recent searches, curated rails, a rotating "Worth Exploring" stream, dismissals and "See all" catalogues. Includes a zero-dead-end "Launch as Loom" funnel. |
| 12 | **Profile hub** | My Looms / My Drops / Tuned In segments, creator metrics, share, settings, following list and insights. Guest and empty-preview states are supported. |
| 13 | **Creator profiles** | Public profile modal with Looms/Drops tabs and an internal drop viewer; elevated above the Comments sheet when opened from a comment. |
| 14 | **Drop access control** | Everyone / Followers only / Selected followers (whitelist), edited in a dedicated sheet. Viewing, Sparking, Sharing and Tuning In remain public. |
| 15 | **Just-In-Time auth** | Nine deferrable action types; Google one-tap or mock phone → OTP; the original action is replayed automatically after sign-in. |
| 16 | **Sharing & deep links** | Clipboard links for CTA, Drop, profile and invite; simulated shared-link jump; toasts with a Share action. |
| 17 | **QA / demo tools** | Guest-mode toggle, empty-profile preview, splash replay and deep-link simulation in Profile Settings. |
| 18 | **Guest mode** | Toggle from signed-in `@you` (Arif Hasan) to guest; relationship data is masked and JIT gates become active. |

---

## 3. Domain model, data & utilities

### 3.1 Core types (`src/types/loom.ts`)

**Unions:** `FeedTab` (`trending | fresh | tuned_in`), `AppTab` (`home | discover | create | profile`), `FormatRule` (`Photo | Reel | Text Status | Story Text | Mixed` — the architect's seed format, never a restriction on replies), `DropKind` (`photo | video | reel | text_status | story_text`), `MediaPickerKind`, `CtaCategory` (`Trending | Fun | Lifestyle | Opinion | City`), `DropAccessMode` (`everyone | followers | selected`), `DropReplyAccessMode` (`everyone | followers | off`), `DiscoverTabFilter`, `DiscoverCatalogueSectionKey`.

**Interfaces:**
- `LoomUser` — handle, displayName, tagline, baseFollowersCount, initials, avatarColor, city, authMethod (`google | phone`).
- `CtaChannel` — id, title, instruction, category, architectHandle, dropAccess + allowedDroppers, formatRule, baseDropsCount, baseViewsCount, tunedInCount, totalDropsLabel, heroActionLabel, baseMomentumCount, momentumText, trendingRank, freshRank, drops[].
- `DropItem` — id, kind, author (`DropAuthor`), timeAgo, sparks, views, unified text/media fields, legacy capture fields (`imageUrl`, `videoDurationSec`, `statement`, `moodPill`, `headline`, `readTimeLabel`), three-stop `backdropGradient`, `comments[]`.
- `DropComment` / `CommentDraft` — flat comment identity, optional text, optional photo/GIF media (`mediaType: 'photo' | 'gif' | null`, `mediaUrl`), sparks, `createdAt`. No nesting, no branches.
- `PendingAuthAction` — a nine-variant discriminated union: `drop`, `spark`, `create`, `profile`, `follow`, `follow_to_drop`, `tune_in`, `reply`, `spark_reply`.

### 3.2 Seed data

- `DEFAULT_SIGNED_IN_USER`: handle `@you`, **Arif Hasan**, city Dhaka, initials `AH`, coral avatar, 1,200 followers, tagline *"Starting prompts & collecting midnight stories."*, `authMethod: 'google'`.
- `CTA_CHANNELS` (8 Looms): `cta-vibe` (WHAT'S YOUR VIBE RIGHT NOW?, Fun, `@rafiq`, Mixed, 18.4k drops), `cta-city` (10-SEC CITY VIEW, City, `@mateo_v`, Reel, 11.4k), `cta-status` (CURRENT STATUS IN 1 LINE, Lifestyle, `@nadia`, Text Status, 15.1k), `cta-workspace` (SHOW YOUR WORKSPACE, Lifestyle, `@you`, Photo, 14.2k), `cta-opinion` (UNPOPULAR OPINION, Opinion, `@sara_dev`, Story Text, followers-only, 18.9k), `cta-coffee` (LATE NIGHT COFFEE, Lifestyle, `@you`, Mixed, 3.8k), `cta-lesson` (1-LINE LIFE LESSON, Opinion, `@you`, Text Status, 920), `cta-studio` (LATE NIGHT STUDIO, Lifestyle, `@maya.desk`, Mixed, selected droppers `@nadia`/`@tanvir`/`@maya.ux`, 640).
- Five plain comments are seeded across three Drops: text-only comments, one photo comment and one GIF comment (plus a text comment on the enterprise video Drop).
- `creatorProfiles.ts`: 22 known creators with taglines, followers, cities, tag arrays and avatar/cover URLs; `resolveCreatorProfile` synthesizes profiles for unknown handles found in Drops; `buildDiscoverCreatorsDirectory` computes follower/reach/Loom/Drop counts.
- `mockCaptureAssets.ts`: rear/front lens scenes, 6 photo gallery options, 4 vertical reel clips, 5 landscape video clips and one recorded gallery sample.

### 3.3 Utilities

| File | Responsibility |
|---|---|
| `dropAccess.ts` | `getChannelDropAccess`, `canUserDropIntoLoom` (architect + everyone always allowed; followers/selected require sign-in and membership), restriction reason and label formatters. |
| `ctaMatcher.ts` | Duplicate-CTA detector: five action starter chips, per-channel keyword synonyms, stop words and `findSimilarLiveCtas` scoring with title/keyword/instruction weights (skips invite-only channels unless the user is allowed). |
| `discoverSearch.ts` | Levenshtein fuzzy search: exact Loom/Creator scores up to 1000, similar scores with weighted fields plus popularity boost, highlight ranges, and `buildForYouEntries` interleaving up to eight items rotated by a refresh seed. |
| `dropContent.ts` | `resolveDropContent`: layout `text_only | media_first | text_with_media`, long-text flags, badge label (`PHOTO`/`VIDEO`/`REEL`/`POST`/`STATUS`), duration/aspect fallbacks and legacy headline title-casing. |
| `format.ts` | `formatSparkCount` (comma grouping), `formatCompactCount` (18.4k), `formatDurationMMSS`. |
| `haptics.ts` | `triggerLightHaptic`, `triggerMediumHaptic`, `triggerSelectionHaptic`; no-op on web. |
| `profileMetrics.ts` | Per-drop and per-Loom view computation and `computeCreatorInsights` (reach, views, tuned-in crowd, sparks, Looms/Drops counts). |

### 3.4 Theme tokens (`src/theme/tokens.ts`)

- `COLORS` (19): `obsidian #09090B`, `obsidianElevated #111115`, `obsidianScrim rgba(9,9,11,0.92)`, `glassSurface rgba(18,18,22,0.58)`, `glassSurfaceSheet rgba(18,18,22,0.72)`, `glassSurfaceStrong rgba(18,18,22,0.84)`, `glassBorder rgba(255,255,255,0.12)`, `glassBorderStrong rgba(255,255,255,0.22)`, `coral #FF4F2B`, `coralGlow #FF7A59`, `coralSoft rgba(255,79,43,0.16)`, `coralBorder rgba(255,122,89,0.45)`, `white`, `zincLight #E4E4E7`, `zincMuted #A1A1AA`, `zincDim #71717A`, `liveGreen #22C55E`.
- `FONTS` (5): PlusJakartaSans 400/500/600/700/800.
- `SPACING`: `xs 4`, `sm 8`, `md 12`, `lg 16`, `xl 20`, `xxl 24`.
- `RADII`: `sm 8`, `md 14`, `lg 20`, `xl 26`, `pill 999`.
- No shadow/timing tokens exist; durations and shadows are literals at their call sites.

---

## 4. Screens

### 4.1 HomeFeedScreen — primary consumption surface

A bounded 2D nested pager. The vertical `FlatList` pages Looms (`pagingEnabled`, `snapToInterval={feedHeight}`, fast deceleration, `disableIntervalMomentum`, `nestedScrollEnabled`, `directionalLockEnabled`, `getItemLayout`, `windowSize=9`); each row contains a horizontal `FlatList` paging that Loom's Drops. Each Drop is a `DropCanvasCard`. A remembered drop index is kept per channel (`dropIndicesByCta`) and re-synced on viewport/tab/row activation.

**Overlay chrome:**
- `TopOverlayHeader` — brand mark, segmented feed switch, CTA context banner, drop progress segments.
- `HorizontalPeekCue` — first-load "Swipe · n/N" pill.
- `RightMicroRail` — Spark / Comments / Share for non-video drops.
- `HeroCtaDock` — full-width coral CTA with momentum line.
- Empty Tuned-In state — glass card *"Your Tuned In stream is quiet"* with a Browse Trending button.

**Interactions:** vertical/horizontal paging with haptics on index change; web wheel bridge (24 px accumulator + 300/340 ms lock), click-and-drag with 8 px axis detection and flick thresholds, snap disabled during drag, 280 ms tap suppression; web arrow-key fallback (left/right Drops, up/down channels). Video scrubbing disables both scroll axes. `channelFocusSignal` supports cross-tab/drop jumps; splash replay nudges the feed.

**Props:** `insets`, `navHeight`, `isFocused`, `splashFinished`, `splashReplayKey`, `activeAppTab` (declared but unused), `channelsData`, `sparkedMap`, `followedCreators`, `tunedInLoomIds`, `currentUserHandle`, `isOverlayOpen`, `isMuted`, `onToggleMute`, `videoSyncSignal`, `channelFocusSignal`, plus callbacks for spark, grid, tune-in, follow, creator profile, reading, media preview, comments, own-video menu, fullscreen video and toast.

### 4.2 DiscoverScreen — dual-entity catalogue and search

Sticky header (`rgba(9,9,11,0.96)`) with a search field (*"Search Looms, topics, or @creators..."*), clear button, and either category chips (All, Trending, Fun, Lifestyle, Opinion, City) or result filters (All / Looms / Creators).

When idle: Recent Searches (removable chips + Clear), **"Looms to Tune Into"** rail, **"Architects & Creators"** rail (both with "See all"), and **"Worth Exploring"** with a rotating Refresh button and alternating Loom/Creator rows. When searching: **"Exact Matches"** with highlighted labels and relationship buttons, a zero-result banner with **"Launch “QUERY” as a Loom"**, and Similar Looms/Creators rails. Dismissals filter rails; refresh rotates the "For You" seed; web rails support drag and Shift-wheel scrolling.

### 4.3 ProfileScreen — Architect identity hub

Guest state: *"Claim Your Architect Identity"* card with a **"1-Tap Sign In"** button. Signed-in: share/settings icons; hero avatar, display name, "Architect" pill, handle·city, tagline, and inline metrics (`followers`, pressable `following`, pressable `reach ›`). A sticky segmented control switches **My Looms / My Drops / Tuned In** with a spring indicator and `FadeIn` content.

- **My Looms:** banner thumbnail, "Open Format · 📷 🎬 ✍️", pulsing "Live" chip, options menu, title/instruction, drops/views/access footer, Share and "Open Grid →".
- **My Drops:** two-column tiles with thumbnail, "in <title>" pill, sparks and views.
- **Tuned In:** cards with mini thumbnail, "by @handle", drop count and Tune In button.
- Three tailored empty states with launch/explore CTAs. `isEmptyPreview` forces all lists and metrics to zero.

### 4.4 PlaceholderTabScreen — legacy, not wired

A "STEP 3 PREVIEW" roadmap stub for discover/create/profile with per-tab titles and a session-status card. Fully implemented but **not imported anywhere** in the current `App.tsx`.

---

## 5. Design-system & infrastructure components

### 5.1 GlassSurface (`src/components/common/GlassSurface.tsx`)
Memoized frosted panel: translucent charcoal fill, 1 px white border, configurable radius/intensity. iOS uses a dark `BlurView` (intensity 28) behind children; web uses CSS `backdrop-filter: blur(16px)` or a solid `rgba(18,18,22,0.86)` when inside a smooth overlay; Android uses the translucent fill alone. Props: `children`, `style`, `intensity = 28`, `borderRadius = 20`, `pointerEvents`. Used by roughly fifteen components.

### 5.2 SmoothPressable (`src/components/common/SmoothPressable.tsx`)
Memoized button wrapper: 90 ms scale-down to 0.975 on press-in and a 110 ms return, scaling only the wrapper so parent scroll/swipe gestures are not blocked. Web GPU hints. Forwards all `PressableProps`; adds `scaleTo`, `containerStyle`. Used by the Discover launch shortcut and grid actions.

### 5.3 SmoothTransitionOverlay (`src/components/common/SmoothTransitionOverlay.tsx`)
The universal overlay engine replacing RN `Modal`:
- `push` — translateX ±36/28 px, enter 230 ms, exit 180 ms.
- `sheet` — translateY ±44/36 px, enter 240 ms, exit 180 ms.
- `Easing.out(cubic)` entering, `Easing.in(quad)` exiting, opacity + backdrop animation, native driver on device.
- Render-prop children receive `{ requestClose, isClosing }`; a double-tap guard and an exit-safety timer guarantee a full reverse exit.
- Global **LIFO back stack** keyed by `zIndex`/`order` wires Android Back and capture-phase Web Escape. `isHigherModalOpen` unregisters a layer; `onBeginClose` / `onBackIntercept` provide hooks.
- Exports `useIsInsideSmoothOverlay()` and `useOverlayBackStack()`.

### 5.4 RelationshipControls (`src/components/common/RelationshipControls.tsx`)
- `FollowCreatorButton` — "Follow" (solid white pill) → "Following" (translucent glass with checkmark); sizes `sm`/`md`.
- `TuneInLoomButton` — "Tune In" (dark glass with coral border and signal-wave icon) → "Tuned In" (glowing coral glass with an infinitely pulsing dot); `compact`, `countLabel`.
- Both use Reanimated spring bounces, light haptics, `accessibilityState.selected` and `hitSlop={4}`. These are the app's canonical relationship affordances.

### 5.5 DropAccessSheet (`src/components/common/DropAccessSheet.tsx`)
Bottom sheet *"Who can drop"*: three radio modes with icons (Globe / Users / Lock) and subtitles; an inline "YOUR FOLLOWERS" picker with search input, selected chips, checkboxes and "Select at least 1 follower" validation; a Done button with a coral shadow. Drag-to-dismiss at 85 px / velocity 560 with upward rubber-banding. Used by CreateLoom (z 99) and profile edit-access (z 95).

### 5.6 LoomMark (`src/components/brand/LoomMark.tsx`)
SVG trefoil: three 120°-symmetric vesica loops woven via masks around a coral spark node, with a silver gradient. An optional `interlockProgress` SharedValue animates petals converging from 11 units out at 15 % opacity plus node bloom. `idPrefix` avoids SVG-ID collisions. Used on splash, header, auth, profile and preview sheets.

### 5.7 LoomWordmark (`src/components/brand/LoomWordmark.tsx`)
Static geometric "Loom" wordmark with interlocked double "oo" rings carved by a mask. Used only in the splash lockup.

### 5.8 LoomIcons (`src/components/icons/LoomIcons.tsx`)
About 44 hand-authored stateless SVG icons: Spark, Home, Discover, Plus, Profile, Camera, Video, TextCard, Volume Muted/Active, Chevrons, Close, Check, GoogleG (four brand colors), Phone, Flash, FlipCamera, Retake, Search, SettingsGear, PlayBadge, Link, Pause, MixedLayers, Eye, MoreHorizontal, Trash, SignalWave, Globe, Users, Lock, PhotoFrame, TitleType, LandscapeVideo, VerticalReel, Fullscreen Expand/Shrink, Clock, Refresh, Thread, SendArrow. Only Spark, Home, Discover, Profile and Flash honor `filled`.

### 5.9 BottomNavBar (`src/components/nav/BottomNavBar.tsx`)
Four tabs (Home, Discover, New Loom, Profile) with icons, labels, an active dot and a coral center badge; selected `accessibilityState`. Web uses `backdrop-filter: blur(20px)`. Exports `getBottomNavHeight(insets) = 54 + max(insets.bottom, 10)`.

### 5.10 SplashOverlay (`src/components/splash/SplashOverlay.tsx`)
A 2.4 s three-stage obsidian intro:
1. 0–0.6 s — LoomMark interlock, scale bloom and wordmark fade-up.
2. 0.6–2.0 s — hold with a pulsing 300 px radial coral glow.
3. 2.0–2.4 s — fade out and 1.0→1.04 scale lift.

Reanimated worklets, a 2490 ms fallback timer guaranteeing `onComplete`, and `pointerEvents: auto` that blocks all input. Replayed by changing the component `key`.

---

## 6. Feed UI components

### 6.1 DropCanvasCard (`src/components/feed/DropCanvasCard.tsx`)
The full-viewport Drop renderer (1,880 lines) with four layout families derived from `resolveDropContent`:

- **Video cinema** — edge-to-edge `InteractiveVideoPlayer` plus an engagement strip: avatar with quick-follow "+ → ✓", handle and `${city} · ${timeAgo}`, Spark pill, Comments pill, Share, optional options menu, and a title/body block with "Read more".
- **Frameless editorial text** — 21 px bold title, long-text bottom fade, "Read more".
- **Full-bleed photo / reel** — shimmer → image → fallback frame, Ken Burns drift, REEL/PAUSED equalizer HUD, Muted / Sound On pill, full-surface tap to pause, `mm:ss / mm:ss` scrubber.
- **Text + attached media** — title, body, attached frame with play badge and duration pill.

Also renders bottom scrims, contributor rows and caption overlays. Vertical offsets are derived from `insets`, `navHeight`, preview/collection flags and a compact-width threshold (<375). Tap-vs-drag discrimination (>8 px) prevents accidental taps after paging; `splashReplayKey` resets the reel at 0:00. Reanimated powers shimmer, Ken Burns (scale/X/Y), equalizer bars, play pulse, spark spring and follow morph. Extensive accessibility labels and `pointerEvents` layering.

### 6.2 TopOverlayHeader (`src/components/feed/TopOverlayHeader.tsx`)
Top vignette plus brand mark, a spring segmented control (Trending / Fresh / Tuned In, 76/82 px tabs), a CTA banner (optional origin badge, uppercase title, instruction, `by @handle`, format pill from the **current** drop, drop count, compact TuneIn button) with a 0.74→1 cross-fade on channel change, and one progress segment per Drop for direct jumps.

### 6.3 RightMicroRail (`src/components/feed/RightMicroRail.tsx`)
Three 46 px glass circles for non-video drops: Spark (count + selected state), Comments (count) and Share, with spring bounces on press and on auth hand-off. Hidden for video drops so engagement stays in the video strip.

### 6.4 HeroCtaDock (`src/components/feed/HeroCtaDock.tsx`)
Full-width coral pill at `navHeight + 12` labelled `<title> · <count>` with compact-count awareness, a breathing border (0.35↔0.85 opacity, 1↔1.015 scale, 1350 ms), a 0.96 press spring, a momentum microline below and automatic font shrinking for long labels.

### 6.5 HorizontalPeekCue (`src/components/feed/HorizontalPeekCue.tsx`)
Non-interactive glass pill *"Swipe · n/N"* with a chevron, shown only at drop 0 after splash until the first horizontal swipe; 280 ms fade and an infinite ±7 px nudge.

### 6.6 ToastBanner (`src/components/feed/ToastBanner.tsx`)
Top glass pill with a coral check badge, a two-line message and an optional coral action chip (e.g. "Share"). Reanimated spring drop-in and fade-up exit; z 96; controlled by App's `toast` state and an auto-dismiss timer.

### 6.7 DropThumbnailContent (`src/components/common/DropThumbnailContent.tsx`)
Shared format-aware thumbnail with `spotlight | grid | mini | banner` variants: image or gradient/text-excerpt backdrop, reel/video play circles, duration and VIDEO badges, a text-note badge and bottom scrims. Used by Discover cards, CTA Grid tiles, Profile cards and CreatorProfile.

### 6.8 DropPreviewSheet (`src/components/feed/DropPreviewSheet.tsx`)
Legacy "QUICK DROP PREVIEW" sheet explaining the four formats with channel metadata and a "Got it — Keep Exploring" button; drag-to-dismiss. **Not imported anywhere.**

---

## 7. Video system

### 7.1 InteractiveVideoPlayer (`src/components/common/InteractiveVideoPlayer.tsx`)
Simulated (poster image + JS timer) in-frame player:
- Natural-aspect sizing with max width/height and an edge-to-edge mode; ambient gradients; shimmer and fallback.
- Full-surface tap toggles controls (auto-hide after 2500 ms); a 52 px center play/pause; `VideoSeekBar`; mute; fullscreen snapshot handoff.
- Playback advances every 200 ms by `delta × playbackRate` modulo duration; scrubbing gates parent scrolling via `onScrubStateChange`; `syncSignal` restores elapsed/paused/rate after fullscreen.
- Web uses window pointer listeners for scrubbing; native uses `PanResponder` plus `measureInWindow`.
- Rich testIDs (`video-tap-surface`, `video-seek-bar`, `video-center-play-btn`, `video-fullscreen-btn`) and accessibility labels.

### 7.2 VideoSeekBar (`src/components/common/InteractiveVideoPlayer.tsx`)
Shared gesture-safe scrubber: 3.5 px track, coral fill, 12→16 px thumb, `accessibilityRole="adjustable"` with min/max/now; stops propagation so feed drags are not hijacked; haptic on release.

### 7.3 FullscreenVideoModal (`src/components/common/FullscreenVideoModal.tsx`)
Black cinema overlay (z 96, 0.92 backdrop):
- Tap zones — left <36 % / right >64 % of stage width; double-tap skips ±10 s with "« 10s" / "10s »" ripples; center tap toggles controls.
- Speed pill cycles 1 / 1.25 / 1.5 / 2×; controls auto-hide; center and bottom play/pause, time readout, mute and exit; an idle coral progress line.
- On close, `onCloseSync` returns `{ dropId, elapsedMs, isPaused, playbackRate }`, which App republishes as `videoSyncSignal` so inline players resume seamlessly.
- Mute toggling maps back to the source surface (home / viewer / reading).

---

## 8. Discover components

### 8.1 DiscoverCards (`src/components/discover/DiscoverCards.tsx`)
- `LoomCatalogueCard` (212×244): poster collage of up to three drop images or an excerpt gradient, category and access chips, dismiss ×, title, "N drops · by @handle", and a full-width Tune In button with a spring.
- `CreatorCatalogueCard` (148 wide): avatar ring (coral for architects), Architect/Creator label, display name, handle, followers, Follow/Following pill with a spring and dismiss ×.

### 8.2 HorizontalCatalogueRail (`src/components/discover/HorizontalCatalogueRail.tsx`)
Nested-scroll-safe horizontal rail; web CSS injection hides scrollbars, sets `cursor: grab`, supports mouse drag with a 6 px threshold and 120 ms click suppression, and maps Shift+Wheel to horizontal scrolling.

### 8.3 DiscoverCatalogueModal (`src/components/discover/DiscoverCatalogueModal.tsx`)
"See all" push page (z 62) with a two-column `FlatList` of creators or Looms, dismissed items filtered, tailored empty states and relationship/navigation callbacks.

---

## 9. Grid & access components

### 9.1 CtaGridDestinationModal (`src/components/grid/CtaGridDestinationModal.tsx`)
Full-screen push page (z 70):
- Sticky header (back/share), meta banner (title, architect, OPEN FORMAT pill, access pill, count, TuneIn, instruction).
- Filter strip: "🔥 Top Sparked", "⚡ Newest", All / Photos / Videos / Reels / Text and "📍 Near Me / Dhaka".
- Two-column drop grid with spark counts and a "Be Dropper #2" tile; empty-filter cards with Reset.
- Eligibility-aware dock: a coral upload pill with per-Loom label, "Follow @x to Drop", or "Invite-only drops".
- iOS left-edge swipe to go back; a new-drop pulse forces the "Newest" filter.

### 9.2 DropAccessInfoSheet (`src/components/grid/DropAccessInfoSheet.tsx`)
Bottom sheet (z 80) explaining followers-only / invite-only access, listing the Architect and selected droppers with profile links, a follow-to-drop pill and a TuneIn button; drag-to-dismiss.

---

## 10. Auth, create & drop composers

### 10.1 AuthBottomSheet (`src/components/auth/AuthBottomSheet.tsx`)
JIT sign-in sheet (z 98) with an action-specific headline (e.g. "Drop into <title>", "Claim Your Architect Identity", "Sign in to join the thread") and the subtext *"One tap to join. Keep scrolling right where you left off."*

Three steps:
1. **Options** — Google white pill / Phone glass pill.
2. **Phone** — input, Demo chip, validation and "Send Code".
3. **OTP** — four boxes over a transparent `textContentType="oneTimeCode"` input, a "Use 1234" chip and "Verify & Join".

Simulated 400/320/350 ms round-trips, spinners, error messages, back interception and drag-to-dismiss. `onAuthenticated(user, action)` replays the deferred action.

### 10.2 CreateLoomModal (`src/components/create/CreateLoomModal.tsx`)
Two-step wizard (z 92):
- **Step 1** — live feed preview, uppercase title input (≤36) with starter chips, amber duplicate-CTA detector with "Join Live →", instruction (≤70), category pills, "Who can drop" row, pinned "Next: Add First Drop" and a discard-confirm dialog.
- **Step 2** — `UnifiedDropComposer mode="seed"` with "Launch Loom".

Builds a new `CtaChannel` (`cta-custom-<timestamp>`, Mixed format, one drop, Fresh rank −1, momentum "🔥 Just launched by @you") and hands it to App.

### 10.3 QuickDropModal (`src/components/drop/QuickDropModal.tsx`)
Thin sheet (z 90) wrapping `UnifiedDropComposer` for existing Looms; 300 ms publish delay, session-reset key and channel/user caching during exit.

### 10.4 UnifiedDropComposer (`src/components/drop/UnifiedDropComposer.tsx`)
The core composer (1,507 lines):
- Top bar with back/close, "Dropping into <CTA>" or the seed step badge, and a submit pill.
- Writing canvas with author cue, optional title (≤100), body (≤2000, counter after 1500), attached-media preview with inline play/pause and progress, plus Replace/Remove controls.
- `buildUnifiedDraftDrop()` handles four cases: media only; media plus short caption; media plus long/multiline/titled text; pure text → text_status / story_text.
- Pinned toolbar: Photo, Video/Reel drop-up menu, title toggle and character counter.
- Media drawer: simulated viewfinder with flip lens, shutter flash, an SVG record ring with a 10 s cap and gallery mock grids for photos, videos and reels.
- Discard dialog and a z-94 back-stack registration.

---

## 11. Profile & creator components

| Component | File | Description |
|---|---|---|
| **CreatorInsightsSheet** | `profile/CreatorInsightsSheet.tsx` | Bottom sheet (z 91, or 96 above Comments) with a Total Reach hero and a 2×2 grid (Total Views, Tuned-In Crowd, Sparks Earned, Loom/Drop contributions); drag-to-dismiss. |
| **CreatorProfileModal** | `profile/CreatorProfileModal.tsx` | Full-screen public profile (push, z 82 or 95 above Comments): hero with avatar, name, Architect badge, handle·city, Follow button, tagline and follower/reach metrics; sticky **Looms / Drops** tabs with a spring indicator; loom banners with "Open Grid →"; a drop grid tile view; and an internal full-screen drop viewer with its own micro-rail and grid dock. Back closes the viewer first. |
| **FollowingCreatorsSheet** | `profile/FollowingCreatorsSheet.tsx` | Bottom sheet (z 89) listing followed creators with avatars, architected-Loom counts, city, a row→profile action, a trailing Follow/Following button and a tailored empty state. |
| **LoomCardActionSheet** | `profile/LoomCardActionSheet.tsx` | Bottom sheet (z 92) with Open Collection Grid, Copy Architect Invite Link, Edit Drop Access (showing the current label) and Delete Loom with a confirmation dialog. |
| **ProfileDropViewerModal** | `profile/ProfileDropViewerModal.tsx` | Vertical-paging full-screen viewer (push, z 78): top title/counter pill, micro-rail (spark/comments/actions menu), bottom contributor dock with an eligibility action (+Drop / Follow to Drop / Invite only) and a grid button; context menu with Share Drop Link and own-drop Delete plus confirmation. |
| **ProfileSettingsSheet** | `profile/ProfileSettingsSheet.tsx` | QA sheet (z 88) with Replay Intro Splash, Simulate Shared CTA Link, Sign Back In / Switch to Guest Mode and (when signed in) Preview Empty Profile State with an ON/OFF badge. |

---

## 12. Plain comment components

### 12.1 CommentsSheetModal (`src/components/comments/CommentsSheetModal.tsx`)
Flat, lightweight slide-up comment sheet (z 87, 75% height, obsidian, 22px top radius, drag handle, header-zone drag-to-dismiss, Back/Escape via the overlay stack):
- Header: `Comments` + count, close button.
- `FlatList` of plain comments: 32px tappable avatar (opens Creator Profile above the sheet), `@handle`, muted timestamp, optional text, optional fixed 210×140 photo/GIF thumbnail (GIF badge bottom-left), compact Spark toggle + count synced in central state. Tapping a thumbnail opens a lightweight single-tap preview inside the same sheet — no extra modal stack.
- Empty state: "No comments yet — be the first to comment."
- Composer: mutually exclusive attachment preview strip (54×54 thumbnail + label + remove), photo button (system picker via `expo-image-picker`; on cancel/unavailable, a 4-photo quick-pick strip), GIF button toggling a 220px tray with search and a 3-column grid of 20 curated offline reaction GIFs (`src/data/gifReactions.ts`, Tenor/Giphy-pluggable), borderless dark-glass input ("Add a comment..."), coral circular send (active with text OR photo OR GIF).
- Posting prepends the comment and updates counts live across Home Feed, Collection Viewer and Reading View. Guests keep their typed text and staged media through the 1-Tap Auth flow (`comment` / `spark_comment` pending actions) and the draft posts automatically after sign-in.
- Triggers: right micro-rail below Spark (reel/photo/text, Home + Collection Viewer), between Spark and Share in the enterprise video action bar, and beside Spark in the Reading View bottom bar. Opening the sheet registers in `isOverlayOpen` / `isViewerPlaybackBlocked`, freezing background video/reel timers.

---

## 13. App-level state machine & UX arbitration

### 13.1 State (~36 variables)
`splashFinished`, `splashReplayKey`, `activeTab`, `user`, `channelsState`, `sparkedMap`, `followedCreators`, `tunedInLoomIds`, `activeCreatorHandle`, `creatorProfileAboveComments`, `insightsTarget`, `isFollowingSheetOpen`, `pendingAuthAction`, `quickDropChannel`, `quickDropPicker`, `isCreateLoomOpen`, `createPrefillTitle`, `isSettingsOpen`, `isEmptyProfilePreview`, `loomMenuChannel`, `editAccessChannelId`, `accessInfoChannelId`, `readingTarget`, `commentsTarget`, `commentsPublishedSignal`, mute flags (`isHomeFeedMuted`, `isMediaPreviewMuted`, `isProfileViewerMuted`, `isGridViewerMuted` — the last is unused), `fullscreenVideoSession`, `videoSyncSignal`, `profileViewerTarget`, `gridDestinationChannelId`, `gridNewDropPulse`, `channelFocusSignal`, `discoverRecentSearches`, `dismissedDiscoverIds`, `discoverCatalogueSheet`, `toast` + timer, `fullscreenSourceRef`.

Derived memos collapse followed/tuned IDs to empty arrays for guests, resolve IDs to channel/drop objects, and compute insights (all zeros for the empty-profile preview).

### 13.2 Key handlers
`handleSelectTab` (create → auth gate), `handleRequestSpark`, `handleOpenCtaGrid`, `handleRequestDrop` (guest + access gating), `handleFollowToDrop`, `handleRequestFollow`, `handleRequestTuneIn`, `handleOpenCreatorProfile` (self → Profile tab and clears overlays), `handleAuthenticated` (replays all nine action types), `appendReplyToDrop` and `applyToggleReplySpark`, `handlePublishDrop` (live feed injection, count/momentum updates, Share toast with clipboard link), `handleLaunchLoom`, `handleJumpToCta`, `handleDeleteLoomFromProfile` / `handleDeleteDropFromProfile`, `handleUpdateLoomDropAccess`, search/recents/dismissal handlers, seven clipboard share handlers, `handleSimulateDeepLink`, `handleToggleGuestMode`, `handleToggleEmptyPreview`, `handleReplaySplash`, `handleOpenHomeFullscreenVideo`, `handleToggleFullscreenMute` and `handleCloseFullscreenSync`.

### 13.3 Overlay arbitration
- `isOverlayOpen` (18 conditions) suppresses feed gestures.
- `isViewerPlaybackBlocked` (13 conditions) pauses viewer playback.
- Each modal receives `isHigherModalOpen` to disable its own back handling.
- `creatorProfileAboveComments` promotes CreatorProfile / Insights z-indices.

**Effective z-index ladder:** DropPreview 60 → DiscoverCatalogue 62 → CtaGrid 70 → ProfileViewer 78 → AccessInfo 80 → CreatorProfile 82/95 → Reading 84 → MediaPreview 85 → Comments 87 → Settings 88 → Following 89 → QuickDrop 90 → Insights 91/96 → CreateLoom 92 (nested 99/100) → LoomMenu 92 → Composer back-stack 94 → DropAccessSheet 95 → FullscreenVideo / Toast 96 → Auth 98 → Splash 100. Bottom nav 40; root tabs 1/2.

### 13.4 Cross-cutting UX
- Light haptics everywhere (web no-op).
- Safe areas consumed manually via `insets` and `navHeight`; Home passes `navHeight = 0` to its overlays because it already lives inside a nav-reserved viewport.
- Mute is app-global and shared across surfaces; share links use `Clipboard.setStringAsync` with failures silently swallowed.
- Web-specific scrollbar hiding, keyboard/wheel/drag bridges, pointer-event handling and `outlineStyle: 'none'`; native uses Reanimated worklets and FlatList momentum.
- Every meaningful control exposes `accessibilityRole`, `accessibilityLabel` and `accessibilityState`; video and scroll surfaces expose testIDs.
- Drag-to-dismiss is standardized around 75–90 px / velocity ~520–600 with upward rubber-banding.

---

## 14. Legacy / orphan files

- `src/screens/PlaceholderTabScreen.tsx` — "STEP 3 PREVIEW" stub, unreferenced.
- `src/components/feed/DropPreviewSheet.tsx` — "QUICK DROP PREVIEW" sheet, unreferenced.
- `App.recovered-original.tsx`, `App.reconstructed.tsx`, `app.json.original`, `package.json.original`, `tsconfig.json.original`, `.gitignore.original` — backup/reconstruction artifacts. The live entry point is `App.tsx` / `index.ts`.

---

## 15. Appendix: source file index

| Path | Role |
|---|---|
| `App.tsx` | Root shell, persistent tabs, all global state and handlers, overlay wiring |
| `index.ts` / `index.js` | Expo entry point |
| `app.json`, `package.json`, `tsconfig.json`, `babel.config.js` | Project configuration |
| `src/theme/tokens.ts` | Colors, fonts, spacing, radii |
| `src/types/loom.ts` | Domain types and `PendingAuthAction` union |
| `src/data/mockFeed.ts` | CTA channels, drops, plain comments, default user, initial relationships |
| `src/data/creatorProfiles.ts` | Creator directory, follower mocks, discover seed |
| `src/data/mockCaptureAssets.ts` | Simulated camera/gallery assets |
| `src/utils/*.ts` | Access rules, CTA matching, search, content resolution, formatting, haptics, metrics |
| `src/screens/HomeFeedScreen.tsx` | 2D paged feed |
| `src/screens/DiscoverScreen.tsx` | Search + catalogue screen |
| `src/screens/ProfileScreen.tsx` | Architect profile hub |
| `src/screens/PlaceholderTabScreen.tsx` | Legacy stub (unused) |
| `src/components/common/*` | GlassSurface, SmoothPressable, SmoothTransitionOverlay, RelationshipControls, DropAccessSheet, DropThumbnailContent, InteractiveVideoPlayer, FullscreenVideoModal |
| `src/components/brand/*` | LoomMark, LoomWordmark |
| `src/components/icons/LoomIcons.tsx` | Icon library |
| `src/components/nav/BottomNavBar.tsx` | Global tab bar |
| `src/components/splash/SplashOverlay.tsx` | Launch animation |
| `src/components/feed/*` | DropCanvasCard, TopOverlayHeader, RightMicroRail, HeroCtaDock, HorizontalPeekCue, ToastBanner, DropPreviewSheet |
| `src/components/discover/*` | DiscoverCards, HorizontalCatalogueRail, DiscoverCatalogueModal |
| `src/components/grid/*` | CtaGridDestinationModal, DropAccessInfoSheet |
| `src/components/auth/AuthBottomSheet.tsx` | JIT sign-in |
| `src/components/create/CreateLoomModal.tsx` | Loom creation wizard |
| `src/components/drop/*` | QuickDropModal, UnifiedDropComposer |
| `src/components/profile/*` | CreatorInsightsSheet, CreatorProfileModal, FollowingCreatorsSheet, LoomCardActionSheet, ProfileDropViewerModal, ProfileSettingsSheet |
| `src/components/comments/CommentsSheetModal.tsx` | Plain comment sheet (text / photo / GIF) |
| `src/data/gifReactions.ts` | Curated offline GIF catalog |
