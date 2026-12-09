"""產生 F 第 3 章之三個端對端情境流程圖。"""

import json
from pathlib import Path
import subprocess
import sys
from xml.sax.saxutils import escape


WIDTH = 760
FONT_SIZE = 19
LINE_HEIGHT = 27
FONT = '標楷體, DFKai-SB, Kaiti TC, serif'


def render(scene, output):
    lines = scene['scriptLines']
    height = len(lines) * LINE_HEIGHT
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{height}" '
        f'viewBox="0 0 {WIDTH} {height}" role="img" font-family="{FONT}">',
        f'<title>{escape(scene["title"])}</title>',
    ]
    for index, line in enumerate(lines):
        y = FONT_SIZE + index * LINE_HEIGHT
        parts.append(f'<text x="0" y="{y}" font-size="{FONT_SIZE}">{escape(line)}</text>')
    parts.append('</svg>')
    target = output / Path(scene['figure']).with_suffix('.svg').name
    target.write_text('\n'.join(parts) + '\n', encoding='utf-8')


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    source = Path(__file__).with_name('e2e-scenarios.js')
    scenes = json.loads(subprocess.check_output([
        'node', '-e', 'process.stdout.write(JSON.stringify(require(process.argv[1])))', str(source),
    ]))
    for scene in scenes:
        render(scene, output)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
