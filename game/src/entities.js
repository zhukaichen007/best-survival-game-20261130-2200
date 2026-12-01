// The living things: Ash the wanderer, and the gloomhounds that hunt
// after dark. Movement, hunger, fire-keeping and the hounds' fear of
// light all live here.

import {
  ATTACK_COOLDOWN,
  ATTACK_RANGE,
  BERRY_FOOD,
  DAY_END,
  FIRE_FUEL_PER_WOOD,
  FIRE_FUEL_START,
  FIRE_LIGHT_RADIUS,
  GATHER_RANGE,
  GATHER_TIME,
  HP_DRAIN_STARVING,
  HP_REGEN_FED,
  HUNGER_DRAIN_DAY,
  HUNGER_DRAIN_NEAR_FIRE_NIGHT,
  HUNGER_DRAIN_NIGHT,
  MEAL_FOOD,
  NODE_YIELD,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  TORCH_BURN_TIME,
  WALL_HP,
  WOLF_BITE_COOLDOWN,
  WOLF_BITE_DAMAGE,
  WOLF_FIRE_KEEPOUT,
  WOLF_HP,
  WOLF_NIGHT_COUNT,
  WOLF_SPEED,
  WOLF_TORCH_KEEPOUT,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { clamp, dist } from './random.js';
import { nodeResource, spendNodeHit } from './world.js';
import { sfx } from './audio.js';

function isNightTime(dayTime) {
  return dayTime >= DAY_END;
}

export function newPlayer(x, y) {
  return {
    x,
    y,
    hp: 100,
    hunger: 100,
    facing: 1,
    moving: false,
    swing: 0,
    swingCooldown: 0,
    torchTime: 0,
    gatherTarget: null,
    gatherProgress: 0,
    hurtFlash: 0,
    stepPhase: 0,
  };
}

export function newWolf(x, y) {
  return {
    x,
    y,
    hp: WOLF_HP,
    state: 'hunt', // hunt | flee | gnaw
    biteCooldown: 0,
    gnawTarget: null,
    flash: 0,
    phase: Math.random() * Math.PI * 2,
    growled: false,
  };
}

export function nearestFire(structures, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of structures) {
    if (s.kind !== 'fire' || s.fuel <= 0) continue;
    const d = dist(s.x, s.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function nearestWall(structures, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of structures) {
    if (s.kind !== 'wall') continue;
    const d = dist(s.x, s.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function collidesWithStructures(structures, x, y, radius) {
  for (const s of structures) {
    if (s.kind === 'wall' && dist(s.x, s.y, x, y) < radius + 20) return true;
    if (s.kind === 'fire' && dist(s.x, s.y, x, y) < radius + 16) return true;
  }
  return false;
}

function collidesWithNodes(world, x, y, radius) {
  for (const n of world.nodes) {
    if (n.hits <= 0) continue;
    const r = n.kind === 'tree' ? 12 : n.kind === 'rock' ? 16 : 10;
    if (dist(n.x, n.y, x, y) < radius + r - 4) return true;
  }
  return false;
}

function moveWithCollision(state, dx, dy) {
  const p = state.player;
  const tryX = p.x + dx;
  if (!collidesWithStructures(state.structures, tryX, p.y, PLAYER_RADIUS) &&
      !collidesWithNodes(state.world, tryX, p.y, PLAYER_RADIUS)) {
    p.x = clamp(tryX, 30, WORLD_W - 30);
  }
  const tryY = p.y + dy;
  if (!collidesWithStructures(state.structures, p.x, tryY, PLAYER_RADIUS) &&
      !collidesWithNodes(state.world, p.x, tryY, PLAYER_RADIUS)) {
    p.y = clamp(tryY, 30, WORLD_H - 30);
  }
}

export function updatePlayer(state, dt, move) {
  const p = state.player;
  const isNight = isNightTime(state.dayTime);
  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  p.swing = Math.max(0, p.swing - dt * 3);

  // Movement.
  p.moving = move.x !== 0 || move.y !== 0;
  if (p.moving) {
    if (move.x !== 0) p.facing = move.x > 0 ? 1 : -1;
    moveWithCollision(state, move.x * PLAYER_SPEED * dt, move.y * PLAYER_SPEED * dt);
    p.stepPhase += dt * 11;
    p.gatherTarget = null;
    p.gatherProgress = 0;
  }

  // Gathering channel: stand still by a node and hold E, or click it.
  if (p.gatherTarget) {
    const n = p.gatherTarget;
    if (n.hits <= 0 || dist(p.x, p.y, n.x, n.y) > GATHER_RANGE + 20) {
      p.gatherTarget = null;
      p.gatherProgress = 0;
    } else {
      p.gatherProgress += dt;
      if (p.gatherProgress >= GATHER_TIME) {
        const res = nodeResource(n.kind);
        state.inv[res] += NODE_YIELD[n.kind];
        state.stats.gathered += NODE_YIELD[n.kind];
        spendNodeHit(n);
        state.particles.push(...burst(n.x, n.y - 10, res));
        sfx.chop();
        state.messages.push(`+${NODE_YIELD[n.kind]} ${res}`);
        p.gatherProgress = 0;
        if (n.hits <= 0) p.gatherTarget = null;
      }
    }
  }

  // Hunger: night is cold, a campfire warms you.
  const nearFire = nearestFire(state.structures, p.x, p.y, FIRE_LIGHT_RADIUS + 30);
  let drain = isNight ? HUNGER_DRAIN_NIGHT : HUNGER_DRAIN_DAY;
  if (isNight && nearFire) drain = HUNGER_DRAIN_NEAR_FIRE_NIGHT;
  if (state.weather.rain > 0.4) drain *= 1.15;
  p.hunger = clamp(p.hunger - drain * dt, 0, 100);
  if (p.hunger <= 0) p.hp -= HP_DRAIN_STARVING * dt;
  else if (p.hunger > 60 && p.hp < 100) p.hp = Math.min(100, p.hp + HP_REGEN_FED * dt);
  if (p.torchTime > 0) p.torchTime = Math.max(0, p.torchTime - dt);

  // Campfires burn down; rain hurries them.
  for (const s of state.structures) {
    if (s.kind === 'fire' && s.fuel > 0) {
      s.fuel -= dt * (state.weather.rain > 0.4 ? 1.5 : 1);
      if (s.fuel <= 0) {
        s.fuel = 0;
        state.messages.push('Your campfire has gone out.');
      }
    }
  }
}

export function burst(x, y, kind) {
  const colors = { wood: '#a9743f', stone: '#b9b9c0', berry: '#e06a8a', fiber: '#e3cd6a', leaf: '#7fae5c' };
  const out = [];
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 70;
    out.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      life: 0.5 + Math.random() * 0.3,
      maxLife: 0.8,
      color: colors[kind] || '#ffffff',
      size: 2 + Math.random() * 3,
    });
  }
  return out;
}

export function eatBerry(state) {
  const p = state.player;
  if (state.inv.berry <= 0) return 'No emberberries to eat.';
  if (p.hunger >= 100) return 'Already full.';
  state.inv.berry -= 1;
  p.hunger = clamp(p.hunger + BERRY_FOOD, 0, 100);
  sfx.eat();
  return null;
}

export function eatMeal(state) {
  const p = state.player;
  if (state.inv.meal <= 0) return 'No cooked meals to eat.';
  if (p.hunger >= 100) return 'Already full.';
  state.inv.meal -= 1;
  p.hunger = clamp(p.hunger + MEAL_FOOD, 0, 100);
  sfx.eat();
  return null;
}

export function feedFire(state) {
  const p = state.player;
  const fire = nearestFire(state.structures, p.x, p.y, 110);
  if (!fire) return 'No campfire close by to feed.';
  if (state.inv.wood <= 0) return 'No wood to feed the fire.';
  state.inv.wood -= 1;
  fire.fuel += FIRE_FUEL_PER_WOOD;
  state.messages.push('The fire burns brighter. (+30s)');
  sfx.fire();
  return null;
}

export function buildStructure(state, id) {
  const p = state.player;
  if (id === 'fire') {
    state.structures.push({ kind: 'fire', x: p.x + 52 * p.facing, y: p.y + 30, fuel: FIRE_FUEL_START });
    state.messages.push('Campfire built — its light keeps the hounds away.');
    sfx.fire();
  } else if (id === 'wall') {
    state.structures.push({ kind: 'wall', x: p.x + 46 * p.facing, y: p.y, hp: WALL_HP, maxHp: WALL_HP });
    state.messages.push('Palisade raised.');
    sfx.craft();
  } else if (id === 'torch') {
    p.torchTime += TORCH_BURN_TIME;
    state.messages.push('Torch lit — 60s of light to carry.');
    sfx.fire();
  } else if (id === 'meal') {
    state.inv.meal += 1;
    state.messages.push('Cooked an emberberry meal. (+46 hunger)');
    sfx.craft();
  }
  state.stats.built += 1;
}

export function swingAttack(state) {
  const p = state.player;
  if (p.swingCooldown > 0) return;
  p.swingCooldown = ATTACK_COOLDOWN;
  p.swing = 1;
  sfx.swing();
  for (const w of state.wolves) {
    if (dist(p.x, p.y, w.x, w.y) < ATTACK_RANGE + 14) {
      w.hp -= 1;
      w.flash = 0.25;
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(a) * 34;
      w.y += Math.sin(a) * 34;
      sfx.wolfHit();
      state.particles.push(...burst(w.x, w.y, 'leaf'));
      if (w.hp <= 0) {
        w.state = 'flee';
        state.messages.push('The gloomhound yelps and flees!');
      }
    }
  }
}

export function spawnNightWolves(state) {
  const count = WOLF_NIGHT_COUNT(state.day);
  const p = state.player;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.8;
    const r = 520 + Math.random() * 120;
    const x = clamp(p.x + Math.cos(a) * r, 40, WORLD_W - 40);
    const y = clamp(p.y + Math.sin(a) * r, 40, WORLD_H - 40);
    state.wolves.push(newWolf(x, y));
  }
  if (count > 0) {
    state.messages.push(`Night ${state.day}: ${count} gloomhound${count > 1 ? 's' : ''} stir in the dark…`);
    sfx.growl();
  }
}

export function updateWolves(state, dt) {
  const p = state.player;
  const isNight = isNightTime(state.dayTime);
  for (const w of state.wolves) {
    w.flash = Math.max(0, w.flash - dt);
    w.biteCooldown = Math.max(0, w.biteCooldown - dt);
    w.phase += dt * 6;
    if (w.state === 'flee') {
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(a) * WOLF_SPEED * 1.25 * dt;
      w.y += Math.sin(a) * WOLF_SPEED * 1.25 * dt;
      if (dist(p.x, p.y, w.x, w.y) > 700) w.gone = true;
      continue;
    }
    if (!isNight) {
      // Dawn breaks the hunt: hounds melt back into the dark.
      w.state = 'flee';
      continue;
    }
    const dPlayer = dist(p.x, p.y, w.x, w.y);
    const fire = nearestFire(state.structures, w.x, w.y, WOLF_FIRE_KEEPOUT);
    const wall = nearestWall(state.structures, w.x, w.y, 46);
    if (wall && dPlayer < 320) {
      // A palisade in the way: gnaw at it instead of circling.
      w.state = 'gnaw';
      w.gnawTarget = wall;
      if (w.biteCooldown <= 0) {
        w.biteCooldown = WOLF_BITE_COOLDOWN;
        wall.hp -= 1;
        sfx.wolfHit();
        state.particles.push(...burst(wall.x, wall.y - 14, 'wood'));
        if (wall.hp <= 0) {
          state.structures.splice(state.structures.indexOf(wall), 1);
          state.messages.push('A palisade was torn down!');
          w.state = 'hunt';
          w.gnawTarget = null;
        }
      }
      continue;
    }
    w.state = 'hunt';
    w.gnawTarget = null;
    // Fear of light: fire and a lit torch push hounds back.
    const torchLit = p.torchTime > 0;
    const tooCloseToFire = fire !== null;
    const tooCloseToTorch = torchLit && dPlayer < WOLF_TORCH_KEEPOUT;
    if (tooCloseToFire || tooCloseToTorch) {
      const away = tooCloseToFire
        ? Math.atan2(w.y - fire.y, w.x - fire.x)
        : Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(away) * WOLF_SPEED * 0.9 * dt;
      w.y += Math.sin(away) * WOLF_SPEED * 0.9 * dt;
      if (!w.growled) { w.growled = true; sfx.growl(); }
      continue;
    }
    w.growled = false;
    if (dPlayer > 26) {
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      w.x += Math.cos(a) * WOLF_SPEED * dt;
      w.y += Math.sin(a) * WOLF_SPEED * dt;
    } else if (w.biteCooldown <= 0) {
      w.biteCooldown = WOLF_BITE_COOLDOWN;
      p.hp -= WOLF_BITE_DAMAGE;
      p.hurtFlash = 0.5;
      sfx.hurt();
      state.messages.push(`A gloomhound bites you! (-${WOLF_BITE_DAMAGE} health)`);
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      p.x = clamp(p.x + Math.cos(a) * 18, 30, WORLD_W - 30);
      p.y = clamp(p.y + Math.sin(a) * 18, 30, WORLD_H - 30);
    }
  }
  state.wolves = state.wolves.filter((w) => !w.gone);
}

export function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}
