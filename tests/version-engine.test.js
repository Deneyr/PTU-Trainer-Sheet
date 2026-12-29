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
  // Right after the first version, so that no later one changes what the patch does.
  const trunk = path.join(dir, 'trunk.yaml'), first = fs.readFileSync(trunk, 'utf8').split(/^(?=- id:)/m).filter(entry => !/^- id: (?!base$)/m.test(entry)).join('');
  fs.writeFileSync(trunk, `${first}\n- {id: patched, name: Patched rules, packs: [99-test]${draft ? ', draft: true' : ''}}\n`);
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
  assert.deepEqual(versions.map(version => version.id), [baseVersions[0].id, 'patched']);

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

// Two custom versions of the same base, and a later version of the trunk.
const CUSTOM = {
  one: { 'pack.yaml': '{id: one, name: One, label: One, scope: Custom}\n', 'edges.yaml': '- {id: one-edge, name: First Edge, category: Combat, effect: New text., prerequisites: None}\n', 'changes.yaml': 'changes:\n  - {type: edge, id: swimmer, set: {name: Diver}}\n' },
  two: { 'pack.yaml': '{id: two, name: Two, label: Two, scope: Custom}\n', 'edges.yaml': '- {id: two-edge, name: Second Edge, category: Combat, effect: New text., prerequisites: None}\n', 'changes.yaml': 'changes:\n  - {type: edge, id: weapon-of-choice, remove: true}\n' }
};
function dataWithCustom(t, { files = CUSTOM, from = 'base', last = '- {id: next, name: Next, packs: []}\n' } = {}) {
  const dir = dataWith(t);
  for (const [name, own] of Object.entries(files)) {
    fs.mkdirSync(path.join(dir, name));
    for (const [file, text] of Object.entries(own)) fs.writeFileSync(path.join(dir, name, file), text);
  }
  fs.appendFileSync(path.join(dir, 'trunk.yaml'), `- {id: one, name: One, author: Ann, from: ${from}, packs: [one]}\n- {id: two, name: Two, author: Bob, from: base, packs: [two]}\n${last}`);
  return dir;
}

test('custom versions build on the same one without seeing each other', t => {
  const published = loadCatalog(dataWithCustom(t)), edges = id => catalogAt(published, id).edges, has = (id, edge) => Boolean(byId(edges(id), edge));
  assert.deepEqual(published.versions.map(({ id, from }) => [id, from]), [['base', undefined], ['patched', undefined], ['one', 'base'], ['two', 'base'], ['next', undefined]]);
  assert.deepEqual(['one', 'two', 'next'].map(id => [has(id, 'one-edge'), has(id, 'two-edge'), has(id, 'patched-edge')]), [[true, false, false], [false, true, false], [false, false, true]], 'the trunk goes on without them');
  assert.deepEqual([byId(edges('one'), 'swimmer').name, has('two', 'weapon-of-choice'), byId(edges('next'), 'swimmer').name], ['Diver', false, 'Strong Swimmer']);
  assert.equal(byId(published.versions, 'one').author, 'Ann');
  assert.equal(startingVersion(published, {}, ''), 'next', 'a new Trainer never starts on a custom version by itself');
  assert.equal(startingVersion(published, {}, 'one'), 'one', 'unless the player chose it');
  assert.equal(findElement(published, ['edges'], { id: 'swimmer' }).name, 'Strong Swimmer', 'the trunk comes first');
  assert.equal(findElement(published, ['edges'], { id: 'one-edge' }).name, 'First Edge');
});

test('a custom version can leave Stats out of the Base Relations of every Pokémon, and only for itself', t => {
  const rules = text => ({ ...CUSTOM, one: { ...CUSTOM.one, 'pokemon-rules.yaml': text } });
  const published = loadCatalog(dataWithCustom(t, { files: rules('outOfBaseRelations: [HP]\n') }));
  assert.deepEqual(['base', 'one', 'two', 'next'].map(id => catalogAt(published, id).pokemonRules.outOfBaseRelations), [[], ['HP'], [], []]);
  for (const [text, problem] of [['outOfBaseRelations: [Health]\n', /must list different Stats among HP/], ['outOfBaseRelations: [HP, HP]\n', /must list different Stats/], ['freeStats: [HP]\n', /unknown field "freeStats"/]]) {
    assert.throws(() => loadCatalog(dataWithCustom(t, { files: rules(text) })), problem);
  }
});

test('a Trainer that goes from a custom version to another keeps everything', t => {
  const state = { rulesVersion: 'one', classes: [], edges: [{ name: 'First Edge' }, { name: 'Swimmer' }, { name: 'Weapon of Choice' }], features: [] }, page = sheet(loadCatalog(dataWithCustom(t)), state), flags = () => [...state.edges.map(entry => page.isOutOfRules('edges', entry))];
  page.useRules();
  assert.deepEqual([state.edges[1].name, flags()], ['Diver', [false, false, false]]);
  state.rulesVersion = 'two'; page.useRules();
  assert.deepEqual([...state.edges.map(({ name }) => name), ...flags()], ['First Edge', 'Swimmer', 'Weapon of Choice', true, false, true]);
  state.rulesVersion = 'one'; page.useRules();
  assert.deepEqual(flags(), [false, false, false]);
});

test('mistakes between versions are rejected', t => {
  const error = options => { try { loadCatalog(dataWithCustom(t, options)); } catch (problem) { return problem.message; } return assert.fail('accepted'); };
  assert.match(error({ from: 'two' }), /trunk\.yaml › one: "from" must name a version above it that has no "from" itself, not "two"/);
  assert.match(error({ last: '- {id: three, name: Three, from: base, packs: []}\n' }), /trunk\.yaml › three: a custom version needs an "author"/);
  const same = { ...CUSTOM, two: { ...CUSTOM.two, 'edges.yaml': CUSTOM.two['edges.yaml'].replace('two-edge', 'one-edge') } };
  assert.match(error({ files: same }), /"one" and "two" both add "one-edge" to edges/);
  assert.match(error({ last: '- {id: one, name: Again, packs: []}\n' }), /duplicate id "one"/);
});

test('a custom draft hides nothing else', t => {
  const dir = dataWithCustom(t), trunk = path.join(dir, 'trunk.yaml');
  fs.writeFileSync(trunk, fs.readFileSync(trunk, 'utf8').replace('packs: [one]}', 'packs: [one], draft: true}'));
  assert.deepEqual(loadCatalog(dir).versions.map(({ id }) => id), ['base', 'patched', 'two', 'next']);
});

// The functions of the page that depend on the version, on real data.
function sheet(catalog, state) {
  const stored = {}, tested = ['useRules', 'isOutOfRules', 'prunePicks', 'catalogFor', 'rulesVersionName'];
  const context = { state, rulesCatalog: catalog, structuredClone, $: () => null, pickSources: () => [], listFeature: id => [...context.window.PTU_CATALOG.features, ...context.window.PTU_CATALOG.grantedFeatures].find(item => item.id === id), window: { PTU_CATALOG: catalog, PTUVersionEngine: globalThis.PTUVersionEngine }, stored };
  return vm.runInNewContext(`${require('./helpers/app-functions.js').withCalls(tested, Object.keys(context))}\n({ ${tested} })`, context);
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
