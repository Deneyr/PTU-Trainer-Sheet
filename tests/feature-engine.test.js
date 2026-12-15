'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../feature-engine.js');

const { maxRank, rankOf, statChoiceKey, grantedFeatures } = globalThis.PTUFeatureEngine;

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
  const granted = choice => [...grantedFeatures(['root'], grants, () => choice).entries()];
  assert.deepEqual(granted('B'), [['two', 'root']]);
  assert.deepEqual(granted('A').slice(0, 2), [['one', 'root'], ['deep', 'one']]);
  assert.deepEqual(granted(undefined), [], 'nothing is guessed without a choice');
});
