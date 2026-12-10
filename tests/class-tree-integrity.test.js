'use strict';
const fs = require('fs');
const catalog = JSON.parse(fs.readFileSync(require('path').join(__dirname, '..', 'catalog.json'), 'utf8'));
const features = new Map(catalog.features.map(feature => [feature.id, feature]));
let nodeCount = 0;
for (const cls of catalog.classes) {
  const ids = catalog.classFeatureTrees?.[cls.id] || [];
  const nodes = ids.map(id => features.get(id)).filter(Boolean);
  if (!nodes.length) throw new Error(`Missing class tree: ${cls.name}`);
  const root = nodes.find(node => node.name.toLowerCase() === cls.name.toLowerCase()) || nodes[0];
  const links = [];
  for (const feature of nodes) {
    if (feature.id === root.id) continue;
    const refs = [];
    function collect(expression) {
      if (!expression || typeof expression !== 'object') return;
      if (['feature', 'featureRank'].includes(expression.type) && ids.includes(expression.id)) refs.push(expression.id);
      (expression.conditions || []).forEach(collect);
      Object.values(expression.rankPrerequisites || {}).forEach(collect);
    }
    if (feature.prerequisiteLogic) collect(feature.prerequisiteLogic);
    if (refs.length) refs.forEach(from => links.push([from, feature.id]));
    else if (ids.includes(feature.treeParent)) links.push([feature.treeParent, feature.id]);
    else {
      const named = nodes.filter(candidate => candidate.id !== feature.id && candidate.id !== root.id &&
        new RegExp(`(^|[^\\w])${candidate.name.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}([^\\w]|$)`, 'i').test(feature.prerequisites || ''));
      if (named.length) named.forEach(parent => links.push([parent.id, feature.id]));
    }
    if (!links.some(([, to]) => to === feature.id)) links.push([root.id, feature.id]);
  }
  const parents = new Map(nodes.map(node => [node.id, []]));
  links.forEach(([from, to]) => parents.get(to)?.push(from));
  const visiting = new Set(), visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error(`Cycle in ${cls.name}: ${id}`);
    if (visited.has(id)) return;
    visiting.add(id);
    (parents.get(id) || []).forEach(visit);
    visiting.delete(id); visited.add(id);
  }
  nodes.forEach(node => visit(node.id));
  const disconnected = nodes.filter(node => node.id !== root.id && !(parents.get(node.id) || []).length);
  if (disconnected.length) throw new Error(`Disconnected nodes in ${cls.name}: ${disconnected.map(x => x.name).join(', ')}`);
  if (cls.id === 'commander' && nodes.slice(1).some(node => !(parents.get(node.id) || []).includes(root.id))) {
    throw new Error('Commander branches are not attached to the Commander class root');
  }
  nodeCount += nodes.length;
}
console.log(`Class tree integrity: ${catalog.classes.length} classes, ${nodeCount} nodes, no disconnected nodes or cycles.`);
