import Phaser from 'phaser';
import { CONFIG, EVT } from '../config';

export class UIScene extends Phaser.Scene {
  private geoText!: Phaser.GameObjects.Text;
  private masks: Phaser.GameObjects.Sprite[] = [];

  constructor() { super('ui'); }

  create() {
    this.masks = [];
    for (let i = 0; i < CONFIG.PLAYER_MAX_HP; i++)
      this.masks.push(this.add.sprite(14 + i * 16, 16, 'masks', 0));
    this.add.sprite(16, 40, 'geo', 0).setScale(1.5);
    this.geoText = this.add.text(26, 34, '0', { fontSize: '12px', color: '#e8eef2' });
    this.game.events.on(EVT.GEO, this.onGeo, this);
    this.game.events.on(EVT.HP, this.onHp, this);
    this.events.once('shutdown', () => {
      this.game.events.off(EVT.GEO, this.onGeo, this);
      this.game.events.off(EVT.HP, this.onHp, this);
    });
  }

  private onGeo(n: number) { this.geoText.setText(String(n)); }

  private onHp(hp: number) {
    this.masks.forEach((m, i) => {
      const full = i < hp;
      const isFull = m.frame.name === '0' || m.frame.name === 0 as unknown as string;
      if (!full && isFull) {
        this.tweens.add({ targets: m, scale: 1.6, yoyo: true, duration: 90,
          onComplete: () => m.setFrame(1) });
      } else if (full) { m.setFrame(0); m.setScale(1); }
    });
  }
}
