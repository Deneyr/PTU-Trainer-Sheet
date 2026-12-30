'use strict';

// The board of Equipment & Moves, its gear cards, and the equipment of old and new saves, run without a page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { declaration, withCalls } = require('./helpers/app-functions.js');

const window = {};
for (const file of ['assets/icons/icons.js', 'catalog.js', 'item-engine.js', 'equipment-engine.js']) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
const CONSTANTS = ['EQUIPMENT_SLOTS', 'EQUIPMENT_SILHOUETTES', 'EQUIPMENT_BOARD', 'CONNECTOR_DIRECTIONS', 'MAX_EQUIPMENT_CARD_Y', 'INVENTORY_CATEGORIES', 'STAT_NAMES', 'esc', 'deckView', 'DECK_VIEWS', 'cardMark', 'DECK_STATUS', 'GIFT_GROUPS', 'GEAR_TONES',
  'GEAR_LABELS'];
const TESTED = [
  'normalizeEquipmentState', 'getEquipmentCards', 'renderEquipmentCard', 'socketButton', 'renderCustomEquipmentInventory', 'equipCustomEquipment',
  'connectorCurve', 'laneCurve', 'connectorLanes', 'renderWornEffects', 'updateEquipmentBoardHeight', 'equipGearCard', 'changeSocketCategory', 'removeEquipmentSocket', 'gearArt', 'equipmentBoardSize'
];
const plain = value => JSON.parse(JSON.stringify(value));

// The functions of the board around a saved Trainer. mobile: a phone-sized screen.
function board(saved = {}, { mobile = false } = {}) {
  const page = {}, element = id => page[id] ??= { innerHTML: '', textContent: '', hidden: false, disabled: false };
  const state = { equipmentCards: [], equipmentLoadout: {}, equipmentLayout: {}, trainerMoves: [], equipmentInventory: [], ...structuredClone(saved) };
  const context = {
    state, window: { ...window, matchMedia: () => ({ matches: mobile }) }, $: element, page,
    document: { querySelector: () => null, querySelectorAll: () => [] }, requestAnimationFrame() {},
    renderEquipment() {}, refreshPrerequisiteViews() {}, save() {}, setSelectedEquipmentSlot() {}, focusGearCard() {},
    rulesCatalog: window.PTU_CATALOG, missingPictures: new Set(), listElement: (kind, { id }) => kind === 'item' ? window.PTU_CATALOG.items.find(item => item.id === id) : undefined
  };
  const source = withCalls(TESTED, Object.keys(context));
  vm.runInNewContext(`${CONSTANTS.map(declaration).join('\n')}\nvar equipmentLayoutEditing=false,selectedEquipmentSlotId=null;\n${source}`, context);
  context.run = expression => vm.runInNewContext(expression, context);
  return context;
}
const empty = { equipmentSlots: {}, equipmentCards: [], equipmentLoadout: {}, equipmentLayout: {} };

test('the six sockets of the book are shared between both sides of the silhouette (Core p. 286)', () => {
  const slots = vm.runInNewContext(`${declaration('EQUIPMENT_SLOTS')};EQUIPMENT_SLOTS`);
  assert.deepEqual(plain(slots.map(({ id }) => id)), ['head', 'body', 'mainHand', 'offHand', 'accessory', 'feet']);
  assert.ok(slots.every(({ label, x, y }) => label && x >= 0 && x <= 100 && y >= 0 && y <= 100));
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
      customCards: [{ id: 'head', label: '  Pouch  ' }, { id: 'bad id!', side: 'up' }, { id: 'belt', side: 'right', x: 120, y: 'x' }, 'junk'],
      labels: { head: ' Hat ', body: 'Body', feet: 5 }, positions: { head: { x: 150, y: -4 }, body: { x: 'a', y: 3 } },
      hiddenSlots: ['head', 'head', 'nothing'], cardPositions: { head: { x: 20, y: 20000 }, belt: { y: 3 } }, silhouetteId: 'other'
    },
    trainerMoves: [{ name: 'Tackle' }, null, { name: 7, learned: 'yes' }, { name: 'Dig', learned: true }], equipmentInventory: [{ name: 'Potion', category: 'nope', quantity: 1000 }, 'junk']
  });
  page.normalizeEquipmentState();
  const { customCards, labels, positions, hiddenSlots, cardPositions, silhouetteId } = page.state.equipmentLayout;
  assert.deepEqual(plain(customCards.map(({ id, label, side, x, y }) => [id, label, side, x, y])), [
    ['custom-1-1', 'Pouch', 'left', 50, 50], ['custom-2', 'Equipment', 'right', 50, 50], ['belt', 'Equipment', 'right', 100, 50]
  ]);
  assert.deepEqual(plain({ labels, positions, hiddenSlots, cardPositions, silhouetteId }), {
    labels: { head: 'Hat' }, positions: { head: { x: 100, y: 0 } }, hiddenSlots: ['head'], cardPositions: { head: { x: 20, y: 10000 } }, silhouetteId: 'trainer-a'
  });
  assert.deepEqual(plain(page.state.trainerMoves), [['Tackle', false], ['7', false], ['Dig', true]].map(([name, learned]) => ({ name, details: '', learned })));
  assert.deepEqual(plain(page.state.equipmentInventory), [{ name: 'Potion', category: 'pokeballs', quantity: 999 }]);
  const all = board({ ...empty, equipmentLayout: { hiddenSlots: ['head', 'body', 'mainHand', 'offHand', 'accessory', 'feet'] } });
  all.normalizeEquipmentState();
  assert.equal(all.state.equipmentLayout.hiddenSlots.length, 5, 'one socket always stays');
});

