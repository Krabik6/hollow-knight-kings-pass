"""Deterministic pixel-art spritesheet generator. Output: ../assets/sprites/*.png"""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "sprites")
PAL = {
    "mask": (232, 238, 242, 255), "mask_shade": (196, 207, 216, 255),
    "cloak": (28, 36, 49, 255), "cloak_dark": (20, 26, 36, 255),
    "eye": (10, 15, 24, 255), "orange": (232, 133, 58, 255),
    "rock": (26, 38, 56, 255), "rock_hi": (42, 53, 71, 255), "rock_lo": (13, 20, 32, 255),
    "spike": (143, 168, 191, 255), "geo": (227, 196, 88, 255),
    "shade": (16, 20, 30, 255), "shade_eye": (120, 160, 200, 255),
    "white": (242, 246, 248, 255),
}

def sheet(frames):
    w, h = frames[0].size
    s = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        s.paste(f, (i * w, 0))
    return s

def frame(w, h):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)

def knight_frame(pose, t):
    """pose: idle|run|jump|fall|hurt|death, t: 0..1 phase"""
    img, d = frame(24, 32)
    bob = round(t * 2) % 2 if pose in ("idle", "run") else 0
    y0 = 6 + bob
    if pose == "death":
        y0 = 6 + int(t * 10)  # sink down
    d.polygon([(12, y0 + 8), (5, 30), (19, 30)], fill=PAL["cloak"])
    d.polygon([(12, y0 + 8), (5, 30), (10, 30)], fill=PAL["cloak_dark"])
    if pose == "run":
        spread = 2 + round(t * 2) % 3
        d.polygon([(12, y0 + 10), (5 - spread, 30), (12, 30)], fill=PAL["cloak_dark"])
    head_c = PAL["mask_shade"] if pose == "hurt" else PAL["mask"]
    d.ellipse([4, y0, 20, y0 + 13], fill=head_c)
    d.polygon([(6, y0 + 3), (2, y0 - 5), (8, y0 + 1)], fill=head_c)
    d.polygon([(18, y0 + 3), (22, y0 - 5), (16, y0 + 1)], fill=head_c)
    if pose == "death":
        d.line([7, y0 + 7, 10, y0 + 7], fill=PAL["eye"])
        d.line([14, y0 + 7, 17, y0 + 7], fill=PAL["eye"])
    else:
        d.ellipse([7, y0 + 5, 10, y0 + 10], fill=PAL["eye"])
        d.ellipse([14, y0 + 5, 17, y0 + 10], fill=PAL["eye"])
    return img

def slash_frame(direction, t):
    img, d = frame(32, 32)
    wd = 3 if t == 0 else 2
    if direction == "side":
        d.arc([2, 2, 30, 30], -70, 70, fill=PAL["white"], width=wd)
    elif direction == "up":
        d.arc([2, 2, 30, 30], 160, 20, fill=PAL["white"], width=wd)
    else:
        d.arc([2, 2, 30, 30], -20, 200, fill=PAL["white"], width=wd)
    return img

def crawlid_frame(t):
    img, d = frame(24, 16)
    step = round(t * 2) % 2
    d.ellipse([2, 3, 22, 13], fill=PAL["cloak"])
    d.ellipse([14, 2, 23, 11], fill=PAL["mask_shade"])
    d.ellipse([17, 4, 20, 8], fill=PAL["orange"])
    for i in range(3):
        x = 4 + i * 5 + step
        d.line([x, 12, x - 1, 15], fill=PAL["cloak_dark"], width=1)
    return img

def vengefly_frame(t):
    img, d = frame(24, 24)
    flap = round(t * 2) % 2
    wy = 2 if flap else 6
    d.polygon([(6, 10), (1, wy), (10, 8)], fill=PAL["mask_shade"])
    d.polygon([(18, 10), (23, wy), (14, 8)], fill=PAL["mask_shade"])
    d.ellipse([6, 7, 18, 19], fill=PAL["cloak"])
    d.ellipse([9, 10, 15, 16], fill=PAL["orange"])
    d.ellipse([11, 12, 13, 14], fill=PAL["eye"])
    return img

