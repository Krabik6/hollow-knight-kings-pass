from build_tilemap import parse_grid, build_map

GRID = [
    "#####",
    "#P.C#",
    "#.^.#",
    "#####",
]

def test_terrain_autotile():
    m = build_map(GRID)
    terrain = next(l for l in m["layers"] if l["name"] == "terrain")
    # top-left corner '#': neighbors right(#) + down(#) + out-of-bounds top/left(solid)
    # mask = up(1) + right(2) + down(4) + left(8) = 15 -> gid 16
    assert terrain["data"][0] == 16
    # empty cell -> 0
    assert terrain["data"][1 * 5 + 2] == 0
    # top wall middle (x=2,y=0): up=oob solid, right=#, down=empty, left=# -> 1+2+8=11 -> gid 12
    assert terrain["data"][2] == 12

def test_spikes_layer():
    m = build_map(GRID)
    spikes = next(l for l in m["layers"] if l["name"] == "spikes")
    assert spikes["data"][2 * 5 + 2] == 17
    assert sum(1 for d in spikes["data"] if d) == 1

def test_objects():
    m = build_map(GRID)
    objs = next(l for l in m["layers"] if l["name"] == "objects")["objects"]
    types = sorted(o["type"] for o in objs)
    assert types == ["crawlid", "player"]
    p = next(o for o in objs if o["type"] == "player")
    assert (p["x"], p["y"]) == (16, 16)

def test_dimensions():
    m = build_map(GRID)
    assert m["width"] == 5 and m["height"] == 4 and m["tilewidth"] == 16

if __name__ == "__main__":
    test_terrain_autotile(); test_spikes_layer(); test_objects(); test_dimensions()
    print("OK")
