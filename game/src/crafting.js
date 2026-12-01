// Inventory and crafting. Recipes live in config; this module owns the
// rules: what a craft costs, whether it can be paid, and what it gives.

import { RECIPES } from './config.js';

export function newInventory() {
  return { wood: 0, stone: 0, berry: 0, fiber: 0, meal: 0 };
}

export const RESOURCE_ORDER = ['wood', 'stone', 'berry', 'fiber', 'meal'];

export const RESOURCE_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berry: 'Emberberry',
  fiber: 'Moonflax',
  meal: 'Cooked meal',
};

export function canAfford(inv, recipe) {
  return (
    inv.wood >= recipe.wood &&
    inv.stone >= recipe.stone &&
    inv.berry >= recipe.berry &&
    inv.fiber >= recipe.fiber &&
    inv.meal >= recipe.meal
  );
}

export function payCost(inv, recipe) {
  inv.wood -= recipe.wood;
  inv.stone -= recipe.stone;
  inv.berry -= recipe.berry;
  inv.fiber -= recipe.fiber;
  inv.meal -= recipe.meal;
}

export function recipeCostText(recipe) {
  const parts = [];
  if (recipe.wood) parts.push(`${recipe.wood} wood`);
  if (recipe.stone) parts.push(`${recipe.stone} stone`);
  if (recipe.berry) parts.push(`${recipe.berry} berry`);
  if (recipe.fiber) parts.push(`${recipe.fiber} flax`);
  if (recipe.meal) parts.push(`${recipe.meal} meal`);
  return parts.join(' + ') || 'free';
}

export function craftableList(inv, nearFire) {
  return Object.entries(RECIPES).map(([id, recipe]) => {
    let blocked = '';
    if (!canAfford(inv, recipe)) blocked = 'Not enough resources';
    if (id === 'meal' && !nearFire) blocked = 'Needs a campfire nearby';
    return { id, recipe, blocked };
  });
}

export function totalCarried(inv) {
  return inv.wood + inv.stone + inv.berry + inv.fiber + inv.meal;
}
