'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
require('../progression-engine.js');
require('../capability-engine.js');
const { trainer, catalog, app } = require('./helpers/prerequisites.js');

const { milestones, statPoints, allocation, slots, bonusEdgeProblem, choicesLeft, datedProblems, retrainCost, statMoveTargets } = globalThis.PTUProgressionEngine;
const { weightClass } = globalThis.PTUCapabilityEngine;
const STATS = ['HP', 'Attack', 'Defense', 'Special Attack', 'Special Defense', 'Speed'];
const spend = values => Object.fromEntries(STATS.map(name => [name, values[name] || 0]));
const all = bonus => ({ 5: bonus, 10: bonus, 20: bonus, 30: bonus, 40: bonus });

test('Totals follow the Trainer Progression Chart (Core pp. 20-21)', () => {
  // [level, Edges, regular Features, Stat points]; the chart also counts the free Training Feature.
  for (const [level, edges, features, stats] of [[1, 4, 4, 10], [2, 6, 4, 11], [5, 7, 6, 14], [6, 9, 6, 15], [12, 13, 9, 21], [25, 19, 16, 34], [50, 32, 28, 59]]) {
    assert.deepEqual(slots(level), { edges, features, trainingFeatures: 1 }, `slots at Level ${level}`);
    assert.deepEqual(statPoints(level), { total: stats, attack: 0 }, `Stat points at Level ${level}`);
  }
  assert.equal(globalThis.PTUProgressionEngine.MAX_LEVEL, 50, 'Trainers have a Maximum Level of 50 (Core p. 19)');
  assert.deepEqual(slots(60), slots(50));
});

test('Milestone bonuses only count when the book offers them (Core p. 19)', () => {
  assert.deepEqual(milestones(20).map(({ level }) => level), [5, 10, 20]);
  assert.equal(slots(50, all('edges')).edges, 32 + 4 * 2, 'Level 5 offers no Edge');
  assert.equal(slots(50, all('feature')).features, 28 + 3, 'Levels 10 and 20 offer no Feature');
  // Level 5: +2 for Levels 2 and 4, then Levels 6, 8 and 10.
  for (const [level, attack] of [[4, 0], [5, 2], [6, 3], [10, 5], [11, 5], [12, 6], [20, 10], [50, 25]]) assert.equal(statPoints(level, all('stats')).attack, attack, `Level ${level}`);
  assert.equal(statPoints(20, { 5: 'stats', 10: 'edges' }).attack, 5);
});

test('Milestone Stat points must go to Attack or Special Attack (Core p. 19)', () => {
  const chosen = { 5: 'stats' };
  const wrong = allocation(spend({ HP: 9, Speed: 7 }), 5, chosen);
  assert.deepEqual([wrong.used, wrong.total, wrong.freeExcess], [16, 16, 2]);
  const right = allocation(spend({ HP: 9, Speed: 5, Attack: 1, 'Special Attack': 1 }), 5, chosen);
  assert.deepEqual([right.freeExcess, right.attackLeft], [0, 0]);
  const partial = allocation(spend({ HP: 9, Speed: 5 }), 5, chosen);
  assert.equal(partial.attackLeft, 2);
  assert.deepEqual(STATS.filter(partial.canRaise), ['Attack', 'Special Attack']);
  assert.equal(allocation(spend({ HP: 5, Speed: 5 }), 5, chosen).attackLeft, 2, 'Four free points and two for the Attacks remain');
});

test('A Stat holds at most the 5 points of creation and those gained since (Core pp. 15, 19)', () => {
  const start = allocation(spend({ HP: 5 }), 1);
  assert.deepEqual([start.limits.HP, start.canRaise('HP'), start.canRaise('Speed')], [5, false, true]);
  const later = allocation(spend({}), 5, { 5: 'stats' });
  assert.deepEqual([later.limits.HP, later.limits.Attack], [9, 11]);
});

