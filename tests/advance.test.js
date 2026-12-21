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
    MAX_TRAINER_LEVEL: 50, ...Object.fromEntries(['refreshPrerequisiteViews', 'render', 'save', 'openAdvance'].map(name => [name, () => drawn.push(name)]))
  };
  const constants = ['CLASS_SLOTS', 'EXCLUSIVE_EDGES', 'ADVANCE_ICONS'].map(declaration).join('\n');
  const run = vm.runInNewContext(`${constants}\n${withCalls(names, Object.keys(context))};({${names.join()}})`, context);
  return { ...run, state, drawn, alerts, fields };
}

test('one button: START CREATION at Level 1, LEVEL UP from 10 Experience, then the choices left (Core pp. 12-19, 461)', () => {
  const button = (level, count, experience = 0) => {
    const trainer = page(['renderAdvance'], { level, experience }, { count });
    trainer.renderAdvance();
    return trainer.fields.advanceAction.innerHTML;
  };
  const text = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  assert.match(button(1, 24), /data-open-advance>/);
  assert.equal(text(button(1, 24)), 'START CREATION 24 LEFT');
  assert.equal(text(button(1, 1)), 'START CREATION 1 LEFT');
  assert.match(button(1, 3, 12), /START CREATION/, 'the creation comes first');
  assert.equal(button(1, 0), '', 'every choice is made');
  assert.match(button(1, 0, 10), /data-level-up>/);
  assert.equal(text(button(1, 0, 10)), 'LEVEL UP TO LEVEL 2 −10 XP');
  assert.match(text(button(20, 5, 14)), /LEVEL UP TO LEVEL 21/, 'before the choices left');
  assert.match(button(20, 5, 9), /class="advance-button is-quiet" data-open-advance>/);
  assert.equal(text(button(20, 5, 9)), '5 CHOICES LEFT');
  assert.equal(button(50, 0, 30), '', 'Trainers have a Maximum Level of 50');
  assert.equal(button(20, 0, 9), '');
});

test('LEVEL UP spends 10 Experience, a Milestone none, and a correction only sets the Level (Core pp. 19, 461)', () => {
  const after = (trainer, change, left = 3) => {
    const run = page(['levelUp', 'correctLevel'], { ...trainer }, { count: left });
    change(run);
    return [run.state.level, run.state.experience, run.drawn.join()];
  };
  assert.deepEqual(after({ level: 4, experience: 23 }, ({ levelUp }) => levelUp()), [5, 13, 'render,save,openAdvance'], 'one Level at a time');
  assert.deepEqual(after({ level: 4, experience: 23 }, ({ levelUp }) => levelUp(), 0), [5, 13, 'render,save'], 'nothing to choose');
  assert.deepEqual(after({ level: 4, experience: 9 }, ({ levelUp }) => levelUp()), [4, 9, ''], 'not before 10');
  assert.deepEqual(after({ level: 4, experience: 9 }, ({ levelUp }) => levelUp({ byMilestone: true })), [5, 9, 'render,save,openAdvance']);
  assert.deepEqual(after({ level: 50, experience: 40 }, ({ levelUp }) => levelUp({ byMilestone: true })), [50, 40, '']);
  assert.deepEqual(after({ level: 12, experience: 3 }, ({ correctLevel }) => correctLevel('7')), [7, 3, 'render,save']);
  assert.deepEqual(after({ level: 12, experience: 3 }, ({ correctLevel }) => correctLevel('80')), [50, 3, 'render,save']);
  assert.deepEqual(after({ level: 12, experience: 3 }, ({ correctLevel }) => correctLevel('')), [12, 3, 'render,save']);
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
