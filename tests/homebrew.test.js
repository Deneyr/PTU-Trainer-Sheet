'use strict';

// The homebrew version is a draft: these tests read it without publishing it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCatalog } = require('../scripts/build-catalog.js');
const { catalogAt } = globalThis.PTUVersionEngine;

const published = loadCatalog(), drafts = loadCatalog(undefined, { drafts: true }), homebrew = catalogAt(drafts, 'homebrew');
const find = (kind, id, catalog = homebrew) => catalog[kind].find(item => item.id === id);

test('the homebrew is checked, but not published while it is a draft', () => {
  assert.deepEqual(published.versions.map(version => version.id), ['base']);
  assert.deepEqual(drafts.versions.map(version => version.id), ['base', 'homebrew']);
});

test('the homebrew adds and changes Abilities, and removes none', () => {
  const added = homebrew.abilities.filter(item => item.source === 'homebrew'), changed = homebrew.abilities.filter(item => item.changedBy);
  assert.deepEqual([added.length, changed.length, homebrew.abilities.length], [145, 153, published.abilities.length + 145]);
  assert.ok(!homebrew.abilities.some(item => item.placeholder));
});

test('the keywords of a homebrew Ability are the ones printed in its text', () => {
  const moves = new Set(homebrew.moves.map(move => move.name));
  for (const { id, effect, keywords = [], connection } of homebrew.abilities) {
    const move = /Connection [-–] ([^.]+)\./.exec(effect)?.[1];
    // Variable Transmission: the Move depends on the Type chosen.
    assert.equal(connection, move === 'See Below' ? undefined : move, id);
    if (connection) assert.ok(moves.has(connection), id);
    assert.equal(keywords.includes('Defensive'), /\bDefensive(\.|\s*$)/.test(effect), id);
    assert.equal(keywords.includes('Innate'), /\bInnate\.(?=\s|$)/.test(effect), id);
  }
});

test('an Ability that becomes Static loses its Trigger and Target', () => {
  for (const item of homebrew.abilities.filter(ability => ability.activation === 'Static')) assert.ok(!item.trigger && !item.target, item.id);
  // The reference leaves out most Targets: ours stay.
  for (const id of ['healer', 'trace', 'shadow-tag', 'download']) assert.equal(find('abilities', id).target, find('abilities', id, published).target);
});

test('a permanent Evasion bonus is applied', () => {
  for (const { id, activation, effect, evasionBonus } of homebrew.abilities) {
    const bonus = activation === 'Static' && /^The user gains \+(\d) Evasion\./.exec(effect)?.[1];
    if (bonus) assert.equal(evasionBonus, Number(bonus), id);
  }
});

test('Pickup gives Scavenger, which keeps the table of the book', () => {
  assert.deepEqual(find('abilities', 'pickup').capabilities, [{ capability: 'scavenger' }]);
  for (const { name, text } of find('abilityKeywords', 'pickup').items) assert.ok(find('capabilities', 'scavenger').effect.includes(`${name}: ${text}`));
});

test('the homebrew adds and changes Moves, and removes none', () => {
  const added = homebrew.moves.filter(item => item.source === 'homebrew'), changed = homebrew.moves.filter(item => item.changedBy);
  assert.deepEqual([added.length, changed.length, homebrew.moves.length], [239, 59, published.moves.length + 239]);
  // The notes in brackets of the reference ("Mould* [Hex]") aren't part of a name.
  for (const { id, name } of added) assert.doesNotMatch(name, /[*[\]]/, id);
});

test('the text of a homebrew Move has no leftover of its source', () => {
  for (const { id, effect = '', setUpEffect = '', resolutionEffect = '', special = '', note = '', range } of homebrew.moves.filter(item => item.source === 'homebrew')) {
    assert.doesNotMatch([effect, setUpEffect, resolutionEffect, special, note, range].join('\n'), /\[\[|\]\]|»|NOTE:|undefined|Pokemon/, id);
  }
});

test('the dice printed in a homebrew Move are those of its Damage Base', () => {
  for (const { id, effect = '', resolutionEffect = '' } of homebrew.moves.filter(item => item.source === 'homebrew')) {
    for (const [, base, dice, average] of (effect + resolutionEffect).matchAll(/(?:DB|Damage Base|lowered to|Base be|Base of) (\d+)(?: instead)? \((\d+d\d+\+\d+) \/ (\d+)\)/g)) {
      const row = homebrew.damageChart[base];
      assert.ok(JSON.stringify(row).includes(dice) && JSON.stringify(row).includes(average), `${id}: DB ${base} is ${JSON.stringify(row)}`);
    }
  }
});

test('the Moves that Sharpness and Wind Power list have the keyword', () => {
  for (const [ability, label, keyword] of [['sharpness', 'Slice Moves', 'Slice'], ['wind-power', 'Wind Moves', 'Wind']]) {
    const names = new RegExp(`${label}: ([^\n]+)`).exec(find('abilities', ability).effect)[1].split(', ')
      .map(name => name.replace('*', '').replace('Sandsear Storm', 'Sandstorm Sear'));
    assert.deepEqual(homebrew.moves.filter(move => move.keywords?.includes(keyword)).map(move => move.name).sort(), names.sort(), ability);
  }
});

test('a changed Move keeps the keywords of its Range', () => {
  assert.deepEqual(find('moves', 'solar-beam').keywords, ['Set-Up']);
  assert.deepEqual(find('moves', 'seed-flare').keywords, ['Smite', 'Spirit Surge']);
  assert.deepEqual(find('moves', 'secret-sword').keywords, ['Slice']);
  assert.equal(find('moves', 'secret-sword', published).keywords, undefined);
});

test('every Move of Variable Transmission exists', () => {
  const names = [...find('abilities', 'variable-transmission').effect.matchAll(/Move: ([^\n]+)/g)].map(([, name]) => name);
  assert.equal(names.length, 5);
  for (const name of names) assert.ok(homebrew.moves.some(move => move.name === name), name);
});

test('the base version has no space before an apostrophe', () => {
  assert.doesNotMatch(JSON.stringify(published.moves), /\w ’s\b/);
});
