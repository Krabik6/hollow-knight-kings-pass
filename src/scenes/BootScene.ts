import Phaser from 'phaser';

const SHEETS: [string, string, number, number][] = [
  ['knight', 'knight.png', 24, 32], ['slash', 'slash.png', 32, 32],
  ['crawlid', 'crawlid.png', 24, 16], ['vengefly', 'vengefly.png', 24, 24],
  ['shade', 'shade.png', 24, 32], ['geo', 'geo.png', 8, 8],
  ['masks', 'masks.png', 12, 12],
  ['stalactite-pieces', 'stalactite-pieces.png', 16, 8],
  ['shards', 'shards.png', 8, 8],
  ['cracks', 'cracks.png', 32, 32],
  ['wall-pieces', 'wall-pieces.png', 16, 8],
  ['plank-pieces', 'plank-pieces.png', 16, 8],
  ['bug-pieces', 'bug-pieces.png', 16, 8],
  ['gate-cracks', 'gate-cracks.png', 48, 112],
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
    this.load.image('beam', 'beam.png');
    this.load.image('wall-stone', 'wall-stone.png');
    this.load.image('wall-plank', 'wall-plank.png');
    this.load.image('geocache-bug', 'geocache-bug.png');
    this.load.image('wall-gate', 'wall-gate.png');
    this.load.image('exit-arch', 'exit-arch.png');
    this.load.setPath('');
    this.load.tilemapTiledJSON('kings-pass', 'tilemaps/kings-pass.json');
  }

  create() {
    this.scene.start('game');
    this.scene.launch('ui'); // parallel HUD scene, survives game restarts
  }
}
