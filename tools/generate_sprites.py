"""Deterministic pixel-art spritesheet generator. Output: ../assets/sprites/*.png"""
import math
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

def grid_sheet(rows):
    """Stack several equal-length frame rows into one tileset image."""
    w, h = rows[0][0].size
    cols = max(len(r) for r in rows)
    s = Image.new("RGBA", (w * cols, h * len(rows)), (0, 0, 0, 0))
    for ry, row in enumerate(rows):
        for cx, f in enumerate(row):
            s.paste(f, (cx * w, ry * h))
    return s

def frame(w, h):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)

def knight_frame(pose, t, blink=False):
    """The Knight, closer to the original: big pale mask with curved horns,
    large oval eyes, dark body under a ragged cloak with a dusty-blue mantle,
    little legs. Art faces right. pose: idle|run|jump|fall|hurt|death."""
    img, d = frame(24, 32)
    cloak_blue = (86, 104, 138, 255)
    cloak_blue_lo = (62, 78, 108, 255)
    y0 = 8
    sway = 0
    flare = 0
    legs = "stand"
    lean = 0            # forward tilt of the head (art faces right)
    trail = 0           # how far the cloak streams out behind
    if pose == "idle":
        y0 = 8 + round(math.sin(t * 2 * math.pi))
        sway = round(math.sin(t * 2 * math.pi + 1.2))
    elif pose == "run":
        y0 = 8 + round(abs(math.sin(t * 2 * math.pi)) * 1.6)
        flare = round(math.sin(t * 4 * math.pi) * 1.5)
        lean = 2
        trail = 3 + round(abs(math.sin(t * 2 * math.pi)) * 2)
        legs = "run"
    elif pose == "jump":
        y0 = 7
        flare = -2 + round(t * 2)
        legs = "tuck"
    elif pose == "fall":
        y0 = 9
        flare = 3 + round(t * 2)   # cloak opens like an umbrella
        legs = "dangle"
    elif pose == "attack":
        y0 = 8
        lean = -1 if t < 0.5 else 3   # recoil back, then lunge with the swing
        trail = 0 if t < 0.5 else 4
        flare = 1
    elif pose == "focus":
        y0 = 10                        # hunched over the gathering soul
        flare = 2
    elif pose == "death":
        y0 = 8 + int(t * 14)
        legs = "none"

    bot = 31
    # cloak: a slim bell with a waist — narrower than the head, hem gently
    # notched; when moving, the hem swings back and streams into a trail
    half = 5 + max(0, round(flare / 2))
    cx = 12 + sway - round(trail / 2)
    d.polygon([(12 + lean, y0 + 8),
               (12 + lean - 4, y0 + 13), (cx - half, bot - 1), (cx - half + 2, bot),
               (cx, bot - 1), (cx + half - 2, bot),
               (cx + half, bot - 1), (12 + lean + 4, y0 + 13)], fill=PAL["cloak"])
    if trail:   # streaming tail of the cloak behind the run/lunge
        d.polygon([(cx - half + 1, y0 + 16), (cx - half - trail, y0 + 19 + trail),
                   (cx - half - 1, bot - 3), (cx - half + 2, bot - 5)],
                  fill=PAL["cloak_dark"])
    # dusty-blue mantle: a narrow fold on the back edge, 1px proud at most
    d.polygon([(10 + lean, y0 + 12), (cx - half - 1, bot - 2), (cx - half + 2, bot - 1),
               (11 + lean, y0 + 14)], fill=cloak_blue)
    d.line([10 + lean, y0 + 14, cx - half + 1, bot - 3], fill=cloak_blue_lo)  # fold crease
    if pose == "fall":
        lift = 2 + round(t * 2)
        d.polygon([(cx - half, bot - 1), (cx - half - 1, bot - 1 - lift),
                   (cx - 2, bot - 2)], fill=cloak_blue_lo)
        d.polygon([(cx + half, bot - 1), (cx + half + 1, bot - 1 - lift),
                   (cx + 2, bot - 2)], fill=PAL["cloak_dark"])

    # legs: tiny sticks right under the hem, close together
    if legs == "stand":
        d.line([11, bot, 11, bot + 1], fill=PAL["cloak_dark"], width=1)
        d.line([13, bot, 13, bot + 1], fill=PAL["cloak_dark"], width=1)
    elif legs == "run":
        ph = round(math.sin(t * 4 * math.pi) * 2)
        d.line([11 - ph, bot, 10 - ph, bot + 1], fill=PAL["cloak_dark"], width=1)
        d.line([13 + ph, bot, 14 + ph, bot + 1], fill=PAL["cloak_dark"], width=1)
    elif legs == "dangle":
        d.line([11, bot - 1, 10, bot + 1], fill=PAL["cloak_dark"], width=1)
        d.line([13, bot - 1, 14, bot + 1], fill=PAL["cloak_dark"], width=1)

    # mask: tall pale oval, slightly squared at the jaw; leans in motion
    head_c = PAL["mask_shade"] if pose == "hurt" else PAL["mask"]
    hx = lean
    d.ellipse([4 + hx, y0, 20 + hx, y0 + 12], fill=head_c)
    d.rectangle([6 + hx, y0 + 9, 18 + hx, y0 + 11], fill=head_c)
    # horns: smooth prongs rising from the crown, bowing slightly outward,
    # thinning to the tip (traced from the reference sheet)
    d.polygon([(6 + hx, y0 + 2), (5 + hx, y0 - 2), (4 + hx, y0 - 6), (5 + hx, y0 - 9),
               (6 + hx, y0 - 8), (7 + hx, y0 - 3), (9 + hx, y0 + 1)], fill=head_c)
    d.polygon([(18 + hx, y0 + 2), (19 + hx, y0 - 2), (20 + hx, y0 - 6), (19 + hx, y0 - 9),
               (18 + hx, y0 - 8), (17 + hx, y0 - 3), (15 + hx, y0 + 1)], fill=head_c)

    # eyes: rounded ovals set mid-mask — kept clear of the jaw, or they read
    # as tear streaks running down the face
    if pose == "death":
        d.line([7 + hx, y0 + 6, 10 + hx, y0 + 6], fill=PAL["eye"])
        d.line([14 + hx, y0 + 6, 17 + hx, y0 + 6], fill=PAL["eye"])
    elif blink or pose == "focus":
        d.line([7 + hx, y0 + 7, 10 + hx, y0 + 7], fill=PAL["eye"])
        d.line([14 + hx, y0 + 7, 17 + hx, y0 + 7], fill=PAL["eye"])
    else:
        d.ellipse([7 + hx, y0 + 4, 10 + hx, y0 + 9], fill=PAL["eye"])
        d.ellipse([14 + hx, y0 + 4, 17 + hx, y0 + 9], fill=PAL["eye"])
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
    """HK Crawlid: spiked navy head-shell in front (left), pale ribbed
    abdomen dragging behind, stubby legs. Art faces LEFT; code flips for right."""
    img, d = frame(24, 16)
    bob = round(abs(math.sin(t * 2 * math.pi)))
    shell = PAL["cloak"]
    shell_hi = (52, 64, 86, 255)
    rib = (150, 163, 182, 255)
    rib_lo = (104, 118, 140, 255)
    # abdomen: overlapping rib plates, tapering to the tail
    for i, (rx, rh) in enumerate(((9, 10), (13, 9), (17, 7), (20, 5))):
        y0 = 13 - rh - (bob if i % 2 == 0 else 0)
        d.rectangle([rx, y0, rx + 3, 13], fill=rib if i % 2 == 0 else rib_lo)
        d.line([rx, y0, rx + 3, y0], fill=rib_lo)          # plate top edge
        d.line([rx, y0, rx, 13], fill=rib_lo)              # plate seam
    # armored head dome with spikes along the crest
    hy = 1 - bob
    d.ellipse([0, hy + 2, 13, 15], fill=shell)
    d.ellipse([2, hy + 4, 10, 12], fill=shell_hi)
    d.polygon([(1, hy + 5), (0, hy + 1), (4, hy + 4)], fill=shell)
    d.polygon([(5, hy + 3), (5, hy - 2), (8, hy + 2)], fill=shell)
    d.polygon([(9, hy + 3), (11, hy - 1), (12, hy + 4)], fill=shell)
    d.line([2, hy + 8, 4, hy + 8], fill=(200, 210, 224, 255))  # pale eye slit
    # legs: each on its own phase
    for i in range(3):
        ph = math.sin((t + i / 3) * 2 * math.pi)
        x = 5 + i * 5 + round(ph * 1.5)
        d.line([x, 13, x - 1 - round(ph), 15], fill=PAL["cloak_dark"], width=1)
    return img

