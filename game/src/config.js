// Emberfall Hollow — tuning constants. One place holds every number the
// game balances on, so a balance change never means hunting through files.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const WORLD_W = 1900;
export const WORLD_H = 1300;

export const DAY_LENGTH = 120; // seconds per full day/night cycle
export const DAY_END = 72; // dayTime < 72 is daylight, after that is night
export const DAYS_TO_WIN = 5;

export const PLAYER_SPEED = 215; // px per second
export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 86;
export const GATHER_TIME = 0.55; // seconds of channel per gather hit
export const ATTACK_RANGE = 78;
export const ATTACK_COOLDOWN = 0.45;

export const FIRE_LIGHT_RADIUS = 175;
export const TORCH_LIGHT_RADIUS = 150;
export const PLAYER_LIGHT_RADIUS = 70;
export const WOLF_FIRE_KEEPOUT = 150; // wolves will not step inside a fire's light
export const WOLF_TORCH_KEEPOUT = 105;

export const FIRE_FUEL_START = 90; // seconds a fresh campfire burns
export const FIRE_FUEL_PER_WOOD = 30;
export const TORCH_BURN_TIME = 60; // seconds one crafted torch stays lit
export const WALL_HP = 6;

export const HUNGER_DRAIN_DAY = 0.32; // hunger points per second
export const HUNGER_DRAIN_NIGHT = 0.62;
export const HUNGER_DRAIN_NEAR_FIRE_NIGHT = 0.3;
export const HP_DRAIN_STARVING = 2.2; // hp per second while hunger is 0
export const HP_REGEN_FED = 1.1; // hp per second while hunger is above 60
export const WOLF_BITE_DAMAGE = 12;
export const WOLF_BITE_COOLDOWN = 1.1;
export const WOLF_HP = 3;
export const WOLF_SPEED = 168;
export const WOLF_NIGHT_COUNT = (day) => Math.min(1 + day, 5);

export const BERRY_FOOD = 14; // hunger restored by eating raw berries
export const MEAL_FOOD = 46; // hunger restored by a cooked emberberry meal

export const RECIPES = {
  fire: { key: '1', name: 'Campfire', wood: 4, stone: 2, fiber: 0, berry: 0, meal: 0 },
  torch: { key: '2', name: 'Torch', wood: 2, stone: 0, fiber: 1, berry: 0, meal: 0 },
  wall: { key: '3', name: 'Palisade', wood: 3, stone: 0, fiber: 0, berry: 0, meal: 0 },
  meal: { key: '4', name: 'Cook meal', wood: 0, stone: 0, fiber: 0, berry: 2, meal: 0 },
};

export const NODE_YIELD = { tree: 2, rock: 2, bush: 2, flax: 2 };
export const NODE_HITS = 3;
export const NODE_RESPAWN = 45; // seconds before a spent node grows back

export const COLORS = {
  grassA: '#5d8a48',
  grassB: '#527d3f',
  grassC: '#6b9a52',
  dirt: '#8a6b46',
  pine: '#2e5d33',
  pineDark: '#24492a',
  trunk: '#6b4a2b',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c94f6d',
  flax: '#c9b458',
  water: '#3f7d8c',
  waterDark: '#2f6470',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e2482e',
  night: '#0a1030',
};
