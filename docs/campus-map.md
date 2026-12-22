# Valrose campus circuit

The source route is a **1,142.4 metre closed loop on mapped internal campus paths**. The playable circuit is approximately **1,128.6 metres** after rounding tight corners. It starts just inside the main entrance and now runs in reverse: past the Petit Château area, toward the Cimiez side beside mathematics, past the chemistry buildings, and back via the Grand Château gardens and western garden path. The preview below shows the source geography; gameplay direction is reversed from the original stored route. Public streets, stairs and the narrow passage beside the library are excluded from the racing loop.

![Campus circuit, north up](campus-route.png)

## Geographic source and license

The geographic database in `src/campus-data.js` is derived from **© OpenStreetMap contributors**, retrieved on 2026-12-21 via Overpass. It is distributed under the **Open Data Commons Open Database License (ODbL) 1.0**:

- Attribution and source: https://www.openstreetmap.org/copyright
- License: https://opendatacommons.org/licenses/odbl/1-0/
- Campus boundary: https://www.openstreetmap.org/way/257231875
- Campus map: https://www.openstreetmap.org/#map=18/43.7170/7.2675

The distributed database contains the campus polygon, internal paths, building footprints and heights, race vertices, original OSM route node IDs, and a source way ID for each route edge. The on-screen attribution links to the source license. The preview above is a produced map using that database. The ODbL applies to the geographic database; it does not assign a license to unrelated game code.

The [university's official 2024 campus plan](https://univ-cotedazur.fr/medias/fichier/plan-du-campus-2024-web-red_1716798399514-pdf) was consulted for landmark names and campus context. Its artwork is not included in the game. Geographic geometry comes from OpenStreetMap, not from tracing the university artwork.

## Projection and route selection

Coordinates use a local equirectangular projection centered on latitude 43.717 and longitude 7.2675. Longitude distances use `111320 * cos(latitude)` metres per degree; latitude uses `111320` metres per degree. The world uses five game units per metre, with north at the top. Projection origin and offsets are retained in the database.

The selected route connects original path nodes. `race.js` reverses the source route while retaining its start line. Local quadratic corner fillets trim at most 2.4 metres from each adjacent segment and stay within 0.6 metres of the source centerlines. Each candidate is checked against building footprints and the campus boundary; unsafe corners retain the original geometry. Tests compare generated track samples with the mapped path corridor and check building clearance, source IDs, loop length and intersections. The source database and preview retain the original, unrounded geometry.

## Gameplay adaptations and limits

- Route centerlines and building footprints are map-based, not surveyed or verified on site. OpenStreetMap may be incomplete or out of date.
- The racing strip is up to 8.8 metres wide, tapering to 4.4 metres where building or boundary clearance requires it. Widths and low red-and-white barriers are gameplay adaptations, not claims about actual park infrastructure. Barriers gently contain the player; opponents are non-contact. Narrower background paths and stairs are visible as scenery.
- Buildings are stylized extrusions of mapped footprints; mapped heights are used when present, otherwise an eight-metre fallback is used. Window bays follow each mapped wall, and roof outlines follow the complete footprint, including recesses. Windows, trees, race markings and the start gantry are decorative. The same deterministic tree layout is used in 2D and 3D; canopies are kept inside the campus and clear of buildings, paths and mapped water.
- Terrain uses a roughly 10 m IGN elevation grid, with piecewise-linear interpolation and no vertical exaggeration. Karts and cameras follow slopes; level building foundations bridge the terrain under each footprint. Small steps, retaining walls, detailed façades, gates and temporary closures are not recreated. Driving remains arcade-style: slopes do not apply gravity to acceleration. No real-world kart access is implied.
- Kart scale, acceleration and steering were adjusted for the narrower circuit. Building footprints and the campus boundary block the player.
- This route has a separate local leaderboard (`valrose-kart.valrose-free-terrain.v6`). Old circuit scores remain stored under their original key and are not compared with new times.

## Rendering reference

The warm ground, pale building volumes, wall-aligned window bays and muted green canopy palette take visual cues from [Tracé’s App Store screenshots](https://apps.apple.com/fr/app/trac%C3%A9-bus-tram-m%C3%A9tro/id6823936672). No Tracé assets, Mapbox tiles or IGN building data are bundled. The geographic dataset and heights are preserved. The minimap distinguishes the château footprints and road classes and includes north, player heading, the start line and a geographic scale. The footprint dataset is unchanged; terrain elevations are sourced separately from IGN as described below. The surrounding fictional mountains and generic château cone roofs have been removed.


## Elevation source and reproduction

Terrain comes from **© IGN — RGE ALTI®**, queried through the [Géoplateforme elevation API](https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/calcul-altimetrique/) on 2026-12-22 using resource `ign_rge_alti_wld`. The [IGN dataset](https://www.data.gouv.fr/datasets/rge-alti-r) is published under [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). This license applies to the elevation samples separately from the ODbL campus database.

`src/elevation-data.js` contains 2,352 altitude samples in metres, arranged in a north-up 42 × 56 grid over the existing world extent. Grid spacing is approximately 10 m, coarser than the source terrain model. The same inverse geographic projection as the campus database is used to request the samples. Full-grid elevations range from 31.74 m to 87.04 m; the playable centerline ranges from approximately 36.7 m to 69.1 m. These are interpolated terrain heights, not a new on-site survey. The retrieval date is not a survey date.

The rendered triangle mesh and all height queries use the same interpolation. One real metre is five game units horizontally and vertically. The minimum grid altitude is subtracted solely to set the scene origin. Level foundations and simplified kart orientation are visual adaptations; no detailed retaining walls, stairs or gravity simulation are inferred from the samples.

To refresh the grid, run `python3 scripts/fetch-elevation.py` with network access. The script validates every response and writes the module only after receiving all samples. It stays below the API's five requests per second limit. The game and Streamlit embed load the bundled data with no runtime elevation requests.
