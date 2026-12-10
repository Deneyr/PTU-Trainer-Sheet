const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const start = app.indexOf('function ownedFeature(');
const end = app.indexOf('\nfunction classFeatureCount(', start);
assert.ok(start >= 0 && end > start, 'ownedFeature implementation is present');

const catalogContext = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'catalog.js'), 'utf8'), catalogContext);
const catalog = catalogContext.window.PTU_CATALOG;
const featuresById = new Map(catalog.features.map(feature => [feature.id, feature]));
const state = { features: [], classes: [{ name: 'Juggler' }] };
const context = {
  state,
  listFeature: id => featuresById.get(id),
};
vm.runInNewContext(app.slice(start, end), context);

const quickSwitch = catalog.features.find(feature => feature.id === 'quick-switch');
assert.ok(quickSwitch, 'Quick Switch exists in the catalogue');
assert.equal(Object.hasOwn(quickSwitch, 'className'), false, 'Quick Switch correctly has no className');
assert.doesNotThrow(() => context.ownedFeature('quick-switch'), 'General Feature ownership check must not throw when className is absent');
assert.equal(context.ownedFeature('quick-switch'), false, 'A selected Juggler Class does not implicitly grant Quick Switch');
state.features.push({ featureId: 'quick-switch', name: quickSwitch.name });
assert.equal(context.ownedFeature('quick-switch'), true, 'An explicitly acquired General Feature is owned');

const jugglerRoot = catalog.features.find(feature => feature.className === 'Juggler' && feature.name === 'Juggler');
assert.ok(jugglerRoot, 'Juggler root Class Feature exists');
state.features = [];
assert.equal(context.ownedFeature(jugglerRoot.id), true, 'Selecting Juggler implicitly grants its eponymous root Class Feature');

for (const collectionName of ['classes', 'features', 'edges']) {
  const collection = catalog[collectionName];
  assert.ok(Array.isArray(collection), `${collectionName} is an array`);
  const ids = new Set();
  for (const [index, record] of collection.entries()) {
    assert.ok(record && typeof record === 'object' && !Array.isArray(record), `${collectionName}[${index}] is a record`);
    assert.equal(typeof record.id, 'string', `${collectionName}[${index}] has a string id`);
    assert.ok(record.id.length, `${collectionName}[${index}] has a non-empty id`);
    assert.equal(typeof record.name, 'string', `${collectionName}[${index}] has a string name`);
    assert.ok(record.name.length, `${collectionName}[${index}] has a non-empty name`);
    assert.ok(!ids.has(record.id), `${collectionName} has unique id ${record.id}`);
    ids.add(record.id);
  }
}

for (const feature of catalog.features) {
  if (feature.className !== undefined) assert.equal(typeof feature.className, 'string', `${feature.id}.className is a string when present`);
  for (const field of ['tags', 'skills', 'choiceOptions']) {
    if (feature[field] !== undefined) assert.ok(Array.isArray(feature[field]), `${feature.id}.${field} is an array when present`);
  }
  for (const field of ['rankPrerequisites', 'prerequisiteLogic']) {
    if (feature[field] !== undefined) assert.ok(feature[field] && typeof feature[field] === 'object' && !Array.isArray(feature[field]), `${feature.id}.${field} is an object when present`);
  }
}
for (const cls of catalog.classes) {
  for (const field of ['tags', 'skills']) {
    if (cls[field] !== undefined) assert.ok(Array.isArray(cls[field]), `${cls.id}.${field} is an array when present`);
  }
  if (cls.typeLinkedSkills !== undefined) assert.ok(cls.typeLinkedSkills && typeof cls.typeLinkedSkills === 'object' && !Array.isArray(cls.typeLinkedSkills), `${cls.id}.typeLinkedSkills is an object when present`);
}

console.log('Runtime safety audit: Quick Switch regression, Juggler root ownership, and catalogue schema checks passed.');
