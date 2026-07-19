import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';

const WATCH_HALF_WIDTH = 14;
const WATCH_DEPTH = 220;
const SHAKE_MS = 300;

/** Hanging rock spike: shakes and drops when the player walks underneath. */
export class Stalactite extends Phaser.Physics.Arcade.Sprite {
  private mode: 'idle' | 'shaking' | 'falling' | 'broken' = 'idle';

  constructor(scene: Phaser.Scene, x: number, y: number,
              private player: Phaser.Physics.Arcade.Sprite) {
    super(scene, x, y, 'stalactite');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(10, 20).setOffset(3, 2);
  }

  get falling() { return this.mode === 'falling'; }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (!this.active || this.mode !== 'idle' || !this.player.body) return;
    const dx = Math.abs(this.player.x - this.x);
    const dy = this.player.y - this.y;
    if (dx < WATCH_HALF_WIDTH && dy > 0 && dy < WATCH_DEPTH) {
      this.mode = 'shaking';
      this.scene.tweens.add({ targets: this, x: this.x + 1.5, yoyo: true,
        repeat: 8, duration: SHAKE_MS / 18 });
      this.scene.time.delayedCall(SHAKE_MS, () => {
        if (!this.active) return;
        this.mode = 'falling';
        (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(true);
      });
    }
  }

  shatter() {
    if (this.mode === 'broken' || !this.active) return;
    this.mode = 'broken';
    audio.wallBreak();
    const p = this.scene.add.particles(this.x, this.y + 8, 'geo', {
      speed: { min: 30, max: 90 }, lifespan: 400, quantity: 8,
      scale: { start: 0.6, end: 0 }, tint: 0x8fa8bf, gravityY: 400,
    });
    this.scene.time.delayedCall(500, () => p.destroy());
    this.destroy();
  }
}
