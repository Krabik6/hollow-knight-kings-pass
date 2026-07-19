"""Author the King's Pass grid (hallownest.net reference) -> level.txt.

Jump math (JUMP_VELOCITY 460, gravity 1400): body rise ~75px = 4.7 tiles.
Standing-to-standing hop is possible for a rise of <= 4 tile rows.
Every ladder below uses 3-4 row rises.

Layout (user's annotated map):
- start: pure fall down the wide shaft (no side openings, no ledges)
- far-left zone is a secret behind a breakable wall (geo)
- plant ledge reachable from the upper corridor; ceiling secret above it (geo)
- long bottom corridor; spike pit far right of the landing spot
- vertical secret chute with climbing pegs (geo)
- lumafly well with zigzag platforms up to the upper corridor
- upper corridor east -> collapsing floor -> fall plateau -> breakable gate
  -> climb shaft back up -> exit door top-right
- red secret east of the plateau: spike pogo run -> Fury charm; drop-hole down
"""
W, H = 134, 74
grid = [["#"] * W for _ in range(H)]

def carve(x0, y0, x1, y1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            grid[y][x] = "."

def fill(x0, y0, x1, y1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            grid[y][x] = "#"

def put(ch, x, y):
    assert grid[y][x] == ".", f"cell ({x},{y}) not empty: {grid[y][x]}"
    grid[y][x] = ch

# ---------- main geometry ----------
carve(22, 2, 30, 6)      # start cave at the very top
carve(20, 6, 32, 70)     # wide shaft: pure fall, no exits until the bottom
carve(20, 64, 131, 70)   # bottom corridor across the whole map
carve(34, 36, 48, 42)    # plant ledge (walled off from the shaft, col 33 solid)
carve(40, 34, 131, 40)   # upper corridor
carve(48, 36, 60, 58)    # cascade under the ledge (descent shortcut)
carve(56, 58, 60, 63)    # cascade outlet into the bottom corridor
carve(88, 40, 96, 70)    # lumafly well (connects both corridors)
carve(98, 42, 120, 57)   # fall plateau under the collapsing floor
carve(114, 41, 120, 57)  # climb shaft: gap in the upper corridor floor
fill(111, 42, 113, 54)   # wall between plateau and climb shaft (gate below)
carve(121, 52, 131, 57)  # red secret: spike run to the charm
carve(121, 58, 122, 63)  # drop-hole from the secret to the bottom corridor
carve(3, 56, 16, 70)     # far-left secret chamber
carve(5, 20, 9, 56)      # decorative unreachable chimney above it
carve(17, 68, 19, 70)    # passage bottom-corridor -> far-left secret (walled)

# secret chute (geo at the top), climbing pegs every 4 rows
carve(66, 48, 68, 63)
carve(66, 46, 68, 47)    # geo niche
fill(67, 67, 67, 67)     # peg inside the bottom corridor, starts the climb
fill(66, 63, 66, 63)
fill(68, 59, 68, 59)
fill(66, 55, 66, 55)
fill(68, 51, 68, 51)

# plant ceiling secret: two step platforms -> chute -> room
carve(36, 27, 44, 30)    # secret room
carve(40, 31, 41, 35)    # ceiling chute (walled by a breakable)
fill(44, 40, 45, 40)     # step 1 on the ledge (rise 3)
fill(42, 36, 43, 36)     # step 2 (rise 4)

# cascade platforms (used on the way down)
fill(50, 47, 52, 47)
fill(56, 51, 58, 51)
fill(52, 55, 54, 55)

# lumafly well platforms, zigzag, 4-row rises
fill(89, 67, 91, 67)
fill(93, 63, 95, 63)
fill(89, 59, 91, 59)
fill(93, 55, 95, 55)
fill(89, 51, 91, 51)
fill(93, 47, 95, 47)
fill(89, 43, 91, 43)

# climb shaft platforms (after the fall), 3-4 row rises
fill(115, 54, 117, 54)
fill(118, 50, 120, 50)
fill(115, 46, 117, 46)
fill(118, 43, 120, 43)

# charm pedestal at the far end of the red secret
fill(129, 56, 130, 57)

# ---------- spikes ----------
for x in range(70, 75):   put("^", x, 70)  # bottom corridor pit, far right of landing
for x in range(123, 129): put("^", x, 57)  # red secret pogo run

# ---------- collapsing floor (upper corridor, east half) ----------
carve(98, 41, 107, 41)
for x in range(98, 108):  put("D", x, 41)

# ---------- objects ----------
put("P", 26, 3)            # start: falls from the top

put("B", 18, 70)           # wall into the far-left secret
put("B", 40, 34)           # breakable in the ceiling chute (plant secret)
put("B", 112, 57)          # gate in the narrow passage after the fall

put("G", 10, 68)           # geo caches
put("G", 13, 68)
put("G", 42, 28)
put("G", 67, 46)

put("A", 130, 54)          # Fury of the Fallen, on the pedestal past the spikes

put("E", 129, 39)          # exit door, top-right end of the upper corridor

for x, y in [(50, 70), (58, 70), (80, 70), (60, 39), (75, 39), (110, 39), (105, 56)]:
    put("C", x, y)
for x, y in [(54, 48), (92, 50), (125, 37)]:
    put("V", x, y)

with open("level.txt", "w") as f:
    f.write("\n".join("".join(row) for row in grid) + "\n")
print(f"level.txt written: {W}x{H}")
