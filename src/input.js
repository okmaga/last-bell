// ============================================================
// INPUT — multitouch joystick + buttons, plus keyboard for desktop.
// Left thumb: joystick (run, flick up to jump).
// Right thumb: FIRE (hold), JUMP, ULT.
// Keyboard: arrows/WASD move, space jump, J/X fire, K/C ult, P pause, M mute.
// ============================================================

import { CFG } from './config.js';

export const input = {
  joy: { x: 0, y: 0, active: false, baseX: 0, baseY: 0, knobX: 0, knobY: 0 },
  fire: false, jump: false, ult: false,
  pressed: { jump: false, ult: false, pause: false, mute: false, any: false },
  taps: [], // {x, y} in internal pixels, consumed each frame by menus
};

// Button geometry in internal pixels, recomputed per frame from the view size.
export function layout(view) {
  return {
    joyZone: view.w * 0.44,
    joyDefault: { x: 52, y: view.h - 52 },
    joyRadius: 17,
    fire: { x: view.w - 36, y: view.h - 40, r: 19, hit: 27 },
    jump: { x: view.w - 82, y: view.h - 58, r: 13, hit: 20 },
    ult:  { x: view.w - 40, y: view.h - 95, r: 12, hit: 18 },
    pause: { x: view.w - 14, y: 12, r: 8, hit: 14 },
  };
}

const keys = {};
let touchState = null; // {joyId, fireIds:Set, jumpIds:Set, ultIds:Set}
let prev = { jump: false, ult: false, joyUp: false };
let edge = { jump: false, ult: false, pause: false, mute: false, any: false };
let toInternal = (x, y) => ({ x, y });
let getView = () => ({ w: 480, h: 270 });
let onGesture = () => {};

export function initInput(canvas, opts) {
  toInternal = opts.toInternal;
  getView = opts.getView;
  onGesture = opts.onGesture || (() => {});
  touchState = { joyId: null, fire: new Set(), jump: new Set(), ult: new Set() };

  const dist = (ax, ay, b) => Math.hypot(ax - b.x, ay - b.y);

  const touchDown = (id, cx, cy) => {
    onGesture();
    const { x, y } = toInternal(cx, cy);
    const L = layout(getView());
    edge.any = true;
    input.taps.push({ x, y });
    if (dist(x, y, L.pause) < L.pause.hit) { edge.pause = true; return; }
    if (dist(x, y, L.fire) < L.fire.hit) { touchState.fire.add(id); input.fire = true; return; }
    if (dist(x, y, L.jump) < L.jump.hit) { touchState.jump.add(id); input.jump = true; edge.jump = true; return; }
    if (dist(x, y, L.ult) < L.ult.hit) { touchState.ult.add(id); input.ult = true; edge.ult = true; return; }
    if (x < L.joyZone && touchState.joyId === null) {
      touchState.joyId = id;
      input.joy.active = true;
      input.joy.baseX = x; input.joy.baseY = y;
      input.joy.knobX = x; input.joy.knobY = y;
      input.joy.x = 0; input.joy.y = 0;
    }
  };

  const touchMove = (id, cx, cy) => {
    if (id !== touchState.joyId) return;
    const { x, y } = toInternal(cx, cy);
    const L = layout(getView());
    let dx = x - input.joy.baseX, dy = y - input.joy.baseY;
    const len = Math.hypot(dx, dy);
    if (len > L.joyRadius) { dx = dx / len * L.joyRadius; dy = dy / len * L.joyRadius; }
    input.joy.knobX = input.joy.baseX + dx;
    input.joy.knobY = input.joy.baseY + dy;
    input.joy.x = dx / L.joyRadius;
    input.joy.y = dy / L.joyRadius;
  };

  const touchUp = (id) => {
    if (id === touchState.joyId) {
      touchState.joyId = null;
      input.joy.active = false;
      input.joy.x = 0; input.joy.y = 0;
    }
    touchState.fire.delete(id); if (touchState.fire.size === 0) input.fire = keys.fire || false;
    touchState.jump.delete(id); if (touchState.jump.size === 0) input.jump = keys.jump || false;
    touchState.ult.delete(id); if (touchState.ult.size === 0) input.ult = keys.ult || false;
  };

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) touchDown(t.identifier, t.clientX, t.clientY);
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) touchMove(t.identifier, t.clientX, t.clientY);
  }, { passive: false });
  for (const ev of ['touchend', 'touchcancel']) {
    canvas.addEventListener(ev, (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) touchUp(t.identifier);
    }, { passive: false });
  }
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // Mouse: click = tap + hold-to-fire (desktop convenience).
  canvas.addEventListener('mousedown', (e) => {
    onGesture();
    const { x, y } = toInternal(e.clientX, e.clientY);
    input.taps.push({ x, y });
    edge.any = true;
    const L = layout(getView());
    if (dist(x, y, L.pause) < L.pause.hit) { edge.pause = true; return; }
    if (dist(x, y, L.ult) < L.ult.hit) { edge.ult = true; return; }
    if (dist(x, y, L.jump) < L.jump.hit) { edge.jump = true; return; }
    input.fire = true;
  });
  window.addEventListener('mouseup', () => { input.fire = keys.fire || touchState.fire.size > 0; });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    onGesture();
    edge.any = true;
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': keys.left = true; break;
      case 'ArrowRight': case 'KeyD': keys.right = true; break;
      case 'ArrowUp': case 'KeyW': case 'Space': keys.jump = true; input.jump = true; edge.jump = true; break;
      case 'KeyJ': case 'KeyX': keys.fire = true; input.fire = true; break;
      case 'KeyK': case 'KeyC': keys.ult = true; input.ult = true; edge.ult = true; break;
      case 'KeyP': case 'Escape': edge.pause = true; break;
      case 'KeyM': edge.mute = true; break;
      case 'Enter': input.taps.push({ x: getView().w / 2, y: getView().h / 2 }); break;
    }
  });
  window.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': keys.left = false; break;
      case 'ArrowRight': case 'KeyD': keys.right = false; break;
      case 'ArrowUp': case 'KeyW': case 'Space': keys.jump = false; input.jump = touchState.jump.size > 0; break;
      case 'KeyJ': case 'KeyX': keys.fire = false; input.fire = touchState.fire.size > 0; break;
      case 'KeyK': case 'KeyC': keys.ult = false; input.ult = touchState.ult.size > 0; break;
    }
  });
}

// Call once per frame BEFORE scene update: folds keyboard into the joystick,
// computes edge-triggered presses, decays taps.
export function beginFrame() {
  if (!input.joy.active) {
    input.joy.x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    input.joy.y = 0;
  }
  // flick the joystick up = jump
  const joyUp = CFG.JOY_JUMP && input.joy.active && input.joy.y < -0.72;
  if (joyUp && !prev.joyUp) edge.jump = true;
  prev.joyUp = joyUp;

  input.pressed = { ...edge };
  edge = { jump: false, ult: false, pause: false, mute: false, any: false };
}

export function endFrame() {
  input.taps.length = 0;
}

// Debug/cheat hooks (also lovely for automated testing).
export const debugInput = {
  press(name, down = true) {
    if (name === 'left') keys.left = down;
    if (name === 'right') keys.right = down;
    if (name === 'fire') { keys.fire = down; input.fire = down; }
    if (name === 'jump') { keys.jump = down; input.jump = down; if (down) edge.jump = true; }
    if (name === 'ult' && down) edge.ult = true;
    if (name === 'pause' && down) edge.pause = true;
  },
  tapAt(x, y) { input.taps.push({ x, y }); edge.any = true; },
};
