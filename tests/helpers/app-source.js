'use strict';

// Source of the application as one text, in the order the page loads it. Tests find its functions by name, whatever their file.
const fs = require('node:fs');
const path = require('node:path');
const { root, appScripts } = require('../../scripts/site-files.js');

module.exports = appScripts.map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
