'use strict';

// The lists of Classes, Edges and General Features, as they are drawn, with what is reported above them.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { declaration, withCalls } = require('./helpers/app-functions.js');

const window = {};
for (const file of ['catalog.js', ...fs.readdirSync('.').filter(name => name.endsWith('-engine.js'))]) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
const CONSTANTS = [
  'RANKS', 'SKILLS', 'STAT_NAMES', 'RANK_SKILL_EDGES', 'EQUIPMENT_SLOTS', 'esc', 'BUILD_LISTS', 'CLASS_SLOTS', 'EDGE_CATEGORIES', 'SKILL_EDGE_ICONS', 'RANK_EDGE_FIELDS',
  'SKILL_EDGE_FIELDS', 'EXCLUSIVE_EDGES', 'FEATURE_CATEGORIES', 'ELEMENTAL_TYPES', 'CLASS_ICON_MAP', 'TREE_LEGEND', 'SUMMARY_LENGTH', 'LONG_TEXT', 'TREE_STATUS_LABELS'
];
const TESTED = ['renderEntries', 'drawClasses', 'drawEdges', 'drawGeneralFeatures', 'isGeneralFeatureEntry'];

// Draws one list of a Trainer. Returns the HTML of each part of the page by its id. selected: index of the Class shown.
function draw(type, { level = 1, selected = 0, ...data }) {
  const page = {}, element = id => page[id] ??= { innerHTML: '', textContent: '' };
  const state = {
    level, statMilestones: {}, skills: {}, stats: {}, classes: [], edges: [], features: [], pokemon: [], trainerMoves: [], equipmentCards: [], equipmentLoadout: {}, ...data
  };
  const context = { state, window: { ...window }, rulesCatalog: window.PTU_CATALOG, $: element, renderProfile() {}, captureRenderScroll() {}, restoreRenderScroll() {} };
  const source = withCalls(TESTED, Object.keys(context));
  vm.runInNewContext(`${CONSTANTS.map(declaration).join('\n')};var selectedClassIndex=${selected};${source};renderEntries('${type}')`, context);
  return Object.fromEntries(Object.entries(page).map(([id, { innerHTML, textContent }]) => [id, innerHTML || textContent]));
}
const cards = html => html.match(/<article [\s\S]*?<\/article>/g) || [];
const look = card => /class="([^"]*)"/.exec(card)[1];
const groups = html => [...html.matchAll(/build-group-heading"><strong>([^<]*)/g)].map(([, title]) => title);
const problems = html => [...html.matchAll(/<div class="validation-item">([^<]*)/g)].map(([, text]) => text);

test('the Edges are sorted by category, and the Skill Edges form a chain for each Skill', () => {
  const edges = [
    { name: 'Expert Skills', skillName: 'Combat' }, { name: 'Basic Skills', skillName: 'Combat' }, { name: 'Basic Skills' },
    { name: 'Skill Enhancement', skillNameA: 'Focus' }, { name: 'Categoric Inclination' }, { name: 'Elemental Connection', type: 'Fire' }, { name: '' }
  ];
  const page = draw('edges', { level: 6, edges }), list = page.edgesList;
  assert.deepEqual(groups(list), ['CRAFTING EDGES', 'POKÉMON TRAINING EDGES', 'COMBAT EDGES', 'OTHER EDGES', 'SKILL EDGES'], 'the longest one is the last');
  assert.match(list, /NO CRAFTING EDGES/);
  const chain = list.slice(list.indexOf('<strong>COMBAT</strong>'), list.indexOf('<strong>UNASSIGNED SKILL</strong>'));
  assert.deepEqual([...chain.matchAll(/entry-name">([^<]*)/g)].map(([, name]) => name), ['Basic Skills', 'Expert Skills'], 'from Basic to Master');
  assert.match(chain, /data-index="1" data-key="skillName"[\s\S]*<option value="Combat" selected>/);
  for (const field of ['data-index="3" data-key="skillNameA"', 'data-index="3" data-key="skillNameB"', 'data-index="4" data-key="skillCategory"', 'data-index="5" data-key="type"']) {
    assert.ok(list.includes(field), field);
  }
  assert.equal(cards(list).length, 6, 'an entry without a name is not shown');
  assert.match(page.edgesAddControl, /<input id="edgeToAdd" list="edgeCatalogOptions"[\s\S]*<option value="Iron Mind">[\s\S]*data-edge-add/);
  assert.equal(page.edgeSlotCount, '9 AVAILABLE', 'with the bonus Edges of Levels 2 and 6');
});

test('a Skill Edge reports its Level once, in the words of the rules of the Skill Edges', () => {
  const card = cards(draw('edges', { skills: { Combat: 'Novice' }, edges: [{ name: 'Adept Skills', skillName: 'Combat' }] }).edgesList)[0];
  assert.match(look(card), /is-invalid/);
  assert.match(card, /<div class="skill-edge-invalid">[^<]*Trainer Level/);
  assert.doesNotMatch(card, /current level is/);
});

test('the Edges report their number, and those that exclude each other (Core p. 56)', () => {
  const reported = problems(draw('edges', { edges: [{ name: 'Elemental Connection' }, { name: 'Mystic Senses' }] }).edgesValidation);
  assert.match(reported[0], /grants 4 Edge slots; 2 currently entered \(2 missing\)/);
  assert.ok(reported.includes('Elemental Connection: Choose a Type.'));
  assert.ok(reported.includes('Elemental Connection and Mystic Senses are mutually exclusive.'));
});

test('an empty option marks the card of what asks for it, and says which one (asked by the user)', () => {
  const card = (type, entry) => cards(draw(type, { level: 10, [type]: [entry] })[`${type}List`])[0];
  const isInvalid = html => /is-invalid/.test(look(html));
  const elemental = card('edges', { name: 'Elemental Connection' });
  assert.ok(isInvalid(elemental));
  assert.deepEqual(problems(elemental), ['Choose a Type.']);
  const stunt = { name: 'Skill Stunt', skillName: 'Combat' };
  assert.match(card('edges', stunt), /validation-item">Enter the /, 'a text to write counts too');
  assert.doesNotMatch(card('edges', { ...stunt, choice: 'Archery' }), /validation-item">Enter the /);
});

test('the General Features are sorted by category, without the empty ones', () => {
  const features = ['Guardian Orders', 'Agility Training', 'Focused Training', 'My own Feature'].map(name => ({ name }));
  const page = draw('features', { features: [...features, { name: 'Beast Master' }] });
  assert.deepEqual(groups(page.featuresList), ['TRAINING', 'ORDERS', 'OTHER'], 'what the catalogue does not have goes in the last one');
  assert.match(page.featuresList, /2 FEATURES[\s\S]*1 FEATURE</);
  assert.equal(page.featuresList.split('FREE TRAINING FEATURE').length, 2, 'only one is free');
  assert.match(page.featuresList, /<input list="featuresCatalog"[^>]*data-key="name"[^>]*value="My own Feature"/, 'its name can still be corrected');
  const names = page.featuresAddControl;
  assert.ok(names.includes('<option value="Guardian Orders">') && !names.includes('<option value="Ace Trainer">'), 'the Features of a Class are taken from its tree');
  assert.match(draw('features', {}).featuresList, /NO GENERAL FEATURES SELECTED/);
});

test('a Feature is invalid when its prerequisites are unmet, or when the Trainer has lost its Class', () => {
  const [card] = cards(draw('features', { features: [{ name: 'Type Sync' }] }).featuresList);
  assert.match(look(card), /is-invalid/);
  assert.match(card, /Prerequisite not currently met: /);
  const [orphan] = cards(draw('features', { features: [{ name: 'Perseverance', featureId: 'perseverance-ace-trainer', classId: 'ace-trainer' }] }).featuresList);
  assert.match(look(orphan), /is-invalid/);
  assert.match(orphan, /It belongs to Ace Trainer, which this Trainer doesn&#39;t have/);
});

test('each Class has its tab, and only the selected one is shown with its tree', () => {
  const classes = [{ name: 'Type Ace', choice: 'Fire' }, { name: 'Type Ace', choice: 'Water' }, { name: '' }];
  const page = draw('classes', { classes, selected: 1 }), tabs = page.classTabs;
  assert.deepEqual([...tabs.matchAll(/class-tab-copy"><strong>([^<]*)<\/strong><small>([^<]*)/g)].map(match => match.slice(1)), [['Type Ace', 'FIRE'], ['Type Ace', 'WATER'], ['NEW CLASS', 'SELECT A CLASS']]);
  assert.match(tabs, /class="class-select-tab is-active[^"]*" data-class-tab="1"/);
  assert.equal(cards(page.classesList).length, 1);
  assert.match(page.classesList, /<strong class="entry-name">Type Ace · Water<\/strong>/);
  assert.match(page.classesList, /class="tree-node active[^"]* is-root[" ]/);
  assert.match(draw('classes', { classes, selected: 2 }).classesList, /<input list="classesCatalog"/);
  assert.match(draw('classes', { classes, selected: 9 }).classTabs, /is-active[^"]*" data-class-tab="0"/, 'a Class that is gone gives its place');
  assert.match(draw('classes', {}).classesList, /NO CLASS SELECTED/);
});

test('a box of the tree can be taken, also to be reviewed, unless it is locked', () => {
  const statuses = new Set();
  for (const cls of window.PTU_CATALOG.classes) for (const level of [1, 20]) {
    const list = draw('classes', { level, classes: [{ name: cls.name, choice: cls.choice?.options?.[0]?.name }] }).classesList;
    for (const box of list.split('<div class="tree-node ').slice(1)) {
      const status = /^[\w-]+/.exec(box)[0], isRoot = /^[^"]*is-root/.test(box);
      statuses.add(status);
      assert.equal(box.includes('data-tree-add='), !isRoot && ['available', 'review'].includes(status), `${cls.name}: ${status}`);
    }
  }
  assert.ok(['available', 'review', 'locked'].every(status => statuses.has(status)), 'each of them is found');
});
