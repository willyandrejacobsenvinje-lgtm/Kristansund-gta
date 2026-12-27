# Vinevo OpenWorld — Kristiansund

An original multiplayer open-world concept based on real-world geographic data and community development. This repository is not affiliated with Rockstar Games or Grand Theft Auto, and contains no assets or source code from those games.

## Prototype 0.4 — drive, navigate and look around

A work-in-progress 3D browser prototype with a real OpenStreetMap extract from central Kristiansund. It includes drivable roads, simplified buildings, an approximate coastline, Kartverket elevation on a 10 m game grid, a car with keyboard and touch input, three camera modes, a GPS-style following minimap, a zoomable city map with named streets and an in-game position marker, and basic building collision.

### Run it
1. Clone or download this repository.
2. Run `python3 -m http.server 8080` from the repository root (on Windows, `py -m http.server 8080` also works).
3. Open http://localhost:8080 in a recent WebGL-capable browser.

Alternatively, enable GitHub Pages in **Settings → Pages → Deploy from a branch → main / (root)**. The repository is a static app; no build step is required. GitHub Pages does not run the planned multiplayer server.

The first visit loads Three.js 0.170.0 from a pinned CDN URL. The included gzip map snapshot loads automatically; if it fails, an explicitly fictional test area remains available. The map loads automatically. The optional **Kartdata** menu allows reloading the snapshot or importing an Overpass JSON file.

**Controls**: W / Up = accelerate; A/D / Left/Right = steer; S / Down = brake, then reverse after a short hold at a stop; Space = handbrake; C = change camera; M = map; V = center camera; R = reset. Click the game view or the Se rundt button to capture the mouse for free-look, and Esc to release. Drag the game view if mouse capture is unavailable; touch-drag looks around on mobile.

### Development
- `src/core.js`: local geographic coordinates, OSM import, steering and collision model
- `src/render.js`: Three.js scene geometry and vehicle
- `src/main.js`: app, device controls, map loading and camera
- `src/navigation.js`: following minimap, full-screen map and in-game road/location HUD
- `src/look.js`: pointer-lock and drag camera controls
- `data/kristiansund.json.gz`: separately licensed OSM source extract
- `tests/core.test.js`: automated logic tests
- `docs/ROADMAP.md`: planned online features and collaborative building

Run tests with `npm test` (Node.js 20+; no npm packages required).

### Limitations
This is a single-player prototype, not an online multiplayer release. Terrain follows a 10 m resampled ground-elevation grid; road grades are approximate, the coastline is approximated from the map; roofs, heights and facade colors are simplified; bridge elevations, interiors, traffic, and collision refinement are not implemented. Geometry and height tags are not a substitute for survey-grade or navigational data.

### Geographic data and licensing
The bundled map derives from OpenStreetMap and is separate from both the software code and the Kartverket height grid. See [data/README.md](data/README.md). © OpenStreetMap contributors, ODbL 1.0. © Kartverket (height data). Three.js is distributed separately under its MIT license. No license for the original Vinevo software has been selected yet; public visibility does not grant unrestricted reuse of the software.

## Participate
Use GitHub Issues to report bugs or propose improvements. Submit changes through pull requests. Avoid uploading private information, copyrighted game assets, restricted map data or photos without the required rights. We will agree on contribution and software licensing terms before accepting substantial outside contributions.
