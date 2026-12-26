# NUSGo Project Status

A one-page summary of what works, what doesn't and what's next. Detail lives in the linked docs. Stable domain vocabulary belongs in the root `CONTEXT.md`, and agent behaviour in `AGENTS.md`.

## Stack

- npm workspaces: `frontend`, `backend` and `shared`. `shared` owns HTTP contracts and pure data validation. See [Application Architecture](agents/architecture.md).
- Frontend: React 19, TypeScript and Vite, with MapLibre GL JS for the map and Base UI Drawer for mobile sheets. Static JSON data sits in `frontend/public/data`.
- Backend: Express, with a self-hosted Valhalla pedestrian service behind a server-side boundary. A pure planner combines walking connections with the bus network. OSRM and other engines remain possible replacements behind that boundary.
- Possible later tools: `@turf/turf` for spatial calculations, `ical.js` for calendar import, and PostgreSQL/PostGIS behind a future API.

## What works

| Area | Today | Detail |
| --- | --- | --- |
| Explore | Search Rooms and 39 Food venues alongside 249 Buildings and bus stops, open place details, browse 8 shuttle routes and approved Community Waypoints | [UI behaviour](ui/behaviour.md#explore), [data](data-and-map.md) |
| Stops | Nearby and favourite stops with live NUS and public-bus arrivals | [UI behaviour](ui/behaviour.md#stops) |
| Plan | Walking and bus journeys with up to three bus options and one walking option, using Personal Waypoints as endpoints | [Pathfinding](pathfinding.md), [UI behaviour](ui/behaviour.md#plan) |
| Location | Browser location, one-tap recentre, frozen Current location endpoint | [UI behaviour](ui/behaviour.md#location) |
| More and Settings | My waypoints, Suggest a waypoint, Settings and Release notes destinations; themes, minute format for Stops timings, favourites, push notification opt-in, Waypoints and About | [UI behaviour](ui/behaviour.md#settings-and-themes), [release notes](release-notes.md) |
| Personal Waypoints | Save and manage private waypoints in this browser profile, filter saved places by category chips, stage map visibility changes, view row distances, edit or remove saved places, and select saved coordinates as Plan endpoints | [UI behaviour](ui/behaviour.md#personal-waypoints), [data](data-and-map.md#code-layout) |
| Community Waypoints | One reviewed waypoint in the public GeoJSON, validated browser loader and download, Explore map markers with saved category visibility and last-reviewed dates, anonymous suggestions and corrections with optional category-specific details | [Data contract](community-waypoints/data-contract.md), [publication runbook](community-waypoints/publication.md), [data and map](data-and-map.md#community-waypoints) |
| Layout | Desktop side panel and mobile bottom sheets; short viewports wider than 640px and up to 768px use the side panel at heights up to 420px | [UI behaviour](ui/behaviour.md#layout) |
| Map | OpenFreeMap Liberty basemap, stop markers, route lines, opt-in stylised 3D live buses with route-coloured badges, heading and route movement, next-stop/crowding popups and a layer toggle | [Data and map](data-and-map.md#basemap-and-markers), [live transit data](backend-live-data.md#browser-presentation) |
| PWA | Installable app shell with offline static data, install/update prompts and web push service-update notifications | [PWA guide](pwa.md) |
| Express API | Journey planning, NUS and LTA arrivals, service windows, active-bus snapshots, best-effort Load level joins on shuttle arrivals | [Express live transit data](backend-live-data.md), [local services](local-services.md) |
| Hosting | Live at nusgo.app: production frontend on Cloudflare Pages; pushes to `main` auto-deploy a Cloudflare Pages staging preview; GitHub Pages remains manual for development-branch tests. API and Valhalla run on one VM. | [Production deployment](production-deploy.md) |

Also in place:
- A local Express container rehearsal (`backend/Dockerfile`, `docker-compose.rehearsal.yml`) with live NUS and LTA arrivals, checked locally on 22/10/2026. Results are in [local services](local-services.md#local-rehearsal-evidence--22-october-2026).
- Personal waypoint model, versioned local store, search with inline category filter chips, a flat filter selection panel for staged category map visibility, persistent map markers with custom color and icon, header Add action, row distances and icon Directions, reorder and removal flows are in place. Recovery for unreadable and rejected data and concurrent-edit handling are also covered. Plan accepts Personal Waypoints and sends only the selected coordinate after `Get route`. See [UI behaviour](ui/behaviour.md#personal-waypoints) and [data and map](data-and-map.md#code-layout).
- A dev-only simulated clock for planning. See [Pathfinding](pathfinding.md#development-clock).
- A dev-only component gallery at `/?gallery`. See [Interface controls](ui/controls.md).
- Automated checks for resource validation, immutable indexes, loader failures and the transit manifest. The browser checklist is in [the manual smoke checklist](qa/manual-smoke-check.md), with past results in the [evidence log](qa/evidence-log.md).

## Limitations

- **Walking routes** rely on OpenStreetMap. NUS paths, covered walkways, entrances and indoor connections may need custom GeoJSON or another licensed source.
- **Building entrances** are unverified. 29 buildings use a provisional OpenStreetMap entrance, and the review in #260 is open.
- **Journey planning** needs a configured Valhalla endpoint. Search is bounded, so a recommended Path is complete and valid but not claimed to be the global best. See [Pathfinding](pathfinding.md#speed-and-limits).
- **Live data** needs server-side NUS credentials, and live-arrival reliability still needs separate verification. NUSMods' NextBus client provides no route geometry.
- **One Express instance only.** The shuttle snapshot, rate limiters and push subscriptions live in process memory.
- **Location** depends on browser permission and device accuracy. It doesn't replan journeys or continue after the app closes.
- **Community Waypoints** currently have one reviewed point in the public dataset, a validated loader and download, Explore discovery, and anonymous category-and-location suggestions with optional building, floor, and category-specific details for Printing, Vending machines, and Toilet bidet availability. New reports start at the current device location when available; otherwise a map location is required. Explanations, reviewer notes, and unverified structured details remain in the private review queue. Maintainers may publish verified structured fields and public `details` while reviewing a data change. The backend endpoint needs a backend-only GitHub token and a private review queue that accepts the extended submission payload. Every public point still needs maintainer review before publication; code validation cannot confirm approval. Photo uploads remain out of launch scope.
- **Browser evidence** is partial. Targeted checks exist at 1280 × 720. The exact release and mobile viewports and failure injection still need manual verification.
- **Website release history** starts empty until the first successful production promotion bundles reviewed notes. After each promotion, a trusted follow-up workflow records the exact deployment time and immutable commit tag. Backend deployment intervals still need to be reviewed and summarized by the release operator. See [release notes](release-notes.md).
- **Transit data** only behaves correctly while the checked-in network, geometry and verification manifest stay in sync. CI checks this.

## What's next

1. Finish the release desktop and map smoke checklist.
2. Verify the Valhalla walking boundary and optimised walking connections.
3. Verify private live bus arrivals and the server-side deployment boundary.
4. Collect regression and release evidence for the live journey flow.
5. Apply the remaining [motion primitives](ui/motion.md#application) to panel switches, detail transitions, search results, route stops and journey results.

Deferred from the UI/UX quality pass: formatting tooling, an automated bundle-size budget check, a committed visual-smoke harness and optional privacy-first UX signals.

After that: more mobile screen refinement, then the roadmap in the [README](../README.md#planned).
