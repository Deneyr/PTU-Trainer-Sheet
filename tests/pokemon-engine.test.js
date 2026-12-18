'use strict';

// Level, Stats, Hit Points and places of the Pokémon (Core pp. 198-203).
const test = require('node:test');
const assert = require('node:assert/strict');
const { catalog } = require('./helpers/prerequisites.js');

require('../pokemon-engine.js');
require('../version-engine.js');
const engine = globalThis.PTUPokemonEngine;
const species = name => catalog.species.find(entry => entry.name === name);
const nature = name => catalog.natures.find(entry => entry.name === name);
const statPoints = (...values) => Object.fromEntries(engine.STATS.map((name, index) => [name, values[index]]));
const totals = stats => engine.STATS.map(name => stats[name].total);
const bases = stats => engine.STATS.map(name => stats[name].base);

test('the 36 Natures raise and lower each pair of Stats once (Core p. 199)', () => {
  assert.equal(catalog.natures.length, 36);
  assert.equal(new Set(catalog.natures.map(({ raise, lower }) => `${raise}|${lower}`)).size, 36);
  assert.deepEqual(engine.natureChanges(nature('Brave')), { Attack: 2, Speed: -2 });
  assert.deepEqual(engine.natureChanges(nature('Cuddly')), { HP: 1, Attack: -2 });
  for (const name of ['Composed', 'Hardy', 'Docile', 'Bashful', 'Quirky', 'Serious']) assert.deepEqual(engine.natureChanges(nature(name)), {}, name);
  assert.equal(engine.rollNature(catalog.natures, () => 0).name, 'Cuddly');
  assert.equal(engine.rollNature(catalog.natures, () => 0.999).name, 'Serious');
});

test('the Level comes from the total Experience (Core p. 203)', () => {
  const chart = catalog.experienceChart;
  assert.equal(Object.keys(chart).length, 100);
  for (const [experience, level] of [[0, 1], [9, 1], [10, 2], [189, 13], [190, 14], [20554, 99], [20555, 100], [999999, 100]]) assert.equal(engine.levelFor(chart, experience), level, `${experience} Experience`);
  for (let level = 1; level <= 100; level++) assert.equal(engine.levelFor(chart, engine.experienceFor(chart, level)), level);
  assert.deepEqual(engine.progress(chart, 205), { level: 14, from: 190, next: 220, ratio: 0.5 });
  assert.deepEqual(engine.progress(chart, 20555), { level: 100, from: 20555, next: null, ratio: 1 });
});

test('the sample builds of the book are legal and have its Hit Points (Core pp. 199, 207-209)', () => {
  const builds = [
    ['Charmander', undefined, 5, [2, 3, 2, 3, 2, 3], [6, 8, 6, 9, 7, 10]],
    ['Charmander', undefined, 5, [0, 0, 0, 7, 0, 8], [4, 5, 4, 13, 5, 15]],
    ['Venusaur', 'Composed', 30, [11, 0, 7, 10, 10, 2], [19, 8, 15, 20, 20, 10], 97],
    ['Venusaur', 'Impish', 30, [12, 0, 11, 0, 15, 2], [20, 8, 21, 8, 25, 10], 100]
  ];
  for (const [name, natureName, level, points, expected, hitPoints] of builds) {
    const stats = engine.stats({ baseStats: species(name).baseStats, nature: nature(natureName), statPoints: statPoints(...points) });
    assert.deepEqual(totals(stats), expected, name);
    assert.deepEqual(engine.relationProblems(stats), [], name);
    assert.equal(points.reduce((sum, value) => sum + value, 0), engine.statPoints(level));
    if (hitPoints) assert.equal(engine.hitPoints(level, stats.HP.total), hitPoints);
  }
});

test('Base Relations: a higher Base Stat stays strictly higher, and equal ones are free', () => {
  const problems = (...points) => engine.relationProblems(engine.stats({ baseStats: species('Charmander').baseStats, statPoints: statPoints(...points) }));
  assert.deepEqual(problems(0, 2, 0, 0, 0, 0), [{ higher: 'Special Attack', lower: 'Attack' }, { higher: 'Speed', lower: 'Attack' }]);
  assert.deepEqual(problems(0, 1, 0, 0, 0, 0), [{ higher: 'Special Attack', lower: 'Attack' }], 'the same value breaks the order too');
  assert.deepEqual(problems(0, 0, 0, 0, 0, 0), []);
});

test('a Nature never lowers a Base Stat under 1, and Vitamins are added after it (Core pp. 198, 202)', () => {
  const stats = engine.stats({ baseStats: statPoints(1, 2, 5, 5, 5, 5), nature: nature('Bold'), raised: { Attack: 2 } });
  assert.deepEqual(bases(stats), [1, 3, 7, 5, 5, 5]);
  assert.equal(engine.stats({ baseStats: statPoints(1, 5, 5, 5, 5, 5), nature: nature('Desperate') }).HP.base, 1);
  assert.deepEqual([...catalog.items].filter(item => item.baseStat).map(item => item.baseStat).sort(), [...engine.STATS].sort());
});

