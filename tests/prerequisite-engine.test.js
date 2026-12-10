const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname, '..', 'prerequisite-engine.js'), 'utf8'), { window });
const engine = window.PTUPrerequisiteEngine;
const context = {
  hasFeature: id => id === 'owned-feature' || id === 'metamagic',
  skillRank: skill => ({ Focus: 6, Command: 2, 'Occult Education': 4 })[skill] ?? null,
  trainerLevel: 12,
  classFeatureCount: () => 3,
  featureRank: id => id === 'ranked' ? 2 : null
};

assert.equal(engine.evaluate({ type: 'all', conditions: [
  { type: 'feature', id: 'owned-feature' },
  { type: 'skillRank', skill: 'Focus', rank: 'Expert' }
]}, context).ok, true, 'AND succeeds when every condition is met');

assert.equal(engine.evaluate({ type: 'any', conditions: [
  { type: 'feature', id: 'missing-feature' },
  { type: 'skillRank', skill: 'Focus', rank: 'Master' }
]}, context).ok, true, 'OR succeeds when one alternative is met');

const failedAnd = engine.evaluate({ type: 'all', conditions: [
  { type: 'feature', id: 'missing-feature' },
  { type: 'skillRank', skill: 'Command', rank: 'Master' }
]}, context);
assert.equal(failedAnd.ok, false, 'AND fails when a required condition is unmet');
assert.equal(failedAnd.missing.length, 2, 'AND reports every missing prerequisite');
assert.ok(failedAnd.missing.some(x => x.includes('missing-feature')), 'AND identifies the missing Feature');
assert.ok(failedAnd.missing.some(x => x.includes('Master Command')), 'AND identifies the missing Skill Rank');
const failedOr = engine.evaluate({ type: 'any', conditions: [
  { type: 'feature', id: 'missing-feature' },
  { type: 'skillRank', skill: 'Command', rank: 'Master' }
]}, context);
assert.equal(failedOr.ok, false, 'OR fails when no alternative is met');
assert.equal(failedOr.missing.length, 2, 'OR reports the unmet alternatives');

const unknownSkill = engine.evaluate({ type: 'skillRank', skill: 'Unknown Skill', rank: 'Adept' }, context);
assert.equal(unknownSkill.unknown, true, 'unknown skill is not treated as satisfied');
assert.equal(unknownSkill.missing, undefined, 'unknown requirements are not reported as confirmed missing');
assert.ok(unknownSkill.review.length, 'unknown requirements are separated into manual review details');
assert.equal(engine.evaluate({ type: 'trainerLevel', level: 10 }, context).ok, true, 'Trainer Level condition is supported');
assert.equal(engine.evaluate({ type: 'classFeatureCount', count: 3 }, context).ok, true, 'Class Feature count condition is supported');
assert.equal(engine.evaluate({ type: 'featureRank', id: 'ranked', rank: 2 }, context).ok, true, 'Feature rank condition is supported');
assert.equal(engine.evaluate({ type: 'rankedFeature', rankPrerequisites: {
  '1': { type: 'feature', id: 'metamagic' },
  '2': { type: 'feature', id: 'missing-feature' }
}}, context, 2).ok, false, 'rank-specific prerequisite is enforced');
assert.equal(engine.evaluate({ type: 'rankedFeature', rankPrerequisites: {
  '1': { type: 'feature', id: 'metamagic' },
  '2': { type: 'feature', id: 'missing-feature' }
}}, context, 1).ok, true, 'lower rank does not require higher-rank prerequisite');

const refs = engine.collectFeatureRefs({ type: 'all', conditions: [
  { type: 'feature', id: 'one' },
  { type: 'any', conditions: [ { type: 'feature', id: 'two' }, { type: 'feature', id: 'three' } ] }
]});
assert.equal(JSON.stringify(refs.map(x => [x.id, x.operator])), JSON.stringify([['one', 'AND'], ['two', 'OR'], ['three', 'OR']]), 'graph references retain AND/OR grouping');

console.log('Prerequisite engine: 14 assertions passed.');
