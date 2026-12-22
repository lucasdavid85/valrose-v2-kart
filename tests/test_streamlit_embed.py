"""Verify the standalone iframe contains a complete, resolvable module graph."""
import base64
import json
from pathlib import Path
import re
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from streamlit_embed import game_html


class EmbeddedGameTests(unittest.TestCase):
    def test_module_graph_is_self_contained(self):
        html = game_html()
        imports = json.loads(re.search(r'<script type="importmap">(.*?)</script>', html).group(1))["imports"]
        entry = re.search(r'<script type="module" src="([^"]+)"', html).group(1)
        self.assertLess(html.index('type="importmap"'), html.index('type="module"'))
        self.assertEqual(len(imports), 7)
        for url in [entry, *imports.values()]:
            self.assertTrue(url.startswith('data:text/javascript;base64,'))
            source = base64.b64decode(url.split(',', 1)[1]).decode()
            for dependency in re.findall(r"from\s+['\"]([^'\"]+)['\"]", source):
                self.assertIn(dependency, imports)
        self.assertNotIn('href="style.css"', html)
        self.assertNotIn('src="src/game.js"', html)
        self.assertIn('id="camera-button"', html)
        self.assertLess(len(html), 1_250_000)


if __name__ == '__main__':
    unittest.main()
