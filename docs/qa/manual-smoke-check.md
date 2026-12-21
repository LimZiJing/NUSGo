# NUSGo manual smoke checklist

This is the canonical browser smoke checklist for a release or deployment milestone. It is not a requirement to repeat the full checklist for every implementation task.

Run it against a local production build (`npm run build` followed by `npm run preview`) or the deployed development site. Use a supported desktop browser and record the browser, URL, date, and viewport sizes with the result.

## How to scope browser verification

- For pure domain, data, test, or infrastructure changes with no user-visible behavior change, automated checks are sufficient.
- For UI or map changes, run the smallest targeted subset covering the changed behavior when a local browser is available.
- Run the full checklist before a release or when a change materially affects responsive layout, keyboard behavior, map presentation, navigation state, or external map resources.
- If browser testing is unavailable, record the affected areas as unverified and explain the environment blocker. Do not claim browser QA.

## Desktop — 1440 × 900

- [ ] The map, trip endpoint controls, and Explore panel are visible without overlap.
- [ ] Venue search, venue detail, Back, Close, Escape, and map-click behavior work.
- [ ] Find venue searches Food by name and stable ID without a FoodType filter. Selecting Frontier shows the Frontier canteen as its own Food destination, while the Frontier building remains separately selectable; Navigate targets the canteen coordinates.
- [ ] Selecting a venue flies to it and shows one selected venue marker without a duplicate popup.
- [ ] In Explore → Community, confirm each category row shows its count and visibility switch. All categories start hidden; each switch changes map visibility and is persisted immediately, with no Save action. Confirm one Suggest a waypoint button sits below the list, that the list scrolls without pushing that button out of view, and that no visible Community Waypoints or Categories heading appears. Category rows remain available with no approved data, while individual points appear only as map markers. Selecting a marker opens matching details with a last-reviewed date and no Source row; Back restores focus to the marker. Community Waypoints remain unavailable as Journey endpoints.
- [ ] From approved-place details, open Suggest a correction. Confirm the place is identified and prefilled, the reason is required, and Back/Done returns to details with focus on Suggest a correction.
- [ ] From More → Suggest a waypoint, allow location and confirm the form starts from the current device fix with “Using current location” shown. Choose a category by keyboard and touch, enter an optional private reviewer note, and verify the public name is not requested. Confirm Building and floor are optional, the building field is prefilled with the nearest building and supports catalogue search, and floor options scroll horizontally when needed. With no exact building match, confirm the picker offers B1, G, 1–5, and Other; with a matched building, confirm it offers observed room floors plus Other. Selecting Other reveals a labeled integer field that accepts uncommon floors such as −3 and 12. For Printing / photocopying, open More details and check Services (Print, Photocopy), Colour (Yes, No), and side-by-side Grayscale/Colour Price per page fields with S$ units. For Vending machine, check Items (Drinks, Snacks, Meals, Supplies, Desserts) and Prep (Made live, Pre-packaged, Microwaved). Check the disclosure, field spacing, price inputs, keyboard use, and mobile layout. Deny location in a separate run and confirm the form requires map placement before sending. Submit a valid suggestion and confirm the receipt says it will be reviewed before publication and contains no private issue link. Confirm missing category, overlong note, invalid price, non-integer floor and out-of-bounds coordinates are rejected before a request.
- [ ] Stub the submission endpoint with validation, rate-limit, unavailable, and network failures. Confirm each gives a safe retry message and never displays server or private-repository details. Confirm the request contains no reporter identity, email, photo, or private issue metadata.
- [ ] In either form, adjust location on the map, drag or move the map-centre pin, and return with the coordinate and other form entries preserved. Repeat More entry and form navigation using keyboard only and at mobile width.
- [ ] For a selected basement, ground-floor, and first-floor venue, venue details show “Basement 1”, “Ground floor”, and “Floor 1” respectively.
- [ ] bus route browsing, route selection, route clearing, stop popups, and camera fitting work.
- [ ] Trip endpoints can be set, swapped, and cleared for venues and bus stops.
- [ ] In Plan, the Origin location action requests browser location only after activation, fills the closest mapped venue, keeps the existing origin until success, and shows a retryable message when location is denied or unavailable.
- [ ] In Plan, the endpoint rows, swap and location actions, validation message, Clear all control, and Get route action use compact, consistent alignment without clipping. The Journey summary and leg details remain readable.
- [ ] Repeat the Plan layout check in both light and dark themes.
- [ ] In Plan, set origin to PGP and destination to UTown Auditorium 2. The Journey calculation returns a valid Recommended journey, and the map, page, and endpoint controls remain responsive while it is calculated. If the result is budgeted, the panel explains that a faster route may exist instead of calling it fastest.
- [ ] Venue and transit loading failures remain independently understandable and usable where supported.
- [ ] Native MapLibre navigation controls remain usable on desktop.
- [ ] In Stops, the Stops column is the only thing that scrolls: the wheel or trackpad over a stop card, the gap between cards, the Nearby/Favourites switch, the location notice, the panel gutter and the stop details all move the same column by the same amount, and the switch stays pinned to the top of the column while it scrolls. Check at 1440 × 900 and again at 781 × 538, where the Nearby list overflows well past the column. Scroll well down the list, then pick a stop from the map: the details open with their Back control and stop name at the top of the column, not scrolled out of view. With two favourited stops, the short Favourites list leaves the wheel free instead of swallowing it. With focus on a stop card, Page Down scrolls the column too.

