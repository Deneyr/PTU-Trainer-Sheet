'use strict';

// The scripts of the site, read from index.html: the only place to add one.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
// In the order they are loaded.
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(([, file]) => file);
// State, rendering and events: everything but the data and the engines.
const appScripts = scripts.filter(file => /^app(?:\.js$|\/)/.test(file));

module.exports = { root, scripts, appScripts };
