'use strict';

// Fantasy Pokémon Variants (GoT pp. 31-36): species made from others, in each rules version.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadCatalog } = require('../scripts/build-catalog.js');
const catalog = require('../catalog.json');

globalThis.window = globalThis;
require('../version-engine.js');
const versions = { base: catalog, homebrew: globalThis.PTUVersionEngine.catalogAt(catalog, 'homebrew') };
const species = (id, version = 'base') => versions[version].species.find(item => item.id === id);
const levelOf = (item, move) => Object.entries(item.levelUpMoves).find(([, moves]) => moves.includes(move))?.[0];
const specials = item => (item.specialCapabilities || []).map(link => link.capability || link);

// [variant, Types, what it loses → what it gains], as the book prints them.
const MOVES = {
  'klink-antikythera': { 'charge-beam': 'spark', 'mirror-shot': 'magnet-bomb', discharge: 'wild-charge', 'hyper-beam': 'meteor-mash' },
  'voltorb-antikythera': { rollout: 'moonlight', swift: 'dazzling-gleam', 'gyro-ball': 'moonblast' },
  'chandelure-fire-elemental': { 'night-shade': 'swift', imprison: 'incinerate', hex: 'fiery-dance', curse: 'morning-sun', 'shadow-ball': 'solar-beam' },
  'golurk-haunted-armor': { 'mud-slap': 'bullet-punch', magnitude: 'iron-head', earthquake: 'meteor-mash' },
  'solosis-homunculus': { psywave: 'sonic-boom', psyshock: 'swift', 'future-sight': 'trump-card', psychic: 'hyper-beam', 'heal-block': 'recycle', 'wonder-room': 'lucky-chant' },
  'samurott-jousting': { 'fury-cutter': 'drill-peck', slash: 'iron-head', 'swords-dance': 'iron-defense' },
  'kabutops-outsider-ghost': { 'aqua-jet': 'shadow-sneak', 'mega-drain': 'pursuit', slash: 'shadow-claw', 'ancient-power': 'stone-edge', 'wring-out': 'phantom-force' },
  'rapidash-pegasus': { 'take-down': 'acrobatics', 'fury-attack': 'brave-bird' },
  'cofagrigus-coffin': { haze: 'ingrain', 'ominous-wind': 'energy-ball' },
  'cofagrigus-burial-tomb': { haze: 'stealth-rock', 'ominous-wind': 'ancient-power' },
  'cofagrigus-funeral-pyre': { haze: 'fire-spin', 'ominous-wind': 'flame-burst' }
};
const TYPES = {
  'klink-antikythera': 'Steel', 'voltorb-antikythera': 'Electric/Fairy', 'porygon-clockwork': 'Normal', 'chandelure-fire-elemental': 'Fire', 'golurk-haunted-armor': 'Ghost/Steel', 'duosion-homunculus': 'Normal',
  'reuniclus-homunculus-knowledge': 'Psychic', 'reuniclus-homunculus-pleasure': 'Normal', 'reuniclus-homunculus-power': 'Dragon', 'reuniclus-homunculus-belonging': 'Fairy', 'reuniclus-homunculus-freedom': 'Flying',
  'aegislash-spartan': 'Steel/Ghost', 'samurott-jousting': 'Water/Steel', 'kabutops-outsider-ghost': 'Rock/Ghost', 'kabutops-outsider-dark': 'Rock/Dark', 'ponyta-pegasus': 'Fire/Flying', 'cofagrigus-coffin': 'Ghost/Grass',
  'cofagrigus-burial-tomb': 'Ghost/Rock', 'cofagrigus-funeral-pyre': 'Ghost/Fire'
};

test('both rules versions have the variants, made from their own species', () => {
  for (const [version, rules] of Object.entries(versions)) {
    const variants = rules.species.filter(item => item.variantOf);
    assert.equal(variants.length, 31, version);
    for (const item of variants) {
      const usual = species(item.variantOf, version);
      assert.equal(item.species, usual.species || usual.name, item.id);
      assert.ok(item.name.startsWith(`${usual.name} (`) && item.id.startsWith(`${usual.id}-`), item.id);
      assert.deepEqual([item.source, item.rule, item.forms], ['game-of-throhs', 'fantasy-pokemon-variants', undefined], item.id);
      for (const field of ['skills', 'eggGroups', 'genderRatio', 'size']) assert.deepEqual(item[field], usual[field], `${item.id}: ${field}`);
    }
    for (const [id, types] of Object.entries(TYPES)) assert.equal(species(id, version).types.join('/'), types, id);
  }
});

