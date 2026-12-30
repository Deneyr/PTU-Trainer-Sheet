'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = require('./helpers/app-source.js'), catalog = JSON.parse(fs.readFileSync('catalog.json', 'utf8'));
const { withCalls } = require('./helpers/app-functions.js');
const TESTED = ['INVENTORY_CATEGORIES', 'BAG', 'addInventoryItem', 'renderItemNames', 'inventoryOffer', 'renderInventoryOffer', 'renderInventorySummary', 'normalizeNotes'];

// The inventory functions of the sheet, with a page reduced to the fields they read.
function sheet(state) {
  const nodes = {}, context = {
    state, esc: String, nodes, save() {}, catalogFor: kind => catalog[kind], DECK_VIEWS: { equipmentInventory: { category: 'All' } },
    $: id => nodes[id] ||= { value: '', textContent: '', innerHTML: '', dataset: {}, options: { length: 0 } }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('item-engine.js', 'utf8'), context);
  vm.runInContext(withCalls(TESTED, Object.keys(context)), context);
  return context;
}

test('adding the same item raises its quantity, and each kind stays apart', () => {
  const page = sheet({ money: 0, equipmentInventory: [] });
  for (const [name, quantity] of [['Potion', 2], ['potions', 3], ['Fossil (Kabuto)', 1], ['Fossil (Tyrunt)', 1], ['Type Booster (Fire)', 1], ['Type Booster (Water)', 1], ['Old locket', 1]]) page.addInventoryItem(name, quantity);
  assert.deepEqual(page.state.equipmentInventory.map(({ name, quantity }) => [name, quantity]), [['Potion', 5], ['Fossil (Kabuto)', 1], ['Fossil (Tyrunt)', 1], ['Type Booster (Fire)', 1], ['Type Booster (Water)', 1], ['Old locket', 1]]);
  assert.deepEqual([page.state.equipmentInventory[0].category, page.state.equipmentInventory.at(-1).category], ['medicine', 'resources']);
});

test('the field offers the items of the tab, and the other lists of items all of them', () => {
  const page = sheet({ money: 0, equipmentInventory: [] }), offered = id => [...page.nodes[id].innerHTML.matchAll(/value="([^"]*)"/g)].map(([, name]) => name);
  page.renderItemNames();
  const all = offered('itemNames');
  assert.deepEqual(offered('bagItemNames'), all);
  assert.equal(page.nodes.inventoryAddLabel.textContent, 'ITEM');
  const counts = catalog.items.reduce((sum, { category }) => ({ ...sum, [category]: 1 }), {});
  for (const category of Object.keys(counts)) {
    page.DECK_VIEWS.equipmentInventory.category = category;
    page.renderItemNames();
    const names = offered('bagItemNames');
    assert.ok(names.length && names.every(name => page.PTUItemEngine.findItem(catalog.items, name).item.category === category), category);
  }
  assert.match(page.nodes.inventoryAddLabel.textContent, /^ITEM · /);
  assert.deepEqual(offered('itemNames'), all);
});

test('an item added opens the tab of its category, unless every one is shown', () => {
  const page = sheet({ money: 0, equipmentInventory: [] }), view = page.DECK_VIEWS.equipmentInventory;
  page.addInventoryItem('Potion', 1);
  assert.equal(view.category, 'All');
  view.category = 'food';
  page.addInventoryItem('Homemade soup', 1);
  assert.deepEqual([view.category, page.state.equipmentInventory.at(-1).category], ['food', 'food'], 'an item of the player goes in the tab opened');
  page.addInventoryItem('Potion', 1);
  assert.equal(view.category, 'medicine');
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
