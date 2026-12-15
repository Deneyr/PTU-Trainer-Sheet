const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

test('wallpaper customization is exposed through a dedicated dialog', () => {
  assert.match(html, /id="wallpaperBtn"/);
  assert.match(html, /id="wallpaperDialog"/);
  assert.match(html, /id="wallpaperInput"[^>]*accept="image\/\*"/);
  assert.match(html, /id="wallpaperPreview"/);
  assert.match(html, /id="wallpaperIntensity"/);
  assert.match(html, /id="wallpaperReset"/);
});

test('wallpaper is resized, compressed and persisted locally, separately from trainer data', () => {
  assert.match(js, /ptu-trainer-wallpaper-v1/);
  assert.match(js, /createImageBitmap\(file\)/);
  assert.match(js, /compressImage\(file,1920,1400\)/);
  assert.match(js, /toDataURL\('image\/webp',\.76\)/);
  assert.match(js, /localStorage\.setItem\(WALLPAPER_KEY/);
  assert.match(js, /localStorage\.removeItem\(WALLPAPER_KEY\)/);
  assert.match(js, /loadWallpaper\(\)/);
});

test('wallpaper styling layers a restrained dark gradient above the selected image', () => {
  assert.match(css, /body::before[^}]*var\(--user-wallpaper,none\)/s);
  assert.match(css, /body::after[^}]*linear-gradient/s);
  assert.match(css, /backdrop-filter:blur\(14px\)/);
  assert.match(css, /\.wallpaper-dialog::backdrop/);
});

test('wallpaper intensity spans 0–100% and preserves a saved zero value', () => {
  assert.match(html, /id=\"wallpaperIntensity\"[^>]*min=\"0\" max=\"100\"/);
  assert.match(js, /Math\.max\(0,Math\.min\(100,/);
  assert.match(js, /Number\.isFinite\(Number\(saved\.opacity\)\)\?Number\(saved\.opacity\):80/);
});

test('wallpaper defaults to 80% while preserving a saved intensity', () => {
  assert.match(js, /opacity:80/);
  assert.match(js, /Number\.isFinite\(Number\(saved\.opacity\)\)\?Number\(saved\.opacity\):80/);
  assert.match(js, /Number\.isFinite\(rawOpacity\)\?rawOpacity:80/);
});

test('bundled fonts are stored under assets and CSS references the new paths', () => {
  assert.match(css, /url\('assets\/fonts\/RobotoCondensed-Regular\.ttf'\)/);
  assert.equal(require('node:fs').existsSync(require('node:path').join(root, 'assets', 'fonts', 'RobotoCondensed-Regular.ttf')), true);
  assert.equal(require('node:fs').existsSync(require('node:path').join(root, 'fonts')), false);
});
