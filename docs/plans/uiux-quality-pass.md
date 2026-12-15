# UI/UX Quality Pass — Consolidated Plan

Working branch: `fix/uiux-quality-pass` (worktree `.claude/worktrees/uiux-quality-pass`), created from local `main` at `af963f35`.

This document consolidates the UI/UX, animation, library, performance, and maintainability critique into one tracked list of work. It is a plan only: no code changes are included here.

Ground rules for every item:

- One coherent change per commit (Conventional Commits, body explains intent and verification). No WIP, fixup, or checkpoint commits.
- Each item that touches UI or the map gets targeted browser evidence (390 × 844 and 1280 × 800), keyboard checks for overlays/menus/sheets, and a reduced-motion check where motion changes.
- Final gates for each slice: `npm test`, `npm run lint`, `npm run build`, `git diff --check` (the shared checkout currently has empty linked `node_modules`, so gates run once dependencies are installed).
- Items marked **Decision** change agreed behaviour, top-level UI, themes, or storage/URL surface and need maintainer sign-off before implementation.

## Preserve (do not regress)

- Map-first IA: Explore / Stops / Plan sharing one map, desktop column ↔ mobile detented sheet.
- Accessibility discipline: 26 `aria-live` regions, focus-return rules, 36px touch-target standard, contrast-tested theme tokens with the theme-token tests, reduced-motion equivalents for every cue.
- Domain vocabulary from `CONTEXT.md` and provider/attribution visibility.

---

## Decisions needed before implementation