test('Bonus Edges are Skill Edges that do not reach the Rank just opened (Core p. 19)', () => {
  const edge = name => { const item = catalog.edges.find(entry => entry.name === name); return { skill: item.category === 'Skill', requiredLevel: { 'Adept Skills': 2, 'Expert Skills': 6, 'Master Skills': 12, Virtuoso: 20 }[name] || 1 }; };
  const list = counts => Object.entries(counts).flatMap(([name, count]) => Array.from({ length: count }, () => edge(name)));
  const problem = (level, counts, chosen) => { const { open, excess } = bonusEdgeProblem(list(counts), level, chosen); return [open.map(bonus => bonus.level), excess]; };
  assert.deepEqual(problem(1, { Scholar: 4 }), [[], 0], 'No bonus Edge at Level 1');
  assert.deepEqual(problem(2, { 'Basic Skills': 4, 'Adept Skills': 2 }), [[], 0]);
  assert.deepEqual(problem(2, { Scholar: 5 }), [[2], 0], 'The bonus Edge is still to take');
  assert.deepEqual(problem(2, { Scholar: 4, 'Adept Skills': 2 }), [[2], 1], 'Adept Skills is refused at Level 2');
  assert.deepEqual(problem(6, { 'Basic Skills': 1, 'Adept Skills': 1, Scholar: 7 }), [[], 0], 'Adept Skills is accepted at Level 6');
  assert.deepEqual(problem(6, { 'Basic Skills': 1, 'Expert Skills': 1, Scholar: 7 }), [[6], 1]);
  assert.deepEqual(problem(12, { 'Skill Stunt': 1, 'Adept Skills': 1, 'Expert Skills': 1, Scholar: 10 }), [[], 0]);
  assert.deepEqual(problem(12, { 'Skill Stunt': 1, 'Adept Skills': 1, 'Master Skills': 1, Scholar: 10 }), [[12], 1]);
  assert.deepEqual(problem(10, { 'Basic Skills': 2, Scholar: 11 }, { 10: 'edges' }), [[], 0], 'Milestone Edges are free');
});

test('When the Edges of Level 2, 6 or 12 are known, one of them is the bonus Skill Edge (Core p. 19)', () => {
  const edge = (requiredLevel, takenAt, skill = true) => ({ requiredLevel, takenAt, skill });
  const problem = (level, edges, guided) => { const { open, excess } = bonusEdgeProblem(edges, level, {}, guided); return [open.map(bonus => bonus.level), excess]; };
  // Seven Edges made freely before, Skill Edges among them.
  const before = [1, 1, 1, 1, 2, 2, 1].map(level => edge(level));
  assert.deepEqual(problem(6, before, 6), [[6], 0], 'the bonus of the Level being chosen is still to take');
  assert.deepEqual(problem(6, [...before, edge(6, 6)], 6), [[6], 0], 'Expert Skills uses the Edge of the Level');
  assert.deepEqual(problem(6, [...before, edge(6, 6), edge(6, 6)], 6), [[6], 1], 'two Expert Skills: an earlier Skill Edge is not the bonus');
  assert.deepEqual(problem(6, [...before, edge(6, 6), edge(1, 6, false)]), [[6], 1], 'both dated: judged later too');
  assert.deepEqual(problem(6, [...before, edge(6, 6), edge(2, 6)]), [[], 0], 'Adept Skills is accepted');
  assert.deepEqual(problem(6, [...before, edge(6), edge(6)]), [[], 0], 'made freely: no order is guessed');
  const twelve = [...before, edge(6, 6), edge(2, 6), edge(1, 8, false), edge(1, 10, false)];
  assert.deepEqual(problem(12, [...twelve, edge(12, 12), edge(12, 12)], 12), [[12], 1]);
  assert.deepEqual(problem(12, [...twelve, edge(12, 12), edge(6, 12)], 12), [[], 0]);
});

