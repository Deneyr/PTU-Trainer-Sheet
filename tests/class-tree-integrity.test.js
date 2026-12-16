'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trainer, catalog } = require('./helpers/prerequisites.js');

const parents = (graph, id) => Array.from(graph.links.filter(link => link.to === id), link => link.from);

test('every Class tree is connected to its root and has no cycle', () => {
  const sheet = trainer();
  let nodes = 0;
  for (const item of catalog.classes) {
    const graph = sheet.tree(item.id);
    assert.equal(graph.error ?? null, null, `${item.name}: ${graph.error}`);
    assert.equal(graph.nodes.length, catalog.classFeatureTrees[item.id].length, `${item.name} shows every Feature`);
    const root = graph.nodes.find(node => node.name === item.name);
    for (const node of graph.nodes) if (node.id !== root.id) assert.ok(parents(graph, node.id).length, `${node.id} is connected`);
    nodes += graph.nodes.length;
  }
  assert.equal(nodes, 506);
});

test('tree links follow the printed prerequisites', () => {
  const sheet = trainer();
  assert.deepEqual(parents(sheet.tree('commander'), 'battle-conductor-commander'), ['leadership-commander']);
  assert.deepEqual(parents(sheet.tree('commander'), 'mobilize-commander'), ['commander-commander']);
  assert.deepEqual(parents(sheet.tree('sage'), 'sage-sage-s-benediction').sort(), ['sage-mystic-defense', 'sage-sacred-shield']);
  const rankLink = sheet.tree('arcanist').links.find(link => link.from === 'arcanist-authentic-thaumaturgy');
  assert.equal(rankLink.operator, 'RANK');
  assert.equal(rankLink.rank, 2);
});