def vengefly_frame(t):
    img, d = frame(24, 24)
    # full wing stroke: high, level, deep, and back
    wy = [0, 3, 7, 9, 7, 3][round(t * 6) % 6]
    bob = round(math.sin(t * 2 * math.pi))
    d.polygon([(6, 10 + bob), (1, wy + bob), (10, 8 + bob)], fill=PAL["mask_shade"])
    d.polygon([(18, 10 + bob), (23, wy + bob), (14, 8 + bob)], fill=PAL["mask_shade"])
    d.ellipse([6, 7 + bob, 18, 19 + bob], fill=PAL["cloak"])
    d.ellipse([9, 10 + bob, 15, 16 + bob], fill=PAL["orange"])
    d.ellipse([11, 12 + bob, 13, 14 + bob], fill=PAL["eye"])
    # dangling little legs
    d.line([10, 19 + bob, 9, 22 + bob], fill=PAL["cloak_dark"], width=1)
    d.line([14, 19 + bob, 15, 22 + bob], fill=PAL["cloak_dark"], width=1)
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

# HK-style silhouette terrain: near-black fill, lit rim only on air-facing edges
SIL = (11, 15, 23, 255)
SIL_DARK = (7, 10, 16, 255)
RIM_LIT = (66, 82, 106, 255)   # top edges catch the light
RIM_MID = (36, 46, 64, 255)
RIM_DIM = (24, 32, 46, 255)

