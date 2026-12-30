'use strict';

// Runs the sheet's real prerequisite code against the real catalogue for a given Trainer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const app = require('./app-source.js');
const { withCalls } = require('./app-functions.js');
const window = {};
for (const file of ['catalog.js', 'class-tree-engine.js', 'prerequisite-engine.js', 'specialization-engine.js', 'feature-engine.js', 'equipment-engine.js', 'capability-engine.js', 'progression-engine.js', 'trainer-engine.js', 'pokemon-engine.js', 'skill-creation-engine.js', 'skill-edge-engine.js', 'item-engine.js']) vm.runInNewContext(read(file), { window });
const catalog = window.PTU_CATALOG;

// What a test can call.
const API = [
  'prereqStatus', 'classFeatureGraph', 'prerequisiteConditions', 'ownedFeatureIds', 'classFeatureCount', 'acquiredIndex', 'isOrphan',
  'pickSources', 'pickChoices', 'pickIssues', 'setPick', 'prunePicks', 'normalizeGrantedPicks', 'acquisitionContext', 'freeTrainingEntry',
  'removeClass', 'setClassChoice', 'normalizeSpecializations', 'classLabel', 'classChoiceIssue', 'choiceIssue', 'choiceControl', 'featuresOfClass',
  'elementsOf', 'trainerAbilities', 'trainerMoves', 'isKnownMove', 'trainerEvasion', 'trainerCapabilities', 'trainerSpecialCapabilities',
  'equipmentStatBonuses', 'equipmentEffects', 'weaponMoves', 'weaponCards', 'renderTrainerMoves', 'pokemonEngine', 'trainerChoicesLeft', 'trainerProblemGroups', 'edgeIssues', 'featureIssues', 'datedIssues', 'normalizeHistory',
  'gearGifts', 'trainerHasCapability', 'retrainChoices', 'retrainStatus', 'retrainReplacements', 'retrainQuestion', 'retrain',
  'gearEntries', 'featuresGivenByGear', 'gearElements', 'gearChoices', 'gearEdgeProblems', 'skillCheckBonuses', 'trainerStab', 'ownedWith', 'activeOnPokemon',
  'gameMasterField', 'featurePickControls', 'pickControl', 'picksLeft', 'renderClassTree', 'addFreeFeature', 'addClassFeature'
];

const SKILLS = ['Acrobatics', 'Athletics', 'Combat', 'Intimidate', 'Stealth', 'Survival', 'General Education', 'Medicine Education', 'Occult Education', 'Pokémon Education', 'Technology Education', 'Guile', 'Perception', 'Charm', 'Command', 'Focus', 'Intuition'];
const GEAR_SLOTS = ['head', 'body', 'mainHand', 'offHand', 'accessory', 'feet'];
const RANKS = ['Pathetic', 'Untrained', 'Novice', 'Adept', 'Expert', 'Master'];

