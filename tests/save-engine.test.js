'use strict';

// The saves of a Trainer: the format of the file, the list of saves, and what changed between two of them.
const assert = require('node:assert/strict');
const test = require('node:test');
require('../save-engine.js');
const { trainer } = require('../scripts/visual/trainer.js');

const engine = globalThis.PTUSaveEngine;
const day = number => new Date(Date.UTC(2026, 0, number)).toISOString();
const copy = value => structuredClone(value);
const levelOf = experience => Math.floor((experience || 0) / 100);
// A Trainer after a change, and what the engine says of it.
function after(change) { const changed = copy(trainer); change(changed); return changed; }
const said = change => engine.changes(trainer, after(change), { levelOf }).map(({ area, kind, name, details }) => [area, kind, name, details.join(', ')]);

test('a file holds the Trainer as an export always did, and its saves', () => {
  const file = JSON.parse(JSON.stringify(engine.writeFile(trainer, [{ at: day(2), trainer }, { at: day(1), trainer: after(one => { one.level = 19; }) }])));
  assert.deepEqual([file.name, file.level], [trainer.name, 20]);
  const { trainer: read, saves } = engine.readFile(file, day(3));
  assert.deepEqual(read, trainer);
  assert.deepEqual(saves.map(save => [save.at, save.trainer.level]), [[day(2), 20], [day(1), 19]]);
});

test('a picture is written once, however many saves have it', () => {
  const picture = `data:image/webp;base64,${'A'.repeat(5000)}`, pictured = after(one => { one.avatarData = picture; });
  const saves = [3, 2, 1].map(number => ({ at: day(number), trainer: copy(pictured) })), packed = JSON.stringify(engine.packSaves(saves));
  assert.equal(packed.split(picture).length, 2);
  assert.deepEqual(engine.unpackSaves(JSON.parse(packed)), saves);
  // A text of the player that looks like the place of a picture stays as it is only when it isn't one.
  assert.equal(engine.unpackSaves({ list: [{ at: day(1), trainer: { ...trainer, name: 'picture: me' } }] })[0].trainer.name, 'picture: me');
});

test('a file from before the saves has one, and anything else is refused', () => {
  const { saves } = engine.readFile(copy(trainer), day(4));
  assert.deepEqual(saves, [{ at: day(4), trainer }]);
  for (const data of [null, [], 'text', {}, { skills: {} }, { skills: [], stats: {} }]) assert.equal(engine.readFile(data, day(1)), null);
  const broken = { ...trainer, saves: { list: [null, { at: 'never', trainer }, { at: day(1), trainer: {} }, { at: day(2), trainer }] } };
  assert.deepEqual(engine.readFile(broken, day(4)).saves.map(({ at }) => at), [day(2)]);
});

test('the last save and the 10 before it are kept, and a sheet without a change adds none', () => {
  let saves = [];
  for (let level = 1; level <= 15; level++) saves = engine.addSave(saves, { ...trainer, level }, day(level));
  assert.deepEqual([saves.length, saves[0].trainer.level, saves.at(-1).trainer.level], [11, 15, 5]);
  assert.equal(engine.addSave(saves, { ...trainer, level: 15, guidedLevel: 15, hpMax: 99 }, day(20)), saves);
});

test('two lists of saves become one, from the newest', () => {
  const list = numbers => numbers.map(number => ({ at: day(number), trainer }));
  assert.deepEqual(engine.mergeSaves(list([5, 2]), list([5, 4, 2, 1])).map(({ at }) => at), [5, 4, 2, 1].map(day));
  assert.equal(engine.haveCommonSave(list([5, 2]), list([2])), true);
  assert.equal(engine.haveCommonSave(list([5]), list([2])), false);
});

test('the name of a new file is one that a disk accepts, and never that of another file', () => {
  assert.equal(engine.fileName('Alexandra'), 'Alexandra.json');
  assert.equal(engine.fileName('  A/B: "C"?. '), 'A B C.json');
  assert.equal(engine.fileName(''), 'Trainer.json');
  assert.equal(engine.fileName('Bob', ['bob.json', 'Bob (2).json']), 'Bob (3).json');
});

test('an option never chosen is the same missing or empty', () => {
  assert.equal(engine.isSameTrainer(trainer, after(one => { Object.assign(one, { equipmentSlots: { head: '' }, statMilestones: {}, avatarData: '' }); one.edges[0].choice = null; })), true);
  assert.equal(engine.isSameTrainer(trainer, after(one => { one.injuries = 0; })), false);
});

