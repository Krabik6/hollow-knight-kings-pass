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
import { Breakable, type WallKind } from '../entities/Breakable';
import { Charm } from '../entities/Charm';
import { GeoCacheBug } from '../entities/GeoCacheBug';
import { LifebloodCocoon } from '../entities/LifebloodCocoon';
import { Lifeseed } from '../entities/enemies/Lifeseed';
import { CollapsingFloor } from '../entities/CollapsingFloor';
import { CollapsingTerrain } from '../entities/CollapsingTerrain';
import { Stalactite } from '../entities/Stalactite';
import { CONFIG, EVT } from '../config';
import { audio } from '../audio/AudioEngine';
import { spawnDebris, slashStreak } from '../entities/debris';

export class GameScene extends Phaser.Scene {
  level!: LevelData;
  player!: Player;
  nail!: NailHitbox;
  enemies!: Phaser.GameObjects.Group;
  geoGroup!: Phaser.GameObjects.Group;
  shade?: Shade;
  private dying = false;
  private startedAt = 0;
  private curtain!: Phaser.GameObjects.Rectangle;
  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgNear!: Phaser.GameObjects.TileSprite;
  private vignette!: Phaser.GameObjects.Image;
  private focusGlow!: Phaser.GameObjects.Arc;
  private furyEyes: Phaser.GameObjects.Ellipse[] = [];
  private collapsingTerrain!: CollapsingTerrain;
  private hitstopUntil = 0;
  private pausedByPlayer = false;
  private drips: { x: number; top: number; floor: number }[] = [];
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
    // distant cave backdrop: repositioned onto the camera every frame (a
    // scrollFactor of 0 mispositions under a zoomed camera), drifts via
    // tilePosition for parallax
    this.bgFar = this.add.tileSprite(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2,
      CONFIG.WIDTH, CONFIG.HEIGHT, 'bg-cave').setDepth(-30);
    // mid-distance silhouettes: pillars drifting faster than the far wall
    this.bgNear = this.add.tileSprite(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2,
      CONFIG.WIDTH, CONFIG.HEIGHT, 'bg-near').setDepth(-24);

    this.level = buildLevel(this);
    this.physics.world.setBounds(0, 0, this.level.widthPx, this.level.heightPx);
    this.cameras.main.setBounds(0, 0, this.level.widthPx, this.level.heightPx);
    this.scatterProps();
    this.setupAtmosphere();

    const spawn = this.level.objects.find(o => o.type === 'player')!;
    this.player = new Player(this, spawn.x! + 8, spawn.y! + 8);
    this.physics.add.collider(this.player, this.level.terrain);
    // vertical: no deadzone, tighter lerp — during a steady fall the camera
    // then tracks at exactly the player's speed and the player's screen
    // position stays constant (measured: 0 reversals over 244 frames).
    // IMPORTANT: never round camera scroll — quantizing it against the
    // player's fractional motion is precisely what causes ±1px judder.
    this.cameras.main.startFollow(this.player, true, 0.1, 0.18);
    this.cameras.main.setDeadzone(60, 0);
    // sit the Knight below centre so more of the room ahead/above is visible
    this.cameras.main.setFollowOffset(0, 28);
    // supersampled canvas: sub-(world)pixel motion, chunky art stays intact
    this.cameras.main.setZoom(CONFIG.SS);
    this.cameras.main.roundPixels = false;

