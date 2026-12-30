'use strict';

// The copy of the Trainer that the CREATION and LEVEL UP window works on: the sheet only changes with DONE (decided by the user).
const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const { declaration, withCalls } = require('./helpers/app-functions.js');

const plain = value => JSON.parse(JSON.stringify(value));
const NAMES = ['startDraft', 'restartDraft', 'discardDraft', 'applyDraft', 'isDrafting', 'isDraftChanged', 'save', 'refreshPrerequisiteViews', 'refreshStatViews'];
// A Trainer at Level 4, its sheet saved. drawn: what was drawn, page or window. saved(): the Trainer in the browser.
function sheet() {
  const drawn = [], storage = {}, fields = { experience: { value: '12' }, money: { value: '500' } };
  const state = {
    level: 4, experience: 12, money: 500, guidedLevel: 0, name: 'Alex', classes: [{ name: 'Ace Trainer' }], edges: [{ name: 'Iron Mind' }],
    features: [], skills: { Charm: 'Novice' }, stats: { HP: 12 }, statLog: [], statMilestones: {}
  };
  const views = ['render', 'renderAdvanceDialog', 'renderBuild', 'renderTrainerMoves', 'renderTrainerAbilities', 'renderStats', 'renderDerived', 'renderAdvance', 'renderProfile', 'trainerChanged'];
  const context = {
    state, structuredClone, $: id => fields[id], TRAINER_TEXT_FIELDS: [], TRAINER_KEY: 'trainer', saveFailureReported: false, alert: () => {},
    localStorage: { setItem: (key, text) => { storage[key] = text; } }, selectedClassIndex: 0,
    ...Object.fromEntries(views.map(name => [name, () => drawn.push(name)]))
  };
  const api = vm.runInNewContext(`${declaration('trainerDraft')}\n${withCalls(NAMES, Object.keys(context))};({${NAMES}})`, context);
  return { ...api, state, drawn, context, saved: () => storage.trainer && JSON.parse(storage.trainer) };
}
const levelUp = page => page.startDraft(() => { page.state.experience -= 10; page.state.level++; page.state.guidedLevel = page.state.level; });
const choose = page => {
  page.state.edges.push({ name: 'Traveler', takenAt: 5 });
  page.state.classes[0].choice = 'Changed in place';
  page.context.selectedClassIndex = 1;
  page.refreshPrerequisiteViews(); page.save();
};

test('while the window works on its copy, only the window is drawn and nothing is saved', () => {
  const page = sheet();
  levelUp(page);
  assert.equal(page.isDraftChanged(), false, 'the Level itself is no choice: closing loses nothing');
  choose(page);
  page.refreshStatViews();
  assert.deepEqual([page.state.level, page.state.experience, page.isDraftChanged()], [5, 2, true]);
  assert.deepEqual(page.drawn, ['renderAdvanceDialog', 'renderAdvanceDialog']);
  assert.equal(page.saved(), undefined);
});

test('closed before DONE, the Trainer is exactly as it was, Level and Experience included', () => {
  const page = sheet(), before = plain(page.state);
  levelUp(page); choose(page);
  page.discardDraft();
  assert.deepEqual(plain(page.state), before);
  assert.deepEqual([page.isDrafting(), page.isDraftChanged(), page.context.selectedClassIndex], [false, false, 0]);
  page.discardDraft();
  assert.deepEqual(plain(page.state), before, 'nothing more to give back');
  page.refreshPrerequisiteViews(); page.save();
  assert.ok(page.drawn.includes('renderBuild') && page.saved(), 'the tabs are drawn and saved as usual again');
});

test('RESET starts the copy again at the same Level, as often as asked', () => {
  const page = sheet();
  levelUp(page);
  const start = plain(page.state);
  for (let count = 0; count < 2; count++) {
    choose(page);
    page.restartDraft();
    assert.deepEqual(plain(page.state), start);
    assert.equal(page.isDraftChanged(), false);
  }
});

test('DONE puts everything on the sheet at once, drawn before it is saved: the save reads the fields of the page', () => {
  const page = sheet();
  levelUp(page); choose(page);
  const fields = page.context.$('experience');
  page.context.render = () => { page.drawn.push('render'); fields.value = String(page.state.experience); };
  page.applyDraft();
  const { level, experience, edges } = page.saved();
  assert.deepEqual([level, experience, edges.map(({ name }) => name)], [5, 2, ['Iron Mind', 'Traveler']]);
  assert.deepEqual([page.isDrafting(), page.drawn.includes('render')], [false, true]);
});
