import Phaser from 'phaser';
import { CONFIG, EVT } from '../config';

const CX = CONFIG.WIDTH / 2, CY = CONFIG.HEIGHT / 2;
import { audio } from '../audio/AudioEngine';
import { resetRun } from '../logic/run';

export class UIScene extends Phaser.Scene {
  private geoText!: Phaser.GameObjects.Text;
  private masks: Phaser.GameObjects.Sprite[] = [];
  private soulOrb!: Phaser.GameObjects.Graphics;
  private bloodMasks: Phaser.GameObjects.Sprite[] = [];
  private controlsOverlay?: Phaser.GameObjects.Container;

  constructor() { super('ui'); }

  create() {
    // HUD lives in logical 432x243 space on the supersampled canvas
    this.cameras.main.setZoom(CONFIG.SS);
    this.cameras.main.centerOn(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2);
    // soul vessel first, masks to its right — like the original HUD
    this.soulOrb = this.add.graphics();
    this.drawSoul(0);
    this.masks = [];
    for (let i = 0; i < CONFIG.PLAYER_MAX_HP; i++)
      this.masks.push(this.add.sprite(38 + i * 16, 16, 'masks', 0));
    this.add.sprite(16, 40, 'geo', 0).setScale(1.5);
    this.geoText = this.add.text(26, 34, '0', { fontSize: '12px', color: '#e8eef2' });
    this.input.keyboard!.on('keydown-M', () =>
      this.onNotify(audio.toggleMute() ? 'Sound off' : 'Sound on'));
    this.input.keyboard!.on('keydown-R', () => {
      if (this.pauseOverlay) this.restartGame();
    });
    this.input.keyboard!.on('keydown-C', () => {
      if (this.pauseOverlay) this.toggleControls();
    });
    this.showStartHint();
    this.game.events.on(EVT.GEO, this.onGeo, this);
    this.game.events.on(EVT.HP, this.onHp, this);
    this.game.events.on(EVT.SOUL, this.drawSoul, this);
    this.game.events.on(EVT.LIFEBLOOD, this.onLifeblood, this);
    this.game.events.on(EVT.PLAYER_DIED, this.onDeath, this);
    this.game.events.on(EVT.NOTIFY, this.onNotify, this);
    this.game.events.on(EVT.PAUSE, this.onPause, this);
    this.game.events.on(EVT.LEVEL_END, this.onEnd, this);
    this.events.once('shutdown', () => {
      this.game.events.off(EVT.GEO, this.onGeo, this);
      this.game.events.off(EVT.HP, this.onHp, this);
      this.game.events.off(EVT.SOUL, this.drawSoul, this);
      this.game.events.off(EVT.LIFEBLOOD, this.onLifeblood, this);
      this.game.events.off(EVT.PLAYER_DIED, this.onDeath, this);
      this.game.events.off(EVT.NOTIFY, this.onNotify, this);
      this.game.events.off(EVT.PAUSE, this.onPause, this);
      this.game.events.off(EVT.LEVEL_END, this.onEnd, this);
    });
  }

  /** Lifeblood masks sit to the right of the regular ones and can exceed
   *  the normal maximum; they are spent before real masks and never healed. */
  private onLifeblood(n: number) {
    while (this.bloodMasks.length < n) {
      const i = this.bloodMasks.length;
      const m = this.add.sprite(38 + (CONFIG.PLAYER_MAX_HP + i) * 16, 16, 'masks', 2);
      m.setScale(0).setAlpha(0);
      this.tweens.add({ targets: m, scale: 1, alpha: 1, duration: 200, ease: 'Back.Out' });
      this.bloodMasks.push(m);
    }
    while (this.bloodMasks.length > n) {
      const m = this.bloodMasks.pop()!;
      this.tweens.add({ targets: m, scale: 1.6, alpha: 0, duration: 180,
        onComplete: () => m.destroy() });
    }
  }

  /** Soul vessel: an orb that fills from the bottom as SOUL is gathered. */
  private drawSoul(soul: number) {
    const cx = 17, cy = 17, r = 10;
    const g = this.soulOrb;
    g.clear();
    g.fillStyle(0x6fbcff, 0.1).fillCircle(cx, cy, r + 2); // faint soul halo
    g.fillStyle(0x0a1018, 0.92).fillCircle(cx, cy, r);    // empty vessel well
    const frac = Phaser.Math.Clamp(soul / CONFIG.SOUL_MAX, 0, 1);
    if (frac > 0) {
      // liquid fill: slices from the surface line down to the very bottom,
      // a bright meniscus riding the top so a full vessel reads as truly full.
      // fill right out to the rim radius so the stroke sits on top of it with
      // no dark gap showing between liquid and border
      const rin = r;
      const top = Math.round(cy + rin - 2 * rin * frac);
      for (let y = Math.max(cy - rin, top); y <= cy + rin; y++) {
        const half = Math.sqrt(Math.max(0, rin * rin - (y - cy) * (y - cy)));
        if (half <= 0) continue;
        const surface = y - top < 1;
        g.fillStyle(surface ? 0xffffff : 0xe8f2ff, surface ? 1 : 0.95);
        g.fillRect(cx - half, y, half * 2, 1);
      }
    }
    g.lineStyle(1.5, 0xc4cfd8, 1).strokeCircle(cx, cy, r);
    g.fillStyle(0xffffff, 0.5).fillCircle(cx - 3.5, cy - 4, 1.2); // rim glint
  }

