const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

assert.match(app, /featureEntryInvalid=type==='features'&&item&&\(requiredLevel\(item\)>state\.level\|\|\(!check\.ok&&!check\.unknown\)\|\|featureStatChoiceMissing\)/,
  'General Features only enter the red invalid state for confirmed failures');
assert.match(app, /featureEntryReview=type==='features'&&item&&!check\.ok&&check\.unknown/,
  'General Features distinguish manual-review states from confirmed failures');
assert.match(app, /classEntryReview\|\|featureEntryReview\?'needs-review'/,
  'General Feature manual-review state is represented on the card');
assert.match(app, /if\(b\.dataset\.featureAdd!==undefined\)[\s\S]*?state\.features\.push\(\{name:item\.name,featureId:item\.id,level:state\.level\}\)/,
  'General Features and Orders share one acquisition handler that does not block unmet prerequisites');
assert.match(app, /data-remove="\$\{type\}" data-index="\$\{i\}"/,
  'All acquired General Features, including Orders, share the same remove control');
assert.match(css, /\.general-features-panel \.entry-card\.is-invalid\{[^}]*border-color:#c66f6d!important/s,
  'Invalid General Feature and Order cards use the shared red state');
assert.match(css, /\.general-features-panel \.feature-category-panel/,
  'The shared catalogue presents category sections inside the parent panel');
assert.match(html, /id="featuresAddControl"[\s\S]*id="featuresList"/,
  'The acquisition control remains above the growing category list');
assert.doesNotMatch(html, /orders-panel|ordersPanel|ordersList/,
  'The standalone Orders panel has been removed');
console.log('Unified General Feature validation tests passed (9 assertions).');
