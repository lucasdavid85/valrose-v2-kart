# Valrose Kart 🏁

A self-contained **3D campus kart racer with a chase camera** for desktop and phone browsers. Race three AI opponents along a **1.13 km loop of mapped paths inside Valrose campus**, complete three laps, and compete for a podium and the fastest local time.

## 3D racing

Drive modeled karts along real mapped campus paths, past the Grand Château gardens, chemistry and mathematics buildings, and the Petit Château. Buildings use their mapped footprints, with wall-aligned window bays and full roof outlines. A Tracé-inspired pale map palette emphasizes the park boundary and paths, and both views share the same decorative tree layout. See the [route map, elevation provenance and geographic sources](docs/campus-map.md). The default chase camera follows your kart; the **Camera** button cycles through a closer, north-up 3D map following the kart and a full-park overview. A north-up minimap shows all four racers, the player’s heading, château footprints, the start line and a 50 m scale. Desktop and touch controls, three-lap races, and local leaderboards work as before.

The 3D view uses WebGL. If it cannot start, the game displays a notice and uses the original 2D view. If the graphics context is interrupted during a race, the game pauses and offers the 2D view; reload to restore 3D. Trees and architecture remain stylized. The 3D terrain uses bundled IGN RGE ALTI elevations sampled on a roughly 10 m grid; the road, karts, barriers, buildings, trees and camera follow the relief. The circuit ranges from approximately 37 m to 69 m above sea level, with no vertical exaggeration. The player cannot drive through mapped buildings or outside the campus boundary. The road is widened to 8.8 m where space permits, with gradual tapers down to 4.4 m beside buildings. Low red-and-white barriers guide the kart back along the road without bouncing. These widths and barriers are gameplay adaptations, not real park infrastructure.

## Streamlit website and cloud deployment

The project includes a Streamlit entry point: **`streamlit_app.py`**. It embeds the same game and assets; you do not need to run the separate port-8000 server.

To run Streamlit on your computer or server:

```bash
python3 -m pip install -r requirements.txt
python3 -m streamlit run streamlit_app.py
```

This starts Streamlit on port **8501**. Running it on an SSH machine still requires port forwarding. **Deploying to Community Cloud gives you an HTTPS website that does not require SSH access.**

### Publish to Streamlit Community Cloud

