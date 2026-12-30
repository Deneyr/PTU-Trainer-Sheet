'use strict';

// The comparison of the reference site (documentation/data, never committed) runs here on a small invented copy of its format.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { tokens, compareEntries, similarity } = require('../scripts/reference/compare.js');
const { KINDS, READERS } = require('../scripts/reference/read-reference.js');
const { compareReference } = require('../scripts/compare-reference.js');
const { wordDiff, kindPage } = require('../scripts/reference/report.js');
const catalog = require('../catalog.json');

const own = (list, id) => catalog[list].find(item => item.id === id);
const entry = fields => ({ fields });

test('the presentation of a text is not a change, its figures and signs are', () => {
  const same = (from, to) => compareEntries(entry({ Effect: from }), entry({ Effect: to })).status;
  assert.equal(same('The target’s Speed – halved.', "the target's speed - halved"), 'presentation');
  assert.equal(same('becomes [[status:Rage]](Enraged)', 'becomes Enraged'), 'same');
  assert.equal(same('[[keyword:Dash]], 1 Target', 'Dash, 1 Target'), 'same');
  assert.equal(same('¼ of 1,500', '1/4 of 1500'), 'presentation');
  assert.equal(same('None', ''), 'same');
  for (const [from, to] of [['+5 damage', '-5 damage'], ['DC 16', 'DC 16+'], ['1.5 m', '15 m'], ['3d6-1', '3d6'], ['2 Ticks', '3 Ticks']]) assert.equal(same(from, to), 'changed', `${from} / ${to}`);
  assert.deepEqual(tokens('50.0% .3m 1.50 05'), ['50%', '0.3', 'm', '1.5', '5']);
});

test('lists compare what they hold, not their order', () => {
  const { status, changes } = compareEntries(entry({ Moves: ['1 Tackle', '5 Ember'] }), entry({ Moves: ['5 Ember', '3 Tackle'] }));
  assert.equal(status, 'changed');
  assert.deepEqual(changes, [{ field: 'Moves', removed: ['1 Tackle'], added: ['3 Tackle'] }]);
  assert.equal(compareEntries(entry({ Diet: ['Omnivore', 'Herbivore'] }), entry({ Diet: ['Herbivore', 'Omnivore'] })).status, 'same');
  assert.ok(similarity('gain two Ticks of Hit Points', 'gain three Ticks of Hit Points') > 0.8);
});

test('the report shows the words that change, and escapes the rest', () => {
  assert.equal(wordDiff('lose one Tick', 'lose two Ticks'), 'lose <del>one</del><ins>two</ins> <del>Tick</del><ins>Ticks</ins>');
  assert.equal(wordDiff('<b>', '<b>'), '&lt;b&gt;');
});

// A copy of the site with only what a test needs.
function site(t, files) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ptu-reference-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const lists = new Set(['ability', 'species']);
  for (const { kind, core, homebrew = [], other = [] } of KINDS) for (const file of [...core, ...homebrew, ...other]) {
    fs.mkdirSync(path.dirname(path.join(directory, file)), { recursive: true });
    fs.writeFileSync(path.join(directory, file), JSON.stringify(files[file] || (lists.has(kind) ? [] : {})));
  }
  const { kinds, links } = compareReference(directory, { ...catalog, abilities: [...catalog.abilities, { id: 'named-only', name: 'Named Only', placeholder: true, sourcePage: '1' }] });
  return { links, rows: kind => kinds.find(item => item.kind === kind).rows, row: (kind, name) => kinds.find(item => item.kind === kind).rows.find(item => item.name === name && item.base.status !== 'missing'), kinds };
}
const ability = (id, changes = {}) => { const { name, activation, trigger, target, effect } = own('abilities', id); return { Name: name, Frequency: activation, Trigger: trigger, Target: target, Effect: effect, ...changes }; };

test('each entry is placed against the core of the site and against our base', t => {
  const { row, rows, kinds } = site(t, {
    'abilities/abilities_core.json': [ability('blaze'), ability('guts', { Effect: 'An erratum.' }), ability('levitate'), { Name: 'Removed', Frequency: 'Static', Effect: 'Old text' }, { Name: 'Named Only', Frequency: 'Static', Effect: 'Its rules' }],
    'abilities/abilities_homebrew.json': [ability('blaze'), ability('guts', { Effect: 'An erratum.' }), ability('levitate', { Effect: 'Another text.' }), { Name: 'Invented', Frequency: 'Static', Effect: 'New text' }, { Name: 'Named Only', Frequency: 'Static', Effect: 'Its rules' }]
  });
  const place = name => { const { change, base } = row('ability', name); return [change, base.status]; };
  assert.deepEqual(place('Blaze'), ['same', 'same']);
  assert.deepEqual(place('Guts'), ['same', 'changed'], 'the core of the site isn’t our base');
  assert.equal(row('ability', 'Guts').base.changes[0].origin, 'core');
  assert.deepEqual(place('Levitate'), ['changed', 'changed']);
  assert.equal(row('ability', 'Levitate').base.changes[0].origin, 'homebrew');
  assert.deepEqual(place('Invented'), ['added', 'new']);
  assert.deepEqual(place('Removed'), ['removed', 'new']);
  assert.deepEqual(place('Named Only'), ['same', 'placeholder']);
  assert.ok(rows('ability').some(item => item.name === 'Overgrow' && item.base.status === 'missing'), 'what only we have is listed');
  const html = kindPage(kinds.find(item => item.kind === 'ability'));
  assert.ok(html.includes('Invented') && !html.includes('<strong>Blaze</strong>'), 'what is the same everywhere isn’t shown');
});

