"""Convert extracted Tutorial_01 colliders (JSON) into level.txt.

1 Unity unit = 1 tile. Grid is rasterized from the real collision polygons:
- layer 8 solid (minus door/collapser triggers) -> '#'
- layer 17 hazards -> '^'
- 'Break Floor 1' trigger -> 'D' (collapsing floor)
- layer 11 enemies: Crawler -> 'C', Buzzer -> 'V'
- 'Shiny Item' -> 'A' (Fury of the Fallen)
- leftmost Tute Door -> player start 'P', rightmost -> exit 'E'
- exit door debris (Piece TuteDoor cluster) -> breakable 'B'
"""
import json, os
from PIL import Image, ImageDraw

HERE = os.path.dirname(__file__)
data = json.load(open(f"{HERE}/../reference/extracted/tutorial01_colliders.json"))

def shapes(e):
    if 'points' in e: return [e['points']]
    return e.get('paths', [])

# bounds from solid terrain only
xs, ys = [], []
for e in data:
    if e['layer'] == 8 and not e['trigger']:
        for pts in shapes(e):
            for x, y in pts:
                xs.append(x); ys.append(y)
x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
W, H = int(x1 - x0) + 3, int(y1 - y0) + 3
OX, OY = 1 - x0, 1 - y0  # unity -> grid offset

SS = 4  # supersampling per tile axis
img = Image.new("L", (W * SS, H * SS), 0)
d = ImageDraw.Draw(img)

def to_px(x, y):
    return ((x + OX) * SS, (H - (y + OY)) * SS)  # y flip

def fill_entry(e, val):
    for pts in shapes(e):
        if len(pts) < 3:
            if len(pts) == 2:
                d.line([to_px(*p) for p in pts], fill=val, width=SS)
            continue
        d.polygon([to_px(*p) for p in pts], fill=val)

# solid colliders that are actually interactive objects, not permanent rock:
# Hero_Solid = plank door plugs, Door = breakable exit door, Health Cocoon = prop
NOT_ROCK = {'Hero_Solid', 'Door', 'Health Cocoon'}
for e in data:
    if e['layer'] == 8 and not e['trigger'] and e['name'] not in NOT_ROCK:
        fill_entry(e, 255)

import numpy as np
arr = np.asarray(img, dtype=np.float32)
tiles = arr.reshape(H, SS, W, SS).mean(axis=(1, 3))
solid = tiles > 128  # tile solid if >50% covered

grid = [['#' if solid[gy, gx] else '.' for gx in range(W)] for gy in range(H)]

# guarantee: every floating platform contributes at least its full footprint —
# thin boxes otherwise get eaten by the >50% coverage rule
def stamp_box(bx0, by0, bx1, by1):
    gx0 = int(bx0 + OX); gx1 = int(bx1 + OX)
    gy0 = int(H - (by1 + OY)); gy1 = int(H - (by0 + OY))
    for gy in range(max(1, gy0), min(H - 1, gy1 + 1)):
        for gx in range(max(1, gx0), min(W - 1, gx1 + 1)):
            grid[gy][gx] = '#'

for e in data:
    if e['layer'] == 8 and not e['trigger'] and e['name'].startswith('plat_float'):
        pts = [p for s in shapes(e) for p in s]
        stamp_box(min(p[0] for p in pts), min(p[1] for p in pts),
                  max(p[0] for p in pts), max(p[1] for p in pts))

# borders always solid
for gx in range(W):
    grid[0][gx] = '#'; grid[H-1][gx] = '#'
for gy in range(H):
    grid[gy][0] = '#'; grid[gy][W-1] = '#'

def cell(x, y):
    gx, gy = int(x + OX), int(H - (y + OY))
    return max(1, min(W-2, gx)), max(1, min(H-2, gy))

def put(ch, x, y, force=False):
    gx, gy = cell(x, y)
    # nudge to nearest open cell upward if inside rock
    for dy in range(0, 6):
        if grid[gy-dy][gx] == '.':
            grid[gy-dy][gx] = ch
            return True
    if force:
        grid[gy][gx] = ch
        return True
    return False

def center(e):
    pts = [p for s in shapes(e) for p in s]
    if not pts and 'circle' in e:
        return e['circle'][0], e['circle'][1]
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))

def put_grounded(ch, x, y):
    """Place a mark in the open cell that sits directly on solid floor.
    Refuses spots that would hang over spikes or other non-floor tiles."""
    gx, gy = cell(x, y)
    while gy > 1 and grid[gy][gx] != '.':
        gy -= 1
    while gy < H - 2 and grid[gy + 1][gx] == '.':
        gy += 1
    if grid[gy][gx] == '.' and grid[gy + 1][gx] == '#':
        grid[gy][gx] = ch
        return True
    return False

# spikes: only static Cave Spikes; Stalactite Hazard becomes a falling object
spike_tiles = 0
simg = Image.new("L", (W * SS, H * SS), 0)
sd = ImageDraw.Draw(simg)
for e in data:
    if e['layer'] == 17 and 'stalactite' not in e['name'].lower():
        for pts in shapes(e):
            if len(pts) >= 3:
                sd.polygon([to_px(*p) for p in pts], fill=255)