## Mobile — 390 × 844

- [ ] Explore, Stops, Plan, and More open at the shared partial detent, with the sheet occupying 50% of the visual viewport above the bottom navigation. Verify More at 360 × 740, 375 × 812, and 414 × 896; its content remains usable and scrollable, the map and bottom navigation remain usable, and Settings and My waypoints open full-height. Desktop presentation applies above 768px and when width exceeds 640px while height is 420px or less, regardless of pointer type.
- [ ] Explore, Stops, and Plan tabs remain visible while the sheet is partial or collapsed. Full reaches the top and bottom of the viewport and covers the tab bar; collapsed leaves the 44px handle above it.
- [ ] Switching tabs reaches each sheet's remembered detent immediately, without briefly opening full, and preserves the map camera and trip endpoints.
- [ ] The handle works by tap, Enter, and Space (partial and full toggle; collapsed opens partial), and Up and Down Arrow move one detent, including full to partial. Swiping the handle or blank sheet whitespace tracks the touch smoothly and settles at a snap point; cancelling a swipe does not cause a second tap action.
- [ ] Scrollable sheet content scrolls natively, text and controls remain usable, uncovered map areas remain interactive, and sheet surfaces block taps beneath them.
- [ ] In More → Suggest a waypoint at a phone width, tap the reviewer note and Other floor input; each focused control stays visible above the keyboard while typing. Tap the More details button and category and floor choices; confirm no rectangular blue tap flash remains and selected states are clear. Open coordinate editing and submit invalid data; neither action should open the keyboard until a text field is tapped. Search for a venue and confirm suggestions align to the left, remain keyboard navigable, and do not prevent free text. Scroll long floor presets with touch and both floor scroll arrow buttons; floor labels should be medium weight with centered text. Open every More details option: Print/Photocopy, Colour printing Yes/No/Not sure, grayscale and colour prices, Drinks/Snacks/Meals/Supplies/Desserts, Made live/Pre-packaged/Microwaved, and Bidet available Yes/No/Not sure. Confirm each toggle has a visible boundary and selected state. The colour price appears after selecting Yes; while Colour printing is unanswered or set to No/Not sure, a hint explains the condition. In Adjust waypoint location, verify the icon-only Use current location and Use map centre buttons (with tooltips and accessible names) are side by side and each updates the selected pin; unavailable sources are visibly disabled.
- [ ] In More → Suggest a waypoint at a phone width, use Tab to focus Other floor number and the action buttons; confirm focus stays visible and the number input outline follows the rounded control.
- [ ] Explore venue search/details and bus route browsing, map-based stop selection, Plan endpoints and Journey, Back, Close, Escape, and map-click behavior continue to work.
- [ ] In Explore → Community, filters remain usable with the mobile sheet, selecting a list row or marker opens its details, and Back restores focus to the opening control. Confirm the marker action does not alter Plan endpoints.
- [ ] On mobile, search for The Terrace by name and stable ID in Explore, open its Food details, and navigate to it. In Plan, confirm it appears under Food with Canteen detail and the Food icon, while Rooms excludes it. Check Back and keyboard navigation.
- [ ] In Plan, endpoint controls stay compact at the phone width with controls at least 36px high, validation on the left, and the action group on the right. Check both light and dark themes.
- [ ] Sheets are non-modal, scroll independently, respect safe-area and software-keyboard insets, and expose accessible names, expanded states, visible focus, and touch-sized controls.
- [ ] Back, Escape, sheet collapse, and tab changes leave focus on a usable control without trapping it in an inactive sheet.
- [ ] The single mobile location button stays inside the top-left safe area, clear of other map controls and the sheet while the map is exposed; in Plan it remains available when collapsed or partial and hides when full. Pointer and keyboard activation focus the active or first device fix; when no active fix is available, the map falls back to Kent Ridge MRT at zoom 15 before requesting or retrying location. Location updates alone do not move the camera.
- [ ] Basemap attribution appears just above the mobile sheet during the five-second startup display, then disappears. The About section retains its source links.

