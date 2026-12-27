'use strict';

// The board of Equipment & Moves, its gear cards, and the equipment of old and new saves, run without a page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { declaration, withCalls } = require('./helpers/app-functions.js');

const window = {};
for (const file of ['catalog.js', 'item-engine.js', 'equipment-engine.js']) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
const CONSTANTS = ['EQUIPMENT_SLOTS', 'EQUIPMENT_SILHOUETTES', 'EQUIPMENT_CARD_ACCENTS', 'MAX_EQUIPMENT_CARD_Y', 'INVENTORY_CATEGORIES', 'STAT_NAMES', 'esc'];
const TESTED = [
  'normalizeEquipmentState', 'getEquipmentCards', 'renderEquipmentCard', 'socketButton', 'renderCustomEquipmentInventory', 'equipCustomEquipment',
  'connectorCurve', 'updateEquipmentBoardHeight'
];
const plain = value => JSON.parse(JSON.stringify(value));

// The functions of the board around a saved Trainer. mobile: a phone-sized screen.
function board(saved = {}, { mobile = false } = {}) {
  const page = {}, element = id => page[id] ??= { innerHTML: '', textContent: '', hidden: false, disabled: false };
  const state = { equipmentCards: [], equipmentLoadout: {}, equipmentLayout: {}, trainerMoves: [], equipmentInventory: [], ...structuredClone(saved) };
  const context = {
    state, window: { ...window, matchMedia: () => ({ matches: mobile }) }, $: element, page,
    document: { querySelector: () => null, querySelectorAll: () => [] }, requestAnimationFrame() {},
    renderEquipment() {}, refreshPrerequisiteViews() {}, save() {}, setSelectedEquipmentSlot() {}
  };
  const source = withCalls(TESTED, Object.keys(context));
  vm.runInNewContext(`${CONSTANTS.map(declaration).join('\n')}\nvar equipmentLayoutEditing=false,selectedEquipmentSlotId=null;\n${source}`, context);
  return context;
}
const empty = { equipmentSlots: {}, equipmentCards: [], equipmentLoadout: {}, equipmentLayout: {} };

test('the six sockets of the book are shared between both sides of the silhouette (Core p. 286)', () => {
  const slots = vm.runInNewContext(`${declaration('EQUIPMENT_SLOTS')};EQUIPMENT_SLOTS`);
  assert.deepEqual(plain(slots.map(({ id }) => id)), ['head', 'body', 'mainHand', 'offHand', 'accessory', 'feet']);
  assert.ok(slots.every(({ label, x, y, accent }) => label && x >= 0 && x <= 100 && y >= 0 && y <= 100 && accent));
  assert.deepEqual(['left', 'right'].map(side => slots.filter(slot => slot.side === side).length), [3, 3]);
});

test('the names that older saves wrote in the sockets become gear cards, in their socket', () => {
  const page = board({ ...empty, equipmentSlots: { head: ' Old hat ', body: { name: 'Cape' }, feet: { item: 'Boots' }, offHand: 7, accessory: '' } });
  assert.equal(page.normalizeEquipmentState(), 0);
  const { equipmentCards, equipmentLoadout, equipmentSlots } = page.state;
  assert.deepEqual(equipmentCards.map(({ name, categoryId }) => [name, categoryId]), [['Old hat', 'head'], ['Cape', 'body'], ['7', 'offHand'], ['Boots', 'feet']]);
  assert.deepEqual(Object.keys(equipmentLoadout).filter(id => equipmentLoadout[id]).sort(), ['body', 'feet', 'head', 'offHand']);
  assert.ok(Object.values(equipmentSlots).every(name => name === ''), 'nothing waits');
});