1. Put this project in your GitHub repository. Include `streamlit_app.py`, `streamlit_embed.py`, `requirements.txt`, `.streamlit/config.toml`, `index.html`, `style.css`, and the `src/` directory.
2. Sign in at [Streamlit Community Cloud](https://share.streamlit.io/) and connect GitHub.
3. Click **Create app**, select your repository and branch, and set the main file to **`streamlit_app.py`**.
4. Under advanced settings, choose **Python 3.12** (the locally tested version), then deploy.
5. Open and share the resulting **`https://<your-app-name>.streamlit.app`** URL. Later pushes to the selected branch update the app.

See the [official deployment instructions](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/deploy).

Hosting does not add multiplayer or shared scores: each browser still keeps its own leaderboard. Streamlit embeds the game in an iframe; browsers that block its storage can still race and export session results.

## Run locally

Requires Python 3; no packages, API keys, build step, or network assets are needed.

```bash
python3 -m http.server 8000 --bind 0.0.0.0
```

Open **http://localhost:8000**. If Node.js is installed, `npm start` runs the same command.

To play on a phone, connect it to the same Wi-Fi and open `http://YOUR_COMPUTER_LAN_IP:8000`. Your firewall must allow port 8000. If the project runs on a remote server, use your IDE's port forwarding or deploy to a static web host instead.

## Open from an SSH connection

If the project runs on a remote machine, your computer's `localhost` does not point to that machine. Start `npm start` in the remote project terminal and forward its port.

**VS Code Remote SSH:** open the **Ports** panel (search for **Ports: Focus on Ports View** in the Command Palette), click **Forward a Port**, and enter `8000`. Open the **Forwarded Address** shown in that panel; the local port may differ if 8000 is already occupied.

**Any SSH client:** in a terminal on your own computer, run:

```bash
ssh -N -L 8080:127.0.0.1:8000 YOUR_SSH_HOST
```

Replace `YOUR_SSH_HOST` with the same `user@hostname` or SSH config alias you normally connect to. Keep that terminal open, then visit **http://localhost:8080** on your own computer. If needed, use another free local port in place of `8080`. This tunnel does not require opening the remote machine's port 8000 to the internet.

## Play

- **WASD / arrow keys:** accelerate, brake/reverse, and steer.
- **Camera button:** cycle through chase, 3D map and full-park views.
- **Space:** brake.
- **R:** recover to the last passed checkpoint with a two-second penalty.
- **Esc:** pause/resume. Switching tabs or leaving the window also pauses.
- **Phone:** hold GO and a steering button together; BRAKE slows and then reverses. Tap ↺ to recover (or double-tap the lap/time panel).

The loop now runs in reverse from the same start line: toward the Petit Château first, then the science quarter, returning through the Grand Château gardens. Hold W / ↑ (or GO) to accelerate and use A / D or ← / → to steer. Steering is fully manual: releasing it does not pull the kart back to the middle, so you can choose your own line across the road. Steering engages smoothly and the kart slows automatically before and through tight bends. Small corners are rounded within 60 cm of the mapped path centerlines, with building and park-boundary clearance checks. Campus cruise is the default, with slower opponents; all opponents also slow for corners.

Opponents are non-contact: they can pass through your kart without pushing you or reducing your speed.

Pick a driver name, kart color, and pace. Stay on the road: grass slows your kart and does not award race progress. Follow the direction arrows through three full laps. The player has the same maximum speed at each pace; difficulty changes the opponents' pace.

## Competition

The manual-steering terrain circuit has its own leaderboard; earlier forward-loop results remain stored separately. Times from the earlier fictional circuit remain stored separately and are not compared with this route.

Four karts race together: one human and three AI opponents. After the human finishes, the independent AI simulation is advanced to its finish to produce complete podium times. You can view the finishing order, race again, or return to the garage.

For a local competition, players take turns using distinct driver names in the same browser. The leaderboard keeps each driver's fastest time for each difficulty, and up to 500 recent race results are stored in browser `localStorage`. Export race history as CSV to share results. Clearing browser data removes saved scores; private browsing may not retain them. If storage is unavailable, export results before leaving the session.

This version has **no shared server, accounts, or online multiplayer**. Leaderboards are local to the browser and are intended for friendly competition, not tamper-proof rankings. The circuit follows OpenStreetMap path coordinates; building footprints are mapped, while road widths, vegetation, façades and race furniture are stylized. This is not a surveyed or complete digital replica of campus. It is an unofficial game, with no university affiliation implied.

## Project structure

```text
index.html          Accessible menus, race HUD, touch controls and dialogs
style.css           Responsive full-screen interface
src/game.js         Input, physics, AI, persistence, minimap and 2D fallback
src/view3d.js       3D campus, kart models and chase/overview cameras
src/vendor/         Bundled Three.js r160 module and MIT license
streamlit_embed.py  Self-contained HTML and JavaScript module packaging
src/race.js         Mapped circuit geometry and deterministic race rules
src/campus-data.js  ODbL geographic database with OSM source IDs
src/campus.js       Campus boundary, path and building geometry helpers
src/terrain.js      Terrain interpolation and building foundation helpers
src/elevation-data.js  Bundled IGN elevation grid (Licence Ouverte 2.0)
scripts/fetch-elevation.py  Reproducible IGN grid download
docs/campus-map.md  Route preview, provenance, licensing and accuracy limits
tests/race.test.js   Geometry, lap validation, ranking and timing tests
tests/view3d.test.js Camera framing and 3D scene/model checks
tests/campus.test.js Path alignment, footprint clearance and geographic checks
tests/test_streamlit_embed.py  Embedded module dependency checks
```

The game uses native ES modules, Three.js r160, WebGL, and a Canvas 2D minimap/fallback. Three.js is vendored under `src/vendor/` with its MIT license; no CDN requests are needed at runtime. Serve through HTTP rather than opening `index.html` directly. Streamlit embeds an import map containing all modules, so keep the complete `src/` directory, including `vendor/`, in the repository. The embedded 3D view requires a browser with import-map and WebGL support. Elevation data is bundled locally; there are no IGN API calls during play. Terrain changes the 3D shape and kart orientation, while acceleration remains arcade-style without gravity penalties on hills.

## Validate

With Node.js 18 or later:

```bash
npm test
npm run check
python3 -m unittest discover -s tests -p 'test_*.py'
```

Manual checks: verify 3D rendering and both camera modes on desktop and phone, then finish a three-lap race, test reverse driving and off-road recovery, pause/resume during countdown and racing, change difficulty, check the podium and saved leaderboard, export CSV, and try simultaneous steering/acceleration on a touchscreen.

## Deploy

Upload `index.html`, `style.css`, and the `src/` directory to any static host (for example GitHub Pages). There is no build output or server component. HTTPS is recommended for a public deployment. The GitHub repository is [lucasdavid85/valrose-v2-kart](https://github.com/lucasdavid85/valrose-v2-kart). Streamlit Community Cloud deployments tracking `main` update when changes are pushed.

## Possible next steps

Finer terrain sampling, detailed campus façades, sound effects, a shared competition API, and real-time multiplayer can be added separately. The current version is a complete local single-player game with AI racing and turn-taking competition.