def shade_frame(t):
    img, d = frame(24, 32)
    bob = round(t * 2) % 2
    y0 = 4 + bob
    d.polygon([(12, y0 + 6), (4, 30), (8, 26), (12, 31), (16, 26), (20, 30)],
              fill=PAL["shade"])
    d.ellipse([5, y0, 19, y0 + 12], fill=PAL["shade"])
    d.ellipse([8, y0 + 4, 11, y0 + 9], fill=PAL["shade_eye"])
    d.ellipse([13, y0 + 4, 16, y0 + 9], fill=PAL["shade_eye"])
    return img

def geo_frame(t):
    img, d = frame(8, 8)
    spin = round(t * 3) % 4
    w = [6, 4, 2, 4][spin]
    x0 = (8 - w) // 2
    d.polygon([(4, 0), (x0 + w, 4), (4, 7), (x0, 4)], fill=PAL["geo"])
    return img

def charm_frame():
    img, d = frame(16, 16)
    d.ellipse([2, 2, 14, 14], fill=PAL["orange"])
    d.ellipse([5, 5, 11, 11], fill=PAL["white"])
    d.ellipse([7, 7, 9, 9], fill=PAL["eye"])
    return img

def breakable_frame(cracked):
    img, d = frame(32, 48)
    d.rectangle([2, 0, 30, 47], fill=PAL["rock_hi"])
    d.rectangle([4, 2, 28, 45], fill=PAL["rock"])
    if cracked:
        d.line([16, 4, 10, 20], fill=PAL["rock_lo"], width=2)
        d.line([10, 20, 20, 30], fill=PAL["rock_lo"], width=2)
        d.line([20, 30, 12, 44], fill=PAL["rock_lo"], width=2)
        d.line([8, 10, 16, 24], fill=PAL["rock_lo"], width=1)
    return img

# HK-style silhouette terrain: near-black fill, lit rim only on air-facing edges
SIL = (11, 15, 23, 255)
SIL_DARK = (7, 10, 16, 255)
RIM_LIT = (66, 82, 106, 255)   # top edges catch the light
RIM_MID = (36, 46, 64, 255)
RIM_DIM = (24, 32, 46, 255)

def tile(mask=None, kind="terrain"):
    img, d = frame(16, 16)
    if kind == "terrain":
        d.rectangle([0, 0, 15, 15], fill=SIL)
        d.point([(4, 6), (11, 12), (13, 4), (2, 13)], fill=SIL_DARK)  # faint grain
        if not mask & 1:  # air above: bright rim + soft falloff
            d.rectangle([0, 0, 15, 0], fill=RIM_LIT)
            d.rectangle([0, 1, 15, 1], fill=RIM_MID)
        if not mask & 2: d.rectangle([15, 0, 15, 15], fill=RIM_MID)
        if not mask & 4: d.rectangle([0, 15, 15, 15], fill=RIM_DIM)
        if not mask & 8: d.rectangle([0, 0, 0, 15], fill=RIM_MID)
    elif kind == "spike":
        for i in range(4):
            d.polygon([(i * 4, 15), (i * 4 + 2, 6), (i * 4 + 4, 15)], fill=PAL["spike"])
    elif kind == "deco":
        pass  # unused slots stay empty
    return img

def collapse_tile():
    img, d = frame(16, 16)
    d.rectangle([0, 0, 15, 15], fill=SIL)
    d.rectangle([0, 0, 15, 0], fill=RIM_LIT)
    d.rectangle([0, 1, 15, 1], fill=RIM_MID)
    crack = (34, 44, 62, 255)
    d.line([4, 2, 7, 8], fill=crack, width=1)
    d.line([7, 8, 5, 14], fill=crack, width=1)
    d.line([11, 3, 9, 9], fill=crack, width=1)
    d.line([9, 9, 12, 15], fill=crack, width=1)
    return img

