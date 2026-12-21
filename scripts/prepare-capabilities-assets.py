"""Copies the selected, web-optimized Capabilities renders into assets/dd/capabilities/.

assets/Capabilities/ is the full local render collection (finals, EXR masters, Blender files, internal review).
It is git-ignored and never deployed. Only the explicit allowlist below is published, and only from
that folder's web/ exports, plus the approved armed concept (re-encoded here from internal_review).

    python3 scripts/prepare-capabilities-assets.py
"""
from pathlib import Path
from shutil import copyfile

from PIL import Image, ImageFilter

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
        COPY.append((f'cfg_studio_{cfg}_4k_{size}.webp', f'studio_{cfg}_{size}.webp'))
    for size in (720, 1080):
        COPY.append((f'cfg_ocean_{cfg}_portrait_{size}.webp', f'ocean_{cfg}_portrait_{size}.webp'))
for size in (1920, 3840):
    COPY.append((f'hero_formation_pano_{size}.webp', f'formation_pano_{size}.webp'))
    COPY.append((f'hero_studio_pano_{size}.webp', f'studio_pano_{size}.webp'))

for source, name in COPY:
    copyfile(SRC / 'web' / 'webp' / source, OUT / name)

# Approved armed concept (internal_review override, ocean view only). Re-encoded to web sizes.
Image.MAX_IMAGE_PIXELS = None
armed = Image.open(SRC / 'internal_review' / 'cfg_ocean_multirole_armed_internal_4k.png').convert('RGB')
for size in (1280, 2560):
    armed.resize((size, size * 9 // 16), Image.LANCZOS).save(OUT / f'ocean_armed_{size}.webp', quality=82, method=6)

# Sun-glint mask: the vessel silhouette from the multirole cutout, so website-side sparkle stays on the water.
cutout = Image.open(SRC / 'web' / 'webp' / 'cfg_cutout_multirole_4k_1280.webp').convert('RGBA')
alpha = cutout.split()[3].resize((960, 540), Image.LANCZOS)
alpha = alpha.point(lambda v: min(255, v * 3)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2))
mask = Image.new('RGBA', alpha.size, (255, 255, 255, 0))
mask.putalpha(alpha)
mask.save(OUT / 'vessel_mask.webp', lossless=True, method=6)

print(f'{len(list(OUT.iterdir()))} files, {sum(f.stat().st_size for f in OUT.iterdir()) / 1048576:.1f} MB in {OUT}')
