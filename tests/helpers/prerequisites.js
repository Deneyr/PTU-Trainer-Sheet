'use strict';

// Runs the sheet's real prerequisite code against the real catalogue for a given Trainer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const app = require('./app-source.js');
const window = {};
for (const file of ['catalog.js', 'class-tree-engine.js', 'prerequisite-engine.js', 'specialization-engine.js', 'feature-engine.js', 'equipment-engine.js', 'capability-engine.js']) vm.runInNewContext(read(file), { window });
const catalog = window.PTU_CATALOG;

function slice(from, to) {
  const start = app.indexOf(`function ${from}(`), end = app.indexOf(`function ${to}(`, start);
  assert.ok(start >= 0 && end > start, `functions ${from} to ${to} of the application are present`);
  return app.slice(start, end);
}
const line = name => app.split('\n').find(text => text.startsWith(`function ${name}(`));
const source = `${line('acquiredIndex')}\n${line('isOrphan')}\n${slice('classChoiceOptions', 'statFeatureBonuses')}\n${slice('choiceControl', 'milestoneStatControl')}\n${slice('sameName', 'missingPrerequisiteMarkup')}\n${slice('classFeatureGraph', 'acquiredIndex')}
${slice('listElement', 'rulesText')}
${slice('trainerCapabilities', 'renderDerived')}
${slice('visibleSlotIds', 'allocatedStatValue')}
${slice('weaponMoves', 'renderTrainerMoves')}
${slice('normalizeSpecializations', 'normalizeClassChoices')}
({ prereqStatus, classFeatureGraph, prerequisiteConditions, ownedFeatureIds, classFeatureCount, pickSources, pickChoices, pickIssues, setPick, prunePicks, normalizeGrantedPicks, acquisitionContext,
   acquiredIndex, removeClass, setClassChoice, normalizeSpecializations, classLabel, isOrphan, classChoiceIssue, choiceIssue, choiceControl, freeTrainingEntry, elementsOf, trainerAbilities, trainerMoves, isKnownMove, trainerEvasion, trainerCapabilities, trainerSpecialCapabilities, equipmentStatBonuses, equipmentEffects, weaponMoves, weaponCards, featuresOfClass })`;

const SKILLS = ['Acrobatics', 'Athletics', 'Combat', 'Intimidate', 'Stealth', 'Survival', 'General Education', 'Medicine Education', 'Occult Education', 'Pokémon Education', 'Technology Education', 'Guile', 'Perception', 'Charm', 'Command', 'Focus', 'Intuition'];
const GEAR_SLOTS = ['head', 'body', 'mainHand', 'offHand', 'accessory', 'feet'];
const RANKS = ['Pathetic', 'Untrained', 'Novice', 'Adept', 'Expert', 'Master'];

// Ranks and names are the ones shown in the app; features are catalogue ids. rules: the catalogue of another rules version.
function trainer({ level = 1, skills = {}, features = [], edges = [], classes = [], speed = 5, milestones = {}, confirm = () => true, legacy, moves = [], gear = {}, rules = catalog } = {}) {
  // gear: slot id → card, as saved by the sheet.
  const cards = Object.entries(gear).map(([slotId, card]) => ({ id: slotId, name: slotId, categoryId: slotId, ...card }));
  const state = {
    equipmentCards: window.PTUEquipmentEngine.normalizeCards(cards, GEAR_SLOTS), equipmentLoadout: Object.fromEntries(cards.map(card => [card.categoryId, card.id])),
    trainerMoves: moves.map(name => ({ name, details: '' })),
    level, statMilestones: milestones, classes: classes.map(entry => typeof entry === 'string' ? { name: entry } : entry),
    features: features.map(entry => typeof entry === 'string' ? { featureId: entry } : entry),
    edges: edges.map(entry => typeof entry === 'string' ? { name: entry } : entry)
  };
  if (legacy) state.classSpecializations = legacy;
  const rank = name => RANKS.indexOf(skills[name] || 'Untrained') + 1;
  const api = vm.runInNewContext(source, {
    EQUIPMENT_SLOTS: GEAR_SLOTS.map(id => ({ id })), STAT_NAMES: ['HP', 'Attack', 'Defense', 'Special Attack', 'Special Defense', 'Speed'],
    effectRanks: () => Object.fromEntries(SKILLS.map(name => [name, rank(name)])), moveLine: move => `${move.type}|${move.damageClass}|AC ${move.ac}|DB ${move.damageBase}|${move.range}`,
    confirm, esc: String,
    window: { ...window, PTU_CATALOG: rules }, state, SKILLS: SKILLS.map(name => [name]),
    rank,
    RANK_SKILL_EDGES: ['Basic Skills', 'Adept Skills', 'Expert Skills', 'Master Skills'],
    milestoneChoices: () => [5, 10, 20, 30, 40].filter(value => value <= level).map(value => ({ level: value })),
    catalogFor: type => rules[type] || [],
    listFeature: id => [...rules.features, ...rules.grantedFeatures].find(item => item.id === id),
    allocatedStatValue: name => name === 'Speed' ? speed : 5,
    effectiveStats: () => ({ HP: 10, Attack: 5, Defense: 5, 'Special Attack': 5, 'Special Defense': 5, Speed: speed }),
    statFeatureBonuses: () => ({ Speed: 0 })
  });
  const item = id => {
    const found = [...rules.classes, ...rules.edges, ...rules.features].find(entry => entry.id === id);
    assert.ok(found, `unknown catalogue id: ${id}`);
    return found;
  };
  return {
    ...api, state,
    check: (id, context) => api.prereqStatus(item(id), context),
    owns: id => api.ownedFeatureIds().has(id),
    classFeatureCount: (id, scope) => api.classFeatureCount(id, scope),
    tree: (id, names) => api.classFeatureGraph(item(id), names)
  };
}

module.exports = { trainer, catalog, app };
