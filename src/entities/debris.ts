import Phaser from 'phaser';

export interface DebrisOpts {
  x: number; y: number;
  key: string; frame: number;
  vx: number; vy: number;
  lifeMs: number;
}

/** One physical debris piece: flies, spins, bounces off terrain, fades away. */
export function spawnDebris(scene: Phaser.Scene, terrain: Phaser.Tilemaps.TilemapLayer,
                            o: DebrisOpts) {
  const piece = scene.physics.add.image(o.x, o.y, o.key, o.frame).setDepth(8);
  const body = piece.body as Phaser.Physics.Arcade.Body;
  body.setVelocity(o.vx, o.vy);
  body.setBounce(0.35, 0.35);
  body.setDrag(30, 0);
  piece.setAngularVelocity(Phaser.Math.Between(-420, 420));
  scene.physics.add.collider(piece, terrain, () => {
    body.setAngularVelocity(body.velocity.length() < 20 ? 0 : Phaser.Math.Between(-160, 160));
  });
  scene.tweens.add({ targets: piece, alpha: 0, delay: o.lifeMs, duration: 350,
    onComplete: () => piece.destroy() });
}

/** Short subtle impact flash. */
export function impactFlash(scene: Phaser.Scene, x: number, y: number) {
  const flash = scene.add.circle(x, y, 5, 0xdde6ec, 0.8).setDepth(9);
  scene.tweens.add({ targets: flash, radius: 14, alpha: 0, duration: 130,
    onComplete: () => flash.destroy() });
}
