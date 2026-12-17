'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const { loadCatalog } = require('../scripts/build-catalog.js');
const { applyChanges, diff, catalogAt, startingVersion, findElement } = globalThis.PTUVersionEngine;

// An invented patch, only to test the format.
const PATCH = {
  'pack.yaml': '{id: test-patch, name: Test Patch, label: Test Patch, scope: Test, pages: "1"}\n',
  'edges.yaml': '- {id: patched-edge, name: Patched Edge, category: Combat, effect: New text., prerequisites: None, sourcePage: "1"}\n',
  'changes.yaml': `
classFeatures:
  - {class: martial-artist, after: martial-artist-second-strike, id: patched-strike, name: Patched Strike, tags: [], activation: Static, prerequisites: Martial Artist, effect: New text., sourcePage: "2", relations: {requires: [{feature: martial-artist-martial-artist}]}}
items:
  - {section: equipment, id: patched-hat, name: Patched Hat, slots: [Head], effect: New text., sourcePage: "2"}
changes:
  - {type: edge, id: swimmer, sourcePage: "3", set: {name: Strong Swimmer, capabilityBonuses: {swim: 3}}}
  - {type: edge, id: acrobat, sourcePage: "3", set: {prerequisites: Novice Combat}, requires: [{skill: Combat, rank: Novice}], note: Better.}
  - {type: feature, id: ravager-orders, sourcePage: "3", grants: {remove: [{feature: strike-again}]}}
  - {type: feature, id: strike-again, sourcePage: "3", remove: true}
  - {type: class, id: martial-artist, sourcePage: "4", set: {name: Fighter, prerequisites: None}}
`
};
function dataWith(t, files = PATCH, draft = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ptu-version-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(path.join(root, 'data'), dir, { recursive: true });
  // Right after the published versions: a draft can't come before it.
  const trunk = path.join(dir, 'trunk.yaml'), published = fs.readFileSync(trunk, 'utf8').split(/^(?=- id:)/m).filter(entry => !/draft: true/.test(entry)).join('');
  fs.writeFileSync(trunk, `${published}\n- {id: patched, name: Patched rules, packs: [99-test]${draft ? ', draft: true' : ''}}\n`);
  fs.mkdirSync(path.join(dir, '99-test'));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, '99-test', name), text);
  return dir;
}
const byId = (list, id) => list.find(element => element.id === id);

test('diff and applyChanges are the inverse of each other', () => {
  const before = { name: 'x', a: [{ id: 'one' }, { id: 'two', n: 1 }, { id: 'three' }], g: [{ name: 'G' }], relations: { grants: { a: [1], b: [2] }, requires: {} }, map: { x: 1 } };
  const after = { name: 'x', a: [{ id: 'one' }, { id: 'new' }, { id: 'two', n: 2 }], g: [{ name: 'G' }], relations: { grants: { a: [3] }, requires: { c: [4] } }, map: { x: 1 } };
  const changes = diff(before, after);
  assert.deepEqual(Object.keys(changes), ['a', 'relations'], 'what stays the same is left out');
  assert.deepEqual(changes.a.order, ['one', 'new', 'two']);
  assert.deepEqual(changes.relations, { grants: { set: { a: [3] }, remove: ['b'] }, requires: { set: { c: [4] } } });
  assert.deepEqual(applyChanges(before, changes), after);
  assert.equal(before.a.length, 3, 'the former catalogue is untouched');
  assert.deepEqual(diff(before, before), {});
});

