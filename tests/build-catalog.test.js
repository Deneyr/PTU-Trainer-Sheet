'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const { loadCatalog, outputs } = require('../scripts/build-catalog.js');

// Copies data/, applies one text change, and returns the resulting error.
function errorAfter(t, file, change) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ptu-data-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(path.join(root, 'data'), dir, { recursive: true });
  const target = path.join(dir, file);
  const before = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  const after = change(before);
  assert.notEqual(after, before, 'the test must change the data');
  fs.writeFileSync(target, after);
  try { loadCatalog(dir); } catch (error) { return error.message; }
  return assert.fail('invalid data was accepted');
}
const edges = '01-core/edges.yaml', martialArtist = '01-core/classes/martial-artist.yaml';

test('catalog.js and catalog.json match the YAML data', () => {
  for (const [file, content] of Object.entries(outputs(loadCatalog()))) {
    assert.ok(fs.readFileSync(path.join(root, file), 'utf8') === content, `${file} is out of date: run "npm run build:data"`);
  }
});

test('derived fields come from the pack and the Class file', () => {
  const catalog = loadCatalog();
  const feature = catalog.features.find(item => item.id === 'martial-artist-second-strike');
  assert.equal(feature.classId, 'martial-artist');
  assert.equal(feature.className, 'Martial Artist');
  assert.equal(feature.source, 'core');
  assert.equal(feature.relations, undefined, 'relations are published apart from the objects');
  assert.deepEqual(catalog.relations.requires[feature.id], [{ feature: 'martial-artist-martial-artist' }]);
  assert.deepEqual(catalog.relations.requires['martial-artist-martial-artist'], catalog.relations.requires['martial-artist'], 'a Class root shares the Class conditions');
  assert.equal(catalog.classes.find(item => item.id === 'druid').category, 'Game of Throhs');
  assert.equal(catalog.edges.find(item => item.id === 'acrobat').activation, 'Static');
});

test('a misspelled field is rejected with its file and element', t => {
  const message = errorAfter(t, edges, text => text.replace('capabilityBonuses: {power: 2}', 'capabilityBonus: {power: 2}'));
  assert.match(message, /01-core\/edges\.yaml › power-boost: unknown field "capabilityBonus"/);
});

test('missing fields and wrong types are rejected', t => {
  const message = errorAfter(t, edges, text => text.replace('  name: Swimmer\n', '')
    .replace('capabilityBonuses: {swim: 2}', 'capabilityBonuses: two'));
  assert.match(message, /swimmer: missing field "name"/);
  assert.match(message, /swimmer: "capabilityBonuses" must be object, found string/);
});

test('duplicate ids are rejected', t => {
  assert.match(errorAfter(t, edges, text => text.replace('id: swimmer', 'id: scholar')), /duplicate id "scholar"/);
});

test('links to missing elements are rejected', t => {
  assert.match(errorAfter(t, martialArtist, text => text.replace('{feature: martial-artist-martial-training, rank: 1}', '{feature: martial-artist-gone, rank: 1}')),
    /my-kung-fu-is-stronger: unknown feature "martial-artist-gone"/);
  assert.match(errorAfter(t, edges, text => text.replace('- edge: basic-balls', '- edge: basic-ball')), /unknown edge "basic-ball"/);
});

test('grants link Features to the Features they give', t => {
  const { relations, grantedFeatures, classes, features } = loadCatalog(), general = '01-core/general-features.yaml';
  assert.deepEqual(relations.grants['ravager-orders'], [{ feature: 'reckless-advance' }, { feature: 'strike-again' }]);
  const picked = [...features, ...grantedFeatures].flatMap(item => item.picks || []).flatMap(pick => pick.features || []).map(option => option.feature || option);
  const granted = new Set([...picked, ...Object.values(relations.grants).flat().flatMap(grant => grant.byChoice ? Object.values(grant.byChoice) : grant.feature)]);
  assert.deepEqual(grantedFeatures.filter(item => !granted.has(item.id)), [], 'every granted Feature is given by something');
  assert.equal(classes.find(item => item.id === 'martial-artist').choice.options.length, 6);
  assert.match(errorAfter(t, martialArtist, text => text.replace('Guts: martial-artist-wrestlemania', 'Gut: martial-artist-wrestlemania')), /byChoice must list every option/);
  assert.match(errorAfter(t, martialArtist, text => text.replace('classChoice: Limber}', 'classChoice: Limbo}')), /unknown Class choice "Limbo"/);
  assert.match(errorAfter(t, martialArtist, text => text.replace('    effect: Learn two', '    summary: x\n    effect: Learn two')), /either "effect"/);
  assert.match(errorAfter(t, general, text => text.replace('- feature: strike-again', '- feature: strike-twice')), /ravager-orders: unknown feature "strike-twice"/);
  assert.match(errorAfter(t, general, text => text.replace('- feature: strike-again', '- gives: strike-again')), /ravager-orders: unknown grant/);
});

