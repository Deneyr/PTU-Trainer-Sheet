const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const root = require('node:path').join(__dirname, '..');
const window = {};
vm.runInNewContext(fs.readFileSync(require('node:path').join(root, 'catalog.js'), 'utf8'), { window });
const source = fs.readFileSync(require('node:path').join(root, 'app.js'), 'utf8');
const start = source.indexOf('function prereqStatus(');
const end = source.indexOf('function missingPrerequisiteMarkup', start);
const skillNames = ['Acrobatics','Athletics','Combat','Intimidate','Stealth','Survival','General Education','Medicine Education','Occult Education','Pokémon Education','Technology Education','Guile','Perception','Charm','Command','Focus','Intuition'];
const ranks = ['Pathetic','Untrained','Novice','Adept','Expert','Master'];
const state = { level: 1, skills: Object.fromEntries(skillNames.map(name => [name, 'Untrained'])), features: [], edges: [], classes: [] };
const context = {
  state,
  SKILLS: skillNames.map(name => [name]),
  RANKS: ranks,
  rank: name => ranks.indexOf(state.skills[name] || 'Untrained') + 1,
  catalogFor: type => window.PTU_CATALOG[type] || [],
  ownedFeature: id => state.features.some(item => item.featureId === id),
  evaluatePrerequisite: () => ({ ok: false, unknown: true, missing: ['manual review'] })
};
vm.runInNewContext(source.slice(start, end), context);

const classes = window.PTU_CATALOG.classes;
assert.equal(classes.length, 61, 'all 61 catalogued Classes are audited');
const statuses = classes.map(item => ({ name: item.name, ...context.prereqStatus(item) }));
assert.equal(statuses.filter(item => item.ok).length, 0, 'an empty Trainer cannot pass a Class prerequisite set');
const review = statuses.filter(item => item.unknown).map(item => item.name).sort();
assert.equal(review.join(', '), 'Style Expert, Type Ace', 'only Pokémon-specific Class requirements remain manual review');
const arcanist = statuses.find(item => item.name === 'Arcanist');
assert.equal(arcanist.unknown, false, 'Arcanist no longer has an unrecognized prerequisite');
assert.ok(arcanist.missing.includes('Arcane Training'), 'Arcanist identifies its missing General Feature');
const arcaneTraining = window.PTU_CATALOG.features.find(item => item.id === 'arcane-training');
assert.ok(arcaneTraining, 'Arcane Training exists in the source-backed Feature catalogue');
assert.equal(context.prereqStatus(arcaneTraining).unknown, false, 'Arcane Training prerequisites are parsed as known Skill and Edge requirements');
state.skills['Occult Education'] = 'Novice';
state.edges.push({ name: 'Mystic Senses' });
assert.equal(context.prereqStatus(arcaneTraining).ok, true, 'Arcane Training is valid when Occult Education and Mystic Senses are present');
state.features.push({ featureId: 'arcane-training', name: 'Arcane Training' });
assert.equal(context.prereqStatus(classes.find(item => item.name === 'Arcanist')).ok, true, 'Arcanist is valid when Arcane Training is owned');

console.log('Class prerequisite audit: 8 assertions passed across 61 Classes.');
