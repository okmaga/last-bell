// ============================================================
// UI — HUD, touch controls, and the menu screens.
// ============================================================

import { CFG } from './config.js';
import { LEVELS } from './levels.js';
import { drawText, textWidth, drawAnchored, blit } from './art.js';
import { input, layout } from './input.js';
import { sfx, startMusic, stopMusic, setMuted, isMuted } from './audio.js';

// ---------- HUD (health top-left, as commissioned) ----------

export function drawHUD(ctx, view, S, hud, t) {
  // portrait chip
  ctx.fillStyle = 'rgba(18,11,28,0.7)';
  ctx.fillRect(4, 4, 30, 30);
  ctx.strokeStyle = CFG.ACCENT;
  ctx.lineWidth = 1;
  ctx.strokeRect(4.5, 4.5, 29, 29);
  ctx.drawImage(S.portrait.img, 6, 6, 26, 26);

  // health segments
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

  // ult meter under the health bar
  const uw = hud.maxHp * 12 - 2;
  ctx.fillStyle = 'rgba(18,11,28,0.7)';
  ctx.fillRect(48, 17, uw, 6);
  const fill = (hud.ult / hud.ultMax) * (uw - 2);
  const ready = hud.ult >= hud.ultMax;
  ctx.fillStyle = ready ? (Math.floor(t * 6) % 2 === 0 ? '#fff' : '#b98cff') : '#b98cff';
  ctx.fillRect(49, 18, Math.round(fill), 4);
  ctx.strokeStyle = 'rgba(185,140,255,0.6)';
  ctx.strokeRect(48.5, 17.5, uw - 1, 5);
  drawAnchored(ctx, S.skull[0], 42, 28);
  if (ready) drawText(ctx, 'SKULL STORM!', 48 + uw + 6, 17, { scale: 1, color: '#b98cff' });

  // power-up bar (big bolts) — drains while active, blinks near the end
  if (hud.power > 0) {
    const blinkPow = hud.power < 1.5 && Math.floor(t * 6) % 2 === 0;
    ctx.fillStyle = 'rgba(18,11,28,0.7)';
    ctx.fillRect(48, 25, uw, 5);
    ctx.fillStyle = blinkPow ? '#fff3c0' : '#ffd75e';
    ctx.fillRect(49, 26, Math.round((uw - 2) * hud.power / hud.powerMax), 3);
    ctx.strokeStyle = 'rgba(255,215,94,0.6)';
    ctx.strokeRect(48.5, 25.5, uw - 1, 4);
    drawText(ctx, 'POWER', 48 + uw + 6, 25, { scale: 1, color: '#ffd75e' });
  }

  // score + streak, top-right (clear of the pause dot)
  drawText(ctx, String(hud.score).padStart(6, '0'), view.w - 24, 7, { scale: 2, color: '#efe7d7', align: 'right' });
  if (hud.streak > 1 && hud.streakT > 0) {
    drawText(ctx, `x${hud.streak}`, view.w - 24, 24, { scale: 1, color: CFG.ACCENT, align: 'right' });
  }

  // boss bar, top-center
  if (hud.boss) {
    const bw = Math.min(140, view.w * 0.42);
    const bx = view.w / 2 - bw / 2;
    drawText(ctx, 'THE PRINCIPAL', view.w / 2, 5, { scale: 1, color: '#ff5050', align: 'center' });
    ctx.fillStyle = 'rgba(18,11,28,0.75)';
    ctx.fillRect(bx, 13, bw, 7);
    ctx.fillStyle = Math.floor(t * 8) % 2 === 0 && hud.boss.hp <= hud.boss.maxHp * 0.25 ? '#ff9090' : '#ff5050';
    ctx.fillRect(bx + 1, 14, Math.max(0, Math.round((bw - 2) * hud.boss.hp / hud.boss.maxHp)), 5);
    ctx.strokeStyle = 'rgba(255,80,80,0.7)';
    ctx.strokeRect(bx + 0.5, 13.5, bw - 1, 6);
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

  // joystick
  const j = input.joy;
  const bx = j.active ? j.baseX : L.joyDefault.x;
  const by = j.active ? j.baseY : L.joyDefault.y;
  circle(ctx, bx, by, L.joyRadius + 4, 'rgba(18,11,28,0.35)', 'rgba(239,231,215,0.35)');
  circle(ctx, j.active ? j.knobX : bx, j.active ? j.knobY : by, 9, 'rgba(239,231,215,0.35)', 'rgba(239,231,215,0.7)');
  ctx.fillStyle = 'rgba(239,231,215,0.5)';
  ctx.beginPath(); ctx.moveTo(bx - L.joyRadius - 9, by); ctx.lineTo(bx - L.joyRadius - 4, by - 4); ctx.lineTo(bx - L.joyRadius - 4, by + 4); ctx.fill();
  ctx.beginPath(); ctx.moveTo(bx + L.joyRadius + 9, by); ctx.lineTo(bx + L.joyRadius + 4, by - 4); ctx.lineTo(bx + L.joyRadius + 4, by + 4); ctx.fill();

  // FIRE
  circle(ctx, L.fire.x, L.fire.y, L.fire.r, input.fire ? 'rgba(255,79,154,0.45)' : 'rgba(18,11,28,0.4)', CFG.ACCENT);
  circle(ctx, L.fire.x, L.fire.y, 6, null, 'rgba(239,231,215,0.8)');
  ctx.fillStyle = 'rgba(239,231,215,0.8)';
  ctx.fillRect(L.fire.x - 1, L.fire.y - 10, 2, 6);
  ctx.fillRect(L.fire.x - 1, L.fire.y + 4, 2, 6);
  ctx.fillRect(L.fire.x - 10, L.fire.y - 1, 6, 2);
  ctx.fillRect(L.fire.x + 4, L.fire.y - 1, 6, 2);

  // JUMP
  circle(ctx, L.jump.x, L.jump.y, L.jump.r, input.jump ? 'rgba(141,255,112,0.35)' : 'rgba(18,11,28,0.4)', 'rgba(141,255,112,0.8)');
  ctx.fillStyle = 'rgba(239,231,215,0.9)';
  ctx.beginPath();
  ctx.moveTo(L.jump.x, L.jump.y - 6);
  ctx.lineTo(L.jump.x - 6, L.jump.y + 3);
  ctx.lineTo(L.jump.x + 6, L.jump.y + 3);
  ctx.fill();

  // ULT (lights up when charged)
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

  // pause dot
  circle(ctx, L.pause.x, L.pause.y, L.pause.r, 'rgba(18,11,28,0.5)', 'rgba(239,231,215,0.5)');
  ctx.fillStyle = 'rgba(239,231,215,0.8)';
  ctx.fillRect(L.pause.x - 3, L.pause.y - 3, 2, 6);
  ctx.fillRect(L.pause.x + 1, L.pause.y - 3, 2, 6);

  ctx.restore();
}

// ---------- overlays (pause / death) ----------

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

function pixelStar(ctx, x, y, s, filled, color = '#ffd75e') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? color : 'rgba(239,231,215,0.15)';
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.32, -s * 0.3);
  ctx.lineTo(s, -s * 0.22);
  ctx.lineTo(s * 0.5, s * 0.28);
  ctx.lineTo(s * 0.62, s);
  ctx.lineTo(0, s * 0.6);
  ctx.lineTo(-s * 0.62, s);
  ctx.lineTo(-s * 0.5, s * 0.28);
  ctx.lineTo(-s, -s * 0.22);
  ctx.lineTo(-s * 0.32, -s * 0.3);
  ctx.closePath();
  ctx.fill();
  if (filled) { ctx.strokeStyle = '#120b1c'; ctx.lineWidth = 1; ctx.stroke(); }
  ctx.restore();
}

