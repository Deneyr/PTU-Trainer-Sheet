'use strict';

// The background image: what is saved, what comes back, and what the window shows.
const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const { declaration, withCalls } = require('./helpers/app-functions.js');

const LIBRARY = [
  { name: 'Default', category: 'LANDSCAPE', src: 'assets/backgrounds/background.webp', default: true },
  { name: 'Aurora', category: 'SKY', tags: ['night'], src: 'assets/backgrounds/aurora.webp' }
];
const TESTED = ['loadWallpaper', 'chooseWallpaper', 'setWallpaperOpacity', 'resetWallpaper', 'renderWallpaperCatalog'];

// A page with the elements of the window. saved: what the browser holds under the key of the wallpaper.
function page(saved) {
  const storage = new Map(saved === undefined ? [] : [['ptu-trainer-wallpaper-v1', JSON.stringify(saved)]]);
  const style = new Map(), elements = {};
  const element = () => ({
    style: {}, dataset: {}, hidden: false, value: '', textContent: '', children: [], classList: { toggle() {} },
    setAttribute() {}, addEventListener(kind, listener) { this.listener = listener; }, replaceChildren(...children) { this.children = children; }
  });
  const context = {
    window: { PTU_BACKGROUNDS: LIBRARY }, $: id => (elements[id] ??= element()), clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
    esc: text => String(text), alert() {},
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    document: {
      documentElement: { style: { setProperty: (name, value) => style.set(name, value), removeProperty: name => style.delete(name) } },
      querySelectorAll: () => [], createElement: element
    }
  };
  const constants = ['WALLPAPER_KEY', 'wallpaperCatalog', 'defaultWallpaper', 'defaultWallpaperPath'].map(declaration).join('\n');
  vm.runInNewContext(`${constants}\n${withCalls(TESTED, Object.keys(context))}\nlet wallpaper=defaultLook();this.look=()=>wallpaper;`, context);
  const stored = () => JSON.parse(storage.get('ptu-trainer-wallpaper-v1') ?? 'null');
  return { ...context, style, elements, stored };
}

test('the default wallpaper of the manifest is shown at 80% on a first visit', () => {
  const site = page();
  site.loadWallpaper();
  assert.deepEqual({ ...site.look() }, { dataUrl: '', imagePath: 'assets/backgrounds/background.webp', opacity: 80 });
  assert.equal(site.style.get('--wallpaper-opacity'), '0.8');
  assert.equal(site.style.get('--user-wallpaper'), 'url("assets/backgrounds/background.webp")');
  assert.equal(site.elements.wallpaperIntensityValue.textContent, '80%');
});

test('a saved intensity is kept, even at zero, and kept within 0–100%', () => {
  for (const [saved, shown] of [[0, '0'], [35, '0.35'], [250, '1'], ['nothing', '0.8']]) {
    const site = page({ imagePath: 'assets/backgrounds/aurora.webp', opacity: saved });
    site.loadWallpaper();
    assert.equal(site.style.get('--wallpaper-opacity'), shown, String(saved));
  }
  const site = page();
  site.loadWallpaper();
  site.setWallpaperOpacity('40');
  assert.equal(site.stored().opacity, 40);
});

test('an image of the player hides the bundled one, and a bundled one follows its file', () => {
  const own = page({ dataUrl: 'data:image/webp;base64,AAAA', imagePath: 'assets/backgrounds/aurora.webp', opacity: 60 });
  own.loadWallpaper();
  assert.deepEqual({ ...own.look() }, { dataUrl: 'data:image/webp;base64,AAAA', imagePath: '', opacity: 60 });
  const renamed = page({ imagePath: 'assets/backgrounds/aurora.png', opacity: 60 });
  renamed.loadWallpaper();
  assert.equal(renamed.look().imagePath, 'assets/backgrounds/aurora.webp');
  const broken = page();
  broken.localStorage.setItem('ptu-trainer-wallpaper-v1', '{broken');
  broken.loadWallpaper();
  assert.equal(broken.look().imagePath, 'assets/backgrounds/background.webp', 'a broken save gives the default');
});

test('the gallery is searched by name, category and tag, and a card chooses its image', () => {
  const site = page({ dataUrl: 'data:image/webp;base64,AAAA', opacity: 50 });
  site.loadWallpaper();
  const shown = query => { site.renderWallpaperCatalog(query); return site.elements.wallpaperGallery.children.map(card => card.dataset.wallpaperPath); };
  assert.equal(shown('').length, 2);
  assert.deepEqual(shown('NIGHT'), ['assets/backgrounds/aurora.webp']);
  assert.deepEqual(shown('sky'), ['assets/backgrounds/aurora.webp']);
  assert.deepEqual(shown('nothing'), []);
  assert.equal(site.elements.wallpaperGalleryEmpty.hidden, false);
  assert.equal(site.elements.wallpaperGalleryEmpty.textContent, 'NO MATCHING BACKGROUNDS');
  shown('aurora')[0];
  site.elements.wallpaperGallery.children[0].listener();
  assert.deepEqual(site.stored(), { dataUrl: '', imagePath: 'assets/backgrounds/aurora.webp', opacity: 50 }, 'the intensity stays');
});

test('reset brings back the default and forgets the saved choice', () => {
  const site = page({ imagePath: 'assets/backgrounds/aurora.webp', opacity: 10 });
  site.loadWallpaper();
  site.resetWallpaper();
  assert.deepEqual({ ...site.look() }, { dataUrl: '', imagePath: 'assets/backgrounds/background.webp', opacity: 80 });
  assert.equal(site.stored(), null);
});
