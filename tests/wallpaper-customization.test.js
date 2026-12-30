const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = require('./helpers/app-source.js');
const { withCalls } = require('./helpers/app-functions.js');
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

test('a reduced picture is kept whole, or fills its size around its centre, and is never enlarged', () => {
  const frame = new Function(`${withCalls(['pictureFrame'])};return pictureFrame;`)(), portrait = { width: 1024, height: 1536 };
  assert.deepEqual(frame(portrait, 960, 540, false), { width: 360, height: 540, drawnWidth: 360, drawnHeight: 540, left: 0, top: 0 });
  // A portrait keeps the whole width of the banner of a Class: stretched afterwards, it would be blurred.
  assert.deepEqual(frame(portrait, 960, 540, true), { width: 960, height: 540, drawnWidth: 960, drawnHeight: 1440, left: 0, top: -450 });
  assert.deepEqual(frame({ width: 1920, height: 540 }, 960, 540, true), { width: 960, height: 540, drawnWidth: 1920, drawnHeight: 540, left: -480, top: 0 });
  assert.deepEqual(frame({ width: 300, height: 200 }, 960, 540, true), { width: 300, height: 200, drawnWidth: 300, drawnHeight: 200, left: 0, top: 0 });
});

test('wallpaper intensity spans 0–100%', () => {
  assert.match(html, /id=\"wallpaperIntensity\"[^>]*min=\"0\" max=\"100\"/);
});

test('bundled fonts are stored under assets and CSS references the new paths', () => {
  assert.match(css, /url\('assets\/fonts\/RobotoCondensed-Regular\.ttf'\)/);
  assert.equal(require('node:fs').existsSync(require('node:path').join(root, 'assets', 'fonts', 'RobotoCondensed-Regular.ttf')), true);
  assert.equal(require('node:fs').existsSync(require('node:path').join(root, 'fonts')), false);
});
