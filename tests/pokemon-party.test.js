'use strict';

// The Pokémons & Party tab. Its rules are tested in pokemon-engine.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { catalog } = require('./helpers/prerequisites.js');

globalThis.window = globalThis;
for (const engine of ['pokemon', 'version', 'item', 'prerequisite']) require(`../${engine}-engine.js`);
const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const TYPES = [...new Set(catalog.moves.map(move => move.type))];
const between = (start, end) => { const from = app.indexOf(start), to = app.indexOf(end, from); assert.ok(from >= 0 && to > from, start); return app.slice(from, to); };
const line = name => app.split('\n').find(text => text.startsWith(`function ${name}(`));

// The part of app.js that turns a record into what is shown, without a page.
function sheet(records, rulesVersion = 'base', trainer = {}) {
  const rules = globalThis.PTUVersionEngine.catalogAt(catalog, rulesVersion);
  const source = [line('catalogFor'), line('sameName'), line('listElement'), line('elementLink'), line('specialCapabilityLink'), between('function prerequisiteConditions(', '\nfunction '), line('evolutionEntries'), line('speciesStage'), line('nextEvolutions'), between('function radarMarkup(', 'function renderRadar('), between('const pokemonEngine=', 'function pokemonStorageBoxCount('), between('function emptySlotAction(', 'function addPartyPokemonFromStorage('), between('function partySlotMarkup(', 'function selectPokemonStorageBox('), between('const LEARN_TITLES=', 'function openLearnDialog('), between('function sameLearned(', 'function toggleLearned('), between('function growthMarkup(', 'growthDialog.addEventListener('),
    'function updatePokemon(id,changes){Object.assign(state.pokemon.find(pokemon=>pokemon.id===id),changes);normalizePokemonRoster();}',
    'normalizePokemonRoster();({state,pokemonView,pokemonLearning,pokemonProblems:view=>pokemonProblems(view,pokemonLearning(view)),partySlotMarkup,dossierMarkup:view=>dossierMarkup(view,pokemonLearning(view)),pokemonMovesMarkup,pokemonAbilitiesMarkup,pokemonSkillsMarkup,pokeEdgesMarkup,edgeListMarkup,pokeEdgeOptions,pokeEdgeStatus,pokeEdgeProblems,clickPokeEdge,changePokeEdge,learnListMarkup,nextEvolutions,growthMarkup,evolutionMarkup,evolvePokemon})'].join('\n');
  return vm.runInNewContext(source, {
    window: { PTU_CATALOG: rules, PTUPokemonEngine: globalThis.PTUPokemonEngine, PTUVersionEngine: globalThis.PTUVersionEngine, PTUItemEngine: globalThis.PTUItemEngine, PTUPrerequisiteEngine: globalThis.PTUPrerequisiteEngine }, selectedPokemon: () => records[0], trainerHasCapability: name => name in trainer ? trainer[name] : false, rulesCatalog: catalog,
    STAT_NAMES: [...globalThis.PTUPokemonEngine.STATS], STAT_LABELS: { HP: 'HP', Attack: 'ATT', Defense: 'DEF', 'Special Attack': 'SP. ATK', 'Special Defense': 'SP. DEF', Speed: 'SPD' },
    esc: text => String(text ?? '').replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`), rulesVersionName: id => id,
    state: { rulesVersion, pokemon: records, pokemonParty: records.map(record => record.id), pokemonStorage: [] }
  });
}
const cyndaquil = { id: 'a', speciesId: 'cyndaquil', speciesName: 'Cyndaquil', nickname: 'Ignis', gender: 'Male', nature: 'brave', experience: 193, statPoints: { Attack: 5, HP: 2 }, vitamins: { protein: 1 }, heldItem: 'Charcoal' };

test('the Pokémons & Party tab follows Equipment & Moves and has its own panel', () => {
  const [equipment, party, classes] = ['#equipmentMoves', '#partyManagement', '#trainerClasses'].map(target => html.indexOf(`href="${target}"`));
  assert.ok(equipment >= 0 && equipment < party && party < classes);
  assert.match(html, /<section class="pokemon-party-view" id="partyManagement" data-tab-panel="partyManagement"/);
  assert.match(html, /id="hudPartyRoster" data-tab-panel="trainerHud"/);
  assert.match(app, /if\(tab==='partyManagement'\)renderPokemonParty\(\)/);
  assert.ok(html.indexOf('party-deck') < html.indexOf('pokemon-storage'), 'the storage is beside the party');
});

test('the demo Pokémon are gone, and the Pokémon are saved with the Trainer', () => {
  assert.doesNotMatch(html, /pokemonPartyData/);
  assert.match(app, /pokemon:\[\],pokemonParty:\[\],pokemonStorage:\[\]/);
  assert.match(between('function applyTrainerData(', 'function preferredRules('), /normalizePokemonRoster\(\);[\s\S]*render\(\);/);
  assert.match(line('render'), /renderPokemonParty\(\);/);
  assert.match(between('function movePokemon(', 'function updatePokemon('), /save\(\)/);
  assert.match(between('function updatePokemon(', 'function selectPokemon('), /save\(\)/);
});

test('a record gives the level, the Stats and the Hit Points', () => {
  const { state, pokemonView, pokemonProblems } = sheet([cyndaquil]), view = pokemonView(state.pokemon[0]);
  // Base Stats 4, 5, 4, 6, 5, 7. Brave: +2 Attack and -2 Speed. Protein: +1 Attack.
  assert.equal(view.level, 14);
  assert.deepEqual({ ...view.totals }, { HP: 6, Attack: 13, Defense: 4, 'Special Attack': 6, 'Special Defense': 5, Speed: 5 });
  assert.equal(view.maxHp, 14 + 6 * 3 + 10);
  assert.deepEqual([view.used, view.points], [7, 24]);
  const problems = [...pokemonProblems(view)];
  assert.ok(problems.includes('17 Stat point(s) to spend.'));
  assert.ok(problems.includes('Base Relations: Special Attack must stay higher than HP (Core p. 198).'));
  assert.ok(!problems.some(text => /Nature|Vitamins|rules of this Trainer/.test(text)));
});

test('a species of another rules version is kept, shown and flagged', () => {
  const added = globalThis.PTUVersionEngine.catalogAt(catalog, 'homebrew').species.find(entry => !catalog.species.some(({ id }) => id === entry.id));
  const { state, pokemonView, pokemonProblems } = sheet([{ id: 'a', speciesId: added.id, speciesName: added.name }]), view = pokemonView(state.pokemon[0]);
  assert.equal(view.outOfRules, true);
  assert.equal(view.stats.HP.base, added.baseStats.HP);
  assert.match(pokemonProblems(view)[0], /isn't in the rules of this Trainer/);
  const unknown = sheet([{ id: 'b', speciesId: 'from-a-later-site', speciesName: 'Newmon' }]), page = unknown.dossierMarkup(unknown.pokemonView(unknown.state.pokemon[0]));
  assert.match(page, /Newmon/);
  assert.match(page, /isn&#39;t in any rules version of this site/);
});

test('every species can be shown in the dossier, in both rules versions', () => {
  for (const { id } of catalog.versions) {
    const records = globalThis.PTUVersionEngine.catalogAt(catalog, id).species.map((entry, index) => ({ id: `p${index}`, speciesId: entry.id, speciesName: entry.name, experience: 20555 }));
    const page = sheet(records, id);
    for (const pokemon of page.state.pokemon) {
      const view = page.pokemonView(pokemon), learning = page.pokemonLearning(view);
      const markup = [page.dossierMarkup(view), page.pokemonMovesMarkup(view, learning), page.pokemonAbilitiesMarkup(view, learning), page.pokemonSkillsMarkup(view, learning), page.learnListMarkup('move', view, learning), page.learnListMarkup('ability', view, learning), page.pokeEdgesMarkup(view, learning), page.edgeListMarkup(view, learning), page.growthMarkup(view, learning, 1), ...page.nextEvolutions(view.species).map(evolution => page.evolutionMarkup(view, learning, evolution)), page.partySlotMarkup(pokemon, 0)].join('');
      assert.doesNotMatch(markup, /undefined|NaN|\[object|null/, `${id}: ${pokemon.speciesName}`);
    }
  }
});

test('what the player types is escaped', () => {
  const { state, pokemonView, dossierMarkup, partySlotMarkup } = sheet([{ ...cyndaquil, nickname: '<img src=x>', heldItem: '"><u>', notes: '<script>' }]);
  assert.doesNotMatch(dossierMarkup(pokemonView(state.pokemon[0])) + partySlotMarkup(state.pokemon[0], 0), /<img|<u>|<script/);
});

const link = id => ({ id, name: id });
const shown = (record, version, trainer) => { const page = sheet([record], version, trainer), view = page.pokemonView(page.state.pokemon[0]); return { ...page, view, learning: page.pokemonLearning(view), problems: [...page.pokemonProblems(view)] }; };

test('the cards of the Moves give their figures, with STAB, and where they come from', () => {
  const { view, learning, pokemonMovesMarkup } = shown({ ...cyndaquil, moves: [link('ember'), link('dig'), link('pound')] }), markup = pokemonMovesMarkup(view, learning);
  assert.match(markup, /Ember[\s\S]*?DB 6 \(2d6\+8\) with STAB[\s\S]*?Level 10/);
  assert.match(markup, /Dig[\s\S]*?TM\/HM/);
  assert.match(markup, /Pound[\s\S]*?Other source/);
  assert.equal(markup.match(/EMPTY MOVE SLOT/g).length, 3);
  assert.doesNotMatch(markup, /data-learn-latest/);
  const empty = shown(cyndaquil);
  assert.match(empty.pokemonMovesMarkup(empty.view, empty.learning), /data-learn-latest/);
});

test('an evolved Pokémon may have kept the Moves of its earlier stages', () => {
  const { view, learning, pokemonMovesMarkup } = shown({ id: 'a', speciesId: 'charizard', speciesName: 'Charizard', experience: 5000, moves: [link('dragon-dance')] });
  assert.equal(learning.moves.taught, 0);
  assert.match(pokemonMovesMarkup(view, learning), /Egg Move \(Charmander\)/);
});

test('too many Moves, too many taught ones and Moves learned later are reported', () => {
  const { problems } = shown({ ...cyndaquil, moves: ['tackle', 'leer', 'dig', 'facade', 'rest', 'return', 'flamethrower'].map(link) });
  assert.ok(problems.some(text => text.startsWith('7 Moves known: the limit is 6')));
  assert.ok(problems.some(text => /^5 Moves from TMs and Tutors: the limit is 3/.test(text)), problems.join('\n'));
  assert.ok(shown({ ...cyndaquil, moves: [link('flame-charge'), link('eruption')] }).problems.some(text => /is learned at Level \d+: it must come from another effect/.test(text)));
});

test('Abilities: the ones to choose, the slot of each one and their effects', () => {
  const none = shown(cyndaquil);
  assert.ok(none.problems.includes('1 Ability to choose at Level 14.'));
  assert.match(none.pokemonAbilitiesMarkup(none.view, none.learning), /CHOOSE AN ABILITY <small>Basic<\/small>/);
  const { view, problems, dossierMarkup } = shown({ ...cyndaquil, abilities: [link('instinct'), link('blaze')] });
  assert.ok(!problems.some(text => /Ability to choose/.test(text)));
  assert.equal(view.evasion.speed, 1 + 2, 'Instinct adds 2 to every Evasion');
  assert.match(dossierMarkup(view), /Abilities: [\s\S]*Instinct[\s\S]*Blaze/);
});

test('an Ability with Connection teaches its Move, and Moves and Abilities add their Capabilities', () => {
  const { view, learning, pokemonMovesMarkup, pokemonSkillsMarkup, learnListMarkup } = shown({ id: 'a', speciesId: 'cyndaquil', speciesName: 'Cyndaquil', abilities: [link('silk-threads'), link('magnet-pull')] });
  assert.deepEqual([...learning.moves.entries].map(({ id, ability }) => [id, ability]), [['string-shot', 'Silk Threads']]);
  assert.match(pokemonMovesMarkup(view, learning), /By Silk Threads/);
  assert.doesNotMatch(pokemonMovesMarkup(view, learning), /data-forget/, "it can't be forgotten");
  assert.match(learnListMarkup('move', view, learning), /BY Silk Threads/);
  const capabilities = pokemonSkillsMarkup(view, learning);
  assert.match(capabilities, /Threaded<\/button> \(String Shot\)/);
  assert.match(capabilities, /Magnetic<\/button> \(Magnet Pull\)/);
});

test('the list to choose from holds the Moves of the species, and a search finds the others', () => {
  const { view, learning, learnListMarkup } = shown({ ...cyndaquil, moves: [link('ember')] }), all = learnListMarkup('move', view, learning);
  assert.match(all, /data-learn-id="ember"[^>]*aria-pressed="true"/);
  assert.doesNotMatch(all, /data-learn-id="surf"/);
  assert.match(learnListMarkup('move', view, learning, 'surf'), /Other Moves of the rules[\s\S]*data-learn-id="surf"/);
  assert.match(learnListMarkup('move', view, learning, '<nothing>'), /Nothing has this name/);
  const abilities = learnListMarkup('ability', view, learning);
  assert.match(abilities, /Advanced Abilities <small>\d+ · from Level 20/);
});

test('a level gained lists what it brings, and the evolutions with their conditions', () => {
  const { view, learning, growthMarkup } = shown({ ...cyndaquil, moves: [link('rollout')] }), markup = growthMarkup(view, learning, 9);
  assert.match(markup, /LEVEL 9 → 14[\s\S]*\+5 Stat Points[\s\S]*\+1 Tutor Point</);
  assert.match(markup, /data-learn-id="ember"/);
  assert.match(markup, /Quilava[\s\S]*?<span class="is-unmet">✗ Level 15/);
  assert.doesNotMatch(growthMarkup(view, learning, 14), /growth-gains/);
  const eevee = shown({ id: 'a', speciesId: 'eevee', speciesName: 'Eevee' });
  assert.equal(eevee.growthMarkup(eevee.view, eevee.learning, 1).match(/data-evolve=/g).length, 7);
  assert.doesNotMatch(eevee.growthMarkup(eevee.view, eevee.learning, 1), /· Water Stone|Water Stone ·/, 'the item is named once');
  const wurmple = shown({ id: 'a', speciesId: 'wurmple', speciesName: 'Wurmple' });
  assert.deepEqual([...wurmple.nextEvolutions(wurmple.view.species)].map(({ species }) => species.name), ['Silcoon', 'Cascoon']);
  const { catalogSpecies = catalog.species.find(entry => entry.evolution.some(step => step.move)) } = {}, known = catalogSpecies.evolution.find(step => step.move).move, learner = { id: 'a', speciesId: catalogSpecies.evolution[0].species.toLowerCase(), speciesName: catalogSpecies.evolution[0].species, experience: 20555 };
  const without = shown(learner), withMove = shown({ ...learner, moves: [link(known)] });
  assert.match(without.growthMarkup(without.view, without.learning, 100), /is-unmet">✗ Learn/);
  assert.match(withMove.growthMarkup(withMove.view, withMove.learning, 100), /is-met">✓ Learn/);
});

test('evolving keeps the record, changes its Abilities and frees its Stat points', () => {
  const start = { ...cyndaquil, shiny: true, damage: 4, loyalty: 5, abilities: [link('blaze'), link('instinct')], moves: [link('ember')] }, page = shown(start), [evolution] = page.nextEvolutions(page.view.species);
  assert.match(page.evolutionMarkup(page.view, page.learning, evolution), /Take back the 7 Stat Points/);
  page.evolvePokemon(page.state.pokemon[0], evolution, { restat: true, abilityPlaces: [0, 0], moves: ['dig'] });
  const [pokemon] = page.state.pokemon;
  assert.deepEqual([pokemon.speciesId, pokemon.nickname, pokemon.nature, pokemon.experience, pokemon.shiny, pokemon.damage, pokemon.loyalty], ['quilava', 'Ignis', 'brave', 193, true, 4, 5]);
  assert.deepEqual([{ ...pokemon.statPoints }, { ...pokemon.vitamins }], [{}, { protein: 1 }]);
  const blaze = catalog.species.find(({ id }) => id === 'cyndaquil').abilities.basic.indexOf('blaze');
  assert.deepEqual([...pokemon.abilities].map(({ id }) => id), [catalog.species.find(({ id }) => id === 'quilava').abilities.basic[blaze], 'instinct']);
  assert.deepEqual([...pokemon.moves].map(({ id, name }) => [id, name]), [['ember', 'ember'], ['dig', 'Dig']]);
  const kept = shown(start);
  kept.evolvePokemon(kept.state.pokemon[0], evolution, { restat: false, abilityPlaces: [], moves: [] });
  assert.deepEqual({ ...kept.state.pokemon[0].statPoints }, { HP: 2, Attack: 5 });
});

test('what only another rules version has is kept, flagged and without effect', () => {
  const homebrew = globalThis.PTUVersionEngine.catalogAt(catalog, 'homebrew'), added = homebrew.abilities.find(entry => entry.connection && !catalog.abilities.some(({ id }) => id === entry.id));
  const { learning, problems, view, pokemonAbilitiesMarkup } = shown({ ...cyndaquil, abilities: [link(added.id)], moves: [{ id: '', name: 'Made Up' }] });
  assert.deepEqual([...learning.moves.entries].map(({ name }) => name), ['Made Up']);
  assert.ok(problems.includes(`Not in the rules of this Trainer (base): ${added.name}, Made Up.`));
  assert.match(pokemonAbilitiesMarkup(view, learning), new RegExp(added.name));
});

test('each Type has its emblem and its colours', () => {
  assert.equal(TYPES.length, 18);
  for (const type of TYPES) {
    assert.ok(html.includes(`<symbol id="type-icon-${type.toLowerCase()}"`), type);
    assert.match(css, new RegExp(`\\.type-${type.toLowerCase()}\\{--type:#[0-9a-f]{6};--type-edge:#[0-9a-f]{6}\\}`), type);
  }
});

test('Pokémon can be moved by buttons as well as by dragging', () => {
  for (const action of ['data-add-from-storage', 'data-store-pokemon', 'data-new-pokemon', 'data-release-pokemon']) assert.ok(app.includes(action), action);
  for (const name of ['dragstart', 'dragover', 'drop', 'dragend']) assert.ok(app.includes(`pokemonPartyView.addEventListener('${name}'`), name);
  assert.match(html, /id="pokemonStorageList" role="tabpanel" data-storage-drop-box/);
});

test('the layout goes from two columns to one', () => {
  assert.match(css, /\.pokemon-party-top\{display:grid;grid-template-columns:minmax\(0,2\.35fr\) minmax\(0,1fr\)/);
  assert.match(css, /@media\(max-width:1250px\)\{\s*\.party-deck-slots\{grid-template-columns:repeat\(3[\s\S]*?\.pokemon-party-columns\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /@media\(max-width:700px\)\{[\s\S]*?\.pokemon-party-top,\.pokemon-party-bottom,\.pokemon-move-grid,\.poke-edges-content,\.poke-edge-taken\{grid-template-columns:minmax\(0,1fr\)\}/);
});

// ---------- Tutor Points, Poké Edges and Skill Backgrounds
const edge = (id, more) => ({ id, name: id, ...more });

test('the Tutor Points count the Level, Heart Booster, Poké Edges, TMs and Features', () => {
  const { learning, view, pokeEdgesMarkup, problems } = shown({ ...cyndaquil, vitamins: { 'heart-booster': 1 }, moves: [link('dig')], pokeEdges: [edge('attack-conflict'), edge('capability-training', { granted: true })], otherPoints: 1 });
  // Level 14: 1 + 2, and 2 from Heart Booster. Spent: 1 Poké Edge, 1 TM and 1 by a Feature. The other Poké Edge is free.
  assert.deepEqual({ ...learning.tutor }, { total: 5, edges: 1, tm: 1, other: 1, left: 2 });
  assert.match(pokeEdgesMarkup(view, learning), /Poké Edges <strong>1<\/strong>/);
  assert.ok(!problems.some(text => /Tutor Point\(s\) over/.test(text)));
  const two = shown({ ...cyndaquil, vitamins: { 'heart-booster': 2 } });
  assert.equal(two.learning.tutor.total, 5);
  assert.ok(two.problems.includes('Heart Booster: use only one per Pokémon (Core p. 299).'));
  assert.ok(shown({ ...cyndaquil, otherPoints: 4 }).problems.includes('1 Tutor Point(s) over budget.'));
});

test('a TM Move stays paid once it is forgotten, except while the list is open', () => {
  const update = between('function updatePokemon(', 'function selectPokemon(');
  assert.match(update, /tmPoints=learnDialog\.open\?learnPaid:pokemonLearning\(pokemonView\(current\)\)\.tutor\.tm/);
  assert.match(between('function openLearnDialog(', 'function renderLearnDialog('), /learnPaid=pokemonLearning/);
  assert.equal(shown({ ...cyndaquil, tmPoints: 2, moves: [link('dig')] }).learning.tutor.tm, 2);
});

test('the prerequisites of a Poké Edge are read from the Pokémon', () => {
  const status = (id, record, rank = 1, trainer) => { const { pokeEdgeStatus, view, learning } = shown(record, 'base', trainer); return pokeEdgeStatus(catalog.pokeEdges.find(entry => entry.id === id), rank, view, learning); };
  assert.equal(status('mixed-sweeper', { ...cyndaquil, statPoints: { Attack: 5, 'Special Attack': 5 } }).ok, true);
  assert.equal(status('mixed-sweeper', cyndaquil).invalid, true);
  assert.equal(status('mixed-sweeper', { ...cyndaquil, statPoints: { Attack: 5, 'Special Attack': 5 } }, 2).invalid, true);
  for (const entry of catalog.pokeEdges) assert.doesNotMatch(status(entry.id, cyndaquil).review?.join() || '', /Pokémon Level|Poké Edge/, entry.id);
  const { problems } = shown({ ...cyndaquil, pokeEdges: [edge('mixed-sweeper', { rank: 1 })] });
  assert.ok(problems.some(text => /^Mixed Sweeper: .*It is removed and its Tutor Points refunded/.test(text)), problems.join('\n'));
  assert.ok(!shown({ ...cyndaquil, pokeEdges: [edge('mixed-sweeper', { granted: true })] }).problems.some(text => /^Mixed Sweeper: /.test(text)), 'one given by a Feature has no prerequisites');
});

test('a Capability the Trainer only has for a time is left to check', () => {
  const entry = catalog.pokeEdges.find(({ id }) => id === 'aura-pulse-poke-edge'), status = owned => { const page = shown({ id: 'a', speciesId: 'lucario', speciesName: 'Lucario', experience: 9000 }, 'base', { 'Aura Pulse': owned }); return page.pokeEdgeStatus(entry, 1, page.view, page.learning); };
  assert.equal(status(true).ok, true);
  assert.equal(status(false).reason, 'Unmet prerequisite: a Trainer with the Aura Pulse Capability');
  assert.deepEqual([...status(undefined).review], ['a Trainer with the Aura Pulse Capability']);
});

test('the Poké Edges change the Stats, Skills, Capabilities and Moves', () => {
  const plain = shown(cyndaquil), has = pokeEdges => shown({ ...cyndaquil, pokeEdges });
  const strong = has([edge('underdogs-strength')]);
  for (const stat of Object.keys(plain.view.totals)) assert.equal(strong.view.totals[stat], plain.view.totals[stat] + 1);
  assert.match(strong.growthMarkup(strong.view, strong.learning, 1), /may no longer undergo Evolution/);
  assert.equal(has([edge('mixed-sweeper', { rank: 2 })]).view.points, plain.view.points + 6);
  // Cyndaquil has a Base Stat Total of 31.
  assert.equal(has([edge('realized-potential')]).view.points, plain.view.points + 45 - 31);
  assert.ok(plain.problems.some(text => /Special Attack must stay higher than HP/.test(text)));
  assert.ok(!has([edge('attack-conflict', { choice: 'Special Attack' })]).problems.some(text => /Special Attack must stay higher/.test(text)));
  const figures = list => has(list).learning.capabilities.figures;
  assert.equal(figures([edge('capability-training', { choice: 'power' })]).power, plain.learning.capabilities.figures.power + 1);
  assert.equal(figures([edge('advanced-mobility', { choice: 'overland' })]).overland, plain.learning.capabilities.figures.overland + 2);
  const skill = list => has(list).learning.skills.find(({ name }) => name === 'Athletics');
  assert.equal(parseInt(skill([edge('skill-improvement', { choice: 'Athletics' })]).roll, 10), parseInt(skill([]).roll, 10) + 1);
  const trained = shown({ ...cyndaquil, moves: [link('smokescreen'), link('dig')], pokeEdges: [edge('accuracy-training', { choice: 'will-o-wisp' })] });
  assert.ok(trained.problems.some(text => /Accuracy Training: its Move no longer qualifies/.test(text)));
  const accurate = catalog.moves.find(move => move.ac >= 3), sharp = shown({ ...cyndaquil, moves: [link(accurate.id)], pokeEdges: [edge('accuracy-training', { choice: accurate.id })] });
  assert.match(sharp.pokemonMovesMarkup(sharp.view, sharp.learning), new RegExp(`AC ${accurate.ac - 1}`));
});

test('Underdog’s Lessons teaches a Move of the Final Evolution and opens its TMs', () => {
  const options = (() => { const page = shown(cyndaquil); return page.pokeEdgeOptions(catalog.pokeEdges.find(({ id }) => id === 'underdogs-lessons'), page.view, page.learning); })();
  assert.ok(options.length && options.every(({ value, label }) => value.startsWith('typhlosion|') && /\(Typhlosion, Level (\d+)\)/.test(label) && Number(/Level (\d+)/.exec(label)[1]) <= 14));
  const final = catalog.species.find(({ id }) => id === 'typhlosion'), own = catalog.species.find(({ id }) => id === 'cyndaquil'), lists = species => [...species.tmMoves || [], ...species.tutorMoves || [], ...species.tmTutorMoves || []];
  const opened = lists(final).find(id => !lists(own).includes(id)), [, choice] = options[0].value.split('|'), { learning } = shown({ ...cyndaquil, pokeEdges: [edge('underdogs-lessons', { choice, species: 'typhlosion' })] });
  assert.equal(shown(cyndaquil).learning.sources.has(opened), false);
  assert.equal(learning.sources.has(opened), true);
  assert.equal(learning.sources.get(choice).group, 'level');
});

test('an Ability or a Capability given by a Poké Edge is shown with its source and has no remove button', () => {
  const { view, learning, pokemonAbilitiesMarkup, pokemonSkillsMarkup } = shown({ ...cyndaquil, pokeEdges: [edge('mixed-power-poke-edge'), edge('aura-pulse-poke-edge')] }, 'homebrew'), markup = pokemonAbilitiesMarkup(view, learning);
  assert.match(markup, /Twisted Power[\s\S]*By Mixed Power/);
  assert.doesNotMatch(markup, /data-learn-id="twisted-power"/);
  assert.match(pokemonSkillsMarkup(view, learning), /Aura Pulse[\s\S]*\(Aura Pulse\)/);
});

test('a Poké Edge taken twice with the same choice, or without one, is reported', () => {
  const { problems } = shown({ ...cyndaquil, pokeEdges: [edge('skill-improvement', { choice: 'Stealth' }), edge('skill-improvement', { choice: 'Stealth' }), edge('skill-improvement'), edge('attack-conflict', { choice: 'Attack' }), edge('attack-conflict', { choice: 'Special Attack' })] });
  for (const text of ['Skill Improvement: choose a different Skill each time.', 'Skill Improvement: choose its Skill.', 'Attack Conflict can be taken once.']) assert.ok(problems.includes(text), text);
});

test('the buttons take, rank up, choose and remove a Poké Edge', () => {
  const page = sheet([{ ...cyndaquil }]), pokemon = () => page.state.pokemon[0], click = dataset => page.clickPokeEdge({ dataset }, pokemon());
  click({ edgeTake: 'mixed-sweeper' }); click({ edgeTake: 'mixed-sweeper' });
  assert.deepEqual([...pokemon().pokeEdges].map(({ id, rank }) => [id, rank]), [['mixed-sweeper', 2]]);
  click({ edgeTake: 'skill-improvement' }); click({ tutorStep: 'otherPoints', delta: '-1' });
  assert.equal(pokemon().otherPoints, -1);
  assert.equal(click({ learn: 'move' }), false);
  click({ edgeRemove: '0' });
  assert.deepEqual([...pokemon().pokeEdges].map(({ id }) => id), ['skill-improvement']);
});

test('the form has the Skill Background and the Skills of the Game Master', () => {
  for (const id of ['pokemonBackground', 'pokemonAssignedSkills', 'pokeEdgesContent']) assert.match(html, new RegExp(`id="${id}"`));
  const { learning, problems } = shown({ ...cyndaquil, skills: { Charm: '4d6+3' }, background: { name: 'Performer', raised: ['Charm'], lowered: ['Athletics', 'Focus'] } }), roll = name => learning.skills.find(skill => skill.name === name).roll;
  assert.equal(roll('Charm'), '5d6+3');
  assert.ok(problems.some(text => /raise and lower the same number of Skills \(1 raised, 2 lowered\)/.test(text)));
});
