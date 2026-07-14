# Hollow Knight Clone (King's Pass) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Играбельный клон King's Pass (обучение Hollow Knight) в браузере: движение, бой гвоздём в 4 стороны, pogo, враги, гео, смерть с тенью, секретка с амулетом, музыка, пиксель-арт.

**Architecture:** Phaser 3 (Arcade Physics) + TypeScript + Vite. Чистая игровая логика (урон, гео, FSM) — отдельные модули без Phaser, покрыты Vitest. Уровень — ASCII-грид → Python-конвертер → Tiled JSON. Спрайты — детерминированный Python/PIL генератор. Музыка/SFX — Tone.js в рантайме.

**Tech Stack:** Phaser 3, TypeScript, Vite, Vitest, Tone.js, Python 3 + Pillow.

**Spec:** `docs/superpowers/specs/2026-07-14-hollow-knight-clone-design.md`

## Global Constraints

- Разрешение: виртуальное 640×360, zoom 2 (canvas 1280×720), `pixelArt: true`, тайл 16px
- UI-текст: английский. Код, комментарии — английский
- Управление: стрелки/WASD, Z/Space прыжок, X удар, Esc пауза. Геймпад вне скоупа
- Урон гвоздя: база 1; с амулетом Fury `Math.ceil(1 × 1.75) = 2` (постоянный эффект)
- HP игрока: 5 масок. I-frames 1300ms. Тень: 2 HP
- Коммиты: **только после явного одобрения пользователя** (глобальное правило пользователя). Формат: `feat(scope): текст на русском`
- Все константы геймплея — в `src/config.ts`, никаких магических чисел в сценах/сущностях
- Тесты Vitest — только для чистой логики (без Phaser). Геймплей — ручной плейтест
- Python-скрипты детерминированы: одинаковый ввод → байт-в-байт одинаковый вывод (без random без seed)

---

