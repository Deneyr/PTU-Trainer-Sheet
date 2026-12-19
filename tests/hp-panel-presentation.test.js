const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
if (/MAX WITH INJURIES|hpLimitLabel|hp-limit-label/.test(html + app)) {
  throw new Error('Redundant MAX WITH INJURIES label/reference remains');
}
if (!/id="hpLimitInline"/.test(html) || !/\$\('hpLimitInline'\)\.textContent=String\(hpMax\)/.test(app)) {
  throw new Error('Injury-adjusted maximum must remain beside current HP');
}
console.log('HP panel presentation tests passed');



assert.match(html, /class="hp-value-group"[\s\S]*?class="hp-separator">\//);
console.log('HP value spacing tests passed');

assert.match(app, /function fitHpInput\(\)[\s\S]*?--hp-input-width/);
assert.match(app, /hpValue'\)\.value=String\(state\.hp\)[\s\S]*?fitHpInput\(\)/);
assert.match(app, /if\(e\.target\.id==='hpValue'\)\{fitHpInput\(\)/);
console.log('HP input content-width tests passed');
