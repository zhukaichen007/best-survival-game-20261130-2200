// Emberfall Hollow — the game loop. Owns the state machine (title,
// playing, paused, over, won), the day-night clock, the weather, and
// every input action: moving, gathering, crafting, eating, fighting.

import {
  DAY_LENGTH,
  DAYS_TO_WIN,
  GATHER_RANGE,
  RECIPES,
  VIEW_H,
  VIEW_W,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { clamp } from './random.js';
import { generateWorld, nearestNode, updateNodes } from './world.js';
import { newInventory, canAfford, payCost } from './crafting.js';
import {
  buildStructure,
  eatBerry,
  eatMeal,
  feedFire,
  nearestFire,
  newPlayer,
  spawnNightWolves,
  swingAttack,
  updateParticles,
  updatePlayer,
  updateWolves,
} from './entities.js';
import { bindInput, consumeClick, moveVector } from './input.js';
import { sfx, toggleMute, unlockAudio } from './audio.js';
import {
  drawGameOver,
  drawPaused,
  drawScene,
  drawTitle,
  drawWin,
  isNight,
} from './render.js';
import { stageShot } from './shots.js';

export const canvas = document.getElementById('game');
export const ctx = canvas.getContext('2d');

export function newGameState(seed) {
  const world = generateWorld(seed);
  return {
    mode: 'title', // title | playing | paused | over | won
    seed,
    world,
    player: newPlayer(WORLD_W / 2, WORLD_H / 2 + 40),
    inv: newInventory(),
    structures: [],
    wolves: [],
    particles: [],
    messages: [],
    stats: { gathered: 0, built: 0 },
    day: 1,
    dayTime: 8, // morning of day one
    weather: { rain: 0, nextChange: 20 },
    nightSpawned: false,
    time: 0,
    nearFire: false,
    craftButtons: [],
    hint: '',
  };
}

let state = newGameState(20261130);
let lastTs = 0;
let cam = { x: 0, y: 0 };

export function getState() {
  return state;
}

function pushMessage(text) {
  state.messages.push({ text, at: state.time });
  if (state.messages.length > 8) state.messages.shift();
}

// Expose a small test/debug handle: the play-test drives the game
// through this, and screenshots stage scenes through it.
window.__emberfall = {
  get state() { return state; },
  start() { startGame(); },
  setDayTime(t) { state.dayTime = t; },
  setDay(d) { state.day = d; },
  give(inv) { Object.assign(state.inv, inv); },
  spawnWolves() { spawnNightWolves(state); },
};

function startGame() {
  state = newGameState(state.seed);
  state.mode = 'playing';
  pushMessage('Day 1 — gather wood, stone, berries and flax before dark.');
  pushMessage('Press 1 to build a campfire when you have 4 wood + 2 stone.');
}

function restart() {
  startGame();
}

function tryCraft(id) {
  const recipe = RECIPES[id];
  if (!recipe) return;
  if (id === 'meal' && !state.nearFire) {
    pushMessage('Cooking needs a campfire nearby.');
    sfx.denied();
    return;
  }
  if (!canAfford(state.inv, recipe)) {
    pushMessage(`Not enough for ${recipe.name} — needs ${recipe.wood ? recipe.wood + ' wood ' : ''}${recipe.stone ? recipe.stone + ' stone ' : ''}${recipe.berry ? recipe.berry + ' berries ' : ''}${recipe.fiber ? recipe.fiber + ' flax' : ''}`);
    sfx.denied();
    return;
  }
  payCost(state.inv, recipe);
  buildStructure(state, id);
}

function interactAt(worldX, worldY) {
  const p = state.player;
  // A wolf close to the click gets swung at.
  for (const w of state.wolves) {
    if (Math.hypot(w.x - worldX, w.y - worldY) < 40 && Math.hypot(w.x - p.x, w.y - p.y) < 110) {
      swingAttack(state);
      return;
    }
  }
  const node = nearestNode(state.world, worldX, worldY, 60);
  if (node && Math.hypot(node.x - p.x, node.y - p.y) < GATHER_RANGE + 30) {
    p.gatherTarget = node;
    p.gatherProgress = 0;
    return;
  }
  const fire = nearestFire(state.structures, worldX, worldY, 60);
  if (fire && Math.hypot(fire.x - p.x, fire.y - p.y) < 110) {
    const msg = feedFire(state);
    if (msg) pushMessage(msg);
  }
}

function onKeyDown(code, key) {
  unlockAudio();
  if (code === 'Enter' && state.mode === 'title') {
    startGame();
    return;
  }
  if ((code === 'KeyR') && (state.mode === 'over' || state.mode === 'won')) {
    restart();
    return;
  }
  if (state.mode !== 'playing') return;
  if (code === 'KeyP') {
    state.mode = 'paused';
    return;
  }
  if (code === 'KeyM') {
    const muted = toggleMute();
    pushMessage(muted ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (code === 'KeyE') {
    const p = state.player;
    if (p.gatherTarget) {
      p.gatherTarget = null;
      p.gatherProgress = 0;
      return;
    }
    const node = nearestNode(state.world, p.x, p.y, GATHER_RANGE);
    if (node) {
      p.gatherTarget = node;
      p.gatherProgress = 0;
      return;
    }
    const msg = feedFire(state);
    if (msg) pushMessage(msg);
    return;
  }
  if (code === 'Space') {
    swingAttack(state);
    return;
  }
  if (code === 'KeyF') {
    const msg = eatBerry(state);
    if (msg) pushMessage(msg);
    return;
  }
  if (code === 'KeyG') {
    const msg = eatMeal(state);
    if (msg) pushMessage(msg);
    return;
  }
  if (code === 'Digit1') tryCraft('fire');
  if (code === 'Digit2') tryCraft('torch');
  if (code === 'Digit3') tryCraft('wall');
  if (code === 'Digit4') tryCraft('meal');
}

function onMouseClick(sx, sy) {
  unlockAudio();
  if (state.mode === 'title') {
    startGame();
    return;
  }
  if (state.mode === 'over' || state.mode === 'won') {
    restart();
    return;
  }
  if (state.mode !== 'playing') return;
  // Craft buttons first.
  for (const b of state.craftButtons) {
    if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
      tryCraft(b.id);
      return;
    }
  }
  interactAt(sx + cam.x, sy + cam.y);
}

function update(dt) {
  state.time += dt;
  if (state.mode !== 'playing') return;

  // The day-night clock.
  const wasNight = isNight(state.dayTime);
  state.dayTime += dt;
  if (state.dayTime >= DAY_LENGTH) {
    state.dayTime -= DAY_LENGTH;
    state.day += 1;
    state.nightSpawned = false;
    if (state.day > DAYS_TO_WIN) {
      state.mode = 'won';
      sfx.win();
      return;
    }
    pushMessage(`Day ${state.day} dawns. The hounds are gone — for now.`);
    sfx.dawn();
  }
  const nowNight = isNight(state.dayTime);
  if (!wasNight && nowNight) {
    pushMessage('Night falls. The gloomhounds are coming…');
    sfx.dusk();
  }
  if (nowNight && !state.nightSpawned) {
    state.nightSpawned = true;
    spawnNightWolves(state);
  }
  if (wasNight && !nowNight) {
    state.wolves = [];
  }

  // Weather: rain comes and goes in slow spells.
  state.weather.nextChange -= dt;
  if (state.weather.nextChange <= 0) {
    state.weather.nextChange = 18 + Math.random() * 22;
    if (state.weather.rain > 0) {
      state.weather.rain = 0;
      pushMessage('The rain clears.');
    } else if (Math.random() < 0.35) {
      state.weather.rain = 0.7 + Math.random() * 0.3;
      pushMessage('Rain — fires burn faster, hunger bites harder.');
    }
  }
  state.weather.rain = clamp(state.weather.rain, 0, 1);

  updatePlayer(state, dt, moveVector());
  updateWolves(state, dt);
  updateNodes(state.world, dt);
  updateParticles(state, dt);
  state.nearFire = nearestFire(state.structures, state.player.x, state.player.y, 170) !== null;

  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.mode = 'over';
    sfx.lose();
  }
}

function render() {
  const p = state.player;
  cam.x = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  cam.y = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.mode === 'title') {
    drawScene(ctx, state, cam, state.time);
    drawTitle(ctx, state, state.time);
    return;
  }
  drawScene(ctx, state, cam, state.time);
  if (state.mode === 'paused') drawPaused(ctx);
  if (state.mode === 'over') drawGameOver(ctx, state);
  if (state.mode === 'won') drawWin(ctx, state);
}

function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (state.mode === 'paused' && consumeClick()) {
    // Clicking while paused resumes.
    state.mode = 'playing';
  }
  update(dt);
  render();
  requestAnimationFrame(frame);
}

function init() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 20261130);
  state = newGameState(seed);
  bindInput(canvas, { onKeyDown, onMouseClick });
  if (shot) {
    stageShot(state, shot);
  }
  // Keep the HUD buttons fresh even before the first frame.
  state.nearFire = false;
  requestAnimationFrame(frame);
}

init();
