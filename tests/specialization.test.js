'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');
require('../specialization-engine.js');

const plain = value => JSON.parse(JSON.stringify(value));
const state = result => result.ok ? 'ok' : result.unknown ? 'unknown' : 'invalid';
const ace = (choice, level = 1) => ({ name: 'Type Ace', level, choice });
const missing = result => [...result.missing];
const branchClasses = catalog.classes.filter(cls => cls.tags.includes('Branch'));

test('the four [Branch] Classes and their specializations', () => {
  assert.deepEqual(plain(branchClasses.map(cls => [cls.id, cls.choice.options.length, cls.choice.count || 1])), [
    ['stat-ace', 5, 1], ['style-expert', 5, 1], ['type-ace', 18, 1], ['researcher', 9, 2]
  ]);
  for (const cls of branchClasses) {
    const names = cls.choice.options.map(option => option.name);
    for (const feature of catalog.features.filter(item => item.classId === cls.id && item.name !== cls.name)) {
      assert.notEqual(feature.tags.includes('Branch'), names.includes(feature.specialization), `${feature.id} is either repeated or tied to one specialization`);
    }
  }
});

test('every Type has its first Feature, then three that need it and the Type-Linked Skill (Core pp. 120–128)', () => {
  const { requires } = catalog.relations, features = catalog.features.filter(item => item.classId === 'type-ace');
  assert.equal(features.length, 75);
  assert.deepEqual(features.filter(item => !item.effect || item.summary).map(item => item.id).length, 0, 'all in full text');
  for (const { name } of catalog.classes.find(cls => cls.id === 'type-ace').choice.options) {
    const [first, ...others] = features.filter(item => item.specialization === name);
    assert.deepEqual(plain(requires[first.id]), [{ feature: 'type-ace-type-ace' }, { specialization: name }]);
    assert.deepEqual(plain(others.map(item => requires[item.id])), ['Adept', 'Expert', 'Master'].map(rank => [{ feature: first.id }, { specializationSkill: rank }]));
    assert.equal([first, ...others].filter(item => item.tags.includes('Orders') && item.tags.includes('Stratagem')).length, 1, `${name} has one Stratagem`);
  }
});

test('each specialization is a Class entry with its own prerequisites', () => {
  const fire = ace('Fire'), bug = ace('Bug');
  const pokemon = [1, 2].map(() => ({ types: ['Fire'] })), sheet = trainer({ classes: [fire, bug], skills: { Focus: 'Novice' }, pokemon });
  assert.equal(state(sheet.check('type-ace', { scope: fire })), 'ok');
  assert.equal(state(sheet.check('type-ace', { scope: bug })), 'invalid');
  assert.match(missing(sheet.check('type-ace', { scope: bug }))[0], /Novice Command or Survival/);
  assert.deepEqual([sheet.classLabel(fire), sheet.classLabel(bug)], ['Type Ace · Fire', 'Type Ace · Bug']);
});

test('Elemental Connection must match the specialization', () => {
  const fire = ace('Fire'), bug = ace('Bug');
  const sheet = trainer({ classes: [fire, bug], edges: [{ name: 'Elemental Connection', type: 'Fire' }], skills: { Focus: 'Novice', Command: 'Novice' } });
  assert.doesNotMatch(sheet.check('type-ace', { scope: fire }).missing.join(), /Elemental Connection/);
  assert.match(sheet.check('type-ace', { scope: bug }).missing.join(), /Elemental Connection \(Bug\)/);
});

test('Features of one specialization never serve another', () => {
  const attack = { name: 'Stat Ace', choice: 'Attack' }, speed = { name: 'Stat Ace', choice: 'Speed' };
  const sheet = trainer({
    classes: [attack, speed], skills: { Command: 'Master' },
    features: [{ featureId: 'stat-ace-stat-maneuver', specialization: 'Attack' }, { featureId: 'stat-ace-stat-link', specialization: 'Attack' }, { featureId: 'stat-ace-stat-training', specialization: 'Speed' }]
  });
  assert.equal(sheet.check('stat-ace-stat-mastery', { scope: attack }).ok, true);
  assert.deepEqual(missing(sheet.check('stat-ace-stat-mastery', { scope: speed })), ['Stat Maneuver']);
  assert.deepEqual([sheet.classFeatureCount('stat-ace', attack), sheet.classFeatureCount('stat-ace', speed), sheet.classFeatureCount('stat-ace')], [3, 2, 5]);
  assert.deepEqual(missing(sheet.check('stat-ace-stat-embodiment', { scope: attack })), ['4 Stat Ace Features (3/4)']);
  const item = id => catalog.features.find(feature => feature.id === id);
  assert.equal(sheet.acquiredIndex(item('stat-ace-stat-link'), attack), 1);
  assert.equal(sheet.acquiredIndex(item('stat-ace-stat-link'), speed), -1, 'it can still be taken there');
});

