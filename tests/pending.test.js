'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadCatalog } = require('../scripts/build-catalog.js');

// Every rules version counts, drafts included: the base in full, and the conditions that the patches bring.
const { relations, versions } = loadCatalog(undefined, { drafts: true });

test('PENDING.md lists exactly the prerequisites left to manual review', () => {
  const manual = new Set();
  const collect = value => {
    if (!value || typeof value !== 'object') return;
    if (typeof value.manual === 'string') manual.add(value.manual);
    Object.values(value).forEach(collect);
  };
  collect([relations.requires, relations.requiresByRank, versions]);
  const sections = fs.readFileSync('PENDING.md', 'utf8').split(/^## /m).slice(1).join('');
  const quoted = new Set([...sections.matchAll(/`([^`]+)`/g)].map(match => match[1]));
  for (const text of manual) assert.ok(quoted.has(text), `add "${text}" to PENDING.md, under what unblocks it`);
  // Quoted field names are lowercase; a prerequisite starts with a capital or a number.
  for (const text of quoted) if (/^[A-Z0-9]/.test(text)) assert.ok(manual.has(text), `"${text}" is now checked: remove it from PENDING.md`);
});
