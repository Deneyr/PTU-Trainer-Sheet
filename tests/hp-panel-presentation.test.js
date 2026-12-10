const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
if (/MAX WITH INJURIES|hpLimitLabel|hp-limit-label/.test(html + app + css)) {
  throw new Error('Redundant MAX WITH INJURIES label/reference remains');
}
if (!/id="hpLimitInline"/.test(html) || !/\$\('hpLimitInline'\)\.textContent=String\(hpMax\)/.test(app)) {
  throw new Error('Injury-adjusted maximum must remain beside current HP');
}
if (!/hp-summary-compact input\.hp-current-input::-webkit-inner-spin-button/.test(css) || !/appearance:textfield/.test(css)) {
  throw new Error('Native number spinners are not hidden');
}
console.log('HP panel presentation tests passed');

assert.match(css, /input\.hp-current-input\{[^}]*border:0!important/);
assert.match(css, /input\.hp-current-input\{[^}]*box-shadow:none!important/);


assert.match(html, /class="hp-value-group"[\s\S]*?class="hp-separator">\//);
assert.match(css, /hp-value-group\{display:inline-flex;align-items:center;justify-content:center;gap:5px/);
console.log('HP value spacing tests passed');

assert.match(app, /function fitHpInput\(\)[\s\S]*?--hp-input-width/);
assert.match(app, /hpValue'\)\.value=String\(state\.hp\)[\s\S]*?fitHpInput\(\)/);
assert.match(app, /if\(e\.target\.id==='hpValue'\)\{fitHpInput\(\)/);
assert.match(css, /hp-current-input\{width:var\(--hp-input-width,calc\(1ch \+ 10px\)\)!important/);
console.log('HP input content-width tests passed');
