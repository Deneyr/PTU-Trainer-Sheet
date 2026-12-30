'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../prerequisite-engine.js');

const { evaluate, requiredLevel, featureLinks } = globalThis.PTUPrerequisiteEngine;
const context = {
  hasFeature: id => ['owned', 'ranked'].includes(id),
  featureName: id => id,
  featureRank: id => id === 'ranked' ? 2 : null,
  skillNames: ['Focus', 'Command'],
  skillRank: name => ({ Focus: 6, Command: 2 })[name],
  trainerLevel: 12
};
const owned = { feature: 'owned' }, missing = { feature: 'missing' }, manual = { manual: 'Ask the GM' };
const focus = { skill: 'Focus', rank: 'Expert' }, command = { skill: 'Command', rank: 'Master' };

test('AND needs every condition and reports each failure', () => {
  assert.equal(evaluate({ all: [owned, focus] }, context).ok, true);
  const failed = evaluate({ all: [missing, command, manual] }, context);
  assert.equal(failed.invalid, true);
  assert.equal(failed.unknown, false);
  assert.deepEqual(failed.missing, ['missing', 'Master Command']);
  assert.deepEqual(failed.review, ['Ask the GM']);
});

test('a choice still to make is told apart from what a person must confirm', () => {
  const branch = { ...context, specialization: { label: 'Type', count: 1, options: [] } }, fire = { specialization: 'Fire' };
  const waiting = evaluate({ all: [owned, fire] }, branch);
  assert.deepEqual([waiting.unknown, waiting.review, waiting.choose], [true, [], ['Type of this Class']]);
  assert.deepEqual(evaluate({ any: [missing, fire, { specialization: 'Water' }] }, branch).choose, ['Type of this Class'], 'the alternatives wait for the same choice');
  const both = evaluate({ all: [fire, manual] }, branch);
  assert.deepEqual([both.unknown, both.review, both.choose], [true, ['Ask the GM'], ['Type of this Class']]);
  assert.deepEqual(evaluate({ any: [fire, manual] }, branch).choose, [], 'a person may confirm the other alternative');
  assert.deepEqual(evaluate({ all: [missing, fire] }, branch).missing, ['missing']);
});

test('an item is looked for in the bag, and the Game Master agrees once', () => {
  const given = { ...context, hasItem: id => id === 'datajack', itemName: () => 'Enhanced Sight' }, asked = { gameMaster: 'GM Permission' };
  assert.equal(evaluate({ item: 'datajack' }, given).ok, true);
  assert.deepEqual(evaluate({ item: 'enhanced-sight' }, given).missing, ['Enhanced Sight in the inventory']);
  assert.deepEqual(evaluate(asked, given).review, ['GM Permission']);
  assert.equal(evaluate(asked, { ...given, gmAgreed: true }).ok, true);
});

test('the single conditions of a list include those of its groups', () => {
  assert.deepEqual(globalThis.PTUPrerequisiteEngine.singleConditions([owned, { any: [focus, { all: [command, manual] }] }]), [owned, focus, command, manual]);
});

test('OR needs one condition and reports the alternatives together', () => {
  assert.equal(evaluate({ any: [missing, focus] }, context).ok, true);
  assert.deepEqual(evaluate({ any: [missing, command] }, context).missing, ['One of: missing / Master Command']);
  const uncertain = evaluate({ any: [missing, manual] }, context);
  assert.equal(uncertain.unknown, true);
  assert.deepEqual(uncertain.missing, []);
});

test('Skill conditions support lists, counts and any Skill', () => {
  assert.equal(evaluate({ skill: ['Focus', 'Command'], rank: 'Master' }, context).ok, true);
  assert.equal(evaluate({ skill: ['Focus', 'Command'], rank: 'Master', count: 2 }, context).ok, false);
  assert.equal(evaluate({ skill: 'any', rank: 'Untrained', count: 2 }, context).ok, true);
});

