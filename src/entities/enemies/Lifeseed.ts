import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { audio } from '../../audio/AudioEngine';
import { Enemy } from './Enemy';

const SPAWN_GRACE_MS = 420; // time to scatter before it can be struck

/** Blue seed of Lifeblood spilled from a cocoon. Harmless: it scuttles along
 *  the ground and flees the Knight, turning at walls and ledges so it never
 *  leaves its alcove. Killing one grants a Lifeblood mask (no SOUL, no geo). */
export class Lifeseed extends Enemy {
  private dir: 1 | -1 = 1;
  private spawnedAt: number;
  private speed: number;      // each seed runs at its own pace
  private panicRange: number; // ...and spooks at its own distance
  private turnAt: number;     // ...and wanders on its own schedule

  constructor(scene: Phaser.Scene, x: number, y: number,
              private player: Phaser.GameObjects.Sprite,
              private terrain: Phaser.Tilemaps.TilemapLayer) {
    super(scene, x, y, 'lifeseed');
    this.spawnedAt = scene.time.now;
    this.hp = 1;
    this.geoValue = 0;
    this.touchDamage = 0; // bumping into one does nothing
    this.setBodySize(12, 12).setOffset(2, 3);
    // its own gait, nerve and whims, so a brood never moves as one clump
    this.speed = CONFIG.LIFESEED_SPEED * Phaser.Math.FloatBetween(0.7, 1.35);
    this.panicRange = Phaser.Math.Between(48, 96);
    this.turnAt = scene.time.now + Phaser.Math.Between(900, 2600);
    (this.body as Phaser.Physics.Arcade.Body)
      .setBounce(Phaser.Math.FloatBetween(0.15, 0.45), Phaser.Math.FloatBetween(0.1, 0.3));
    this.dir = Math.random() < 0.5 ? -1 : 1;
    if (!scene.anims.exists('lifeseed-bob'))
      scene.anims.create({ key: 'lifeseed-bob',
        frames: scene.anims.generateFrameNumbers('lifeseed', { start: 0, end: 3 }),
        frameRate: 10, repeat: -1 });
    this.play('lifeseed-bob');
    this.anims.setProgress(Math.random()); // legs out of step with its siblings
  }

  /** Thrown clear of the bursting cocoon; each seed gets its own arc so they
   *  land apart instead of in a heap. */
  launch(vx: number, vy: number) {
    this.setVelocity(vx, vy);
  }

  /** Untouchable for a moment after spawning, or the swing that opened the
   *  cocoon would kill every seed where it stands. */
  hit(dmg: number, fromX: number): boolean {
    if (this.scene.time.now - this.spawnedAt < SPAWN_GRACE_MS) return false;
    return super.hit(dmg, fromX);
  }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (!this.active) return;
    if (time - this.spawnedAt < SPAWN_GRACE_MS) return; // let the tumble carry it
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (!body.blocked.down) return; // airborne: keep momentum

    const fleeing = Math.abs(this.x - this.player.x) < this.panicRange;
    if (fleeing) {
      this.dir = (Math.sign(this.x - this.player.x) || 1) as 1 | -1;
    } else if (time > this.turnAt) {
      // idle wandering: each seed changes its mind on its own schedule
      if (Math.random() < 0.5) this.dir = -this.dir as 1 | -1;
      this.turnAt = time + Phaser.Math.Between(900, 2600);
    }
    if ((this.dir === -1 && body.blocked.left) || (this.dir === 1 && body.blocked.right))
      this.dir = -this.dir as 1 | -1;
    // never scuttle off an edge — this is what keeps them in the alcove
    const ahead = this.terrain.getTileAtWorldXY(this.x + this.dir * 9, this.y + 10);
    if (!ahead || !ahead.collides) this.dir = -this.dir as 1 | -1;

    this.setVelocityX(this.dir * this.speed * (fleeing ? 1.5 : 1));
    this.setFlipX(this.dir === -1);
  }

  die() {
    audio.lifebloodGain();
    this.scene.events.emit('lifeseed-killed');
    const p = this.scene.add.particles(this.x, this.y, 'mote', {
      speed: { min: 30, max: 70 }, lifespan: 320, quantity: 7,
      scale: { start: 2.0, end: 0 }, tint: 0x60b0ea,
    });
    this.scene.time.delayedCall(360, () => p.destroy());
    this.destroy();
  }
}
