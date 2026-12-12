'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'equipment-engine.js'), 'utf8'), { window });
const engine = window.PTUEquipmentEngine;
const slots = ['head', 'body', 'mainHand'];

test('equipment cards normalize persisted data and retain only valid unique stat bonuses', () => {
  const cards = engine.normalizeCards([
    {
      id: 'armor',
      name: '  Field Armor  ',
      description: '  Reinforced travel gear.  ',
      bonuses: [
        { stat: 'Defense', value: 2 },
        { stat: 'Defense', value: 4 },
        { stat: 'HP', value: 3 },
        { stat: 'Speed', value: -1 },
        { stat: 'Luck', value: 5 }
      ]
    },
    { id: 'armor', name: 'Duplicate ID', bonuses: [] },
    null
  ]);

  assert.equal(cards.length, 2);
  assert.equal(cards[0].name, 'Field Armor');
  assert.equal(cards[0].description, 'Reinforced travel gear.');
  assert.deepEqual(Array.from(cards[0].bonuses, bonus => [bonus.stat, bonus.value]), [
    ['Defense', 2],
    ['HP', 3]
  ]);
  assert.notEqual(cards[0].id, cards[1].id);
});

test('loadout keeps each equipment card in at most one socket and bonuses sum only when equipped', () => {
  const cards = engine.normalizeCards([
    { id: 'helm', name: 'Trail Hood', categoryId: 'head', bonuses: [{ stat: 'Speed', value: 1 }] },
    { id: 'vest', name: 'Ranger Vest', categoryId: 'mainHand', bonuses: [{ stat: 'Defense', value: 2 }, { stat: 'HP', value: 4 }] }
  ], slots, 'head');
  const loadout = engine.normalizeLoadout({
    head: 'helm',
    body: 'helm',
    mainHand: 'vest',
    unknown: 'vest'
  }, cards, slots);

  assert.deepEqual({ ...loadout }, { head: 'helm', body: null, mainHand: 'vest' });
  assert.deepEqual({ ...engine.calculateBonuses(cards, loadout, slots) }, {
    HP: 4,
    Attack: 0,
    Defense: 2,
    'Special Attack': 0,
    'Special Defense': 0,
    Speed: 1
  });
  assert.deepEqual({ ...engine.calculateBonuses(cards, {}, slots) }, {
    HP: 0,
    Attack: 0,
    Defense: 0,
    'Special Attack': 0,
    'Special Defense': 0,
    Speed: 0
  });
});

test('equipment card categories migrate safely and loadouts enforce matching sockets', () => {
  const categoryIds = ['head', 'body', 'custom-socket'];
  const cards = engine.normalizeCards([
    { id: 'stored', name: 'Stored Hood', categoryId: 'head' },
    { id: 'legacy', name: 'Legacy Vest' },
    { id: 'unassigned', name: 'Loose Gear' },
    { id: 'custom', name: 'Custom Gear', categoryId: 'custom-socket' }
  ], categoryIds, 'body', { legacy: 'head' });

  assert.deepEqual(Array.from(cards, card => [card.id, card.categoryId]), [
    ['stored', 'head'],
    ['legacy', 'head'],
    ['unassigned', 'body'],
    ['custom', 'custom-socket']
  ]);
  const loadout = engine.normalizeLoadout({
    head: 'stored',
    body: 'stored',
    'custom-socket': 'custom'
  }, cards, categoryIds);

  assert.deepEqual({ ...loadout }, {
    head: 'stored',
    body: null,
    'custom-socket': 'custom'
  });
});