test('a patch adds, changes and removes elements without touching the first version', t => {
  const published = loadCatalog(dataWith(t)), base = loadCatalog();
  const { versions, ...first } = published, { versions: baseVersions, ...current } = base;
  assert.ok(JSON.stringify(first) === JSON.stringify(current), 'the first version is as before');
  assert.equal(baseVersions[0].changes, undefined);
  assert.deepEqual(versions.map(version => version.id), [...baseVersions.map(version => version.id), 'patched']);

  const patched = catalogAt(published, 'patched');
  assert.equal(catalogAt(published, 'base'), published);
  assert.equal(catalogAt(published, 'patched'), patched, 'it is built once');
  assert.equal(byId(patched.edges, 'patched-edge').source, 'test-patch');
  const tree = [...patched.classFeatureTrees['martial-artist']];
  assert.equal(tree[tree.indexOf('martial-artist-second-strike') + 1], 'patched-strike');
  assert.equal(byId(patched.items, 'patched-hat').section, 'equipment');
  assert.deepEqual(byId(patched.edges, 'swimmer').changedBy, [{ source: 'test-patch', sourcePage: '3' }]);
  assert.deepEqual(byId(patched.edges, 'swimmer').capabilityBonuses, { swim: 3 });
  assert.deepEqual(patched.relations.requires.acrobat, [{ skill: 'Combat', rank: 'Novice' }]);
  assert.deepEqual(patched.relations.grants['ravager-orders'], [{ feature: 'reckless-advance' }]);
  assert.equal(byId(patched.grantedFeatures, 'strike-again'), undefined);
  const rootFeature = byId(patched.features, 'martial-artist-martial-artist');
  assert.deepEqual([rootFeature.name, rootFeature.className, rootFeature.prerequisites], ['Fighter', 'Fighter', 'None'], 'the Class Feature follows its Class');
  assert.equal(patched.relations.requires['martial-artist-martial-artist'], undefined);
  assert.equal(byId(patched.features, 'martial-artist-second-strike').className, 'Fighter');
});

test('a draft is checked but not published', t => {
  const dir = dataWith(t, PATCH, true);
  assert.deepEqual(loadCatalog(dir).versions.map(version => version.id), ['base']);
  assert.deepEqual(loadCatalog(dir, { drafts: true }).versions.map(version => version.id), ['base', 'patched']);
  fs.appendFileSync(path.join(dir, 'trunk.yaml'), '- {id: later, name: Later, packs: []}\n');
  assert.throws(() => loadCatalog(dir), /follows a draft/);
});

test('a large patch can be split, and a source without pages needs none', t => {
  const dir = dataWith(t, { 'pack.yaml': '{id: test-patch, name: Test Patch, label: Test Patch, scope: Test}\n', 'edges.yaml': '- {id: patched-edge, name: Patched Edge, category: Combat, effect: New text., prerequisites: None}\n' });
  fs.mkdirSync(path.join(dir, '99-test', 'changes'));
  for (const [name, id] of [['one', 'swimmer'], ['two', 'acrobat']]) fs.writeFileSync(path.join(dir, '99-test', 'changes', `${name}.yaml`), `changes:\n  - {type: edge, id: ${id}, set: {effect: Changed.}}\n`);
  const patched = catalogAt(loadCatalog(dir), 'patched');
  assert.deepEqual(['swimmer', 'acrobat'].map(id => byId(patched.edges, id).effect), ['Changed.', 'Changed.']);
});

test('mistakes in a patch are rejected', t => {
  const broken = (from, to) => {
    const text = PATCH['changes.yaml'].replace(from, to);
    assert.notEqual(text, PATCH['changes.yaml']);
    const dir = dataWith(t, { ...PATCH, 'changes.yaml': text });
    try { loadCatalog(dir); } catch (error) { return error.message; }
    return assert.fail('an invalid patch was accepted');
  };
  assert.match(broken('id: swimmer', 'id: swimer'), /unknown edge "swimer"/);
  assert.match(broken('capabilityBonuses', 'capabilityBonus'), /swimmer: unknown field "capabilityBonus"/);
  assert.match(broken('remove: [{feature: strike-again}]', 'remove: [{feature: strike-twice}]'), /has no link .*strike-twice.* to remove/);
  assert.match(broken(', grants: {remove: [{feature: strike-again}]}', ', set: {effect: x}'), /unknown feature "strike-again"/, 'a link to a removed element stays checked');
  assert.match(broken(', requires: [{skill: Combat, rank: Novice}]', ''), /changed together/);
  assert.match(broken('type: class, id: martial-artist,', 'type: feature, id: martial-artist-martial-artist,'), /change the Class/);
  assert.match(broken('section: equipment', 'section: hats'), /unknown item section "hats"/);
});

