'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../feature-engine.js');

const { maxRank, rankOf, statChoiceKey, grantedFeatures, pickOptions, pickAllowance } = globalThis.PTUFeatureEngine;

test('a Rank is 1 by default and stays within [Ranked X]', () => {
  const ranked = { tags: ['+HP', 'Ranked 3'] };
  assert.equal(maxRank(ranked), 3);
  assert.equal(maxRank({ tags: ['+HP'] }), 1);
  assert.equal(maxRank(undefined), 1);
  assert.deepEqual([undefined, 0, 2, '3', 9, 'x'].map(rank => rankOf(ranked, { rank })), [1, 1, 2, 3, 3, 1]);
  assert.equal(rankOf({ tags: [] }, { rank: 4 }), 1);
});

test('each Rank stores its own Stat choice, and Rank 1 keeps the original field', () => {
  assert.deepEqual([1, 2, 3].map(statChoiceKey), ['statChoice', 'statChoice2', 'statChoice3']);
});

test('granted Features follow the Class choice and are resolved in chain', () => {
  const grants = { root: [{ byChoice: { A: 'one', B: 'two' } }], one: [{ feature: 'deep' }, { feature: 'root' }] };
  const granted = (...choices) => [...grantedFeatures(['root'], grants, () => choices).entries()];
  assert.deepEqual(granted('B'), [['two', 'root']]);
  assert.deepEqual(granted('A').slice(0, 2), [['one', 'root'], ['deep', 'one']]);
  assert.deepEqual(granted(), [], 'nothing is guessed without a choice');
  assert.deepEqual(granted('A', 'B').map(([id]) => id).slice(0, 2), ['one', 'two']);
});

test('a Feature given "if qualified" needs its prerequisites', () => {
  const grants = { root: [{ feature: 'easy', ifQualified: true }, { feature: 'hard', ifQualified: true }] };
  assert.deepEqual([...grantedFeatures(['root'], grants, () => [], id => id === 'easy').keys()], ['easy']);
});

test('picks list their options in order and count each Rank', () => {
  const items = [{ id: 'a', category: 'Skill' }, { id: 'b', category: 'Combat' }];
  const ids = pick => pickOptions(pick, items).map(option => option.id);
  assert.deepEqual(ids({ edges: ['z', { category: 'Skill' }] }), ['z', 'a']);
  assert.deepEqual(ids({ edges: [{ category: 'any' }] }), ['a', 'b']);
  assert.deepEqual(pickOptions({ features: [{ feature: 'f', requires: [{ edge: 'a' }] }] }, items), [{ id: 'f', requires: [{ edge: 'a' }] }]);
  assert.equal(pickAllowance({}, 1), 1);
  assert.equal(pickAllowance({ count: 2 }, 3), 6);
  assert.equal(pickAllowance({ per: 'statMilestone' }, 1, 2), 2);
});

test('a Feature gives another one through its grants or as an option of its picks', () => {
  const { givesFeature } = globalThis.PTUFeatureEngine;
  const source = { id: 'elite', picks: [{ id: 'pick', features: ['blur', { feature: 'agility-training' }] }] };
  assert.ok(givesFeature(source, 'blur'));
  assert.ok(givesFeature(source, 'agility-training'));
  assert.ok(givesFeature({ id: 'x' }, 'recipe', [{ feature: 'recipe' }, { ability: 'guts' }]));
  assert.equal(givesFeature(source, 'recipe', [{ ability: 'recipe' }]), false);
  assert.equal(givesFeature({ id: 'x' }, 'blur'), false);
});