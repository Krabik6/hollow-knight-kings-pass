import Phaser from 'phaser';
import { CONFIG } from '../config';
import { audio } from '../audio/AudioEngine';
import { spawnDebris, impactFlash } from './debris';

export type WallKind = 'stone' | 'plank' | 'gate';

const WIDTH = 24;
const MAX_SCAN_TILES = 9;
const TEXTURES: Record<WallKind, string> = {
  stone: 'wall-stone', plank: 'wall-plank', gate: 'wall-gate',
};

/** Breakable wall: stretches from floor to ceiling at its marker column,
 *  shows a starter crack that grows with hits, bursts into physical debris. */
export class Breakable extends Phaser.GameObjects.TileSprite {
  hp: number;
  id: string;
  private maxHp: number;
  private crackFrames: number;
  private lastHitAt = -Infinity;
  private lastSwing = -1;
  private baseX: number;
  private crack: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, markerX: number, markerY: number,
              private kind: WallKind,
              private terrain: Phaser.Tilemaps.TilemapLayer,
              hp?: number, width = WIDTH) {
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
    super(scene, markerX, ceilY + height / 2, width, height, TEXTURES[kind]);

    this.hp = hp ?? CONFIG.BREAKABLE_HP;
    this.maxHp = this.hp;
    this.baseX = markerX;
    this.id = `wall-${Math.round(markerX)}-${Math.round(markerY)}`;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    (this.body as Phaser.Physics.Arcade.StaticBody).setSize(width, height);

    // the starter crack tells the player this wall is special;
    // the gate has its own full-size 4-stage damage sheet
    const crackKey = kind === 'gate' ? 'gate-cracks' : 'cracks';
    this.crackFrames = kind === 'gate' ? 4 : 2;
    this.crack = scene.add.sprite(this.x, this.y, crackKey, 0).setDepth(this.depth + 1);
    if (kind !== 'gate')
      this.crack.setScale(Math.max(1, width / WIDTH), Math.min(2, height / 48));
  }

  hit(fromX: number, swingId?: number) {
    if (swingId !== undefined) {
      if (swingId === this.lastSwing) return; // one hit per swing
      this.lastSwing = swingId;
    } else {
      const now = this.scene.time.now;
      if (now - this.lastHitAt < CONFIG.NAIL_ACTIVE_MS + 50) return;
      this.lastHitAt = now;
    }
    this.hp--;
    audio.hitEnemy();
    this.scene.cameras.main.shake(60, 0.002);
    impactFlash(this.scene, this.x, this.y);
    if (this.hp > 0) {
      // the crack grows with every hit: damage fraction picks the stage
      const stage = Math.round((1 - this.hp / this.maxHp) * (this.crackFrames - 1));
      this.crack.setFrame(Phaser.Math.Clamp(stage, 0, this.crackFrames - 1));
      // re-anchor before shaking so rapid hits can't accumulate drift
      this.scene.tweens.killTweensOf([this, this.crack]);
      this.setX(this.baseX);
      this.crack.setX(this.baseX);
      this.scene.tweens.add({ targets: [this, this.crack], x: `+=2`, yoyo: true,
        repeat: 2, duration: 30 });
      // a shard or two shakes loose so progress is felt
      spawnDebris(this.scene, this.terrain, {
        x: this.x + Phaser.Math.Between(-this.width / 3, this.width / 3),
        y: this.y + Phaser.Math.Between(-this.height / 4, this.height / 4),
        key: 'shards', frame: Phaser.Math.Between(0, 3),
        vx: Math.sign(this.x - fromX) * Phaser.Math.Between(30, 80),
        vy: Phaser.Math.Between(-160, -60),
        lifeMs: Phaser.Math.Between(300, 500),
      });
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
    const piecesKey = this.kind === 'plank' ? 'plank-pieces' : 'wall-pieces';
    const top = this.y - this.height / 2;
    const spread = Math.max(6, Math.round(this.width / 4));
    const rows = Math.min(8, Math.max(3, Math.round(this.height / 16)));
    for (let i = 0; i < rows; i++) {
      const py = top + (i + 0.5) * (this.height / rows);
      spawnDebris(scene, this.terrain, {
        x: this.x + Phaser.Math.Between(-spread, spread), y: py,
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
