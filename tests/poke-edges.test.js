'use strict';

// Poké Edges (Core pp. 204–205). Game of Throhs has none.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { trainer } = require('./helpers/prerequisites.js');

require('../prerequisite-engine.js');
const engine = globalThis.PTUPrerequisiteEngine;
const { pokeEdges, pokeEdgeRules, relations } = JSON.parse(fs.readFileSync('catalog.json', 'utf8'));
const byId = id => pokeEdges.find(edge => edge.id === id);

test('the 20 Poké Edges are there, by category and cost', () => {
  const names = category => pokeEdges.filter(edge => edge.category === category).map(edge => edge.name);
  assert.deepEqual(pokeEdgeRules.categories.map(({ name }) => [name, names(name).length]), [['Stat and Skill', 5], ['Ability and Move', 4], ['Capability', 11]]);
  assert.deepEqual(pokeEdges.filter(edge => edge.tutorPoints !== 1).map(edge => [edge.name, edge.tutorPoints]), [['Realized Potential', 2], ['Ability Mastery', 3], ['Aura Pulse', 2]]);
  assert.deepEqual(pokeEdges.filter(edge => edge.repeatable || edge.maxTimes).map(edge => [edge.id, edge.maxTimes || 'any']), [
    ['skill-improvement', 'any'], ['accuracy-training', 3], ['underdogs-lessons', 3], ['capability-training', 'any'], ['advanced-mobility', 'any'], ['basic-ranged-attacks', 'any']
  ]);
  assert.match(pokeEdgeRules.effect, /it is removed and the Tutor Points refunded/);
});

test('their prerequisites are structured, and left to review while Pokémon are not tracked', () => {
  const check = conditions => engine.evaluate({ all: conditions }, {});
  assert.deepEqual(check(relations.requires['basic-ranged-attacks']).review, ['Pokémon Level 20', 'Firestarter, Fountain, Freezer, Guster, Materializer or Zapper Capability']);
  assert.deepEqual(check(relations.requires['aura-pulse-poke-edge']).review, ['Pokémon Level 30', 'Aura Reader Capability', 'a Trainer with the Aura Pulse Capability']);
  assert.deepEqual(check(relations.requiresByRank['mixed-sweeper'][2]).review, ['Pokémon Level 20', '10 Level-Up Stat Points in Attack', '10 Level-Up Stat Points in Special Attack']);
  for (const { id } of pokeEdges) for (const list of [relations.requires[id] || [], ...Object.values(relations.requiresByRank[id] || {})]) if (list.length) assert.equal(check(list).unknown, true, id);
  assert.equal(engine.requiredLevel({ all: relations.requires['ability-mastery'] }), 1, 'a Pokémon Level is not a Trainer Level');
});

test('Empowered Development and Pusher show the Poké Edges they give, and the Trainer gains none', () => {
  const given = id => relations.grants[id].map(grant => [grant.pokeEdge, Boolean(grant.ifQualified)]);
  assert.deepEqual(given('empowered-development-mentor'), [['skill-improvement', false], ['advanced-mobility', false], ['capability-training', false]]);
  assert.equal(given('researcher-pusher').length, 9);
  assert.ok(given('researcher-pusher').every(([id, qualified]) => byId(id).category === 'Capability' && qualified));
  const sheet = trainer({ classes: ['Mentor'], features: ['empowered-development-mentor', 'researcher-pusher'] });
  assert.deepEqual([...sheet.ownedFeatureIds()].filter(id => byId(id) || !id), []);
  assert.equal(sheet.elementsOf('pokeEdge', { id: 'researcher-pusher' })[1].element.name, 'Aura Pulse');
});