test('What is left to choose is only what is missing (Core pp. 13-21)', () => {
  const left = (options) => { const { count, ...rest } = choicesLeft(options); return { ...rest, count }; };
  const edges = (count, facts = { skill: false, requiredLevel: 1 }) => Array.from({ length: count }, () => facts);
  assert.deepEqual(left({ level: 1 }), { milestones: [], stats: 10, attackStats: 0, edges: 4, bonusEdges: [], features: 4, classFeatures: 4, trainingFeatures: 1, count: 19 });
  const done = left({ level: 1, extras: spend({ HP: 5, Speed: 5 }), edges: edges(4), features: 4, training: 1 });
  assert.equal(done.count, 0, 'a finished Trainer of Level 1 has nothing left');
  assert.equal(left({ level: 1, extras: spend({ HP: 5, Speed: 9 }), edges: edges(6), features: 7, training: 1 }).count, 0, 'what is over a limit is no choice');
  // Level 2: one more Edge, and the bonus Skill Edge, which can't reach Adept.
  assert.deepEqual(left({ level: 2, edges: edges(5) }).bonusEdges, [{ level: 2, rank: 'Adept' }]);
  assert.deepEqual(left({ level: 2, edges: edges(5, { skill: true, requiredLevel: 1 }) }).bonusEdges, [], 'a Skill Edge of Level 1 fills it');
  assert.deepEqual(left({ level: 2, edges: edges(6) }).bonusEdges, [], 'no Edge left to take');
  // Level 5: its bonus is still to choose, until chosen; with Stat points, 2 of those left must go to the Attacks.
  assert.deepEqual(left({ level: 5 }).milestones, [5]);
  assert.deepEqual(left({ level: 5, chosen: { 5: 'unknown' } }).milestones, [5], 'only a bonus the book offers counts');
  const stats = left({ level: 5, chosen: { 5: 'stats' }, extras: spend({ HP: 5, Speed: 5 }) });
  assert.deepEqual([stats.milestones, stats.stats, stats.attackStats], [[], 6, 2]);
});

test('The Feature of a Level 5, 30 or 40 milestone must be a General one (Core p. 19)', () => {
  const { classFeatureSlots } = globalThis.PTUProgressionEngine;
  const chosen = { 5: 'feature' };
  // Level 5: 7 regular slots, one of them General only.
  assert.deepEqual(classFeatureSlots(7, 1, 5, chosen), { open: 6, excess: 0 });
  assert.deepEqual(classFeatureSlots(7, 0, 5, chosen), { open: 6, excess: 1 }, 'seven Class Features');
  assert.deepEqual(classFeatureSlots(6, 0, 5, { 5: 'stats' }), { open: 6, excess: 0 }, 'Stat points chosen: no such slot');
  assert.equal(choicesLeft({ level: 5, chosen, features: 6, general: 0 }).classFeatures, 0, 'the slot left takes a General Feature');
  const filled = choicesLeft({ level: 5, chosen, features: 6, general: 1 });
  assert.deepEqual([filled.features, filled.classFeatures], [1, 1], 'once a General Feature took it, any Feature may take the last one');
  // Level 40: 25 regular slots, two of them General only. 20 are taken, one by a General Feature: 5 left, 4 for a Class.
  assert.equal(choicesLeft({ level: 40, chosen: { 30: 'feature', 40: 'feature' }, features: 20, general: 1 }).classFeatures, 4);
  // In the sheet: Ace Trainer and its six Features at Level 5, whose milestone gave a General Feature.
  const features = catalog.classFeatureTrees['ace-trainer'].slice(1).map(id => ({ name: catalog.features.find(item => item.id === id).name, featureId: id, classId: 'ace-trainer' }));
  const sheet = trainer({ level: 5, milestones: chosen, classes: ['Ace Trainer'], features });
  assert.ok(sheet.featureIssues().some(issue => issue.startsWith('1 Class Feature slot(s) too many')), sheet.featureIssues().join('\n'));
});

test('The sheet counts what is left as its lists count their slots', () => {
  const names = catalog.edges.filter(edge => edge.category !== 'Skill' && !edge.repeatable).slice(0, 4).map(edge => edge.name);
  const sheet = trainer({ level: 2, edges: names });
  // The sheet runs in a context of its own: its arrays are compared once copied.
  const left = JSON.parse(JSON.stringify(sheet.trainerChoicesLeft()));
  assert.deepEqual([left.edges, left.bonusEdges.map(bonus => bonus.level), left.features, left.trainingFeatures], [2, [2], 4, 1]);
  assert.ok(sheet.edgeIssues().some(issue => issue.includes('(2 missing)')));
  assert.ok(sheet.featureIssues().some(issue => issue.includes('(4 missing)')));
  assert.deepEqual({ ...left.skills }, { Adept: 1, Novice: 1, Pathetic: 3 }, 'the Background is asked at every Level (decided by the user)');
  assert.deepEqual({ ...trainer().trainerChoicesLeft().skills }, { Adept: 1, Novice: 1, Pathetic: 3 });
});