test('Features of one Type need that Type, and find their own Class entry', () => {
  const bug = ace('Bug');
  const sheet = trainer({ classes: [ace('Fire'), bug], features: ['type-ace-insectoid-utility'], skills: { Survival: 'Adept' } });
  assert.equal(sheet.check('type-ace-iterative-evolution').ok, true);
  assert.deepEqual(missing(sheet.check('type-ace-chitin-shield')), ['Expert Command or Survival']);
  assert.deepEqual(missing(sheet.check('type-ace-clever-ruse', { scope: bug })), ['Dark as Chosen Type']);
  assert.equal(sheet.classFeatureCount('type-ace', bug), 2);
});

test('a [Branch] Feature taken twice counts as two Features', () => {
  const twice = types => trainer({ classes: types.map(type => ace(type)), features: types.map(specialization => ({ featureId: 'type-ace-type-refresh', specialization })) });
  assert.deepEqual(missing(twice(['Fire']).check('commander-s-voice')), ['2 [Orders] Features (1/2)']);
  assert.equal(twice(['Fire', 'Bug']).check('commander-s-voice').ok, true);
});

test('Stat Ace accepts the Style Expert whose Contest Stat corresponds (Core p. 112)', () => {
  const check = (choice, contest) => {
    const entry = { name: 'Stat Ace', choice }, classes = [entry, ...(contest === undefined ? [] : [{ name: 'Style Expert', choice: contest }])];
    const { missing: unmet } = trainer({ classes, skills: { Focus: 'Novice' } }).check('stat-ace', { scope: entry });
    return unmet.join();
  };
  assert.doesNotMatch(check('Special Attack', 'Beauty'), /Style Expert/);
  assert.match(check('Attack', 'Beauty'), /Style Expert \(Cool\)/);
  assert.match(check('Attack', ''), /Contest Stat of Style Expert/, 'the choice that it waits for');
  assert.match(check('Attack'), /One of: Ace Trainer \/ Style Expert/);
});

test('a Contest Stat opens its own Features, without manual review', () => {
  const beauty = { name: 'Style Expert', choice: 'Beauty' }, sheet = trainer({ classes: [beauty], skills: { Intuition: 'Novice', Command: 'Novice' } });
  assert.equal(sheet.check('style-expert-beautiful-ballet', { scope: beauty }).ok, true);
  assert.deepEqual(missing(sheet.check('style-expert-cool-conduct', { scope: beauty })), ['Cool as Chosen Contest Stat']);
  assert.equal(state(trainer({ skills: { Command: 'Novice' } }).check('style-expert-cool-conduct')), 'invalid', 'the Class is missing');
});

test('only valid, different specializations are accepted', () => {
  const cls = id => catalog.classes.find(item => item.id === id);
  const fire = ace('Fire'), again = ace('Fire'), none = ace(''), sheet = trainer({ classes: [fire, again, none, { name: 'Rider' }, { name: 'Rider' }] });
  assert.equal(sheet.classChoiceIssue(cls('type-ace'), fire), 'Fire is already chosen for another Type Ace');
  assert.equal(sheet.classChoiceIssue(cls('type-ace'), none), 'Choose one Type');
  assert.equal(sheet.classChoiceIssue(cls('rider'), sheet.state.classes[3]), 'Rider can only be taken once');
  const researcher = { name: 'Researcher', choice: 'Botany Research Field' };
  assert.equal(trainer({ classes: [researcher] }).classChoiceIssue(cls('researcher'), researcher), 'Choose 2 different Fields of Study');
  researcher.choice2 = 'Chemistry Research Field';
  assert.equal(trainer({ classes: [researcher] }).classChoiceIssue(cls('researcher'), researcher), '');
});

