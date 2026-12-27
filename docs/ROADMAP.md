# Roadmap

## 0.1 — City drive (first test)
- [x] Real map snapshot for central Kristiansund
- [x] Basic 3D road and building rendering
- [x] Keyboard and mobile driving
- [x] Camera/minimap and basic building collisions
- [x] GPS-style minimap, named streets and interactive full-screen map
- [x] Free-look mouse camera, service brake/reverse and arcade handbrake
- [ ] Browser playtest by contributors

## 0.2 — Better geography
- [x] Import permitted Kartverket terrain elevation data (10 m game grid)
- [ ] Accurate land/water polygons, bridge and tunnel layers
- [ ] Building heights/roofs/material tags, validated hand-authored corrections
- [ ] Tile loading / level-of-detail and performance metrics

## 0.3 — Multiplayer alpha
- [ ] Separate authoritative game server (WebSocket transport)
- [ ] Rooms for 2–10 people, synced positions and vehicle state
- [ ] Reconnect, rate limits, bounds validation and basic moderation
- [ ] Server hosting and persistent world version IDs; GitHub Pages stays the client only

## 0.4 — Community World Builder
- [ ] Georeferenced building IDs linked to OSM features
- [ ] User-created models on a dedicated upload service, with clear rights and provenance
- [ ] Preview, collision checks, asset budgets, moderation and approval
- [ ] Versioned world releases with rollback; contributions don't change the live world until approved

## Long-term
Original game mechanics, missions and traffic simulation; a reusable city-generation pipeline; optional Unreal Engine client. Keep raw source data, derived datasets, original game assets and source code separately licensed.
