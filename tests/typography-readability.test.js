const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = require('./helpers/app-source.js');
const html = fs.readFileSync('index.html', 'utf8');

test('the dice of a Skill have an explanation', () => {
  assert.match(app, /skill-dice[^>]*title="Roll this many d6 for the Skill Check"/);
  assert.doesNotMatch(html, /ROLL THE DISPLAYED d6 POOL FOR EACH SKILL CHECK/);
});

test('the section navigation comes right after the top bar', () => {
  assert.match(html, /<header class="topbar">[\s\S]*?<\/header>\s*<main class="shell">\s*<nav class="system-nav"/);
});
