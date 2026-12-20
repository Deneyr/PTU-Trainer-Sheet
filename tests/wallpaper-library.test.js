const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const manifest = fs.readFileSync(path.join(root, 'assets', 'backgrounds', 'manifest.js'), 'utf8');
const guide = fs.readFileSync(path.join(root, 'assets', 'backgrounds', 'README.md'), 'utf8');

test('background library manifest loads before the application', () => {
  assert.match(html, /assets\/backgrounds\/manifest\.js/);
  assert.ok(html.indexOf('assets/backgrounds/manifest.js') < html.indexOf('src="app/'));
  assert.match(manifest, /window\.PTU_BACKGROUNDS\s*=/);
});

test('the wallpaper window has a search and a gallery', () => {
  assert.match(html, /id="wallpaperSearch"/);
  assert.match(html, /id="wallpaperGallery"/);
});

test('the library is one flat folder, described in its guide', () => {
  assert.match(guide, /manifest\.js/);
  assert.ok(fs.existsSync(path.join(root, 'assets', 'backgrounds')));
  assert.match(guide, /directly in this folder/);
  for (const folder of ['landscape', 'portrait', 'abstract']) {
    assert.equal(fs.existsSync(path.join(root, 'assets', 'backgrounds', folder)), false, 'The library stays flat without category subfolders');
  }
});


test('the manifest names the default wallpaper', () => {
  assert.match(manifest, /src:\s*'assets\/backgrounds\/background\.webp'/);
  assert.match(manifest, /default:\s*true/);
});
