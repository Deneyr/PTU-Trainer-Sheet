'use strict';

// What the player writes that a gear card gives: Skill Ranks, Capabilities, Abilities and Moves, only while it is worn.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const window = {};
vm.runInNewContext(fs.readFileSync('equipment-engine.js', 'utf8'), { window });
const engine = window.PTUEquipmentEngine;
const plain = value => JSON.parse(JSON.stringify(value));
const names = map => [...map.keys()].map(({ name }) => name);
const BOOTS = [
  { kind: 'skill', name: 'Combat', value: 2 }, { kind: 'capability', id: 'overland', name: 'Overland', value: 1 },
  { kind: 'capability', id: 'naturewalk', name: 'Naturewalk', terrains: ['Forest'] },
  { kind: 'ability', id: 'infiltrator', name: 'Infiltrator' }, { kind: 'move', id: 'shadow-sneak', name: 'Shadow Sneak' }
];
const boots = (more = {}) => trainer({ level: 1, realRanks: true, gear: { feet: { name: 'Shadowstep Boots', gives: BOOTS } }, ...more });

test('what a card gives is saved, and what is invalid or written twice is dropped', () => {
  const read = gives => plain(engine.normalizeCards([{ id: 'a', name: 'A', categoryId: 'feet', gives }], ['feet'])[0].gives);
  assert.deepEqual(read(BOOTS), BOOTS);
  assert.deepEqual(read(undefined), [], 'a card of an older save');
  assert.deepEqual(read([null, 'junk', { kind: 'class', id: 'ace-trainer', name: 'Ace Trainer' }, { kind: 'move', id: '<b>', name: 'X' }]), []);
  assert.deepEqual(read([{ kind: 'skill', name: 'Combat', value: 9 }, { kind: 'skill', name: 'Combat', value: 1.5 }]), []);
  assert.deepEqual(read([BOOTS[0], { ...BOOTS[0], value: 1 }, BOOTS[4], BOOTS[4]]), [BOOTS[0], BOOTS[4]]);
});

test('worn gear gives its Ranks, Capabilities, Abilities and Moves, with its name as their source', () => {
  const sheet = boots(), bare = trainer({ realRanks: true });
  assert.equal(sheet.effectRanks().Combat, 4);
  assert.equal(sheet.trainerCapabilities().overland, bare.trainerCapabilities().overland + 1);
  assert.equal(sheet.trainerCapabilities().power, bare.trainerCapabilities().power + 1, 'Adept Combat gives Power (Core p. 16)');
  assert.deepEqual(names(sheet.trainerAbilities()), ['Infiltrator']);
  assert.deepEqual(plain([...sheet.trainerMoves()].map(([{ name }, sources]) => [name, sources])), [['Shadow Sneak', ['Shadowstep Boots']]]);
  assert.deepEqual(plain([...sheet.trainerSpecialCapabilities()].map(([{ name }, { terrains }]) => [name, terrains])), [['Naturewalk', ['Forest']]]);
});

test('a card that isn’t worn gives nothing', () => {
  const sheet = boots();
  sheet.state.equipmentLoadout.feet = null;
  assert.equal(sheet.effectRanks().Combat, 2);
  assert.equal(sheet.trainerAbilities().size + sheet.trainerMoves().size + sheet.trainerSpecialCapabilities().size, 0);
});

test('the Ranks of the gear stop at Master, whatever the Level, and never lower Virtuoso (decided by the user)', () => {
  assert.equal(engine.raisedRank(2, 5), 6);
  assert.equal(engine.raisedRank(5, 3), 6);
  assert.equal(engine.raisedRank(8, 1), 8);
  assert.equal(engine.raisedRank(3), 3);
});

test('what gear gives never meets a prerequisite (decided by the user)', () => {
  const sheet = boots();
  assert.equal(sheet.rank('Combat'), 2);
  assert.equal(sheet.isKnownMove('Shadow Sneak'), false);
  assert.equal(sheet.trainerHasCapability('Naturewalk'), false);
  const linked = trainer({ gear: { head: { itemId: 'dark-vision-goggles' } } });
  assert.deepEqual(names(linked.trainerSpecialCapabilities()), ['Darkvision']);
  assert.equal(linked.trainerHasCapability('Darkvision'), false, 'nor what an item of the books gives');
});