test('a card the player hasn’t moved is spread along its side, and above the silhouette on a phone', () => {
  const place = (mobile, customCards = []) => {
    const page = board({ ...empty, equipmentLayout: { customCards } }, { mobile });
    page.normalizeEquipmentState();
    const cards = page.getEquipmentCards(), { height } = page.equipmentBoardSize(cards, mobile);
    return [height, ...plain(cards).map(({ id, cardPosition: { x, y } }) => `${id} ${x} ${Math.round(y * height / 100)}`)];
  };
  assert.deepEqual(place(false), [392, 'head 17.8 70', 'body 82.2 70', 'mainHand 17.8 196', 'offHand 82.2 196', 'accessory 82.2 322', 'feet 17.8 322']);
  assert.deepEqual(place(true), [684, 'head 21.6 70', 'body 78.4 70', 'mainHand 21.6 192', 'offHand 78.4 192', 'accessory 78.4 314', 'feet 21.6 314']);
  const added = place(false, [{ id: 'ring', label: 'Ring', side: 'left', category: 'accessory' }]);
  assert.deepEqual([added[0], added.at(-1), added.find(card => String(card).startsWith('accessory'))], [518, 'ring 17.8 448', 'accessory 82.2 448'], 'the board grows by one row');
});

test('a socket shows its gear, or what to drop in it, and a Two-Handed item fills both hands (Core p. 286)', () => {
  const bow = { id: 'gear-1', name: 'Bow', description: 'Carved <wood>', categoryId: 'mainHand', bonuses: [{ stat: 'Speed', value: 1 }], weapon: { type: 'Long Range' } };
  const page = board({ ...empty, equipmentCards: [bow], equipmentLoadout: { mainHand: 'gear-1' } });
  page.normalizeEquipmentState();
  const card = id => page.renderEquipmentCard(page.getEquipmentCards().find(slot => slot.id === id));
  assert.match(card('mainHand'), /class="equipment-slot-card tone-combat on-left is-equipped"[\s\S]*<strong>Bow<\/strong>/);
  assert.match(card('mainHand'), /<span class="is-stat">\+1 Speed<\/span><span class="">Long Range Weapon<\/span><i hidden>/, 'every effect: those without room are hidden once drawn');
  assert.match(card('mainHand'), /data-unequip-equipment="mainHand" aria-label="Unequip Bow from Main Hand"/);
  assert.equal(window.PTUEquipmentEngine.isTwoHanded(page.state.equipmentCards[0]), true);
  assert.match(card('offHand'), /tone-other on-right is-held"[\s\S]*#icon-pocket-bow/, 'with the icon of the item');
  assert.match(card('offHand'), /<strong>Both hands<\/strong><\/div><p>Used by Bow<\/p>/);
  assert.match(card('feet'), /tone-gear on-left is-empty"[\s\S]*<small>FEET<\/small><strong>Empty<\/strong><\/div><p>Drag gear here<\/p>/);
  page.state.equipmentCards[0].bonuses = []; page.state.equipmentCards[0].weapon = null;
  assert.match(card('mainHand'), /<p>Carved &lt;wood&gt;<\/p>/, 'without any effect, its text');
  page.state.equipmentLoadout.mainHand = null;
  assert.match(card('mainHand'), /<p>1 in the bag<\/p>/);
  page.equipmentLayoutEditing = true;
  assert.match(card('feet'), /data-equipment-card-label="feet"[\s\S]*data-drag-equipment-card="feet"[\s\S]*data-remove-equipment-card="feet"/);
  page.selectedEquipmentSlotId = 'feet';
  assert.match(page.socketButton(page.getEquipmentCards().at(-1)), /class="equipment-socket tone-gear is-selected"[\s\S]*aria-pressed="true" aria-label="Move Feet equipment node"/);
});

test('the gear cards have a tab for each category, and only one with a name can be dragged and equipped', () => {
  const cards = [
    { id: 'gear-1', name: 'Helmet', categoryId: 'head', bonuses: [] },
    { id: 'gear-2', name: '', categoryId: 'head', bonuses: [{ stat: 'HP', value: 2 }] },
    { id: 'gear-3', name: 'Boots', categoryId: 'feet', bonuses: [] },
    { id: 'gear-4', name: 'Hat', categoryId: 'head', bonuses: [] }
  ];
  const page = board({ ...empty, equipmentCards: cards, equipmentLoadout: { feet: 'gear-3', head: 'gear-4' } });
  page.normalizeEquipmentState();
  const draw = () => {
    page.renderCustomEquipmentInventory();
    return page.page.customEquipmentList.innerHTML;
  };
  const list = draw(), names = html => [...html.matchAll(/<strong>([^<]*)/g)].map(([, name]) => name), view = page.run('DECK_VIEWS.gear');
  const tabs = [...page.page.gearTabs.innerHTML.matchAll(/data-deck-category="(\w+)[\s\S]*?<small>([^<]*)/g)].map(([, id, count]) => `${id} ${count}`);
  assert.deepEqual(tabs, ['All 4 ITEMS', 'head 3 ITEMS', 'body 0 ITEMS', 'mainHand 0 ITEMS', 'offHand 0 ITEMS', 'accessory 0 ITEMS', 'feet 1 ITEM']);
  assert.deepEqual(names(list), ['Hat', 'Helmet', 'Unnamed equipment', 'Boots'], 'what is worn first');
  assert.match(list, /data-drag-custom-equipment="gear-1" draggable="true"[\s\S]*IN BAG[\s\S]*data-equip-custom-equipment="gear-1"/);
  assert.doesNotMatch(list, /="gear-2" draggable|data-equip-custom-equipment="gear-2"/);
  assert.match(list, /No effect written[\s\S]*<span class="is-stat">\+2 HP<\/span>/);
  assert.match(list, /is-worn[\s\S]*<strong>Boots[\s\S]*EQUIPPED[\s\S]*data-unequip-equipment="feet"/);
  view.category = 'feet';
  assert.deepEqual(names(draw()), ['Boots']);
  Object.assign(view, { category: 'gone', search: '+2 hp' });
  assert.deepEqual(names(draw()), ['Unnamed equipment'], 'a category that is gone shows all of them, and the search looks in what a card gives');
  view.search = '';
  view.open.add('gear-1');
  assert.match(draw(), /aria-expanded="true"[\s\S]*data-edit-custom-equipment="gear-1"[\s\S]*data-remove-custom-equipment="gear-1"/);
  assert.equal(page.equipCustomEquipment('gear-1', 'feet'), false, 'a card only goes to the socket of its category');
  assert.equal(page.equipCustomEquipment('gear-2', 'head'), false, 'nor without a name');
  assert.equal(page.equipCustomEquipment('gear-1', 'head'), true);
  assert.equal(page.state.equipmentLoadout.head, 'gear-1');
  const none = board({ ...empty, equipmentLayout: { hiddenSlots: ['head', 'body', 'mainHand', 'offHand', 'accessory'] } });
  none.normalizeEquipmentState();
  none.renderCustomEquipmentInventory();
  assert.match(none.page.customEquipmentList.innerHTML, /NO EQUIPMENT YET/);
});

test('an added socket is one more of a category: its cards go in the first one that is free, then in the first one', () => {
  const card = id => ({ id, name: id, categoryId: 'accessory', bonuses: [] });
  const page = board({ ...empty, equipmentCards: ['a', 'b', 'c'].map(card), equipmentLayout: { customCards: [{ id: 'ring', label: 'Ring', category: 'accessory' }] } });
  page.normalizeEquipmentState();
  const worn = () => ['accessory', 'ring'].map(id => page.state.equipmentLoadout[id]);
  page.equipGearCard('a'); page.equipGearCard('b');
  assert.deepEqual(worn(), ['a', 'b']);
  page.equipGearCard('c');
  assert.deepEqual(worn(), ['c', 'b']);
  assert.equal(page.equipCustomEquipment('a', 'ring'), true, 'the player can choose the socket');
  page.renderCustomEquipmentInventory();
  assert.match(page.page.customEquipmentList.innerHTML, /EQUIPPED · RING/);
  assert.equal(page.page.gearTabs.innerHTML.match(/data-deck-category/g).length, 7, 'and no tab of its own');
});

test('the cards of a category that loses its last socket follow it, and otherwise stay in their category', () => {
  const saved = {
    ...empty, equipmentCards: [{ id: 'rope', name: 'Rope', categoryId: 'belt', bonuses: [] }, { id: 'pin', name: 'Pin', categoryId: 'accessory', bonuses: [] }],
    equipmentLoadout: { belt: 'rope' }, equipmentLayout: { customCards: [{ id: 'belt', label: 'Belt' }, { id: 'pouch', label: 'Pouch' }] }
  };
  const page = board(saved), { state } = page, categories = () => plain(state.equipmentCards.map(({ categoryId }) => categoryId));
  page.normalizeEquipmentState();
  assert.deepEqual([categories(), state.equipmentLoadout.belt], [['belt', 'accessory'], 'rope'], 'an older save is as it was');
  // The Pouch joins the Belt, which then leaves for the Accessories: the category goes on with the Pouch.
  page.changeSocketCategory('pouch', { value: 'belt' });
  page.changeSocketCategory('belt', { value: 'accessory' });
  assert.deepEqual([categories(), state.equipmentLoadout.belt], [['pouch', 'accessory'], null], 'what the socket held goes back to the bag');
  assert.deepEqual(plain(state.equipmentLayout.customCards.map(({ category }) => category)), ['accessory', 'pouch']);
  page.equipGearCard('rope');
  page.changeSocketCategory('pouch', { value: 'head' });
  assert.deepEqual([categories(), state.equipmentLoadout.pouch], [['head', 'accessory'], 'rope'], 'its last socket takes its cards along');
  page.removeEquipmentSocket('pouch');
  assert.deepEqual([categories(), 'pouch' in state.equipmentLoadout], [['head', 'accessory'], false], 'the Head socket still has the category');
});

test('a card shows the picture or the icon chosen, or else those of its item, its Weapon or its category', () => {
  const page = board(), art = card => { const html = page.gearArt({ categoryId: 'head', ...card }); return [/src="([^"]*)/.exec(html)?.[1].split('/').at(-1), /#icon-([\w-]+)/.exec(html)[1]]; };
  assert.deepEqual(art({}), [undefined, 'visored-helm']);
  assert.deepEqual(art({ categoryId: 'belt' }), [undefined, 'knapsack'], 'a category of the player');
  assert.deepEqual(art({ weapon: { type: 'Long Range' } }), [undefined, 'pocket-bow']);
  assert.deepEqual(art({ itemId: 'helmet' }), [undefined, 'light-helm']);
  assert.deepEqual(art({ itemId: 'go-goggles' }), ['go-goggles.png', 'steampunk-goggles']);
  assert.deepEqual(art({ itemId: 'go-goggles', icon: 'lantern' }), [undefined, 'lantern']);
  assert.deepEqual(art({ icon: 'gone' }), [undefined, 'visored-helm'], 'an icon that the sheet doesn’t have');
  assert.equal(art({ itemId: 'go-goggles', image: 'data:image/webp;base64,AAAA' })[0], 'webp;base64,AAAA');
});

test('a line leaves the side of its card that faces the socket, and ends on the edge of the socket', () => {
  const { connectorCurve } = board();
  const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const beside = connectorCurve(box(0, 0, 100, 40), box(300, 10, 20, 20), { left: 0, top: 0 });
  assert.deepEqual(plain(beside), { cardSide: 'right', start: [100, 20], end: [300, 20], path: 'M 100 20 C 184 20, 216 20, 300 20' });
  const under = connectorCurve(box(110, 210, 100, 40), box(150, 10, 20, 20), { left: 10, top: 10 });
  assert.deepEqual(plain(under).cardSide, 'top', 'no room beside the card');
  assert.deepEqual(plain(under).start, [150, 200]);
  assert.deepEqual(plain(under).end, [150, 20], 'the bottom of the socket, in the coordinates of the board');
});

test('on a phone, each line goes down between the columns in its own lane, then to its socket', () => {
  const { connectorLanes, laneCurve } = board();
  const box = (left, top) => ({ left, top, width: 150, height: 96, right: left + 150, bottom: top + 96 }), origin = { left: 0, top: 0, width: 360 };
  const slots = [{ id: 'head', side: 'left' }, { id: 'body', side: 'right' }, { id: 'feet', side: 'left' }, { id: 'moved', side: 'left', isPositioned: true }];
  const cards = new Map([['head', box(5, 14)], ['body', box(205, 14)], ['feet', box(5, 120)], ['moved', box(5, 300)]]), lanes = connectorLanes(slots, cards, origin);
  assert.deepEqual(plain([...lanes]), [['head', { x: 177, bottom: 400 }], ['feet', { x: 171.8, bottom: 400 }], ['body', { x: 183, bottom: 400 }]], 'a card that was moved has none');
  const line = laneCurve(cards.get('body'), { left: 170, top: 500, width: 18, height: 18 }, origin, lanes.get('body'));
  assert.deepEqual(plain([line.cardSide, line.start, line.end]), ['left', [205, 62], [179, 500]]);
  assert.match(line.path, /^M 205 62 H 188 Q 183 62 183 67 V 400 C /);
});

test('the list under the board has every effect of the gear worn, and those of the selected socket stand out', () => {
  const cards = [
    { id: 'hat', name: 'Hat', categoryId: 'head', bonuses: [{ stat: 'Speed', value: 1 }, { stat: 'HP', value: 2 }] },
    { id: 'bow', name: 'Bow', categoryId: 'mainHand', bonuses: [{ stat: 'Attack', value: 3 }], weapon: { type: 'Long Range' } }, { id: 'bag', name: 'Bag', categoryId: 'feet', bonuses: [{ stat: 'HP', value: 9 }] }
  ];
  const page = board({ ...empty, equipmentCards: cards, equipmentLoadout: { head: 'hat', mainHand: 'bow' } });
  page.normalizeEquipmentState();
  const effects = () => { page.renderWornEffects(); return [...page.page.wornEffects.innerHTML.matchAll(/<span class="([^"]+)">([^<]*)/g)].map(([, look, text]) => `${text}: ${look}`); };
  assert.deepEqual(effects(), ['+1 Speed: is-stat tone-training', '+2 HP: is-stat tone-training', '+3 Attack: is-stat tone-combat', 'Long Range Weapon: tone-combat']);
  assert.match(page.page.wornEffects.innerHTML, /4 EFFECTS/);
  page.selectedEquipmentSlotId = 'mainHand';
  assert.deepEqual(effects().map(line => line.split(' ').at(-1)), ['is-dim', 'is-dim', 'is-lit', 'is-lit']);
  assert.match(page.page.wornEffects.innerHTML, /<span>Bow<\/span>/);
  page.selectedEquipmentSlotId = 'feet';
  assert.ok(effects().every(line => !line.includes('is-dim')), 'an empty socket hides nothing');
  page.state.equipmentLoadout = {};
  page.renderWornEffects();
  assert.equal(page.page.wornEffects.hidden, true);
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

test('a socket, its card and its line are highlighted together', () => {
  const nodes = ['head', 'body'].flatMap(id => [['equipmentCard', id], ['equipmentSocket', id], ['equipmentLink', id]]).map(([key, id]) => {
    const classes = new Set(), attributes = {};
    return { key, dataset: { [key]: id }, classes, attributes, classList: { toggle: (name, on) => on ? classes.add(name) : classes.delete(name) }, setAttribute: (name, value) => { attributes[name] = value; } };
  });
  const attribute = key => `data-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`;
  const context = {
    state: {}, getEquipmentCards: () => [{ id: 'head' }, { id: 'body' }], requestAnimationFrame() {}, renderWornEffects() {},
    document: {
      querySelectorAll: selector => nodes.filter(node => selector === `[${attribute(node.key)}]`)
    }
  };
  vm.runInNewContext(`var selectedEquipmentSlotId=null;${withCalls(['setSelectedEquipmentSlot'], Object.keys(context))}`, context);
  context.setSelectedEquipmentSlot('body');
  assert.deepEqual(nodes.filter(node => node.classes.has('is-selected')).map(node => `${node.key} ${node.dataset[node.key]}`), ['equipmentCard body', 'equipmentSocket body', 'equipmentLink body']);
  assert.equal(nodes.find(node => node.key === 'equipmentSocket' && node.dataset.equipmentSocket === 'body').attributes['aria-pressed'], 'true');
  context.setSelectedEquipmentSlot('nowhere');
  assert.equal(nodes.filter(node => node.classes.has('is-selected')).length, 0, 'a socket that is gone selects nothing');
});