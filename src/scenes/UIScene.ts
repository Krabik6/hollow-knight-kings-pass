import Phaser from 'phaser';
import { EVT } from '../config';

export class UIScene extends Phaser.Scene {
  private geoText!: Phaser.GameObjects.Text;

  constructor() { super('ui'); }

  create() {
    this.add.sprite(16, 40, 'geo', 0).setScale(1.5);
    this.geoText = this.add.text(26, 34, '0', { fontSize: '12px', color: '#e8eef2' });
    this.game.events.on(EVT.GEO, this.onGeo, this);
    this.events.once('shutdown', () => {
      this.game.events.off(EVT.GEO, this.onGeo, this);
    });
  }

  private onGeo(n: number) { this.geoText.setText(String(n)); }
}