test('the Ranks of the gear don’t open the Moves of a Weapon (decided by the user), and raise its Struggle Attack', () => {
  const weapon = { type: 'Small Melee', moves: ['wounding-strike', 'gouge'] }, give = value => [{ kind: 'skill', name: 'Combat', value }];
  const sheet = trainer({ realRanks: true, gear: { mainHand: { weapon, gives: give(3) } } });
  assert.deepEqual(plain(sheet.weaponMoves()), []);
  assert.match(sheet.weaponCards(move => move.name)[0], /AC 3\|DB 6/, 'Expert Combat (Core p. 240)');
});

test('a Move that a Weapon gives has no STAB (Core p. 287), one of other gear has', () => {
  const gives = [{ kind: 'move', id: 'ember', name: 'Ember' }], stab = [{ featureId: 'type-expertise', choice: 'Fire' }];
  const drawn = card => {
    const sheet = trainer({ level: 10, features: stab, gear: { mainHand: { gives, ...card } } });
    sheet.renderTrainerMoves();
    return sheet.page.trainerMoveList.innerHTML;
  };
  assert.match(drawn({}), /Ember[^\n]*STAB/);
  assert.doesNotMatch(drawn({ weapon: { type: 'Small Melee' } }), /STAB/);
});

test('an item of a rules version can give Ranks, Abilities and Moves', () => {
  const cloak = { id: 'test-cloak', name: 'Cloak', slots: ['Body'], equipped: { skillRanks: { Stealth: 1 }, abilities: ['infiltrator'], moves: ['shadow-sneak'] } };
  const rules = { ...catalog, items: [...catalog.items, cloak] };
  const sheet = trainer({ rules, realRanks: true, gear: { body: { itemId: 'test-cloak', name: 'My cloak' } } });
  assert.equal(sheet.effectRanks().Stealth, 3);
  assert.deepEqual([...names(sheet.trainerAbilities()), ...names(sheet.trainerMoves())], ['Infiltrator', 'Shadow Sneak']);
  const texts = plain(sheet.gearGifts(sheet.state.equipmentCards[0]).map(({ group, text }) => `${group} ${text}`));
  assert.deepEqual(texts, ['SKILLS +1 Rank Stealth', 'ABILITIES Infiltrator', 'MOVES Shadow Sneak']);
});

test('a card lists what it gives by group, and keeps the name of what other rules have', () => {
  const sheet = boots({ gear: { feet: { name: 'Boots', bonuses: [{ stat: 'Speed', value: 2 }], gives: [...BOOTS, { kind: 'ability', id: 'elsewhere', name: 'Elsewhere' }] } } });
  const texts = plain(sheet.gearGifts(sheet.state.equipmentCards[0]).map(({ group, text }) => `${group}: ${text}`));
  assert.deepEqual(texts, [
    'STATS: +2 Speed', 'SKILLS: +2 Ranks Combat', 'CAPABILITIES: +1 Overland', 'CAPABILITIES: Naturewalk (Forest)',
    'ABILITIES: Infiltrator', 'ABILITIES: Elsewhere (not in these rules)', 'MOVES: Shadow Sneak'
  ]);
  assert.deepEqual(names(sheet.trainerAbilities()), ['Infiltrator']);
});

// ---------- Edges and General Features

const edge = (id, name, options) => ({ kind: 'edge', id, name, ...(options && { options }) });
const feature = (id, name, options) => ({ kind: 'feature', id, name, ...(options && { options }) });
const wearing = (gives, more = {}) => trainer({ realRanks: true, gear: { feet: { name: 'Boots', gives } }, ...more });
const FIGHTER = feature('fighter-s-versatility', 'Fighter’s Versatility', { statChoice: 'Attack' });

