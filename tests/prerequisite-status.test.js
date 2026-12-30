'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../version-engine.js');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const state = result => result.ok ? 'ok' : result.unknown ? 'unknown' : 'invalid';

test('a shared rank applies to every Skill it lists', () => {
  const result = trainer({ skills: { Athletics: 'Novice' } }).check('enduring-soul');
  assert.equal(state(result), 'invalid');
  assert.deepEqual([...result.missing], ['Novice Focus']);
});

test('"two of" needs two qualifying Skills', () => {
  const one = trainer({ skills: { Charm: 'Novice' } }).check('mentor');
  assert.match(one.missing[0], /^2 of Charm, /);
  assert.equal(trainer({ skills: { Charm: 'Novice', Intuition: 'Adept' } }).check('mentor').ok, true);
});

test('"or" lists need only one Skill beside their other conditions', () => {
  assert.equal(trainer({ edges: ['Grace'], skills: { Intuition: 'Novice' } }).check('coordinator').ok, true);
  assert.equal(state(trainer({ skills: { Intuition: 'Novice' } }).check('coordinator')), 'invalid');
  assert.equal(trainer({ skills: { 'Occult Education': 'Novice' } }).check('researcher').ok, true);
});

test('one-of Edges are checked by ownership', () => {
  assert.equal(state(trainer().check('provocateur')), 'invalid');
  assert.equal(trainer({ edges: ['Intimidating Presence'] }).check('provocateur').ok, true);
});

test('an Elemental Connection must have the required Type', () => {
  const connection = type => trainer({ edges: [{ name: 'Elemental Connection', type }] }).check('aura-guardian');
  assert.equal(connection('Fighting').ok, true);
  assert.equal(state(connection('Fire')), 'invalid');
  assert.equal(state(connection(undefined)), 'unknown');
  assert.equal(state(trainer().check('aura-guardian')), 'invalid');
});

test('Rune Master counts the Unown of the sheet (GoT p. 51)', () => {
  const unown = { types: ['Psychic'], totals: {}, speciesId: 'unown', abilityKeywords: [], family: 'Unown', moves: [] };
  const check = (...pokemon) => trainer({ skills: { 'Occult Education': 'Novice' }, pokemon }).check('rune-master');
  assert.equal(check(unown, unown).ok, true);
  assert.deepEqual([...check(unown).missing], ['2 Unown (1/2)']);
  assert.equal(state(check()), 'invalid', 'none is recorded');
});

test('alternative branches: one that may be met prevents a false failure', () => {
  const strong = { types: ['Fire'], totals: { Speed: 20 }, abilityKeywords: [], family: 'Cyndaquil', moves: [] };
  const check = skills => trainer({ skills, pokemon: [strong, strong, strong] }).check('stat-ace');
  assert.deepEqual([...check({ Command: 'Novice' }).choose], ['Stat of this Class']);
  assert.equal(state(check({})), 'invalid');
});

test('the Edges of the homebrew that ask for an item or for the Game Master', () => {
  const rules = globalThis.PTUVersionEngine.catalogAt(catalog, 'homebrew');
  const hacker = items => trainer({ rules, items, skills: { 'Technology Education': 'Adept', Focus: 'Novice' } }).check('defensive-hacking');
  assert.equal(hacker({ Datajack: 1 }).ok, true);
  assert.deepEqual([...hacker({ Datajack: 0 }).missing], ['Datajack in the inventory'], 'a Datajack used up is gone');
  assert.equal(state(hacker({})), 'invalid');
  const sheet = trainer({ rules }), item = rules.edges.find(({ id }) => id === 'glitched-existence');
  assert.deepEqual([...sheet.check('glitched-existence').review], ['Exposure to Glitch Phenomena', 'GM Permission']);
  assert.equal(sheet.check('glitched-existence', { gmAgreed: true }).ok, true);
  const field = entry => sheet.gameMasterField({ type: 'edges', item, entry, index: 2 });
  assert.match(field({}), /data-gm-agreed="edges" data-index="2"[^>]*> GM AGREED <small>Exposure to Glitch Phenomena, GM Permission/);
  assert.match(field({ gmAgreed: true }), / checked>/);
  assert.equal(sheet.gameMasterField({ type: 'edges', item: rules.edges.find(({ id }) => id === 'iron-mind'), entry: {}, index: 0 }), '');
});

