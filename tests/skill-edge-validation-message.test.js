const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const issueIndex = app.indexOf("const skillEdgeIssue=type==='edges'");
const levelIndex = app.indexOf('const levelWarning=', issueIndex);
assert.ok(issueIndex >= 0 && levelIndex > issueIndex,
  'Skill Edge engine issue is resolved before the generic level warning');

const validationBlock = app.slice(issueIndex, app.indexOf('let content=', levelIndex));
assert.match(validationBlock,
  /const skillEdgeLevelIssue=type==='edges'&&item\?\.category==='Skill'&&\/\\bTrainer Level\\b\/i\.test\(skillEdgeIssue\)/,
  'Only a Skill Edge engine message explicitly reporting Trainer Level suppresses the generic duplicate');
assert.match(validationBlock,
  /const levelWarning=item&&requiredLevel\(item\)>state\.level&&!skillEdgeLevelIssue/,
  'Generic Trainer Level warning remains available for other Edge categories and Skill Edge failures without an engine level message');

const skillCard = app.slice(app.indexOf("if(type==='edges'&&item.category==='Skill')"), app.indexOf("}else{\n    content=", app.indexOf("if(type==='edges'&&item.category==='Skill')")));
assert.match(skillCard, /\$\{skillEdgeIssue\?`<div class="skill-edge-invalid">\$\{esc\(skillEdgeIssue\)\}<\/div>`:''\}/,
  'The progression engine message remains visible on the Skill Edge card');
console.log('Skill Edge validation message tests passed (4 assertions).');
