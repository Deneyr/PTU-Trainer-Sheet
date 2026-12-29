'use strict';

// The icons of the Skills, the Edges and the General Features: data/icons.yaml, and the file that the site loads.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { readIcons, readBuilt } = require('../scripts/build-icons.js');

const plain = value => JSON.parse(JSON.stringify(value));
const window = {};
for (const file of ['catalog.js', 'version-engine.js']) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
const versions = window.PTU_CATALOG.versions.map(({ id }) => window.PTUVersionEngine.catalogAt(window.PTU_CATALOG, id));

test('assets/icons/icons.js is up to date with data/icons.yaml (npm run build:icons)', () => {
  const { addresses, groups, authors } = readIcons(), built = plain(readBuilt());
  const { drawings, ...rest } = built;
  assert.deepEqual(rest, { ...groups, authors });
  assert.deepEqual(Object.keys(drawings).sort(), addresses.map(address => address.split('/')[1]).sort());
  for (const [name, drawing] of Object.entries(drawings)) assert.match(drawing, /^[Mm][-\d.\s,a-zA-Z]+$/, name);
});

test('every Skill, Edge, General Feature and category has an icon, in every rules version', () => {
  const { groups } = readIcons(), missing = [], general = ({ features }) => features.filter(({ category }) => category !== 'Class Feature');
  for (const { skills, edges, features } of versions) {
    missing.push(...skills.filter(({ id }) => !groups.skills[id]), ...edges.filter(({ id, category }) => !groups.edges[id] || !groups.edgeCategories[category]));
    missing.push(...general({ features }).filter(({ id, category }) => !groups.features[id] || !groups.featureCategories[category]));
  }
  assert.deepEqual([...new Set(missing.map(({ name }) => name))], []);
  const known = new Set(versions.flatMap(version => [...version.skills, ...version.edges, ...general(version)].map(({ id }) => id)));
  assert.deepEqual(['skills', 'edges', 'features'].flatMap(group => Object.keys(groups[group])).filter(id => !known.has(id)), [], 'an id that nothing has');
});

test('the authors of the icons are named on the page, as their licence asks (CC BY 3.0)', () => {
  const footer = /<footer[\s\S]*?<\/footer>/.exec(fs.readFileSync('index.html', 'utf8'))[0].toLowerCase();
  for (const author of [...readIcons().authors, 'game-icons.net', 'cc by 3.0']) assert.ok(footer.includes(author), author);
});
