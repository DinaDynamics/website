"""Copies the selected, web-optimized Capabilities renders into assets/dd/capabilities/.

assets/Capabilities/ is the full local render collection (finals, EXR masters, Blender files, internal review).
It is git-ignored and never deployed. Only the explicit allowlist below is published: that folder's web/ and
finals/ exports, plus the one approved armed studio concept from internal_review.

    python3 scripts/prepare-capabilities-assets.py
    python3 scripts/grade-renders.py    # the pages load the graded copies
"""
from pathlib import Path
from shutil import copyfile

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'Capabilities'
OUT = ROOT / 'assets' / 'dd' / 'capabilities'
OUT.mkdir(parents=True, exist_ok=True)

CONFIGS = ['platform', 'uav', 'auv', 'multirole']

# (source path under assets/Capabilities/web/webp, published name)
COPY = []
for cfg in CONFIGS:
    for size in (1280, 2560):
        COPY.append((f'cfg_ocean_{cfg}_4k_{size}.webp', f'ocean_{cfg}_{size}.webp'))
    for size in (720, 1080):
        COPY.append((f'cfg_ocean_{cfg}_portrait_{size}.webp', f'ocean_{cfg}_portrait_{size}.webp'))
for size in (1920, 3840):
    COPY.append((f'hero_formation_pano_{size}.webp', f'formation_pano_{size}.webp'))
    COPY.append((f'hero_studio_pano_{size}.webp', f'studio_pano_{size}.webp'))

for source, name in COPY:
    copyfile(SRC / 'web' / 'webp' / source, OUT / name)

# Configurator frames. All five come from the 4K masters with identical settings, so a crossfade between
# them changes only the modules. The armed studio frame is the one approved file from internal_review.
Image.MAX_IMAGE_PIXELS = None
SHOWCASE = {cfg: SRC / 'finals' / 'stills_4k' / f'cfg_studio_{cfg}_4k.png' for cfg in CONFIGS}
SHOWCASE['armed'] = SRC / 'internal_review' / 'cfg_studio_multirole_armed_internal_4k.png'
for name, source in SHOWCASE.items():
    frame = Image.open(source).convert('RGB')
    for size in (1280, 2560):
        frame.resize((size, size * 9 // 16), Image.LANCZOS).save(OUT / f'studio_{name}_{size}.webp', quality=90, method=6)

print(f'{len(list(OUT.iterdir()))} files, {sum(f.stat().st_size for f in OUT.iterdir()) / 1048576:.1f} MB in {OUT}')
