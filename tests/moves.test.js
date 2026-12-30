'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const plain = value => JSON.parse(JSON.stringify(value));
const move = name => catalog.moves.find(item => item.name === name);
const names = sheet => [...sheet.trainerMoves().keys()].map(item => item.name).sort();

test('every Move of the books is there, counted page by page', () => {
  // "Move:" headings printed on each page, Core pp. 346 to 435. Page 337 only has an example.
  const printed = [7, 7, 7, 4, 7, 8, 8, 8, 8, 5, 7, 7, 8, 5, 8, 8, 1, 7, 7, 7, 8, 8, 5, 7, 7, 8, 8, 8, 7, 7, 2, 6, 7, 5, 8, 7, 8, 7, 7, 7, 8, 5, 6, 8, 7, 7, 7, 8, 7, 8, 8, 8, 8, 7,
    8, 7, 7, 6, 7, 7, 7, 8, 8, 7, 7, 8, 6, 7, 7, 8, 7, 1, 6, 7, 7, 7, 7, 7, 6, 6, 8, 6, 2, 8, 8, 3, 8, 7, 7, 6];
  const count = (source, page) => catalog.moves.filter(item => item.source === source && item.sourcePage === String(page)).length;
  assert.deepEqual(printed.map((_, index) => count('core', 346 + index)), printed);
  assert.deepEqual([288, 289, 290, 291].map(page => count('core', page)), [5, 5, 7, 3]);
  assert.deepEqual([34, 44, 45].map(page => count('game-of-throhs', page)), [2, 5, 7]);
  assert.equal(catalog.moves.filter(item => !item.rulesSource).length, printed.reduce((sum, value) => sum + value) + 20 + 14);
});

test('each Type has its Moves, and each Move its effect', () => {
  assert.equal(new Set(catalog.moves.map(item => item.type)).size, 18);
  for (const item of catalog.moves) assert.ok(item.effect || (item.setUpEffect && item.resolutionEffect), item.id);
});

test('keywords come from the Range, and Vortex from the Effect', () => {
  assert.deepEqual(plain(move('Double Kick').keywords), ['Double Strike']);
  assert.deepEqual(plain(move('Whirlpool').keywords), ['Vortex']);
  assert.ok(move('Extreme Speed').keywords.includes('Priority'));
  assert.equal(move('Tackle').keywords?.includes('Pass') ?? false, false);
  const known = catalog.moveKeywords.map(item => item.name);
  for (const item of catalog.moves) for (const keyword of item.keywords || []) assert.ok(known.includes(keyword), item.id);
});

test('a Feature or Edge that teaches Moves is linked to them', () => {
  for (const item of [...catalog.features, ...catalog.edges]) {
    const taught = /You(?:r)? (?:learn|gain)(?: the [Mm]oves?)? ((?:[A-Z][\w’-]+ ?)+)(?: and ((?:[A-Z][\w’-]+ ?)+))?(?:\.|$)/m.exec(item.effect);
    if (!taught || /Abilit|Feature/.test(taught[0])) continue;
    const linked = trainer().elementsOf('move', item).filter(link => link.chosen && !link.pokemon).length;
    assert.equal(linked, taught[2] ? 2 : 1, item.id);
  }
});

test('the Trainer knows the Moves learned or chosen, not the ones of a Pokémon or for a time', () => {
  const sheet = trainer({
    classes: [{ name: 'Martial Artist', choice: 'Guts' }, { name: 'Rogue' }, { name: 'Style Expert', choice: 'Cool' }, { name: 'Survivalist' }],
    features: [{ featureId: 'martial-artist-martial-training', choice: 'Vital Throw', choice2: 'Double Kick' }, { featureId: 'style-expert-cool-conduct', rank: 2 }, 'survivalist-natural-fighter'],
    edges: ['Athletic Initiative']
  });
  assert.deepEqual(names(sheet), ['Agility', 'Double Kick', 'Feint Attack', 'Thief', 'Vital Throw']);
});

test('Athletic Moves and Martial Training ask for two Moves at each Rank (Core pp. 155, 161)', () => {
  const issue = (id, entry, classes = []) => trainer({ classes }).choiceIssue(catalog.features.find(item => item.id === id), { featureId: id, ...entry });
  assert.equal(issue('athletic-moves-athlete', { choice: 'Bind', choice2: 'Slam' }), '');
  assert.equal(issue('athletic-moves-athlete', { rank: 2, choice: 'Bind', choice2: 'Slam' }), 'Choose 4 different Moves');
  assert.match(issue('athletic-moves-athlete', { choice: 'Bind', choice2: 'Body Slam' }), /^Choose 2/);
  assert.match(issue('martial-artist-martial-training', { choice: 'Double Kick', choice2: 'Mach Punch' }, [{ name: 'Martial Artist', choice: 'Guts' }]), /Mach Punch requires Iron Fist/);
});

