'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const plain = value => JSON.parse(JSON.stringify(value));
const feature = id => catalog.features.find(item => item.id === id);
const edge = id => catalog.edges.find(item => item.id === id);

test('every Feature and Edge of both books is in full text', () => {
  const short = [...catalog.features, ...catalog.grantedFeatures, ...catalog.edges].filter(item => !item.effect).map(item => item.id);
  assert.deepEqual(plain(short), []);
});

test('an Edge that teaches a Move lists it (Core pp. 54–55)', () => {
  for (const item of catalog.edges) {
    const move = /^You learn the Move (.+)\.$/.exec(item.effect)?.[1];
    const taught = (catalog.relations.grants[item.id] || []).filter(grant => grant.move).map(grant => catalog.moves.find(entry => entry.id === grant.move).name);
    assert.deepEqual(plain(taught), move ? [move] : [], item.id);
  }
});

test('the book says which elements can be taken again (Core pp. 52, 59)', () => {
  const repeatable = [...catalog.edges, ...catalog.features].filter(item => item.repeatable).map(item => item.id);
  assert.deepEqual(plain(repeatable), ['basic-skills', 'adept-skills', 'expert-skills', 'master-skills', 'skill-stunt', 'skill-enhancement', 'virtuoso', 'tutoring']);
  for (const item of [...catalog.edges, ...catalog.features].filter(item => !item.tags?.includes('Branch'))) {
    if (/may take (this Edge|Tutoring) multiple|may be taken multiple/.test(item.effect)) assert.ok(item.repeatable, item.id);
  }
});

test('the free Training Feature ignores prerequisites, the others do not (Core p. 13)', () => {
  const sheet = (skills, ...features) => trainer({ skills, features });
  const invalid = (sheet, id) => sheet.check(id).invalid;
  const one = sheet({}, 'agility-training');
  assert.ok(!invalid(one, 'agility-training'));
  // The free one is the one that needs it, whatever the order.
  const qualified = sheet({ Command: 'Novice' }, 'focused-training', 'agility-training');
  assert.equal(qualified.freeTrainingEntry().featureId, 'agility-training');
  assert.ok(!invalid(qualified, 'focused-training') && !invalid(qualified, 'agility-training'));
  const both = sheet({}, 'agility-training', 'brutal-training');
  assert.deepEqual([invalid(both, 'agility-training'), invalid(both, 'brutal-training')], [false, true]);
  assert.ok(invalid(sheet({}), 'agility-training'), 'nothing is waived before it is taken');
  assert.equal(sheet({}, 'press').freeTrainingEntry(), undefined);
});

test('Crystal Resonance recognises the Skill Stunt for Dowsing (Core p. 142)', () => {
  const stunts = (...uses) => trainer({
    classes: [{ name: 'Researcher', choice: 'Artificer Research Field' }], features: ['researcher-crystal-artificer'],
    edges: uses.map(choice => ({ name: 'Skill Stunt', skillName: 'Occult Education', choice }))
  }).check('researcher-crystal-resonance');
  assert.ok(stunts('Climbing', ' dowsing ').ok);
  assert.ok(stunts('Dowsing for Shards').invalid, 'another text doesn’t meet it: the field offers the right one');
  assert.deepEqual([...stunts(undefined).choose], ['Skill Stunt (Dowsing)']);
  assert.ok(stunts().invalid);
});

test('a free text choice must be written', () => {
  const issue = (item, entry) => trainer().choiceIssue(item, entry);
  assert.equal(issue(edge('weapon-of-choice'), {}), 'Enter the Weapon Type');
  assert.equal(issue(edge('weapon-of-choice'), { choice: '  ' }), 'Enter the Weapon Type');
  assert.equal(issue(edge('weapon-of-choice'), { choice: 'Swords' }), '');
  assert.equal(issue(feature('species-savant'), {}), 'Enter the Evolutionary Family');
  assert.match(trainer().choiceControl(edge('weapon-of-choice'), { choice: 'Swords' }, 'edges', 2), /<input type="text"[^>]*data-entry="edges" data-index="2" data-key="choice"[^>]*value="Swords"/);
});

test('Type Expertise asks for another Type at Rank 2 (Core p. 63)', () => {
  const issue = entry => trainer().choiceIssue(feature('type-expertise'), entry);
  assert.equal(feature('type-expertise').choice.options.length, 18);
  assert.equal(issue({ choice: 'Fire' }), '');
  assert.equal(issue({ rank: 2, choice: 'Fire' }), 'Choose 2 different Types');
  assert.equal(issue({ rank: 2, choice: 'Fire', choice2: 'Ice' }), '');
});