# per-variant looks: grain spots, rim notches (1px dips), rim bumps (1px lifts)
TILE_VARIANTS = [
    {"grain": [(4, 6), (11, 12), (13, 4), (2, 13)], "notches": [], "bumps": [],
     "fleck": None},
    {"grain": [(7, 3), (3, 9), (12, 8), (9, 14), (14, 12)], "notches": [5, 11],
     "bumps": [], "fleck": None},
    {"grain": [(2, 4), (13, 6), (6, 11)], "notches": [], "bumps": [3, 12],
     "fleck": (9, 8)},
]

def tile(mask=None, kind="terrain", variant=0):
    img, d = frame(16, 16)
    if kind == "terrain":
        v = TILE_VARIANTS[variant]
        d.rectangle([0, 0, 15, 15], fill=SIL)
        d.point(v["grain"], fill=SIL_DARK)
        if v["fleck"]:  # a lighter mineral pocket deep in the rock
            fx, fy = v["fleck"]
            d.point([(fx, fy), (fx + 1, fy), (fx, fy + 1)], fill=(20, 27, 40, 255))
        if not mask & 1:  # air above: bright rim + soft falloff, ragged per variant
            d.rectangle([0, 0, 15, 0], fill=RIM_LIT)
            d.rectangle([0, 1, 15, 1], fill=RIM_MID)
            for nx in v["notches"]:   # rim dips 1px — chipped edge
                d.point([(nx, 0)], fill=SIL)
                d.point([(nx, 1)], fill=RIM_LIT)
            for bx in v["bumps"]:     # rim pokes 1px of lit rock into the dark
                d.point([(bx, 2)], fill=RIM_MID)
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
    # A full-thickness floor slab (4 tiles tall) so it is indistinguishable from
    # the solid ground on either side — the drop must be a surprise, no crack
    # telegraph. Lit top surface, dark rock body, shaded underside over the pit.
    img, d = frame(16, 64)
    d.rectangle([0, 0, 15, 63], fill=SIL)
    for gx, gy in [(4, 6), (11, 14), (3, 25), (12, 30), (6, 42), (13, 50), (4, 58), (9, 36)]:
        d.point((gx, gy), fill=SIL_DARK)   # grain scattered down the face
    d.rectangle([0, 0, 15, 0], fill=RIM_LIT)   # lit top edge, matches terrain
    d.rectangle([0, 1, 15, 1], fill=RIM_MID)
    d.rectangle([0, 63, 15, 63], fill=RIM_DIM) # shaded underside
    return img