test('Abilities, Evasion and Injuries', () => {
  assert.deepEqual([1, 19, 20, 39, 40, 100].map(engine.abilitySlots), [1, 1, 2, 2, 3, 3]);
  assert.deepEqual(engine.evasion({ Defense: 4, 'Special Defense': 25, Speed: 60 }), { physical: 0, special: 5, speed: 6 });
  // "a Pokémon with 3 injuries and 50 Max Hit Points could only heal up to 35" (Core p. 250).
  assert.equal(engine.injuredHitPoints(50, 3), 35);
  assert.equal(engine.currentHitPoints(50, { damage: 0, injuries: 3 }), 35);
  assert.equal(engine.currentHitPoints(50, { damage: 60, injuries: 3 }), -10, 'Hit Points can go under 0');
});

test('a species offers the genders it can have', () => {
  assert.deepEqual([87.5, 100, 0, 'Genderless', undefined].map(ratio => [...engine.genders(ratio)]), [['Male', 'Female'], ['Male'], ['Female'], [], ['Male', 'Female']]);
});

test('every species of both rules versions has six Base Stats', () => {
  for (const { id } of catalog.versions) for (const entry of globalThis.PTUVersionEngine.catalogAt(catalog, id).species) {
    assert.ok(engine.STATS.every(name => Number.isInteger(entry.baseStats[name])), `${id}: ${entry.name}`);
  }
});

const roster = (party, storage) => ({ pokemon: [...party, ...storage].map(id => ({ id })), party, storage });

test('a new Pokémon starts with a Loyalty of 2 and joins the party until it is full', () => {
  let current = engine.normalizeRoster();
  for (let index = 0; index < 7; index++) current = engine.add(current, { speciesId: 'eevee', speciesName: 'Eevee' });
  assert.deepEqual([current.party.length, current.storage.length], [6, 1]);
  assert.equal(new Set(current.pokemon.map(({ id }) => id)).size, 7);
  assert.equal(current.pokemon[0].loyalty, 2);
  assert.equal(engine.add(current, { speciesId: 'eevee', loyalty: 0 }).pokemon.at(-1).loyalty, 0, 'a Loyalty of 0 is kept');
  const released = engine.release(current, current.party[0]);
  assert.deepEqual([released.pokemon.length, released.party.length, released.storage.length], [6, 5, 1]);
  assert.ok(!released.pokemon.some(({ id }) => id === engine.add(released, { speciesId: 'eevee' }).pokemon.at(-1).id));
});

test('moving a Pokémon swaps with an occupied place, or takes the first free one', () => {
  const from = roster(['a', 'b'], ['c', 'd']), places = result => result && [result.party.join(''), result.storage.join('')];
  assert.deepEqual(places(engine.move(from, 'a', 'party', 1)), ['ba', 'cd']);
  assert.deepEqual(places(engine.move(from, 'd', 'storage', 0)), ['ab', 'dc']);
  assert.deepEqual(places(engine.move(from, 'c', 'party', 0)), ['cb', 'ad']);
  assert.deepEqual(places(engine.move(from, 'c', 'party', 2)), ['abc', 'd']);
  assert.deepEqual(places(engine.move(from, 'a', 'storage', 2)), ['b', 'cda']);
  for (const [id, list, index] of [['a', 'party', 0], ['a', 'party', 2], ['c', 'party', 4], ['c', 'storage', 2], ['x', 'party', 0], ['a', 'box', 0]]) assert.equal(engine.move(from, id, list, index), null, `${id} → ${list} ${index}`);
  assert.equal(engine.move(roster(['a', 'b', 'c', 'd', 'e', 'f'], ['g']), 'g', 'party', 6), null, 'six Pokémon at most');
});

test('saved or imported data is repaired: one id and one place for each Pokémon', () => {
  const { pokemon, party, storage } = engine.normalizeRoster({
    pokemon: [{ id: 'a', speciesId: 'eevee', loyalty: 9, injuries: -2, experience: '12.7', statPoints: { HP: 3, Luck: 4, Speed: -1 }, gender: 'x"', shiny: 'yes' }, { id: 'a', speciesName: 'Ditto' }, { id: '"><b>', speciesId: 'mew' }, { id: 'n' }, null, 'Eevee'],
    party: ['a', 'a', 'ghost'], storage: ['a']
  });
  assert.equal(pokemon.length, 3);
  assert.equal(new Set(pokemon.map(({ id }) => id)).size, 3);
  assert.ok(pokemon.every(({ id }) => /^[\w-]+$/.test(id)));
  assert.deepEqual([party, storage], [['a'], pokemon.slice(1).map(({ id }) => id)]);
  const [{ loyalty, injuries, experience, statPoints: points, gender, shiny }] = pokemon;
  assert.deepEqual({ loyalty, injuries, experience, points, gender, shiny }, { loyalty: 6, injuries: 0, experience: 12, points: { HP: 3 }, gender: '', shiny: false });
  assert.deepEqual(engine.normalizeRoster({ pokemon: 'x', party: 3 }), { pokemon: [], party: [], storage: [] });
  const full = engine.normalizeRoster({ pokemon: 'abcdefgh'.split('').map(id => ({ id, speciesId: 'eevee' })), party: 'abcdefgh'.split('') });
  assert.deepEqual([full.party.length, full.storage], [6, ['g', 'h']]);
});
