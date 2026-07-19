import Phaser from 'phaser';
import { CONFIG } from './config';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  // supersampled canvas: logical view is WIDTH x HEIGHT, cameras zoom by SS
  width: CONFIG.WIDTH * CONFIG.SS,
  height: CONFIG.HEIGHT * CONFIG.SS,
  pixelArt: true,
  backgroundColor: '#0d1420',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: CONFIG.GRAVITY },
      // step physics every rendered frame (not a fixed 60Hz): on 120Hz
      // displays a fixed step updates sprites every other frame = judder
      fixedStep: false,
    },
  },
  scene: [BootScene, GameScene, UIScene],
});

// debug handles for automated playtesting
(window as unknown as { __game: Phaser.Game }).__game = game;
import('./audio/AudioEngine').then(m =>
  (window as unknown as { __audio: unknown }).__audio = m.audio);
import('tone').then(m =>
  (window as unknown as { __tone: unknown }).__tone = m);
