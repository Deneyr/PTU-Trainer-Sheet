'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const files = [
  'index.html',
  'styles.css',
  'app.js',
  'catalog.js',
  'version-engine.js',
  'prerequisite-engine.js',
  'skill-edge-engine.js',
  'skill-creation-engine.js',
  'equipment-engine.js',
  'capability-engine.js',
  'progression-engine.js',
  'specialization-engine.js',
  'feature-engine.js',
  'item-engine.js',
  'pokemon-engine.js',
  'capture-engine.js'
];

function copyRequiredFile(relativePath) {
  const source = path.join(root, relativePath);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) {
    throw new Error(`Required GitHub Pages file is missing: ${relativePath}`);
  }
  const destination = path.join(output, relativePath);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

for (const file of files) copyRequiredFile(file);

const assets = path.join(root, 'assets');
if (!fs.existsSync(assets) || !fs.statSync(assets).isDirectory()) {
  throw new Error('Required assets/ directory is missing.');
}
fs.cpSync(assets, path.join(output, 'assets'), { recursive: true });
fs.copyFileSync(path.join(root, '.nojekyll'), path.join(output, '.nojekyll'));

// Fail early if the published entry point references a missing local file.
const html = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
const localReferences = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
  .map(match => match[1])
  .filter(value => !/^(?:[a-z]+:|#|\/\/)/i.test(value));
for (const reference of localReferences) {
  const pathname = reference.split(/[?#]/, 1)[0];
  if (pathname && !fs.existsSync(path.join(output, pathname))) {
    throw new Error(`GitHub Pages output is missing ${reference}, referenced by index.html`);
  }
}

console.log(`GitHub Pages site prepared in ${path.relative(root, output)}/`);
