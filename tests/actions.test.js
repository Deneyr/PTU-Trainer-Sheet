'use strict';

// What the buttons and the fields do: the table of actions, and the functions it calls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const app = require('./helpers/app-source.js');
const { appScripts } = require('../scripts/site-files.js');
const { declaration, withCalls } = require('./helpers/app-functions.js');

const html = fs.readFileSync('index.html', 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

// The table of actions, with the listeners it gives to the page.
function actionTable() {
  const listeners = {}, document = { addEventListener: (kind, listener) => { listeners[kind] = listener; } };
  const source = app.slice(app.indexOf('const ACTIONS='), app.indexOf('// Enter confirms the field'));
  const { onAction } = vm.runInNewContext(`${source};({onAction})`, { document });
  return { onAction, listeners };
}

test('a control runs the action named by its data attribute', () => {
  const { onAction, listeners } = actionTable(), calls = [];
  onAction('click', { statStep: (value, button) => calls.push([value, button.dataset.delta]), addNote: () => calls.push('note') });
  onAction('change', { statStep: value => calls.push(`changed ${value}`) });
  const button = { dataset: { delta: '-1', statStep: 'HP' } };
  listeners.click({ target: { closest: () => button } });
  listeners.change({ target: button });
  listeners.input({ target: button });
  listeners.click({ target: { closest: () => ({ dataset: { addNote: '' } }) } });
  listeners.click({ target: { closest: () => null } });
  listeners.click({ target: { closest: () => ({ dataset: { other: '1' } }) } });
  assert.deepEqual(calls, [['HP', '-1'], 'changed HP', 'note']);
  assert.throws(() => onAction('click', { addNote() {} }), /Two actions are named addNote/);
});

// Runs the registrations of each file in the order of the page, with only the functions loaded by then.
function registeredActions() {
  const { onAction } = actionTable(), names = { click: [], change: [], input: [] }, loaded = new Set();
  const kinds = [...declaration('ELEMENT_KINDS').matchAll(/(\w+):\{title:/g)].map(([, kind]) => kind);
  const known = {
    Object, ELEMENT_KINDS: Object.fromEntries(kinds.map(kind => [kind, {}])),
    onAction: (kind, handlers) => { onAction(kind, handlers); names[kind].push(...Object.keys(handlers)); }
  };
  const scope = new Proxy(known, {
    has: (target, name) => typeof name === 'string',
    get: (target, name) => {
      if (typeof name !== 'string') return undefined;
      assert.ok(name in target || loaded.has(name), `${name} is loaded before it is registered`);
      return target[name] ?? (() => {});
    }
  });
  for (const file of appScripts) {
    const source = fs.readFileSync(file, 'utf8');
    for (const [, name] of source.matchAll(/^(?:async )?function ([\w$]+)/gm)) loaded.add(name);
    const registrations = source.match(/^(?:for\(.*\))?onAction\('[\s\S]*?\}\);$/gm);
    if (registrations) new Function('page', `with(page){${registrations.join('\n')}}`)(scope);
  }
  return { names, kinds };
}

test('every action of the page belongs to a control, and no control has two', () => {
  const { names, kinds } = registeredActions();
  assert.ok(names.click.length > 30 && kinds.length > 3, 'the actions are found');
  const attribute = name => `data-${name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`;
  const isOn = (name, text) => new RegExp(`${attribute(name)}(?=[=\\s>'])`).test(text);
  for (const name of Object.values(names).flat()) {
    // elementLink() writes the attribute from the kind of the element.
    assert.ok(kinds.some(kind => name === `${kind}Rules`) || isOn(name, html + app), `${attribute(name)} is drawn`);
  }
  for (const [tag] of (html + app).matchAll(/<button [^>]*>/g)) {
    assert.ok(names.click.filter(name => isOn(name, tag)).length < 2, `two actions on ${tag}`);
  }
});

// Runs functions of the application on a Trainer. What draws the page only records that it was called.
function page(names, { state, given = {}, values = {} }) {
  const drawn = [], fields = {}, alerts = [];
  const record = name => () => { drawn.push(name); };
  const stubs = Object.fromEntries(['render', 'renderDerived', 'renderStats', 'renderAdvance', 'renderExperience', 'renderEntries', 'refreshPrerequisiteViews', 'prunePicks', 'fitHpInput', 'save'].map(name => [name, record(name)]));
  const field = id => fields[id] ??= { value: values[id] ?? '', style: {}, focused: false, focus() { this.focused = true; } };
  const context = { state, $: field, alert: text => alerts.push(text), selectedClassIndex: 0, ...stubs, ...given };
  const constants = ['clamp', 'CLASS_SLOTS', 'EXCLUSIVE_EDGES', 'RANKS', 'trainerDraft'].map(declaration);
  const source = [...constants, withCalls(names, Object.keys(context))].join('\n');
  const run = vm.runInNewContext(`${source};({${names.join()}})`, context);
  return { ...run, state, drawn, fields, alerts };
}

test('the Experience Bank passes 10 without changing the Level: LEVEL UP spends it (Core p. 461)', () => {
  const after = (level, experience, change) => {
    const trainer = page(['stepExperience', 'setExperience'], { state: { level, experience } });
    change(trainer);
    return [trainer.state.level, trainer.state.experience, trainer.drawn.includes('renderAdvance'), trainer.drawn.at(-1)];
  };
  assert.deepEqual(after(3, 9, ({ stepExperience }) => stepExperience(1)), [3, 10, true, 'save'], 'the button is drawn again');
  assert.deepEqual(after(3, 12, ({ stepExperience }) => stepExperience(1)), [3, 13, true, 'save']);
  assert.deepEqual(after(4, 0, ({ stepExperience }) => stepExperience(-1)), [4, 0, true, 'save'], 'no Experience under 0');
  assert.deepEqual(after(2, 0, ({ setExperience }) => setExperience('25.7')), [2, 25, true, 'save'], 'typed, as a whole number');
  assert.deepEqual(after(2, 5, ({ setExperience }) => setExperience('')), [2, 0, true, 'save']);
});

test('a loaded Trainer keeps its Experience Bank, and a Level from 1 to 50 (Core pp. 19, 461)', () => {
  const loaded = trainer => {
    const { state, normalizeTrainerProgression } = page(['normalizeTrainerProgression'], { state: { classes: [], edges: [], features: [], statLog: [], ...trainer }, given: { normalizeHistory() {} } });
    normalizeTrainerProgression();
    return [state.level, state.experience];
  };
  assert.deepEqual(loaded({ level: 3, experience: 25 }), [3, 25], 'LEVEL UP spends it, not the loading');
  assert.deepEqual(loaded({ level: 0, experience: -4 }), [1, 0]);
  assert.deepEqual(loaded({ level: 70, experience: '7.5' }), [50, 7]);
  assert.deepEqual(loaded({}), [1, 0]);
});

test('Action Points and Injuries stay in their limits', () => {
  const { state, stepActionPoints, stepInjuries } = page(['stepActionPoints', 'stepInjuries'], { state: { ap: 4, injuries: 8 }, given: { apMax: () => 5 } });
  stepActionPoints(1); stepActionPoints(1); stepInjuries(1); stepInjuries(1);
  assert.deepEqual(state, { ap: 5, injuries: 9 });
  for (let count = 0; count < 12; count++) { stepActionPoints(-1); stepInjuries(-1); }
  assert.deepEqual(state, { ap: 0, injuries: 0 });
});

test('a Stat can be raised as far as the rules allow, and lowered to its base', () => {
  const trainer = page(['stepStat'], {
    state: { stats: { HP: 10, Attack: 7 }, statLog: [], level: 4, guidedLevel: 0 },
    given: { allocatedStatValue: name => trainer.state.stats[name], allocatedStatExtra: name => trainer.state.stats[name] - (name === 'HP' ? 10 : 5), statAllocation: () => ({ canRaise: name => name !== 'Attack' }) }
  });
  trainer.stepStat('HP', -1); trainer.stepStat('Attack', 1);
  assert.deepEqual(trainer.state.stats, { HP: 10, Attack: 7 }, 'refused');
  assert.deepEqual(trainer.drawn, []);
  trainer.stepStat('HP', 1); trainer.stepStat('Attack', -1);
  assert.deepEqual(trainer.state.stats, { HP: 11, Attack: 6 });
  assert.deepEqual(plain(trainer.state.statLog), [], 'a free point has no Level');
  // While its Level is guided, a point is dated; taken back, it forgets its date.
  trainer.state.guidedLevel = 4;
  trainer.stepStat('HP', 1);
  assert.deepEqual(plain(trainer.state.statLog), [{ stat: 'HP', level: 4 }]);
  trainer.stepStat('HP', -1);
  assert.deepEqual(plain(trainer.state.statLog), []);
});

test('the Hit Points typed stay under the maximum, and the bar follows them', () => {
  const type = value => {
    const trainer = page(['typeHitPoints'], { state: { hp: 12 }, values: { hpValue: value }, given: { maxHP: () => 40, effectiveMaxHP: () => 36 } });
    trainer.typeHitPoints();
    return [trainer.state.hp, trainer.fields.hpCurrentSegment?.style.width, trainer.fields.hpRecoverableSegment?.style.width];
  };
  assert.deepEqual(type('20'), [20, '50%', '40%']);
  assert.deepEqual(type('99'), [36, '90%', '0%'], 'Injuries lower the maximum');
  assert.deepEqual(type('-'), [12, undefined, undefined], 'not a number yet');
});

test('a Skill Rank, a Class, an Edge and a Feature are added from the page', () => {
  const catalog = {
    edges: [{ id: 'basic-skills', name: 'Basic Skills', repeatable: true }, { id: 'iron-mind', name: 'Iron Mind' }, { id: 'elemental-connection', name: 'Elemental Connection', repeatable: true }, { id: 'mystic-senses', name: 'Mystic Senses' }],
    features: [{ id: 'press', name: 'Press', category: 'Orders' }, { id: 'ace', name: 'Ace', category: 'Class Feature' }]
  };
  const trainer = page(['setSkillRank', 'addClass', 'addEdge', 'addFeature'], {
    state: { level: 3, skills: { Athletics: 'Untrained' }, classes: [], edges: [], features: [] }, given: { catalogFor: list => catalog[list], showAdded() {} }
  });
  const { state, fields, alerts } = trainer;
  trainer.setSkillRank('Athletics', 3);
  assert.equal(state.skills.Athletics, 'Adept');
  const add = (id, name, action) => { trainer.fields[id] ??= { focus() {} }; fields[id].value = name; action(); };
  trainer.addEdge();
  assert.ok(fields.edgeToAdd.focused, 'a name is needed');
  for (const name of ['basic skills', 'Basic Skills', 'Iron Mind', ' iron mind ', 'Elemental Connection', 'Mystic Senses']) add('edgeToAdd', name, trainer.addEdge);
  assert.deepEqual(plain(state.edges.map(edge => edge.name)), ['Basic Skills', 'Basic Skills', 'Iron Mind', 'Elemental Connection'], 'only a repeatable Edge can be taken again');
  assert.deepEqual(alerts, ['Mystic Senses is mutually exclusive with Elemental Connection.'], 'Core p. 56');
  trainer.addFeature();
  for (const name of ['Press', 'Press', 'Ace']) add('featureToAdd', name, trainer.addFeature);
  assert.deepEqual(plain(state.features), [{ name: 'Press', featureId: 'press' }], 'a Class Feature is taken from its tree');
  for (let count = 0; count < 5; count++) trainer.addClass();
  assert.equal(state.classes.length, 4);
  assert.match(alerts[1], /four Class slots/);
});

test('a Class Feature is taken from its tree, also when its prerequisites need a review', () => {
  const take = (status, requiredLevel = 1, owned = -1) => {
    const trainer = page(['addClassFeature'], { state: { level: 3, guidedLevel: 3, features: [] }, given: {
      classOf: () => ({ id: 'ace', name: 'Ace' }), listFeature: id => ({ id, name: 'Perseverance' }), acquiredIndex: () => owned, requiredLevel: () => requiredLevel,
      prereqStatus: () => status, specializationNames: () => ['Fire'], window: { PTUSpecializationEngine: { isRepeatable: () => true } }
    } });
    trainer.addClassFeature('perseverance', {});
    return plain(trainer.state.features);
  };
  const taken = [{ name: 'Perseverance', featureId: 'perseverance', classId: 'ace', className: 'Ace', specialization: 'Fire', takenAt: 3 }];
  assert.deepEqual(take({ ok: true }), taken);
  assert.deepEqual(take({ ok: false, unknown: true }), taken, 'to review');
  assert.deepEqual(take({ ok: false }), [], 'unmet');
  assert.deepEqual(take({ ok: true }, 5), [], 'Level too low');
  assert.deepEqual(take({ ok: true }, 1, 0), [], 'already taken');
});

test('an entry keeps the name it was taken with, and removing it drops what it gave', () => {
  const trainer = page(['changeEntry', 'removeEntry'], { state: { edges: [{ name: 'Adept Skills' }, { name: '' }], features: [{ name: 'Press' }] } });
  trainer.changeEntry('edges', { value: 'Iron Mind', dataset: { index: '0', key: 'name' } });
  trainer.changeEntry('edges', { value: 'Stealth', dataset: { index: '0', key: 'skillName' } });
  trainer.changeEntry('edges', { value: 'Iron Mind', dataset: { index: '1', key: 'name' } });
  assert.deepEqual(trainer.state.edges, [{ name: 'Adept Skills', skillName: 'Stealth' }, { name: 'Iron Mind' }]);
  trainer.drawn.length = 0;
  trainer.removeEntry('features', 0);
  assert.deepEqual(trainer.state.features, []);
  assert.deepEqual(trainer.drawn, ['prunePicks', 'refreshPrerequisiteViews', 'save']);
});

test('a socket is only removed when it is empty and not the last one', () => {
  const given = { getEquipmentCards: () => [{}, {}] }, state = { equipmentCards: [{ categoryId: 'head' }], equipmentSlots: { body: 'Old armour' } };
  const { socketRemovalRefusal } = page(['socketRemovalRefusal'], { state, given });
  assert.match(socketRemovalRefusal('body', { label: 'Body' }), /legacy equipment/);
  assert.match(socketRemovalRefusal('head', { label: 'Head' }), /Move or delete all 1 card in Head category/);
  assert.equal(socketRemovalRefusal('feet', { label: 'Feet' }), '');
  const last = page(['socketRemovalRefusal'], { state, given: { getEquipmentCards: () => [{}] } });
  assert.match(last.socketRemovalRefusal('feet', { label: 'Feet' }), /At least one/);
});

test('a socket of the book is only hidden, and one of the player is deleted', () => {
  const layout = { hiddenSlots: [], labels: { head: 'Hat', feet: 'Boots' }, positions: { head: {} }, cardPositions: { head: {}, mine: {} }, customCards: [{ id: 'mine' }, { id: 'other' }] };
  const state = { equipmentCards: [], equipmentSlots: { head: '' }, equipmentLoadout: { head: null, mine: null, feet: null }, equipmentLayout: layout };
  const given = { EQUIPMENT_SLOTS: [{ id: 'head' }], getEquipmentCards: () => [{}, {}], renderEquipment() {} };
  const { removeEquipmentSocket } = page(['removeEquipmentSocket'], { state, given });
  removeEquipmentSocket('head'); removeEquipmentSocket('mine');
  assert.deepEqual(plain(layout), { hiddenSlots: ['head'], labels: { feet: 'Boots' }, positions: {}, cardPositions: {}, customCards: [{ id: 'other' }] });
  assert.deepEqual(Object.keys(state.equipmentLoadout), ['feet']);
});