test('An option still empty in what is taken is a choice left; a wrong one is a problem', () => {
  const options = sheet => ({ ...sheet.trainerChoicesLeft().options });
  const sheet = trainer({
    edges: ['Basic Skills', 'Elemental Connection'], classes: ['Mentor', 'Aura Guardian'],
    features: [{ name: 'The Power of Aura', featureId: 'aura-guardian-the-power-of-aura', rank: 2 }]
  });
  /* The Skill and the Type of the Edges. The two Mentor Skills; the Stat and the two Moves of Aura Guardian; for each of the two
   * Ranks of The Power of Aura, a Stat and an Ability. */
  assert.deepEqual(options(sheet), { edges: 2, features: 9 });
  // 2 Edges, the Training Feature, 10 Stat points, 5 Background Skills and 11 options.
  assert.equal(sheet.trainerChoicesLeft().count, 29, 'they count in what is left');
  Object.assign(sheet.state.edges[0], { skillName: 'Combat' });
  Object.assign(sheet.state.classes[0], { choice: 'Charm', choice2: 'Intimidate', choice3: 'Intuition' });
  Object.assign(sheet.state.classes[1], { statChoice: 'Attack' });
  Object.assign(sheet.state.features[0], { statChoice: 'Attack' });
  assert.deepEqual(options(sheet), { edges: 1, features: 5 }, 'a third Mentor Skill is no choice left');
});

test('A wrong Background is a problem at every Level, which holds LEVEL UP back (decided by the user)', () => {
  const background = { Combat: 'Adept', Focus: 'Novice', Guile: 'Pathetic', Charm: 'Pathetic', Stealth: 'Pathetic' };
  const problems = skills => [...trainer({ level: 12, skills, realRanks: true }).trainerProblemGroups().skills];
  assert.deepEqual(problems(background), []);
  assert.deepEqual(problems({ ...background, Focus: 'Adept' }), [
    'Choose exactly 1 Skill at Adept Rank (currently 2).', 'Choose exactly 1 different Skill at Novice Rank (currently 0).'
  ]);
});

test('Weight Class follows Core pp. 16 and 342', () => {
  const classes = { '54 lb': 2, '55 lb': 3, '110 lbs': 3, '111 lb': 4, '120 pounds': 4, '220lb': 4, '221 lb': 5, '900 lb': 5, '24 lb': 1, '10 kg': 1, '20 kg': 2, '25 kg': 3, '50 kg': 3, '68 kg': 4, '68,5 KG': 4, '100 kg': 4, '101 kg': 5 };
  for (const [text, expected] of Object.entries(classes)) assert.equal(weightClass(text), expected, text);
  for (const text of ['', undefined, '68', 'heavy', 'kg']) assert.equal(weightClass(text), null, `${text}: never guessed`);
});

test('No Feature or Edge gives a Trainer an Ability that changes the Weight Class', () => {
  const changing = catalog.abilities.filter(ability => /Weight Class/i.test(ability.effect)).map(({ id, name }) => ({ id, name }));
  assert.equal(changing.length, 3);
  const given = JSON.stringify([catalog.relations.grants, catalog.classes.map(item => item.choice), catalog.features.map(item => item.choice)]);
  changing.forEach(({ id, name }) => assert.ok(!given.includes(`"${id}"`) && !given.includes(`"${name}"`), `${name} would change it: apply it`));
  assert.ok(trainer());
});

test('The sheet applies these rules', () => {
  assert.match(app, /issues\.push\(\.\.\.bonusEdgeIssues\(using\)\)/);
  assert.match(app, /\$\('weight'\)\.addEventListener\('input',renderWeightClass\)/);
});

