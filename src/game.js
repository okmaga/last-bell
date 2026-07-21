// ============================================================
// GAME — hold the school gate. Auto-aim, coins, upgrade pads,
// escalating horde, timer win, two respawns then you're done.
// ============================================================

import { CFG } from './config.js';
import { DIFFICULTIES, rosterAt, spawnInterval, packSize, drawArena, drawGate, drawPad } from './levels.js';
import { drawAnchored, blit, drawText } from './art.js';
import { sfx, startMusic, stopMusic, setMuted, isMuted } from './audio.js';
import { input } from './input.js';
import * as UI from './ui.js';

const G = CFG.GROUND_Y;
const overlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
  ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

const Z_STATS = { walker: CFG.WALKER, runner: CFG.RUNNER, brute: CFG.BRUTE, spitter: CFG.SPITTER };
const Z_BOX = { walker: [16, 30], runner: [16, 28], brute: [24, 38], spitter: [15, 27] };
const P_BOX = [13, 34];

function heroBonus(level) {
  return {
    dmg: 1 + level * 0.35,
    rate: 1 + level * 0.12,
    speed: 1 + level * 0.04,
    magnet: 1 + level * 0.15,
  };
}

function wallBonus(level) {
  return { maxHp: Math.round(CFG.GATE_HP * (1 + level * 0.22)), repair: 12 + level * 8 };
}

function towerBonus(level) {
  if (level <= 0) return null;
  return {
    dmg: CFG.TOWER_BASE.dmg + (level - 1) * 0.75,
    rate: CFG.TOWER_BASE.rate + (level - 1) * 0.35,
    range: CFG.TOWER_BASE.range + (level - 1) * 18,
  };
}