test('changing a specialization carries [Branch] Features and asks before losing the others', () => {
  const build = confirm => trainer({ confirm, classes: [ace('Fire'), ace('Bug')], features: [
    { featureId: 'type-ace-type-refresh', specialization: 'Fire' }, { featureId: 'type-ace-type-refresh', specialization: 'Bug' }, { featureId: 'type-ace-brightest-flame', name: 'Brightest Flame' }
  ] });
  const questions = [], refused = build(text => { questions.push(text); return false; });
  assert.equal(refused.setClassChoice(refused.state.classes[0], 'choice', 'Water'), false);
  assert.deepEqual([questions, refused.state.classes[0].choice, refused.state.features.length], [['Changing Fire to Water removes: Brightest Flame. Continue?'], 'Fire', 3]);
  const accepted = build(() => true);
  accepted.setClassChoice(accepted.state.classes[0], 'choice', 'Water');
  assert.deepEqual(plain(accepted.state.features).map(entry => entry.specialization), ['Water', 'Bug']);
});

test('removing a specialization removes its own Features only, after confirmation', () => {
  const build = confirm => trainer({ confirm, classes: [ace('Fire'), ace('Bug'), 'Juggler'], features: [
    { featureId: 'type-ace-type-refresh', specialization: 'Fire' }, { featureId: 'type-ace-type-refresh', specialization: 'Bug' }, 'type-ace-insectoid-utility', 'juggler-bounce-shot', 'blur'
  ] });
  const refused = build(() => false);
  assert.equal(refused.removeClass(0), false);
  assert.equal(refused.state.classes.length, 3);
  const sheet = build(() => true);
  sheet.removeClass(1);
  assert.deepEqual(plain(sheet.state.features).map(entry => entry.featureId), ['type-ace-type-refresh', 'juggler-bounce-shot', 'blur']);
  sheet.removeClass(1);
  assert.deepEqual(plain(sheet.state.features).map(entry => entry.featureId), ['type-ace-type-refresh', 'blur'], 'ordinary Classes too');
  assert.equal(trainer({ features: ['juggler-bounce-shot'] }).isOrphan({ featureId: 'juggler-bounce-shot' }), true, 'older leftovers are shown, not hidden');
});

test('Elite Trainer offers a [Branch] Feature once per specialization', () => {
  const trainings = ['agility-training', 'brutal-training', 'focused-training', 'inspired-training'], elite = 'elite-trainer-ace-trainer';
  const sheet = trainer({ classes: ['Ace Trainer', ace('Fire'), ace('Bug')], features: [elite, { featureId: 'type-ace-type-refresh', specialization: 'Fire' }, ...trainings] });
  const source = sheet.pickSources().find(item => item.feature.id === elite), refresh = sheet.pickChoices(source).filter(({ item }) => item.id === 'type-ace-type-refresh');
  assert.deepEqual(plain(refresh.map(({ value, blocked }) => [value, blocked])), [['type-ace-type-refresh::Fire', 'already acquired'], ['type-ace-type-refresh::Bug', '']]);
  assert.equal(sheet.pickChoices(source).some(({ item }) => item.id === 'type-ace-clever-ruse'), false, 'no Dark Ace here');
  sheet.setPick(elite, source.pick.id, 0, 'type-ace-type-refresh::Bug');
  assert.equal(sheet.state.features.at(-1).specialization, 'Bug');
  assert.equal(sheet.classFeatureCount('type-ace', sheet.state.classes[2]), 1, 'a picked Feature does not count');
});

// Saves made up to v0.4.138.
test('a single Type Ace entry becomes one Class entry per acquired Type', () => {
  const root = type => ({ name: 'Type Ace', featureId: 'type-ace-type-ace', classId: 'type-ace', className: 'Type Ace', specializationId: `type-ace:${type.toLowerCase()}`, specializationType: type, classInstanceId: `type-ace:${type.toLowerCase()}`, classInstanceType: type, level: 1 });
  const sheet = trainer({
    legacy: ['Bug', 'Fire', 'Water'].map(type => ({ id: `type-ace:${type.toLowerCase()}`, classId: 'type-ace', type })),
    classes: [{ name: 'Juggler' }, { name: 'Type Ace', level: 3, selectedSpecializationId: 'type-ace:bug' }, { name: 'Rider' }],
    features: [root('Fire'), root('Water'), { ...root('Water'), name: 'Flood', featureId: 'type-ace-flood' }, { name: 'Type Refresh', featureId: 'type-ace-type-refresh', classId: 'type-ace', level: 2 }, { featureId: 'blur' }]
  });
  sheet.normalizeSpecializations();
  assert.deepEqual(plain(sheet.state.classes), [{ name: 'Juggler' }, { name: 'Type Ace', level: 3, choice: 'Fire' }, { name: 'Type Ace', level: 3, choice: 'Water' }, { name: 'Rider' }], 'Bug was only a selected tab');
  assert.deepEqual(plain(sheet.state.features), [
    { name: 'Flood', featureId: 'type-ace-flood', classId: 'type-ace', className: 'Type Ace', level: 1 },
    { name: 'Type Refresh', featureId: 'type-ace-type-refresh', classId: 'type-ace', level: 2, specialization: 'Fire' }, { featureId: 'blur' }
  ]);
  assert.equal('classSpecializations' in sheet.state, false);
  const before = plain(sheet.state);
  sheet.normalizeSpecializations();
  assert.deepEqual(plain(sheet.state), before, 'loading again changes nothing');
});

