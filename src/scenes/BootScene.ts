import Phaser from 'phaser';
import { CONFIG } from '../config';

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
  ['props', 'props.png', 24, 32],
  ['lifeseed', 'lifeseed.png', 16, 16],
  ['floor-cracks', 'floor-cracks.png', 16, 16],
];

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }

  preload() {
    this.cameras.main.setZoom(CONFIG.SS);
    this.cameras.main.centerOn(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2);
    const bar = this.add.rectangle(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2, 0, 4, 0xe8eef2);
    this.load.on('progress', (p: number) => bar.setSize(200 * p, 4));
    this.load.setPath('sprites/');
    for (const [key, file, w, h] of SHEETS)
      this.load.spritesheet(key, file, { frameWidth: w, frameHeight: h });
    this.load.image('cave-tiles', 'cave-tiles.png');
    this.load.image('charm', 'charm.png');
    this.load.image('collapse', 'collapse.png');
    this.load.image('collapse-crack', 'collapse-crack.png');
    this.load.image('beamfloor', 'beamfloor.png');
    this.load.image('beamfloor-crack', 'beamfloor-crack.png');
    this.load.image('stalactite', 'stalactite.png');
    this.load.image('beam', 'beam.png');
    this.load.image('wall-stone', 'wall-stone.png');
    this.load.image('wall-plank', 'wall-plank.png');
    this.load.image('geocache-bug', 'geocache-bug.png');
    this.load.image('wall-gate', 'wall-gate.png');
    this.load.image('exit-arch', 'exit-arch.png');
    this.load.image('bg-cave', 'bg-cave.png');
    this.load.image('bg-near', 'bg-near.png');
    this.load.image('lifeblood-cocoon', 'lifeblood-cocoon.png');
    this.load.image('mote', 'mote.png');
    this.load.image('droplet', 'droplet.png');
    this.load.setPath('');
    this.load.tilemapTiledJSON('kings-pass', 'tilemaps/kings-pass.json');
  }

  create() {
    this.makeGradients();
    this.scene.start('game');
    this.scene.launch('ui'); // parallel HUD scene, survives game restarts
  }

  /** Smooth runtime gradients (canvas textures — PIL pngs would band). */
  private makeGradients() {
    const w = CONFIG.WIDTH, h = CONFIG.HEIGHT;
    const v = this.textures.createCanvas('vignette', w, h)!;
    const vg = v.context.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 1.1);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(5,8,14,0.5)');
    v.context.fillStyle = vg;
    v.context.fillRect(0, 0, w, h);
    v.refresh();

    // soft light shaft: bright at the top, fading out downward, feathered sides
    const b = this.textures.createCanvas('light-beam', 64, 220)!;
    const bg = b.context.createLinearGradient(0, 0, 0, 220);
    bg.addColorStop(0, 'rgba(200,220,255,0.32)');
    bg.addColorStop(1, 'rgba(200,220,255,0)');
    b.context.fillStyle = bg;
    b.context.fillRect(0, 0, 64, 220);
    const side = b.context.createLinearGradient(0, 0, 64, 0);
    side.addColorStop(0, 'rgba(13,20,32,1)');
    side.addColorStop(0.25, 'rgba(13,20,32,0)');
    side.addColorStop(0.75, 'rgba(13,20,32,0)');
    side.addColorStop(1, 'rgba(13,20,32,1)');
    b.context.globalCompositeOperation = 'destination-out';
    b.context.fillStyle = side;
    b.context.fillRect(0, 0, 64, 220);
    b.context.globalCompositeOperation = 'source-over';
    b.refresh();

    const f = this.textures.createCanvas('void-fade', 8, 176)!;
    const fg = f.context.createLinearGradient(0, 0, 0, 176);
    fg.addColorStop(0, 'rgba(0,0,0,0.9)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    f.context.fillStyle = fg;
    f.context.fillRect(0, 0, 8, 176);
    f.refresh();
  }
}
