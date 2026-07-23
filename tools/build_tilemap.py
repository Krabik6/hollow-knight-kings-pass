"""ASCII grid -> Tiled JSON. Usage: python3 build_tilemap.py [level.txt] [out.json]"""
import json, sys, os

TILE = 16
SOLID = {"#", "B", "W", "D", "F"}  # breakables + collapsing floors read solid, so
                                   # neighbours draw no rim seam toward them
OBJECT_TYPES = {"P": "player", "C": "crawlid", "V": "vengefly",
                "B": "breakable", "W": "bigwall", "b": "plank", "A": "charm",
                "E": "exit", "D": "collapse", "G": "geocache", "S": "stalactite",
                "F": "beamfloor", "K": "beam", "L": "cocoon"}
SPIKE_GID = 17

def parse_grid(text):
    lines = [l.rstrip("\n") for l in text.splitlines() if l.strip("\n")]
    w = max(len(l) for l in lines)
    return [l.ljust(w, ".") for l in lines]

def _mask(grid, x, y):
    h, w = len(grid), len(grid[0])
    def solid(cx, cy):
        if cx < 0 or cy < 0 or cx >= w or cy >= h:
            return True  # out of bounds = solid (no seams at map edge)
        return grid[cy][cx] in SOLID
    return (solid(x, y - 1) | solid(x + 1, y) << 1 |
            solid(x, y + 1) << 2 | solid(x - 1, y) << 3)

VARIANTS = 3  # cave-tiles.png rows; variant v of mask m has gid 1 + m + v*20

def build_map(grid):
    h, w = len(grid), len(grid[0])
    terrain, spikes, objects = [], [], []
    for y in range(h):
        for x in range(w):
            ch = grid[y][x]
            # 'D' renders as ordinary autotiled terrain (seamless, full thickness)
            # AND emits a collapse marker — the tiles are removed when it gives way
            if ch == "#" or ch == "D":
                v = ((x * 73856093) ^ (y * 19349663)) % VARIANTS
                terrain.append(1 + _mask(grid, x, y) + v * 20)
            else:
                terrain.append(0)
            spikes.append(SPIKE_GID if ch == "^" else 0)
            if ch in OBJECT_TYPES:
                objects.append({
                    "id": len(objects) + 1, "type": OBJECT_TYPES[ch],
                    "name": OBJECT_TYPES[ch],
                    "x": x * TILE, "y": y * TILE,
                    "width": TILE, "height": TILE, "visible": True,
                })
    def tilelayer(name, data):
        return {"name": name, "type": "tilelayer", "width": w, "height": h,
                "data": data, "opacity": 1, "visible": True, "x": 0, "y": 0}
    return {
        "type": "map", "version": "1.10", "orientation": "orthogonal",
        "renderorder": "right-down", "infinite": False,
        "width": w, "height": h, "tilewidth": TILE, "tileheight": TILE,
        "layers": [
            tilelayer("terrain", terrain),
            tilelayer("spikes", spikes),
            {"name": "objects", "type": "objectgroup", "objects": objects,
             "opacity": 1, "visible": True, "x": 0, "y": 0},
        ],
        "tilesets": [{
            "firstgid": 1, "name": "cave", "image": "../sprites/cave-tiles.png",
            "imagewidth": TILE * 20, "imageheight": TILE * VARIANTS, "columns": 20,
            "tilecount": 20 * VARIANTS, "tilewidth": TILE, "tileheight": TILE,
            "margin": 0, "spacing": 0,
        }],
    }

if __name__ == "__main__":
    src = sys.argv[1] if len(sys.argv) > 1 else "level.txt"
    dst = sys.argv[2] if len(sys.argv) > 2 else "../assets/tilemaps/kings-pass.json"
    with open(src) as f:
        grid = parse_grid(f.read())
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with open(dst, "w") as f:
        json.dump(build_map(grid), f)
    print(f"wrote {dst}: {len(grid[0])}x{len(grid)} tiles")