test('beyond the limit of cards, the old names wait in their socket, and their number is reported', () => {
  const { MAX_CARDS } = window.PTUEquipmentEngine;
  const cards = Array.from({ length: MAX_CARDS }, (_, index) => ({ id: `gear-${index}`, name: `Gear ${index}`, categoryId: 'head', bonuses: [] }));
  const page = board({
    ...empty, equipmentCards: cards, equipmentSlots: { head: 'Old hat' },
    equipmentLayout: { customCards: [{ id: 'belt', label: 'Belt', item: 'Rope' }] }
  });
  assert.equal(page.normalizeEquipmentState(), 2);
  assert.equal(page.state.equipmentSlots.head, 'Old hat');
  assert.equal(page.state.equipmentLayout.customCards[0].item, 'Rope');
  assert.equal(page.state.equipmentCards.length, MAX_CARDS);
});

test('the layout of a save is checked: ids, sides, labels, places and silhouette', () => {
  const page = board({
    ...empty,
    equipmentLayout: {
      customCards: [{ id: 'head', label: '  Pouch  ' }, { id: 'bad id!', side: 'up', accent: '#000' }, { id: 'belt', side: 'right', x: 120, y: 'x' }, 'junk'],
      labels: { head: ' Hat ', body: 'Body', feet: 5 }, positions: { head: { x: 150, y: -4 }, body: { x: 'a', y: 3 } },
      hiddenSlots: ['head', 'head', 'nothing'], cardPositions: { head: { x: 20, y: 20000 }, belt: { y: 3 } }, silhouetteId: 'other'
    },
    trainerMoves: [{ name: 'Tackle' }, null, { name: 7 }], equipmentInventory: [{ name: 'Potion', category: 'nope', quantity: 1000 }, 'junk']
  });
  page.normalizeEquipmentState();
  const { customCards, labels, positions, hiddenSlots, cardPositions, silhouetteId } = page.state.equipmentLayout;
  assert.deepEqual(plain(customCards.map(({ id, label, side, accent, x, y }) => [id, label, side, accent, x, y])), [
    ['custom-1-1', 'Pouch', 'left', '#f2c98e', 50, 50], ['custom-2', 'Equipment', 'right', '#e5b678', 50, 50], ['belt', 'Equipment', 'right', '#d9a66f', 100, 50]
  ]);
  assert.deepEqual(plain({ labels, positions, hiddenSlots, cardPositions, silhouetteId }), {
    labels: { head: 'Hat' }, positions: { head: { x: 100, y: 0 } }, hiddenSlots: ['head'], cardPositions: { head: { x: 20, y: 10000 } }, silhouetteId: 'trainer-a'
  });
  assert.deepEqual(plain(page.state.trainerMoves), [{ name: 'Tackle', details: '' }, { name: '7', details: '' }]);
  assert.deepEqual(plain(page.state.equipmentInventory), [{ name: 'Potion', category: 'pokeballs', quantity: 999 }]);
  const all = board({ ...empty, equipmentLayout: { hiddenSlots: ['head', 'body', 'mainHand', 'offHand', 'accessory', 'feet'] } });
  all.normalizeEquipmentState();
  assert.equal(all.state.equipmentLayout.hiddenSlots.length, 5, 'one socket always stays');
});

test('a card the player hasn’t moved is spread along its side, closer to the middle on a phone', () => {
  const place = mobile => {
    const page = board(empty, { mobile });
    page.normalizeEquipmentState();
    return plain(page.getEquipmentCards()).map(({ id, cardPosition: { x, y } }) => `${id} ${x} ${y}`);
  };
  assert.deepEqual(place(false), ['head 17.5 15', 'body 82.5 15', 'mainHand 17.5 50', 'offHand 82.5 50', 'accessory 82.5 85', 'feet 17.5 85']);
  assert.deepEqual(place(true), ['head 25 8', 'body 75 8', 'mainHand 25 26', 'offHand 75 26', 'accessory 75 44', 'feet 25 44']);
});