test('a card keeps the options of its Edges and Features, and nothing else', () => {
  const read = gives => plain(engine.normalizeCards([{ id: 'a', name: 'A', categoryId: 'feet', gives }], ['feet'])[0].gives);
  assert.deepEqual(read([FIGHTER, edge('wallrunner', 'Wallrunner')]), [FIGHTER, edge('wallrunner', 'Wallrunner')]);
  assert.deepEqual(read([edge('skill-stunt', 'Skill Stunt', { skillName: ' Stealth ', rank: '2', grantedBy: 'x', choice: 4 })]), [edge('skill-stunt', 'Skill Stunt', { skillName: 'Stealth' })]);
  const stunt = use => edge('skill-stunt', 'Skill Stunt', { skillName: 'Stealth', choice: use });
  assert.equal(read([stunt('Hide'), stunt('Hide'), stunt('Sneak')]).length, 2);
});

test('the Edges of the gear apply while it is worn: Capabilities, Moves and Skill Checks', () => {
  const gives = [edge('acrobat', 'Acrobat'), edge('athletic-initiative', 'Athletic Initiative'), edge('skill-enhancement', 'Skill Enhancement', { skillNameA: 'Stealth', skillNameB: 'Charm' })];
  const sheet = wearing(gives), bare = trainer({ realRanks: true });
  assert.equal(sheet.trainerCapabilities().highJump, bare.trainerCapabilities().highJump + 1, 'Core p. 56');
  assert.deepEqual(names(sheet.trainerMoves()), ['Agility']);
  assert.deepEqual(plain(sheet.skillCheckBonuses().bonuses), { Stealth: 2, Charm: 2 });
  sheet.state.equipmentLoadout.feet = null;
  assert.deepEqual([sheet.gearElements().length, sheet.trainerMoves().size, Object.keys(sheet.skillCheckBonuses().bonuses).length], [0, 0, 0]);
});

test('the Features of the gear apply with their options: Stat, STAB, the Orders they give, and what they change on the Pokémon', () => {
  const sheet = wearing([
    FIGHTER, feature('type-expertise', 'Type Expertise', { choice: 'Fire', statChoice: 'Speed' }), feature('ravager-orders', 'Ravager Orders'),
    feature('species-savant', 'Species Savant', { choice: 'Eevee' })
  ]);
  const { Attack, Speed } = sheet.equipmentStatBonuses();
  assert.deepEqual([Attack, Speed], [1, 1]);
  assert.deepEqual(plain(sheet.trainerStab()), [{ types: ['Fire'] }]);
  assert.deepEqual(plain(sheet.featuresGivenByGear().map(({ name, gear }) => [name, gear])), [['Reckless Advance', 'Boots'], ['Strike Again!', 'Boots']]);
  assert.deepEqual(plain(sheet.activeOnPokemon().map(({ element, chosen }) => [element.name, chosen])), [['Species Savant', ['Eevee']]]);
});

test('the Edges of the gear count for the training, the eggs and the captures', () => {
  const sheet = wearing([edge('trainer-of-champions', 'Trainer of Champions'), edge('breeder', 'Breeder')]);
  assert.deepEqual(names(new Map(sheet.ownedWith('experience').map(item => [item, 1]))), ['Trainer of Champions']);
  assert.deepEqual(names(new Map(sheet.ownedWith('egg').map(item => [item, 1]))), ['Breeder']);
});

test('an Edge or a Feature of the gear meets no prerequisite and uses no slot (decided by the user)', () => {
  const gives = [edge('mystic-senses', 'Mystic Senses'), edge('elemental-connection', 'Elemental Connection', { type: 'Fighting' }), FIGHTER, feature('ravager-orders', 'Ravager Orders')];
  const sheet = wearing(gives), bare = trainer({ realRanks: true });
  assert.equal(sheet.owns('fighter-s-versatility'), false);
  assert.equal(sheet.owns('reckless-advance'), false);
  assert.equal(sheet.check('aura-guardian').ok, false, 'it asks for Elemental Connection (Fighting)');
  assert.deepEqual(plain(sheet.trainerChoicesLeft()), plain(bare.trainerChoicesLeft()));
});

