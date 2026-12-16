'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer } = require('./helpers/prerequisites.js');

const plain = value => JSON.parse(JSON.stringify(value));
const source = (sheet, feature, pick) => sheet.pickSources().find(item => item.feature.id === feature && item.pick.id === pick);
const choice = (sheet, feature, pick, id, slot = 0) => {
  const open = source(sheet, feature, pick);
  return sheet.pickChoices(open, open.entries[slot]).find(option => option.item.id === id);
};
const ACT = 'advanced-capture-techniques-capture-specialist', ROOT = 'capture-specialist-capture-specialist';

test('Capture Techniques are given two by two, by the Class and by each Rank', () => {
  const sheet = trainer({ classes: ['Capture Specialist'], features: [{ featureId: ACT, rank: 3 }] });
  assert.equal(source(sheet, ROOT, 'technique').allowed, 2);
  assert.equal(source(sheet, ACT, 'technique').allowed, 6);
  sheet.setPick(ROOT, 'technique', 0, 'snare-capture-specialist');
  assert.equal(sheet.owns('snare-capture-specialist'), true);
  assert.equal(sheet.classFeatureCount('capture-specialist'), 4, 'the Class Feature and three Ranks');
  assert.equal(choice(sheet, ACT, 'technique', 'snare-capture-specialist').blocked, 'already acquired');
  assert.match(choice(sheet, ACT, 'technique', 'false-strike-capture-specialist').blocked, /^3 of Acrobatics, /);
  assert.equal(choice(sheet, ACT, 'technique', 'curve-ball-capture-specialist').blocked, '');
});

test('Each Rank of Bag of Tricks gives two Trickster Techniques', () => {
  const id = 'trickster-bag-of-tricks', techniques = ['mind-games', 'escape-artist', 'shell-game', 'impromptu-trick'].map(name => `trickster-${name}`);
  const sheet = trainer({ classes: ['Trickster'], features: [{ featureId: id, rank: 2 }] });
  assert.equal(source(sheet, id, 'technique').allowed, 4);
  techniques.forEach((technique, slot) => sheet.setPick(id, 'technique', slot, technique));
  assert.deepEqual(techniques.map(technique => sheet.owns(technique)), [true, true, true, true]);
  assert.equal(sheet.classFeatureCount('trickster'), 3, 'the Class Feature and two Ranks');
  sheet.state.features.find(entry => entry.featureId === id).rank = 1;
  sheet.prunePicks();
  assert.deepEqual(techniques.map(technique => sheet.owns(technique)), [true, true, false, false]);
});

test('Capture Skills can be taken twice, and each gives a Skill Edge', () => {
  const sheet = trainer({ classes: ['Capture Specialist'] }), id = 'capture-skills-capture-specialist';
  sheet.setPick(ROOT, 'technique', 0, id);
  assert.equal(choice(sheet, ROOT, 'technique', id, 1).blocked, '');
  sheet.setPick(ROOT, 'technique', 1, id);
  assert.equal(source(sheet, id, 'skill-edge').allowed, 2);
  sheet.setPick(id, 'skill-edge', 0, 'basic-skills');
  sheet.setPick(id, 'skill-edge', 1, 'basic-skills');
  assert.deepEqual(plain(sheet.state.edges), Array(2).fill({ name: 'Basic Skills', grantedBy: id, pick: 'skill-edge' }));
  sheet.setPick(ROOT, 'technique', 1, 'snare-capture-specialist');
  assert.equal(sheet.state.edges.length, 1, 'replacing a Feature drops what it gave');
  sheet.state.classes = [];
  sheet.prunePicks();
  assert.deepEqual([sheet.state.edges.length, sheet.state.features.length], [0, 0]);
});

