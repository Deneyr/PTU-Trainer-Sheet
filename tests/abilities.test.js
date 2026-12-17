'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const plain = value => JSON.parse(JSON.stringify(value));
const everything = [...catalog.classes, ...catalog.features, ...catalog.grantedFeatures, ...catalog.edges];
const given = sheet => Object.fromEntries([...sheet.trainerAbilities()].map(([ability, sources]) => [ability.name, plain(sources)]));
const texts = item => [item.effect, item.note].filter(Boolean).join(' ');

test('every Ability of the books is there, counted page by page', () => {
  // "Ability:" headings printed on each page, Core pp. 311 to 336.
  const printed = [14, 14, 14, 14, 15, 16, 12, 14, 15, 15, 14, 13, 14, 14, 15, 14, 15, 16, 12, 15, 13, 17, 14, 14, 15, 7];
  const count = (source, page) => catalog.abilities.filter(item => item.source === source && item.sourcePage === String(page)).length;
  assert.deepEqual(printed.map((_, index) => count('core', 311 + index)), printed);
  assert.equal(count('game-of-throhs', 35), 1);
  assert.equal(catalog.abilities.filter(item => !item.placeholder).length, 366);
});

test('the keywords of an Ability are the ones printed in its text (Core p. 310)', () => {
  for (const { id, effect, keywords = [], connection } of catalog.abilities.filter(item => !item.placeholder)) {
    assert.equal(keywords.includes('Defensive'), /Defensive\.?$/.test(effect), id);
    assert.equal(keywords.includes('Last Chance'), /gains Last Chance with/.test(effect), id);
    assert.equal(connection, /Connection [-–] ([^.]+)\./.exec(effect)?.[1], id);
  }
  assert.equal(catalog.abilities.filter(item => item.keywords?.includes('Last Chance')).length, 18);
});

test('a Feature that gives an Ability is linked to it', () => {
  for (const item of everything.filter(entry => entry.effect)) {
    const linked = plain(trainer().elementsOf('ability', item).map(link => link.element?.name));
    assert.ok(!linked.includes(undefined), item.id);
    for (const [, name] of texts(item).matchAll(/(?:gains?|learns?) the ((?:[A-Z][\w’]+ ?)+?) Ability/g)) {
      if (!['Chosen'].includes(name)) assert.ok(linked.includes(name), `${item.id}: ${name}`);
    }
    if (/You gain the [Cc]hosen Ability/.test(item.effect)) assert.ok(linked.length > 1, item.id);
  }
});

test('the Trainer has the Abilities chosen or given, with their source', () => {
  const sheet = trainer({
    classes: [{ name: 'Martial Artist', choice: 'Guts' }, { name: 'Oracle' }, { name: 'Swarmlord', choice: 'Monarch’s Embrace' }, { name: 'Musician' }],
    features: [{ featureId: 'musician-musical-ability', choice: 'Soundproof' }, 'oracle-two-second-preview', 'swarmlord-broodlord']
  });
  assert.deepEqual(given(sheet), {
    Soundproof: ['Musical Ability'], Instinct: ['Two-Second Preview'], 'Compound Eyes': ['Broodlord'],
    Guts: ['Martial Artist'], Pickup: ['Oracle'], 'Shield Dust': ['Swarmlord']
  });
  assert.deepEqual(given(trainer({ classes: ['Dancer'] })), {}, 'nothing is chosen yet');
});

test('an Ability given twice is listed once, with both sources', () => {
  const sheet = trainer({ classes: ['Wind Runner', 'Telekinetic'], features: [{ featureId: 'telekinetic-power-of-the-mind', choice: 'Levitate' }] });
  assert.deepEqual(given(sheet).Levitate.sort(), ['Power of the Mind', 'Wind Runner']);
});

test('Abilities for a Pokémon or for a time are not the Trainer’s', () => {
  const sheet = trainer({ classes: [{ name: 'Type Ace', choice: 'Fire' }, 'Maelstrom', 'Hunter'], features: ['maelstrom-oceanic-feeling', 'hunter-pack-tactics'] });
  assert.deepEqual(given(sheet), {});
  const links = sheet.elementsOf('ability', catalog.features.find(item => item.id === 'type-ace-type-ace'));
  assert.deepEqual(plain(links.filter(link => link.chosen).map(link => [link.element.name, link.choice ?? null])), [['Type Strategist', null], ['Blaze', 'Fire']]);
});

test('each Last Chance Ability is tied to its own Type', () => {
  for (const { ability, choice } of catalog.relations.grants['type-ace-type-ace'].filter(link => link.choice)) {
    assert.match(catalog.abilities.find(item => item.id === ability).effect, new RegExp(`Last Chance with ${choice}\\.`));
  }
});

test('Instinct adds +2 to Evasion, above the +6 given by Stats (Core pp. 16, 321)', () => {
  const stats = { Defense: 12, 'Special Defense': 40, Speed: 5 }, evasion = sheet => plain(sheet.trainerEvasion(stats));
  assert.deepEqual(evasion(trainer()), { physical: 2, special: 6, speed: 1 });
  assert.deepEqual(evasion(trainer({ classes: ['Oracle'], features: ['oracle-two-second-preview'] })), { physical: 4, special: 8, speed: 3 });
});

test('Evasion from all sources is limited to +9 (Core p. 234)', () => {
  const instinct = catalog.abilities.find(item => item.id === 'instinct'), printed = instinct.evasionBonus;
  instinct.evasionBonus = 5;
  try {
    const sheet = trainer({ classes: ['Oracle'], features: ['oracle-two-second-preview'] });
    assert.deepEqual(plain(sheet.trainerEvasion({ Defense: 30, 'Special Defense': 20, Speed: 5 })), { physical: 9, special: 9, speed: 6 });
  } finally { instinct.evasionBonus = printed; }
});

test('the note on Defensive names every effect that ignores it', () => {
  const { dataNote } = catalog.abilityKeywords.find(item => item.id === 'defensive');
  const ignoring = [...everything, ...catalog.abilities].filter(item => /ignores .*Defensive Abilities/.test(item.effect || ''));
  assert.deepEqual(plain(ignoring.map(item => item.name)).sort(), ['Mold Breaker', 'Perfect Aim', 'Sleight']);
  for (const { name, sourcePage } of ignoring) assert.ok(dataNote.includes(`${name} (p. ${sourcePage})`), name);
});
