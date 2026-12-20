'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const window = {};
for (const file of ['catalog.js', 'capability-engine.js', 'skill-edge-engine.js']) {
  vm.runInNewContext(read(file), { window });
}
const { PTUCapabilityEngine: engine, PTUSkillEdgeEngine: skillEngine, PTU_CATALOG: catalog } = window;
const edge = name => {
  const item = catalog.edges.find(entry => entry.name === name);
  assert.ok(item, `missing Edge: ${name}`);
  return item;
};
const calculate = (ranks, ...edges) => ({ ...engine.calculate(ranks, edges.map(edge)) });
const lisa = { Athletics: 4, Acrobatics: 3, Combat: 2, Survival: 2 };

test('matches the Core p. 16 example and rounds down', () => {
  assert.deepEqual(calculate(lisa), { power: 5, highJump: 0, longJump: 1, overland: 6, swim: 3, throwing: 8 });
});

test('untrained Trainers have the default Overland of 5', () => {
  assert.deepEqual(calculate({ Athletics: 2, Acrobatics: 2, Combat: 2 }),
    { power: 4, highJump: 0, longJump: 1, overland: 5, swim: 2, throwing: 6 });
});

test('Power and High Jump use the Core p. 16 rank thresholds', () => {
  assert.equal(calculate({ Athletics: 3, Acrobatics: 2, Combat: 3 }).power, 5);
  assert.equal(calculate({ Athletics: 3, Acrobatics: 2, Combat: 4 }).power, 6);
  assert.deepEqual([3, 4, 5, 6].map(rank => calculate({ Athletics: 2, Acrobatics: rank, Combat: 2 }).highJump), [0, 1, 1, 2]);
});

test('Capability Edges add their Core pp. 55-56 bonuses only to the named values', () => {
  const base = calculate(lisa);
  assert.deepEqual(calculate(lisa, 'Power Boost'), { ...base, power: base.power + 2 });
  assert.deepEqual(calculate(lisa, 'Acrobat'), { ...base, highJump: base.highJump + 1, longJump: base.longJump + 1 });
  assert.deepEqual(calculate(lisa, 'Swimmer'), { ...base, swim: base.swim + 2 });
  assert.deepEqual(calculate(lisa, 'Throwing Masteries'), { ...base, throwing: base.throwing + 2 });
});

test('Traveler substitutes Survival and never lowers a value', () => {
  assert.deepEqual(calculate({ Athletics: 2, Acrobatics: 3, Combat: 2, Survival: 6 }, 'Traveler'),
    { power: 5, highJump: 2, longJump: 3, overland: 7, swim: 3, throwing: 6 });
  assert.deepEqual(calculate(lisa, 'Traveler'), calculate(lisa));
});

test('Virtuoso makes a Master Skill count as Rank 8 for Capabilities, not for its dice', () => {
  const levels = { Virtuoso: 20 }, skills = { Athletics: 'Master', Acrobatics: 'Master', Combat: 'Untrained' };
  const virtuoso = (skillName, level = 20) => ({ name: 'Virtuoso', skillName, level });
  const run = (edges, level = 20) => skillEngine.calculate(skills, edges, level, levels);
  const both = run([virtuoso('Athletics'), virtuoso('Acrobatics')]);
  assert.equal(both.effectiveRanks.Athletics, 'Master');
  assert.deepEqual(calculate(run([]).effectRanks), { power: 5, highJump: 2, longJump: 3, overland: 9, swim: 4, throwing: 10 });
  assert.deepEqual(calculate(both.effectRanks), { power: 5, highJump: 2, longJump: 4, overland: 11, swim: 5, throwing: 12 });
  assert.match(run([virtuoso('Athletics'), virtuoso('Athletics')]).issues[1], /already applies to Athletics/);
  assert.match(run([virtuoso('Combat')]).issues[0], /Requires Combat at Master Rank/);
  assert.match(run([virtuoso()]).issues[0], /Choose a Skill/);
  const early = run([virtuoso('Athletics')], 19);
  assert.match(early.issues[0], /Trainer Level 20/);
  assert.equal(early.effectRanks.Athletics, 6);
});

test('Scholar grants +1 to the Core p. 56 Skills', () => {
  const skills = ['General Education', 'Medicine Education', 'Occult Education', 'Pokémon Education', 'Technology Education', 'Survival', 'Athletics']
    .map(name => [name, ['Survival', 'Athletics'].includes(name) ? 'Body' : 'Mind']);
  const owned = [{ name: 'Scholar' }, { name: 'Categoric Inclination', skillCategory: 'Mind' }];
  const { bonuses } = skillEngine.calculateBonuses(owned, 1, skills, catalog.edges);
  assert.equal(bonuses.Survival, 1);
  assert.equal(bonuses['Occult Education'], 2);
  assert.equal(bonuses.Athletics, undefined);
});

test('declared Capability data uses known keys', () => {
  for (const item of [...catalog.edges, ...catalog.features, ...catalog.grantedFeatures]) {
    for (const key of Object.keys(item.capabilityBonuses || {})) assert.ok(engine.CAPABILITIES.includes(key), `${item.name}: ${key}`);
  }
});

test('the sheet passes effective ranks and acquired Edges, and refreshes the Skill Matrix', () => {
  const app = require('./helpers/app-source.js');
  const start = app.indexOf('function trainerCapabilities(');
  const source = app.slice(start, app.indexOf('function renderDerived(', start));
  const context = {
    window,
    state: { edges: [{ name: 'power boost' }, { name: 'Power Boost' }, { name: 'Custom Edge' }, { name: 'Fast' }] },
    effectRanks: () => lisa,
    catalogFor: type => [...catalog[type], { name: 'Fast', capabilityPerEvasion: { overland: { evasion: 'speed', divisor: 3, max: 2 } } }],
    effectiveStats: () => ({ Defense: 5, 'Special Defense': 5, Speed: 15 }),
    ownedFeatureIds: () => new Set(['plains-runner-survivalist']),
    equipmentEffects: () => ({ capabilityBonuses: { throwing: 1 }, evasion: 0 }),
    trainerAbilities: () => new Map(),
    trainerMoves: () => new Map([[catalog.moves.find(move => move.id === 'splash'), ['Aerialist']]]),
    listFeature: id => catalog.grantedFeatures.find(item => item.id === id)
  };
  vm.runInNewContext(`${source};result=trainerCapabilities();`, context);
  assert.equal(context.result.power, 7, 'a duplicated Edge applies once');
  assert.equal(context.result.overland, window.PTUCapabilityEngine.calculate(lisa).overland + 3, 'owned Features count too, and the Speed Evasion of 3');
  assert.equal(context.result.longJump, window.PTUCapabilityEngine.calculate(lisa).longJump + 1, 'and so do known Moves');
  assert.equal(context.result.throwing, window.PTUCapabilityEngine.calculate(lisa).throwing + 1, 'and equipped gear');
  assert.match(app, /function refreshPrerequisiteViews\(\)\{[^}]*renderSkills\(\)/);
});
