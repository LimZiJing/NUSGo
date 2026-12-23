# Motion

This is the specification for NUSGo's motion system. Motion values live only in `frontend/src/ui/styles/shared/tokens.css`; control states are defined in [controls.md](controls.md) and type, radius and spacing scales in [scales.md](scales.md).

Motion is functional, not decorative. It explains a state change or where content came from, stays short so it never blocks input, and has a static or instant equivalent under `prefers-reduced-motion`. No always-on decorative animation runs in a theme; repeating motion is reserved for status meaning such as a live pulse or spinner.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--motion-duration-fast` | 140ms | Press, hover and exits |
| `--motion-duration-standard` | 180ms | Panel/detail enters and result/list enters |
| `--motion-duration-panel` | 220ms | Larger panel and sheet moves |
| `--motion-duration-tick` | 200ms | Arrival number-change tick |
| `--motion-duration-skeleton` | 1200ms | Loading skeleton pulse |
| `--motion-ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Press, hover and general state changes (Material 3 emphasized) |
| `--motion-ease-decelerate` | `cubic-bezier(0.05, 0.7, 0.1, 1)` | Content entering the screen (Material 3 emphasized-decelerate) |
| `--motion-ease-accelerate` | `cubic-bezier(0.3, 0, 0.8, 0.15)` | Content leaving the screen (Material 3 emphasized-accelerate) |

Durations follow Material's mobile timing guidance rather than its raw `short3`/`short4`/`medium1` table: 140ms/180ms/220ms match the app's existing control, panel and sheet behaviours, while 200ms covers a number tick. The ease curves use Material 3's emphasized family. Under `prefers-reduced-motion: reduce`, `tokens.css` sets every duration token to `0ms`; the easing tokens keep their values.

## Primitives

### 1. Press and hover

- **Timing:** `--motion-duration-fast` (140ms) with `--motion-ease-standard`.
- **Motion:** colour, surface and opacity transitions on hover, focus-visible and pressed states; the small active scale-down on buttons and chips.
- **Scope:** existing shared controls, chips, navigation tabs and map overlay buttons.
- **Reduced motion:** duration is 0ms, so state colours change immediately. Press transforms are removed.

### 2. Panel and detail transition

- **Enter:** `--motion-duration-standard` (180ms) with `--motion-ease-decelerate`; an 8px slide from the direction the content enters plus a fade.
- **Exit:** `--motion-duration-fast` (140ms) with `--motion-ease-accelerate`; an 8px slide in the leaving direction plus a fade.
- **Larger panel/sheet moves:** keep `--motion-duration-panel` (220ms) with `--motion-ease-standard`.
- **Scope:** panel switches and detail open/back transitions. Leave Base UI Drawer's own sheet transition as-is and keep the mobile sheet's content-motion suppression while the sheet snaps.
- **Reduced motion:** no slide or fade; the old content is replaced immediately. Duration tokens are 0ms.

### 3. Result and list enter

- **Timing:** `--motion-duration-standard` (180ms) with `--motion-ease-decelerate`; a 6px rise plus a fade.
- **Stagger:** 30ms between items, capped at the first four items (worst case 270ms). Apply only when a result or list first appears, not on re-render, scrolling or reorder moves.
- **Scope:** search results, route stops and journey results.
- **Reduced motion:** items appear immediately with no rise, fade or stagger.

### 4. Number-change tick

- **Timing:** `--motion-duration-tick` (200ms) with `--motion-ease-standard`.
- **Motion:** a small crossfade/slide when an arrival value changes. Arrival numerals stay tabular, and the timing cell keeps a fixed line box and width slot so the change causes no layout shift.
- **Scope:** live arrival rows on Stops (and journey arrival values where the same value changes in place). Values that are unavailable, stale or expired never tick.
- **Reduced motion:** the new value swaps immediately with no crossfade or slide; stale/expiry states still update.

### 5. Loading skeleton

- **Timing:** `--motion-duration-skeleton` (1200ms) with `--motion-ease-standard`, an infinite opacity pulse between 1 and 0.55 on decorative placeholder bars.
- **Scope:** stop cards, venue search results, route chips/timeline rows and Community Waypoint category rows while their data loads. The bars are `aria-hidden`; the screen keeps its loading status text in a polite live region.
- **Reduced motion:** the pulse is removed (`animation: none`) and the static bars remain; the live status text is unchanged.

## Application

The tokens and this specification are in place. The number-change tick is applied to live arrival timings on Stops with tabular numerals, fixed timing slots and a reduced-motion swap. Applying the remaining primitives to panel switches, detail open/back, search results, route stops and journey results is a follow-up slice. Each applied transition must use the tokens above, keep keyboard and focus behaviour unchanged, avoid layout shift, and pass a reduced-motion browser check showing no movement.
