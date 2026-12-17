'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../feature-engine.js');
require('../specialization-engine.js');
const { trainer, catalog, app } = require('./helpers/prerequisites.js');

const plain = value => JSON.parse(JSON.stringify(value));
const item = id => catalog.features.find(entry => entry.id === id);
const choices = (...names) => Object.fromEntries(names.map((name, index) => [index ? `choice${index + 1}` : 'choice', name]));
const sheet = trainer({ classes: ['Hex Maniac'] });
// Options of the select at a given position, without those that are disabled.
const open = (id, entry, position) => [...sheet.choiceControl(item(id), entry, 'features', 0).split('<select')[position].matchAll(/<option value="([^"]+)" (?!disabled)/g)].map(match => match[1]);

test('the nine Supernatural Classes are in full text', () => {
  const ids = plain(catalog.classes.filter(cls => cls.group === 'Supernatural').map(cls => cls.id));
  assert.equal(ids.length, 9);
  assert.deepEqual(plain(catalog.features.filter(entry => ids.includes(entry.classId) && !entry.effect)), []);
});

test('Aura Guardian chooses two Moves, and Aura Mastery two others (Core p. 177)', () => {
  const cls = catalog.classes.find(entry => entry.id === 'aura-guardian'), issue = (...names) => { const entry = { name: 'Aura Guardian', ...choices(...names) }; return trainer({ classes: [entry] }).classChoiceIssue(cls, entry); };
  assert.equal(issue('Detect'), 'Choose 2 different Moves');
  assert.equal(issue('Detect', 'Force Palm'), '');
  const mastery = (...names) => sheet.choiceIssue(item('aura-guardian-aura-mastery'), choices(...names));
  assert.equal(mastery('Aura Sphere'), 'Choose 2 different Moves');
  assert.equal(mastery('Aura Sphere', 'Aura Sphere'), 'Choose 2 different Moves');
  assert.equal(mastery('Aura Sphere', 'Drain Punch'), '');
});

test('a Ranked Feature asks for its options again at each Rank (Core p. 177)', () => {
  const power = (rank, ...names) => sheet.choiceIssue(item('aura-guardian-the-power-of-aura'), { rank, ...choices(...names) });
  assert.equal(power(1, 'Scrappy'), '');
  assert.equal(power(2, 'Scrappy'), 'Choose 2 different Abilities');
  assert.equal(power(2, 'Scrappy', 'Aura Storm'), '');
  assert.equal(power(1, 'Scrappy', 'Aura Storm'), 'Keep only 1 Ability');
});

test('Hex Maniac Studies opens Hex at Rank 3 only (Core p. 182)', () => {
  const id = 'hex-maniac-hex-maniac-studies', base = ['Confuse Ray', 'Curse', 'Hypnosis', 'Spite', 'Will-O-Wisp'];
  const issue = (rank, ...names) => sheet.choiceIssue(item(id), { rank, ...choices(...names) });
  assert.deepEqual(open(id, { rank: 1 }, 1), base);
  assert.deepEqual(open(id, { rank: 3, ...choices(...base.slice(0, 4)) }, 5), ['Will-O-Wisp', 'Hex']);
  assert.equal(issue(1, 'Curse', 'Hex'), 'Choose 2 different Moves');
  assert.equal(issue(3, ...base, 'Hex'), '');
  assert.equal(issue(3, 'Hex', ...base), 'Choose 6 different Moves', 'Hex was not open at Rank 1');
});

test('lowering a Rank drops the options chosen with it', () => {
  const context = { state: { features: [{ featureId: 'hex-maniac-hex-maniac-studies', rank: 2, ...choices('Curse', 'Spite', 'Hypnosis', 'Confuse Ray') }] }, featureOf: entry => item(entry.featureId), prunePicks() {} };
  const start = app.indexOf('function stepFeatureRank('), source = app.slice(start, app.indexOf('function statAllocation(', start));
  require('node:vm').runInNewContext(`${source};stepFeatureRank(0,-1)`, { ...context, window: { PTUFeatureEngine: globalThis.PTUFeatureEngine, PTUSpecializationEngine: globalThis.PTUSpecializationEngine } });
  assert.deepEqual(plain(context.state.features), [{ featureId: 'hex-maniac-hex-maniac-studies', rank: 1, choice: 'Curse', choice2: 'Spite' }]);
});
