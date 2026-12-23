'use strict';

// The figures of a Trainer that only take numbers and tags (Core pp. 12-16, 58, 234, 250).
const assert = require('node:assert/strict');
const test = require('node:test');
require('../trainer-engine.js');

const engine = globalThis.PTUTrainerEngine;
const plain = value => JSON.parse(JSON.stringify(value));
const stats = values => ({ HP: 10, Attack: 5, Defense: 5, 'Special Attack': 5, 'Special Defense': 5, Speed: 5, ...values });

test('Hit Points and Action Points follow the examples of the book (Core p. 16)', () => {
  assert.equal(engine.hitPoints(1, 15), 57, 'Lisa, a level 1 Trainer with 15 HP, has 57 Hit Points');
  assert.equal(engine.actionPoints(10), 7, 'A Level 10 Trainer has 7 AP');
  assert.equal(engine.actionPoints(4), 5);
});

test('each Injury takes away a tenth of the maximum, in whole numbers (Core p. 250)', () => {
  // 1 - 0.8 is 0.19999999999999996 in JavaScript: 50 Hit Points with 8 Injuries gave 9 instead of 10.
  assert.equal(engine.injuredHitPoints(50, 8), 10);
  assert.equal(engine.injuredHitPoints(50, 9), 5);
  assert.equal(engine.injuredHitPoints(57, 3), 39, 'rounded down');
  assert.equal(engine.injuredHitPoints(57, 0), 57);
  assert.equal(engine.injuredHitPoints(57, 12), engine.injuredHitPoints(57, engine.MAX_INJURIES), 'a living Trainer has 9 at most');
});

test('Evasion is a Stat divided by 5, at most +6 from Stats and +9 in all (Core pp. 16, 234)', () => {
  assert.deepEqual(plain(engine.evasion(stats({ Defense: 12, 'Special Defense': 40, Speed: 9 }))), { physical: 2, special: 6, speed: 1 });
  assert.deepEqual(plain(engine.evasion(stats({ Defense: 40 }), 5)), { physical: 9, special: 6, speed: 6 });
});

test('a Stat tag names one Stat or several to choose from, and never guesses (Core p. 58)', () => {
  assert.deepEqual(engine.statsOfTag('[+Speed]'), ['Speed']);
  assert.deepEqual(engine.statsOfTag('+Attack or Special Attack'), ['Attack', 'Special Attack']);
  assert.deepEqual(engine.statsOfTag('+Any Stat'), [...engine.STATS]);
  assert.deepEqual(engine.statsOfTag('+Special'), []);
  assert.deepEqual(engine.statsOfTag('Class'), []);
  assert.deepEqual(engine.statTagOptions(['Class', '+Speed', '+Attack or Special Attack']), ['Attack', 'Special Attack']);
  assert.equal(engine.statTagBonuses(['+Attack or Special Attack'], 'Defense').Defense, 0, 'a choice outside the tag gives nothing');
});

test('the Stat tags of Classes and Features add up, each Rank applying them again', () => {
  const total = engine.featureStatBonuses({
    classes: [{ tags: ['Class', '+Speed'] }, { tags: ['Class'], choiceTags: ['+Attack'] }],
    features: [
      { tags: ['+Any Stat'], statChoices: ['HP', 'Defense'] },
      // A Feature of the second Class takes the tag of its Oath at each of its two Ranks.
      { tags: [], classIndex: 1, statChoices: ['', ''] },
      { tags: [], milestoneStats: [{ stat: 'Speed', options: ['Speed'], amount: 2 }, { stat: 'HP', options: ['Speed'], amount: 2 }] }
    ]
  });
  assert.deepEqual(plain(total), { HP: 1, Attack: 3, Defense: 1, 'Special Attack': 0, 'Special Defense': 0, Speed: 3 });
});

test('the Trainer has what is chosen for it, for good, with each source once', () => {
  const blur = { name: 'Blur' }, guts = { name: 'Guts' };
  const links = [
    { element: blur, chosen: true, source: 'Acrobat' }, { element: blur, chosen: true, source: 'Ninja' }, { element: blur, chosen: true, source: 'Acrobat' },
    { element: guts, chosen: false, source: 'Martial Artist' }, { element: guts, chosen: true, pokemon: true, source: 'Type Ace' },
    { element: guts, chosen: true, temporary: true, source: 'Juggler' }, { chosen: true, source: 'an element not in the rules' }
  ];
  assert.deepEqual(engine.ownedLinks(links).map(({ source }) => source), ['Acrobat', 'Ninja', 'Acrobat']);
  assert.deepEqual(engine.ownedLinks(links, { temporary: true }).map(({ source }) => source), ['Acrobat', 'Ninja', 'Acrobat', 'Juggler']);
  assert.deepEqual([...engine.elementSources(engine.ownedLinks(links))], [[blur, ['Acrobat', 'Ninja']]]);
});

test('an Ability with Connection teaches its Move (Core p. 310)', () => {
  const tackle = { name: 'Tackle' }, moves = new Map([[tackle, ['Brawler']]]);
  const all = engine.withConnections(moves, [{ name: 'Sturdy' }, { name: 'Bodyguard', connection: 'Tackle' }, { name: 'Lost', connection: 'Nothing' }],
    name => (name === 'Tackle' ? tackle : undefined));
  assert.deepEqual([...all], [[tackle, ['Brawler', 'Bodyguard']]]);
  assert.deepEqual([...moves], [[tackle, ['Brawler']]], 'the Map given is left as it is');
});

test('Special Capabilities gather their sources and terrains, and a Naturewalk to choose gives nothing yet', () => {
  const naturewalk = { name: 'Naturewalk' }, sky = { name: 'Sky' };
  const owned = engine.specialCapabilities([
    { element: naturewalk, source: 'Survivalist', terrains: ['Forest'] }, { element: naturewalk, source: 'Ranger', terrains: ['Forest', 'Grassland'] },
    { element: naturewalk, source: 'Druid', terrains: [] }, { element: sky, source: 'Jetpack' }
  ]);
  assert.deepEqual([...owned], [[naturewalk, { sources: ['Survivalist', 'Ranger'], terrains: ['Forest', 'Grassland'] }], [sky, { sources: ['Jetpack'], terrains: [] }]]);
  assert.equal(engine.hasCapability('Sky', [sky], []), true);
  assert.equal(engine.hasCapability('Sky', [], [sky]), undefined, 'only for a time');
  assert.equal(engine.hasCapability('Sky', [], []), false);
});

test('the Moves written on the sheet are known once each, and never twice with those learned', () => {
  const pound = { name: 'Pound' }, swift = { name: 'Swift' };
  const { learned, written } = engine.knownMoves([pound], [pound, swift, { name: ' swift ' }, { name: 'Wild Swing' }]);
  assert.deepEqual([learned, written], [[pound], [swift, { name: 'Wild Swing' }]]);
});

test('effective Stats are the allocation and every bonus given', () => {
  assert.deepEqual(plain(engine.effectiveStats(stats(), { HP: 1 }, { HP: 2, Speed: 5 }, undefined)), stats({ HP: 13, Speed: 10 }));
  assert.equal(engine.baseStat('HP'), 10);
  assert.equal(engine.baseStat('Speed'), 5);
});
