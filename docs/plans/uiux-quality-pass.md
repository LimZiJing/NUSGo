# UI/UX Quality Pass — Consolidated Plan

Working branch: `fix/uiux-quality-pass` (worktree `.claude/worktrees/uiux-quality-pass`), created from local `main` at `af963f35`.

This document consolidates the UI/UX, animation, library, performance, and maintainability critique into one tracked list of work. It is a plan only: no code changes are included here.

Ground rules for every item:

- Commits are small and focused: one coherent change may be split into several small Conventional Commits, each a buildable step with its tests or docs where relevant and a body explaining intent and verification. Never WIP, fixup, temporary, or checkpoint commits.
- Each item that touches UI or the map gets targeted browser evidence (390 × 844 and 1280 × 800), keyboard checks for overlays/menus/sheets, and a reduced-motion check where motion changes.
- Final gates for each slice: `npm test`, `npm run lint`, `npm run build`, `git diff --check` (the worktree toolchain is set up — see Local environment below).
- Items marked **Decision** change agreed behaviour, top-level UI, themes, or storage/URL surface and need maintainer sign-off before implementation; outcomes are recorded in the Decisions table.

## Design constraints for this pass

- **Layout stays the same.** Preserve the current screen layout, navigation model, panel structure and map-first composition. This is a consistency and neatness pass (spacing, hierarchy, shared recipes, states, copy), not a redesign. Any structural change must be required by a specific item and noted in that item.
- **No information overload.** One primary task control per screen. Secondary content is small, quiet, optional, data-driven, and hidden when there is nothing to show (see B2).
- **Icon-first, text-short.** Conventional icons with accessible names for universal actions; icon + short label where an icon is ambiguous; visible text stays where it carries meaning (status, data, unclear actions). See A7 and B12.

## Local environment (worktree)

The worktree's dependencies are linked from an existing install instead of reinstalled (same lockfile dependency set):

- Source install: `C:\NUS\Personal Github Repos\NUSGo\.claude\worktrees\settings-about-feedback-form\node_modules` (vite 8.2.2, vitest 5.0.1, react 19.2.8, typescript 6.0.3, maplibre-gl 6.8.0, `@astryxdesign/*` 0.7.16, `@base-ui/react` 1.8.0, `@dnd-kit/*` 0.5.3, lucide-react 1.52.0, jsdom 29.1.1).
- Layout: this worktree has a real `node_modules/` directory containing per-package NTFS junctions to that install (except `@nusgo`), `@nusgo/shared`, `@nusgo/backend` and `@nusgo/frontend` junctions to this worktree's own directories, a `.bin` junction, and a copied `.package-lock.json`. `frontend/node_modules` and `backend/node_modules` are empty writable directories for caches.
- Verified: `vite --version` → 8.2.2, `tsc --version` → 6.0.3, and `vitest run src/ui/theme.test.ts` → 12 tests passed.
- If the source worktree is removed these junctions break: re-point them with the same procedure or run `npm ci` inside this worktree after `node scripts/worktree/setup.mjs --unlink`. Before removing this worktree, unlink its directory junctions first.

## Preserve (do not regress)

- Map-first IA: Explore / Stops / Plan sharing one map, desktop column ↔ mobile detented sheet.
- Accessibility discipline: 26 `aria-live` regions, focus-return rules, 36px touch-target standard, contrast-tested theme tokens with the theme-token tests, reduced-motion equivalents for every cue.
- Domain vocabulary from `CONTEXT.md` and provider/attribution visibility.

---

## Decisions

Recorded 2026-12-15 (triage).

| ID | Question | Status / outcome |
| --- | --- | --- |
| DEC-1 | UI library foundation | **Resolved: keep NUSGo's own controls + Base UI; remove Astryx** (`@astryxdesign/core`, `@astryxdesign/cli`, `@stylexjs/stylex`). See A1/A2/A3. |
| DEC-2 | Theme set and Rainroom | **Resolved: remove Rainroom; keep Light, Dark, NUS, Matcha, Sakura.** See A6 (Rainroom removal scope) and C2 (merged into A6). A stored `rainroom` preference must fall back to `system`. |
| DEC-3 | URL and history state | **Resolved: approved — minimal scope.** View + selected stop/venue/route in the query string with `pushState`/`popstate`. Never personal waypoint data or coordinates. See B8. |
| DEC-4 | 3D live-bus marker layer default | **Resolved: no.** The opt-in 3D live-bus layer stays off by default. Live bus arrival timings are a separate, always-on feature and are not part of this decision. |
| DEC-5 | Tooling additions (CI bundle budget, committed visual smoke, formatter) | **Resolved: no for now.** Items F1, F2 and E2 are deferred, not rejected permanently. Manual verification remains the guardrail until revisited. |

---

## A. Design system and libraries

### A1. Remove Astryx; keep NUSGo controls + Base UI (DEC-1 resolved) — P0
- **Problem:** three visible control systems coexist: NUSGo primitives, Astryx, and Base UI, with 18 `--color-*`/`--radius-*` bridge variables in `features/settings/styles/settings-content.css`. The same control has two implementations: Astryx `SegmentedControl` in Settings → Appearance, NUSGo `SegmentedControl` in Explore and Stops. `ui/styles/shared/index.css` imports the full `astryx.css` (+44.7 kB gzip CSS and +124.9 kB gzip JS cumulative before-pilot → Settings; `docs/qa/settings-bundle-impact.md`).
- **Scope (current Astryx consumers to migrate to NUSGo primitives / Base UI):**
  - `features/settings/components/appearance-section.tsx` — Astryx `SegmentedControl` → existing NUSGo `SegmentedControl`.
  - `features/settings/settings-content.tsx` — Astryx `Button`, `TextInput` → NUSGo `Button`, `SearchField`/native input.
  - `features/waypoints/community/submission/form.tsx`, `fields.tsx`, `floor-picker.tsx` — Astryx `TextInput`, `TextArea`, `NumberInput`, `RadioList`, `Collapsible`, `ToggleButton`, `Button`, `IconButton`, `Icon` → NUSGo controls + Base UI fields (see A3). This is the largest slice (748-line `fields.tsx`).
  - `features/waypoints/personal/personal-waypoint-placement.tsx` — Astryx `Button`, `TextInput` → NUSGo `Button` and field input.
  - `ui/map-overlay-icon-button.tsx` — Astryx-backed adapter → NUSGo `IconButton` with the existing 44px map-overlay styling and state/label props preserved.
  - `ui/styles/shared/index.css` — remove `@import '@astryxdesign/core/astryx.css'`.
  - Remove `@astryxdesign/core`, `@astryxdesign/cli` and `@stylexjs/stylex` from `frontend/package.json`; update the lockfile.
  - Docs/guidance: remove the Astryx block and scope note from `AGENTS.md`; delete `docs/ui/astryx-inventory.md` (its PR-scoped bundle history already lives in `docs/qa/settings-bundle-impact.md`); update the Astryx references in `docs/ui/controls.md` (migration checklist / MapOverlayIconButton wording). Keep `docs/qa/settings-bundle-impact.md` as a historical record.
- **Action:** execute the slice in the order above, smallest first; re-run the theme-token and control tests; verify focus rings, touch highlights, 36/44px targets and all five theme palettes for every migrated control.
- **Done when:** no source file imports `@astryxdesign/*`; `astryx.css` is no longer loaded; the dependencies and docs are updated; the bundle delta is measured and recorded in the commit/PR.
- **Status:** Done 2026-12-16 — commits `c0cac17b` (Appearance NUSGo SegmentedControl), `d5dbb4f2` (Settings NUSGo Button + SearchField), `e2d59f01` (Community submission fields on Base UI + NUSGo controls), `6684c194` (placement panel NUSGo Button + Base UI Field/Input), `a8266b53` (MapOverlayIconButton on NUSGo IconButton), `96a930f2` (astryx.css import and Settings token bridges removed), `7c83fc6f` (Astryx/StyleX removed from package.json + lockfile 487→392 packages), plus this docs update (AGENTS Astryx block/scope removed, `docs/ui/astryx-inventory.md` deleted, `docs/ui/controls.md` MapOverlayIconButton wording updated, `docs/qa/settings-bundle-impact.md` kept). Gates: `npm run lint` passed; `git diff --check` clean; frontend workspace build passed (root build still fails on pre-existing backend `eateries` type errors); frontend tests 1703 passed, 1 failed (pre-existing `community-waypoints.test.ts` checked-in dataset mismatch; `scripts/performance/summarize-sheet-evidence.test.mjs` flaked in one full run and is unrelated). Browser (built preview at 1280×800 and 390×844): Appearance segmented groups 44px, Settings search/sections, Community submission categories/building/floor/More details/NumberField validation focus, placement panel coordinate editing + Escape focus return, map overlay 44px buttons with expanded state, all without horizontal overflow. Bundle delta (same method as `docs/qa/settings-bundle-impact.md`, `VITE_API_ORIGIN=https://api.nusgo.invalid npm --workspace @nusgo/frontend run build`, all JS/CSS in `frontend/dist/assets`, Node gzip): pre-A1 `ad4431f1` JS 3,110,947 B raw / 905,797 B gzip, CSS 565,434 B raw / 86,371 B gzip; after A1 JS 2,669,042 B / 762,718 B gzip, CSS 279,126 B / 41,446 B gzip; deltas JS -441.91 kB raw / -143.08 kB gzip, CSS -286.31 kB raw / -44.93 kB gzip, total **-188.00 kB gzip**.

