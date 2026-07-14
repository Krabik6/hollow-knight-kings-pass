import Phaser from 'phaser';

export class GameScene extends Phaser.Scene {
  constructor() { super('game'); }
  create() {
    this.add.text(320, 180, "King's Pass", { fontSize: '16px', color: '#e8eef2' }).setOrigin(0.5);
  }
}
