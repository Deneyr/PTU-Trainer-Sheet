'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');
require('../capability-engine.js');

const plain = value => JSON.parse(JSON.stringify(value));
const granted = id => catalog.grantedFeatures.find(item => item.id === id);
const source = (sheet, id, scope) => sheet.pickSources().find(item => item.feature.id === id && item.scope === scope);
const open = (sheet, from) => plain(sheet.pickChoices(from).filter(({ blocked }) => !blocked).map(({ item }) => item.id));

test('the five Professional Classes are in full text', () => {
  const ids = catalog.classes.filter(cls => cls.group === 'Professional').map(cls => cls.id);
  assert.deepEqual(plain(ids).sort(), ['chef', 'chronicler', 'fashionista', 'researcher', 'survivalist']);
  assert.deepEqual(plain([...catalog.features, ...catalog.grantedFeatures].filter(item => ids.includes(item.classId) && !item.effect)), []);
  assert.equal(catalog.grantedFeatures.filter(item => item.category === 'Recipe').length, 26);
});

test('a Class gives every Recipe the Trainer qualifies for (Core pp. 131–132, 142)', () => {
  const chef = (features = []) => trainer({ classes: ['Chef'], features, edges: ['Basic Cooking'], skills: { Intuition: 'Master' } });
  assert.deepEqual(['tasty-snacks-chef', 'meal-planner-chef', 'hearty-meal-chef', 'vitamins-chef'].map(chef().owns), [true, true, false, false]);
  assert.equal(chef(['hits-the-spot-chef']).owns('hearty-meal-chef'), true);
  assert.equal(chef(['hits-the-spot-chef']).classFeatureCount('chef'), 2, 'Recipes are not Class Features');
  const artificer = rank => trainer({ classes: [{ name: 'Researcher', choice: 'Artificer Research Field' }], features: ['researcher-crystal-artificer', 'researcher-rainbow-light'], skills: { 'Occult Education': rank } });
  assert.equal(artificer('Expert').owns('rainbow-gem-researcher'), true);
  assert.equal(artificer('Adept').owns('rainbow-gem-researcher'), false);
});

test('Archives are chosen with Chronicler, then once per Rank of Archival Training (Core p. 134)', () => {
  const sheet = trainer({ classes: ['Chronicler'], features: [{ featureId: 'archival-training-chronicler', rank: 2 }], skills: { Perception: 'Expert' } });
  const sources = ['chronicler-chronicler', 'archival-training-chronicler'].map(id => source(sheet, id));
  assert.deepEqual(sources.map(item => item.allowed), [1, 2]);
  assert.deepEqual([...sheet.check('archive-tutor-chronicler').missing], ['Technique Archive']);
  sheet.setPick('chronicler-chronicler', 'archive', 0, 'technique-archive-chronicler');
  assert.equal(sheet.check('archive-tutor-chronicler').ok, true);
  assert.deepEqual(open(sheet, source(sheet, 'archival-training-chronicler')), ['profile-archive-chronicler', 'travel-archive-chronicler'], 'each Archive is gained once');
  assert.equal(sheet.classFeatureCount('chronicler'), 3);
  const links = sheet.tree('chronicler').links.filter(link => link.to === 'archive-tutor-chronicler');
  assert.deepEqual(plain(links.map(link => link.from)), ['chronicler-chronicler'], 'an Archive is drawn from the Feature giving it');
});

test('Fashionista Skills are the two chosen ones (Core p. 137)', () => {
  const sheet = (skills, choice = 'Charm', choice2 = 'Guile') => trainer({ classes: [{ name: 'Fashionista', choice, choice2 }], features: ['dashing-makeover-fashionista'], skills });
  assert.equal(sheet({ Charm: 'Novice', Guile: 'Adept' }).check('accessorize-fashionista').ok, true);
  assert.deepEqual([...sheet({ Charm: 'Novice', Guile: 'Novice', Command: 'Master' }).check('accessorize-fashionista').missing], ['Adept in a Fashionista Skill']);
  assert.deepEqual([...sheet({ Charm: 'Novice', Guile: 'Adept', Command: 'Adept' }).check('versatile-wardrobe-fashionista').missing], ['Adept in 2 Fashionista Skills']);
  assert.equal(sheet({ Charm: 'Adept', Guile: 'Adept' }).check('versatile-wardrobe-fashionista').ok, true);
  assert.equal(sheet({ Charm: 'Novice' }, 'Charm', '').check('accessorize-fashionista').unknown, true, 'nothing is confirmed until both are chosen');
});