test('Feature Ranks are compared, or reviewed when the Rank is not recorded', () => {
  assert.equal(evaluate({ feature: 'ranked', rank: 2 }, context).ok, true);
  assert.equal(evaluate({ feature: 'ranked', rank: 3 }, context).invalid, true);
  assert.equal(evaluate({ feature: 'owned', rank: 2 }, context).unknown, true);
  assert.equal(evaluate({ feature: 'missing', rank: 2 }, context).invalid, true);
});

test('an unsupported condition is never treated as met', () => {
  assert.equal(evaluate({ moon: 'full' }, context).unknown, true);
});

test('requiredLevel reads nested conditions', () => {
  assert.equal(requiredLevel({ all: [{ level: 9 }, owned] }), 9);
  assert.equal(requiredLevel({ any: [{ level: 9 }, { level: 5 }] }), 5);
  assert.equal(requiredLevel({ all: [] }), 1);
});

test('featureLinks keeps the AND/OR grouping', () => {
  assert.deepEqual(featureLinks({ all: [{ feature: 'one' }, { any: [{ feature: 'two' }, { feature: 'three', rank: 2 }] }] }),
    [{ id: 'one', rank: null, operator: 'AND' }, { id: 'two', rank: null, operator: 'OR' }, { id: 'three', rank: 2, operator: 'OR' }]);
});

test('conditions on the Pokémon of the Trainer count those on the sheet', () => {
  const outcome = result => result.ok ? 'ok' : result.unknown || result.review?.length ? 'unknown' : 'invalid';
  const fact = more => ({ types: ['Fire'], totals: { Speed: 15 }, speciesId: 'cyndaquil', family: 'Cyndaquil', moves: ['ember'], abilityKeywords: [], ...more });
  const judge = (condition, pokemon, chosen) => outcome(evaluate(condition, { ownedPokemon: () => pokemon, specialization: chosen && { options: [{ name: chosen }] } }));
  assert.equal(judge({ ownedPokemon: 1, type: 'chosen' }, [fact()], 'Fire'), 'ok');
  assert.equal(judge({ ownedPokemon: 2, type: 'chosen' }, [fact(), fact({ types: ['Water'] })], 'Fire'), 'invalid');
  assert.equal(judge({ ownedPokemon: 1, type: 'chosen' }, [fact()]), 'unknown', 'no Type chosen yet');
  assert.equal(judge({ ownedPokemon: 2, type: 'chosen' }, [fact()]), 'invalid', 'too few whatever the Type');
  assert.equal(judge({ ownedPokemon: 1, withStat: 'chosen', min: 15 }, [fact()], 'Speed'), 'ok');
  assert.equal(judge({ ownedPokemon: 1, withStat: 'chosen', min: 16 }, [fact()], 'Speed'), 'invalid');
  assert.equal(judge({ ownedPokemon: 1, species: 'unown' }, [fact({ speciesId: 'unown' })]), 'ok');
  assert.equal(judge({ ownedPokemon: 1, withKeyword: 'Defensive' }, [fact()]), 'invalid');
  assert.equal(judge({ ownedPokemon: 2, sameFamily: true }, [fact(), fact({ speciesId: 'quilava' })]), 'ok');
  assert.equal(judge({ ownedPokemon: 2, sameMove: true }, [fact({ moves: ['ember', 'dig'] }), fact({ moves: ['dig'] })]), 'ok');
  assert.equal(judge({ ownedPokemon: 2, sameMove: true }, [fact({ moves: ['ember', 'ember'] }), fact({ moves: ['dig'] })]), 'invalid');
  assert.equal(judge({ ownedPokemon: 1 }, []), 'invalid', 'no Pokémon on the sheet is no Pokémon');
  // Dice from Poffins in the Contest Stat chosen (Core p. 115). Until it is chosen, the Pokémon must still share one.
  const poffins = { ownedPokemon: 2, withPoffins: 'chosen', min: 3 }, ate = poffinDice => fact({ poffinDice });
  assert.equal(judge(poffins, [ate({ Cool: 3 }), ate({ Cool: 4, Cute: 1 })], 'Cool'), 'ok');
  assert.equal(judge(poffins, [ate({ Cool: 3 }), ate({ Cool: 2, Cute: 3 })], 'Cool'), 'invalid');
  assert.equal(judge(poffins, [ate({ Cool: 3 }), ate({ Cool: 3 })]), 'unknown');
  assert.equal(judge(poffins, [ate({ Cool: 3 }), ate({ Cute: 3 })]), 'invalid', 'no Contest Stat is shared');
});

