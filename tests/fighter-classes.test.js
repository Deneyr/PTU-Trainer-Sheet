'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const plain = value => JSON.parse(JSON.stringify(value));
const item = id => [...catalog.features, ...catalog.grantedFeatures].find(entry => entry.id === id);
const source = (sheet, id) => sheet.pickSources().find(entry => entry.feature.id === id);
const open = (sheet, id) => plain(sheet.pickChoices(source(sheet, id)).filter(({ blocked }) => !blocked).map(choice => choice.item.id));

test('the nine Fighter Classes are in full text', () => {
  const ids = plain(catalog.classes.filter(cls => cls.group === 'Fighter').map(cls => cls.id));
  assert.deepEqual(ids.sort(), ['athlete', 'dancer', 'hunter', 'martial-artist', 'musician', 'provocateur', 'rogue', 'roughneck', 'tumbler']);
  assert.deepEqual(plain([...catalog.features, ...catalog.grantedFeatures].filter(entry => ids.includes(entry.classId) && !entry.effect)), []);
});

test('Dancer and Hunter choose their Ability with the Class (Core pp. 157, 159)', () => {
  for (const [id, name, ability] of [['dancer', 'Dancer', 'Own Tempo'], ['hunter', 'Hunter', 'Pack Hunt']]) {
    const cls = catalog.classes.find(entry => entry.id === id), issue = entry => trainer({ classes: [entry] }).classChoiceIssue(cls, entry);
    assert.equal(issue({ name }), 'Choose one Ability');
    assert.equal(issue({ name, choice: ability }), '');
  }
});

test('a Feature can ask for an Ability, stored on its own entry (Core pp. 134, 164, 169)', () => {
  const sheet = trainer({ classes: ['Rogue'] });
  for (const [id, ability] of [['rogue-underhanded-tactics', 'Cruelty'], ['musician-musical-ability', 'Soundproof'], ['travel-archive-chronicler', 'Keen Eye']]) {
    assert.equal(sheet.choiceIssue(item(id), { featureId: id }), 'Choose one Ability');
    assert.equal(sheet.choiceIssue(item(id), { featureId: id, choice: 'Guts' }), 'Choose one Ability');
    assert.equal(sheet.choiceIssue(item(id), { featureId: id, choice: ability }), '');
    const control = sheet.choiceControl(item(id), { choice: ability }, 'features', 4);
    assert.match(control, new RegExp(`data-entry="features" data-index="4" data-key="choice"[^]*value="${ability}" selected`));
  }
  assert.equal(sheet.choiceIssue(item('rogue-cutthroat'), {}), '');
  assert.equal(sheet.choiceControl(item('rogue-cutthroat'), {}, 'features', 0), '');
});

test('Musician gives its three Songs without using a slot (Core p. 164)', () => {
  const sheet = trainer({ classes: ['Musician'] }), songs = ['song-of-courage-musician', 'song-of-might-musician', 'song-of-life-musician'];
  assert.ok(songs.every(sheet.owns));
  assert.equal(sheet.classFeatureCount('musician'), 1);
  assert.ok(!songs.some(trainer({ classes: ['Dancer'] }).owns));
});

test('Push Buttons gives Demoralize, or another Edge when it is already owned (Core p. 166)', () => {
  const sheet = edges => trainer({ classes: ['Provocateur'], edges, features: ['provocateur-push-buttons'], skills: { Charm: 'Novice' } });
  const first = sheet([]);
  assert.deepEqual(open(first, 'provocateur-push-buttons'), ['demoralize'], 'its prerequisites are waived');
  first.setPick('provocateur-push-buttons', 'demoralize', 0, 'demoralize');
  assert.deepEqual(plain(first.state.edges), [{ name: 'Demoralize', grantedBy: 'provocateur-push-buttons', pick: 'demoralize' }]);
  assert.deepEqual(plain(first.pickIssues()), []);
  const other = open(sheet(['Demoralize']), 'provocateur-push-buttons');
  assert.ok(other.includes('charmer') && !other.includes('demoralize'));
  assert.ok(!other.includes('basic-martial-arts'), 'the prerequisites of another Edge must be met');
});

test('a Feature lists the Moves it teaches', () => {
  const movesOf = id => (catalog.relations.grants[id] || []).filter(grant => grant.move).map(grant => catalog.moves.find(move => move.id === grant.move).name);
  const taught = classId => plain(catalog.features.filter(entry => entry.classId === classId).flatMap(entry => movesOf(entry.id)));
  assert.deepEqual(taught('tumbler').sort(), ['Acrobatics', 'Aerial Ace', 'Bounce', 'Splash']);
  assert.deepEqual(taught('rogue').length, 6);
  // The effect keeps the printed spelling, the list uses the name of the Move itself.
  const printed = { 'Double Edge': 'Double-Edge', 'Faint Attack': 'Feint Attack', 'Tri-Attack': 'Tri Attack' }, spelled = text => Object.entries(printed).reduce((result, [from, to]) => result.replace(from, to), text);
  for (const entry of catalog.features.filter(feature => /^You learn the Moves /.test(feature.effect))) {
    assert.equal(spelled(entry.effect.split('.')[0]), `You learn the Moves ${movesOf(entry.id).join(' and ')}`.split('.')[0]);
  }
});
