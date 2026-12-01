// Everything the eye sees: the hollow, its creatures, the day-night
// light, the weather, and the HUD — all drawn on one canvas, in the
// same hand-drawn art as the world itself.

import {
  COLORS,
  DAY_END,
  DAY_LENGTH,
  DAYS_TO_WIN,
  FIRE_LIGHT_RADIUS,
  PLAYER_LIGHT_RADIUS,
  RECIPES,
  TORCH_LIGHT_RADIUS,
  VIEW_H,
  VIEW_W,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { clamp, lerp } from './random.js';
import { RESOURCE_NAMES, RESOURCE_ORDER, recipeCostText } from './crafting.js';
import { nodeLabel } from './world.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;
const lightCtx = lightCanvas.getContext('2d');

export function dayFraction(dayTime) {
  return dayTime / DAY_LENGTH;
}

// 0 at noon, 1 at the middle of the night.
export function darknessAt(dayTime) {
  if (dayTime < DAY_END) {
    // Daylight fades toward dusk in the last quarter of the day.
    const t = dayTime / DAY_END;
    return t < 0.75 ? 0 : (t - 0.75) / 0.25 * 0.45;
  }
  const t = (dayTime - DAY_END) / (DAY_LENGTH - DAY_END);
  // Night deepens, then softens toward dawn.
  return t < 0.5 ? lerp(0.45, 0.82, t / 0.5) : lerp(0.82, 0.35, (t - 0.5) / 0.5);
}

export function isNight(dayTime) {
  return dayTime >= DAY_END;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, state, cam, time) {
  const { world } = state;
  // Grass base with hand-painted patches.
  ctx.fillStyle = COLORS.grassA;
  ctx.fillRect(cam.x - 20, cam.y - 20, VIEW_W + 40, VIEW_H + 40);
  for (const g of world.grassPatches) {
    if (g.x < cam.x - g.r || g.x > cam.x + VIEW_W + g.r || g.y < cam.y - g.r || g.y > cam.y + VIEW_H + g.r) continue;
    ctx.fillStyle = g.color;
    ctx.beginPath();
    ctx.ellipse(g.x - cam.x, g.y - cam.y, g.r, g.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pond.
  const pond = world.pond;
  ctx.fillStyle = COLORS.waterDark;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx + 6, pond.ry + 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.water;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx * 0.7, pond.ry * 0.6, 0, 0.3 + Math.sin(time * 0.7) * 0.1, 2.4);
  ctx.stroke();
  for (const r of world.reeds) {
    ctx.strokeStyle = '#3f7d4a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.x - cam.x, r.y - cam.y);
    ctx.lineTo(r.x - cam.x + Math.sin(time + r.x) * 2, r.y - cam.y - r.h);
    ctx.stroke();
  }
  // Flowers.
  for (const f of world.flowers) {
    if (f.x < cam.x || f.x > cam.x + VIEW_W || f.y < cam.y || f.y > cam.y + VIEW_H) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x - cam.x, f.y - cam.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Landmarks: a fallen log and a standing stone by the spawn clearing.
  for (const lm of world.landmarks) {
    const sx = lm.x - cam.x;
    const sy = lm.y - cam.y;
    if (lm.kind === 'log') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(lm.angle);
      ctx.fillStyle = '#7a5233';
      roundRect(ctx, -34, -9, 68, 18, 8);
      ctx.fill();
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath();
      ctx.arc(34, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = '#7d7d84';
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy + 18);
      ctx.lineTo(sx - 8, sy - 26);
      ctx.lineTo(sx + 8, sy - 30);
      ctx.lineTo(sx + 13, sy + 18);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawNode(ctx, n, cam, time) {
  const sx = n.x - cam.x;
  const sy = n.y - cam.y;
  const sway = Math.sin(time * 1.3 + n.sway) * 2;
  const s = n.size;
  if (n.hits <= 0) {
    // A spent node: a stump, a rubble patch, a picked bush.
    ctx.fillStyle = n.kind === 'tree' ? '#6b4a2b' : '#8d8d94';
    ctx.beginPath();
    ctx.arc(sx, sy, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const health = n.hits / n.maxHits;
  if (n.kind === 'tree') {
    ctx.fillStyle = COLORS.trunk;
    ctx.fillRect(sx - 5 * s, sy - 6, 10 * s, 22);
    ctx.fillStyle = COLORS.pine;
    ctx.beginPath();
    ctx.moveTo(sx - 26 * s + sway, sy - 2);
    ctx.lineTo(sx + sway, sy - 62 * s);
    ctx.lineTo(sx + 26 * s + sway, sy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.pineDark;
    ctx.beginPath();
    ctx.moveTo(sx - 18 * s + sway, sy - 26);
    ctx.lineTo(sx + sway, sy - 52 * s);
    ctx.lineTo(sx + 18 * s + sway, sy - 26);
    ctx.closePath();
    ctx.fill();
  } else if (n.kind === 'rock') {
    ctx.fillStyle = COLORS.rockDark;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 4, 22 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.rock;
    ctx.beginPath();
    ctx.ellipse(sx - 3, sy, 18 * s, 13 * s, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx - 8, sy - 5, 7 * s, 4 * s, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (n.kind === 'bush') {
    ctx.fillStyle = '#3c6b34';
    ctx.beginPath();
    ctx.arc(sx - 10 * s, sy, 12 * s, 0, Math.PI * 2);
    ctx.arc(sx + 10 * s, sy, 12 * s, 0, Math.PI * 2);
    ctx.arc(sx, sy - 8 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.berry;
    const berries = Math.max(1, Math.round(5 * health));
    for (let i = 0; i < berries; i++) {
      const a = (i / berries) * Math.PI * 2 + n.sway;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 11 * s, sy - 4 + Math.sin(a) * 7 * s, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Moonflax: pale stalks with glowing tips.
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = '#7d9b52';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + i * 6 * s, sy + 8);
      ctx.quadraticCurveTo(sx + i * 6 * s + sway, sy - 8, sx + i * 7 * s + sway, sy - 20 * s);
      ctx.stroke();
      ctx.fillStyle = '#f2e6a2';
      ctx.beginPath();
      ctx.arc(sx + i * 7 * s + sway, sy - 21 * s, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Wear: fewer hits left, thinner crown.
  if (health < 0.67) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy - 8, 24 * s, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawFire(ctx, s, cam, time) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  if (s.fuel <= 0) {
    // Cold campfire: stones and ash.
    ctx.fillStyle = '#6f6f76';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 20, sy + Math.sin(a) * 10, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const flick = Math.sin(time * 9 + s.x) * 0.5 + Math.sin(time * 13.7) * 0.5;
  ctx.fillStyle = '#6f6f76';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 22, sy + Math.sin(a) * 11, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx - 14, sy + 6);
  ctx.lineTo(sx + 14, sy - 6);
  ctx.moveTo(sx + 14, sy + 6);
  ctx.lineTo(sx - 14, sy - 6);
  ctx.stroke();
  const h = 34 + flick * 5;
  ctx.fillStyle = COLORS.fireEdge;
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy + 4);
  ctx.quadraticCurveTo(sx - 8, sy - h * 0.6, sx + flick * 2, sy - h);
  ctx.quadraticCurveTo(sx + 8, sy - h * 0.6, sx + 13, sy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.fireMid;
  ctx.beginPath();
  ctx.moveTo(sx - 8, sy + 4);
  ctx.quadraticCurveTo(sx - 4, sy - h * 0.45, sx + flick, sy - h * 0.68);
  ctx.quadraticCurveTo(sx + 4, sy - h * 0.45, sx + 8, sy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.fireCore;
  ctx.beginPath();
  ctx.ellipse(sx + flick, sy - h * 0.2, 4.5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWall(ctx, s, cam) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  ctx.fillStyle = '#7a5233';
  ctx.fillRect(sx - 20, sy - 34, 40, 44);
  ctx.fillStyle = '#8f6238';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(sx - 20 + i * 10, sy - 34, 8, 44);
  }
  ctx.fillStyle = '#5d3f26';
  ctx.beginPath();
  ctx.moveTo(sx - 20, sy - 34);
  ctx.lineTo(sx - 12, sy - 44);
  ctx.lineTo(sx - 4, sy - 34);
  ctx.moveTo(sx, sy - 34);
  ctx.lineTo(sx + 8, sy - 44);
  ctx.lineTo(sx + 16, sy - 34);
  ctx.closePath();
  ctx.fill();
  if (s.hp < s.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(sx - 20, sy - 44, 40, 5);
    ctx.fillStyle = '#e2482e';
    ctx.fillRect(sx - 20, sy - 44, 40 * (s.hp / s.maxHp), 5);
  }
}

function drawPlayer(ctx, p, cam, time) {
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.stepPhase) * 2 : Math.sin(time * 2) * 0.8;
  ctx.save();
  ctx.translate(sx, sy + bob * 0.4);
  if (p.hurtFlash > 0) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 30);
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: Ash the wanderer, in a moss-green hooded cloak.
  ctx.fillStyle = '#4a6b3a';
  ctx.beginPath();
  ctx.moveTo(-13, 14);
  ctx.quadraticCurveTo(-15, -6, -8, -12);
  ctx.lineTo(8, -12);
  ctx.quadraticCurveTo(15, -6, 13, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3c5a30';
  ctx.beginPath();
  ctx.arc(0, -14, 10, 0, Math.PI * 2);
  ctx.fill();
  // Face in the hood's shadow, two bright eyes.
  ctx.fillStyle = '#1c2b16';
  ctx.beginPath();
  ctx.arc(0, -13, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(-2.5 + p.facing * 1.5, -14, 1.4, 0, Math.PI * 2);
  ctx.arc(2.5 + p.facing * 1.5, -14, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand, swinging as Ash walks.
  const swing = p.moving ? Math.sin(p.stepPhase) * 4 : 0;
  ctx.strokeStyle = '#8a6b46';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10 * p.facing, -2);
  ctx.lineTo(16 * p.facing, 4 + swing * 0.3);
  ctx.stroke();
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(16 * p.facing - 4, 2 + swing * 0.3, 8, 10);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(16 * p.facing - 2, 4 + swing * 0.3, 4, 6);
  // Swing arc when attacking.
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 34, -0.6 - p.swing * 1.4, 0.6 - p.swing * 1.4);
    ctx.stroke();
  }
  // Torch flame over the shoulder while lit.
  if (p.torchTime > 0) {
    const fx = -14 * p.facing;
    ctx.fillStyle = COLORS.fireMid;
    ctx.beginPath();
    ctx.ellipse(fx, -24, 5, 8 + Math.sin(time * 11) * 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.fireCore;
    ctx.beginPath();
    ctx.ellipse(fx, -22, 2.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWolf(ctx, w, cam, time) {
  const sx = w.x - cam.x;
  const sy = w.y - cam.y;
  const bob = Math.sin(w.phase) * 1.5;
  ctx.save();
  ctx.translate(sx, sy + bob * 0.4);
  if (w.flash > 0) ctx.globalAlpha = 0.7;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Gloomhound: a low shadow-beast, darker than the night around it.
  ctx.fillStyle = '#191424';
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-22, -2, 10, 8, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Head and ears.
  ctx.beginPath();
  ctx.arc(20, -6, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -14);
  ctx.lineTo(17, -24);
  ctx.lineTo(21, -14);
  ctx.moveTo(22, -15);
  ctx.lineTo(26, -24);
  ctx.lineTo(29, -14);
  ctx.closePath();
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#100c18';
  ctx.beginPath();
  ctx.ellipse(29, -4, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Glowing violet eyes — the first thing you see in the dark.
  ctx.fillStyle = '#b78cff';
  ctx.beginPath();
  ctx.arc(21, -8, 2.2, 0, Math.PI * 2);
  ctx.arc(26, -8, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Legs, mid-stride.
  ctx.strokeStyle = '#191424';
  ctx.lineWidth = 4;
  const stride = Math.sin(w.phase * 1.6) * 5;
  ctx.beginPath();
  ctx.moveTo(-14, 6);
  ctx.lineTo(-14 + stride, 14);
  ctx.moveTo(12, 6);
  ctx.lineTo(12 - stride, 14);
  ctx.stroke();
  // Tail.
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.quadraticCurveTo(-34, -10 + Math.sin(time * 3 + w.phase) * 3, -32, -2);
  ctx.stroke();
  ctx.restore();
  // Health pips above a wounded hound.
  if (w.hp < 3) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 14, sy - 34, 28, 5);
    ctx.fillStyle = '#b78cff';
    ctx.fillRect(sx - 14, sy - 34, 28 * (w.hp / 3), 5);
  }
}

function drawParticles(ctx, particles, cam) {
  for (const pt of particles) {
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWeather(ctx, state, time) {
  const rain = state.weather.rain;
  if (rain <= 0) return;
  ctx.strokeStyle = `rgba(180,200,230,${0.35 * rain})`;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 70; i++) {
    const x = ((i * 173 + time * 340) % (VIEW_W + 40)) - 20;
    const y = ((i * 97 + time * 520) % (VIEW_H + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
  // Drifting embers near fires, fireflies at night.
  const p = state.player;
  if (state.dayTime >= DAY_END) {
    for (let i = 0; i < 14; i++) {
      const fx = (Math.sin(time * 0.4 + i * 2.4) * 220 + p.x - 0) % VIEW_W;
      const fy = (Math.cos(time * 0.3 + i * 1.7) * 160 + 300) % VIEW_H;
      ctx.fillStyle = `rgba(190,255,150,${0.25 + 0.25 * Math.sin(time * 2 + i)})`;
      ctx.beginPath();
      ctx.arc((fx + VIEW_W) % VIEW_W, (fy + VIEW_H) % VIEW_H, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLighting(ctx, state, cam) {
  const dark = darknessAt(state.dayTime);
  const rain = state.weather.rain;
  const alpha = clamp(dark + rain * 0.12, 0, 0.88);
  if (alpha <= 0.02) return;
  lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.fillStyle = `rgba(8,10,38,${alpha})`;
  lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalCompositeOperation = 'destination-out';
  const holes = [];
  const p = state.player;
  holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: PLAYER_LIGHT_RADIUS });
  if (p.torchTime > 0) holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: TORCH_LIGHT_RADIUS });
  for (const s of state.structures) {
    if (s.kind === 'fire' && s.fuel > 0) {
      holes.push({ x: s.x - cam.x, y: s.y - cam.y, r: FIRE_LIGHT_RADIUS });
    }
  }
  for (const h of holes) {
    const g = lightCtx.createRadialGradient(h.x, h.y, 8, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    lightCtx.fill();
  }
  lightCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${icon} ${label}`, x + 8, y + h / 2 + 0.5);
}

export function drawHUD(ctx, state, time) {
  const p = state.player;
  // Top-left: health and hunger.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  bar(ctx, 16, 14, 220, 22, p.hp / 100, '#d94f4f', `${Math.ceil(p.hp)}`, '♥');
  bar(ctx, 16, 42, 220, 22, p.hunger / 100, '#e08a2e', `${Math.ceil(p.hunger)}`, '🍖');
  if (p.hunger <= 20) {
    ctx.fillStyle = `rgba(224,138,46,${0.5 + 0.4 * Math.sin(time * 6)})`;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('Hungry! Eat with F (berry) or G (meal)', 16, 82);
  }
  if (p.torchTime > 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`🔥 Torch ${Math.ceil(p.torchTime)}s`, 16, 100);
  }

  // Top-right: day and the sun/moon dial.
  const day = state.day;
  const frac = dayFraction(state.dayTime);
  const cx = VIEW_W - 92;
  const cy = 44;
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  roundRect(ctx, VIEW_W - 216, 14, 200, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${day} / ${DAYS_TO_WIN}`, VIEW_W - 204, 36);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(isNight(state.dayTime) ? '🌙 Night — stay by the fire' : '☀️ Day — gather & build', VIEW_W - 204, 58);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.stroke();
  // A simple marker: the sun (or moon) travels left to right across the dial.
  const px = cx - 18 + frac * 36;
  const py = cy - Math.sin(frac * Math.PI) * 14;
  ctx.fillStyle = isNight(state.dayTime) ? '#e8e4ff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, Math.PI * 2);
  ctx.fill();

  // Bottom: inventory and crafting hotbar.
  const invY = VIEW_H - 64;
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  roundRect(ctx, 16, invY - 8, 560, 56, 10);
  ctx.fill();
  let ix = 30;
  ctx.font = 'bold 13px system-ui, sans-serif';
  for (const key of RESOURCE_ORDER) {
    const count = state.inv[key];
    ctx.fillStyle = count > 0 ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.textAlign = 'left';
    ctx.fillText(`${RESOURCE_NAMES[key]} ${count}`, ix, invY + 20);
    ix += key === 'berry' ? 118 : key === 'meal' ? 116 : 86;
  }
  // Craft buttons, clickable and key-bound.
  const craftY = VIEW_H - 64;
  state.craftButtons = [];
  const entries = Object.entries(RECIPES);
  let bx = VIEW_W - 16 - entries.length * 128;
  for (const [id, recipe] of entries) {
    const affordable =
      state.inv.wood >= recipe.wood &&
      state.inv.stone >= recipe.stone &&
      state.inv.berry >= recipe.berry &&
      state.inv.fiber >= recipe.fiber;
    const blocked = id === 'meal' && !state.nearFire;
    ctx.fillStyle = blocked || !affordable ? 'rgba(40,40,40,0.8)' : 'rgba(74,107,58,0.9)';
    roundRect(ctx, bx, craftY - 8, 120, 56, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${recipe.key}] ${recipe.name}`, bx + 10, craftY + 12);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = blocked ? '#ff9a9a' : affordable ? '#d8f0c0' : 'rgba(255,255,255,0.6)';
    ctx.fillText(blocked ? 'needs campfire' : recipeCostText(recipe), bx + 10, craftY + 32);
    state.craftButtons.push({ id, x: bx, y: craftY - 8, w: 120, h: 56 });
    bx += 128;
  }

  // Objective line.
  ctx.fillStyle = 'rgba(12,16,12,0.6)';
  roundRect(ctx, VIEW_W / 2 - 190, 14, 380, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Survive ${DAYS_TO_WIN} days in Emberfall Hollow — Day ${day}`, VIEW_W / 2, 32);

  // Toasts, newest last, fading. Messages may be plain strings (from
  // the entity updates) or { text, at } records (from the main loop).
  ctx.textAlign = 'left';
  const now = time;
  let ty = VIEW_H - 140;
  const recent = state.messages.slice(-4);
  for (let i = 0; i < recent.length; i++) {
    const m = recent[i];
    const text = typeof m === 'string' ? m : m.text;
    const at = typeof m === 'string' ? now : (m.at ?? now);
    const age = now - at;
    const alpha = age > 4 ? Math.max(0, 1 - (age - 4)) : 1;
    ctx.fillStyle = `rgba(255,255,255,${0.9 * alpha})`;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(text, 18, ty + i * 18);
  }
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(6,10,6,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 90);
  ctx.fillStyle = '#f2ead8';
  ctx.font = '18px Georgia, serif';
  let y = VIEW_H / 2 - 40;
  for (const line of lines) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 30;
  }
}

export function drawTitle(ctx, state, time) {
  overlay(ctx, 'Emberfall Hollow', [
    'A wanderer, a hollow, five nights of gloomhounds.',
    'Gather wood, stone, emberberries and moonflax by day.',
    'Build a campfire, raise palisades, cook a meal — and do not',
    'let the dark catch you hungry, cold, or alone.',
    '',
    'WASD / arrows — move      E — gather / feed fire      Space — swing',
    '1 campfire · 2 torch · 3 palisade · 4 cook meal      F eat berry · G eat meal',
    '',
    'Press Enter or click to begin',
  ], '#ffd23e');
  // A little campfire flickers under the title.
  const cx = VIEW_W / 2;
  const cy = VIEW_H / 2 + 150;
  ctx.fillStyle = COLORS.fireMid;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 10 + Math.sin(time * 8) * 2, 16 + Math.sin(time * 11) * 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.fireCore;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, 5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawGameOver(ctx, state) {
  overlay(ctx, 'The hollow keeps you', [
    `Ash survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} and gathered ${state.stats.gathered} things.`,
    'The gloomhounds grow bolder every night — and hunger never waits.',
    '',
    'Press R to wander the hollow again',
  ], '#c94f6d');
}

export function drawWin(ctx, state) {
  overlay(ctx, 'Dawn of the fifth day', [
    `Ash endured ${DAYS_TO_WIN} days in Emberfall Hollow.`,
    `Gathered ${state.stats.gathered} things, built ${state.stats.built} things,`,
    'and watched the last gloomhound melt away at sunrise.',
    '',
    'Press R to play again',
  ], '#ffd23e');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,10,6,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2);
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Press P to keep wandering', VIEW_W / 2, VIEW_H / 2 + 34);
}

export function drawScene(ctx, state, cam, time) {
  drawWorld(ctx, state, cam, time);
  // Nodes, sorted by y so nearer things overlap farther ones.
  const drawables = [];
  for (const n of state.world.nodes) drawables.push({ y: n.y, draw: () => drawNode(ctx, n, cam, time) });
  for (const s of state.structures) {
    drawables.push({ y: s.y, draw: () => (s.kind === 'fire' ? drawFire(ctx, s, cam, time) : drawWall(ctx, s, cam)) });
  }
  for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, cam, time) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, cam, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawParticles(ctx, state.particles, cam);
  // Gather progress ring over the node being worked.
  const p = state.player;
  if (p.gatherTarget && p.gatherProgress > 0) {
    const n = p.gatherTarget;
    const sx = n.x - cam.x;
    const sy = n.y - cam.y - 34;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, 14, -Math.PI / 2, -Math.PI / 2 + (p.gatherProgress / 0.55) * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(nodeLabel(n.kind), sx, sy - 22);
  }
  drawWeather(ctx, state, time);
  drawLighting(ctx, state, cam);
  drawHUD(ctx, state, time);
}