    this.nail = new NailHitbox(this, this.player);
    this.player.nail = this.nail;
    // white gathering-light while channeling Focus
    this.focusGlow = this.add.circle(0, 0, 18, 0xe8f2ff, 0.3)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(5).setVisible(false);
    // Fury of the Fallen: a burning ember filling each eye once the charm is taken
    this.furyEyes = [0, 1].map(() => this.add.ellipse(0, 0, 4.6, 6.6, 0xff4530, 0.85)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(6).setVisible(false));
    this.tweens.add({ targets: this.furyEyes, alpha: 0.5, duration: 900,
      yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.events.on('player-hurt', () => this.onPlayerHurt());

    this.enemies = this.add.group();
    this.pendingCaches = [];
    // the step-triggered floor is real terrain — seamless until it cracks
    this.collapsingTerrain = new CollapsingTerrain(this, this.level.terrain, this.player);
    const beamFloor = new CollapsingFloor(this, this.player,
      { stepTrigger: false, registryKey: 'beamFloorBroken',
        texture: 'beamfloor', crackTexture: 'beamfloor-crack', tall: 1 });
    for (const o of this.level.objects) {
      if (o.type === 'crawlid')
        this.enemies.add(new Crawlid(this, o.x! + 12, o.y! + 8, this.level.terrain));
      if (o.type === 'vengefly')
        this.enemies.add(new Vengefly(this, o.x! + 12, o.y! + 12, this.player));
      if (o.type === 'breakable') this.spawnBreakable(o.x! + 8, o.y! + 8, 'stone');
      if (o.type === 'plank') this.spawnBreakable(o.x! + 8, o.y! + 8, 'stone', 1);
      if (o.type === 'bigwall') this.spawnBreakable(o.x! + 8, o.y! + 8, 'gate', 10, 48);
      if (o.type === 'charm' && !this.registry.get('charmTaken')) {
        const charm = new Charm(this, o.x! + 8, o.y! + 8);
        this.physics.add.overlap(this.player, charm, () => charm.pickup());
      }
      if (o.type === 'exit') {
        const zone = this.add.zone(o.x! + 8, o.y! + 8, 16, 32);
        this.physics.add.existing(zone, true);
        this.physics.add.overlap(this.player, zone, () => this.finishLevel());
        // the way out: a glowing carved doorway so the end reads as THE END
        const ax = o.x! + 8, floorY = o.y! + 16;
        this.add.image(ax, floorY - 28, 'exit-arch');
        const glow = this.add.circle(ax, floorY - 24, 26, 0xffe2a0, 0.22)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: glow, scale: 1.35, alpha: 0.1,
          yoyo: true, repeat: -1, duration: 1400, ease: 'Sine.InOut' });
        this.add.particles(ax, floorY - 4, 'geo', {
          frame: 2, x: { min: -14, max: 14 },
          speedY: { min: -28, max: -10 }, speedX: { min: -4, max: 4 },
          scale: { start: 0.5, end: 0 }, alpha: { start: 0.9, end: 0 },
          tint: 0xffedbe, lifespan: 1600, frequency: 220,
        });
      }
      if (o.type === 'collapse')
        this.collapsingTerrain.add(Math.round(o.x! / 16), Math.round(o.y! / 16));
      if (o.type === 'beamfloor' && !this.registry.get('beamFloorBroken'))
        beamFloor.addTile(o.x! + 8, o.y!);
      if (o.type === 'beam' && !this.registry.get('beamFloorBroken')) {
        // diagonal wooden strut: top-left against the wall, bottom-right on the floor
        const beam = this.physics.add.staticImage(o.x! + 12, o.y! + 32, 'beam');
        (beam.body as Phaser.Physics.Arcade.StaticBody).setSize(48, 60); // generous nail target
        this.physics.add.overlap(this.nail, beam, () => {
          if (!this.nail.active || !beam.active) return;
          audio.hitEnemy();
          this.nailStreak();
          beamFloor.collapse();
          // the strut slumps flat and splinters
          this.tweens.add({ targets: beam, angle: 40, y: beam.y + 14, alpha: 0,
            duration: 450, ease: 'Cubic.In',
            onComplete: () => beam.destroy() });
          for (let i = 0; i < 4; i++) {
            // splinters spawn along the diagonal
            spawnDebris(this, this.level.terrain, {
              x: beam.x - 20 + i * 13, y: beam.y - 22 + i * 15,
              key: 'plank-pieces', frame: i % 3,
              vx: Phaser.Math.Between(-70, 70), vy: Phaser.Math.Between(-160, -40),
              lifeMs: Phaser.Math.Between(450, 700),
            });
          }
          beam.disableBody(true, false);
        });
      }
      if (o.type === 'geocache') this.pendingCaches.push({ x: o.x! + 8, y: o.y! + 8 });
      if (o.type === 'cocoon') {
        const id = `cocoon-${o.x}-${o.y}`;
        const brokenCocoons: string[] = this.registry.get('cocoonsBroken') ?? [];
        if (!brokenCocoons.includes(id)) {
          const cocoon = new LifebloodCocoon(this, o.x!, o.y!, id,
            this.player, this.enemies, this.level.terrain);
          this.physics.add.overlap(this.nail, cocoon, () => {
            if (this.nail.active && cocoon.active) { cocoon.burst(); this.nailStreak(); }
          });
        }
      }
      if (o.type === 'stalactite') {
        // +10 tucks the sprite top 2px into the ceiling tile — no visible seam
        const st = new Stalactite(this, o.x! + 8, o.y! + 10, this.player, this.level.terrain);
        this.physics.add.collider(st, this.level.terrain, () => {
          if (st.falling) st.land();
        });
        this.physics.add.overlap(this.player, st, () => {
          if (st.falling && this.player.takeDamage(st.x)) this.emitHp();
        });
        this.physics.add.overlap(this.nail, st, () => {
          if (this.nail.active) { st.hitByNail(); this.nailStreak(); }
        });
      }
    }
    this.collapsingTerrain.applyPersisted();
    this.physics.add.collider(this.enemies, this.level.terrain);
    this.physics.add.overlap(this.nail, this.enemies, (_n, e) => {
      if (!this.nail.active) return;
      const enemy = e as Enemy;
      const hasFury = (this.registry.get('hasFury') as boolean) ?? false;
      if (!enemy.hit(nailDamage(hasFury), this.player.x)) return;
      this.nailStreak(); // horizontal ray of light at the moment the blow lands
      this.hitstop(45); // the blow lands with a beat of stillness
      if (!(enemy instanceof Lifeseed)) this.player.gainSoul(); // seeds give no SOUL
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
      const bug = new GeoCacheBug(this, c.x, c.y, id, this.level.terrain, this.geoGroup);
      this.physics.add.overlap(this.nail, bug, () => {
        if (this.nail.active && bug.active) { bug.hit(this.player.x, this.nail.swingId); this.nailStreak(); }
      });
    }

    // HK-style presentation: soft vignette on screen edges, and a darkness
    // gradient over the dead "sky" void right of the spawn corridor
    this.vignette = this.add.image(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2, 'vignette')
      .setDepth(999);
    this.add.image(44 * 16, 0, 'void-fade').setOrigin(0, 0)
      .setDisplaySize((211 - 44) * 16, 176).setDepth(998);
    // HK-style curtain: the whole left ascent (cols 0-21) stays pitch black
    // while falling the starting shaft; fades away once the player enters it
    this.curtain = this.add.rectangle(0, 0, 22 * 16 + 6, 57 * 16, 0x070b12)
      .setOrigin(0, 0).setDepth(900);

    this.player.safeGroundValidator = (x, y) =>
      this.level.spikes.getTilesWithinWorldXY(x - 16, y - 16, 32, 40)
        .every(t => t.index !== 17);
    this.physics.add.overlap(this.player, this.enemies, (_p, e) => {
      const enemy = e as Enemy;
      if (enemy.touchDamage <= 0) return; // Lifeseeds are harmless
      if (this.player.takeDamage(enemy.x)) this.emitHp();
    });
    this.events.on('lifeseed-killed', () => this.player.gainLifeblood());

    this.input.keyboard!.once('keydown', () => audio.init());
    this.dying = false;
    this.levelEnded = false;
    this.hitstopUntil = 0;
    this.pausedByPlayer = false;
    this.respawnPending = false;
    this.startedAt = this.time.now;
    this.shade = undefined;
    this.input.keyboard!.on('keydown-ESC', () => {
      if (this.levelEnded || this.dying) return;
      const paused = !this.pausedByPlayer;
      this.pausedByPlayer = paused;
      this.hitstopUntil = 0; // a real pause supersedes any hitstop in flight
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
          this.nailStreak();
          this.player.gainSoul();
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
    this.game.events.emit(EVT.SOUL, this.player.soul);
    this.game.events.emit(EVT.LIFEBLOOD, this.player.lifeblood);
  }

  private emitHp() { this.game.events.emit(EVT.HP, this.player.hp); }

  /** Freeze the world for a few frames so a landed blow reads as impact. */
  private hitstop(ms: number) {
    if (this.levelEnded || this.dying || this.pausedByPlayer) return;
    this.hitstopUntil = Math.max(this.hitstopUntil, this.time.now + ms);
    this.physics.world.pause();
  }

  private onPlayerHurt() {
    // no colour wash over the screen — the freeze, the shake and the Knight's
    // own i-frame blink carry the hit
    this.hitstop(90);
    this.cameras.main.shake(120, 0.004);
  }

  /** Living cave air: a light shaft over the starting drop, dust motes
   *  drifting around the camera, and water drips from random ceilings. */
  private setupAtmosphere() {
    // sun bleeding in from the surface: anchored inside the ceiling rock (top
    // edge hidden by tiles) and long enough that the rock at the shaft's bend
    // is what cuts it off, not the texture
    const beam = this.add.image(35 * 16, 4, 'light-beam').setOrigin(0.5, 0)
      .setDisplaySize(120, 620).setAngle(5)
      .setDepth(-8).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.75);
    this.tweens.add({ targets: beam, alpha: 0.45, duration: 2800,
      yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    // dust motes: spawned in world space in a window around the camera
    this.add.particles(0, 0, 'mote', {
      x: () => this.cameras.main.midPoint.x + Phaser.Math.Between(-220, 220),
      y: () => this.cameras.main.midPoint.y + Phaser.Math.Between(-130, 130),
      speedX: { min: -6, max: 6 }, speedY: { min: -4, max: 3 },
      alpha: { start: 0.65, end: 0 }, scale: { min: 0.7, max: 1.2 },
      lifespan: 6000, frequency: 240,
    }).setDepth(20);

    // drip points: air cells right under rock with some headroom below
    const t = this.level.terrain;
    const solid = (x: number, y: number) => t.getTileAt(x, y) !== null;
    for (let y = 1; y < t.layer.height - 2; y++) {
      for (let x = 1; x < t.layer.width - 1; x++) {
        if (solid(x, y) || !solid(x, y - 1) || solid(x, y + 1) || solid(x, y + 2)) continue;
        if (((x * 2654435761) ^ (y * 40503)) % 41 !== 0) continue;
        let fy = y + 1;
        while (fy < t.layer.height && !solid(x, fy)) fy++;
        if (fy - y < 3) continue;
        this.drips.push({ x: x * 16 + 8, top: y * 16 + 2, floor: fy * 16 });
      }
    }
    this.time.addEvent({ delay: 420, loop: true, callback: () => this.spawnDrip() });
  }

  private spawnDrip() {
    if (this.physics.world.isPaused || this.levelEnded) return;
    const cam = this.cameras.main.midPoint;
    const near = this.drips.filter(d =>
      Math.abs(d.x - cam.x) < 250 && d.top > cam.y - 150 && d.top < cam.y + 130);
    if (!near.length || Math.random() < 0.4) return;
    const d = Phaser.Utils.Array.GetRandom(near);
    const drop = this.add.image(d.x, d.top, 'droplet').setDepth(-6).setAlpha(0);
    this.tweens.add({ targets: drop, alpha: 0.9, duration: 260, // swells...
      onComplete: () => this.tweens.add({ targets: drop, y: d.floor - 2, // ...falls
        duration: Math.sqrt((d.floor - d.top) / 450) * 1000, ease: 'Quad.In',
        onComplete: () => { // ...splashes
          const splash = this.add.circle(d.x, d.floor - 1, 2, 0x9ec4e0, 0.7).setDepth(-6);
          this.tweens.add({ targets: splash, radius: 5, alpha: 0, duration: 200,
            onComplete: () => splash.destroy() });
          drop.destroy();
        } }) });
  }

  /** Deterministic background decoration: ferns/mushrooms/rubble on floors,
   *  vines/roots under ceilings. Pure visuals — no physics, behind terrain. */
  private scatterProps() {
    const t = this.level.terrain;
    const solid = (x: number, y: number) => t.getTileAt(x, y) !== null;
    for (let y = 1; y < t.layer.height - 1; y++) {
      for (let x = 1; x < t.layer.width - 1; x++) {
        if (solid(x, y) || this.level.spikes.getTileAt(x, y) !== null) continue;
        const h = (((x * 73856093) ^ (y * 19349663)) >>> 0) % 100;
        if (solid(x, y + 1) && h < 8) {
          const frame = [0, 1, 4, 5][h % 4]; // fern, mushrooms, rubble, carved block
          this.add.image(x * 16 + 8, y * 16 + 16, 'props', frame)
            .setOrigin(0.5, 1).setDepth(-10).setAlpha(0.95);
        } else if (solid(x, y - 1) && h >= 93) {
          const frame = 2 + h % 2; // vine, root
          this.add.image(x * 16 + 8, y * 16, 'props', frame)
            .setOrigin(0.5, 0).setDepth(-10).setAlpha(0.95);
        }
      }
    }
  }

  private finishLevel() {
    if (this.levelEnded) return;
    this.levelEnded = true;
    const geoState = this.registry.get('geoState') as GeoState;
    this.cameras.main.fadeOut(800, 0, 0, 0);
    this.game.events.emit(EVT.LEVEL_END,
      { geo: geoState.carried, timeMs: this.time.now - this.startedAt });
  }

  private spawnBreakable(cx: number, cy: number, kind: WallKind,
                         hp?: number, width?: number) {
    const wall = new Breakable(this, cx, cy, kind, this.level.terrain, hp, width);
    const broken: string[] = this.registry.get('brokenWalls') ?? [];
    if (broken.includes(wall.id)) { wall.destroy(); return; }
    this.physics.add.collider(this.player, wall);
    this.physics.add.collider(this.enemies, wall);
    this.physics.add.overlap(this.nail, wall, () => {
      if (!this.nail.active || !wall.active) return;
      wall.hit(this.player.x, this.nail.swingId);
      this.nailStreak();
      this.hitstop(45);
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

  private lastStreakSwing = -1;
  /** One horizontal ray of light per swing, thrown out the instant a strike
   *  connects with an enemy or object — deduped so overlap frames can't spam it. */
  private nailStreak() {
    if (this.nail.swingId === this.lastStreakSwing) return;
    this.lastStreakSwing = this.nail.swingId;
    const dir = this.nail.dir;
    const facing = dir === 'left' ? -1 : 1;
    const angle = dir === 'up' ? -90 : dir === 'down' ? 90 : 0;
    slashStreak(this, this.nail.x, this.nail.y, facing, angle);
  }

  update(time: number) {
    // hitstop holds the world still briefly, then hands physics back
    if (this.hitstopUntil > 0 && time >= this.hitstopUntil) {
      this.hitstopUntil = 0;
      if (!this.pausedByPlayer) this.physics.resume();
    }
    if (this.physics.world.isPaused || this.levelEnded) return;
    // fury embers ride the Knight's eye sockets
    if (this.registry.get('hasFury')) {
      const f = this.player.facing;
      this.furyEyes[0].setVisible(true).setPosition(this.player.x - 3.5 * f, this.player.y - 1);
      this.furyEyes[1].setVisible(true).setPosition(this.player.x + 3.5 * f, this.player.y - 1);
    }
    this.player.update(time);
    this.collapsingTerrain.update();
    this.nail.follow();
    // left-ascent curtain: reveal near it, re-hide when away
    const curtainTarget = this.player.x < 24 * 16 ? 0 : 1;
    this.curtain.alpha = Phaser.Math.Linear(this.curtain.alpha, curtainTarget, 0.06);
    // backdrops and vignette ride the camera; each layer drifts at its own
    // fraction of camera speed — depth through parallax
    const mid = this.cameras.main.midPoint;
    this.bgFar.setPosition(mid.x, mid.y);
    this.bgNear.setPosition(mid.x, mid.y);
    this.vignette.setPosition(mid.x, mid.y);
    this.bgFar.tilePositionX = this.cameras.main.scrollX * 0.25;
    this.bgFar.tilePositionY = this.cameras.main.scrollY * 0.15;
    this.bgNear.tilePositionX = this.cameras.main.scrollX * 0.55;
    this.bgNear.tilePositionY = this.cameras.main.scrollY * 0.45;
    if (this.nail.active && this.nail.dir === 'down' && this.spikesUnderNail())
      this.player.pogo();
    // Focus glow: swells with charge, snaps bright on each healed mask
    if (this.player.focusing) {
      this.focusGlow.setVisible(true).setPosition(this.player.x, this.player.y + 2);
      this.focusGlow.setAlpha(0.12 + this.player.focusProgress * 0.3);
      this.focusGlow.setScale(0.7 + this.player.focusProgress * 0.5);
    } else this.focusGlow.setVisible(false);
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
      // the level itself resets, but the geo stays behind in a Shade that
      // has to be hunted down at the spot of death to get it back
      const geoState = this.registry.get('geoState') as GeoState;
      const deathAt = { x: this.player.x, y: this.player.y };
      resetRun(this.registry);
      geoState.onDeath();
      this.registry.set('geoState', geoState);
      // the Shade always appears at the spot of death, even with no geo to hold
      // — as in the original; killing it just returns whatever it carried (0+)
      this.registry.set('shadePos', deathAt);
      this.game.events.emit(EVT.GEO, 0);
      this.cameras.main.fadeOut(900, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.cameras.main.resetFX();
        this.scene.restart();
      });
    }
  }
}
