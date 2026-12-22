"""Grades the Blender renders to match the daylight sea footage that opens the homepage.

Originals are only read. Graded copies are written to assets/dd/graded/ under the same relative names,
and the site loads those. No geometry, framing or resolution changes.

  water   royal cobalt is turned toward the footage's azure, with deeper troughs and brighter crests
  silver  the blue cast on metal, haze and studio backdrops is neutralised
  glints  thin star-shaped flare rays are removed; the round highlights stay

    python3 scripts/grade-renders.py                # stills and orbit frames (numpy, scipy, Pillow)
    python3 scripts/grade-renders.py --video        # also the reveal clip (needs: pip install imageio-ffmpeg)
"""
import sys
from functools import partial
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

DD = Path(__file__).resolve().parent.parent / 'assets' / 'dd'
OUT = DD / 'graded'

OCEAN = [
    'orbit/*.webp',
    'img/s2_reveal_portrait_*.webp',
    'img/s4_split_*.webp',
    'capabilities/formation_pano_*.webp',
]
STUDIO = ['capabilities/studio_*.webp']
VIDEO = 'video/dd_vessel_reveal_1280x720.mp4'
POSTER = 'video/dd_vessel_reveal_1280x720_poster.webp'


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def to_hsv(rgb):
    v = rgb.max(-1)
    c = v - rgb.min(-1)
    safe = np.where(c == 0, 1, c)
    r, g, b = np.moveaxis(rgb, -1, 0)
    h = np.where(v == r, (g - b) / safe % 6, np.where(v == g, (b - r) / safe + 2, (r - g) / safe + 4)) * 60
    return h, c / np.where(v == 0, 1, v), v


def to_rgb(h, s, v):
    channel = lambda n: v - v * s * np.clip(np.minimum((n + h / 60) % 6, 4 - (n + h / 60) % 6), 0, 1)
    return np.stack([channel(5), channel(3), channel(1)], -1)


def remove_flares(rgb, water_from=None):
    """A grey opening erases bright features thinner than the window (flare rays), not the glint cores.
    water_from: fraction of the height below which there is only sea, so fainter ray tips can go too."""
    size = max(3, round(rgb.shape[1] / 256) | 1)
    v = rgb.max(-1)
    opened = ndimage.grey_opening(v, size=(size, size))
    spike = smoothstep(0.06, 0.2, v - opened) * smoothstep(0.62, 0.86, v)
    floor = np.stack([ndimage.grey_opening(rgb[..., i], size=(size, size)) for i in range(3)], -1)
    spike = ndimage.gaussian_filter(spike, 0.6)[..., None]
    out = rgb * (1 - spike) + floor * spike
    if water_from:
        # a round window keeps the glints round
        radius = size // 2 + 1
        y, x = np.ogrid[-radius:radius + 1, -radius:radius + 1]
        disk = x * x + y * y <= radius * radius + 1
        rounded = np.stack([ndimage.grey_opening(out[..., i], footprint=disk) for i in range(3)], -1)
        rounded = ndimage.gaussian_filter(rounded, (0.7, 0.7, 0))
        depth = np.linspace(0, 1, v.shape[0], dtype=np.float32)[:, None, None]
        mix = smoothstep(water_from, water_from + 0.08, depth)
        out = out * (1 - mix) + rounded * mix
    return out


def grade_ocean(rgb, water_from=None):
    h, s, v = to_hsv(remove_flares(rgb, water_from))
    blue = smoothstep(180, 195, h) * (1 - smoothstep(245, 265, h))
    h = h - 6 * blue * smoothstep(0.35, 0.62, s)
    # metal and horizon haze lose their blue; the water keeps, and slightly gains, its colour
    water = blue * smoothstep(0.4, 0.66, s)
    s = np.clip(s * (1 - 0.55 * (1 - smoothstep(0.14, 0.34, s))) * (1 + 0.1 * water), 0, 1)
    v = v + 0.5 * (smoothstep(0, 1, v) - v)
    # footage water is deep and contrasted: weight the troughs, leave crests and glints bright
    v = np.clip(v, 0, 1) ** (1 + 0.34 * water)
    return to_rgb(h, s, v)


def grade_studio(rgb, exposure=0.9):
    h, s, v = to_hsv(rgb)
    s = s * (1 - 0.78 * (1 - smoothstep(0.24, 0.5, s)))
    # clarity gives the aluminium its graphite shadows without moving the flat backdrop
    detail = v - ndimage.gaussian_filter(v, rgb.shape[1] / 90)
    # ignore differences of a level or two, or the smooth backdrop would band
    v = v + 1.3 * detail * smoothstep(0.006, 0.035, np.abs(detail))
    v = np.clip(v, 0, 1) ** exposure
    v = v - 0.16 * np.sin(np.pi * np.clip((v - 0.24) / 0.64, 0, 1))
    return to_rgb(h, s, np.clip(v, 0, 1))


def clear_sky(rgb, horizon=0.3):
    """The formation render's overcast-white sky, given the clear blue of the footage, deepest at the top."""
    _, s, v = to_hsv(rgb)
    depth = np.linspace(0, 1, rgb.shape[0], dtype=np.float32)[:, None]
    sky = (1 - smoothstep(0.16, 0.3, s)) * smoothstep(0.66, 0.82, v) * (1 - smoothstep(horizon - 0.03, horizon, depth))
    weight = sky * (1 - 0.7 * smoothstep(0, horizon, depth))
    tint = np.array([0.60, 0.74, 0.97], np.float32)
    return rgb * (1 - weight[..., None] * (1 - tint))


def graded(frame, grade):
    out = grade(frame.astype(np.float32) / 255)
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


def still(source, grade):
    target = OUT / source.relative_to(DD)
    target.parent.mkdir(parents=True, exist_ok=True)
    frame = np.asarray(Image.open(source).convert('RGB'))
    orbit = source.parent.name == 'orbit'
    if source.name.startswith('s2_reveal_portrait'):
        grade = partial(grade, water_from=0.6)
    if source.name.startswith('formation_pano'):
        grade = lambda rgb, water=grade: clear_sky(water(rgb))
    if source.name.startswith('studio_pano'):
        grade = partial(grade, exposure=0.68)  # its grey cyclorama needs more daylight
    Image.fromarray(graded(frame, grade)).save(target, quality=82 if orbit else 88, method=6)


def video():
    import imageio_ffmpeg

    reader = imageio_ffmpeg.read_frames(str(DD / VIDEO))
    meta = next(reader)
    target = OUT / VIDEO
    target.parent.mkdir(parents=True, exist_ok=True)
    writer = imageio_ffmpeg.write_frames(
        str(target), meta['size'], fps=meta['fps'], codec='libx264', macro_block_size=1,
        output_params=['-crf', '22', '-preset', 'slow', '-movflags', '+faststart'], quality=None,
    )
    writer.send(None)
    width, height = meta['size']
    for raw in reader:
        writer.send(graded(np.frombuffer(raw, np.uint8).reshape(height, width, 3), grade_ocean).tobytes())
    writer.close()


if __name__ == '__main__':
    for patterns, grade in ((OCEAN, grade_ocean), (STUDIO, grade_studio)):
        for pattern in patterns:
            for source in sorted(DD.glob(pattern)):
                still(source, grade)
    still(DD / POSTER, grade_ocean)
    if '--video' in sys.argv:
        video()
    files = [f for f in OUT.rglob('*') if f.is_file()]
    print(f'{len(files)} files, {sum(f.stat().st_size for f in files) / 1048576:.1f} MB in {OUT}')
