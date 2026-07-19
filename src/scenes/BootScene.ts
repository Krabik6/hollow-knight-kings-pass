import Phaser from 'phaser';

const SHEETS: [string, string, number, number][] = [
  ['knight', 'knight.png', 24, 32], ['slash', 'slash.png', 32, 32],
  ['crawlid', 'crawlid.png', 24, 16], ['vengefly', 'vengefly.png', 24, 24],
  ['shade', 'shade.png', 24, 32], ['geo', 'geo.png', 8, 8],
  ['breakable', 'breakable.png', 32, 48], ['masks', 'masks.png', 12, 12],
];

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }

  preload() {
    const bar = this.add.rectangle(320, 180, 0, 4, 0xe8eef2);
    this.load.on('progress', (p: number) => bar.setSize(200 * p, 4));
    this.load.setPath('sprites/');
    for (const [key, file, w, h] of SHEETS)
      this.load.spritesheet(key, file, { frameWidth: w, frameHeight: h });
    this.load.image('cave-tiles', 'cave-tiles.png');
    this.load.image('charm', 'charm.png');
    this.load.image('collapse', 'collapse.png');
    this.load.image('stalactite', 'stalactite.png');
    this.load.setPath('');
    this.load.tilemapTiledJSON('kings-pass', 'tilemaps/kings-pass.json');
  }

  create() {
    this.scene.start('game');
    this.scene.launch('ui'); // parallel HUD scene, survives game restarts
  }
}
