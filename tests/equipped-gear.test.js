'use strict';

// Gear cards linked to an item of the books, and Weapons (Core pp. 286–297, GoT pp. 44–45).
const assert = require('node:assert/strict');
const test = require('node:test');
const { trainer, catalog, app } = require('./helpers/prerequisites.js');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const window = {};
for (const file of ['equipment-engine.js', 'trainer-engine.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { window });
const engine = window.PTUEquipmentEngine;
const plain = value => JSON.parse(JSON.stringify(value));
const item = id => { const found = catalog.items.find(entry => entry.id === id); assert.ok(found, id); return found; };
const linked = (itemId, itemVariant) => ({ itemId, itemVariant });
const LEVEL_1 = { Defense: 5, 'Special Defense': 5, Speed: 5 };

test('a card of the player’s own design works as before, without any item', () => {
  const card = { id: 'coat', name: 'Reinforced Field Coat', description: 'Mine', categoryId: 'body', bonuses: [{ stat: 'Defense', value: 2 }] };
  const [saved] = plain(engine.normalizeCards([card], ['body']));
  assert.deepEqual(saved, { ...card, gives: [], itemId: '', itemVariant: '', weapon: null, icon: '', image: '' });
  const sheet = trainer({ gear: { body: { ...card, name: 'Light Armor' } } });
  assert.equal(sheet.equipmentStatBonuses().Defense, 2);
  assert.equal(sheet.equipmentEffects().damageReduction, 0, 'a name alone never links a card');
  assert.match(app, /Leave the field empty for your own design/);
});

test('the link and the Weapon of a card are saved, and invalid ones dropped', () => {
  const read = card => plain(engine.normalizeCards([{ id: 'a', name: 'A', categoryId: 'mainHand', ...card }], ['mainHand'])[0]);
  const weapon = { type: 'Small Melee', arcane: false, moves: ['cheap-shot', 'gouge'] };
  assert.deepEqual(read({ itemId: 'focus', itemVariant: 'Speed', weapon }), { ...read({}), itemId: 'focus', itemVariant: 'Speed', weapon });
  assert.deepEqual(read({ itemId: '<b>', itemVariant: 3, weapon: { type: 'toString' } }), read({}));
  assert.deepEqual(read({ weapon: { ...weapon, moves: ['<b>'] } }).weapon.moves, [null, null]);
  // Older saves key the two Moves by Rank: they are kept in order, whatever the Ranks of the rules version.
  assert.deepEqual(read({ weapon: { ...weapon, moves: { Adept: 'cheap-shot', Master: 'gouge' } } }).weapon, weapon);
  assert.deepEqual(read({ weapon: { ...weapon, arcane: true, moves: { Expert: 'bane' } } }).weapon.moves, [null, 'bane']);
});

test('worn items give their permanent effects', () => {
  const sheet = trainer({ gear: { feet: linked('running-shoes'), offHand: linked('heavy-shield'), accessory: linked('stat-booster', 'Evasion'), body: linked('light-armor') } });
  assert.equal(sheet.trainerCapabilities().overland, trainer().trainerCapabilities().overland + 1);
  assert.deepEqual(plain(sheet.trainerEvasion(LEVEL_1)), { physical: 4, special: 4, speed: 4 });
  assert.equal(sheet.equipmentEffects().damageReduction, 5);
  const attack = trainer({ gear: { accessory: linked('stat-booster', 'Attack') } });
  assert.deepEqual(plain(attack.trainerEvasion(LEVEL_1)), { physical: 1, special: 1, speed: 1 });
});

test('only one Focus applies, whatever its slot (Core p. 295)', () => {
  const sheet = trainer({ gear: { head: linked('focus', 'Attack'), accessory: linked('focus', 'Speed') } }), bonuses = plain(sheet.equipmentStatBonuses());
  assert.equal(bonuses.Attack + bonuses.Speed, 5);
  assert.equal(sheet.equipmentEffects().ignored.length, 1);
  assert.equal(trainer({ gear: { head: linked('focus') } }).equipmentStatBonuses().Attack, 0, 'the Stat must be chosen');
});

test('Skill bonuses stop at their maximum total, and never lower a higher one (Core p. 293)', () => {
  const add = (current, id) => plain(engine.addSkillBonuses(current, [item(id).equipped.skillBonus]));
  assert.deepEqual(add({}, 'running-shoes'), { Athletics: 2 });
  assert.deepEqual(add({ Athletics: 2 }, 'running-shoes'), { Athletics: 3 });
  assert.deepEqual(add({ Athletics: 5 }, 'running-shoes'), { Athletics: 5 });
  assert.deepEqual(add({ Charm: 1 }, 'sunglasses'), { Charm: 2, Guile: 1, Intimidate: 1 });
});

test('a two-handed item empties the other hand, in both directions (Core p. 287)', () => {
  const two = new Set(['bow']);
  assert.deepEqual(plain(engine.equip({ mainHand: null, offHand: 'shield', head: 'hat' }, 'mainHand', 'bow', two)), { mainHand: 'bow', offHand: null, head: 'hat' });
  assert.deepEqual(plain(engine.equip({ mainHand: 'bow', offHand: null }, 'offHand', 'shield', two)), { mainHand: null, offHand: 'shield' });
  assert.deepEqual(plain(engine.equip({ mainHand: 'knife', offHand: null }, 'offHand', 'shield', two)), { mainHand: 'knife', offHand: 'shield' });
  assert.ok(engine.isTwoHanded({ weapon: { type: 'Long Range' } }));
  assert.ok(engine.isTwoHanded({}, item('fishing-rod')));
});

test('Weapons change Struggle Attacks (Core pp. 240, 287)', () => {
  const struggle = (rank, type, slot) => { const { ac, damageBase, range } = engine.struggleAttack(rank, { type }, slot); return [ac, damageBase, range]; };
  assert.deepEqual(struggle(4, 'Small Melee'), [4, 5, 'Melee']);
  assert.deepEqual(struggle(5, 'Large Melee'), [4, 7, 'Melee']);
  assert.deepEqual(struggle(2, 'Short Range'), [4, 4, '4 meters']);
  assert.deepEqual(struggle(5, 'Long Range'), [4, 6, '12 meters, not within 4']);
  assert.equal(struggle(2, 'Small Melee', 'feet')[0], 5);
});

test('a Weapon grants its Moves by Rank, without the Master one in the Off-Hand', () => {
  const weapon = { type: 'Small Melee', moves: item('honed-claws').weaponMoves };
  const moves = (rank, slot) => trainer({ skills: { Combat: rank }, gear: { [slot]: { weapon } } }).weaponMoves().map(entry => entry.move.name);
  assert.deepEqual(plain(moves('Novice', 'mainHand')), []);
  assert.deepEqual(plain(moves('Adept', 'mainHand')), ['Wounding Strike']);
  assert.deepEqual(plain(moves('Master', 'mainHand')), ['Wounding Strike', 'Gouge']);
  assert.deepEqual(plain(moves('Master', 'offHand')), ['Wounding Strike']);
  const sheet = trainer({ skills: { Combat: 'Adept' }, gear: { mainHand: { weapon } } });
  assert.match(sheet.weaponCards(move => move.name).join(''), /AC 4\|DB 5\|Melee[^]*Wounding Strike/);
});

test('Arcane Weapons use Occult Education and Special attacks (GoT p. 44)', () => {
  const weapon = { type: 'Large Melee', arcane: true, moves: { Novice: 'energy-blast', Expert: 'bane' } };
  const sheet = trainer({ skills: { Combat: 'Master', 'Occult Education': 'Novice' }, gear: { mainHand: { weapon } } });
  assert.deepEqual(plain(sheet.weaponMoves().map(entry => entry.move.name)), ['Energy Blast']);
  assert.match(sheet.weaponCards(move => move.name)[0], /Special\|AC 5\|DB 6/);
});

test('every Weapon Move of the catalogue belongs to the Ranks of its kind of Weapon', () => {
  for (const move of catalog.moves.filter(entry => entry.weaponRank)) assert.ok(engine.weaponRanks({ arcane: Boolean(move.arcane) }, catalog.moves).ranks.includes(move.weaponRank), move.name);
  assert.deepEqual([...engine.weaponRanks({ arcane: true }, catalog.moves).ranks], ['Novice', 'Expert']);
  for (const { id, weaponType } of catalog.items.filter(entry => entry.weaponType)) assert.ok(engine.WEAPON_TYPES.includes(weaponType), id);
});
