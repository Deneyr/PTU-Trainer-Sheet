'use strict';

// The Trainer tab as it is drawn: Skill Matrix, Combat Stats, derived values, Hit Points and profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { declaration, withCalls } = require('./helpers/app-functions.js');

const window = {};
for (const file of ['catalog.js', ...fs.readdirSync('.').filter(name => name.endsWith('-engine.js'))]) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
const CONSTANTS = ['RANKS', 'SKILLS', 'STAT_NAMES', 'STAT_LABELS', 'RANK_SKILL_EDGES', 'RANK_EDGE_FIELDS', 'SKILL_EDGE_FIELDS', 'esc'];
const TESTED = ['renderSkills', 'renderStats', 'renderDerived', 'renderProfile'];
const ZERO_STATS = { HP: 0, Attack: 0, Defense: 0, 'Special Attack': 0, 'Special Defense': 0, Speed: 0 };

// Draws the tab for a Trainer. Returns the HTML or the text of each part of the page, by its id, and the page itself.
// skillRanks: those that its gear gives. gear: other effects of what it wears.
function draw({ level = 1, skillRanks = {}, gear = null, ...data } = {}) {
  const page = {};
  const element = id => page[id] ??= { innerHTML: '', textContent: '', value: '', style: { setProperty(name, value) { this[name] = value; } } };
  const skills = Object.fromEntries(window.PTU_CATALOG.skills.map(({ name }) => [name, 'Untrained']));
  const state = {
    level, statMilestones: {}, stats: { HP: 10, Attack: 5, Defense: 5, 'Special Attack': 5, 'Special Defense': 5, Speed: 5 }, classes: [], edges: [],
    features: [], pokemon: [], trainerMoves: [], equipmentCards: [], equipmentLoadout: gear ? { head: 'gear-1' } : {}, injuries: 0, ap: 5, hp: 100, ...data,
    skills: { ...skills, ...data.skills }
  };
  // The gear has its own tests: a Trainer without any here.
  const context = {
    state, window: { ...window }, rulesCatalog: window.PTU_CATALOG, $: element,
    equipmentEffects: () => ({ skillBonuses: [], skillRanks, given: [], evasion: 0, damageReduction: 0, ...(state.equipmentLoadout.head && gear) }), equipmentStatBonuses: () => ({ ...ZERO_STATS }),
    equippedGear: () => gear ? [{}] : [], weaponMoves: () => []
  };
  vm.runInNewContext(`${CONSTANTS.map(declaration).join('\n')};${withCalls(TESTED, Object.keys(context))};${TESTED.map(name => `${name}();`).join('')}`, context);
  const parts = Object.fromEntries(Object.entries(page).map(([id, { innerHTML, textContent }]) => [id, innerHTML || textContent]));
  return { ...parts, page, state };
}
const skillRow = (html, name) => html.slice(html.indexOf(`>${name}</button>`), html.indexOf('</div>\n </div>', html.indexOf(`>${name}</button>`)));
const readout = row => /skill-rank-readout"[^>]*>\s*([^<]*?)\s*<\/span>/.exec(row)[1];