def collapse_crack_tile():
    # The same slab split by fractures racing down its face — shown for a beat
    # while it crumbles, after it has already taken the Knight's weight.
    img = collapse_tile()
    d = ImageDraw.Draw(img)
    crack = (8, 12, 19, 255)
    for seg in ([4, 2, 7, 14], [7, 14, 5, 30], [5, 30, 8, 48], [8, 48, 6, 62],
                [11, 2, 9, 16], [9, 16, 12, 34], [12, 34, 10, 52], [7, 14, 11, 20]):
        d.line(seg, fill=crack, width=1)
    return img

def floor_cracks():
    # Three stages of fracture spreading across a floor tile, like the gate's
    # damage sheet — dark hairlines branching into a shattered web. Transparent
    # so it overlays the real ground while it crumbles.
    crack = (8, 12, 19, 255)
    frames = []
    img, d = frame(16, 16)                        # stage 0 — first hairlines
    d.line([5, 2, 7, 9], fill=crack); d.line([10, 4, 9, 11], fill=crack)
    frames.append(img)
    img, d = frame(16, 16)                        # stage 1 — branching
    d.line([5, 1, 7, 9], fill=crack); d.line([7, 9, 4, 15], fill=crack)
    d.line([7, 9, 11, 12], fill=crack)
    d.line([10, 2, 9, 10], fill=crack); d.line([9, 10, 13, 14], fill=crack)
    frames.append(img)
    img, d = frame(16, 16)                        # stage 2 — shattered
    d.line([5, 0, 7, 8], fill=crack); d.line([7, 8, 3, 15], fill=crack)
    d.line([7, 8, 12, 11], fill=crack); d.line([12, 11, 15, 15], fill=crack)
    d.line([10, 1, 9, 9], fill=crack); d.line([9, 9, 13, 13], fill=crack)
    d.line([2, 6, 6, 7], fill=crack); d.line([9, 9, 7, 15], fill=crack)
    frames.append(img)
    return frames

def beamfloor_tile():
    # The beam-held floor is a thin ledge — a plain lit-top surface tile.
    return tile(mask=0b1110, kind="terrain", variant=0)

def beamfloor_crack_tile():
    img = beamfloor_tile()
    d = ImageDraw.Draw(img)
    crack = (8, 12, 19, 255)
    for seg in ([4, 2, 7, 8], [7, 8, 5, 15], [11, 2, 9, 9], [9, 9, 12, 15]):
        d.line(seg, fill=crack, width=1)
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
    """Seamless distant wall of a burrowed, sedimentary cave: rock strata,
    old bug tunnels (dark round mouths), a fossil curl, hairline cracks."""
    import random
    rng = random.Random(11)
    size = 256
    base = (20, 27, 40, 255)
    strata_lo = (16, 22, 34, 255)
    strata_hi = (24, 32, 46, 255)
    hole = (11, 15, 24, 255)
    hole_rim = (27, 36, 52, 255)
    img = Image.new("RGBA", (size, size), base)
    d = ImageDraw.Draw(img)
    # wavy sediment strata: irregular spacing and per-band waviness
    y0 = 4
    band = 0
    while y0 < size:
        col = strata_lo if band % 2 == 0 else strata_hi
        ph = rng.random() * 6.28
        amp = rng.uniform(2, 5)
        cyc = rng.choice((1, 2, 3))
        for x in range(size):
            y = y0 + round(math.sin(x / size * 2 * math.pi * cyc + ph) * amp)
            d.point([(x, y % size), (x, (y + 1) % size)], fill=col)
        y0 += rng.randrange(18, 42)
        band += 1
    # collapsed bug tunnels of assorted sizes, lit upper rims
    for _ in range(8):
        cx, cy = rng.randrange(size), rng.randrange(size)
        rx, ry = rng.randrange(5, 16), rng.randrange(4, 11)
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                d.ellipse([cx + ox - rx, cy + oy - ry, cx + ox + rx, cy + oy + ry], fill=hole)
                d.arc([cx + ox - rx, cy + oy - ry, cx + ox + rx, cy + oy + ry],
                      200, 320, fill=hole_rim, width=1)
    # two fossils: a shell curl and a segmented burrower
    cx, cy = 118, 44
    for r, a0 in ((12, 0), (8, 60), (4, 120)):
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                d.arc([cx + ox - r, cy + oy - r, cx + ox + r, cy + oy + r],
                      a0, a0 + 240, fill=strata_hi, width=1)
    fx, fy = 210, 180
    for ox in (-size, 0, size):
        for oy in (-size, 0, size):
            d.arc([fx + ox - 16, fy + oy - 6, fx + ox + 16, fy + oy + 10], 180, 360,
                  fill=strata_hi, width=1)
            for sx in (-10, -5, 0, 5, 10):   # rib segments
                d.line([fx + ox + sx, fy + oy - 3, fx + ox + sx, fy + oy + 1],
                       fill=strata_hi, width=1)
    # hairline cracks
    for _ in range(10):
        x, y = rng.randrange(size), rng.randrange(size)
        for _seg in range(3):
            nx, ny = x + rng.randrange(-10, 11), y + rng.randrange(4, 14)
            for ox in (-size, 0, size):
                for oy in (-size, 0, size):
                    d.line([x + ox, y + oy, nx + ox, ny + oy], fill=strata_lo, width=1)
            x, y = nx, ny
    # faint crystal glints tucked in the rock
    for _ in range(5):
        gx, gy = rng.randrange(size), rng.randrange(size)
        d.point([(gx, gy), (gx + 1, gy + 1)], fill=(52, 66, 92, 255))
    return img