### A2. Remove dead and oversized dependencies — P1
- **Problem:** `@stylexjs/stylex` is declared in `frontend/package.json` and imported nowhere in `frontend/src` (removed with Astryx under A1). `@dnd-kit/react` + `@dnd-kit/helpers` (two packages) exist only to reorder personal waypoints.
- **Action:** remove `@stylexjs/stylex` with Astryx. Replace drag reorder with Move up / Move down menu items, which are lighter and better for keyboard use, then remove `@dnd-kit`.
- **Done when:** no direct dependency is unused; reorder works with keyboard and pointer without `@dnd-kit`.
- **Status:** Done 2026-12-18 — commits `9b905ba4` (Edit list rows use per-row Move up/Move down/Remove controls with boundary disabling, announcements and focus retention; drag/keyboard-reorder state, grip styling, escape hook and GripVertical wrapper removed; docs behaviour and manual smoke updated) and `41dc75a8` (`@dnd-kit/react`, `@dnd-kit/helpers` and the lockfile's 7 `@dnd-kit/*` entries plus unreachable `tslib` removed). Gates: `npm run lint` passed; `git diff --check` clean; frontend build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`); `npm test` 1701 passed, 3 failed (pre-existing `community-waypoints.test.ts` checked-in dataset mismatch and `summarize-sheet-evidence.test.mjs`). Browser on built local-rehearsal preview (1280×800 and 390×844): Edit list shows 36×36 Move up, Move down and Remove controls, first/last boundaries disabled, no row or page overflow; trusted pointer click and Space key both reordered and persisted with focus retained in the moved row and position announcement; desktop keyboard test passed.

### A3. Unify both waypoint forms on Base UI — P1
- **Problem:** Personal Waypoint form uses Base UI (`Autocomplete`, `Field`, `Form`, `Radio`); Community Waypoint submission uses Astryx (`TextInput`, `TextArea`, `NumberInput`, `RadioList`, `Collapsible`, `ToggleButton`, `Button`). Recent commits (`6b4e1e21`, `c29e01b3`) fixed focus-ring/touch-highlight bugs that only existed in the Astryx path.
- **Action (confirmed in triage 2026-12-15):** rebuild the Community submission fields on Base UI + NUSGo primitives as part of A1, using Base UI wherever it adds real behaviour (`@base-ui/react` 1.8.0 ships `Field`, `Input`, `NumberField`, `Radio`/`RadioGroup`, `Collapsible`, `Toggle`/`ToggleGroup`, `Fieldset`, `Form`):
  - `TextInput` → `Field` + `Input`.
  - `TextArea` → `Field` + `Field.Control render={<textarea />}` (Base UI has no Textarea primitive; keeps label/error wiring in Base UI).
  - `NumberInput` → `NumberField` (style the spinbutton/steppers).
  - `RadioList` → `RadioGroup` + `Radio`.
  - `Collapsible` → `Collapsible`.
  - `ToggleButton` → `Toggle` composed with NUSGo `Button` through `render` where clean, otherwise NUSGo `Button` + `aria-pressed`.
  - `Button`/`IconButton`/`Icon` stay NUSGo `Button`/`IconButton` and `ui/icons` wrappers.
  - Remap feature CSS from Astryx classes/data attributes to Base UI state attributes; give `NumberField` and `Collapsible` extra test and browser attention (spinbutton/stepper behaviour, disclosure state).
  - Delete the duplicate label/error/focus/touch CSS and the `.settings-content` token bridges.
- **Done when:** both waypoint forms share one field/error/focus implementation and test helper; no Astryx field remains; keyboard, focus and touch-highlight behaviour verified in the browser (390 × 844 and 1280 × 800).
- **Status:** Done 2026-12-16 with A1 via commit `e2d59f01` — Community submission `form.tsx`/`fields.tsx`/`floor-picker.tsx` rebuilt on Base UI (`Field`, `Input`, `Field.Control render={<textarea />}`, `NumberField`, `RadioGroup`/`Radio`, `Collapsible`) plus NUSGo `Button`/`IconButton` and `ui/icons`; toggles use NUSGo `Button` with `aria-pressed`; form CSS rewritten to Base UI state attributes (`:has([data-checked])`, `:focus-visible`, `aria-invalid`) with the duplicated Astryx/legacy label/error/focus rules consolidated; `.settings-content` token bridges deleted in `96a930f2`. Both waypoint forms now use Base UI field primitives for labels, errors and focus. Gates: 27/27 community form tests, 12/12 placement tests; lint/build/diff check passed as recorded under A1; browser evidence at 390×844 and 1280×800 covered category radios, building combobox, floor chips, More details disclosure, NumberField invalid focus and keyboard focus rings.

### A4. Remove scaffold debris and the global button override — P0 quick win
- **Problem:** `ui/styles/shared/base.css` still styles `#root { text-align: center; border-inline: 1px solid … }` and `h1`/`h2` display rules from the Vite starter (the 56px `h1` is used only by the dev gallery). A global `button:not(:disabled):not([aria-pressed='true'])…:hover` rule forces every custom control to opt out via `data-hover-treatment='custom'`, and is protected by a custom CSS linter (`frontend/scripts/lint-css.mjs`, `css-bare-button.test.mjs`) with an allowlist.
- **Action:** delete the `#root`, unused `h1`/`h2` and global `button` rules; give the four affected consumers explicit class-based hover styles; delete the bare-button lint rule, its test, and its documentation section.
- **Done when:** panels no longer need to re-assert `text-align: start`; no rule requires an opt-out attribute; the lint script is gone or only checks real invariants.
- **Status:** Done 2026-12-15 — commits `4155f67e` (base styles + explicit consumer states, opt-out attribute removed) and `657e8426` (bare-button lint, allowlist and docs removed). Gates: `npm run lint` passed; `git diff --check` passed; frontend build passed; `npm test` had one pre-existing unrelated failure in `community-waypoints.test.ts` (checked-in dataset has 6 features from main's `62122d96`; test still expects 1); backend tests/typecheck pre-existing red on removed `eateries` data. Browser (1280×800, 390×844 on `657e8426`): `#root` border 0px and text-align start; nav tab, More overlay button and native PWA install row hover match `--surface-control-hover`; shared More row hover matches `--surface-raised`; Settings text-align start.

### A5. Consolidate design scales — P2
- **Problem:** `docs/ui/scales.md` defines type/radius/spacing scales, and `type-scale.test.ts` enforces font sizes, but radius still has 10 tokens (`sm` through `pill` including `status`, `panel`, `timeline`), `--space` is bypassed by 561 raw `px` values in feature CSS, 10px spacing is explicitly "not migrated yet", and display sizes above 24px are literals.
- **Action (mapping confirmed in triage 2026-12-15):** collapse radii to 4 roles: `control` 10px (keep `md` 8px for the nested inner radius), `card` 10px, `panel` 6px, `pill` 999px; snap `sm` (4px) and `status` (5px) → `panel`, `md` (8px) → `control`, `lg` (12px) and `timeline` (14px) → `card`. Keep the old alias names in `tokens.css` until stylesheets are migrated, then delete them. Finish the 10px spacing migration where the rounding rule in `scales.md` applies, remove display-size literals no product screen uses (30/36/56px; 56px survives only in the dev gallery removed by A4), and update `scales.md` and `DESIGN.md`'s frontmatter.
- **Done when:** the token tables match what the code uses (only the four radius roles remain); the CSS checks pass; no unused scale tokens remain.

### A6. Remove Rainroom; keep five themes (DEC-2 resolved) — P1
- **Problem:** the app ships six themes; `frontend/DESIGN.md` still says "five named themes"; `docs/ui/controls.md` documents Rainroom as a sixth. Rainroom adds 417 CSS lines, two animated SVG layers, a component, and theme-specific z-index overrides for a decorative effect that contradicts the calm, map-first design.
- **Scope (removal):**
  - Delete `frontend/src/ui/themes/rainroom/` (`index.css`, `index.ts`, `metadata.ts`, `rainroom-atmosphere.tsx`, `rainroom-drops.svg`, `rainroom-rain.svg`, `theme.test.ts`).
  - `frontend/src/ui/themes/catalog.ts` — remove `RAINROOM_THEME`; `THEME_CATALOG` becomes the five core themes (`light`, `dark`, `nus`, `matcha`, `sakura`).
  - `frontend/src/app/app.tsx` — remove the `RainroomAtmosphere` import (`:16`) and render (`:1271`).
  - `frontend/src/features/settings/settings-content.tsx` — remove `rainroom` from the Settings search terms (`:49`).
  - `frontend/src/ui/styles/shared/theme-tokens.test.ts` — drop the `../themes/<id>/index.css` layout branch and its Rainroom comment; the test keeps enumerating `THEME_CATALOG` files in `themes/`.
  - Confirm `readThemePreference()` (`ui/theme.ts`) falls back to `system` for a stored `rainroom` value (it validates via `isTheme`, so removing the catalog entry is sufficient — add/keep a test).
  - Docs: update `docs/ui/controls.md` (theme description, `--control-border` table, Rainroom rationale paragraphs), `docs/ui/behaviour.md:94` (Appearance description), `docs/agents/architecture.md:21` (Rainroom ownership bullet). `frontend/DESIGN.md`'s five-theme wording becomes accurate again. `docs/research/rainroom-theme-effects.md` stays as a historical note.
- **Action:** remove in the order above; verify the gallery (`/?gallery`) and Settings → Appearance still render all five themes; run theme-token tests.
- **Done when:** no `rainroom` references remain in source or active docs; the picker offers five themes; unknown/stored Rainroom preference safely resolves to `system`; theme-token tests pass.
- **Status:** Done 2026-12-18 — commit `81f0f2c6` deletes `frontend/src/ui/themes/rainroom/`, removes `RAINROOM_THEME` from the catalog, the `RainroomAtmosphere` render and Settings search term, drops the theme-token test's `../themes/<id>/index.css` branch, and adds a stored-`rainroom` fallback test. Active docs (`docs/ui/controls.md`, `docs/ui/behaviour.md`, `docs/agents/architecture.md`, `docs/qa/manual-smoke-check.md`) updated; research and historical QA notes left intact. Gates: theme-token/theme/gallery/appearance/settings tests 90 passed; `npm run lint` passed; `git diff --check` clean; frontend build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`), CSS 278.92 kB raw / 41.62 kB gzip → 260.87 kB / 37.78 kB gzip; `npm test` 1690 passed, 1 failed (pre-existing `community-waypoints.test.ts` dataset mismatch), 1 skipped (backend not run after frontend failure). Browser on built local-rehearsal preview (1280×800, 390×844): stored `rainroom` resolved to system/light with no atmosphere element; Appearance offers System/Light/Dark plus NUS/Matcha/Sakura only, all five palettes applied with `--control-border` present, 44px controls and no overflow. Gallery is DEV-only and not in the preview bundle; `gallery.test` covers its five frames.

### A7. One icon source: Lucide → UI wrappers and map icons — P1
- **Problem:** the icon set exists twice. `ui/icons/index.tsx` wraps 57 Lucide icons for React use, while `infrastructure/map/svg-icons.ts` hand-copies the path data of 10 of the same Lucide glyphs (`circle-dot`, `armchair`, `coffee`, `tree-pine`, `star`, `droplets`, `printer`, `toilet`, `cup-soda`, `navigation`) as raw `d` strings for MapLibre markers and popups. If Lucide changes a glyph, the two copies diverge silently. `features/waypoints/personal/components/personal-waypoint-details.tsx:1` also imports `FileText` directly from `lucide-react`, bypassing the wrapper rule in `ui/README.md`.
- **Action (confirmed in triage 2026-12-15):**
  - Keep `lucide-react` as the only icon package; make `ui/icons` the only module that imports it. Add the missing `FileTextIcon` wrapper and use it in `personal-waypoint-details.tsx`.
  - Keep the hand-written `iconNodes` table in `svg-icons.ts` as the runtime source — no generation script and no build step.
  - Add a parity test that renders each of the 10 Lucide icons through `@testing-library/react` and compares the rendered SVG shape nodes (tag + geometry attributes, ignoring `key`/styling attributes) against the table. A Lucide glyph change fails the test and names the icon.
  - Do not import Lucide's internal `dist/esm/icons/*.mjs` modules at runtime: they are not a public entry point and ship without type declarations.
  - Keep `ui/brand-assets/` separate (product and external brand SVGs are not UI icons).
- **Done when:** only `ui/icons/index.tsx` imports `lucide-react`; the parity test passes for every map icon; the map subset stays in lockstep with the wrapped Lucide icons; adding a new icon means adding one wrapper plus an entry in the map subset when needed.
- **Status:** Done 2026-12-18 — commit `ce712c2b` switches personal waypoint details to the existing `FileTextIcon` wrapper so only `ui/icons/index.tsx` imports `lucide-react`, rewrites the map SVG parity test to render each of the ten Lucide icons through `@testing-library/react` and compare shape nodes (tag + geometry attributes, ignoring styling attributes) with the runtime table, adds `FileTextIcon` to the wrapper test, and documents the map subset invariant in `frontend/src/ui/README.md`. Gates: svg-icons/icon-wrapper/personal-details tests 14 passed; `npm run lint` passed; `git diff --check` clean; frontend build passed; `npm test` 1690 passed, 1 failed (pre-existing `community-waypoints.test.ts` dataset mismatch), 1 skipped (backend not run after frontend failure). Browser on built local-rehearsal preview (1280×800, 390×844): waypoint details note icon is `svg.lucide-file-text` with `aria-hidden="true"`/`focusable="false"`, map marker uses `svg.lucide-circle-dot`, no overflow.

---

## B. Visual polish and UX

### B1. Consistency and neatness pass — layout unchanged — P1
- **Problem:** the design brief ("warm, approachable, The Quiet Wayfinder") is not visible in the product: system-ui everywhere, neutral cards, no product typography hierarchy; feature stylesheets each invent padding/type for cards and rows (10/12/16px paddings; `controls.md` lists a long set of locally styled surfaces).
- **Constraint:** keep the existing layout, screen structure and control placement. The work is standardising what is already there — not moving, adding or removing panels.
- **Action (recipes approved in triage 2026-12-15, using existing tokens only):** define one recipe each for card, list row, section heading, chip row and status row; apply them in place to Explore, Stops, Plan and More; replace one-off padding/type values with the recipes and tokens without changing element order or layout; remove dead and contradictory declarations; update `DESIGN.md` recipes.
  - Card: `--surface-card`, 1px `--border-card`, radius 10px (`--radius-card`), padding 12px.
  - List row: 12px vertical / 8px horizontal padding, 36px minimum height.
  - Section heading: 16px, weight 600; panel titles stay 20px (`--font-size-xl`) so hierarchy is not flattened.
  - Chip row: 8px gap. Status row: 12px text + status dot.
  - Typography stays `--sans` (no new font).
  - Grouped list rows (Plan journey summaries, route timeline) stay borderless with radius 0 as the "row inside a card" variant.
- **Known differences from the current UI (accepted with the recipes):**
  - Explore result cards: radius 12px → 10px, padding `10px 12px` → 12px, background `--surface-muted` → `--surface-card`.
  - Primary list rows shrink: More rows `min-height: 54px` → 36px; Explore results `min-height: 3.5rem` → 36px; row padding `8px 10px` → `12px 8px`.
  - Stop cards already use `--surface-card` / `--radius-card` / `--border-card`; the recipe mainly removes their shadow variance and normalises padding.
- **Done when:** before/after screenshots keep the same layout skeleton and show consistent spacing, type, radii and states across the four areas; the recipe deltas above are visible and intentional; `controls.md`'s locally styled surface list shrinks.
- **Status:** Done 2026-12-20 — commit `e11c448d` adds shared card, list-row (including the grouped row-inside-card variant), section-heading, chip-row and status-row recipes in `ui/styles/shared/recipes.css` and composes them across Explore (result and nearby-stop cards, route timeline stops and card, headings, status rows), Stops (stop cards, departures card, status rows), Plan (trip card, journey cards and summaries, search results/headings/filters, status rows) and More (destination rows and the PWA install row). Dead and duplicate declarations are removed; `frontend/DESIGN.md` records the recipes and `docs/ui/controls.md` shrinks the locally styled surface list. Gates: `npm test` scripts/shared passed, frontend 1690 passed, 1 failed (pre-existing `community-waypoints.test.ts` checked-in dataset mismatch), 1 skipped (backend not run after frontend failure); `npm run lint` passed; frontend workspace build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`); root `npm run build` fails at the pre-existing backend `eateries` typecheck (`reminders.test.ts:46`, `alight-reminders-upstream.test.ts:35`); `git diff --check` clean. Browser on built local-rehearsal preview (1280×800 and 390×844): before/after screenshots for Explore, Stops, Plan and More keep the same panel skeleton and element order; computed values match the recipes (Explore results 12px padding/10px radius/36px min-height, More rows 12×8 padding, stop and trip cards 12px padding, recipe headings 16px/600, filter chip gap 8px), keyboard/scroll structure unchanged and no horizontal overflow.

### B2. Minimal default content on root screens — definition and bounds — P1
- **Problem:** root screens are mostly empty space with one line of text — Explore's empty state is an icon plus "Search for a venue"; Plan is two inputs in a 360px column; More is four rows above a large empty area. The app already holds 729 venues, 39 food venues, favourites, and personal waypoints.
- **What "useful content" means here:** a small set of shortcuts to things the user can act on immediately, built only from data the app already has. It is not filler, explanation, or a feed. Hard limits:
  - At most **one** compact block per root screen, max **4 rows** (or one row of 4 chips). No multiple blocks stacked.
  - Only shown when it has real items. Blocks appear only when backed by existing data; an empty block is **hidden**, never replaced with placeholder or explanatory text.
  - No explanatory paragraphs or promotional copy; at most a single short label (e.g. "Saved places"). Icons + short labels preferred over sentences.
  - Lower visual weight than the primary control (search field / endpoint inputs): use existing muted text and secondary surfaces; sits below the primary control and disappears when the user starts typing.
  - No new network requests, no new data source, no new local storage, no sorting/ranking logic.
  - Keyboard order follows the visual order; shortcuts are real buttons/links with accessible names.
- **Per screen:**
  - **Explore:** search field (primary); below it one row of four shortcuts — Rooms, Food, Buildings, Bus stops — using the existing venue-kind icons, each opening that filter/list. Always shown (venue data exists). No Recent row and no recents storage in this pass. Nothing else.
  - **Stops:** already populated (Nearby list). No new block; the existing location notice stays.
  - **Plan:** origin/destination inputs (primary); up to 3 rows of saved places (existing personal waypoints), only when they exist. No recent-trips storage; if none exist, leave the space empty.
  - **More:** no new content. Four rows and open space are fine.
- **Confirmed in triage 2026-12-15:** optional Recent blocks are dropped from this pass — no new localStorage key, no privacy surface. Only existing data backs the blocks.
- **Done when:** screenshots show at most one bounded block per root screen; blocks vanish when there is no data; no new network traffic; no screen gains an explanatory paragraph.
- **Status:** Done 2026-12-20 — commit `e9f8ca44` adds the Explore venue-kind shortcut row (Rooms, Food, Buildings, Bus stops chips with venue-kind icons; clicking opens that kind's canonical-order list, clicking again closes it, typing hides the row and clears the kind filter) via `browseExploreByKind` in `domain/venue/explore-search.ts`, and the Plan saved-places block (up to three Personal Waypoints in saved order, choosing one sets the destination, hidden when empty or while searching). Stops and More get no new block; no storage, network or ranking was added; `docs/ui/behaviour.md` records both behaviours. Gates: `npm test` scripts 2 pre-existing flaky `summarize-sheet-evidence.test.mjs` failures; frontend 1696 passed, 1 failed (pre-existing `community-waypoints.test.ts` dataset mismatch), 1 skipped (backend not run after frontend failure); `npm run lint` passed; frontend workspace build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`); root `npm run build` still fails at the pre-existing backend `eateries` typecheck; `git diff --check` clean. Browser on built local-rehearsal preview (1280×800 and 390×844): four shortcut chips stay on one 36px row with no overflow; Food opens 39 results with `aria-pressed`; Plan lists three saved places in saved order, sets the destination to Quiet bench, hides the block when no waypoints exist, and no extra localStorage keys appear. Before/after screenshots captured.

### B3. Map clarity and themed map chrome — P1
- **Problem:** the legend always shows five entries including Origin/Destination when no journey exists, and "On selected route" vs "Other bus stop" use near-identical hollow circles (`ui/styles/shared/map.css:115`). Stop labels and basemap labels collide at default zoom (`docs/qa/screenshots/issue-629-after/*-explore.jpg`, `*-stops.jpg`). MapLibre's stock `NavigationControl` (`infrastructure/map/lifecycle.ts:126`) is unthemed white in dark themes. The dev-only "Test time" control is gated by `import.meta.env.DEV` and is not a production issue.
- **Action (confirmed in triage 2026-12-15):** render only the legend rows relevant to the current state (hide Origin/Destination unless a journey exists; hide route rows unless a route is selected); differentiate stop marker shapes (selected/on-route stop = filled accent marker, other stop = hollow muted ring, origin/destination keep their own glyphs); replace the stock `NavigationControl` with a NUSGo-themed map control built from `IconButton` + theme tokens (do not restyle MapLibre's CSS); label decluttering is handled by D4's native MapLibre collision, not in this item.
- **Done when:** screenshots in all five themes show a themed map control, a contextual legend, and no overlapping label clusters at the default camera (label cleanliness arrives with D4).
- **Status:** Done 2026-12-15 — commit `b91037eb` replaces the stock `NavigationControl` with `MapNavigationControl` built from `IconButton` + tokens (zoom in/out and reset north, wired through `MapSession.resetNorth` and the command adapter; hidden on mobile via the layout media query), extracts `MapLegend` so route rows appear only while a route is selected and Origin/Destination only while a journey exists, and styles selected/on-route stops as filled route-colour dots while other stops stay hollow muted rings. Gates: lint + `git diff --check` passed; frontend build passed; targeted map/app tests 180 + 166 passed; `npm test` same single pre-existing `community-waypoints.test.ts` failure (1699 frontend tests passed). Browser on the commit (built preview, 1280×800 and 390×844): stock `.maplibregl-ctrl-zoom-in/-out/-compass` count 0 and `.maplibregl-ctrl-top-right` empty; 3 custom buttons 44×44 at top-right, themed backgrounds differ per theme (`light`/`dark`/`nus`/`matcha`/`sakura` screenshots captured); clicking Zoom in moved a stop marker 1942px; keyboard Tab reached the control with a visible 2px focus outline; default legend text `Venues Community Waypoints`, route A1 selection adds `On selected route Other bus stop` with filled red legend/stop markers (12) and transparent ring other markers (21); mobile hides control and legend. Journey legend rows (`Origin`/`Destination`) verified by `MapLegend` unit test (preview has no backend journey). Map label decluttering remains with D4; no marker/legend overlap introduced.

### B4. Copy and terminology alignment — P0 quick win
- **Problem:** one screen uses four names for the same workflow: "Find venue" (segmented control), "Find a venue" (heading, `features/explore/explore-content.tsx:57-62`), "Search for a venue" (empty state), "Search places or bus stops" (placeholder). `CONTEXT.md` defines the canonical term as **Find venue**.
- **Action:** align headings, placeholders, empty states and live announcements to `CONTEXT.md` terms.
- **Done when:** a search of UI copy finds one term per concept.
- **Status:** Done 2026-12-15 — commit `b63d0cc2` aligns the panel heading, live announcement, placeholder, prompt, empty state, unavailable status, results label, clear-button label and mobile sheet summary to **Find venue** / **Venue**. Gates: lint + `git diff --check` passed; frontend build passed; targeted Explore/app tests 188 passed; `npm test` same single pre-existing `community-waypoints.test.ts` failure (1694 frontend tests passed). Browser (1280×800 and 390×844 on the commit, real mouse tap Explore → Find venue): heading `Find venue`, placeholder `Search venues or bus stops`, prompt `Search for a venue or bus stop`, unmatched query status `No matching venues or bus stops.`

### B5. Resolve undersized touch targets — P1
- **Problem:** `docs/ui/controls.md:103` records three shipping controls below the 36px standard: inline `BackButton` 23px, compact `RouteChip` 24px, Plan search filter chips 28px. These are high-frequency mobile controls.
- **Action:** raise each to at least 36px hit area (visual size may stay compact via padding/pseudo-element) and remove the exceptions from `controls.md`.
- **Done when:** the three targets pass the 36px rule and their tests cover the hit area.
- **Status:** Done 2026-12-20 — commit `ce5c9e3c` raises inline `BackButton` to the 36px touch height, keeps compact `RouteChip` at 24px visual size with a centered pseudo-element 36×36 hit area, and keeps Plan search filter chips at 28px visual size with the same 36px hit-area extension. CSS contract tests cover all three; `docs/ui/controls.md` drops the undersized-controls exception and notes the inline back button's 36px height. Gates: `npm test` scripts/shared passed; frontend 1701 passed, 1 failed (pre-existing `community-waypoints.test.ts` dataset mismatch), 1 skipped (backend not run after frontend failure); `npm run lint` passed; frontend workspace build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`); root build still fails at the pre-existing backend `eateries` typecheck; `git diff --check` clean. Browser on built local-rehearsal preview (1280×800 and 390×844): `elementFromPoint` resolves the compact route chip 5px outside its 24px box (36px hit area), the Plan filter chip 3px above and below its 28px box, and the 36px-tall inline BackButton at both top and bottom; no overflow.

### B6. Loading states and perceived performance — P1
- **Problem:** every loading state is a text line ("Loading map data…", "Loading stops…", "Loading bus routes…", "Loading approved Community Waypoints…"); the map stays empty until data validates; cold start to markers-ready is ~1.6 s (`docs/qa/performance-comparison.md`).
- **Action:** paint the basemap and map chrome before data arrives; add skeleton rows for stop lists and search/route lists; keep status text for assistive tech via the existing live regions.
- **Done when:** first paint shows the map and the active panel's structure; reduced-motion and screen-reader output remain correct.
- **Status:** Done 2026-12-20 — commit `7bfa5a57` mounts the map session in a layout effect with a token fallback surface so the map shell and chrome paint before data, adds shared `SkeletonRows` (`ui/skeleton.tsx`, `styles/shared/skeleton.css`) with stop/result/route/category variants that are `aria-hidden`, and converts Stops, venue search, bus routes and Community Waypoint loading states to skeleton rows while keeping the loading strings in polite live status regions (visually hidden while loading). `--motion-duration-skeleton` drives the pulse and `prefers-reduced-motion`/sheet-motion suppression remove it; failure and unavailable messages still appear when loading ends without data; `docs/ui/behaviour.md`, `docs/ui/motion.md` and `frontend/DESIGN.md` document the behaviour. Gates: `npm test` scripts/shared 8 files/106 tests passed; frontend 1710 passed, 1 failed (pre-existing `community-waypoints.test.ts` dataset mismatch), 1 skipped; `npm run lint` passed; frontend workspace build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`); root build still fails at the pre-existing backend `eateries` typecheck; `git diff --check` clean. Browser on built local-rehearsal preview with data delayed 1500ms (SW/cache bypassed) at 1280×800 and 390×844: first paint shows the full-viewport map canvas (`rgb(248, 250, 252)` fallback), navigation control, legend and More button; 5 stop skeletons, route chip placeholders + 4 timeline rows, 5 result skeletons and 4 category skeletons appear while loading; no visible "Loading …" paragraphs remain; hidden polite status text is present; reduced motion computes `animation-name: none` / `0s` versus `ui-skeleton-pulse` / `1.2s`; skeletons disappear after data resolves with no horizontal overflow. Screenshots in `b6-evidence`.

### B7. Render error boundary — P0 quick win
- **Problem:** no `ErrorBoundary`/`componentDidCatch` exists in `frontend/src`. A render exception in any feature unmounts the whole tree with no recovery path. Data failures have user-safe messages (`app/explore-panel-status.ts`); render failures do not.
- **Action:** add a root error boundary with a Reload action, and one around each lazily loaded feature (once D6 exists) so one screen's failure does not take down the map shell.
- **Done when:** a thrown render error in a feature shows a user-safe fallback and leaves the rest of the app usable.
- **Status:** Done 2026-12-15 — commit `3895dfed` adds `ErrorBoundary` (`ui/error-boundary.tsx`, token-styled fallback with a Reload action, details only logged to the console), wraps the root render in `main.tsx`, and wraps the Plan, Explore, Stops and More panel contents in `app/composition/app-views.tsx`. Gates: lint + `git diff --check` passed; frontend build passed; `npm test` same single pre-existing `community-waypoints.test.ts` failure (1703 frontend tests passed); new `error-boundary.test.tsx` and `app-views.test.tsx` cover user-safe fallback, Reload invocation, sibling isolation, and a thrown Explore render leaving the navigation usable. Browser smoke on the commit (1280×800 built preview): no fallback in the healthy app, Explore→Stops switching works with zero `.error-boundary` elements; an injected render fault is not reachable from the preview URL, so the failure path is covered by the component and AppViews tests.

### B8. Minimal URL and history state (DEC-3 resolved) — P1
- **Problem:** the only URL parsing is `parsePushClickTarget` (`pwa/push-click.ts`, `?stop=` / `?view=stops`); `app.tsx:492` only clears the query. Refresh resets to Explore, nothing is shareable, and the browser/OS back gesture leaves the app instead of stepping back a panel.
- **Action (minimal approved scope; param contract confirmed in triage 2026-12-15):**
  - Query params: `?view=explore|stops|plan|more`, `?stop=<id>`, `?venue=<id>`, `?route=<id>`. Unknown or invalid values are ignored with the same untrusted-input handling as `parsePushClickTarget`. Existing `?view=stops` and `?stop=<id>` shapes stay compatible so push links still deep-link.
  - Use `history.pushState` for user-initiated view/selection changes so Back steps in-app; use `replaceState` when the current entry is corrected or cleared.
  - After `scheduleLaunchPushClick` handles and clears the query, do not write params back until the next user action.
  - Keep personal waypoint data, notes, coordinates and search text out of the URL.
- **Done when:** reload, share link, and back/forward restore view and selection in a browser check; stored/pushed notifications still deep-link.

### B9. Map accessibility — P2
- **Problem:** `infrastructure/map/lifecycle.ts` sets no `role`, `aria-label` or focus handling on the MapLibre canvas; map selection and route geometry are pointer-only. Stop markers are DOM buttons that become focusable when visible.
- **Action:** label the map region, document that the panels are the accessible equivalent for each map capability, and verify stop-marker tab order is bounded and escape-able.
- **Done when:** a keyboard and screen-reader walkthrough reaches every capability through panels and the map region announces itself.

### B10. Mobile chrome budget — P2
- **Problem:** the tab bar stays visible at the full sheet detent (`ui/mobile/styles/sheet.css:149`, `ui/mobile/styles/layout.css:26-36`), so a "full" sheet never reaches the top content area; the collapsed handle row is a documented 24px target.
- **Action (confirmed in triage 2026-12-15):** at the full sheet detent hide the tab bar (fade it out); switching tabs still works by collapsing the sheet. Keep the tab bar visible at the partial detent. Keep the handle visually 24px but extend its hit area to at least 36px via invisible padding or a pseudo-element, preserving the 10px spacing above and below. Update `docs/ui/controls.md` exceptions and `frontend/DESIGN.md` (Layout and Mobile Sheet currently say the full position stays above the tab bar / keep the bottom tab bar reachable).
- **Done when:** mobile screenshots at 390 × 844 show the chosen behaviour (tab bar hidden at full detent) and `controls.md` exceptions match.

### B11. Settings simplification — P2
- **Problem:** Appearance stacks a Light/Dark/System segmented control, a separate "Other themes" select and a minute-format segmented control — three controls of chrome for preferences with limited effect.
- **Action (confirmed in triage 2026-12-15):** replace the Light/Dark/System segmented control and "Other themes" dropdown with one existing NUSGo `Select` listing System, Light, Dark, NUS, Matcha and Sakura. Keep minute format as its own compact control. Verify contrast tokens still pass.
- **Done when:** Appearance shows one theme control (six options) and one minute-format control with unchanged keyboard behaviour.
- **Status:** Done 2026-12-20 — commit `586709e7` replaces the theme segmented control and Other themes select with one `Select` labelled Theme listing System, Light, Dark, NUS, Matcha and Sakura (icons for System/Light/Dark, swatches for palettes), keeps Minute format as its own segmented group, raises the shared Select list cap to 20rem so all six large options fit without scrolling, and updates the Select spec, behaviour doc, Appearance tests and app navigation tests. Gates: `npm test` scripts/shared 8 files/106 tests passed; frontend 1713 passed, 1 failed (pre-existing `community-waypoints.test.ts` dataset mismatch), 1 skipped; `theme-tokens.test.ts` passed for all five themes; `npm run lint` passed; frontend workspace build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`); root build still fails at the pre-existing backend `eateries` typecheck; `git diff --check` clean. Browser on local-rehearsal preview at 1280×800 and 390×844: one Theme select and one Minute format group; all six options visible (list client/scroll height 272px, last option fully visible); Enter opens, ArrowDown twice + Enter selects Dark and stores it, Escape closes and returns focus to the trigger, clicking Matcha updates the theme and swatch; minute format still toggles to 12 min and stores `min`; no horizontal overflow. Screenshots in `b11-evidence`.

### B12. Icon-first controls and text restraint — P1
- **Problem:** several actions and states are carried by text alone even where a conventional icon exists (e.g. the label-only `BackButton` mode, `"Clear search"` text button at `features/waypoints/personal/components/personal-waypoint-list.tsx:261`, `"Try again"` recovery button), and some screens rely on sentences where an icon + short label would scan faster. The product rule is still: never icon-only without an accessible name, and never rely on an icon to carry meaning the label does not state.
- **Action:**
  - Audit every text-only control and apply the rule: universal actions (back, close, search, clear, favourite, locate, refresh, swap, more) → icon or icon + short label with an accessible name; ambiguous actions → icon + short label, not icon-only.
  - Convert the `BackButton` label-only/compact modes to the standard icon-with-accessible-name (coordinate with B5 so the target reaches 36px).
  - Use the existing `SearchField` clear control instead of a separate "Clear search" text button.
  - Keep visible text for status, arrival data, route names, form actions (`Cancel`, `Done`), and anything a user must read to decide; no explanatory paragraphs in panels (matches B4 and B2).
  - Never let an icon be the only carrier of a state; keep paired text/aria semantics and the existing colour-not-alone rules.
- **Done when:** the control audit list has an icon decision per control; converted controls have accessible names and keyboard activation; screenshots show no icon-only controls without labels for assistive technology; `controls.md` documents the icon convention.
- **Status:** Done 2026-12-20 — commit `1acb42b8` converts all `BackButton` modes to the 36px `IconButton` with context-specific accessible names, adds the shared `SearchField` clear control and uses it across Explore, Settings, Personal Waypoints and category search (removing the separate "Clear search" text button), and gives icon+short-label treatment to Reload, Try again, Add waypoint, Browse stops, Adjust on map, Directions, Edit/Delete waypoint, Suggest a correction, coordinate Edit/Close, Use map centre/current location and Clear/Show all filters while keeping form actions, destructive/recovery choices, menu rows, status and data text. `docs/ui/controls.md` records the icon convention and control audit table; tests cover BackButton, SearchField and affected screens. Gates: `npm test` scripts/shared 8 files/106 tests passed; frontend 1710 passed, 1 failed (pre-existing `community-waypoints.test.ts` dataset mismatch), 1 skipped; `npm run lint` passed; frontend workspace build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`); root build still fails at the pre-existing backend `eateries` typecheck; `git diff --check` clean. Browser on local-rehearsal preview at 1280×800 and 390×844: search clear inside the field is 36px with label "Clear search" and clears the query; inline BackButton is 36×36 ghost with label "Find venue", Enter activation returns to search; Add waypoint/Categories/Directions/Settings clear render with icons and no overflow; zero visible icon-only buttons lack an accessible name across visited screens; no horizontal overflow. Screenshots in `b12-evidence`.

---

### B13. Mobile sheet chrome, scroll-chevron alignment and Community form labels — P2
- **Problem:** four small visual inconsistencies confirmed in the 2026-12-18 review:
  - Explore and Stops add `margin-top: 8px` to their segmented control, while Plan has no matching top gap before the trip card, so the grabber-to-content spacing differs by 8px.
  - Stops is the only mobile sheet with a 1px layout `border` on `.navigation-panel.stops-sheet`, which pushes its grabber and content 1px lower than Explore and Plan.
  - Bus-route scroll arrows are centered on the whole scroller, whose `.route-chip-list` padding is `2px 2px 8px`; the floor scroller overrides that padding to a symmetric `2px`, so the bus chevron sits about 3px low (and uses text-glyph chevrons rather than the floor picker's SVG controls).
  - The Community submission form shows `Building and floor (optional)` as a section heading above the `Building or landmark` and `Floor` field labels, repeating the same words in three lines.
- **Action (fixes chosen 2026-12-18):**
  - **Sheet top spacing (1B):** define one shared top gap for mobile sheet content (for example a `--mobile-sheet-content-top-gap` token applied by a shared rule to `.mobile-sheet-content > .explore-content, .stops-content, .plan-content`), remove `.navigation-panel .explore-mode-selector { margin-top: 8px }` and `.navigation-panel .stops-list-selector { margin-top: 8px }`, and verify the full-detent safe-area `padding-top` and scroll-height calculations. Extend the sheet style test so feature stylesheets cannot add their own top margin before the first control.
  - **Stops sheet edge (4A):** replace `.navigation-panel.stops-sheet`'s layout-affecting border with a non-layout inset shadow or pseudo-element edge so its grabber and content align with Explore and Plan while preserving the visual boundary. Cover the rule in the sheet style test.
  - **Scroll chevrons (3A + 3C):** center both bus-route and floor arrows on the chip row using shared CSS block-inset/padding variables instead of centering on the full scroller, and render the bus arrows with the same `IconButton` + `ChevronLeftIcon`/`ChevronRightIcon` SVG controls as the floor picker. Keep the existing route-list padding/focus room, update the route-chip CSS tests (including the active/reduced-motion transform expectations) and check both scrollers in the browser.
  - **Community form heading (2A):** remove the visible `Building and floor (optional)` heading, keep an accessible group name via `aria-label` or a visually hidden heading, keep the two visible field labels, and append `(optional)` to those labels so optionality stays visible. Update the form tests and the `docs/ui/behaviour.md` sentence that says the fields are in their own section.
- **Done when:** at 390 × 844 and 1280 × 800, Explore/Stops/Plan have the same grabber-to-first-control gap and all sheet grabbers align; bus-route and floor scroll chevrons are visually centered in the chip row; the Community form has no duplicate section heading and still exposes the optional building/floor fields to assistive technology; the shared CSS rules and existing theme-token/layout tests pass; `npm test`, `npm run lint`, `npm run build` (frontend) and `git diff --check` pass with documented pre-existing failures unchanged.
- **Maintainability guardrail:** keep the spacing, border and arrow geometry in shared sheet/route-chip rules and tokens rather than feature-specific offsets, and add the CSS assertions above so the inconsistencies cannot quietly return in a future feature stylesheet.
- **Status:** Done 2026-12-20 — commit `a92a0991` adds `--mobile-sheet-content-top-gap: var(--space-2)` in mobile `layout.css`, applies it as `padding-top` to Explore/Stops/Plan roots in `sheet.css`, removes the feature selector `margin-top` rules and guards them in `sheet.test.ts`; draws the Stops edge with `box-shadow: var(--shadow-sheet), inset 0 0 0 1px var(--border-subtle)`; shares `--route-chip-scroll-block-start/end` between list padding and the arrow box, renders bus arrows with `IconButton` + `ChevronLeftIcon`/`ChevronRightIcon` SVG (forwarding pointer handlers through `IconButton`), updates active/reduced-motion transforms and bus/floor tests; removes the visible Community section heading while keeping `aria-label="Building and floor (optional)"` and visible `Building or landmark (optional)` / `Floor (optional)` labels. Gates: `npm test` scripts/shared 8 files/106 tests passed; frontend 1717 passed, 1 failed (pre-existing `community-waypoints.test.ts` dataset mismatch), 1 skipped; `npm run lint` passed; frontend workspace build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`); root build still fails at the pre-existing backend `eateries` typecheck; `git diff --check` clean. Browser on local-rehearsal preview: at 390×844 Explore/Stops/Plan content padding-top 8px with an 8px handle-to-first-control gap; full-detent Explore panel padding-top 8px and handle row 8–32px with first control at 40px (scroll 664/664); full-detent Stops 8px/24px/8px with 0px borders and inset shadow; at 1280×800 Explore bus arrow and chip both span y=70–114 and the community floor arrow/option span y=486–526; form group aria-label and labels match, no h3; bus/floor chevrons are icon-button SVGs. Screenshots in `b13-evidence`.

