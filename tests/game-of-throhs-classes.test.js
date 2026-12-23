'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const plain = value => JSON.parse(JSON.stringify(value));
const item = id => catalog.features.find(entry => entry.id === id);
const choices = (...names) => Object.fromEntries(names.map((name, index) => [index ? `choice${index + 1}` : 'choice', name]));

test('the general and weapon Classes of Game of Throhs are in full text (GoT pp. 48–61)', () => {
  for (const id of ['berserker', 'rune-master', 'arcanist', 'fortress', 'marksman', 'skirmisher']) {
    assert.ok(catalog.classes.find(cls => cls.id === id).introduction, id);
    assert.deepEqual(plain(catalog.features.filter(entry => entry.classId === id && !entry.effect)), []);
  }
});

test('Signature Manipulations opens the Rank 2 ones at Rank 2 (GoT pp. 54–55)', () => {
  const feature = item('arcanist-signature-manipulations'), issue = (rank, ...names) => trainer().choiceIssue(feature, { rank, ...choices(...names) });
  assert.equal(issue(1, 'Warp Energy'), '');
  assert.equal(issue(1, 'Lock of Fate'), 'Choose one Power Manipulation');
  assert.equal(issue(2, 'Warp Energy', 'Lock of Fate'), '');
  assert.equal(issue(2, 'Warp Energy', 'Power Overdrive'), '', 'a lower Rank is allowed');
  // Each option is described in the Feature that uses it.
  const described = ['arcanist-metamagic', 'arcanist-authentic-thaumaturgy'].map(id => item(id).details[0].items.map(entry => entry.name));
  assert.deepEqual(plain(described), [1, 2].map(rank => plain(feature.choice.options.filter(option => option.rank === rank).map(option => option.name))));
});

test('Abilities of Power of Rage, Slow or Steady and Skirmisher are chosen (GoT pp. 49, 57, 61)', () => {
  assert.equal(trainer().choiceIssue(item('berserker-power-of-rage'), { choice: 'White Flame' }), '');
  assert.equal(trainer().choiceIssue(item('fortress-slow-or-steady'), {}), 'Choose one Ability');
  const entry = { name: 'Skirmisher', choice: 'Vanguard' };
  assert.equal(trainer({ classes: [entry] }).classChoiceIssue(catalog.classes.find(cls => cls.id === 'skirmisher'), entry), '');
});

test('Smith needs Focus and Athletics at each Rank (GoT p. 47)', () => {
  const smith = (Focus, Athletics, rank) => trainer({ skills: { Focus, Athletics } }).check('smith', { rank }).ok;
  assert.deepEqual([smith('Novice', 'Novice', 1), smith('Adept', 'Untrained', 1), smith('Novice', 'Adept', 2), smith('Adept', 'Adept', 2)], [true, false, false, true]);
});

const ELEMENTALISTS = { swarmlord: 'Bug', 'shade-caller': 'Dark', 'herald-of-pride': 'Dragon', 'spark-master': 'Electric', 'glamour-weaver': 'Fairy', 'fire-bringer': 'Fire', 'wind-runner': 'Flying', apparition: 'Ghost', druid: 'Grass', 'earth-shaker': 'Ground', 'frost-touched': 'Ice', prism: 'Normal', miasmic: 'Poison', 'stone-warrior': 'Rock', steelheart: 'Steel', maelstrom: 'Water' };

test('every Class of both books is in full text, and each Elementalist is linked to its Type (GoT pp. 62–93)', () => {
  assert.deepEqual(plain(catalog.classes.filter(cls => !cls.introduction)), []);
  assert.deepEqual(plain([...catalog.features, ...catalog.grantedFeatures].filter(entry => entry.classId && !entry.effect)), []);
  for (const [id, type] of Object.entries(ELEMENTALISTS)) assert.equal(catalog.classes.find(cls => cls.id === id).linkedType, type);
});

