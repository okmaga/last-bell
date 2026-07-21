// ============================================================
// LAST BELL — all the knobs in one place.
// Change numbers, save, refresh. That's the whole workflow.
// ============================================================

export const CFG = {
  // --- Branding ---
  TITLE: 'LAST BELL',
  TAGLINE: 'HOLD THE SCHOOL GATE',
  HERO_NAME: 'HANA',
  DEDICATION: 'FOR LIA',

  // --- Screen ---
  VIEW_H: 270,
  RES: 3,
  CHAR_SCALE: 4 / 3,
  GROUND_Y: 232,

  // --- Arena (world coords; camera is fixed) ---
  GATE_X: 54,
  GATE_W: 48,
  PLAY_MIN_X: 70,
  PLAY_MAX_FRAC: 0.52,   // player can't walk past this fraction of the view
  SPAWN_PAD: 36,         // zombies spawn this many px past the right edge

  // --- Player ---
  PLAYER_HP: 6,
  PLAYER_SPEED: 130,
  PLAYER_ACCEL: 1200,
  PLAYER_FRICTION: 900,
  JUMP_VELOCITY: 320,
  GRAVITY: 1000,
  MAX_FALL: 430,
  COYOTE_TIME: 0.09,
  JUMP_BUFFER: 0.12,
  HURT_IFRAMES: 1.0,
  HURT_KNOCKBACK: 110,
  RESPAWN_IFRAMES: 2.2,
  MAX_RESPAWNS: 2,        // die twice and come back; third death ends the run
  DEATH_GATE_PENALTY: 18, // gate HP lost on each player death
  DEATH_HP_PENALTY: 1,    // max hearts lost permanently per death (min 3)

  // --- Blaster (auto-aims nearest zombie) ---
  FIRE_RATE: 5.5,
  BULLET_SPEED: 400,
  BULLET_DMG: 1,
  AIM_RANGE: 280,
  AIM_RETARGET: 0.18,    // stick to current target this long before switching

  // --- Ult: SKULL STORM ---
  ULT_KILLS: 12,
  ULT_TRICKLE: 9,
  ULT_SKULLS: 12,
  ULT_DURATION: 1.1,

  // --- Gate ---
  GATE_HP: 100,

  // --- Zombies: [hp, speed, touch damage, score, coins] ---
  WALKER:  { hp: 3,  speed: 28,  dmg: 1, score: 100, coins: 2 },
  RUNNER:  { hp: 2,  speed: 70,  dmg: 1, score: 150, coins: 3 },
  BRUTE:   { hp: 14, speed: 16,  dmg: 2, score: 400, coins: 6 },
  SPITTER: { hp: 3,  speed: 18,  dmg: 1, score: 250, coins: 4, range: 200, cooldown: 2.4 },
  GATE_BITE: 4,          // damage to gate when a zombie reaches it
  DROP_HEAL_RATE: 0.06,
  HEAL_AMOUNT: 2,
  GLOB_GRAVITY: 430,
  GLOB_FLIGHT: 0.85,

  // --- Coins & upgrades ---
  COIN_PICK_R: 22,
  COIN_CARRY_CAP: 99,
  PAD_R: 28,
  UPGRADES: {
    hero: {
      label: 'HERO',
      max: 6,
      costs: [8, 14, 22, 34, 50, 72],
      // cumulative bonuses applied from level
    },
    wall: {
      label: 'WALL',
      max: 5,
      costs: [10, 18, 28, 42, 60],
    },
    tower: {
      label: 'TOWER',
      max: 5,
      costs: [16, 26, 40, 58, 80],
    },
  },
  TOWER_BASE: { dmg: 1, rate: 1.6, range: 160 },
  TOWER_SLOTS: 2,

  // --- Feel ---
  STREAK_WINDOW: 2.5,
  SHAKE_MULT: 1.0,
  JOY_JUMP: true,

  // --- Colors ---
  INK: '#120b1c',
  BG: '#141021',
  ACCENT: '#ff4f9a',
  GOO: '#8dff70',
  BONE: '#efe7d7',
  COIN: '#ffd75e',
};