test('a Skill shows its dice, the Rank that Skill Edges give in gold, and what Virtuoso makes it count as (Core p. 52)', () => {
  const edged = draw({ level: 2, skills: { Combat: 'Novice' }, edges: [{ name: 'Adept Skills', skillName: 'Combat' }] });
  const combat = skillRow(edged.skillsGrid, 'Combat');
  assert.match(combat, /skill-dice"[^>]*>4d6/);
  assert.equal(readout(combat), 'Adept');
  assert.equal([...combat.matchAll(/is-edge-boosted/g)].length, 1);
  assert.match(combat, /title="Adept · Granted by Skill Edge"/);
  assert.match(edged.skillsGrid, /<div class="skill-category-head"><span class="category-icon">◈<\/span>BODY<\/div>/);
  const virtuoso = draw({ level: 20, skills: { Combat: 'Master' }, edges: [{ name: 'Virtuoso', skillName: 'Combat' }] });
  const master = skillRow(virtuoso.skillsGrid, 'Combat');
  assert.equal(readout(master), 'Master · 8');
  assert.match(master, /title="Virtuoso: counts as Rank 8[^"]*Skill Checks still roll 6d6\."/);
  assert.match(master, /skill-dice"[^>]*>6d6</, 'the dice stay those of Master');
});

test('the Ranks of the gear come after those of the Edges, up to Master, in the dice too (decided by the user)', () => {
  const page = draw({ level: 2, skills: { Combat: 'Novice' }, edges: [{ name: 'Adept Skills', skillName: 'Combat' }], skillRanks: { Combat: 5, Stealth: 1 } });
  const combat = skillRow(page.skillsGrid, 'Combat'), stealth = skillRow(page.skillsGrid, 'Stealth');
  assert.deepEqual([...combat.matchAll(/skill-rank-segment ([a-z-]+)/g)].map(([, look]) => look), ['is-filled', 'is-filled', 'is-filled', 'is-edge-boosted', 'is-gear-boosted', 'is-gear-boosted']);
  assert.match(combat, /✦\+2<\/span> 6d6/, 'only the Ranks that count');
  assert.equal(readout(combat), 'Master');
  assert.match(stealth, /✦\+1<\/span> 3d6/);
  assert.match(stealth, /title="Novice · Given by equipped gear"/);
});

test('the base Ranks of the matrix are the Background, judged at every Level (Core p. 13, decided by the user)', () => {
  const background = { Combat: 'Adept', Focus: 'Novice', Guile: 'Pathetic', Charm: 'Pathetic', Stealth: 'Pathetic' };
  const start = draw({ skills: background });
  assert.match(start.skillCreationValidation, /^<strong>BACKGROUND SKILLS · VALID<\/strong>/);
  assert.equal(start.page.skillCreationValidation.className, 'skill-creation-validation is-valid');
  assert.match(draw().skillCreationValidation, /BACKGROUND SKILLS · INVALID/);
  assert.match(draw({ level: 2 }).skillCreationValidation, /BACKGROUND SKILLS · INVALID/);
  assert.match(draw({ level: 12, skills: { ...background, Combat: 'Expert' } }).skillCreationValidation, /No Skill may start above Adept/);
  assert.match(draw({ level: 12, skills: background }).skillCreationValidation, /BACKGROUND SKILLS · VALID/);
});

test('the Combat Stats count the points, and the milestones ask for their choice (Core pp. 15, 19)', () => {
  const start = draw({ stats: { HP: 12, Attack: 10, Defense: 5, 'Special Attack': 5, 'Special Defense': 6, Speed: 7 } });
  assert.equal(start.allocatedPoints, '10 / 10');
  assert.equal(start.allocationMessage, 'ALLOCATION COMPLETE');
  assert.equal(draw().allocationMessage, 'POINTS REMAINING: 10');
  const over = draw({ stats: { HP: 10, Attack: 11, Defense: 11, 'Special Attack': 5, 'Special Defense': 5, Speed: 5 } });
  assert.equal(over.allocationMessage, 'OVER ALLOCATED');
  assert.match(over.statsValidation, /2 point\(s\) over budget\./);
  assert.match(over.statsValidation, /Attack: allocation is outside the current per-stat limit of 5 additional points\./);
  const milestone = draw({ level: 5 });
  assert.match(milestone.statMilestoneControls, /LEVEL 5 BONUS[\s\S]*<select data-stat-milestone="5">[\s\S]*<option value="feature" >1 General Feature<\/option>/);
  assert.match(milestone.statsValidation, /Choose the Level 5 Trainer milestone bonus\./);
  assert.match(start.combatStats, /<label>SP. ATK<\/label>|<label>SP. ATTACK<\/label>/);
  assert.equal([...start.statRadar.matchAll(/<circle class="radar-dot"/g)].length, 6);
});

test('the derived values follow the example of the book (Core p. 16)', () => {
  const trainer = draw({ skills: { Athletics: 'Adept', Acrobatics: 'Novice' }, stats: { HP: 10, Attack: 5, Defense: 15, 'Special Attack': 5, 'Special Defense': 5, Speed: 5 } });
  assert.equal(trainer.capabilityPower, '5');
  const metric = id => new RegExp(`data-capability-rules="${id}"[^>]*>[^<]*</button></span><b>([^<]*)</b>`).exec(trainer.derivedGrid)[1];
  assert.deepEqual(['overland', 'swim', 'high-jump', 'long-jump', 'throwing-range'].map(metric), ['6', '3', '0m', '1m', '8m']);
  assert.deepEqual([...trainer.derivedGrid.matchAll(/derived-group-title">([^<]*)/g)].map(([, title]) => title), ['EVASION', 'MOVEMENT', 'RANGE']);
  assert.match(trainer.derivedGrid, /<span>Physical<\/span><b>\+3<\/b>/);
  assert.match(trainer.derivedGrid, />Throwing<\/button>/);
});

test('a figure that the gear worn changes is marked, and the others are not', () => {
  const { derivedGrid, capabilityPower, page, state } = draw({ gear: { damageReduction: 5, capabilityBonuses: { teleporter: 10, overland: 1, power: 1 } } });
  const marked = [...derivedGrid.matchAll(/<span>(?:<[^>]*>)?([^<]*)(?:<\/button>)?<\/span><b class="is-gear">✦ ([^<]*)/g)].map(([, name, value]) => `${name} ${value}`);
  assert.deepEqual(marked, ['Damage Reduction 5', 'Overland 6', 'Swim 3', 'Teleporter 10'], 'Teleporter is a Movement Capability (Core p. 223)');
  assert.deepEqual([capabilityPower, page.capabilityPower.className], ['✦ 5', 'is-gear']);
  assert.deepEqual(state.equipmentLoadout, { head: 'gear-1' }, 'the gear is still worn');
});

test('the Injuries lower the Hit Points that can be reached, shown beside the current ones (Core p. 250)', () => {
  const hurt = draw({ injuries: 2, hp: 40, ap: 9 });
  assert.deepEqual([hurt.state.hp, hurt.state.ap], [33, 5], 'brought back under the maximums');
  assert.deepEqual([hurt.hpLimitInline, hurt.page.hpValue.value, hurt.hpBaseLabel, hurt.injuryState], ['33', '33', 'BASE 42', '2 / 9']);
  assert.equal(hurt.page.hpValue.style['--hp-input-width'], 'calc(2ch + 10px)', 'the field is as wide as its number');
  assert.equal(hurt.page.hpInjurySegment.style.width, `${(42 - 33) / 42 * 100}%`);
  assert.deepEqual([hurt.apValue, hurt.profileAP], ['5 / 5', '5 / 5']);
});

test('the current Hit Points follow their maximum, up and down (decided by the user)', () => {
  // Level 1 with 10 HP: 42 Hit Points at most. Each point of HP is worth 3, and each Level 2 (Core p. 16).
  const after = trainer => { const { hp, hpMax } = draw(trainer).state; return [hp, hpMax]; };
  const stats = HP => ({ HP, Attack: 5, Defense: 5, 'Special Attack': 5, 'Special Defense': 5, Speed: 5 });
  assert.deepEqual(after({ hp: 42, hpMax: 42, stats: stats(15) }), [57, 57], 'unhurt, it stays so');
  assert.deepEqual(after({ hp: 30, hpMax: 42, level: 2 }), [32, 44], 'hurt, it gains as much');
  assert.deepEqual(after({ hp: 32, hpMax: 44 }), [30, 42], 'a point taken back heals nothing');
  assert.deepEqual(after({ hp: 1, hpMax: 60 }), [0, 42]);
  assert.deepEqual(after({ hp: 33, hpMax: 42, injuries: 1 }), [33, 42], 'an Injury changes no maximum');
  assert.deepEqual(after({ hp: 20, level: 3 }), [20, 46], 'a save from before keeps its Hit Points');
});

test('the profile tags the Features of each Class, once, after those chosen', () => {
  const { features, classes } = window.PTU_CATALOG, cls = classes.find(({ name }) => name === 'Ace Trainer');
  const root = features.find(({ name }) => name === cls.name), other = features.find(({ category }) => category === 'Training');
  const tags = html => [...html.matchAll(/summary-tag">([^<]*)/g)].map(([, name]) => name);
  const page = draw({ classes: [{ name: cls.name, classId: cls.id }], features: [{ name: other.name, featureId: other.id }] });
  assert.deepEqual(tags(page.hudFeatures), [other.name, root.name]);
  const bought = draw({ classes: [{ name: cls.name, classId: cls.id }], features: [{ name: root.name, featureId: root.id, classId: cls.id }] });
  assert.deepEqual(tags(bought.hudFeatures), [root.name], 'never twice');
  assert.equal(draw().hudFeatures, '<span class="summary-empty">NO FEATURES SELECTED</span>');
  assert.equal(page.classSubtitle, cls.name.toUpperCase());
  assert.match(draw({ avatarData: '"><script>' }).avatarPreview, /<img src="&quot;&gt;&lt;script&gt;" alt="Trainer portrait">/);
});

test('the prerequisites read the Rank that Skill Edges give', () => {
  assert.match(declaration('prerequisiteContext'), /skillRank:rank\b/);
});
