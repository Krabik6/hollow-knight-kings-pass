import Phaser from 'phaser';
import { audio } from '../audio/AudioEngine';
import { spawnDebris, impactFlash } from './debris';
import { Geo } from './Geo';

const HITS_TO_BREAK = 4;
const COINS_PER_HIT = 2;
const FINAL_COINS = 6;

/** Big dead bug holding a geo stash: the first hits shake out a few coins,
 *  the final hit shatters it into debris with the rest of the money. */
export class GeoCacheBug extends Phaser.Physics.Arcade.Image {
  private hits = 0;
  private lastSwing = -1;

  constructor(scene: Phaser.Scene, cx: number, cellCenterY: number,
              public id: string,
              private terrain: Phaser.Tilemaps.TilemapLayer,
              private geoGroup: Phaser.GameObjects.Group) {
    super(scene, cx, cellCenterY - 2, 'geocache-bug'); // 20px tall, feet on the floor
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    (this.body as Phaser.Physics.Arcade.StaticBody).setSize(30, 18);
  }

  hit(fromX: number, swingId: number) {
    if (swingId === this.lastSwing) return; // one hit per swing
    this.lastSwing = swingId;
    this.hits++;
    audio.hitEnemy();
    impactFlash(this.scene, this.x, this.y - 4);
    if (this.hits < HITS_TO_BREAK) {
      // a couple of coins shake loose, the carcass twitches
      this.scene.tweens.add({ targets: this, x: `+=${2 * Math.sign(this.x - fromX) || 2}`,
        angle: this.hits, yoyo: true, repeat: 1, duration: 40 });
      this.dropCoins(COINS_PER_HIT);
      return;
    }
    this.shatter(fromX);
  }

  private dropCoins(n: number) {
    for (let i = 0; i < n; i++)
      this.geoGroup.add(new Geo(this.scene, this.x + Phaser.Math.Between(-6, 6),
        this.y - 8, true));
  }

  private shatter(fromX: number) {
    const scene = this.scene;
    const taken: string[] = scene.registry.get('takenCaches') ?? [];
    scene.registry.set('takenCaches', [...taken, this.id]);
    audio.wallBreak();
    scene.cameras.main.shake(60, 0.002);
    impactFlash(scene, this.x, this.y);

    const away = Math.sign(this.x - fromX) || 1;
    // shell, head and leg chunks fly apart
    const sections: [number, number][] = [[0, -4], [1, 0], [2, -6]];
    for (const [frame, dy] of sections) {
      spawnDebris(scene, this.terrain, {
        x: this.x + Phaser.Math.Between(-6, 6), y: this.y + dy,
        key: 'bug-pieces', frame,
        vx: away * Phaser.Math.Between(30, 90) + Phaser.Math.Between(-20, 20),
        vy: Phaser.Math.Between(-220, -90),
        lifeMs: Phaser.Math.Between(550, 750),
      });
    }
    for (let i = 0; i < 5; i++) {
      spawnDebris(scene, this.terrain, {
        x: this.x + Phaser.Math.Between(-8, 8), y: this.y + Phaser.Math.Between(-6, 4),
        key: 'shards', frame: i % 4,
        vx: Phaser.Math.Between(-50, 50) + away * Phaser.Math.Between(20, 80),
        vy: Phaser.Math.Between(-240, -100),
        lifeMs: Phaser.Math.Between(350, 600),
      });
    }
    this.dropCoins(FINAL_COINS);
    this.destroy();
  }
}
