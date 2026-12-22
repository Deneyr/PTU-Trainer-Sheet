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