## Responsive boundaries — 640 / 768px and 420px

- [ ] Resizing across layout boundaries without reloading switches between mobile and desktop layouts correctly. Check fractional CSS sizes around 640px wide and 420px high so every size receives exactly one layout.
- [ ] At 812 × 375, 900 × 420 and 740 × 360, the app uses the desktop side panel and keeps the map visible beside it, with fine or coarse pointer input. At 640 × 360 it uses mobile sheets; at 740 × 421 it uses mobile sheets; at 812 × 421 it uses the desktop side panel.
- [ ] At 740 × 360, show and hide the mobile browser toolbar; the desktop panel tabs remain inside the visible viewport.
- [ ] Rotate between 812 × 375 and 375 × 812 without reloading. Explore, Stops and Plan retain their selected state, sheet detents, journey endpoints and map centre.
- [ ] At 130% text zoom, repeat the Explore, Stops and Plan reachability and scrolling checks in short landscape and portrait.
- [ ] No overlay covers another control, traps focus, or makes the map unavailable.

## More menu and PWA installation

- [ ] More lists My waypoints, Suggest a waypoint, Settings, Release notes, and a quiet Download NUSGo row in that order. Confirm the app icon loads at desktop and mobile sizes and Settings behaves as before.
- [ ] On mobile, open My waypoints, Settings, and Release notes from More. Confirm each submenu has the arrow-only Back button and grab handle; collapse each submenu and verify only the grab pill remains.
- [ ] Confirm Download NUSGo reveals the existing browser instructions when no native install prompt is available, uses the browser prompt when one is available, and is hidden in an installed app.
- [ ] On desktop, confirm any PWA notice pill (Download NUSGo, Update NUSGo, offline or map unavailable) is centred in the visible map area to the right of the navigation column, not the whole viewport; on mobile it stays centred in the viewport.
- [ ] Installation announces completion with More closed. Opening an already installed app stays silent; after an observed uninstall, reinstalling announces completion again.

## Settings, Stops and Plan additions

