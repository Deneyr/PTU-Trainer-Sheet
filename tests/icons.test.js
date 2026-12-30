'use strict';

// The icons of the Skills, the Edges, the General Features and the gear: data/icons.yaml, and the file that the site loads.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { readIcons, readBuilt } = require('../scripts/build-icons.js');

const plain = value => JSON.parse(JSON.stringify(value));
const window = {};
for (const file of ['catalog.js', 'version-engine.js']) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
const versions = window.PTU_CATALOG.versions.map(({ id }) => window.PTUVersionEngine.catalogAt(window.PTU_CATALOG, id));

test('assets/icons/icons.js is up to date with data/icons.yaml (npm run build:icons)', () => {
  const { addresses, groups, gallery, authors } = readIcons(), built = plain(readBuilt());
  const { drawings, ...rest } = built;
  assert.deepEqual(rest, { ...groups, gallery, authors });
  assert.deepEqual(Object.keys(drawings).sort(), addresses.map(address => address.split('/')[1]).sort());
  for (const [name, drawing] of Object.entries(drawings)) assert.match(drawing, /^[Mm][-\d.\s,a-zA-Z]+$/, name);
});

test('every Skill, Edge, General Feature and category has an icon, in every rules version', () => {
  const { groups } = readIcons(), missing = [], general = ({ features }) => features.filter(({ category }) => category !== 'Class Feature');
  for (const { skills, edges, features } of versions) {
    missing.push(...skills.filter(({ id }) => !groups.skills[id]), ...edges.filter(({ id, category }) => !groups.edges[id] || !groups.edgeCategories[category]));
    missing.push(...general({ features }).filter(({ id, category }) => !groups.features[id] || !groups.featureCategories[category]));
  }
  assert.deepEqual([...new Set(missing.map(({ name }) => name))], []);
  const known = new Set(versions.flatMap(version => [...version.skills, ...version.edges, ...general(version)].map(({ id }) => id)));
  assert.deepEqual(['skills', 'edges', 'features'].flatMap(group => Object.keys(groups[group])).filter(id => !known.has(id)), [], 'an id that nothing has');
});

test('every Class, its group and its Features have an icon, in every rules version', () => {
  const { groups } = readIcons(), classes = versions.flatMap(version => version.classes);
  const features = versions.flatMap(version => version.features.filter(({ category }) => category === 'Class Feature'));
  const roots = new Set(classes.map(({ name }) => name));
  assert.deepEqual([...new Set(classes.filter(({ id }) => !groups.classes[id]).map(({ name }) => name))], []);
  // The three Classes of the homebrew are in no group of the book.
  const others = new Set(classes.filter(({ group }) => !groups.classGroups[group]).map(({ name }) => name));
  assert.deepEqual([...others], ['Backpacker', 'Medic', 'Glitch Bender']);
  assert.ok(groups.classGroups.Other);
  // The Feature that a Class gives has the icon of the Class.
  assert.deepEqual([...new Set(features.filter(({ id, name }) => !groups.classFeatures[id] && !roots.has(name)).map(({ id }) => id))], []);
  const known = new Set([...classes, ...features].map(({ id }) => id));
  assert.deepEqual(['classes', 'classFeatures'].flatMap(group => Object.keys(groups[group])).filter(id => !known.has(id)), [], 'an id that nothing has');
});

test('the gear has icons for each category and kind of Weapon, and pictures for the items that exist', () => {
  const { groups, gallery } = readIcons(), engine = {}, { sprites } = window.PTU_CATALOG;
  for (const file of ['equipment-engine.js', 'item-engine.js']) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window: engine });
  assert.deepEqual(Object.keys(groups.weapons), plain(engine.PTUEquipmentEngine.WEAPON_TYPES));
  assert.deepEqual(Object.keys(groups.gearCategories), ['All', 'head', 'body', 'mainHand', 'offHand', 'feet', 'accessory', 'Own']);
  const worn = new Set(versions.flatMap(({ items }) => items.filter(({ slots }) => slots).map(({ id }) => id)));
  assert.deepEqual(Object.keys(groups.gear).filter(id => !worn.has(id)), [], 'an id that nothing worn has');
  assert.equal(new Set(gallery).size, gallery.length, 'each icon is once in the gallery');
  const { pictureUrl } = engine.PTUItemEngine;
  assert.match(pictureUrl(sprites, { id: 'flame-orb' }), /^https:\/\/cdn\.jsdelivr\.net\/gh\/PokeAPI\/sprites@[0-9a-f]{40}\/sprites\/items\/flame-orb\.png$/);
  assert.equal(pictureUrl(sprites, { id: 'light-armor' }), '');
  assert.equal(pictureUrl(undefined, { id: 'flame-orb' }), '');
});

