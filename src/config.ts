export const CONFIG = {
  WIDTH: 432,   // logical view: ~27 tiles visible — HK-like framing
  HEIGHT: 243,  // 16:9, so Scale.FIT fills the browser without letterboxing
  // canvas renders at WIDTH*SS x HEIGHT*SS and cameras zoom by SS: art stays
  // chunky but motion quantizes to 1/SS px — scroll/fall judder disappears
  SS: 4,
  TILE: 16,
  GRAVITY: 760,
  RUN_SPEED: 200,
  JUMP_VELOCITY: -380,
  JUMP_CUT_MULT: 0.4,
  MAX_FALL_SPEED: 335,
  COYOTE_MS: 100,
  JUMP_BUFFER_MS: 100,
  NAIL_DAMAGE: 1,
  FURY_MULT: 1.75,
  NAIL_ACTIVE_MS: 150,
  NAIL_COOLDOWN_MS: 400,
  NAIL_RECOIL: 130,
  POGO_VELOCITY: -330,   // ~75% of jump height, fixed (jump key does not affect it)
  PLAYER_MAX_HP: 5,
  IFRAMES_MS: 1300,
  KNOCKBACK_X: 180,
  KNOCKBACK_Y: -150,
  ENEMY_KNOCKBACK: 140,
  CRAWLID_HP: 2,
  CRAWLID_SPEED: 40,
  CRAWLID_GEO: 3,
  VENGEFLY_HP: 2,
  VENGEFLY_SPEED: 70,
  VENGEFLY_AGGRO: 150,
  VENGEFLY_GEO: 3,
  SHADE_HP: 2,
  SHADE_AGGRO: 120,
  SHADE_SPEED: 55,
  BREAKABLE_HP: 3,
  // SOUL / Focus (timings straight from the original)
  SOUL_MAX: 99,
  SOUL_PER_HIT: 11,
  FOCUS_COST: 33,
  FOCUS_FIRST_MS: 1141,   // first mask incl. 250ms startup
  FOCUS_NEXT_MS: 891,     // each following mask while held
  // Lifeblood: temporary blue masks stacked on top of the regular ones
  LIFESEEDS_PER_COCOON: 3,
  LIFESEED_SPEED: 42,
} as const;

export const EVT = {
  HP: 'hp-changed',
  SOUL: 'soul-changed',
  LIFEBLOOD: 'lifeblood-changed',
  GEO: 'geo-changed',
  NOTIFY: 'notify',
  PLAYER_DIED: 'player-died',
  LEVEL_END: 'level-end',
  PAUSE: 'pause-toggled',
} as const;
