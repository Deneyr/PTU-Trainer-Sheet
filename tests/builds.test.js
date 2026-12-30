'use strict';

// The lists of Classes, Edges and General Features, as they are drawn, with what is reported above them.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { declaration, withCalls } = require('./helpers/app-functions.js');

const window = {};
for (const file of ['catalog.js', 'assets/icons/icons.js', ...fs.readdirSync('.').filter(name => name.endsWith('-engine.js'))]) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
const CONSTANTS = [
  'RANKS', 'SKILLS', 'STAT_NAMES', 'RANK_SKILL_EDGES', 'EQUIPMENT_SLOTS', 'esc', 'BUILD_LISTS', 'CLASS_SLOTS', 'EDGE_CATEGORIES', 'deckView', 'DECK_VIEWS', 'cardMark', 'DECK_STATUS', 'RANK_EDGE_FIELDS',
  'SKILL_EDGE_FIELDS', 'EXCLUSIVE_EDGES', 'FEATURE_CATEGORIES', 'CLASS_TONES', 'CLASS_MARKS', 'ELEMENTAL_TYPES', 'SUMMARY_LENGTH', 'LONG_FREQUENCY', 'TREE_TEXT_LINES', 'TREE_STATES'
];
const TESTED = ['renderEntries', 'drawClasses', 'drawEdges', 'drawGeneralFeatures', 'isGeneralFeatureEntry'];

// Draws one list of a Trainer. Returns the HTML of each part of the page by its id. selected: index of the Class shown.
// view: what the player looks at in the deck, with open: the index of the entries unfolded, or the text of their key.
function draw(type, { level = 1, selected = 0, view = {}, ...data }) {
  const page = {}, element = id => page[id] ??= { innerHTML: '', textContent: '' };
  const state = {
    level, statMilestones: {}, skills: {}, stats: {}, classes: [], edges: [], features: [], pokemon: [], trainerMoves: [], equipmentCards: [], equipmentLoadout: {}, ...data
  };
  const context = { state, window: { ...window }, rulesCatalog: window.PTU_CATALOG, $: element, renderProfile() {}, captureRenderScroll() {}, restoreRenderScroll() {} };
  const source = withCalls(TESTED, Object.keys(context)), { open = [], ...shown } = view;
  const list = JSON.stringify(type === 'features' ? type : 'edges');
  const look = `Object.assign(DECK_VIEWS[${list}],${JSON.stringify(shown)});for(const key of ${JSON.stringify(open)})DECK_VIEWS[${list}].open.add(state[${list}][key]||key)`;
  vm.runInNewContext(`${CONSTANTS.map(declaration).join('\n')};var selectedClassIndex=${selected};${source};${look};renderEntries('${type}')`, context);
  return Object.fromEntries(Object.entries(page).map(([id, { innerHTML, textContent }]) => [id, innerHTML || textContent]));
}
const cards = html => html.match(/<article [\s\S]*?<\/article>/g) || [];
const look = card => /class="([^"]*)"/.exec(card)[1];
const problems = html => [...html.matchAll(/<div class="validation-item">([^<]*)/g)].map(([, text]) => text);

// The cards of a deck, each one as [name, status, what is under its name].
const deck = html => cards(html).map(card => {
  const [, name] = /<strong>([^<]*)/.exec(card), under = card.split('</strong>')[1].split('</span>\n   <span class="deck-mark')[0];
  return [name, /is-invalid|needs-review|is-gear/.exec(look(card))?.[0] || 'valid', under.replace(/<[^>]*>/g, '').trim()];
});
const names = html => deck(html).map(([name]) => name);
const EDGES = [
  { name: 'Kip Up' }, { name: 'Expert Skills', skillName: 'Combat' }, { name: 'Basic Skills', skillName: 'Combat' }, { name: 'Basic Skills' },
  { name: 'Skill Enhancement', skillNameA: 'Focus', skillNameB: 'Guile' }, { name: 'Elemental Connection', type: 'Fire' }, { name: '' }
];

// The tabs of a deck, each one as [category, number, whether something is wrong in it, whether it is open].
const tabsOf = html => [...html.matchAll(/<button[\s\S]*?<\/button>/g)]
  .map(([tab]) => [/data-deck-category="([^"]*)/.exec(tab)[1], /<small>([^<]*)/.exec(tab)[1], tab.includes('deck-alert'), tab.includes('aria-pressed="true"')]);

