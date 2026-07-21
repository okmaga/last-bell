// ============================================================
// UI — HUD, touch controls, title, difficulty select, results.
// ============================================================

import { CFG } from './config.js';
import { DIFFICULTIES } from './levels.js';
import { drawText, drawAnchored, blit } from './art.js';
import { input, layout } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';

function fmtTime(sec) {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.floor(Math.max(0, sec) % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ---------- HUD ----------

export function drawHUD(ctx, view, S, hud, t) {
  // portrait + health
  ctx.fillStyle = 'rgba(18,11,28,0.7)';
  ctx.fillRect(4, 4, 30, 30);
  ctx.strokeStyle = CFG.ACCENT;
  ctx.lineWidth = 1;
  ctx.strokeRect(4.5, 4.5, 29, 29);
  ctx.drawImage(S.portrait.img, 6, 6, 26, 26);

  const lowHp = hud.hp <= 2;
  blit(ctx, S.heart, 38, 6);
  for (let i = 0; i < hud.maxHp; i++) {
    const x = 48 + i * 12;
    ctx.fillStyle = 'rgba(18,11,28,0.7)';
    ctx.fillRect(x, 6, 10, 8);
    if (i < hud.hp) {
      const blink = lowHp && Math.floor(t * 4) % 2 === 0;
      ctx.fillStyle = blink ? '#ff8080' : CFG.ACCENT;
      ctx.fillRect(x + 1, 7, 8, 6);
    }
    ctx.strokeStyle = 'rgba(239,231,215,0.5)';
    ctx.strokeRect(x + 0.5, 6.5, 9, 7);
  }

  // ult meter
  const uw = Math.max(48, hud.maxHp * 12 - 2);
  ctx.fillStyle = 'rgba(18,11,28,0.7)';
  ctx.fillRect(48, 17, uw, 6);
  const fill = (hud.ult / hud.ultMax) * (uw - 2);
  const ready = hud.ult >= hud.ultMax;
  ctx.fillStyle = ready ? (Math.floor(t * 6) % 2 === 0 ? '#fff' : '#b98cff') : '#b98cff';
  ctx.fillRect(49, 18, Math.round(fill), 4);
  ctx.strokeStyle = 'rgba(185,140,255,0.6)';
  ctx.strokeRect(48.5, 17.5, uw - 1, 5);
  drawAnchored(ctx, S.skull[0], 42, 28);

  // coins
  blit(ctx, S.coin, 38, 26);
  drawText(ctx, String(hud.coins), 50, 28, { scale: 1, color: CFG.COIN });

  // respawns left
  drawText(ctx, `UP x${hud.respawnsLeft}`, 48 + uw + 8, 17, { scale: 1, color: hud.respawnsLeft > 0 ? '#efe7d7' : '#ff5050' });

  // timer top-center
  const remain = Math.max(0, hud.duration - hud.time);
  const urgent = remain < 60;
  drawText(ctx, fmtTime(remain), view.w / 2, 6, {
    scale: 2, color: urgent && Math.floor(t * 4) % 2 === 0 ? '#ff5050' : '#efe7d7', align: 'center',
  });

  // gate bar under timer
  const bw = Math.min(120, view.w * 0.36);
  const bx = view.w / 2 - bw / 2;
  ctx.fillStyle = 'rgba(18,11,28,0.75)';
  ctx.fillRect(bx, 22, bw, 6);
  const gFrac = hud.gateMax > 0 ? hud.gateHp / hud.gateMax : 0;
  ctx.fillStyle = gFrac < 0.25 ? '#ff5050' : (gFrac < 0.5 ? '#ffd75e' : CFG.ACCENT);
  ctx.fillRect(bx + 1, 23, Math.max(0, Math.round((bw - 2) * gFrac)), 4);
  ctx.strokeStyle = 'rgba(239,231,215,0.4)';
  ctx.strokeRect(bx + 0.5, 22.5, bw - 1, 5);
  drawText(ctx, 'GATE', bx - 2, 22, { scale: 1, color: 'rgba(239,231,215,0.55)', align: 'right' });

  // wooden wall bar (only when built)
  if (hud.wallLevel > 0 && hud.wallMax > 0) {
    ctx.fillStyle = 'rgba(18,11,28,0.75)';
    ctx.fillRect(bx, 30, bw, 5);
    const wFrac = hud.wallHp / hud.wallMax;
    ctx.fillStyle = wFrac < 0.25 ? '#ff5050' : (wFrac < 0.5 ? '#c4a060' : '#8a6238');
    ctx.fillRect(bx + 1, 31, Math.max(0, Math.round((bw - 2) * wFrac)), 3);
    ctx.strokeStyle = 'rgba(196,160,96,0.5)';
    ctx.strokeRect(bx + 0.5, 30.5, bw - 1, 4);
    drawText(ctx, 'WOOD', bx - 2, 29, { scale: 1, color: 'rgba(196,160,96,0.7)', align: 'right' });
  }

  // score top-right
  drawText(ctx, String(hud.score).padStart(6, '0'), view.w - 24, 7, { scale: 2, color: '#efe7d7', align: 'right' });
  if (hud.streak > 1 && hud.streakT > 0) {
    drawText(ctx, `x${hud.streak}`, view.w - 24, 24, { scale: 1, color: CFG.ACCENT, align: 'right' });
  }
}

// ---------- touch controls ----------

function circle(ctx, x, y, r, fill, stroke, lw = 1.5) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.29);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function drawControls(ctx, view, S, meters, t) {
  const L = layout(view);
  ctx.save();

  const j = input.joy;
  const bx = j.active ? j.baseX : L.joyDefault.x;
  const by = j.active ? j.baseY : L.joyDefault.y;
  circle(ctx, bx, by, L.joyRadius + 4, 'rgba(18,11,28,0.35)', 'rgba(239,231,215,0.35)');
  circle(ctx, j.active ? j.knobX : bx, j.active ? j.knobY : by, 9, 'rgba(239,231,215,0.35)', 'rgba(239,231,215,0.7)');

  // FIRE — hold; auto-aims for you
  circle(ctx, L.fire.x, L.fire.y, L.fire.r, input.fire ? 'rgba(255,79,154,0.45)' : 'rgba(18,11,28,0.4)', CFG.ACCENT);
  circle(ctx, L.fire.x, L.fire.y, 6, null, 'rgba(239,231,215,0.8)');
  ctx.fillStyle = 'rgba(239,231,215,0.8)';
  ctx.fillRect(L.fire.x - 1, L.fire.y - 10, 2, 6);
  ctx.fillRect(L.fire.x - 1, L.fire.y + 4, 2, 6);
  ctx.fillRect(L.fire.x - 10, L.fire.y - 1, 6, 2);
  ctx.fillRect(L.fire.x + 4, L.fire.y - 1, 6, 2);

  // JUMP / dodge
  circle(ctx, L.jump.x, L.jump.y, L.jump.r, input.jump ? 'rgba(141,255,112,0.35)' : 'rgba(18,11,28,0.4)', 'rgba(141,255,112,0.8)');
  ctx.fillStyle = 'rgba(239,231,215,0.9)';
  ctx.beginPath();
  ctx.moveTo(L.jump.x, L.jump.y - 6);
  ctx.lineTo(L.jump.x - 6, L.jump.y + 3);
  ctx.lineTo(L.jump.x + 6, L.jump.y + 3);
  ctx.fill();

  const ready = meters.ult >= meters.ultMax;
  const pulse = ready ? 0.55 + 0.45 * Math.sin(t * 8) : 1;
  circle(ctx, L.ult.x, L.ult.y, L.ult.r, ready ? `rgba(185,140,255,${0.25 + 0.3 * pulse})` : 'rgba(18,11,28,0.4)', ready ? '#b98cff' : 'rgba(185,140,255,0.4)');
  if (!ready) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(L.ult.x, L.ult.y);
    ctx.arc(L.ult.x, L.ult.y, L.ult.r - 1, -Math.PI / 2, -Math.PI / 2 + (meters.ult / meters.ultMax) * Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(185,140,255,0.3)';
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = ready ? 1 : 0.55;
  drawAnchored(ctx, S.skull[ready && Math.floor(t * 6) % 2 === 0 ? 1 : 0], L.ult.x, L.ult.y + 4);
  ctx.restore();

  circle(ctx, L.pause.x, L.pause.y, L.pause.r, 'rgba(18,11,28,0.5)', 'rgba(239,231,215,0.5)');
  ctx.fillStyle = 'rgba(239,231,215,0.8)';
  ctx.fillRect(L.pause.x - 3, L.pause.y - 3, 2, 6);
  ctx.fillRect(L.pause.x + 1, L.pause.y - 3, 2, 6);

  ctx.restore();
}

// ---------- overlays ----------

export function overlayRects(view, labels) {
  const w = 120, h = 17, gap = 5;
  const total = labels.length * (h + gap) - gap;
  const y0 = Math.round(view.h / 2 - total / 2 + 14);
  return labels.map((label, i) => ({ x: Math.round(view.w / 2 - w / 2), y: y0 + i * (h + gap), w, h, label }));
}

export function hitButton(rects, tap) {
  return rects.findIndex((r) => tap.x >= r.x - 4 && tap.x <= r.x + r.w + 4 && tap.y >= r.y - 3 && tap.y <= r.y + r.h + 3);
}

export function drawOverlay(ctx, view, title, labels, subtitle) {
  ctx.fillStyle = 'rgba(12,6,20,0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  drawText(ctx, title, view.w / 2, view.h / 2 - 46, { scale: 2, color: '#efe7d7', align: 'center' });
  if (subtitle) drawText(ctx, subtitle, view.w / 2, view.h / 2 - 28, { scale: 1, color: CFG.ACCENT, align: 'center' });
  for (const r of overlayRects(view, labels)) {
    ctx.fillStyle = 'rgba(34,26,46,0.95)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = CFG.ACCENT;
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    drawText(ctx, r.label, view.w / 2, r.y + 6, { scale: 1, color: '#efe7d7', align: 'center' });
  }
}

// ---------- title ----------

export function createTitle(S, hooks) {
  let t = 0;
  const shamblers = [
    { x: -60, speed: 9, skin: 0 }, { x: -220, speed: 12, skin: 1 }, { x: -420, speed: 7, skin: 2 },
  ];
  return {
    update(dt, view) {
      t += dt;
      for (const z of shamblers) {
        z.x += z.speed * dt;
        if (z.x > view.w + 40) z.x = -60 - Math.random() * 200;
      }
      for (const tap of input.taps) {
        const mute = { x: 18, y: view.h - 16 };
        if (Math.hypot(tap.x - mute.x, tap.y - mute.y) < 14) {
          setMuted(!isMuted());
          hooks.onMutePersist?.(isMuted());
          sfx.uiTap();
        } else {
          sfx.uiTap();
          hooks.onStart();
        }
      }
    },
    draw(ctx, view) {
      const sky = ctx.createLinearGradient(0, 0, 0, view.h);
      sky.addColorStop(0, '#160d26');
      sky.addColorStop(0.8, '#4b1f3e');
      sky.addColorStop(1, '#241a30');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, view.w, view.h);

      ctx.fillStyle = '#ffe9c9';
      ctx.beginPath(); ctx.arc(view.w * 0.9, 38, 17, 0, 6.29); ctx.fill();

      ctx.fillStyle = '#1c1230';
      ctx.fillRect(0, CFG.GROUND_Y - 110, 90, 110);
      ctx.fillStyle = '#241a30';
      ctx.fillRect(0, CFG.GROUND_Y, view.w, view.h - CFG.GROUND_Y);
      ctx.fillStyle = '#3a2a4e';
      ctx.fillRect(0, CFG.GROUND_Y, view.w, 3);

      for (const z of shamblers) {
        const frames = S.zombies.walker[z.skin];
        drawAnchored(ctx, frames[Math.floor(t * 3 + z.skin) % 2], z.x, CFG.GROUND_Y, { flip: true, alpha: 0.85 });
      }

      const idle = S.hero.idle[Math.floor(t * 2) % 2];
      drawAnchored(ctx, idle, view.w / 2 - 70, CFG.GROUND_Y, { scale: 2.2 });

      const cx = view.w / 2 + 40;
      drawText(ctx, CFG.TITLE, cx, 52, { scale: 5, color: CFG.ACCENT, align: 'center' });
      drawText(ctx, CFG.TAGLINE, cx, 88, { scale: 1, color: '#efe7d7', align: 'center' });
      if (CFG.DEDICATION) drawText(ctx, CFG.DEDICATION, cx, 100, { scale: 1, color: '#b98cff', align: 'center' });

      if (Math.floor(t * 1.6) % 2 === 0) {
        drawText(ctx, 'TAP TO START', cx, 140, { scale: 2, color: '#efe7d7', align: 'center' });
      }
      drawText(ctx, 'HOLD FIRE · AUTO AIM', cx, 168, { scale: 1, color: 'rgba(239,231,215,0.45)', align: 'center' });

      const mx = 18, my = view.h - 16;
      circle(ctx, mx, my, 10, 'rgba(18,11,28,0.5)', 'rgba(239,231,215,0.4)');
      drawText(ctx, isMuted() ? 'x' : '#', mx - 1, my - 2, { scale: 1, color: '#efe7d7', align: 'center' });
    },
  };
}

// ---------- difficulty select ----------

export function createDiffSelect(S, progress, hooks) {
  let t = 0;
  const cards = (view) => {
    const w = Math.min(120, Math.floor((view.w - 40) / 3));
    const gap = 10;
    const total = DIFFICULTIES.length * w + (DIFFICULTIES.length - 1) * gap;
    const x0 = view.w / 2 - total / 2;
    return DIFFICULTIES.map((d, i) => ({
      x: x0 + i * (w + gap), y: 70, w, h: 110, i, d,
    }));
  };
  return {
    update(dt, view) {
      t += dt;
      for (const tap of input.taps) {
        for (const c of cards(view)) {
          if (tap.x >= c.x && tap.x <= c.x + c.w && tap.y >= c.y && tap.y <= c.y + c.h) {
            sfx.uiTap();
            hooks.onPick(c.i);
          }
        }
        if (tap.y < 40 && tap.x < 60) { sfx.uiTap(); hooks.onBack(); }
      }
    },
    draw(ctx, view) {
      ctx.fillStyle = '#141021';
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = 'rgba(255,79,154,0.06)';
      for (let i = 0; i < 8; i++) ctx.fillRect(0, i * 38 + ((t * 6) % 38), view.w, 1);

      drawText(ctx, 'BACK', 14, 14, { scale: 1, color: 'rgba(239,231,215,0.6)' });
      drawText(ctx, 'PICK A FIGHT', view.w / 2, 30, { scale: 2, color: '#efe7d7', align: 'center' });
      drawText(ctx, 'SURVIVE THE TIMER · 2 RESPAWNS', view.w / 2, 48, { scale: 1, color: 'rgba(239,231,215,0.45)', align: 'center' });

      for (const c of cards(view)) {
        const rec = progress.diffs?.[c.i];
        const accent = c.i === 2 ? '#ff5050' : (c.i === 1 ? CFG.ACCENT : '#b98cff');
        ctx.fillStyle = 'rgba(42,30,63,0.95)';
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = accent;
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);

        drawText(ctx, c.d.name, c.x + c.w / 2, c.y + 14, { scale: 1, color: accent, align: 'center' });
        drawText(ctx, c.d.subtitle.split('·')[0].trim(), c.x + c.w / 2, c.y + 36, { scale: 1, color: '#efe7d7', align: 'center' });
        drawText(ctx, fmtTime(c.d.duration), c.x + c.w / 2, c.y + 52, { scale: 2, color: CFG.COIN, align: 'center' });

        if (rec?.bestTime) {
          drawText(ctx, 'BEST', c.x + c.w / 2, c.y + 78, { scale: 1, color: 'rgba(239,231,215,0.45)', align: 'center' });
          drawText(ctx, String(rec.bestScore), c.x + c.w / 2, c.y + 90, { scale: 1, color: CFG.COIN, align: 'center' });
        } else {
          drawText(ctx, 'NEW', c.x + c.w / 2, c.y + 86, { scale: 1, color: CFG.ACCENT, align: 'center' });
        }
      }
    },
  };
}