---

## C. Motion

### C1. Write and apply a motion spec — P1
- **Problem:** there is no motion system. 50 CSS files contain 6 `@keyframes` and 25 transitions; `--motion-duration-fast/standard/panel` appear in only 9 stylesheets. Panels, tabs, search results, venue details and journey results switch with `[hidden]`/conditional render — hard cuts — while a few controls animate.
- **Action (values confirmed in triage 2026-12-15):** add `docs/ui/motion.md` defining four primitives and their tokens, grounded in Material 3 tokens (duration `short3` 150ms, `short4` 200ms, `medium1` 250ms; easing `emphasized` `cubic-bezier(0.2, 0, 0, 1)`, `emphasized-decelerate` `cubic-bezier(0.05, 0.7, 0.1, 1)`, `emphasized-accelerate` `cubic-bezier(0.3, 0, 0.8, 0.15)`) and Material's mobile timing guidance (enters 225ms, exits 195ms, mobile transitions ~300ms, desktop 150–200ms):
  1. Press/hover: **140ms** (`--motion-duration-fast`), standard easing.
  2. Panel/detail transition: enter **180ms** (`--motion-duration-standard`) with emphasized-decelerate, 8px slide + fade; exit **140ms** with emphasized-accelerate. Larger panel/sheet moves keep `--motion-duration-panel` (220ms). Leave Base UI Drawer's own sheet transition as-is (drop the velocity-handoff idea).
  3. Result/list enter: **180ms**, 6px rise + fade, **30ms stagger capped at 4 items** (worst case 270ms).
  4. Number-change tick for arrivals: **200ms** crossfade/slide with tabular numerals, no layout shift.
  - Add easing tokens `--motion-ease-standard`, `--motion-ease-decelerate`, `--motion-ease-accelerate`; reuse the existing duration tokens (reduced-motion already zeroes them in `tokens.css`).
  - Apply the primitives to panel switches, detail open/back, search results, route stops and journey results. Every primitive has a reduced-motion equivalent.
