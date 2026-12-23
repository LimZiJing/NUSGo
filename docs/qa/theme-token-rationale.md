# Theme token rationale

Historical tuning notes for the colour tokens that `theme-tokens.test.ts` checks. The authoritative token table and contrast rules live in [Interface controls](../ui/controls.md); the theme files live in `frontend/src/ui/styles/shared/themes/`. If a theme edit breaks a ratio, adjust the token rather than the threshold.

## Why `--control-border` exists

A neutral control sits on a similar neutral surface, so its border is what marks the control's boundary. WCAG 1.4.11 asks for 3:1 against the adjacent colour, and the older `--border-control` falls short of that. `--control-border` mixes the primary text colour into the surface, which scales with each theme, and the percentages are chosen so it reaches at least 3:1 against both `--surface` and `--surface-card` in every theme. Both matter: a control can sit on the page (a button on the navigation column) or on a card (the theme select in Settings → Appearance), and the card is lighter than the page in every theme, so it is the stricter background. `theme-tokens.test.ts` checks both, plus `--text-primary` on `--surface-control` (4.5:1), `--text-inverse` on `--accent` (4.5:1), `--primary-action-fg` on `--primary-action-bg` (4.5:1), `--primary-action-bg` on `--surface` (3:1), and `--accent` on `--surface` (3:1 for the accent fill boundary, 4.5:1 for the ghost label). It also checks primary text on `--accent-selected` and `--surface-control-hover` (4.5:1), and accent icons on the selected fill (3:1).

The test enumerates themes from `THEME_CATALOG` in `frontend/src/ui/themes/catalog.ts`, not by listing the `themes/` directory, and maps each id to `themes/<id>.css`. A theme in the catalog with no stylesheet fails the file outright. Add new themes to the catalog and they are covered; there is nothing else to wire up.

Light sits at 55% rather than 50% because #629 darkened light `--surface` to `#f1f5f9` for visible layering. At 50% the mix resolves to `#888f98` on that surface — 2.98:1, just under the 3:1 threshold. 55% restores it to 3.41:1.

Dark sits at 45% rather than 35% for the same reason on the card. #629 lightened dark `--surface-card` to `#2a2c37`, which took the 35% mix from 2.45:1 to 2.35:1 against it — below 3:1 before the change and lower after. 45% resolves to `#797a7f`, which clears 3:1 against every surface the token renders on: 3.24 on the card, 3.78 on `--surface-raised`, 4.18 on `--surface`, and 3.06 on `--surface-control`.

## Favourite and success-strong tokens

`--text-favorite` paints star icons only, never text, so WCAG 1.4.11's 3:1 for non-text graphics applies rather than the 4.5:1 text threshold. The test holds it at 3:1 on `--surface`, `--surface-raised`, `--surface-card` (stop cards) and `--accent-soft` (the settings favourite tile) in every theme, and each theme keeps the star a recognisable gold or amber; dark mode uses a warmer amber. `--text-success-strong` and `--status-success-strong` do carry text, so both are held at 4.5:1 on `--surface`, `--surface-raised` and `--surface-card`.

## Primary action tokens

`--primary-action-bg`/`--primary-action-fg`/`--primary-action-hover` drive shared primary `Button`s in every theme. They mirror the detail-card primary values: dark mode uses deep blue `#2563eb` with white text and icons instead of the pastel `--accent` fill with dark text, while light, NUS, Matcha and Sakura keep their existing solid fills. `--accent` stays the lighter accent for links, focus rings, ghost labels and selected chips.

## Detail card tokens

Stop and venue/building detail cards keep their own role tokens in every theme: `--detail-card-border` softens the card outline; `--detail-live-bg`/`--detail-live-fg` paint the borderless emerald LIVE pill with white text and dot; `--detail-opp-bg`/`--detail-opp-border`/`--detail-opp-fg` style the compact tonal Opp pill; `--detail-primary-bg`/`--detail-primary-fg`/`--detail-primary-hover` style the deep-blue primary action with white text and filled icon in dark mode; and `--detail-secondary-bg`/`--detail-secondary-border`/`--detail-secondary-fg`/`--detail-secondary-hover` style the subtle tonal secondary actions (Remind me, View in NUSMods, building picker). `theme-tokens.test.ts` requires all five themes to define them and checks 4.5:1 text contrast for live, opp, primary and secondary foreground/background pairs, including hover.
