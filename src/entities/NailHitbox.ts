import Phaser from 'phaser';
import { CONFIG } from '../config';
import { audio } from '../audio/AudioEngine';

export type NailDir = 'left' | 'right' | 'up' | 'down';

const OFFSETS: Record<NailDir, [number, number, number, number]> = {
  right: [22, 0, 30, 24], left: [-22, 0, 30, 24],
  up: [0, -24, 24, 30], down: [0, 24, 24, 30],
};

export class NailHitbox extends Phaser.GameObjects.Zone {
  active = false;
  dir: NailDir = 'right';
  private slash: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, private player: Phaser.GameObjects.Sprite) {
    super(scene, 0, 0, 30, 24);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.slash = scene.add.sprite(0, 0, 'slash', 0).setVisible(false);
  }

  activate(dir: NailDir) {
    this.dir = dir;
    this.active = true;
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