- **Done when:** motion values live only in tokens; the four primitives cover all state changes; reduced-motion check shows no movement.
- **Status:** Spec and tokens done 2026-12-18 — commit `70b8db0f` adds `docs/ui/motion.md` (press/hover, panel/detail transition, result/list enter and number-change tick primitives with reduced-motion equivalents and material-grounded eases) and the `--motion-ease-standard`/`decelerate`/`accelerate`, `--motion-duration-tick` tokens in `tokens.css` with reduced-motion zeroing. Gates: `npm run lint` passed; `git diff --check` clean; frontend build passed; `npm test` 1690 passed, 1 failed (pre-existing `community-waypoints.test.ts` dataset mismatch), 1 skipped (backend not run after frontend failure). Browser on built local-rehearsal preview (1280×800, 390×844): normal computed durations 0.14s/0.18s/0.22s/0.2s and cubic-bezier eases resolved; reduced-motion emulation zeroed all duration tokens to 0s; no overflow. Applying the primitives to screens and arrival ticks remains the planned follow-up slice (with C3 folded in).

### C2. Decorative noise — resolved by A6
- **Problem:** Rainroom runs two infinite background animations (rain fall + three clip-path droplet layers) plus glow/blend modes over the map. It is the only always-on decoration in the app.
- **Resolution:** removed with Rainroom under A6 (DEC-2). No separate work remains; the done-when is covered by A6 — no infinite decorative animation runs in any shipped theme unless it carries status meaning (pulse dots, spinner).