test('a Move takes the Level of the one it replaces', () => {
  for (const version of Object.keys(versions)) for (const [id, moves] of Object.entries(MOVES)) {
    const item = species(id, version), usual = species(item.variantOf, version);
    for (const [from, to] of Object.entries(moves)) {
      const level = levelOf(usual, from);
      assert.ok(level && !usual.levelUpMoves[level].includes(to), `${version} ${id}: ${from}`);
      assert.ok(item.levelUpMoves[level].includes(to) && !levelOf(item, from), `${version} ${id}: ${to}`);
    }
  }
  assert.deepEqual([levelOf(species('ponyta-pegasus'), 'wing-attack'), levelOf(species('rapidash-pegasus'), 'wing-attack')], ['10', '10']);
  assert.deepEqual(['coffin', 'burial-tomb', 'funeral-pyre'].map(id => species(`cofagrigus-${id}`).levelUpMoves['42'].at(-1)), ['giga-drain', 'earth-power', 'flamethrower']);
  // Its TM and Tutor lists are left to the Game Master, and the entry says so.
  assert.deepEqual(species('cofagrigus-coffin').tmMoves, species('cofagrigus').tmMoves);
  assert.match(species('cofagrigus-coffin').note, /Game Master adjusts its TM and Tutor Lists/);
});

test('the desire of a Reuniclus gives its Moves and its Feature (GoT p. 33)', () => {
  const table = {
    knowledge: ['psywave', 'psyshock', 'psychic', 'psycho-boost', 'miracle-eye', 'role-play', 'Echoes of the Future'], pleasure: ['sonic-boom', 'swift', 'trump-card', 'hyper-beam', 'recycle', 'lucky-chant', 'Dietician'],
    power: ['dragon-rage', 'dragon-breath', 'dragon-pulse', 'draco-meteor', 'snatch', 'mimic', 'Deadly Gambit'], belonging: ['fairy-wind', 'dazzling-gleam', 'moonblast', 'light-of-ruin', 'attract', 'misty-terrain', 'Go, Fight, Win!'],
    freedom: ['gust', 'air-cutter', 'air-slash', 'hurricane', 'defog', 'tailwind', 'Burst of Speed']
  };
  for (const [desire, [...moves]] of Object.entries(table)) {
    const feature = moves.pop(), item = species(`reuniclus-homunculus-${desire}`);
    ['1', '25', '31', '39', '54', '59'].forEach((level, index) => assert.ok(item.levelUpMoves[level].includes(moves[index]), `${desire}: ${moves[index]} at ${level}`));
    assert.ok(catalog.features.find(({ id }) => id === item.trainerFeature).name.startsWith(feature), feature);
    for (const move of moves) assert.ok(levelOf(species(item.id, 'homebrew'), move), `homebrew ${desire}: ${move}`);
  }
});

test('Abilities, Capabilities and Base Stats change as printed', () => {
  assert.deepEqual(species('klink-antikythera').abilities, { basic: ['levitate'], advanced: ['clear-body', 'technician', 'weird-power', 'targeting-system'], high: ['cluster-mind'] });
  assert.deepEqual(species('voltorb-antikythera').abilities.basic, ['static', { options: ['starlight', 'sunglow'] }]);
  assert.deepEqual([species('chandelure-fire-elemental').abilities.advanced, species('chandelure-fire-elemental').abilities.high], [['illuminate', 'fox-fire'], ['heat-mirage']]);
  assert.deepEqual(species('golurk-haunted-armor').abilities, { basic: ['bulletproof', 'sturdy'], advanced: ['bodyguard', 'prime-fury'], high: ['parry'] });
  assert.deepEqual(['ghost', 'dark'].map(form => species(`kabutops-outsider-${form}`).abilities.high), [['fade-away'], ['super-luck']]);
  assert.ok(species('samurott-jousting').abilities.basic.includes('run-up'));
  const [usual, jousting] = ['samurott', 'samurott-jousting'].map(id => species(id).baseStats);
  assert.deepEqual(jousting, { ...usual, Defense: usual['Special Attack'], 'Special Attack': usual.Defense });
  assert.ok(specials(species('porygon-clockwork')).includes('machine-spirit') && !specials(species('porygon-clockwork')).includes('wired'));
  for (const lost of ['phasing', 'invisibility', 'dead-silent']) assert.ok(!specials(species('chandelure-fire-elemental')).includes(lost), lost);
  assert.ok(specials(species('chandelure-fire-elemental')).includes('amorphous') && specials(species('golurk-haunted-armor')).includes('wielder'));
  assert.deepEqual(['ponyta', 'rapidash'].map(id => species(`${id}-pegasus`).capabilities.sky), [6, 9]);
});