### Task 1: Каркас проекта

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`
- Create: `src/main.ts`, `src/config.ts`, `src/scenes/GameScene.ts`

**Interfaces:**
- Produces: `CONFIG` (константы), запускаемый Phaser-канвас 640×360 zoom 2

- [ ] **Step 1: Инициализация**

```bash
cd /Users/levbudko/Documents/hollow-knight-clone
npm create vite@latest . -- --template vanilla-ts
npm i phaser tone
npm i -D vitest
rm -rf src/* public/vite.svg
```

В `package.json` в scripts добавить: `"test": "vitest run"`.

- [ ] **Step 2: index.html**

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Hollow Knight Clone — King's Pass</title>
  <style>
    body { margin: 0; background: #000; display: flex; justify-content: center; align-items: center; height: 100vh; }
    canvas { image-rendering: pixelated; }
  </style>
</head>
<body>
  <script type="module" src="/src/main.ts"></script>
</body>
</html>
```

- [ ] **Step 3: src/config.ts**

```ts
export const CONFIG = {
  WIDTH: 640,
  HEIGHT: 360,
  TILE: 16,
  GRAVITY: 1400,
  RUN_SPEED: 200,
  JUMP_VELOCITY: -420,
  JUMP_CUT_MULT: 0.4,
  MAX_FALL_SPEED: 600,
  COYOTE_MS: 100,
  JUMP_BUFFER_MS: 100,
  NAIL_DAMAGE: 1,
  FURY_MULT: 1.75,
  NAIL_ACTIVE_MS: 150,
  NAIL_COOLDOWN_MS: 400,
  NAIL_RECOIL: 130,
  POGO_VELOCITY: -420,
  PLAYER_MAX_HP: 5,
  IFRAMES_MS: 1300,
  KNOCKBACK_X: 180,
  KNOCKBACK_Y: -150,
  ENEMY_KNOCKBACK: 140,
  CRAWLID_HP: 2,
  CRAWLID_SPEED: 40,
  CRAWLID_GEO: 3,
  VENGEFLY_HP: 2,
  VENGEFLY_SPEED: 70,
  VENGEFLY_AGGRO: 150,
  VENGEFLY_GEO: 3,
  SHADE_HP: 2,
  SHADE_AGGRO: 120,
  SHADE_SPEED: 55,
  BREAKABLE_HP: 3,
} as const;

export const EVT = {
  HP: 'hp-changed',           // (hp: number)
  GEO: 'geo-changed',         // (carried: number)
  NOTIFY: 'notify',           // (text: string)
  PLAYER_DIED: 'player-died', // ()
  LEVEL_END: 'level-end',     // (stats: { geo: number; timeMs: number })
  PAUSE: 'pause-toggled',     // (paused: boolean)
} as const;
```

- [ ] **Step 4: src/scenes/GameScene.ts (заглушка)**

```ts
import Phaser from 'phaser';

export class GameScene extends Phaser.Scene {
  constructor() { super('game'); }
  create() {
    this.add.text(320, 180, 'King\'s Pass', { fontSize: '16px', color: '#e8eef2' }).setOrigin(0.5);
  }
}
```

- [ ] **Step 5: src/main.ts**

```ts
import Phaser from 'phaser';
import { CONFIG } from './config';
import { GameScene } from './scenes/GameScene';

new Phaser.Game({
  type: Phaser.AUTO,
  width: CONFIG.WIDTH,
  height: CONFIG.HEIGHT,
  zoom: 2,
  pixelArt: true,
  backgroundColor: '#0d1420',
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: CONFIG.GRAVITY } } },
  scene: [GameScene],
});
```

- [ ] **Step 6: Проверка**

Run: `npm run dev`, открыть браузер.
Expected: тёмный канвас 1280×720, текст "King's Pass". Консоль без ошибок.

- [ ] **Step 7: Commit (после одобрения пользователя)**

```bash
git init && git add -A
git commit -m "feat(core): каркас проекта Vite + TypeScript + Phaser"
```

---

### Task 2: Чистая логика — урон, гео, FSM игрока

**Files:**
- Create: `src/logic/damage.ts`, `src/logic/geo.ts`, `src/logic/playerFsm.ts`
- Test: `src/logic/damage.test.ts`, `src/logic/geo.test.ts`, `src/logic/playerFsm.test.ts`

**Interfaces:**
- Consumes: `CONFIG` из Task 1
- Produces:
  - `nailDamage(hasFury: boolean): number`
  - `class GeoState { carried; shadeGeo; shadeAlive; collect(n); onDeath(); onShadeKilled(): number }`
  - `type PlayerState = 'idle'|'run'|'jump'|'fall'|'hurt'|'dead'`
  - `nextState(s: PlayerState, i: FsmInput): PlayerState`

- [ ] **Step 1: Тесты урона (failing)**

`src/logic/damage.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { nailDamage } from './damage';

describe('nailDamage', () => {
  it('base damage is 1 without fury', () => expect(nailDamage(false)).toBe(1));
  it('fury multiplies by 1.75 and ceils: 2', () => expect(nailDamage(true)).toBe(2));
});
```

- [ ] **Step 2: Run — verify fail**

Run: `npm test`
Expected: FAIL — `Cannot find module './damage'`

- [ ] **Step 3: src/logic/damage.ts**

```ts
import { CONFIG } from '../config';

export function nailDamage(hasFury: boolean): number {
  const base = CONFIG.NAIL_DAMAGE;
  return hasFury ? Math.ceil(base * CONFIG.FURY_MULT) : base;
}
```

- [ ] **Step 4: Тесты гео (failing)**

`src/logic/geo.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { GeoState } from './geo';

describe('GeoState', () => {
  it('collect accumulates', () => {
    const g = new GeoState();
    g.collect(3); g.collect(2);
    expect(g.carried).toBe(5);
  });
  it('death moves carried to shade', () => {
    const g = new GeoState();
    g.collect(10); g.onDeath();
    expect(g.carried).toBe(0);
    expect(g.shadeGeo).toBe(10);
    expect(g.shadeAlive).toBe(true);
  });
  it('killing shade returns geo', () => {
    const g = new GeoState();
    g.collect(10); g.onDeath();
    expect(g.onShadeKilled()).toBe(10);
    expect(g.shadeAlive).toBe(false);
    expect(g.shadeGeo).toBe(0);
  });
  it('dying with live shade loses old geo forever', () => {
    const g = new GeoState();
    g.collect(10); g.onDeath();   // shade holds 10
    g.collect(4); g.onDeath();    // old 10 lost, shade holds 4
    expect(g.shadeGeo).toBe(4);
  });
});
```

- [ ] **Step 5: src/logic/geo.ts**

```ts
export class GeoState {
  carried = 0;
  shadeGeo = 0;
  shadeAlive = false;

  collect(n: number) { this.carried += n; }

  onDeath() {
    this.shadeGeo = this.carried; // old shade's geo (if any) is overwritten = lost forever
    this.carried = 0;
    this.shadeAlive = true;
  }

  onShadeKilled(): number {
    const g = this.shadeGeo;
    this.shadeGeo = 0;
    this.shadeAlive = false;
    return g;
  }
}
```

- [ ] **Step 6: Тесты FSM (failing)**

`src/logic/playerFsm.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { nextState, type FsmInput } from './playerFsm';

const base: FsmInput = { onGround: true, vy: 0, moving: false, hurt: false, dead: false };

describe('player FSM', () => {
  it('idle -> run when moving', () => expect(nextState('idle', { ...base, moving: true })).toBe('run'));
  it('run -> idle when stopped', () => expect(nextState('run', base)).toBe('idle'));
  it('grounded -> fall when airborne and falling', () =>
    expect(nextState('run', { ...base, onGround: false, vy: 100 })).toBe('fall'));
  it('airborne rising = jump', () =>
    expect(nextState('idle', { ...base, onGround: false, vy: -300 })).toBe('jump'));
  it('jump -> fall at apex', () =>
    expect(nextState('jump', { ...base, onGround: false, vy: 10 })).toBe('fall'));
  it('fall -> idle on landing', () => expect(nextState('fall', base)).toBe('idle'));
  it('hurt overrides everything except dead', () =>
    expect(nextState('run', { ...base, hurt: true })).toBe('hurt'));
  it('dead is terminal', () => expect(nextState('hurt', { ...base, dead: true })).toBe('dead'));
});
```

- [ ] **Step 7: src/logic/playerFsm.ts**

```ts
export type PlayerState = 'idle' | 'run' | 'jump' | 'fall' | 'hurt' | 'dead';

export interface FsmInput {
  onGround: boolean;
  vy: number;
  moving: boolean;
  hurt: boolean;
  dead: boolean;
}

export function nextState(s: PlayerState, i: FsmInput): PlayerState {
  if (i.dead) return 'dead';
  if (s === 'dead') return 'dead';
  if (i.hurt) return 'hurt';
  if (s === 'hurt') return 'hurt'; // released externally when knockback timer ends
  if (!i.onGround) return i.vy < 0 ? 'jump' : 'fall';
  return i.moving ? 'run' : 'idle';
}
```

Примечание: выход из `hurt` — внешний таймер в Player.ts сбрасывает флаг и переводит в `idle` (FSM намеренно держит `hurt`, пока флаг не снят).

- [ ] **Step 8: Run — verify pass**

Run: `npm test`
Expected: PASS, 14 tests.

- [ ] **Step 9: Commit (после одобрения)**

```bash
git add src/logic && git commit -m "feat(logic): урон гвоздя, состояние гео, FSM игрока с тестами"
```

---

### Task 3: Пайплайн уровня — ASCII → Tiled JSON

**Files:**
- Create: `tools/level.txt` (черновик уровня), `tools/build_tilemap.py`, `tools/test_build_tilemap.py`
- Create: `assets/tilemaps/kings-pass.json` (генерируется)

**Interfaces:**
- Produces: `assets/tilemaps/kings-pass.json` — Tiled JSON: тайл-слои `terrain`, `spikes`; объектный слой `objects` c типами `player`, `crawlid`, `vengefly`, `breakable`, `charm`, `exit`
- Легенда грида: `#` terrain, `^` шипы, `.` пусто, `P` старт, `C` Crawlid, `V` Vengefly, `B` разрушаемая стена, `A` амулет, `E` выход
- Тайлсет: `cave-tiles.png`, 16px, firstgid=1. GID 1–16 — terrain по 4-битной маске соседей (bit0=верх, bit1=право, bit2=низ, bit3=лево; gid = 1 + mask), GID 17 — шип

- [ ] **Step 1: Черновик уровня tools/level.txt**

Черновик для разработки (все механики на малой площади). Финальная геометрия — Task 15.

```
############################################################
#..........................................................#
#..P........................................................#
#####..######..............................................#
#...........#....................V.........................#
#...........#..............................................#
#....C......#####....C.......#####.....B....A...............#
############....#############....#####.####################.#
#...............^^^^^........#.......#.^^^^^^^#.............#
#...........#################.......#.########.............#
#...C.......#........................#......................#
#############........................#............E.........#
#....................................########################
##############^^^^^^^^^###############......................#
############################################################
```

(Точное содержимое подгоняется при выполнении — главное, чтобы присутствовали все символы легенды и был проходимый путь.)

- [ ] **Step 2: Тест конвертера (failing)**

`tools/test_build_tilemap.py`:

```python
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
    # top-left corner '#': neighbors right(#) + down(#) -> mask 0b0110=6 -> gid 7
    assert terrain["data"][0] == 7
    # empty cell -> 0
    assert terrain["data"][1 * 5 + 2] == 0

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
```

- [ ] **Step 3: Run — verify fail**

Run: `cd tools && python3 test_build_tilemap.py`
Expected: FAIL — `ModuleNotFoundError: No module named 'build_tilemap'`

- [ ] **Step 4: tools/build_tilemap.py**

```python
"""ASCII grid -> Tiled JSON. Usage: python3 build_tilemap.py [level.txt] [out.json]"""
import json, sys, os

TILE = 16
SOLID = {"#", "B"}  # breakable counts as solid neighbor for autotiling
OBJECT_TYPES = {"P": "player", "C": "crawlid", "V": "vengefly",
                "B": "breakable", "A": "charm", "E": "exit"}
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
    return (solid(x, y-1) | solid(x+1, y) << 1 | solid(x, y+1) << 2 | solid(x-1, y) << 3)

def build_map(grid):
    h, w = len(grid), len(grid[0])
    terrain, spikes, objects = [], [], []
    for y in range(h):
        for x in range(w):
            ch = grid[y][x]
            terrain.append(1 + _mask(grid, x, y) if ch == "#" else 0)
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
            "imagewidth": TILE * 20, "imageheight": TILE, "columns": 20,
            "tilecount": 20, "tilewidth": TILE, "tileheight": TILE,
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
```

- [ ] **Step 5: Run — verify pass + генерация**

Run: `cd tools && python3 test_build_tilemap.py && python3 build_tilemap.py`
Expected: `OK`, затем `wrote ../assets/tilemaps/kings-pass.json: ...`

- [ ] **Step 6: Commit (после одобрения)**

```bash
git add tools assets && git commit -m "feat(level): конвертер ASCII-грида в Tiled JSON с автотайлингом"
```

---

### Task 4: Генератор спрайтов

**Files:**
- Create: `tools/generate_sprites.py`
- Create (генерируются): `assets/sprites/*.png`

**Interfaces:**
- Produces PNG-спрайтшиты (кадры в ряд):
  - `knight.png` — кадры 24×32: idle×4, run×6, jump×1, fall×1, hurt×2, death×4 (индексы 0–17)
  - `slash.png` — 32×32: право/верх/низ ×2 кадра каждый (индексы 0–5; лево = flipX)
  - `crawlid.png` — 24×16 ×4; `vengefly.png` — 24×24 ×4; `shade.png` — 24×32 ×4
  - `geo.png` — 8×8 ×4; `charm.png` — 16×16 ×1; `breakable.png` — 32×48: целая/треснутая ×2
  - `cave-tiles.png` — полоса 20 тайлов 16×16 (GID 1–16 terrain по маске, 17 шип, 18–20 декор)
  - `masks.png` — 12×12: полная/пустая ×2
- Палитра: фон `#0d1420`, камень `#1a2638`/`#2a3547`, маска `#e8eef2`, плащ `#1c2431`, глаза враги `#e8853a`, гео `#e3c458`, шипы `#8fa8bf`

- [ ] **Step 1: Установить Pillow**

Run: `python3 -m pip install pillow`

- [ ] **Step 2: tools/generate_sprites.py**

Полный скрипт. Каждый кадр рисуется примитивами (эллипсы/прямоугольники/полигоны) со сдвигами по фазе анимации. Ключевые требования: прозрачный фон (RGBA), палитра из констант, детерминированность.

```python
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
    # cloak (triangle-ish body)
    d.polygon([(12, y0 + 8), (5, 30), (19, 30)], fill=PAL["cloak"])
    d.polygon([(12, y0 + 8), (5, 30), (10, 30)], fill=PAL["cloak_dark"])
    if pose == "run":
        spread = 2 + round(t * 2) % 3
        d.polygon([(12, y0 + 10), (5 - spread, 30), (12, 30)], fill=PAL["cloak_dark"])
    # head
    head_c = PAL["mask_shade"] if pose == "hurt" else PAL["mask"]
    d.ellipse([4, y0, 20, y0 + 13], fill=head_c)
    # horns
    d.polygon([(6, y0 + 3), (2, y0 - 5), (8, y0 + 1)], fill=head_c)
    d.polygon([(18, y0 + 3), (22, y0 - 5), (16, y0 + 1)], fill=head_c)
    # eyes (closed line when death)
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
    if direction == "side":   # arc opening to the right
        d.arc([2, 2, 30, 30], -70, 70, fill=PAL["white"], width=wd)
    elif direction == "up":
        d.arc([2, 2, 30, 30], 160, 20, fill=PAL["white"], width=wd)
    else:                     # down
        d.arc([2, 2, 30, 30], -20, 200, fill=PAL["white"], width=wd)
    return img

def crawlid_frame(t):
    img, d = frame(24, 16)
    step = round(t * 2) % 2
    d.ellipse([2, 3, 22, 13], fill=PAL["cloak"])
    d.ellipse([14, 2, 23, 11], fill=PAL["mask_shade"])  # shell/head
    d.ellipse([17, 4, 20, 8], fill=PAL["orange"])       # eye
    for i in range(3):                                   # legs
        x = 4 + i * 5 + step
        d.line([x, 12, x - 1, 15], fill=PAL["cloak_dark"], width=1)
    return img

def vengefly_frame(t):
    img, d = frame(24, 24)
    flap = round(t * 2) % 2
    wy = 2 if flap else 6
    d.polygon([(6, 10), (1, wy), (10, 8)], fill=PAL["mask_shade"])   # wings
    d.polygon([(18, 10), (23, wy), (14, 8)], fill=PAL["mask_shade"])
    d.ellipse([6, 7, 18, 19], fill=PAL["cloak"])                     # body
    d.ellipse([9, 10, 15, 16], fill=PAL["orange"])                   # eye
    d.ellipse([11, 12, 13, 14], fill=PAL["eye"])
    return img

def shade_frame(t):
    img, d = frame(24, 32)
    bob = round(t * 2) % 2
    y0 = 4 + bob
    d.polygon([(12, y0 + 6), (4, 30), (8, 26), (12, 31), (16, 26), (20, 30)],
              fill=PAL["shade"])                                     # ragged cloak
    d.ellipse([5, y0, 19, y0 + 12], fill=PAL["shade"])
    d.ellipse([8, y0 + 4, 11, y0 + 9], fill=PAL["shade_eye"])        # glowing eyes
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
    d.rectangle([2, 0, 30, 48], fill=PAL["rock_hi"])
    d.rectangle([4, 2, 28, 46], fill=PAL["rock"])
    if cracked:
        d.line([16, 4, 10, 20, 20, 30, 12, 44], fill=PAL["rock_lo"], width=2)
        d.line([8, 10, 16, 24], fill=PAL["rock_lo"], width=1)
    return img

def tile(mask=None, kind="terrain"):
    img, d = frame(16, 16)
    if kind == "terrain":
        d.rectangle([0, 0, 16, 16], fill=PAL["rock"])
        if not mask & 1: d.rectangle([0, 0, 16, 1], fill=PAL["rock_hi"])   # open top -> highlight
        if not mask & 2: d.rectangle([14, 0, 16, 16], fill=PAL["rock_lo"])
        if not mask & 4: d.rectangle([0, 14, 16, 16], fill=PAL["rock_lo"])
        if not mask & 8: d.rectangle([0, 0, 1, 16], fill=PAL["rock_hi"])
        d.point([(3, 5), (9, 11), (12, 3)], fill=PAL["rock_hi"])           # texture specks
    elif kind == "spike":
        for i in range(4):
            d.polygon([(i * 4, 16), (i * 4 + 2, 6), (i * 4 + 4, 16)], fill=PAL["spike"])
    elif kind == "deco":
        d.point([(4, 4), (10, 9), (13, 2), (2, 12)], fill=PAL["rock_hi"])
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
    print("sprites written to", OUT)

if __name__ == "__main__":
    main()
```

- [ ] **Step 3: Генерация + визуальная проверка**

Run: `cd tools && python3 generate_sprites.py && open ../assets/sprites`
Expected: 10 PNG. Открыть глазами: рыцарь читается (белая рогатая голова, тёмный плащ), тайлы стыкуются.

- [ ] **Step 4: Commit (после одобрения)**

```bash
git add tools/generate_sprites.py assets/sprites && git commit -m "feat(sprites): генератор пиксель-арт спрайтшитов"
```

---

### Task 5: BootScene, рендер уровня, камера

**Files:**
- Create: `src/scenes/BootScene.ts`, `src/level/LevelLoader.ts`
- Modify: `src/scenes/GameScene.ts`, `src/main.ts`

**Interfaces:**
- Consumes: `assets/tilemaps/kings-pass.json`, `assets/sprites/*.png`
- Produces:
  - Ключи текстур: `knight`, `slash`, `crawlid`, `vengefly`, `shade`, `geo`, `charm`, `breakable`, `cave-tiles`, `masks`
  - `LevelLoader.build(scene): { terrain: TilemapLayer; spikes: TilemapLayer; objects: TiledObject[]; widthPx; heightPx }`
  - `GameScene` рендерит уровень, камера с bounds

- [ ] **Step 1: BootScene**

```ts
import Phaser from 'phaser';

const SHEETS: [string, string, number, number][] = [
  ['knight', 'knight.png', 24, 32], ['slash', 'slash.png', 32, 32],
  ['crawlid', 'crawlid.png', 24, 16], ['vengefly', 'vengefly.png', 24, 24],
  ['shade', 'shade.png', 24, 32], ['geo', 'geo.png', 8, 8],
  ['breakable', 'breakable.png', 32, 48], ['masks', 'masks.png', 12, 12],
];

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  preload() {
    const bar = this.add.rectangle(320, 180, 0, 4, 0xe8eef2);
    this.load.on('progress', (p: number) => bar.setSize(200 * p, 4));
    this.load.setPath('assets/sprites/');
    for (const [key, file, w, h] of SHEETS)
      this.load.spritesheet(key, file, { frameWidth: w, frameHeight: h });
    this.load.image('cave-tiles', 'cave-tiles.png');
    this.load.image('charm', 'charm.png');
    this.load.tilemapTiledJSON('kings-pass', '../tilemaps/kings-pass.json');
  }
  create() { this.scene.start('game'); }
}
```

`assets/` должен раздаваться Vite: переместить `assets/` в `public/assets/` ИЛИ добавить в `vite.config.ts` `publicDir`. Решение: держать исходники в `assets/`, а в `vite.config.ts`:

```ts
import { defineConfig } from 'vite';
export default defineConfig({ publicDir: 'assets', build: { assetsDir: '.' } });
```

и пути загрузки `sprites/...`, `tilemaps/kings-pass.json` (без префикса `assets/`). В BootScene: `this.load.setPath('sprites/')`, тайлмапа — `this.load.tilemapTiledJSON('kings-pass', 'tilemaps/kings-pass.json')`.

- [ ] **Step 2: LevelLoader**

```ts
import Phaser from 'phaser';

export interface LevelData {
  map: Phaser.Tilemaps.Tilemap;
  terrain: Phaser.Tilemaps.TilemapLayer;
  spikes: Phaser.Tilemaps.TilemapLayer;
  objects: Phaser.Types.Tilemaps.TiledObject[];
  widthPx: number;
  heightPx: number;
}

export function buildLevel(scene: Phaser.Scene): LevelData {
  const map = scene.make.tilemap({ key: 'kings-pass' });
  const tiles = map.addTilesetImage('cave', 'cave-tiles')!;
  const terrain = map.createLayer('terrain', tiles)!;
  const spikes = map.createLayer('spikes', tiles)!;
  terrain.setCollisionBetween(1, 16);
  spikes.setCollisionBetween(17, 17); // for overlap detection only
  const objects = map.getObjectLayer('objects')!.objects;
  return { map, terrain, spikes, objects,
    widthPx: map.widthInPixels, heightPx: map.heightInPixels };
}
```

- [ ] **Step 3: GameScene рендерит уровень**

```ts
import Phaser from 'phaser';
import { buildLevel, type LevelData } from '../level/LevelLoader';

export class GameScene extends Phaser.Scene {
  level!: LevelData;
  constructor() { super('game'); }
  create() {
    this.level = buildLevel(this);
    this.physics.world.setBounds(0, 0, this.level.widthPx, this.level.heightPx);
    this.cameras.main.setBounds(0, 0, this.level.widthPx, this.level.heightPx);
  }
}
```

В `main.ts` scene: `[BootScene, GameScene]`.

- [ ] **Step 4: Проверка**

Run: `npm run dev`
Expected: уровень отрисован тайлами, шипы видны, консоль чистая.

- [ ] **Step 5: Commit (после одобрения)**

```bash
git add src assets vite.config.ts && git commit -m "feat(level): загрузка и рендер тайлмапы King's Pass"
```

---

### Task 6: Игрок — движение, прыжки, анимации

**Files:**
- Create: `src/entities/Player.ts`
- Modify: `src/scenes/GameScene.ts`

**Interfaces:**
- Consumes: `nextState`/`PlayerState` (Task 2), `CONFIG`, `EVT`
- Produces: `class Player extends Phaser.Physics.Arcade.Sprite`:
  - `constructor(scene, x, y)` — регистрирует анимации, физтело 14×24
  - `update(time, delta)` — движение/FSM/анимации
  - публичные поля: `state: PlayerState`, `facing: 1 | -1`
  - `keys` — объект курсоров/WASD/Z/X (создаёт сам)
  - методы для будущих задач: `takeDamage(fromX: number)` (Task 10), `pogo()` (Task 7) — здесь заглушки НЕ создавать, добавятся в своих задачах

- [ ] **Step 1: Player.ts**

```ts
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { nextState, type PlayerState } from '../logic/playerFsm';

export class Player extends Phaser.Physics.Arcade.Sprite {
  state: PlayerState = 'idle';
  facing: 1 | -1 = 1;
  hurtFlag = false;
  deadFlag = false;
  private lastGroundedAt = 0;
  private jumpBufferedAt = -Infinity;
  keys!: {
    left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key;
    jump: Phaser.Input.Keyboard.Key; jump2: Phaser.Input.Keyboard.Key;
    attack: Phaser.Input.Keyboard.Key;
  };

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'knight', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setBodySize(14, 24).setOffset(5, 8);
    this.setMaxVelocity(CONFIG.RUN_SPEED, CONFIG.MAX_FALL_SPEED);
    const K = Phaser.Input.Keyboard.KeyCodes;
    const kb = scene.input.keyboard!;
    this.keys = {
      left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT),
      up: kb.addKey(K.UP), down: kb.addKey(K.DOWN),
      jump: kb.addKey(K.Z), jump2: kb.addKey(K.SPACE), attack: kb.addKey(K.X),
    };
    kb.addKeys('W,A,S,D'); // aliases handled in readInput
    this.createAnims();
    this.play('knight-idle');
  }

  private createAnims() {
    const a = this.scene.anims;
    if (a.exists('knight-idle')) return;
    a.create({ key: 'knight-idle', frames: a.generateFrameNumbers('knight', { start: 0, end: 3 }), frameRate: 6, repeat: -1 });
    a.create({ key: 'knight-run', frames: a.generateFrameNumbers('knight', { start: 4, end: 9 }), frameRate: 12, repeat: -1 });
    a.create({ key: 'knight-jump', frames: [{ key: 'knight', frame: 10 }], frameRate: 1 });
    a.create({ key: 'knight-fall', frames: [{ key: 'knight', frame: 11 }], frameRate: 1 });
    a.create({ key: 'knight-hurt', frames: a.generateFrameNumbers('knight', { start: 12, end: 13 }), frameRate: 8 });
    a.create({ key: 'knight-death', frames: a.generateFrameNumbers('knight', { start: 14, end: 17 }), frameRate: 6 });
  }

  private readInput() {
    const kb = this.scene.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    const down = (k: number) => kb.keys[k]?.isDown ?? false;
    return {
      left: this.keys.left.isDown || down(K.A),
      right: this.keys.right.isDown || down(K.D),
      up: this.keys.up.isDown || down(K.W),
      downDir: this.keys.down.isDown || down(K.S),
      jumpDown: this.keys.jump.isDown || this.keys.jump2.isDown,
      jumpPressed: Phaser.Input.Keyboard.JustDown(this.keys.jump) ||
                   Phaser.Input.Keyboard.JustDown(this.keys.jump2),
    };
  }

  update(time: number) {
    if (this.deadFlag) return;
    const body = this.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down;
    const inp = this.readInput();

    if (onGround) this.lastGroundedAt = time;
    if (inp.jumpPressed) this.jumpBufferedAt = time;

    if (this.state !== 'hurt') {
      // horizontal: instant accel/stop, HK-style
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      this.setVelocityX(dir * CONFIG.RUN_SPEED);
      if (dir !== 0) { this.facing = dir as 1 | -1; this.setFlipX(dir < 0); }

      // jump: coyote + buffer
      const canCoyote = time - this.lastGroundedAt <= CONFIG.COYOTE_MS;
      const buffered = time - this.jumpBufferedAt <= CONFIG.JUMP_BUFFER_MS;
      if (buffered && canCoyote && body.velocity.y >= 0) {
        this.setVelocityY(CONFIG.JUMP_VELOCITY);
        this.jumpBufferedAt = -Infinity;
        this.lastGroundedAt = -Infinity;
      }
      // variable height: release cuts upward velocity
      if (!inp.jumpDown && body.velocity.y < 0)
        this.setVelocityY(body.velocity.y * CONFIG.JUMP_CUT_MULT);
    }

    const prev = this.state;
    this.state = nextState(this.state, {
      onGround, vy: body.velocity.y,
      moving: Math.abs(body.velocity.x) > 1,
      hurt: this.hurtFlag, dead: this.deadFlag,
    });
    if (this.state !== prev) this.play(`knight-${this.state}`, true);
  }
}
```

- [ ] **Step 2: GameScene — спавн игрока, коллизии, камера-follow**

В `create()` после `buildLevel`:

```ts
const spawn = this.level.objects.find(o => o.type === 'player')!;
this.player = new Player(this, spawn.x! + 8, spawn.y! + 8);
this.physics.add.collider(this.player, this.level.terrain);
this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
this.cameras.main.setDeadzone(60, 40);
```

И `update(time: number, delta: number) { this.player.update(time, delta); }`. Поле: `player!: Player`.

- [ ] **Step 3: Ручная проверка**

Run: `npm run dev`. Чеклист:
- бег влево/вправо (стрелки и AD), мгновенный стоп
- прыжок Z и Space; удержание — выше, короткое нажатие — ниже
- прыжок сразу после схода с платформы работает (coyote)
- нажатие прыжка за мгновение до приземления срабатывает (buffer)
- анимации переключаются: idle/run/jump/fall
- камера следует с деадзоной, не выходит за уровень

- [ ] **Step 4: Commit (после одобрения)**

```bash
git add src && git commit -m "feat(player): движение, прыжки с coyote time и jump buffer"
```

---

### Task 7: Гвоздь — 4 направления, recoil, pogo

**Files:**
- Create: `src/entities/NailHitbox.ts`
- Modify: `src/entities/Player.ts`, `src/scenes/GameScene.ts`

**Interfaces:**
- Consumes: `Player`, `CONFIG`, слой `spikes`
- Produces:
  - `class NailHitbox extends Phaser.GameObjects.Zone` c arcade-телом; `activate(dir: 'left'|'right'|'up'|'down')`; поля `active: boolean`, `dir`
  - `Player.attack()` — вызывается из update по X с кулдауном; `Player.pogo()` — вертикальный отскок; `Player.recoil()` — отдача от горизонтального удара
  - GameScene: overlap NailHitbox × spikes-слой → pogo

- [ ] **Step 1: NailHitbox.ts**

```ts
import Phaser from 'phaser';
import { CONFIG } from '../config';

export type NailDir = 'left' | 'right' | 'up' | 'down';
const OFFSETS: Record<NailDir, [number, number, number, number]> = {
  right: [22, 0, 30, 24], left: [-22, 0, 30, 24],
  up: [0, -24, 24, 30], down: [0, 24, 24, 30],
};

export class NailHitbox extends Phaser.GameObjects.Zone {
  active = false;
  dir: NailDir = 'right';
  private slash: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, private player: Phaser.GameObjects.Sprite) {
    super(scene, 0, 0, 30, 24);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.slash = scene.add.sprite(0, 0, 'slash', 0).setVisible(false);
  }

  activate(dir: NailDir) {
    this.dir = dir;
    this.active = true;
    const [, , w, h] = OFFSETS[dir];
    (this.body as Phaser.Physics.Arcade.Body).setSize(w, h);
    const frame = dir === 'up' ? 2 : dir === 'down' ? 4 : 0;
    this.slash.setFrame(frame).setFlipX(dir === 'left').setVisible(true);
    this.scene.time.delayedCall(CONFIG.NAIL_ACTIVE_MS / 2, () => this.slash.setFrame(frame + 1));
    this.scene.time.delayedCall(CONFIG.NAIL_ACTIVE_MS, () => {
      this.active = false;
      this.slash.setVisible(false);
    });
  }

  preUpdate() {
    const [dx, dy] = OFFSETS[this.dir];
    this.setPosition(this.player.x + dx, this.player.y + dy);
    this.slash.setPosition(this.x, this.y);
  }
}
```

(`Zone.preUpdate` не вызывается автоматически — в GameScene.update звать `this.nail.preUpdate()` вручную.)

- [ ] **Step 2: Player — attack/pogo/recoil**

Добавить в Player:

```ts
nail!: NailHitbox; // assigned by GameScene
private lastAttackAt = -Infinity;

tryAttack(time: number, inp: { up: boolean; downDir: boolean }) {
  if (time - this.lastAttackAt < CONFIG.NAIL_COOLDOWN_MS) return;
  if (!Phaser.Input.Keyboard.JustDown(this.keys.attack)) return;
  this.lastAttackAt = time;
  const onGround = (this.body as Phaser.Physics.Arcade.Body).blocked.down;
  const dir = inp.up ? 'up'
    : inp.downDir && !onGround ? 'down'
    : this.facing === 1 ? 'right' : 'left';
  this.nail.activate(dir);
}

pogo() {
  this.setVelocityY(CONFIG.POGO_VELOCITY);
  this.lastGroundedAt = -Infinity; // no coyote jump after pogo
}

recoil() {
  if (this.nail.dir === 'left') this.setVelocityX(CONFIG.NAIL_RECOIL);
  else if (this.nail.dir === 'right') this.setVelocityX(-CONFIG.NAIL_RECOIL);
}
```

В `update` после чтения input: `this.tryAttack(time, inp);`. Внимание: `readInput` уже дергает JustDown для jump — attack JustDown вызывать ровно один раз за кадр (в tryAttack, как выше).

- [ ] **Step 3: GameScene — hitbox и pogo по шипам**

```ts
this.nail = new NailHitbox(this, this.player);
this.player.nail = this.nail;
this.physics.add.overlap(this.nail, this.level.spikes, undefined, () => {
  if (this.nail.active && this.nail.dir === 'down') { this.player.pogo(); return false; }
  return false;
}, this);
```

Точнее: Arcade overlap с TilemapLayer вызывает колбэк на каждый пересечённый тайл с collision. Использовать `processCallback`, который проверяет `tile.index === 17`:

```ts
this.physics.add.overlap(this.nail, this.level.spikes, (_n, tile) => {
  const t = tile as unknown as Phaser.Tilemaps.Tile;
  if (t.index === 17 && this.nail.active && this.nail.dir === 'down') this.player.pogo();
});
```

В `update`: `this.nail.preUpdate();`

- [ ] **Step 4: Ручная проверка**

- X на земле — слэш вправо/влево по facing; X+вверх — вверх; X+вниз в воздухе — вниз
- удар вниз над шипами подбрасывает (pogo), можно скакать по шипастому полу
- кулдаун ~0.4с ощущается

- [ ] **Step 5: Commit (после одобрения)**

```bash
git add src && git commit -m "feat(combat): удар гвоздём в 4 стороны и pogo по шипам"
```

---

### Task 8: Враги — Crawlid и Vengefly

**Files:**
- Create: `src/entities/enemies/Enemy.ts`, `src/entities/enemies/Crawlid.ts`, `src/entities/enemies/Vengefly.ts`
- Modify: `src/scenes/GameScene.ts`

**Interfaces:**
- Consumes: `NailHitbox`, `nailDamage` (Task 2), `CONFIG`
- Produces:
  - `abstract class Enemy extends Phaser.Physics.Arcade.Sprite { hp; geoValue; hit(dmg, fromX); die(); }` — `die()` эмитит на сцене `'enemy-died'` с `{ x, y, geo }`
  - `enemies: Phaser.GameObjects.Group` в GameScene
  - overlap NailHitbox × enemies → урон + recoil/pogo игрока

- [ ] **Step 1: Enemy.ts**

```ts
import Phaser from 'phaser';
import { CONFIG } from '../../config';

export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  hp = 1;
  geoValue = 0;
  touchDamage = 1;
  private lastHitAt = -Infinity;

  constructor(scene: Phaser.Scene, x: number, y: number, key: string) {
    super(scene, x, y, key, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
  }

  hit(dmg: number, fromX: number): boolean {
    const now = this.scene.time.now;
    if (now - this.lastHitAt < CONFIG.NAIL_ACTIVE_MS + 50) return false; // one hit per swing
    this.lastHitAt = now;
    this.hp -= dmg;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => this.clearTint());
    const kb = Math.sign(this.x - fromX) * CONFIG.ENEMY_KNOCKBACK;
    this.setVelocityX(kb);
    if (this.hp <= 0) this.die();
    return true;
  }

  die() {
    this.scene.events.emit('enemy-died', { x: this.x, y: this.y, geo: this.geoValue });
    const p = this.scene.add.particles(this.x, this.y, 'geo', {
      speed: { min: 40, max: 90 }, lifespan: 350, quantity: 8,
      scale: { start: 0.8, end: 0 }, tint: 0xe8853a,
    });
    this.scene.time.delayedCall(400, () => p.destroy());
    this.destroy();
  }
}
```

- [ ] **Step 2: Crawlid.ts**

```ts
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { Enemy } from './Enemy';

export class Crawlid extends Enemy {
  private dir: 1 | -1 = -1;

  constructor(scene: Phaser.Scene, x: number, y: number,
              private terrain: Phaser.Tilemaps.TilemapLayer) {
    super(scene, x, y, 'crawlid');
    this.hp = CONFIG.CRAWLID_HP;
    this.geoValue = CONFIG.CRAWLID_GEO;
    this.setBodySize(20, 12).setOffset(2, 4);
    if (!scene.anims.exists('crawlid-walk'))
      scene.anims.create({ key: 'crawlid-walk',
        frames: scene.anims.generateFrameNumbers('crawlid', { start: 0, end: 3 }),
        frameRate: 8, repeat: -1 });
    this.play('crawlid-walk');
  }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (!body.blocked.down) return; // mid-knockback arc: keep momentum
    // turn at wall
    if ((this.dir === -1 && body.blocked.left) || (this.dir === 1 && body.blocked.right))
      this.dir = -this.dir as 1 | -1;
    // turn at ledge: probe tile below the leading edge
    const aheadX = this.x + this.dir * 12;
    const below = this.terrain.getTileAtWorldXY(aheadX, this.y + 14);
    if (!below) this.dir = -this.dir as 1 | -1;
    this.setVelocityX(this.dir * CONFIG.CRAWLID_SPEED);
    this.setFlipX(this.dir === 1);
  }
}
```

- [ ] **Step 3: Vengefly.ts**

```ts
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { Enemy } from './Enemy';

export class Vengefly extends Enemy {
  private home: Phaser.Math.Vector2;
  private aggro = false;

  constructor(scene: Phaser.Scene, x: number, y: number,
              private player: Phaser.GameObjects.Sprite) {
    super(scene, x, y, 'vengefly');
    this.hp = CONFIG.VENGEFLY_HP;
    this.geoValue = CONFIG.VENGEFLY_GEO;
    (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.setBodySize(18, 16).setOffset(3, 4);
    this.home = new Phaser.Math.Vector2(x, y);
    if (!scene.anims.exists('vengefly-fly'))
      scene.anims.create({ key: 'vengefly-fly',
        frames: scene.anims.generateFrameNumbers('vengefly', { start: 0, end: 3 }),
        frameRate: 10, repeat: -1 });
    this.play('vengefly-fly');
  }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (!this.active) return;
    const d = Phaser.Math.Distance.Between(this.x, this.y, this.player.x, this.player.y);
    if (d < CONFIG.VENGEFLY_AGGRO) this.aggro = true;
    if (this.aggro) {
      this.scene.physics.moveToObject(this, this.player, CONFIG.VENGEFLY_SPEED);
      this.setFlipX(this.player.x > this.x);
    } else {
      // gentle bob around home
      this.setVelocity(0, Math.sin(time / 300) * 10);
      this.setPosition(this.x, Phaser.Math.Linear(this.y, this.home.y, 0.02));
    }
  }
}
```

- [ ] **Step 4: GameScene — спавн, группы, бой**

```ts
this.enemies = this.add.group();
for (const o of this.level.objects) {
  if (o.type === 'crawlid')
    this.enemies.add(new Crawlid(this, o.x! + 12, o.y! + 8, this.level.terrain));
  if (o.type === 'vengefly')
    this.enemies.add(new Vengefly(this, o.x! + 12, o.y! + 12, this.player));
}
this.physics.add.collider(this.enemies, this.level.terrain);
this.physics.add.overlap(this.nail, this.enemies, (_n, e) => {
  if (!this.nail.active) return;
  const enemy = e as Enemy;
  const hasFury = this.registry.get('hasFury') ?? false;
  if (!enemy.hit(nailDamage(hasFury), this.player.x)) return;
  if (this.nail.dir === 'down') this.player.pogo();
  else if (this.nail.dir !== 'up') this.player.recoil();
});
```

- [ ] **Step 5: Ручная проверка**

- Crawlid ходит, разворачивается у стен и краёв
- Vengefly висит, агрится при приближении, летит на игрока
- 2 удара убивают; вспышка при попадании; частицы при смерти
- удар отбрасывает врага; горизонтальный удар отталкивает игрока (recoil); удар вниз по врагу = pogo

- [ ] **Step 6: Commit (после одобрения)**

```bash
git add src && git commit -m "feat(enemies): Crawlid и Vengefly с боем"
```

---

### Task 9: Гео — дроп, сбор, HUD

**Files:**
- Create: `src/entities/Geo.ts`, `src/scenes/UIScene.ts`
- Modify: `src/scenes/GameScene.ts`, `src/main.ts`

**Interfaces:**
- Consumes: `GeoState` (Task 2), событие `'enemy-died'`, `EVT`
- Produces:
  - `class Geo extends Phaser.Physics.Arcade.Sprite` — монета с отскоком; `static burst(scene, x, y, n, group)`
  - `GeoState` живёт в `this.registry.set('geoState', ...)` (переживает restart сцены)
  - `UIScene` — параллельная сцена: счётчик гео (маски добавятся в Task 10). Слушает `game.events` по `EVT.GEO`
  - GameScene эмитит `EVT.GEO` через `this.game.events`

- [ ] **Step 1: Geo.ts**

```ts
import Phaser from 'phaser';

export class Geo extends Phaser.Physics.Arcade.Sprite {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'geo', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setBounce(0.5).setVelocity(
      Phaser.Math.Between(-80, 80), Phaser.Math.Between(-180, -80));
    (this.body as Phaser.Physics.Arcade.Body).setDrag(60, 0);
    if (!scene.anims.exists('geo-spin'))
      scene.anims.create({ key: 'geo-spin',
        frames: scene.anims.generateFrameNumbers('geo', { start: 0, end: 3 }),
        frameRate: 8, repeat: -1 });
    this.play('geo-spin');
    scene.time.delayedCall(8000, () => this.active &&
      scene.tweens.add({ targets: this, alpha: 0, duration: 1000,
        onComplete: () => this.destroy() }));
  }

  static burst(scene: Phaser.Scene, x: number, y: number, n: number,
               group: Phaser.GameObjects.Group) {
    for (let i = 0; i < n; i++) group.add(new Geo(scene, x, y));
  }
}
```

- [ ] **Step 2: GameScene — интеграция**

В `create()`:

```ts
if (!this.registry.has('geoState')) this.registry.set('geoState', new GeoState());
const geoState = this.registry.get('geoState') as GeoState;
this.geoGroup = this.add.group();
this.physics.add.collider(this.geoGroup, this.level.terrain);
this.events.on('enemy-died', ({ x, y, geo }: { x: number; y: number; geo: number }) =>
  Geo.burst(this, x, y, geo, this.geoGroup));
this.physics.add.overlap(this.player, this.geoGroup, (_p, g) => {
  (g as Geo).destroy();
  geoState.collect(1);
  this.game.events.emit(EVT.GEO, geoState.carried);
});
this.game.events.emit(EVT.GEO, geoState.carried); // initial HUD sync
```

`this.events.on('enemy-died', ...)` — при `scene.restart` слушатели сцены очищаются сами; `game.events` слушает UIScene, там очистка в `shutdown`.

- [ ] **Step 3: UIScene**

```ts
import Phaser from 'phaser';
import { EVT } from '../config';

export class UIScene extends Phaser.Scene {
  private geoText!: Phaser.GameObjects.Text;

  constructor() { super('ui'); }

  create() {
    this.add.sprite(16, 40, 'geo', 0).setScale(1.5);
    this.geoText = this.add.text(26, 34, '0', { fontSize: '12px', color: '#e8eef2' });
    this.game.events.on(EVT.GEO, this.onGeo, this);
    this.events.once('shutdown', () =>
      this.game.events.off(EVT.GEO, this.onGeo, this));
  }

  private onGeo(n: number) { this.geoText.setText(String(n)); }
}
```

В `main.ts`: `scene: [BootScene, GameScene, UIScene]`. В BootScene `create()`: `this.scene.start('game'); this.scene.launch('ui');` — UIScene запускается параллельно один раз и живёт поверх; при рестарте GameScene UIScene не перезапускать.

- [ ] **Step 4: Ручная проверка**

Убить Crawlid → монеты разлетаются, скачут по полу, собираются касанием, счётчик растёт. Несобранные тают через ~8с.

- [ ] **Step 5: Commit (после одобрения)**

```bash
git add src && git commit -m "feat(geo): выпадение гео с врагов, сбор и счётчик"
```

---

### Task 10: Урон игроку — маски, i-frames, шипы

**Files:**
- Modify: `src/entities/Player.ts`, `src/scenes/GameScene.ts`, `src/scenes/UIScene.ts`

**Interfaces:**
- Consumes: `CONFIG`, `EVT`
- Produces:
  - `Player.hp: number`, `Player.takeDamage(fromX: number): boolean` (false если i-frames), `Player.setSafeGround()` — трекинг последней безопасной позиции, `Player.hazardRespawn()`
  - GameScene: overlap игрок×враги, игрок×шипы; эмит `EVT.HP`
  - UIScene: ряд масок, анимация потери

- [ ] **Step 1: Player — урон**

Добавить:

```ts
hp = CONFIG.PLAYER_MAX_HP;
private invulnUntil = -Infinity;
private safeGround = new Phaser.Math.Vector2();

get invulnerable() { return this.scene.time.now < this.invulnUntil; }

takeDamage(fromX: number): boolean {
  if (this.invulnerable || this.deadFlag) return false;
  this.hp--;
  this.invulnUntil = this.scene.time.now + CONFIG.IFRAMES_MS;
  this.hurtFlag = true;
  this.setVelocity(Math.sign(this.x - fromX) * CONFIG.KNOCKBACK_X, CONFIG.KNOCKBACK_Y);
  this.scene.tweens.add({ targets: this, alpha: 0.3, yoyo: true, repeat: 7,
    duration: CONFIG.IFRAMES_MS / 16 });
  this.scene.time.delayedCall(300, () => {
    this.hurtFlag = false;
    if (this.state === 'hurt') this.state = 'idle';
  });
  if (this.hp <= 0) this.deadFlag = true;
  return true;
}

trackSafeGround() {
  const body = this.body as Phaser.Physics.Arcade.Body;
  if (body.blocked.down && Math.abs(body.velocity.x) < 1)
    this.safeGround.set(this.x, this.y);
}

hazardRespawn() {
  this.setPosition(this.safeGround.x, this.safeGround.y);
  this.setVelocity(0, 0);
}
```

В `update`: звать `this.trackSafeGround()` каждый кадр. Инициализация safeGround = стартовая позиция (в конструкторе `this.safeGround.set(x, y)`).

- [ ] **Step 2: GameScene — источники урона**

```ts
this.physics.add.overlap(this.player, this.enemies, (_p, e) => {
  if (this.player.takeDamage((e as Enemy).x)) this.emitHp();
});
this.physics.add.overlap(this.player, this.level.spikes, (_p, tile) => {
  const t = tile as unknown as Phaser.Tilemaps.Tile;
  if (t.index !== 17 || this.player.invulnerable || this.player.deadFlag) return;
  if (this.player.takeDamage(this.player.x - this.player.facing)) {
    this.emitHp();
    if (this.player.hp > 0)
      this.time.delayedCall(250, () => this.player.hazardRespawn());
  }
});

private emitHp() { this.game.events.emit(EVT.HP, this.player.hp); }
```

- [ ] **Step 3: UIScene — маски**

```ts
private masks: Phaser.GameObjects.Sprite[] = [];
// in create():
for (let i = 0; i < CONFIG.PLAYER_MAX_HP; i++)
  this.masks.push(this.add.sprite(14 + i * 16, 16, 'masks', 0));
this.game.events.on(EVT.HP, this.onHp, this);
// + off in shutdown, same as EVT.GEO

private onHp(hp: number) {
  this.masks.forEach((m, i) => {
    const full = i < hp;
    if (!full && m.frame.name !== '1') {
      this.tweens.add({ targets: m, scale: 1.6, yoyo: true, duration: 90,
        onComplete: () => m.setFrame(1) });
    } else if (full) m.setFrame(0);
  });
}
```

- [ ] **Step 4: Ручная проверка**

- Контакт с врагом: −1 маска, отброс, мигание ~1.3с, повторный урон в i-frames не проходит
- Шипы: −1 маска и телепорт на последнюю безопасную землю
- Маска в HUD «лопается» (scale-твин) и гаснет

- [ ] **Step 5: Commit (после одобрения)**

```bash
git add src && git commit -m "feat(damage): урон игроку, i-frames, респавн от шипов, HUD масок"
```

---

### Task 11: Смерть и тень

**Files:**
- Create: `src/entities/Shade.ts`
- Modify: `src/scenes/GameScene.ts`, `src/scenes/UIScene.ts`

**Interfaces:**
- Consumes: `GeoState` (registry), `Player.deadFlag`, `EVT`
- Produces:
  - `class Shade extends Phaser.Physics.Arcade.Sprite { hp; hit(dmg): boolean }` — смерть тени: `scene.events.emit('shade-killed', { x, y })`
  - Registry-ключи: `shadePos: {x,y} | null`
  - Флоу смерти: анимация → `EVT.PLAYER_DIED` → фейд → `scene.restart()` → спавн тени из registry

- [ ] **Step 1: Shade.ts**

```ts
import Phaser from 'phaser';
import { CONFIG } from '../config';

export class Shade extends Phaser.Physics.Arcade.Sprite {
  hp = CONFIG.SHADE_HP;
  private lastHitAt = -Infinity;

  constructor(scene: Phaser.Scene, x: number, y: number,
              private player: Phaser.GameObjects.Sprite) {
    super(scene, x, y, 'shade', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.setBodySize(16, 24).setOffset(4, 4).setAlpha(0.85);
    if (!scene.anims.exists('shade-float'))
      scene.anims.create({ key: 'shade-float',
        frames: scene.anims.generateFrameNumbers('shade', { start: 0, end: 3 }),
        frameRate: 6, repeat: -1 });
    this.play('shade-float');
  }

  hit(dmg: number): boolean {
    const now = this.scene.time.now;
    if (now - this.lastHitAt < CONFIG.NAIL_ACTIVE_MS + 50) return false;
    this.lastHitAt = now;
    this.hp -= dmg;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => this.clearTint());
    if (this.hp <= 0) {
      this.scene.events.emit('shade-killed', { x: this.x, y: this.y });
      this.destroy();
      return true;
    }
    return true;
  }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (!this.active) return;
    const d = Phaser.Math.Distance.Between(this.x, this.y, this.player.x, this.player.y);
    if (d < CONFIG.SHADE_AGGRO)
      this.scene.physics.moveToObject(this, this.player, CONFIG.SHADE_SPEED);
    else this.setVelocity(0, Math.sin(time / 400) * 8);
  }
}
```

- [ ] **Step 2: GameScene — флоу смерти**

В `create()` (после игрока):

```ts
const shadePos = this.registry.get('shadePos') as { x: number; y: number } | null;
if (shadePos && geoState.shadeAlive) {
  this.shade = new Shade(this, shadePos.x, shadePos.y, this.player);
  this.physics.add.overlap(this.nail, this.shade, () => {
    if (!this.nail.active || !this.shade?.active) return;
    const hasFury = this.registry.get('hasFury') ?? false;
    if (this.shade.hit(nailDamage(hasFury))) {
      if (this.nail.dir === 'down') this.player.pogo();
      else if (this.nail.dir !== 'up') this.player.recoil();
    }
  });
  this.physics.add.overlap(this.player, this.shade, () => {
    if (this.shade?.active && this.player.takeDamage(this.shade.x)) this.emitHp();
  });
}
this.events.on('shade-killed', ({ x, y }: { x: number; y: number }) => {
  const recovered = geoState.onShadeKilled();
  this.registry.set('shadePos', null);
  Geo.burst(this, x, y, recovered, this.geoGroup);
});
```

В `update()` — детект смерти (однократно):

```ts
if (this.player.deadFlag && !this.dying) {
  this.dying = true;
  this.player.play('knight-death');
  this.player.setVelocity(0, 0);
  (this.player.body as Phaser.Physics.Arcade.Body).setEnable(false);
  this.game.events.emit(EVT.PLAYER_DIED);
  const geoState = this.registry.get('geoState') as GeoState;
  geoState.onDeath();
  this.registry.set('shadePos', { x: this.player.x, y: this.player.y });
  this.game.events.emit(EVT.GEO, 0);
  this.cameras.main.fadeOut(900, 0, 0, 0);
  this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart());
}
```

Поле `private dying = false;` — сбрасывается само при restart (новый инстанс полей... в Phaser сцена переиспользуется: сбросить в `create()`: `this.dying = false`). При restart враги пересоздаются из tilemap-объектов — респавн врагов автоматом.

- [ ] **Step 3: UIScene — экран смерти**

```ts
this.game.events.on(EVT.PLAYER_DIED, this.onDeath, this); // + off in shutdown

private onDeath() {
  const t = this.add.text(320, 170, 'YOU DIED', { fontSize: '24px', color: '#e8eef2' })
    .setOrigin(0.5).setAlpha(0);
  this.tweens.add({ targets: t, alpha: 1, duration: 700, yoyo: true, hold: 900,
    onComplete: () => t.destroy() });
}
```

После рестарта GameScene эмитит `EVT.HP` c полным HP и `EVT.GEO` (уже есть в create) — HUD восстанавливается. Добавить в конец `create()`: `this.emitHp()`.

- [ ] **Step 4: Ручная проверка**

- Умереть: анимация, "YOU DIED", фейд, рестарт с начала, HP полные, гео 0
- Тень висит на месте смерти, агрится, бьётся 2 ударами, возвращает гео монетами
- Умереть второй раз не убив тень: старая тень исчезла, гео потерян, новая тень держит только новый гео

- [ ] **Step 5: Commit (после одобрения)**

```bash
git add src && git commit -m "feat(death): смерть игрока, тень с возвратом гео"
```

---

### Task 12: Разрушаемая стена, комната амулета, Fury

**Files:**
- Create: `src/entities/Breakable.ts`, `src/entities/Charm.ts`
- Modify: `src/scenes/GameScene.ts`, `src/scenes/UIScene.ts`

**Interfaces:**
- Consumes: `NailHitbox`, registry (`hasFury`, `brokenWalls: string[]`, `charmTaken: boolean`), `EVT.NOTIFY`
- Produces:
  - `class Breakable extends Phaser.Physics.Arcade.Image { id: string; hp; hit(): void }` — статическое тело, 3 удара → рассыпается, id пишется в registry
  - `class Charm extends Phaser.Physics.Arcade.Image` — пикап: `hasFury=true`, `charmTaken=true`, вспышка + `EVT.NOTIFY`

- [ ] **Step 1: Breakable.ts**

```ts
import Phaser from 'phaser';
import { CONFIG } from '../config';

export class Breakable extends Phaser.Physics.Arcade.Image {
  hp = CONFIG.BREAKABLE_HP;
  id: string;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'breakable', 0);
    this.id = `wall-${Math.round(x)}-${Math.round(y)}`;
    scene.add.existing(this);
    scene.physics.add.existing(this, true); // static
  }

  hit() {
    this.hp--;
    this.scene.cameras.main.shake(60, 0.002);
    if (this.hp === 1) this.setFrame(1); // cracked
    if (this.hp <= 0) {
      const broken: string[] = this.scene.registry.get('brokenWalls') ?? [];
      this.scene.registry.set('brokenWalls', [...broken, this.id]);
      const p = this.scene.add.particles(this.x, this.y, 'cave-tiles', {
        frame: 0, speed: { min: 30, max: 100 }, lifespan: 500, quantity: 10,
        scale: { start: 0.5, end: 0 }, gravityY: 300,
      });
      this.scene.time.delayedCall(600, () => p.destroy());
      this.destroy();
    }
  }
}
```

(Частицы из `cave-tiles` — текстура-полоса; допустимо, кадр 0. Если выглядит плохо — заменить текстуру на `geo` с тинтом камня `0x2a3547`.)

- [ ] **Step 2: Charm.ts**

```ts
import Phaser from 'phaser';
import { EVT } from '../config';

export class Charm extends Phaser.Physics.Arcade.Image {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'charm');
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.tweens.add({ targets: this, y: y - 3, yoyo: true, repeat: -1, duration: 800 });
  }

  pickup() {
    this.scene.registry.set('hasFury', true);
    this.scene.registry.set('charmTaken', true);
    const flash = this.scene.add.circle(this.x, this.y, 4, 0xffffff).setDepth(10);
    this.scene.tweens.add({ targets: flash, radius: 60, alpha: 0, duration: 500,
      onComplete: () => flash.destroy() });
    this.scene.game.events.emit(EVT.NOTIFY, 'Charm acquired: Fury of the Fallen\nNail damage increased');
    this.destroy();
  }
}
```

- [ ] **Step 3: GameScene — спавн и связки**

В `create()` при обходе objects:

```ts
if (o.type === 'breakable') {
  const wall = new Breakable(this, o.x! + 16, o.y! + 24);
  const broken: string[] = this.registry.get('brokenWalls') ?? [];
  if (broken.includes(wall.id)) wall.destroy();
  else {
    this.physics.add.collider(this.player, wall);
    this.physics.add.overlap(this.nail, wall, () => {
      if (this.nail.active) { wall.hit(); this.player.recoil(); }
    });
  }
}
if (o.type === 'charm' && !this.registry.get('charmTaken')) {
  const charm = new Charm(this, o.x! + 8, o.y! + 8);
  this.physics.add.overlap(this.player, charm, () => charm.pickup());
}
```

Замечание: overlap с nail срабатывает каждый кадр активности — добавить в Breakable троттлинг как в Enemy.hit (поле `lastHitAt`, окно `NAIL_ACTIVE_MS + 50`). Код:

```ts
private lastHitAt = -Infinity;
hit() {
  const now = this.scene.time.now;
  if (now - this.lastHitAt < 200) return;
  this.lastHitAt = now;
  // ... rest as above
}
```

- [ ] **Step 4: UIScene — нотификация**

```ts
this.game.events.on(EVT.NOTIFY, this.onNotify, this); // + off in shutdown

private onNotify(text: string) {
  const t = this.add.text(320, 90, text, { fontSize: '12px', color: '#e8eef2',
    align: 'center' }).setOrigin(0.5).setAlpha(0);
  this.tweens.add({ targets: t, alpha: 1, duration: 400, yoyo: true, hold: 2000,
    onComplete: () => t.destroy() });
}
```

- [ ] **Step 5: Ручная проверка**

- Стена: 3 удара (трещина после 2-го), рассыпается, после смерти остаётся разрушенной
- Комната: шипастая яма перед пьедесталом проходится pogo
- Подбор амулета: вспышка, надпись, Crawlid умирает с 1 удара (урон 2)
- После смерти амулет не респавнится, эффект сохраняется

- [ ] **Step 6: Commit (после одобрения)**

```bash
git add src && git commit -m "feat(secret): разрушаемая стена и амулет Fury of the Fallen"
```

---

### Task 13: Пауза и конец уровня

**Files:**
- Modify: `src/scenes/GameScene.ts`, `src/scenes/UIScene.ts`

**Interfaces:**
- Consumes: объект `exit` из tilemap, `EVT.PAUSE`, `EVT.LEVEL_END`
- Produces: Esc — пауза/резюм (физика+анимации стоп, оверлей); зона выхода → фейд → экран "King's Pass complete" + Restart (клавиша R: полный сброс registry, restart)

- [ ] **Step 1: GameScene — пауза**

```ts
// create():
this.startedAt = this.time.now;
this.input.keyboard!.on('keydown-ESC', () => {
  if (this.levelEnded) return;
  const paused = !this.physics.world.isPaused;
  if (paused) { this.physics.pause(); this.anims.pauseAll(); this.time.paused = true; }
  else { this.physics.resume(); this.anims.resumeAll(); this.time.paused = false; }
  this.game.events.emit(EVT.PAUSE, paused);
});
```

В `update()` первой строкой: `if (this.physics.world.isPaused || this.levelEnded) return;`

- [ ] **Step 2: GameScene — выход**

В обходе objects:

```ts
if (o.type === 'exit') {
  const zone = this.add.zone(o.x! + 8, o.y! + 8, 16, 32);
  this.physics.add.existing(zone, true);
  this.physics.add.overlap(this.player, zone, () => {
    if (this.levelEnded) return;
    this.levelEnded = true;
    const geoState = this.registry.get('geoState') as GeoState;
    this.cameras.main.fadeOut(800, 0, 0, 0);
    this.game.events.emit(EVT.LEVEL_END,
      { geo: geoState.carried, timeMs: this.time.now - this.startedAt });
  });
}
```

Поля: `private startedAt = 0; private levelEnded = false;` — сброс в `create()`.

- [ ] **Step 3: UIScene — оверлеи паузы и финала**

```ts
// create():
this.game.events.on(EVT.PAUSE, this.onPause, this);
this.game.events.on(EVT.LEVEL_END, this.onEnd, this);
// + off both in shutdown

private pauseOverlay?: Phaser.GameObjects.Container;

private onPause(paused: boolean) {
  if (!paused) { this.pauseOverlay?.destroy(); this.pauseOverlay = undefined; return; }
  this.pauseOverlay = this.add.container(0, 0, [
    this.add.rectangle(320, 180, 640, 360, 0x000000, 0.6),
    this.add.text(320, 170, 'PAUSED', { fontSize: '20px', color: '#e8eef2' }).setOrigin(0.5),
    this.add.text(320, 200, 'Esc to resume', { fontSize: '11px', color: '#8fa8bf' }).setOrigin(0.5),
  ]);
}

private onEnd({ geo, timeMs }: { geo: number; timeMs: number }) {
  const secs = Math.round(timeMs / 1000);
  this.add.container(0, 0, [
    this.add.rectangle(320, 180, 640, 360, 0x000000, 0.85),
    this.add.text(320, 140, "King's Pass complete", { fontSize: '20px', color: '#e8eef2' }).setOrigin(0.5),
    this.add.text(320, 180, `Geo collected: ${geo}\nTime: ${secs}s`,
      { fontSize: '12px', color: '#8fa8bf', align: 'center' }).setOrigin(0.5),
    this.add.text(320, 230, 'Press R to restart', { fontSize: '11px', color: '#e8eef2' }).setOrigin(0.5),
  ]);
  this.input.keyboard!.once('keydown-R', () => {
    this.registry.set('geoState', undefined);
    this.registry.set('shadePos', null);
    this.registry.set('hasFury', false);
    this.registry.set('charmTaken', false);
    this.registry.set('brokenWalls', []);
    this.scene.stop('game');
    this.scene.start('game');
    this.scene.restart(); // reset UI itself
  });
}
```

(registry общий для всех сцен — `this.registry` в UIScene тот же объект.) GameScene create: `if (!this.registry.has('geoState') || !this.registry.get('geoState'))` — учесть сброс `undefined`.

- [ ] **Step 4: Ручная проверка**

- Esc: всё замирает (враги, монеты, анимации, таймеры), оверлей; Esc снова — продолжение
- Дойти до выхода: фейд, экран итогов, R — полный сброс (гео 0, амулет заново, стена целая)

- [ ] **Step 5: Commit (после одобрения)**

```bash
git add src && git commit -m "feat(flow): пауза и завершение уровня"
```

---

### Task 14: Аудио — эмбиент и SFX

**Files:**
- Create: `src/audio/AudioEngine.ts`
- Modify: `src/scenes/GameScene.ts`, `src/entities/Player.ts` (вызовы SFX)

**Interfaces:**
- Consumes: Tone.js
- Produces: синглтон `audio`:
  - `audio.init()` — идемпотентный, зовётся по первому keydown (autoplay policy)
  - `audio.startMusic()` — эмбиент-луп
  - SFX: `audio.swing() / hitEnemy() / jump() / land() / hurt() / enemyDie() / geoPickup() / wallBreak() / playerDie() / shadeBurst() / charmPickup()`

- [ ] **Step 1: AudioEngine.ts**

```ts
import * as Tone from 'tone';

class AudioEngine {
  private ready = false;

  async init() {
    if (this.ready) return;
    await Tone.start();
    this.ready = true;
    this.startMusic();
  }

  private startMusic() {
    const reverb = new Tone.Reverb({ decay: 8, wet: 0.5 }).toDestination();
    // slow melancholy piano, D minor
    const piano = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.02, decay: 1.5, sustain: 0.1, release: 2 },
      volume: -14,
    }).connect(reverb);
    const melody = ['D4', null, 'F4', null, 'A4', null, 'E4', null,
                    'D4', null, 'C4', null, 'D4', null, null, null];
    new Tone.Sequence((t, n) => { if (n) piano.triggerAttackRelease(n, '2n', t); },
      melody, '2n').start(0);
    // low pad drone
    const pad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' }, volume: -22,
      envelope: { attack: 4, release: 6, sustain: 0.8 },
    }).connect(reverb);
    new Tone.Loop(t => pad.triggerAttackRelease(['D2', 'A2'], '2m', t), '2m').start(0);
    // sparse water drips
    const drip = new Tone.MetalSynth({ volume: -26,
      envelope: { attack: 0.001, decay: 0.3, release: 0.1 } }).connect(reverb);
    new Tone.Loop(t => { if (Math.random() < 0.4) drip.triggerAttackRelease('C6', '32n', t); },
      '1n').start('4n');
    Tone.getTransport().bpm.value = 60;
    Tone.getTransport().start();
  }

  private blip(freq: number, dur = 0.08, type: OscillatorType = 'square', vol = -18) {
    if (!this.ready) return;
    const s = new Tone.Synth({ oscillator: { type }, volume: vol,
      envelope: { attack: 0.001, decay: dur, sustain: 0, release: 0.02 } }).toDestination();
    s.triggerAttackRelease(freq, dur);
    setTimeout(() => s.dispose(), (dur + 0.2) * 1000);
  }

  private noise(dur = 0.1, vol = -16) {
    if (!this.ready) return;
    const n = new Tone.NoiseSynth({ volume: vol,
      envelope: { attack: 0.001, decay: dur, sustain: 0 } }).toDestination();
    n.triggerAttackRelease(dur);
    setTimeout(() => n.dispose(), (dur + 0.2) * 1000);
  }

  swing() { this.noise(0.06, -20); }
  hitEnemy() { this.blip(220, 0.06, 'square', -14); this.noise(0.05, -18); }
  jump() { this.blip(330, 0.05, 'sine', -22); }
  land() { this.noise(0.04, -26); }
  hurt() { this.blip(110, 0.2, 'sawtooth', -12); }
  enemyDie() { this.blip(160, 0.15, 'square', -14); this.noise(0.12, -14); }
  geoPickup() { this.blip(880, 0.05, 'sine', -20); this.blip(1320, 0.05, 'sine', -22); }
  wallBreak() { this.noise(0.3, -10); }
  playerDie() { this.blip(90, 0.6, 'sawtooth', -10); }
  shadeBurst() { this.blip(440, 0.3, 'sine', -14); }
  charmPickup() { this.blip(660, 0.1, 'sine', -14); this.blip(990, 0.15, 'sine', -14); }
}

export const audio = new AudioEngine();
```

Примечание: `Math.random` в дрипах — ок (не влияет на геймплей/тесты).

- [ ] **Step 2: Подключение**

GameScene `create()`:

```ts
this.input.keyboard!.once('keydown', () => audio.init());
```

Вызовы по местам: `audio.swing()` в `NailHitbox.activate`; `audio.jump()` при прыжке в Player; `audio.hurt()` в `takeDamage`; `audio.hitEnemy()` в `Enemy.hit`; `audio.enemyDie()` в `Enemy.die`; `audio.geoPickup()` в overlap сбора; `audio.wallBreak()` при разрушении стены; `audio.playerDie()` в death-флоу; `audio.shadeBurst()` в shade-killed; `audio.charmPickup()` в `Charm.pickup`.

- [ ] **Step 3: Ручная проверка**

Первое нажатие клавиши — музыка пошла (пиано ре-минор + низкий пад + капли). Все SFX слышны и не оглушают. Пауза музыку не останавливает — допустимо (эмбиент); если раздражает — `Tone.getTransport().pause()` в обработчике паузы.

- [ ] **Step 4: Commit (после одобрения)**

```bash
git add src && git commit -m "feat(audio): генеративный эмбиент и SFX на Tone.js"
```

---

### Task 15: Полная геометрия King's Pass + тюнинг

**Files:**
- Modify: `tools/level.txt`, `assets/tilemaps/kings-pass.json` (регенерация), `src/config.ts` (тюнинг)

**Interfaces:**
- Consumes: весь геймплей Tasks 1–14
- Produces: финальный уровень — копия King's Pass

- [ ] **Step 1: Референс**

Открыть карту King's Pass: https://hollowknight.wiki/w/King%27s_Pass (секция Map). Скриншот держать рядом.

- [ ] **Step 2: Перенос геометрии**

Переписать `tools/level.txt` по референсу, клетка ≈ 16px. Структура оригинала (сверху вниз, слева направо):

1. Стартовая площадка слева вверху (вход из-за экрана)
2. Падение в вертикальный колодец
3. Нижний коридор вправо, 2 Crawlid
4. Подъём ступенями, шипы в ямах между ступенями
5. Длинный коридор с потолочными шипами и Crawlid
6. Разрушаемая стена справа в тупике → секретная комната: шипастая яма шириной ~6 тайлов, за ней пьедестал с амулетом (возврат — pogo через яму)
7. Вертикальная шахта вверх с Vengefly ×2 и выступами
8. Верхний выход вправо-вверх (зона exit) — «в Грязьмут»

Ориентир размера: ~120×80 тайлов (1920×1280 px). Все шипастые участки проходимы: либо обход прыжком, либо pogo. Ни одна яма с шипами не глубже 2 тайлов без выхода.

- [ ] **Step 3: Регенерация и полный плейтест**

Run: `cd tools && python3 test_build_tilemap.py && python3 build_tilemap.py && cd .. && npm run dev`

Чеклист критериев завершённости (из спеки):
- [ ] ходьба, прыжки (coyote/buffer ощущаются)
- [ ] удар в 4 стороны, recoil
- [ ] убийство всех типов мобов, гео выпадает и собирается
- [ ] урон от контакта и шипов, i-frames, респавн от шипов
- [ ] смерть → тень → возврат гео; повторная смерть теряет гео
- [ ] pogo-секция по шипам проходится
- [ ] стена ломается, амулет берётся, урон растёт
- [ ] геометрия узнаваема как King's Pass (сравнить с референсом глазами)
- [ ] музыка и SFX работают
- [ ] пауза, экран смерти, экран финала, рестарт
- [ ] `npm test` зелёный, `npm run build` собирается, прод-сборка `npx vite preview` играбельна

- [ ] **Step 4: Тюнинг**

Подогнать в `config.ts` по ощущениям плейтеста: высота прыжка достаёт нужные уступы, pogo-ритм комфортен, Vengefly не слишком быстрый. Каждую правку проверять в игре.

- [ ] **Step 5: Commit (после одобрения)**

```bash
git add tools assets src && git commit -m "feat(level): финальная геометрия King's Pass и тюнинг геймплея"
```

---

## Self-Review Notes

- Spec coverage: все критерии спеки покрыты задачами (движение 6, бой 7–8, гео 9, урон/смерть 10–11, секретка 12, пауза/финал 13, аудио 14, геометрия 15, спрайты 4, браузер 1/15).
- Типы согласованы: `nailDamage(hasFury)` — Task 2, используется в 8/11; `GeoState` API един; `EVT` — единый словарь событий.
- Известные упрощения (осознанные): Vengefly летит сквозь стены к игроку (LOS-проверки нет — в King's Pass открытые пространства, приемлемо); музыка играет при паузе; частицы стены из тайл-текстуры.