### C3. Make live arrival timings feel alive — P2
- **Problem:** arrival numbers tick in place with no change cue (live bus arrival timings are always on and are not affected by DEC-4). The opt-in 3D live-bus marker layer stays off by default per DEC-4. Motion-suppression machinery in `mobile-sheet.tsx:48-116` exists to stop disclosure transitions firing during sheet snaps.
- **Action (confirmed in triage 2026-12-15):** fold C3 into C1 as its final slice, using C1's confirmed number-change primitive (200ms crossfade/slide, tabular numerals, no layout shift) on the always-on Stops arrival rows. Leave the 3D bus layer opt-in. Keep the `mobile-sheet.tsx` double-rAF/`getAnimations()` suppression in place by default; remove it only if a test proves a single motion path works.
- **Done when:** changed arrival times are visibly animated without layout shift; reduced-motion and stale/expiry behaviour tests still pass.

---

## D. Performance and efficiency

### D1. Remove unused shuttle-timing from the browser load — P0
- **Problem:** `infrastructure/data/loaders.ts:74-84` fetches `shuttle-timing.json` (292,720 bytes — the largest data file) and runs `validateShuttleTimingData` on every startup into `LoadedTransitData.shuttleTiming`. No frontend source reads that field (grep: only `app/contracts/data.ts`, the loader and their tests reference it). Journey planning runs in Express.
- **Action:** remove `shuttleTiming` from the frontend contract, loader and fixtures; keep the backend use unchanged; confirm the backend still loads the file from `NUSGO_DATA_DIR`.
- **Done when:** the browser never requests `shuttle-timing.json`; backend tests unchanged; startup payload drops ~293 KB.
- **Status:** Done 2026-12-15 — commit `a6f01196` (contract, loader and fixtures drop `shuttleTiming`; offline benchmarks keep a local `BenchmarkTransitData` timing field). Gates: lint + `git diff --check` passed; frontend build passed; `npm test` same single pre-existing `community-waypoints.test.ts` failure, 1694 frontend tests passed; backend `canonical-data.test.ts` 5/5 passed. Browser (1280×800 on the commit): resource timing entries list `community-waypoints.geojson`, `venues.json`, `shuttle-network.json`, `shuttle-routes.geojson`, `food.json`, `buildings.json`; `shuttle-timing.json` never requested.

