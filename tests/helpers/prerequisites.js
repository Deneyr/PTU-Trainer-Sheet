'use strict';

// Runs the sheet's real prerequisite code against the real catalogue for a given Trainer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const app = read('app.js');
const window = {};
for (const file of ['catalog.js', 'prerequisite-engine.js', 'specialization-engine.js', 'feature-engine.js']) vm.runInNewContext(read(file), { window });
const catalog = window.PTU_CATALOG;

function slice(from, to) {
  const start = app.indexOf(`function ${from}(`), end = app.indexOf(`function ${to}(`, start);
  assert.ok(start >= 0 && end > start, `app.js functions ${from} to ${to} are present`);
  return app.slice(start, end);
}
const line = name => app.split('\n').find(text => text.startsWith(`function ${name}(`));
const source = `${line('acquiredIndex')}\n${line('isOrphan')}\n${slice('classChoiceOptions', 'statFeatureBonuses')}\n${slice('choiceControl', 'milestoneStatControl')}\n${slice('sameName', 'missingPrerequisiteMarkup')}\n${slice('classFeatureGraph', 'compactClassTreeGraph')}
${slice('listElement', 'rulesText')}
${slice('trainerEvasion', 'renderDerived')}
${slice('normalizeSpecializations', 'normalizeClassChoices')}
({ prereqStatus, classFeatureGraph, prerequisiteConditions, ownedFeatureIds, classFeatureCount, pickSources, pickChoices, pickIssues, setPick, prunePicks, normalizeGrantedPicks, acquisitionContext,
   acquiredIndex, removeClass, setClassChoice, normalizeSpecializations, classLabel, isOrphan, classChoiceIssue, choiceIssue, choiceControl, freeTrainingEntry, elementsOf, trainerAbilities, trainerMoves, isKnownMove, trainerEvasion, featuresOfClass })`;

const SKILLS = ['Acrobatics', 'Athletics', 'Combat', 'Intimidate', 'Stealth', 'Survival', 'General Education', 'Medicine Education', 'Occult Education', 'Pokémon Education', 'Technology Education', 'Guile', 'Perception', 'Charm', 'Command', 'Focus', 'Intuition'];
const RANKS = ['Pathetic', 'Untrained', 'Novice', 'Adept', 'Expert', 'Master'];

// Ranks and names are the ones shown in the app; features are catalogue ids.
function trainer({ level = 1, skills = {}, features = [], edges = [], classes = [], speed = 5, milestones = {}, confirm = () => true, legacy, moves = [] } = {}) {
  const state = {
    trainerMoves: moves.map(name => ({ name, details: '' })),
    level, statMilestones: milestones, classes: classes.map(entry => typeof entry === 'string' ? { name: entry } : entry),
    features: features.map(entry => typeof entry === 'string' ? { featureId: entry } : entry),
    edges: edges.map(entry => typeof entry === 'string' ? { name: entry } : entry)
  };
  if (legacy) state.classSpecializations = legacy;
  const api = vm.runInNewContext(source, {
    confirm, esc: String,
    window, state, SKILLS: SKILLS.map(name => [name]),
    rank: name => RANKS.indexOf(skills[name] || 'Untrained') + 1,
    RANK_SKILL_EDGES: ['Basic Skills', 'Adept Skills', 'Expert Skills', 'Master Skills'],
    milestoneChoices: () => [5, 10, 20, 30, 40].filter(value => value <= level).map(value => ({ level: value })),
    catalogFor: type => catalog[type] || [],
    listFeature: id => [...catalog.features, ...catalog.grantedFeatures].find(item => item.id === id),
    allocatedStatValue: name => name === 'Speed' ? speed : 5,
    statFeatureBonuses: () => ({ Speed: 0 })
  });
  const item = id => {
    const found = [...catalog.classes, ...catalog.edges, ...catalog.features].find(entry => entry.id === id);
    assert.ok(found, `unknown catalogue id: ${id}`);
    return found;
  };
  return {
    ...api, state,
    check: (id, context) => api.prereqStatus(item(id), context),
    owns: id => api.ownedFeatureIds().has(id),
    classFeatureCount: (id, scope) => api.classFeatureCount(id, scope),
    tree: id => api.classFeatureGraph(item(id))
  };
}

module.exports = { trainer, catalog, app };
