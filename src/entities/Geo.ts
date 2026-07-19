import Phaser from 'phaser';

export class Geo extends Phaser.Physics.Arcade.Sprite {
  constructor(scene: Phaser.Scene, x: number, y: number, persistent = false) {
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
    if (!persistent)
      scene.time.delayedCall(8000, () => this.active &&
        scene.tweens.add({ targets: this, alpha: 0, duration: 1000,
          onComplete: () => this.destroy() }));
  }

  static burst(scene: Phaser.Scene, x: number, y: number, n: number,
               group: Phaser.GameObjects.Group) {
    for (let i = 0; i < n; i++) group.add(new Geo(scene, x, y));
  }
}
