// EMBERFALL — the world: one crash-landed survivor in a forest clearing.
// Days are for gathering and building; nights are for wolves. Survive three
// nights, light the signal pyre on day 3, and the rescue boat comes.
//
// The world is pure data plus one step function: every rule lives here, the
// renderer only paints the state, so the screenshot scenes can drive the real
// rules forward and show exactly what a short game looks like.
import {
  BUILD, CRAFT, DAY_SECONDS, FIELD, HUNGER, LAST_NIGHT, NIGHT_SECONDS,
  PLAYER, RESOURCES, SCORE, WOLF, wolvesForNight,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GATHER = 1;
export const EVENT_BUILD = 2;
export const EVENT_HIT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** A resource node: a tree, a rock or a berry bush. */
function makeNode(kind, x, y, random) {
  const jitter = () => (random() - 0.5) * 24;
  return { kind, x: x + jitter(), y: y + jitter(), hits: 0, maxHits: RESOURCES[kind].hits };
}

export function createWorld(random) {
  const state = {
    random,
    day: 1,
    /** Seconds into the current day/night cycle: 0..DAY_SECONDS is day, then night. */
    clock: 0,
    player: { x: FIELD.width / 2, y: FIELD.height / 2 + 60, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger, facing: -Math.PI / 2, hasAxe: false, swing: 0, gather: 0, hurt: 0 },
    inv: { wood: 0, stone: 0, berries: 0, meat: 0 },
    nodes: [],
    campfires: [],
    walls: [],
    traps: [],
    pyre: null,
    wolves: [],
    floaters: [],
    messages: [],
    kills: 0,
    built: 0,
    phase: 'title',
    score: 0,
    wolvesSpawned: 0,
    nightAnnounced: false,
    pyreLit: false,
    /** Seconds the player has stood by a campfire, for the slow heal. */
    fireWarmth: 0,
  };

  function scatter() {
    state.nodes = [];
    const spots = [
      ['tree', 120, 110], ['tree', 240, 80], ['tree', 420, 70], ['tree', 620, 90],
      ['tree', 790, 120], ['tree', 860, 240], ['tree', 830, 400], ['tree', 700, 470],
      ['tree', 500, 480], ['tree', 300, 460], ['tree', 130, 400], ['tree', 90, 250],
      ['rock', 200, 180], ['rock', 560, 140], ['rock', 800, 320], ['rock', 380, 380],
      ['rock', 150, 470], ['rock', 640, 420],
      ['bush', 300, 140], ['bush', 480, 200], ['bush', 700, 200], ['bush', 760, 460],
      ['bush', 220, 330], ['bush', 560, 330],
    ];
    for (const [kind, x, y] of spots) state.nodes.push(makeNode(kind, x, y, random));
  }

  function reset() {
    state.day = 1;
    state.clock = 0;
    state.player = { x: FIELD.width / 2, y: FIELD.height / 2 + 60, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger, facing: -Math.PI / 2, hasAxe: false, swing: 0, gather: 0, hurt: 0 };
    state.inv = { wood: 0, stone: 0, berries: 0, meat: 0 };
    state.campfires = [];
    state.walls = [];
    state.traps = [];
    state.pyre = null;
    state.wolves = [];
    state.floaters = [];
    state.messages = [];
    state.kills = 0;
    state.built = 0;
    state.phase = 'title';
    state.score = 0;
    state.wolvesSpawned = 0;
    state.nightAnnounced = false;
    state.pyreLit = false;
    state.fireWarmth = 0;
    scatter();
  }

  function isNight() {
    return state.clock >= DAY_SECONDS;
  }

  function dayProgress() {
    return isNight() ? (state.clock - DAY_SECONDS) / NIGHT_SECONDS : state.clock / DAY_SECONDS;
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color: color || '#f2ead8', life: 1.2 });
  }

  function addMessage(text) {
    state.messages.push({ text, life: 4 });
    if (state.messages.length > 3) state.messages.shift();
  }

  function canAfford(cost) {
    return Object.entries(cost).every(([k, v]) => state.inv[k] >= v);
  }

  function pay(cost) {
    for (const [k, v] of Object.entries(cost)) state.inv[k] -= v;
  }

  function nearestNode(range) {
    const p = state.player;
    let best = null;
    let bestD = range;
    for (const n of state.nodes) {
      const d = dist(p.x, p.y, n.x, n.y);
      if (d < bestD) {
        best = n;
        bestD = d;
      }
    }
    return best;
  }

  /** Gather from the nearest node in reach: trees give wood, rocks stone, bushes berries. */
  function gather() {
    const p = state.player;
    if (p.gather > 0) return EVENT_NONE;
    const node = nearestNode(PLAYER.gatherRange);
    if (!node) return EVENT_NONE;
    p.gather = p.hasAxe ? PLAYER.gatherCooldownAxe : PLAYER.gatherCooldown;
    node.hits += 1;
    let got = '';
    if (node.kind === 'tree') {
      const n = p.hasAxe ? RESOURCES.tree.woodAxe : RESOURCES.tree.wood;
      state.inv.wood += n;
      got = `+${n} wood`;
    } else if (node.kind === 'rock') {
      const n = p.hasAxe ? RESOURCES.rock.stoneAxe : RESOURCES.rock.stone;
      state.inv.stone += n;
      got = `+${n} stone`;
    } else {
      state.inv.berries += RESOURCES.bush.berries;
      got = `+${RESOURCES.bush.berries} berries`;
    }
    addFloater(node.x, node.y - 18, got, '#7ed957');
    if (node.hits >= node.maxHits) {
      state.nodes.splice(state.nodes.indexOf(node), 1);
      addMessage(node.kind === 'tree' ? 'The tree is down.' : node.kind === 'rock' ? 'The rock is spent.' : 'The bush is picked clean.');
    }
    return EVENT_GATHER;
  }

  /** Eat: berries straight away, meat only by a campfire (cooked), which also heals. */
  function eat() {
    const p = state.player;
    const nearFire = state.campfires.some((f) => dist(p.x, p.y, f.x, f.y) < BUILD.campfire.lightRadius);
    if (state.inv.meat > 0 && nearFire) {
      state.inv.meat -= 1;
      p.hunger = clamp(p.hunger + 35, 0, PLAYER.maxHunger);
      p.hp = clamp(p.hp + 10, 0, PLAYER.maxHp);
      addFloater(p.x, p.y - 24, '+35 food, +10 hp', '#7ed957');
      return EVENT_GATHER;
    }
    if (state.inv.berries > 0) {
      state.inv.berries -= 1;
      p.hunger = clamp(p.hunger + 15, 0, PLAYER.maxHunger);
      addFloater(p.x, p.y - 24, '+15 food', '#7ed957');
      return EVENT_GATHER;
    }
    return EVENT_NONE;
  }

  /** Place the selected build at the mouse position, if the player can afford it. */
  function build(kind, x, y) {
    const def = BUILD[kind];
    if (!def) return EVENT_NONE;
    if (kind === 'pyre' && state.day < def.minDay) {
      addMessage('The pyre needs day 3 — survive two nights first.');
      return EVENT_NONE;
    }
    if (kind === 'pyre' && state.pyre) {
      addMessage('The pyre is already built. Press E beside it to light it.');
      return EVENT_NONE;
    }
    if (!canAfford(def.cost)) {
      addMessage(`Need ${Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(' + ')}.`);
      return EVENT_NONE;
    }
    const px = clamp(Math.round(x / 20) * 20, 30, FIELD.width - 30);
    const py = clamp(Math.round(y / 20) * 20, 30, FIELD.height - 30);
    pay(def.cost);
    if (kind === 'campfire') state.campfires.push({ x: px, y: py, flicker: random() * TAU });
    else if (kind === 'wall') state.walls.push({ x: px, y: py });
    else if (kind === 'trap') state.traps.push({ x: px, y: py, uses: def.uses });
    else state.pyre = { x: px, y: py, lit: false };
    state.built += 1;
    addFloater(px, py - 20, def.name, '#ffd23e');
    return EVENT_BUILD;
  }

  /** Craft the stone axe (faster gathering, harder swings) or a bandage. */
  function craft(kind) {
    const def = CRAFT[kind];
    if (!def) return EVENT_NONE;
    if (kind === 'axe' && state.player.hasAxe) {
      addMessage('You already carry the stone axe.');
      return EVENT_NONE;
    }
    if (!canAfford(def.cost)) {
      addMessage(`Need ${Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(' + ')}.`);
      return EVENT_NONE;
    }
    pay(def.cost);
    if (kind === 'axe') {
      state.player.hasAxe = true;
      addMessage('Stone axe crafted — gathering is faster, swings hit harder.');
    } else {
      state.player.hp = clamp(state.player.hp + def.heal, 0, PLAYER.maxHp);
      addFloater(state.player.x, state.player.y - 24, `+${def.heal} hp`, '#7ed957');
    }
    return EVENT_BUILD;
  }

  /** Wolves arrive at the night's edges and hunt the player. */
  function spawnWolves() {
    const want = wolvesForNight(state.day);
    while (state.wolvesSpawned < want) {
      const edge = Math.floor(random() * 4);
      const x = edge === 0 ? 20 : edge === 1 ? FIELD.width - 20 : random() * FIELD.width;
      const y = edge === 2 ? 20 : edge === 3 ? FIELD.height - 20 : random() * FIELD.height;
      state.wolves.push({ x, y, hp: WOLF.hp, cooldown: 0, phase: random() * TAU });
      state.wolvesSpawned += 1;
    }
  }

  /** One wolf's step: stalk the player, fear the firelight, bounce off walls. */
  function stepWolf(w, dt) {
    const p = state.player;
    const d = dist(w.x, w.y, p.x, p.y);
    const nearFire = state.campfires.some((f) => dist(w.x, w.y, f.x, f.y) < WOLF.fearRadius);
    let tx = p.x;
    let ty = p.y;
    if (nearFire && d > 90) {
      // Fear: run away from the nearest campfire, not toward the player.
      let fx = 0;
      let fy = 0;
      let best = Infinity;
      for (const f of state.campfires) {
        const fd = dist(w.x, w.y, f.x, f.y);
        if (fd < best) {
          best = fd;
          fx = f.x;
          fy = f.y;
        }
      }
      const away = Math.atan2(w.y - fy, w.x - fx);
      tx = w.x + Math.cos(away) * 120;
      ty = w.y + Math.sin(away) * 120;
    }
    const angle = Math.atan2(ty - w.y, tx - w.x);
    w.x += Math.cos(angle) * WOLF.speed * dt;
    w.y += Math.sin(angle) * WOLF.speed * dt;
    w.x = clamp(w.x, 16, FIELD.width - 16);
    w.y = clamp(w.y, 16, FIELD.height - 16);
    // Walls are solid to wolves: push out of them.
    for (const wall of state.walls) {
      const wd = dist(w.x, w.y, wall.x, wall.y);
      const min = WOLF.radius + BUILD.wall.radius;
      if (wd < min && wd > 0) {
        w.x += ((w.x - wall.x) / wd) * (min - wd);
        w.y += ((w.y - wall.y) / wd) * (min - wd);
      }
    }
    // Spike traps bite once per step-through, then wear out.
    for (const trap of state.traps) {
      if (trap.uses > 0 && dist(w.x, w.y, trap.x, trap.y) < BUILD.trap.radius + WOLF.radius) {
        trap.uses -= 1;
        w.hp -= BUILD.trap.damage;
        addFloater(trap.x, trap.y - 14, `-${BUILD.trap.damage}`, '#ff5a3c');
      }
    }
    // Melee: a wolf in reach hurts the player, once a second. A zero-length
    // step (an instant build click) never lands a hit.
    w.cooldown -= dt;
    if (dt > 0 && d < WOLF.radius + PLAYER.radius + 4 && w.cooldown <= 0) {
      w.cooldown = WOLF.attackCooldown;
      p.hp -= WOLF.damage;
      p.hurt = 0.6;
      addFloater(p.x, p.y - 24, `-${WOLF.damage}`, '#ff5a3c');
      return EVENT_HIT;
    }
    return EVENT_NONE;
  }

  /** The player's swing: an arc in front of them, harder with the axe. */
  function swing() {
    const p = state.player;
    if (p.swing > 0) return EVENT_NONE;
    p.swing = PLAYER.swingCooldown;
    let hit = EVENT_NONE;
    for (const w of state.wolves) {
      const d = dist(p.x, p.y, w.x, w.y);
      if (d > PLAYER.swingRange + WOLF.radius) continue;
      const angle = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(angle - p.facing);
      if (diff > Math.PI) diff = TAU - diff;
      if (diff > PLAYER.swingArc) continue;
      w.hp -= p.hasAxe ? PLAYER.damageAxe : PLAYER.damage;
      addFloater(w.x, w.y - 16, `-${p.hasAxe ? PLAYER.damageAxe : PLAYER.damage}`, '#ffd23e');
      hit = EVENT_HIT;
    }
    return hit;
  }

  /** Lighting the pyre on day 3 (or later) ends the game in rescue. */
  function tryLightPyre() {
    const p = state.player;
    if (!state.pyre || state.pyre.lit || state.day < BUILD.pyre.minDay) return EVENT_NONE;
    if (dist(p.x, p.y, state.pyre.x, state.pyre.y) > 60) return EVENT_NONE;
    state.pyre.lit = true;
    state.pyreLit = true;
    state.phase = 'won';
    state.score += state.day * SCORE.perNight + state.built * SCORE.perBuild + state.kills * SCORE.perWolf;
    return EVENT_WIN;
  }

  /**
   * Advance the world one fixed step. `input` carries the keys and mouse of this
   * frame ({dx, dy, gather, eat, swing, build, craft, click{x,y}, select}).
   * Returns an event bitmask; EVENT_OVER / EVENT_WIN end the run.
   */
  function step(dt, input, idle) {
    const p = state.player;
    if (state.phase === 'won' || state.phase === 'over') return EVENT_NONE;
    if (idle) {
      state.clock = Math.min(state.clock + dt, DAY_SECONDS);
      return EVENT_NONE;
    }
    let events = EVENT_NONE;

    // Movement, with the world edge and the walls as the only bounds.
    const len = Math.hypot(input.dx, input.dy);
    if (len > 0) {
      p.x = clamp(p.x + (input.dx / len) * PLAYER.speed * dt, PLAYER.radius, FIELD.width - PLAYER.radius);
      p.y = clamp(p.y + (input.dy / len) * PLAYER.speed * dt, PLAYER.radius, FIELD.height - PLAYER.radius);
      p.facing = Math.atan2(input.dy, input.dx);
    }
    if (p.gather > 0) p.gather -= dt;
    if (p.swing > 0) p.swing -= dt;
    if (p.hurt > 0) p.hurt -= dt;
    if (input.gather) events |= gather();
    if (input.eat) events |= eat();
    if (input.swing) events |= swing();
    if (input.build) events |= build(input.build, input.click.x, input.click.y);
    if (input.craft) events |= craft(input.craft);
    if (input.light) events |= tryLightPyre();
    if (events & EVENT_WIN) return events;

    // The clock: day, then night, then the next dawn — or the last night's end.
    state.clock += dt;
    const cycle = DAY_SECONDS + NIGHT_SECONDS;
    if (state.clock >= cycle) {
      state.clock = 0;
      state.day += 1;
      state.wolvesSpawned = 0;
      state.wolves = [];
      state.nightAnnounced = false;
      // Nodes regrow a little each dawn.
      if (state.nodes.length < 24 && random() < 0.7) {
        const kinds = ['tree', 'tree', 'rock', 'bush'];
        const kind = kinds[Math.floor(random() * kinds.length)];
        state.nodes.push(makeNode(kind, 60 + random() * (FIELD.width - 120), 60 + random() * (FIELD.height - 120), random));
      }
      if (state.day > LAST_NIGHT) {
        state.phase = 'over';
        return EVENT_OVER;
      }
      addMessage(`Day ${state.day} — gather and build before dark.`);
    }
    if (isNight() && !state.nightAnnounced) {
      state.nightAnnounced = true;
      addMessage('Night falls. The wolves are coming.');
      spawnWolves();
    }

    // Hunger drains; an empty stomach eats health. Firelight slowly heals.
    p.hunger -= (isNight() ? HUNGER.drainNight : HUNGER.drainDay) * dt;
    if (p.hunger <= 0) {
      p.hunger = 0;
      p.hp -= HUNGER.starveDamage * dt;
    }
    const warm = state.campfires.some((f) => dist(p.x, p.y, f.x, f.y) < BUILD.campfire.lightRadius);
    if (warm && p.hp < PLAYER.maxHp) {
      state.fireWarmth += dt;
      if (state.fireWarmth > 1) {
        state.fireWarmth = 0;
        p.hp = clamp(p.hp + 1, 0, PLAYER.maxHp);
      }
    }

    // Wolves hunt, die, and drop meat.
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const w = state.wolves[i];
      events |= stepWolf(w, dt);
      if (w.hp <= 0) {
        state.wolves.splice(i, 1);
        state.kills += 1;
        state.inv.meat += 1;
        addFloater(w.x, w.y - 16, '+1 meat', '#7ed957');
        events |= EVENT_WOLF_DOWN;
      }
    }

    // Floaters drift up and fade; messages expire.
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 24 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
    for (let i = state.messages.length - 1; i >= 0; i -= 1) {
      state.messages[i].life -= dt;
      if (state.messages[i].life <= 0) state.messages.splice(i, 1);
    }

    if (p.hp <= 0) {
      p.hp = 0;
      state.phase = 'over';
      state.score += (state.day - 1) * SCORE.perNight + state.built * SCORE.perBuild + state.kills * SCORE.perWolf;
      return events | EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    isNight,
    dayProgress,
    gather,
    eat,
    build,
    craft,
    swing,
    tryLightPyre,
  };
}
