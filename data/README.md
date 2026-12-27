# Geographic snapshot

- **Source:** OpenStreetMap contributors (© OpenStreetMap contributors)
- **License:** Open Database License 1.0: https://opendatacommons.org/licenses/odbl/1-0/
- **Attribution:** https://www.openstreetmap.org/copyright
- **Retrieved:** 2026-12-27
- **Bounds:** 63.106° N, 7.711° E to 63.120° N, 7.742° E
- **Source endpoint:** https://api.openstreetmap.org/api/0.6/map?bbox=7.711,63.106,7.742,63.120

The `kristiansund.json.gz` file is a gzip-compressed UTF-8 JSON extract derived from the public OSM map response. It contains selected way tags and coordinate sequences, rounded to six decimals, for 568 road ways, 2,492 closed building ways, 37 coastline ways and 9 water ways. This derived dataset remains under ODbL 1.0. The original OSM source and this derived extract may contain inaccuracies; only the map-data file is covered by this database license. No private user/location history or OSM contributor metadata is included.

Generate a new extract with `python3 scripts/import_osm.py input.osm data/kristiansund.json.gz`, using an authorized source snapshot in OSM XML format. Keep a record of the retrieval date and geographic bounds.

# Kartverket terrain snapshot

A separate dataset, `kristiansund-elevation.json.gz`, contains 53,361 ground-height samples on a 231 × 231 grid at approximately 10 m spacing, generated from the National Detailed Elevation Model (DTM) via Kartverket's WCS. The original model is derived from airborne laser scanning and has coverage down to 1 m resolution. The game grid is resampled, and negative near-sea-level values are set to 0 m. Use for game visualization only.

- **Attribution:** © Kartverket
- **Dataset:** Nasjonal høydemodell Digital terrengmodell 25832 WCS
- **Metadata:** https://kartkatalog.geonorge.no/Metadata/uuid/05821c51-2f5b-411f-9098-924d13dbea9a
- **Terms:** https://www.kartverket.no/api-og-data/vilkar-for-bruk (Kartverket open-data attribution terms)
- **Retrieved:** 2026-12-27
- **Extent:** 7.704057845693761° E, 63.10162445839448° N to 7.74994215430624° E, 63.12237554160552° N
- **Coverage:** nhm_dtm_topo_25832; EPSG:4326 output; GetCoverage 1.0.0; 231 × 231 GeoTIFF; bilinear resampling.
- **Source endpoint:** https://wcs.geonorge.no/skwms1/wcs.hoyde-dtm-nhm-25832

The height grid is intentionally stored independently of the ODbL OSM extract and original software. Generate it from a GeoTIFF using `python3 scripts/import_elevation.py input.tif data/kristiansund-elevation.json.gz --retrieved YYYY-MM-DD`.
