'use strict';

// Reads every script of the site and of scripts/ without running it, and stops at the first one that isn't valid JavaScript.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');
const { root, scripts } = require('./site-files.js');

// The browser reads these as classic scripts, which is also what vm.Script does.
for (const file of scripts) new vm.Script(fs.readFileSync(path.join(root, file), 'utf8'), { filename: file });

const tools = fs.readdirSync(__dirname, { recursive: true }).filter(file => file.endsWith('.js'));
for (const file of tools) {
  const { status } = spawnSync(process.execPath, ['--check', path.join(__dirname, file)], { stdio: 'inherit' });
  if (status) process.exit(status);
}
console.log(`${scripts.length} scripts of the site and ${tools.length} tools are valid.`);