test('Class roots, Class Feature counts and tags are counted', () => {
  const skills = { Command: 'Master' };
  const features = ['perseverance-ace-trainer', 'elite-trainer-ace-trainer'];
  const short = trainer({ classes: ['Ace Trainer'], features, skills }).check('champ-in-the-making-ace-trainer');
  assert.deepEqual([...short.missing], ['4 Ace Trainer Features (3/4)']);
  assert.equal(trainer({ classes: ['Ace Trainer'], features: [...features, 'top-percentage-ace-trainer'], skills }).check('champ-in-the-making-ace-trainer').ok, true);
  assert.equal(trainer({ features: ['agility-training', 'focused-training'] }).check('commander-s-voice').ok, true);
  assert.deepEqual([...trainer({ features: ['agility-training'] }).check('commander-s-voice').missing], ['2 [Orders] Features (1/2)']);
});

test('Orders given by a Feature count, including the one chosen with Commander', () => {
  const orders = [{ featureId: 'ravager-orders', grantedBy: 'commander-commander', pick: 'order-feature' }];
  assert.equal(trainer({ features: ['ravager-orders'] }).check('commander-s-voice').ok, true);
  assert.equal(trainer({ classes: ['Commander'], features: orders }).check('commander-s-voice').ok, true);
  assert.equal(trainer({ classes: ['Commander'], features: orders }).check('complex-orders-commander').ok, true, 'Mastermind is Commander');
  assert.equal(trainer({ classes: ['Commander'], features: orders }).owns('strike-again'), true);
  assert.equal(trainer({ classes: ['Commander'] }).check('complex-orders-commander').ok, false, 'no Order is guessed before the choice');
  assert.deepEqual([...trainer({ features: ['ravager-orders'] }).check('complex-orders-commander').missing], ['Commander']);
});

test('Mentor Skills are chosen with the Class, and decide the Lessons', () => {
  const skills = { Charm: 'Expert', Intuition: 'Novice' }, features = ['lessons-mentor'];
  const unsure = trainer({ classes: ['Mentor'], skills, features });
  assert.equal(state(unsure.check('move-tutor-mentor')), 'unknown');
  assert.equal(unsure.owns('empowered-development-mentor'), false);
  const mentor = trainer({ classes: [{ name: 'Mentor', choice: 'Charm', choice2: 'Intuition' }], skills, features });
  assert.equal(mentor.check('move-tutor-mentor').ok, true);
  assert.deepEqual([...mentor.check('lifelong-learning-mentor').missing], ['Move Tutor', 'Master in a Mentor Skill']);
  assert.equal(mentor.owns('empowered-development-mentor'), true);
  assert.equal(mentor.owns('changing-viewpoints-mentor'), true);
  assert.equal(mentor.owns('corrective-learning-mentor'), false, 'Intimidate is not a Mentor Skill here');
});

test('Athlete accepts Athletic Initiative, printed "Athletic Prowess"', () => {
  assert.equal(trainer({ skills: { Athletics: 'Adept' }, edges: ['Athletic Initiative'] }).check('athlete').ok, true);
});

test('each Rank has its own conditions, and an acquisition without a Rank is Rank 1', () => {
  const skills = { Acrobatics: 'Adept', Stealth: 'Adept' }, act = 'advanced-capture-techniques-capture-specialist';
  const hunter = trainer({ classes: ['Capture Specialist'], features: [act], skills });
  assert.equal(hunter.check(act).ok, true);
  assert.equal(hunter.check(act, { rank: 2 }).ok, true);
  assert.equal(state(hunter.check(act, { rank: 3 })), 'invalid');
  assert.equal(state(hunter.check('captured-momentum-capture-specialist')), 'invalid');
  const ranked = rank => trainer({ classes: ['Capture Specialist'], features: [{ featureId: act, rank }] });
  assert.equal(ranked(2).check('captured-momentum-capture-specialist').ok, true);
  assert.equal(state(ranked(1).check('captured-momentum-capture-specialist')), 'invalid');
});

test('each Rank counts as a Feature of its Class, and granted Features do not', () => {
  const features = [{ featureId: 'martial-artist-martial-training', rank: 3 }, 'martial-artist-martial-achievement'];
  const artist = trainer({ classes: [{ name: 'Martial Artist', choice: 'Guts' }], features });
  assert.equal(artist.classFeatureCount('martial-artist'), 5);
  assert.equal(artist.owns('martial-artist-wrestlemania'), true);
  assert.equal(artist.owns('martial-artist-soft-landing'), false);
});

test('Trainer Level and Stat totals are compared', () => {
  assert.equal(state(trainer({ level: 5 }).check('expert-skills')), 'invalid');
  assert.equal(trainer({ level: 6 }).check('expert-skills').ok, true);
  assert.deepEqual([...trainer({ skills: { Acrobatics: 'Master' }, speed: 19 }).check('multi-tasking').missing], ['20 Speed Stat']);
  assert.equal(trainer({ skills: { Acrobatics: 'Master' }, speed: 20 }).check('multi-tasking').ok, true);
});

test('no prerequisite means available', () => {
  assert.equal(trainer().check('let-me-help-you-with-that').ok, true);
});
