'use strict';

// Finds functions of the application by name, whatever their file and their order, so that a test can run them without a page.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const app = require('./app-source.js');

const lines = app.split('\n');
// Line of each function, constant or variable declared at the top level.
const declared = new Map();
lines.forEach((text, index) => {
  const found = text.match(/^(?:(?:async )?function|const|let) ([\w$]+)/);
  if (found) declared.set(found[1], index);
});
const isFunction = name => /^(?:async )?function /.test(lines[declared.get(name)]);

const isComplete = source => { try { new vm.Script(source); return true; } catch { return false; } };
const read = new Map();
// Source of one declaration: it ends with the first line that makes it valid JavaScript.
function declaration(name) {
  if (read.has(name)) return read.get(name);
  const start = declared.get(name);
  assert.ok(start !== undefined, `${name} is declared in the application`);
  let end = start + 1;
  while (end < lines.length && !isComplete(lines.slice(start, end).join('\n'))) end++;
  read.set(name, lines.slice(start, end).join('\n'));
  return read.get(name);
}

/* Source of the named declarations, with every function they call, directly or not.
 * given: the names that the test provides itself, which are left out with all that only they need. */
function withCalls(names, given = []) {
  const found = new Map(), waiting = [...names], provided = new Set(given);
  while (waiting.length) {
    const name = waiting.pop();
    if (found.has(name)) continue;
    const source = declaration(name);
    found.set(name, source);
    const called = new Set(source.match(/[\w$]+/g));
    waiting.push(...[...called].filter(word => declared.has(word) && isFunction(word) && !provided.has(word)));
  }
  return [...found.values()].join('\n');
}

module.exports = { declaration, withCalls };
