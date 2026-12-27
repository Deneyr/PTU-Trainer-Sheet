'use strict';

// The Level of each choice: what is dated, how a save is repaired, and what the order of the dated choices breaks (Core pp. 13-15, 19).
const assert = require('node:assert/strict');
const test = require('node:test');
const { trainer } = require('./helpers/prerequisites.js');
const app = require('./helpers/app-source.js');

const plain = value => JSON.parse(JSON.stringify(value));
const NOVICE = { Athletics: 'Novice', Focus: 'Novice' };
// Enduring Soul at Level 3, then Staying Power and Shrug Off, which needs it (Core p. 99).
const enduring = (stayingPower, shrugOff, level = 7) => trainer({
  level, skills: NOVICE, classes: [{ name: 'Enduring Soul', takenAt: 3 }],
  features: [{ featureId: 'enduring-soul-staying-power', name: 'Staying Power', takenAt: stayingPower },
    { featureId: 'enduring-soul-shrug-off', name: 'Shrug Off', takenAt: shrugOff }]
});

test('a choice is judged at the Level it was taken at, with the Trainer of that time', () => {
  assert.deepEqual(plain(enduring(5, 7).datedIssues()), { classes: [], edges: [], features: [], stats: [] });
  const early = enduring(7, 5).datedIssues();
  assert.deepEqual(plain(early.features), ["Shrug Off, taken at Level 5: its prerequisites weren't met then (Staying Power)."]);
  // Taken freely, Staying Power counts as taken before: the order can't be judged.
  assert.deepEqual(plain(enduring(undefined, 5).datedIssues().features), []);
});

test('a Level gives only its slots and its Stat points to the dated choices', () => {
  const crowded = enduring(5, 5).datedIssues();
  assert.deepEqual(plain(crowded.features), ['Level 5 gives 1 Feature(s); 2 are dated at that Level (Core p. 19).']);
  const points = trainer({ level: 3, statLog: [{ stat: 'HP', level: 2 }, { stat: 'Speed', level: 2 }] }).datedIssues();
  assert.deepEqual(plain(points.stats), ['Level 2 gives 1 Stat point(s); 2 are dated at that Level (Core p. 19).',
    'Level 2: 2 Stat point(s) outside Attack and Special Attack, where only 1 can go: the milestone points are for these two (Core p. 19).']);
});

test('a correction that lowers the Level leaves the choices of the Levels above it, reported', () => {
  const lowered = enduring(5, 7, 6).datedIssues();
  assert.deepEqual(plain(lowered.features), ['Shrug Off is dated at Level 7, above Level 6.']);
});

test('a save keeps only valid Levels, and drops the Level that older ones put on every entry', () => {
  const sheet = trainer({ level: 9, speed: 7, classes: [{ name: 'Enduring Soul', level: 1, takenAt: 3 }],
    features: [{ featureId: 'enduring-soul-staying-power', name: 'Staying Power', level: 4, takenAt: 'x', rank: 3, rankedAt: [5, 'y', 8] }],
    edges: [{ name: 'Basic Skills', level: 2, takenAt: 99 }],
    statLog: [{ stat: 'Speed', level: 2 }, { stat: 'Speed', level: 4 }, { stat: 'Speed', level: 6 }, { stat: 'Power', level: 2 }] });
  sheet.normalizeHistory();
  assert.deepEqual(plain(sheet.state.classes), [{ name: 'Enduring Soul', takenAt: 3 }]);
  assert.deepEqual(plain(sheet.state.features), [{ featureId: 'enduring-soul-staying-power', name: 'Staying Power', rank: 3, rankedAt: [5, null] }]);
  assert.deepEqual(plain(sheet.state.edges), [{ name: 'Basic Skills' }]);
  // Speed has 2 points above its base: the latest one dated is forgotten.
  assert.deepEqual(plain(sheet.state.statLog), [{ stat: 'Speed', level: 2 }, { stat: 'Speed', level: 4 }]);
});

test('every way of taking a choice dates it while its Level is guided', () => {
  for (const site of ['owned.push(dated(entry(item)))', 'state.classes.push(dated({name:\'\'}))', 'state.features.push(dated({',
    'const entry=dated({...pickedEntry(', 'datedRanks(entry,entry.rank)', 'logStatPoint(name,delta)']) assert.ok(app.includes(site), site);
  assert.doesNotMatch(app, /\{\s*name[^}]*level:state\.level/, 'nothing is dated with the Level of today when it isn\'t guided');
});
