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

const Z_STATS = { walker: CFG.WALKER, runner: CFG.RUNNER, brute: CFG.BRUTE };
const Z_BOX = { walker: [12, 22], runner: [12, 20], brute: [18, 27] };

export function createGame(S, levelIndex, hooks) {
  const lv = LEVELS[levelIndex];

  const player = {
    x: 80, y: G, vx: 0, vy: 0, hp: CFG.PLAYER_HP, facing: 1,
    onGround: true, coyote: 0, jumpBuf: 0, fireCd: 0, iframes: 0,
    animT: 0, fireFlash: 0, recoil: 0, dead: false, invuln: 0,
  };

  const zombies = lv.spawns.map((s, i) => makeZombie(s.type, s.x, i));
  const bullets = [], skulls = [], particles = [], popups = [];
  const pickups = lv.pickups.map((p) => ({ x: p.x, y: p.y, bob: Math.random() * 6, taken: false }));

  const crateH = S.crate.h, crateW = S.crate.w;
  const platforms = [
    ...lv.platforms.map((p) => ({ ...p, kind: 'plank' })),
    ...lv.crates.map((cx) => ({ x: cx - crateW / 2, y: G - crateH + 2, w: crateW, kind: 'crate', cx })),
  ];

  const st = {
    cam: 0, shake: 0, time: 0, score: 0, kills: 0, streak: 0, streakT: 0,
    hitsTaken: 0, ult: 0, ultTrickle: 0, ulting: 0, dark: 0, hurtFlash: 0, whiteFlash: 0,
    state: 'play', intro: 1.8, paused: false, muted: isMuted(),
    toast: null, toastT: 0, groanT: 3,
    ambushes: lv.ambushes.map(() => false),
    finaleWave: -1, finaleDone: !lv.finale, gateLocked: false,
    deadT: 0, goalT: 0, ultReadyPing: false,
  };

  function makeZombie(type, x, seed, rising = false) {
    return {
      type, x, y: G, vx: 0, hp: Z_STATS[type].hp, dir: -1,
      state: rising ? 'rising' : 'idle', riseT: 0, animT: Math.random() * 10,
      skin: seed % 3, flash: 0, stagger: 0, aggro: rising, finale: false, wander: x,
    };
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
      p.x = Math.max(12, Math.min(lv.length - 12, p.x));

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
        bullets.push({ x: p.x + p.facing * 14, y: p.y - 16, vx: p.facing * CFG.BULLET_SPEED });
        particles.push({
          x: p.x + p.facing * 8, y: p.y - 16, vx: -p.facing * (30 + Math.random() * 20),
          vy: -70 - Math.random() * 30, life: 0.6, maxLife: 0.6, color: PALY(), size: 1, grav: 420, bounce: true,
        });
        sfx.shot();
      }
      if (input.pressed.ult) fireUlt();

      p.iframes = Math.max(0, p.iframes - dt);
      p.invuln = Math.max(0, p.invuln - dt);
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
      if (!z.aggro && onScreen && distP < CFG.AGGRO_RANGE && !p.dead) {
        z.aggro = true;
        z.state = 'chase';
      }
      if (z.state === 'idle') {
        z.x += Math.sin(z.animT * 0.6 + z.wander) * 3 * dt;
      } else if (z.state === 'chase' && !p.dead) {
        if (z.stagger <= 0) {
          const stats = Z_STATS[z.type];
          let sp = stats.speed;
          if (z.type === 'runner' && distP < 95) sp *= 1.7;
          z.dir = p.x > z.x ? 1 : -1;
          z.x += z.dir * sp * dt;
        }
      }
      z.x = Math.max(10, Math.min(lv.length - 10, z.x));

      const [zw, zh] = Z_BOX[z.type];
      if (!p.dead && st.state === 'play' &&
          overlap(p.x - 5, p.y - 24, 10, 24, z.x - zw / 2, z.y - zh, zw, zh)) {
        hurtPlayer(Z_STATS[z.type].dmg, z.x);
      }
    }

    // ---- bullets ----
    for (const b of bullets) {
      b.x += b.vx * dt;
      if (b.x < st.cam - 60 || b.x > st.cam + view.w + 60) { b.dead = true; continue; }
      for (const z of zombies) {
        if (z.hp <= 0 || (z.state === 'rising' && z.riseT < 0.2)) continue;
        const [zw, zh] = Z_BOX[z.type];
        if (b.x > z.x - zw / 2 && b.x < z.x + zw / 2 && b.y > z.y - zh && b.y < z.y) {
          b.dead = true;
          z.hp -= CFG.BULLET_DMG;
          z.flash = 0.07;
          z.aggro = true; z.state = z.state === 'rising' ? 'rising' : 'chase';
          if (z.type !== 'brute') { z.stagger = 0.12; z.x += Math.sign(b.vx) * 1.5; }
          burst(b.x, z.y - zh * 0.5 + 10, 3, CFG.ACCENT, 50, 200);
          if (z.type === 'brute') sfx.brutehit(); else sfx.hit();
          if (z.hp <= 0) killZombie(z);
          break;
        }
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
      if (sk.x < st.cam - 80 || sk.x > st.cam + view.w + 80) sk.dead = true;
    }

    // ---- pickups ----
    for (const pk of pickups) {
      if (pk.taken) continue;
      pk.bob += dt * 3;
      if (pk.ttl !== undefined) { pk.ttl -= dt; if (pk.ttl <= 0) { pk.taken = true; continue; } }
      if (!p.dead && Math.abs(pk.x - p.x) < 12 && Math.abs(pk.y - p.y) < 20) {
        pk.taken = true;
        player.hp = Math.min(CFG.PLAYER_HP, player.hp + CFG.HEAL_AMOUNT);
        popups.push({ x: p.x, y: p.y - 34, text: `+${CFG.HEAL_AMOUNT} HP`, color: '#8dff70', t: 0.8 });
        sfx.pickup();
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

    cull(bullets); cull(skulls); cull(particles, (x) => x.life <= 0); cull(popups, (x) => x.t <= 0);
    for (let i = zombies.length - 1; i >= 0; i--) if (zombies[i].hp <= 0) zombies.splice(i, 1);

    // ---- groans ----
    st.groanT -= dt;
    if (st.groanT <= 0) {
      st.groanT = 2.5 + Math.random() * 4;
      if (zombies.some((z) => Math.abs(z.x - p.x) < view.w)) sfx.groan();
    }

    // ---- goal ----
    if (st.state === 'play' && !st.gateLocked && p.x >= lv.exitX - 6) {
      st.state = 'goal';
      st.goalT = 0;
      toast('GOAL!', 1.2);
    }
    if (st.state === 'goal') {
      st.goalT += dt;
      p.x += 60 * dt;
      p.animT += dt * 2;
      if (st.goalT > 0.9) finish();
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
      const spr = frames[Math.floor(z.animT * 4) % 2];
      const flip = z.state === 'chase' ? z.dir < 0 : (z.x > p.x);
      if (z.state === 'rising') {
        const rise = Math.min(1, z.riseT / 0.7);
        ctx.save();
        ctx.beginPath();
        ctx.rect(zx - 24, G - spr.h * rise - 2, 48, spr.h * rise + 4);
        ctx.clip();
        drawAnchored(ctx, spr, zx, G + spr.h * (1 - rise), { flip });
        ctx.restore();
      } else {
        drawAnchored(ctx, spr, zx, z.y, { flip, white: z.flash > 0 });
      }
    }

    // Hana
    const blinking = p.iframes > 0 && Math.floor(p.iframes * 12) % 2 === 0;
    if (!blinking || p.dead) {
      let spr;
      if (!p.onGround) spr = S.hero.jump[0];
      else if (Math.abs(p.vx) > 10 || st.state === 'goal') spr = S.hero.run[Math.floor(p.animT * 9) % 4];
      else spr = S.hero.idle[Math.floor(p.animT * 2) % 2];
      const px = p.x - st.cam - p.recoil * 20 * p.facing;
      if (p.dead) {
        ctx.save();
        ctx.translate(Math.round(px), Math.round(p.y));
        ctx.rotate(-Math.PI / 2 * Math.min(1, st.deadT * 2) * (p.facing));
        drawAnchored(ctx, spr, 0, 0, { flip: p.facing < 0, alpha: 0.9 });
        ctx.restore();
      } else {
        drawAnchored(ctx, spr, px, p.y, { flip: p.facing < 0, white: p.invuln > 0.9 });
      }
      if (p.fireFlash > 0 && !p.dead) {
        const fspr = S.flash[Math.floor(p.fireFlash * 40) % 2];
        blit(ctx, fspr, p.x - st.cam + p.facing * 15 - fspr.w / 2, p.y - 16 - fspr.h / 2);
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

    // bullets
    ctx.fillStyle = CFG.ACCENT;
    for (const b of bullets) {
      const bx = Math.round(b.x - st.cam);
      ctx.fillRect(bx - 2, Math.round(b.y), 4, 2);
      ctx.fillStyle = 'rgba(255,79,154,0.4)';
      ctx.fillRect(bx - Math.sign(b.vx) * 7, Math.round(b.y), 5, 1);
      ctx.fillStyle = CFG.ACCENT;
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
      score: st.score, streak: st.streak, streakT: st.streakT, time: st.time,
    }, t);

    if (st.toastT > 0 && st.toast) {
      drawText(ctx, st.toast, view.w / 2, 66, {
        scale: 2, color: CFG.ACCENT, align: 'center', alpha: Math.min(1, st.toastT * 3),
      });
    }

    UI.drawControls(ctx, view, S, { ult: st.ult, ultMax: CFG.ULT_KILLS }, t);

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
    get debug() { return { player, zombies, st, cheat: { ult: () => { st.ult = CFG.ULT_KILLS; }, finish, hurt: () => hurtPlayer(1, player.x + 10), die: () => { player.hp = 1; hurtPlayer(1, player.x + 10); } } }; },
  };
}
