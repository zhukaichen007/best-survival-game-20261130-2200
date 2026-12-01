// The hollow itself: terrain, gatherable nodes and their regrowth.
// The world is generated once from a seed, so a screenshot scene and a
// fresh game both start from a world a test can reproduce.

import { COLORS, NODE_HITS, NODE_RESPAWN, WORLD_H, WORLD_W } from './config.js';
import { makeRng, pick, range } from './random.js';

export const NODE_KINDS = ['tree', 'rock', 'bush', 'flax'];

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const grassPatches = [];
  for (let i = 0; i < 90; i++) {
    grassPatches.push({
      x: range(rng, 0, WORLD_W),
      y: range(rng, 0, WORLD_H),
      r: range(rng, 18, 70),
      color: pick(rng, [COLORS.grassB, COLORS.grassC, '#6f8f4a']),
    });
  }
  const flowers = [];
  for (let i = 0; i < 46; i++) {
    flowers.push({
      x: range(rng, 20, WORLD_W - 20),
      y: range(rng, 20, WORLD_H - 20),
      color: pick(rng, ['#e8d44d', '#e88bb0', '#f2f2f2', '#d98ae0']),
    });
  }
  // A still pond in the north-west, with reeds on its bank.
  const pond = { x: 300, y: 260, rx: 190, ry: 120 };
  const reeds = [];
  for (let i = 0; i < 22; i++) {
    const a = rng() * Math.PI * 2;
    reeds.push({
      x: pond.x + Math.cos(a) * (pond.rx + range(rng, 4, 26)),
      y: pond.y + Math.sin(a) * (pond.ry + range(rng, 4, 22)),
      h: range(rng, 14, 26),
    });
  }

  const nodes = [];
  const kinds = [...NODE_KINDS];
  const counts = { tree: 26, rock: 14, bush: 16, flax: 14 };
  for (const kind of kinds) {
    for (let i = 0; i < counts[kind]; i++) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 30; tries++) {
        x = range(rng, 60, WORLD_W - 60);
        y = range(rng, 60, WORLD_H - 60);
        const inPond = ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < 1.25;
        const nearSpawn = Math.hypot(x - WORLD_W / 2, y - WORLD_H / 2) < 120;
        const nearOther = nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 70);
        if (!inPond && !nearSpawn && !nearOther) break;
      }
      nodes.push({
        kind,
        x,
        y,
        hits: NODE_HITS,
        maxHits: NODE_HITS,
        respawn: 0,
        sway: rng() * Math.PI * 2,
        size: range(rng, 0.9, 1.15),
      });
    }
  }
  // A fallen log and a standing stone mark the spawn clearing.
  const landmarks = [
    { kind: 'log', x: WORLD_W / 2 - 90, y: WORLD_H / 2 + 60, angle: 0.5 },
    { kind: 'standingStone', x: WORLD_W / 2 + 110, y: WORLD_H / 2 - 70 },
  ];
  return { seed, grassPatches, flowers, pond, reeds, nodes, landmarks };
}

export function nodeLabel(kind) {
  return { tree: 'Pine', rock: 'Stone', bush: 'Emberberry bush', flax: 'Moonflax' }[kind];
}

export function nodeResource(kind) {
  return { tree: 'wood', rock: 'stone', bush: 'berry', flax: 'fiber' }[kind];
}

export function updateNodes(world, dt) {
  for (const n of world.nodes) {
    if (n.hits <= 0) {
      n.respawn -= dt;
      if (n.respawn <= 0) {
        n.hits = n.maxHits;
        n.respawn = 0;
      }
    }
  }
}

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of world.nodes) {
    if (n.hits <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function nodeAt(world, x, y, maxDist) {
  return nearestNode(world, x, y, maxDist);
}

export function spendNodeHit(node) {
  node.hits -= 1;
  if (node.hits <= 0) node.respawn = NODE_RESPAWN;
}

export function isInPond(world, x, y) {
  const p = world.pond;
  return ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 < 1;
}