export function createGame(S, diffIndex, hooks) {
  const diff = DIFFICULTIES[diffIndex];
  const playMax = () => Math.max(CFG.PLAY_MIN_X + 40, hooks._viewW * CFG.PLAY_MAX_FRAC || 250);

  const player = {
    x: 120, y: G, vx: 0, vy: 0, hp: CFG.PLAYER_HP, maxHp: CFG.PLAYER_HP, facing: 1,
    onGround: true, coyote: 0, jumpBuf: 0, fireCd: 0, iframes: 0,
    animT: 0, fireFlash: 0, recoil: 0, dead: false, invuln: 0,
    aimX: 1, aimY: 0, targetId: null, targetStick: 0,
  };

  const gate = { hp: Math.round(CFG.GATE_HP * diff.gateMult), maxHp: Math.round(CFG.GATE_HP * diff.gateMult) };
  const zombies = [];
  const bullets = [], skulls = [], globs = [], particles = [], popups = [];
  const coins = [];
  const towers = [];
  let zombieSeq = 0;

  const upgrades = {
    hero: 0,
    wall: 0,
    tower: 0,
  };

  const pads = [
    { id: 'hero',  x: 88,  label: 'HERO',  level: 0, max: CFG.UPGRADES.hero.max, cost: CFG.UPGRADES.hero.costs[0] },
    { id: 'wall',  x: 148, label: 'WALL',  level: 0, max: CFG.UPGRADES.wall.max, cost: CFG.UPGRADES.wall.costs[0] },
    { id: 'tower', x: 208, label: 'TOWER', level: 0, max: CFG.UPGRADES.tower.max, cost: CFG.UPGRADES.tower.costs[0] },
  ];

  const st = {
    cam: 0, shake: 0, time: 0, score: 0, kills: 0, streak: 0, streakT: 0,
    hitsTaken: 0, deaths: 0, coins: 0, coinsSpent: 0,
    ult: 0, ultTrickle: 0, ulting: 0, dark: 0, hurtFlash: 0, whiteFlash: 0,
    state: 'play', intro: 2.2, paused: false, muted: isMuted(), slowmo: 0,
    toast: null, toastT: 0, groanT: 3, spawnT: 1.2,
    deadT: 0, winT: 0, respawnT: 0, ultReadyPing: false,
    ended: false,
  };

  function toast(text, dur = 1.6) { st.toast = text; st.toastT = dur; }

  function burst(x, y, n, color, spread = 90, grav = 380) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI - Math.PI;
      const v = 30 + Math.random() * spread;
      particles.push({
        x, y: y - 10 - Math.random() * 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
        life: 0.5 + Math.random() * 0.5, maxLife: 1, color, size: Math.random() < 0.3 ? 2 : 1, grav,
      });
    }
  }

  function chargeUlt(n = 1) {
    if (st.ult >= CFG.ULT_KILLS) return;
    st.ult = Math.min(CFG.ULT_KILLS, st.ult + n);
    if (st.ult >= CFG.ULT_KILLS) { sfx.ultReady(); st.ultReadyPing = true; toast('SKULL STORM READY!'); }
  }

  function makeZombie(type, x) {
    const base = Z_STATS[type];
    const id = ++zombieSeq;
    return {
      id, type, x, y: G, vx: 0,
      hp: Math.max(1, Math.round(base.hp * diff.hpMult)),
      maxHp: Math.max(1, Math.round(base.hp * diff.hpMult)),
      speed: base.speed * diff.speedMult,
      dir: -1, state: 'walk', animT: Math.random() * 10,
      skin: id % 3, flash: 0, stagger: 0,
      spitT: 0.8 + Math.random() * 1.2, windup: 0,
    };
  }

  function spitGlob(x0, y0, tx, ty, flight = CFG.GLOB_FLIGHT) {
    const vx = Math.max(-210, Math.min(210, (tx - x0) / flight));
    const vy = (ty - y0) / flight - 0.5 * CFG.GLOB_GRAVITY * flight;
    globs.push({ x: x0, y: y0, vx, vy });
    burst(x0, y0 + 8, 3, CFG.GOO, 40, 200);
    sfx.spit();
  }

  function dropCoins(z) {
    const n = Math.max(1, Math.round(Z_STATS[z.type].coins * diff.coinMult));
    for (let i = 0; i < n; i++) {
      coins.push({
        x: z.x + (Math.random() - 0.5) * 18,
        y: G, vx: (Math.random() - 0.5) * 40, bob: Math.random() * 6,
        taken: false, ttl: 14,
      });
    }
  }

  function killZombie(z, { charge = true } = {}) {
    if (z.hp <= 0 && z.deadFlag) return;
    z.hp = 0; z.deadFlag = true;
    burst(z.x, z.y, z.type === 'brute' ? 22 : 12, CFG.GOO, z.type === 'brute' ? 130 : 90);
    particles.push({ x: z.x, y: z.y - 18, vx: 0, vy: -22, life: 0.9, maxLife: 0.9, color: CFG.ACCENT, size: 1, grav: -10 });
    sfx.splat();
    st.shake = Math.max(st.shake, z.type === 'brute' ? 5 : 2.5);
    st.kills++;
    st.streak = st.streakT > 0 ? st.streak + 1 : 1;
    st.streakT = CFG.STREAK_WINDOW;
    if (st.streak > 1 && st.streak % 5 === 0) { toast(`COMBO x${st.streak}!`, 1.1); sfx.streak(st.streak / 5); }
    const gain = Math.round(Z_STATS[z.type].score * (1 + 0.05 * Math.min(st.streak - 1, 20)));
    st.score += gain;
    popups.push({ x: z.x, y: z.y - 26, text: `+${gain}`, color: CFG.ACCENT, t: 0.7 });
    if (charge) chargeUlt(1);
    dropCoins(z);
    if (Math.random() < CFG.DROP_HEAL_RATE || z.type === 'brute') {
      coins.push({ x: z.x, y: G, bob: 0, taken: false, ttl: 9, heal: true });
    }
  }

  function hurtGate(dmg) {
    gate.hp = Math.max(0, gate.hp - dmg);
    st.shake = Math.max(st.shake, 4 * CFG.SHAKE_MULT);
    sfx.hurt();
    if (gate.hp <= 0 && st.state === 'play') endRun(false, 'GATE FELL');
  }

  function hurtPlayer(dmg, fromX) {
    if (player.iframes > 0 || player.invuln > 0 || player.dead || st.state !== 'play') return;
    player.hp -= dmg;
    st.hitsTaken++;
    player.iframes = CFG.HURT_IFRAMES;
    const dir = player.x < fromX ? -1 : 1;
    player.vx = dir * CFG.HURT_KNOCKBACK;
    player.vy = -100;
    player.onGround = false;
    st.hurtFlash = 0.5;
    st.shake = Math.max(st.shake, 5 * CFG.SHAKE_MULT);
    sfx.hurt();
    if (player.hp <= 0) onPlayerDeath();
  }

  function onPlayerDeath() {
    if (st.ended || st.state === 'respawn') return;
    st.deaths++;
    player.dead = true;
    st.deadT = 0;
    sfx.dead();
    st.shake = Math.max(st.shake, 7);
    hurtGate(CFG.DEATH_GATE_PENALTY);
    if (st.ended) return;
    if (st.deaths > CFG.MAX_RESPAWNS) {
      endRun(false, 'OUT OF LIVES');
      return;
    }
    st.state = 'respawn';
    st.respawnT = 1.4;
    const left = CFG.MAX_RESPAWNS - st.deaths;
    toast(left > 0 ? `SHAKE IT OFF! ${left} LEFT` : 'LAST CHANCE!', 1.8);
  }

  function doRespawn() {
    player.dead = false;
    player.maxHp = Math.max(3, CFG.PLAYER_HP - st.deaths * CFG.DEATH_HP_PENALTY);
    player.hp = player.maxHp;
    player.x = 120;
    player.y = G;
    player.vx = 0;
    player.vy = 0;
    player.iframes = CFG.RESPAWN_IFRAMES;
    player.invuln = CFG.RESPAWN_IFRAMES;
    st.state = 'play';
    st.deadT = 0;
    burst(player.x, G, 16, CFG.ACCENT, 100, 200);
    sfx.ultReady();
  }

  function endRun(won, reason) {
    if (st.ended) return;
    st.ended = true;
    st.state = won ? 'win' : 'dead';
    st.winT = 0;
    st.deadT = 0;
    stopMusic();
    if (won) sfx.goal();
    else sfx.dead();
    toast(won ? 'BELL RINGS — YOU HELD!' : reason, 2.2);
  }

  function finish(won) {
    const remain = Math.max(0, diff.duration - st.time);
    const timeBonus = won ? Math.round(remain * 3) + 1000 : Math.round(st.time * 2);
    const score = st.score + timeBonus + st.coinsSpent * 2;
    hooks.onFinish({
      diffIndex, won, score, kills: st.kills, time: st.time,
      duration: diff.duration, deaths: st.deaths, coinsSpent: st.coinsSpent,
      hitsTaken: st.hitsTaken, timeBonus, upgrades: { ...upgrades },
    });
  }

  function fireUlt() {
    if (st.ult < CFG.ULT_KILLS || st.ulting > 0) return;
    st.ult = 0;
    st.ulting = CFG.ULT_DURATION;
    st.dark = 1.25;
    st.whiteFlash = 0.18;
    player.invuln = 1.5;
    st.shake = Math.max(st.shake, 8 * CFG.SHAKE_MULT);
    sfx.ult();
    for (let i = 0; i < CFG.ULT_SKULLS; i++) {
      skulls.push({
        delay: i * 0.05, x: player.x, y: G - 22 - (i % 4) * 15,
        vx: (i % 2 === 0 ? 1 : -1) * (220 + (i % 3) * 40) + 80,
        t: 0, phase: Math.random() * 6.28,
      });
    }
  }

  function findAimTarget(viewW) {
    const hb = heroBonus(upgrades.hero);
    const range = CFG.AIM_RANGE * (0.9 + hb.magnet * 0.1);
    let best = null, bestD = range;
    for (const z of zombies) {
      if (z.hp <= 0) continue;
      const d = Math.hypot(z.x - player.x, (z.y - 18) - (player.y - 21));
      if (d < bestD && z.x > player.x - 40) { bestD = d; best = z; }
    }
    return best;
  }

  function tryBuy(pad) {
    if (pad.level >= pad.max) return;
    if (st.coins < pad.cost) { toast('NEED MORE COINS'); sfx.groan(); return; }
    st.coins -= pad.cost;
    st.coinsSpent += pad.cost;
    pad.level++;
    upgrades[pad.id] = pad.level;
    const cfg = CFG.UPGRADES[pad.id];
    pad.cost = pad.level >= pad.max ? 0 : cfg.costs[pad.level];
    sfx.star();
    burst(pad.x, G, 14, CFG.COIN, 80, 200);
    st.shake = Math.max(st.shake, 2);

    if (pad.id === 'hero') {
      toast(`HERO LV ${pad.level}!`);
      const hb = heroBonus(pad.level);
      player.maxHp = Math.max(player.maxHp, Math.min(8, CFG.PLAYER_HP + Math.floor(pad.level / 2)));
      player.hp = Math.min(player.maxHp, player.hp + 1);
    } else if (pad.id === 'wall') {
      const wb = wallBonus(pad.level);
      const prevMax = gate.maxHp;
      gate.maxHp = Math.round(wb.maxHp * diff.gateMult);
      gate.hp = Math.min(gate.maxHp, gate.hp + wb.repair + (gate.maxHp - prevMax));
      toast(`WALL LV ${pad.level}!`);
    } else if (pad.id === 'tower') {
      const tb = towerBonus(pad.level);
      if (towers.length < CFG.TOWER_SLOTS) {
        const slot = towers.length;
        towers.push({
          x: 230 + slot * 55, y: G, level: pad.level, fireCd: 0.3,
          dmg: tb.dmg, rate: tb.rate, range: tb.range,
        });
        toast('TOWER ONLINE!');
      } else {
        for (const tw of towers) {
          tw.level = pad.level;
          tw.dmg = tb.dmg;
          tw.rate = tb.rate;
          tw.range = tb.range;
        }
        toast(`TOWERS LV ${pad.level}!`);
      }
    }
  }

  function spawnPack(viewW) {
    const progress = Math.min(1, st.time / diff.duration);
    const roster = rosterAt(progress);
    const n = packSize(progress, diff);
    for (let i = 0; i < n; i++) {
      const type = roster[Math.floor(Math.random() * roster.length)];
      const x = viewW + CFG.SPAWN_PAD + i * 22 + Math.random() * 30;
      zombies.push(makeZombie(type, x));
    }
    if (progress > 0.35 && Math.random() < 0.12) {
      toast(progress > 0.7 ? 'HEAVY PRESSURE!' : 'INCOMING!', 1.2);
    }
  }

  // ----------------------------------------------------------
  // UPDATE
  // ----------------------------------------------------------

  function update(dt, view) {
    hooks._viewW = view.w;

    if (st.state === 'play' && input.pressed.pause) {
      st.paused = !st.paused;
      if (st.paused) stopMusic(); else startMusic(diffIndex + 1);
      sfx.uiTap();
    }
    if (input.pressed.mute) { setMuted(!isMuted()); hooks.onMutePersist?.(isMuted()); }

    if (st.paused) {
      const r = UI.overlayRects(view, ['RESUME', 'RETRY', isMuted() ? 'SOUND: OFF' : 'SOUND: ON', 'MENU']);
      for (const tap of input.taps) {
        const hitIdx = UI.hitButton(r, tap);
        if (hitIdx === 0) { st.paused = false; startMusic(diffIndex + 1); sfx.uiTap(); }
        if (hitIdx === 1) { stopMusic(); hooks.onRetry(); }
        if (hitIdx === 2) { setMuted(!isMuted()); hooks.onMutePersist?.(isMuted()); sfx.uiTap(); }
        if (hitIdx === 3) { stopMusic(); hooks.onQuit(); }
      }
      return;
    }

    if (st.state === 'respawn') {
      st.respawnT -= dt;
      st.deadT += dt;
      dt *= 0.35;
      if (st.respawnT <= 0) doRespawn();
    }

    if (st.state === 'dead' || st.state === 'win') {
      st.deadT += dt;
      st.winT += dt;
      if (st.deadT > 1.1) {
        const r = UI.overlayRects(view, ['CONTINUE']);
        for (const tap of input.taps) {
          if (UI.hitButton(r, tap) === 0) finish(st.state === 'win');
        }
      }
      if (st.state === 'dead') dt *= 0.25;
    }

    if (st.slowmo > 0) { st.slowmo = Math.max(0, st.slowmo - dt); dt *= 0.35; }

    if (st.state === 'play') st.time += dt;
    st.intro = Math.max(0, st.intro - dt);
    if (st.toastT > 0) st.toastT -= dt;
    st.streakT = Math.max(0, st.streakT - dt);
    if (st.streakT === 0) st.streak = 0;
    st.shake = Math.max(0, st.shake - dt * 14);
    st.dark = Math.max(0, st.dark - dt);
    st.hurtFlash = Math.max(0, st.hurtFlash - dt);
    st.whiteFlash = Math.max(0, st.whiteFlash - dt);
    st.ulting = Math.max(0, st.ulting - dt);

    // win by timer
    if (st.state === 'play' && st.time >= diff.duration) {
      endRun(true, 'HELD THE GATE');
    }

    if (st.state === 'play') {
      st.ultTrickle += dt;
      if (st.ultTrickle >= CFG.ULT_TRICKLE) { st.ultTrickle = 0; chargeUlt(1); }

      st.spawnT -= dt;
      if (st.spawnT <= 0) {
        const progress = Math.min(1, st.time / diff.duration);
        st.spawnT = spawnInterval(progress, diff);
        spawnPack(view.w);
      }
    }

    // ---- player ----
    const p = player;
    const hb = heroBonus(upgrades.hero);
    if (!p.dead && (st.state === 'play' || st.state === 'respawn')) {
      if (st.state === 'play') {
        const ax = input.joy.x;
        const maxSpd = CFG.PLAYER_SPEED * hb.speed;
        if (Math.abs(ax) > 0.15) {
          p.vx += ax * CFG.PLAYER_ACCEL * dt;
          p.facing = ax > 0 ? 1 : -1;
        } else {
          const s = Math.sign(p.vx);
          p.vx -= s * CFG.PLAYER_FRICTION * dt;
          if (Math.sign(p.vx) !== s) p.vx = 0;
        }
        p.vx = Math.max(-maxSpd, Math.min(maxSpd, p.vx));

        if (input.pressed.jump) p.jumpBuf = CFG.JUMP_BUFFER;
        else p.jumpBuf = Math.max(0, p.jumpBuf - dt);
        p.coyote = p.onGround ? CFG.COYOTE_TIME : Math.max(0, p.coyote - dt);
        if (p.jumpBuf > 0 && p.coyote > 0) {
          p.vy = -CFG.JUMP_VELOCITY;
          p.onGround = false; p.coyote = 0; p.jumpBuf = 0;
          sfx.jump();
        }

        const prevY = p.y;
        p.vy = Math.min(CFG.MAX_FALL, p.vy + CFG.GRAVITY * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.x = Math.max(CFG.PLAY_MIN_X, Math.min(playMax(), p.x));

        p.onGround = false;
        if (p.y >= G) {
          if (prevY < G || p.vy > 200) sfx.land();
          p.y = G; p.vy = 0; p.onGround = true;
        }

        // auto-aim + fire
        p.targetStick = Math.max(0, p.targetStick - dt);
        let target = null;
        if (p.targetId != null && p.targetStick > 0) {
          target = zombies.find((z) => z.id === p.targetId && z.hp > 0) || null;
        }
        if (!target) {
          target = findAimTarget(view.w);
          if (target) { p.targetId = target.id; p.targetStick = CFG.AIM_RETARGET; }
        }
        if (target) {
          const dx = target.x - p.x, dy = (target.y - 18) - (p.y - 21);
          const len = Math.hypot(dx, dy) || 1;
          p.aimX = dx / len;
          p.aimY = dy / len;
          p.facing = dx >= 0 ? 1 : -1;
        } else {
          p.aimX = p.facing;
          p.aimY = 0;
        }

        p.fireCd -= dt;
        p.fireFlash = Math.max(0, p.fireFlash - dt);
        p.recoil = Math.max(0, p.recoil - dt);
        const fireRate = CFG.FIRE_RATE * hb.rate;
        if (input.fire && p.fireCd <= 0 && st.ulting <= 0) {
          p.fireCd = 1 / fireRate;
          p.fireFlash = 0.06;
          p.recoil = 0.05;
          const dmg = CFG.BULLET_DMG * hb.dmg;
          bullets.push({
            x: p.x + p.aimX * 18, y: p.y - 21 + p.aimY * 10,
            vx: p.aimX * CFG.BULLET_SPEED, vy: p.aimY * CFG.BULLET_SPEED,
            dmg,
          });
          sfx.shot();
        }
        if (input.pressed.ult) fireUlt();

        // pickup coins
        const mag = CFG.COIN_PICK_R * hb.magnet;
        for (const c of coins) {
          if (c.taken) continue;
          if (Math.hypot(c.x - p.x, c.y - p.y) < mag) {
            c.taken = true;
            if (c.heal) {
              p.hp = Math.min(p.maxHp, p.hp + CFG.HEAL_AMOUNT);
              toast('SNACK!');
              sfx.pickup();
            } else {
              st.coins = Math.min(CFG.COIN_CARRY_CAP, st.coins + 1);
              sfx.pickup();
            }
          }
        }

        // buy on pads — one purchase each time you step onto a pad
        for (const pad of pads) {
          const on = Math.abs(p.x - pad.x) < CFG.PAD_R && p.onGround;
          if (on && !pad._on && st.coins >= pad.cost && pad.level < pad.max) tryBuy(pad);
          pad._on = on;
        }
      }

      p.iframes = Math.max(0, p.iframes - dt);
      p.invuln = Math.max(0, p.invuln - dt);
      p.animT += dt * (Math.abs(p.vx) > 10 ? 1 + Math.abs(p.vx) / CFG.PLAYER_SPEED : 1);
    }

    // ---- zombies ----
    st.groanT -= dt;
    if (st.groanT <= 0 && zombies.some((z) => z.hp > 0)) {
      sfx.groan();
      st.groanT = 2.5 + Math.random() * 3;
    }

    for (const z of zombies) {
      if (z.hp <= 0) continue;
      z.flash = Math.max(0, z.flash - dt);
      z.stagger = Math.max(0, z.stagger - dt);
      z.animT += dt;

      if (z.stagger > 0) continue;

      const gateLine = CFG.GATE_X + CFG.GATE_W + 4;
      if (z.x <= gateLine) {
        hurtGate(CFG.GATE_BITE * (z.type === 'brute' ? 1.5 : 1));
        z.hp = 0; z.deadFlag = true;
        burst(z.x, z.y, 8, CFG.GOO, 60);
        continue;
      }

      if (z.type === 'spitter') {
        const dist = Math.abs(z.x - p.x);
        const keep = Z_STATS.spitter.range;
        if (dist < keep - 30) z.x += z.speed * 0.7 * dt; // kite right
        else if (dist > keep + 20) z.x -= z.speed * dt;
        z.spitT -= dt;
        if (z.windup > 0) {
          z.windup -= dt;
          if (z.windup <= 0 && !p.dead) {
            spitGlob(z.x - 8, z.y - 20, p.x, p.y - 18);
            z.spitT = Z_STATS.spitter.cooldown;
          }
        } else if (z.spitT <= 0 && dist < keep + 40 && st.state === 'play') {
          z.windup = 0.45;
        }
      } else if (z.type === 'runner' && Math.abs(z.x - p.x) < 90 && z.x > p.x) {
        z.x -= z.speed * 1.7 * dt;
      } else {
        z.x -= z.speed * dt;
      }

      // touch player
      if (!p.dead && st.state === 'play') {
        const [zw, zh] = Z_BOX[z.type];
        const [pw, ph] = P_BOX;
        if (overlap(z.x - zw / 2, z.y - zh, zw, zh, p.x - pw / 2, p.y - ph, pw, ph)) {
          hurtPlayer(Z_STATS[z.type].dmg, z.x);
          z.stagger = 0.25;
        }
      }
    }

    // ---- towers ----
    for (const tw of towers) {
      tw.fireCd -= dt;
      if (tw.fireCd > 0 || st.state !== 'play') continue;
      let best = null, bestD = tw.range;
      for (const z of zombies) {
        if (z.hp <= 0) continue;
        const d = Math.abs(z.x - tw.x);
        if (d < bestD) { bestD = d; best = z; }
      }
      if (best) {
        tw.fireCd = 1 / tw.rate;
        bullets.push({ x: tw.x, y: tw.y - 28, vx: Math.sign(best.x - tw.x) * 340 || 340, vy: -20, dmg: tw.dmg, fromTower: true });
        sfx.shot();
      }
    }

    // ---- bullets ----
    for (const b of bullets) {
      b.x += b.vx * dt;
      b.y += (b.vy || 0) * dt;
      for (const z of zombies) {
        if (z.hp <= 0) continue;
        const [zw, zh] = Z_BOX[z.type];
        if (overlap(b.x - 3, b.y - 3, 6, 6, z.x - zw / 2, z.y - zh, zw, zh)) {
          z.hp -= b.dmg;
          z.flash = 0.08;
          if (z.type !== 'brute') z.stagger = 0.12;
          b.dead = true;
          burst(b.x, b.y, 3, CFG.ACCENT, 40, 100);
          if (z.hp <= 0) killZombie(z);
          break;
        }
      }
      if (b.x < -20 || b.x > view.w + 40 || b.y < -40 || b.y > view.h + 20) b.dead = true;
    }
    for (let i = bullets.length - 1; i >= 0; i--) if (bullets[i].dead) bullets.splice(i, 1);

    // ---- skulls ----
    for (const sk of skulls) {
      if (sk.delay > 0) { sk.delay -= dt; continue; }
      sk.t += dt;
      sk.x += sk.vx * dt;
      sk.y += Math.sin(sk.t * 14 + sk.phase) * 40 * dt;
      for (const z of zombies) {
        if (z.hp <= 0) continue;
        if (Math.hypot(z.x - sk.x, (z.y - 16) - sk.y) < 22) {
          z.hp -= 2;
          z.flash = 0.1;
          if (z.hp <= 0) killZombie(z);
        }
      }
      if (sk.x < -40 || sk.x > view.w + 60 || sk.t > 1.4) sk.dead = true;
    }
    for (let i = skulls.length - 1; i >= 0; i--) if (skulls[i].dead) skulls.splice(i, 1);

    // ---- globs ----
    for (const g of globs) {
      g.vy += CFG.GLOB_GRAVITY * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (!p.dead && st.state === 'play' && Math.hypot(g.x - p.x, g.y - (p.y - 16)) < 14) {
        hurtPlayer(1, g.x);
        g.dead = true;
      }
      if (g.y > G + 8) g.dead = true;
    }
    for (let i = globs.length - 1; i >= 0; i--) if (globs[i].dead) globs.splice(i, 1);

    // ---- coins / fx ----
    for (const c of coins) {
      if (c.taken) continue;
      c.ttl -= dt;
      c.bob += dt * 4;
      if (c.vx) { c.x += c.vx * dt; c.vx *= 0.9; }
      if (c.ttl <= 0) c.taken = true;
    }
    for (let i = coins.length - 1; i >= 0; i--) if (coins[i].taken) coins.splice(i, 1);

    for (const pt of particles) {
      pt.life -= dt;
      pt.vy += (pt.grav || 380) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);

    for (const pu of popups) pu.t -= dt;
    for (let i = popups.length - 1; i >= 0; i--) if (popups[i].t <= 0) popups.splice(i, 1);

    // cleanup dead zombies occasionally
    if (zombies.length > 80) {
      for (let i = zombies.length - 1; i >= 0; i--) if (zombies[i].hp <= 0) zombies.splice(i, 1);
    }

    // finish overlay → results after short beat when already decided via buttons
    // (buttons call finish then navigate)
  }

  // ----------------------------------------------------------
  // DRAW
  // ----------------------------------------------------------

  function draw(ctx, view, t) {
    const shx = (Math.random() - 0.5) * st.shake;
    const shy = (Math.random() - 0.5) * st.shake;
    ctx.save();
    ctx.translate(shx, shy);

    drawArena(ctx, view, diff.theme, t, S);
    drawGate(ctx, t, gate.hp / gate.maxHp);

    for (const pad of pads) drawPad(ctx, pad, t, st.coins >= pad.cost && pad.level < pad.max);

    for (const tw of towers) {
      drawAnchored(ctx, S.tower, tw.x, tw.y);
    }

    for (const c of coins) {
      if (c.taken) continue;
      const bob = Math.sin(c.bob) * 3;
      if (c.heal) blit(ctx, S.onigiri, c.x - S.onigiri.w / 2, c.y - S.onigiri.h - 4 + bob);
      else blit(ctx, S.coin, c.x - S.coin.w / 2, c.y - S.coin.h - 2 + bob);
    }

    for (const z of zombies) {
      if (z.hp <= 0) continue;
      const frames = S.zombies[z.type][z.skin];
      const fi = z.type === 'spitter' && z.windup > 0 ? 1 : Math.floor(z.animT * (z.type === 'runner' ? 8 : 4)) % 2;
      drawAnchored(ctx, frames[fi], z.x, z.y, { flip: true, white: z.flash > 0 });
    }

    for (const b of bullets) {
      ctx.fillStyle = b.fromTower ? '#b98cff' : CFG.ACCENT;
      ctx.fillRect(b.x - 2, b.y - 2, 4, 4);
    }

    for (const sk of skulls) {
      if (sk.delay > 0) continue;
      drawAnchored(ctx, S.skull[Math.floor(sk.t * 12) % 2], sk.x, sk.y + 10);
    }

    for (const g of globs) {
      ctx.fillStyle = CFG.GOO;
      ctx.beginPath(); ctx.arc(g.x, g.y, 4, 0, 6.29); ctx.fill();
    }

    // player
    const p = player;
    if (!p.dead || st.state === 'respawn' || st.state === 'dead') {
      let spr;
      if (!p.onGround) spr = S.hero.jump[0];
      else if (Math.abs(p.vx) > 12) spr = S.hero.run[Math.floor(p.animT * 8) % 4];
      else spr = S.hero.idle[Math.floor(t * 2) % 2];
      const alpha = p.iframes > 0 && Math.floor(t * 16) % 2 === 0 ? 0.45 : (p.dead ? 0.7 : 1);
      drawAnchored(ctx, spr, p.x - p.recoil * 12 * p.facing, p.y, {
        flip: p.facing < 0, white: p.invuln > 1.5, alpha,
      });
      if (p.fireFlash > 0 && !p.dead) {
        const fspr = S.flash[Math.floor(p.fireFlash * 40) % 2];
        blit(ctx, fspr, p.x + p.aimX * 16 - fspr.w / 2, p.y - 21 + p.aimY * 8 - fspr.h / 2);
      }
      // subtle aim tick toward current target
      if (input.fire && !p.dead && st.state === 'play' && (p.aimX !== 0 || p.aimY !== 0)) {
        ctx.fillStyle = 'rgba(255,79,154,0.45)';
        ctx.fillRect(p.x + p.aimX * 22 - 1, p.y - 21 + p.aimY * 22 - 1, 2, 2);
      }
    }

    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / (pt.maxLife || 1));
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, pt.size || 1, pt.size || 1);
      ctx.globalAlpha = 1;
    }
    for (const pu of popups) {
      drawText(ctx, pu.text, pu.x, pu.y - (0.7 - pu.t) * 20, { scale: 1, color: pu.color, align: 'center', alpha: Math.min(1, pu.t * 2) });
    }

    ctx.restore();

    if (st.dark > 0) {
      ctx.fillStyle = `rgba(10,4,18,${Math.min(0.65, st.dark * 0.5)})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }
    if (st.hurtFlash > 0) {
      ctx.fillStyle = `rgba(255,60,90,${st.hurtFlash * 0.25})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }
    if (st.whiteFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${st.whiteFlash})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }

    // intro banner
    if (st.intro > 0) {
      ctx.fillStyle = `rgba(12,6,20,${Math.min(0.7, st.intro)})`;
      ctx.fillRect(0, view.h / 2 - 28, view.w, 48);
      drawText(ctx, 'HOLD THE GATE', view.w / 2, view.h / 2 - 14, { scale: 2, color: CFG.ACCENT, align: 'center' });
      drawText(ctx, diff.subtitle, view.w / 2, view.h / 2 + 6, { scale: 1, color: CFG.BONE, align: 'center' });
    }

    if (st.toastT > 0 && st.toast) {
      drawText(ctx, st.toast, view.w / 2, 52, { scale: 1, color: CFG.COIN, align: 'center', alpha: Math.min(1, st.toastT * 2) });
    }

    UI.drawHUD(ctx, view, S, {
      hp: player.hp, maxHp: player.maxHp,
      ult: st.ult, ultMax: CFG.ULT_KILLS,
      score: st.score, streak: st.streak, streakT: st.streakT,
      coins: st.coins,
      gateHp: gate.hp, gateMax: gate.maxHp,
      time: st.time, duration: diff.duration,
      lives: Math.max(0, CFG.MAX_RESPAWNS - st.deaths + (player.dead && st.state === 'respawn' ? 0 : 0)),
      respawnsLeft: Math.max(0, CFG.MAX_RESPAWNS - st.deaths),
    }, t);

    if (st.state === 'play' || st.state === 'respawn') {
      UI.drawControls(ctx, view, S, { ult: st.ult, ultMax: CFG.ULT_KILLS }, t);
    }

    if (st.paused) {
      UI.drawOverlay(ctx, view, 'PAUSED', ['RESUME', 'RETRY', isMuted() ? 'SOUND: OFF' : 'SOUND: ON', 'MENU']);
    }
    if (st.state === 'dead' && st.deadT > 1.1) {
      UI.drawOverlay(ctx, view, 'RUN OVER', ['CONTINUE'], `${st.kills} ZOMBIES · ${fmtTime(st.time)}`);
    }
    if (st.state === 'win' && st.winT > 1.1) {
      UI.drawOverlay(ctx, view, 'GATE HELD!', ['CONTINUE'], fmtTime(diff.duration));
    }
    if (st.state === 'respawn') {
      ctx.fillStyle = 'rgba(12,6,20,0.35)';
      ctx.fillRect(0, 0, view.w, view.h);
      drawText(ctx, 'GET UP!', view.w / 2, view.h / 2 - 10, { scale: 2, color: CFG.ACCENT, align: 'center' });
    }
  }

  return {
    update, draw,
    forcePause() { if (st.state === 'play') { st.paused = true; stopMusic(); } },
    debug: {
      get player() { return player; },
      get zombies() { return zombies; },
      get st() { return st; },
      get gate() { return gate; },
      cheat: {
        ult() { st.ult = CFG.ULT_KILLS; },
        finish() { endRun(true); setTimeout(() => finish(true), 50); },
        hurt() { hurtPlayer(1, player.x + 10); },
        die() { player.hp = 0; onPlayerDeath(); },
        coins(n = 50) { st.coins = n; },
        time(n) { st.time = n; },
      },
    },
  };
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
