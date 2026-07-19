import Phaser from 'phaser';
import { buildLevel, type LevelData } from '../level/LevelLoader';
import { Player } from '../entities/Player';
import { NailHitbox } from '../entities/NailHitbox';
import { Enemy } from '../entities/enemies/Enemy';
import { Crawlid } from '../entities/enemies/Crawlid';
import { Vengefly } from '../entities/enemies/Vengefly';
import { nailDamage } from '../logic/damage';
import { GeoState } from '../logic/geo';
import { resetRun } from '../logic/run';
import { Geo } from '../entities/Geo';
import { Shade } from '../entities/Shade';
import { Breakable } from '../entities/Breakable';
import { Charm } from '../entities/Charm';
import { CollapsingFloor } from '../entities/CollapsingFloor';
import { Stalactite } from '../entities/Stalactite';
import { EVT } from '../config';
import { audio } from '../audio/AudioEngine';

export class GameScene extends Phaser.Scene {
  level!: LevelData;
  player!: Player;
  nail!: NailHitbox;
  enemies!: Phaser.GameObjects.Group;
  geoGroup!: Phaser.GameObjects.Group;
  shade?: Shade;
  private dying = false;
  private startedAt = 0;
  private levelEnded = false;
  private respawnPending = false;
  private pendingCaches: { x: number; y: number }[] = [];

  constructor() { super('game'); }

