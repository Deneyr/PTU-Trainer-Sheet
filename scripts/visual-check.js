'use strict';

/* Compares the look and the speed of the site before and after a change.
 *
 *   npm run visual:save        takes the reference, before the change
 *   npm run visual             takes the same screenshots again and lists what differs
 *   npm run visual -- edges    only the scenes whose name has this text
 *
 * Everything goes to .visual/ (git-ignored): the screenshots depend on the fonts and the graphics card of this machine.
 * The result is .visual/index.html, with both pictures of each difference. */
const fs = require('node:fs');
const path = require('node:path');
const { scripts } = require('./site-files.js');
const { openSite } = require('./visual/browser.js');
const { compare } = require('./visual/png.js');
const { scenes, TABS, RESET, show } = require('./visual/scenes.js');
const { trainer } = require('./visual/trainer.js');

const root = path.resolve(__dirname, '..'), output = path.join(root, '.visual');
const REFERENCE = path.join(output, 'reference'), CURRENT = path.join(output, 'current');
const CONTROLS = 'a, button, input, select, textarea, summary, label, [draggable="true"], [tabindex]';
const LOADS = 8, RUNS = 15;
// A time counts as slower above both limits, as small times vary a lot from one run to the next.
const SLOWER = { ratio: 1.25, milliseconds: 3 };

// Puts every control in a CSS state, such as hover, without moving a mouse. Returns the way back.
async function forceState(site, state) {
  // What the page draws in the next frame would replace some of the controls found now.
  await site.settle();
  const { root: page } = await site.send('DOM.getDocument'), { nodeIds } = await site.send('DOM.querySelectorAll', { nodeId: page.nodeId, selector: CONTROLS });
  const force = classes => Promise.all(nodeIds.map(nodeId => site.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: classes })));
  await force(state === 'focus' ? ['focus', 'focus-visible'] : [state]);
  // A control drawn again since then has lost its state already, and its old id means nothing to Chrome.
  return () => force([]).catch(() => {});
}

// Difference between a screenshot and the reference, or null.
function difference(name, picture) {
  const reference = path.join(REFERENCE, name);
  return fs.existsSync(reference) ? compare(fs.readFileSync(reference), picture) : { reason: 'Not in the reference' };
}

// Takes the screenshots of the wanted scenes and returns the names of their files.
async function photograph(site, folder, wanted) {
  fs.mkdirSync(folder, { recursive: true });
  const names = [];
  let save;
  for (const scene of wanted) {
    if (scene.save !== save) { await site.load(scene.save); save = scene.save; }
    for (const width of scene.widths) {
      await site.resize(width);
      await site.run(`${RESET};${scene.open};undefined`);
      const release = scene.state && await forceState(site, scene.state), name = `${scene.name}-${width}.png`;
      const isExpected = picture => folder === CURRENT && !difference(name, picture);
      const picture = await site.screenshot({ full: scene.full, isExpected }).catch(error => { throw new Error(`${name}: ${error.message}`); });
      fs.writeFileSync(path.join(folder, name), picture);
      names.push(name);
      if (release) await release();
    }
  }
  return names;
}

/* Times in milliseconds, each the best of several runs, as the rest of the machine can only make one slower: the loading of the page, then what the player waits for.
 * bytes: the code and the data that a visit downloads. */
async function measure(site) {
  await site.resize(1440);
  const loads = [];
  for (let visit = 0; visit < LOADS; visit++) {
    await site.load(trainer);
    loads.push(await site.run("performance.getEntriesByType('navigation')[0].loadEventEnd"));
  }
  // Reading offsetHeight makes the browser work out the layout at once, so that it is counted. `before` isn't.
  const timed = async (action, before = '') => Math.min(...await site.run(`(()=>{const times=[];for(let run=0;run<${RUNS};run++){${before};document.body.offsetHeight;const start=performance.now();${action};document.body.offsetHeight;times.push(performance.now()-start);}return times;})()`));
  const milliseconds = { 'page load': Math.min(...loads) };
  for (const [name, tab] of Object.entries(TABS)) milliseconds[`${name} tab`] = await timed(show(tab), show(tab === 'trainerHud' ? 'itemsGear' : 'trainerHud'));
  await site.run(`${show('trainerHud')};undefined`);
  milliseconds['full render'] = await timed('render()');
  milliseconds.prerequisites = await timed('refreshPrerequisiteViews()');
  const code = ['index.html', 'styles.css', ...scripts];
  return { milliseconds, bytes: code.reduce((sum, file) => sum + fs.statSync(path.join(root, file)).size, 0) };
}

