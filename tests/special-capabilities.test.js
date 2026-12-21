'use strict';

// Capabilities (Core pp. 222–223, 303–309) and what gives them to the Trainer.
const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog, app } = require('./helpers/prerequisites.js');

const plain = value => JSON.parse(JSON.stringify(value));
const owned = sheet => Object.fromEntries([...sheet.trainerSpecialCapabilities()].map(([item, { sources, terrains }]) => [item.name + (terrains.length ? ` (${plain(terrains).join(', ')})` : ''), plain(sources)]));
const movement = sheet => { const { sky, levitate, burrow, teleporter } = sheet.trainerCapabilities(); return plain({ sky, levitate, burrow, teleporter }); };

test('every Capability is there, by group and page', () => {
  const count = key => catalog.capabilities.filter(item => item.source === 'core').reduce((sum, item) => ({ ...sum, [item[key]]: (sum[item[key]] || 0) + 1 }), {});
  assert.deepEqual(count('group'), { Basic: 2, Jumping: 2, Movement: 6, Special: 68 });
  assert.deepEqual(count('sourcePage'), { 222: 1, 223: 9, 303: 6, 304: 17, 305: 11, 306: 9, 307: 11, 308: 8, 309: 6 });
  assert.equal(catalog.capabilities[0].details[0].items.length, 16, 'Power values 1 to 16');
});

// A title can't be read on a touch screen: the rules window of each figure says how a Trainer's is worked out.
test('the rules window of Power, the jumps, Overland and Swim says how a Trainer works it out (Core p. 16)', () => {
  const vm = require('node:vm'), { withCalls } = require('./helpers/app-functions.js');
  const context = { window: { PTU_CATALOG: catalog }, esc: String, sourceLine: () => '', detailsMarkup: () => '', sourceName: () => 'Core 1.05' };
  const markup = vm.runInNewContext(`${withCalls(['capabilityRulesMarkup'], Object.keys(context))}\ncapabilityRulesMarkup`, context);
  const ruled = catalog.capabilities.filter(item => item.trainer).map(item => item.id);
  assert.deepEqual(plain(ruled), ['power', 'high-jump', 'long-jump', 'overland', 'swim']);
  const power = markup(catalog.capabilities.find(item => item.id === 'power'));
  assert.match(power, /FOR A TRAINER · CORE 1\.05 · P\. 16/);
  assert.match(power, /Power starts at 4[\s\S]*Novice Rank[\s\S]*Adept Rank/);
  assert.doesNotMatch(require('node:fs').readFileSync('index.html', 'utf8'), /title="Base 4/);
});

test('a Feature that gives a Capability for good is linked to it', () => {
  const names = catalog.capabilities.filter(item => item.group === 'Special').map(item => item.name);
  for (const item of [...catalog.features, ...catalog.grantedFeatures, ...catalog.edges]) {
    for (const [, name] of (item.effect || '').matchAll(/[Yy]ou (?:also )?gain (?:the |Naturewalk)?((?:[A-Z][\w-]+ ?)+?)(?: and [A-Z]\w+)? Capabilit/g)) {
      const wanted = name === 'Telepathy' ? 'Telepath' : name;
      if (names.includes(wanted)) assert.ok(plain(trainer().elementsOf('capability', item).map(link => link.element.name)).includes(wanted), `${item.id}: ${name}`);
    }
  }
});

test('the Trainer has the Capabilities of their Features, Edges, Abilities, Moves and gear', () => {
  const sheet = trainer({
    edges: ['Art of Stealth'], classes: ['Telekinetic', 'Swarmlord', { name: 'Survivalist', choice: 'Forest' }],
    features: ['swarmlord-how-to-shoot-web', 'telekinetic-pk-omega'], gear: { feet: { name: 'Old Boots', itemId: 'snow-boots' }, head: { name: 'Night Visor', itemId: 'dark-vision-goggles' } }
  });
  assert.deepEqual(owned(sheet), {
    Stealth: ['Art of Stealth'], Telekinetic: ['Telekinetic', 'Telekinesis', 'Psychic'], Threaded: ['How To Shoot Web'], Wallclimber: ['How To Shoot Web'],
    'Naturewalk (Forest, Tundra)': ['Survivalist', 'Old Boots'], Darkvision: ['Night Visor']
  });
  assert.deepEqual(owned(trainer({ classes: ['Survivalist'] })), {}, 'no terrain is chosen yet');
});

test('a Capability for a time or for a Pokémon is only shown in the rules', () => {
  const sheet = trainer({ classes: ['Telepath', 'Aura Guardian', 'Apparition'], features: ['aura-guardian-aura-reader', 'apparition-shadow-form'] });
  assert.deepEqual(owned(sheet), {});
  assert.deepEqual(owned(trainer({ classes: ['Rune Master'] })), { 'Gather Unown': ['Rune Master'] });
});

test('Levitate, Sky, Burrow and Teleporter only exist when something gives them', () => {
  assert.deepEqual(movement(trainer()), {});
  assert.deepEqual(movement(trainer({ classes: ['Telekinetic'], features: [{ featureId: 'telekinetic-power-of-the-mind', choice: 'Levitate' }] })), { levitate: 4 });
  // 4 + half of the higher of Acrobatics or Perception (GoT p. 75).
  assert.deepEqual(movement(trainer({ classes: ['Wind Runner'], skills: { Perception: 'Master', Acrobatics: 'Adept' } })), { levitate: 7 });
  assert.deepEqual(movement(trainer({ classes: ['Wind Runner'], skills: { Acrobatics: 'Expert' } })), { levitate: 6 });
});

test('Moves and Abilities follow the pages of the Capabilities', () => {
  const givers = id => [...catalog.moves, ...catalog.abilities].filter(item => item.capabilities?.some(link => link.capability === id)).map(item => item.name).sort();
  assert.deepEqual(givers('inflatable'), ['Growth', 'Stockpile']);
  assert.deepEqual(givers('magnetic'), ['Magnet Bomb', 'Magnet Pull', 'Magnet Rise']);
  assert.deepEqual(givers('shapeshifter'), ['Transform']);
  assert.deepEqual(givers('illusionist'), ['Illusion']);
  for (const item of catalog.capabilities) {
    for (const [, list] of (item.effect || '').matchAll(/learns? the Move ([A-Z][A-Za-z ,]+?)(?:,? (?:and|and does|or gains)) /g)) {
      for (const name of list.split(/, or |, | or /)) {
        const move = catalog.moves.find(entry => entry.name === name.trim());
        assert.ok(move, `${item.name}: ${name}`);
        assert.ok(item.value ? move.capabilityBonuses?.[item.value] : move.capabilities?.some(link => link.capability === item.id), `${move.name} gives ${item.name}`);
      }
    }
  }
});