test('a Feature is found through its Class, its specialization and what it is printed under', t => {
  const type = option => ({ Name: option, features: [{ Name: 'Type Refresh', Tags: '[Branch][Orders]', Prerequisites: `Type Ace (${option})`, Frequency: '2 AP — Standard Action', Target: 'Your Pokémon', Effect: `Refreshes ${option}-Type Moves.` }] });
  const song = { Name: 'Song of Life', Frequency: '1 AP – Special', Trigger: 'Song', Effect: 'x' };
  const classes = { 'Type Ace': { Name: 'Type Ace', category: 'x', source: 'Core', branches: [type('Bug'), type('Fire')] }, Musician: { Name: 'Musician', category: 'x', source: 'Core', branches: [{ Name: 'Default', features: [{ Name: 'Musician', Tags: '[Class]', Effect: 'x', 'Song of Life': song }, { Name: 'Songs', recipes: [] }] }] } };
  const moved = JSON.parse(JSON.stringify(classes)), features = moved.Musician.branches[0].features;
  delete features[0]['Song of Life']; features[1].recipes.push(song);
  const { row, rows } = site(t, { 'features/features_core.json': classes, 'features/features_homebrew.json': moved });
  assert.deepEqual(row('feature', 'Type Refresh').base.options, ['Bug', 'Fire'], 'one row for both options');
  assert.equal(row('feature', 'Type Refresh').base.id, 'type-ace-type-refresh');
  assert.equal(row('feature', 'Song of Life').change, 'same', 'listed elsewhere, not changed');
  assert.ok(!rows('feature').some(item => item.name === 'Songs'), 'a title with nothing of its own isn’t an entry');
});

test('a Move made for the homebrew keeps its model, and unknown names are reported', t => {
  const charizard = own('species', 'charizard'), move = (name, rest = {}) => ({ Move: name, Type: 'Fire', ...rest });
  const record = moves => ({
    Species: 'Charizard', Number: 6, 'Base Stats': charizard.baseStats, 'Basic Information': { Type: charizard.types, 'Basic Ability 1': 'Blaze', 'High Ability': 'Nowhere' }, Evolution: [], Capabilities: ['Overland 6', 'Mountable 1'], Skills: charizard.skills,
    'Other Information': { 'Size Information': {}, Genders: '87.5% Male / 12.5% Female' }, Moves: { 'Level Up Move List': moves }
  });
  const { row, links } = site(t, {
    'moves/moves_homebrew.json': { 'Crush* [Dizzy Punch]': { Type: 'Normal', Effect: 'x' }, Ember: { Type: 'Fire', Effect: 'x' } },
    'pokedex/core/pokedex_core.json': [record([move('Ember', { Level: 7 })])],
    'pokedex/homebrew/pokedex_core.json': [record([move('Ember', { Level: 5, Tags: ['Legacy', 'X/Y'] }), move('Crush* [Dizzy Punch]', { Level: 'Evo' })])]
  });
  assert.equal(row('move', 'Crush').model, 'Dizzy Punch');
  const changes = Object.fromEntries(row('species', 'Charizard').changes.map(change => [change.field, change]));
  assert.deepEqual(changes['Level Up Moves'], { field: 'Level Up Moves', removed: ['7 Ember'], added: ['5 Ember', 'Evo Crush'] });
  assert.deepEqual(changes['Level Up: Legacy'].added, ['5 Ember (X/Y)']);
  assert.deepEqual(links.filter(link => link.kind !== 'Capabilities').map(link => link.name).sort(), ['Blaze', 'Nowhere']);
});

test('a Move written as a plain name keeps its Heart Scale mark apart', () => {
  const [species] = READERS.species([{
    Species: 'Bisharp', 'Base Stats': { HP: 7 }, 'Basic Information': { Type: ['Dark', 'Steel'] }, Evolution: [], Capabilities: [], Skills: {},
    'Other Information': { Genders: '50.0% Male / 50.0% Female' }, Moves: { 'TM/Tutor Moves List': ['Brick Break (N)', 'Dig'] }
  }]);
  assert.deepEqual([species.fields['TM/Tutor Moves'], species.fields['Heart Scale Moves']], [['Brick Break', 'Dig'], ['Brick Break']]);
});

test('a species is read the same from the older and the latest releases of the site', () => {
  const record = (abilities, stage, lists) => ({
    Species: 'Basculin', Number: 550, 'Base Stats': { HP: 7 }, 'Basic Information': { Type: ['Water'], ...abilities }, Evolution: [{ [stage]: 1, Species: 'Basculin', Condition: '' }],
    'Other Information': { 'Size Information': {}, Genders: 'Any', ...lists }, Capabilities: [], Skills: {}, Moves: {}
  });
  const older = record({ 'Basic Ability 1': 'Reckless', 'Adv Ability 1': 'Sniper', 'Adv Ability 2 (Red)': 'Rattled', 'Adb Ability 2': ['Adaptability', 'Mold Breaker'], 'High Ability': 'None' }, 'Stade', { Diet: 'Carnivore, Filter Feeder', Habitat: 'Ocean', 'Egg Groups': 'Water 1 / Water 2' });
  const latest = record({ Abilities: { Basic: ['Reckless'], Advanced: ['Sniper', ['Rattled', 'Adaptability', 'Mold Breaker']], High: ['None'] } }, 'Stage', { Diet: ['Carnivore', 'Filter Feeder'], Habitat: ['Ocean'], 'Egg Groups': ['Water 1', 'Water 2'] });
  const [before, after] = READERS.species([older, latest]);
  assert.deepEqual(after, before);
  assert.deepEqual(after.fields['Advanced Abilities'], ['Sniper', 'Rattled', 'Adaptability', 'Mold Breaker']);
});