### D2. Stop shipping and precaching backend-only data — P0
- **Problem:** `frontend/public/data/walking-stop-graph.json` (143 KB) is used by the backend and by frontend benchmark/generator scripts, never at app runtime; `lta-public-bus-stops.json` is backend-only; `transit-verification.json` is read only by a frontend test. `frontend/public` is copied to `dist` and the service-worker plugin (`vite.config.ts:55-59`) precaches every public file, so each install downloads and caches them.
- **Action (confirmed in triage 2026-12-15):** add those three files to the service-worker precache ignore list in `vite.config.ts`. Do not move the files — keep the checked-in canonical paths working with the backend's `NUSGO_DATA_DIR` and `scripts/generate-walking-stop-graph.mjs` (see `docs/local-services.md`).
- **Done when:** a production build's precache manifest excludes the three files and contains only files the browser uses at runtime; the canonical checked-in files and backend/script paths are unchanged.
- **Status:** Done 2026-12-15 — commit `72a8ab21` adds a precache ignore list in `vite.config.ts` for the three named files plus `shuttle-timing.json` (backend-only after D1), `bus-stops.json`, `bus-routes.json` and `data/README.md`; all files stay at their canonical paths. Production `dist/sw.js` precache now lists only assets, icons, manifest, `releases/index.json` and the six runtime data files (`buildings`, `food`, `venues`, `shuttle-network`, `shuttle-routes`, `community-waypoints`). Gates: lint + `git diff --check` passed; frontend build passed; `npm test` same single pre-existing `community-waypoints.test.ts` failure (1694 frontend tests passed).

