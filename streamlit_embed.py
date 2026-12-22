"""Package the game and its vendored 3D renderer without external asset requests."""

from base64 import b64encode
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def javascript_url(source: str) -> str:
    """Use a module data URL to preserve the original JavaScript module scope."""
    return "data:text/javascript;base64," + b64encode(source.encode("utf-8")).decode("ascii")


def game_html() -> str:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    modules = {
        "valrose-race": "src/race.js",
        "valrose-terrain": "src/terrain.js",
        "valrose-elevation-data": "src/elevation-data.js",
        "valrose-campus": "src/campus.js",
        "valrose-campus-data": "src/campus-data.js",
        "valrose-view3d": "src/view3d.js",
        "valrose-three": "src/vendor/three.module.min.js",
    }

    def bundled_source(path: str) -> str:
        source = (ROOT / path).read_text(encoding="utf-8")
        for original, name in (
            ("./race.js", "valrose-race"),
            ("./terrain.js", "valrose-terrain"),
            ("./elevation-data.js", "valrose-elevation-data"),
            ("./campus.js", "valrose-campus"),
            ("./campus-data.js", "valrose-campus-data"),
            ("./view3d.js", "valrose-view3d"),
            ("./vendor/three.module.min.js", "valrose-three"),
        ):
            source = source.replace(f"'{original}'", f"'{name}'")
        return source

    # Bare module names share one copy of each data URL, including Three.js.
    imports = {name: javascript_url(bundled_source(path)) for name, path in modules.items()}
    import_map = '<script type="importmap">' + json.dumps({"imports": imports}) + '</script>'
    game = javascript_url(bundled_source("src/game.js"))
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>{css}</style>")
    html = html.replace('<script type="module" src="src/game.js"></script>', import_map + f'<script type="module" src="{game}"></script>')
    return html
