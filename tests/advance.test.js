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

/* The button of a Trainer. untouched: nothing of the build is chosen yet. guided: the Level opened from the button. problems: what
 * the sheet reports. Returns its text and action, and whether the problems were worked out. */
function offer({ level = 20, count = 0, experience = 0, untouched = false, guided = 0, problems = [] }) {
  let judged = false;
  const button = { innerHTML: '' }, context = {
    state: { level, experience, guidedLevel: guided }, trainerChoicesLeft: () => ({ count }), $: () => button,
    advanceDialog: { open: false }, MAX_TRAINER_LEVEL: 50, isUntouchedBuild: () => untouched,
    trainerProblems: () => { judged = true; return problems; }
  };
  const source = `${declaration('ADVANCE_ICONS')}\n${withCalls(['renderAdvance'], Object.keys(context))};renderAdvance`;
  vm.runInNewContext(source, context)();
  const html = button.innerHTML;
  return { text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), action: html.match(/data-([a-z-]+)>/)?.[1] || '', judged };
}

test('START CREATION for an untouched Trainer, then CONTINUE for the Level the player opened from it (Core pp. 12-19)', () => {
  assert.deepEqual(offer({ level: 1, count: 24, untouched: true }), { text: 'START CREATION 24 LEFT', action: 'open-advance', judged: false });
  assert.equal(offer({ level: 1, count: 24, untouched: true, experience: 12 }).text, 'START CREATION 24 LEFT', 'the creation comes first');
  assert.equal(offer({ level: 1, count: 20, guided: 1 }).text, 'CONTINUE CREATION 20 LEFT');
  assert.deepEqual(offer({ level: 21, count: 3, guided: 21, experience: 15 }), { text: 'CONTINUE LEVEL 21 3 LEFT', action: 'open-advance', judged: false });
  assert.equal(offer({ level: 1, count: 20 }).text, '', 'a Trainer built freely has no button while choices are left');
  assert.equal(offer({ level: 22, count: 3, guided: 21, experience: 15 }).text, '', 'another Level than the one opened');
});

test('a Trainer is untouched until a Class, an Edge, a Feature, a Skill or a Stat point is chosen', () => {
  const untouched = (trainer, extras = {}) => vm.runInNewContext(`${withCalls(['isUntouchedBuild'], ['state', 'SKILLS', 'statExtras'])};isUntouchedBuild()`, {
    state: { classes: [], edges: [], features: [], skills: { Athletics: 'Untrained', Charm: 'Untrained' }, ...trainer },
    SKILLS: [['Athletics', 'Body'], ['Charm', 'Spirit']], statExtras: () => ({ HP: 0, Attack: 0, ...extras })
  });
  assert.equal(untouched({}), true);
  assert.equal(untouched({ classes: [{ name: '' }] }), true, 'an empty Class slot chooses nothing');
  assert.equal(untouched({ edges: [{ name: 'Basic Skills' }] }), false);
  assert.equal(untouched({ features: [{ name: 'Press' }] }), false);
  assert.equal(untouched({ skills: { Athletics: 'Adept', Charm: 'Untrained' } }), false);
  assert.equal(untouched({}, { Attack: 1 }), false);
});

test('LEVEL UP needs 10 Experience and a valid sheet; what the sheet reports holds it back (Core p. 461)', () => {
  assert.deepEqual(offer({ experience: 10 }), { text: 'LEVEL UP TO LEVEL 21 −10 XP', action: 'level-up', judged: true });
  assert.deepEqual(offer({ experience: 10, guided: 20 }).action, 'level-up', 'a guided Level done');
  assert.deepEqual(offer({ experience: 10, problems: ['HP: allocation is outside the current per-stat limit.'] }), { text: '', action: '', judged: true });
  assert.deepEqual(offer({ experience: 14, count: 2 }), { text: '', action: '', judged: false }, 'choices left: the problems are not worked out');
  assert.deepEqual(offer({ experience: 9 }), { text: '', action: '', judged: false });
  assert.equal(offer({ level: 50, experience: 30 }).text, '', 'Trainers have a Maximum Level of 50');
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
  assert.deepEqual(plain(state.features), [{ name: 'Press', featureId: 'press' }], 'taken freely: no Level');
  state.guidedLevel = 1;
  takeFromAdvance('edges', 'basic-skills');
  assert.deepEqual(plain(state.edges.at(-1)), { name: 'Basic Skills', takenAt: 1 }, 'its Level guided: dated');
  for (let count = 0; count < 5; count++) takeFromAdvance('classes', 'ace-trainer');
  assert.equal(state.classes.length, 4, 'four Class slots');
  takeFromAdvance('edges', 'no-such-edge');
  assert.equal(state.edges.length, 4);
  assert.deepEqual(trainer.drawn.slice(0, 2), ['refreshPrerequisiteViews', 'save'], 'each choice is drawn and saved at once');
});