### D3. Reduce the remaining startup data and validation cost — P1
- **Problem:** after D1, startup still parses and validates ~540 KB of JSON (`venues.json` 121 KB, `buildings.json` 140 KB, `shuttle-routes.geojson` 261 KB, `shuttle-network.json` 13 KB, `food.json` 6 KB) with full validators on the main thread before the app is usable.
- **Action (direction confirmed in triage 2026-12-15):** defer loading `shuttle-routes.geojson` (261 KB) until Explore → Bus routes or a selected route needs it, loading and validating it on demand. Do not add an API-preprocessed client payload in this pass. Trim fields the UI never displays only where validation permits without contract churn. Record before/after parse time and bytes.
- **Done when:** initial parse/validation time and bytes are measured before and after; route geometry is not loaded at first paint; the app remains correct with data unavailable (existing fail-closed rules).

### D4. Render bus stops as map layers — P1
- **Problem:** `infrastructure/map/shuttle-stops.ts` creates a DOM `Marker` and a prebuilt `Popup` with DOM content for every stop at startup (`:441-490`), plus an invisible obstacle symbol layer and two label layers (`:48-109`, `:192-337`) to make MapLibre labels avoid DOM dots; every `zoom` event loops all markers and writes classes/styles/aria (`:379-393`, `:492`).
- **Action:** put stops in a GeoJSON source rendered with circle + symbol layers; use feature-state for selected/nearby/dimmed/journey states; let MapLibre handle label collision (delete the obstacle hack and dual label layers); create one popup on click instead of 33 up front.
- **Done when:** no per-stop DOM markers or eager popups exist; zooming does not run a JS loop over stops; visual parity in screenshots; map tests rewritten at the adapter boundary (see E1).
- **Status:** Done 2026-12-21 — commit `3f1e8660` replaces per-stop DOM markers, eager popups, the zoom listener, the invisible obstacle layer and dual label layers with one `shuttle-stops` GeoJSON source rendered by circle and symbol layers; stop states use feature-state (`selected`/`nearby`/`dimmed`/`journey`/`disabled`/`lowZoomVisible`), labels use native MapLibre collision with the 2 px halo preserved, and one popup is created lazily on click and reused; dead `.bus-stop-marker*` CSS removed and overlay palette gains stop marker/selected/accent tokens refreshed on theme change. Adapter-boundary tests cover layers, feature-state transitions, popup reuse/toggle, disposal and theme refresh; session tests assert feature-state instead of marker DOM; overlay-theme coverage extended. Gates: `npm test` scripts 8 files/106 tests passed, frontend 1714 passed, 3 failed (pre-existing `community-waypoints.test.ts` dataset mismatch and 2 `summarize-sheet-evidence.test.mjs` duplicate-path assertions), 1 skipped; `npm run lint` passed; frontend workspace build passed (`VITE_API_ORIGIN=https://api.nusgo.invalid`, 2517 modules, JS 2,066.46 kB / gzip 593.85 kB, CSS 262.82 kB / gzip 38.23 kB); root build still fails at pre-existing backend `eateries` typecheck; `git diff --check` clean. Browser on local-rehearsal preview (service worker bypassed) at 1280×800 and 390×844 on `3f1e8660`: 0 `.bus-stop-marker` DOM nodes, 33-stop source rendered 29 desktop circles with labels/halos and nearby ring; real pointer click on KR-MRT opened Stop details with one pin marker; route A1 selection filled 12 stops and dimmed 21; mobile Plan real pointer click on PGP Foyer opened one popup and toggled it closed; dark theme refreshed stop paint tokens; no console errors. Screenshots in `d4-evidence` (`d4-desktop-halo-layers.png`, `d4-desktop-stop-details.png`, `d4-desktop-route-selected.png`, `d4-desktop-dark.png`, `d4-mobile-plan-layers.png`, `d4-mobile-plan-popup.png`, `d4-commit-3f1e8660-{desktop,mobile}.png`).

