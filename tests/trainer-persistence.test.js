'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

require('../version-engine.js');
const app = require('./helpers/app-source.js');
const { withCalls } = require('./helpers/app-functions.js');

const engines = {};
vm.runInNewContext(fs.readFileSync('equipment-engine.js', 'utf8'), { window: engines });

function sheet({ stored = null, full = false } = {}) {
  const inputs = { name: { value: '' }, experience: { value: '0' }, money: { value: '5000' } };
  const alerts = [], storage = { value: stored, full };
  const state = { name: 'Old', avatarData: 'old', classes: [{ name: 'Druid' }], leftover: true };
  const context = {
    state, structuredClone, TRAINER_KEY: 'key', TRAINER_TEXT_FIELDS: ['name'],
    DEFAULT_STATE: { avatarData: '', classes: [], skills: { Combat: 'Untrained', Command: 'Untrained' } },
    $: id => inputs[id], alert: message => alerts.push(message), render() {}, renderProfile() {}, trainerChanged() {},
    DEFAULT_RULES_KEY: 'rules', rulesCatalog: { versions: [{ id: 'base' }] }, window: { PTUVersionEngine: globalThis.PTUVersionEngine, PTUEquipmentEngine: engines.PTUEquipmentEngine }, useRules() {},
    normalizeSpecializations() {}, normalizeTrainerProgression() {}, normalizeGrantedPicks() {}, normalizeEquipmentState: () => 0, normalizePokemonRoster() {}, normalizeNotes() {},
    localStorage: {
      getItem: key => key === 'key' ? storage.value : null,
      setItem: (key, value) => { if (storage.full) throw new Error('QuotaExceededError'); storage.value = value; }
    }
  };
  const source = withCalls(['trainerDraft', 'saveFailureReported', 'CLASS_PICTURE', 'save', 'load', 'applyTrainerData'], Object.keys(context));
  const api = vm.runInNewContext(`${source}\n({ save, load, applyTrainerData })`, context);
  return { ...api, state, inputs, alerts, storage };
}

test('applying a Trainer keeps nothing from the previous one', () => {
  const { applyTrainerData, state, inputs } = sheet();
  applyTrainerData({ name: 'Lisa' });
  assert.deepEqual(JSON.parse(JSON.stringify(state)), { avatarData: '', classes: [], skills: { Combat: 'Untrained', Command: 'Untrained' }, name: 'Lisa', statMilestones: {}, rulesVersion: 'base' });
  assert.equal(inputs.name.value, 'Lisa');
  state.classes.push({ name: 'Rider' });
  applyTrainerData({});
  assert.equal(state.classes.length, 0, 'defaults are copied, never shared');
});

test('a file that leaves out some Skills gets them all', () => {
  const { applyTrainerData, state } = sheet();
  applyTrainerData({ skills: { Combat: 'Adept' } });
  assert.deepEqual({ ...state.skills }, { Combat: 'Adept', Command: 'Untrained' });
});

test('a Druid Oath saved before Class choices were shared is kept', () => {
  const { applyTrainerData, state } = sheet();
  applyTrainerData({ classes: [{ name: 'Druid', statOath: 'Wood Oath' }] });
  assert.deepEqual(JSON.parse(JSON.stringify(state.classes)), [{ name: 'Druid', choice: 'Wood Oath' }]);
});

test('only a picture that a save can hold is kept on a Class', () => {
  const { applyTrainerData, state } = sheet(), kept = 'data:image/webp;base64,AAAA';
  const images = [kept, 'https://a.b/c.png', "data:image/png;base64,AA')", `data:image/png;base64,${'A'.repeat(600000)}`];
  applyTrainerData({ classes: images.map(image => ({ name: 'Rider', image })) });
  assert.deepEqual(Array.from(state.classes, ({ image }) => image), [kept, undefined, undefined, undefined]);
});

test('load restores the save and survives unreadable data', () => {
  const saved = sheet({ stored: '{"name":"Lisa"}' });
  saved.load();
  assert.equal(saved.state.name, 'Lisa');
  const broken = sheet({ stored: '{oops' });
  broken.load();
  assert.equal(broken.state.classes.length, 0);
});

test('a failed save is reported once, and again only after a success', () => {
  const page = sheet({ full: true });
  page.save(); page.save();
  assert.equal(page.alerts.length, 1);
  page.storage.full = false; page.save();
  page.storage.full = true; page.save();
  assert.equal(page.alerts.length, 2);
});

test('portraits are compressed before being stored, and escaped when shown', () => {
  assert.match(app, /'portraitInput'\)\.addEventListener\('change',async \(\{target\}\)=>\{\s*const dataUrl=await compressImage\(/);
  assert.match(app, /<img src="\$\{esc\(state\.avatarData\)\}"/);
});
