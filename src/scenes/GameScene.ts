import Phaser from 'phaser';
import { buildLevel, type LevelData } from '../level/LevelLoader';

export class GameScene extends Phaser.Scene {
  level!: LevelData;

  constructor() { super('game'); }

  create() {
    this.level = buildLevel(this);
    this.physics.world.setBounds(0, 0, this.level.widthPx, this.level.heightPx);
    this.cameras.main.setBounds(0, 0, this.level.widthPx, this.level.heightPx);
  }
}
