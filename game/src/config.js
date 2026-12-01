// EMBERFALL — every tuning number and colour in one place.
// The playfield is a fixed 960x540 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 960, height: 540 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full day is 90 s of daylight, then 60 s of night; the third night is the last. */
export const DAY_SECONDS = 90;
export const NIGHT_SECONDS = 60;
export const LAST_NIGHT = 3;
/** The last seconds of daylight, when the dusk warning shows. */
export const DUSK_SECONDS = 10;

export const PLAYER = {
  radius: 13,
  speed: 155,
  maxHp: 100,
  maxHunger: 100,
  gatherRange: 52,
  gatherCooldown: 0.4,
  gatherCooldownAxe: 0.25,
  swingRange: 62,
  swingArc: 1.1,
  swingCooldown: 0.5,
  damage: 15,
  damageAxe: 25,
};

/** Hunger drains slowly by day, faster at night; at 0 it eats health instead. */
export const HUNGER = { drainDay: 0.42, drainNight: 0.6, starveDamage: 2 };

export const RESOURCES = {
  tree: { hits: 3, wood: 2, woodAxe: 3 },
  rock: { hits: 3, stone: 2, stoneAxe: 3 },
  bush: { hits: 2, berries: 2 },
};

/** Build costs and what each build does. Keys 1-4 select, a mouse click places. */
export const BUILD = {
  campfire: { key: '1', cost: { wood: 5 }, lightRadius: 150, name: 'Campfire' },
  wall: { key: '2', cost: { wood: 3 }, radius: 15, name: 'Wall' },
  trap: { key: '3', cost: { wood: 2, stone: 2 }, radius: 20, damage: 20, uses: 3, name: 'Spike trap' },
  pyre: { key: '4', cost: { wood: 15, stone: 10 }, radius: 26, minDay: 3, name: 'Signal pyre' },
};

/** Crafting: 5 for the stone axe, 6 for a bandage. */
export const CRAFT = {
  axe: { key: '5', cost: { wood: 3, stone: 2 }, name: 'Stone axe' },
  bandage: { key: '6', cost: { berries: 3 }, heal: 30, name: 'Bandage' },
};

export const WOLF = {
  radius: 12,
  speed: 72,
  hp: 30,
  damage: 8,
  attackCooldown: 1.0,
  /** How close a wolf must be to the fire before fear turns it away. */
  fearRadius: 150,
};

/** Wolves per night: night 1 brings two, then one more each night. */
export function wolvesForNight(night) {
  return night + 1;
}

export const SCORE = { perNight: 100, perBuild: 10, perWolf: 15 };

export const PALETTE = {
  grass: '#3d6b35',
  grassDark: '#33592d',
  grassLight: '#477a3d',
  dirt: '#6b543a',
  dirtLight: '#7d6547',
  tree: '#1e4d24',
  treeLight: '#2f6b32',
  trunk: '#5a3d26',
  rock: '#8a8f96',
  rockDark: '#6e737a',
  berry: '#7a2e4d',
  berryFruit: '#d64570',
  player: '#e8b64c',
  playerDark: '#8a6a2f',
  wolf: '#5a5f6b',
  wolfDark: '#3c4048',
  wolfEye: '#ff5a3c',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  night: '#0a0e24',
  panel: '#1d2418',
  panelEdge: '#4a5a3a',
  text: '#f2ead8',
  muted: '#b8ac8e',
  danger: '#ff5a3c',
  good: '#7ed957',
  water: '#2e5f7a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
