const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('both layouts of the Class tree use the same node size, and the dice have an explanation', () => {
  assert.equal((app.match(/const nodeW=184,nodeH=156,gapX=44,gapY=18,padX=22,padY=24;/g) || []).length, 2);
  assert.match(app, /skill-dice[^>]*title="Roll this many d6 for the Skill Check"/);
  assert.doesNotMatch(html, /ROLL THE DISPLAYED d6 POOL FOR EACH SKILL CHECK/);
});

test('the section navigation comes right after the top bar', () => {
  assert.match(html, /<header class="topbar">[\s\S]*?<\/header>\s*<main class="shell">\s*<nav class="system-nav"/);
});
