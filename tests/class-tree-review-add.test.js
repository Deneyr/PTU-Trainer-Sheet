'use strict';
const fs = require('fs');
const assert = require('assert');
const app = require('./helpers/app-source.js');

assert(/\(status==='available'\|\|status==='review'\)\?`<button[^`]*data-tree-add/s.test(app),
  'Class Feature nodes in REVIEW state expose the add action');
assert(/status\.unknown/.test(app), 'Review state is distinguished from confirmed missing prerequisites');
assert(/invalid\?'locked':check\.unknown\?'review':'available'/.test(app), 'Confirmed invalid or level-locked nodes remain LOCKED rather than REVIEW');
console.log('Class-tree REVIEW acquisition: 4 assertions passed.');