test('the version of a loaded Trainer', () => {
  const base = { versions: [{ id: 'base' }, { id: 'next' }, { id: 'last' }] };
  assert.equal(startingVersion(base, { rulesVersion: 'next' }, 'last'), 'next');
  assert.equal(startingVersion(base, { name: 'Old save' }, 'last'), 'base', 'a save made before versions existed');
  assert.equal(startingVersion(base, {}, 'next'), 'next');
  assert.equal(startingVersion(base, {}, 'gone'), 'last');
  assert.equal(startingVersion(base, { rulesVersion: 'future' }, ''), 'future', 'an unknown version is kept');
});

// The functions of the page that depend on the version, on real data.
function sheet(catalog, state) {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8'), stored = {};
  const slice = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const source = [slice('// Loads the rules version of the Trainer.', 'function classOf('), slice('function pickById(', '// scope: Class entry the pick'), slice('// A pick that this rules version', '// Saves made before picks existed')].join('\n');
  const context = { state, rulesCatalog: catalog, structuredClone, $: () => null, pickSources: () => [], listFeature: id => [...context.window.PTU_CATALOG.features, ...context.window.PTU_CATALOG.grantedFeatures].find(item => item.id === id), window: { PTU_CATALOG: catalog, PTUVersionEngine: globalThis.PTUVersionEngine }, stored };
  return vm.runInNewContext(`${source}\n({ useRules, isOutOfRules, prunePicks, catalogFor, rulesVersionName })`, context);
}

test('changing version renames what was renamed, and deletes nothing', t => {
  const catalog = loadCatalog(dataWith(t));
  const state = {
    rulesVersion: 'patched', classes: [{ name: 'Martial Artist' }], edges: [{ name: 'Swimmer' }, { name: 'Patched Edge' }, { name: 'My house Edge' }],
    features: [{ name: 'Second Strike', featureId: 'martial-artist-second-strike', classId: 'martial-artist', className: 'Martial Artist' }, { name: 'Strike Again!', featureId: 'strike-again' }]
  };
  const page = sheet(catalog, state);
  page.useRules();
  assert.equal(state.edges[0].name, 'Strong Swimmer');
  assert.equal(state.classes[0].name, 'Fighter');
  assert.equal(state.features[0].className, 'Fighter');
  assert.deepEqual([...state.edges.map(entry => page.isOutOfRules('edges', entry))], [false, false, false]);
  assert.equal(page.isOutOfRules('features', state.features[1]), true, 'removed by the patch');
  state.rulesVersion = 'base';
  page.useRules();
  assert.equal(state.edges[0].name, 'Swimmer');
  assert.equal(state.classes[0].name, 'Martial Artist');
  assert.deepEqual([...state.edges.map(entry => page.isOutOfRules('edges', entry))], [false, true, false], 'a name that no version has is the player\'s own');
  assert.equal(page.isOutOfRules('features', state.features[1]), false);
  assert.deepEqual([state.edges.length, state.features.length], [3, 2]);
  assert.equal(findElement(catalog, ['edges'], { name: 'patched edge' }).id, 'patched-edge');
});

test('a pick of another version stays while its source is held', t => {
  const catalog = loadCatalog(dataWith(t, { ...PATCH, 'changes.yaml': 'changes:\n  - {type: feature, id: dilettante-hobbyist, sourcePage: "1", unset: [picks]}\n' }));
  const source = byId(catalog.features, 'dilettante-hobbyist'), pick = { name: 'Acrobat', grantedBy: source.id, pick: source.picks[0].id };
  const state = { rulesVersion: 'patched', classes: [], edges: [{ ...pick }], features: [{ name: source.name, featureId: source.id }] };
  const page = sheet(catalog, state);
  page.useRules(); page.prunePicks();
  assert.equal(state.edges.length, 1);
  state.features = []; page.prunePicks();
  assert.equal(state.edges.length, 0, 'it goes with its source');
});
