'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = require('./helpers/app-source.js'), catalog = JSON.parse(fs.readFileSync('catalog.json', 'utf8'));
const part = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));

// The inventory functions of the sheet, with a page reduced to the fields they read.
function sheet(state) {
  const nodes = {}, context = {
    state, window: {}, nodes, save() {}, catalogFor: kind => catalog[kind], activeInventoryCategory: 'all',
    $: id => nodes[id] ||= { value: '', textContent: '', innerHTML: '', options: { length: 1 } }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('item-engine.js', 'utf8'), context);
  vm.runInContext([part('function esc(', '\n'), part('function sameName(', '\n'), part('const INVENTORY_CATEGORIES', '\n'), part('function itemLine(', '\n'), part("const BAG=", 'function createCustomEquipmentId')].join('\n'), context);
  return context;
}

test('adding the same item raises its quantity, and each kind stays apart', () => {
  const page = sheet({ money: 0, equipmentInventory: [] });
  for (const [name, quantity] of [['Potion', 2], ['potions', 3], ['Fossil (Kabuto)', 1], ['Fossil (Tyrunt)', 1], ['Type Booster (Fire)', 1], ['Type Booster (Water)', 1], ['Old locket', 1]]) page.addInventoryItem(name, quantity);
  assert.deepEqual(page.state.equipmentInventory.map(({ name, quantity }) => [name, quantity]), [['Potion', 5], ['Fossil (Kabuto)', 1], ['Fossil (Tyrunt)', 1], ['Type Booster (Fire)', 1], ['Type Booster (Water)', 1], ['Old locket', 1]]);
  assert.deepEqual([page.state.equipmentInventory[0].category, page.state.equipmentInventory.at(-1).category], ['medicine', 'resources']);
});

test('an item is bought at its book price, if the cash allows it', () => {
  const page = sheet({ money: 500, equipmentInventory: [{ name: 'Potion', category: 'medicine', quantity: 3 }, { name: 'Old locket', category: 'keyItems', quantity: 1 }] }), price = catalog.items.find(item => item.id === 'potion').cost;
  page.$('inventoryAddName').value = 'Potion';
  for (const quantity of [2, 3]) {
    page.$('inventoryAddQuantity').value = quantity;
    page.renderInventoryOffer();
    assert.equal(page.inventoryOffer().cost, price * quantity);
    assert.equal(page.nodes.inventoryBuy.disabled, price * quantity > 500);
  }
  page.$('inventoryAddName').value = 'Fishing Rod';
  page.renderInventoryOffer();
  assert.equal(page.nodes.inventoryBuy.disabled, true, 'the price depends on the kind');
  page.renderInventorySummary();
  assert.equal(page.nodes.inventoryValue.textContent, `$${(price * 3).toLocaleString('en-US')}`, 'an item out of the books has no price');
});

test('the free texts of older saves become notes, once', () => {
  const page = sheet({ inventory: 'Rope, map', movesAbilities: ' ', notes: [{ title: 'Quest' }, null] });
  page.normalizeNotes();page.normalizeNotes();
  assert.deepEqual(JSON.parse(JSON.stringify(page.state)), { notes: [{ title: 'Quest', text: '' }, { title: 'Inventory', text: 'Rope, map' }] });
  assert.match(app, /normalizePokemonRoster\(\);\n normalizeNotes\(\);/);
});
