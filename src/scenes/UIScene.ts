import Phaser from 'phaser';
import { CONFIG, EVT } from '../config';
import { audio } from '../audio/AudioEngine';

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
    this.input.keyboard!.on('keydown-M', () =>
      this.onNotify(audio.toggleMute() ? 'Sound off' : 'Sound on'));
    this.input.keyboard!.on('keydown-R', () => {
      if (this.pauseOverlay) this.restartGame();
    });
    this.game.events.on(EVT.GEO, this.onGeo, this);
    this.game.events.on(EVT.HP, this.onHp, this);
    this.game.events.on(EVT.PLAYER_DIED, this.onDeath, this);
    this.game.events.on(EVT.NOTIFY, this.onNotify, this);
    this.game.events.on(EVT.PAUSE, this.onPause, this);
    this.game.events.on(EVT.LEVEL_END, this.onEnd, this);
    this.events.once('shutdown', () => {
      this.game.events.off(EVT.GEO, this.onGeo, this);
      this.game.events.off(EVT.HP, this.onHp, this);
      this.game.events.off(EVT.PLAYER_DIED, this.onDeath, this);
      this.game.events.off(EVT.NOTIFY, this.onNotify, this);
      this.game.events.off(EVT.PAUSE, this.onPause, this);
      this.game.events.off(EVT.LEVEL_END, this.onEnd, this);
    });
  }

  private pauseOverlay?: Phaser.GameObjects.Container;

  private onPause(paused: boolean) {
    if (!paused) { this.pauseOverlay?.destroy(); this.pauseOverlay = undefined; return; }
    this.pauseOverlay = this.add.container(0, 0, [
      this.add.rectangle(320, 180, 640, 360, 0x000000, 0.6),
      this.add.text(320, 165, 'PAUSED', { fontSize: '20px', color: '#e8eef2' }).setOrigin(0.5),
      this.add.text(320, 195, 'Esc to resume', { fontSize: '11px', color: '#8fa8bf' }).setOrigin(0.5),
      this.add.text(320, 212, 'R to restart level', { fontSize: '11px', color: '#8fa8bf' }).setOrigin(0.5),
    ]);
  }

  private restartGame() {
    this.registry.set('geoState', undefined);
    this.registry.set('shadePos', null);
    this.registry.set('hasFury', false);
    this.registry.set('charmTaken', false);
    this.registry.set('brokenWalls', []);
    this.registry.set('floorCollapsed', false);
    this.registry.set('takenCaches', []);
    this.anims.resumeAll();
    audio.setPaused(false);
    this.pauseOverlay?.destroy();
    this.pauseOverlay = undefined;
    this.scene.stop('game');
    this.scene.start('game');
    this.scene.restart();
  }

  private onEnd({ geo, timeMs }: { geo: number; timeMs: number }) {
    const secs = Math.round(timeMs / 1000);
    this.add.container(0, 0, [
      this.add.rectangle(320, 180, 640, 360, 0x000000, 0.85),
      this.add.text(320, 140, "King's Pass complete", { fontSize: '20px', color: '#e8eef2' }).setOrigin(0.5),
      this.add.text(320, 180, `Geo collected: ${geo}\nTime: ${secs}s`,
        { fontSize: '12px', color: '#8fa8bf', align: 'center' }).setOrigin(0.5),
      this.add.text(320, 230, 'Press R to restart', { fontSize: '11px', color: '#e8eef2' }).setOrigin(0.5),
    ]);
    this.input.keyboard!.once('keydown-R', () => this.restartGame());
  }

  private onNotify(text: string) {
    const t = this.add.text(320, 90, text, { fontSize: '12px', color: '#e8eef2',
      align: 'center' }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, duration: 400, yoyo: true, hold: 2000,
      onComplete: () => t.destroy() });
  }

  private onDeath() {
    const t = this.add.text(320, 170, 'YOU DIED', { fontSize: '24px', color: '#e8eef2' })
      .setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, duration: 700, yoyo: true, hold: 900,
      onComplete: () => t.destroy() });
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
