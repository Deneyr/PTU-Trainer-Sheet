'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

globalThis.window = globalThis;
require('../item-engine.js');
const { findItem, itemNames, variantsOf, costText } = globalThis.PTUItemEngine;
const catalog = JSON.parse(fs.readFileSync('catalog.json', 'utf8'));
const { items, itemSections, relations } = catalog, app = require('./helpers/app-source.js');
const byId = id => items.find(item => item.id === id), found = name => { const match = findItem(items, name); return match && [match.item.id, match.variant?.name || null]; };

test('every item of the books is there, section by section', () => {
  const count = source => Object.fromEntries(itemSections.filter(section => section.source === source).map(section => [section.id, items.filter(item => item.section === section.id && item.source === source).length]));
  assert.deepEqual(count('core'), {
    bandages: 2, 'class-items': 21, 'combat-items': 7, crafting: 8, equipment: 25, 'evolutionary-items': 22, 'held-items': 37, medicines: 23, 'miscellaneous-food': 1, plants: 81,
    'poke-balls': 25, 'pokemon-toolkits': 4, refreshments: 5, repels: 3, snacks: 4, tms: 106, 'travel-gear': 14, vitamins: 11, weapons: 12
  });
  assert.deepEqual(count('game-of-throhs'), { 'alchemized-items': 18, 'arcane-weapons': 0 });
});

test('the berries follow their tier and their footnote (Core pp. 280–283)', () => {
  const tiers = [1, 2, 3].map(tier => items.filter(item => item.group === `Tier ${tier} Berries`));
  assert.deepEqual(tiers.map(list => [...new Set(list.map(item => item.cost))]), [[150], [250], [500]]);
  assert.match(byId('figy-berry').note, /^Treat Berries heal 1\/8th/);
  assert.match(byId('occa-berry').note, /one step of resistance/);
  assert.equal(byId('oran-berry').note, undefined);
});

test('an item printed in two sections keeps both (Core pp. 296, 298)', () => {
  assert.deepEqual([byId('kings-rock').cost, byId('kings-rock').also], [2500, { section: 'evolutionary-items', effect: 'Evolves Poliwhirl, Slowpoke', cost: 3000, sourcePage: '298' }]);
});

test('each TM teaches a Move of the catalogue (Core p. 301)', () => {
  const tms = items.filter(item => item.section === 'tms');
  assert.equal(tms.filter(item => item.id.startsWith('hm-')).length, 6);
  assert.ok(tms.every(item => catalog.moves.some(move => move.id === item.move && item.name.endsWith(move.name))));
  assert.deepEqual([byId('tm-26').move, byId('tm-26').cost], ['earthquake', 4000]);
});

test('an item is found from the name typed by the player', () => {
  assert.deepEqual(found('Potion'), ['potion', null]);
  assert.deepEqual(found('  pokedex '), ['pokedex', null]);
  assert.deepEqual(found('Poké Balls'), ['basic-ball', null]);
  assert.deepEqual(found('Type Booster (Fire)'), ['type-booster', 'Fire']);
  assert.deepEqual(found('old rod'), ['fishing-rod', 'Old Rod']);
  assert.deepEqual(found('Fossil (Kabuto)'), ['fossil', null]);
  for (const name of ['', '   ', 'Grandma’s locket', '(Fire)', undefined]) assert.equal(findItem(items, name), null, String(name));
});

test('every name offered leads to its own item', () => {
  for (const item of items) for (const name of itemNames([item])) assert.equal(findItem(items, name)?.item.id, item.id, name);
});

test('prices are the printed ones, or a range', () => {
  assert.equal(costText(byId('pokedex')), '$12,000');
  assert.equal(costText(byId('fishing-rod')), '$1,000–$15,000');
  assert.equal(costText(byId('fishing-rod'), variantsOf(byId('fishing-rod'))[1]), '$5,000');
  assert.equal(costText(byId('type-gem')), '', 'the book prints no price');
});

test('crafting links follow the printed recipes', () => {
  assert.deepEqual(relations.crafts['meal-planner-chef'][1], { item: 'super-soda-pop', cost: 65, skill: 'Intuition', skillRank: 'Adept' });
  assert.deepEqual(relations.crafts['basic-balls'], [{ item: 'basic-ball', cost: 100 }, { item: 'great-ball', cost: 175 }]);
  const recipes = catalog.grantedFeatures.filter(feature => feature.category === 'Recipe');
  assert.deepEqual(recipes.filter(recipe => !relations.crafts[recipe.id]).map(recipe => recipe.id), []);
});

test('the inventory categories of the sheet cover those of the items', () => {
  const categories = require('node:vm').runInNewContext(`${require('./helpers/app-functions.js').declaration('INVENTORY_CATEGORIES')};INVENTORY_CATEGORIES`);
  const ids = categories.map(({ id }) => id);
  assert.deepEqual([...new Set(items.map(item => item.category))].filter(category => !ids.includes(category)), []);
  for (const old of ['pokeballs', 'medicine', 'resources', 'keyItems']) assert.ok(ids.includes(old), 'saved entries keep their category');
});
