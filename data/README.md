# Geographic snapshot

- **Source:** OpenStreetMap contributors (© OpenStreetMap contributors)
- **License:** Open Database License 1.0: https://opendatacommons.org/licenses/odbl/1-0/
- **Attribution:** https://www.openstreetmap.org/copyright
- **Retrieved:** 2026-12-27
- **Bounds:** 63.106° N, 7.711° E to 63.120° N, 7.742° E
- **Source endpoint:** https://api.openstreetmap.org/api/0.6/map?bbox=7.711,63.106,7.742,63.120

The `kristiansund.json.gz` file is a gzip-compressed UTF-8 JSON extract derived from the public OSM map response. It contains selected way tags and coordinate sequences, rounded to six decimals, for 568 road ways, 2,492 closed building ways, 37 coastline ways and 9 water ways. This derived dataset remains under ODbL 1.0. The original OSM source and this derived extract may contain inaccuracies; only the map-data file is covered by this database license. No private user/location history or OSM contributor metadata is included.

Generate a new extract with `python3 scripts/import_osm.py input.osm data/kristiansund.json.gz`, using an authorized source snapshot in OSM XML format. Keep a record of the retrieval date and geographic bounds.
