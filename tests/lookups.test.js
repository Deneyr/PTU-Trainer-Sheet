'use strict';

// The lookups of the catalogue and the Skill Ranks are kept between two calls, for speed: they must give what a search
// of the whole list gives, and change as soon as what they depend on changes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { withCalls } = require('./helpers/app-functions.js');

const window = {};
for (const file of ['catalog.js', 'version-engine.js', 'prerequisite-engine.js', 'skill-edge-engine.js']) {
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
}
const catalog = window.PTU_CATALOG, homebrew = window.PTUVersionEngine.catalogAt(catalog, 'homebrew');
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

// The lookups, with the catalogue of a rules version that the test can change.
function lookups(rules = catalog) {
  const context = { rules, catalogFor: type => context.rules[type] || [] };
  const names = ['listFeature', 'listElement', 'classOf', 'namedItem'];
  return Object.assign(context, vm.runInNewContext(`${withCalls(names, ['catalogFor'])}\n({ ${names} })`, context));
}

test('a lookup by id or by name finds what a search of the whole list finds', () => {
  const page = lookups();
  for (const feature of [...catalog.features, ...catalog.grantedFeatures]) {
    assert.equal(page.listFeature(feature.id), [...catalog.features, ...catalog.grantedFeatures].find(({ id }) => id === feature.id));
  }
  for (const move of catalog.moves) {
    assert.equal(page.listElement('move', { id: move.id }), move);
    assert.equal(page.listElement('move', { name: ` ${move.name.toUpperCase()} ` }), catalog.moves.find(({ name }) => sameName(name, move.name)));
  }
  for (const cls of catalog.classes) assert.equal(page.classOf({ name: cls.name.toLowerCase() }), cls);
  for (const edge of catalog.edges) assert.equal(page.namedItem('edges', { name: edge.name }), edge);
  assert.equal(page.listFeature(''), undefined);
  assert.equal(page.listElement('move', { id: 'no-such-move' }), undefined);
  assert.equal(page.classOf({ name: '' }), undefined);
  assert.equal(page.classOf(undefined), undefined);
});

test('the first element of an id or a name wins, as with a search of the list', () => {
  const page = lookups({ moves: [{ id: 'a', name: 'First' }, { id: 'a', name: 'Second' }, { id: 'b', name: ' first ' }] });
  assert.equal(page.listElement('move', { id: 'a' }).name, 'First');
  assert.equal(page.listElement('move', { name: 'FIRST' }).id, 'a');
});

test('the lookups follow the rules version of the Trainer', () => {
  const page = lookups(), species = homebrew.species.find(({ id }) => !catalog.species.some(own => own.id === id));
  assert.equal(page.listElement('species', { id: species.id }), undefined);
  page.rules = homebrew;
  assert.equal(page.listElement('species', { id: species.id }), species);
  assert.equal(page.listElement('species', { name: species.name }), species);
});

// skillEdgeEffects() and rank(), for a Trainer the test changes as it goes.
function ranks() {
  const state = { level: 1, skills: { Athletics: 'Untrained', Acrobatics: 'Untrained', Charm: 'Untrained' }, edges: [] };
  const context = {
    state, rulesCatalog: catalog, RANKS: ['Pathetic', 'Untrained', 'Novice', 'Adept', 'Expert', 'Master'],
    window: { ...window, PTU_CATALOG: catalog }, catalogFor: type => context.window.PTU_CATALOG[type] || []
  };
  return Object.assign(context, vm.runInNewContext(`${withCalls(['rank'], Object.keys(context))}\n({ rank })`, context));
}

test('the Skill Ranks change as soon as the Skills, the Edges, the Level or the rules version change', () => {
  const page = ranks(), { state } = page;
  assert.equal(page.rank('Athletics'), 2);
  state.skills.Athletics = 'Novice';
  assert.equal(page.rank('Athletics'), 3, 'a Skill changed in place');
  state.edges.push({ name: 'Adept Skills', skillName: 'Athletics' });
  assert.equal(page.rank('Athletics'), 3, 'Adept Skills asks for Level 2');
  state.level = 2;
  assert.equal(page.rank('Athletics'), 4, 'the Level');
  state.edges[0].skillName = 'Acrobatics';
  assert.equal(page.rank('Athletics'), 3, 'an Edge changed in place');
  state.skills.Acrobatics = 'Novice';
  assert.equal(page.rank('Acrobatics'), 4);
  page.window.PTU_CATALOG = { ...catalog, edges: catalog.edges.filter(({ name }) => name !== 'Adept Skills') };
  assert.equal(page.rank('Acrobatics'), 3, 'an Edge out of the rules of the Trainer gives nothing');
});
