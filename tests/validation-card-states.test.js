const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');

assert.match(app, /featureEntryInvalid=type==='features'&&item&&\(requiredLevel\(item\)>state\.level\|\|\(!check\.ok&&!check\.unknown\)\|\|featureStatChoiceMissing\)/,
  'General Features only enter the red invalid state for confirmed failures');
assert.match(app, /featureEntryReview=type==='features'&&item&&!check\.ok&&check\.unknown/,
  'General Features distinguish manual-review states from confirmed failures');
assert.match(app, /classEntryReview\|\|featureEntryReview\?'needs-review'/,
  'General Feature manual-review state is represented on the card');
assert.match(app, /const invalid=owned&&\(!levelOk\|\|\(!prereq\.ok&&!manualReview\)\)/,
  'An acquired Order is invalid only for a confirmed level or prerequisite failure');
assert.match(app, /class="order-card \$\{owned\?'is-owned':''\}[^`]*\$\{invalid\?'is-invalid':''\}/,
  'Order card receives the invalid state class');
assert.match(app, /order-validation-alert/,
  'Acquired Orders render a validation reason');
assert.match(css, /\.general-features-panel \.entry-card\.is-invalid\s*\{[^}]*border:2px solid #e36a68[^}]*background:linear-gradient\(135deg,#49363b,#332f38\)/s,
  'Invalid General Feature cards use red border and red-tinted background');
assert.match(css, /\.orders-panel \.order-card\.is-invalid\s*\{[^}]*border:2px solid #e36a68[^}]*background:linear-gradient\(135deg,#49363b,#332f38\)/s,
  'Invalid Order cards use red border and red-tinted background');
assert.match(css, /\.order-validation-alert\s*\{[^}]*background:linear-gradient\(100deg,#512f35,#392d34\)/s,
  'Order validation reasons use the red alert treatment');
assert.match(app, /data-order-add="\$\{esc\(item\.id\)\}" title="Add order"/,
  'Orders remain addable even when prerequisites or level requirements are not met');
assert.doesNotMatch(app, /data-order-add=\"\\$\{esc\(item\.id\)\}\"[^>]*disabled/,
  'Order acquisition controls are never disabled by validation');
assert.match(app, /if\(b\.dataset\.orderAdd\)\{const item=listFeature\(b\.dataset\.orderAdd\);if\(item&&isOrderFeature\(item\)&&!state\.features\.some\(f=>f\.featureId===item\.id\|\|String\(f\.name\|\|''\)\.toLowerCase\(\)===item\.name\.toLowerCase\(\)\)\)\{state\.features\.push/,
  'Order acquisition handler no longer blocks unmet prerequisites');
assert.match(css, /\.dashboard\[data-active-tab=\"trainerClasses\"\] \.general-features-panel \.entry-card\.is-invalid,\s*\.dashboard\[data-active-tab=\"trainerClasses\"\] \.general-features-panel \.entry-card\.is-invalid:hover,\s*\.dashboard\[data-active-tab=\"trainerClasses\"\] \.orders-panel \.order-card\.is-invalid,\s*\.dashboard\[data-active-tab=\"trainerClasses\"\] \.orders-panel \.order-card\.is-invalid:hover\s*\{[^}]*background:linear-gradient\(135deg,#49363b,#332f38\)!important/s,
  'Red invalid card surface overrides trainer theme and hover styles');
console.log('Validation card state tests passed (13 assertions).');