test('the Edges have a tab for each category of the book, with their number and a mark when something is wrong', () => {
  const tabs = view => tabsOf(draw('edges', { level: 6, edges: EDGES, view }).edgesTabs);
  assert.deepEqual(tabs({}), [['All', '6 EDGES', true, true], ['Skill', '4 EDGES', true, false], ['Combat', '1 EDGE', true, false],
    ['Crafting', '0 EDGES', false, false], ['Pokémon Training', '0 EDGES', false, false], ['Other', '1 EDGE', false, false]]);
  const shown = category => names(draw('edges', { level: 6, edges: EDGES, view: { category } }).edgesList);
  assert.deepEqual(shown('All'), ['Combat', 'Basic Skills', 'Skill Enhancement', 'Kip Up', 'Elemental Connection'], 'one card for the Skill');
  assert.deepEqual(shown('Combat'), ['Kip Up']);
  assert.match(draw('edges', { edges: EDGES, view: { category: 'Crafting' } }).edgesList, /NO CRAFTING EDGES/);
});

test('the field offers the Edges of the tab, and never filters the cards (asked by the user)', () => {
  const page = view => draw('edges', { level: 6, edges: EDGES, view }), offered = html => [...html.matchAll(/<option value="([^"]*)/g)].map(([, name]) => name);
  assert.ok(offered(page({}).edgesAddControl).includes('Iron Mind') && offered(page({}).edgesAddControl).includes('Kip Up'));
  const combat = offered(page({ category: 'Combat' }).edgesAddControl);
  assert.ok(combat.includes('Kip Up') && !combat.includes('Iron Mind'));
  assert.doesNotMatch(page({}).edgesAddControl, /data-deck-search/);
  // What is wrong and the slots never depend on the tab.
  for (const part of ['edgesValidation', 'edgesSlots']) assert.equal(page({ category: 'Other' })[part], page({})[part]);
  assert.ok(problems(page({}).edgesValidation).length);
});

test('a card unfolds in place, with what the Edge asks for', () => {
  const list = open => draw('edges', { level: 6, edges: EDGES, view: { open } }).edgesList;
  assert.doesNotMatch(list([]), /<select|data-remove/);
  assert.match(list([3]), /data-index="3" data-key="skillName"/, 'a Skill Edge without its Skill has a card of its own');
  assert.match(list([4]), /data-index="4" data-key="skillNameA"[\s\S]*data-index="4" data-key="skillNameB"/);
  assert.match(list([5]), /data-index="5" data-key="type"[\s\S]*<option value="Fire" selected>[\s\S]*data-remove="edges" data-index="5"/);
  const [skill] = cards(list(['skill Combat']));
  assert.deepEqual([...skill.matchAll(/<h4>([^<]*)/g)].map(([, name]) => name), ['Basic Skills', 'Expert Skills'], 'from Basic to Master');
  assert.match(skill, /data-index="2" data-key="skillName"[\s\S]*<option value="Combat" selected>/);
});

