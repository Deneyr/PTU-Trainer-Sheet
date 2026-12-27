'use strict';

// What the player writes that a gear card gives: Skill Ranks, Capabilities, Abilities and Moves, only while it is worn.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const window = {};
vm.runInNewContext(fs.readFileSync('equipment-engine.js', 'utf8'), { window });
const engine = window.PTUEquipmentEngine;
const plain = value => JSON.parse(JSON.stringify(value));
const names = map => [...map.keys()].map(({ name }) => name);
const BOOTS = [
  { kind: 'skill', name: 'Combat', value: 2 }, { kind: 'capability', id: 'overland', name: 'Overland', value: 1 },
  { kind: 'capability', id: 'naturewalk', name: 'Naturewalk', terrains: ['Forest'] },
  { kind: 'ability', id: 'infiltrator', name: 'Infiltrator' }, { kind: 'move', id: 'shadow-sneak', name: 'Shadow Sneak' }
];
const boots = (more = {}) => trainer({ level: 1, realRanks: true, gear: { feet: { name: 'Shadowstep Boots', gives: BOOTS } }, ...more });

test('what a card gives is saved, and what is invalid or written twice is dropped', () => {
  const read = gives => plain(engine.normalizeCards([{ id: 'a', name: 'A', categoryId: 'feet', gives }], ['feet'])[0].gives);
  assert.deepEqual(read(BOOTS), BOOTS);
  assert.deepEqual(read(undefined), [], 'a card of an older save');
  assert.deepEqual(read([null, 'junk', { kind: 'edge', id: 'acrobat', name: 'Acrobat' }, { kind: 'move', id: '<b>', name: 'X' }]), []);
  assert.deepEqual(read([{ kind: 'skill', name: 'Combat', value: 9 }, { kind: 'skill', name: 'Combat', value: 1.5 }]), []);
  assert.deepEqual(read([BOOTS[0], { ...BOOTS[0], value: 1 }, BOOTS[4], BOOTS[4]]), [BOOTS[0], BOOTS[4]]);
});

test('worn gear gives its Ranks, Capabilities, Abilities and Moves, with its name as their source', () => {
  const sheet = boots(), bare = trainer({ realRanks: true });
  assert.equal(sheet.effectRanks().Combat, 4);
  assert.equal(sheet.trainerCapabilities().overland, bare.trainerCapabilities().overland + 1);
  assert.equal(sheet.trainerCapabilities().power, bare.trainerCapabilities().power + 1, 'Adept Combat gives Power (Core p. 16)');
  assert.deepEqual(names(sheet.trainerAbilities()), ['Infiltrator']);
  assert.deepEqual(plain([...sheet.trainerMoves()].map(([{ name }, sources]) => [name, sources])), [['Shadow Sneak', ['Shadowstep Boots']]]);
  assert.deepEqual(plain([...sheet.trainerSpecialCapabilities()].map(([{ name }, { terrains }]) => [name, terrains])), [['Naturewalk', ['Forest']]]);
});

test('a card that isn’t worn gives nothing', () => {
  const sheet = boots();
  sheet.state.equipmentLoadout.feet = null;
  assert.equal(sheet.effectRanks().Combat, 2);
  assert.equal(sheet.trainerAbilities().size + sheet.trainerMoves().size + sheet.trainerSpecialCapabilities().size, 0);
});

test('the Ranks of the gear stop at Master, whatever the Level, and never lower Virtuoso (decided by the user)', () => {
  assert.equal(engine.raisedRank(2, 5), 6);
  assert.equal(engine.raisedRank(5, 3), 6);
  assert.equal(engine.raisedRank(8, 1), 8);
  assert.equal(engine.raisedRank(3), 3);
});

test('what gear gives never meets a prerequisite (decided by the user)', () => {
  const sheet = boots();
  assert.equal(sheet.rank('Combat'), 2);
  assert.equal(sheet.isKnownMove('Shadow Sneak'), false);
  assert.equal(sheet.trainerHasCapability('Naturewalk'), false);
  const linked = trainer({ gear: { head: { itemId: 'dark-vision-goggles' } } });
  assert.deepEqual(names(linked.trainerSpecialCapabilities()), ['Darkvision']);
  assert.equal(linked.trainerHasCapability('Darkvision'), false, 'nor what an item of the books gives');
});

test('the Ranks of the gear don’t open the Moves of a Weapon (decided by the user), and raise its Struggle Attack', () => {
  const weapon = { type: 'Small Melee', moves: ['wounding-strike', 'gouge'] }, give = value => [{ kind: 'skill', name: 'Combat', value }];
  const sheet = trainer({ realRanks: true, gear: { mainHand: { weapon, gives: give(3) } } });
  assert.deepEqual(plain(sheet.weaponMoves()), []);
  assert.match(sheet.weaponCards(move => move.name)[0], /AC 3\|DB 6/, 'Expert Combat (Core p. 240)');
});

test('a Move that a Weapon gives has no STAB (Core p. 287), one of other gear has', () => {
  const gives = [{ kind: 'move', id: 'ember', name: 'Ember' }], stab = [{ featureId: 'type-expertise', choice: 'Fire' }];
  const drawn = card => {
    const sheet = trainer({ level: 10, features: stab, gear: { mainHand: { gives, ...card } } });
    sheet.renderTrainerMoves();
    return sheet.page.trainerMoveList.innerHTML;
  };
  assert.match(drawn({}), /Ember[^\n]*STAB/);
  assert.doesNotMatch(drawn({ weapon: { type: 'Small Melee' } }), /STAB/);
});

test('an item of a rules version can give Ranks, Abilities and Moves', () => {
  const cloak = { id: 'test-cloak', name: 'Cloak', slots: ['Body'], equipped: { skillRanks: { Stealth: 1 }, abilities: ['infiltrator'], moves: ['shadow-sneak'] } };
  const rules = { ...catalog, items: [...catalog.items, cloak] };
  const sheet = trainer({ rules, realRanks: true, gear: { body: { itemId: 'test-cloak', name: 'My cloak' } } });
  assert.equal(sheet.effectRanks().Stealth, 3);
  assert.deepEqual([...names(sheet.trainerAbilities()), ...names(sheet.trainerMoves())], ['Infiltrator', 'Shadow Sneak']);
  const texts = plain(sheet.gearGifts(sheet.state.equipmentCards[0]).map(({ group, text }) => `${group} ${text}`));
  assert.deepEqual(texts, ['SKILLS +1 Rank Stealth', 'ABILITIES Infiltrator', 'MOVES Shadow Sneak']);
});

test('a card lists what it gives by group, and keeps the name of what other rules have', () => {
  const sheet = boots({ gear: { feet: { name: 'Boots', bonuses: [{ stat: 'Speed', value: 2 }], gives: [...BOOTS, { kind: 'ability', id: 'elsewhere', name: 'Elsewhere' }] } } });
  const texts = plain(sheet.gearGifts(sheet.state.equipmentCards[0]).map(({ group, text }) => `${group}: ${text}`));
  assert.deepEqual(texts, [
    'STATS: +2 Speed', 'SKILLS: +2 Ranks Combat', 'CAPABILITIES: +1 Overland', 'CAPABILITIES: Naturewalk (Forest)',
    'ABILITIES: Infiltrator', 'ABILITIES: Elsewhere (not in these rules)', 'MOVES: Shadow Sneak'
  ]);
  assert.deepEqual(names(sheet.trainerAbilities()), ['Infiltrator']);
});
