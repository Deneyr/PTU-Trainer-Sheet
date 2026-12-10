'use strict';
const fs = require('fs');
const assert = require('assert');
const app = fs.readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8');

assert(/\(status==='available'\|\|status==='review'\)\?`<button[^`]*data-tree-add/s.test(app),
  'Class Feature nodes in REVIEW state expose the add action');
assert(/requiredLevel\(feature\)<=state\.level&&\(status\.ok\|\|status\.unknown\)/.test(app),
  'Class Feature acquisition permits unresolved/manual-review prerequisites while preserving Trainer Level checks');
assert(/status\.unknown/.test(app), 'Review state is distinguished from confirmed missing prerequisites');
assert(/invalid\?'locked':\(check\.unknown\|\|node\.fieldStudy\)\?'review':'available'/.test(app), 'Confirmed invalid or level-locked nodes remain LOCKED rather than REVIEW');
console.log('Class-tree REVIEW acquisition: 4 assertions passed.');
