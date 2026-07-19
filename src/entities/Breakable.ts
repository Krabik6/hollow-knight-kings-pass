import Phaser from 'phaser';
import { CONFIG } from '../config';
import { audio } from '../audio/AudioEngine';

export class Breakable extends Phaser.Physics.Arcade.Image {
  hp: number;
  id: string;
  private lastHitAt = -Infinity;

  constructor(scene: Phaser.Scene, x: number, y: number, hp: number = CONFIG.BREAKABLE_HP) {
    super(scene, x, y, 'breakable', 0);
    this.hp = hp;
    this.id = `wall-${Math.round(x)}-${Math.round(y)}`;
    scene.add.existing(this);
    scene.physics.add.existing(this, true); // static
  }

  hit() {
    const now = this.scene.time.now;
    if (now - this.lastHitAt < CONFIG.NAIL_ACTIVE_MS + 50) return;
    this.lastHitAt = now;
    this.hp--;
    this.scene.cameras.main.shake(60, 0.002);
    if (this.hp === 1) this.setFrame(1); // cracked
    if (this.hp <= 0) {
      audio.wallBreak();
      const broken: string[] = this.scene.registry.get('brokenWalls') ?? [];
      this.scene.registry.set('brokenWalls', [...broken, this.id]);
      const p = this.scene.add.particles(this.x, this.y, 'geo', {
        speed: { min: 30, max: 100 }, lifespan: 500, quantity: 12,
        scale: { start: 0.7, end: 0 }, tint: 0x2a3547, gravityY: 300,
      });
      this.scene.time.delayedCall(600, () => p.destroy());
      this.destroy();
    }
  }
}
