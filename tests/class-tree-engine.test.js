'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');
require('../class-tree-engine.js');

const { links, layout } = globalThis.PTUClassTreeEngine;
const features = ids => [...ids].map(id => ({ id }));
// needs: Feature id → ids of those it needs. given: Feature id → id of what it gives.
const tree = (needs, given = {}) => links(features(Object.keys(needs)), 'root', {
  needed: ({ id }) => needs[id].map(needed => ({ id: needed })),
  gives: (feature, id) => given[feature.id] === id
}).map(({ from, to }) => `${from}>${to}`).sort();
const place = (graph, id) => graph.nodes.find(node => node.id === id);

test('a Feature is linked to those it needs, or else to the root', () => {
  assert.deepEqual(tree({ root: [], a: ['root'], b: ['a', 'root'], c: [] }), ['a>b', 'root>a', 'root>c'], 'the root is implied by another Feature');
  assert.deepEqual(tree({ root: [], a: [], b: ['archive'] }, { a: 'archive' }), ['a>b', 'root>a'], 'what a Feature gives counts as that Feature');
  assert.deepEqual(tree({ root: [], a: ['of-another-class'] }), ['root>a']);
});

test('each column is one step further from the root, and centred', () => {
  const graph = layout(features(['root', 'a', 'b', 'c']), [{ from: 'root', to: 'a' }, { from: 'root', to: 'b' }, { from: 'a', to: 'c' }, { from: 'b', to: 'c' }], 'root');
  assert.deepEqual([graph.columns, graph.rows], [3, 2]);
  assert.deepEqual(['root', 'a', 'b', 'c'].map(id => [place(graph, id).column, place(graph, id).row]), [[0, 0.5], [1, 0], [1, 1], [2, 0.5]]);
  assert.equal(graph.nodes.some(({ unmapped }) => unmapped), false);
});

test('the nodes follow each other as in an indented list, each one under a Feature it needs', () => {
  const ways = [['root', 'a'], ['root', 'b'], ['a', 'c'], ['a', 'd'], ['b', 'd']].map(([from, to]) => ({ from, to }));
  const { nodes } = layout(features(['root', 'a', 'b', 'c', 'd']), ways, 'root');
  assert.deepEqual(nodes.map(({ id, level }) => [id, level]), [['root', 0], ['a', 1], ['c', 2], ['d', 2], ['b', 1]]);
  // The lines on the left of a node: one that goes on to those further down, then the one that stops at it.
  const rails = Object.fromEntries(nodes.map(({ id, rails: lines }) => [id, lines.map(({ at, to, isEnd }) => `${at}${isEnd ? '>' : '|'}${to}`)]));
  assert.deepEqual(rails, { root: [], a: ['0|b', '0>a'], c: ['0|b', '1|d', '1>c'], d: ['0|b', '1>d'], b: ['0>b'] });
});

test('links that turn in circles are reported', () => {
  const graph = layout(features(['root', 'a', 'b']), [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }], 'root');
  assert.match(graph.error, /Dependency cycle at a/);
});

test('a [Branch] Class only places the Features of its specializations, without overlap', () => {
  const sheet = trainer();
  for (const item of catalog.classes.filter(({ tags }) => tags?.includes('Branch'))) {
    for (const { name } of item.choice.options) {
      const { nodes, error } = sheet.tree(item.id, [name]);
      assert.equal(error, null);
      assert.ok(nodes.every(({ specialization }) => !specialization || specialization === name), `${item.name}: ${name}`);
      assert.equal(new Set(nodes.map(({ column, row }) => `${column},${row}`)).size, nodes.length, `${item.name}: ${name}`);
    }
  }
});
