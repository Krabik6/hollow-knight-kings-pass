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

/** Bright nail-hit spark at the contact point: a white flash plus sparks
 *  kicking off in all directions — the HK "star" burst when a blow lands. */
export function nailSpark(scene: Phaser.Scene, x: number, y: number) {
  const flash = scene.add.circle(x, y, 4, 0xffffff, 0.95)
    .setDepth(22).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: flash, radius: 13, alpha: 0, duration: 110,
    onComplete: () => flash.destroy() });
  const p = scene.add.particles(x, y, 'mote', {
    speed: { min: 90, max: 190 }, lifespan: 200,
    scale: { start: 0.7, end: 0 }, tint: 0xffffff,
    blendMode: 'ADD', emitting: false,
  }).setDepth(22);
  p.explode(7);
  scene.time.delayedCall(240, () => p.destroy());
}

/** Soft dust kicked up at the feet — landing puff or a running footfall. */
export function dustPuff(scene: Phaser.Scene, x: number, y: number, n = 1, spread = 5) {
  const p = scene.add.particles(x, y, 'mote', {
    speedX: { min: -spread * 6, max: spread * 6 }, speedY: { min: -36, max: -10 },
    lifespan: 340, scale: { start: 0.5, end: 0 },
    tint: 0x8a94a6, alpha: { start: 0.5, end: 0 }, emitting: false,
  }).setDepth(7);
  p.explode(n);
  scene.time.delayedCall(360, () => p.destroy());
}