function compareSpeed(before, after) {
  return Object.entries(after.milliseconds).map(([name, time]) => {
    const reference = before.milliseconds[name];
    return { name, reference, time, slower: time > reference * SLOWER.ratio && time - reference > SLOWER.milliseconds };
  });
}

function reportPage(differences, speed, checked) {
  const picture = (folder, name) => `<a href="${folder}/${name}"><img src="${folder}/${name}" loading="lazy"></a>`;
  const detail = ({ reason, pixels, box, sizes }) => reason || `${pixels} pixels, from ${box.slice(0, 2).join(', ')} to ${box.slice(2).join(', ')}. Size: ${sizes.map(size => size.join(' × ')).join(' → ')}`;
  const changes = differences.map(change => `<h2>${change.name}</h2><p>${detail(change)}</p><div>${change.reason ? '' : picture('reference', change.name)}${picture('current', change.name)}</div>`);
  const times = speed.map(({ name, reference, time, slower }) => `<tr${slower ? ' class="slower"' : ''}><td>${name}</td><td>${reference.toFixed(1)} ms</td><td>${time.toFixed(1)} ms</td></tr>`);
  return `<!doctype html><meta charset="utf-8"><title>Visual check</title>
<style>body{margin:24px;background:#222;color:#eee;font:15px system-ui}div{display:flex;gap:12px;align-items:flex-start}div>a{flex:1 1 0}img{max-width:100%;border:1px solid #555}td,th{padding:2px 14px 2px 0;text-align:left}.slower{color:#f99}</style>
<h1>${differences.length} of ${checked} screenshots differ</h1>
<table><tr><th>Speed</th><th>Before</th><th>After</th></tr>${times.join('')}</table>
${changes.join('\n')}`;
}

async function main() {
  const [mode, filter = ''] = process.argv.slice(2), saving = mode === 'save', wanted = scenes.filter(({ name }) => name.includes(filter));
  if (!['save', 'compare'].includes(mode) || !wanted.length) throw new Error('Usage: visual-check.js save|compare [text of a scene name]');
  const speedFile = path.join(REFERENCE, 'speed.json');
  if (!saving && !fs.existsSync(speedFile)) throw new Error('There is no reference yet. Run "npm run visual:save" before the change.');
  if (!filter) fs.rmSync(saving ? output : CURRENT, { recursive: true, force: true });

  const site = await openSite(root);
  try {
    const names = await photograph(site, saving ? REFERENCE : CURRENT, wanted), speed = await measure(site);
    if (site.errors.length) throw new Error(`The page has errors:\n${site.errors.join('\n')}`);
    if (saving) {
      fs.writeFileSync(speedFile, JSON.stringify(speed, null, 2));
      console.log(`Reference saved: ${names.length} screenshots.`);
      return;
    }
    const differences = names.flatMap(name => {
      const change = difference(name, fs.readFileSync(path.join(CURRENT, name)));
      return change ? { name, ...change } : [];
    });
    const before = JSON.parse(fs.readFileSync(speedFile, 'utf8')), times = compareSpeed(before, speed), slower = times.filter(entry => entry.slower);
    fs.writeFileSync(path.join(output, 'index.html'), reportPage(differences, times, names.length));
    for (const { name, reason, pixels } of differences) console.log(`differs  ${name}  ${reason || `${pixels} pixels`}`);
    for (const { name, reference, time } of slower) console.log(`slower   ${name}  ${reference.toFixed(1)} → ${time.toFixed(1)} ms`);
    console.log(`${differences.length} of ${names.length} screenshots differ, ${slower.length} times are slower. Code and data: ${Math.round((speed.bytes - before.bytes) / 1024)} KB more. See .visual/index.html`);
    if (differences.length || slower.length) process.exitCode = 1;
  } finally { await site.close(); }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
