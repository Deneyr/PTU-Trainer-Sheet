'use strict';

// The CREATION window: when its button shows, and how it takes a Class, an Edge or a Feature. Its look is checked by layout.test.js.
const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const { declaration, withCalls } = require('./helpers/app-functions.js');

const plain = value => JSON.parse(JSON.stringify(value));
const catalog = {
  edges: [{ id: 'basic-skills', name: 'Basic Skills', repeatable: true }, { id: 'elemental-connection', name: 'Elemental Connection' }, { id: 'mystic-senses', name: 'Mystic Senses' }],
  classes: [{ id: 'ace-trainer', name: 'Ace Trainer' }],
  features: [{ id: 'press', name: 'Press', category: 'Orders' }]
};
// Runs functions of the window on a Trainer. What draws the page only records that it was called.
function page(names, state, left = { count: 0 }) {
  const drawn = [], alerts = [], fields = {};
  const context = {
    state, catalogFor: list => catalog[list], trainerChoicesLeft: () => left, alert: text => alerts.push(text),
    $: id => fields[id] ??= { innerHTML: '' }, advanceDialog: { open: false }, selectedClassIndex: 0, sameName: (a, b) => a === b,
    refreshPrerequisiteViews: () => drawn.push('refreshPrerequisiteViews'), save: () => drawn.push('save')
  };
  const constants = ['CLASS_SLOTS', 'EXCLUSIVE_EDGES'].map(declaration).join('\n');
  const run = vm.runInNewContext(`${constants}\n${withCalls(names, Object.keys(context))};({${names.join()}})`, context);
  return { ...run, state, drawn, alerts, fields };
}

test('START CREATION shows at Level 1 while a choice of the creation is left (Core pp. 12-15)', () => {
  let worked = 0;
  const button = (level, count) => {
    const trainer = page(['renderAdvance'], { level }, { get count() { worked++; return count; } });
    trainer.renderAdvance();
    return trainer.fields.advanceAction.innerHTML;
  };
  assert.match(button(1, 24), /START CREATION<small>24 CHOICES LEFT<\/small>/);
  assert.match(button(1, 1), /1 CHOICE LEFT/);
  assert.equal(button(1, 0), '', 'every choice is made');
  const before = worked;
  assert.equal(button(2, 5), '', 'after Level 1, LEVEL UP will take its place');
  assert.equal(worked, before, 'what is left is not worked out at each render when the button cannot show');
});

test('the window takes a Class, an Edge or a Feature as the tabs do', () => {
  const trainer = page(['takeFromAdvance'], { level: 1, classes: [], edges: [], features: [] });
  const { state, takeFromAdvance } = trainer;
  takeFromAdvance('edges', 'basic-skills'); takeFromAdvance('edges', 'basic-skills'); takeFromAdvance('edges', 'elemental-connection');
  takeFromAdvance('edges', 'mystic-senses');
  assert.deepEqual(plain(state.edges), [{ name: 'Basic Skills' }, { name: 'Basic Skills' }, { name: 'Elemental Connection' }]);
  assert.deepEqual(trainer.alerts, ['Mystic Senses is mutually exclusive with Elemental Connection.'], 'Core p. 56');
  takeFromAdvance('features', 'press');
  assert.deepEqual(plain(state.features), [{ name: 'Press', featureId: 'press', level: 1 }]);
  for (let count = 0; count < 5; count++) takeFromAdvance('classes', 'ace-trainer');
  assert.equal(state.classes.length, 4, 'four Class slots');
  takeFromAdvance('edges', 'no-such-edge');
  assert.equal(state.edges.length, 3);
  assert.deepEqual(trainer.drawn.slice(0, 2), ['refreshPrerequisiteViews', 'save'], 'each choice is drawn and saved at once');
});
