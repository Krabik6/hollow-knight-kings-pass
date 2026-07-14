import Phaser from 'phaser';
import { EVT } from '../config';
import { audio } from '../audio/AudioEngine';

export class Charm extends Phaser.Physics.Arcade.Image {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'charm');
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.tweens.add({ targets: this, y: y - 3, yoyo: true, repeat: -1, duration: 800 });
  }

  pickup() {
    if (!this.active) return;
    audio.charmPickup();
    this.scene.registry.set('hasFury', true);
    this.scene.registry.set('charmTaken', true);
    const flash = this.scene.add.circle(this.x, this.y, 4, 0xffffff).setDepth(10);
    this.scene.tweens.add({ targets: flash, radius: 60, alpha: 0, duration: 500,
      onComplete: () => flash.destroy() });
    this.scene.game.events.emit(EVT.NOTIFY,
      'Charm acquired: Fury of the Fallen\nNail damage increased');
    this.destroy();
  }
}
