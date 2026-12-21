'use strict';

// Captures: the Capture Rate, what changes the rolls, and the window that adds the Pokémon.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { catalog } = require('./helpers/prerequisites.js');

globalThis.window = globalThis;
for (const engine of ['pokemon', 'version', 'item', 'capture']) require(`../${engine}-engine.js`);
const engine = globalThis.PTUCaptureEngine, homebrew = globalThis.PTUVersionEngine.catalogAt(catalog, 'homebrew');
const app = require('./helpers/app-source.js'), html = fs.readFileSync('index.html', 'utf8');
const between = (start, end) => { const from = app.indexOf(start), to = app.indexOf(end, from); assert.ok(from >= 0 && to > from, start); return app.slice(from, to); };
const { declaration: line } = require('./helpers/app-functions.js');
const item = (id, rules = catalog) => rules.items.find(entry => entry.id === id);
const feature = (id, rules = catalog) => [...rules.features, ...rules.grantedFeatures].find(entry => entry.id === id);
const wild = { level: 20, types: ['Normal'], gender: 'Male', family: ['Rattata', 'Raticate'], stones: [], weightClass: 1, movement: 5, owned: false };

test('the Capture Rate follows the examples of the book', () => {
  assert.equal(engine.captureRate({ level: 10, hitPoints: '75', evolutions: 1, conditions: ['Confused'] }).rate, 70);
  assert.equal(engine.captureRate({ level: 30, hitPoints: '50', evolutions: 2, shiny: true, injuries: 1 }).rate, 45);
  assert.equal(engine.captureRate({ level: 80, hitPoints: 'one', evolutions: 0, conditions: ['Burned', 'Poisoned'], injuries: 1 }).rate, -15);
  assert.equal(engine.captureRate({ level: 50, evolutions: 0, legendary: true, conditions: ['Stuck', 'Slowed'], adjustment: 20 }).rate, 100 - 100 - 30 - 10 - 30 + 15 + 20);
});

test('the Capture Roll counts the Level and the modifiers, and a natural 100 always captures', () => {
  assert.deepEqual(engine.captureRoll({ roll: 60, level: 5, modifier: -15, rate: 40 }), { total: 40, natural: false, captured: true });
  assert.equal(engine.captureRoll({ roll: 61, level: 5, modifier: -15, rate: 40 }).captured, false);
  assert.equal(engine.captureRoll({ roll: 100, level: 1, modifier: 0, rate: -90 }).captured, true);
  for (const rate of [-200, -15, 0, 40, 99, 300]) {
    const wins = Array.from({ length: 100 }, (_, index) => engine.captureRoll({ roll: index + 1, level: 5, modifier: -15, rate })).filter(({ captured }) => captured).length;
    assert.equal(engine.chance({ level: 5, modifier: -15, rate }), wins, `rate ${rate}`);
  }
});

test('a Ball is an AC6 attack, missed on a 1 and always hitting on a 20', () => {
  assert.deepEqual(engine.throwBall(14, 2), { total: 16, critical: false, evasion: 10 });
  assert.equal(engine.throwBall(1, 30).evasion, null);
  assert.equal(engine.throwBall(5, 0).evasion, null);
  assert.deepEqual(engine.throwBall(20, -9), { total: 11, critical: true, evasion: Infinity });
  assert.equal(engine.modifiers({ ball: item('basic-ball'), critical: true, target: wild }).total, -10);
});

test('each Ball gives its modifier when its condition is met', () => {
  const total = (id, target = {}, more = {}) => engine.modifiers({ ball: item(id), target: { ...wild, ...target }, ...more }).total, active = { level: 41, gender: 'Female', family: ['Rattata', 'Raticate'] };
  assert.deepEqual(['basic-ball', 'great-ball', 'ultra-ball', 'master-ball', 'friend-ball', 'park-ball'].map(id => total(id)), [0, -10, -15, -100, -5, -15]);
  assert.deepEqual([total('level-ball', {}, { active }), total('level-ball', {}, { active: { ...active, level: 40 } }), total('level-ball')], [-20, 0, 0]);
  assert.deepEqual([total('love-ball', {}, { active }), total('love-ball', { gender: 'Female' }, { active }), total('love-ball', { gender: 'Genderless' }, { active }), total('love-ball', { family: ['Ditto'] }, { active })], [-30, 0, 0, 0]);
  assert.deepEqual([total('moon-ball', { stones: ['Evolutionary Stones'] }), total('moon-ball', { stones: ['Evolutionary Keepsakes'] })], [-20, 0]);
  assert.deepEqual([1, 2, 6].map(weightClass => total('heavy-ball', { weightClass })), [0, -5, -25]);
  assert.deepEqual([7, 8].map(movement => total('fast-ball', { movement })), [0, -20]);
  assert.deepEqual([total('repeat-ball', { owned: true }), total('repeat-ball')], [-20, 0]);
  assert.deepEqual([9, 10].map(level => total('nest-ball', { level })), [-20, 0]);
  assert.deepEqual([total('net-ball', { types: ['Bug', 'Flying'] }), total('net-ball')], [-20, 0]);
  assert.deepEqual([0, 1, 4, 5, 9].map(rounds => total('timer-ball', {}, { rounds })), [5, 0, -15, -20, -20]);
  assert.deepEqual([0, 1, 2, 3, 9].map(rounds => total('quick-ball', {}, { rounds })), [-20, -15, -10, 0, 0]);
  assert.deepEqual([total('dusk-ball'), total('dusk-ball', {}, { asked: ['dusk-ball'] })], [0, -20]);
});