def bg_near():
    """Mid-distance silhouettes: eroded rock columns, round tunnel mouths and
    a dried husk — the old dug-out world between backdrop and terrain."""
    import random
    rng = random.Random(21)
    size = 320
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pillar = (16, 22, 34, 242)
    pillar_hi = (21, 28, 42, 242)
    dark = (10, 14, 22, 242)
    # eroded columns: left and right edges wander independently (two sine
    # octaves each, whole periods -> seamless), and the whole column leans
    for cx0, w0 in ((36, 12), (128, 17), (212, 8), (284, 14)):
        pl1, pl2 = rng.random() * 6.28, rng.random() * 6.28
        pr1, pr2 = rng.random() * 6.28, rng.random() * 6.28
        pdrift = rng.random() * 6.28
        al1, al2 = rng.uniform(4, 8), rng.uniform(2, 4)
        ar1, ar2 = rng.uniform(4, 8), rng.uniform(2, 4)
        drift = rng.uniform(5, 11)
        for y in range(size):
            u = y / size * 2 * math.pi
            cx = cx0 + math.sin(u + pdrift) * drift
            wl = w0 + math.sin(u * 2 + pl1) * al1 + math.sin(u * 5 + pl2) * al2
            wr = w0 + math.sin(u * 3 + pr1) * ar1 + math.sin(u * 4 + pr2) * ar2
            for ox in (-size, 0, size):
                d.line([cx + ox - wl, y, cx + ox + wr, y], fill=pillar)
                d.line([cx + ox - wl, y, cx + ox - wl + 2, y], fill=pillar_hi)
    # round tunnel mouths bored through the columns
    for cx, cy, r in ((128, 66, 15), (36, 168, 11), (212, 38, 9), (284, 230, 13)):
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                d.ellipse([cx + ox - r, cy + oy - r, cx + ox + r, cy + oy + r], fill=dark)
                d.arc([cx + ox - r, cy + oy - r, cx + ox + r, cy + oy + r],
                      200, 340, fill=pillar_hi, width=2)
    # a broken arch: two stubs and a fallen, tilted lintel between the columns
    ax, ay = 170, 262
    for ox in (-size, 0, size):
        d.polygon([(ax + ox - 26, ay + 20), (ax + ox - 22, ay - 8), (ax + ox - 14, ay - 4),
                   (ax + ox - 12, ay + 20)], fill=pillar)
        d.polygon([(ax + ox + 14, ay + 20), (ax + ox + 12, ay - 12), (ax + ox + 20, ay - 10),
                   (ax + ox + 26, ay + 20)], fill=pillar)
        d.polygon([(ax + ox - 18, ay - 2), (ax + ox + 16, ay - 16), (ax + ox + 18, ay - 10),
                   (ax + ox - 16, ay + 3)], fill=pillar_hi)
    # hanging mass with a curtain of dried roots
    rx, ry = 76, 120
    for ox in (-size, 0, size):
        d.ellipse([rx + ox - 18, ry - 8, rx + ox + 18, ry + 8], fill=pillar)
        for i, sx in enumerate(range(-14, 15, 4)):
            rl = 10 + (i * 7) % 16
            d.line([rx + ox + sx, ry + 4, rx + ox + sx + (i % 3 - 1) * 2, ry + 4 + rl],
                   fill=pillar, width=1)
    # husks of long-dead things: one large, one small
    for hx, hy, s in ((150, 190, 1.0), (250, 130, 0.6)):
        for ox in (-size, 0, size):
            d.chord([hx + ox - 16 * s, hy - 10 * s, hx + ox + 16 * s, hy + 12 * s],
                    180, 360, fill=pillar)
            for sx in (-10, -4, 2, 8):
                d.line([hx + ox + sx * s, hy - 5 * s, hx + ox + sx * s, hy + 2 * s],
                       fill=dark, width=1)
            d.polygon([(hx + ox - 14 * s, hy - 5 * s), (hx + ox - 19 * s, hy - 14 * s),
                       (hx + ox - 10 * s, hy - 7 * s)], fill=pillar)
    return img