- [ ] Settings opens from More to the vertical category list, with its search field starting at the same top offset as other More submenu pages. Open Appearance, Favourites, About and Waypoints; confirm Back returns to categories, then More and the previous view. Search by section names and related terms; confirm Escape clears the query before a second Escape returns to More. At desktop and 390 × 844, confirm categories scroll vertically without visible scrollbars or page-level overflow. On mobile, confirm Settings stays fixed at full height without a drag handle. Check each theme (System, Light, Dark, NUS, Matcha, Sakura) and minute format, including persistence after reload.
- [ ] In Settings → Waypoints → Community waypoints, use Download approved community waypoints and confirm it is the checked-in file with no `source` or private fields and with `updatedAt` retained. Check the button at desktop and mobile sizes and under a prefixed preview base path such as `/NUSGo/`.
- [ ] In Stops, Nearby opens timing rows only for stops within 250 m of the map centre, and the centre marker is the glowing dot.
- [ ] On mobile, minimise Chrome while Stops timings are visible, then return to the page. Confirm any timings retained under the current freshness rules stay visible while arrivals refresh, without switching between Nearby and Favourites.
- [ ] In Stops, with live data unavailable, one list-wide icon-led status notice shows and scheduled internal rows remain. Public-bus no-estimate, out-of-operation and provider-error rows show compact glyphs, the location notice is dismissible with **Using map centre**, and updating shows a spinner.
- [ ] On desktop and mobile, selecting an internal route pill from a stop card or detail view opens its route in Explore, scrolls to the originating stop, and focuses/highlights the row without activating it.
- [ ] In Plan, a collapsed journey card expands on tap, and tapping an expanded card recentres the map on the route.

## Personal Waypoints (#207)

- [ ] Add a waypoint and confirm the form opens immediately with the visible map centre as its location. Enter name, category and note, then use Adjust on map; tap the map or drag the pointed pin, confirm the selected-coordinate readout updates, and return to the form with entries preserved. Also pan the focused map with the arrow keys, confirm Use map centre is disabled during movement and enabled once the map settles, then Tab to Edit and on to Use map centre and activate it with Enter; confirm the selected coordinate updates and Done preserves the form entries. Then choose Edit and paste `1.2966, 103.7764`: press Enter and confirm the pin moves, the map pans to it without changing zoom, focus returns to Edit and the form shows separate Latitude `1.296600°` and Longitude `103.776400°` values. Paste `103.7764, 1.2966` and confirm a latitude message appears and the location is unchanged. Paste `51.5072, -0.1276` and confirm it applies with an outside-Singapore note that clears when the pin is moved. Press Escape in the input and confirm entry closes without closing the sheet. With reduced motion enabled, confirm the map jumps without animating. Confirm the collapsed screen shows only the Edit button beyond what it had before. Check floating labels, inline errors, section boundaries, Save and Cancel at 390 × 844 and 1280 × 800.
- [ ] In Add and Edit forms, confirm Name, Category, and Note labels remain readable inside their controls when focused and filled; text has comfortable inset from the borders. Trigger empty-field validation and confirm compact error styling stays distinct and each error remains associated with its field. Confirm Location and Marker style cards have clear edges, and expand Marker style with the keyboard without clipping its choices or preview, at 390 × 844 and 1280 × 800.
- [ ] From More → My waypoints, add waypoints in multiple categories and confirm their flat All places rows and persistent map markers appear. Tap a row and confirm the waypoint is shown on the map; use its quiet Directions action and confirm Plan opens with that waypoint as destination. Open details from a persistent map marker and confirm its Edit action opens the edit form. Return to details and confirm Directions is the only filled action, Edit and danger-coloured Delete are quiet text actions, coordinates are secondary, and the note appears when set. Confirm Delete keeps the waypoint when cancelled and removes only that waypoint when confirmed. At desktop and 390 × 844, open details from a marker while Plan is active, focus Directions and press Enter; confirm focus moves into Plan, the destination is correct, and the same marker and a different marker each reopen details afterwards.
- [ ] In Add and Edit forms, confirm Marker style starts collapsed with the current preview. Expand it with touch and keyboard, choose a different colour and icon, confirm the preview updates, save, reopen Edit, and confirm the saved choices remain selected.
- [ ] After saving or changing a place, confirm the success message is small, appears at the bottom of the More panel, and clears after about seven seconds. Confirm waypoint-limit and write-problem messages remain visible near the related controls.
- [ ] Open Categories, search the list, and verify Selected and All categories groups. Use the category name/count/chevron to open only that category's places; verify the checkbox changes only pending marker visibility. Select a category row and confirm it shows that waypoint on the map; open details from the map marker and confirm the name, category, note, and location are shown.
- [ ] Confirm the collapsed Categories summary is unchanged. When expanded, confirm there is one Categories heading, with the search field directly below it.
- [ ] Change visibility, open a category, then return to Categories. Confirm the draft remains checked/unchecked as staged, Cancel discards it, and Done applies it. When any category is hidden, confirm Show all selects every category; Cancel discards the draft and Done shows all category markers. Clear selections and verify no category markers remain after Done.
- [ ] Back from category details returns to that category; Back to categories returns to the picker. Back from marker-opened details restores the previous More page and sheet position without changing the map camera, selected stop, or selected route.
- [ ] On mobile, open Waypoint list options and press Escape with focus on the trigger and then on a menu item. Confirm only the menu closes, focus returns to the trigger, and the sheet stays at the same detent.
- [ ] Open the list overflow menu and confirm Edit list and Clear all are available there. Confirm Clear all asks for confirmation and is disabled while search is active. In unfiltered All places Edit list, use Move up and Move down to reorder a waypoint across multiple rows; confirm the changed order persists after leaving and reopening My waypoints, and move and remove buttons appear only during Edit list.
- [ ] Confirm reordering is disabled with an active search and in a category view, with the filter note shown. Clear the search or return to All places and confirm the move controls are enabled again, with Move up disabled at the first row and Move down disabled at the last.
- [ ] With keyboard focus on a Move up or Move down control, press Enter or Space to move the waypoint and hear the new position announced. Confirm focus stays on a control in the moved row. Confirm a failed or conflicted write reports that the new position could not be saved.
- [ ] In a category, search, edit a place from details, and remove it. Change its category and verify the derived category groups and counts update. Delete it and confirm only that Personal Waypoint and its marker are removed. Clear all waypoints and verify confirmation is required and Community Waypoints remain unchanged.
- [ ] Add enough categories and places to verify the picker list and places list scroll independently. Repeat at 390 × 844 and check keyboard focus, scrolling, and touch-sized controls.
- [ ] In two tabs, keep a draft open in the first tab, save a change in the second tab, then save the first draft. Confirm the latest saved values are shown, the draft is preserved, and a separate Replace saved version action is required before overwriting. Repeat if the latest value changes again before replacement.
- [ ] With malformed/unsupported storage and with rejected records, verify there is no write before the user confirms reset or explicitly keeps readable records and discards rejected ones.
- [ ] Repeat the edit conflict review at 390 × 844. Check keyboard focus, scrolling, and touch-sized controls.