test('some Moves need a given Embrace or Oath (GoT pp. 63, 79)', () => {
  const issue = (Class, choice, id, rank, ...names) => {
    const entry = { featureId: id, rank, ...choices(...names) };
    return trainer({ classes: [{ name: Class, choice }], features: [entry] }).choiceIssue(item(id), entry);
  };
  const embrace = 'swarmlord-enhanced-embrace', oath = 'druid-natures-embrace';
  assert.equal(issue('Swarmlord', 'Arachnid’s Embrace', embrace, 1, 'Sticky Web', 'Fury Cutter'), '');
  assert.equal(issue('Swarmlord', 'Monarch’s Embrace', embrace, 1, 'Sticky Web', 'Fury Cutter'), 'Sticky Web requires Arachnid’s Embrace');
  assert.equal(issue('Swarmlord', 'Monarch’s Embrace', embrace, 1, 'Quiver Dance', 'Fury Cutter'), 'Choose 2 different Moves', 'a Rank 3 Move');
  assert.equal(issue('Swarmlord', 'Monarch’s Embrace', embrace, 2, 'Struggle Bug', 'Fury Cutter', 'Powder', 'Signal Beam'), '');
  assert.equal(issue('Druid', 'Wood Oath', oath, 1, 'Ingrain', 'Razor Leaf'), '', 'the table calls it the Tree Oath');
  assert.equal(issue('Druid', undefined, oath, 1, 'Ingrain', 'Stun Spore'), 'Ingrain requires Wood Oath; Stun Spore requires Fungal Oath');
  const entry = { featureId: oath, choice: 'Razor Leaf' }, control = trainer({ classes: [{ name: 'Druid', choice: 'Flower Oath' }], features: [entry] }).choiceControl(item(oath), entry, 'features', 0);
  assert.doesNotMatch(control, /value="Ingrain"/, 'a Move of another Oath is not offered (decided by the user)');
  assert.match(control, /<option value="Sweet Scent" >/);
  const kept = { featureId: oath, choice: 'Ingrain' };
  const chosen = trainer({ classes: [{ name: 'Druid', choice: 'Flower Oath' }], features: [kept] }).choiceControl(item(oath), kept, 'features', 0);
  assert.match(chosen, /<option value="Ingrain" selected>/, 'one already chosen stays, to be seen and changed');
});

test('Type Sync needs a Class linked to the Type of the Elemental Connection (GoT p. 47)', () => {
  const check = (type, ...classes) => trainer({ skills: { 'Occult Education': 'Adept' }, edges: type === null ? [] : [{ name: 'Elemental Connection', type }], classes }).check('type-sync');
  assert.ok(check('Water', 'Maelstrom').ok);
  assert.ok(check('Fighting', 'Aura Guardian').ok);
  for (const name of ['Telekinetic', 'Telepath', 'Warper']) assert.ok(check('Psychic', name).ok, name);
  assert.ok(check('Fire', 'Ace Trainer', { name: 'Type Ace', choice: 'Bug' }, { name: 'Type Ace', choice: 'Fire' }).ok);
  assert.deepEqual(plain(check('Fire', 'Maelstrom').missing), ['Class linked to Fire']);
  assert.ok(check('Fire', 'Ace Trainer').invalid);
  assert.ok(check('Fire', 'Type Ace').unknown, 'the Type Ace has no Type yet');
  assert.ok(check('', 'Maelstrom').unknown, 'the Edge has no Type yet');
  assert.ok(check(null, 'Maelstrom').invalid);
  assert.ok(trainer({ edges: [{ name: 'Elemental Connection', type: 'Water' }], classes: ['Maelstrom'] }).check('type-sync').invalid, 'one Skill at Adept');
});

test('Master of Arms gives its two Talents, and Maelstrom +2 Swim (GoT pp. 91, 93)', () => {
  const talents = ['call-to-arms-steelheart', 'unlimited-steel-works-steelheart'], steel = trainer({ classes: ['Steelheart'], features: ['steelheart-master-of-arms'] });
  for (const id of talents) assert.ok(steel.owns(id), id);
  assert.ok(!trainer({ classes: ['Steelheart'] }).owns(talents[0]));
  assert.equal(steel.classFeatureCount('steelheart'), 2, 'Talents are not Class Features');
  assert.deepEqual(plain(item('maelstrom-maelstrom').capabilityBonuses), { swim: 2 });
});