test('the chain of a Skill shows its Background, the Ranks of its Edges, and the next one to take', () => {
  const chain = (level, base, edges) => {
    const [track] = cards(draw('edges', { level, skills: { Combat: base }, edges: edges.map(name => ({ name, skillName: 'Combat' })), view: { category: 'Skill' } }).edgesList);
    return [...track.matchAll(/rank-step ([\w-]+)"[\s\S]*?<strong>([^<]*)<\/strong><small>([^<]*)/g)].map(([, step, name, text]) => `${name} ${step} ${text}`);
  };
  assert.deepEqual(chain(6, 'Untrained', ['Basic Skills', 'Adept Skills']),
    ['NOVICE is-taken Basic Skills', 'ADEPT is-taken Adept Skills', 'EXPERT is-next Expert Skills', 'MASTER is-locked After Expert']);
  assert.deepEqual(chain(6, 'Adept', ['Expert Skills']),
    ['NOVICE is-base Background', 'ADEPT is-base Background', 'EXPERT is-taken Expert Skills', 'MASTER is-locked Level 12']);
  assert.deepEqual(chain(2, 'Pathetic', ['Basic Skills'])[0], 'UNTRAINED is-taken Basic Skills');
  assert.deepEqual(chain(1, 'Pathetic', ['Basic Skills'])[0], 'UNTRAINED is-locked Not at creation', 'Core p. 14');
});

test('the slots have a mark each, those over the limit apart, and the Features count those of the Classes', () => {
  const marks = html => [...html.matchAll(/<strong>([^<]*)<\/strong>\s*<span[^>]*>([\s\S]*?)<\/span>/g)]
    .map(([, count, row]) => [count, (row.match(/is-used/g) || []).length, (row.match(/<i /g) || []).length, (row.match(/is-over/g) || []).length]);
  const edges = names => marks(draw('edges', { edges: names.map(name => ({ name })) }).edgesSlots);
  assert.deepEqual(edges(['Kip Up']), [['1 / 4', 1, 4, 0]]);
  assert.deepEqual(edges(['Kip Up', 'Acrobat', 'Leader', 'Smooth', 'Stamina']), [['5 / 4', 5, 5, 1]]);
  const page = draw('features', { classes: [{ name: 'Ace Trainer' }], features: [{ name: 'Agility Training' }, { name: 'Dive' }] });
  assert.deepEqual(marks(page.featuresSlots), [['2 / 4', 2, 4, 0], ['1 / 1', 1, 1, 0]], 'Ace Trainer and Dive, then the free Training Feature');
});

test('a Skill Edge reports its Level once, in the words of the rules of the Skill Edges', () => {
  const edges = [{ name: 'Adept Skills', skillName: 'Combat' }];
  const [card] = cards(draw('edges', { skills: { Combat: 'Novice' }, edges, view: { open: ['skill Combat'] } }).edgesList);
  assert.match(look(card), /is-invalid/);
  assert.match(problems(card).join(), /Requires Trainer Level 2\./);
  assert.doesNotMatch(card, /current level is/);
});

test('the Edges report their number, and those that exclude each other (Core p. 56)', () => {
  const reported = problems(draw('edges', { edges: [{ name: 'Elemental Connection' }, { name: 'Mystic Senses' }] }).edgesValidation);
  assert.match(reported[0], /grants 4 Edge slots; 2 currently entered \(2 missing\)/);
  assert.ok(reported.includes('Elemental Connection: Choose a Type.'));
  assert.ok(reported.includes('Elemental Connection and Mystic Senses are mutually exclusive.'));
});

test('an empty option marks the card of what asks for it, and says which one (asked by the user)', () => {
  const card = (type, entry) => cards(draw(type, { level: 10, [type]: [entry], view: { open: [0] } })[`${type}List`])[0];
  const isInvalid = html => /is-invalid/.test(look(html));
  const elemental = card('edges', { name: 'Elemental Connection' });
  assert.ok(isInvalid(elemental));
  assert.deepEqual(problems(elemental), ['Choose a Type.']);
  const stunt = { name: 'Skill Stunt', skillName: 'Combat' };
  assert.match(card('edges', stunt), /validation-item">Enter the /, 'a text to write counts too');
  assert.doesNotMatch(card('edges', { ...stunt, choice: 'Archery' }), /validation-item">Enter the /);
});

test('the General Features have a tab for each category of the book, and what the catalogue does not have is in the last one', () => {
  const features = ['Guardian Orders', 'Agility Training', 'Focused Training', 'My own Feature', 'Beast Master'].map(name => ({ name }));
  const page = view => draw('features', { features, view }), shown = view => names(page(view).featuresList);
  assert.deepEqual(tabsOf(page({}).featuresTabs), [['All', '5 FEATURES', true, true], ['Pokémon Raising and Battling', '0 FEATURES', false, false],
    ['Training', '2 FEATURES', true, false], ['Orders', '1 FEATURE', true, false], ['Combat', '0 FEATURES', false, false], ['Other', '2 FEATURES', true, false]]);
  assert.deepEqual(shown({}), ['Agility Training', 'Focused Training', 'Guardian Orders', 'My own Feature', 'Beast Master']);
  assert.deepEqual(shown({ category: 'Training' }), ['Agility Training', 'Focused Training']);
  assert.equal(page({}).featuresList.split('TRAINING · FREE').length, 2, 'only one is free');
  assert.match(page({ open: [3] }).featuresList, /<input list="featuresCatalog"[^>]*data-key="name"[^>]*value="My own Feature"/, 'its name can still be corrected');
  const offered = page({}).featuresAddControl, orders = page({ category: 'Orders' }).featuresAddControl;
  assert.ok(offered.includes('<option value="Guardian Orders">') && !offered.includes('<option value="Ace Trainer">'), 'the Features of a Class are taken from its tree');
  assert.ok(orders.includes('<option value="Guardian Orders">') && !orders.includes('<option value="Agility Training">'));
  assert.match(draw('features', {}).featuresList, /NO FEATURES/);
});

test('the folded card of a Feature tells when it can be used, its Rank, and what it adds to the Stats', () => {
  const card = entry => cards(draw('features', { level: 20, features: [entry] }).featuresList)[0];
  const use = html => [...(/deck-use">([\s\S]*?)<\/span><span class="deck-line/.exec(html)?.[1] || '').matchAll(/>([^<]+)</g)].map(([, text]) => text);
  assert.deepEqual(use(card({ name: 'Walk It Off' })), ['Daily – Extended Action', '+1 HP']);
  assert.deepEqual(use(card({ name: 'Commander’s Voice' })), [], 'nothing for what always applies');
  assert.deepEqual(use(card({ name: 'Smith', rank: 2 })), ['+2 ATTACK'], 'each Rank applies its tags again (Core p. 58)');
  const expertise = card({ name: 'Type Expertise', rank: 2, statChoice: 'HP', statChoice2: 'Speed' });
  assert.deepEqual(use(expertise), ['+1 HP', '+1 SPEED']);
  assert.match(expertise, /COMBAT · RANK 2 \/ 2/);
});

test('a Feature whose prerequisites the sheet can’t judge is to confirm, neither right nor wrong', () => {
  // Moves of the player’s own have no Frequency on the sheet, and the Feature asks for Scene or Daily ones.
  const { name } = window.PTU_CATALOG.features.find(({ id }) => id === 'fighter-s-versatility');
  const trainerMoves = ['First Dance', 'Second Dance'].map(move => ({ name: move, learned: true }));
  const page = draw('features', { level: 20, trainerMoves, features: [{ name, statChoice: 'Speed' }] });
  assert.equal(deck(page.featuresList)[0][1], 'needs-review');
  assert.match(page.featuresList, /deck-line">To confirm: 2 known Scene or Daily Moves \(0\/2\)/);
  assert.equal(tabsOf(page.featuresTabs)[0][2], false, 'its tab has no red mark');
});

test('a choice still to make is named, and never shown as something to confirm', () => {
  const classes = [{ name: 'Researcher', choice: 'Artificer Research Field' }], crystal = 'researcher-crystal-resonance';
  const skills = { 'Occult Education': 'Master', 'Technology Education': 'Master' };
  const features = ['researcher-crystal-artificer', crystal].map(featureId => ({ featureId, name: window.PTU_CATALOG.features.find(({ id }) => id === featureId).name, classId: 'researcher' }));
  const page = draw('classes', { level: 20, classes, skills, features, edges: [{ name: 'Skill Stunt', skillName: 'Occult Education' }] });
  const node = page.classesList.split('<div class="tree-node ').find(box => box.includes(`data-feature-rules="${crystal}"`));
  assert.match(node, /^active-review/);
  assert.match(node, /<b>TO CHOOSE<\/b> Skill Stunt \(Dowsing\)/);
  assert.doesNotMatch(node, /TO CONFIRM<\/b>/);
});

test('the field of a free text offers what other elements ask of it', () => {
  const list = name => draw('edges', { edges: [{ name }], view: { open: [0] } }).edgesList;
  assert.match(list('Skill Stunt'), /list="asked-edges-0-choice"[\s\S]*<datalist id="asked-edges-0-choice"><option value="Dowsing">/);
  assert.doesNotMatch(list('Weapon of Choice'), /<datalist/);
});

test('a Feature unfolds with its Ranks, its options and its rules', () => {
  const features = [{ name: 'Type Expertise', rank: 2, statChoice: 'HP' }], list = open => draw('features', { level: 20, features, view: { open } }).featuresList;
  assert.doesNotMatch(list([]), /<select|data-remove/);
  const card = list([0]);
  assert.match(card, /RANK 2 \/ 2[\s\S]*data-key="statChoice"[\s\S]*data-key="statChoice2"[\s\S]*data-key="choice"/);
  assert.match(card, /TAGS<\/b> \[\+Any Stat\] \[Ranked 2\][\s\S]*data-remove="features" data-index="0"/);
});

test('a Feature is invalid when its prerequisites are unmet, or when the Trainer has lost its Class', () => {
  const [card] = cards(draw('features', { features: [{ name: 'Type Sync' }], view: { open: [0] } }).featuresList);
  assert.match(look(card), /is-invalid/);
  assert.match(card, /Prerequisite not currently met: /);
  const [orphan] = cards(draw('features', { features: [{ name: 'Perseverance', featureId: 'perseverance-ace-trainer', classId: 'ace-trainer' }] }).featuresList);
  assert.match(look(orphan), /is-invalid/);
  assert.match(orphan, /deck-line">It belongs to Ace Trainer, which this Trainer doesn&#39;t have/);
});

test('each Class has its tab, and only the selected one is shown with its tree', () => {
  const classes = [{ name: 'Type Ace', choice: 'Fire' }, { name: 'Type Ace', choice: 'Water' }, { name: '' }];
  const page = draw('classes', { classes, selected: 1 }), tabs = page.classTabs;
  assert.deepEqual([...tabs.matchAll(/class-tab-copy"><strong>([^<]*)<\/strong><small>([^<]*)/g)].map(match => match.slice(1)), [['Type Ace', 'FIRE'], ['Type Ace', 'WATER'], ['NEW CLASS', 'SELECT A CLASS']]);
  assert.match(tabs, /class="class-tab [^"]*is-active[^"]*" id="class-tab-1" data-class-tab="1"/);
  assert.equal(cards(page.classesList).length, 1);
  assert.match(page.classesList, /<strong class="entry-name">Type Ace<\/strong>\s*<span class="class-specialization">Water<\/span>/);
  assert.match(page.classesList, /class="tree-node active[^"]* is-root[" ]/);
  assert.match(draw('classes', { classes, selected: 2 }).classesList, /<input list="classesCatalog"/);
  assert.match(draw('classes', { classes, selected: 9 }).classTabs, /is-active[^"]*" id="class-tab-0" data-class-tab="0"/, 'a Class that is gone gives its place');
  assert.match(draw('classes', {}).classesList, /NO CLASS SELECTED/);
});

test('the tab of a Class counts its Features, and tells when something is left to choose in one of them', () => {
  const tab = features => {
    const html = draw('classes', { level: 10, skills: { Command: 'Adept' }, classes: [{ name: 'Ace Trainer' }], features }).classTabs;
    return [/status-(invalid|review|met)/.exec(html)[1], /<small>([^<]*)/.exec(html)[1]];
  };
  const { id } = window.PTU_CATALOG.features.find(({ name, classId }) => name === 'Elite Trainer' && classId === 'ace-trainer');
  assert.equal(tab([])[1], '1 / 7 FEATURES', 'its own Feature counts');
  assert.deepEqual(tab([{ name: 'Elite Trainer', featureId: id, classId: 'ace-trainer' }]), ['invalid', '2 / 7 FEATURES'], 'the Training Feature it gives is left to choose');
});

test('the nodes of a tree show their state by a mark, and what they still need', () => {
  const list = draw('classes', { level: 10, classes: [{ name: 'Ace Trainer' }] }).classesList;
  const locked = list.split('<div class="tree-node ').slice(1).find(box => box.startsWith('locked'));
  assert.match(locked, /icon-padlock[\s\S]*LOCKED[\s\S]*<b>NEEDS<\/b> /);
  const [legend] = /<div class="tree-legend">[\s\S]*/.exec(list);
  assert.deepEqual([...legend.matchAll(/tree-key [\w-]+">[\s\S]*?<\/i>([^<]*)/g)].map(([, name]) => name), ['ACTIVE', 'AVAILABLE', 'LOCKED', 'PENDING', 'INVALID']);
});

test('the player can put a picture in the banner of a Class, and take it back', () => {
  const image = 'data:image/webp;base64,AAAA', banner = entry => draw('classes', { classes: [{ name: 'Rider', ...entry }] }).classesList;
  assert.match(banner({ image }), /has-picture[\s\S]*url\('data:image\/webp;base64,AAAA'\)[\s\S]*data-class-picture-remove="0"/);
  assert.doesNotMatch(banner({}), /has-picture|data-class-picture-remove/);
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
