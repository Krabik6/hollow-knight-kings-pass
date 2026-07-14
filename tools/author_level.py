"""Author the final King's Pass grid -> level.txt. Deterministic, reviewable."""
W, H = 120, 34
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

# --- geometry (mirrors the original King's Pass layout) ---
carve(2, 2, 10, 18)      # entry shaft (top-left descent)
carve(10, 14, 60, 18)    # upper corridor eastward
carve(56, 14, 60, 22)    # drop-shaft to the lower band
carve(4, 22, 104, 30)    # long lower band
carve(96, 6, 102, 30)    # well shaft up (to Dirtmouth)
carve(96, 4, 117, 7)     # top exit corridor

fill(2, 7, 5, 7)         # start ledge (5 tiles of headroom for a full jump)
fill(6, 6, 8, 6)         # shaft platform 1
fill(3, 10, 5, 10)       # shaft platform 2
fill(7, 14, 9, 14)       # shaft platform 3
fill(18, 22, 24, 27)     # low tunnel roof over the secret entrance
fill(4, 29, 5, 30)       # charm pedestal
fill(62, 29, 67, 30)     # terrace step 1 (contiguous ramp, no pits)
fill(68, 27, 73, 30)     # terrace step 2
fill(74, 25, 78, 30)     # terrace step 3
fill(79, 25, 95, 30)     # plateau before the well
fill(96, 27, 98, 27)     # well platforms, zigzag up
fill(100, 24, 102, 24)
fill(96, 21, 98, 21)
fill(100, 18, 102, 18)
fill(96, 15, 98, 15)
fill(100, 12, 102, 12)
fill(96, 9, 98, 9)

# --- spikes ---
for x in range(30, 35): put("^", x, 18)   # upper corridor pit (jumpable)
for x in range(44, 53): put("^", x, 30)   # main pogo section (too wide to jump)
for x in range(8, 17):  put("^", x, 30)   # secret room spikes (pogo to charm)

# --- objects ---
put("P", 4, 6)
for x, y in [(20, 18), (35, 18), (50, 18), (28, 30), (38, 30), (58, 30)]:
    put("C", x, y)
for x, y in [(44, 16), (69, 24), (84, 23), (99, 16)]:
    put("V", x, y)
put("B", 21, 30)   # breakable wall guarding the secret
put("A", 5, 28)    # Fury of the Fallen
put("E", 115, 6)   # exit to Dirtmouth

with open("level.txt", "w") as f:
    f.write("\n".join("".join(row) for row in grid) + "\n")
print(f"level.txt written: {W}x{H}")
