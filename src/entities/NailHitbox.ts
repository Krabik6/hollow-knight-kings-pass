import Phaser from 'phaser';
import { CONFIG } from '../config';
import { audio } from '../audio/AudioEngine';

export type NailDir = 'left' | 'right' | 'up' | 'down';

// each swing reaches from the player's center out to the old max range:
// same reach, but no dead zone right next to the body
const OFFSETS: Record<NailDir, [number, number, number, number]> = {
  right: [18.5, 0, 37, 24], left: [-18.5, 0, 37, 24],
  up: [0, -19.5, 24, 39], down: [0, 19.5, 24, 39],
};

export class NailHitbox extends Phaser.GameObjects.Zone {
  active = false;
  dir: NailDir = 'right';
  swingId = 0; // unique per swing — lets targets count "one hit per swing" exactly
  private slash: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, private player: Phaser.GameObjects.Sprite) {
    super(scene, 0, 0, 37, 24);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.slash = scene.add.sprite(0, 0, 'slash', 0).setVisible(false);
  }

  activate(dir: NailDir) {
    this.dir = dir;
    this.active = true;
    this.swingId++;
    audio.swing();
    const [, , w, h] = OFFSETS[dir];
    (this.body as Phaser.Physics.Arcade.Body).setSize(w, h);
    const frame = dir === 'up' ? 2 : dir === 'down' ? 4 : 0;
    this.slash.setFrame(frame).setFlipX(dir === 'left').setVisible(true);
    this.scene.time.delayedCall(CONFIG.NAIL_ACTIVE_MS / 2, () => this.slash.setFrame(frame + 1));
    this.scene.time.delayedCall(CONFIG.NAIL_ACTIVE_MS, () => {
      this.active = false;
      this.slash.setVisible(false);
    });
  }

  follow() {
    const [dx, dy] = OFFSETS[this.dir];
    this.setPosition(this.player.x + dx, this.player.y + dy);
    this.slash.setPosition(this.x, this.y);
  }
}