test('picks are checked', t => {
  const broken = (from, to) => errorAfter(t, '01-core/classes/hobbyist.yaml', text => text.replace(from, to));
  assert.match(broken('- acrobat\n', '- acrobatt\n'), /unknown edge "acrobatt"/);
  assert.match(broken('- quick-switch\n', '- quick-swap\n'), /unknown feature "quick-swap"/);
  assert.match(broken('{category: Skill}', '{category: Skills}'), /unknown category "Skills"/);
  assert.match(broken('waive: skills', 'waive: some'), /invalid pick "edge"/);
  assert.match(broken('requires: [{edge: grace}]', 'requires: [{edge: graces}]'), /unknown edge "graces"/);
});

test('malformed conditions are rejected', t => {
  const broken = (from, to) => errorAfter(t, martialArtist, text => text.replace(from, to));
  assert.match(broken('{skill: Combat, rank: Expert}', '{skill: Combat, rank: Great}'), /unknown rank "Great"/);
  assert.match(broken('{skill: Combat, rank: Expert}', '{skill: Fighting, rank: Expert}'), /unknown Skill "Fighting"/);
  assert.match(broken('{skill: Combat, rank: Expert}', '{skil: Combat, rank: Expert}'), /unknown condition/);
  assert.match(broken('Ranked 3', 'Ranked 2'), /must list ranks 1 to 2/);
});

test('tags and activations follow the printed vocabulary', t => {
  assert.match(errorAfter(t, martialArtist, text => text.replace('tags: [Class]', 'tags: ["[Class]"]')), /unknown tag "\[Class\]"/);
  assert.match(errorAfter(t, martialArtist, text => text.replace('activation: At-Will – Free Action', 'activation: At Will - Free Action')), /unreadable activation/);
});

test('prerequisites text and relations go together', t => {
  assert.match(errorAfter(t, edges, text => text.replace('  relations:\n    requires:\n      - level: 6\n', '')), /expert-skills: prerequisites text has no matching relations/);
});

test('a Class file must be listed in its pack', t => {
  assert.match(errorAfter(t, '01-core/classes/new-class.yaml', () => 'id: new-class\n'), /new-class\.yaml: is not listed in pack\.yaml/);
});

test('YAML syntax errors name the file', t => {
  assert.match(errorAfter(t, edges, text => text.replace('name: Swimmer', 'name: Swimmer: fast')), /01-core\/edges\.yaml: /);
});

test('only an acquired Feature can have a choice', t => {
  const add = (text, id) => text.replace(new RegExp(`(  - id: ${id}\n    name: .*\n)`), '$1    choice: {label: Ability, options: [{name: Guts}, {name: Limber}]}\n');
  const musician = '01-core/classes/musician.yaml', message = /only an acquired Feature can have a choice/;
  assert.match(errorAfter(t, musician, text => add(text, 'musician-musician')), message);
  assert.match(errorAfter(t, musician, text => add(text, 'song-of-might-musician')), message);
  assert.match(errorAfter(t, musician, text => text.replace('      label: Ability\n', '      label: Ability\n      countByFeatures: {3: 2}\n')), message);
  assert.match(errorAfter(t, musician, text => text.replace('        - name: Soundproof\n', '')), /musical-ability › choice: needs a "label" and at least two "options"/);
});

test('the options of a Ranked Feature must be enough at each Rank', t => {
  const hex = '01-core/classes/hex-maniac.yaml';
  assert.match(errorAfter(t, hex, text => text.replace('{name: Spite, rank: 1}', '{name: Spite, rank: 3}').replace('{name: Curse, rank: 1}', '{name: Curse, rank: 3}')), /has too few options for Rank 2/);
  assert.match(errorAfter(t, hex, text => text.replace('{name: Hex, rank: 3}', '{name: Hex, rank: 4}')), /"Hex" has no Rank 4/);
});

test('linked Types and options reserved to a Class choice are checked', t => {
  const druid = '02-game-of-throhs/classes/druid.yaml';
  assert.match(errorAfter(t, druid, text => text.replace('rank: 3, classChoice: Wood Oath', 'rank: 3, classChoice: Tree Oath')), /"Petal Blizzard" needs an unknown Class choice "Tree Oath"/);
  assert.match(errorAfter(t, druid, text => text.replace('- name: Cotton Spore', '- {name: Cotton Spore, classChoice: Flower Oath}').replace('- name: Mega Drain', '- {name: Mega Drain, classChoice: Flower Oath}').replace('- name: Razor Leaf', '- {name: Razor Leaf, classChoice: Flower Oath}')), /too few options for Rank 1 with Fungal Oath/);
  assert.match(errorAfter(t, druid, text => text.replace('linkedType: Grass', 'linkedType: Bug')), /linkedType must be "Grass"/);
  assert.match(errorAfter(t, '01-core/classes/warper.yaml', text => text.replace('linkedType: Psychic', 'linkedType: Mind')), /unknown linkedType "Mind"/);
  assert.match(errorAfter(t, '01-core/classes/warper.yaml', text => text.replace('linkedType: Psychic', 'linkedType: chosen')), /unknown linkedType "chosen"/);
});

