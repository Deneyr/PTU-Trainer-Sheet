'use strict';

// What is still to choose in the Classes and Features taken: never a choice that nothing can fill, and always said where it is.
const assert = require('node:assert/strict');
const test = require('node:test');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const RESEARCHER = 'researcher-researcher';
const picksLeft = sheet => sheet.trainerChoicesLeft().options.features;
const researcher = (choice, choice2, skills = {}, more = {}) => trainer({ skills, classes: [{ name: 'Researcher', choice, choice2 }], ...more });
const tree = sheet => sheet.renderClassTree(catalog.classes.find(({ id }) => id === 'researcher'), 0);
const free = html => [...html.matchAll(/data-tree-free="researcher-([^"]*)"/g)].map(([, id]) => id);

test('the free Feature of a Researcher is only asked for once the Trainer qualifies for one (Core p. 140)', () => {
  const closed = researcher('Artificer Research Field', 'Botany Research Field');
  assert.equal(picksLeft(closed), 0, 'it needs Edges first: nothing to choose now');
  assert.deepEqual(free(tree(closed)), []);
  assert.match(tree(closed), /This choice stays open: .*Crystal Artificer \(Gem Lore\)/, 'it says what they need');
  assert.deepEqual([...closed.pickIssues('features')], []);
  // The Edge taken later opens it again.
  const open = researcher('Artificer Research Field', 'Botany Research Field', {}, { edges: ['Green Thumb'] });
  assert.equal(picksLeft(open), 1);
  assert.match(tree(open), /1 FREE FEATURE/);
  assert.deepEqual(free(tree(open)), ['top-tier-berries']);
  assert.deepEqual([...open.pickIssues('features')], ['Researcher: choose 1 free Feature in its tree.']);
});

test('without its Fields, a Researcher only has these to choose', () => {
  const sheet = researcher('', '');
  assert.equal(picksLeft(sheet), 2);
  assert.match(tree(sheet), /Choose the Field of Study first/);
});

test('it is taken in the tree, not from a list, and uses no slot; the next one uses one (asked by the user)', () => {
  const skills = { 'General Education': 'Adept', 'Pokémon Education': 'Novice' };
  const sheet = researcher('General Research Field', 'Pokémon Caretaking Research Field', skills), entry = sheet.state.classes[0];
  const slots = () => sheet.trainerChoicesLeft().features;
  assert.doesNotMatch(tree(sheet), /data-pick-id="field-feature"/, 'no list under the tree');
  assert.ok(free(tree(sheet)).includes('pusher') && !/data-tree-add/.test(tree(sheet)), 'every one the Trainer qualifies for is offered for free first');
  const before = slots();
  sheet.addFreeFeature('researcher-pusher', entry);
  assert.deepEqual([sheet.state.features[0].grantedBy, slots()], [RESEARCHER, before]);
  assert.match(tree(sheet), /tree-node-note">FREE · /);
  assert.deepEqual([picksLeft(sheet), free(tree(sheet))], [0, []], 'one only');
  sheet.addFreeFeature('researcher-breadth-of-knowledge', entry);
  assert.equal(sheet.state.features.length, 1);
  sheet.addClassFeature('researcher-breadth-of-knowledge', entry);
  assert.equal(slots(), before - 1);
  // Given back, it can be chosen again.
  sheet.state.features.shift();
  assert.equal(picksLeft(sheet), 1);
  assert.ok(free(tree(sheet)).includes('pusher'));
});

test('no Class and no Feature asks to pick among nothing', () => {
  const wrong = [];
  for (const source of [...catalog.features, ...catalog.grantedFeatures].filter(({ picks }) => picks)) for (const level of [1, 12]) {
    const cls = catalog.classes.find(({ id }) => id === source.classId);
    const sheet = trainer({ level, classes: cls ? [{ name: cls.name }] : [], features: source.id === RESEARCHER ? [] : [{ name: source.name, featureId: source.id }] });
    // Dabbler gives nothing before a milestone.
    for (const one of sheet.pickSources().filter(({ feature, allowed }) => feature.id === source.id && allowed)) {
      const isOpen = sheet.pickChoices(one).some(({ blocked }) => !blocked), hasList = /<select/.test(sheet.pickControl(one));
      if (hasList !== isOpen || Boolean(sheet.picksLeft(one)) !== isOpen) wrong.push(`${source.name}, ${one.pick.id}, Level ${level}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('the Edges offered at a guided Level 6 leave its bonus Skill Edge (Core p. 19)', () => {
  const earlier = ['Basic Skills', 'Basic Skills', 'Basic Skills', 'Basic Skills', 'Adept Skills', 'Adept Skills', 'Basic Skills'];
  const sheet = trainer({ level: 6, edges: [...earlier, { name: 'Expert Skills', takenAt: 6 }] });
  sheet.state.guidedLevel = 6;
  assert.deepEqual([...sheet.trainerChoicesLeft().bonusEdges].map(({ level, rank }) => [level, rank]), [[6, 'Expert']]);
  sheet.state.edges.push({ name: 'Expert Skills', takenAt: 6 });
  assert.match(sheet.edgeIssues().join(), /1 Edge\(s\) can't use a bonus slot/);
  sheet.state.edges.at(-1).name = 'Adept Skills';
  assert.doesNotMatch(sheet.edgeIssues().join(), /bonus slot/);
});