def stalactite_pieces():
    """Three broken sections of the stalactite: cap, middle chunk, tip."""
    frames = []
    img, d = frame(16, 8)   # cap: wide slab with ragged bottom
    d.polygon([(1, 0), (14, 0), (13, 4), (10, 7), (6, 5), (3, 7)], fill=PAL["rock_hi"])
    d.polygon([(3, 0), (7, 0), (7, 5), (4, 4)], fill=PAL["rock"])
    frames.append(img)
    img, d = frame(16, 8)   # middle: angular chunk
    d.polygon([(4, 0), (12, 1), (13, 6), (8, 7), (3, 5)], fill=PAL["rock_hi"])
    d.polygon([(5, 1), (8, 1), (8, 6), (5, 4)], fill=PAL["rock"])
    d.line([12, 2, 12, 5], fill=PAL["rock_lo"])
    frames.append(img)
    img, d = frame(16, 8)   # tip: sharp point
    d.polygon([(6, 0), (10, 0), (8, 7)], fill=PAL["rock_hi"])
    d.polygon([(7, 0), (8, 0), (8, 5)], fill=PAL["rock"])
    frames.append(img)
    return frames

def shard_frames():
    """Small angular rock shards."""
    specs = [
        [(1, 1), (6, 0), (7, 5), (3, 6)],
        [(0, 3), (5, 0), (7, 6)],
        [(2, 0), (7, 2), (5, 7), (0, 5)],
        [(3, 0), (7, 4), (1, 6)],
    ]
    frames = []
    for i, poly in enumerate(specs):
        img, d = frame(8, 8)
        d.polygon(poly, fill=PAL["rock_hi"] if i % 2 else PAL["mask_shade"])
        x0, y0 = poly[0]
        d.line([x0, y0, poly[1][0], poly[1][1]], fill=PAL["rock_lo"])
        frames.append(img)
    return frames

WOOD = (122, 88, 52, 255)
WOOD_D = (88, 60, 34, 255)
WOOD_H = (150, 114, 72, 255)

def wall_stone_segment():
    """32x16 vertically tileable masonry segment."""
    img, d = frame(32, 16)
    d.rectangle([0, 0, 31, 15], fill=PAL["rock"])
    for row, (y0, y1) in enumerate([(0, 7), (8, 15)]):
        off = 0 if row % 2 == 0 else 8
        for x0 in range(-8 + off, 40, 16):
            d.rectangle([x0, y0, x0 + 15, y1], outline=PAL["rock_lo"])
            d.line([x0 + 1, y0 + 1, x0 + 14, y0 + 1], fill=PAL["rock_hi"])
    d.point([(5, 4), (20, 11), (27, 3), (12, 13)], fill=PAL["rock_hi"])
    return img

def wall_plank_segment():
    """32x16 vertically tileable wooden boards segment."""
    img, d = frame(32, 16)
    for i in range(4):
        x0 = i * 8
        d.rectangle([x0, 0, x0 + 7, 15], fill=WOOD)
        d.line([x0, 0, x0, 15], fill=WOOD_D)
        d.line([x0 + 7, 0, x0 + 7, 15], fill=WOOD_D)
        d.line([x0 + 3, 1, x0 + 3, 14], fill=WOOD_D if i % 2 else WOOD_H)
        d.point([(x0 + 5, 3 + i * 3), (x0 + 2, 10 - i * 2)], fill=WOOD_D)
    return img

def crack_frames():
    """32x32 crack decals: small starter crack, then a branched break-up."""
    dark = (8, 12, 18, 235)
    f0, d = frame(32, 32)
    d.line([16, 10, 14, 15], fill=dark, width=1)
    d.line([14, 15, 17, 20], fill=dark, width=1)
    f1, d = frame(32, 32)
    d.line([16, 4, 13, 12], fill=dark, width=2)
    d.line([13, 12, 18, 19], fill=dark, width=2)
    d.line([18, 19, 14, 28], fill=dark, width=2)
    d.line([13, 12, 7, 16], fill=dark, width=1)
    d.line([18, 19, 24, 22], fill=dark, width=1)
    d.line([16, 4, 20, 9], fill=dark, width=1)
    return [f0, f1]

