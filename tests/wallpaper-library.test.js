const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const manifest = fs.readFileSync(path.join(root, 'assets', 'backgrounds', 'manifest.js'), 'utf8');
const guide = fs.readFileSync(path.join(root, 'assets', 'backgrounds', 'README.md'), 'utf8');

test('background library manifest loads before the application', () => {
  assert.match(html, /assets\/backgrounds\/manifest\.js/);
  assert.ok(html.indexOf('assets/backgrounds/manifest.js') < html.indexOf('app.js'));
  assert.match(manifest, /window\.PTU_BACKGROUNDS\s*=/);
});

test('wallpaper picker has a searchable built-in gallery', () => {
  assert.match(html, /id="wallpaperSearch"/);
  assert.match(html, /id="wallpaperGallery"/);
  assert.match(js, /wallpaperCatalog\.filter/);
  assert.match(js, /item\.name,item\.category/);
  assert.match(js, /imagePath:item\.src/);
});

test('bundled background paths persist while personal image import remains compatible', () => {
  assert.match(js, /const imagePath=typeof saved\.imagePath==='string'\?saved\.imagePath:''/);
  assert.match(js, /wallpaper\.imagePath=''/);
  assert.match(js, /wallpaper\.dataUrl\|\|wallpaper\.imagePath/);
  assert.match(guide, /manifest\.js/);
  assert.ok(fs.existsSync(path.join(root, 'assets', 'backgrounds')));
  assert.match(guide, /directly in this folder/);
  for (const folder of ['landscape', 'portrait', 'abstract']) {
    assert.equal(fs.existsSync(path.join(root, 'assets', 'backgrounds', folder)), false, 'The library stays flat without category subfolders');
  }
});


test('manifest default wallpaper is used on first launch and reset', () => {
  assert.match(manifest, /src:\s*'assets\/backgrounds\/background\.webp'/);
  assert.match(manifest, /default:\s*true/);
  assert.match(js, /find\(item=>item\.default===true\)/);
  assert.match(js, /imagePath:defaultWallpaperPath,opacity:80/);
  assert.match(js, /imagePath:dataUrl\?'':bundledWallpaperPath\(imagePath\)/);
});

test('wallpaper reset restores the bundled default without overwriting existing saved choices', () => {
  assert.match(js, /wallpaper=\{dataUrl:'',imagePath:defaultWallpaperPath,opacity:80\}/);
  assert.match(js, /localStorage\.removeItem\(WALLPAPER_KEY\)/);
});

test('a saved wallpaper follows its file when the format changes', () => {
  const source = js.slice(js.indexOf('function bundledWallpaperPath('), js.indexOf('function loadWallpaper('));
  const pathOf = new Function('wallpaperCatalog', 'defaultWallpaperPath', `${source}return bundledWallpaperPath;`)(
    [{ src: 'assets/backgrounds/background.webp' }, { src: 'assets/backgrounds/aurora.webp' }], 'assets/backgrounds/background.webp');
  assert.equal(pathOf('assets/backgrounds/aurora.png'), 'assets/backgrounds/aurora.webp');
  assert.equal(pathOf('assets/backgrounds/aurora.webp'), 'assets/backgrounds/aurora.webp');
  for (const gone of ['assets/backgrounds/gone.png', '']) assert.equal(pathOf(gone), 'assets/backgrounds/background.webp');
});
