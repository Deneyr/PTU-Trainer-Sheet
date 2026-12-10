const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'app.js'), 'utf8');
const start = source.indexOf('function prereqStatus(');
const end = source.indexOf('function missingPrerequisiteMarkup', start);
assert.ok(start >= 0 && end > start, 'prerequisite status function is present');
const SKILLS = ['Acrobatics','Athletics','Combat','Intimidate','Stealth','Survival','General Education','Medicine Education','Occult Education','Pokémon Education','Technology Education','Guile','Perception','Charm','Command','Focus','Intuition'];
const RANKS = ['Pathetic','Untrained','Novice','Adept','Expert','Master'];
const state = {
  level: 1,
  skills: Object.fromEntries(SKILLS.map(name => [name, 'Untrained'])),
  features: [], edges: [], classes: []
};
const catalog = {
  features: [{ id: 'inspired-training', name: 'Inspired Training' }],
  edges: [{ id: 'grace', name: 'Grace' }, { id: 'elemental-connection', name: 'Elemental Connection' }, { id: 'confidence-artist', name: 'Confidence Artist' }, { id: 'intimidating-presence', name: 'Intimidating Presence' }, { id: 'charmer', name: 'Charmer' }],
  classes: []
};
const context = {
  state, SKILLS: SKILLS.map(name => [name]), RANKS,
  rank: name => RANKS.indexOf(state.skills[name] || 'Untrained') + 1,
  catalogFor: type => catalog[type] || [],
  ownedFeature: id => state.features.some(item => item.featureId === id),
  evaluatePrerequisite: () => ({ ok: false, unknown: true, reason: 'manual review', missing: ['manual review'] })
};
vm.runInNewContext(source.slice(start, end), context);
const check = expression => context.prereqStatus(expression);

state.skills.Athletics = 'Novice';
let result = check('Novice Athletics and Focus');
assert.equal(result.ok, false, 'a second skill in a shared-rank requirement is checked');
assert.equal(result.unknown, false, 'known skill-rank failures are confirmed invalidity');
assert.ok(result.missing.includes('Novice Focus'), 'the exact missing skill rank is reported');

state.skills.Charm = 'Novice';
result = check('Two of Charm, Intimidate, Intuition, or Pokémon Education at Novice Rank');
assert.equal(result.ok, false, 'two-of skill requirement fails with only one qualifying skill');
assert.ok(result.missing[0].includes('2 of Charm'), 'the two-of requirement is identified');
state.skills.Intuition = 'Novice';
assert.equal(check('Two of Charm, Intimidate, Intuition, or Pokémon Education at Novice Rank').ok, true, 'two-of skill requirement succeeds with two qualifying skills');

state.edges.push({ name: 'Grace' });
assert.equal(check('Grace').ok, true, 'Edge prerequisites are recognized as owned');
state.edges = [];
result = check('Grace; OR Inspired Training');
assert.equal(result.ok, false, 'an OR between prerequisite branches fails when both known branches are unmet');
assert.equal(result.unknown, false, 'fully known failed OR branches are confirmed invalidity');
state.features.push({ featureId: 'inspired-training' });
assert.equal(check('Grace; OR Inspired Training').ok, true, 'one satisfied branch satisfies the class prerequisite');
state.features = [];
result = check('Grace, Own 2 Unown; OR 3 Pokémon with the chosen stat at 20 or higher');
assert.equal(result.unknown, true, 'an untracked alternative branch prevents a false invalidity result');
state.edges.push({ name: 'Grace' });
assert.equal(check('One of Confidence Artist, Intimidating Presence, or Charmer').ok, false, 'a one-of Edge prerequisite is validated');
state.edges.push({ name: 'Intimidating Presence' });
assert.equal(check('One of Confidence Artist, Intimidating Presence, or Charmer').ok, true, 'a selected one-of Edge satisfies the requirement');
state.edges.push({ name: 'Elemental Connection' });
result = check('Elemental Connection (Psychic)');
assert.equal(result.ok, false, 'an untyped Elemental Connection does not satisfy a type-specific requirement');
assert.equal(result.unknown, true, 'the selected Elemental Connection Type remains manual review until recorded');
assert.equal(result.missing.length, 0, 'unverified Type selection is not falsely labelled as a confirmed missing prerequisite');
assert.ok(result.review.length > 0, 'unverified Type selection is shown as manual review');

result = check('Novice Focus; Own 2 Unown');
assert.equal(result.unknown, false, 'a known unmet AND prerequisite remains invalid even beside an untracked condition');
assert.ok(result.missing.includes('Novice Focus'), 'the known unmet AND condition is still identified');

state.skills['General Education'] = 'Novice';
assert.equal(check('An Education Skill at Novice Rank').ok, true, 'generic Education Skill requirement is recognized');

console.log('Prerequisite status: 22 assertions passed.');