def wall_pieces():
    """16x8 masonry chunks for the break-up burst."""
    frames = []
    img, d = frame(16, 8)
    d.polygon([(1, 1), (13, 0), (14, 6), (8, 7), (2, 6)], fill=PAL["rock"])
    d.line([2, 2, 12, 1], fill=PAL["rock_hi"])
    d.line([13, 1, 14, 5], fill=PAL["rock_lo"])
    frames.append(img)
    img, d = frame(16, 8)
    d.polygon([(2, 0), (10, 1), (12, 7), (4, 6), (0, 4)], fill=PAL["rock"])
    d.line([3, 1, 9, 2], fill=PAL["rock_hi"])
    frames.append(img)
    img, d = frame(16, 8)
    d.polygon([(5, 0), (14, 2), (11, 7), (3, 5)], fill=PAL["rock_hi"])
    d.line([6, 1, 12, 3], fill=PAL["rock_lo"])
    frames.append(img)
    return frames

def plank_pieces():
    """16x8 wood splinters."""
    frames = []
    img, d = frame(16, 8)
    d.polygon([(0, 3), (14, 1), (15, 4), (2, 6)], fill=WOOD)
    d.line([1, 4, 13, 2], fill=WOOD_H)
    frames.append(img)
    img, d = frame(16, 8)
    d.polygon([(1, 5), (12, 0), (14, 2), (4, 7)], fill=WOOD_D)
    frames.append(img)
    img, d = frame(16, 8)
    d.polygon([(0, 1), (9, 3), (15, 6), (5, 5)], fill=WOOD)
    d.line([2, 2, 8, 3], fill=WOOD_D)
    frames.append(img)
    return frames

def beam_sprite():
    """Wooden strut leaning from the wall's top-left corner down to the floor."""
    img, d = frame(56, 64)
    wood = (122, 88, 52, 255)
    wood_hi = (156, 118, 74, 255)
    wood_lo = (84, 60, 36, 255)
    d.line([4, 4, 51, 59], fill=wood, width=9)
    d.line([1, 6, 48, 61], fill=wood_lo, width=2)   # shadowed under-edge
    d.line([7, 2, 54, 57], fill=wood_hi, width=2)   # lit top edge
    for t in (0.25, 0.5, 0.75):                     # wood grain across
        gx, gy = 4 + t * 47, 4 + t * 55
        d.line([gx - 3, gy + 3, gx + 3, gy - 3], fill=wood_lo, width=1)
    d.rectangle([0, 0, 9, 9], fill=wood_lo)         # wall foot
    d.rectangle([46, 54, 55, 63], fill=wood_lo)     # floor foot
    return img

def wall_gate_tile():
    """Tileable big-block masonry for the huge end gate (48px wide)."""
    img, d = frame(48, 32)
    d.rectangle([0, 0, 47, 31], fill=PAL["rock"])
    # two courses of chunky blocks, running bond
    for row, xs in ((0, (0, 24)), (1, (-12, 12, 36))):
        y0 = row * 16
        for x0 in xs:
            d.rectangle([x0 + 1, y0 + 1, x0 + 22, y0 + 14], fill=PAL["rock_hi"])
            d.rectangle([x0 + 3, y0 + 3, x0 + 20, y0 + 12], fill=PAL["rock"])
    return img

def gate_crack_frames():
    """Four damage stages for the end gate: hairline -> web -> crumbling."""
    frames = []
    for stage in range(4):
        img, d = frame(48, 112)
        if stage >= 0:
            d.line([24, 10, 20, 40], fill=PAL["rock_lo"], width=2)
            d.line([20, 40, 26, 66], fill=PAL["rock_lo"], width=2)
        if stage >= 1:
            d.line([26, 66, 18, 100], fill=PAL["rock_lo"], width=2)
            d.line([20, 40, 8, 52], fill=PAL["rock_lo"], width=2)
            d.line([24, 22, 38, 34], fill=PAL["rock_lo"], width=2)
        if stage >= 2:
            d.line([8, 52, 6, 84], fill=PAL["rock_lo"], width=2)
            d.line([38, 34, 42, 70], fill=PAL["rock_lo"], width=2)
            d.line([42, 70, 34, 96], fill=PAL["rock_lo"], width=2)
            d.line([24, 10, 14, 4], fill=PAL["rock_lo"], width=2)
        if stage >= 3:
            # chunks already falling out
            d.polygon([(18, 44), (26, 40), (28, 52), (16, 56)], fill=(6, 10, 18, 255))
            d.polygon([(30, 74), (40, 72), (38, 86), (28, 84)], fill=(6, 10, 18, 255))
            d.polygon([(10, 90), (18, 88), (16, 102), (8, 100)], fill=(6, 10, 18, 255))
        frames.append(img)
    return frames

