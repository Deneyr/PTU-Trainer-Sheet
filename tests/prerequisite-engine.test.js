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

test('a granted choice counts its smallest option, unless one is already owned', () => {
  const { countTagged } = globalThis.PTUPrerequisiteEngine;
  const tags = { a: ['Orders'], b: ['Orders'], c: ['Orders'] };
  const grants = { pick: [{ oneOf: [{ feature: 'one' }, { feature: 'two' }] }], one: [{ order: 'a' }], two: [{ order: 'b' }, { order: 'c' }] };
  const count = (...owned) => countTagged('Orders', owned, id => tags[id], grants);
  assert.equal(count('one', 'two'), 3);
  assert.equal(count('pick'), 1);
  assert.equal(count('pick', 'two'), 2);
  assert.equal(count('one', 'a'), 1);
});