test('a step is done once nothing is left and nothing is wrong in it, such as a second Adept Skill (Core p. 13)', () => {
  const names = ['advanceStepsMarkup', 'advanceFooter', 'advanceBlockers', 'stepState', 'esc'];
  let guided = false;
  const context = { state: { level: 3 }, hasGuidedChoices: () => guided };
  const run = vm.runInNewContext(`${declaration('advance')}\n${withCalls(names, Object.keys(context))};({${names},advance})`, context);
  const step = (title, left, problems) => ({ title, left: () => left, unit: () => `${left} left`, problems });
  const steps = [step('Background', 0, 'skills'), step('Edges', 0, 'edges'), step('Features', 2, 'features'), step('Milestones', 0)];
  const problems = { skills: ['Choose exactly 1 Skill at Adept Rank (currently 2).'], edges: [], features: ['over'] };
  const states = steps.map(one => run.stepState(one, {}, problems));
  assert.deepEqual(plain(states.map(({ reasons }) => reasons)[0]), problems.skills, 'in full sentences');
  const html = run.advanceStepsMarkup(steps, states);
  const status = [...html.matchAll(/<li class="([^"]*)">.*?<small>([^<]*)<\/small>/g)].map(([, look, text]) => [look, text]);
  assert.deepEqual(status, [
    ['is-current has-problem', '⚠ 1 problem'], ['is-done', '✓ Done'], ['', '2 left'], ['is-done', '✓ Done']
  ], 'what is left comes first; a step without a group of problems is done once nothing is left');
  // DONE, on the last step, waits for every step (decided by the user).
  const done = () => run.advanceFooter(steps, states).match(/<button[^>]*data-close-advance[^>]*>/)[0];
  run.advance.step = 3;
  assert.match(done(), /disabled aria-describedby="advanceBlockers"/);
  // What it waits for is above it, by step, each one a button that opens the step (asked by the user).
  const blockers = () => [...run.advanceFooter(steps, states).matchAll(/data-advance-step="(\d)" data-focus-key="blocker[^>]*>([^<]*)<\/button><div>(.*?)<\/div>/g)]
    .map(([, index, title, reasons]) => [index, title, reasons]);
  assert.deepEqual(blockers(), [
    ['0', '1. BACKGROUND', '<p>Choose exactly 1 Skill at Adept Rank (currently 2).</p>'], ['2', '3. FEATURES', '<p>over</p>']
  ]);
  run.advance.step = 1;
  assert.deepEqual(blockers(), [], 'only beside DONE, on the last step');
  run.advance.step = 3;
  states.forEach(state => Object.assign(state, { done: true }));
  assert.doesNotMatch(done(), /disabled/);
  assert.deepEqual(blockers(), []);
  // RESET, at every step, while a choice of this Level can be given back (decided by the user).
  const reset = () => run.advanceFooter(steps, states).match(/<button[^>]*data-reset-advance[^>]*>/)[0];
  assert.match(reset(), /disabled title="Give back every choice made for Level 3"/);
  guided = true;
  assert.doesNotMatch(reset(), /disabled/);
});

test('the Classes are a limit of the window, never a goal: a Trainer may start with none, or with four (Core pp. 13-14)', () => {
  const { advanceCounts, advanceAdvice } = page(['advanceCounts', 'advanceAdvice', 'esc'], {});
  const counts = advanceCounts([['CLASSES 4 · MAX 4'], ['FEATURES 4 / 4', true], ['TRAINING 0 / 1', false]]);
  assert.deepEqual(counts.match(/<span[^>]*>[^<]*/g), ['<span>CLASSES 4 · MAX 4', '<span class="is-done">FEATURES 4 / 4', '<span>TRAINING 0 / 1']);
  assert.match(declaration('featuresStep'), /\[`CLASSES [^`]*`\],/, 'the count of the Classes has no goal');
  assert.match(advanceAdvice({ page: 14, text: 'Consider starting with just one or two Classes' }), /<p class="advance-note">.*\(Core p\. 14\)/);
  assert.equal(advanceAdvice(undefined), '');
});