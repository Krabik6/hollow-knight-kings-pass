import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { audio } from '../../audio/AudioEngine';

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
    audio.hitEnemy();
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => this.active && this.clearTint());
    const kb = Math.sign(this.x - fromX) * CONFIG.ENEMY_KNOCKBACK;
    this.setVelocityX(kb);
    if (this.hp <= 0) this.die();
    return true;
  }

  die() {
    audio.enemyDie();
    this.scene.events.emit('enemy-died', { x: this.x, y: this.y, geo: this.geoValue });
    const p = this.scene.add.particles(this.x, this.y, 'geo', {
      speed: { min: 40, max: 90 }, lifespan: 350, quantity: 8,
      scale: { start: 0.8, end: 0 }, tint: 0xe8853a,
    });
    this.scene.time.delayedCall(400, () => p.destroy());
    this.destroy();
  }
}