def mote_sprite():
    """Tiny drifting dust speck."""
    img, d = frame(3, 3)
    d.point([(1, 1)], fill=(168, 184, 210, 230))
    d.point([(0, 1), (2, 1), (1, 0), (1, 2)], fill=(140, 156, 184, 90))
    return img

def droplet_sprite():
    """Falling water drop."""
    img, d = frame(3, 5)
    d.line([1, 0, 1, 3], fill=(130, 168, 205, 210))
    d.point([(1, 4)], fill=(190, 215, 240, 240))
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

LB = {  # lifeblood blues
    "shell": (34, 86, 148, 255), "shell_lo": (22, 58, 104, 255),
    "glow": (96, 176, 234, 255), "hi": (172, 226, 255, 255),
}

def lifeblood_cocoon():
    """A great sac of Lifeblood grown into the corner of the rock: the woody
    root fuses with the top-left corner and the sac bulges down and right."""
    img, d = frame(48, 48)
    root = (26, 62, 108, 255)
    # root spreading out of the corner, thick where it meets the stone
    d.polygon([(0, 0), (20, 0), (14, 9), (9, 14), (0, 20)], fill=root)
    for a, b in (((2, 0), (13, 12)), ((10, 0), (17, 8)), ((0, 10), (11, 17))):
        d.line([a[0], a[1], b[0], b[1]], fill=LB["shell_lo"], width=2)
    # sac: outer membrane, shell, then the glowing fluid
    d.ellipse([4, 4, 46, 46], fill=LB["shell_lo"])
    d.ellipse([7, 7, 44, 44], fill=LB["shell"])
    d.ellipse([11, 11, 41, 41], fill=LB["glow"])
    # three seeds curled up inside
    for cx, cy in ((19, 20), (29, 26), (22, 33)):
        d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=LB["shell"])
        d.ellipse([cx - 2, cy - 2, cx + 1, cy + 1], fill=LB["shell_lo"])
    # highlights along the upper-left of the bulge
    d.arc([9, 9, 30, 30], 150, 260, fill=LB["hi"], width=2)
    d.point([(15, 14), (13, 18)], fill=LB["hi"])
    return img

