// ============================================================
// LAST BELL — all the knobs in one place.
// Change numbers, save, refresh. That's the whole workflow.
// ============================================================

export const CFG = {
  // --- Branding (rename the game here) ---
  TITLE: 'LAST BELL',
  TAGLINE: 'AFTER-SCHOOL ZOMBIE RUN',
  HERO_NAME: 'HANA',
  DEDICATION: 'FOR LIA',     // shows on the title screen under the tagline

  // --- Screen ---
  VIEW_H: 270,               // logical world height (gameplay units)
  RES: 3,                    // render supersampling: buffer = logical x RES (crisper)
  CHAR_SCALE: 4 / 3,         // characters/props drawn this much larger than their grids
  GROUND_Y: 232,

  // --- Player ---
  PLAYER_HP: 6,
  PLAYER_SPEED: 115,         // px/s
  PLAYER_ACCEL: 1100,
  PLAYER_FRICTION: 800,
  JUMP_VELOCITY: 340,
  GRAVITY: 1000,
  MAX_FALL: 430,
  COYOTE_TIME: 0.09,         // seconds of forgiveness after leaving a ledge
  JUMP_BUFFER: 0.12,
  HURT_IFRAMES: 1.0,         // seconds of invulnerability after a hit
  HURT_KNOCKBACK: 130,

  // --- Blaster ---
  FIRE_RATE: 5.5,            // shots per second while held
  BULLET_SPEED: 380,
  BULLET_DMG: 1,

  // --- Power-up (grab a snack at full health) ---
  POWER_TIME: 7,             // seconds of big bolts
  POWER_DMG: 2,              // damage per big bolt

  // --- Ult: SKULL STORM ---
  ULT_KILLS: 10,             // kills to fully charge
  ULT_TRICKLE: 7,            // ...plus 1 free charge tick every N seconds
  ULT_SKULLS: 12,
  ULT_DURATION: 1.1,

  // --- Zombies: [hp, speed, touch damage, score] ---
  WALKER:  { hp: 4,  speed: 24,  dmg: 1, score: 100 },
  RUNNER:  { hp: 3,  speed: 66,  dmg: 1, score: 150 },
  BRUTE:   { hp: 16, speed: 14,  dmg: 2, score: 400 },
  SPITTER: { hp: 5,  speed: 15,  dmg: 1, score: 250, range: 185, cooldown: 2.0 },
  POUNCER: { hp: 3,  speed: 40,  dmg: 1, score: 200, leapRange: 130, leapCd: 2.4 },
  HURLER:  { hp: 5,  speed: 13,  dmg: 1, score: 300, range: 250, cooldown: 2.8 },
  AGGRO_RANGE: 170,          // how close before a zombie notices you (ranged types use their range instead)
  DROP_RATE: 0.12,           // chance a zombie drops a snack
  HEAL_AMOUNT: 2,
  GLOB_GRAVITY: 430,         // arc of spat goo
  GLOB_FLIGHT: 0.85,         // seconds a spit takes to land (lower = flatter, faster)
  BONE_SPEED: 175,           // hurler bones fly flat at chest height — jump them

  // --- THE PRINCIPAL (level 5 boss) ---
  BOSS: { hp: 80, speed: 17, chargeSpeed: 255, dmg: 2, score: 2000 },

  // --- Feel ---
  STREAK_WINDOW: 2.5,        // seconds between kills to keep a combo alive
  SHAKE_MULT: 1.0,           // set 0 to disable screen shake
  JOY_JUMP: true,            // flick joystick up to jump (jump button always works)

  // --- Colors (the game's mood lives here) ---
  INK: '#120b1c',
  BG: '#141021',
  ACCENT: '#ff4f9a',         // pink — bolts, UI, ult
  GOO: '#8dff70',            // zombie goo (green, not gore)
  BONE: '#efe7d7',
};
