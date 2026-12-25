---
name: NUSGo
description: A map-first campus wayfinding app: the shared map is the main spatial reference, with one focused workflow over it at a time; calm, neutral system typography and soft tonal surfaces, theme-aware accents across the five themes.
colors:
  light-accent: "#1d4ed8"
  dark-accent: "#60a5fa"
  nus-accent: "#bb4a00"
  nus-brand-blue: "#003d7c"
  nus-brand-orange: "#ef7c00"
  matcha-accent: "#3b6347"
  sakura-accent: "#963b56"
---

# Design System: NUSGo

## Overview

NUSGo is a map-first campus wayfinding app: the shared map is the main spatial reference, with one focused workflow over it at a time. Calm, neutral system typography and soft tonal surfaces carry the interface, with theme-aware accents across the five themes — Light, Dark, NUS, Matcha, and Sakura.

The same control and status language carries across all five themes. Soft shadows give panels and floating controls structural separation from the map. Official route colors appear in route-specific contexts; the wider network stays neutral.

**Key Characteristics:**
- The map carries campus geography while panels carry the current workflow.
- Theme-aware surfaces and accents preserve the same control language across all five palettes.
- Rounded controls and softly separated cards keep dense transit information readable.
- Route color stays contextual to the selected route.

## Colors

The interface offers five named themes that share semantic accent, surface, text, border, and status roles. System preference resolves to Light or Dark. The frontmatter records the theme accent values; shared components use semantic CSS variables so the selected theme remains in control.

### Primary
The Light and Dark themes use blue accents. NUS uses an orange accent with a blue-and-orange palette; Matcha uses green; Sakura uses rose. Accent color marks primary actions, focus and selected generic chips, and also where you are (current tab and segment), what you can tap (back chevron, secondary action icons) and what kind of place a row is (list icons and round icon tiles).

### Secondary
The NUS theme’s blue and orange pair belongs to that theme. Official bus-route colors remain separate from the theme palette and appear on the selected route.

### Neutral
Surfaces, text, control borders, and dividers shift with the selected theme. Keep these roles semantic with the existing surface, text, and border variables rather than hard-coding a single palette into shared components.

### Named Rules
**The Theme Role Rule.** Shared controls use semantic color roles; the selected theme supplies their values.

## Typography

- **Display Font:** system-ui, Segoe UI, Roboto, sans-serif
- **Body Font:** system-ui, Segoe UI, Roboto, sans-serif
- **Label/Mono Font:** No separate mono family.

**Character:** A familiar system sans keeps place names and arrival information direct and easy to scan. The same family serves headings and controls, with weight and scale creating hierarchy. Size steps, line-height rules and the 24px ceiling live in the [type, radius and spacing scales](../docs/ui/scales.md).

### Hierarchy
- **Headline:** Section headings and view titles, with a compact variant for smaller screens.
- **Body:** Explanatory and supporting copy.
- **Control:** Button, input, and menu labels.
- **Label:** Compact status and secondary labels.

## Layout

The desktop map fills the page beside a persistent left navigation column. The column is 360px wide from 769px upward and holds the Explore, Stops, and Plan navigation above the active workflow panel.

At 768px and below, the shared map remains behind a bottom navigation pill and movable workflow sheets. Sheets use collapsed, partial, and full positions; the tab bar stays visible with collapsed and partial sheets and fades out while a sheet is full, so the full sheet owns the viewport. Collapsing the sheet brings the tab bar back for tab switching. The map’s visible area and controls account for the active sheet, safe areas, and attribution. Content scrolls within the active panel.

Use the 4px spacing scale and token roles in the [type, radius and spacing scales](../docs/ui/scales.md). Keep related controls grouped, and allow long stop, venue, and route content to scroll without covering the map controls.

## Elevation & Depth

Depth is soft and structural. The desktop navigation column, bottom tab pill, floating lists, and mobile sheets use theme-aware shadows to separate them from the map. Stop cards use a fine border with a low shadow; select menus use a stronger shadow and a translucent backdrop. Keep shadows tied to these boundaries rather than adding lift to every control.

**The Map Separation Rule.** Use elevation to clarify which surface sits above the map, while keeping routine controls visually quiet.

## Shapes

