import Phaser from 'phaser';
import { CONFIG } from '../config';
import { nextState, type PlayerState } from '../logic/playerFsm';
import { audio } from '../audio/AudioEngine';
import type { NailHitbox } from './NailHitbox';
import { dustPuff } from './debris';

export class Player extends Phaser.Physics.Arcade.Sprite {
  state: PlayerState = 'idle';
  facing: 1 | -1 = 1;
  hurtFlag = false;
  deadFlag = false;
  nail!: NailHitbox; // assigned by GameScene
  safeGroundValidator: (x: number, y: number) => boolean = () => true; // assigned by GameScene
  hp = CONFIG.PLAYER_MAX_HP;
  lifeblood = 0;   // temporary blue masks: stack past the max, cannot be healed
  soul = 0;
  focusing = false;
  focusProgress = 0; // 0..1 towards the next healed mask, for the visual glow
  private focusCharge = 0;
  private focusChain = false; // true once a mask healed without releasing
  private invulnUntil = -Infinity;
  private safeGround = new Phaser.Math.Vector2();
  protected lastGroundedAt = 0;
  private jumpBufferedAt = -Infinity;
  private lastAttackAt = -Infinity;
  private recoilUntil = -Infinity;
  private attackAnimUntil = -Infinity;
  private currentAnim = 'knight-idle';
  private pogoBoost = false; // rising off a nail bounce, not off a jump
  private nextStepAt = 0;
  private wasOnGround = true;
  private lastAirVy = 0; // downward speed just before touching down, for landing dust
  keys!: {
    left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key;
    jump: Phaser.Input.Keyboard.Key;
    attack: Phaser.Input.Keyboard.Key;
    focus: Phaser.Input.Keyboard.Key;
  };

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'knight', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setBodySize(14, 24).setOffset(5, 8);
    this.setMaxVelocity(CONFIG.RUN_SPEED, 1000); // fall speed is clamped manually in update
    this.setCollideWorldBounds(true);
    const K = Phaser.Input.Keyboard.KeyCodes;
    const kb = scene.input.keyboard!;
    this.keys = {
      left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT),
      up: kb.addKey(K.UP), down: kb.addKey(K.DOWN),
      jump: kb.addKey(K.Z), attack: kb.addKey(K.X),
      focus: kb.addKey(K.A),
    };
    this.createAnims();
    this.play('knight-idle');
    this.safeGround.set(x, y);
  }

  get invulnerable() { return this.scene.time.now < this.invulnUntil; }

  /** Striking enemies gathers SOUL. */
  gainSoul(n = CONFIG.SOUL_PER_HIT) {
    this.soul = Math.min(CONFIG.SOUL_MAX, this.soul + n);
    this.scene.game.events.emit('soul-changed', this.soul);
  }

  /** Hold FOCUS on the ground to drain SOUL and heal. Returns true while
   *  channeling; any hit or release wastes the partial charge (as in HK). */
  private updateFocus(delta: number, focusDown: boolean, onGround: boolean): boolean {
    const can = focusDown && onGround && this.state !== 'hurt' &&
      this.soul >= CONFIG.FOCUS_COST && this.hp < CONFIG.PLAYER_MAX_HP;
    if (!can) {
      this.focusing = false;
      this.focusCharge = 0;
      this.focusChain = false;
      this.focusProgress = 0;
      return false;
    }
    this.focusing = true;
    this.focusCharge += delta;
    const need = this.focusChain ? CONFIG.FOCUS_NEXT_MS : CONFIG.FOCUS_FIRST_MS;
    this.focusProgress = Math.min(1, this.focusCharge / need);
    if (this.focusCharge >= need) {
      this.focusCharge -= need;
      this.focusChain = true;
      this.soul -= CONFIG.FOCUS_COST;
      this.hp++;
      audio.focusHeal();
      this.scene.game.events.emit('soul-changed', this.soul);
      this.scene.game.events.emit('hp-changed', this.hp);
    }
    return true;
  }

  /** Absorbing a Lifeseed adds a temporary blue mask on top of the max. */
  gainLifeblood() {
    this.lifeblood++;
    this.scene.game.events.emit('lifeblood-changed', this.lifeblood);
  }

  takeDamage(fromX: number): boolean {
    if (this.invulnerable || this.deadFlag) return false;
    // lifeblood shields the regular masks and is spent first
    if (this.lifeblood > 0) {
      this.lifeblood--;
      this.scene.game.events.emit('lifeblood-changed', this.lifeblood);
    } else {
      this.hp--;
    }
    audio.hurt();
    this.scene.events.emit('player-hurt');
    this.invulnUntil = this.scene.time.now + CONFIG.IFRAMES_MS;
    this.hurtFlag = true;
    this.setVelocity(Math.sign(this.x - fromX) * CONFIG.KNOCKBACK_X, CONFIG.KNOCKBACK_Y);
    this.scene.tweens.add({ targets: this, alpha: 0.3, yoyo: true, repeat: 7,
      duration: CONFIG.IFRAMES_MS / 16 });
    this.scene.time.delayedCall(300, () => {
      this.hurtFlag = false;
      if (this.state === 'hurt') this.state = 'idle';
    });
    if (this.hp <= 0) this.deadFlag = true;
    return true;
  }

  private trackSafeGround() {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.down && this.safeGroundValidator(this.x, this.y))
      this.safeGround.set(this.x, this.y);
  }

  hazardRespawn() {
    this.setPosition(this.safeGround.x, this.safeGround.y);
    this.setVelocity(0, 0);
  }

  private createAnims() {
    const a = this.scene.anims;
    if (a.exists('knight-idle')) return;
    a.create({ key: 'knight-idle', frames: a.generateFrameNumbers('knight', { start: 0, end: 5 }), frameRate: 5, repeat: -1 });
    a.create({ key: 'knight-run', frames: a.generateFrameNumbers('knight', { start: 6, end: 13 }), frameRate: 14, repeat: -1 });
    a.create({ key: 'knight-jump', frames: a.generateFrameNumbers('knight', { start: 14, end: 15 }), frameRate: 8 });
    a.create({ key: 'knight-fall', frames: a.generateFrameNumbers('knight', { start: 16, end: 17 }), frameRate: 6, repeat: -1 });
    a.create({ key: 'knight-hurt', frames: a.generateFrameNumbers('knight', { start: 18, end: 19 }), frameRate: 8 });
    a.create({ key: 'knight-death', frames: a.generateFrameNumbers('knight', { start: 20, end: 25 }), frameRate: 7 });
    a.create({ key: 'knight-attack', frames: a.generateFrameNumbers('knight', { start: 26, end: 27 }), frameRate: 14 });
    a.create({ key: 'knight-focus', frames: [{ key: 'knight', frame: 28 }], frameRate: 1 });
  }

  protected readInput() {
    return {
      left: this.keys.left.isDown,
      right: this.keys.right.isDown,
      up: this.keys.up.isDown,
      downDir: this.keys.down.isDown,
      jumpDown: this.keys.jump.isDown,
      jumpPressed: Phaser.Input.Keyboard.JustDown(this.keys.jump),
    };
  }

  tryAttack(time: number, inp: { up: boolean; downDir: boolean }) {
    if (time - this.lastAttackAt < CONFIG.NAIL_COOLDOWN_MS) return;
    if (!Phaser.Input.Keyboard.JustDown(this.keys.attack)) return;
    this.lastAttackAt = time;
    this.attackAnimUntil = time + CONFIG.NAIL_ACTIVE_MS;
    const onGround = (this.body as Phaser.Physics.Arcade.Body).blocked.down;
    // in the air Down wins over Up: pogo must not be stolen by a stray Up press
    const dir = inp.downDir && !onGround ? 'down'
      : inp.up ? 'up'
      : this.facing === 1 ? 'right' : 'left';
    this.nail.activate(dir);
  }

  pogo() {
    this.setVelocityY(CONFIG.POGO_VELOCITY);
    this.lastGroundedAt = -Infinity; // no coyote jump after pogo
    this.pogoBoost = true;           // fixed height: the jump key must not cut it
  }

  recoil() {
    if (this.nail.dir === 'up') return;
    const dir = this.nail.dir === 'left' ? 1 : -1;
    this.setVelocityX(dir * CONFIG.NAIL_RECOIL);
    this.recoilUntil = this.scene.time.now + 100;
  }

  update(time: number) {
    if (this.deadFlag) return;
    const body = this.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down;
    const inp = this.readInput();

    // landing dust: a puff scaled to how hard the Knight hit the ground
    if (onGround && !this.wasOnGround && this.lastAirVy > 120) {
      const n = this.lastAirVy > 340 ? 6 : this.lastAirVy > 220 ? 4 : 2;
      dustPuff(this.scene, this.x, this.y + 15, n, 8);
    }
    if (!onGround) this.lastAirVy = body.velocity.y;
    this.wasOnGround = onGround;

    if (onGround) this.lastGroundedAt = time;
    // the bounce arc ends once it peaks or the ground is reached
    if (onGround || body.velocity.y >= 0) this.pogoBoost = false;
    if (inp.jumpPressed) this.jumpBufferedAt = time;
    this.trackSafeGround();

    // Focus: channeling roots the Knight — no moving, attacking or jumping
    const focusDown = this.keys.focus.isDown && !inp.jumpDown;
    if (this.updateFocus(this.scene.game.loop.delta, focusDown, onGround)) {
      this.setVelocityX(0);
      this.state = nextState(this.state, { onGround, vy: body.velocity.y,
        moving: false, hurt: this.hurtFlag, dead: this.deadFlag });
      this.setAnim('knight-focus');
      return;
    }
    if (this.nail) this.tryAttack(time, inp);

    const inRecoil = time < this.recoilUntil;
    if (this.state !== 'hurt') {
      // horizontal: instant accel/stop, HK-style (suspended during nail recoil)
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (!inRecoil) this.setVelocityX(dir * CONFIG.RUN_SPEED);
      if (dir !== 0) { this.facing = dir as 1 | -1; this.setFlipX(dir < 0); }

      // jump: coyote + buffer
      const canCoyote = time - this.lastGroundedAt <= CONFIG.COYOTE_MS;
      const buffered = time - this.jumpBufferedAt <= CONFIG.JUMP_BUFFER_MS;
      if (buffered && canCoyote && body.velocity.y >= 0) {
        this.setVelocityY(CONFIG.JUMP_VELOCITY);
        audio.jump();
        dustPuff(this.scene, this.x, this.y + 15, 4, 7); // kick-off dust at the feet
        this.jumpBufferedAt = -Infinity;
        this.lastGroundedAt = -Infinity;
      }
      // variable height: releasing the key cuts a jump short — but never a
      // nail bounce, which always reaches its full arc
      if (!inp.jumpDown && body.velocity.y < 0 && !this.pogoBoost)
        this.setVelocityY(body.velocity.y * CONFIG.JUMP_CUT_MULT);
    }

    // terminal fall speed (max velocity is asymmetric: jumps may exceed it upward)
    if (body.velocity.y > CONFIG.MAX_FALL_SPEED)
      this.setVelocityY(CONFIG.MAX_FALL_SPEED);

    this.state = nextState(this.state, {
      onGround, vy: body.velocity.y,
      moving: Math.abs(body.velocity.x) > 1,
      hurt: this.hurtFlag, dead: this.deadFlag,
    });
    // footfalls, paced to the run cycle
    if (this.state === 'run' && time > this.nextStepAt) {
      audio.step();
      dustPuff(this.scene, this.x - this.facing * 5, this.y + 15, 3, 4); // kick behind the trailing foot
      this.nextStepAt = time + 260;
    }
    // the swing pose briefly overrides idle/run/air states, never hurt/death
    const attacking = time < this.attackAnimUntil &&
      this.state !== 'hurt' && !this.deadFlag;
    this.setAnim(attacking ? 'knight-attack' : `knight-${this.state}`);
  }

  private setAnim(key: string) {
    if (this.currentAnim === key) return;
    this.currentAnim = key;
    this.play(key, true);
  }
}