test('Elite Trainer ignores prerequisites, and opens to other Features once all four are owned', () => {
  const elite = 'elite-trainer-ace-trainer', trainings = ['agility-training', 'brutal-training', 'focused-training', 'inspired-training'];
  const sheet = trainer({ classes: ['Ace Trainer'], features: [elite] });
  assert.equal(choice(sheet, elite, 'training', 'brutal-training').blocked, '');
  assert.equal(choice(sheet, elite, 'training', 'quick-switch'), undefined);
  sheet.setPick(elite, 'training', 0, 'brutal-training');
  assert.equal(sheet.check('brutal-training').ok, true);
  const full = trainer({ classes: ['Ace Trainer'], features: [elite, ...trainings], skills: { Command: 'Novice' } });
  assert.equal(choice(full, elite, 'training', 'brutal-training').blocked, 'already acquired');
  assert.equal(choice(full, elite, 'training', 'perseverance-ace-trainer').blocked, '');
  assert.notEqual(choice(full, elite, 'training', 'top-percentage-ace-trainer').blocked, '', 'it must be qualified for');
  assert.equal(choice(full, elite, 'training', 'mobilize-commander'), undefined);
});

test('Dilettante only waives Skill prerequisites', () => {
  const id = 'dilettante-hobbyist', sheet = trainer({ classes: ['Hobbyist'], features: [{ featureId: id, rank: 2 }] });
  assert.equal(source(sheet, id, 'edge').allowed, 2);
  assert.equal(choice(sheet, id, 'edge', 'instinctive-aptitude').blocked, '');
  assert.match(choice(sheet, id, 'feature', 'commander-s-voice').blocked, /\[Orders\]/);
  assert.ok(choice(sheet, id, 'feature', 'agility-training'), 'any [Training] Feature');
  sheet.setPick(id, 'edge', 0, 'instinctive-aptitude');
  const entry = sheet.state.edges[0];
  assert.equal(sheet.check('instinctive-aptitude').ok, false);
  assert.equal(sheet.check('instinctive-aptitude', sheet.acquisitionContext(entry)).ok, true);
});

test('Look and Learn replaces the normal prerequisites with the listed ones', () => {
  const id = 'look-and-learn-hobbyist', build = edges => trainer({ classes: ['Hobbyist'], features: [id], edges });
  assert.equal(choice(build([]), id, 'action-point', 'coaching-athlete').blocked, 'Swimmer');
  const sheet = build(['Swimmer']);
  assert.equal(choice(sheet, id, 'action-point', 'coaching-athlete').blocked, '');
  sheet.setPick(id, 'action-point', 0, 'coaching-athlete');
  assert.equal(sheet.check('coaching-athlete').ok, true);
  assert.equal(sheet.classFeatureCount('athlete'), 0);
  sheet.state.edges.length = 0;
  assert.match(sheet.pickIssues().find(issue => issue.startsWith('Coaching')), /Unmet prerequisite: Swimmer/);
});

test('Dabbler gives an Edge for each milestone spent on Stats', () => {
  const sheet = trainer({ level: 20, classes: ['Hobbyist'], features: ['dabbler-hobbyist'], milestones: { 5: 'stats', 10: 'edges', 20: 'stats', 30: 'stats' } });
  assert.equal(source(sheet, 'dabbler-hobbyist', 'edge').allowed, 2, 'Level 30 is not reached');
});

test('older saves keep their Capture Techniques and Lessons without spending slots', () => {
  const sheet = trainer({
    classes: ['Capture Specialist', 'Mentor'],
    features: ['snare-capture-specialist', 'fast-pitch-capture-specialist', 'curve-ball-capture-specialist', 'lessons-mentor', 'corrective-learning-mentor']
  });
  sheet.normalizeGrantedPicks();
  assert.deepEqual(plain(sheet.state.features.map(entry => [entry.featureId, entry.grantedBy ?? null])), [
    ['snare-capture-specialist', ROOT], ['fast-pitch-capture-specialist', ROOT], ['curve-ball-capture-specialist', null], ['lessons-mentor', null]
  ], 'only two Techniques are open, and the Lessons Feature gives every Lesson');
});
