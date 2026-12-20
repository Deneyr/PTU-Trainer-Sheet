'use strict';

// A line that fits on the screen can be read and reviewed. TECHNICAL_DEBT.md holds the plan for the files still to split.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const { appScripts } = require('../scripts/site-files.js');

const LIMIT = 150;
const TO_SPLIT = [
  'app/state.js',
  'app/lookups.js',
  'app/wallpaper.js',
  'app/trainer-elements.js',
  'app/trainer-values.js',
  'app/trainer.js',
  'app/class-tree.js',
  'app/species.js',
  'app/rules.js',
  'app/inventory.js',
  'app/equipment/board.js',
  'app/equipment/layout-editor.js',
  'app/equipment/cards.js',
  'app/equipment/editor.js',
  'app/equipment/moves.js',
  'app/pokemon/view.js',
  'app/pokemon/art.js',
  'app/pokemon/party.js',
  'app/pokemon/form.js',
  'app/pokemon/learn.js',
  'app/pokemon/poke-edges.js',
  'app/pokemon/features.js',
  'app/pokemon/growth.js',
  'app/pokemon/training.js',
  'app/pokemon/eggs.js',
  'app/pokemon/capture.js'
];

test('the lines of the application are short', () => {
  const hasLongLine = file => fs.readFileSync(file, 'utf8').split('\n').some(line => line.length > LIMIT);
  assert.deepEqual(appScripts.filter(hasLongLine), appScripts.filter(file => TO_SPLIT.includes(file)), 'a file that is done leaves the list');
});