test('a socket shows its gear, or what to drop in it, and a Two-Handed item fills both hands (Core p. 286)', () => {
  const bow = { id: 'gear-1', name: 'Bow', description: 'Carved <wood>', categoryId: 'mainHand', bonuses: [{ stat: 'Speed', value: 1 }], weapon: { type: 'Long Range' } };
  const page = board({ ...empty, equipmentCards: [bow], equipmentLoadout: { mainHand: 'gear-1' } });
  page.normalizeEquipmentState();
  const card = id => page.renderEquipmentCard(page.getEquipmentCards().find(slot => slot.id === id));
  assert.match(card('mainHand'), /class="equipment-slot-card is-equipped"[\s\S]*<strong>Bow<\/strong>[\s\S]*Carved &lt;wood&gt;/);
  assert.match(card('mainHand'), /<span>\+1 Speed<\/span><span>Long Range Weapon<\/span>/);
  assert.match(card('mainHand'), /data-unequip-equipment="mainHand" aria-label="Unequip Bow from Main Hand"/);
  assert.equal(window.PTUEquipmentEngine.isTwoHanded(page.state.equipmentCards[0]), true);
  assert.match(card('offHand'), /<strong>BOTH HANDS<\/strong>\s*<span>Used by Bow<\/span>/);
  assert.match(card('feet'), /<strong>EMPTY SOCKET<\/strong>\s*<span>Drag and drop gear here<\/span>/);
  assert.doesNotMatch(card('feet'), /<small>/);
  assert.match(card('feet'), /<span>\[FEET\]<\/span>/);
  page.equipmentLayoutEditing = true;
  assert.match(card('feet'), /data-equipment-card-label="feet"[\s\S]*data-drag-equipment-card="feet"[\s\S]*data-remove-equipment-card="feet"/);
  page.selectedEquipmentSlotId = 'feet';
  assert.match(page.socketButton(page.getEquipmentCards().at(-1)), /class="equipment-socket is-selected"[\s\S]*aria-pressed="true" aria-label="Move Feet equipment node"/);
});

test('the gear cards are listed by socket, and only one with a name can be dragged and equipped', () => {
  const cards = [
    { id: 'gear-1', name: 'Helmet', categoryId: 'head', bonuses: [] },
    { id: 'gear-2', name: '', categoryId: 'head', bonuses: [{ stat: 'HP', value: 2 }] },
    { id: 'gear-3', name: 'Boots', categoryId: 'feet', bonuses: [] }
  ];
  const page = board({ ...empty, equipmentCards: cards, equipmentLoadout: { feet: 'gear-3' } });
  page.normalizeEquipmentState();
  page.renderCustomEquipmentInventory();
  const list = page.page.customEquipmentList.innerHTML;
  assert.deepEqual([...list.matchAll(/<h3>([^<]*)<\/h3><span>([^<]*)/g)].map(([, name, count]) => `${name} ${count}`), ['Head 2 CARDS', 'Feet 1 CARD']);
  assert.match(list, /data-drag-custom-equipment="gear-1" draggable="true" tabindex="0"[\s\S]*data-equip-custom-equipment="gear-1"/);
  assert.match(list, /data-drag-custom-equipment="gear-2" draggable="false" tabindex="-1"/);
  assert.match(list, /NO EFFECT WRITTEN[\s\S]*<dt>STATS<\/dt><dd>\+2 HP<\/dd>/);
  assert.match(list, /class="custom-equipment-card is-equipped"[\s\S]*EQUIPPED · FEET[\s\S]*data-unequip-equipment="feet"/);
  assert.equal(page.equipCustomEquipment('gear-1', 'feet'), false, 'a card only goes to the socket of its category');
  assert.equal(page.equipCustomEquipment('gear-2', 'head'), false, 'nor without a name');
  assert.equal(page.equipCustomEquipment('gear-1', 'head'), true);
  assert.equal(page.state.equipmentLoadout.head, 'gear-1');
  const none = board({ ...empty, equipmentLayout: { hiddenSlots: ['head', 'body', 'mainHand', 'offHand', 'accessory'] } });
  none.normalizeEquipmentState();
  none.renderCustomEquipmentInventory();
  assert.match(none.page.customEquipmentList.innerHTML, /NO EQUIPMENT YET/);
});

