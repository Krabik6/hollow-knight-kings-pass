import Phaser from 'phaser';
import { CONFIG } from '../config';
import { audio } from '../audio/AudioEngine';
import { spawnDebris, impactFlash } from './debris';

export type WallKind = 'stone' | 'plank';

const WIDTH = 24;
const MAX_SCAN_TILES = 9;

/** Breakable wall: stretches from floor to ceiling at its marker column,
 *  shows a starter crack that grows with hits, bursts into physical debris. */
export class Breakable extends Phaser.GameObjects.TileSprite {
  hp: number;
  id: string;
  private lastHitAt = -Infinity;
  private crack: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, markerX: number, markerY: number,
              private kind: WallKind,
              private terrain: Phaser.Tilemaps.TilemapLayer,
              hp?: number) {
    // measure the opening: scan down to the floor and up to the ceiling
    const t = 16;
    let floorY = markerY + MAX_SCAN_TILES * t;
    for (let yy = markerY; yy < markerY + MAX_SCAN_TILES * t; yy += t) {
      const tile = terrain.getTileAtWorldXY(markerX, yy);
      if (tile && tile.collides) { floorY = tile.pixelY; break; }
    }
    let ceilY = floorY - 3 * t;
    for (let yy = markerY; yy > markerY - MAX_SCAN_TILES * t; yy -= t) {
      const tile = terrain.getTileAtWorldXY(markerX, yy);
      if (tile && tile.collides) { ceilY = tile.pixelY + t; break; }
    }
    const height = Math.max(2 * t, floorY - ceilY);
    const texture = kind === 'stone' ? 'wall-stone' : 'wall-plank';
    super(scene, markerX, ceilY + height / 2, WIDTH, height, texture);

    this.hp = hp ?? CONFIG.BREAKABLE_HP;
    this.id = `wall-${Math.round(markerX)}-${Math.round(markerY)}`;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    (this.body as Phaser.Physics.Arcade.StaticBody).setSize(WIDTH, height);

    // the starter crack tells the player this wall is special
    this.crack = scene.add.sprite(this.x, this.y, 'cracks', 0).setDepth(this.depth + 1);
  }

  hit(fromX: number) {
    const now = this.scene.time.now;
    if (now - this.lastHitAt < CONFIG.NAIL_ACTIVE_MS + 50) return;
    this.lastHitAt = now;
    this.hp--;
    audio.hitEnemy();
    this.scene.cameras.main.shake(60, 0.002);
    impactFlash(this.scene, this.x, this.y);
    if (this.hp > 0) {
      this.crack.setFrame(1); // the crack grows
      this.scene.tweens.add({ targets: [this, this.crack], x: `+=2`, yoyo: true,
        repeat: 2, duration: 30 });
      return;
    }
    this.breakUp(fromX);
  }

  private breakUp(fromX: number) {
    const scene = this.scene;
    const broken: string[] = scene.registry.get('brokenWalls') ?? [];
    scene.registry.set('brokenWalls', [...broken, this.id]);
    audio.wallBreak();

    const away = Math.sign(this.x - fromX) || 1;
    const piecesKey = this.kind === 'stone' ? 'wall-pieces' : 'plank-pieces';
    const top = this.y - this.height / 2;
    const rows = Math.min(8, Math.max(3, Math.round(this.height / 16)));
    for (let i = 0; i < rows; i++) {
      const py = top + (i + 0.5) * (this.height / rows);
      spawnDebris(scene, this.terrain, {
        x: this.x + Phaser.Math.Between(-6, 6), y: py,
        key: piecesKey, frame: i % 3,
        vx: away * Phaser.Math.Between(40, 110) + Phaser.Math.Between(-20, 20),
        vy: Phaser.Math.Between(-160, -40),
        lifeMs: Phaser.Math.Between(550, 800),
      });
      if (i % 2 === 0) {
        spawnDebris(scene, this.terrain, {
          x: this.x, y: py,
          key: 'shards', frame: i % 4,
          vx: away * Phaser.Math.Between(60, 140),
          vy: Phaser.Math.Between(-220, -80),
          lifeMs: Phaser.Math.Between(350, 550),
        });
      }
    }
    this.crack.destroy();
    this.destroy();
  }

  destroy(fromScene?: boolean) {
    this.crack?.destroy();
    super.destroy(fromScene);
  }
}