// Ranks and names are the ones shown in the app; features are catalogue ids. rules: the catalogue of another rules version.
// realRanks: the Skill Ranks of the sheet, raised by Skill Edges, instead of the ranks given.
// pokemon: what the prerequisites read of the Pokémon owned, as ownedPokemonFacts() gives it. moves: those written by hand, a name or a
// record. items: the bag, {name: quantity}.
function trainer({ level = 1, skills = {}, features = [], edges = [], classes = [], speed = 5, milestones = {}, confirm = () => true, legacy, moves = [], pokemon = [], items = {}, gear = {}, rules = catalog, statLog = [], experience = 0, realRanks = false } = {}) {
  // gear: slot id → card, as saved by the sheet.
  const cards = Object.entries(gear).map(([slotId, card]) => ({ id: slotId, name: slotId, categoryId: slotId, ...card }));
  const state = {
    equipmentCards: window.PTUEquipmentEngine.normalizeCards(cards, GEAR_SLOTS), equipmentLoadout: Object.fromEntries(cards.map(card => [card.categoryId, card.id])),
    trainerMoves: moves.map(move => ({ details: '', learned: false, ...(typeof move === 'string' ? { name: move } : move) })),
    pokemon: [], equipmentInventory: Object.entries(items).map(([name, quantity]) => ({ name, quantity })),
    level, experience, statMilestones: milestones, statLog, stats: { HP: 10, Attack: 5, Defense: 5, 'Special Attack': 5, 'Special Defense': 5, Speed: speed }, classes: classes.map(entry => typeof entry === 'string' ? { name: entry } : entry),
    features: features.map(entry => typeof entry === 'string' ? { featureId: entry } : entry),
    edges: edges.map(entry => typeof entry === 'string' ? { name: entry } : entry)
  };
  if (legacy) state.classSpecializations = legacy;
  if (realRanks) state.skills = Object.fromEntries(SKILLS.map(name => [name, skills[name] || 'Untrained']));
  const rank = name => RANKS.indexOf(skills[name] || 'Untrained') + 1;
  // The elements of the page that a test draws, by id.
  const page = {};
  const context = {
    EQUIPMENT_SLOTS: GEAR_SLOTS.map(id => ({ id })), STAT_NAMES: ['HP', 'Attack', 'Defense', 'Special Attack', 'Special Defense', 'Speed'],
    moveCard: (move, { name, origin }) => `${name}: ${move.type}|${move.damageClass}|AC ${move.ac}|DB ${move.damageBase}|${move.range}${move.stab ? '|STAB' : ''} (${origin})`,
    confirm, esc: String, ownedPokemonFacts: () => pokemon,
    $: id => page[id] ??= { options: [] }, drawnBadge: String,
    window: { ...window, PTU_CATALOG: rules }, state, SKILLS: SKILLS.map(name => [name]),
    ...(realRanks ? { RANKS } : { rank, effectRanks: () => Object.fromEntries(SKILLS.map(name => [name, rank(name)])) }),
    RANK_SKILL_EDGES: ['Basic Skills', 'Adept Skills', 'Expert Skills', 'Master Skills'],
    milestoneChoices: () => [5, 10, 20, 30, 40].filter(value => value <= level).map(value => ({ level: value })),
    catalogFor: type => rules[type] || [],
    listFeature: id => [...rules.features, ...rules.grantedFeatures].find(item => item.id === id),
    allocatedStatValue: name => state.stats[name],
    // A Retraining draws and saves the sheet: here, nothing to draw.
    render: () => {}, refreshPrerequisiteViews: () => {}, save: () => {},
    effectiveStats: () => ({ HP: 10, Attack: 5, Defense: 5, 'Special Attack': 5, 'Special Defense': 5, Speed: speed }),
    statFeatureBonuses: () => ({ Speed: 0 })
  };
  const exposed = realRanks ? [...API, 'rank', 'effectRanks'] : API;
  const api = vm.runInNewContext(`${withCalls([...exposed, 'selectedClassIndex', 'EXCLUSIVE_EDGES', 'CLASS_SLOTS', 'SKILL_EDGE_FIELDS', 'RANK_EDGE_FIELDS', 'GIFT_GROUPS', 'GEAR_ENTRY_KINDS', 'CLASS_TONES', 'CLASS_MARKS', 'ELEMENTAL_TYPES', 'SUMMARY_LENGTH', 'LONG_FREQUENCY', 'TREE_TEXT_LINES', 'TREE_STATES'],Object.keys(context))}\n({ ${exposed} })`, context);
  const item = id => {
    const found = [...rules.classes, ...rules.edges, ...rules.features].find(entry => entry.id === id);
    assert.ok(found, `unknown catalogue id: ${id}`);
    return found;
  };
  return {
    ...api, state, page,
    check: (id, context) => api.prereqStatus(item(id), context),
    owns: id => api.ownedFeatureIds().has(id),
    classFeatureCount: (id, scope) => api.classFeatureCount(id, scope),
    tree: (id, names) => api.classFeatureGraph(item(id), names)
  };
}

module.exports = { trainer, catalog, app };
