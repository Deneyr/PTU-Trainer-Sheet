'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('GitHub Pages workflow validates pull requests and deploys main only', () => {
  const workflow = read('.github/workflows/pages.yml');
  assert.match(workflow, /pull_request:\s*\n\s*branches:\s*\[main\]/);
  assert.match(workflow, /push:\s*\n\s*branches:\s*\[main\]/);
  assert.match(workflow, /needs:\s*validate/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /actions\/upload-pages-artifact@v3/);
  assert.match(workflow, /include-hidden-files: true/);
  assert.match(workflow, /actions\/deploy-pages@v4/);
});

test('Pages build contains only runtime files and preserves relative asset paths', () => {
  const result = spawnSync(process.execPath, ['scripts/build-pages.js'], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const output = path.join(root, 'dist');
  for (const file of [
    'index.html', 'styles.css', 'app.js', 'catalog.js', 'version-engine.js',
    'prerequisite-engine.js', 'skill-edge-engine.js', 'skill-creation-engine.js',
    'equipment-engine.js', 'capability-engine.js',
    'assets/backgrounds/manifest.js',
    'assets/fonts/RobotoCondensed-Regular.ttf', '.nojekyll'
  ]) {
    assert.ok(fs.existsSync(path.join(output, file)), `missing published file: ${file}`);
  }
  assert.ok(!fs.existsSync(path.join(output, 'tests')),
    'test sources should not be included in the published site');
  assert.ok(!fs.existsSync(path.join(output, 'catalog.json')),
    'unused source catalogue JSON should not be included in the published site');

  const html = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
  assert.match(html, /href="styles\.css"/);
  assert.match(html, /src="assets\/backgrounds\/manifest\.js"/);
  assert.match(html, /src="skill-creation-engine\.js"/);
  assert.match(html, /src="equipment-engine\.js"/);
  const css = fs.readFileSync(path.join(output, 'styles.css'), 'utf8');
  assert.match(css, /url\('assets\/fonts\/RobotoCondensed-Regular\.ttf'\)/);
});