test('the oldest saves keep their Types and [Branch] Features', () => {
  const sheet = trainer({
    classes: [{ name: 'Type Ace', chosenType: 'Fire', classInstanceId: 'a' }, { name: 'Type Ace', chosenType: 'Bug', classInstanceId: 'b' }],
    features: [{ name: 'Move Sync', featureId: 'type-ace-move-sync', classInstanceId: 'b' }, { name: 'Move Sync', featureId: 'type-ace-move-sync', classInstanceId: 'a' }]
  });
  sheet.normalizeSpecializations();
  assert.deepEqual(plain(sheet.state.classes), [{ name: 'Type Ace', choice: 'Fire' }, { name: 'Type Ace', choice: 'Bug' }]);
  assert.deepEqual(plain(sheet.state.features).map(entry => entry.specialization), ['Bug', 'Fire']);
});

test('the other [Branch] Classes deduce their specializations from their Features', () => {
  const sheet = trainer({
    classes: ['Style Expert', 'Stat Ace', 'Researcher'],
    features: ['style-expert-cool-conduct', 'style-expert-cute-cuddle', 'style-expert-style-flourish', 'stat-ace-stat-link', 'researcher-apothecary', 'researcher-chemist', 'researcher-seed-bag']
  });
  sheet.normalizeSpecializations();
  assert.deepEqual(plain(sheet.state.classes).map(entry => [entry.name, entry.choice, entry.choice2]), [
    ['Style Expert', 'Cool', undefined], ['Style Expert', 'Cute', undefined], ['Stat Ace', undefined, undefined],
    ['Researcher', 'Apothecary Research Field', 'Chemistry Research Field'], ['Researcher', 'Botany Research Field', undefined]
  ]);
  assert.equal(sheet.state.features[2].specialization, 'Cool');
  const statAce = sheet.state.classes[2];
  assert.equal(sheet.featuresOfClass(statAce).length, 1, 'Features wait for the Stat to be chosen');
  sheet.setClassChoice(statAce, 'choice', 'Speed');
  assert.equal(sheet.state.features[3].specialization, 'Speed');
});

test('the penalty of Disruption Order is defined (erratum to Core p. 120)', () => {
  assert.match(catalog.features.find(item => item.id === 'type-ace-disruption-order').effect, /-X to Accuracy Rolls, where X is your Type-Linked Skill Rank/);
});

test('Style Expert asks for 3d6 from Poffins in its own Contest Stat, on one Pokémon with Coordinator (Core p. 115)', () => {
  const ate = poffinDice => ({ types: [], totals: {}, moves: [], abilityKeywords: [], poffinDice }), cool = [ate({ Cool: 3 })];
  const check = (pokemon, choice, features = []) => trainer({ classes: [{ name: 'Style Expert', choice }], features, pokemon }).check('style-expert', { scope: { name: 'Style Expert', choice } });
  assert.equal(check(cool, 'Cool').invalid, true, 'three Pokémon without Coordinator');
  assert.equal(check(cool, 'Cool', ['coordinator-coordinator']).ok, true);
  assert.equal(check(cool, 'Cute', ['coordinator-coordinator']).invalid, true);
  assert.equal(check([...cool, ...cool, ...cool], 'Cool').ok, true);
  assert.equal(trainer({ pokemon: cool, features: ['coordinator-coordinator'] }).check('style-expert').unknown, true, 'the Contest Stat is still to choose');
});