### D5. Simplify the opt-in 3D live-bus pipeline — P2
- **Problem:** on each vehicle update `getNextStop` (`live-bus-markers.ts:62-81`) calls `snapToRoute` for every stop on the route; `updateRecord` rebuilds the popup DOM with `renderToStaticMarkup` every update (`:461-463`); each vehicle owns a `requestAnimationFrame` loop calling `marker.setLngLat` every frame (`:338-362`). The 3D layer is opt-in and off by default (DEC-4), so this is lower priority than D4.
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

### E2. Formatting tooling — Deferred (DEC-5)
- **Status:** deferred on 2026-12-15 — no tooling additions for now. Revisit when the plan is triaged again.
- **Problem:** no `.editorconfig` or Prettier in root or frontend; style rules exist only in `docs/agents/coding-standards.md:49-55`, which explicitly rejects a formatter. With many contributors and agents, style drift and noisy diffs are likely.
- **Action (when revisited):** add Prettier (document the reversal in coding-standards) or add `.editorconfig` plus ESLint autofix rules for quotes/semicolons/trailing commas.
- **Done when:** one command formats a file to the project style; coding standards match the tooling.

### E3. Docs consolidation and drift — P2
- **Problem:** duplicated and stale UI rules: `DESIGN.md` says five themes vs six shipped; `docs/ui/astryx-inventory.md` records PR-scoped bundle numbers as if current; `AGENTS.md`, `docs/agents/*`, `docs/ui/*`, and `CONTEXT.md` overlap; the handoff check asks contributors to grep docs for stale wording. `docs/ui/controls.md` carries long rationale blocks for token percentages. `frontend/DESIGN.md` also contradicts the shipped design system: its frontmatter repeats old token values (56px/36px display sizes, 18px/16px body, letter-spacing, the 10-token radius scale) that disagree with `docs/ui/scales.md`, and its Layout/Mobile Sheet sections say the full sheet stays above the tab bar and the tab bar stays reachable (contradicted by B10).
- **Action (confirmed in triage 2026-12-15):** keep topic owners rather than merging into one file — `docs/ui/controls.md` owns controls and themes, `docs/ui/scales.md` owns scales, `docs/ui/motion.md` owns motion — and add `docs/ui/README.md` as the single index. Reduce `AGENTS.md` to links. Move historical measurements to `docs/qa/` (the Astryx inventory is deleted by A1). Revise `frontend/DESIGN.md` to match the shipped design: drop the "Creative North Star: The Quiet Wayfinder" nickname and the contrived "warm, approachable" frontmatter/Overview wording; replace them with plain descriptive copy — "a map-first campus wayfinding app: the shared map is the main spatial reference, with one focused workflow over it at a time; calm, neutral system typography and soft tonal surfaces, theme-aware accents across the five themes". Remove token values that duplicate or contradict `scales.md` (or link to it instead); update the Layout/Mobile Sheet notes to match B10; keep its colour roles and do/don't rules.
- **Done when:** each UI rule has one home, and DESIGN/controls/scales/motion agree with the code.

### E4. CSS ownership follows code splitting — P2
- **Problem:** every feature imports its own stylesheet from its module, but everything is bundled up front because every feature is eagerly imported. `personal-waypoints.css` is 1,177 lines, `plan-content.css` 1,098, `form.css` 871.
- **Action:** after D6, confirm lazy features load their CSS with their chunk; during B1/A5 remove dead selectors and duplicated declarations; shrink the list of locally styled surfaces in `controls.md` as recipes replace them.
- **Done when:** no eager CSS belongs to a lazy feature; each feature stylesheet only owns layout after recipes land.

---

## F. Developer experience

### F1. Bundle budget and performance check that runs on main — Deferred (DEC-5)
- **Status:** deferred on 2026-12-15 — no tooling additions for now. Bundle-size changes are recorded manually in commit/PR bodies (same method as `docs/qa/settings-bundle-impact.md`) until this is revisited.
- **Problem:** `docs/qa/performance-comparison.md` records that the guarded performance collector rejects current `main` and requires pinned historical snapshots plus `NUSGO_GUARDED_PERFORMANCE_COLLECTION=1`. There is no per-PR performance or bundle budget, so regressions like the Astryx +169.59 kB gzip slice are caught only in hindsight.
- **Action (when revisited):** add a PR check that compares gzip JS/CSS totals and one Lighthouse-CI or trace run of the preview URL (LCP/INP/TBT). Keep the historical harness for investigations.
- **Done when:** a PR that adds >N kB gzip fails or comments; the check runs on current main without manual snapshot rebuilding.

### F2. Committed visual smoke and a state catalog — Deferred (DEC-5)
- **Status:** deferred on 2026-12-15 — no tooling additions for now. Visual changes rely on the existing manual screenshot/QA routine and the dev gallery.
- **Problem:** the 25-image theme screenshot script is not committed (`docs/qa/surface-layering-baseline-629.md:173` ran an ad-hoc Playwright install), so captures go stale silently (the doc notes two re-runs). `/?gallery` covers control states only, not screens or page states.
- **Action (when revisited):** commit a small screenshot harness for 5 key screens × 2–3 themes (plus 390 × 844 mobile for Explore/Stops/Plan) runnable in CI; extend the dev gallery into a state catalog covering empty, loading, error, long-content and reduced-motion states.
- **Done when:** CI captures and diffs the screenshot set; the gallery renders the page states without a backend.

### F3. Optional privacy-first UX signals — P2 (optional, deferred out of this pass)
- **Status:** deferred out of this pass on 2026-12-15 — not part of the quality pass; revisit later.
- **Problem:** nothing records aggregate failures (zero-result searches, journey errors, location denials, arrival fetch failures), so UX changes are guesses.
- **Action (when revisited):** local-only diagnostic counters in Settings first (no backend, no identifiers), with the privacy review in `docs/agents/coding-standards.md`.
- **Done when:** the chosen mechanism is documented and privacy-reviewed.

---

## Triage status

Recorded 2026-12-15. "Ready" means all specifics are confirmed and only execution remains.

| Status | Items |
| --- | --- |
| **Ready for execution** | All work items: A1–A7, B1–B13, C1, C3, D1–D6, E1, E3, E4. All open specifics were confirmed in triage (Phase 1/2 batch plus the remaining items: B2, B11, B8, D3, A5, B10, C3, E3, A1's inventory-doc choice, and B13 from the 2026-12-18 review). |
| **Deferred out of this pass** | F3 (optional privacy-first UX signals — local-only counters if revisited). |
| **Deferred per DEC-5** | E2, F1, F2. |

---

## Suggested sequencing

All decisions (DEC-1 to DEC-5) and all item-specific triage questions are resolved; every non-deferred item is ready to execute.

1. **Phase 1 — quick wins (low risk, high visible return):** A4 debris + lint removal, D1 unused timing fetch, D2 precache/backend-only data, B3 themed map control, B4 copy alignment, B7 error boundary.
2. **Phase 2 — remove half-migrations and dead weight:** A1 Astryx removal slice list (includes A3 form unification on Base UI), A2 dead dependencies, A6 Rainroom removal, A7 single icon source, C1 motion spec and doc.
3. **Phase 3 — polish:** B1 consistency pass (layout unchanged), B2 bounded default content, B5 touch targets, B6 loading states, B12 icon-first controls, B11 settings simplification, B13 mobile sheet chrome/scroll chevrons/Community form labels.
4. **Phase 4 — structural:** D4 map layers, D6 code splitting, D3 startup data payload, B8 minimal URL state, D5 3D live-bus pipeline (P2).
5. **Phase 5 — later:** A5 scales, B9 map accessibility, B10 mobile chrome, C3 arrival timings motion, E1 test coupling, E3 docs drift, E4 CSS ownership, F3 optional UX signals. **Deferred per DEC-5:** E2 formatting tooling, F1 bundle budget/CI perf check, F2 committed visual smoke and state catalog.

## Verification record

Each slice records in its commit/PR: exact `npm test`, `npm run lint`, `npm run build`, `git diff --check` results; browser checks with viewport sizes, head commit and interactions; any evidence made stale by later pushes. Performance claims cite measured numbers from the same method used before the change (bundle gzip totals, parse time, or interaction timing) — no unmeasured claims.

Because DEC-5 deferred CI tooling, bundle and performance deltas for the Astryx removal and data/loading changes are recorded manually in the commit/PR body using the `docs/qa/settings-bundle-impact.md` method, and visual checks use the existing manual screenshot/QA routine.
