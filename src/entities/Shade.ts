import Phaser from 'phaser';
import { CONFIG } from '../config';
import { audio } from '../audio/AudioEngine';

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
    this.scene.time.delayedCall(80, () => this.active && this.clearTint());
    audio.hitEnemy();
    if (this.hp <= 0) {
      audio.shadeBurst();
      this.scene.events.emit('shade-killed', { x: this.x, y: this.y });
      this.destroy();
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