  private pauseOverlay?: Phaser.GameObjects.Container;

  /** Every binding, spelled out — nothing here is guessable otherwise. */
  private static readonly CONTROLS: [string, string][] = [
    ['Arrows', 'move'],
    ['Z', 'jump (hold for height)'],
    ['X', 'strike'],
    ['Down + X in air', 'pogo off enemies and spikes'],
    ['Up + X', 'strike upwards'],
    ['A (hold)', 'focus: spend SOUL to heal'],
    ['Esc', 'pause'],
    ['C', 'controls (while paused)'],
    ['M', 'mute'],
    ['R', 'restart level (while paused)'],
  ];

  private toggleControls() {
    if (this.controlsOverlay) {
      this.controlsOverlay.destroy();
      this.controlsOverlay = undefined;
      return;
    }
    const rows = UIScene.CONTROLS;
    const top = CY - rows.length * 6 - 8;
    const items: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(CX, CY, CONFIG.WIDTH, CONFIG.HEIGHT, 0x05080e), // opaque: the pause screen must not bleed through
      this.add.text(CX, top - 16, 'CONTROLS',
        { fontSize: '14px', color: '#e8eef2' }).setOrigin(0.5),
    ];
    rows.forEach(([key, what], i) => {
      const y = top + i * 12;
      items.push(this.add.text(CX - 12, y, key,
        { fontSize: '9px', color: '#e8eef2' }).setOrigin(1, 0.5));
      items.push(this.add.text(CX + 12, y, what,
        { fontSize: '9px', color: '#8fa8bf' }).setOrigin(0, 0.5));
    });
    items.push(this.add.text(CX, top + rows.length * 12 + 10, 'C to close',
      { fontSize: '9px', color: '#5d7182' }).setOrigin(0.5));
    this.controlsOverlay = this.add.container(0, 0, items).setDepth(50);
  }

  /** A quiet nudge at the start so the basics are never a mystery. */
  private showStartHint() {
    const t = this.add.text(CX, CONFIG.HEIGHT - 22,
      'Arrows move   Z jump   X strike   hold A to heal   Esc pause',
      { fontSize: '9px', color: '#8fa8bf' }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, duration: 600, hold: 4200, yoyo: true,
      onComplete: () => t.destroy() });
  }

  private onPause(paused: boolean) {
    if (!paused) {
      this.pauseOverlay?.destroy();
      this.pauseOverlay = undefined;
      this.controlsOverlay?.destroy();
      this.controlsOverlay = undefined;
      return;
    }
    this.pauseOverlay = this.add.container(0, 0, [
      this.add.rectangle(CX, CY, CONFIG.WIDTH, CONFIG.HEIGHT, 0x000000, 0.6),
      this.add.text(CX, CY - 15, 'PAUSED', { fontSize: '20px', color: '#e8eef2' }).setOrigin(0.5),
      this.add.text(CX, CY + 15, 'Esc to resume', { fontSize: '11px', color: '#8fa8bf' }).setOrigin(0.5),
      this.add.text(CX, CY + 32, 'C for controls', { fontSize: '11px', color: '#8fa8bf' }).setOrigin(0.5),
      this.add.text(CX, CY + 47, 'R to restart level', { fontSize: '11px', color: '#8fa8bf' }).setOrigin(0.5),
    ]);
  }

  private restartGame() {
    resetRun(this.registry);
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
      this.add.rectangle(CX, CY, CONFIG.WIDTH, CONFIG.HEIGHT, 0x000000, 0.85),
      this.add.text(CX, CY - 40, "King's Pass complete", { fontSize: '20px', color: '#e8eef2' }).setOrigin(0.5),
      this.add.text(CX, CY, `Geo collected: ${geo}\nTime: ${secs}s`,
        { fontSize: '12px', color: '#8fa8bf', align: 'center' }).setOrigin(0.5),
      this.add.text(CX, CY + 50, 'Press R to restart', { fontSize: '11px', color: '#e8eef2' }).setOrigin(0.5),
    ]);
    this.input.keyboard!.once('keydown-R', () => this.restartGame());
  }

  private onNotify(text: string) {
    const t = this.add.text(CX, 60, text, { fontSize: '12px', color: '#e8eef2',
      align: 'center' }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, duration: 400, yoyo: true, hold: 2000,
      onComplete: () => t.destroy() });
  }

  private onDeath() {
    const t = this.add.text(CX, CY - 10, 'YOU DIED', { fontSize: '24px', color: '#e8eef2' })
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