test('a free text choice has no options', t => {
  const edges = '01-core/edges.yaml', message = /a text choice only has/;
  assert.match(errorAfter(t, edges, text => text.replace('{label: Weapon Type, text: true}', '{label: Weapon Type, text: true, options: [{name: A}, {name: B}]}')), message);
  assert.match(errorAfter(t, edges, text => text.replace('{label: Weapon Type, text: true}', '{label: Weapon Type, text: false}')), message);
});

test('links to Abilities are checked', t => {
  const tumbler = '01-core/classes/tumbler.yaml', hunter = '01-core/classes/hunter.yaml', abilities = '01-core/abilities.yaml';
  assert.match(errorAfter(t, tumbler, text => text.replace('ability: run-away', 'ability: run-awy')), /unknown ability "run-awy"/);
  assert.match(errorAfter(t, tumbler, text => text.replace('ability: run-away', '{ability: run-away, choice: Fire}')), /unknown choice "Fire"/);
  assert.match(errorAfter(t, tumbler, text => text.replace('ability: run-away', '{ability: run-away, temporary: yes please}')), /invalid grant of "run-away"/);
  assert.match(errorAfter(t, hunter, text => text.replace('- name: Pack Hunt', '- name: Pack Hunting')), /unknown ability "Pack Hunting"/);
  assert.match(errorAfter(t, abilities, text => text.replace('keywords: [Defensive]', 'keywords: [Defence]')), /unknown keyword "Defence"/);
  assert.match(errorAfter(t, abilities, text => text.replace(/\n {2}connection: .*/, '')), /the keyword Connection goes with/);
});

test('Moves and links to them are checked', t => {
  const bug = '01-core/moves/bug.yaml', weapon = '01-core/moves/weapon.yaml', rogue = '01-core/classes/rogue.yaml', abilities = '01-core/abilities.yaml';
  assert.match(errorAfter(t, bug, text => text.replace('frequency: EOT', 'frequency: Often')), /invalid "frequency" "Often"/);
  assert.match(errorAfter(t, bug, text => text.replace(/damageBase: \d+/, 'damageBase: 40')), /invalid "damageBase" 40/);
  const stab = value => errorAfter(t, abilities, text => text.replace('stab: {types: [Fighting]}', `stab: ${value}`));
  assert.match(stab('{types: [Fight]}'), /kampfgeist: invalid "stab"/);
  assert.match(stab('{types: chosen}'), /invalid "stab"/, 'nothing is chosen with it');
  assert.match(stab('{moves: [no-such-move]}'), /invalid "stab"/);
  assert.match(errorAfter(t, bug, text => text.replace('  frequency:', '  type: Bug\n  frequency:')), /the Type comes from the file name/);
  assert.match(errorAfter(t, weapon, text => text.replace('  type: Normal\n', '')), /missing field "type"/);
  assert.match(errorAfter(t, rogue, text => text.replace('move: thief', 'move: theft')), /unknown move "theft"/);
  assert.match(errorAfter(t, rogue, text => text.replace('move: thief', '{move: thief, rank: 2}')), /has no Rank 2/);
  assert.match(errorAfter(t, abilities, text => text.replace('connection: Stockpile', 'connection: Stockpiles')), /unknown move "Stockpiles"/);
});

test('items and crafting links are checked', t => {
  const gear = '01-core/items/equipment.yaml', berries = '01-core/items/plants.yaml', weapons = '01-core/items/weapons.yaml', chef = '01-core/classes/chef.yaml';
  assert.match(errorAfter(t, gear, text => text.replace('slots: [Body]', 'slots: [Torso]')), /invalid "slots"/);
  assert.match(errorAfter(t, gear, text => text.replace('category: battle', 'category: gear')), /unknown category "gear"/);
  assert.match(errorAfter(t, berries, text => text.replace('note: treat', 'note: treats')), /unknown note "treats"/);
  assert.match(errorAfter(t, weapons, text => text.replace('Adept: cheap-shot', 'Adept: cheap-shots')), /unknown move "cheap-shots"/);
  assert.match(errorAfter(t, chef, text => text.replace('item: super-soda-pop', 'item: soda')), /unknown item "soda"/);
  assert.match(errorAfter(t, chef, text => text.replace('skill: Intuition, skillRank: Adept', 'skill: Intuition')), /invalid craft of "super-soda-pop"/);
});