test('what can’t be known is said, not guessed', () => {
  const state = (id, target = {}, active) => engine.modifiers({ ball: item(id), target: { ...wild, ...target }, active }).ball, active = { level: 41, gender: '', family: ['Rattata'] };
  assert.deepEqual([state('level-ball'), state('heavy-ball', { weightClass: '1–2' }), state('fast-ball', { movement: null }), state('love-ball', {}, active), state('love-ball', { gender: '' }, { ...active, gender: 'Male' })], [null, null, null, null, null]);
  assert.deepEqual([state('great-ball'), state('nest-ball'), state('nest-ball', { level: 3 }), state('dusk-ball')], [undefined, false, true, false]);
});

test('every Ball whose text changes its Modifier says so in its data', () => {
  for (const ball of homebrew.items.filter(({ modifier }) => modifier !== undefined)) assert.equal(Boolean(ball.capture), /Modifier|\+1 Loyalty|Max HP/i.test(ball.effect), ball.name);
  const steps = new Set(catalog.species.flatMap(({ evolution }) => evolution.map(step => step.item)).filter(Boolean));
  assert.ok(catalog.items.some(({ id, group }) => group === 'Evolutionary Stones' && steps.has(id)));
});

test('Features and items change the rolls', () => {
  const ranks = { Acrobatics: 2, Athletics: 3, Stealth: 5, Survival: 1, Guile: 2, Perception: 2 }, given = (id, more = {}, rules = homebrew) => engine.modifiers({ others: [{ element: item(id, rules) || feature(id, rules), variant: more.variant }], rankOf: skill => ranks[skill], target: wild, ...more });
  assert.deepEqual([given('hand-net').total, given('hand-net', { asked: ['hand-net'] }).total], [0, -20]);
  assert.equal(given('captured-momentum-capture-specialist', { asked: ['captured-momentum-capture-specialist'] }).total, -5);
  assert.equal(given('snare-capture-specialist', { asked: ['snare-capture-specialist'] }).total, -10);
  assert.equal(given('tools-of-the-trade-capture-specialist').accuracy, 2);
  assert.deepEqual([given('type-study-manual', { variant: 'Normal' }).total, given('type-study-manual', { variant: 'Fire' }).total, given('type-study-manual').total], [-5, 0, 0]);
  const combo = given('catch-combo-capture-specialist', { asked: ['catch-combo-capture-specialist'] }), devil = given('devil-case', { asked: ['devil-case'] });
  assert.deepEqual([combo.fainted, combo.hitPoints, devil.fainted, devil.hitPoints, devil.injuries], [true, 'one', true, '', 2]);
  const cannon = given('poke-ball-cannon', { asked: ['poke-ball-cannon'] });
  assert.deepEqual([cannon.accuracy, cannon.range], [1, 15]);
});

test('Gotta Catch ‘Em All switches the digits, or spends Stacks in the homebrew', () => {
  assert.deepEqual([91, 19, 1, 10, 55, 100].map(engine.swapDigits), [19, 91, 10, 1, 55, 100]);
  const id = 'gotta-catch-em-all-capture-specialist', given = (rules, stacks) => engine.modifiers({ others: [{ element: feature(id, rules) }], stacks, target: wild });
  assert.deepEqual([given(catalog, 3).swapDigits, given(catalog, 3).total], [true, 0]);
  assert.deepEqual([given(homebrew, 2).swapDigits, given(homebrew, 2).total, given(homebrew, 9).total], [false, -2, -3]);
});

test('the Legendary Pokémon are those of their chapter of the Pokédex', () => {
  const marked = catalog.species.filter(({ legendary }) => legendary).map(({ name }) => name);
  assert.equal(marked.length, 65);
  assert.ok(['Articuno', 'Mew', 'Genesect', 'Hoopa Unbound'].every(name => marked.includes(name)));
  assert.ok(!marked.includes('Dragonite'));
  assert.ok(['tapu-koko', 'calyrex'].every(id => homebrew.species.find(entry => entry.id === id).legendary));
});

