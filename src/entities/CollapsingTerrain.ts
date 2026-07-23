import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { spawnDebris } from './debris';

/** A stretch of ordinary-looking terrain tiles that drops away once stepped on.
 *  Because the intact floor is real tilemap terrain, it is perfectly seamless
 *  with the ground on either side — nothing gives it away until it cracks. */
export class CollapsingTerrain {
  private tiles: { tx: number; ty: number }[] = [];
  private triggered = false;

  constructor(
    private scene: Phaser.Scene,
    private terrain: Phaser.Tilemaps.TilemapLayer,
    private player: Phaser.Physics.Arcade.Sprite,
    private registryKey = 'floorCollapsed',
  ) {}

  add(tx: number, ty: number) { this.tiles.push({ tx, ty }); }

  /** Already collapsed earlier this run — start with the pit open. */
  applyPersisted() {
    if (!this.scene.registry.get(this.registryKey)) return;
    this.triggered = true;
    for (const { tx, ty } of this.tiles) this.terrain.removeTileAt(tx, ty);
  }

  update() {
    if (this.triggered) return;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (!body.blocked.down) return;
    const tx = this.terrain.worldToTileX(this.player.x);
    const ty = this.terrain.worldToTileY(body.bottom + 1);
    if (this.tiles.some(t => t.tx === tx && t.ty === ty)) this.collapse();
  }

  /** Pixel centre of a tile. */
  private center(tx: number, ty: number): [number, number] {
    return [this.terrain.tileToWorldX(tx) + 8, this.terrain.tileToWorldY(ty) + 8];
  }

  private popShard() {
    const s = this.tiles[Phaser.Math.Between(0, this.tiles.length - 1)];
    const [wx, wy] = this.center(s.tx, s.ty);
    spawnDebris(this.scene, this.terrain, {
      x: wx, y: wy - 4, key: 'shards', frame: Phaser.Math.Between(0, 3),
      vx: Phaser.Math.Between(-60, 60), vy: Phaser.Math.Between(-170, -80),
      lifeMs: Phaser.Math.Between(300, 520),
    });
  }

  /** Gate-style break: fractures spread over ~0.7s through three stages with a
   *  rising rumble, then the whole slab shatters into rock and drops away. */
  private collapse() {
    this.triggered = true;
    const scene = this.scene, cam = scene.cameras.main;
    // cracks show on the top surface row (the face the player sees)
    const surface = this.tiles.filter(t => !this.tiles.some(o => o.tx === t.tx && o.ty === t.ty - 1));
    const cracks = surface.map(({ tx, ty }) => {
      const [wx, wy] = this.center(tx, ty);
      return scene.add.sprite(wx, wy, 'floor-cracks', 0).setDepth(3);
    });
    audio.hitEnemy(); cam.shake(140, 0.002); this.popShard();
    scene.time.delayedCall(240, () => {
      cracks.forEach(c => c.setFrame(1)); audio.hitEnemy(); cam.shake(150, 0.003); this.popShard();
    });
    scene.time.delayedCall(480, () => {
      cracks.forEach(c => c.setFrame(2)); audio.hitEnemy(); cam.shake(170, 0.004);
      this.popShard(); this.popShard();
    });
    scene.time.delayedCall(720, () => this.shatter(cracks));
  }

  private shatter(cracks: Phaser.GameObjects.Sprite[]) {
    const scene = this.scene;
    audio.wallBreak();
    scene.cameras.main.shake(280, 0.006);
    scene.registry.set(this.registryKey, true);
    cracks.forEach(c => c.destroy());
    for (const { tx, ty } of this.tiles) {
      const [wx, wy] = this.center(tx, ty);
      this.terrain.removeTileAt(tx, ty);
      // each tile bursts into a tumbling rock chunk that falls into the pit
      spawnDebris(scene, this.terrain, {
        x: wx, y: wy, key: 'wall-pieces', frame: (tx + ty) % 3,
        vx: Phaser.Math.Between(-55, 55), vy: Phaser.Math.Between(-120, -20),
        lifeMs: Phaser.Math.Between(500, 820),
      });
    }
  }
}