The form language is round: buttons, search fields, chips, status pills and navigation are full capsules or circles, and cards, menus and text areas are boxes with 22px corners. The [type, radius and spacing scales](../docs/ui/scales.md) are authoritative for corner roles. Neutral control borders define unselected controls; selected states use the theme accent or a route-specific color where appropriate.

## Components

### Buttons
- **Primary:** The main action uses the theme accent and inverse text.
- **Secondary:** The everyday control uses a neutral control surface and a visible border.
- **Ghost:** Text-first actions stay unfilled at rest and receive a soft accent tint on hover and focus.
- **Icon buttons:** Keep a square target and a meaningful accessible name.
- **States:** Enabled controls have hover, active, and visible-focus states. Hover darkening applies only on devices that support hover; reduced-motion settings suppress transforms. Variants, sizes, states and metrics live in [Interface controls](../docs/ui/controls.md).

### Chips and Pills
- **Chips:** Selectable pills use a neutral bordered surface when unselected and an accent or route-color fill when selected.
- **Pills:** Non-interactive status labels use a muted neutral or semantic success/error treatment. A dot may reinforce a status, but text carries its meaning.
- **Segmented controls:** Use a tonal container with a raised selected option.

### Cards and Containers
Shared surface recipes live in `frontend/src/ui/styles/shared/recipes.css` and use existing tokens only. **Cards** (`.recipe-card`) use `--surface-card`, a 1px `--border-card` border and `--radius-card` corners with no extra shadow or outer padding — each feature keeps its compact padding. **List rows** (`.recipe-list-row` and `--grouped`), **section headings** (`.recipe-section-heading`), **chip rows** (`.recipe-chip-row`), **status rows** (`.recipe-status-row`) and **detail bodies** (`.recipe-detail-body`, `.recipe-detail-actions`) compose those recipes. Every page inside a panel opens with the shared `PanelHeader`: a round back control, a centred title and an optional trailing action. Control metrics live in [Interface controls](../docs/ui/controls.md); detail layout and identity rules live in [UI behaviour](../docs/ui/behaviour.md).

Stop cards use the card recipe with their location name, live status, favourite action, and disclosure control aligned on one row. Keep feature stylesheets to layout and state overrides rather than inventing new card or row padding.

### Loading states
Loading placeholders live in `frontend/src/ui/skeleton.tsx` and `frontend/src/ui/styles/shared/skeleton.css`. They mirror the stop, search result, route and Community Waypoint category rows with muted token bars, are `aria-hidden`, and pulse only until data resolves; the pulse stops under reduced motion. Each screen keeps its loading text in its existing polite live status region, visually hidden while the skeleton is shown. The map container paints its fallback surface and the map chrome immediately, before data resolves.

### Inputs and Fields
Search fields use a leading search icon, a themed surface, and a visible focus treatment. Keep the text flexible and reserve room for the clear action. Select menus float above surrounding content and follow the trigger as the page scrolls.

### Navigation
Explore, Stops, and Plan use a three-item icon-and-label navigation. The selected tab receives a soft accent surface with accent text. Desktop navigation sits above the persistent workflow panel; mobile navigation is a centered pill along the lower edge.

### Mobile Sheet
Mobile sheets overlay the shared map and move between collapsed, partial, and full positions. Preserve independent state per tab, keep the bottom tab bar visible at collapsed and partial detents and hidden while a sheet is full (collapse the sheet to switch tabs), and allow the sheet content to scroll independently.

### Settings Panels
Settings uses focused sections and the same bordered card language as About. The Waypoints section presents a Community waypoints heading and a download row: a compact square secondary icon button sits beside the visible label. Keep the accessible name aligned with the visible action label.

**The State Clarity Rule.** Selection and status remain clear in text and accessible state; color reinforces the meaning.

## Do's and Don'ts

### Do:
- **Do** use the semantic theme variables for shared surfaces, text, borders, accents, and status colors.
- **Do** reserve official route colors for route-specific display, especially the selected route.
- **Do** keep map attribution visible.
- **Do** expose selected states and status meaning through text or accessible semantics as well as color.
- **Do** preserve NUSGo’s independent identity and accurate source attribution.

### Don't:
- **Don't** hard-code one theme’s accent into shared controls.
- **Don't** color the full network with route colors when no route is selected.
- **Don't** rely on color alone to communicate selection or status.
- **Don't** imply that NUSGo is an official NUS service.
