'use strict';

// The Pokémons & Party tab. Its rules are tested in pokemon-engine.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { catalog } = require('./helpers/prerequisites.js');

globalThis.window = globalThis;
for (const engine of ['pokemon', 'version', 'item']) require(`../${engine}-engine.js`);
const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const TYPES = [...new Set(catalog.moves.map(move => move.type))];
const between = (start, end) => { const from = app.indexOf(start), to = app.indexOf(end, from); assert.ok(from >= 0 && to > from, start); return app.slice(from, to); };
const line = name => app.split('\n').find(text => text.startsWith(`function ${name}(`));

// The part of app.js that turns a record into what is shown, without a page.
function sheet(records, rulesVersion = 'base') {
  const rules = globalThis.PTUVersionEngine.catalogAt(catalog, rulesVersion);
  const source = [line('catalogFor'), line('sameName'), line('listElement'), line('elementLink'), line('speciesAbilityLink'), line('specialCapabilityLink'), between('function radarMarkup(', 'function renderRadar('), between('const pokemonEngine=', 'function pokemonStorageBoxCount('), between('function emptySlotAction(', 'function addPartyPokemonFromStorage('), between('function partySlotMarkup(', 'function selectPokemonStorageBox('),
    'normalizePokemonRoster();({state,pokemonView,pokemonProblems,partySlotMarkup,dossierMarkup,levelUpMovesMarkup,speciesAbilitiesMarkup,speciesSkillsMarkup})'].join('\n');
  return vm.runInNewContext(source, {
    window: { PTU_CATALOG: rules, PTUPokemonEngine: globalThis.PTUPokemonEngine, PTUVersionEngine: globalThis.PTUVersionEngine, PTUItemEngine: globalThis.PTUItemEngine }, rulesCatalog: catalog,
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
      const view = page.pokemonView(pokemon), markup = [page.dossierMarkup(view), page.levelUpMovesMarkup(view), page.speciesAbilitiesMarkup(view), page.speciesSkillsMarkup(view), page.partySlotMarkup(pokemon, 0)].join('');
      assert.doesNotMatch(markup, /undefined|NaN|\[object|null/, `${id}: ${pokemon.speciesName}`);
    }
  }
});

test('what the player types is escaped', () => {
  const { state, pokemonView, dossierMarkup, partySlotMarkup } = sheet([{ ...cyndaquil, nickname: '<img src=x>', heldItem: '"><u>', notes: '<script>' }]);
  assert.doesNotMatch(dossierMarkup(pokemonView(state.pokemon[0])) + partySlotMarkup(state.pokemon[0], 0), /<img|<u>|<script/);
});

test('the Moves listed are those learned by the Level, the latest first', () => {
  const { state, pokemonView, levelUpMovesMarkup } = sheet([cyndaquil]);
  assert.deepEqual([...levelUpMovesMarkup(pokemonView(state.pokemon[0])).matchAll(/Level (\d+)/g)].map(match => Number(match[1])), [13, 10, 6, 1, 1]);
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
  assert.match(css, /@media\(max-width:700px\)\{[\s\S]*?\.pokemon-party-top,\.pokemon-party-bottom,\.pokemon-move-grid\{grid-template-columns:minmax\(0,1fr\)\}/);
});
