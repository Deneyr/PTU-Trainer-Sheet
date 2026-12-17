'use strict';

// The inventory of the books (data/coverage.yaml) lists every page once and agrees with the catalogue.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { parse } = require('yaml');
const { catalog } = require('./helpers/prerequisites.js');

const root = path.resolve(__dirname, '..');
const books = parse(fs.readFileSync(path.join(root, 'data', 'coverage.yaml'), 'utf8'));
const WAITS = ['retraining', 'pokemon', 'combat', 'contests'];
const span = text => { const [from, to = from] = String(text).split('–').map(Number); return Array.from({ length: to - from + 1 }, (_, index) => from + index); };

// Pages cited by the elements of one book.
function citedPages(source) {
  const lists = ['classes', 'edges', 'features', 'grantedFeatures', 'abilities', 'abilityKeywords', 'moves', 'moveKeywords', 'rangeKeywords', 'skills', 'rules', 'itemSections', 'items', 'pokeEdges', 'capabilities', 'capabilityGroups', 'species'];
  const fields = ['sourcePage', 'classFeaturePage', 'classFeaturePages', 'featureTreePages', 'classDirectoryPages'];
  return new Set(lists.flatMap(list => catalog[list]).filter(item => (item.source || 'core') === source)
    .flatMap(item => fields.flatMap(field => item[field] ? item[field].split(/,\s*/).flatMap(span) : [])));
}

test('every page of the books is listed once, in order', () => {
  assert.deepEqual(books.map(({ book, pages }) => [book, pages]), [['core', 508], ['game-of-throhs', 121], ['pokedex-playtest', 748]]);
  for (const { book, pages, entries } of books) assert.deepEqual(entries.flatMap(entry => span(entry.pages)), span(`1–${pages}`), book);
});

test('each entry says where its rules are, or what they wait for', () => {
  for (const { book, entries } of books) for (const { pages, topic, status, where, until } of entries) {
    const label = `${book} pp. ${pages}`;
    assert.ok(topic, label);
    assert.ok(['transcribed', 'applied', 'missing', 'none'].includes(status), label);
    assert.equal(WAITS.includes(until), status === 'missing', `${label}: until`);
    assert.equal(Boolean(where), status === 'applied', `${label}: where`);
    for (const file of where ? where.split(', ') : []) assert.ok(fs.existsSync(path.join(root, file)), `${label}: ${file}`);
  }
  const pending = fs.readFileSync(path.join(root, 'PENDING.md'), 'utf8');
  for (const wait of WAITS) assert.ok(pending.includes(`**${wait}**`), `PENDING.md explains ${wait}`);
});

test('transcribed pages are the ones the catalogue cites', () => {
  for (const { book, entries } of books) {
    const cited = citedPages(book);
    for (const { pages, status, also } of entries) {
      const found = span(pages).filter(page => cited.has(page));
      if (status === 'transcribed') assert.ok(found.length, `${book} pp. ${pages}: nothing cites them`);
      // A page with another status can give a single element: its note must say so.
      else if (found.length) assert.ok(also, `${book} pp. ${found}: cited by the catalogue`);
    }
  }
});

test('each Move knows the rules of its range (Core pp. 338, 343-344)', () => {
  const ranges = name => [...catalog.moves.find(move => move.name === name).rangeKeywords || []];
  for (const [name, expected] of Object.entries({
    Tackle: ['Melee 1 Target'], Earthquake: ['Burst X'], 'Heat Wave': ['Close Blast X'], Overheat: ['Ranged X – Blast Y'], Discharge: ['Cardinally Adjacent Targets'],
    'Attack Order': ['Ranged X – 1 Target'], 'Bug Buzz': ['Close Blast X', 'Cone X'], 'Sludge Wave': ['Burst X', 'Close Blast X'], 'Swords Dance': ['Self'], 'Rain Dance': ['Field'], Spikes: []
  })) assert.deepEqual(ranges(name), expected, name);
  const used = new Set(catalog.moves.flatMap(move => [...move.rangeKeywords || []]));
  assert.deepEqual([...catalog.rangeKeywords].filter(({ name }) => !used.has(name)).map(({ name }) => name), []);
});
