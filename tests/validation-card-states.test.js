const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

assert.match(html, /id="featuresAddControl"[\s\S]*id="featuresList"/,
  'The acquisition control remains above the growing category list');
assert.doesNotMatch(html, /orders-panel|ordersPanel|ordersList/,
  'The standalone Orders panel has been removed');
console.log('Unified General Feature validation tests passed.');