  create() {
    this.input.keyboard!.resetKeys(); // drop any stuck key state from before a restart
    // stuck-key safety net: any focus change clears held keys
    this.game.events.on(Phaser.Core.Events.BLUR, () => this.input.keyboard?.resetKeys());
    this.game.events.on(Phaser.Core.Events.FOCUS, () => this.input.keyboard?.resetKeys());
    this.events.once('shutdown', () => {
      this.game.events.off(Phaser.Core.Events.BLUR);
      this.game.events.off(Phaser.Core.Events.FOCUS);
    });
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
    this.pendingCaches = [];
    const collapsing = new CollapsingFloor(this, this.player);
    const beamFloor = new CollapsingFloor(this, this.player,
      { stepTrigger: false, registryKey: 'beamFloorBroken' });
    for (const o of this.level.objects) {
      if (o.type === 'crawlid')
        this.enemies.add(new Crawlid(this, o.x! + 12, o.y! + 8, this.level.terrain));
      if (o.type === 'vengefly')
        this.enemies.add(new Vengefly(this, o.x! + 12, o.y! + 12, this.player));
      if (o.type === 'breakable') this.spawnBreakable(o.x! + 8, o.y! + 8, 'stone');
      if (o.type === 'plank') this.spawnBreakable(o.x! + 8, o.y! + 8, 'stone', 1);
      if (o.type === 'charm' && !this.registry.get('charmTaken')) {
        const charm = new Charm(this, o.x! + 8, o.y! + 8);
        this.physics.add.overlap(this.player, charm, () => charm.pickup());
      }
      if (o.type === 'exit') {
        const zone = this.add.zone(o.x! + 8, o.y! + 8, 16, 32);
        this.physics.add.existing(zone, true);
        this.physics.add.overlap(this.player, zone, () => this.finishLevel());
      }
      if (o.type === 'collapse' && !this.registry.get('floorCollapsed'))
        collapsing.addTile(o.x! + 8, o.y! + 8);
      if (o.type === 'beamfloor' && !this.registry.get('beamFloorBroken'))
        beamFloor.addTile(o.x! + 8, o.y! + 8);
      if (o.type === 'beam' && !this.registry.get('beamFloorBroken')) {
        const beam = this.physics.add.staticImage(o.x! + 8, o.y! + 8, 'beam');
        (beam.body as Phaser.Physics.Arcade.StaticBody).setSize(30, 30); // generous nail target
        this.physics.add.overlap(this.nail, beam, () => {
          if (!this.nail.active || !beam.active) return;
          audio.hitEnemy();
          beamFloor.collapse();
          this.tweens.add({ targets: beam, angle: 70, y: beam.y + 26, alpha: 0,
            duration: 380, ease: 'Cubic.In',
            onComplete: () => beam.destroy() });
          beam.disableBody(true, false);
        });
      }
      if (o.type === 'geocache') this.pendingCaches.push({ x: o.x! + 8, y: o.y! + 8 });
      if (o.type === 'stalactite') {
        const st = new Stalactite(this, o.x! + 8, o.y! + 12, this.player, this.level.terrain);
        this.physics.add.collider(st, this.level.terrain, () => {
          if (st.falling) st.land();
        });
        this.physics.add.overlap(this.player, st, () => {
          if (st.falling && this.player.takeDamage(st.x)) this.emitHp();
        });
        this.physics.add.overlap(this.nail, st, () => {
          if (this.nail.active) st.hitByNail();
        });
      }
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

    if (!this.registry.has('geoState') || !this.registry.get('geoState'))
      this.registry.set('geoState', new GeoState());
    const geoState = this.registry.get('geoState') as GeoState;
    this.geoGroup = this.add.group();
    this.physics.add.collider(this.geoGroup, this.level.terrain);
    this.events.on('enemy-died', ({ x, y, geo }: { x: number; y: number; geo: number }) =>
      Geo.burst(this, x, y, geo, this.geoGroup));
    this.physics.add.overlap(this.player, this.geoGroup, (_p, g) => {
      const geo = g as Geo;
      const cacheId = geo.getData('cacheId') as string | undefined;
      if (cacheId) {
        const taken: string[] = this.registry.get('takenCaches') ?? [];
        if (!taken.includes(cacheId)) this.registry.set('takenCaches', [...taken, cacheId]);
      }
      geo.destroy();
      audio.geoPickup();
      geoState.collect(1);
      this.game.events.emit(EVT.GEO, geoState.carried);
    });
    this.game.events.emit(EVT.GEO, geoState.carried);

    const takenCaches: string[] = this.registry.get('takenCaches') ?? [];
    for (const c of this.pendingCaches) {
      const id = `cache-${c.x}-${c.y}`;
      if (takenCaches.includes(id)) continue;
      for (let i = 0; i < 8; i++) {
        const coin = new Geo(this, c.x + Phaser.Math.Between(-6, 6), c.y, true);
        coin.setData('cacheId', id);
        this.geoGroup.add(coin);
      }
    }

    this.player.safeGroundValidator = (x, y) =>
      this.level.spikes.getTilesWithinWorldXY(x - 16, y - 16, 32, 40)
        .every(t => t.index !== 17);
    this.physics.add.overlap(this.player, this.enemies, (_p, e) => {
      if (this.player.takeDamage((e as Enemy).x)) this.emitHp();
    });

    this.input.keyboard!.once('keydown', () => audio.init());
    this.dying = false;
    this.levelEnded = false;
    this.respawnPending = false;
    this.startedAt = this.time.now;
    this.shade = undefined;
    this.input.keyboard!.on('keydown-ESC', () => {
      if (this.levelEnded || this.dying) return;
      const paused = !this.physics.world.isPaused;
      if (paused) { this.physics.pause(); this.anims.pauseAll(); this.time.paused = true; }
      else { this.physics.resume(); this.anims.resumeAll(); this.time.paused = false; }
      audio.setPaused(paused);
      this.game.events.emit(EVT.PAUSE, paused);
    });
    const shadePos = this.registry.get('shadePos') as { x: number; y: number } | null;
    if (shadePos && geoState.shadeAlive) {
      this.shade = new Shade(this, shadePos.x, shadePos.y, this.player);
      this.physics.add.overlap(this.nail, this.shade, () => {
        if (!this.nail.active || !this.shade?.active) return;
        const hasFury = (this.registry.get('hasFury') as boolean) ?? false;
        if (this.shade.hit(nailDamage(hasFury))) {
          if (this.nail.dir === 'down') this.player.pogo();
          else if (this.nail.dir !== 'up') this.player.recoil();
        }
      });
      this.physics.add.overlap(this.player, this.shade, () => {
        if (this.shade?.active && this.player.takeDamage(this.shade.x)) this.emitHp();
      });
    }
    this.events.on('shade-killed', ({ x, y }: { x: number; y: number }) => {
      const recovered = geoState.onShadeKilled();
      this.registry.set('shadePos', null);
      Geo.burst(this, x, y, recovered, this.geoGroup);
    });

    this.emitHp();
  }

  private emitHp() { this.game.events.emit(EVT.HP, this.player.hp); }

  private finishLevel() {
    if (this.levelEnded) return;
    this.levelEnded = true;
    const geoState = this.registry.get('geoState') as GeoState;
    this.cameras.main.fadeOut(800, 0, 0, 0);
    this.game.events.emit(EVT.LEVEL_END,
      { geo: geoState.carried, timeMs: this.time.now - this.startedAt });
  }

  private spawnBreakable(cx: number, cy: number, kind: 'stone' | 'plank', hp?: number) {
    const wall = new Breakable(this, cx, cy, kind, this.level.terrain, hp);
    const broken: string[] = this.registry.get('brokenWalls') ?? [];
    if (broken.includes(wall.id)) { wall.destroy(); return; }
    this.physics.add.collider(this.player, wall);
    this.physics.add.collider(this.enemies, wall);
    this.physics.add.overlap(this.nail, wall, () => {
      if (!this.nail.active || !wall.active) return;
      wall.hit(this.player.x);
      this.player.recoil();
    });
  }

  private playerTouchingSpikes(): boolean {
    const b = this.player.body as Phaser.Physics.Arcade.Body;
    return this.level.spikes
      .getTilesWithinWorldXY(b.x, b.y, b.width, b.height)
      .some(t => t.index === 17);
  }

  private spikesUnderNail(): boolean {
    const b = this.nail.body as Phaser.Physics.Arcade.Body;
    return this.level.spikes
      .getTilesWithinWorldXY(b.x, b.y, b.width, b.height)
      .some(t => t.index === 17);
  }

  update(time: number) {
    if (this.physics.world.isPaused || this.levelEnded) return;
    this.player.update(time);
    this.nail.follow();
    if (this.nail.active && this.nail.dir === 'down' && this.spikesUnderNail())
      this.player.pogo();
    if (this.playerTouchingSpikes() && !this.player.deadFlag && !this.respawnPending) {
      // respawn is scheduled regardless of i-frames: standing in spikes is never ok
      this.respawnPending = true;
      if (this.player.takeDamage(this.player.x - this.player.facing)) this.emitHp();
      if (this.player.deadFlag) {
        this.respawnPending = false; // death flow takes over
      } else {
        this.cameras.main.fadeOut(110, 0, 0, 0);
        this.time.delayedCall(130, () => {
          this.player.hazardRespawn();
          this.cameras.main.fadeIn(160);
          this.respawnPending = false;
        });
      }
    }
    if (this.player.deadFlag && !this.dying) {
      this.dying = true;
      audio.playerDie();
      this.player.play('knight-death');
      this.player.setVelocity(0, 0);
      (this.player.body as Phaser.Physics.Arcade.Body).setEnable(false);
      this.game.events.emit(EVT.PLAYER_DIED);
      resetRun(this.registry); // death = a completely fresh level
      this.game.events.emit(EVT.GEO, 0);
      this.cameras.main.fadeOut(900, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.cameras.main.resetFX();
        this.scene.restart();
      });
    }
  }
}
