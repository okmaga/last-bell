// ============================================================
// GAME — one level of running, blasting, and not getting bitten.
// ============================================================

import { CFG } from './config.js';
import { LEVELS, drawScenery, drawFog, drawGate } from './levels.js';
import { drawAnchored, blit, drawText } from './art.js';
import { sfx, startMusic, stopMusic, setMuted, isMuted } from './audio.js';
import { input } from './input.js';
import * as UI from './ui.js';

const G = CFG.GROUND_Y;
const overlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
  ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

const Z_STATS = { walker: CFG.WALKER, runner: CFG.RUNNER, brute: CFG.BRUTE, spitter: CFG.SPITTER, pouncer: CFG.POUNCER, hurler: CFG.HURLER };
const Z_BOX = { walker: [16, 28], runner: [16, 26], brute: [24, 36], spitter: [15, 25], pouncer: [16, 24], hurler: [15, 30] };
const P_BOX = [13, 32];
const BOSS_BOX = [34, 48];

export function createGame(S, levelIndex, hooks) {
  const lv = LEVELS[levelIndex];

  const player = {
    x: 80, y: G, vx: 0, vy: 0, hp: CFG.PLAYER_HP, facing: 1,
    onGround: true, coyote: 0, jumpBuf: 0, fireCd: 0, iframes: 0,
    animT: 0, fireFlash: 0, recoil: 0, dead: false, invuln: 0, power: 0,
  };

  const zombies = lv.spawns.map((s, i) => makeZombie(s.type, s.x, i));
  const bullets = [], skulls = [], globs = [], particles = [], popups = [], hearts = [];
  const decoyX = lv.exitX + 62; // the training dummy Hana taunts, just past the gate posts
  let boss = null;
  const arenaLeft = lv.boss ? lv.boss.x - 40 : 0;
  const pickups = lv.pickups.map((p) => ({ x: p.x, y: p.y, bob: Math.random() * 6, taken: false }));

  const crateH = S.crate.h, crateW = S.crate.w;
  const platforms = [
    ...lv.platforms.map((p) => ({ ...p, kind: 'plank' })),
    ...lv.crates.map((cx) => ({ x: cx - crateW / 2, y: G - crateH + 2, w: crateW, kind: 'crate', cx })),
  ];

  const st = {
    cam: 0, shake: 0, time: 0, score: 0, kills: 0, streak: 0, streakT: 0,
    hitsTaken: 0, ult: 0, ultTrickle: 0, ulting: 0, dark: 0, hurtFlash: 0, whiteFlash: 0,
    state: 'play', intro: 1.8, paused: false, muted: isMuted(), slowmo: 0,
    toast: null, toastT: 0, groanT: 3, powerToasted: false,
    ambushes: lv.ambushes.map(() => false),
    finaleWave: -1, finaleDone: !lv.finale, gateLocked: false, bossDone: false,
    deadT: 0, goalT: 0, ultReadyPing: false,
    danceT: 0, danced: false, exitT: 0,
  };

  function makeZombie(type, x, seed, rising = false) {
    return {
      type, x, y: G, vx: 0, hp: Z_STATS[type].hp, dir: -1,
      state: rising ? 'rising' : 'idle', riseT: 0, animT: Math.random() * 10,
      skin: seed % 3, flash: 0, stagger: 0, aggro: rising, finale: false, wander: x,
      spitT: 0.5 + Math.random() * 0.7, windup: 0,
      leapT: 0.9 + Math.random() * 0.8, leapVx: 0, vy: 0, airborne: false, recoverT: 0,
      throwT: 1 + Math.random() * 0.9,
    };
  }

  function throwBone(z) {
    globs.push({ x: z.x + z.dir * 10, y: z.y - 20, vx: z.dir * CFG.BONE_SPEED, vy: 0, bone: true, spin: Math.random() * 5 });
    burst(z.x + z.dir * 10, z.y - 16, 3, CFG.BONE, 40, 200);
    sfx.throwBone();
  }

  function spitGlob(x0, y0, tx, ty, flight = CFG.GLOB_FLIGHT) {
    const vx = Math.max(-210, Math.min(210, (tx - x0) / flight));
    const vy = (ty - y0) / flight - 0.5 * CFG.GLOB_GRAVITY * flight;
    globs.push({ x: x0, y: y0, vx, vy });
    burst(x0, y0 + 8, 3, CFG.GOO, 40, 200);
    sfx.spit();
  }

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

  function killZombie(z, { charge = true } = {}) {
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
    if (Math.random() < CFG.DROP_RATE || z.type === 'brute') {
      pickups.push({ x: z.x, y: G, bob: 0, taken: false, ttl: 9 });
    }
  }

  function hurtPlayer(dmg, fromX) {
    if (player.iframes > 0 || player.invuln > 0 || player.dead || st.state !== 'play') return;
    player.hp -= dmg;
    st.hitsTaken++;
    player.iframes = CFG.HURT_IFRAMES;
    const dir = player.x < fromX ? -1 : 1;
    player.vx = dir * CFG.HURT_KNOCKBACK;
    player.vy = -120;
    player.onGround = false;
    st.hurtFlash = 0.5;
    st.shake = Math.max(st.shake, 5 * CFG.SHAKE_MULT);
    sfx.hurt();
    if (player.hp <= 0) {
      player.dead = true;
      st.state = 'dead';
      st.deadT = 0;
      stopMusic();
      sfx.dead();
    }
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
      const dir = i % 3 === 2 ? -player.facing : player.facing;
      skulls.push({
        delay: i * 0.05, x: player.x, y: G - 22 - (i % 4) * 15,
        vx: dir * (290 + (i % 3) * 45), t: 0, phase: Math.random() * 6.28,
      });
    }
  }

  function spawnRising(defs, baseX) {
    for (const s of defs) {
      const z = makeZombie(s.type, baseX + s.dx, zombies.length, true);
      zombies.push(z);
      burst(z.x, G, 8, '#6b5a45', 60, 320);
    }
    sfx.rise();
    st.shake = Math.max(st.shake, 3 * CFG.SHAKE_MULT);
  }

  function hurtBoss(dmg) {
    if (!boss || boss.hp <= 0) return;
    boss.hp -= dmg;
    boss.flash = 0.07;
    if (boss.hp <= 0) {
      boss.hp = 0;
      boss.state = 'dying';
      boss.t = 0;
      st.slowmo = 1.1;
      st.whiteFlash = 0.25;
      st.shake = Math.max(st.shake, 10 * CFG.SHAKE_MULT);
      st.score += CFG.BOSS.score;
      st.kills++;
      popups.push({ x: boss.x, y: boss.y - 52, text: `+${CFG.BOSS.score}`, color: '#ffd75e', t: 1.2 });
      burst(boss.x, boss.y, 40, CFG.GOO, 180, 300);
      for (const z of zombies) if (z.hp > 0) killZombie(z, { charge: false });
      pickups.push({ x: boss.x - 16, y: G, bob: 0, taken: false }, { x: boss.x + 16, y: G, bob: 0.5, taken: false });
      st.bossDone = true;
      st.gateLocked = false;
      toast('DETENTION DISMISSED!', 2.2);
      sfx.bossDie();
    }
  }

  function finish() {
    stopMusic();
    sfx.goal();
    const timeBonus = Math.max(0, Math.round((lv.parTime * 1.5 - st.time) * 5));
    const noHit = st.hitsTaken === 0 ? 500 : 0;
    const score = st.score + timeBonus + noHit;
    let stars = 1;
    if (st.hitsTaken <= 2) stars++;
    if (st.time <= lv.parTime) stars++;
    hooks.onFinish({
      levelIndex, score, kills: st.kills, time: st.time,
      hitsTaken: st.hitsTaken, stars, timeBonus, noHit,
    });
  }

  // ----------------------------------------------------------
  // UPDATE
  // ----------------------------------------------------------

  function update(dt, view) {
    // pause & overlay taps come first so they work while frozen
    if (st.state === 'play' && input.pressed.pause) {
      st.paused = !st.paused;
      if (st.paused) stopMusic(); else startMusic(levelIndex + 1);
      sfx.uiTap();
    }
    if (input.pressed.mute) { setMuted(!isMuted()); hooks.onMutePersist?.(isMuted()); }

    if (st.paused) {
      const r = UI.overlayRects(view, ['RESUME', 'RETRY', isMuted() ? 'SOUND: OFF' : 'SOUND: ON', 'LEVELS']);
      for (const tap of input.taps) {
        const hitIdx = UI.hitButton(r, tap);
        if (hitIdx === 0) { st.paused = false; startMusic(levelIndex + 1); sfx.uiTap(); }
        if (hitIdx === 1) { stopMusic(); hooks.onRetry(); }
        if (hitIdx === 2) { setMuted(!isMuted()); hooks.onMutePersist?.(isMuted()); sfx.uiTap(); }
        if (hitIdx === 3) { stopMusic(); hooks.onQuit(); }
      }
      return;
    }

    if (st.state === 'dead') {
      st.deadT += dt;
      if (st.deadT > 0.9) {
        const r = UI.overlayRects(view, ['TRY AGAIN', 'LEVELS']);
        for (const tap of input.taps) {
          const hitIdx = UI.hitButton(r, tap);
          if (hitIdx === 0) hooks.onRetry();
          if (hitIdx === 1) hooks.onQuit();
        }
      }
      dt *= 0.25; // world crawls while she's down
    }
    if (st.slowmo > 0) { st.slowmo = Math.max(0, st.slowmo - dt); dt *= 0.35; }

    st.time += st.state === 'play' ? dt : 0;
    st.intro = Math.max(0, st.intro - dt);
    if (st.toastT > 0) st.toastT -= dt;
    st.streakT = Math.max(0, st.streakT - dt);
    if (st.streakT === 0) st.streak = 0;
    st.shake = Math.max(0, st.shake - dt * 14);
    st.dark = Math.max(0, st.dark - dt);
    st.hurtFlash = Math.max(0, st.hurtFlash - dt);
    st.whiteFlash = Math.max(0, st.whiteFlash - dt);
    st.ulting = Math.max(0, st.ulting - dt);

    // passive ult trickle
    if (st.state === 'play') {
      st.ultTrickle += dt;
      if (st.ultTrickle >= CFG.ULT_TRICKLE) { st.ultTrickle = 0; chargeUlt(1); }
    }

    // ---- player ----
    const p = player;
    if (!p.dead && st.state === 'play') {
      const ax = input.joy.x;
      if (Math.abs(ax) > 0.15) {
        p.vx += ax * CFG.PLAYER_ACCEL * dt;
        p.facing = ax > 0 ? 1 : -1;
      } else {
        const s = Math.sign(p.vx);
        p.vx -= s * CFG.PLAYER_FRICTION * dt;
        if (Math.sign(p.vx) !== s) p.vx = 0;
      }
      p.vx = Math.max(-CFG.PLAYER_SPEED, Math.min(CFG.PLAYER_SPEED, p.vx));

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
      const leftWall = boss && boss.hp > 0 ? arenaLeft : 12;
      p.x = Math.max(leftWall, Math.min(lv.length - 12, p.x));

      p.onGround = false;
      if (p.y >= G) {
        if (prevY < G || p.vy > 200) sfx.land();
        p.y = G; p.vy = 0; p.onGround = true;
      } else if (p.vy > 0) {
        for (const pl of platforms) {
          if (prevY <= pl.y && p.y >= pl.y && p.x > pl.x - 3 && p.x < pl.x + pl.w + 3) {
            p.y = pl.y; p.vy = 0; p.onGround = true;
            break;
          }
        }
      }

      // blaster
      p.fireCd -= dt;
      p.fireFlash = Math.max(0, p.fireFlash - dt);
      p.recoil = Math.max(0, p.recoil - dt);
      if (input.fire && p.fireCd <= 0 && st.ulting <= 0) {
        p.fireCd = 1 / CFG.FIRE_RATE;
        p.fireFlash = 0.06;
        p.recoil = 0.05;
        const big = p.power > 0;
        bullets.push({ x: p.x + p.facing * 18, y: p.y - 21, vx: p.facing * CFG.BULLET_SPEED, big });
        particles.push({
          x: p.x + p.facing * 10, y: p.y - 21, vx: -p.facing * (30 + Math.random() * 20),
          vy: -70 - Math.random() * 30, life: 0.6, maxLife: 0.6, color: PALY(), size: 1, grav: 420, bounce: true,
        });
        if (big) sfx.shotBig(); else sfx.shot();
      }
      if (input.pressed.ult) fireUlt();

      p.iframes = Math.max(0, p.iframes - dt);
      p.invuln = Math.max(0, p.invuln - dt);
      p.power = Math.max(0, p.power - dt);
      if (p.power > 0 && Math.random() < dt * 24) { // golden sparkles while powered up
        particles.push({
          x: p.x + (Math.random() - 0.5) * 16, y: p.y - Math.random() * 30,
          vx: (Math.random() - 0.5) * 24, vy: -28, life: 0.45, maxLife: 0.45,
          color: PALY(), size: 1, grav: -50,
        });
      }
      p.animT += dt * (Math.abs(p.vx) > 10 ? 1 + Math.abs(p.vx) / CFG.PLAYER_SPEED : 1);
    }

    // ---- ambushes & finale ----
    lv.ambushes.forEach((a, i) => {
      if (!st.ambushes[i] && p.x > a.triggerX) {
        st.ambushes[i] = true;
        spawnRising(a.spawns, p.x);
        if (a.msg) toast(a.msg);
      }
    });
    if (lv.finale && st.finaleWave === -1 && p.x > lv.finale.x) {
      st.finaleWave = 0;
      st.gateLocked = true;
      spawnRising(lv.finale.waves[0], p.x);
      for (const z of zombies.slice(-lv.finale.waves[0].length)) z.finale = true;
      toast('THE GATE IS SEALED! CLEAR THE HORDE!', 2.2);
    }
    if (st.gateLocked && st.finaleWave >= 0) {
      const remaining = zombies.filter((z) => z.finale && z.hp > 0).length;
      if (remaining === 0) {
        st.finaleWave++;
        if (st.finaleWave < lv.finale.waves.length) {
          spawnRising(lv.finale.waves[st.finaleWave], p.x);
          for (const z of zombies.slice(-lv.finale.waves[st.finaleWave].length)) z.finale = true;
          toast('MORE OF THEM!');
        } else {
          st.gateLocked = false;
          st.finaleDone = true;
          toast('THE GATE OPENS!');
          sfx.ultReady();
        }
      }
    }

    // ---- THE PRINCIPAL ----
    if (lv.boss && !boss && !st.bossDone && p.x > lv.boss.x) {
      boss = {
        x: Math.min(lv.exitX - 90, lv.boss.x + 260), y: G, hp: CFG.BOSS.hp, maxHp: CFG.BOSS.hp,
        dir: -1, state: 'entrance', t: 0, animT: 0, attackCd: 1.6, attacks: 0,
        flash: 0, chargeDir: -1, spitN: 0, sink: 0,
      };
      st.gateLocked = true;
      toast('"NO RUNNING IN MY SCHOOL!"', 2.4);
      sfx.roar();
      st.shake = Math.max(st.shake, 6 * CFG.SHAKE_MULT);
    }
    if (boss && st.state === 'play') {
      boss.t += dt;
      boss.animT += dt;
      boss.flash = Math.max(0, boss.flash - dt);
      if (boss.state === 'dying') {
        boss.sink = boss.t * 16;
        if (Math.random() < 0.3) burst(boss.x + (Math.random() - 0.5) * 30, boss.y - Math.random() * 30, 4, CFG.GOO, 80, 300);
        if (boss.t > 1.5) boss = null;
      } else if (!p.dead) {
        const bdist = Math.abs(boss.x - p.x);
        if (boss.state !== 'charge') boss.dir = p.x > boss.x ? 1 : -1;
        switch (boss.state) {
          case 'entrance':
            boss.x -= 24 * dt;
            if (boss.t > 1.2) { boss.state = 'walk'; boss.t = 0; }
            break;
          case 'walk':
            boss.x += boss.dir * CFG.BOSS.speed * dt;
            boss.attackCd -= dt;
            if (boss.attackCd <= 0) {
              boss.attacks++;
              boss.t = 0;
              if (boss.attacks % 3 === 0) { boss.state = 'roar'; sfx.roar(); }
              else if (bdist > 110) { boss.state = 'chargeWind'; sfx.gurgle(); }
              else { boss.state = 'spitWind'; sfx.gurgle(); }
            }
            break;
          case 'chargeWind':
            if (boss.t > 0.7) {
              boss.state = 'charge'; boss.t = 0; boss.chargeDir = boss.dir;
              sfx.charge();
              st.shake = Math.max(st.shake, 4 * CFG.SHAKE_MULT);
            }
            break;
          case 'charge':
            boss.x += boss.chargeDir * CFG.BOSS.chargeSpeed * dt;
            particles.push({ x: boss.x - boss.chargeDir * 16, y: G, vx: -boss.chargeDir * 40, vy: -40 - Math.random() * 50, life: 0.4, maxLife: 0.4, color: '#6b5a45', size: 2, grav: 300 });
            if (boss.x < arenaLeft + 24 || boss.x > lv.length - 30 || boss.t > 1.3) {
              boss.state = 'stagger'; boss.t = 0;
              st.shake = Math.max(st.shake, 6 * CFG.SHAKE_MULT);
              sfx.brutehit();
            }
            break;
          case 'spitWind':
            if (boss.t > 0.5) { boss.state = 'spit'; boss.t = 0; boss.spitN = 0; }
            break;
          case 'spit':
            if (boss.t > boss.spitN * 0.13) {
              spitGlob(boss.x + boss.dir * 16, boss.y - 42, p.x + (boss.spitN - 1.5) * 30, p.y - 14, 0.78);
              boss.spitN++;
              if (boss.spitN >= 4) { boss.state = 'walk'; boss.attackCd = 1.5 + Math.random(); }
            }
            break;
          case 'roar':
            if (boss.t > 0.8) {
              if (zombies.filter((z) => z.hp > 0).length < 5) {
                spawnRising([{ dx: -85, type: 'walker' }, { dx: 85, type: 'pouncer' }], p.x);
              }
              boss.state = 'walk'; boss.attackCd = 2 + Math.random();
            }
            break;
          case 'stagger':
            if (boss.t > 1.1) { boss.state = 'walk'; boss.attackCd = 1.2; }
            break;
        }
        if (overlap(p.x - P_BOX[0] / 2, p.y - P_BOX[1], P_BOX[0], P_BOX[1],
                    boss.x - BOSS_BOX[0] / 2, boss.y - BOSS_BOX[1], BOSS_BOX[0], BOSS_BOX[1])) {
          hurtPlayer(CFG.BOSS.dmg, boss.x);
        }
      }
    }

    // ---- zombies ----
    for (const z of zombies) {
      if (z.hp <= 0) continue;
      z.animT += dt;
      z.flash = Math.max(0, z.flash - dt);
      z.stagger = Math.max(0, z.stagger - dt);
      if (z.state === 'rising') {
        z.riseT += dt;
        if (z.riseT >= 0.7) { z.state = 'chase'; z.aggro = true; }
        continue;
      }
      const distP = Math.abs(z.x - p.x);
      const onScreen = z.x - st.cam < view.w + 90;
      // ranged zombies notice you from their attack range, not just up close
      const notice = Z_STATS[z.type].range ? Z_STATS[z.type].range + 25 : CFG.AGGRO_RANGE;
      if (!z.aggro && onScreen && distP < notice && !p.dead) {
        z.aggro = true;
        z.state = 'chase';
      }
      if (z.type === 'pouncer' && z.airborne) {
        // mid-leap: ballistic, even if Hana is down
        z.vy += CFG.GRAVITY * dt;
        z.x += z.leapVx * dt;
        z.y += z.vy * dt;
        if (z.y >= G) {
          z.y = G; z.vy = 0; z.airborne = false; z.recoverT = 0.45;
          burst(z.x, G, 5, '#6b5a45', 50, 300);
          sfx.land();
        }
      } else if (z.state === 'idle') {
        z.x += Math.sin(z.animT * 0.6 + z.wander) * 3 * dt;
      } else if (z.state === 'chase' && !p.dead) {
        const stats = Z_STATS[z.type];
        if (z.type === 'spitter') {
          z.dir = p.x > z.x ? 1 : -1;
          if (z.stagger <= 0 && z.windup <= 0) {
            if (distP < 70) z.x -= z.dir * 28 * dt;            // keep its distance
            else if (distP > stats.range) z.x += z.dir * stats.speed * dt;
            z.spitT -= dt;
            if (z.spitT <= 0 && distP < stats.range + 20 && onScreen) {
              z.spitT = stats.cooldown + Math.random() * 0.6;
              z.windup = 0.45;
              sfx.gurgle();
            }
          }
          if (z.windup > 0) {
            z.windup -= dt;
            if (z.windup <= 0) spitGlob(z.x + z.dir * 8, z.y - 22, p.x, p.y - 14);
          }
        } else if (z.type === 'hurler') {
          z.dir = p.x > z.x ? 1 : -1;
          if (z.stagger <= 0 && z.windup <= 0) {
            if (distP < 100) z.x -= z.dir * stats.speed * 0.8 * dt; // shuffle back
            else if (distP > stats.range) z.x += z.dir * stats.speed * dt;
            z.throwT -= dt;
            if (z.throwT <= 0 && distP < stats.range + 30 && onScreen) {
              z.throwT = stats.cooldown + Math.random() * 0.7;
              z.windup = 0.55;
              sfx.gurgle();
            }
          }
          if (z.windup > 0) {
            z.windup -= dt;
            if (z.windup <= 0) throwBone(z);
          }
        } else if (z.type === 'pouncer') {
          z.dir = p.x > z.x ? 1 : -1;
          if (z.windup > 0) {
            z.windup -= dt;
            if (z.windup <= 0) { // launch at where she is right now
              z.airborne = true;
              z.leapVx = Math.max(-260, Math.min(260, (p.x - z.x) / 0.48));
              z.vy = -240;
              sfx.pounce();
            }
          } else if (z.recoverT > 0) {
            z.recoverT -= dt;
          } else if (z.stagger <= 0) {
            z.x += z.dir * stats.speed * dt;
            z.leapT -= dt;
            if (z.leapT <= 0 && distP < stats.leapRange && distP > 34 && onScreen) {
              z.leapT = stats.leapCd + Math.random() * 0.8;
              z.windup = 0.35;
              sfx.gurgle();
            }
          }
        } else if (z.stagger <= 0) {
          let sp = stats.speed;
          if (z.type === 'runner' && distP < 95) sp *= 1.7;
          z.dir = p.x > z.x ? 1 : -1;
          z.x += z.dir * sp * dt;
        }
      }
      z.x = Math.max(10, Math.min(lv.length - 10, z.x));

      const [zw, zh] = Z_BOX[z.type];
      if (!p.dead && st.state === 'play' &&
          overlap(p.x - P_BOX[0] / 2, p.y - P_BOX[1], P_BOX[0], P_BOX[1], z.x - zw / 2, z.y - zh, zw, zh)) {
        hurtPlayer(Z_STATS[z.type].dmg, z.x);
      }
    }

    // ---- bullets ----
    for (const b of bullets) {
      b.x += b.vx * dt;
      if (b.x < st.cam - 60 || b.x > st.cam + view.w + 60) { b.dead = true; continue; }
      const pad = b.big ? 3 : 0;
      const dmg = b.big ? CFG.POWER_DMG : CFG.BULLET_DMG;
      for (const z of zombies) {
        if (z.hp <= 0 || (z.state === 'rising' && z.riseT < 0.2)) continue;
        const [zw, zh] = Z_BOX[z.type];
        if (b.x > z.x - zw / 2 - pad && b.x < z.x + zw / 2 + pad && b.y > z.y - zh - pad && b.y < z.y + pad) {
          b.dead = true;
          z.hp -= dmg;
          z.flash = 0.07;
          z.aggro = true; z.state = z.state === 'rising' ? 'rising' : 'chase';
          if (z.type !== 'brute') { z.stagger = 0.12; z.x += Math.sign(b.vx) * (b.big ? 2.5 : 1.5); }
          burst(b.x, z.y - zh * 0.5 + 10, b.big ? 5 : 3, CFG.ACCENT, 50, 200);
          if (z.type === 'brute') sfx.brutehit(); else sfx.hit();
          if (z.hp <= 0) killZombie(z);
          break;
        }
      }
      if (!b.dead && boss && boss.hp > 0 &&
          b.x > boss.x - BOSS_BOX[0] / 2 - pad && b.x < boss.x + BOSS_BOX[0] / 2 + pad && b.y > boss.y - BOSS_BOX[1] - pad) {
        b.dead = true;
        burst(b.x, b.y, b.big ? 5 : 3, CFG.ACCENT, 50, 200);
        sfx.brutehit();
        hurtBoss(dmg);
      }
    }

    // ---- ult skulls ----
    for (const sk of skulls) {
      if (sk.delay > 0) { sk.delay -= dt; continue; }
      sk.t += dt;
      sk.x += sk.vx * dt;
      for (const z of zombies) {
        if (z.hp <= 0) continue;
        const [zw, zh] = Z_BOX[z.type];
        if (Math.abs(sk.x - z.x) < zw / 2 + 5 && sk.y > z.y - zh - 6 && sk.y < z.y + 4) {
          killZombie(z, { charge: false });
          sfx.skull();
        }
      }
      if (boss && boss.hp > 0 && Math.abs(sk.x - boss.x) < BOSS_BOX[0] / 2 + 5 && sk.y > boss.y - BOSS_BOX[1] - 6) {
        sk.dead = true;
        hurtBoss(2);
        sfx.skull();
      }
      if (sk.x < st.cam - 80 || sk.x > st.cam + view.w + 80) sk.dead = true;
    }

    // ---- goo globs & thrown bones (dodge these) ----
    for (const gl of globs) {
      if (gl.bone) gl.spin += dt; // bones fly flat and spin
      else gl.vy += CFG.GLOB_GRAVITY * dt;
      gl.x += gl.vx * dt;
      gl.y += gl.vy * dt;
      if (!p.dead && st.state === 'play' &&
          gl.x > p.x - P_BOX[0] / 2 - 3 && gl.x < p.x + P_BOX[0] / 2 + 3 &&
          gl.y > p.y - P_BOX[1] - 3 && gl.y < p.y + 3) {
        gl.dead = true;
        hurtPlayer(1, gl.x - Math.sign(gl.vx) * 8);
        burst(gl.x, gl.y + 6, 6, gl.bone ? CFG.BONE : CFG.GOO, 70, 260);
        continue;
      }
      if (!gl.bone && gl.y >= G + 1) {
        gl.dead = true;
        burst(gl.x, G, 5, CFG.GOO, 60, 240);
        sfx.gloop();
      }
      if (gl.x < st.cam - 120 || gl.x > st.cam + view.w + 120) gl.dead = true;
    }

    // ---- pickups ----
    for (const pk of pickups) {
      if (pk.taken) continue;
      pk.bob += dt * 3;
      if (pk.ttl !== undefined) { pk.ttl -= dt; if (pk.ttl <= 0) { pk.taken = true; continue; } }
      if (!p.dead && Math.abs(pk.x - p.x) < 16 && Math.abs(pk.y - p.y) < 26) {
        pk.taken = true;
        if (player.hp >= CFG.PLAYER_HP) {
          // full health? the snack becomes fuel: big bolts for a while
          player.power = CFG.POWER_TIME;
          popups.push({ x: p.x, y: p.y - 34, text: 'POWER UP!', color: '#ffd75e', t: 0.9 });
          burst(p.x, p.y, 10, '#ffd75e', 80, 120);
          if (!st.powerToasted) { toast('SNACK POWER! BIG BOLTS!', 1.8); st.powerToasted = true; }
          sfx.power();
        } else {
          player.hp = Math.min(CFG.PLAYER_HP, player.hp + CFG.HEAL_AMOUNT);
          popups.push({ x: p.x, y: p.y - 34, text: `+${CFG.HEAL_AMOUNT} HP`, color: '#8dff70', t: 0.8 });
          sfx.pickup();
        }
      }
    }

    // ---- particles & popups ----
    for (const pt of particles) {
      pt.life -= dt;
      pt.vy += (pt.grav ?? 380) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.y > G + 2) {
        if (pt.bounce && Math.abs(pt.vy) > 40) { pt.y = G + 2; pt.vy *= -0.4; pt.vx *= 0.6; }
        else { pt.y = G + 2; pt.vx *= 0.6; pt.vy = 0; pt.grav = 0; }
      }
    }
    for (const pop of popups) { pop.t -= dt; pop.y -= 16 * dt; }
    for (const h of hearts) { h.t += dt; h.y -= 18 * dt; h.x += Math.sin(h.t * 7) * 8 * dt; }

    cull(bullets); cull(skulls); cull(globs); cull(particles, (x) => x.life <= 0); cull(popups, (x) => x.t <= 0); cull(hearts, (x) => x.t > 0.9);
    for (let i = zombies.length - 1; i >= 0; i--) if (zombies[i].hp <= 0) zombies.splice(i, 1);

    // ---- groans ----
    st.groanT -= dt;
    if (st.groanT <= 0) {
      st.groanT = 2.5 + Math.random() * 4;
      if (zombies.some((z) => Math.abs(z.x - p.x) < view.w)) sfx.groan();
    }

    // ---- goal: run to the dummy, shake that skirt, then leave ----
    if (st.state === 'play' && !st.gateLocked && p.x >= lv.exitX - 6) {
      st.state = 'goal';
      st.goalT = 0;
      toast('GOAL!', 1.2);
    }
    if (st.state === 'goal') {
      st.goalT += dt;
      if (!st.danced && p.x >= decoyX - 24) {
        if (st.danceT === 0) {
          popups.push({ x: p.x, y: p.y - 42, text: 'NYAH NYAH!', color: CFG.ACCENT, t: 1.1 });
          sfx.taunt();
          sfx.boing();
        }
        st.danceT += dt;
        if (Math.random() < dt * 7) {
          hearts.push({ x: p.x + 4 + (Math.random() - 0.5) * 12, y: p.y - 26 - Math.random() * 8, t: 0 });
        }
        if (st.danceT > 2.1) { st.danced = true; sfx.boing(); }
      } else {
        p.x += (st.danced ? 85 : 60) * dt;
        p.animT += dt * 2;
        p.facing = 1;
        if (st.danced) {
          st.exitT += dt;
          if (st.exitT > 0.7) finish();
        }
      }
    }

    // ---- camera ----
    const target = p.x - view.w * 0.38 + p.facing * 20;
    st.cam += (target - st.cam) * Math.min(1, dt * 5);
    st.cam = Math.max(0, Math.min(lv.length - view.w, st.cam));
  }

  const cull = (arr, pred = (x) => x.dead) => {
    for (let i = arr.length - 1; i >= 0; i--) if (pred(arr[i])) arr.splice(i, 1);
  };
  const PALY = () => (Math.random() < 0.5 ? '#ffd75e' : '#c9a83a');

  // ----------------------------------------------------------
  // DRAW
  // ----------------------------------------------------------

  function draw(ctx, view, t) {
    const p = player;
    const shx = st.shake > 0 ? (Math.random() - 0.5) * st.shake : 0;
    const shy = st.shake > 0 ? (Math.random() - 0.5) * st.shake : 0;
    ctx.save();
    ctx.translate(Math.round(shx), Math.round(shy));

    drawScenery(ctx, view, lv, st.cam, t, S);
    drawGate(ctx, lv.exitX - st.cam, t, st.gateLocked);

    // the decoy dummy past the gate — sways gently, wobbles hard when taunted
    const dancing = st.state === 'goal' && st.danceT > 0 && !st.danced;
    const dcx = decoyX - st.cam;
    if (dcx > -40 && dcx < view.w + 40) {
      const wob = dancing ? Math.sin(t * 11) * 0.14 : Math.sin(t * 1.4 + 1) * 0.04;
      ctx.save();
      ctx.translate(Math.round(dcx), G + 2);
      ctx.rotate(wob);
      drawAnchored(ctx, S.decoy, 0, 0, { flip: true });
      ctx.restore();
    }

    for (const pl of platforms) {
      const x = pl.x - st.cam;
      if (x + pl.w < -10 || x > view.w + 10) continue;
      if (pl.kind === 'crate') {
        blit(ctx, S.crate, pl.cx - S.crate.w / 2 - st.cam, G - S.crate.h + 2);
      } else {
        ctx.fillStyle = '#57402c';
        ctx.fillRect(Math.round(x), pl.y, pl.w, 5);
        ctx.fillStyle = '#7a5a3f';
        ctx.fillRect(Math.round(x), pl.y, pl.w, 2);
        ctx.fillStyle = '#3a2a22';
        ctx.fillRect(Math.round(x + 3), pl.y + 5, 3, 4);
        ctx.fillRect(Math.round(x + pl.w - 6), pl.y + 5, 3, 4);
      }
    }

    for (const pk of pickups) {
      if (pk.taken) continue;
      const bobY = Math.sin(pk.bob) * 2;
      const blink = pk.ttl !== undefined && pk.ttl < 2 && Math.floor(pk.ttl * 6) % 2 === 0;
      if (!blink) drawAnchored(ctx, S.onigiri, pk.x - st.cam, pk.y - 3 + bobY);
    }

    for (const z of zombies) {
      const zx = z.x - st.cam;
      if (zx < -40 || zx > view.w + 40) continue;
      const frames = S.zombies[z.type][z.skin];
      const spr = (z.type === 'spitter' || z.type === 'hurler')
        ? frames[z.windup > 0 ? 1 : 0]
        : z.type === 'pouncer'
          ? frames[z.airborne ? 1 : 0]
          : frames[Math.floor(z.animT * 4) % 2];
      const flip = z.state === 'chase' ? z.dir < 0 : (z.x > p.x);
      // pouncers/hurlers flicker white while winding up — get ready to dodge
      const telegraph = (z.type === 'pouncer' || z.type === 'hurler') && z.windup > 0 && Math.floor(z.animT * 12) % 2 === 0;
      if (z.state === 'rising') {
        const rise = Math.min(1, z.riseT / 0.7);
        ctx.save();
        ctx.beginPath();
        ctx.rect(zx - 24, G - spr.h * rise - 2, 48, spr.h * rise + 4);
        ctx.clip();
        drawAnchored(ctx, spr, zx, G + spr.h * (1 - rise), { flip });
        ctx.restore();
      } else {
        drawAnchored(ctx, spr, zx, z.y, { flip, white: z.flash > 0 || telegraph });
      }
    }

    // THE PRINCIPAL
    if (boss) {
      const bx = boss.x - st.cam;
      const bspr = S.boss[Math.floor(boss.animT * (boss.state === 'charge' ? 10 : 4)) % 2];
      const winding = boss.state === 'chargeWind' || boss.state === 'spitWind' || boss.state === 'roar';
      const flashing = boss.flash > 0 || (winding && Math.floor(boss.animT * 8) % 2 === 0);
      drawAnchored(ctx, bspr, bx, boss.y + boss.sink, {
        flip: boss.dir < 0, white: flashing, scale: 2,
        alpha: boss.state === 'dying' ? Math.max(0, 1 - boss.t / 1.4) : 1,
      });
    }

    // Hana
    const blinking = p.iframes > 0 && Math.floor(p.iframes * 12) % 2 === 0;
    if (!blinking || p.dead) {
      let spr;
      if (dancing) spr = S.hero.dance[Math.floor(st.danceT * 7) % 2];
      else if (!p.onGround) spr = S.hero.jump[0];
      else if (Math.abs(p.vx) > 10 || st.state === 'goal') spr = S.hero.run[Math.floor(p.animT * 9) % 4];
      else spr = S.hero.idle[Math.floor(p.animT * 2) % 2];
      const px = dancing
        ? p.x - st.cam + Math.sin(st.danceT * 14) * 1.3
        : p.x - st.cam - p.recoil * 20 * p.facing;
      if (p.dead) {
        ctx.save();
        ctx.translate(Math.round(px), Math.round(p.y));
        ctx.rotate(-Math.PI / 2 * Math.min(1, st.deadT * 2) * (p.facing));
        drawAnchored(ctx, spr, 0, 0, { flip: p.facing < 0, alpha: 0.9 });
        ctx.restore();
      } else {
        drawAnchored(ctx, spr, px, p.y, { flip: dancing ? false : p.facing < 0, white: p.invuln > 0.9 });
      }
      if (p.fireFlash > 0 && !p.dead) {
        const fspr = S.flash[Math.floor(p.fireFlash * 40) % 2];
        blit(ctx, fspr, p.x - st.cam + p.facing * 19 - fspr.w / 2, p.y - 21 - fspr.h / 2);
      }
    }

    // ult skulls
    for (const sk of skulls) {
      if (sk.delay > 0) continue;
      const spr = S.skull[Math.floor(sk.t * 10) % 2];
      const y = sk.y + Math.sin(sk.t * 9 + sk.phase) * 4;
      drawAnchored(ctx, spr, sk.x - st.cam, y, { flip: sk.vx < 0 });
      ctx.fillStyle = 'rgba(255,79,154,0.35)';
      ctx.fillRect(Math.round(sk.x - st.cam - Math.sign(sk.vx) * 8), Math.round(y - 5), 5, 2);
    }

    // bullets (powered-up bolts are twice the size with a white core)
    for (const b of bullets) {
      const bx = Math.round(b.x - st.cam), by = Math.round(b.y);
      if (b.big) {
        ctx.fillStyle = 'rgba(255,79,154,0.4)';
        ctx.fillRect(bx - Math.sign(b.vx) * 11, by - 1, 8, 2);
        ctx.fillStyle = CFG.ACCENT;
        ctx.fillRect(bx - 4, by - 2, 8, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx - 2, by - 1, 4, 2);
      } else {
        ctx.fillStyle = CFG.ACCENT;
        ctx.fillRect(bx - 2, by, 4, 2);
        ctx.fillStyle = 'rgba(255,79,154,0.4)';
        ctx.fillRect(bx - Math.sign(b.vx) * 7, by, 5, 1);
      }
    }

    // goo globs & spinning bones
    for (const gl of globs) {
      const gx = gl.x - st.cam;
      if (gl.bone) {
        const bspr = S.bone[Math.floor(gl.spin * 10) % 2];
        ctx.fillStyle = 'rgba(239,231,215,0.3)';
        ctx.fillRect(Math.round(gx - Math.sign(gl.vx) * 10), Math.round(gl.y), 6, 1);
        blit(ctx, bspr, gx - bspr.w / 2, gl.y - bspr.h / 2);
        continue;
      }
      ctx.fillStyle = 'rgba(141,255,112,0.35)';
      ctx.beginPath(); ctx.arc(gx - gl.vx * 0.03, gl.y - gl.vy * 0.03, 1.9, 0, 6.29); ctx.fill();
      ctx.fillStyle = CFG.GOO;
      ctx.beginPath(); ctx.arc(gx, gl.y, 2.7, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#d6ffc8';
      ctx.fillRect(Math.round(gx) - 1, Math.round(gl.y) - 1, 1, 1);
    }

    // particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - st.cam), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // score popups
    for (const pop of popups) {
      drawText(ctx, pop.text, pop.x - st.cam, pop.y, {
        scale: 1, color: pop.color, align: 'center', alpha: Math.min(1, pop.t * 3),
      });
    }

    // little hearts from the victory dance
    for (const h of hearts) {
      drawAnchored(ctx, S.heart, h.x - st.cam, h.y, { scale: 0.7, alpha: Math.max(0, 1 - h.t / 0.9) });
    }

    drawFog(ctx, view, lv, st.cam, t);
    ctx.restore(); // end shake

    // full-screen tints
    if (st.dark > 0) {
      ctx.fillStyle = `rgba(10,4,18,${Math.min(0.55, st.dark)})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }
    if (st.hurtFlash > 0) {
      const grad = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.3, view.w / 2, view.h / 2, view.h * 0.75);
      grad.addColorStop(0, 'rgba(255,40,60,0)');
      grad.addColorStop(1, `rgba(255,40,60,${st.hurtFlash * 0.5})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, view.w, view.h);
    }
    if (st.whiteFlash > 0) {
      ctx.fillStyle = `rgba(255,235,245,${st.whiteFlash * 3})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }

    UI.drawHUD(ctx, view, S, {
      hp: Math.max(0, player.hp), maxHp: CFG.PLAYER_HP,
      ult: st.ult, ultMax: CFG.ULT_KILLS,
      power: player.power, powerMax: CFG.POWER_TIME,
      score: st.score, streak: st.streak, streakT: st.streakT, time: st.time,
      boss: boss && boss.state !== 'dying' && boss.state !== 'entrance' ? { hp: boss.hp, maxHp: boss.maxHp } : null,
    }, t);

    if (st.toastT > 0 && st.toast) {
      drawText(ctx, st.toast, view.w / 2, 66, {
        scale: 2, color: CFG.ACCENT, align: 'center', alpha: Math.min(1, st.toastT * 3),
      });
    }

    // controls fade out during the goal celebration so the dance stays visible
    const ctrlAlpha = st.state === 'goal' ? Math.max(0, 1 - st.goalT * 2.5) : 1;
    if (ctrlAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = ctrlAlpha;
      UI.drawControls(ctx, view, S, { ult: st.ult, ultMax: CFG.ULT_KILLS }, t);
      ctx.restore();
    }

    // intro card
    if (st.intro > 0) {
      const a = Math.min(1, st.intro / 0.5);
      ctx.fillStyle = `rgba(18,11,28,${a * 0.92})`;
      ctx.fillRect(0, 0, view.w, 30);
      ctx.fillRect(0, view.h - 30, view.w, 30);
      if (st.intro > 0.4) {
        drawText(ctx, lv.name, view.w / 2, view.h / 2 - 22, { scale: 3, color: '#efe7d7', align: 'center', alpha: a });
        drawText(ctx, lv.subtitle, view.w / 2, view.h / 2 + 2, { scale: 1, color: CFG.ACCENT, align: 'center', alpha: a });
      }
    }

    if (st.paused) {
      UI.drawOverlay(ctx, view, 'PAUSED', ['RESUME', 'RETRY', isMuted() ? 'SOUND: OFF' : 'SOUND: ON', 'LEVELS']);
    }
    if (st.state === 'dead' && st.deadT > 0.9) {
      UI.drawOverlay(ctx, view, 'THE HORDE GOT HER...', ['TRY AGAIN', 'LEVELS'], 'OUCH! SHAKE IT OFF, ' + CFG.HERO_NAME + '!');
    }
  }

  return {
    update, draw,
    forcePause() { if (st.state === 'play' && !st.paused) { st.paused = true; stopMusic(); } },
    get debug() { return { player, zombies, bullets, globs, st, get boss() { return boss; }, cheat: { ult: () => { st.ult = CFG.ULT_KILLS; }, finish, hurt: () => hurtPlayer(1, player.x + 10), die: () => { player.hp = 1; hurtPlayer(1, player.x + 10); }, warp: (x) => { player.x = x; } } }; },
  };
}