test('Survivalist terrains grow with its Features (Core pp. 149–150)', () => {
  const cls = catalog.classes.find(item => item.id === 'survivalist'), others = ['survivalist-natural-fighter', 'survivalist-trapper', 'survivalist-wilderness-guide'];
  const sheet = (count, ...terrains) => trainer({ classes: [{ name: 'Survivalist', ...Object.fromEntries(terrains.map((name, index) => [index ? `choice${index + 1}` : 'choice', name])) }], features: others.slice(0, count), skills: { Survival: 'Master' } });
  const issue = value => value.classChoiceIssue(cls, value.state.classes[0]);
  assert.deepEqual([issue(sheet(0, 'Cave')), issue(sheet(1, 'Cave')), issue(sheet(1, 'Cave', 'Ocean')), issue(sheet(3, 'Cave', 'Ocean'))], ['', 'Choose 2 different Mastered Terrains', '', 'Choose 3 different Mastered Terrains']);
  assert.equal(issue(sheet(0, 'Cave', 'Ocean')), 'Keep only 1 Mastered Terrain');
  assert.deepEqual([...sheet(0, 'Cave').check('survivalist-terrain-talent').missing], ['2 Mastered Terrains']);
  const ready = sheet(1, 'Cave', 'Ocean');
  assert.equal(ready.check('survivalist-terrain-talent').ok, true);
  assert.equal(ready.check('survivalist-terrain-talent', { rank: 2 }).ok, false);
  ready.state.features.push({ featureId: 'survivalist-terrain-talent' });
  assert.deepEqual(open(ready, source(ready, 'survivalist-terrain-talent')), ['deep-diver-survivalist', 'cave-dweller-survivalist'], 'only those of the Mastered Terrains');
});

test('Terrain Talents change Capabilities (Core p. 151)', () => {
  const speed = (...ids) => { const { overland, swim, highJump, longJump } = globalThis.PTUCapabilityEngine.calculate({}, ids.map(granted)); return [overland, swim, highJump, longJump]; };
  assert.deepEqual([speed(), speed('plains-runner-survivalist'), speed('deep-diver-survivalist'), speed('traceur-survivalist')], [[5, 2, 0, 1], [7, 3, 0, 1], [5, 5, 0, 1], [5, 2, 1, 2]]);
  assert.deepEqual(speed('plains-runner-survivalist', 'deep-diver-survivalist').slice(0, 2), [7, 7]);
});

test('each Researcher gives one Feature of its own Fields (Core p. 140)', () => {
  const first = { name: 'Researcher', choice: 'General Research Field', choice2: 'Climatology Research Field' }, second = { name: 'Researcher', choice: 'Occultism Research Field', choice2: 'Botany Research Field' };
  const sheet = trainer({ classes: [first, second], skills: { 'General Education': 'Adept', Survival: 'Novice', 'Occult Education': 'Novice' } });
  const of = scope => source(sheet, 'researcher-researcher', scope);
  assert.deepEqual(open(sheet, of(first)), ['researcher-breadth-of-knowledge', 'researcher-live-and-learn', 'researcher-climatology']);
  assert.deepEqual(open(sheet, of(second)), ['researcher-witch-hunter']);
  sheet.setPick('researcher-researcher', 'field-feature', 0, 'researcher-climatology', first);
  sheet.setPick('researcher-researcher', 'field-feature', 0, 'researcher-witch-hunter', second);
  assert.deepEqual([first, second].map(scope => of(scope).entries.map(({ entry }) => entry.name).join()), ['Climatology', 'Witch Hunter']);
  assert.equal(sheet.classFeatureCount('researcher', first), 1, 'it uses no slot and is not counted');
  assert.equal(sheet.setClassChoice(first, 'choice2', 'Chemistry Research Field'), true);
  assert.deepEqual(plain(sheet.state.features.map(entry => entry.name)), ['Witch Hunter'], 'it goes with its Field');
  sheet.removeClass(1); sheet.prunePicks();
  assert.equal(sheet.state.features.length, 0);
});

test('Breadth of Knowledge opens Education Edges only (Core p. 140)', () => {
  const sheet = skills => trainer({ classes: [{ name: 'Researcher', choice: 'General Research Field', choice2: 'Botany Research Field' }], features: ['researcher-breadth-of-knowledge'], skills });
  const edges = skills => { const own = sheet(skills); return open(own, source(own, 'researcher-breadth-of-knowledge')); };
  assert.equal(source(sheet({}), 'researcher-breadth-of-knowledge').allowed, 3);
  const general = edges({ 'General Education': 'Novice', Survival: 'Novice', Combat: 'Master' });
  assert.ok(general.includes('green-thumb') && general.includes('instruction') && general.includes('basic-skills'));
  assert.ok(!general.includes('traveler') && !general.includes('medic-training') && !general.includes('categoric-inclination'));
  assert.ok(!edges({ 'General Education': 'Pathetic', Survival: 'Master' }).includes('green-thumb'), 'the Education prerequisite itself must be met');
});

test('Witch Hunter gives Psionic Sight, or another Feature when it is already owned (Core p. 145)', () => {
  const sheet = extra => trainer({ classes: [{ name: 'Researcher', choice: 'Occultism Research Field' }], features: ['researcher-witch-hunter', ...extra] });
  const options = own => open(own, source(own, 'researcher-witch-hunter'));
  assert.deepEqual(options(sheet([])), ['psionic-sight']);
  const other = options(sheet(['psionic-sight']));
  assert.ok(!other.includes('signature-move') && other.includes('researcher-mental-resistance') && !other.includes('psionic-sight'));
});
