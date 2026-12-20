'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = require('./helpers/app-source.js'), html = fs.readFileSync('index.html', 'utf8');
const source = app.slice(app.indexOf('const SHINY_LOGO='), app.indexOf('const WALLPAPER_KEY='));

test('the shiny logo replaces the default one once in 100 visits', () => {
  const [, normal] = html.match(/id="siteLogo" src="([^"]+)"/);
  const logoFor = value => {
    const logo = { src: normal };
    new Function('$', 'random', `${source}drawLogo(random);`)(() => logo, () => value);
    return logo.src;
  };
  const shown = Array.from({ length: 1000 }, (_, index) => logoFor(index / 1000)), shiny = shown.filter(src => src !== normal);
  assert.equal(shiny.length, 10);
  for (const file of [normal, shiny[0]]) assert.ok(fs.existsSync(file), file);
  assert.match(app, /^drawLogo\(\);$/m);
});
