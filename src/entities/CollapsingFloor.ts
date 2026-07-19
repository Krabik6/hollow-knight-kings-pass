import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';

const SHAKE_MS = 350;

/** Group of floor tiles that crumbles once the player steps on it. Never restores. */
export class CollapsingFloor {
  private tiles: Phaser.Physics.Arcade.Image[] = [];
  private triggered = false;

  constructor(private scene: Phaser.Scene, private player: Phaser.GameObjects.GameObject) {}

  addTile(x: number, y: number) {
    const t = this.scene.physics.add.staticImage(x, y, 'collapse');
    this.scene.physics.add.collider(this.player, t, () => {
      const body = (this.player as Phaser.Physics.Arcade.Sprite).body as Phaser.Physics.Arcade.Body;
      if (body.blocked.down) this.trigger();
    });
    this.tiles.push(t);
  }

  get collapsed() { return this.triggered; }

  collapseInstantly() {
    this.triggered = true;
    this.tiles.forEach(t => t.destroy());
    this.tiles = [];
  }

  private trigger() {
    if (this.triggered) return;
    this.triggered = true;
    this.scene.cameras.main.shake(SHAKE_MS, 0.004);
    this.tiles.forEach(t =>
      this.scene.tweens.add({ targets: t, x: t.x + 1, yoyo: true, repeat: 10, duration: SHAKE_MS / 20 }));
    this.scene.time.delayedCall(SHAKE_MS, () => {
      audio.wallBreak();
      this.scene.registry.set('floorCollapsed', true);
      for (const t of this.tiles) {
        const p = this.scene.add.particles(t.x, t.y, 'geo', {
          speed: { min: 20, max: 70 }, lifespan: 450, quantity: 3,
          scale: { start: 0.6, end: 0 }, tint: 0x2a3547, gravityY: 400,
        });
        this.scene.time.delayedCall(500, () => p.destroy());
        t.destroy();
      }
      this.tiles = [];
    });
  }
}
