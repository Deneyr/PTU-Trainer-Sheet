'use strict';

// What every rule of styles.css must respect, whatever it draws. The result on the screen is checked by layout.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync('styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '');
const page = css + require('./helpers/app-source.js') + fs.readFileSync('index.html', 'utf8');
const BREAKPOINTS = [1250, 1100, 900, 700, 620, 440, 380];
// A value of its own is only for the palette, and for what a colour identifies: a Type, a Class, a group of Edges or a Stat.
const COLOUR_DEFINITION = /^--(?:(?:black|white|slate|amber|red|green|teal|blue|violet)(?:-|$)|type|class-accent|edge-accent|stat)/;

test('colours come from the palette', () => {
  const declarations = [...css.matchAll(/([-\w]+)\s*:([^;{}]*)/g)].map(([, name, value]) => ({ name, value }));
  const own = declarations.filter(({ name, value }) => /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i.test(value) && !COLOUR_DEFINITION.test(name));
  assert.deepEqual(own.map(({ name, value }) => `${name}:${value}`), []);
});

// Besides the widths, one condition: a person who asked their system for less motion sees nothing that moves on its own.
const LESS_MOTION = '@media(prefers-reduced-motion:reduce)';
test('the layout changes at a short list of widths', () => {
  const widths = [...css.matchAll(/@media[^{]*/g)].map(([rule]) => rule.trim()).filter(rule => rule !== LESS_MOTION);
  assert.deepEqual(widths.filter(rule => !BREAKPOINTS.some(width => rule === `@media(max-width:${width}px)`)), []);
});

test('what moves on its own stops for a person who asked for less motion', () => {
  const looping = [...css.matchAll(/animation:[^;}]*infinite/g)];
  const stopped = css.slice(css.indexOf(LESS_MOTION));
  assert.ok(looping.length === 0 || (css.includes(LESS_MOTION) && /animation:none/.test(stopped)), 'an endless animation has a way to stop');
});

test('every variable is defined and used', () => {
  // app.js and index.html define some of them in a style attribute or with setProperty.
  const defined = new Set([...page.matchAll(/(--[a-z][\w-]*)['"]?\s*[:,]/g)].map(([, name]) => name)), used = new Set([...page.matchAll(/var\(\s*(--[\w-]+)/g)].map(([, name]) => name));
  assert.deepEqual([...used].filter(name => !defined.has(name)), []);
  const own = new Set([...css.matchAll(/(--[a-z][\w-]*)\s*:/g)].map(([, name]) => name));
  assert.deepEqual([...own].filter(name => !used.has(name)), []);
});

test('only what hides an element is !important', () => {
  // Elsewhere it cancels what a section declares without saying so, and the next rule needs one too to win.
  const important = [...css.matchAll(/([^{}]+)\{[^{}]*!important[^{}]*\}/g)].map(([, selector]) => selector.trim());
  assert.deepEqual(important, ['[hidden]', '.visually-hidden']);
});

test('the styles ask nothing from another site', () => {
  // The page would wait for it before it shows.
  assert.doesNotMatch(fs.readFileSync('styles.css', 'utf8'), /@import|url\(['"]?(?:https?:)?\/\//);
});
