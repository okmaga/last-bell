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
  RES: 4,                // higher supersample = less blocky on retina / iPad
  CHAR_SCALE: 1.55,      // sprites drawn larger (paired with denser pixel grids)
  GROUND_Y: 232,

  // --- Arena (fixed camera; base sits in the center) ---
  BASE_HALF_W: 72,       // half-width of the base hitbox (gate walls)
  PLAY_SPAN: 150,        // how far left/right of center Hana can patrol
  SPAWN_PAD: 40,         // zombies spawn this many px past either screen edge

  // --- Coins ---
  COIN_MAGNET_R: 420,    // pull coins toward Hana from nearly full-screen
  COIN_MAGNET_SPEED: 340,
  COIN_PICK_R: 20,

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

  // --- Gate & wooden walls ---
  GATE_HP: 100,
  // Wall HP by level (0 = no planks; projectiles hit the gate raw)
  WALL_HP: [0, 50, 90, 140, 200, 280],
  WALL_MELEE_ABSORB: 0.65, // share of zombie bites the wood soaks while standing
  WALL_DEPTH: 18,          // how far out from the base the plank line sits

  // --- Zombies: [hp, speed, touch damage, score, coins] ---
  WALKER:  { hp: 3,  speed: 28,  dmg: 1, score: 100, coins: 2, throwRange: 150, throwCd: 2.8, throwDmg: 3 },
  RUNNER:  { hp: 2,  speed: 70,  dmg: 1, score: 150, coins: 3 },
  BRUTE:   { hp: 14, speed: 16,  dmg: 2, score: 400, coins: 6 },
  SPITTER: { hp: 3,  speed: 18,  dmg: 1, score: 250, coins: 4, range: 210, cooldown: 2.2, spitDmg: 7 },
  // Occasional announced tank — not in every pack
  BIG_GUY: {
    firstAt: 40,         // earliest spawn (seconds)
    minCd: 26,
    maxCd: 44,
    hpMult: 1.65,
    speedMult: 0.85,
    scale: 1.45,
    gateBiteMult: 2.4,
    scoreMult: 1.8,
    coins: 10,
  },
  GATE_BITE: 4,          // damage when a zombie reaches the base
  DROP_HEAL_RATE: 0.06,
  HEAL_AMOUNT: 2,
  GLOB_GRAVITY: 430,
  GLOB_FLIGHT: 0.9,
  BONE_SPEED: 160,

  // --- Upgrades (stand still on a shrine to deposit coins) ---
  COIN_CARRY_CAP: 99,
  PAD_R: 28,
  DEPOSIT_RATE: 7,       // coins poured per second while standing still
  DEPOSIT_STILL: 28,     // |vx| must be below this to deposit (no drive-by buys)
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
  TOWER_BASE: { dmg: 1, rate: 1.6, range: 180 },
  TOWER_SLOTS: 2,
  // Towers already aim by distance in 2D — ready for flying bats later (z.flying).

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
