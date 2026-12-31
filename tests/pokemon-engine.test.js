'use strict';

// Level, Stats, Hit Points, Abilities, Moves and places of the Pokémon (Core pp. 198-203).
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

test('each Stat can go up to one point under the lowest of the Stats with a higher Base (Core p. 198)', () => {
  // Charmander: Speed 7, Special Attack 6, Attack and Special Defense 5, HP and Defense 4.
  const charmander = (...points) => engine.stats({ baseStats: species('Charmander').baseStats, statPoints: statPoints(...points) });
  const stats = charmander(0, 3, 0, 4, 0, 5), limits = engine.relationLimits(stats);
  assert.deepEqual(engine.relationTiers(stats), [{ base: 7, stats: ['Speed'] }, { base: 6, stats: ['Special Attack'] },
    { base: 5, stats: ['Attack', 'Special Defense'] }, { base: 4, stats: ['HP', 'Defense'] }]);
  assert.deepEqual(limits, {
    HP: { max: 4, by: 'Special Defense' }, Attack: { max: 9, by: 'Special Attack' }, Defense: { max: 4, by: 'Special Defense' },
    'Special Attack': { max: 11, by: 'Speed' }, 'Special Defense': { max: 9, by: 'Special Attack' }, Speed: null
  });
  // A limit says the same as the problems: at it, nothing is broken; one point more is.
  const names = ['HP', 'Attack', 'Defense', 'Special Attack', 'Special Defense'], built = [0, 3, 0, 4, 0, 5];
  for (const name of names) {
    const index = [...engine.STATS].indexOf(name), reach = extra => built.map((value, at) => at === index ? limits[name].max - stats[name].base + extra : value);
    const broken = extra => engine.relationProblems(charmander(...reach(extra))).filter(({ lower }) => lower === name).length;
    assert.deepEqual([broken(0), broken(1) > 0], [0, true], name);
  }
});

test('a freed Stat limits nothing, an inflated one has no limit, and a form of the Scene counts for nothing', () => {
  const stats = engine.stats({ baseStats: species('Charmander').baseStats, statPoints: statPoints(0, 0, 0, 0, 0, 3) });
  assert.deepEqual(engine.relationLimits(stats, { freed: { 'Special Defense': ['Attack Conflict'] } }).HP, { max: 4, by: 'Attack' }, 'Attack Conflict (Core p. 204)');
  assert.equal(engine.relationLimits(stats, { inflated: { HP: ['Stat Ace'] } }).HP, null, 'Stat Ace (Core p. 112)');
  const mega = engine.changeStats(stats, { HP: 9, Speed: -5 });
  assert.deepEqual([engine.relationProblems(mega), engine.relationLimits(mega)], [[], engine.relationLimits(stats)], 'Core p. 206');
});