// ---------- The conditions of an element, their waivers, and the facts the context works out

const engine = globalThis.PTUPrerequisiteEngine;
const relations = {
  requires: { plain: [{ level: 5 }] },
  requiresByRank: { ranked: { 1: [{ feature: 'base' }], 2: [{ skill: 'Focus', rank: 'Adept' }], 3: [{ feature: 'top', rank: 2 }] } }
};

test('a Rank needs its own conditions and those of the Ranks before it (data/README.md)', () => {
  assert.deepEqual(engine.conditionsOf(relations, 'plain', 3), [{ level: 5 }]);
  assert.deepEqual(engine.conditionsOf(relations, 'ranked'), [{ feature: 'base' }]);
  assert.deepEqual(engine.conditionsOf(relations, 'ranked', 2), [{ feature: 'base' }, { skill: 'Focus', rank: 'Adept' }]);
  assert.equal(engine.conditionsOf(relations, 'ranked', 3).length, 3);
  assert.deepEqual(engine.conditionsOf(relations, 'unknown'), []);
  assert.deepEqual(engine.conditionsOf(undefined, 'plain'), []);
});

test('the links of an element mark those needed from a later Rank', () => {
  assert.deepEqual(engine.prerequisiteLinks(relations, 'ranked'), [
    { id: 'base', rank: null, operator: 'AND' }, { id: 'top', rank: 3, operator: 'RANK' }
  ]);
  assert.deepEqual(engine.prerequisiteLinks(relations, 'plain'), []);
});

test('a waiver passes every condition, or counts every Skill as Master, and leaves the context as it is', () => {
  const given = { ...context, skillRank: () => 1 }, conditions = [{ skill: 'Focus', rank: 'Master' }];
  assert.equal(engine.judgeConditions(conditions, given).invalid, true);
  assert.equal(engine.judgeConditions(conditions, given, 'skills').ok, true);
  assert.equal(engine.judgeConditions([{ level: 50 }], given, 'skills').invalid, true, 'only the Skills are waived');
  assert.equal(engine.judgeConditions([{ level: 50 }, { manual: 'GM' }], given, 'all').ok, true);
  assert.equal(given.skillRank('Focus'), 1);
});

test('a Feature taken in two specializations counts as two [Tag] Features', () => {
  const orders = id => ({ id, tags: ['Orders'] }), other = { id: 'blur', tags: ['+Speed'] };
  assert.equal(engine.taggedFeatureCount([orders('a'), orders('b'), other, undefined], [], 'Orders'), 2);
  assert.equal(engine.taggedFeatureCount([orders('a')], [orders('a'), orders('a'), undefined], 'Orders'), 2);
  assert.equal(engine.taggedFeatureCount([orders('a'), orders('b')], [orders('a'), orders('a')], 'Orders', ['a']), 1, 'except leaves it out');
});

test('the Types of the Type-Linked Classes, and whether one is still to choose', () => {
  assert.deepEqual(engine.linkedTypes([{ linkedType: 'Grass' }, { linkedType: 'chosen', chosen: ['Fire'] }]), { types: ['Grass', 'Fire'], open: false });
  assert.deepEqual(engine.linkedTypes([{ linkedType: 'Water' }, { linkedType: 'chosen', chosen: [] }]), { types: ['Water'], open: true });
  assert.deepEqual(engine.linkedTypes([]), { types: [], open: false });
});