| ID | Decision | Recommendation |
| --- | --- | --- |
| DEC-1 | UI library foundation: remove Astryx and keep NUSGo primitives + Base UI, or go all-in on Astryx | Remove Astryx (`@astryxdesign/core`, `@astryxdesign/cli`, `@stylexjs/stylex`). Its own inventory defers every component that is not a button; 0.7.16 lacks controlled `BottomSheet` detents (upstream issue #5087, recorded in `docs/research/astryx-bottom-sheet-detent-options.md`, untracked in the shared checkout); the pilot cost +102.61 kB gzip and the Settings slice +64.69 kB gzip (`docs/qa/settings-bundle-impact.md`). |
| DEC-2 | Theme set: keep Light / Dark / NUS only, or keep Matcha / Sakura, and the fate of Rainroom | Keep Light, Dark, NUS as product themes; park Rainroom (417 lines, animated SVG rain layers, its own z-index rules) outside the picker or delete it. |
| DEC-3 | URL and history state (`?view=`, `?stop=`, `?venue=`, `popstate`) | Approve a minimal URL state for view and selected stop/venue/route. Do not put personal waypoint data or coordinates in URLs. |
| DEC-4 | Live buses default | Make the live-bus layer on by default after its pipeline is reworked; it is the app's best motion and currently hidden behind a toggle. |
| DEC-5 | Tooling additions (CI bundle budget, committed visual smoke, formatter) | Approve bundle-size budget and visual smoke in CI; approve Prettier or at least `.editorconfig` + style autofix. |

---

## A. Design system and libraries

### A1. One UI foundation (DEC-1) — P0
- **Problem:** three visible control systems coexist: NUSGo primitives, Astryx, and Base UI, with 18 `--color-*`/`--radius-*` bridge variables in `features/settings/styles/settings-content.css`. The same control has two implementations: Astryx `SegmentedControl` in Settings → Appearance, NUSGo `SegmentedControl` in Explore and Stops.
- **Evidence:** `frontend/src/ui/styles/shared/index.css` imports the full `astryx.css`; Astryx used in 8 source files; `frontend/package.json` pins `@astryxdesign/core` 0.7.16; `docs/ui/astryx-inventory.md`; `docs/qa/settings-bundle-impact.md` (+169.59 kB gzip cumulative before-pilot → Settings).
- **Action:** per DEC-1, either remove Astryx (revert 8 files to NUSGo primitives, remove the `astryx.css` import and bridges) or adopt it as the only foundation. Do not leave the half-migration in place.
- **Done when:** one implementation per control type exists; no token-bridge blocks remain; the bundle delta is measured and recorded in the commit/PR.

### A2. Remove dead and oversized dependencies — P1
- **Problem:** `@stylexjs/stylex` is declared in `frontend/package.json` and imported nowhere in `frontend/src`. `@dnd-kit/react` + `@dnd-kit/helpers` (two packages) exist only to reorder personal waypoints.
- **Action:** decide why `@stylexjs/stylex` is declared (document as an Astryx runtime requirement or remove it). Replace drag reorder with Move up / Move down menu items, which are lighter and better for keyboard use, then remove `@dnd-kit`.
- **Done when:** no direct dependency is unused; reorder works with keyboard and pointer without `@dnd-kit`.

### A3. One form stack — P1
- **Problem:** Personal Waypoint form uses Base UI (`Autocomplete`, `Field`, `Form`, `Radio`); Community Waypoint submission uses Astryx (`TextInput`, `TextArea`, `NumberInput`, `RadioList`, `Collapsible`, `ToggleButton`, `Button`). Recent commits (`6b4e1e21`, `c29e01b3`) fixed focus-ring/touch-highlight bugs that only existed in the Astryx path.
- **Action:** choose one stack (Base UI is already installed) and rebuild the other form on it; delete the duplicate label/error/focus/touch CSS.
- **Done when:** both waypoint forms share one field/error/focus implementation and test helper.

### A4. Remove scaffold debris and the global button override — P0 quick win
- **Problem:** `ui/styles/shared/base.css` still styles `#root { text-align: center; border-inline: 1px solid … }` and `h1`/`h2` display rules from the Vite starter (the 56px `h1` is used only by the dev gallery). A global `button:not(:disabled):not([aria-pressed='true'])…:hover` rule forces every custom control to opt out via `data-hover-treatment='custom'`, and is protected by a custom CSS linter (`frontend/scripts/lint-css.mjs`, `css-bare-button.test.mjs`) with an allowlist.
- **Action:** delete the `#root`, unused `h1`/`h2` and global `button` rules; give the four affected consumers explicit class-based hover styles; delete the bare-button lint rule, its test, and its documentation section.
- **Done when:** panels no longer need to re-assert `text-align: start`; no rule requires an opt-out attribute; the lint script is gone or only checks real invariants.

### A5. Consolidate design scales — P2
- **Problem:** `docs/ui/scales.md` defines type/radius/spacing scales, and `type-scale.test.ts` enforces font sizes, but radius still has 10 tokens (`sm` through `pill` including `status`, `panel`, `timeline`), `--space` is bypassed by 561 raw `px` values in feature CSS, 10px spacing is explicitly "not migrated yet", and display sizes above 24px are literals.
- **Action:** collapse radii to 4 roles (control, card, panel, pill), finish the 10px spacing migration where the rounding rule in `scales.md` applies, remove display-size literals that no product screen uses, and update `scales.md`.
- **Done when:** the token tables match what the code uses; the CSS checks pass; no unused scale tokens remain.

### A6. Theme scope and documentation drift (DEC-2) — P0 decision, P2 work
- **Problem:** the app ships six themes; `frontend/DESIGN.md` still says "five named themes"; `docs/ui/controls.md` documents Rainroom as a sixth. Rainroom adds 417 CSS lines, two animated SVG layers, a component, and theme-specific z-index overrides for a decorative effect that contradicts the "Quiet Wayfinder" brief.
- **Action:** decide the theme set; park or delete Rainroom; align `DESIGN.md`, `PRODUCT.md`, `controls.md`, and the theme catalog/tests with the shipped set.
- **Done when:** catalog, token tests, `DESIGN.md` and the picker agree.

---

## B. Visual polish and UX

### B1. Visual identity pass — P1
- **Problem:** the design brief ("warm, approachable, The Quiet Wayfinder") is not visible in the product: system-ui everywhere, neutral cards, no product typography hierarchy; feature stylesheets each invent padding/type for cards and rows (10/12/16px paddings; `controls.md` lists a long set of locally styled surfaces).
- **Action:** define and apply one recipe each for card, list row, section heading, chip row and status row; make the type scale visible in product screens; remove one-off padding and type declarations from feature CSS where the recipe applies; update `DESIGN.md`.
- **Done when:** Explore, Stops, Plan and More use the shared recipes for their primary cards/rows and the before/after screenshots show consistent density.

### B2. Empty states with real content — P1
- **Problem:** root screens are mostly empty space with one line of text — Explore's empty state is an icon plus "Search for a venue"; Plan is two inputs in a 360px column; More is four rows above a large empty area. The app already holds 729 venues, 39 food venues, favourites, and personal waypoints.
- **Action:** give each root screen useful content: Explore (categories: Rooms, Food, Buildings, Bus stops + recent searches/venues), Plan (recent trips, favourites, saved waypoints, quick destinations), More (grouped destinations with one-line descriptions).
- **Done when:** all three root screens have useful first-run content with no new data source required.

### B3. Map clarity and themed map chrome — P1
- **Problem:** the legend always shows five entries including Origin/Destination when no journey exists, and "On selected route" vs "Other bus stop" use near-identical hollow circles (`ui/styles/shared/map.css:115`). Stop labels and basemap labels collide at default zoom (`docs/qa/screenshots/issue-629-after/*-explore.jpg`, `*-stops.jpg`). MapLibre's stock `NavigationControl` (`infrastructure/map/lifecycle.ts:126`) is unthemed white in dark themes and Rainroom (`dark-plan.jpg`). The dev-only "Test time" control is gated by `import.meta.env.DEV` and is not a production issue.
- **Action:** render only the legend rows relevant to the current state, differentiate stop marker shapes, declutter labels at low zoom (native collision once B4/D4 land), and theme or replace the MapLibre zoom/compass control.
- **Done when:** screenshots in all themes show a themed map control, a contextual legend, and no overlapping label clusters at the default camera.

### B4. Copy and terminology alignment — P0 quick win
- **Problem:** one screen uses four names for the same workflow: "Find venue" (segmented control), "Find a venue" (heading, `features/explore/explore-content.tsx:57-62`), "Search for a venue" (empty state), "Search places or bus stops" (placeholder). `CONTEXT.md` defines the canonical term as **Find venue**.
- **Action:** align headings, placeholders, empty states and live announcements to `CONTEXT.md` terms.
- **Done when:** a search of UI copy finds one term per concept.

### B5. Resolve undersized touch targets — P1
- **Problem:** `docs/ui/controls.md:103` records three shipping controls below the 36px standard: inline `BackButton` 23px, compact `RouteChip` 24px, Plan search filter chips 28px. These are high-frequency mobile controls.
- **Action:** raise each to at least 36px hit area (visual size may stay compact via padding/pseudo-element) and remove the exceptions from `controls.md`.
- **Done when:** the three targets pass the 36px rule and their tests cover the hit area.

### B6. Loading states and perceived performance — P1
- **Problem:** every loading state is a text line ("Loading map data…", "Loading stops…", "Loading bus routes…", "Loading approved Community Waypoints…"); the map stays empty until data validates; cold start to markers-ready is ~1.6 s (`docs/qa/performance-comparison.md`).
- **Action:** paint the basemap and map chrome before data arrives; add skeleton rows for stop lists and search/route lists; keep status text for assistive tech via the existing live regions.
- **Done when:** first paint shows the map and the active panel's structure; reduced-motion and screen-reader output remain correct.

### B7. Render error boundary — P0 quick win
- **Problem:** no `ErrorBoundary`/`componentDidCatch` exists in `frontend/src`. A render exception in any feature unmounts the whole tree with no recovery path. Data failures have user-safe messages (`app/explore-panel-status.ts`); render failures do not.
- **Action:** add a root error boundary with a Reload action, and one around each lazily loaded feature (once D6 exists) so one screen's failure does not take down the map shell.
- **Done when:** a thrown render error in a feature shows a user-safe fallback and leaves the rest of the app usable.

### B8. URL and history state (DEC-3) — P1
- **Problem:** the only URL parsing is `parsePushClickTarget` (`pwa/push-click.ts`, `?stop=` / `?view=stops`); `app.tsx:492` only clears the query. Refresh resets to Explore, nothing is shareable, and the browser/OS back gesture leaves the app instead of stepping back a panel.
- **Action:** sync view and selected stop/venue/route (and plan endpoints only if approved) to query params via `history.pushState` with `popstate` handling; keep personal waypoint data out of the URL.
- **Done when:** reload, share link, and back/forward restore view and selection in a browser check.

### B9. Map accessibility — P2
- **Problem:** `infrastructure/map/lifecycle.ts` sets no `role`, `aria-label` or focus handling on the MapLibre canvas; map selection and route geometry are pointer-only. Stop markers are DOM buttons that become focusable when visible.
- **Action:** label the map region, document that the panels are the accessible equivalent for each map capability, and verify stop-marker tab order is bounded and escape-able.
- **Done when:** a keyboard and screen-reader walkthrough reaches every capability through panels and the map region announces itself.

### B10. Mobile chrome budget — P2
- **Problem:** the tab bar stays visible at the full sheet detent (`ui/mobile/styles/sheet.css:149`, `ui/mobile/styles/layout.css:26-36`), so a "full" sheet never reaches the top content area; the collapsed handle row is a documented 24px target.
- **Action:** review whether full detent should hide/recede the tab bar and whether the handle target can reach 36px without breaking the grabber spacing.
- **Done when:** mobile screenshots at 390 × 844 show the chosen behaviour and `controls.md` exceptions match.

### B11. Settings simplification — P2
- **Problem:** Appearance stacks a Light/Dark/System segmented control, a separate "Other themes" select and a minute-format segmented control — three controls of chrome for preferences with limited effect.
- **Action:** fold the theme choice into one control (one select or one grid of swatches) and keep minute format as a compact choice; verify contrast tokens still pass.
- **Done when:** Appearance shows one theme control and one minute-format control with unchanged keyboard behaviour.

---

## C. Motion

### C1. Write and apply a motion spec — P1
- **Problem:** there is no motion system. 50 CSS files contain 6 `@keyframes` and 25 transitions; `--motion-duration-fast/standard/panel` appear in only 9 stylesheets. Panels, tabs, search results, venue details and journey results switch with `[hidden]`/conditional render — hard cuts — while a few controls animate.
- **Action:** add `docs/ui/motion.md` defining four primitives and their tokens:
  1. Press/hover (≈120ms, `--motion-duration-fast`).
  2. Panel/detail transition (slide + fade, ≈180–220ms).
  3. Result/list enter (6–8px rise + fade, ~30ms stagger, capped).
  4. Number-change tick for arrivals; plus a velocity handoff for sheet snaps.
  Apply the primitives to panel switches, detail open/back, search results, route stops and journey results. Every primitive has a reduced-motion equivalent.
- **Done when:** motion values live only in tokens; the four primitives cover all state changes; reduced-motion check shows no movement.

### C2. Reduce decorative noise — P2
- **Problem:** Rainroom runs two infinite background animations (rain fall + three clip-path droplet layers) plus glow/blend modes over the map. It is the only always-on decoration in the app.
- **Action:** tied to DEC-2 — remove Rainroom or keep it static and gated out of the default picker.
- **Done when:** no infinite decorative animation runs in any shipped theme unless it carries status meaning (pulse dots, spinner).

### C3. Make live data feel alive — P2
- **Problem:** arrival numbers tick in place with no change cue; live buses (the one genuinely animated feature) are off by default (`liveBusesEnabled` initial state `false` in `app.tsx`). Motion-suppression machinery in `mobile-sheet.tsx:48-116` exists to stop disclosure transitions firing during sheet snaps.
- **Action:** add the arrival-change tick (C1 item 4); revisit the live-bus default (DEC-4) after D5; once sheet motion is owned by the spec, retest whether the double-rAF/`getAnimations()` suppression is still needed.
- **Done when:** arriving-again data changes visibly without layout shift; the sheet snap has one motion path with no suppression hack if possible.

---

## D. Performance and efficiency

### D1. Remove unused shuttle-timing from the browser load — P0
- **Problem:** `infrastructure/data/loaders.ts:74-84` fetches `shuttle-timing.json` (292,720 bytes — the largest data file) and runs `validateShuttleTimingData` on every startup into `LoadedTransitData.shuttleTiming`. No frontend source reads that field (grep: only `app/contracts/data.ts`, the loader and their tests reference it). Journey planning runs in Express.
- **Action:** remove `shuttleTiming` from the frontend contract, loader and fixtures; keep the backend use unchanged; confirm the backend still loads the file from `NUSGO_DATA_DIR`.
- **Done when:** the browser never requests `shuttle-timing.json`; backend tests unchanged; startup payload drops ~293 KB.

### D2. Stop shipping and precaching backend-only data — P0
- **Problem:** `frontend/public/data/walking-stop-graph.json` (143 KB) is only used by the backend/planning side (the frontend references only its validator in a generator script). `frontend/public` is copied to `dist` and the service-worker plugin (`vite.config.ts:55-59`) precaches every public file, so each install downloads and caches it. Review `lta-public-bus-stops.json` and `transit-verification.json` the same way.
- **Action:** move backend-only files out of `public/` (serve from the API/backend data dir) or exclude them from the precache list; keep the checked-in canonical source working with the deploy docs (`docs/local-services.md`).
- **Done when:** a production build's precache list and assets contain only files the browser uses; docs updated.

### D3. Reduce the remaining startup data and validation cost — P1
- **Problem:** after D1, startup still parses and validates ~540 KB of JSON (`venues.json` 121 KB, `buildings.json` 140 KB, `shuttle-routes.geojson` 261 KB, `shuttle-network.json` 13 KB, `food.json` 6 KB) with full validators on the main thread before the app is usable.
- **Action:** measure what is actually needed at first paint versus on demand; trim fields the UI never displays; consider serving a pre-processed client payload from the API or deferring route geometry until Explore → Bus routes or a selected route needs it.
- **Done when:** initial parse/validation time and bytes are measured before and after; the app remains correct with data unavailable (existing fail-closed rules).

### D4. Render bus stops as map layers — P1
- **Problem:** `infrastructure/map/shuttle-stops.ts` creates a DOM `Marker` and a prebuilt `Popup` with DOM content for every stop at startup (`:441-490`), plus an invisible obstacle symbol layer and two label layers (`:48-109`, `:192-337`) to make MapLibre labels avoid DOM dots; every `zoom` event loops all markers and writes classes/styles/aria (`:379-393`, `:492`).
- **Action:** put stops in a GeoJSON source rendered with circle + symbol layers; use feature-state for selected/nearby/dimmed/journey states; let MapLibre handle label collision (delete the obstacle hack and dual label layers); create one popup on click instead of 33 up front.
- **Done when:** no per-stop DOM markers or eager popups exist; zooming does not run a JS loop over stops; visual parity in screenshots; map tests rewritten at the adapter boundary (see E1).

### D5. Simplify the live-bus pipeline — P1
- **Problem:** on each vehicle update `getNextStop` (`live-bus-markers.ts:62-81`) calls `snapToRoute` for every stop on the route; `updateRecord` rebuilds the popup DOM with `renderToStaticMarkup` every update (`:461-463`); each vehicle owns a `requestAnimationFrame` loop calling `marker.setLngLat` every frame (`:338-362`).
- **Action:** precompute per-route stop progress once; update popup content only while the popup is open (or on click); share one animation tick across vehicles and only run while the layer is visible; if markers move to a layer, update one source per refresh and interpolate only when needed.
- **Done when:** per-update work is O(vehicles), not O(stops × vehicles); no popup DOM is rebuilt for closed popups; reduced-motion and stale/expiry behaviour tests still pass.

### D6. Code-split the app shell by feature — P1
- **Problem:** `main.tsx` imports `App`; `app.tsx` (1,523 lines, ~30 state/ref hooks) imports every screen directly (Explore, Stops, Plan, More, Settings, Release notes, personal/community waypoints, push runtime, map session). Only the dev gallery and test-time control are lazy. The initial bundle includes code for screens most users never open.
- **Action:** keep map + Explore/Stops/Plan shell eager; lazy-load More, Settings, Release notes, My waypoints (list/form/details/placement) and Community waypoint submission with `React.lazy`/`Suspense`; move their state out of `app.tsx` into the feature boundary; ensure their CSS is imported by the lazy module.
- **Done when:** initial gzip JS measurably drops; each lazy route loads on demand in browser checks; existing app tests pass.

---

## E. Maintainability

### E1. Reduce test coupling — P1
- **Problem:** 176 test files / 1,337 tests / 34.3k test lines vs 29.6k app lines. `app/navigation-session.test.ts` is 2,832 lines; `app.desktop-navigation.test.tsx` 2,213. Map suites use fake MapLibre classes (`FakeElement`, `FakeNavigationControl`) and 171 `querySelector` class assertions, so D4/D5 rewrites will break many lines for non-user-visible reasons. Good news: 1,049 `getByRole` queries show most tests are behaviour-level.
- **Action:** keep behaviour tests; move implementation-detail assertions into a few integration tests around the map adapter's public interface; split the giant files by concern as they are touched; delete fake-DOM assertions replaced by adapter contract tests.
- **Done when:** D4/D5 land with rewritten adapter-boundary tests and no new large test files.

### E2. Formatting tooling — P2
- **Problem:** no `.editorconfig` or Prettier in root or frontend; style rules exist only in `docs/agents/coding-standards.md:49-55`, which explicitly rejects a formatter. With many contributors and agents, style drift and noisy diffs are likely.
- **Action:** per DEC-5, add Prettier (document the reversal in coding-standards) or add `.editorconfig` plus ESLint autofix rules for quotes/semicolons/trailing commas.
- **Done when:** one command formats a file to the project style; coding standards match the tooling.

### E3. Docs consolidation and drift — P2
- **Problem:** duplicated and stale UI rules: `DESIGN.md` says five themes vs six shipped; `docs/ui/astryx-inventory.md` records PR-scoped bundle numbers as if current; `AGENTS.md`, `docs/agents/*`, `docs/ui/*`, and `CONTEXT.md` overlap; the handoff check asks contributors to grep docs for stale wording. `docs/ui/controls.md` carries long rationale blocks for token percentages.
- **Action:** make one UI doc the owner for controls, scales, themes and motion (with the others linking to it); remove superseded prose and historical measurements (move measurements to `docs/qa/`); keep `AGENTS.md` as links only.
- **Done when:** each UI rule has one home, and DESIGN/controls/scales/motion agree with the code.

### E4. CSS ownership follows code splitting — P2
- **Problem:** every feature imports its own stylesheet from its module, but everything is bundled up front because every feature is eagerly imported. `personal-waypoints.css` is 1,177 lines, `plan-content.css` 1,098, `form.css` 871.
- **Action:** after D6, confirm lazy features load their CSS with their chunk; during B1/A5 remove dead selectors and duplicated declarations; shrink the list of locally styled surfaces in `controls.md` as recipes replace them.
- **Done when:** no eager CSS belongs to a lazy feature; each feature stylesheet only owns layout after recipes land.

---

## F. Developer experience

### F1. Bundle budget and performance check that runs on main — P1
- **Problem:** `docs/qa/performance-comparison.md` records that the guarded performance collector rejects current `main` and requires pinned historical snapshots plus `NUSGO_GUARDED_PERFORMANCE_COLLECTION=1`. There is no per-PR performance or bundle budget, so regressions like the Astryx +169.59 kB gzip slice are caught only in hindsight.
- **Action:** add a PR check that compares gzip JS/CSS totals (same method as `docs/qa/settings-bundle-impact.md`) and one Lighthouse-CI or trace run of the preview URL (LCP/INP/TBT). Keep the historical harness for investigations.
- **Done when:** a PR that adds >N kB gzip fails or comments; the check runs on current main without manual snapshot rebuilding.

### F2. Committed visual smoke and a state catalog — P1
- **Problem:** the 25-image theme screenshot script is not committed (`docs/qa/surface-layering-baseline-629.md:173` ran an ad-hoc Playwright install), so captures go stale silently (the doc notes two re-runs). `/?gallery` covers control states only, not screens or page states.
- **Action:** commit a small screenshot harness for 5 key screens × 2–3 themes (plus 390 × 844 mobile for Explore/Stops/Plan) runnable in CI; extend the dev gallery into a state catalog covering empty, loading, error, long-content and reduced-motion states.
- **Done when:** CI captures and diffs the screenshot set; the gallery renders the page states without a backend.

### F3. Optional privacy-first UX signals — P2 (optional)
- **Problem:** nothing records aggregate failures (zero-result searches, journey errors, location denials, arrival fetch failures), so UX changes are guesses.
- **Action:** if maintainers accept, add minimal aggregate counters (server-side counts or local-only diagnostics in Settings). No identifiers, no per-user tracking; check `docs/agents/coding-standards.md` privacy rules first.
- **Done when:** the chosen mechanism is documented and privacy-reviewed.

---

## Suggested sequencing

1. **Phase 0 — decisions:** DEC-1 to DEC-5.
2. **Phase 1 — quick wins (low risk, high visible return):** A4 debris + lint removal, D1 unused timing fetch, D2 precache/backend-only data, B3 themed map control, B4 copy alignment, B7 error boundary.
3. **Phase 2 — foundations:** A1/A2/A3 library and form consolidation, C1 motion spec (with doc), B1 recipes and B2 empty states.
4. **Phase 3 — structural:** D4 map layers, D5 live-bus pipeline, D6 code splitting, D3 data payload, B8 URL state.
5. **Phase 4 — polish and guardrails:** B5 touch targets, B6 loading states, B9 map a11y, B10 mobile chrome, B11 settings, A5 scales, A6 theme set, C2/C3, E1–E4, F1–F3.

## Verification record

Each slice records in its commit/PR: exact `npm test`, `npm run lint`, `npm run build`, `git diff --check` results; browser checks with viewport sizes, head commit and interactions; any evidence made stale by later pushes. Performance claims cite measured numbers from the same method used before the change (bundle gzip totals, parse time, or interaction timing) — no unmeasured claims.
