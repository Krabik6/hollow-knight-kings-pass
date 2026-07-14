import Phaser from 'phaser';
import { CONFIG } from '../config';
import { nextState, type PlayerState } from '../logic/playerFsm';
import { audio } from '../audio/AudioEngine';
import type { NailHitbox } from './NailHitbox';

export class Player extends Phaser.Physics.Arcade.Sprite {
  state: PlayerState = 'idle';
  facing: 1 | -1 = 1;
  hurtFlag = false;
  deadFlag = false;
  nail!: NailHitbox; // assigned by GameScene
  safeGroundValidator: (x: number, y: number) => boolean = () => true; // assigned by GameScene
  hp = CONFIG.PLAYER_MAX_HP;
  private invulnUntil = -Infinity;
  private safeGround = new Phaser.Math.Vector2();
  protected lastGroundedAt = 0;
  private jumpBufferedAt = -Infinity;
  private lastAttackAt = -Infinity;
  private recoilUntil = -Infinity;
  keys!: {
    left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key;
    jump: Phaser.Input.Keyboard.Key; jump2: Phaser.Input.Keyboard.Key;
    attack: Phaser.Input.Keyboard.Key;
  };

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'knight', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setBodySize(14, 24).setOffset(5, 8);
    this.setMaxVelocity(CONFIG.RUN_SPEED, CONFIG.MAX_FALL_SPEED);
    this.setCollideWorldBounds(true);
    const K = Phaser.Input.Keyboard.KeyCodes;
    const kb = scene.input.keyboard!;
    this.keys = {
      left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT),
      up: kb.addKey(K.UP), down: kb.addKey(K.DOWN),
      a: kb.addKey(K.A), d: kb.addKey(K.D), w: kb.addKey(K.W), s: kb.addKey(K.S),
      jump: kb.addKey(K.Z), jump2: kb.addKey(K.SPACE), attack: kb.addKey(K.X),
    };
    this.createAnims();
    this.play('knight-idle');
    this.safeGround.set(x, y);
  }

  get invulnerable() { return this.scene.time.now < this.invulnUntil; }

  takeDamage(fromX: number): boolean {
    if (this.invulnerable || this.deadFlag) return false;
    this.hp--;
    audio.hurt();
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
    if (body.blocked.down && Math.abs(body.velocity.x) < 1 &&
        this.safeGroundValidator(this.x, this.y))
      this.safeGround.set(this.x, this.y);
  }

  hazardRespawn() {
    this.setPosition(this.safeGround.x, this.safeGround.y);
    this.setVelocity(0, 0);
  }

  private createAnims() {
    const a = this.scene.anims;
    if (a.exists('knight-idle')) return;
    a.create({ key: 'knight-idle', frames: a.generateFrameNumbers('knight', { start: 0, end: 3 }), frameRate: 6, repeat: -1 });
    a.create({ key: 'knight-run', frames: a.generateFrameNumbers('knight', { start: 4, end: 9 }), frameRate: 12, repeat: -1 });
    a.create({ key: 'knight-jump', frames: [{ key: 'knight', frame: 10 }], frameRate: 1 });
    a.create({ key: 'knight-fall', frames: [{ key: 'knight', frame: 11 }], frameRate: 1 });
    a.create({ key: 'knight-hurt', frames: a.generateFrameNumbers('knight', { start: 12, end: 13 }), frameRate: 8 });
    a.create({ key: 'knight-death', frames: a.generateFrameNumbers('knight', { start: 14, end: 17 }), frameRate: 6 });
  }

  protected readInput() {
    return {
      left: this.keys.left.isDown || this.keys.a.isDown,
      right: this.keys.right.isDown || this.keys.d.isDown,
      up: this.keys.up.isDown || this.keys.w.isDown,
      downDir: this.keys.down.isDown || this.keys.s.isDown,
      jumpDown: this.keys.jump.isDown || this.keys.jump2.isDown,
      jumpPressed: Phaser.Input.Keyboard.JustDown(this.keys.jump) ||
                   Phaser.Input.Keyboard.JustDown(this.keys.jump2),
    };
  }

  tryAttack(time: number, inp: { up: boolean; downDir: boolean }) {
    if (time - this.lastAttackAt < CONFIG.NAIL_COOLDOWN_MS) return;
    if (!Phaser.Input.Keyboard.JustDown(this.keys.attack)) return;
    this.lastAttackAt = time;
    const onGround = (this.body as Phaser.Physics.Arcade.Body).blocked.down;
    const dir = inp.up ? 'up'
      : inp.downDir && !onGround ? 'down'
      : this.facing === 1 ? 'right' : 'left';
    this.nail.activate(dir);
  }

  pogo() {
    this.setVelocityY(CONFIG.POGO_VELOCITY);
    this.lastGroundedAt = -Infinity; // no coyote jump after pogo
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

    if (onGround) this.lastGroundedAt = time;
    if (inp.jumpPressed) this.jumpBufferedAt = time;
    if (this.nail) this.tryAttack(time, inp);
    this.trackSafeGround();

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
        this.jumpBufferedAt = -Infinity;
        this.lastGroundedAt = -Infinity;
      }
      // variable height: release cuts upward velocity
      if (!inp.jumpDown && body.velocity.y < 0)
        this.setVelocityY(body.velocity.y * CONFIG.JUMP_CUT_MULT);
    }

    const prev = this.state;
    this.state = nextState(this.state, {
      onGround, vy: body.velocity.y,
      moving: Math.abs(body.velocity.x) > 1,
      hurt: this.hurtFlag, dead: this.deadFlag,
    });
    if (this.state !== prev) this.play(`knight-${this.state}`, true);
  }
}
