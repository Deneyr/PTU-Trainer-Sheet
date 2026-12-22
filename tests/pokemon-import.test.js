'use strict';

// Importing a Pokémon from the file of another site: what is taken, assumed and left out (decided by the user).
const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const { withCalls } = require('./helpers/app-functions.js');

const window = {};
for (const file of ['catalog.js', 'version-engine.js']) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
const catalog = window.PTUVersionEngine.catalogAt(window.PTU_CATALOG, 'homebrew');
const core = window.PTUVersionEngine.catalogAt(window.PTU_CATALOG, window.PTU_CATALOG.versions?.[0]?.id);
const { pokemonFromFile } = vm.runInNewContext(`${withCalls(['pokemonFromFile'])};({pokemonFromFile})`, {});
const plain = value => JSON.parse(JSON.stringify(value));

// The fields of two files the user exported from that site, without their ids.
const corvisquire = {
  name: 'Corvisquire', displayName: 'Corvisquire', baseName: 'Corvisquire', form: null, level: 20, nickname: 'nickname', gender: 'Female', shiny: false,
  nature: { name: 'Rash', raise: 'spA', lower: 'spD' }, item: null, pokeEdges: [], image: '',
  abilities: [{ name: 'Keen Eye' }, { name: 'Guts' }], moves: [{ name: 'Pluck' }, { name: 'Fury Attack' }, { name: 'Leer' }, { name: 'Peck' }],
  baseWithNature: { HP: 7, atk: 7, def: 6, spA: 6, spD: 4, spe: 8 }, stats: { HP: 13, atk: 13, def: 9, spA: 9, spD: 8, spe: 16 },
  statBonuses: { HP: 0, atk: 0, def: 0, spA: 0, spD: 0, spe: 0 }, hitPoints: 69, hitPointsMax: 69,
  skills: { Athletics: '3d6', Acrobatics: '4d6', Combat: '4d6', Stealth: '3d6+1', Perception: '4d6', Focus: '3d6' }
};
const sneasel = {
  name: 'Sneasel', displayName: 'Sneasel', baseName: 'Sneasel', form: null, level: 16, nickname: 'nickname', gender: 'Male', shiny: false,
  nature: { name: 'Relaxed', raise: 'def', lower: 'spe' }, item: null, pokeEdges: [], image: '',
  abilities: [{ name: 'Inner Focus' }],
  moves: [{ name: 'Fury Swipes' }, { name: 'Icy Wind' }, { name: 'Swift' }, { name: 'Feint Attack', db: 8, stabCustomized: true }, { name: 'Screech' }, { name: 'Quick Attack' }],
  baseWithNature: { HP: 6, atk: 10, def: 8, spA: 4, spD: 8, spe: 10 }, stats: { HP: 11, atk: 15, def: 13, spA: 6, spD: 12, spe: 15 },
  statBonuses: { HP: 0, atk: 0, def: 0, spA: 0, spD: 0, spe: 0 }, hitPoints: 35, hitPointsMax: 59,
  skills: { Athletics: '2d6+2', Acrobatics: '3d6+2', Combat: '3d6+2', Stealth: '4d6+1', Perception: '2d6', Focus: '2d6+1' }
};

test('a file is taken as it is: species, Nature, Stat points, Abilities, Moves and damage', () => {
  const { pokemon, title, taken } = plain(pokemonFromFile(corvisquire, catalog));
  assert.equal(title, 'nickname · Corvisquire · Lv. 20');
  assert.deepEqual({ ...pokemon, abilities: pokemon.abilities.map(({ name }) => name), moves: pokemon.moves.map(({ name }) => name) }, {
    speciesId: 'corvisquire', speciesName: 'Corvisquire', nickname: 'nickname', gender: 'Female', shiny: false, nature: 'rash',
    experience: catalog.experienceChart[20], heldItem: '', skills: {}, damage: 0, image: '',
    statPoints: { HP: 6, Attack: 6, Defense: 3, 'Special Attack': 3, 'Special Defense': 4, Speed: 8 },
    abilities: ['Keen Eye', 'Guts'], moves: ['Pluck', 'Fury Attack', 'Leer', 'Peck']
  });
  // Level 20 gives 30 Stat points (Core p. 198).
  assert.match(taken, /30 Stat points/);
  assert.deepEqual(pokemon.abilities[0], { id: catalog.abilities.find(({ name }) => name === 'Keen Eye').id, name: 'Keen Eye' });
});

test('what the file leaves out is assumed, and what the sheet can\'t read is said (Core pp. 203, 210)', () => {
  const { pokemon, assumed, left } = plain(pokemonFromFile(sneasel, catalog));
  assert.equal(pokemon.damage, 24);
  assert.equal(Object.values(pokemon.statPoints).reduce((sum, points) => sum + points, 0), 26);
  assert.equal(assumed, `${catalog.experienceChart[16].toLocaleString('en-US')} Experience, the least for Level 16 (Core p. 203) · Loyalty 2 (Core p. 210) · no Injury`);
  assert.deepEqual(left, ['the changes made to Feint Attack on the other site. The sheet uses the rules of the Move.']);
  const odd = plain(pokemonFromFile({
    ...sneasel, item: 'Oran Berry', pokeEdges: [{}], moves: [{ name: 'Not A Move' }], skills: { Stealth: '5d6' }, statBonuses: { atk: 2 }
  }, catalog));
  assert.equal(odd.pokemon.heldItem, 'Oran Berry');
  assert.deepEqual(odd.pokemon.skills, { Stealth: '5d6' }, 'a Skill that differs from the species is the GM\'s');
  assert.equal(odd.pokemon.statPoints.Attack, 3, 'the bonuses of the other site are not Stat points');
  assert.deepEqual(odd.left, ['the Stat bonuses of the other site, whose source the sheet doesn\'t know.',
    'the Move Not A Move, which isn\'t in the rules of this Trainer.',
    '1 Poké Edge, whose format the sheet doesn\'t know yet. Add it on the dossier.']);
});

test('a file is refused when it isn\'t a Pokémon, or when its species isn\'t in the rules of the Trainer', () => {
  assert.deepEqual(plain(pokemonFromFile({ hello: 1 }, catalog)), { refusal: 'it isn\'t the file of a Pokémon' });
  assert.deepEqual(plain(pokemonFromFile(corvisquire, core)), { refusal: 'its species, Corvisquire, isn\'t in the rules of this Trainer', rules: true });
});