// ---------- title screen ----------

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
      ctx.fillStyle = 'rgba(0,0,0,0.1)';
      ctx.beginPath(); ctx.arc(view.w * 0.9 - 6, 34, 4, 0, 6.29); ctx.fill();

      ctx.fillStyle = '#1c1230';
      for (let i = 0; i < 14; i++) {
        const bx = (i * 67) % (view.w + 80) - 40;
        ctx.fillRect(bx, CFG.GROUND_Y - 60 - (i * 37) % 50, 34, 120);
      }
      ctx.fillStyle = '#241a30';
      ctx.fillRect(0, CFG.GROUND_Y, view.w, view.h - CFG.GROUND_Y);
      ctx.fillStyle = '#3a2a4e';
      ctx.fillRect(0, CFG.GROUND_Y, view.w, 3);

      for (const z of shamblers) {
        const frames = S.zombies.walker[z.skin];
        drawAnchored(ctx, frames[Math.floor(t * 3 + z.skin) % 2], z.x, CFG.GROUND_Y, { flip: false, alpha: 0.85 });
      }

      // Hana, big, idling
      const idle = S.hero.idle[Math.floor(t * 2) % 2];
      drawAnchored(ctx, idle, view.w / 2 - 90, CFG.GROUND_Y, { scale: 2.5 });

      const cx = view.w / 2 + 30;
      drawText(ctx, CFG.TITLE, cx, 56, { scale: 5, color: CFG.ACCENT, align: 'center' });
      drawText(ctx, CFG.TAGLINE, cx, 92, { scale: 1, color: '#efe7d7', align: 'center' });
      if (CFG.DEDICATION) drawText(ctx, CFG.DEDICATION, cx, 104, { scale: 1, color: '#b98cff', align: 'center' });

      if (Math.floor(t * 1.6) % 2 === 0) {
        drawText(ctx, 'TAP TO START', cx, 150, { scale: 2, color: '#efe7d7', align: 'center' });
      }

      const mx = 18, my = view.h - 16;
      circle(ctx, mx, my, 10, 'rgba(18,11,28,0.5)', 'rgba(239,231,215,0.4)');
      drawText(ctx, isMuted() ? 'x' : '#', mx - 1, my - 2, { scale: 1, color: '#efe7d7', align: 'center' });
      drawText(ctx, 'V2', view.w - 12, view.h - 12, { scale: 1, color: 'rgba(239,231,215,0.4)', align: 'right', outline: false });
    },
  };
}