test('every item has a picture or an icon, by its section when it has none of its own', () => {
  const { groups } = readIcons(), { sprites } = window.PTU_CATALOG, items = versions.flatMap(version => version.items), ids = new Set(items.map(({ id }) => id));
  const { ids: pictured, names, kinds, discs, categories } = sprites.items;
  assert.deepEqual([...pictured, ...Object.keys(names), ...Object.keys(kinds), ...Object.keys(groups.items)].filter(id => !ids.has(id)), [], 'an id that no item has');
  assert.equal(new Set(pictured).size, pictured.length, 'each item is once in the list');
  const sections = new Set(versions.flatMap(version => version.itemSections.map(({ id }) => id)));
  assert.deepEqual(Object.keys(groups.itemSections).sort(), [...sections].sort());
  assert.deepEqual(Object.keys(groups.itemCategories), ['All', ...Object.keys(categories)]);
  const moves = new Map(versions.flatMap(version => version.moves.map(move => [move.id, move.type])));
  assert.deepEqual([...new Set(items.filter(({ move }) => move && !discs[moves.get(move)]).map(({ id }) => id))], [], 'a TM whose Type has no disc');
});

test('the picture of an item follows its kind, and that of a TM the Type of its Move', () => {
  const engine = {};
  vm.runInNewContext(fs.readFileSync('item-engine.js', 'utf8'), { window: engine });
  const { findItem, pictureUrl, categoryPictureUrl } = engine.PTUItemEngine, { items, moves, sprites } = window.PTU_CATALOG;
  const picture = name => {
    const { item, kind } = findItem(items, name), moveType = moves.find(({ id }) => id === item.move)?.type;
    return pictureUrl(sprites, { id: item.id, kind, moveType }).split('/').at(-1);
  };
  const expected = {
    Potion: 'potion.png', 'Basic Ball': 'poke-ball.png', 'Old Rod': 'old-rod.png', 'Shard (blue)': 'blue-shard.png', 'Fossil (Kabuto)': 'dome-fossil.png',
    'Type Plate (Fire)': 'flame-plate.png', 'TM 35': 'tm-fire.png', 'Shard (Orange)': '', 'Fossil (Pikachu)': '', 'Type Gem': '', Tent: ''
  };
  assert.deepEqual(Object.fromEntries(Object.keys(expected).map(name => [name, picture(name)])), expected);
  assert.match(pictureUrl(sprites, { id: 'tm-76', moveType: 'Bug' }), /^https:\/\/raw\.githubusercontent\.com\/.*\/tm-bug\.png$/, 'jsDelivr refuses this one');
  assert.match(categoryPictureUrl(sprites, 'food'), /oran-berry\.png$/);
  assert.equal(categoryPictureUrl(undefined, 'food'), '');
});

test('the authors of the rules are named on the page, as on page 2 of both books', () => {
  const footer = /<footer[\s\S]*?<\/footer>/.exec(fs.readFileSync('index.html', 'utf8'))[0];
  const names = ['Pokémon Tabletop United 1.05', 'Game of Throhs', 'Paradox (aka Doxy)', 'castfromhp', 'zoofman', 'KujiUn', 'pokemontabletop.com', 'trademark of Nintendo'];
  for (const name of names) assert.ok(footer.includes(name), name);
});

test('the authors of the icons are named on the page, as their licence asks (CC BY 3.0)', () => {
  const footer = /<footer[\s\S]*?<\/footer>/.exec(fs.readFileSync('index.html', 'utf8'))[0].toLowerCase();
  for (const author of [...readIcons().authors, 'game-icons.net', 'cc by 3.0']) assert.ok(footer.includes(author), author);
});
