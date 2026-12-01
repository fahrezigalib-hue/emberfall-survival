// EMBERFALL — input: keyboard and mouse, read once per frame.
// Keys are polled (held down stays held); one-shot actions (gather, attack,
// eat, craft, confirm, pause) are taken once and cleared by the loop.
import { BUILD, CRAFT } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const KEY_DIRS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let pressed = new Set();
  let mouse = { x: 480, y: 270, clicked: false };
  let selected = 'campfire';

  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 960,
      y: ((e.clientY - r.top) / r.height) * 540,
    };
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    pressed.add(e.code);
    if (e.code === 'Space') {
      actions |= ACTION_CONFIRM;
      e.preventDefault();
    }
    if (e.code === 'KeyP') actions |= ACTION_PAUSE;
    if (e.code === 'Digit1') selected = 'campfire';
    if (e.code === 'Digit2') selected = 'wall';
    if (e.code === 'Digit3') selected = 'trap';
    if (e.code === 'Digit4') selected = 'pyre';
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    mouse = { ...toGame(e), clicked: mouse.clicked };
  });
  canvas.addEventListener('mousedown', (e) => {
    mouse = { ...toGame(e), clicked: true };
  });

  return {
    /** The held movement direction this frame, as {dx, dy}. */
    direction() {
      let dx = 0;
      let dy = 0;
      for (const code of keys) {
        const d = KEY_DIRS[code];
        if (d) {
          dx += d[0];
          dy += d[1];
        }
      }
      return { dx, dy };
    },
    /** One-shot actions since the last take, as a bitmask. */
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    /** One-shot keys pressed since the last take: gather, attack, eat, craft. */
    takePressed() {
      const p = pressed;
      pressed = new Set();
      return p;
    },
    /** The mouse position in game coordinates, and whether it was clicked. */
    takeMouse() {
      const m = mouse;
      mouse = { ...mouse, clicked: false };
      return m;
    },
    selectedBuild() {
      return selected;
    },
    setSelected(kind) {
      selected = kind;
    },
  };
}

export { BUILD, CRAFT };
