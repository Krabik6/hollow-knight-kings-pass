import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { Enemy } from './Enemy';

export class Crawlid extends Enemy {
  private dir: 1 | -1 = -1;
  private speed: number;

  constructor(scene: Phaser.Scene, x: number, y: number,
              private terrain: Phaser.Tilemaps.TilemapLayer) {
    super(scene, x, y, 'crawlid');
    this.hp = CONFIG.CRAWLID_HP;
    this.geoValue = CONFIG.CRAWLID_GEO;
    // per-spawn gait: direction and pace vary so patrols never sync up
    const h = Math.abs(Math.round(x * 31 + y * 17));
    this.dir = h % 2 === 0 ? -1 : 1;
    this.speed = CONFIG.CRAWLID_SPEED * (0.8 + (h % 5) * 0.1);
    this.setBodySize(20, 12).setOffset(2, 4);
    if (!scene.anims.exists('crawlid-walk'))
      scene.anims.create({ key: 'crawlid-walk',
        frames: scene.anims.generateFrameNumbers('crawlid', { start: 0, end: 5 }),
        frameRate: 10, repeat: -1 });
    this.play('crawlid-walk');
  }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (!this.active) return;
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (!body.blocked.down) return; // mid-knockback arc: keep momentum
    if ((this.dir === -1 && body.blocked.left) || (this.dir === 1 && body.blocked.right))
      this.dir = -this.dir as 1 | -1;
    // turn at ledge: probe tile below the leading edge
    const aheadX = this.x + this.dir * 12;
    const below = this.terrain.getTileAtWorldXY(aheadX, this.y + 14);
    if (!below || !below.collides) this.dir = -this.dir as 1 | -1;
    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir === 1);
  }
}
