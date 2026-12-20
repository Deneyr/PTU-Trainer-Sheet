const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=require('./helpers/app-source.js');
assert.match(app,/data-skill-rank="\$\{esc\(name\)\}" data-rank-index="\$\{index\}"/,'each rank compartment is an interactive rank target');
assert.match(app,/class="skill-rank-readout"/,'the selected base rank is displayed as a readout');
assert.doesNotMatch(app,/data-skill="\$\{esc\(name\)\}"[^`]*<select/,'the old editable Skill-rank combo box is removed');
assert.match(app,/delete edge\.level/,'legacy Edge acquisition-level values are discarded on load/import');
assert.doesNotMatch(app,/data-key="level"|>LVL</,'no entry of the build asks for its acquisition level');
console.log('Skill rank UI: 5 assertions passed.');