def stalactite_sprite():
    img, d = frame(16, 24)
    d.polygon([(2, 0), (14, 0), (13, 6), (11, 12), (8, 23), (5, 12), (3, 6)],
              fill=PAL["rock_hi"])
    d.polygon([(4, 0), (8, 0), (8, 20), (6, 12), (4, 5)], fill=PAL["rock"])
    d.line([8, 14, 8, 22], fill=PAL["rock_lo"], width=1)
    return img

def geocache_bug():
    """Big dead bug lying on its back — a geo cache the player cracks open."""
    img, d = frame(32, 20)
    # upturned shell
    d.ellipse([3, 7, 29, 19], fill=PAL["cloak"])
    d.ellipse([7, 11, 27, 19], fill=PAL["cloak_dark"])
    # belly segment lines
    for i, sx in enumerate((10, 15, 20, 25)):
        d.line([sx, 9 + (i % 2), sx, 17], fill=PAL["rock_lo"], width=1)
    # head flopped over on the left, dead eye
    d.ellipse([0, 10, 8, 18], fill=PAL["mask_shade"])
    d.line([3, 13, 5, 15], fill=PAL["eye"], width=1)
    d.line([5, 13, 3, 15], fill=PAL["eye"], width=1)
    # stiff legs poking up in the air
    for i, lx in enumerate((12, 17, 22)):
        top = 2 + (i % 2) * 2
        d.line([lx, 8, lx - 1, top + 2], fill=PAL["cloak_dark"], width=1)
        d.line([lx - 1, top + 2, lx - 4, top], fill=PAL["cloak_dark"], width=1)
    # geo glint spilling out of a crack in the shell
    d.line([24, 8, 26, 12], fill=PAL["rock_lo"], width=1)
    d.point([(25, 11), (27, 13)], fill=PAL["geo"])
    return img

def bug_pieces():
    """Three chunks of the shattered bug: shell, head, leg."""
    frames = []
    img, d = frame(16, 8)   # shell chunk
    d.polygon([(1, 7), (3, 1), (9, 0), (14, 3), (13, 7)], fill=PAL["cloak"])
    d.polygon([(4, 7), (6, 3), (11, 3), (12, 7)], fill=PAL["cloak_dark"])
    frames.append(img)
    img, d = frame(16, 8)   # head piece with the dead eye
    d.ellipse([4, 1, 12, 7], fill=PAL["mask_shade"])
    d.line([7, 3, 9, 5], fill=PAL["eye"], width=1)
    d.line([9, 3, 7, 5], fill=PAL["eye"], width=1)
    frames.append(img)
    img, d = frame(16, 8)   # bent leg
    d.line([2, 6, 8, 2], fill=PAL["cloak_dark"], width=1)
    d.line([8, 2, 14, 5], fill=PAL["cloak_dark"], width=1)
    frames.append(img)
    return frames