// The window, around a Trainer. inventory: {name: quantity}.
function captureSheet({ rules = homebrew, owned = [], inventory = {}, ranks = {}, level = 10, pokemon = [] } = {}) {
  const state = { level, pokemon, pokemonParty: pokemon.map(({ id }) => id), pokemonStorage: [], equipmentInventory: Object.entries(inventory).map(([name, quantity]) => ({ name, quantity })), equipmentCards: [] }, bookItem = name => globalThis.PTUItemEngine.findItem(rules.items, name), listElement = (kind, { id }) => rules[{ item: 'items', capability: 'capabilities', ability: 'abilities' }[kind]].find(entry => entry.id === id);
  const context = {
    state, window: { PTU_CATALOG: rules, PTUCaptureEngine: engine, PTUItemEngine: globalThis.PTUItemEngine }, pokemonEngine: globalThis.PTUPokemonEngine, catalogFor: type => rules[type] || [], listElement, bookItem, gearItem: card => item(card.itemId, rules),
    findSpecies: name => rules.species.find(entry => entry.name === name), pokemonById: id => state.pokemon.find(entry => entry.id === id), pokemonView: entry => ({ pokemon: entry, species: rules.species.find(({ id }) => id === entry.speciesId), level: entry.level }),
    ownedWith: field => owned.map(id => feature(id, rules)).filter(element => element[field]), ownedCount: wanted => state.equipmentInventory.reduce((sum, entry) => sum + (bookItem(entry.name)?.item === wanted ? entry.quantity : 0), 0),
    rank: skill => ranks[skill] || 2, effectRanks: () => ranks, RANKS: ['Pathetic', 'Untrained', 'Novice', 'Adept', 'Expert', 'Master'], trainerCapabilities: () => ({ throwing: 6 }),
    pokemonRoster: () => ({ pokemon: state.pokemon, party: state.pokemonParty, storage: state.pokemonStorage }), setPokemonRoster: ({ pokemon: list, party, storage }) => Object.assign(state, { pokemon: list, pokemonParty: party, pokemonStorage: storage }),
    learnLatestMoves: entry => { entry.learned = true; }, renderInventory() {}, renderPokemonParty() {}, refreshPrerequisiteViews() {}, save() {}, $: () => ({})
  };
  vm.runInNewContext([line('evolutionEntries'), line('stepName'), line('speciesStage'), line('nextEvolutions'), line('ownsSpecies'), between('const captureDialog=', 'captureDialog.addEventListener(')].join('\n') + ';renderCaptureDialog=()=>{};Object.assign(globalThis,{capture,NEW_CAPTURE,captureTarget,captureFacts,captureElements,newCapture,nextThrow,catchPokemon});', context);
  return context;
}

test('the window works out the facts about the wild Pokémon', () => {
  const page = captureSheet({ pokemon: [{ id: 'a', speciesId: 'raichu', gender: 'Male', level: 40 }] }), facts = values => page.captureFacts({ ...page.NEW_CAPTURE, ...values });
  const pikachu = facts({ species: 'Pikachu', level: '10', hitPoints: '75', conditions: ['Confused'], gender: 'Female', ball: 'love-ball', active: 'a' });
  assert.deepEqual([pikachu.rate.rate, pikachu.throwing.total, pikachu.target.evolutions, pikachu.range], [70, -30, 1, 6]);
  assert.deepEqual([facts({ species: 'Pikachu', level: '10', ball: 'level-ball', active: 'a' }).throwing.total, facts({ species: 'Pikachu', ball: 'moon-ball' }).throwing.total, facts({ species: 'Caterpie' }).target.evolutions], [-20, -20, 2]);
  assert.equal(facts({ species: 'Magnemite', gender: 'Male' }).target.gender, 'Genderless');
  const fainted = facts({ species: 'Pikachu', hitPoints: 'fainted', roll: '1' });
  assert.deepEqual([fainted.blocked, fainted.result], [true, null]);
  assert.equal(facts({ species: 'Not a species' }).rate, null);
});

test('only what the Trainer has, with the Skill Rank it asks for, can help', () => {
  const inventory = { 'Type Study Manual (Electric)': 1, 'Type Study Manual (Fire)': 2, 'Fishing 101': 1, 'Hand Net': 1, 'Lock Case': 0, 'Great Ball': 4 };
  const names = ranks => [...captureSheet({ inventory, ranks, owned: ['tools-of-the-trade-capture-specialist'] }).captureElements()].map(({ element, variant }) => [element.id, variant].filter(Boolean).join(':'));
  assert.deepEqual(names({}), ['tools-of-the-trade-capture-specialist', 'hand-net']);
  assert.deepEqual(names({ 'Pokémon Education': 3, Survival: 3 }), ['tools-of-the-trade-capture-specialist', 'type-study-manual:Electric', 'type-study-manual:Fire', 'fishing-101', 'hand-net']);
});