// ---------- results ----------

export function createResults(S, result, meta, hooks) {
  let t = 0;
  const labels = () => ['RETRY', 'MENU'];
  return {
    update(dt, view) {
      t += dt;
      for (const tap of input.taps) {
        const r = overlayRects({ w: view.w, h: view.h + 40 }, labels());
        const i = hitButton(r, tap);
        if (i === -1) continue;
        sfx.uiTap();
        if (r[i].label === 'RETRY') hooks.onRetry();
        if (r[i].label === 'MENU') hooks.onMenu();
      }
    },
    draw(ctx, view) {
      ctx.fillStyle = '#141021';
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = result.won ? 'rgba(141,255,112,0.05)' : 'rgba(255,80,90,0.05)';
      for (let i = 0; i < 6; i++) ctx.fillRect(0, i * 50 + ((t * 8) % 50), view.w, 2);

      drawText(ctx, result.won ? 'GATE HELD!' : 'RUN OVER', view.w / 2, 28, {
        scale: 3, color: result.won ? '#8dff70' : '#ff5050', align: 'center',
      });
      drawText(ctx, DIFFICULTIES[result.diffIndex].name, view.w / 2, 54, { scale: 1, color: '#efe7d7', align: 'center' });

      const rows = [
        ['TIME', fmtTime(result.time)],
        ['ZOMBIES', String(result.kills)],
        ['COINS SPENT', String(result.coinsSpent)],
        ['DEATHS', String(result.deaths)],
        ['BONUS', `+${result.timeBonus}`],
        ['SCORE', String(result.score)],
      ];
      rows.forEach(([k, v], i) => {
        const y = 78 + i * 12;
        drawText(ctx, k, view.w / 2 - 8, y, { scale: 1, color: 'rgba(239,231,215,0.6)', align: 'right' });
        drawText(ctx, v, view.w / 2 + 8, y, { scale: 1, color: k === 'SCORE' ? '#ffd75e' : '#efe7d7' });
      });
      if (meta.isNewBest) {
        drawText(ctx, 'NEW BEST!', view.w / 2, 78 + rows.length * 12 + 4, {
          scale: 1, color: CFG.ACCENT, align: 'center', alpha: Math.floor(t * 3) % 2 === 0 ? 1 : 0.4,
        });
      }

      for (const r of overlayRects({ w: view.w, h: view.h + 40 }, labels())) {
        ctx.fillStyle = 'rgba(42,30,63,0.95)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = CFG.ACCENT;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        drawText(ctx, r.label, view.w / 2, r.y + 6, { scale: 1, color: '#efe7d7', align: 'center' });
      }
    },
  };
}
