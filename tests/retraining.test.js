'use strict';

// Retraining (Core p. 22): which dated choices can be given back, what it costs, and what still needs them.
const assert = require('node:assert/strict');
const test = require('node:test');
const { trainer } = require('./helpers/prerequisites.js');

const plain = value => JSON.parse(JSON.stringify(value));
const NOVICE = { Athletics: 'Novice', Focus: 'Novice' };
// Enduring Soul at Level 3, Staying Power at 5, and Shrug Off, which needs it, at 7 (Core p. 99).
const enduring = (extra = {}) => trainer({
  level: 7, skills: NOVICE, experience: 10, classes: [{ name: 'Enduring Soul', takenAt: 3 }],
  features: [{ featureId: 'enduring-soul-staying-power', name: 'Staying Power', takenAt: 5 },
    { featureId: 'enduring-soul-shrug-off', name: 'Shrug Off', takenAt: 7 }], ...extra
});
const status = (sheet, name) => plain(sheet.retrainStatus(sheet.retrainChoices().find(choice => choice.name === name)));

test('only the choices dated by a guided Level are retrained, from the lowest Level', () => {
  const sheet = trainer({
    level: 6, experience: 10, edges: [{ name: 'Basic Skills', skillName: 'Athletics', takenAt: 2 }, { name: 'Adept Skills', skillName: 'Focus' }],
    features: [{ featureId: 'type-expertise', name: 'Type Expertise', takenAt: 3, rank: 2, rankedAt: [5] },
      { featureId: 'trickster-bag-of-tricks', name: 'Bag of Tricks', takenAt: 4, grantedBy: 'trickster' }],
    statLog: [{ stat: 'Attack', level: 4 }]
  });
  assert.deepEqual(plain(sheet.retrainChoices()).map(({ type, level, name }) => `${type} ${level} ${name}`), [
    'edges 2 Basic Skills (Athletics)', 'features 3 Type Expertise', 'stats 4 1 point of Attack', 'features 5 Type Expertise (Rank 2)'
  ]);
});

test('a Feature or Class that another one needs stays, and the bank pays the cost (Core p. 22)', () => {
  const sheet = enduring();
  assert.deepEqual(status(sheet, 'Shrug Off'), { cost: 2, blockers: [], toCheck: [] });
  assert.deepEqual(status(sheet, 'Staying Power'), { cost: 2, blockers: ['Shrug Off needs it'], toCheck: [] });
  // The other Features of a Class need its root.
  assert.deepEqual(status(sheet, 'Enduring Soul').blockers, ['Staying Power, Shrug Off need it']);
  assert.deepEqual(status(enduring({ experience: 1 }), 'Shrug Off').blockers, ['it costs 2 Trainer Experience, and the bank holds 1']);
});

test('a Feature with Ranks gives them back one at a time, its last Rank first (decided by the user)', () => {
  const sheet = trainer({
    level: 6, experience: 10,
    features: [{ featureId: 'type-expertise', name: 'Type Expertise', takenAt: 3, rank: 2, rankedAt: [5], statChoice: 'Attack', statChoice2: 'Speed' }]
  });
  assert.deepEqual(status(sheet, 'Type Expertise (Rank 2)'), { cost: 2, blockers: [], toCheck: [] });
  assert.deepEqual(status(sheet, 'Type Expertise').blockers, ['its higher Ranks are retrained first, one at a time']);
});

test('a Stat point moves for 1 Experience, and only the bank can stop it', () => {
  const sheet = trainer({ level: 4, experience: 0, statLog: [{ stat: 'Speed', level: 2 }], speed: 6 });
  assert.deepEqual(status(sheet, '1 point of Speed'), { cost: 1, blockers: ['it costs 1 Trainer Experience, and the bank holds 0'], toCheck: [] });
});

test('the Trainer is put back as it was after each judgement', () => {
  const sheet = enduring(), before = JSON.stringify(sheet.state);
  for (const choice of sheet.retrainChoices()) sheet.retrainStatus(choice);
  assert.equal(JSON.stringify(sheet.state), before);
});

test('an Edge that raises a Skill to the Rank another choice needs stays: "This includes Edges that raise skill ranks" (Core p. 22)', () => {
  const sheet = trainer({
    level: 6, experience: 10, realRanks: true, skills: { Focus: 'Novice' }, classes: [{ name: 'Enduring Soul', takenAt: 3 }],
    edges: [{ name: 'Basic Skills', skillName: 'Athletics', takenAt: 2 }, { name: 'Adept Skills', skillName: 'Athletics', takenAt: 4 },
      { name: 'Basic Skills', skillName: 'Combat', takenAt: 2 }]
  });
  assert.deepEqual(status(sheet, 'Basic Skills (Athletics)').blockers, ['Enduring Soul, Adept Skills (Athletics) need it']);
  assert.deepEqual(status(sheet, 'Basic Skills (Combat)').blockers, []);
});
// ---------- What takes the place of a choice (lot R2)

const choiceNamed = (sheet, name) => sheet.retrainChoices().find(choice => choice.name === name);
const offered = (sheet, name) => sheet.retrainReplacements(choiceNamed(sheet, name));