test('Moves needed by the Features of Core p. 63 are counted', () => {
  const rogue = ['rogue-unexpected-attacks', 'rogue-street-fighter'], status = (id, setup) => { const { ok, unknown, invalid } = trainer(setup).check(id); return ok ? 'ok' : unknown ? 'review' : invalid && 'invalid'; };
  assert.equal(status('signature-move', { classes: ['Rogue'] }), 'invalid');
  const learned = (...names) => names.map(name => ({ name, learned: true }));
  assert.equal(status('signature-move', { classes: ['Rogue'], moves: ['Bash!', 'My own Move', 'Tackle', 'Maul'] }), 'invalid', 'Moves added by hand may be temporary');
  assert.equal(status('signature-move', { classes: ['Rogue'], moves: learned('Bash!', 'My own Move', 'Tackle', 'Maul') }), 'ok', 'unless the player says they are learned');
  assert.equal(status('signature-move', { classes: ['Rogue'], features: rogue }), 'ok');
  assert.equal(status('fighter-s-versatility', { moves: learned('Tackle', 'Bash!') }), 'invalid', 'neither is a Scene or Daily Move');
  assert.equal(status('fighter-s-versatility', { moves: learned('Maul', 'Slice') }), 'ok');
  assert.equal(status('fighter-s-versatility', { moves: learned('Maul', 'My own Move') }), 'review', 'the Frequency of one of these is unknown');
  // An Adept Move of the Weapon held is not one the Trainer knows for good.
  const gear = { mainHand: { weapon: { type: 'Small Melee', moves: { Adept: 'maul', Master: 'slice' } } } };
  assert.equal(status('fighter-s-versatility', { skills: { Combat: 'Master' }, gear }), 'invalid');
  // All six Rogue Moves are Dark-Type.
  const expert = entry => ({ level: 9, classes: ['Rogue'], features: [...rogue, ...(entry ? [{ featureId: 'type-expertise', ...entry }] : [])] });
  assert.equal(status('type-expertise', expert()), 'ok');
  assert.equal(status('type-expertise', expert({ choice: 'Dark' })), 'ok');
  assert.equal(status('type-expertise', expert({ choice: 'Fire' })), 'invalid');
});

test('Signature Move must be a known Move', () => {
  const signature = catalog.features.find(item => item.id === 'signature-move'), sheet = trainer({ classes: ['Rogue'], moves: [{ name: 'Maul', learned: true }, 'Slice'] });
  assert.equal(sheet.choiceIssue(signature, { choice: 'thief' }), '');
  assert.equal(sheet.choiceIssue(signature, { choice: 'Maul' }), '');
  assert.equal(sheet.choiceIssue(signature, { choice: 'Surf' }), 'Surf is not a Move the Trainer knows');
  assert.match(sheet.choiceIssue(signature, { choice: 'Slice' }), /^Tick LEARNED FOR GOOD on the card of Slice/);
});

test('Moves grant the Capabilities printed after “Special” (Core p. 338)', () => {
  const printed = { 'Grants High Jump +1': { highJump: 1 }, 'Grants Long Jump +1': { longJump: 1 }, 'Grants +1 Power': { power: 1 }, 'Swim +3': { swim: 3 }, 'Grants Sky +3': { sky: 3 }, 'Grants Burrow +3': { burrow: 3 }, 'Grants Teleporter 4': { teleporter: 4 } };
  for (const item of catalog.moves) assert.deepEqual(plain(item.capabilityBonuses ?? null), printed[item.special] ?? null, item.id);
});

test('Type Expertise gives STAB to the Trainer, but never on the Moves of a Weapon (Core pp. 63, 236, 240, 287)', () => {
  // The line of a Move on the sheet, as the helper draws it.
  const line = (setup, name) => {
    const sheet = trainer(setup);
    sheet.renderTrainerMoves();
    const found = sheet.page.trainerMoveList.innerHTML.split(')').find(text => text.includes(name));
    assert.ok(found, name);
    return found;
  };
  const expert = (types, setup) => ({ ...setup, features: [...(setup.features || []), { featureId: 'type-expertise', rank: 2, choice: types[0], choice2: types[1] }] });
  const base = move('Thunderbolt').damageBase;
  assert.match(line({ moves: ['Thunderbolt'] }, 'Electric|'), new RegExp(`DB ${base}\\|(?!.*STAB)`), 'a Trainer has no Type');
  assert.match(line(expert(['Electric'], { moves: ['Thunderbolt'] }), 'Electric|'), new RegExp(`DB ${base + 2}\\|.*STAB`));
  assert.match(line(expert(['Fire', 'Electric'], { moves: ['Thunderbolt'] }), 'Electric|'), /STAB/, 'the Type of the second Rank');
  assert.doesNotMatch(line(expert(['Fire'], { moves: ['Thunderbolt'] }), 'Electric|'), /STAB/);
  assert.doesNotMatch(line(expert(['Electric'], { moves: ['Thunder Wave'] }), 'Electric|'), /STAB/, 'it deals no damage');
  // Berserker teaches its Moves through a Feature with the tag [Weapon].
  const berserker = expert(['Normal'], { classes: ['Berserker'], features: ['berserker-crash-and-smash'] });
  assert.doesNotMatch(line(berserker, 'Double-Edge'), /STAB/);
  // The attacks of the Weapons themselves, Struggle Attack included.
  const gear = { mainHand: { weapon: { type: 'Small Melee', moves: { Adept: 'wounding-strike', Master: 'gouge' } } } };
  const armed = trainer(expert(['Normal'], { skills: { Combat: 'Adept' }, gear }));
  assert.doesNotMatch(armed.weaponCards(({ name }) => name).join(''), /STAB/);
});

test('what gives STAB on a Move or through an Ability is data', () => {
  const given = item => plain(item?.stab ?? null), feature = id => catalog.features.find(item => item.id === id);
  assert.deepEqual(given(feature('rune-master-words-of-power')), { moves: ['hidden-power'] }, 'GoT p. 51');
  assert.deepEqual(given(catalog.abilities.find(({ id }) => id === 'kampfgeist')), { types: ['Fighting'] }, 'Core p. 321');
  // Only at 50% Hit Points or less (Core p. 323): the sheet can't tell.
  assert.equal(given(catalog.abilities.find(({ id }) => id === 'migraine')), null);
});