// ---------- level select ----------

export function createLevelSelect(S, progress, hooks) {
  let t = 0;
  const cards = (view) => {
    const w = 88, h = 62, gx = 10, gy = 12, perRow = 3;
    return LEVELS.map((lv, i) => {
      const row = Math.floor(i / perRow), col = i % perRow;
      const inRow = Math.min(perRow, LEVELS.length - row * perRow);
      const rowW = inRow * w + (inRow - 1) * gx;
      return { x: view.w / 2 - rowW / 2 + col * (w + gx), y: 58 + row * (h + gy), w, h, i };
    });
  };
  const nameLines = (name) => {
    const words = name.split(' ');
    if (words.length <= 1) return [name];
    if (words.length === 2) return words;
    return [words.slice(0, 2).join(' '), words.slice(2).join(' ')];
  };
  return {
    update(dt, view) {
      t += dt;
      for (const tap of input.taps) {
        for (const c of cards(view)) {
          if (tap.x >= c.x && tap.x <= c.x + c.w && tap.y >= c.y && tap.y <= c.y + c.h) {
            if (c.i < progress.unlocked) { sfx.uiTap(); hooks.onPick(c.i); }
            else sfx.groan();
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
      drawText(ctx, 'CHOOSE YOUR RUN', view.w / 2, 30, { scale: 2, color: '#efe7d7', align: 'center' });

      for (const c of cards(view)) {
        const locked = c.i >= progress.unlocked;
        const rec = progress.levels[c.i];
        const isBoss = c.i === LEVELS.length - 1;
        ctx.fillStyle = locked ? 'rgba(28,20,40,0.9)' : 'rgba(42,30,63,0.95)';
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = locked ? 'rgba(239,231,215,0.15)' : (isBoss ? '#ff5050' : CFG.ACCENT);
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);

        drawText(ctx, `LEVEL ${c.i + 1}`, c.x + c.w / 2, c.y + 5, { scale: 1, color: locked ? 'rgba(239,231,215,0.4)' : (isBoss ? '#ff5050' : '#b98cff'), align: 'center' });
        nameLines(LEVELS[c.i].name).forEach((line, wi) => {
          drawText(ctx, line, c.x + c.w / 2, c.y + 15 + wi * 9, { scale: 1, color: locked ? 'rgba(239,231,215,0.4)' : '#efe7d7', align: 'center' });
        });

        if (locked) {
          ctx.fillStyle = 'rgba(239,231,215,0.35)';
          ctx.fillRect(c.x + c.w / 2 - 5, c.y + 36, 10, 8);
          ctx.strokeStyle = 'rgba(239,231,215,0.35)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(c.x + c.w / 2, c.y + 36, 3.5, Math.PI, 0);
          ctx.stroke();
          ctx.lineWidth = 1;
          drawText(ctx, 'LOCKED', c.x + c.w / 2, c.y + 50, { scale: 1, color: 'rgba(239,231,215,0.4)', align: 'center' });
        } else {
          for (let s = 0; s < 3; s++) {
            pixelStar(ctx, c.x + c.w / 2 + (s - 1) * 14, c.y + 40, 5, rec && rec.stars > s);
          }
          if (rec && rec.best) {
            drawText(ctx, String(rec.best), c.x + c.w / 2, c.y + 50, { scale: 1, color: '#ffd75e', align: 'center' });
          } else {
            drawText(ctx, 'NEW!', c.x + c.w / 2, c.y + 50, { scale: 1, color: CFG.ACCENT, align: 'center' });
          }
        }
      }
    },
  };
}

// ---------- results ----------

export function createResults(S, result, meta, hooks) {
  let t = 0;
  let starsShown = 0;
  const labels = () => {
    const l = [];
    if (meta.hasNext) l.push('NEXT LEVEL');
    l.push('RETRY', 'LEVELS');
    return l;
  };
  return {
    update(dt, view) {
      t += dt;
      const due = Math.min(result.stars, Math.floor(Math.max(0, t - 0.6) / 0.45));
      while (starsShown < due) { starsShown++; sfx.star(); }
      for (const tap of input.taps) {
        const r = overlayRects({ w: view.w, h: view.h + 105 }, labels());
        const i = hitButton(r, tap);
        if (i === -1) continue;
        const lab = r[i].label;
        sfx.uiTap();
        if (lab === 'NEXT LEVEL') hooks.onNext();
        if (lab === 'RETRY') hooks.onRetry();
        if (lab === 'LEVELS') hooks.onLevels();
      }
    },
    draw(ctx, view) {
      ctx.fillStyle = '#141021';
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = 'rgba(141,255,112,0.05)';
      for (let i = 0; i < 6; i++) ctx.fillRect(0, i * 50 + ((t * 8) % 50), view.w, 2);

      drawText(ctx, 'LEVEL CLEAR!', view.w / 2, 26, { scale: 3, color: '#8dff70', align: 'center' });
      drawText(ctx, LEVELS[result.levelIndex].name, view.w / 2, 50, { scale: 1, color: '#efe7d7', align: 'center' });

      for (let s = 0; s < 3; s++) {
        const on = s < starsShown;
        const pop = on && starsShown === s + 1 ? Math.max(1, 1.6 - (t % 0.45) * 2) : 1;
        pixelStar(ctx, view.w / 2 + (s - 1) * 30, 74, 10 * pop, on);
      }

      const rows = [
        ['TIME', `${Math.floor(result.time / 60)}:${String(Math.floor(result.time % 60)).padStart(2, '0')}`],
        ['ZOMBIES', String(result.kills)],
        ['TIME BONUS', `+${result.timeBonus}`],
      ];
      if (result.noHit) rows.push(['UNTOUCHED!', `+${result.noHit}`]);
      rows.push(['SCORE', String(result.score)]);
      rows.forEach(([k, v], i) => {
        const y = 96 + i * 11;
        drawText(ctx, k, view.w / 2 - 8, y, { scale: 1, color: 'rgba(239,231,215,0.6)', align: 'right' });
        drawText(ctx, v, view.w / 2 + 8, y, { scale: 1, color: k === 'SCORE' ? '#ffd75e' : '#efe7d7' });
      });
      if (meta.isNewBest) {
        drawText(ctx, 'NEW BEST!', view.w / 2 + 78, 96 + (rows.length - 1) * 11, { scale: 1, color: CFG.ACCENT, align: 'center', alpha: Math.floor(t * 3) % 2 === 0 ? 1 : 0.4 });
      }

      for (const r of overlayRects({ w: view.w, h: view.h + 105 }, labels())) {
        ctx.fillStyle = 'rgba(42,30,63,0.95)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = CFG.ACCENT;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        drawText(ctx, r.label, view.w / 2, r.y + 6, { scale: 1, color: '#efe7d7', align: 'center' });
      }
    },
    // taps must hit the same shifted rects we draw
    overlayView(view) { return { w: view.w, h: view.h + 105 }; },
  };
}