test('a throw takes the Ball out of the bag and leaves the Injuries of a Devil Case', () => {
  const page = captureSheet({ inventory: { 'Great Ball': 2, 'Devil Case': 1 } }), { capture, state } = page;
  page.newCapture();
  assert.equal(capture.values.ball, 'great-ball', 'a Ball of the bag comes first');
  Object.assign(capture.values, { species: 'Pikachu', asked: ['devil-case'], roll: '99' }); page.nextThrow();
  assert.deepEqual([state.equipmentInventory[0].quantity, capture.values.injuries, capture.values.roll], [1, '2', '']);
  Object.assign(capture, { missed: true }); capture.values.spend = false; page.nextThrow();
  assert.deepEqual([state.equipmentInventory[0].quantity, capture.values.injuries, capture.values.spend], [1, '2', true], 'a Ball that misses does nothing');
});

test('the Pokémon captured joins the party, or the storage when it is full', () => {
  const page = captureSheet({ inventory: { 'Friend Ball': 1 }, pokemon: Array.from({ length: 5 }, (_, index) => ({ id: `pokemon-${index + 1}`, speciesId: 'rattata', level: 3 })) }), { state, capture } = page;
  const caught = () => { page.newCapture(); Object.assign(capture.values, { species: 'Pikachu', level: '22', shiny: true }); const [basic, , advanced] = globalThis.PTUPokemonEngine.abilityOptions(page.findSpecies('Pikachu').abilities); page.catchPokemon(capture.values, { nickname: 'Sparky', nature: 'brave', gender: 'Female', loyalty: '3', injuries: '1', damage: '7', moves: true, abilities: [`${basic.id}|${basic.choice}`, `${advanced.id}|${advanced.choice}`, ''] }); return state.pokemon.at(-1); };
  const pokemon = caught();
  assert.deepEqual([pokemon.speciesId, pokemon.nickname, pokemon.shiny, pokemon.experience, pokemon.nature, pokemon.gender, pokemon.loyalty, pokemon.injuries, pokemon.damage, pokemon.abilities.length, pokemon.learned], ['pikachu', 'Sparky', true, homebrew.experienceChart[22], 'brave', 'Female', 3, 1, 7, 2, true]);
  assert.deepEqual([state.pokemonParty.length, state.equipmentInventory[0].quantity, capture.values], [6, 0, null]);
  caught();
  assert.deepEqual([state.pokemonParty.length, state.pokemonStorage.length], [6, 1]);
});

test('a new species gives 1 Experience to its Trainer, caught, hatched or evolved', () => {
  const state = { level: 4, experience: 9, pokemon: [{ speciesId: 'raichu' }] }, context = { state, pokemonView: ({ speciesId }) => ({ species: catalog.species.find(({ id }) => id === speciesId) }), renderExperience() {}, renderAdvance() {}, save() {} };
  vm.runInNewContext([line('experienceBank'), line('setExperience'), line('ownsSpecies'), line('newSpeciesField'), line('gainTrainerExperience')].join('\n') + ';Object.assign(globalThis,{newSpeciesField,gainTrainerExperience});', context);
  context.gainTrainerExperience(1);
  assert.deepEqual([state.level, state.experience], [4, 10], 'into the Experience Bank: LEVEL UP spends it (Core p. 461)');
  const checked = id => /checked/.test(context.newSpeciesField(catalog.species.find(entry => entry.id === id)));
  assert.deepEqual([checked('raichu'), checked('pikachu')], [false, true]);
  assert.match(between('function caughtMarkup(', 'function renderCaptureDialog('), /newSpeciesField\(species\)/);
  assert.match(line('hatchMarkup') + between('function hatchMarkup(', 'function renderNurseryDialog('), /newSpeciesField\(species\)/);
  assert.match(between('function evolutionMarkup(', 'function evolvePokemon('), /newSpeciesField\(next\)/);
});

test('the captures have their window in the party tab', () => {
  assert.match(html, /data-open-capture>CAPTURE</);
  assert.match(app, /'openCapture' in dataset\)openCaptureDialog\(\)/);
  for (const id of ['capturing-pokemon', 'pokemon-disposition', 'fishing', 'pokemon-as-mounts']) assert.ok(catalog.rules.some(rule => rule.id === id), id);
});