test('each change of the Trainer is named', () => {
  assert.deepEqual(said(one => { one.level = 21; one.stats.Speed = 13; one.skills.Focus = 'Novice'; one.background = 'x'.repeat(80); }), [
    ['Trainer', 'changed', 'Level', '20 → 21'], ['Trainer', 'changed', 'Speed', '12 → 13'], ['Trainer', 'changed', 'Background', 'changed'],
    ['Skills & Edges', 'changed', 'Focus', '— → Novice']
  ]);
  assert.deepEqual(said(one => { one.edges.push({ name: 'Skill Stunt' }, { name: 'Traveler' }); one.edges.splice(0, 1); }), [
    ['Skills & Edges', 'added', 'Skill Stunt', ''], ['Skills & Edges', 'added', 'Traveler', ''], ['Skills & Edges', 'removed', 'Basic Skills', 'Focus']
  ]);
  const ranked = said(one => { one.features.find(({ featureId }) => featureId === 'type-expertise').rank = 3; one.classes[3].choice = 'Sea Oath'; });
  assert.deepEqual(ranked, [['Classes & Features', 'changed', 'Druid', 'Wood Oath → Sea Oath'], ['Classes & Features', 'changed', 'Type Expertise', 'Rank 2 → 3']]);
});

test('each change of the Pokémon is named', () => {
  const [ignis] = trainer.pokemon;
  assert.deepEqual(said(one => {
    const [pokemon] = one.pokemon;
    pokemon.experience = ignis.experience + 200; pokemon.moves.shift(); pokemon.moves.push({ id: 'fly', name: 'Fly' }); delete pokemon.damage;
  }), [['Pokémon', 'changed', 'Ignis', `Level ${levelOf(ignis.experience)} → ${levelOf(ignis.experience) + 2}, learned Fly, forgot Flamethrower, Damage 30 → —`]]);
  assert.deepEqual(said(one => {
    one.pokemonParty.pop(); one.pokemonStorage.push('pokemon-6');
    one.pokemon.push({ id: 'pokemon-99', speciesId: 'ditto', speciesName: 'Ditto', experience: 300 }); one.pokemonStorage.push('pokemon-99');
    one.pokemon = one.pokemon.filter(({ id }) => id !== 'pokemon-7');
    Object.assign(one.pokemon[3], { speciesId: 'vaporeon', speciesName: 'Vaporeon' });
  }).map(([, ...row]) => row), [
    ['changed', 'Vaporeon', 'evolved, Eevee → Vaporeon'], ['changed', 'Unown', 'to the storage'], ['added', 'Ditto', 'Level 3, in the storage'],
    ['removed', 'Rattata', `Level ${levelOf(trainer.pokemon[6].experience)}`]
  ]);
});

test('each change of the gear, the bag and the notes is named', () => {
  assert.deepEqual(said(one => {
    one.equipmentLoadout.head = null; one.equipmentCards[1].name = 'Heavy Armor'; one.equipmentInventory[1].quantity = 1; one.equipmentInventory.pop();
    one.money = 500; one.notes.push({ title: 'The lighthouse', text: '', category: 'places' });
  }), [
    ['Equipment & Moves', 'changed', 'Heavy Armor', 'Gear card edited'], ['Equipment & Moves', 'changed', 'Dark Vision Goggles', 'taken off'],
    ['Inventory & Notes', 'changed', 'Cash', '$12,345 → $500'], ['Inventory & Notes', 'changed', 'Potion', '× 3 → × 1'],
    ['Inventory & Notes', 'removed', 'A strange stone that nobody could identify', '× 1'], ['Inventory & Notes', 'added', 'The lighthouse', 'Note']
  ]);
});

test('nothing that differs is ever left out, not even an order or an unknown field', () => {
  assert.deepEqual(said(one => { one.edges.reverse(); one.pokemonParty.reverse(); one.fromLater = [1]; }).map(([, , name]) => name),
    ['Order of the Edges', 'Order of the Pokémon', 'Other (fromLater)']);
  // Whatever the field, and whatever is inside, there is a row as soon as two Trainers differ.
  const paths = [];
  (function visit(value, path) {
    if (value && typeof value === 'object') for (const [name, inside] of Object.entries(value)) visit(inside, [...path, name]);
    else if (value !== '' && value !== null && path[0] !== 'statLog') paths.push(path);
  })(trainer, []);
  const silent = paths.filter(path => {
    const changed = after(one => { const last = path.at(-1), holder = path.slice(0, -1).reduce((value, name) => value[name], one); holder[last] = typeof holder[last] === 'number' ? 987 : `${holder[last]}x`; });
    return !engine.changes(trainer, changed, { levelOf }).length || engine.isSameTrainer(trainer, changed);
  });
  assert.ok(paths.length > 200);
  assert.deepEqual(silent, []);
});
