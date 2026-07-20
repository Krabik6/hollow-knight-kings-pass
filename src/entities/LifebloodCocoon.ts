import Phaser from 'phaser';
import { CONFIG } from '../config';
import { audio } from '../audio/AudioEngine';
import { Lifeseed } from './enemies/Lifeseed';

/** Great sac of Lifeblood grown into a corner of the rock. One nail strike
 *  bursts it and the Lifeseeds huddled inside tumble out. */
export class LifebloodCocoon extends Phaser.Physics.Arcade.Image {
  constructor(scene: Phaser.Scene, tileX: number, tileY: number,
              public id: string,
              private player: Phaser.GameObjects.Sprite,
              private enemies: Phaser.GameObjects.Group,
              private terrain: Phaser.Tilemaps.TilemapLayer) {
    // anchored at the marker tile's top-left: it grows out of that corner
    super(scene, tileX, tileY, 'lifeblood-cocoon');
    this.setOrigin(0, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    const body = this.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(42, 42).setOffset(4, 4);
    // slow swell, as if something inside were breathing
    scene.tweens.add({ targets: this, scaleY: 1.03, scaleX: 0.98,
      duration: 2000, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  burst() {
    if (!this.active) return;
    const scene = this.scene;
    const broken: string[] = scene.registry.get('cocoonsBroken') ?? [];
    scene.registry.set('cocoonsBroken', [...broken, this.id]);
    audio.lifebloodPop();
    scene.cameras.main.shake(60, 0.003);

    const cx = this.x + this.displayWidth / 2;
    const cy = this.y + this.displayHeight / 2;
    const p = scene.add.particles(cx, cy, 'mote', {
      speed: { min: 50, max: 160 }, lifespan: 550, quantity: 20,
      scale: { start: 2.4, end: 0 }, tint: [0x60b0ea, 0xace2ff],
      gravityY: 240,
    });
    scene.time.delayedCall(600, () => p.destroy());

    // fan the brood out — one thrown left, one up, one right (plus jitter),
    // so they land in different spots and scatter instead of moving as a clump
    const n = CONFIG.LIFESEEDS_PER_COCOON;
    for (let i = 0; i < n; i++) {
      const spread = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; // -1 .. 1
      const seed = new Lifeseed(scene,
        cx + spread * 10 + Phaser.Math.Between(-3, 3),
        cy + Phaser.Math.Between(-6, 6),
        this.player, this.terrain);
      seed.launch(spread * 130 + Phaser.Math.Between(-30, 30),
        Phaser.Math.Between(-160, -70));
      this.enemies.add(seed);
    }
    this.destroy();
  }
}
