# Type, radius and spacing scales

This is the specification for the shared design scales. Interface controls have their own spec in [controls.md](controls.md). All tokens live in `frontend/src/ui/styles/shared/tokens.css`; feature stylesheets should use them instead of literal values.

## Font family

Use `var(--sans)` for all text (`font: 600 14px/1.2 var(--sans)`). Do not write `system-ui, sans-serif` in a rule. `type-scale.test.ts` fails if any stylesheet other than `tokens.css` mentions `system-ui`.

## Font size

| Token | Size | Typical use |
| --- | --- | --- |
| `--font-size-xs` | 12px | Smallest text: pills, captions, tab labels, map labels |
| `--font-size-sm` | 13px | Secondary lines and detail text |
| `--font-size-md` | 14px | Body text and everyday controls |
| `--font-size-lg` | 16px | Prominent controls, section titles on mobile |
| `--font-size-xl` | 18px | Panel titles |
| `--font-size-2xl` | 20px | Detail and panel headings |
| `--font-size-3xl` | 24px | Large headings (waypoints, route browser) |

- **12px is the minimum.** Nothing is set below 12px. This is a product decision for legibility on small screens; WCAG 2.2 has no minimum text size (it requires text to resize to 200%, SC 1.4.4).
- **24px is the maximum.** No product screen uses a display size above `--font-size-3xl`; a future display size becomes a token first. `type-scale.test.ts` fails on any literal `font` or `font-size` outside `tokens.css`.
- `--font-size-control`, `--font-size-control-lg` and `--font-size-label` are aliases for `md`, `lg` and `xs`, kept so the interface controls keep their names.
- `--font-size-detail-title` (22px) is the semantic step between `2xl` and `3xl` used by stop/venue/building detail titles so long names stay on one line in the compact card.
- Line height stays with the rule (`font: 600 14px/1.2 ...`); there is no line-height scale.

## Radius

| Token | Size | Role |
| --- | --- | --- |
| `--radius-panel` | 16px | Small surfaces: popovers, legend cards, compact tiles |
| `--radius-control` | 22px | Buttons, fields and everyday controls, including `lg` controls |
| `--radius-card` | 22px | Cards, sheets and panels |
| `--radius-pill` | 999px | Chips, pills and capsule actions |

- There are four radius roles. `control` and `card` are both 22px, half of the tallest control (44px): every control up to that height is a full capsule, while taller boxes such as text areas, menus and cards get round corners instead of turning into ovals.
- `--radius-md` (19px) is kept only as the nested inner radius of a shape inside a 22px container (the segmented control's selected indicator); do not use it for surfaces.
- Off-scale corner radii snap to the nearest role: small corners up to 6px become `panel` (16px), 8px through 14px become `control` or `card` (22px), and capsule radii become `pill`. Circular dots (`50%`), square corners (`0`) and map or marker artwork keep their literal geometry.
- The old aliases `sm`, `status`, `lg`, `timeline` and `control-lg` were migrated to these roles and removed.

## Spacing

| Token | Size |
| --- | --- |
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 20px |
| `--space-6` | 24px |
| `--space-8` | 32px |

- Spacing sits on a 4px grid. Off-grid values move to the nearest step when the shift is 2px or less: 5px becomes 4px; 7px and 9px become 8px; 11px becomes 12px.
- When a value is exactly between two steps (6px, 10px, 14px), padding rounds up so touch targets do not shrink, and gaps, margins and offsets round down so dense mobile layouts do not grow. 10px is therefore 12px (`--space-3`) as padding and 8px (`--space-2`) as a gap, margin or offset.
- Values inside `calc()` keep their literals, and element geometry (`width`, `height`, transforms) keeps its literal size instead of taking spacing tokens.

## Migration

Font sizes are on the scale in every stylesheet: off-scale values moved to the nearest step (10px and 11px became 12px, 15px and 17px became 16px, and 23px became 24px), and no product screen uses more than 24px. The radius scale is collapsed to the four roles above, with literal surface corner radii replaced by tokens. Ten-pixel spacing is migrated with the rounding rule above. `type-scale.test.ts` fails on a literal `font` or `font-size` outside `tokens.css`, a retired radius alias, `--radius-md` outside the segmented control, a literal surface corner radius, or literal 10px spacing.