test('what the Trainer has already isn’t given twice, unless it can be taken several times', () => {
  const acrobat = edge('acrobat', 'Acrobat'), stunt = edge('skill-stunt', 'Skill Stunt', { skillName: 'Stealth', choice: 'Hide' });
  const sheet = wearing([acrobat, stunt, FIGHTER], { edges: ['Acrobat', { name: 'Skill Stunt', skillName: 'Charm' }], features: ['fighter-s-versatility'] });
  assert.deepEqual(plain(sheet.gearEntries('edges')), [{ skillName: 'Stealth', choice: 'Hide', name: 'Skill Stunt', gear: 'Boots', gearId: 'feet' }]);
  assert.deepEqual(plain(sheet.gearEntries('features')), []);
  const two = trainer({ realRanks: true, gear: { feet: { gives: [acrobat] }, body: { gives: [acrobat] } } });
  assert.equal(two.gearEntries('edges').length, 1, 'two cards');
});

test('gear offers neither the Edges that raise a Skill, nor Class Features, nor Features that let pick others (decided by the user)', () => {
  const sheet = wearing([edge('basic-skills', 'Basic Skills', { skillName: 'Charm' }), feature('ace-trainer', 'Ace Trainer')]);
  assert.deepEqual(plain([...sheet.gearEntries('edges'), ...sheet.gearEntries('features')]), []);
  assert.ok(sheet.gearChoices('features').every(({ category, picks }) => category !== 'Class Feature' && !picks));
  assert.ok(sheet.gearChoices('edges').some(({ name }) => name === 'Skill Enhancement'));
});

test('a Virtuoso of the gear counts its Skill as 8 once it is at Master Rank (Core p. 52), and says so otherwise', () => {
  const virtuoso = edge('virtuoso', 'Virtuoso', { skillName: 'Combat' }), ranks = value => ({ kind: 'skill', name: 'Combat', value });
  const master = wearing([virtuoso, ranks(4)]);
  assert.equal(master.effectRanks().Combat, 8);
  assert.equal(master.rank('Combat'), 2);
  assert.deepEqual(plain(master.gearEdgeProblems()), ['']);
  const novice = wearing([virtuoso, ranks(1)]);
  assert.equal(novice.effectRanks().Combat, 3);
  assert.deepEqual(plain(novice.gearEdgeProblems()), ['Requires Combat at Master Rank.']);
});

test('a Skill Enhancement of the gear on a Skill that has one already says so (Core p. 52)', () => {
  const sheet = wearing([edge('skill-enhancement', 'Skill Enhancement', { skillNameA: 'Stealth', skillNameB: 'Charm' })],
    { edges: [{ name: 'Skill Enhancement', skillNameA: 'Stealth', skillNameB: 'Focus' }] });
  assert.match(sheet.gearEdgeProblems()[0], /only apply once to each Skill: Stealth/);
  assert.deepEqual(plain(sheet.skillCheckBonuses().bonuses), { Stealth: 2, Focus: 2 });
});

test('an item of a rules version can give Edges and Features, which its card names with their options', () => {
  const belt = { id: 'test-belt', name: 'Belt', slots: ['Body'], equipped: { edges: [{ edge: 'acrobat' }], features: [{ feature: 'fighter-s-versatility', options: { statChoice: 'Attack' } }] } };
  const sheet = trainer({ rules: { ...catalog, items: [...catalog.items, belt] }, gear: { body: { itemId: 'test-belt', name: 'My belt' } } });
  assert.equal(sheet.equipmentStatBonuses().Attack, 1);
  const texts = plain(sheet.gearGifts(sheet.state.equipmentCards[0]).map(({ group, text }) => `${group} ${text}`));
  assert.deepEqual(texts, ['EDGES Acrobat', 'FEATURES Fighter’s Versatility (+1 Attack)']);
});
