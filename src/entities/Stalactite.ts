import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { spawnDebris, impactFlash } from './debris';

const WATCH_HALF_WIDTH = 22;
const WATCH_DEPTH = 240;
const SHAKE_MS = 120;
const FALL_BOOST = 200;

/** Hanging rock spike: drops when the player walks underneath, lands and
 *  stays as debris; a nail hit breaks it (hit while hanging knocks it down). */
export class Stalactite extends Phaser.Physics.Arcade.Sprite {
  private mode: 'idle' | 'shaking' | 'falling' | 'landed' | 'broken' = 'idle';

  constructor(scene: Phaser.Scene, x: number, y: number,
              private player: Phaser.Physics.Arcade.Sprite,
              private terrain: Phaser.Tilemaps.TilemapLayer) {
    super(scene, x, y, 'stalactite');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(10, 20).setOffset(3, 2);
  }

  get falling() { return this.mode === 'falling'; }
  get landed() { return this.mode === 'landed'; }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (!this.active || this.mode !== 'idle' || !this.player.body) return;
    const dx = Math.abs(this.player.x - this.x);
    const dy = this.player.y - this.y;
    if (dx < WATCH_HALF_WIDTH && dy > -8 && dy < WATCH_DEPTH) this.trigger();
  }

  private trigger() {
    if (this.mode !== 'idle') return;
    this.mode = 'shaking';
    this.scene.tweens.add({ targets: this, x: this.x + 1.5, yoyo: true,
      repeat: 6, duration: SHAKE_MS / 14 });
    this.scene.time.delayedCall(SHAKE_MS, () => this.drop());
  }

  private drop() {
    if (!this.active || this.mode === 'broken' || this.mode === 'landed') return;
    this.mode = 'falling';
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(true);
    body.setVelocityY(FALL_BOOST);
  }

  land() {
    if (this.mode !== 'falling' || !this.active) return;
    this.mode = 'landed';
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocity(0, 0);
    body.setImmovable(true);
    audio.land();
    this.scene.cameras.main.shake(50, 0.002);
    // small dust puff on impact
    const p = this.scene.add.particles(this.x, this.y + 10, 'geo', {
      speed: { min: 15, max: 45 }, lifespan: 250, quantity: 5,
      scale: { start: 0.4, end: 0 }, tint: 0x5c7288,
    });
    this.scene.time.delayedCall(300, () => p.destroy());
  }

  hitByNail() {
    if (!this.active) return;
    if (this.mode === 'idle' || this.mode === 'shaking') { this.drop(); return; }
    if (this.mode === 'landed') this.shatter();
  }

  shatter() {
    if (this.mode === 'broken' || !this.active) return;
    this.mode = 'broken';
    audio.wallBreak();
    const scene = this.scene;
    // shards fly away from whoever struck the blow
    const away = Math.sign(this.x - this.player.x) || 1;
    impactFlash(scene, this.x, this.y);

    // the stalactite breaks into its real sections: cap, chunk, tip
    const sections: [number, number, number][] = [[0, -7, 750], [1, 0, 700], [2, 7, 650]];
    for (const [frame, dy, life] of sections) {
      spawnDebris(scene, this.terrain, {
        x: this.x + away * frame, y: this.y + dy,
        key: 'stalactite-pieces', frame,
        vx: away * Phaser.Math.Between(20 + frame * 25, 45 + frame * 35),
        vy: Phaser.Math.Between(-220 + frame * 30, -70 - frame * 20),
        lifeMs: life,
      });
    }
    // plus a spray of small angular shards
    for (let i = 0; i < 6; i++) {
      spawnDebris(scene, this.terrain, {
        x: this.x + Phaser.Math.Between(-4, 4), y: this.y + Phaser.Math.Between(-8, 8),
        key: 'shards', frame: i % 4,
        vx: Phaser.Math.Between(-60, 60) + away * Phaser.Math.Between(30, 90),
        vy: Phaser.Math.Between(-240, -100),
        lifeMs: Phaser.Math.Between(380, 620),
      });
    }
    this.destroy();
  }
}