def lifeseed_frames():
    """Lifeseed: a plump blue seed scuttling on two stubby legs. The body is
    the same shape in every frame (only translated), and the legs keep a fixed
    length — otherwise the cycle reads as a broken, wobbling blob."""
    frames = []
    for i in range(4):
        img, d = frame(16, 16)
        lift = [0, 1, 0, 1][i]              # small hop on alternate steps
        top = 3 - lift
        d.ellipse([2, top, 13, top + 9], fill=LB["shell_lo"])       # rim
        d.ellipse([3, top + 1, 12, top + 8], fill=LB["shell"])      # shell
        d.ellipse([5, top + 3, 10, top + 7], fill=LB["glow"])       # fluid
        d.rectangle([6, top + 4, 7, top + 5], fill=LB["hi"])        # glint
        # two legs of constant length, stepping out of phase
        fy = top + 9
        lx, rx = [(-1, 1), (0, 0), (1, -1), (0, 0)][i]
        d.line([5, fy, 5 + lx, fy + 3], fill=LB["shell_lo"], width=1)
        d.line([10, fy, 10 + rx, fy + 3], fill=LB["shell_lo"], width=1)
        frames.append(img)
    return frames

def mask_frame(full, lifeblood=False):
    img, d = frame(12, 12)
    def shape(col):
        d.ellipse([1, 2, 11, 11], fill=col)
        d.polygon([(3, 3), (1, 0), (5, 2)], fill=col)
        d.polygon([(9, 3), (11, 0), (7, 2)], fill=col)
    if full or lifeblood:
        shape(LB["glow"] if lifeblood else PAL["mask"])
    else:
        # spent mask: a lit rim round a dark socket, or it vanishes into the cave
        shape((112, 126, 146, 255))
        d.ellipse([2, 3, 10, 10], fill=(22, 28, 40, 255))
    return img

def main():
    os.makedirs(OUT, exist_ok=True)
    # frames: idle 0-5, run 6-13, jump 14-15, fall 16-17, hurt 18-19, death 20-25, attack 26-27, focus 28
    knight = ([knight_frame("idle", i / 6, blink=(i == 4)) for i in range(6)] +
              [knight_frame("run", i / 8) for i in range(8)] +
              [knight_frame("jump", i / 2) for i in range(2)] +
              [knight_frame("fall", i / 2) for i in range(2)] +
              [knight_frame("hurt", i / 2) for i in range(2)] +
              [knight_frame("death", i / 6) for i in range(6)] +
              [knight_frame("attack", i) for i in (0, 1)] +
              [knight_frame("focus", 0)])
    sheet(knight).save(f"{OUT}/knight.png")
    sheet([slash_frame(d, t) for d in ("side", "up", "down") for t in (0, 1)]).save(f"{OUT}/slash.png")
    sheet([crawlid_frame(i / 6) for i in range(6)]).save(f"{OUT}/crawlid.png")
    sheet([vengefly_frame(i / 6) for i in range(6)]).save(f"{OUT}/vengefly.png")
    sheet([shade_frame(i / 4) for i in range(4)]).save(f"{OUT}/shade.png")
    sheet([geo_frame(i / 4) for i in range(4)]).save(f"{OUT}/geo.png")
    charm_frame().save(f"{OUT}/charm.png")
    # 3 variant rows x 20 columns: terrain 0-15, spike 16, 3 empty; gid = 1+mask+row*20
    rows = []
    for v in range(3):
        rows.append([tile(m, "terrain", v) for m in range(16)] + [tile(kind="spike")] +
                    [tile(kind="deco") for _ in range(3)])
    grid_sheet(rows).save(f"{OUT}/cave-tiles.png")
    # frame 2 is the temporary blue Lifeblood mask
    sheet([mask_frame(True), mask_frame(False),
           mask_frame(True, lifeblood=True)]).save(f"{OUT}/masks.png")
    collapse_tile().save(f"{OUT}/collapse.png")
    collapse_crack_tile().save(f"{OUT}/collapse-crack.png")
    beamfloor_tile().save(f"{OUT}/beamfloor.png")
    beamfloor_crack_tile().save(f"{OUT}/beamfloor-crack.png")
    sheet(floor_cracks()).save(f"{OUT}/floor-cracks.png")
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
    bg_near().save(f"{OUT}/bg-near.png")
    mote_sprite().save(f"{OUT}/mote.png")
    droplet_sprite().save(f"{OUT}/droplet.png")
    sheet(prop_frames()).save(f"{OUT}/props.png")
    lifeblood_cocoon().save(f"{OUT}/lifeblood-cocoon.png")
    sheet(lifeseed_frames()).save(f"{OUT}/lifeseed.png")
    print("sprites written to", OUT)

if __name__ == "__main__":
    main()