test('a replacement is judged with the Trainer of the Level it takes, without the choice it replaces', () => {
  const sheet = enduring({ features: [{ featureId: 'enduring-soul-staying-power', name: 'Staying Power', takenAt: 5 },
    { featureId: 'enduring-soul-shrug-off', name: 'Shrug Off', takenAt: 7 }, { featureId: 'type-expertise', name: 'Type Expertise', takenAt: 3 }] });
  const names = name => offered(sheet, name).map(one => one.name);
  // At Level 3, Staying Power wasn't taken yet: it is open, and Shrug Off, which needs it, isn't.
  assert.ok(names('Type Expertise').includes('Staying Power'));
  assert.ok(!names('Type Expertise').includes('Shrug Off'));
  assert.ok(!names('Shrug Off').includes('Shrug Off'), 'the same Feature again changes nothing');
  assert.ok(offered(sheet, 'Shrug Off').every(one => one.type === 'features' || one.type === 'classes'), 'a Feature slot for a Feature slot');
});

test('Retraining takes the place and the Level of the choice, and the bank pays (Core p. 22)', () => {
  const sheet = enduring();
  const replacement = offered(sheet, 'Shrug Off').find(one => one.type === 'features' && !one.classEntry && !one.entry);
  assert.equal(sheet.retrain(choiceNamed(sheet, 'Shrug Off'), replacement, { confirmed: true }), '');
  assert.deepEqual(plain(sheet.state.features[1]), { name: replacement.name, takenAt: 7, featureId: replacement.id });
  assert.equal(sheet.state.features.length, 2);
  assert.equal(sheet.state.experience, 8);
});

test('nothing changes without the answer of the player, a blocked choice or a replacement that wasn\'t offered', () => {
  const sheet = enduring(), before = JSON.stringify(sheet.state);
  const anything = offered(sheet, 'Shrug Off')[0];
  assert.equal(sheet.retrain(choiceNamed(sheet, 'Shrug Off'), anything), 'The question of Core p. 22 is unanswered.');
  assert.equal(sheet.retrain(choiceNamed(sheet, 'Staying Power'), anything, { confirmed: true }),
    'Staying Power can\'t be retrained: Shrug Off needs it.');
  assert.equal(sheet.retrain(choiceNamed(sheet, 'Shrug Off'), { type: 'edges', id: 'basic-skills', name: 'Basic Skills' }, { confirmed: true }),
    'Basic Skills can\'t take the place of Shrug Off.');
  assert.equal(JSON.stringify(sheet.state), before);
});

test('the question quotes the book, and a Stat point only asks the GM (Core p. 22)', () => {
  const sheet = enduring();
  const feature = sheet.retrainQuestion(choiceNamed(sheet, 'Shrug Off'));
  assert.equal(feature.rules.length, 2);
  assert.match(feature.rules[0], /^You cannot Retrain Edges or Features that induce permanent effects/);
  assert.equal(feature.ask, 'Does your GM agree, and was Shrug Off never used for a permanent effect?');
  assert.deepEqual(plain(sheet.retrainQuestion({ type: 'stats', name: '1 point of Speed' })).ask, 'Does your GM agree?');
});

test('a Rank given back takes its Level with it, and a Feature slot can become one more Rank', () => {
  const sheet = trainer({
    level: 6, experience: 10, skills: NOVICE, classes: [{ name: 'Enduring Soul', takenAt: 3 }],
    features: [{ featureId: 'enduring-soul-staying-power', name: 'Staying Power', takenAt: 5 },
      { featureId: 'trickster-bag-of-tricks', name: 'Bag of Tricks', takenAt: 3, rank: 2, rankedAt: [5] }]
  });
  const rank = choiceNamed(sheet, 'Bag of Tricks (Rank 2)'), general = sheet.retrainReplacements(rank).find(one => one.type === 'features' && !one.classEntry && !one.entry);
  assert.equal(sheet.retrain(rank, general, { confirmed: true }), '');
  const [, bag, added] = plain(sheet.state.features);
  assert.equal(bag.rank, 1);
  assert.equal(bag.rankedAt, undefined);
  assert.equal(added.takenAt, 5);
  // Smith has 2 Ranks, the second for Adept Athletics and Focus (GoT p. 47): the slot of Staying Power becomes it, at Level 5.
  const smith = trainer({
    level: 6, experience: 10, skills: { Athletics: 'Adept', Focus: 'Adept' }, classes: [{ name: 'Enduring Soul', takenAt: 3 }],
    features: [{ featureId: 'smith', name: 'Smith', takenAt: 3 }, { featureId: 'enduring-soul-staying-power', name: 'Staying Power', takenAt: 5 }]
  });
  const staying = choiceNamed(smith, 'Staying Power'), second = smith.retrainReplacements(staying).find(one => one.name === 'Smith (Rank 2)');
  assert.equal(smith.retrain(staying, second, { confirmed: true }), '');
  assert.deepEqual(plain(smith.state.features), [{ featureId: 'smith', name: 'Smith', takenAt: 3, rank: 2, rankedAt: [5] }]);
});

test('a dated Stat point moves to another Stat and keeps its Level (Core pp. 19, 22)', () => {
  const sheet = trainer({ level: 3, experience: 1, speed: 6, statLog: [{ stat: 'Speed', level: 2 }] });
  const choice = choiceNamed(sheet, '1 point of Speed'), defense = sheet.retrainReplacements(choice).find(one => one.stat === 'Defense');
  assert.equal(sheet.retrain(choice, defense, { confirmed: true }), '');
  assert.deepEqual(plain(sheet.state.statLog), [{ stat: 'Defense', level: 2 }]);
  assert.equal(sheet.state.stats.Speed, 5);
  assert.equal(sheet.state.stats.Defense, 6);
  assert.equal(sheet.state.experience, 0);
});