'use strict';

/* Writes assets/icons/icons.js, the icons that data/icons.yaml names: window.PTU_ICONS = {
 *   interface, edgeCategories, skills, edges, featureCategories, features, classGroups, classes, classFeatures, gearCategories, weapons, gear:
 *   itemCategories, itemSections, items, noteCategories: {id: name of its drawing},
 *   gallery: the names that the player can choose from for a gear card,
 *   drawings: {name: the path of its SVG, in a square of 512},
 *   authors: who drew them, as their licence asks (CC BY 3.0) }
 * Only a drawing that the file doesn't have yet is downloaded from game-icons.net. The site itself never asks for one. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parse } = require('yaml');

const root = path.resolve(__dirname, '..');
const FILE = 'assets/icons/icons.js';
const SOURCE = 'https://raw.githubusercontent.com/game-icons/icons/master';
const GROUPS = ['interface', 'edgeCategories', 'skills', 'edges', 'featureCategories', 'features', 'classGroups', 'classes', 'classFeatures', 'gearCategories', 'weapons', 'gear', 'itemCategories', 'itemSections', 'items', 'noteCategories'];
// The black square behind every drawing of the collection.
const BACKGROUND = /^M0 0h512v512H0z$/i;

const nameOf = address => address.split('/')[1];

// What the sheet needs besides the drawings, from data/icons.yaml. addresses: each icon once, as author/name.
function readIcons() {
  const data = parse(fs.readFileSync(path.join(root, 'data/icons.yaml'), 'utf8'));
  const addresses = [...new Set([...GROUPS, 'gallery'].flatMap(group => Object.values(data[group])))].sort();
  const names = addresses.map(nameOf), twice = names.filter((name, index) => names.indexOf(name) !== index);
  if (twice.length) throw new Error(`icons.yaml: two authors have an icon named ${twice.join(', ')}`);
  const groups = Object.fromEntries(GROUPS.map(group => [group, Object.fromEntries(Object.entries(data[group]).map(([id, address]) => [id, nameOf(address)]))]));
  return { addresses, groups, gallery: data.gallery.map(nameOf), authors: [...new Set(addresses.map(address => address.split('/')[0]))] };
}

function readBuilt() {
  const window = {};
  if (fs.existsSync(path.join(root, FILE))) vm.runInNewContext(fs.readFileSync(path.join(root, FILE), 'utf8'), { window });
  return window.PTU_ICONS;
}

async function download(address) {
  const response = await fetch(`${SOURCE}/${address}.svg`);
  if (!response.ok) throw new Error(`game-icons.net has no ${address}`);
  const svg = await response.text();
  if (/transform=/.test(svg)) throw new Error(`${address} has a transformation: choose another one`);
  return [...svg.matchAll(/ d="([^"]+)"/g)].map(([, drawing]) => drawing).filter(drawing => !BACKGROUND.test(drawing)).join('');
}

async function build() {
  const { addresses, groups, gallery, authors } = readIcons(), known = readBuilt()?.drawings || {};
  const drawings = Object.fromEntries(await Promise.all(addresses.map(async address => [nameOf(address), known[nameOf(address)] || await download(address)])));
  fs.mkdirSync(path.dirname(path.join(root, FILE)), { recursive: true });
  const json = JSON.stringify({ ...groups, gallery, authors, drawings }, null, 1);
  fs.writeFileSync(path.join(root, FILE), `/* Generated from data/icons.yaml by scripts/build-icons.js. Icons of https://game-icons.net, CC BY 3.0. Do not edit. */\nwindow.PTU_ICONS = ${json};\n`);
  console.log(`${addresses.length} icons by ${authors.join(', ')}.`);
}

if (require.main === module) build().catch(error => { console.error(error.message); process.exitCode = 1; });

module.exports = { readIcons, readBuilt };
