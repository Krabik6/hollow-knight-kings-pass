import Phaser from 'phaser';
import { CONFIG } from './config';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: CONFIG.WIDTH,
  height: CONFIG.HEIGHT,
  zoom: 2,
  pixelArt: true,
  backgroundColor: '#0d1420',
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: CONFIG.GRAVITY } } },
  scene: [BootScene, GameScene],
});

// debug handle for automated playtesting
(window as unknown as { __game: Phaser.Game }).__game = game;
