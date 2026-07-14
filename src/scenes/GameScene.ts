import Phaser from 'phaser';
import { buildLevel, type LevelData } from '../level/LevelLoader';
import { Player } from '../entities/Player';
import { NailHitbox } from '../entities/NailHitbox';
import { Enemy } from '../entities/enemies/Enemy';
import { Crawlid } from '../entities/enemies/Crawlid';
import { Vengefly } from '../entities/enemies/Vengefly';
import { nailDamage } from '../logic/damage';

export class GameScene extends Phaser.Scene {
  level!: LevelData;
  player!: Player;
  nail!: NailHitbox;
  enemies!: Phaser.GameObjects.Group;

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

    this.enemies = this.add.group();
    for (const o of this.level.objects) {
      if (o.type === 'crawlid')
        this.enemies.add(new Crawlid(this, o.x! + 12, o.y! + 8, this.level.terrain));
      if (o.type === 'vengefly')
        this.enemies.add(new Vengefly(this, o.x! + 12, o.y! + 12, this.player));
    }
    this.physics.add.collider(this.enemies, this.level.terrain);
    this.physics.add.overlap(this.nail, this.enemies, (_n, e) => {
      if (!this.nail.active) return;
      const enemy = e as Enemy;
      const hasFury = (this.registry.get('hasFury') as boolean) ?? false;
      if (!enemy.hit(nailDamage(hasFury), this.player.x)) return;
      if (this.nail.dir === 'down') this.player.pogo();
      else if (this.nail.dir !== 'up') this.player.recoil();
    });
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
