import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';

const SHAKE_MS = 200; // brief — the slab must give way before you can cross it

interface Options {
  stepTrigger?: boolean;   // collapse when the player stands on it
  registryKey?: string;    // persistence flag name
  texture?: string;        // solid look while intact
  crackTexture?: string;   // fracturing look during the collapse
  tall?: number;           // thickness in tiles — the slab is anchored by its top
}

/** Group of floor tiles that crumbles once — either when stepped on
 *  (stepTrigger) or when collapse() is called externally (beam-held floor).
 *  Slabs are full-thickness so they read as ordinary ground until they give way. */
export class CollapsingFloor {
  private tiles: Phaser.Physics.Arcade.Image[] = [];
  private triggered = false;
  private readonly stepTrigger: boolean;
  private readonly registryKey: string;
  private readonly texture: string;
  private readonly crackTexture: string;
  private readonly tall: number;

  constructor(private scene: Phaser.Scene, private player: Phaser.GameObjects.GameObject,
              opts: Options = {}) {
    this.stepTrigger = opts.stepTrigger ?? true;
    this.registryKey = opts.registryKey ?? 'floorCollapsed';
    this.texture = opts.texture ?? 'collapse';
    this.crackTexture = opts.crackTexture ?? 'collapse-crack';
    this.tall = opts.tall ?? 1;
  }

  /** `x` is the column centre, `y` the top of the surface row; the slab hangs
   *  down from there by its thickness, its top flush with the neighbouring floor. */
  addTile(x: number, y: number) {
    const t = this.scene.physics.add.staticImage(x, y + this.tall * 8, this.texture);
    this.scene.physics.add.collider(this.player, t, () => {
      if (!this.stepTrigger) return;
      const body = (this.player as Phaser.Physics.Arcade.Sprite).body as Phaser.Physics.Arcade.Body;
      if (body.blocked.down) this.collapse();
    });
    this.tiles.push(t);
  }

  get collapsed() { return this.triggered; }

  collapse() {
    if (this.triggered) return;
    this.triggered = true;
    // fractures race across the slab the instant it takes weight — the tell that
    // it was never solid ground, appearing only now that it's too late
    this.tiles.forEach(t => t.setTexture(this.crackTexture));
    this.scene.cameras.main.shake(SHAKE_MS, 0.005);
    this.tiles.forEach(t =>
      this.scene.tweens.add({ targets: t, x: t.x + 1, yoyo: true, repeat: 6, duration: SHAKE_MS / 14 }));
    this.scene.time.delayedCall(SHAKE_MS, () => {
      audio.wallBreak();
      this.scene.registry.set(this.registryKey, true);
      for (const t of this.tiles) {
        const p = this.scene.add.particles(t.x, t.y, 'geo', {
          speed: { min: 20, max: 70 }, lifespan: 450, quantity: 3,
          scale: { start: 0.6, end: 0 }, tint: 0x2a3547, gravityY: 400,
        });
        this.scene.time.delayedCall(500, () => p.destroy());
        // drop the collider out from underfoot, then let the slab tumble away
        t.disableBody(true, false);
        this.scene.tweens.add({ targets: t, y: t.y + 48, alpha: 0,
          angle: Phaser.Math.Between(-14, 14), duration: 340, ease: 'Cubic.In',
          onComplete: () => t.destroy() });
      }
      this.tiles = [];
    });
  }
}
