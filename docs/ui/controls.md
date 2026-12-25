# Interface controls

This is the specification for NUSGo buttons, chips, and pills. Vocabulary is defined in `CONTEXT.md`; this document owns the variants, sizes, states, tokens, and migration plan. The React primitives live in `frontend/src/ui/`; their styles live in `frontend/src/ui/styles/shared/controls/`.

## Primitives

| Component | Use for | Notes |
| --- | --- | --- |
| `Button` | Actions with a visible label | Variants `primary`, `secondary` (default), `ghost`. Use `label` with optional leading `icon` and `trailingIcon` for a standard centered control, or `children` for a rich row whose content owns its alignment and layout. `type` defaults to `button` and supports `submit` and `reset`; a native form submit button can rely on the form `onSubmit` handler without a click callback. Native button attributes and pointer handlers are forwarded to the underlying button. Also accepts `title`, `expanded` and `controls` (`aria-expanded`, `aria-controls`) for disclosure triggers, and `busy` (`aria-busy`). |
| `IconButton` | Actions shown as an icon only | `label` is required and becomes `aria-label`. Square at control height. Also accepts variant `plain`: no box at rest, on hover or when pressed (hover only dims the icon; focus keeps the ring), for icon toggles such as a favourite star and for dismiss icons. The caller changes the icon to show a pressed state. Variant `quiet` is neutral chrome for back-style navigation: transparent at rest, `--text-secondary` icon, `--surface-control-hover` surface with a `--text-primary` icon on hover and press. |
| `BackButton` | Back navigation | One neutral 44px round `IconButton` with a 22px left chevron and a context-specific accessible name. It has no visible text; `PanelHeader` places it. |
| `PanelHeader` | The header of every page inside a panel | A round back control, a centred 17px title and an optional trailing `action`, with an optional `subtitle` line and a centred `meta` row below. It sticks to the top while the page scrolls. Long names wrap and stay centred while the controls stay level with the first line. Pass `headingRef` when opening the page moves focus to its title, and `headingLabel` when the title needs a fuller accessible name. |
| `MenuItem` | A row inside a menu or popover | Ghost row: full width, left-aligned, tinted on hover and focus, no border. |
| `Chip` | An interactive, selectable choice | Toggles announce state through `aria-pressed`. Optional `leading` adds a decorative icon, hidden from assistive technology so the `label` stays the accessible name. `RouteChip` is a route-specific wrapper that supplies the official route colour as the chip tone. Explore's venue-kind shortcuts use the 22px `--radius-control` corners; other chips stay capsule-shaped with `--radius-pill`. |
| `Pill` | A non-interactive status label | Tones `neutral`, `accent` (such as the distance to a stop), `success` and `error`, optional leading dot. `InfoPill` is built on it. |
| `StatusIcon` | A compact icon in place of a text status | Muted glyph with `role="img"`, `aria-label` and `title`; tones `muted`, `warning`, `error`. Arrival status lines pair it with a visually hidden phrase in the live region. |
| `Select` | Choosing one value from a short list, such as a building | Labelled dropdown with a `listbox`. See [Select](#select). |

`NavigateButton` is a primary `Button` with the navigation icon. `BackButton` composes the shared `IconButton`. Back and a trailing icon toggle such as the favourite star share the raised round look (`.panel-header-button`: `--surface-card` fill, 1px `--border-card` border, soft shadow). The back chevron takes `--accent` because it can be tapped; the button around it stays neutral. The focus ring is inset so the scroll container around the header never clips it. Do not build a separate header or place a back button in a card, a field or a row of its own; use `PanelHeader`.

`SearchField` owns the shared search-input icon and optional clear control. Pass `onClear` (and optionally `clearLabel`, default `"Clear search"`) to render a plain `IconButton` with `CloseIcon` whenever the field has a value; activating it clears the value and returns focus to the input.

Props are platform-neutral. `className` is for layout. Shared variants and tokens own a control's appearance; documented feature surfaces below keep local styling to preserve established layouts.

### Variants

- **Primary**: solid deep fill (`--primary-action-bg`) with `--primary-action-fg` text and icons, styled like the detail-primary tokens in dark mode. One per view for the main action.
- **Secondary**: neutral `--surface-control` fill, primary text, and a 1px `--control-border`. The default, and the look of `IconButton`. It is deliberately not accent-tinted; stop and venue detail action rows use the shared two-column equal-width full-pill 36px layout (`.recipe-detail-actions`), where the primary action takes the detail tokens (`--detail-primary-bg` deep blue with white text and filled navigation icon in dark mode) and secondary detail actions (**Remind me**, **View in NUSMods** and the building picker) take the subtle tonal `--detail-secondary-*` tokens with a faint border; the compact **Opp** pill uses its own tonal `--detail-opp-*` tokens. A lone action spans the row and an active reminder stays pressed with the selected accent surface.
- **Ghost**: no border or fill; accent-coloured label, with an `--accent-soft` background tint on hover and focus.
- **Quiet** (icon buttons): transparent with a `--text-secondary` icon; `--surface-control-hover` surface and `--text-primary` icon on hover and press, with the shared focus ring. Used for neutral navigation chrome such as `BackButton`.

`Chip` is pill-shaped: unselected it uses the secondary look (`--surface-control`, primary text, `--control-border`); selected it is a solid accent fill with inverse text. Plan filter chips (search and saved places) use the compact visual height with a 36px hit area and local tokens. `Pill` uses `--surface-muted` with `--text-muted` at 12px, weight 500, and no border; its `success` tone keeps the success tokens. `RouteChip` stays route-coloured.

A `leading` icon is decorative: it renders inside an `aria-hidden` span and never contributes to the chip's accessible name, so an icon cannot rename a chip for a screen reader. Selected chips render their icon in `--text-inverse` alongside the fill, so an icon never carries state on its own either. Do not use `leading` for meaning that the label does not already state.

### Accent colour

The theme accent marks three things: where you are, what you can tap and what kind of place a row is. Route colours, arrival times, load levels, favourite stars and the start and destination pins carry their own meaning and never take the accent.

- **Where you are**: the current tab (`--accent-hover` on `--accent-soft`) and the selected segment (`--accent-hover` on `--surface-raised`).
- **What you can tap**: the back chevron, the icons of **Opposite**, **Remind me** and the other secondary detail actions, and ghost labels.
- **What kind of place it is**: bus stop, room, food and building icons in lists (`.location-identity-icon`), section heading icons, and `.menu-icon-tile`, a round 34px `--accent-soft` tile used by More, Settings, the waypoint categories and push notifications.

Text on `--accent-soft` uses `--accent-hover`; `--accent` is only for icons there, because it falls below 4.5:1 in the NUS and Sakura themes. Map buttons keep neutral icons so they stay readable over the map.

### Sizes

| Size | Height | Font | Use |
| --- | --- | --- | --- |
| `sm` (default) | `--control-height-sm`, 36px | 14px, weight 500 | Everyday controls, radius 22px (a full capsule). 36px is the app-wide touch-target minimum. |
| `lg` | `--control-height-lg`, 44px | 16px, weight 600 | Prominent or thumb-first actions, radius 22px (`--radius-control`, a full capsule). |

`--control-height-md` (40px) stays in `tokens.css` for existing styles but is not a primitive size.

### States

Every primitive supports: default, hover, active, focus-visible, disabled, and selected.

- **Hover** appears only inside `@media (hover: hover)`. Secondary buttons, chips and controls that use the native fallback use `--surface-control-hover`; primary buttons use `--primary-action-hover`; ghost buttons and menu items use `--accent-soft`; quiet icon buttons use `--surface-control-hover` with a `--text-primary` icon; plain icon buttons dim their icon.
- **Active** scales down slightly (not with reduced motion).
- **Focus-visible** draws the shared 2px accent outline offset by 2px (`--focus-outline`, `--focus-ring-offset`). Menu items draw it inset.
- **Disabled** uses `--text-muted` on `--surface-control` at reduced opacity and does not react to hover or press. Disabled controls are exempt from WCAG contrast requirements, so they have no 3:1 rule.
- **Selected** is expressed as `aria-pressed="true"`: `Button` uses `--accent-selected`, a neutral border, primary text and an accent icon. Plain icon buttons keep their transparent surface and use the icon to reinforce state. `Chip` keeps its solid accent fill with inverse text, or its supplied route tone.

Do not rely on colour alone: selection is always exposed through `aria-pressed`.

### Tokens

Defined in `frontend/src/ui/styles/shared/tokens.css`; theme-dependent colours come from the five theme files in `themes/` (Light, Dark, NUS, Matcha, Sakura). `theme-tokens.test.ts` finds every theme through the catalog. Shared map roles and reusable shadow/ring values are also named in `tokens.css`.

| Token | Value | Purpose |
| --- | --- | --- |
| `--control-height-sm` / `--control-height-lg` | 36px / 44px | Control heights |
| `--radius-control` | 22px | Button, field and menu item corners, including `lg` controls |
| `--control-border` | Per theme: `color-mix` of `--text-primary` into `--surface` (Light 55%, Dark 45%, NUS 58%, Matcha 65%, Sakura 65%) | Neutral border of secondary controls and selected buttons |
| `--accent-selected` | 26% theme accent mixed into `--surface-control` | Fill for selected buttons and open Selects |
| `--surface-control-hover` | 11% theme primary text mixed into `--surface-control` | Neutral hover surface for secondary controls and chips |
| `--radius-pill` | 999px | Chips and pills |
| `--font-size-control` / `--font-size-control-lg` | 14px / 16px | Control text by size |
| `--font-size-label` | 12px | Pill text |
| `--focus-ring-width`, `--focus-ring-offset`, `--focus-outline` | 2px, 2px, 2px solid accent | Focus outline |
| `--sans` | system stack | The only font family for controls |

### Contrast checks

`theme-tokens.test.ts` reads themes through `THEME_CATALOG` and checks the contrast thresholds for `--control-border`, `--text-primary` on `--surface-control`, `--text-inverse` on `--accent`, `--primary-action-fg` on `--primary-action-bg`, `--primary-action-bg` on `--surface`, `--accent` on `--surface`, accent text and icons on the soft, card, control and detail fills, selected and hover fills, `--text-favorite`, `--text-success-strong`/`--status-success-strong`, and the detail-card live/opp/primary/secondary token pairs across every theme. If a theme edit breaks a ratio, adjust the token rather than the threshold. Historical tuning notes and per-theme measurements live in [theme token rationale](../qa/theme-token-rationale.md).

`--focus-ring` is the existing per-theme colour used by older controls and is unchanged. The mobile sheet handle keeps its own focus tint; that is a documented exception.

## Select

`Select` (`frontend/src/ui/select.tsx`, styles in `controls/select.css`) is a themed replacement for the native `<select>`. Props: `label` (visible above the trigger and used as the listbox name), `value`, `options` (`{ value, label, leading? }[]`), `onChange(value)`, and optional `placeholder`, `size` (`sm` or `lg`), `checkPosition` (`start` or `end`, default `start`), `hideLabel`, `id`, and `className` (layout only). `leading` is decorative content shown before an option label and is hidden from assistive technology.

- The trigger is a `button` with `aria-haspopup="listbox"` and `aria-expanded`. It uses a field look: `--border-control` and `--surface-raised` at rest, with a 36px `sm` or 44px `lg` minimum height and one line with ellipsis. Open state adds an accent border and `--accent-selected` fill, and flips the chevron. If the current value has no matching option, `placeholder` supplies the displayed trigger text without adding a selectable option.
- The list floats over the page in a **portal** on `document.body`, fixed to the trigger and as wide as it. It never pushes content down, and scroll containers and the mobile bottom sheet cannot clip it. It opens below the trigger, or above when there is more room there, is capped at 20rem (less when the viewport is short) and scrolls inside itself, and follows the trigger through scrolls and resizes.
- The selected option has primary text on `--accent-selected` and an accent check icon at `checkPosition`. An unselected active option has an `--accent-soft` tint, so selection remains visible as keyboard or pointer highlight moves.
- `onChange` fires only when the value changes. Selecting closes the list and returns focus to the trigger.

Keyboard: Enter, Space or ArrowDown on the trigger opens the list with the selected option active. ArrowUp and ArrowDown move the active option, Home and End jump to the first and last. Enter or Space selects it. Escape closes without selecting and returns focus. Tab, or a click outside, closes the list.

## Icon convention

Universal actions use an icon on their own or an icon with a short visible label: back, close, search, clear, favourite, locate, refresh/retry, swap, more and zoom. Ambiguous or destructive actions keep an icon plus short label, or visible text alone when the person must read it to decide (form actions such as Cancel/Done, confirmations, recovery choices, status, arrival data and route names).

- **Icon-only** controls are `IconButton` (or `BackButton`) with a required, context-specific `label`/`aria-label`; the icon is decorative and never carries meaning alone. Examples: BackButton, search clear, favourite stars, map zoom/locate/reset, dismiss notice, adjust on map, coordinate Edit/Close, the Adjust location header close (X) and confirm (✓) actions, personal waypoint row Directions and filter category trigger, waypoint drag handle/remove and scroll chevrons.
- **Icon + short label** uses `Button` with `label` plus a decorative `icon`; the visible label remains the accessible name (or `ariaLabel` adds context). Examples: Reload, Try again, Add (Add waypoint), Edit/Delete waypoint, Suggest a correction, Clear/Show all categories, Browse stops, and the Adjust location **Use map centre** / **Use current location** source actions.
- **Keep visible text** for status, arrival data, route names, form actions (`Cancel`, `Done`, submit), destructive confirmations (`Clear all`, `Reset saved waypoint data`, `Discard unreadable records`), menu rows and anything a user must read to decide. Do not add explanatory paragraphs to replace labels. The Adjust location panel's header close (X) and confirm (✓) actions are icon-only with `Cancel` and `Done adjusting location` names; its source actions keep visible labels.
- **State never rides on an icon alone:** pair icons with the same accessible state semantics (`aria-pressed`, `aria-expanded`, labels) and the existing colour-not-alone rules.

### Control audit

| Control | Decision |
| --- | --- |
| `BackButton` (every page header inside a panel) | Icon-only 44px round control with a context label, placed by `PanelHeader`; one neutral look everywhere (no mode-specific colours) |
| Search clear (venue search, Settings search, Personal Waypoints search, category search) | Shared `SearchField` clear icon-only control with `Clear … search` name; personal list empty-state "Clear search" text button removed |
| Plan origin/destination search clear | Existing icon-only `IconButton` with role-specific name; kept |
| Reload (error boundary), Try again (Community Waypoints) | Icon + short label with `RefreshIcon` |
| Add waypoint (header `+ Add`) | Icon + short label with `PlusIcon`; accessible name `Add waypoint` |
| Adjust on map, coordinate Edit/Close, Adjust location header close/confirm | Icon-only `IconButton` with context aria-label and `title` tooltip (`LocateIcon` / `PencilIcon` / `CloseIcon` / `CheckIcon`); the header confirm is the filled accent primary |
| Use map centre, Use current location (Adjust location panel) | Icon + short label `Button`s of equal width (`CompassIcon` / `LocateIcon`); a lone button spans the row and unavailable sources are disabled with a described reason |
| Directions (Personal Waypoint list row and details) | List row: icon-only outlined `IconButton` with `NavigationIcon` and `Directions to <name>`; details keeps icon + short label with `NavigationIcon` |
| Filter categories (Personal Waypoints) | Icon-only `IconButton` with `ListFilterIcon`, `Filter categories` name and `aria-expanded`/`aria-controls`; category rows use a checkbox label with folder icon and numeric count |
| Edit/Delete waypoint, Suggest a correction | Icon + short label with `PencilIcon` / `TrashIcon` / `CloseIcon` |
| Clear / Show all (category visibility) | Icon + short label with `CloseIcon` / `CheckIcon` |
| Swap origin/destination, Get route, locate, zoom, reset north | Existing icon-only `IconButton` with accessible name; kept |
| Favourite star, dismiss notice, waypoint options, drag handle/remove row, building/floor/price clear, scroll chevrons, PWA actions | Existing icon-only `IconButton` with accessible name; kept |
| Cancel, Done, Send suggestion, Save/Create, Clear all, Edit list, Reset saved waypoint data, Discard unreadable records | Visible text kept: form actions or destructive/recovery decisions |
| Menu rows (`Edit list`, `Clear all`) | Visible text kept as menu labels |
| Statuses, arrival timings, route names, messages | Visible text kept |

## Documented exceptions

Every new interactive control is at least 36px tall and wide (`--control-height-sm`); there are no approved compact touch-target exceptions. The mobile sheet handle keeps a 24px visual row with the grab bar 10px from each edge, while a full-width `::before` pseudo-element extends its hit area 6px above and below so it stays at least 36px at every detent. The handle is full width, a swipe anywhere on the sheet also moves it, and its keyboard focus uses a background tint instead of a ring (see above).

- **Locally styled control surfaces**: Plan origin and destination rows, Plan search results and filter chips, Stops disclosure rows, Personal Waypoint appearance, visibility and category triggers, and selectable copy in the shared `SavedListRow` use named local classes for their established layout and appearance while composing `Button` or `Chip` for shared interaction and state behavior. Explore result cards, nearby-stop rows, bus-route timeline stops, Plan journey summaries and More destination rows compose the shared card, list-row, section-heading, chip-row, status-row and error-banner recipes in `ui/styles/shared/recipes.css`. The error banner (`.recipe-error-banner`) is the one full-width red alert with a 16px warning icon, `--status-error-surface` fill, 35% `--status-error` border, `--status-error-strong` text and `role="alert"`; Plan journey and origin-location errors and the stop reminder error/blocked banners compose it instead of repeating the red rules. Their colors use theme tokens. Keep these styles in the owning feature or shared-row stylesheet; remove stale overrides that are shadowed by shared state rules; make intended local hover colors explicit; do not add shared variants for a one-off surface.

## Gallery

Run the dev server and open `/?gallery` for a one-page review of every variant, size, and state, in Light, Dark, NUS, Matcha, and Sakura side by side. Each theme is its own embedded page (`/?gallery&frame=light`, `dark`, `nus`, `matcha`, `sakura`) so it uses the real `data-theme` mechanism; the gallery sets `data-theme` directly because `ui/theme.ts` only models Light and Dark. Hover, active, and focus-visible are forced with a `data-state` attribute in `frontend/src/ui/gallery/gallery.css`; disabled and selected are real attributes. The gallery is loaded lazily behind `import.meta.env.DEV`, so production builds contain neither it nor its CSS. Update the gallery whenever a primitive gains a variant, size, or state.

## Migration checklist

The feature control migration is complete: Explore, Plan, Stops, More, Waypoints and Live buses use the shared Button family for their action controls. The More, Location and Live buses map overlay buttons use `MapOverlayIconButton`, a thin adapter over the shared `IconButton`; other compact map, route and status controls keep their existing semantic wrappers.

- [x] Stops (shared back navigation and feature action rows use the Button family)
- [x] Explore (uses the shared `BackButton`, `NavigateButton`, `RouteChip` and `InfoPill` wrappers)
- [x] Plan
- [x] Map controls (More, Location and Live buses use `MapOverlayIconButton` over the shared `IconButton`; other map controls keep their existing wrappers; a dead `.location-control-popover button` rule was removed)
- [x] Sheet (the mobile tab bar items keep a bespoke pill style on the `navigation-tab` class, and the sheet handle keeps its own drag-handle styling and 24px row, because neither is a standard button; only the generic `.main-navigation button` selectors were replaced)
- [x] Popovers (the endpoint locate button is a plain `IconButton`; search result rows keep their own classes because they are rich multi-line rows)
- [x] Saved lists (selectable row copy uses `Button`; Personal Waypoint list actions use `MenuItem`; row layout remains in `SavedListRow`)

`InfoPill` keeps its 10px metrics because it is non-interactive. Map popup route labels are non-interactive elements with the `route-chip` class.
