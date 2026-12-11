"""The scene of the pyramidal.be hero: the dark pattern in relief and the glowing symbol, as on the front of the
business cards ("la lueur", supports/sources/front.py, track `glow`).

The shapes are the exact ones of the brand: the same `scene.pattern` as the cards (brand/sources/elements.py for
the pattern, motion/sources/logo.json for the symbol). This script turns them into small textures that the page
lights in real time (src/scripts/glow.ts):

  src/assets/scene/trame.png   signed distance to the pattern tiles (R) and to the linked pairs (G), 4 px/mm
  src/assets/scene/symbol.png  signed distance to the large couple (R) and to the small couple (G), 16 px/mm
  src/assets/scene/halo.png    the halo of the symbol (its emission, blurred as on the card), 4 px/mm
  src/data/scene.json          the geometry the page needs: corner, domains, heights, lights, and the exact outline
                               of a tile and of a pair for the page's own drawings

Distances are in millimetres, clamped to +/- RANGE and stored on 8 bits: 0.5 + d / (2 RANGE).
The world is in millimetres, y pointing down (SVG), the pattern anchored at the bottom right corner (W, H).

  ../brand/sources/.venv/bin/python scripts/build_scene.py
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PYRAMIDAL = os.path.dirname(ROOT)
sys.path.insert(0, os.path.join(PYRAMIDAL, 'supports', 'sources'))
import scene as SC  # noqa: E402  (also puts brand/sources on the path)
import elements as EL  # noqa: E402
from geom import chain  # noqa: E402

T = 6.4                      # side of a tile (mm), as on the card
STEPS = 12                   # stair steps from the corner, as on the card: the far corner stays free for the text
W = H = 150.0                # the anchor corner
SYMBOL_A = (5, 5)            # the cell of the large tile of the symbol, as on the card
PAIRS = [((0, 0), (1, 1)), ((6, 0), (7, 1)), ((8, 2), (9, 1)), ((1, 3), (2, 4)), ((0, 6), (1, 7)), ((2, 8), (3, 7))]
HEIGHT = {'trame': 0.45, 'symbol': 0.6}
RANGE = 1.6                  # mm
PPMM = {'trame': 4, 'symbol': 16, 'halo': 4}
GREEN, GREEN_LIGHT = '#169A38', '#6ED957'

OUT_ASSETS = os.path.join(ROOT, 'src', 'assets', 'scene')
OUT_DATA = os.path.join(ROOT, 'src', 'data', 'scene.json')


def lin(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2


def domain(shapes, margin):
    b = np.array([g.bounds for g, _, _ in shapes])
    x0, y0 = b[:, 0].min() - margin, b[:, 1].min() - margin
    x1, y1 = b[:, 2].max() + margin, b[:, 3].max() + margin
    return [round(x0, 3), round(y0, 3), round(x1 - x0, 3), round(y1 - y0, 3)]


def fields(shapes, dom, ppmm, materials):
    """One signed distance field per material, on the grid of `dom`."""
    x0, y0, w, h = dom
    groups = [[s for s in shapes if s[1] == m] for m in materials]
    out = []
    for g in groups:
        sdf, keys = SC.distance_fields(g, x0, y0, w, h, ppmm, lambda m, ij: 0.0)
        assert len(keys) == 1
        out.append(sdf[:, :, 0])
    return out


def encode(*channels):
    ch = [np.clip(0.5 + c / (2 * RANGE), 0, 1) for c in channels]
    while len(ch) < 3:
        ch.append(np.zeros_like(ch[0]))
    return Image.fromarray((np.stack(ch, -1) * 255 + 0.5).astype(np.uint8))


def main():
    shapes = SC.pattern(W, H, T, STEPS, PAIRS, symbol_a=SYMBOL_A)
    trame = [s for s in shapes if s[1] in (0, 3)]
    symbol = [s for s in shapes if s[1] in (1, 2)]
    os.makedirs(OUT_ASSETS, exist_ok=True)

    # the pattern: tiles (0) and pairs (3)
    dom_t = domain(trame, 2.0)
    tiles, pairs = fields(trame, dom_t, PPMM['trame'], (0, 3))
    encode(tiles, pairs).save(os.path.join(OUT_ASSETS, 'trame.png'), optimize=True)

    # the symbol: large couple (1) and small couple (2), finer
    dom_s = domain(symbol, 2.0)
    large, small = fields(symbol, dom_s, PPMM['symbol'], (1, 2))
    encode(large, small).save(os.path.join(OUT_ASSETS, 'symbol.png'), optimize=True)

    # the halo: the emission pass of the card (albedo x emission, gamma encoded), blurred at three radii.
    # The card is 91 mm wide with the bleed; its radii were width / 400, / 120 and / 40.
    dom_h = domain(symbol, 9.0)
    lg, sm = fields(symbol, dom_h, PPMM['halo'] * 4, (1, 2))   # rasterised 4x finer, then reduced
    aa = 1.0 / (PPMM['halo'] * 4)
    cover = lambda d: np.clip(0.5 - d / aa, 0, 1)[..., None]
    em = cover(lg) * lin(GREEN) * 1.2 + cover(sm) * lin(GREEN_LIGHT) * 1.0
    em = np.clip(em, 0, 1) ** (1 / 2.2)
    img = Image.fromarray((em * 255 + 0.5).astype(np.uint8))
    px = PPMM['halo'] * 4
    acc = np.zeros(em.shape, dtype=np.float32)
    for mm, k in ((91 / 400, 0.5), (91 / 120, 0.35), (91 / 40, 0.25)):
        acc += k * np.asarray(img.filter(ImageFilter.GaussianBlur(mm * px))).astype(np.float32) / 255
    acc = np.clip(acc * 1.7, 0, 1)
    halo = Image.fromarray((acc * 255 + 0.5).astype(np.uint8))
    halo = halo.resize((halo.width // 4, halo.height // 4), Image.LANCZOS)
    halo.save(os.path.join(OUT_ASSETS, 'halo.png'), optimize=True)

    # the lights of the symbol, placed as on the card (front.py, points='symbol')
    points = []
    for g, m, _ in symbol:
        b = g.bounds
        s = (b[2] - b[0]) * 0.33
        f = 3.2
        if m == 1:
            points += [[b[0] + s * 0.75, b[1] + s * 0.75, 2.0, f], [b[2] - s * 0.75, b[3] - s * 0.75, 2.0, f]]
        else:
            points += [[b[0] + s * 0.75, b[3] - s * 0.75, 2.0, 0.7 * f], [b[2] - s * 0.75, b[1] + s * 0.75, 2.0, 0.7 * f]]
    sb = np.array([g.bounds for g, _, _ in symbol])
    bounds = [sb[:, 0].min(), sb[:, 1].min(), sb[:, 2].max(), sb[:, 3].max()]

    data = {
        'corner': [W, H],
        'tile': T,
        'pitch': T * 1.125,
        'range': RANGE,
        'heights': HEIGHT,
        'trame': {'dom': dom_t},
        'symbol': {'dom': dom_s, 'bounds': [round(v, 3) for v in bounds]},
        'halo': {'dom': dom_h},
        'points': [[round(v, 3) for v in p] for p in points],
        # exact outlines for the page itself: one tile (side 100) and one pair (box of 212.5)
        'tilePath': chain({'t': EL._tile(0, 0, 100)}, [], 't', smooth=EL.SMOOTH).d(),
        'pairPath': __import__('re').search(r'd="([^"]+)"', EL.pattern(212.5, 212.5, 100, 2, links=[[(0, 0), (1, 1)]],
                                                                        bleed=0, only_links=True)).group(1),
    }
    with open(OUT_DATA, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)
        f.write('\n')
    for n in ('trame', 'symbol', 'halo'):
        p = os.path.join(OUT_ASSETS, n + '.png')
        im = Image.open(p)
        print('%-7s %4d x %-4d %6.1f Ko' % (n, im.width, im.height, os.path.getsize(p) / 1024))


if __name__ == '__main__':
    main()