sarr = np.asarray(simg, dtype=np.float32).reshape(H, SS, W, SS).mean(axis=(1, 3))
for gy in range(1, H-1):
    for gx in range(1, W-1):
        if sarr[gy, gx] > 24 and grid[gy][gx] == '.':
            grid[gy][gx] = '^'; spike_tiles += 1

def snap_floor_marks(e, ch):
    """Replace the rasterized floor tiles inside the collider bbox with `ch`."""
    marked = []
    for pts in shapes(e):
        bx0 = min(p[0] for p in pts); bx1 = max(p[0] for p in pts)
        by = sum(p[1] for p in pts) / len(pts)
        gx0, gy0 = cell(bx0, by); gx1, _ = cell(bx1, by)
        for gx in range(gx0, gx1 + 1):
            for gy in range(max(1, gy0 - 4), min(H - 1, gy0 + 6)):
                if grid[gy][gx] == '#':
                    grid[gy][gx] = ch
                    marked.append((gx, gy))
                    break
    return marked

# step-collapse floor: the wide 'Collapser Tute 01' zone
coll = [e for e in data if e['name'] == 'Collapser Tute 01']
if coll:
    widest = max(coll, key=lambda e: max(p[0] for s in shapes(e) for p in s) -
                                     min(p[0] for s in shapes(e) for p in s))
    snap_floor_marks(widest, 'D')

# beam-held floor: 'Break Floor 1' breaks when the support beam is struck
for e in data:
    if 'break floor' in e['name'].lower():
        marks = snap_floor_marks(e, 'F')
        if marks:
            # beam hangs under the floor: first open cell below the middle column
            mx = sorted(m[0] for m in marks)[len(marks) // 2]
            my = max(m[1] for m in marks if m[0] == mx)
            for gy in range(my + 1, min(H - 1, my + 5)):
                if grid[gy][mx] == '.':
                    grid[gy][mx] = 'K'
                    break

# enemies
placed = {'C': 0, 'V': 0}
for e in data:
    n = e['name'].lower()
    if e['layer'] == 11 and 'crawler' in n:
        cx, cy = center(e)
        if put('C', cx, cy): placed['C'] += 1
    elif e['layer'] == 11 and 'buzzer' in n:
        cx, cy = center(e)
        if put('V', cx, cy): placed['V'] += 1

# charm
for e in data:
    if 'shiny item' in e['name'].lower():
        cx, cy = center(e)
        put('A', cx, cy, force=True)

# falling stalactites hang at their collider centroid
stal = 0
for e in data:
    if e['layer'] == 17 and 'stalactite' in e['name'].lower():
        cx, cy = center(e)
        if put('S', cx, cy, force=True): stal += 1

# transitions (layer 10): top1 = prologue drop-in, right1 = exit to Dirtmouth
for e in data:
    if e['layer'] == 10 and e['name'] == 'top1':
        sx, sy = center(e)
        put('P', sx, sy - 2, force=True)
    if e['layer'] == 10 and e['name'] == 'right1':
        ex, ey = center(e)
        put('E', ex - 1, ey, force=True)

# each Tute Door trigger = a one-hit plank door
for e in data:
    if e['name'].startswith('Tute Door'):
        cx, cy = center(e)
        put_grounded('b', cx, cy)

# the big exit door (solid 'Door' collider) becomes a 3-hit breakable
for e in data:
    if e['name'] == 'Door' and e['layer'] == 8 and not e['trigger']:
        cx, cy = center(e)
        pts = [p for s in shapes(e) for p in s]
        put_grounded('B', cx, min(p[1] for p in pts) + 1)

# Secret Mask zones = hidden rooms; put a 3-hit stone wall at each entrance
# (right edge of the mask box, where the room meets the main space)
for e in data:
    if e['name'] == 'Secret Mask':
        pts = e.get('points', [])
        xr = max(p[0] for p in pts)
        cy = sum(p[1] for p in pts) / len(pts)
        put_grounded('B', xr - 0.5, cy)

# ---------- hand-tuned polish over the raw extraction ----------
# 1) pocket left of the collapser fall: drop the awkward overhang block, add geo
for gx in range(112, 118):
    if grid[29][gx] == '#':
        grid[29][gx] = '.'
if grid[32][108] == '.':
    grid[32][108] = 'G'

# 2) finale: seal the right passage with rock; the only way out is a breakable
#    wall, and the finish trigger sits right behind it
if grid[19][193] == 'E': grid[19][193] = '.'   # old floating exit zone
if grid[24][191] == 'B': grid[24][191] = '.'   # old door placement
for gy in range(11, 22):
    for gx in range(194, 210):
        grid[gy][gx] = '#'
for gy in range(22, 25):
    for gx in range(194, 208):
        grid[gy][gx] = '.'
    grid[gy][208] = '#'
    grid[gy][209] = '#'
for gx in range(194, 210):
    grid[25][gx] = '#'   # solid tunnel floor: no pit behind the seal
grid[24][196] = 'B'      # 3-hit seal
grid[24][204] = 'E'      # breaking through it ends the level

with open(f"{HERE}/level.txt", "w") as f:
    f.write("\n".join("".join(row) for row in grid) + "\n")
print(f"level.txt {W}x{H} | spikes {spike_tiles} | enemies {placed} | done")