test('the swords of the Honedge Armory have another Shield Move and other weapon Moves (GoT p. 34)', () => {
  for (const [variant, shield, weapon] of [['duelist', 'blade-trap', [{ adept: 'pierce' }, { adept: 'cheap-shot' }, { adept: 'pierce', master: 'riposte' }]], ['spartan', 'phalanx', [{ adept: 'wounding-strike' }, { adept: 'pierce' }, { adept: 'wounding-strike', master: 'titanic-slam' }]]]) {
    assert.deepEqual(['honedge', 'doublade', 'aegislash'].map(id => species(`${id}-${variant}`).livingWeapon), weapon);
    for (const version of Object.keys(versions)) {
      const item = JSON.stringify(species(`aegislash-${variant}`, version));
      assert.ok(item.includes(`"${shield}"`) && !item.includes('"kings-shield"'), `${version} ${variant}`);
    }
  }
});

test('a variant evolves into itself, and one described fully evolved comes from the usual species', () => {
  const steps = id => species(id).evolution.map(step => [step.species, step.form].filter(Boolean).join(' '));
  assert.deepEqual(steps('ponyta-pegasus'), ['Ponyta (Pegasus)', 'Rapidash (Pegasus)']);
  assert.deepEqual(steps('golurk-haunted-armor'), ['Golett', 'Golurk (Haunted Armor)']);
  assert.equal(species('duosion-homunculus').evolution.filter(step => step.stage === 3).length, 5);
  assert.deepEqual(species('reuniclus-homunculus-power').evolution.at(-1), { stage: 3, species: 'Reuniclus', form: '(Homunculus, Power)', minLevel: 35, condition: 'Embraces a desire for power' });
  assert.deepEqual(species('golett').evolution.map(step => step.species), ['Golett', 'Golurk'], 'the usual species is left as it is');
});

test('the rules are in full text, and a variant has the picture of its species', () => {
  const rule = catalog.rules.find(({ id }) => id === 'fantasy-pokemon-variants'), capability = catalog.capabilities.find(({ id }) => id === 'machine-spirit');
  assert.equal(rule.items.length, 17);   // ten variants, five desires and two armories
  assert.ok(rule.items.every(item => !/[•\uFFFD]|\w- \w/.test(item.text)));
  assert.match(capability.effect, /cannot “jump in” and possess a machine/);
  assert.equal(catalog.sprites.species['rapidash-pegasus'], catalog.sprites.species.rapidash);
});

test('the build refuses a variant that doesn’t match its species', t => {
  const errors = change => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ptu-variants-')), target = path.join(dir, '02-game-of-throhs', 'variants.yaml');
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    fs.cpSync('data', dir, { recursive: true });
    const before = fs.readFileSync(target, 'utf8'), after = change(before);
    assert.notEqual(after, before);
    fs.writeFileSync(target, after);
    try { loadCatalog(dir); } catch (error) { return error.message; }
    return '';
  };
  assert.match(errors(text => text.replace('{take-down: acrobatics}', '{fly: acrobatics}')), /"fly" of "replaceMoves" isn't in the Move List of ponyta/);
  assert.match(errors(text => text.replace('{no-guard: parry}', '{parry: parry}').replace('no-guard: parry', 'levitate: parry')), /"levitate" isn't an Ability of Golurk/);
  assert.match(errors(text => text.replace('species: [golurk]', 'species: [golurq]')), /unknown species "golurq"/);
  assert.match(errors(text => text.replace('removeCapabilities: [wired]', 'removeCapabilities: [aura-pulse]')), /"aura-pulse" isn't a Capability of Porygon/);
  assert.match(errors(text => text.replace('trainerFeature: dietician-chef', 'trainerFeature: nothing')), /invalid "trainerFeature"|nothing/);
});
