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
      this.setVelocityX(0);
      this.setVelocityY(Math.sin(time / 300) * 10);
    }
  }
}