test('a line leaves the side of its card that faces the socket, and ends on the edge of the socket', () => {
  const { connectorCurve } = board();
  const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const beside = connectorCurve(box(0, 0, 100, 40), box(300, 10, 20, 20), { left: 0, top: 0 });
  assert.deepEqual(plain(beside), { cardSide: 'right', start: [100, 20], end: [300, 20], path: 'M 100 20 C 184 20, 216 20, 300 20' });
  const under = connectorCurve(box(110, 210, 100, 40), box(150, 10, 20, 20), { left: 10, top: 10 });
  assert.deepEqual(plain(under).cardSide, 'top');
  assert.deepEqual(plain(under).start, [150, 200]);
  assert.deepEqual(plain(under).end, [150, 20], 'the bottom of the socket, in the coordinates of the board');
});

test('the board grows to hold a card moved lower, and a tall card pushes those under it', () => {
  const run = (heights, editing) => {
    const values = {}, set = id => (name, value) => { values[id] = value; };
    const cards = Object.keys(heights).map((id, index) => ({ id, cardPosition: { x: 20, y: [15, 50, 85][index] } }));
    const page = board();
    page.equipmentBoard = { clientWidth: 500, style: { setProperty: set('board') } };
    page.equipmentLayoutEditing = editing;
    page.document.querySelector = selector => {
      const id = /"(.*)"/.exec(selector)[1];
      return { getBoundingClientRect: () => ({ width: 160, height: heights[id] }), style: { setProperty: set(id) } };
    };
    page.updateEquipmentBoardHeight(cards, 360);
    const total = parseFloat(values.board);
    return [total, ...cards.map(({ id }) => Math.round(parseFloat(values[id]) / 100 * total))];
  };
  assert.deepEqual(run({ a: 80, b: 80, c: 80 }, false), [360, 54, 180, 306], 'small cards stay where they are');
  assert.deepEqual(run({ a: 200, b: 80, c: 80 }, false), [396, 108, 256, 344], 'a tall one stays under the header and pushes the others');
  assert.equal(run({ a: 200, b: 80, c: 80 }, true)[2], 180, 'a card follows the pointer while the layout is edited');
});

test('a socket, its card and its line are highlighted together, the line in teal', () => {
  const nodes = ['head', 'body'].flatMap(id => [['equipmentCard', id], ['equipmentSocket', id], ['equipmentLink', id]]).map(([key, id]) => {
    const classes = new Set(), attributes = {};
    return { key, dataset: { [key]: id }, classes, attributes, classList: { toggle: (name, on) => on ? classes.add(name) : classes.delete(name) }, setAttribute: (name, value) => { attributes[name] = value; } };
  });
  const attribute = key => `data-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`;
  const elements = [];
  const context = {
    state: {}, getEquipmentCards: () => [{ id: 'head' }, { id: 'body' }], requestAnimationFrame() {},
    document: {
      querySelectorAll: selector => nodes.filter(node => selector === `[${attribute(node.key)}]`),
      createElementNS: (space, name) => { const element = { name, attributes: {}, children: [], setAttribute(key, value) { this.attributes[key] = value; }, append(...children) { this.children.push(...children); } }; elements.push(element); return element; }
    }
  };
  vm.runInNewContext(`var selectedEquipmentSlotId=null;${withCalls(['setSelectedEquipmentSlot', 'connectorGradient'], Object.keys(context))}`, context);
  context.setSelectedEquipmentSlot('body');
  assert.deepEqual(nodes.filter(node => node.classes.has('is-selected')).map(node => `${node.key} ${node.dataset[node.key]}`), ['equipmentCard body', 'equipmentSocket body', 'equipmentLink body']);
  assert.equal(nodes.find(node => node.key === 'equipmentSocket' && node.dataset.equipmentSocket === 'body').attributes['aria-pressed'], 'true');
  const colours = slot => context.connectorGradient(slot, [0, 0], [10, 10]).children.map(stop => stop.attributes['stop-color']);
  assert.deepEqual(colours({ id: 'head', accent: '#f2c98e' }), ['#f2c98e', '#edc995', '#f0c382']);
  assert.deepEqual(colours({ id: 'body', accent: '#e5b678' }), ['#83e8df', '#83e8df', '#83e8df']);
  context.setSelectedEquipmentSlot('nowhere');
  assert.equal(nodes.filter(node => node.classes.has('is-selected')).length, 0, 'a socket that is gone selects nothing');
});