test('Attack Conflict only works downwards (Core p. 204), and a Stat out of the Base Relations is free both ways', () => {
  // Charmander: Speed 7, Special Attack 6, Attack and Special Defense 5, HP and Defense 4.
  const charmander = (...points) => engine.stats({ baseStats: species('Charmander').baseStats, statPoints: statPoints(...points) });
  const freed = { freed: { 'Special Attack': ['Attack Conflict'] } }, out = { out: ['Special Attack'] };
  assert.deepEqual(engine.relationProblems(charmander(0, 0, 0, 5, 0, 0), freed), [{ higher: 'Speed', lower: 'Special Attack' }], 'Speed still holds it back');
  assert.deepEqual(engine.relationProblems(charmander(0, 1, 0, 0, 0, 0), freed), [], 'Attack may reach it');
  assert.deepEqual(engine.relationProblems(charmander(0, 2, 0, 0, 0, 0), freed), [{ higher: 'Speed', lower: 'Attack' }], 'but not Speed');
  assert.deepEqual(engine.relationProblems(charmander(0, 1, 0, 0, 0, 0), out), []);
  assert.deepEqual(engine.relationProblems(charmander(0, 0, 0, 9, 0, 0), out), []);
  assert.equal(engine.relationLimits(charmander(0, 0, 0, 0, 0, 0), out)['Special Attack'], null);
  assert.deepEqual(engine.heldBackBy(charmander(0, 0, 0, 0, 0, 0), 'Special Attack'), ['HP', 'Attack', 'Defense', 'Special Defense']);
  assert.deepEqual(engine.heldBackBy(charmander(0, 0, 0, 0, 0, 0), 'HP'), [], 'the lowest Base holds back nothing');
  assert.deepEqual(engine.heldBackBy(charmander(0, 0, 0, 0, 0, 0), 'Special Attack', freed), []);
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

test('Evasion from Abilities adds to the +6 of Stats, up to +9 (Core p. 234)', () => {
  assert.deepEqual(engine.evasion({ Defense: 10, 'Special Defense': 45, Speed: 0 }, 2), { physical: 4, special: 8, speed: 2 });
  assert.equal(engine.evasion({ Defense: 45, 'Special Defense': 0, Speed: 0 }, 5).physical, 9);
});

// One Ability at Level 1, Basic; a second at 20, Basic or Advanced; a third at 40, of any kind (Core p. 200).
test('each Ability of the species needs a slot of its Level', () => {
  const options = engine.abilityOptions(species('Charmander').abilities), known = (...ids) => ids.map(id => ({ id, choice: '' }));
  const plan = (level, ...ids) => { const { entries, open } = engine.abilityPlan(options, known(...ids), level); return [entries.filter(({ fits }) => !fits).map(({ id }) => id), open]; };
  assert.deepEqual(options.map(({ id, tier }) => `${id}:${tier}`), ['blaze:basic', 'rattled:basic', 'solar-power:advanced', 'courage:advanced', 'dodge:high']);
  assert.deepEqual(plan(1), [[], ['basic']]);
  assert.deepEqual(plan(19, 'courage'), [['courage'], ['basic']]);
  assert.deepEqual(plan(20, 'courage'), [[], ['basic']]);
  assert.deepEqual(plan(20, 'courage', 'solar-power'), [['solar-power'], ['basic']], 'the first one must be Basic');
  assert.deepEqual(plan(39, 'blaze', 'dodge'), [['dodge'], ['advanced']]);
  for (const ids of [['blaze', 'rattled', 'dodge'], ['dodge', 'courage', 'blaze'], ['blaze', 'courage', 'solar-power']]) assert.deepEqual(plan(40, ...ids), [[], []], ids.join());
  assert.deepEqual(plan(100, 'blaze', 'rattled', 'courage', 'dodge'), [['dodge'], []], 'no more than three');
  assert.deepEqual(plan(1, 'blaze', 'levitate'), [[], []], 'one given by something else uses no slot');
});

test('Abilities with a choice, or two in the same place, are separate options', () => {
  assert.ok(engine.abilityOptions(species('Umbreon').abilities).some(({ id, choice }) => id === 'type-aura' && choice === 'Dark'));
  const unfezant = Object.values(species('Unfezant').abilities).flat().find(entry => entry.options);
  assert.deepEqual(engine.abilityOptions({ basic: [unfezant] }).map(({ id, note }) => [id, note]), [...unfezant.options].map(id => [id, unfezant.note]));
});

test('a Move comes from the best list that teaches it at this Level (Core p. 200)', () => {
  const at = (level, id, family = [species('Charmander')]) => engine.moveSources(family, level).get(id);
  assert.equal(at(36, 'flamethrower').group, 'tm', 'taught until it can be learned by Level');
  assert.deepEqual(at(37, 'flamethrower'), { group: 'level', at: '37', species: 'Charmander', also: ['tm'] });
  assert.equal(at(1, 'inferno').group, 'later');
  assert.deepEqual([at(1, 'swords-dance').group, at(1, 'swords-dance').also], ['tm', ['egg']], 'an Egg Move that a TM teaches is taught, unless it is inherited');
  for (const entry of catalog.species) for (const id of entry.heartScaleMoves || []) assert.ok(['level', 'egg', 'heartScale'].includes(at(1, id, [entry]).group), `${entry.name}: ${id}`);
  assert.equal(at(1, 'egg-of-nothing'), undefined);
  // Only the first stage prints its Egg Moves: what it evolved from counts too.
  assert.notEqual(at(40, 'dragon-dance', [species('Charizard')])?.group, 'egg');
  assert.deepEqual(at(40, 'dragon-dance', [species('Charizard'), species('Charmeleon'), species('Charmander')]), { group: 'egg', species: 'Charmander' });
});

test('one Inheritance Move opens at Level 20 and every 10 Levels after (Core p. 213)', () => {
  assert.deepEqual([1, 19, 20, 29, 30, 100].map(level => engine.inheritanceLimit(level)), [0, 0, 1, 1, 2, 9]);
  assert.deepEqual([9, 10, 19, 20, 30].map(level => engine.inheritanceLimit(level, 10)), [0, 1, 1, 1, 2], 'a book brings the first one forward, without adding one');
  const sources = engine.moveSources([species('Charmander')], 20), list = ['swords-dance', 'dragon-dance', 'ember', 'tackle'].map(id => ({ id })), groups = (known, limit) => { const all = engine.inheritMoves(sources, list, known, limit); return list.map(({ id }) => all.get(id).group); };
  assert.deepEqual(groups([], 1), ['inherited', 'inherited', 'level', 'inherited'], 'one learned by Level stays so');
  assert.deepEqual(groups(['swords-dance', 'dragon-dance'], 1), ['tm', 'inherited', 'level', 'inherited'], 'the one a TM teaches leaves its place to the other');
  assert.deepEqual(groups(['swords-dance', 'dragon-dance', 'tackle'], 0), ['tm', 'egg', 'level', 'egg']);
  assert.equal(engine.movePlan(engine.inheritMoves(sources, list, ['swords-dance'], 1), [{ id: 'swords-dance' }]).taught, 0, 'an inherited Move is natural');
  assert.deepEqual(engine.inheritanceList(species('Charmander'), ['dragon-dance', 'swords-dance', 'swords-dance', 'surf', 'fire-punch']), ['dragon-dance', 'swords-dance'], 'Tutor Moves and those of another species are left out');
});

test('two Pokémon breed with an Egg Group in common and a gender each (Core p. 213, Pokédex p. 8)', () => {
  const needs = (mother, father) => { const { genders, groups } = engine.breedingNeeds(...[mother, father].map(([name, gender]) => ({ species: species(name), gender }))); return [genders, groups]; };
  assert.deepEqual(needs(['Charizard', 'Female'], ['Dragonite', 'Male']), [true, true]);
  assert.deepEqual(needs(['Charizard', ''], ['Pikachu', 'Male']), [null, false]);
  assert.deepEqual(needs(['Charizard', 'Male'], ['Dragonite', 'Male']), [false, true]);
  assert.deepEqual(needs(['Magnemite', ''], ['Ditto', '']), [true, true], 'the Ditto Egg Group breeds with any other');
  assert.deepEqual(needs(['Magnemite', ''], ['Geodude', 'Male']), [false, true]);
  assert.deepEqual(needs(['Staryu', ''], ['Staryu', '']), [true, true]);
  assert.deepEqual(engine.breedingNeeds({ species: { genderRatio: 50, eggGroups: ['Undiscovered'] }, gender: 'Female' }, { species: { genderRatio: 50, eggGroups: ['Undiscovered'] }, gender: 'Male' }), { genders: true, groups: false });
});

test('the rolls of an egg follow the book (Core p. 213)', () => {
  assert.deepEqual([4, 5].map(engine.eggParent), ['father', 'mother']);
  assert.deepEqual([12, 13].map(roll => engine.rolledGender(species('Charmander').genderRatio, roll)), ['Female', 'Male'], '12.5% of females');
  assert.deepEqual([engine.rolledGender(0, 100), engine.rolledGender(100, 1), engine.rolledGender('Genderless', 1)], ['Female', 'Male', '']);
  assert.deepEqual([1, 2, 99, 100].map(engine.rolledShiny), [true, false, false, true]);
  assert.deepEqual([engine.rollDie(20, () => 0), engine.rollDie(20, () => 0.999)], [1, 20]);
});

test('the eggs are repaired, and one in an Egg Warmer gets older twice as fast (Core p. 298)', () => {
  const eggs = engine.normalizeEggs([{ id: 'egg-1', speciesId: 'charmander', days: '2.5', hatchDays: 10, level: 0, warmer: true, inheritance: [{ id: 'bite', name: 'Bite' }, null] }, { id: 'egg-1', speciesName: 'Tyrunt', days: -4, warmer: 'yes' }, {}, null]);
  assert.deepEqual(eggs.map(({ id, days, hatchDays, level, warmer, inheritance }) => [id, days, hatchDays, level, warmer, inheritance.length]), [['egg-1', 2.5, 10, 1, true, 1], ['egg-2', 0, 0, 1, false, 0]]);
  assert.deepEqual(engine.ageEggs(eggs, 2).map(({ days }) => days), [4.5, 1]);
  assert.deepEqual(engine.normalizeEggs(undefined), []);
});

test('a second Ability at birth is an Advanced one when the species has a single Basic Ability (Core p. 146)', () => {
  const plan = name => engine.abilityPlan(engine.abilityOptions(species(name).abilities), [], 10, 1).open;
  assert.deepEqual([plan('Tyrunt'), plan('Archen')], [['basic', 'basic'], ['basic', 'advanced']]);
});

test('taught Moves are counted apart, and the Move of a Connection takes a place once', () => {
  const sources = engine.moveSources([species('Charmander')], 14), plan = (moves, connected) => engine.movePlan(sources, moves.map(id => ({ id })), connected);
  assert.equal(plan(['ember', 'dig', 'body-slam', 'dragon-dance']).taught, 2);
  const { entries, taught } = plan(['ember', 'dig'], [{ id: 'dig', name: 'Dig', ability: 'Dig Away' }]);
  assert.deepEqual([entries.map(({ id }) => id), taught], [['dig', 'ember'], 0]);
  assert.deepEqual(engine.latestMoves(sources, 3), ['smokescreen', 'ember', 'growl']);
});

test('a Level brings a Stat Point, its Moves, an Ability at 20 and 40, and a Tutor Point every 5 (Core p. 202)', () => {
  const gains = (from, to) => { const { moves, ...others } = engine.levelGains(species('Charmander'), from, to); return { ...others, moves: moves.map(({ id, at }) => `${id}:${at}`) }; };
  assert.deepEqual(gains(6, 10), { statPoints: 4, tutorPoints: 1, abilities: [], moves: ['ember:7', 'smokescreen:10'] });
  assert.deepEqual(gains(19, 40).abilities, ['advanced', 'high']);
  assert.deepEqual(gains(10, 10), { statPoints: 0, tutorPoints: 0, abilities: [], moves: [] });
  assert.deepEqual([1, 4, 5, 100].map(engine.tutorPoints), [1, 1, 2, 21]);
});

test('what a Pokémon has left to choose: Stat points, Ability slots, and the Moves offered since it was last seen (Core p. 202)', () => {
  const charmander = species('Charmander');
  const left = options => { const { moves, ...others } = engine.choicesLeft({ species: charmander, level: 10, ...options }); return { ...others, moves: moves.map(({ id }) => id) }; };
  assert.deepEqual(left({ points: 20, used: 12, abilitiesOpen: 1 }), { statPoints: 8, abilities: 1, moves: [], count: 9 });
  assert.deepEqual(left({ points: 20, used: 25 }).statPoints, 0, 'points over the budget are a problem, not a choice');
  assert.deepEqual(left({ seen: 6 }).moves, ['ember', 'smokescreen']);
  assert.deepEqual(left({ seen: 6, known: [{ id: 'ember' }] }), { statPoints: 0, abilities: 0, moves: ['smokescreen'], count: 1 });
  assert.deepEqual(left({ seen: 12 }).moves, [], 'seen beyond its Level, as after a Level lost');
});

test('the Levels a Pokémon gained wait to be seen; a save without seenLevel has nothing to see', () => {
  const saved = list => engine.normalizeRoster({ pokemon: list }).pokemon.map(({ seenLevel }) => seenLevel);
  assert.deepEqual(saved([{ speciesName: 'Charmander' }, { speciesName: 'Charmander', seenLevel: 7 }, { speciesName: 'Charmander', seenLevel: 'x' }]), [0, 7, 0]);
  assert.deepEqual([[0, 10], [7, 10], [12, 10]].map(([seen, level]) => engine.seenFrom(seen, level)), [10, 7, 10]);
  assert.equal(engine.seenAfter(0, 6, 9), 6, 'Levels gained');
  assert.equal(engine.seenAfter(4, 6, 9), 4, 'more Levels gained before they were seen');
  assert.equal(engine.seenAfter(4, 6, 5), 4, 'a Level lost above what was seen');
  assert.equal(engine.seenAfter(4, 6, 3), 0, 'a Level lost under what was seen');
  assert.equal(engine.seenAfter(0, 6, 6), 0, 'Experience without a Level');
});

test('on evolving, an Ability becomes the one in the same place (Core p. 202)', () => {
  const become = (from, to, ...known) => engine.evolveAbilities(from, to, known.map(id => ({ id }))).map(({ options }) => options.map(({ id }) => id));
  const from = { basic: ['a', 'b'], advanced: ['c', { options: ['d', 'e'] }], high: ['f'] };
  assert.deepEqual(become(from, { basic: ['a', 'x'], advanced: ['y', 'z'], high: ['f'] }, 'a', 'b', 'c', 'e', 'other'), [['a'], ['x'], ['y'], ['z'], []]);
  assert.deepEqual(become(from, { basic: [{ options: ['x', 'b'] }], advanced: [{ options: ['x', 'y'] }] }, 'a', 'b', 'c'), [['x', 'b'], ['x', 'b'], ['x', 'y']], 'a place with a choice, or no such place, is left to the player');
  assert.deepEqual(become(from, { basic: ['a', { options: ['x', 'b'] }] }, 'b'), [['b']], 'it keeps the same one when it can');
  assert.deepEqual(engine.evolveAbilities(species('Eevee').abilities, species('Umbreon').abilities, []), []);
});

test('on evolving, the Moves under the minimum Level that the previous form could not learn are open (Core p. 202)', () => {
  const ids = (...values) => engine.evolutionMoves(...values).map(({ id }) => id);
  const from = { levelUpMoves: { 1: ['tackle'], 13: ['known'], 40: ['late'] } }, to = { levelUpMoves: { 1: ['tackle', 'new'], 12: ['late', 'known'], 20: ['at'], 22: ['after'], 25: ['now'], Evo: ['evolved'] } };
  assert.deepEqual(ids(from, to, 20, 25).sort(), ['evolved', 'late', 'new', 'now']);
  assert.deepEqual(ids(from, to, undefined, 23).sort(), ['after', 'at', 'evolved', 'late', 'new'], 'without a minimum Level');
  // The example of the book.
  const snorlax = ids(species('Munchlax'), species('Snorlax'), species('Snorlax').evolution.at(-1).minLevel, 25);
  assert.ok(['yawn', 'belly-drum'].every(id => snorlax.includes(id)), snorlax.join());
});

test('a damaging Move of the Type of its user has +2 Damage Base (Core p. 236)', () => {
  const move = name => catalog.moves.find(entry => entry.name === name);
  assert.deepEqual(engine.damageBase(move('Ember'), ['Fire']), { value: move('Ember').damageBase + 2, stab: true });
  assert.deepEqual(engine.damageBase(move('Ember'), ['Water']), { value: move('Ember').damageBase, stab: false });
  assert.equal(engine.damageBase(move('Growl'), ['Normal']).stab, false);
  // What a Feature or an Ability gives STAB on: a Type, or a Move. Never on the Move of a Weapon (Core p. 287).
  const stab = (name, given, types = []) => engine.damageBase(move(name), types, given).stab;
  assert.deepEqual([stab('Ember', [{ types: ['Fire'] }]), stab('Ember', [{ types: ['Water'] }]), stab('Ember', [])], [true, false, false]);
  assert.deepEqual([stab('Hidden Power', [{ moves: ['hidden-power'] }]), stab('Ember', [{ moves: ['hidden-power'] }])], [true, false]);
  const weapon = catalog.moves.find(entry => entry.weaponRank && typeof entry.damageBase === 'number');
  assert.equal(stab(weapon.name, [{ types: [weapon.type] }], [weapon.type]), false);
  assert.deepEqual(engine.damageBase(move('Dragon Rage'), ['Dragon']), { value: 'Special', stab: false });
  for (const { damageBase } of catalog.moves) if (typeof damageBase === 'number') assert.ok(catalog.damageChart[damageBase + 2], String(damageBase));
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
  const [learned] = engine.normalizeRoster({ pokemon: [{ speciesId: 'mew', moves: [{ id: 'pound', name: 'Pound', extra: 1 }, { id: 'pound' }, {}, null, 3], abilities: [{ id: 'type-aura', choice: 'Fire' }, { id: 'type-aura', choice: 'Ice' }] }] }).pokemon;
  assert.deepEqual(learned.moves, [{ id: 'pound', name: 'Pound' }]);
  assert.deepEqual(learned.abilities.map(({ choice }) => choice), ['Fire', 'Ice']);
  assert.deepEqual([pokemon[0].moves, pokemon[0].abilities], [[], []], 'older saves have none');
  const full = engine.normalizeRoster({ pokemon: 'abcdefgh'.split('').map(id => ({ id, speciesId: 'eevee' })), party: 'abcdefgh'.split('') });
  assert.deepEqual([full.party.length, full.storage], [6, ['g', 'h']]);
});

// ---------- Tutor Points, Poké Edges and Skill Backgrounds
const lot5 = globalThis.PTUPokemonEngine;

test('a Pokémon saved before the Poké Edges gets empty values, and the new ones are cleaned', () => {
  const [old] = lot5.normalizeRoster({ pokemon: [{ id: 'a', speciesName: 'Pichu' }], party: ['a'], storage: [] }).pokemon;
  assert.deepEqual([old.pokeEdges, old.tmPoints, old.otherPoints, old.skills, old.background], [[], 0, 0, {}, { name: '', raised: [], lowered: [] }]);
  const [cleaned] = lot5.normalizeRoster({ pokemon: [{ id: 'a', speciesName: 'Pichu', pokeEdges: [{ id: 'x' }, { id: 'x' }, null, {}], otherPoints: -2, skills: { Charm: '4d6+3', Guile: '9d6', Focus: '<b>' }, background: { raised: ['A', 'B', 'C', 'D', 3] } }], party: ['a'], storage: [] }).pokemon;
  assert.deepEqual([cleaned.pokeEdges.map(entry => [entry.rank, entry.granted]), cleaned.otherPoints, cleaned.skills, cleaned.background.raised], [[[1, false], [1, false]], -2, { Charm: '4d6+3' }, ['A', 'B', 'C']]);
});

test('a Skill goes up or down by its dice, from 1 to 6 (Core p. 201)', () => {
  const rolls = lot5.skillRolls({ Athletics: '3d6+2', Focus: '1d6', Combat: '6d6' }, { Charm: '2d6' }, { raised: ['Charm'], lowered: ['Focus'] }, { Athletics: 1, Combat: 1 });
  assert.deepEqual(rolls.map(({ name, roll, change, over }) => [name, roll, change, over]), [['Athletics', '4d6+2', 1, false], ['Focus', '1d6', 0, false], ['Combat', '6d6', 0, true], ['Charm', '3d6', 1, false]]);
});

test('a Skill Background raises and lowers as many different Skills (Core p. 201)', () => {
  const problem = (raised, lowered) => lot5.backgroundProblem({ raised, lowered }, ['A', 'B', 'C']);
  assert.equal(problem([], []), '');
  assert.equal(problem(['A'], ['B']), '');
  assert.match(problem(['A', 'B'], ['C']), /same number/);
  assert.match(problem(['A'], ['A']), /once/);
  assert.match(problem(['A'], ['Z']), /no Z Skill/);
});

test('points of Mixed Sweeper can\'t go to the attacking Stats', () => {
  const restricted = { points: 3, stats: ['HP', 'Defense', 'Special Defense', 'Speed'] };
  assert.equal(lot5.misplacedPoints(23, { Attack: 10, 'Special Attack': 10, HP: 3 }, restricted), 0);
  assert.equal(lot5.misplacedPoints(23, { Attack: 11, 'Special Attack': 11 }, restricted), 2);
  assert.equal(lot5.misplacedPoints(20, { Attack: 20 }, { points: 0, stats: [] }), 0);
});

test('Levitate gives a Speed of 4, or adds 2 to the one the species has (Core p. 223)', () => {
  const levitate = { capabilityBonuses: { levitate: 4 }, capabilityIncreases: { levitate: 2 } };
  assert.equal(lot5.capabilityFigures({}, [levitate], { levitate: 'levitate' }).levitate, 4);
  assert.equal(lot5.capabilityFigures({ levitate: 5 }, [levitate], { levitate: 'levitate' }).levitate, 7);
});

test('Ability Mastery opens one more slot, and Advanced Connection frees a place', () => {
  const options = ['a', 'b', 'c'].map(id => ({ id, name: id, tier: 'basic' })), known = options.slice(0, 2).map(({ id, name }) => ({ id, name }));
  assert.equal(lot5.abilityPlan(options, known, 1).entries.filter(({ fits }) => fits).length, 1);
  assert.equal(lot5.abilityPlan(options, known, 1, 1).entries.filter(({ fits }) => fits).length, 2);
  const plan = free => lot5.movePlan(new Map(), [{ id: 'x', name: 'x' }], [{ id: 'y', name: 'y', ability: 'Z', free }]).count;
  assert.deepEqual([plan(false), plan(true)], [2, 1]);
});

test('every species of the trunk has a picture, at a fixed version of the collection', () => {
  const { catalogAt, isCustom } = globalThis.PTUVersionEngine, { sprites } = catalog;
  assert.match(sprites.source, /^https:\/\/cdn\.jsdelivr\.net\/gh\/PokeAPI\/sprites@[0-9a-f]{40}\//);
  const idsOf = versions => versions.flatMap(({ id }) => catalogAt(catalog, id).species.map(entry => entry.id)), known = new Set(idsOf(catalog.versions));
  assert.equal(idsOf(catalog.versions.filter(version => !isCustom(version))).filter(id => !sprites.species[id]).join(), '', 'species without a picture');
  assert.equal(Object.keys(sprites.species).filter(id => !known.has(id)).join(), '', 'pictures of unknown species');
  const { spriteUrl } = globalThis.PTUPokemonEngine;
  assert.equal(spriteUrl(sprites, 'cyndaquil'), `${sprites.source}/other/home/155.png`);
  assert.equal(spriteUrl(sprites, 'cyndaquil', { shiny: true, small: true }), `${sprites.source}/shiny/155.png`);
  assert.equal(spriteUrl({ source: 'x', species: { own: 'https://a.b/c.png' } }, 'own', { shiny: true }), 'https://a.b/c.png');
  assert.equal(spriteUrl(sprites, 'unknown'), '');
  assert.equal(spriteUrl(undefined, 'cyndaquil'), '');
});

test('every species and form has a large illustration, except those that show something else', () => {
  const { artworkUrl } = globalThis.PTUPokemonEngine, { sprites } = catalog, { source } = sprites.artwork;
  assert.match(source, /^https:\/\/raw\.githubusercontent\.com\/HybridShivam\/Pokemon\/[0-9a-f]{40}\//, 'at a fixed version of the collection');
  assert.deepEqual(Object.keys(sprites.species).filter(id => !artworkUrl(sprites, id)), ['unown']);
  const forms = Object.entries(sprites.forms).flatMap(([id, list]) => Object.keys(list).map(name => [id, name]));
  assert.deepEqual(forms.filter(([id, name]) => !artworkUrl(sprites, id, name)), [['meowstic-f', 'Mega Evolution']]);
  assert.equal(artworkUrl(sprites, 'charizard'), `${source}/0006.png`);
  assert.equal(artworkUrl(sprites, 'charizard', 'Mega Evolution Y'), `${source}/0006-Mega-Y.png`);
  assert.equal(artworkUrl(sprites, 'arcanine-hisui'), `${source}/0059-Hisui.png`);
  assert.equal(artworkUrl(sprites, 'kabutops-outsider-ghost'), `${source}/0141.png`);
  assert.equal(artworkUrl({ source: 'x', species: { own: 'https://a.b/c.png' }, artwork: { source: 'y' } }, 'own'), '');
  assert.equal(artworkUrl(undefined, 'charizard'), '');
});

test('a small picture is framed so that the Pokémon is whole, centred and fills its place', () => {
  const { spriteFit } = globalThis.PTUPokemonEngine, { sprites } = catalog;
  for (const [id, number] of Object.entries(sprites.species)) {
    const { scale, x, y } = spriteFit(sprites, id), [left, top, width, height] = sprites.frames[number];
    // Place of each edge once the picture is scaled from its centre, then moved. 0 to 1 is the visible part.
    const edges = [[left, width, x], [top, height, y]].map(([start, size, move]) => [start, start + size].map(edge => .5 + (edge / 96 - .5) * scale + move / 100));
    for (const [from, to] of edges) assert.ok(from >= 0 && to <= 1 && Math.abs(from + to - 1) < 1e-9, `${id}: ${from} to ${to}`);
    assert.ok(Math.max(...edges.map(([from, to]) => to - from)) > .95, id);
  }
  assert.equal(spriteFit({ source: 'x', species: { own: 'https://a.b/c.png' }, frames: {} }, 'own'), undefined);
});

test('only an https address is kept as the picture of a Pokémon', () => {
  const image = value => globalThis.PTUPokemonEngine.normalizeRoster({ pokemon: [{ id: 'a', speciesId: 'cyndaquil', image: value }], party: ['a'], storage: [] }).pokemon[0].image;
  assert.equal(image('https://a.b/c.png'), 'https://a.b/c.png');
  for (const value of ['http://a.b/c.png', 'javascript:alert(1)', 'data:image/png;base64,AA', undefined, 3]) assert.equal(image(value), '');
});

test('Experience Training follows the Command Rank and the Edges of the Trainer (Core pp. 53-54, 202)', () => {
  const { trainingRules, trainingExperience } = globalThis.PTUPokemonEngine, edges = (...ids) => catalog.edges.filter(edge => ids.includes(edge.id));
  const rules = (ranks, ...ids) => { const { limit, bonus, extras } = trainingRules(edges(...ids), skill => ranks[skill] || 2); return [limit.value, bonus.value, extras.reduce((sum, { value }) => sum + value, 0)]; };
  // The example of the book: Adept Command trains four Pokémon.
  assert.deepEqual(rules({ Command: 4 }), [4, 5, 0]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 8].map(Command => rules({ Command })[1]), [0, 0, 5, 5, 10, 10, 15]);
  assert.deepEqual(rules({ Command: 2, Intimidate: 5 }, 'beast-master'), [5, 10, 0]);
  assert.deepEqual(rules({ Command: 6, Intimidate: 3 }, 'beast-master'), [6, 10, 0], 'the best Skill is used');
  assert.deepEqual(rules({ Command: 3, 'Pokémon Education': 5 }, 'groomer'), [3, 10, 0], 'Groomer only changes the bonus');
  assert.deepEqual(rules({ Command: 3, Intimidate: 5 }, 'beast-master', 'train-the-reserves', 'trainer-of-champions'), [6, 10, 5], 'only the Command Rank is doubled');
  const trained = trainingRules(edges('trainer-of-champions'), () => 3);
  assert.equal(trainingExperience(15, trained), 7 + 5 + 5);
});

test('the Experience of an encounter is calculated and shared (Core p. 460)', () => {
  const { encounterExperience, shareExperience, raisedExperience, experiencePercent } = globalThis.PTUPokemonEngine;
  assert.equal(encounterExperience({ pokemon: 20, trainers: 10 }), 40, 'the example of the book');
  assert.equal(encounterExperience({ pokemon: 20, trainers: 10, significance: 2.5, players: 3 }), 33);
  assert.equal(encounterExperience({ pokemon: 30, significance: 1.1 }), 33);
  assert.equal(encounterExperience({ pokemon: 10, players: 0 }), 10);
  assert.deepEqual(shareExperience(100, [null, null, null]), [34, 33, 33]);
  assert.deepEqual(shareExperience(100, [null, 60, null]), [20, 60, 20]);
  assert.deepEqual(shareExperience(100, [120, null]), [120, 0]);
  const pusher = globalThis.PTUVersionEngine.catalogAt(catalog, 'homebrew').features.filter(feature => feature.id === 'researcher-pusher');
  assert.deepEqual([[24, 26], [25, 26], [24, 25]].map(([level, highest]) => experiencePercent(level, pusher, highest)), [25, 0, 0]);
  assert.equal(experiencePercent(24, catalog.features.filter(feature => feature.id === 'researcher-pusher'), 26), 0, 'not in the book');
  assert.equal(raisedExperience(33, 25), 41);
});

test('every form of a Scene has its picture, and every picture its form', () => {
  const { sceneForms, spriteUrl, spriteFit } = globalThis.PTUPokemonEngine, { catalogAt, isCustom } = globalThis.PTUVersionEngine, { sprites } = catalog;
  const species = catalog.versions.filter(version => !isCustom(version)).flatMap(({ id }) => catalogAt(catalog, id).species);
  const forms = new Set(species.flatMap(entry => sceneForms(entry).map(({ name }) => `${entry.id} ${name}`)));
  const pictures = Object.entries(sprites.forms).flatMap(([id, list]) => Object.keys(list).map(name => `${id} ${name}`));
  assert.deepEqual([...forms].sort(), pictures.sort());
  assert.equal(spriteUrl(sprites, 'charizard', { form: 'Mega Evolution Y' }), `${sprites.source}/other/home/10035.png`);
  assert.notDeepEqual(spriteFit(sprites, 'charizard', 'Mega Evolution Y'), spriteFit(sprites, 'charizard'));
  assert.ok(!sceneForms(species.find(({ id }) => id === 'pumpkaboo')).length, 'a size isn\'t a form of a Scene');
});

// ---------- What the Features of the Trainer and the Poké Edges give, and what a Pokémon learns

test('a family is its first species, and one the player writes is found in the words of the text', () => {
  const charmeleon = species('Charmeleon');
  assert.equal(engine.familyOf(charmeleon), 'Charmander');
  assert.equal(engine.familyOf({ name: 'Ditto' }), 'Ditto');
  assert.ok(engine.inChosenFamily(charmeleon, ['the Charizard line']));
  assert.ok(engine.inChosenFamily(charmeleon, ['Pikachu', 'Charmander/Charmeleon']));
  assert.equal(engine.inChosenFamily(charmeleon, ['Charm']), false, 'a part of a name is not the name');
  const savant = { element: { onPokemon: { chosenFamily: true } }, chosen: ['Charmander'] };
  assert.ok(engine.concernsSpecies(savant, charmeleon));
  assert.equal(engine.concernsSpecies(savant, species('Pikachu')), false);
  assert.equal(engine.concernsSpecies({ element: { onPokemon: { species: 'pikachu' } }, chosen: [] }, charmeleon), false);
});

test('a Feature gives a Pokémon what is for it, for good, and only the chosen option of a [Branch] Class', () => {
  const grants = [
    { pokemon: true, ability: 'blaze', choice: 'Fire' }, { pokemon: true, ability: 'torrent', choice: 'Water' },
    { pokemon: true, capability: 'firestarter', temporary: true }, { ability: 'guts' }, { pokemon: true, move: 'ember' }
  ];
  assert.deepEqual(engine.pokemonGrants(grants, ['Fire']).map(grant => grant.ability || grant.move), ['blaze', 'ember']);
  assert.equal(engine.pokemonGrants(grants).length, 3, 'nothing chosen yet: every option');
  assert.deepEqual(engine.pokemonGrants(undefined), []);
});

test('the Ability a use of a Feature gives is the one chosen, or the only one, and never twice', () => {
  const one = [{ pokemon: true, ability: 'blaze' }], two = [...one, { pokemon: true, ability: 'torrent' }];
  const use = (choice, ask = false) => ({ element: { name: 'Gift', onPokemon: ask ? { choice: { of: 'grant' } } : {} }, choice });
  assert.deepEqual(engine.grantedAbility(use(''), one), [{ id: 'blaze', name: '', choice: '', source: 'Gift' }]);
  assert.deepEqual(engine.grantedAbility(use('', true), two), [], 'to choose');
  assert.deepEqual(engine.grantedAbility(use('torrent|Water', true), two), [{ id: 'torrent', name: '', choice: 'Water', source: 'Gift' }]);
  assert.deepEqual(engine.grantedAbility(use('guts', true), two), [], 'not one it gives');
  const grantsOf = id => ({ edge: [{ ability: 'blaze' }], gift: one }[id] || []);
  const given = engine.givenAbilities({ abilities: [{ id: 'torrent' }] }, [{ element: { id: 'edge', name: 'Edge' } }],
    [{ element: { id: 'gift', name: 'Gift', onPokemon: {} }, choice: '' }], grantsOf);
  assert.deepEqual(given, [{ id: 'blaze', name: '', source: 'Edge' }], 'once, from the first that gives it');
  assert.deepEqual(engine.givenAbilities({ abilities: [{ id: 'blaze' }] }, [{ element: { id: 'edge', name: 'Edge' } }], [], grantsOf), []);
});

test('Base Stats are raised by Poké Edges, Features and Vitamins, and the figures follow (Core pp. 198, 204)', () => {
  const none = Object.fromEntries(engine.STATS.map(stat => [stat, 0]));
  const raised = engine.raisedBaseStats({ vitamins: { protein: 2, oran: 1 } }, { baseStats: 1 }, { stats: { ...none, Speed: 3 } },
    id => (id === 'protein' ? 'Attack' : undefined));
  assert.deepEqual(raised, { HP: 1, Attack: 3, Defense: 1, 'Special Attack': 1, 'Special Defense': 1, Speed: 4 });
  // Stat Suppressants lower them (Core p. 299), never under 1, whatever the Vitamins.
  const lowered = engine.raisedBaseStats({ vitamins: { protein: 2 }, suppressants: { Attack: 1, Speed: 9 } }, { baseStats: 0 }, { stats: none },
    id => (id === 'protein' ? 'Attack' : undefined));
  assert.deepEqual([lowered.Attack, lowered.Speed, lowered.HP], [1, -9, 0]);
  assert.deepEqual(bases(engine.stats({ baseStats: statPoints(5, 5, 5, 5, 5, 5), raised: lowered })), [5, 6, 5, 5, 5, 1]);
  const kept = engine.normalizeRoster({ pokemon: [{ speciesId: 'mew', suppressants: { Speed: '2', HP: 0, Luck: 3 } }, { speciesId: 'mew' }] }).pokemon;
  assert.deepEqual(kept.map(({ suppressants }) => suppressants), [{ Speed: 2 }, {}]);
  const pokemon = { statPoints: { HP: 2 }, damage: 5, injuries: 1 }, charmander = species('Charmander');
  const figures = engine.figures({ pokemon, species: charmander, level: 10, raised: none, effects: { statPoints: 1 },
    abilities: [{ element: { evasionBonus: 2 } }, { element: { evasionBonus: 5 }, outOfRules: true }] });
  const hp = charmander.baseStats.HP + 2;
  assert.equal(figures.maxHp, engine.hitPoints(10, hp));
  assert.equal(figures.hp, engine.currentHitPoints(figures.maxHp, pokemon));
  assert.deepEqual([figures.points, figures.used], [engine.statPoints(10) + 1, 2]);
  assert.equal(figures.evasion.speed, engine.evasion(figures.totals, 2).speed, 'an Ability out of the rules adds nothing');
});

test('what the prerequisites of the Trainer read of a Pokémon', () => {
  const facts = engine.prerequisiteFacts({ types: ['Fire'], totals: { Speed: 9 }, species: species('Charmeleon'),
    abilities: [{ element: { keywords: ['Connection'] } }, { element: { keywords: ['Lost'] }, outOfRules: true }],
    contest: { stats: [{ name: 'Cool', fromStat: 3, fromPoffins: 1, given: 2 }] } },
  { moves: [{ id: 'ember' }, { name: 'Typed by hand' }] });
  assert.deepEqual(facts, { types: ['Fire'], totals: { Speed: 9 }, speciesId: 'charmeleon', family: 'Charmander',
    moves: ['ember', 'Typed by hand'], abilityKeywords: ['Connection'], poffinDice: { Cool: 3 } });
});

test('Moves taught by Connection, by a TM or by a Feature (Core pp. 200, 310)', () => {
  const abilities = [{ element: { id: 'a', name: 'Bond', connection: 'Ember' } }, { element: { id: 'b', name: 'Old', connection: 'X' }, outOfRules: true }];
  assert.deepEqual(engine.connectedMoves(abilities, { freeConnections: ['a'] }, name => ({ id: name.toLowerCase(), name })),
    [{ id: 'ember', name: 'Ember', ability: 'Bond', free: true }]);
  assert.equal(engine.tmMovesKnown([{ group: 'tm' }, { group: 'tmTutor' }, { group: 'tm', feature: 'Tutor' }, { group: 'level' }]), 2);
  assert.deepEqual(engine.moveGroups({ group: 'egg', also: ['tm'] }), ['egg', 'tm']);
  assert.deepEqual(engine.moveGroups(undefined), []);
  const learn = { element: { id: 'learn', name: 'Teacher', onPokemon: { choice: { of: 'learn' }, natural: ['egg'] } }, choice: 'ember', active: true };
  const grant = { element: { id: 'grant', name: 'Giver', onPokemon: { choice: { of: 'grant' }, natural: true } }, choice: 'bite', active: true };
  const grantsOf = id => (id === 'grant' ? [{ pokemon: true, move: 'bite' }] : []);
  assert.equal(engine.taughtMove(learn, []), 'ember');
  assert.equal(engine.taughtMove(grant, grantsOf('grant')), 'bite');
  assert.equal(engine.taughtMove({ ...grant, choice: 'tackle' }, grantsOf('grant')), '', 'not a Move it gives');
  const lessons = engine.featureLessons([learn, grant, { ...learn, active: false, choice: 'growl' }], new Map([['ember', { group: 'tm', also: ['egg'] }]]), grantsOf);
  assert.deepEqual([...lessons], [['ember', { feature: 'Teacher', natural: true }], ['bite', { feature: 'Giver', natural: true }]]);
});

test('Underdog\'s Lessons opens one Move of a Final Evolution by Level, and its TM and Tutor lists (Core p. 205)', () => {
  const charizard = species('Charizard'), [at, [move]] = Object.entries(charizard.levelUpMoves).at(-1);
  const [lesson] = engine.lessonLists([{ species: 'charizard', move }, { species: 'missing', move }], id => catalog.species.find(entry => entry.id === id));
  assert.equal(lesson.name, 'Charizard');
  assert.deepEqual(lesson.levelUpMoves, { [at]: [move] });
  assert.equal(lesson.tmMoves, charizard.tmMoves);
  assert.deepEqual(engine.lessonLists([], () => charizard), []);
});

test('a Capability printed by the species is never added again, and what is for a time is left out', () => {
  const grantsOf = id => ({ edge: [{ capability: 'sky' }], savant: [{ pokemon: true, capability: 'glow' }] }[id] || []);
  const view = {
    species: { specialCapabilities: [{ capability: 'firestarter' }], capabilities: { overland: 5 } },
    abilities: [{ element: { name: 'Blaze', capabilities: [{ capability: 'firestarter' }, { capability: 'heater', temporary: true }] } }],
    effects: { capabilities: {} }, edges: [{ element: { id: 'edge', name: 'Wings' } }, { element: { id: 'edge', name: 'Lost' }, outOfRules: true }],
    constant: [{ element: { id: 'savant', name: 'Savant' } }]
  };
  const moves = [{ element: { name: 'Fly', capabilities: [{ capability: 'sky' }], capabilityBonuses: { overland: 1 } } }];
  const { figures, added } = engine.capabilitiesOf(view, moves, grantsOf, { overland: 'overland' });
  assert.deepEqual([...added], [['sky', ['Fly', 'Wings']], ['glow', ['Savant']]]);
  assert.equal(figures.overland, 6);
});

test('Contest Stats: a die for every 10 points of the Combat Stat, up to 3, and one for each Poffin (Core p. 262)', () => {
  const engine = globalThis.PTUPokemonEngine, none = { poffinLimit: 0, contestDice: {} };
  assert.deepEqual([1, 4, 5, 24, 25, 100].map(level => engine.poffinLimit(level)), [1, 1, 2, 5, 6, 6]);
  assert.deepEqual([engine.poffinLimit(1, 2), engine.poffinLimit(25, 2)], [3, 8], 'Grace (Core p. 53)');
  const totals = { HP: 50, Attack: 9, Defense: 10, 'Special Attack': 29, 'Special Defense': 30, Speed: 47 };
  const dice = result => Object.fromEntries(result.stats.map(({ name, dice }) => [name, dice]));
  assert.deepEqual(dice(engine.contest({}, 25, totals, none)), { Beauty: 2, Cool: 0, Cute: 3, Smart: 3, Tough: 1 });
  const expert = engine.contest({ poffins: { Beauty: 3, Cool: 9 } }, 25, totals, { poffinLimit: 0, contestDice: { Beauty: { dice: 2, from: ['Style Expert'] } } });
  assert.deepEqual([expert.eaten, expert.limit, dice(expert).Beauty, dice(expert).Cool], [12, 6, 7, 6], 'Poffins past the limit have no effect');
  // The names are those of the items made for one Contest Stat.
  const window = {};
  require('node:vm').runInNewContext(require('node:fs').readFileSync('item-engine.js', 'utf8'), { window });
  const itemNames = items => [...window.PTUItemEngine.itemNames(items)];
  assert.deepEqual(itemNames([{ name: 'Clothes', variants: 'Contest Stat' }]).filter(name => /\(/.test(name)).map(name => /\((.*)\)/.exec(name)[1]).sort(), Object.keys(engine.CONTEST_STATS).sort());
});

test('a save keeps the Poffins of the five Contest Stats only', () => {
  const eaten = poffins => globalThis.PTUPokemonEngine.normalizeRoster({ pokemon: [{ speciesId: 'mew', poffins }] }).pokemon[0].poffins;
  assert.deepEqual([eaten(undefined), eaten({ Cool: '2', Beauty: 0, HP: 3, Cute: -1 })], [{}, { Cool: 2 }]);
});
