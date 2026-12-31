'use strict';

// The Pokémons & Party tab. Its rules are tested in pokemon-engine.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { catalog } = require('./helpers/prerequisites.js');

globalThis.window = globalThis;
for (const engine of ['pokemon', 'version', 'item', 'prerequisite', 'specialization']) require(`../${engine}-engine.js`);
const html = fs.readFileSync('index.html', 'utf8');
const app = require('./helpers/app-source.js');
const { declaration, withCalls } = require('./helpers/app-functions.js');
const TYPES = [...new Set(catalog.moves.map(move => move.type))];
const between = (start, end) => { const from = app.indexOf(start), to = app.indexOf(end, from); assert.ok(from >= 0 && to > from, start); return app.slice(from, to); };
const line = declaration;

// The last of the list is declared first: statOrder reads its key.
const CONSTANTS = ['statOrder', 'pokemonEngine', 'missingPictures', 'LEARN_TITLES', 'LEVEL_UP_RULES', 'ADVANCE_ICONS', 'selectedPokemonId', 'STAT_ORDER_KEY', 'STAT_ORDERS'];
const TESTED = [
  'normalizePokemonRoster', 'pokemonView', 'pokemonLearning', 'pokemonProblems', 'pokemonChoicesLeft', 'ownedPokemonFacts', 'nextEvolutions', 'lineage', 'evolvePokemon', 'speciesArt',
  'partySlotMarkup', 'dossierMarkup', 'pokemonMovesMarkup', 'pokemonAbilitiesMarkup', 'pokemonSkillsMarkup', 'learnListMarkup', 'growthMarkup', 'evolutionMarkup', 'experienceChange',
  'pokeEdgesMarkup', 'edgeListMarkup', 'pokeEdgeOptions', 'pokeEdgeStatus', 'pokeEdgeProblems', 'clickPokeEdge', 'changePokeEdge',
  'featureUsesMarkup', 'featureUseOptions', 'featureUseProblems', 'featureListMarkup', 'clickFeatureUse', 'changeFeatureUse', 'inheritanceMarkup',
  'contestMarkup', 'poffinGaugeMarkup', 'contestFolds'
];
// The part of the application that turns a record into what is shown, without a page. trainer: Capabilities by name.
// owner: what the Trainer has, as {features: [ids], classes, edges, ranks}.
// statOrder: the order of the Stats this browser remembers.
function sheet(records, rulesVersion = 'base', trainer = {}, { features = [], classes = [], edges = [], ranks = {}, gear = [], statOrder = null } = {}) {
  const rules = globalThis.PTUVersionEngine.catalogAt(catalog, rulesVersion);
  const updatePokemon = (id, changes) => { Object.assign(context.state.pokemon.find(pokemon => pokemon.id === id), changes); api.normalizePokemonRoster(); };
  const context = {
    refreshPrerequisiteViews() {}, updatePokemon, localStorage: { getItem: () => statOrder },
    window: { PTU_CATALOG: rules, PTUPokemonEngine: globalThis.PTUPokemonEngine, PTUVersionEngine: globalThis.PTUVersionEngine, PTUItemEngine: globalThis.PTUItemEngine, PTUPrerequisiteEngine: globalThis.PTUPrerequisiteEngine, PTUSpecializationEngine: globalThis.PTUSpecializationEngine }, trainerHasCapability: name => name in trainer ? trainer[name] : false, rulesCatalog: catalog,
    equipmentEffects: () => ({ given: [] }), equippedGear: () => gear.map(id => ({ item: rules.items.find(item => item.id === id) })), acquiredFeatureIds: () => new Set(features), ownedFeatureIds: () => new Set(features), rank: name => ranks[name] || 2,
    STAT_NAMES: [...globalThis.PTUPokemonEngine.STATS], STAT_LABELS: { HP: 'HP', Attack: 'ATT', Defense: 'DEF', 'Special Attack': 'SP. ATK', 'Special Defense': 'SP. DEF', Speed: 'SPD' },
    esc: text => String(text ?? '').replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`), rulesVersionName: id => id,
    state: { rulesVersion, classes, edges, features: features.map(featureId => ({ featureId })), pokemon: records, pokemonParty: records.map(record => record.id), pokemonStorage: [] }
  };
  const api = vm.runInNewContext(`${withCalls([...CONSTANTS, ...TESTED], Object.keys(context))}\n({ ${TESTED} })`, context);
  api.normalizePokemonRoster();
  const { pokemonProblems, dossierMarkup, pokemonLearning } = api;
  return { ...api, state: context.state, pokemonProblems: view => pokemonProblems(view, pokemonLearning(view)), dossierMarkup: view => dossierMarkup(view, pokemonLearning(view)) };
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
  assert.match(declaration('applyTrainerData'), /normalizePokemonRoster\(\);[\s\S]*render\(\);/);
  assert.match(declaration('render'), /renderPokemonParty\(\);/);
  assert.match(declaration('movePokemon'), /save\(\)/);
  assert.match(declaration('updatePokemon'), /save\(\)/);
});

test('the Stats are shown by Base with what they can reach, and what breaks the Base Relations is marked, never blocked (Core p. 198)', () => {
  // Brave Cyndaquil with a Protein: Attack 8, Special Attack 6, then four Stats at 4 or 5.
  const markup = (statPoints, statOrder) => {
    const { state, pokemonView, dossierMarkup } = sheet([{ ...cyndaquil, statPoints }], 'base', {}, { statOrder });
    return dossierMarkup(pokemonView(state.pokemon[0]));
  };
  const rows = html => [...html.matchAll(/<div class="pokemon-stat-row stat-([\w-]+)([^"]*)">.*?data-delta="1" data-focus-key="[^"]*" (class="breaks-relation")?.*?<b>(\d+)<\/b>.*?(?:MAX (\d+))?(?:<\/span>)?<\/div>/g)]
    .map(([, stat, look, breaks, total, max]) => [stat, look.trim(), Boolean(breaks), Number(total), max && Number(max)]);
  const html = markup({ Attack: 3, 'Special Attack': 4 });
  assert.deepEqual([...html.matchAll(/Base<\/span>(\d+)/g)].map(([, base]) => Number(base)), [8, 6, 5, 4]);
  assert.deepEqual(rows(html), [['attack', '', false, 11, undefined], ['special-attack', 'is-at-limit', true, 10, 10],
    ['special-defense', '', false, 5, 9], ['speed', '', false, 5, 9], ['hp', 'is-at-limit', true, 4, 4], ['defense', 'is-at-limit', true, 4, 4]]);
  assert.match(html, /<p class="stat-relation-note">＋ Special Attack: Attack has a higher Base, so it must stay above\. Raise it first\.<\/p>/, 'the highest one first');
  // Broken, it can still be raised: the Game Master decides.
  const broken = rows(markup({ HP: 6 }));
  assert.deepEqual(broken.find(([stat]) => stat === 'hp'), ['hp', 'is-broken', true, 10, 4]);
  // The usual order, remembered by the browser, keeps the limits.
  const usual = markup({ HP: 6 }, 'stat');
  assert.deepEqual(rows(usual).map(([stat]) => stat), ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']);
  assert.ok(!usual.includes('stat-tier') && usual.includes('MAX 4'));
  // Every point spent: nothing more to raise, so nothing to say.
  const spent = markup({ Attack: 14, 'Special Attack': 10 });
  assert.ok(!spent.includes('breaks-relation') && !spent.includes('stat-relation-note'));
});

test('a record gives the level, the Stats and the Hit Points', () => {
  const { state, pokemonView, pokemonProblems, pokemonChoicesLeft, pokemonLearning } = sheet([cyndaquil]), view = pokemonView(state.pokemon[0]);
  // Base Stats 4, 5, 4, 6, 5, 7. Brave: +2 Attack and -2 Speed. Protein: +1 Attack.
  assert.equal(view.level, 14);
  assert.deepEqual({ ...view.totals }, { HP: 6, Attack: 13, Defense: 4, 'Special Attack': 6, 'Special Defense': 5, Speed: 5 });
  assert.equal(view.maxHp, 14 + 6 * 3 + 10);
  assert.deepEqual([view.used, view.points], [7, 24]);
  const problems = [...pokemonProblems(view)];
  assert.ok(problems.includes('17 Stat point(s) to spend.'));
  const left = pokemonChoicesLeft(view, pokemonLearning(view));
  assert.deepEqual([left.statPoints, left.abilities, left.moves.length], [17, 1, 0], 'what is left says the same, with its Ability to choose');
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
  assert.doesNotMatch(dossierMarkup(pokemonView(state.pokemon[0])) + partySlotMarkup(state.pokemon[0], 0), /<img src=x|<u>|<script/);
});

const link = id => ({ id, name: id });
const shown = (record, version, trainer, owner) => { const page = sheet([record], version, trainer, owner), view = page.pokemonView(page.state.pokemon[0]); return { ...page, view, learning: page.pokemonLearning(view), problems: [...page.pokemonProblems(view)] }; };

test('the cards of the Moves give their figures, with STAB, and where they come from', () => {
  const { view, learning, pokemonMovesMarkup } = shown({ ...cyndaquil, moves: [link('ember'), link('dig'), link('pound')] }), markup = pokemonMovesMarkup(view, learning);
  assert.match(markup, /Ember[\s\S]*?DB<\/small> 6<\/b><span>2d6\+8 <em>STAB<\/em>[\s\S]*?Level 10/);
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

test('the Levels a Pokémon gained make a LEVEL UP, in the order of Core p. 202, until DONE', () => {
  const unseen = shown({ ...cyndaquil, seenLevel: 9 }), { view, learning } = unseen;
  assert.equal(view.seen, 9);
  // 17 Stat points to spend, its first Ability, and Ember and Quick Attack, learned at Levels 10 and 13.
  assert.deepEqual(unseen.pokemonChoicesLeft(view, learning).moves.map(({ id }) => id), ['ember', 'quick-attack']);
  assert.match(unseen.dossierMarkup(view), /data-grow>[\s\S]*LEVEL UP[\s\S]*LV\. 9 → 14[\s\S]*20 LEFT/);
  const markup = unseen.growthMarkup(view, learning);
  assert.match(markup, /LEVEL 9 → 14[\s\S]*<h4>STATS[\s\S]*Base Relations Rule[\s\S]*data-pokemon-stat=[\s\S]*<h4>MOVES[\s\S]*data-learn-id="ember"/);
  assert.match(markup, /data-growth-seen>DONE/);
  const seen = shown({ ...cyndaquil });
  assert.doesNotMatch(seen.dossierMarkup(seen.view), /LEVEL UP/, 'an older save has nothing to see');
  assert.doesNotMatch(seen.growthMarkup(seen.view, seen.learning), /growth-gains/);
  assert.match(app, /data-growth-seen\]'\)\)seeLevels\(selectedPokemon\(\)\)/);
  assert.match(declaration('seeLevels'), /updatePokemon\(pokemon\.id,\{seenLevel:0\}\)/);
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

test('the dossier gives the flavors of a Nature, and none when it is neutral (Core p. 200)', () => {
  const brave = shown(cyndaquil), hardy = shown({ ...cyndaquil, nature: 'hardy' });
  assert.match(brave.dossierMarkup(brave.view), /likes Spicy, dislikes Sweet/);
  assert.doesNotMatch(hardy.dossierMarkup(hardy.view), /dislikes/);
  const lampent = shown({ id: 'a', speciesId: 'lampent', speciesName: 'Lampent' });
  assert.deepEqual([...lampent.nextEvolutions(lampent.view.species)].map(({ species }) => species.name), ['Chandelure', 'Chandelure (Fire Elemental)']);
});

test('a variant is a choice of the Game Master, and Phase Shift goes back and forth (GoT pp. 31-36)', () => {
  const names = page => [...page.nextEvolutions(page.view.species)].map(({ species, variant }) => species.name + (variant ? '*' : ''));
  const golett = shown({ id: 'a', speciesId: 'golett', speciesName: 'Golett' }), kabuto = shown({ id: 'a', speciesId: 'kabuto', speciesName: 'Kabuto' }), ponyta = shown({ id: 'a', speciesId: 'ponyta', speciesName: 'Ponyta' }), pegasus = shown({ id: 'a', speciesId: 'ponyta-pegasus', speciesName: 'Ponyta (Pegasus)' });
  assert.deepEqual([golett, kabuto, ponyta, pegasus].map(names), [['Golurk', 'Golurk (Haunted Armor)*'], ['Kabutops', 'Kabutops (Outsider, Ghost)*', 'Kabutops (Outsider, Dark)*'], ['Rapidash'], ['Rapidash (Pegasus)']]);
  assert.equal(golett.growthMarkup(golett.view, golett.learning, 1).match(/if the Game Master allows it/g).length, 1);
  const ghost = shown({ id: 'a', speciesId: 'kabutops-outsider-ghost', speciesName: 'Kabutops (Outsider, Ghost)', experience: 20555, abilities: ['phase-shift', 'sturdy', 'fade-away'].map(link), statPoints: { Attack: 3 } });
  assert.match(ghost.dossierMarkup(ghost.view), /data-shift-species="kabutops-outsider-dark"[^>]*>SHIFT TO ROCK \/ DARK</);
  ghost.evolvePokemon(ghost.state.pokemon[0], { species: catalog.species.find(({ id }) => id === 'kabutops-outsider-dark') }, { restat: false, abilityPlaces: [], moves: [] });
  const [dark] = ghost.state.pokemon;
  assert.deepEqual([dark.speciesId, [...dark.abilities].map(({ id }) => id), { ...dark.statPoints }], ['kabutops-outsider-dark', ['phase-shift', 'sturdy', 'super-luck'], { Attack: 3 }]);
  const power = shown({ id: 'a', speciesId: 'reuniclus-homunculus-power', speciesName: 'Reuniclus (Homunculus, Power)' });
  assert.match(power.dossierMarkup(power.view), /data-feature-rules="taskmaster-deadly-gambit"/);
  const sword = shown({ id: 'a', speciesId: 'aegislash-duelist', speciesName: 'Aegislash (Duelist’s)' });
  assert.match(sword.dossierMarkup(sword.view), /Adept Move <button[^>]*data-move-rules="pierce"[\s\S]*Master Move <button[^>]*data-move-rules="riposte"/);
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
    assert.match(globalThis.PTUPokemonEngine.typeIconUrl(catalog.sprites, type), /^https:\/\/raw\.githubusercontent\.com\/PokeAPI\/sprites\/[0-9a-f]{40}\/.*\/\d+\.png$/, type);
  }
});

test('Pokémon can be moved by buttons as well as by dragging', () => {
  for (const action of ['data-add-from-storage', 'data-store-pokemon', 'data-new-pokemon', 'data-release-pokemon']) assert.ok(app.includes(action), action);
  for (const name of ['dragstart', 'dragover', 'drop', 'dragend']) assert.ok(app.includes(`pokemonPartyView.addEventListener('${name}'`), name);
  assert.match(html, /id="pokemonStorageList" role="tabpanel" data-storage-drop-box/);
});

// ---------- Tutor Points, Poké Edges and Skill Backgrounds
const edge = (id, more) => ({ id, name: id, ...more });

test('the Tutor Points count the Level, Heart Booster, Poké Edges, TMs and Features', () => {
  const { learning, view, pokeEdgesMarkup, problems } = shown({ ...cyndaquil, vitamins: { 'heart-booster': 1 }, moves: [link('dig')], pokeEdges: [edge('attack-conflict'), edge('capability-training', { granted: true })], otherPoints: 1 });
  // Level 14: 1 + 2, and 2 from Heart Booster. Spent: 1 Poké Edge, 1 TM and 1 by a Feature. The other Poké Edge is free.
  assert.deepEqual({ ...learning.tutor }, { total: 5, edges: 1, tm: 1, features: 0, other: 1, left: 2 });
  assert.match(pokeEdgesMarkup(view, learning), /Poké Edges <strong>1<\/strong>/);
  assert.ok(!problems.some(text => /Tutor Point\(s\) over/.test(text)));
  const two = shown({ ...cyndaquil, vitamins: { 'heart-booster': 2 } });
  assert.equal(two.learning.tutor.total, 5);
  assert.ok(two.problems.includes('Heart Booster: use only one per Pokémon (Core p. 299).'));
  assert.ok(shown({ ...cyndaquil, otherPoints: 4 }).problems.includes('1 Tutor Point(s) over budget.'));
});

test('a TM Move stays paid once it is forgotten, except while the list is open', () => {
  const update = declaration('updatePokemon');
  assert.match(update, /tmPoints=learnDialog\.open\?learnPaid:pokemonLearning\(pokemonView\(current\)\)\.tutor\.tm/);
  assert.match(declaration('openLearnDialog'), /learnPaid=pokemonLearning/);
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

test('Aura Pulse asks for a Trainer with the Capability', () => {
  const entry = catalog.pokeEdges.find(({ id }) => id === 'aura-pulse-poke-edge'), status = owned => { const page = shown({ id: 'a', speciesId: 'lucario', speciesName: 'Lucario', experience: 9000 }, 'base', { 'Aura Pulse': owned }); return page.pokeEdgeStatus(entry, 1, page.view, page.learning); };
  assert.equal(status(true).ok, true);
  assert.equal(status(false).reason, 'Unmet prerequisite: a Trainer with the Aura Pulse Capability');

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
  assert.match(sharp.pokemonMovesMarkup(sharp.view, sharp.learning), new RegExp(`AC <b>${accurate.ac - 1}</b>`));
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

const use = (id, choice = '', choice2 = '') => ({ id, name: id, choice, choice2 });
const charizard = { id: 'a', speciesId: 'charizard', speciesName: 'Charizard', experience: 20555 };

test('the Features that always apply change every Pokémon of the Trainer', () => {
  const plain = shown(charizard), level = plain.view.level, by = (features, owner, version, record = charizard) => shown(record, version, {}, { features, ...owner });
  const ace = by(['stat-ace-stat-ace'], { classes: [{ name: 'Stat Ace', choice: 'Speed' }] });
  assert.equal(ace.view.stats.Speed.base, plain.view.stats.Speed.base + 1 + Math.floor(level / 10));
  assert.equal(ace.view.stats.Attack.base, plain.view.stats.Attack.base);
  assert.equal(by(['stat-ace-stat-ace'], { classes: [] }).view.stats.Speed.base, plain.view.stats.Speed.base, 'nothing before the Stat is chosen');
  const limits = by(['guidance-mentor', 'lifelong-learning-mentor']).learning.moves;
  assert.deepEqual([limits.limit, limits.taughtLimit], [7, 4]);
  const vitamins = { ...charizard, vitamins: { protein: 5, carbos: 2 } };
  assert.ok(shown(vitamins).problems.some(text => /Vitamins used\. Only 5/.test(text)));
  // Suppressants don't count in the 5 Vitamins (decided by the user), and change the Base Relations.
  const suppressed = shown({ ...charizard, vitamins: { protein: 5 }, suppressants: { Attack: 3, Speed: 1 } });
  assert.ok(!suppressed.problems.some(text => /Vitamins used/.test(text)));
  assert.equal(suppressed.view.stats.Speed.base, shown({ ...charizard, vitamins: { protein: 5 } }).view.stats.Speed.base - 1);
  assert.ok(!by(['dietician-chef'], {}, 'base', vitamins).problems.some(text => /Vitamins used/.test(text)));
  assert.ok(by(['rune-master-rune-master'], {}, 'base', { id: 'a', speciesId: 'unown', speciesName: 'Unown' }).learning.capabilities.added.has('letter-press'));
  assert.ok(!by(['rune-master-rune-master']).learning.capabilities.added.has('letter-press'));
  assert.match(ace.featureUsesMarkup(ace.view, ace.learning), /Always applied: [\s\S]*Stat Ace/);
});

test('a Stat raised by Stat Ace or Enduring Soul may go above the others', () => {
  const heavy = { ...charizard, statPoints: { HP: 60 } }, over = /must stay higher than HP/;
  assert.ok(shown(heavy).problems.some(text => over.test(text)));
  assert.ok(!shown(heavy, 'base', {}, { features: ['enduring-soul-enduring-soul'] }).problems.some(text => over.test(text)));
  const homebrew = shown(heavy, 'homebrew', {}, { features: ['enduring-soul-enduring-soul'] });
  assert.deepEqual(Object.keys(homebrew.view.relations.inflated), [], 'the homebrew raises the Base Stat instead');
  assert.equal(homebrew.view.stats.HP.base, shown(heavy, 'homebrew').view.stats.HP.base + 1 + Math.floor(homebrew.view.level / 10));
});

// The parts of the bars that say what changes the Base Relations.
const freedoms = markup => [...markup.matchAll(/<p class="stat-freedom"><strong>([^<]*)<\/strong> ([^<]*)<\/p>/g)].map(([, text, source]) => [text, source]);
const tiers = markup => [...markup.matchAll(/<div class="stat-tier([^"]*)"><span[^>]*><span[^>]*>Base<\/span>(\d+)/g)].map(([, look, base]) => [Number(base), look.trim()]);

test('the bars say which Stat no longer limits the others or is not limited, and by what', () => {
  const record = { ...charizard, nature: '', statPoints: {}, vitamins: {} }, conflict = choice => [edge('attack-conflict', { name: 'Attack Conflict', choice })];
  const draw = (changes, owned = {}) => { const page = shown({ ...record, ...changes }, 'base', {}, owned); return page.dossierMarkup(page.view); };
  // Charizard: Special Attack 11, Speed 10, Special Defense 9, then the others at 8.
  assert.deepEqual([freedoms(draw({})), tiers(draw({}))], [[], [[11, ''], [10, 'is-limited'], [9, 'is-limited'], [8, 'is-limited']]]);
  const freed = draw({ pokeEdges: conflict('Special Attack') });
  assert.deepEqual(freedoms(freed), [['NO LONGER A LIMIT', 'Attack Conflict']]);
  assert.deepEqual(tiers(freed), [[11, 'is-open'], [10, ''], [9, 'is-limited'], [8, 'is-limited']], 'no arrow points to it');
  // Between two others, the arrow goes past it.
  const between = shown({ ...record, statPoints: {} }), { view } = between;
  view.relations = { freed: { Speed: ['Test'] }, inflated: {}, out: [] };
  assert.deepEqual(tiers(between.dossierMarkup(view)), [[11, ''], [10, 'is-limited is-open is-passed'], [9, 'is-limited'], [8, 'is-limited']]);
  const soul = draw({}, { features: ['enduring-soul-enduring-soul'] });
  assert.deepEqual(freedoms(soul), [['NOT LIMITED', 'Enduring Soul']]);
});

test('a rules version can leave a Stat out of the Base Relations: it has its own group, and nothing is reported about it', () => {
  const page = statOrder => shown({ ...charizard, nature: '', vitamins: {}, statPoints: { HP: 30 } }, 'base', {}, { statOrder }), out = (view, stats) => ({ ...view, relations: { ...view.relations, out: stats } });
  const base = page('base'), usual = page('stat'), view = out(base.view, ['HP']), about = /must stay higher than HP/;
  assert.ok(base.pokemonProblems(base.view).some(text => about.test(text)));
  assert.ok(!base.pokemonProblems(view).some(text => about.test(text)));
  const [inside, outside] = base.dossierMarkup(view).split('<div class="stat-outside">');
  assert.ok(!inside.includes('stat-hp') && /stat-hp/.test(outside));
  assert.deepEqual([freedoms(inside), freedoms(outside)], [[], [['OUT OF THE BASE RELATIONS', 'base']]], 'said once, with the name of the version');
  assert.deepEqual(freedoms(usual.dossierMarkup(out(usual.view, ['HP']))), [['OUT OF THE BASE RELATIONS', 'base']]);
});

test('the choice of Attack Conflict says what each Stat holds back for this Pokémon, before and after it is made', () => {
  const lines = choice => { const page = shown({ ...charizard, nature: '', vitamins: {}, pokeEdges: [edge('attack-conflict', { choice })] }); return [...page.pokeEdgesMarkup(page.view, page.learning).matchAll(/<li class="([^"]*)"><strong>([^<]*)<\/strong> ([^<]*)<\/li>/g)].map(([, ...line]) => line); };
  const attack = 'no effect, as it holds back no other Stat', special = 'HP, Attack, Defense, Special Defense, Speed may go above it';
  assert.deepEqual(lines(''), [['', 'Attack', attack], ['', 'Special Attack', special]]);
  assert.deepEqual(lines('Special Attack'), [['', 'Attack', attack], ['is-chosen', 'Special Attack', special]]);
  const other = shown({ ...charizard, pokeEdges: [edge('mixed-sweeper')] });
  assert.ok(!other.pokeEdgesMarkup(other.view, other.learning).includes('freed-stats'));
});

test('Species Savant concerns the chosen family only', () => {
  const base = record => shown(record).view.stats.HP.base, savant = record => sheet([record], 'base', {}, { features: ['species-savant'] });
  for (const [choice, gain] of [['Charmander line', 1], ['Squirtle', 0]]) {
    const page = savant(charizard); page.state.features = [{ featureId: 'species-savant', choice }];
    assert.equal(page.pokemonView(page.state.pokemon[0]).stats.HP.base, base(charizard) + gain, choice);
  }
});

test('Pusher gives its Poké Edges to those who qualify, for free', () => {
  const { learning, view, pokeEdgesMarkup } = shown({ id: 'a', speciesId: 'lucario', speciesName: 'Lucario', experience: 20555 }, 'base', { 'Aura Pulse': true }, { features: ['researcher-pusher'] });
  assert.ok([...learning.automaticEdges].some(({ element }) => element.id === 'aura-pulse-poke-edge'));
  assert.equal(learning.tutor.edges, 0);
  assert.match(pokeEdgesMarkup(view, learning), /Aura Pulse[\s\S]*By Pusher/);
  assert.equal(shown(charizard).learning.automaticEdges.length, 0);
});

test('a Feature used on a Pokémon spends or gives Tutor Points', () => {
  const features = list => shown({ ...charizard, features: list, moves: [link('ember')] });
  const top = features(Array(4).fill(use('top-percentage-ace-trainer'))), plain = shown(charizard);
  assert.equal(top.learning.tutor.total, plain.learning.tutor.total + 4);
  assert.equal(top.view.stats.HP.base, plain.view.stats.HP.base + 1);
  assert.equal(features(Array(3).fill(use('top-percentage-ace-trainer'))).view.stats.HP.base, plain.view.stats.HP.base);
  assert.ok(features(Array(5).fill(use('top-percentage-ace-trainer'))).problems.includes('Top Percentage can be used 4 times on a Pokémon.'));
  const ability = features([use('cheerleader-cheer-brigade')]);
  assert.ok(ability.view.abilities.some(({ id, source }) => id === 'friend-guard' && source === 'Cheer Brigade'));
  assert.equal(ability.learning.tutor.features, 2);
  // Signature Technique: 2 Tutor Points, 1 back when replaced or forgotten (Core p. 75).
  assert.equal(features([use('signature-technique-ace-trainer', 'ember', 'Guided Strike'), use('signature-technique-ace-trainer', 'ember', 'Guided Strike')]).learning.tutor.features, 3);
  assert.equal(features([use('signature-technique-ace-trainer', 'dig', 'Guided Strike')]).learning.tutor.features, 1);
  assert.ok(features([use('signature-technique-ace-trainer')]).problems.includes('Signature Technique: choose its Move.'));
});

test('a Move taught by a Feature counts as taught, unless it is natural', () => {
  const taught = (feature, move, record = cyndaquil) => shown({ ...record, moves: [link(move)], features: [use(feature, move)] }).learning;
  const tutored = taught('archive-tutor-chronicler', 'dig');
  assert.deepEqual([tutored.moves.taught, tutored.tutor.tm, tutored.tutor.features], [1, 0, 2], 'paid with the Feature, not as a TM');
  assert.equal(taught('mentor-mentor', 'flame-wheel').moves.taught, 0, 'Mentor says its Moves are natural');
  const egg = catalog.species.find(({ id }) => id === 'cyndaquil').eggMoves[0];
  assert.equal(taught('egg-tutor-mentor', egg).moves.taught, 1);
  assert.equal(taught('researcher-genetic-memory', egg).moves.taught, 0);
  assert.match((() => { const page = shown({ ...cyndaquil, moves: [link('dig')], features: [use('archive-tutor-chronicler', 'dig')] }); return page.pokemonMovesMarkup(page.view, page.learning); })(), /Dig[\s\S]*By Archive Tutor/);
});

test('Mentor opens the Level-Up Moves up to the Level plus the Ranks of the Mentor Skills', () => {
  const element = catalog.features.find(({ id }) => id === 'mentor-mentor'), options = ranks => { const page = shown(cyndaquil, 'base', {}, { ranks }); return [...page.featureUseOptions({ element, chosen: ['Charm', 'Guile'] }, page.view, page.learning)].map(({ value }) => value); };
  const moves = catalog.species.find(({ id }) => id === 'cyndaquil').levelUpMoves, between = (from, to) => Object.entries(moves).filter(([at]) => Number(at) > from && Number(at) <= to).flatMap(([, list]) => list);
  const added = between(14, 24);
  assert.ok(added.length);
  const high = options({ Charm: 5, Guile: 5 }), low = options({ Charm: 1, Guile: 1 });
  for (const move of added) assert.ok(high.includes(move), move);
  assert.ok(added.some(move => !low.includes(move)));
});

test('Features can change the Types, a Move and its place', () => {
  const record = { ...charizard, moves: [link('ember')] }, synced = shown({ ...record, features: [use('type-sync', 'Dragon|Flying')] });
  assert.deepEqual([...synced.view.types], ['Fire', 'Dragon']);
  // Never more than two Types (Core p. 468).
  assert.deepEqual([...shown({ ...record, features: [use('type-sync', 'Dragon')] }).view.types], ['Fire', 'Flying']);
  assert.deepEqual([...shown({ ...cyndaquil, features: [use('type-sync', 'Dragon')] }).view.types], ['Fire', 'Dragon']);
  const typeSync = { element: catalog.features.find(({ id }) => id === 'type-sync'), chosen: [] }, added = page => page.featureUseOptions(typeSync, page.view, page.learning).filter(({ label }) => / added$/.test(label)).length;
  assert.deepEqual([added(shown(charizard)), added(shown(cyndaquil)) > 0], [0, true]);
  const moved = shown({ ...record, features: [use('type-ace-move-sync', 'ember')] }, 'base', {}, { classes: [{ name: 'Type Ace', choice: 'Water' }] });
  assert.equal(moved.learning.moves.entries.find(({ id }) => id === 'ember').element.type, 'Water');
  const leaf = { id: 'a', speciesId: 'bulbasaur', speciesName: 'Bulbasaur', experience: 5000, moves: [link('leech-seed')] };
  assert.equal(shown(leaf).learning.moves.count, 1);
  assert.equal(shown({ ...leaf, features: [use('type-ace-foiling-foliage', 'leech-seed')] }).learning.moves.count, 0);
  const created = version => shown({ ...record, features: [use('innovation-coordinator', 'Star <u>Dance')] }, version);
  assert.deepEqual([created('base').learning.moves.count, created('homebrew').learning.moves.count], [2, 1]);
  assert.doesNotMatch(created('base').pokemonMovesMarkup(created('base').view, created('base').learning), /<u>/);
});

test('Re-Balancing offers its three spreads', () => {
  const page = shown({ ...charizard, features: [use('researcher-re-balancing', 'Attack+2,Speed+2')] }), plain = shown(charizard).view.stats, element = catalog.features.find(({ id }) => id === 'researcher-re-balancing');
  assert.equal(page.view.stats.Attack.base, plain.Attack.base + 2);
  assert.equal(page.featureUseOptions({ element, chosen: [] }, page.view, page.learning).length, 1 + 15 + 6);
});

test('using, changing and removing a Feature keeps its Move in step', () => {
  const page = sheet([{ ...cyndaquil, moves: [link('tackle')] }], 'base', {}, { features: ['archive-tutor-chronicler'] }), pokemon = () => page.state.pokemon[0], moves = () => [...pokemon().moves].map(({ id }) => id);
  assert.equal(page.clickFeatureUse({ dataset: { useFeature: 'archive-tutor-chronicler' } }, pokemon()), true);
  page.changeFeatureUse({ dataset: { useChoice: '0' }, value: 'dig' });
  assert.deepEqual(moves(), ['tackle', 'dig']);
  page.changeFeatureUse({ dataset: { useChoice: '0' }, value: 'flame-wheel' });
  assert.deepEqual(moves(), ['tackle', 'flame-wheel']);
  page.clickFeatureUse({ dataset: { useRemove: '0' } }, pokemon());
  assert.deepEqual([moves(), pokemon().features.length], [['tackle'], 0]);
  assert.equal(page.clickFeatureUse({ dataset: { learn: 'move' } }, pokemon()), false);
});

test('the list of Features starts with those of the Trainer, and one of other rules has no effect', () => {
  const page = shown(charizard, 'base', {}, { features: ['cheerleader-cheer-brigade', 'guidance-mentor'] }), markup = page.featureListMarkup(page.view, page.learning);
  assert.match(markup, /Your Features <small>1<\/small>[\s\S]*Cheer Brigade[\s\S]*Features of other Trainers/);
  assert.doesNotMatch(markup, /data-use-feature="guidance-mentor"/);
  const strange = shown({ ...charizard, features: [use('researcher-primordial-power', 'solid-rock')] });
  assert.equal(strange.learning.tutor.features, 0);
  assert.match(strange.featureUsesMarkup(strange.view, strange.learning), /Not in these rules/);
  assert.ok(strange.problems.some(text => /Primordial Power/.test(text)));
});

test('the prerequisites about Pokémon read the party, without what the Class itself changes', () => {
  const page = sheet([charizard], 'base', {}, { features: ['stat-ace-stat-ace'], classes: [{ name: 'Stat Ace', choice: 'Speed' }] }), facts = item => page.ownedPokemonFacts(item)[0], plain = shown(charizard).view.totals.Speed;
  assert.equal(facts({ id: 'stat-ace' }).totals.Speed, plain);
  assert.ok(facts({ id: 'type-ace' }).totals.Speed > plain);
  assert.equal(facts({ id: 'x' }).family, 'Charmander');
  assert.match(declaration('updatePokemon'), /refreshPrerequisiteViews\(\)/);
});

test('the list of species shows their names, in alphabetical order', () => {
  const page = { pokedexCount: {}, speciesNames: { options: [] } };
  vm.runInNewContext(withCalls(['renderPokedexSearch'], ['$', 'catalogFor', 'esc']) + '\nrenderPokedexSearch();', { $: id => page[id], catalogFor: () => [{ name: 'Zubat', types: ['Poison', 'Flying'] }, { name: 'Abra', types: ['Psychic'] }], esc: String });
  assert.equal(page.speciesNames.innerHTML, '<option value="Abra"></option><option value="Zubat"></option>');
});

test('the pictures of the Pokémon cover the icon of their Type, which stays for when they fail', () => {
  const { state, dossierMarkup, partySlotMarkup, pokemonView } = sheet([{ ...cyndaquil, shiny: true }, { ...cyndaquil, id: 'b', image: 'https://a.b/"><u>.png' }, { id: 'c', speciesId: 'newmon', speciesName: 'Newmon' }]);
  const [shiny, own, unknown] = state.pokemon;
  assert.match(dossierMarkup(pokemonView(shiny)), /<img class="pokemon-sprite" src="https:[^"]*\/other\/home\/shiny\/155\.png" alt=""[^>]*><svg class="type-icon"/);
  assert.match(partySlotMarkup(own, 1), /src="https:&#47;|src="https:\/\/a\.b\/&#34;/);
  assert.doesNotMatch(partySlotMarkup(own, 1), /<u>/);
  assert.doesNotMatch(partySlotMarkup(unknown, 2), /<img/);
  assert.match(app, /missingPictures\.add\(target\.getAttribute\('src'\)\);/);
  const { speciesArt } = sheet([cyndaquil]), small = speciesArt('cyndaquil', 'Fire', { small: true });
  assert.match(small, /src="[^"]*\/pokemon\/155\.png" alt="" data-next-picture="[^"]*\/other\/home\/155\.png" style="transform:translate\([^)]*\) scale\([\d.]+\)"/);
  assert.match(speciesArt('cyndaquil', 'Fire'), /src="[^"]*\/other\/home\/155\.png" alt="" data-next-picture="[^"]*\/pokemon\/155\.png" decoding/, 'and the small one replaces the large one');
  assert.doesNotMatch(speciesArt('cyndaquil', 'Fire', { small: true, image: 'https://a.b/c.png' }), /style=|data-next-picture/);
  assert.match(html, /name="image" type="url" pattern="https:\/\/\.\+"/);
});

test('the training window gives the Experience, once a day for each Pokémon', () => {
  assert.match(html, /data-open-training>TRAINING &amp; EXP</);
  assert.match(app, /'openTraining' in dataset\)openTrainingDialog\(\)/);
  assert.match(app, /ELEMENT_KINDS=\{[^;]*rule:\{title:'Rules'/, 'its rules open');
  const { state } = sheet([{ ...cyndaquil, trained: true }, { id: 'b', speciesId: 'cyndaquil', trained: 'yes' }]);
  assert.deepEqual([...state.pokemon].map(pokemon => pokemon.trained), [true, false]);
  const { state: after, giveExperience, training } = trainingSheet([cyndaquil, { id: 'b', speciesId: 'cyndaquil' }]);
  giveExperience(new Map([['a', 60], ['b', 0]]), { trained: true });
  assert.deepEqual([...after.pokemon].map(({ experience, trained }) => [experience, trained]), [[253, true], [0, true]]);
  assert.deepEqual([...after.pokemon].map(({ seenLevel }) => seenLevel), [14, 0], 'the Levels gained wait to be seen');
  assert.deepEqual([...training.results].map(({ id, amount, from, to }) => [id, amount, from < to]), [['a', 60, true], ['b', 0, false]]);
  giveExperience(new Map([['a', 5], ['b', 0]]));
  assert.deepEqual([...training.results].map(({ id }) => id), ['a'], 'those that gain nothing are left out');
});

// What gives the Experience, with the party of sheet() around it.
function trainingSheet(records) {
  const { state, pokemonView, experienceChange } = sheet(records), pokemonById = id => state.pokemon.find(pokemon => pokemon.id === id);
  const context = { state, pokemonView, experienceChange, pokemonById, training: { trainees: new Set(), fighters: new Map(), results: [] }, updatePokemon: (id, changes) => Object.assign(pokemonById(id), changes), renderTrainingDialog() {}, trainingDialog: {} };
  vm.runInNewContext(between('function giveExperience(', 'trainingDialog.addEventListener('), context);
  return context;
}

const megaReady = { id: 'a', speciesId: 'charizard', speciesName: 'Charizard', nature: 'hardy', experience: 20000, heldItem: 'Mega Stone (Charizard X)', statPoints: { Attack: 5 } };
test('a Mega Evolution changes the Stats, Types, Ability and picture until the end of the Scene', () => {
  const page = sheet([{ ...megaReady }, { ...megaReady, id: 'b', form: 'Mega Evolution X' }], 'base', {}, { gear: ['mega-ring'] });
  const [normal, mega] = [...page.state.pokemon].map(pokemon => page.pokemonView(pokemon));
  assert.deepEqual(['Attack', 'Defense', 'Special Attack', 'HP', 'Speed'].map(stat => mega.totals[stat] - normal.totals[stat]), [5, 3, 2, 0, 0]);
  assert.deepEqual([[...normal.types], [...mega.types]], [['Fire', 'Flying'], ['Fire', 'Dragon']]);
  assert.deepEqual([...mega.abilities].map(({ id, source }) => [id, source]), [['tough-claws', 'Mega Evolution X']]);
  assert.deepEqual([mega.used, mega.points], [normal.used, normal.points]);
  const shown = page.dossierMarkup(mega);
  assert.match(shown, /\/other\/home\/10034\.png/);
  assert.match(shown, /data-end-form/);
  assert.equal(shown.match(/<div class="validation">.*/)[0], page.dossierMarkup(normal).match(/<div class="validation">.*/)[0], 'the form breaks no lasting rule');
  assert.deepEqual([...page.ownedPokemonFacts()].map(({ types }) => [...types].join()), ['Fire,Flying', 'Fire,Flying']);
  assert.match(app, /changes\.speciesId!==current\.speciesId&&\{form:''/, 'another species ends the form');
});

test('the needs of a Mega Evolution are shown, without blocking it', () => {
  const unmet = (records, gear, version) => { const page = sheet(records, version, {}, { gear }); return [...page.dossierMarkup(page.pokemonView(page.state.pokemon[0])).matchAll(/is-unmet">✗ ([^<]*)/g)].map(([, label]) => label); };
  assert.deepEqual(unmet([megaReady], ['mega-ring']), []);
  assert.deepEqual(unmet([{ ...megaReady, heldItem: 'Charcoal' }], []), ['Mega Ring worn', 'Mega Stone of this species held']);
  assert.deepEqual(unmet([{ ...megaReady, heldItem: 'Mega Stone (Blastoise)' }], ['mega-ring']), ['Mega Stone of this species held']);
  assert.deepEqual(unmet([{ ...megaReady, form: 'Mega Evolution Y' }], ['mega-ring']), ['Mega Stone of this species held'], 'it is for the other form');
  assert.deepEqual(unmet([megaReady, { ...megaReady, id: 'b', nickname: 'Blaze', form: 'Mega Evolution X' }], ['mega-ring']), ['Blaze has already Mega Evolved in this Scene']);
  const rayquaza = { id: 'a', speciesId: 'rayquaza', speciesName: 'Rayquaza' };
  assert.deepEqual(unmet([rayquaza], ['mega-ring']), ['Mega Stone of this species held, or Dragon Ascent known']);
  assert.deepEqual(unmet([{ ...rayquaza, moves: [{ id: 'dragon-ascent', name: 'Dragon Ascent' }] }], ['mega-ring']), []);
  const without = sheet([cyndaquil]);
  assert.doesNotMatch(without.dossierMarkup(without.pokemonView(without.state.pokemon[0])), /scene-form/);
});

test('an Ability already known is replaced by another natural one', () => {
  const blaziken = { id: 'a', speciesId: 'blaziken', speciesName: 'Blaziken', form: 'Mega Evolution', abilities: [{ id: 'speed-boost', name: 'Speed Boost' }] };
  const open = sheet([blaziken]), view = open.pokemonView(open.state.pokemon[0]);
  assert.equal(view.abilities.length, 1);
  const options = [...view.formAbility.options].map(({ id, choice }) => `${id}|${choice}`);
  assert.ok(options.length && !options.includes('speed-boost|'));
  assert.match(open.dossierMarkup(view), /data-form-ability/);
  const chosen = sheet([{ ...blaziken, formAbility: options[0] }]);
  assert.deepEqual([...chosen.pokemonView(chosen.state.pokemon[0]).abilities].map(({ id }) => id), ['speed-boost', options[0].split('|')[0]]);
});

test('each Type has its scenery, and two Types blend', () => {
  for (const type of TYPES.filter(type => type !== 'Typeless')) {
    const name = type.toLowerCase();
    for (const folder of ['types', 'types/panel']) assert.ok(fs.existsSync(`assets/${folder}/${name}.webp`), type);
  }
  const sceneries = speciesId => { const page = sheet([{ id: 'a', speciesId }]); return [...page.dossierMarkup(page.pokemonView(page.state.pokemon[0])).split('class="pokemon-art"')[1].matchAll(/type-scenery type-(\w+) (is-second)?"/g)].map(([, type, second]) => type + (second ? ' over' : '')); };
  assert.deepEqual(sceneries('cyndaquil'), ['fire']);
  assert.deepEqual(sceneries('charizard'), ['fire', 'flying over']);
  for (const panel of [declaration('partySlotMarkup'), declaration('storageEntryMarkup'), declaration('dossierMarkup')]) assert.match(panel, /panelScenery\(/);
});

test('the Inheritance Move List of a species from another rules version offers only the Moves of the Trainer', () => {
  const homebrew = globalThis.PTUVersionEngine.catalogAt(catalog, 'homebrew');
  const foreign = homebrew.species.find(species => !catalog.species.some(own => own.id === species.id) && species.tmMoves?.length);
  const offered = [...sheet([]).inheritanceMarkup(foreign, []).matchAll(/<option value="([^"]+)"/g)].map(([, id]) => id);
  assert.ok(offered.length > 0);
  assert.ok(offered.every(id => catalog.moves.some(move => move.id === id)), 'a Move unknown to these rules is left out');
});

test('a Move of the Inheritance Move List is natural, and those beyond the Level are reported', () => {
  const inheritance = ['dragon-dance', 'dragon-rush'].map(link), record = { id: 'a', speciesId: 'charmander', speciesName: 'Charmander', nature: 'hardy', inheritance, moves: inheritance };
  const at = (experience, changes) => shown({ ...record, experience, ...changes }), about = page => page.problems.filter(text => /Core p\. 213/.test(text)), level = value => catalog.experienceChart[value];
  assert.equal(about(at(0)).length, 2);
  assert.match(about(at(0))[0], /Inheritance Moves are learned one at Level 20 and every 10 Levels/);
  assert.match(about(at(level(20))).join(), /^[^,]+: only 1 Inheritance Move\(s\) at Level 20, one at Level 20/);
  assert.deepEqual(about(at(level(30))), []);
  assert.deepEqual([at(level(30)).learning.moves.taught, at(level(30)).learning.inherited.count], [0, 2]);
  assert.match(about(at(level(30), { inheritance: [] }))[0], /is an Egg Move: it must be in its Inheritance Move List/);
  const grown = at(level(30));
  assert.match(grown.growthMarkup(grown.view, grown.learning, 20), /\+1 Inheritance Move</);
  assert.doesNotMatch(grown.growthMarkup(grown.view, grown.learning, 30), /Inheritance Move</);
});

test('an Egg Move taught by a Feature keeps its way, even when a TM teaches it too', () => {
  const element = catalog.features.find(({ id }) => id === 'egg-tutor-mentor'), page = shown({ id: 'a', speciesId: 'charmander', speciesName: 'Charmander' });
  assert.ok([...page.featureUseOptions({ element, chosen: [] }, page.view, page.learning)].some(({ value, label }) => value === 'swords-dance' && /Egg Move/.test(label)));
});

test('a Feature that teaches a Move to a species from another rules version offers only the Moves of the Trainer', () => {
  const homebrew = globalThis.PTUVersionEngine.catalogAt(catalog, 'homebrew'), known = id => catalog.moves.some(move => move.id === id);
  const lists = ['eggMoves', 'heartScaleMoves', 'tmMoves', 'tutorMoves', 'tmTutorMoves'];
  const unknownMoves = species => lists.flatMap(list => species[list] || []).filter(id => !known(id));
  const foreign = homebrew.species.find(species => !catalog.species.some(own => own.id === species.id) && unknownMoves(species).length > 0);
  const page = shown({ id: 'a', speciesId: foreign.id, speciesName: foreign.name });
  const teaching = catalog.features.filter(feature => feature.onPokemon?.choice?.of === 'learn');
  assert.ok(teaching.length > 0);
  for (const element of teaching) {
    const offered = [...page.featureUseOptions({ element, chosen: [] }, page.view, page.learning)].map(({ value }) => value);
    assert.ok(offered.every(known), `${element.name}: a Move unknown to these rules is left out`);
  }
});

// What makes and hatches the eggs, around the party of sheet(). ranks: Skill → Rank from 1 to 6. inventory: names.
function nurserySheet(records, { owned = [], ranks = {}, inventory = [] } = {}) {
  const page = sheet(records), { state } = page;
  Object.assign(state, { eggs: [], equipmentInventory: inventory.map(name => ({ name, quantity: 1 })) });
  const listElement = (kind, { id, name }) => catalog[{ item: 'items', species: 'species', move: 'moves', ability: 'abilities', rule: 'rules' }[kind]].find(entry => id ? entry.id === id : entry.name === name), element = id => [...catalog.edges, ...catalog.features].find(entry => entry.id === id);
  const context = {
    ...page, window: { PTU_CATALOG: catalog, PTUItemEngine: globalThis.PTUItemEngine, PTUVersionEngine: globalThis.PTUVersionEngine }, pokemonEngine: globalThis.PTUPokemonEngine, rulesCatalog: catalog, catalogFor: type => catalog[type] || [], listElement, listFeature: element,
    findSpecies: name => catalog.species.find(entry => entry.name === name), evolutionEntries: step => catalog.species.filter(entry => entry.name === step.species), pokemonById: id => state.pokemon.find(pokemon => pokemon.id === id),
    ownedWith: field => owned.map(element).filter(entry => entry[field]), rank: skill => ranks[skill] || 2, RANKS: ['Pathetic', 'Untrained', 'Novice', 'Adept', 'Expert', 'Master'],
    pokemonRoster: () => ({ pokemon: state.pokemon, party: state.pokemonParty, storage: state.pokemonStorage }), setPokemonRoster: ({ pokemon, party, storage }) => Object.assign(state, { pokemon, pokemonParty: party, pokemonStorage: storage }),
    renderPokemonParty() {}, refreshPrerequisiteViews() {}, save() {}, $: () => ({})
  };
  vm.runInNewContext(declaration('bookItem') + declaration('ownedCount') + between('const nurseryDialog=', 'nurseryDialog.addEventListener(') + ';Object.assign(globalThis,{nursery,eggNeeds,eggParentFacts,changeDraft,hatchEgg,traitRule,eggSource});', context);
  return context;
}

test('an egg takes its species, its days and its Inheritance Move List from its parents', () => {
  const parents = [{ id: 'a', speciesId: 'charizard', gender: 'Female', experience: 5000, moves: [link('dragon-dance'), link('ember')] }, { id: 'b', speciesId: 'dragonite', gender: 'Male', experience: 9000, moves: [link('outrage')] }];
  const page = nurserySheet(parents, { owned: ['breeder'] }), { nursery, changeDraft } = page;
  changeDraft({ source: 'breeder' }); changeDraft({ mother: 'a' }); changeDraft({ father: 'b' });
  assert.deepEqual([nursery.draft.speciesId, nursery.draft.hatchDays], ['charmander', catalog.species.find(({ id }) => id === 'charmander').hatchDays]);
  assert.deepEqual([...nursery.draft.inheritance].map(({ id }) => id), ['dragon-dance', 'outrage']);
  assert.deepEqual([...page.eggNeeds(page.eggSource('breeder'), ['mother', 'father'].map(role => page.eggParentFacts(role, nursery.draft)))].map(({ met }) => met), [true, true, true]);
  changeDraft({ speciesId: 'dratini' });
  assert.equal(nursery.draft.speciesId, 'dratini');
  changeDraft({ father: 'other', fatherSpecies: 'Ditto' });
  assert.equal(nursery.draft.speciesId, 'charmander', 'a species that isn’t one of the parents is dropped');
});

test('a Fossil and Playing God make eggs of their own', () => {
  const page = nurserySheet([], { owned: ['paleontologist'], inventory: ['Fossil (Tyrunt)', 'Reanimation Machine'] }), { nursery, changeDraft, eggSource, eggNeeds } = page;
  changeDraft({ source: 'paleontologist' });
  assert.equal(nursery.draft.speciesId, 'tyrunt', 'the Fossil of the inventory is proposed');
  assert.equal(eggSource('paleontologist').egg.level, 10);
  assert.ok(eggNeeds(eggSource('paleontologist'), []).every(({ met }) => met));
  changeDraft({ source: 'researcher-playing-god' });
  assert.deepEqual([nursery.draft.speciesId, nursery.draft.hatchDays, eggSource('researcher-playing-god').egg.level], ['castform', 1, 5]);
  assert.equal(eggNeeds(eggSource('researcher-playing-god'), [])[0].met, false);
});

test('the Pokémon Education Rank says which traits the Breeder chooses', () => {
  const yours = rank => { const page = nurserySheet([], { ranks: { 'Pokémon Education': rank } }); return ['nature', 'ability', 'gender'].filter(trait => page.traitRule(page.eggSource('breeder'), trait).yours); };
  assert.deepEqual([3, 4, 5, 6].map(rank => yours(rank).join()), ['', 'nature', 'nature,ability', 'nature,ability,gender']);
  const page = nurserySheet([]);
  assert.deepEqual(['nature', 'ability', 'gender'].map(trait => page.traitRule(page.eggSource('researcher-playing-god'), trait).yours), [true, true, false]);
  assert.equal(page.traitRule(page.eggSource('paleontologist'), 'nature').yours, false, 'the Game Master decides for a Fossil');
});

test('hatching makes the Pokémon and takes the egg away', () => {
  const page = nurserySheet([]), { state, hatchEgg } = page, egg = { id: 'egg-1', speciesId: 'tyrunt', speciesName: 'Tyrunt', source: 'paleontologist' }, options = catalog.species.find(({ id }) => id === 'tyrunt').abilities.basic;
  state.eggs = [egg, { ...egg, id: 'egg-2' }];
  hatchEgg(egg, { level: '10', nature: 'brave', gender: 'Male', loyalty: '3', ability: `${options[1]}|`, inheritance: [link('dragon-dance')] });
  const [first] = state.pokemon;
  assert.deepEqual([first.speciesId, first.experience, first.nature, first.loyalty, first.firstInheritance, first.inheritance.length], ['tyrunt', catalog.experienceChart[10], 'brave', 3, 20, 1]);
  assert.deepEqual([...first.abilities].map(({ id }) => id), [options[1]]);
  assert.deepEqual([...state.eggs].map(({ id }) => id), ['egg-2']);
  hatchEgg(state.eggs[0], { level: 10, ability: `${options[1]}|`, features: ['researcher-fossil-restoration'] });
  assert.deepEqual([...state.pokemon[1].abilities].map(({ id }) => id).sort(), [...options].sort(), 'Fossil Restoration gives both Basic Abilities');
  assert.deepEqual([...state.pokemon[1].features].map(({ id }) => id), ['researcher-fossil-restoration']);
});

test('the eggs have their window, are saved with the Trainer, and get older with the new day', () => {
  assert.match(html, /data-open-nursery>EGGS/);
  assert.match(app, /'openNursery' in dataset\)openNurseryDialog\(\)/);
  assert.match(app, /pokemonStorage:\[\],eggs:\[\]/);
  assert.match(line('normalizePokemonRoster'), /normalizeEggs\(state\.eggs\)/);
  assert.match(declaration('newDay'), /trained=false[\s\S]*ageEggs[\s\S]*save\(\)/);
});

test('the Contest Stats show where their dice come from, and Poffins over the limit are reported (Core pp. 53, 115, 262)', () => {
  const poffins = { ...charizard, poffins: { Beauty: 4, Cool: 3 } };
  const plain = shown(poffins), { eaten, limit } = plain.view.contest;
  assert.deepEqual([eaten, limit], [7, 6]);
  assert.ok(plain.problems.some(text => text === '7 Poffins eaten. Only 6 have an effect (Core p. 262).'));
  const owner = { features: ['style-expert-style-expert'], classes: [{ name: 'Style Expert', choice: 'Beauty' }], edges: [{ name: 'Grace' }] };
  const page = sheet([poffins], 'base', {}, owner), view = page.pokemonView(page.state.pokemon[0]), beauty = view.contest.stats.find(({ name }) => name === 'Beauty');
  assert.deepEqual([view.contest.limit, beauty.fromPoffins, beauty.given, [...beauty.givenBy]], [8, 4, 2, ['Style Expert']]);
  assert.ok(!page.pokemonProblems(view).some(text => /Poffins/.test(text)));
  // Its own dice count as Poffins, but never for its own prerequisites.
  const facts = item => page.ownedPokemonFacts(item)[0].poffinDice.Beauty;
  assert.deepEqual([facts({ id: 'style-expert' }), facts({ id: 'x' })], [4, 6]);
  const html = page.contestMarkup(view);
  assert.match(html, /title="[^"]*4 from Poffins, 2 from Style Expert"/);
  assert.match(html, /is-given"[^>]*><\/i> Style Expert/);
  assert.match(page.poffinGaugeMarkup({ eaten: 9, limit: 8 }), /is-over/);
  // Folded as long as no Poffin nor Class uses it.
  const isOpen = (pokemon, trainer) => { const one = sheet([pokemon], 'base', {}, trainer); return /aria-expanded="true"/.test(one.contestMarkup(one.pokemonView(one.state.pokemon[0]))); };
  assert.deepEqual([isOpen(charizard), isOpen(poffins), isOpen(charizard, owner)], [false, true, true]);
});
