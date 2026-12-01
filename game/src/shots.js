// The screenshot scenes behind ?shot=start|play|end. Each one drives the real
// rules forward from a fresh world with a simple autopilot — walk to the
// nearest tree, gather, build — so the frame is what a short game really
// looks like and the same seed always gives the same frame. The end scene
// then jumps the clock to night 2 and places two wolves at the firelight's
// edge, where the fear rule would have pushed them.
import { BUILD, FIELD, STEP } from './config.js';
import { EVENT_GATHER, EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 60;
const END_WOOD = 11;

function toward(state, tx, ty) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return { dx: 0, dy: 0 };
  return { dx: dx / len, dy: dy / len };
}

function nearestTree(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (n.kind !== 'tree') continue;
    const d = Math.hypot(p.x - n.x, p.y - n.y);
    if (d < bestD) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

/**
 * One autopilot step: gather wood until the target, then build a campfire at
 * the clearing and a wall beside it. Returns the input for world.step plus
 * the build ghost to show (the wall the player is about to place).
 */
function autopilot(state, woodTarget) {
  const p = state.player;
  const input = { dx: 0, dy: 0, gather: false, eat: false, swing: false, build: null, craft: null, click: { x: p.x, y: p.y }, light: false };
  if (state.inv.wood < woodTarget) {
    const tree = nearestTree(state);
    if (!tree) return { input, ghost: null };
    const d = Math.hypot(p.x - tree.x, p.y - tree.y);
    if (d <= 48) {
      input.gather = true;
      return { input, ghost: null };
    }
    const dir = toward(state, tree.x, tree.y);
    input.dx = dir.dx;
    input.dy = dir.dy;
    return { input, ghost: null };
  }
  if (state.campfires.length === 0) {
    const d = Math.hypot(p.x - 480, p.y - 300);
    if (d <= 30) {
      input.build = 'campfire';
      input.click = { x: 480, y: 300 };
      return { input, ghost: null };
    }
    const dir = toward(state, 480, 300);
    input.dx = dir.dx;
    input.dy = dir.dy;
    return { input, ghost: { x: 480, y: 300, kind: 'campfire' } };
  }
  if (state.walls.length < 2) {
    const wx = 480 + (state.walls.length === 0 ? 70 : -70);
    input.build = 'wall';
    input.click = { x: wx, y: 300 };
    return { input, ghost: { x: wx, y: 300, kind: 'wall' } };
  }
  // Stocked and built: keep chopping, so the frame catches a +2 wood floater.
  const tree = nearestTree(state);
  if (!tree) return { input, ghost: null };
  const d = Math.hypot(p.x - tree.x, p.y - tree.y);
  if (d <= 48) {
    input.gather = true;
    return { input, ghost: null };
  }
  const dir = toward(state, tree.x, tree.y);
  input.dx = dir.dx;
  input.dy = dir.dy;
  return { input, ghost: { x: p.x + 60, y: p.y, kind: 'wall' } };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it, the best score to show, and the build
 * ghost to paint.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { dx: 0, dy: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0, ghost: null };
  }
  const woodTarget = name === 'end' ? END_WOOD : 10;
  let ghost = null;
  let lastGatherAt = -1;
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    const { input, ghost: g } = autopilot(state, woodTarget);
    ghost = g;
    const events = world.step(STEP, input, false);
    if (events & EVENT_GATHER) lastGatherAt = i;
    if (events & (EVENT_OVER | EVENT_WIN)) break;
    // The play scene ends on a fresh gather, so the +2 floater is on screen.
    if (name === 'play' && state.campfires.length > 0 && state.walls.length > 0 && lastGatherAt >= 0 && i - lastGatherAt < 20) break;
    if (name === 'end' && state.campfires.length > 0 && state.walls.length >= 2 && state.inv.wood >= woodTarget) break;
  }
  if (name === 'end') {
    // Night 2, five seconds in: wolves at the firelight's edge, hunger low.
    // Yesterday's floaters and messages are cleared so the frame reads as night.
    state.day = 2;
    state.clock = 90 + 5;
    state.nightAnnounced = true;
    state.wolvesSpawned = 2;
    state.floaters = [];
    state.messages = [];
    const fire = state.campfires[0];
    const fx = fire ? fire.x : 480;
    const fy = fire ? fire.y : 300;
    const edge = BUILD.campfire.lightRadius - 4;
    state.wolves = [
      { x: fx + edge, y: fy - 30, hp: 30, cooldown: 0, phase: 0.7 },
      { x: fx - edge, y: fy + 44, hp: 30, cooldown: 0, phase: 2.1 },
    ];
    state.player.hunger = 24;
    state.player.hp = 72;
    state.inv.berries = 4;
    state.inv.meat = 1;
    state.inv.stone = 6;
    return { screen: SCREEN_PLAY, best: 0, ghost: null };
  }
  const over = state.phase === 'over';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score, ghost };
}
