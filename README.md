# Valrose Kart 🏁

A self-contained, top-down campus kart racer for desktop and phone browsers. Race three AI opponents around a **stylized Valrose-inspired circuit**, complete three laps, and compete for a podium and the fastest local time.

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
- **Space:** brake.
- **R:** recover to the last passed checkpoint with a two-second penalty.
- **Esc:** pause/resume. Switching tabs or leaving the window also pauses.
- **Phone:** hold GO and a steering button together; BRAKE slows and then reverses. Tap ↺ to recover (or double-tap the lap/time panel).

Pick a driver name, kart color, and pace. Stay on the road: grass slows your kart and does not award race progress. Follow the direction arrows through three full laps. The player has the same maximum speed at each pace; difficulty changes the opponents' pace.

## Competition

Four karts race together: one human and three AI opponents. After the human finishes, the independent AI simulation is advanced to its finish to produce complete podium times. You can view the finishing order, race again, or return to the garage.

For a local competition, players take turns using distinct driver names in the same browser. The leaderboard keeps each driver's fastest time for each difficulty, and up to 500 recent race results are stored in browser `localStorage`. Export race history as CSV to share results. Clearing browser data removes saved scores; private browsing may not retain them. If storage is unavailable, export results before leaving the session.

This version has **no shared server, accounts, or online multiplayer**. Leaderboards are local to the browser and are intended for friendly competition, not tamper-proof rankings. The map is an original artistic interpretation, not a geographically accurate campus map. It is an unofficial game, with no university affiliation implied.

## Project structure

```text
index.html          Accessible menus, race HUD, touch controls and dialogs
style.css           Responsive full-screen interface
src/game.js         Canvas scenery, rendering, input, physics, AI and persistence
src/race.js         Circuit geometry and deterministic race rules
tests/race.test.js   Geometry, lap validation, ranking and timing tests
```

The game uses native ES modules and Canvas 2D. Serve through HTTP rather than opening `index.html` directly. Recent Chrome, Edge, Firefox or Safari is recommended. Portrait phones use a following camera and minimap; desktop displays the entire circuit.

## Validate

With Node.js 18 or later:

```bash
npm test
npm run check
```

Manual checks: finish a three-lap race, test reverse driving and off-road recovery, pause/resume during countdown and racing, change difficulty, check the podium and saved leaderboard, export CSV, and try simultaneous steering/acceleration on a touchscreen.

## Deploy

Upload `index.html`, `style.css`, and the `src/` directory to any static host (for example GitHub Pages). There is no build output or server component. HTTPS is recommended for a public deployment. This project has not been published automatically.

## Possible next steps

An accurate campus map, sound effects, a shared competition API, and real-time multiplayer can be added separately. The current version is a complete local single-player game with AI racing and turn-taking competition.
