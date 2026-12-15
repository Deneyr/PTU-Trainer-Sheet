'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');

test('a new Trainer qualifies for no Class, and only Pokémon-specific ones need review', () => {
  const beginner = trainer();
  assert.equal(catalog.classes.length, 61);
  const results = Array.from(catalog.classes, item => [item.name, beginner.check(item.id)]);
  assert.deepEqual(results.filter(([, result]) => result.ok).map(([name]) => name), []);
  assert.deepEqual(results.filter(([, result]) => result.unknown).map(([name]) => name).sort(), ['Style Expert', 'Type Ace']);
});

test('Arcanist follows Arcane Training', () => {
  assert.ok(trainer().check('arcanist').missing.includes('Arcane Training'));
  assert.equal(trainer({ skills: { 'Occult Education': 'Novice' }, edges: ['Mystic Senses'] }).check('arcane-training').ok, true);
  assert.equal(trainer({ features: ['arcane-training'] }).check('arcanist').ok, true);
});

test('Class Features have their own prerequisites and tags, not a copy of the Class ones', () => {
  const { requires, requiresByRank } = catalog.relations;
  for (const item of catalog.classes) {
    const own = JSON.stringify(requires[item.id]);
    for (const feature of catalog.features.filter(entry => entry.classId === item.id && entry.name !== item.name)) {
      assert.notEqual(JSON.stringify(requires[feature.id]), own, `${feature.id} repeats the prerequisites of ${item.name}`);
      assert.ok(!feature.tags.includes('Class'), `${feature.id} is not a Class`);
    }
  }
  // Core pp. 75, 78, 155.
  assert.equal(JSON.stringify(requires['signature-technique-ace-trainer']), JSON.stringify([{ feature: 'elite-trainer-ace-trainer' }, { skill: 'Command', rank: 'Expert' }]));
  assert.equal(JSON.stringify(requires['gotta-catch-em-all-capture-specialist']), JSON.stringify([{ feature: 'advanced-capture-techniques-capture-specialist', rank: 3 }]));
  assert.equal(JSON.stringify(requiresByRank['athletic-moves-athlete'][3]), JSON.stringify([{ feature: 'athlete-athlete' }, { skill: 'Athletics', rank: 'Master' }]));
});
