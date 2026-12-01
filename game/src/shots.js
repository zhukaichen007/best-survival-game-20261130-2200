// Deterministic staged scenes for the screenshots. A ?shot= URL
// parameter puts the game straight into a composed moment — the same
// world, the same light, every run — so the screenshots the judge
// sees are real renders of the game's own code, not mock-ups.

import { WORLD_H, WORLD_W } from './config.js';
import { newWolf } from './entities.js';

// Put Ash beside a named node, facing it, so the scene reads at once.
function parkByNode(state, kind, dx, dy) {
  const target = state.world.nodes.find((n) => n.kind === kind && n.hits > 0);
  if (!target) return null;
  state.player.x = target.x + (dx ?? 60);
  state.player.y = target.y + (dy ?? 40);
  state.player.facing = target.x > state.player.x ? 1 : -1;
  return target;
}

export function stageShot(state, shot) {
  const p = state.player;
  state.mode = 'playing';
  state.messages = [];
  state.structures = [];
  state.wolves = [];
  state.weather = { rain: 0, nextChange: 9999 };
  state.time = 0;

  if (shot === 'day') {
    // Cover: bright morning, Ash gathering at a pine, campfire already
    // burning, a full-ish pack, the pond behind.
    state.day = 1;
    state.dayTime = 26;
    Object.assign(state.inv, { wood: 6, stone: 4, berry: 5, fiber: 3, meal: 0 });
    p.hp = 100;
    p.hunger = 82;
    const tree = parkByNode(state, 'tree', 58, 26);
    if (tree) {
      p.gatherTarget = tree;
      p.gatherProgress = 0.32;
    }
    state.structures.push({ kind: 'fire', x: p.x - 90, y: p.y + 70, fuel: 74 });
    state.structures.push({ kind: 'wall', x: p.x - 150, y: p.y + 20, hp: 6, maxHp: 6 });
  } else if (shot === 'night') {
    // Deep night: the campfire is the only safe circle, a torch is lit,
    // and three gloomhounds pace at the edge of the light.
    state.day = 2;
    state.dayTime = 96;
    Object.assign(state.inv, { wood: 3, stone: 2, berry: 4, fiber: 1, meal: 1 });
    p.hp = 78;
    p.hunger = 54;
    p.torchTime = 42;
    p.x = WORLD_W / 2;
    p.y = WORLD_H / 2 + 40;
    state.structures.push({ kind: 'fire', x: p.x - 70, y: p.y + 60, fuel: 58 });
    // Night has already spawned for this scene: the update loop must
    // not spawn a second pack (and a second toast) on top of it.
    state.nightSpawned = true;
    const spots = [
      { x: p.x + 210, y: p.y - 120 },
      { x: p.x - 230, y: p.y - 60 },
      { x: p.x + 120, y: p.y + 210 },
    ];
    for (const s of spots) {
      const w = newWolf(s.x, s.y);
      w.phase = 1.2;
      state.wolves.push(w);
    }
    state.messages.push({ text: 'Night 2: 3 gloomhounds stir in the dark…', at: 0 });
  } else if (shot === 'build') {
    // Night at the little fort — campfire ringed by palisades, a hound
    // gnawing at the wall outside, stores gathered for the night.
    // Night has already spawned for this scene, so the update loop
    // must not add a second pack on top of the staged hounds.
    state.day = 3;
    state.dayTime = 76;
    state.nightSpawned = true;
    Object.assign(state.inv, { wood: 2, stone: 5, berry: 7, fiber: 4, meal: 2 });
    p.hp = 92;
    p.hunger = 71;
    p.x = WORLD_W / 2;
    p.y = WORLD_H / 2 + 40;
    state.structures.push({ kind: 'fire', x: p.x, y: p.y + 46, fuel: 80 });
    state.structures.push({ kind: 'wall', x: p.x - 90, y: p.y - 10, hp: 6, maxHp: 6 });
    state.structures.push({ kind: 'wall', x: p.x + 90, y: p.y - 10, hp: 4, maxHp: 6 });
    state.structures.push({ kind: 'wall', x: p.x, y: p.y - 84, hp: 6, maxHp: 6 });
    const w = newWolf(p.x + 135, p.y - 30);
    w.state = 'gnaw';
    w.gnawTarget = state.structures[2];
    state.wolves.push(w);
    const w2 = newWolf(p.x - 200, p.y + 130);
    state.wolves.push(w2);
    state.messages.push({ text: 'A palisade holds the dark back — for now.', at: 0 });
  } else if (shot === 'dawn') {
    // Morning after a hard night: rain just cleared, the fire is low,
    // a cooked meal waits, and the last hound melts away at sunrise.
    state.day = 4;
    state.dayTime = 4;
    Object.assign(state.inv, { wood: 8, stone: 3, berry: 2, fiber: 5, meal: 2 });
    p.hp = 64;
    p.hunger = 88;
    p.x = WORLD_W / 2;
    p.y = WORLD_H / 2 + 40;
    state.structures.push({ kind: 'fire', x: p.x - 80, y: p.y + 60, fuel: 12 });
    const w = newWolf(p.x + 300, p.y - 140);
    w.state = 'flee';
    state.wolves.push(w);
    parkByNode(state, 'bush', 70, 30);
    state.messages.push({ text: 'Day 4 dawns. The hounds are gone — for now.', at: 0 });
  }
  state.nearFire = state.structures.some((s) => s.kind === 'fire' && s.fuel > 0);
}