def bg_cave():
    """Seamless distant-cave backdrop: lighter than terrain, soft rock shapes."""
    import random
    rng = random.Random(7)
    size = 160
    base = (20, 27, 40, 255)
    soft_hi = (25, 33, 48, 255)
    soft_lo = (15, 21, 32, 255)
    img = Image.new("RGBA", (size, size), base)
    d = ImageDraw.Draw(img)
    def blob(cx, cy, rx, ry, col):
        # draw wrapped so the texture tiles seamlessly
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                d.ellipse([cx + ox - rx, cy + oy - ry, cx + ox + rx, cy + oy + ry], fill=col)
    for _ in range(10):
        blob(rng.randrange(size), rng.randrange(size),
             rng.randrange(18, 45), rng.randrange(12, 30), soft_lo)
    for _ in range(8):
        blob(rng.randrange(size), rng.randrange(size),
             rng.randrange(10, 30), rng.randrange(8, 20), soft_hi)
    # faint vertical striations, wrapped
    for _ in range(14):
        x = rng.randrange(size); h = rng.randrange(20, 60); y = rng.randrange(size)
        for oy in (-size, 0, size):
            d.line([x, y + oy, x, y + oy + h], fill=soft_lo, width=1)
    return img

def prop_frames():
    """Six 24x32 background props: fern, mushrooms, vine, root, rubble, carved block.
    Floor props sit on the frame bottom, ceiling props hang from the frame top."""
    stem = (74, 92, 122, 255)
    leaf = (60, 78, 108, 255)
    glow = (120, 136, 168, 255)
    stone = (36, 47, 66, 255)
    stone_hi = (52, 66, 90, 255)
    frames = []
    img, d = frame(24, 32)   # 0 fern (floor)
    for dx, tip in ((-6, 14), (-2, 8), (2, 9), (6, 15)):
        d.line([12, 31, 12 + dx, tip], fill=stem, width=1)
        d.line([12 + dx, tip, 12 + dx * 2 // 3, tip + 4], fill=leaf, width=1)
    frames.append(img)
    img, d = frame(24, 32)   # 1 mushrooms (floor)
    for cx, cy, r in ((7, 26, 4), (14, 24, 5), (19, 28, 3)):
        d.line([cx, 31, cx, cy], fill=stem, width=1)
        d.chord([cx - r, cy - 3, cx + r, cy + 4], 180, 360, fill=leaf)
        d.point([(cx - 1, cy - 1), (cx + 1, cy - 2)], fill=glow)
    frames.append(img)
    img, d = frame(24, 32)   # 2 vine (ceiling)
    d.arc([2, -18, 22, 22], 40, 140, fill=stem, width=1)
    for t, (lx, ly) in enumerate(((5, 14), (9, 19), (14, 20), (19, 15))):
        d.line([lx, ly, lx - 2, ly + 4 + t % 2], fill=leaf, width=1)
    frames.append(img)
    img, d = frame(24, 32)   # 3 root (ceiling)
    d.line([6, 0, 9, 12], fill=stem, width=2)
    d.line([9, 12, 7, 22], fill=stem, width=1)
    d.line([16, 0, 15, 9], fill=stem, width=2)
    d.line([15, 9, 18, 16], fill=stem, width=1)
    frames.append(img)
    img, d = frame(24, 32)   # 4 rubble (floor)
    d.polygon([(3, 31), (7, 25), (12, 28), (10, 31)], fill=stone)
    d.polygon([(11, 31), (15, 24), (21, 29), (19, 31)], fill=stone_hi)
    d.polygon([(14, 26), (16, 22), (19, 25)], fill=stone)
    frames.append(img)
    img, d = frame(24, 32)   # 5 carved block (floor)
    d.rectangle([5, 18, 19, 31], fill=stone)
    d.rectangle([5, 18, 19, 19], fill=stone_hi)
    d.line([9, 22, 9, 28], fill=stone_hi, width=1)
    d.line([13, 22, 15, 28], fill=stone_hi, width=1)
    frames.append(img)
    return frames

def exit_arch():
    """Glowing carved doorway marking the end of the level."""
    img, d = frame(40, 56)
    glow_deep = (255, 236, 180, 255)
    glow_mid = (255, 226, 150, 200)
    glow_soft = (255, 214, 120, 120)
    # warm light filling the doorway, brighter towards the middle
    d.polygon([(8, 55), (8, 14), (20, 4), (32, 14), (32, 55)], fill=glow_soft)
    d.polygon([(11, 55), (11, 16), (20, 8), (29, 16), (29, 55)], fill=glow_mid)
    d.polygon([(15, 55), (15, 18), (20, 13), (25, 18), (25, 55)], fill=glow_deep)
    # stone posts and arch ring
    for x0 in (4, 32):
        d.rectangle([x0, 12, x0 + 4, 55], fill=PAL["rock_hi"])
        d.rectangle([x0 + 1, 14, x0 + 3, 55], fill=PAL["rock"])
    d.arc([4, 2, 36, 26], 180, 360, fill=PAL["rock_hi"], width=5)
    d.arc([6, 4, 34, 24], 180, 360, fill=PAL["rock"], width=2)
    # keystone
    d.rectangle([17, 0, 23, 6], fill=PAL["rock_hi"])
    d.rectangle([18, 1, 22, 5], fill=PAL["rock"])
    return img

def mask_frame(full):
    img, d = frame(12, 12)
    c = PAL["mask"] if full else PAL["rock_lo"]
    d.ellipse([1, 2, 11, 11], fill=c)
    d.polygon([(3, 3), (1, 0), (5, 2)], fill=c)
    d.polygon([(9, 3), (11, 0), (7, 2)], fill=c)
    return img

def main():
    os.makedirs(OUT, exist_ok=True)
    knight = ([knight_frame("idle", i / 4) for i in range(4)] +
              [knight_frame("run", i / 6) for i in range(6)] +
              [knight_frame("jump", 0), knight_frame("fall", 0)] +
              [knight_frame("hurt", i / 2) for i in range(2)] +
              [knight_frame("death", i / 4) for i in range(4)])
    sheet(knight).save(f"{OUT}/knight.png")
    sheet([slash_frame(d, t) for d in ("side", "up", "down") for t in (0, 1)]).save(f"{OUT}/slash.png")
    sheet([crawlid_frame(i / 4) for i in range(4)]).save(f"{OUT}/crawlid.png")
    sheet([vengefly_frame(i / 4) for i in range(4)]).save(f"{OUT}/vengefly.png")
    sheet([shade_frame(i / 4) for i in range(4)]).save(f"{OUT}/shade.png")
    sheet([geo_frame(i / 4) for i in range(4)]).save(f"{OUT}/geo.png")
    charm_frame().save(f"{OUT}/charm.png")
    sheet([breakable_frame(False), breakable_frame(True)]).save(f"{OUT}/breakable.png")
    tiles = [tile(m, "terrain") for m in range(16)] + [tile(kind="spike")] + \
            [tile(kind="deco") for _ in range(3)]
    sheet(tiles).save(f"{OUT}/cave-tiles.png")
    sheet([mask_frame(True), mask_frame(False)]).save(f"{OUT}/masks.png")
    collapse_tile().save(f"{OUT}/collapse.png")
    stalactite_sprite().save(f"{OUT}/stalactite.png")
    sheet(stalactite_pieces()).save(f"{OUT}/stalactite-pieces.png")
    sheet(shard_frames()).save(f"{OUT}/shards.png")
    beam_sprite().save(f"{OUT}/beam.png")
    wall_stone_segment().save(f"{OUT}/wall-stone.png")
    wall_plank_segment().save(f"{OUT}/wall-plank.png")
    sheet(crack_frames()).save(f"{OUT}/cracks.png")
    sheet(wall_pieces()).save(f"{OUT}/wall-pieces.png")
    sheet(plank_pieces()).save(f"{OUT}/plank-pieces.png")
    geocache_bug().save(f"{OUT}/geocache-bug.png")
    sheet(bug_pieces()).save(f"{OUT}/bug-pieces.png")
    wall_gate_tile().save(f"{OUT}/wall-gate.png")
    sheet(gate_crack_frames()).save(f"{OUT}/gate-cracks.png")
    exit_arch().save(f"{OUT}/exit-arch.png")
    bg_cave().save(f"{OUT}/bg-cave.png")
    sheet(prop_frames()).save(f"{OUT}/props.png")
    print("sprites written to", OUT)

if __name__ == "__main__":
    main()