test('dated choices are judged Level by Level: no Level gives more than its slots and its Stat points (Core pp. 13-15, 19)', () => {
  const judge = options => datedProblems(options).map(({ kind, level, count, allowed }) => `${kind}@${level}:${count}/${allowed}`);
  const points = (level, ...stats) => stats.map(stat => ({ stat, level }));
  // Creation: 4 Edges, 4 Features and the free Training Feature, 10 Stat points with at most 5 in one Stat.
  const creation = { edges: [1, 1, 1, 1], features: [1, 1, 1, 1, 1], stats: points(1, ...Array(5).fill('HP'), ...Array(5).fill('Speed')) };
  assert.deepEqual(judge({ level: 1, ...creation }), []);
  assert.deepEqual(judge({ level: 1, ...creation, stats: points(1, ...Array(6).fill('HP')) }), ['creationStat@1:6/5']);
  // Level 2: one Edge, the bonus Skill Edge, one Stat point, and no Feature.
  assert.deepEqual(judge({ level: 2, edges: [2, 2], stats: points(2, 'HP') }), []);
  assert.deepEqual(judge({ level: 2, edges: [2, 2, 2], features: [2], stats: points(2, 'HP', 'Speed') }),
    ['edges@2:3/2', 'features@2:1/0', 'stats@2:2/1', 'freeStats@2:2/1']);
  // Level 5 with its Stat points: 1 point anywhere, and 2 more for the two Attacks only (Levels 2 and 4).
  const chosen = { 5: 'stats' };
  assert.deepEqual(judge({ level: 5, chosen, features: [5], stats: points(5, 'HP', 'Attack', 'Special Attack') }), []);
  assert.deepEqual(judge({ level: 5, chosen, stats: points(5, 'HP', 'Speed', 'Attack') }), ['freeStats@5:2/1']);
  assert.deepEqual(judge({ level: 5, chosen: { 5: 'feature' }, features: [5, 5] }), [], 'the milestone Feature');
  // A Level above the Trainer's comes from before a correction: the sheet names those choices.
  assert.deepEqual(judge({ level: 3, edges: [4, 4, 4], stats: points(4, 'HP', 'HP') }), []);
});
test('Retraining costs 2 Experience for a Feature or a Class, 1 for an Edge or a Stat point, paid from the bank (Core p. 22)', () => {
  assert.deepEqual(retrainCost('features', 2), { cost: 2, affordable: true });
  assert.deepEqual(retrainCost('classes', 1), { cost: 2, affordable: false });
  assert.deepEqual(retrainCost('edges', 1), { cost: 1, affordable: true });
  assert.deepEqual(retrainCost('stats', 0), { cost: 1, affordable: false });
  assert.throws(() => retrainCost('skills', 10), /Nothing of kind skills/);
});
test('a dated Stat point moves where its Level still gives what it gave (Core pp. 15, 19, 22)', () => {
  // Level 5 with the Stat milestone: 1 point of the Level, and 2 for the two Attacks, given for Levels 2 and 4.
  const extras = { HP: 2, Attack: 4, Defense: 2, 'Special Attack': 4, 'Special Defense': 2, Speed: 2 };
  const log = [{ stat: 'Attack', level: 5 }, { stat: 'Special Attack', level: 5 }, { stat: 'Speed', level: 5 }];
  const targets = index => statMoveTargets({ level: 5, chosen: { 5: 'stats' }, extras, log, index });
  assert.deepEqual(targets(0), ['Special Attack'], 'a milestone point stays on the two Attacks');
  assert.deepEqual(targets(2), ['HP', 'Attack', 'Defense', 'Special Attack', 'Special Defense']);
  // At creation, no Stat takes more than 5 points.
  const creation = [...Array(5).fill({ stat: 'Speed', level: 1 }), { stat: 'HP', level: 1 }];
  const moves = statMoveTargets({ level: 3, extras: { HP: 1, Attack: 0, Defense: 0, 'Special Attack': 0, 'Special Defense': 0, Speed: 5 }, log: creation, index: 5 });
  assert.deepEqual(moves, ['Attack', 'Defense', 'Special Attack', 'Special Defense']);
  assert.deepEqual(statMoveTargets({ log, index: 9 }), []);
});