## Keyboard and accessibility

- [ ] Focus is visible and follows a sensible order through the affected workflow.
- [ ] Back, Escape, Close, and outside-map dismissal return focus to a usable control.
- [ ] Interactive controls have meaningful accessible names and state changes are communicated semantically.

## Map and external resources

- [ ] The basemap, glyphs, route lines, stop labels, markers, and popups render as expected for the changed area.
- [ ] Tile or style failures produce a user-safe status without hiding unrelated application controls.
- [ ] Any external-resource limitation is recorded separately from application behavior.

## Evidence

Record each pass in the [evidence log](evidence-log.md) with the browser, URL, date, viewport and result.

## Alight reminders (#503)

- [ ] On stop details, including with Live times unavailable, set Remind before in Settings → Notifications (1, 2, 3 minutes, survives reload), then confirm Remind me uses that lead time; with several routes tapping Remind me opens compact route chips (no separate chevron) and choosing a route enables the reminder. Verify permission is requested only after activation, the active control reads Reminding · route and cancels with one tap, and the hidden promise names the lead time. Trigger a reminder failure and confirm the red warning banner spans the content width below the actions and clears after about six seconds; confirm a blocked/unsupported state shows the same style of banner while remaining unavailable. Cancel and verify the reminder stops while service updates remain enabled.
- [ ] With service updates and a reminder sharing one endpoint, rotate the deployment VAPID key and re-enable either topic. Verify both old-topic registrations are removed before browser replacement, the other active topic is restored on the new endpoint, and mounted controls show the new preferences. A failed restore must show an error and must not claim the removed watch is active.
- [ ] On an installed physical device, verify one reminder within the chosen live-ETA window while the screen is off, then no repeat; verify cancellation, two-hour expiry, notification tap routing and unavailable/stale arrivals. Record exact head, device and results; unit tests and mocked browser APIs do not supply this delivery evidence.
