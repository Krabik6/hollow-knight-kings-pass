import Phaser from 'phaser';
import { buildLevel, type LevelData } from '../level/LevelLoader';
import { Player } from '../entities/Player';
import { NailHitbox } from '../entities/NailHitbox';

export class GameScene extends Phaser.Scene {
  level!: LevelData;
  player!: Player;
  nail!: NailHitbox;

  constructor() { super('game'); }

  create() {
    this.level = buildLevel(this);
    this.physics.world.setBounds(0, 0, this.level.widthPx, this.level.heightPx);
    this.cameras.main.setBounds(0, 0, this.level.widthPx, this.level.heightPx);

    const spawn = this.level.objects.find(o => o.type === 'player')!;
    this.player = new Player(this, spawn.x! + 8, spawn.y! + 8);
    this.physics.add.collider(this.player, this.level.terrain);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setDeadzone(60, 40);

    this.nail = new NailHitbox(this, this.player);
    this.player.nail = this.nail;
  }

  private spikesUnderNail(): boolean {
    const b = this.nail.body as Phaser.Physics.Arcade.Body;
    return this.level.spikes
      .getTilesWithinWorldXY(b.x, b.y, b.width, b.height)
      .some(t => t.index === 17);
  }

  update(time: number) {
    this.player.update(time);
    this.nail.follow();
    if (this.nail.active && this.nail.dir === 'down' && this.spikesUnderNail())
      this.player.pogo();
  }
}
