'use strict';

// Reference rules: the 17 Skills, tags, frequencies and the Roles of the Classes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { catalog } = require('./helpers/prerequisites.js');

require('../version-engine.js');
const app = require('./helpers/app-source.js');
const explained = (kind, value) => [...catalog.rules].filter(rule => rule.explains?.[kind] && new RegExp(rule.explains[kind]).test(value)).map(rule => rule.name);

test('the 17 Skills have their rules, and the Edges of their page', () => {
  const groups = category => [...catalog.skills].filter(skill => skill.category === category).length;
  assert.deepEqual(['Body', 'Mind', 'Spirit'].map(groups), [6, 7, 4]);
  for (const skill of catalog.skills) assert.ok(skill.effect.startsWith(`${skill.name} is a ${skill.category} Skill`), skill.name);
  const skills = vm.runInNewContext(`${require('./helpers/app-functions.js').declaration('SKILLS')};JSON.stringify(SKILLS)`);
  assert.equal(skills, JSON.stringify([...catalog.skills].map(({ name, category }) => [name, category])), 'the sheet has the same Skills');
  assert.deepEqual([...catalog.skills.find(skill => skill.name === 'Survival').edges], ['apricorn-balls', 'green-thumb', 'traveler', 'paleontologist', 'survival-drive']);
});

test('every tag and frequency printed on an element has its rule', () => {
  const features = [...catalog.features, ...catalog.grantedFeatures];
  // Arrays of the catalogue come from another context, so they are copied before being compared.
  const tags = new Set(features.flatMap(feature => [...feature.tags || []])), moves = new Set([...catalog.moves].filter(move => !move.placeholder).map(move => move.frequency));
  const frequencies = new Set([...features, ...catalog.edges].map(item => item.activation).filter(Boolean));
  // The books use these without a definition on pp. 57-58 or 337.
  assert.deepEqual([...tags].filter(tag => explained('tag', tag).length !== 1), ['Special']);
  assert.deepEqual([...frequencies].filter(value => explained('frequency', value).length !== 1 && !value.startsWith('Special')), []);
  assert.deepEqual([...moves].filter(value => explained('moveFrequency', value).length !== 1), ['See Text']);
  assert.deepEqual(explained('frequency', 'Drain 1 AP – Extended Action'), ['Drain X AP']);
  assert.deepEqual(explained('tag', 'Ranked 3'), ['[Ranked X]']);
});

test('the Roles of each Class share five points (Core p. 66)', () => {
  for (const item of catalog.classes) assert.equal(Object.values(item.roles).reduce((total, points) => total + points, 0), 5, item.name);
  const roles = name => ({ ...catalog.classes.find(item => item.name === name).roles });
  assert.deepEqual(roles('Researcher'), { Crafting: 2, 'Passive Pokémon Support': 1, 'Travel and Investigation': 1, 'Trainer Combat': 1 });
  assert.deepEqual(roles('Wind Runner'), { 'Trainer Combat': 3, 'Travel and Investigation': 2 });
});

test('the rules about Pokémon and the optional rules are in full text (Core pp. 200-201, 468-469, 496)', () => {
  const rule = id => catalog.rules.find(item => item.id === id), ids = ['nature-and-flavors', 'pokemon-abilities', 'pokemon-moves', 'pokemon-capabilities', 'pokemon-skills', 'type-changes'];
  for (const id of ids) assert.equal(rule(id).group, 'Managing Pokémon', id);
  assert.equal(catalog.rules.filter(item => item.group === 'Optional Rules').map(item => item.name).join(' | '), 'Baby Template | Ground Attacks + Flying Types | Narrative Frequency | Limited Combat Stage Moves');
  for (const level of ['before', 'after']) assert.equal(rule('type-changes').items.find(item => item.name.endsWith(level)).text.split(' · ').length, 13);
});

test('the RULES dialog lists every reference rule and Skill once', () => {
  const source = require('./helpers/app-functions.js').withCalls(['referenceMarkup', 'rulesVersionMarkup'], ['catalogFor', 'preferredRules']);
  const context = vm.createContext({ catalogFor: type => catalog[type] || [], esc: value => String(value ?? ''), rulesCatalog: catalog, state: { rulesVersion: 'base' }, preferredRules: () => '', window: { PTUVersionEngine: globalThis.PTUVersionEngine } });
  const markup = vm.runInContext(`${source};referenceMarkup()`, context);
  assert.equal(markup.split('<details').length - 1, catalog.rules.length + catalog.skills.length);
  assert.match(markup, /<option value="base" selected>Core 1\.05 \+ Game of Throhs<\/option><option value="homebrew" >Homebrew<\/option>/, 'it lets the player choose the rules version');
  assert.ok(markup.includes('1/10th of your Maximum Hit Points'));
  assert.doesNotMatch(markup, /<optgroup/);
  context.rulesCatalog = { versions: [{ id: 'base', name: 'Base' }, { id: 'mine', name: 'Mine', author: 'Ann & Bob', from: 'base' }, { id: 'next', name: 'Next' }] };
  assert.match(vm.runInContext('rulesVersionMarkup()', context), /Base<\/option><option value="next" >Next<\/option>\s*<optgroup label="Custom versions"><option value="mine" >Mine<\/option><\/optgroup>/);
  assert.doesNotMatch(vm.runInContext('rulesVersionMarkup()', context), /CREATED BY/);
  context.state.rulesVersion = 'mine';
  assert.match(vm.runInContext('rulesVersionMarkup()', context), /CREATED BY[\s\S]*Ann & Bob/);
});
