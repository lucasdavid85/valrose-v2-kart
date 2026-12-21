"""Package the existing game for an iframe without a separate asset server."""

from base64 import b64encode
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def javascript_url(source: str) -> str:
    """Use a module data URL to preserve the original JavaScript module scope."""
    return "data:text/javascript;base64," + b64encode(source.encode("utf-8")).decode("ascii")


def game_html() -> str:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    race = (ROOT / "src/race.js").read_text(encoding="utf-8")
    game = (ROOT / "src/game.js").read_text(encoding="utf-8")
    # Relative imports cannot resolve inside a srcdoc iframe. Embed both modules.
    game = game.replace("'./race.js'", repr(javascript_url(race)))
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>{css}</style>")
    html = html.replace('src="src/game.js"', f'src="{javascript_url(game)}"')
    return html
