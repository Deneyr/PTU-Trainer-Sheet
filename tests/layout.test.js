'use strict';

/* The page as a browser draws it: where the panels are, what can be read and what stands out. It never reads styles.css, so the styles can be
 * rewritten freely as long as the result is right. `npm run visual` compares the exact look.
 * Without Chrome on the machine these tests are skipped, except on the CI, where they must run. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { openSite, findChrome } = require('../scripts/visual/browser.js');
const { WIDTHS, TABS, DIALOGS, RESET, show } = require('../scripts/visual/scenes.js');
const { trainer } = require('../scripts/visual/trainer.js');

const skip = !findChrome() && !process.env.CI && 'Google Chrome was not found';
// Pixels that rounding can add to a size.
const ROUNDING = 1;
// Just above each width where the layout changes: this is where it has the least room.
const TIGHT_WIDTHS = [1251, 1101, 901, 701, 621, 441, 381];

// A colour as the eye sees it (OKLab: lightness, green to red, blue to yellow), from its parts between 0 and 1.
const linear = part => part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
const luminance = parts => parts.map(linear).reduce((sum, part, index) => sum + part * [0.2126, 0.7152, 0.0722][index], 0);
function oklab(hex) {
  const [red, green, blue] = hex.match(/[0-9a-f]{2}/g).map(part => linear(parseInt(part, 16) / 255));
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short];
}
test('the page in a browser', { skip }, async t => {
  const site = await openSite(path.resolve(__dirname, '..'));
  t.after(() => site.close());
  await site.load(trainer);

  // Opens a tab at a width.
  async function open(tab, width) {
    await site.resize(width);
    await site.run(`${RESET};${show(tab)};undefined`);
    await site.settle();
  }
  // Place of the first visible element of each selector: {left, top, right, bottom, width, height}.
  async function places(...selectors) {
    const found = await site.run(`${JSON.stringify(selectors)}.map(selector=>{const element=[...document.querySelectorAll(selector)].find(one=>one.getClientRects().length);if(!element)return null;const {left,top,right,bottom,width,height}=element.getBoundingClientRect();return {left,top,right,bottom,width,height};})`);
    found.forEach((place, index) => assert.ok(place, `${selectors[index]} is visible`));
    return found;
  }
  // Computed CSS properties of the first element of a selector, or of a part of it such as ::before.
  const style = (selector, properties, part = null) => site.run(`(()=>{const style=getComputedStyle(document.querySelector(${JSON.stringify(selector)}),${JSON.stringify(part)});return Object.fromEntries(${JSON.stringify([].concat(properties))}.map(name=>[name,style[name]]));})()`);
  // Number of columns the visible children of an element are in.
  const columns = selector => site.run(`new Set([...document.querySelector(${JSON.stringify(selector)}).children].filter(child=>child.getClientRects().length).map(child=>Math.round(child.getBoundingClientRect().left))).size`);
  const beside = (a, b) => a.right <= b.left + ROUNDING && a.top < b.bottom && b.top < a.bottom;
  const below = (a, b) => b.top >= a.bottom - ROUNDING;

  await t.test('no tab and no window is wider than the screen', async () => {
    const wide = [];
    for (const width of [...WIDTHS, ...TIGHT_WIDTHS]) for (const [name, tab] of Object.entries(TABS)) {
      await open(tab, width);
      const extra = await site.run('document.documentElement.scrollWidth-innerWidth');
      if (extra > 0) wide.push(`${name} at ${width}: ${extra}`);
    }
    for (const width of [1440, 390, 320]) for (const [name, expression] of Object.entries(DIALOGS)) {
      await site.resize(width);
      await site.run(`${RESET};${expression};undefined`);
      const extra = await site.run("(dialog=>dialog.scrollWidth-dialog.clientWidth)(document.querySelector('dialog[open]'))");
      if (extra > 0) wide.push(`window ${name} at ${width}: ${extra}`);
    }
    assert.deepEqual(wide, []);
  });

  await t.test('the panels of each tab end where the tabs end', async () => {
    const short = [];
    for (const width of [1440, 1250, 1000, 700, 390]) for (const [name, tab] of Object.entries(TABS)) {
      await open(tab, width);
      const gap = await site.run("document.querySelector('.system-nav').getBoundingClientRect().right-Math.max(...[...document.querySelectorAll('.dashboard .panel,.dashboard .pokemon-party-view')].filter(panel=>panel.getClientRects().length).map(panel=>panel.getBoundingClientRect().right))");
      if (Math.abs(gap) > ROUNDING) short.push(`${name} at ${width}: ${gap}`);
    }
    assert.deepEqual(short, []);
  });

  await t.test('the top bar wraps above the tabs', async () => {
    for (const width of [1440, 1100, 620, 320]) {
      await open('trainerHud', width);
      const [title, actions, bar, tabs] = await places('.brand-title', '.top-actions', '.topbar', '.system-nav');
      assert.ok(beside(title, actions) || below(title, actions), `title and buttons at ${width}`);
      assert.ok(below(bar, tabs), `top bar and tabs at ${width}`);
    }
  });

  await t.test('the Trainer tab has its panels side by side, then one under the other', async () => {
    const panels = ['.identity-panel', '.derived-panel', '.capabilities-panel', '.combat-card', '.skill-matrix-card', '.hud-build-summary'];
    await open('trainerHud', 1440);
    const [identity, derived, capabilities, combat, matrix, summary] = await places(...panels);
    assert.ok(below(identity, derived) && beside(derived, capabilities), 'Derived Stats and Capabilities are under the identity');
    assert.ok(beside(identity, combat) && beside(combat, matrix) && below(matrix, summary));
    assert.ok(combat.height < summary.bottom - matrix.top, 'Combat Stats is as high as its content, not as its neighbour');
    await open('trainerHud', 900);
    const [, , , stats, skills] = await places(...panels);
    assert.ok(below(stats, skills));
    await open('trainerHud', 800);
    const [profile, , , beside800, matrix800, summary800] = await places(...panels);
    assert.ok(beside(profile, beside800) && beside(matrix800, summary800), 'no empty half at 800');
  });

  await t.test('Inventory & Notes shows the funds above, and the notes beside the bag where they fit', async () => {
    const panels = ['.identity-panel', '.funds-panel', '.inventory-bag-panel', '.trainer-notes-panel'];
    await open('itemsGear', 1440);
    let [identity, funds, bag, notes] = await places(...panels);
    assert.ok(beside(identity, funds) && below(funds, bag) && beside(bag, notes));
    await open('itemsGear', 900);
    [identity, funds, bag, notes] = await places(...panels);
    assert.ok(beside(identity, funds) && below(funds, bag) && below(bag, notes));
    await open('itemsGear', 700);
    [identity, funds, bag, notes] = await places(...panels);
    assert.ok(below(identity, funds) && below(funds, bag) && below(bag, notes));
  });

  await t.test('the bag shows the items under their category, and the field offers those of the tab', async () => {
    await open('itemsGear', 1440);
    const click = selector => site.run(`document.querySelector('${selector}').click();undefined`), count = selector => site.run(`document.querySelectorAll('${selector}').length`);
    const items = await site.run('state.equipmentInventory.length'), offered = await site.run("$('bagItemNames').options.length");
    assert.deepEqual([await count('#inventoryList .deck-card'), await count('#inventoryTabs .deck-tab'), await count('#inventoryList .deck-group')], [items, 8, 6]);
    // The categories are on one line, on a band that stands apart from the items.
    const tabs = await places('#inventoryTabs .deck-tab:first-child', '#inventoryTabs .deck-tab:last-child', '#inventoryTabs', '#inventoryList .deck-card');
    assert.ok(beside(tabs[0], tabs[1]) && below(tabs[2], tabs[3]));
    await click('[data-deck-category=medicine]');
    assert.deepEqual([await count('#inventoryList .deck-card'), await count('#inventoryList .deck-group'), await count('#inventoryList .is-used-up')], [3, 0, 1]);
    assert.ok(await site.run("$('bagItemNames').options.length") < offered / 4);
    assert.equal(await site.run("$('inventoryAddLabel').textContent"), 'ITEM · MEDICINE');
    // Raising a quantity keeps the focus on its button, and an item used up comes back.
    await site.run("document.querySelector('.is-used-up [data-inventory-step=\"1\"]').focus()");
    await click('.is-used-up [data-inventory-step="1"]');
    assert.deepEqual([await count('#inventoryList .is-used-up'), await site.run('document.activeElement.dataset.inventoryStep')], [0, '1']);
    await click('#inventoryList .deck-card-head');
    assert.match(await site.run("document.querySelector('#inventoryList .deck-details').textContent"), /Heals 20 Hit Points[\s\S]*\$200/);
    // A picture that can't be loaded leaves its icon.
    await site.run("document.querySelector('#inventoryList .gear-picture').dispatchEvent(new Event('error'))");
    assert.ok(await site.run("document.querySelector('#inventoryList .deck-medal .game-icon').getClientRects().length"));
    await open('itemsGear', 390);
    const [first, fourth, fifth] = await places('#inventoryTabs .deck-tab:nth-child(1)', '#inventoryTabs .deck-tab:nth-child(4)', '#inventoryTabs .deck-tab:nth-child(5)');
    assert.ok(beside(first, fourth) && below(first, fifth), 'two lines of categories on a phone');
    await site.load(trainer);
  });

  await t.test('nothing is cut off in the tabs, and their text is large enough', async () => {
    const problems = [];
    // A long effect may be cut in the card of a socket: the list under the board has it whole.
    const cut = `[...document.querySelectorAll('.system-nav a,.card-title,.skill-name,.skill-dice,.skill-rank-readout,.derived-group-title,.derived-metric span,.class-subtitle,.portrait-name-input,.equipment-panel-head h2,.equipment-drop-hint,.socket-face,.gear-side *,.gear-labels :not(.socket-face *),.party-deck-slot *,.pokemon-storage-entry strong,.pokemon-card-title,.pokemon-stat-row strong,.vital-value,.class-tab-copy :not(.slot-gauge-marks),.class-header-copy *,.class-card-prereq,.build-group-head *,.build-card *,.slot-gauge>:not(.slot-gauge-marks),.deck-tab :not(.visually-hidden),.deck-copy :is(small,strong,b),.deck-details *,.rank-chain *,.funds-panel button,.funds-summary *')]
      .filter(element=>element.getClientRects().length&&element.scrollWidth>element.clientWidth+1).map(element=>element.textContent||element.value)`;
    const small = `[...document.querySelectorAll('.dashboard *')].filter(element=>element.getClientRects().length&&[...element.childNodes].some(node=>node.nodeType===3&&node.data.trim())
      &&parseFloat(getComputedStyle(element).fontSize)<11).map(element=>element.className+': '+element.textContent.trim())`;
    const brokenWord = `[...document.querySelectorAll('.derived-group-title')].filter(element=>{const range=document.createRange();range.selectNodeContents(element);return range.getClientRects().length>1;}).map(element=>element.textContent)`;
    // A word that goes on the next line in its middle: its own lines are more than one.
    const brokenName = `[...document.querySelectorAll('.party-slot-copy strong')].filter(element=>{const text=element.firstChild;return [...text.data.matchAll(/\\S+/g)].some(({0:word,index})=>{
      const range=document.createRange();range.setStart(text,index);range.setEnd(text,index+word.length);return new Set([...range.getClientRects()].map(line=>line.top)).size>1;});}).map(element=>element.textContent)`;
    const hiddenTabs = `[...document.querySelectorAll('.system-nav a')].filter(link=>{const {left,right}=link.getBoundingClientRect();return left<0||right>innerWidth;}).map(link=>link.textContent)`;
    // Both parts of a line of the Skill Matrix must stay apart.
    const touching = `[...document.querySelectorAll('.skill-row')].filter(row=>row.querySelector('.feature-rules-link').getBoundingClientRect().right>row.querySelector('.skill-dice').getBoundingClientRect().left).map(row=>row.textContent.trim())`;
    for (const [tabName, tab] of Object.entries(TABS)) for (const width of [...WIDTHS, ...TIGHT_WIDTHS]) {
      await open(tab, width);
      for (const [what, search] of Object.entries({ cut, small, brokenWord, brokenName, hiddenTabs, touching })) {
        for (const text of await site.run(search)) problems.push(`${what} in ${tabName} at ${width}: ${text}`);
      }
      // The profile isn't in the party tab.
      if (tab === TABS.party) continue;
      const [symbol, name] = await places('.avatar-symbol', '.portrait-name-input');
      if (!below(symbol, name)) problems.push(`the + is over the name at ${width}`);
    }
    assert.deepEqual(problems, []);
    assert.ok(await site.run("[...document.querySelectorAll('.skill-row.has-check-bonus')].every(row=>/d6\\+\\d+$/.test(row.querySelector('.skill-dice').textContent))"), 'the bonus follows the dice');
  });

  await t.test('a finger can press every control of the tabs', async () => {
    for (const tab of Object.values(TABS)) {
      await open(tab, 390);
      // 11px above and below the centre is still the same control.
      const missed = await site.run(`[...document.querySelectorAll('.dashboard :is(button,select,summary)')].filter(control=>control.checkVisibility()&&!control.disabled).filter(control=>{
        control.scrollIntoView({block:'center'});const {left,top,width,height}=control.getBoundingClientRect();
        return [-11,11].some(offset=>!control.contains(document.elementFromPoint(left+width/2,top+height/2+offset)));
      }).map(control=>control.className+': '+(control.getAttribute('aria-label')||control.textContent))`);
      assert.deepEqual(missed, [], tab);
    }
  });

  await t.test('the text of every window is large enough, and a finger can press its controls', async () => {
    const problems = [];
    for (const [name, show] of Object.entries(DIALOGS)) {
      await site.resize(390);
      await site.run(`${RESET};${show};document.querySelectorAll('dialog[open] details').forEach(details=>{details.open=true;});undefined`);
      await site.settle();
      problems.push(...await site.run(`[...document.querySelectorAll('dialog[open] *')].filter(element=>element.checkVisibility()&&[...element.childNodes].some(node=>node.nodeType===3&&node.data.trim())&&parseFloat(getComputedStyle(element).fontSize)<11).map(element=>'small in ${name}: '+element.className+' '+element.textContent.trim().slice(0,40))`));
      problems.push(...await site.run(`[...document.querySelectorAll('dialog[open] :is(button,select,summary,input:not([type=range]))')].filter(control=>control.checkVisibility()&&!control.disabled).filter(control=>{
        // The label of a box to tick is pressed with it.
        control.scrollIntoView({block:'center'});const target=control.closest('label')||control,{left,top,width,height}=control.getBoundingClientRect();
        return [-11,11].some(offset=>!target.contains(document.elementFromPoint(left+width/2,top+height/2+offset)));
      }).slice(0,5).map(control=>'hard to press in ${name}: '+control.className+' '+(control.getAttribute('aria-label')||control.name||control.textContent).slice(0,40))`));
    }
    await site.run(RESET);
    assert.deepEqual(problems, []);
  });

  await t.test('what a pointer explains can also be opened', async () => {
    await open('trainerHud', 390);
    const rules = selector => site.run(`document.querySelector('${selector}').click();(text=>{$('featureRulesDialog').close();return text;})($('featureRulesContent').textContent)`);
    assert.match(await rules('[data-move-keyword-rules="weight-class"]'), /55 – 110 lbs/);
    assert.match(await rules('.skill-row.has-check-bonus [data-skill-rules]'), /YOUR TRAINER.*\dd6\+\d+\. \+\d+ from acquired Edges/);
    assert.match(await rules('[data-capability-rules="power"]'), /FOR A TRAINER · CORE 1\.05 · P\. 16.*Power starts at 4/);
    await open('partyManagement', 390);
    assert.match(await rules('.pokemon-derived [data-move-keyword-rules="weight-class"]'), /110 – 220 lbs/);
  });

  await t.test('the headings of the Trainer tab look the same', async () => {
    await open('trainerHud', 1440);
    const headings = [];
    for (const panel of ['.combat-card', '.skill-matrix-card', '.hud-build-summary', '.derived-panel', '.capabilities-panel']) headings.push(await style(`${panel}>.card-title`, ['fontFamily', 'fontWeight', 'color', 'textTransform']));
    for (const heading of headings) assert.deepEqual(heading, headings[0]);
  });

  await t.test('Skills & Edges keeps the Skill Matrix under the identity, and the Edges beside', async () => {
    await open('skillsAndEdges', 1440);
    const [identity, matrix, edges] = await places('.identity-panel', '.skill-matrix-card', '.edges-panel');
    assert.ok(below(identity, matrix) && beside(matrix, edges));
    assert.equal(await columns('.skills-grid'), 1);
    // The Skills use two columns where they fit, but a Rank always stays wide enough to click.
    for (const [width, expected] of [[1440, 1], [900, 2], [620, 2], [390, 2]]) {
      await open('skillsAndEdges', width);
      assert.equal(await columns('.skill-category-items'), expected, `Skills at ${width}`);
      const [segment] = await places('.skill-rank-segment');
      assert.ok(segment.width >= 11, `a Rank at ${width}: ${segment.width}px`);
    }
    await open('skillsAndEdges', 1440);
    assert.equal(await columns('#edgesList .deck-cards'), 2);
    // Each category that holds something has its title, with as many cards as its tab says.
    const titles = type => site.run(`[...document.querySelectorAll('#${type}List .deck-group .deck-title')].map(title=>title.textContent.replace(/\\s+/g,''))`);
    const tabs = type => site.run(`[...document.querySelectorAll('#${type}Tabs .deck-tab')].slice(1).map(tab=>tab.textContent.replace('! to fix','').replace(/\\s+/g,'')).filter(text=>!/\\D0\\D/.test(text))`);
    for (const type of ['edges', 'features']) {
      assert.ok((await titles(type)).length > 1);
      assert.deepEqual(await titles(type), await tabs(type));
    }
    await site.run("showDeckCategory('edges','Combat')");
    assert.deepEqual(await titles('edges'), []);
    await site.run("showDeckCategory('edges','All')");
    for (const width of [900, 390]) {
      await open('skillsAndEdges', width);
      assert.equal(await columns('#edgesList .deck-cards'), 1, `Edges at ${width}`);
    }
  });

  await t.test('a tab of the Edges shows its category, a card unfolds in place, and ＋ takes the next Rank', async () => {
    const click = selector => site.run(`document.querySelector(${JSON.stringify(selector)}).click();undefined`);
    const names = () => site.run("[...document.querySelectorAll('#edgesList .deck-copy strong')].map(({textContent})=>textContent)");
    const wrong = () => site.run("$('edgesValidation').getClientRects().length&&$('edgesValidation').textContent");
    await open('skillsAndEdges', 1440);
    const all = await names(), problems = await wrong();
    assert.ok(problems, 'what is wrong is seen');
    await site.run("document.querySelector('#edgesTabs [data-deck-category=Combat]').focus()");
    await click('#edgesTabs [data-deck-category="Combat"]');
    assert.deepEqual([await names(), await wrong()], [['Kip Up'], problems]);
    // The General Features have a Combat tab too, and a first card.
    assert.ok(await site.run("document.activeElement.matches('#edgesTabs [data-deck-category=Combat]')"), 'the keyboard stays on the tab');
    await site.run("document.querySelector('#edgesList .deck-card-head').focus()");
    await click('#edgesList .deck-card-head');
    assert.ok(await site.run("document.activeElement.matches('#edgesList .is-open .deck-card-head')"), 'and on the card');
    const [card, list] = await places('#edgesList .deck-card.is-open', '#edgesList');
    assert.ok(Math.abs(card.width - list.width) <= ROUNDING, 'the open card takes the whole width');
    // Typing only chooses what to add: every card stays (asked by the user).
    await click('#edgesTabs [data-deck-category="All"]');
    await site.run("(field=>{field.focus();field.value='basic';field.dispatchEvent(new Event('input',{bubbles:true}));})($('edgeToAdd'))");
    assert.deepEqual([await names(), await site.run('document.activeElement.id')], [all, 'edgeToAdd']);
    await site.run("$('edgeToAdd').value='';undefined");
    for (const width of [1440, 900, 700, 390, 320]) {
      await open('skillsAndEdges', width);
      await click('#edgesTabs [data-deck-category="Skill"]');
      const crowded = await site.run("[...document.querySelectorAll('.rank-chain')].flatMap(chain=>[...chain.querySelectorAll('strong,small')].filter(text=>text.scrollWidth>text.clientWidth+1).map(text=>text.textContent))");
      assert.deepEqual(crowded, [], `Ranks at ${width}`);
    }
    const edges = await site.run('state.edges.length');
    await click('[data-raise-skill="Athletics"]');
    assert.deepEqual(await site.run("[state.edges.length,state.edges.at(-1).name,state.edges.at(-1).skillName]"), [edges + 1, 'Expert Skills', 'Athletics']);
    await site.run("state.edges.pop();showDeckCategory('edges','All');DECK_VIEWS.edges.open.clear();refreshPrerequisiteViews();save();undefined");
  });

  await t.test('every icon of the page has its drawing', async () => {
    const lost = await site.run("[...document.querySelectorAll('.game-icon use')].map(use=>use.getAttribute('href')).filter(href=>!document.querySelector(href))");
    assert.deepEqual(lost, []);
    assert.ok(await site.run("[...document.querySelectorAll('.skill-icon')].filter(icon=>icon.querySelector('svg')).length") >= 17);
    for (const [tab, list] of [['skillsAndEdges', '#edgesList'], ['trainerClasses', '#featuresList'], ['equipmentMoves', '#customEquipmentList']]) {
      await open(tab, 1440);
      const widths = await site.run(`[...document.querySelectorAll('${list} .deck-medal svg use')].map(use=>use.getBBox().width)`);
      assert.ok(widths.length && widths.every(width => width > 0), `the icons of ${list} show`);
    }
  });

  await t.test('General Features are beside the Classes, then under them', async () => {
    await open('trainerClasses', 1440);
    let [classes, features] = await places('.classes-build-panel', '.general-features-panel');
    assert.ok(beside(classes, features));
    await open('trainerClasses', 1100);
    [classes, features] = await places('.classes-build-panel', '.general-features-panel');
    assert.ok(below(classes, features));
    const cards = await site.run("[...document.querySelectorAll('#classesList>*')].filter(card=>card.getClientRects().length).map(card=>card.getBoundingClientRect().height)");
    assert.ok(cards.length && cards.every(height => height > 100), 'the open Class shows its content');
    const [footer] = await places('.system-footer');
    assert.ok(footer.top - features.bottom < 60, 'nothing empty under the last panel');
  });

  await t.test('every Class stays in sight, with the button that adds one', async () => {
    for (const width of [1440, 1000, 390, 320]) {
      await open('trainerClasses', width);
      assert.ok(await site.run("(()=>{const track=document.querySelector('#classTabs .class-tabs-track').getBoundingClientRect();return [...document.querySelectorAll('#classTabs .class-tabs-track>*')].every(tab=>{const {left,right}=tab.getBoundingClientRect();return left>=track.left-1&&right<=track.right+1;});})()"), `Classes at ${width}`);
    }
  });

  await t.test('a prerequisite to confirm can be read in its node', async () => {
    await open('trainerClasses', 1440);
    // No Class of the books waits for a person any more, so the test gives such a condition to one.
    const root = "PTU_CATALOG.classFeatureTrees['style-expert'][0]";
    await site.run(`window.requiredBefore=PTU_CATALOG.relations.requires[${root}];PTU_CATALOG.relations.requires[${root}]=[{gameMaster:'Won a Contest before three judges'}];
      window.classesBefore=state.classes;state.classes=[{name:'Style Expert',choice:'Beauty'}];selectedClassIndex=0;renderEntries('classes');undefined`);
    const [node, review] = await places('.tree-node.active-review', '.tree-node.active-review .tree-node-need');
    await site.run(`PTU_CATALOG.relations.requires[${root}]=requiredBefore;state.classes=classesBefore;refreshPrerequisiteViews()`);
    assert.ok(review.height > 14 && review.bottom <= node.bottom);
  });

  await t.test('the player answers once what only the Game Master knows, and what is learned or owned is judged at once', async () => {
    await site.load({
      ...trainer, rulesVersion: 'homebrew', level: 20, skills: { ...trainer.skills, 'Technology Education': 'Adept', Focus: 'Adept' }, equipmentInventory: [],
      trainerMoves: [{ name: 'Tackle', details: '' }], edges: [{ name: 'Glitched Existence' }, { name: 'Defensive Hacking' }]
    });
    const card = name => site.run(`(card=>[card.className.match(/needs-review|is-invalid/)?.[0]||'valid',card.querySelector('.deck-line').innerText])
      ([...document.querySelectorAll('#edgesList .deck-card')].find(one=>one.innerText.includes(${JSON.stringify(name)})))`);
    await open('skillsAndEdges', 1440);
    assert.deepEqual(await card('Glitched Existence'), ['needs-review', 'To confirm: Exposure to Glitch Phenomena, GM Permission']);
    await site.run("DECK_VIEWS.edges.open.add(state.edges[0]);redrawDeck('edges');document.querySelector('[data-gm-agreed]').focus();document.activeElement.click();undefined");
    assert.equal(await site.run('state.edges[0].gmAgreed&&document.activeElement.matches("[data-gm-agreed]:checked")'), true, 'the box keeps the focus');
    await site.run("DECK_VIEWS.edges.open.clear();redrawDeck('edges')");
    assert.equal((await card('Glitched Existence'))[0], 'valid');
    assert.equal((await card('Defensive Hacking'))[0], 'is-invalid');
    await site.run("$('inventoryAddName').value='Datajack';addOrBuyItem(false)");
    assert.equal((await card('Defensive Hacking'))[0], 'valid', 'the Datajack of the bag');
    await site.run('removeInventoryItem(0)');
    assert.equal((await card('Defensive Hacking'))[0], 'is-invalid');
    await open('equipmentMoves', 1440);
    await site.run("document.querySelector('[data-trainer-move-learned]').click()");
    assert.deepEqual(await site.run("[isKnownMove('Tackle'),document.activeElement.dataset.trainerMoveLearned]"), [true, '0']);
    await site.load(trainer);
  });

  await t.test('in a node, nothing covers anything else: its name, its state or ＋ FREE, its Field and its button', async () => {
    await open('trainerClasses', 1440);
    const covered = await site.run(`(()=>{
      const before=structuredClone({classes:state.classes,features:state.features,skills:state.skills}),found=[];
      Object.assign(state.skills,{'General Education':'Adept','Pokémon Education':'Novice'});
      state.classes=[{name:'Researcher',choice:'General Research Field',choice2:'Pokémon Caretaking Research Field'}];state.features=[];selectedClassIndex=0;
      const check=()=>document.querySelectorAll('#classesList .tree-node').forEach(node=>{
        const box=node.getBoundingClientRect(),parts=[...node.querySelectorAll('strong,.tree-node-state,.tree-node-free,.tree-node-activation,.tree-node-text,.tree-node-note,.tree-node-action')]
          .map(part=>({part,rect:part.getBoundingClientRect()})).filter(({rect})=>rect.height);
        parts.forEach(({part,rect},index)=>{
          const name=part.className||'name',meets=other=>rect.left<other.right-1&&other.left<rect.right-1&&rect.top<other.bottom-1&&other.top<rect.bottom-1;
          if(rect.bottom>box.bottom)found.push(name+' is cut in '+node.querySelector('strong').innerText);
          parts.slice(index+1).filter(other=>meets(other.rect)).forEach(other=>found.push(name+' under '+other.part.className+' in '+node.querySelector('strong').innerText));
        });
      });
      refreshPrerequisiteViews();
      const free=document.querySelectorAll('#classesList [data-tree-free]').length;check();
      document.querySelector('#classesList [data-tree-free="researcher-pusher"]').click();check();
      state.classes[0].choice='Occultism Research Field';refreshPrerequisiteViews();check();
      const taken=state.features[0]?.grantedBy,left=document.querySelectorAll('#classesList [data-tree-free]').length;
      Object.assign(state,before);refreshPrerequisiteViews();save();
      return {free:free>1,taken,left,found};
    })()`);
    assert.deepEqual(covered, { free: true, taken: 'researcher-researcher', left: 0, found: [] });
  });

  await t.test('every Class tree holds in its nodes, and three columns need no scrolling', async () => {
    for (const width of [1440, 390]) {
      await open('trainerClasses', width);
      const wrong = await site.run(`(()=>{
        const before=structuredClone({classes:state.classes,features:state.features}),found=[];
        state.features=[];selectedClassIndex=0;
        for(const cls of catalogFor('classes')){
          state.classes=[{name:cls.name,choice:cls.choice?.options?.[0]?.name}];renderEntries('classes');
          const viewport=document.querySelector('#classesList .class-tree-viewport'),columns=getComputedStyle(viewport.firstElementChild).getPropertyValue('--columns');
          if(viewport.scrollWidth>viewport.clientWidth+1&&(columns<4||${width}<1000))found.push(cls.name+' scrolls');
          for(const node of viewport.querySelectorAll('.tree-node')){
            const name=node.querySelector('strong'),link=name.firstElementChild,box=node.getBoundingClientRect();
            if(link.getBoundingClientRect().right>name.getBoundingClientRect().right+1)found.push(name.innerText+' is too wide');
            if([...node.children].some(part=>part.getBoundingClientRect().bottom>box.bottom+1))found.push(name.innerText+' is cut');
          }
        }
        Object.assign(state,before);refreshPrerequisiteViews();
        return found;
      })()`);
      assert.deepEqual(wrong, [], `at ${width}`);
    }
  });

  await t.test('the panels of the builds share one look, and their slots are beside the heading, with one width', async () => {
    const shell = ['backgroundImage', 'borderTopColor', 'borderTopWidth', 'borderTopLeftRadius'];
    for (const width of [1920, 1440, 1000, 390]) {
      const looks = [], widths = [];
      for (const [tab, panel] of [['trainerClasses', '.classes-build-panel'], ['trainerClasses', '.general-features-panel'], ['skillsAndEdges', '.edges-panel']]) {
        await open(tab, width);
        const [title, slots] = await places(`${panel} .section-head h2`, `${panel} .slot-gauges`);
        assert.ok(beside(title, slots), `${panel} at ${width}px`);
        looks.push(await style(panel, shell));
        widths.push(Math.round(slots.right - slots.left));
      }
      assert.deepEqual(looks[0], looks[1]);
      assert.equal(widths[0], widths[1], `at ${width}px`);
    }
  });

  await t.test('a problem stands out from what is right', async () => {
    await open('trainerClasses', 1440);
    const plate = async selector => (await style(selector, 'backgroundImage')).backgroundImage;
    const [invalid, valid] = [await plate('.general-features-panel .deck-card.is-invalid'), await plate('.general-features-panel .deck-card:not(.is-invalid):not(.needs-review)')];
    assert.notEqual(invalid, valid);
    // Red is the colour of the Combat category: what isn't valid is grey, whatever its category.
    const medal = async selector => (await style(`.general-features-panel .deck-card${selector} .deck-medal`, 'color')).color;
    assert.notEqual(await medal('.is-invalid'), await medal('.tone-combat:not(.is-invalid)'));
    // Its mark is on the card, and covers no text.
    for (const width of [1440, 320]) {
      await site.resize(width);
      const crossed = await site.run(`[...document.querySelectorAll('.general-features-panel .deck-card.is-invalid')].some(card=>{
        const mark=card.querySelector('.deck-mark').getBoundingClientRect(),text=document.createRange(),{top,bottom}=card.getBoundingClientRect();
        if(!mark.height||mark.top<top||mark.bottom>bottom)return true;
        return [...card.querySelectorAll('.deck-copy>*')].some(line=>{text.selectNodeContents(line);
          return [...text.getClientRects()].some(({right,top})=>right>mark.left&&top<mark.bottom-2);});})`);
      assert.equal(crossed, false, `the mark at ${width}px`);
    }
    await open('trainerHud', 1440);
    const { backgroundColor, borderLeftWidth } = await style('#statsValidation', ['backgroundColor', 'borderLeftWidth']);
    assert.ok(backgroundColor !== 'rgba(0, 0, 0, 0)' && borderLeftWidth !== '0px', 'what is wrong in the Combat Stats');
    const segment = async extra => (await style(`.skill-rank-segment${extra}`, 'backgroundImage')).backgroundImage;
    assert.notEqual(await segment('.is-edge-boosted'), await segment(':not(.is-edge-boosted)'), 'a Rank given by an Edge');
  });

  await t.test('a control shows that the keyboard is on it', async () => {
    await open('trainerHud', 1440);
    const look = () => style('.skill-rank-segment', ['outlineStyle', 'outlineColor', 'boxShadow', 'borderTopColor']), before = await look();
    const { root } = await site.send('DOM.getDocument'), { nodeId } = await site.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.skill-rank-segment' });
    await site.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['focus', 'focus-visible'] });
    assert.notDeepEqual(await look(), before);
    await site.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
  });

  await t.test('the Hit Points field looks like text and follows its figure', async () => {
    await open('trainerHud', 1440);
    const { borderTopWidth, boxShadow, appearance } = await style('#hpValue', ['borderTopWidth', 'boxShadow', 'appearance']);
    assert.deepEqual([borderTopWidth, boxShadow, appearance], ['0px', 'none', 'textfield']);
    const [short] = await places('#hpValue');
    await site.run("$('hpValue').value='1234';fitHpInput()");
    const [long] = await places('#hpValue');
    assert.ok(long.width > short.width && long.width < 120);
    await site.run('renderDerived()');
  });

  await t.test('what is read most is large enough', async () => {
    const small = [];
    for (const [tab, selector, size] of [
      ['trainerHud', '.system-nav a', 13], ['trainerHud', '.skill-name', 13], ['trainerHud', '.skill-rank-readout', 11], ['trainerHud', '.derived-metric span', 12], ['trainerHud', '.derived-group-title', 12],
      ['trainerClasses', '.tree-node-state', 11], ['trainerClasses', '.tree-node-activation', 11], ['skillsAndEdges', '.deck-line', 13],
      ['equipmentMoves', '.equipment-panel-head h2', 20], ['equipmentMoves', '.socket-copy small', 11], ['equipmentMoves', '.socket-copy strong', 13], ['itemsGear', '#inventoryTabs .deck-tab', 13]
    ]) for (const width of [1440, 390]) {
      await open(tab, width);
      const found = parseFloat((await style(selector, 'fontSize')).fontSize);
      if (found < size) small.push(`${selector} at ${width}: ${found}px`);
    }
    assert.deepEqual(small, []);
  });

  await t.test('the sockets of the gear are round, over the Trainer, and the selected one stands out', async () => {
    await open('equipmentMoves', 1440);
    const [board, silhouette, socket] = await places('.equipment-board', '.equipment-silhouette', '.equipment-socket');
    assert.ok(silhouette.height > silhouette.width && silhouette.bottom <= board.bottom + ROUNDING && Math.abs(socket.width - socket.height) <= ROUNDING);
    // The element drawn on top at the centre of a socket is this socket, not the silhouette or a connector.
    assert.ok(await site.run("[...document.querySelectorAll('.equipment-socket')].every(socket=>{socket.scrollIntoView({block:'center'});const {left,top,width,height}=socket.getBoundingClientRect();return socket.contains(document.elementFromPoint(left+width/2,top+height/2));})"));
    const look = () => style('.equipment-slot-card', ['filter']), before = await look();
    await site.run("document.querySelector('.equipment-slot-card').classList.add('is-selected')");
    assert.notDeepEqual(await look(), before);
    await site.run('renderEquipment()');
    for (const width of [700, 390]) {
      await open('equipmentMoves', width);
      const [main, side] = await places('.equipment-main-stack', '.equipment-side-stack');
      assert.ok(below(main, side) || below(side, main), `one column at ${width}`);
    }
  });

  await t.test('wearing an item moves nothing on the board, and its socket is lit with its line and its effects', async () => {
    for (const width of [1440, 700, 390]) {
      await open('equipmentMoves', width);
      const boxes = () => site.run("JSON.stringify([...document.querySelectorAll('.equipment-board,.equipment-slot-card')].map(({offsetLeft,offsetTop,offsetWidth,offsetHeight})=>[offsetLeft,offsetTop,offsetWidth,offsetHeight]))");
      const labels = () => site.run("[...document.querySelectorAll('.socket-face>.gear-labels')].map(list=>[list.querySelectorAll('span:not([hidden])').length,list.querySelectorAll('span[hidden]').length,list.querySelector('i:not([hidden])')?.textContent||''])");
      const drawn = await labels();
      assert.ok(drawn.every(([shown, hidden, more]) => shown > 0 && more === (hidden ? `+${hidden}` : '')), `at ${width}: ${JSON.stringify(drawn)}`);
      assert.ok(drawn.some(([shown]) => shown > 1) && drawn.some(([, hidden]) => hidden), 'more than one effect where they have room, and the others counted');
      assert.ok(await site.run("[...document.querySelectorAll('.socket-face>.gear-labels>:not([hidden])')].every(label=>{const box=label.getBoundingClientRect(),list=label.parentNode.getBoundingClientRect();return box.top>=list.top-1&&box.bottom<=list.bottom+1;})"), 'none over the name');
      const overflowing = "[...document.querySelectorAll('.socket-face')].filter(face=>face.scrollHeight>face.clientHeight+1||face.scrollWidth>face.clientWidth+1).length";
      const worn = await boxes();
      assert.equal(await site.run(overflowing), 0, `the text stays in its card at ${width}`);
      await site.run("window.wornBefore=state.equipmentLoadout;state.equipmentLoadout={};renderEquipment();undefined");
      await site.settle();
      assert.equal(await boxes(), worn, `at ${width}`);
      await site.run("state.equipmentLoadout=wornBefore;renderEquipment();document.querySelector('[data-equipment-card=accessory]').click()");
      await site.settle();
      assert.deepEqual(await site.run("['.equipment-slot-card','.equipment-socket','.equipment-connector'].map(kind=>document.querySelectorAll(kind+'.is-selected').length)"), [1, 1, 1]);
      assert.ok(await site.run("document.querySelectorAll('.worn-effects .is-lit').length>0&&document.querySelectorAll('.worn-effects .is-dim').length>0"));
      await site.run('setSelectedEquipmentSlot(null)');
    }
  });

  await t.test('a card of the gear that grows on its own pushes the others, and its line follows it', async () => {
    // How far each line starts from the edge of its card, and the pairs of cards that overlap.
    const board = () => site.run(`(()=>{
      const svg=document.getElementById('equipmentConnectors').getBoundingClientRect();
      const cards=[...document.querySelectorAll('[data-equipment-card]')].map(card=>card.getBoundingClientRect());
      const gaps=[...document.querySelectorAll('[data-equipment-link]')].map(link=>{
        const card=document.querySelector('[data-equipment-card="'+link.dataset.equipmentLink+'"]').getBoundingClientRect();
        const [x,y]=link.querySelector('path').getAttribute('d').match(/-?[\\d.]+/g).map(Number);
        const left=x+svg.left-card.left,right=card.right-x-svg.left,top=y+svg.top-card.top,bottom=card.bottom-y-svg.top;
        const outX=Math.max(0,-left,-right),outY=Math.max(0,-top,-bottom);
        return outX||outY?Math.hypot(outX,outY):Math.min(left,right,top,bottom);
      });
      const overlaps=cards.filter((a,i)=>cards.slice(i+1).some(b=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1));
      return {gap:Math.round(Math.max(...gaps)),overlaps:overlaps.length};
    })()`);
    for (const width of [1440, 390]) {
      await open('equipmentMoves', width);
      // As when the font of the page arrives after the first drawing.
      await site.run("document.querySelectorAll('.equipment-slot-card').forEach(card=>{card.style.height='150px';})");
      await site.settle();
      assert.deepEqual(await board(), { gap: 0, overlaps: 0 }, `at ${width}`);
      await site.run('renderEquipment()');
    }
  });

  await t.test('the gear cards: a tab, a card unfolded with the keyboard, EQUIP, and an added socket', async () => {
    await open('equipmentMoves', 1440);
    const names = () => site.run("[...document.querySelectorAll('#customEquipmentList .deck-copy strong')].map(({textContent})=>textContent)");
    await site.run("window.gearBefore=structuredClone([state.equipmentCards,state.equipmentLoadout,state.equipmentLayout]);undefined");
    assert.equal((await names()).length, 5);
    await site.run("document.querySelector('#gearTabs [data-deck-category=feet]').focus();document.activeElement.click()");
    assert.deepEqual(await names(), ['Running Shoes']);
    assert.ok(await site.run("document.activeElement.matches('#gearTabs [data-deck-category=feet]')"), 'the keyboard stays on the tab');
    await site.run("(head=>{head.focus();head.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));})(document.querySelector('#customEquipmentList .deck-card-head'))");
    assert.ok(await site.run("document.activeElement.matches('.deck-card.is-open .deck-card-head')"), 'and on the card');
    await site.run("document.querySelector('[data-equip-custom-equipment]').click()");
    assert.equal(await site.run('state.equipmentLoadout.feet'), 'gear-5');
    assert.equal(await site.run('document.activeElement.textContent'), 'UNEQUIP', 'the same button takes it off');
    // A socket that the player adds is an Accessory, then has a category of its own.
    await site.run("$('toggleEquipmentEditor').click();$('addEquipmentCard').click()");
    const field = '[data-socket-category]', choose = value => site.run(`(field=>{field.value=${value};field.dispatchEvent(new Event('change',{bubbles:true}));})(document.querySelector('${field}'))`);
    const [box, card] = await places(field, '.equipment-slot-card.is-custom');
    assert.ok(box.width <= card.width && box.width > 90, 'its category can be read');
    assert.equal(await site.run(`document.querySelector('${field}').selectedOptions[0].textContent`), 'Accessory');
    const tabs = () => site.run("document.querySelectorAll('#gearTabs .deck-tab').length");
    assert.equal(await tabs(), 7);
    await choose("state.equipmentLayout.customCards[0].id");
    assert.equal(await tabs(), 8);
    assert.ok(await site.run(`document.activeElement.matches('${field}')`));
    await site.run("$('toggleEquipmentEditor').click();[state.equipmentCards,state.equipmentLoadout,state.equipmentLayout]=gearBefore;refreshEquipmentEffects();undefined");
  });

  await t.test('the icon of a gear card is automatic, from the gallery, or a picture of the player', async () => {
    await open('equipmentMoves', 1440);
    const shown = () => site.run("(art=>[art.querySelector('use').getAttribute('href'),art.querySelector('img')?.src.slice(0,16)||''])($('equipmentEditorArt'))");
    const write = (id, value) => site.run(`(field=>{field.value='${value}';field.dispatchEvent(new Event('change',{bubbles:true}));})($('${id}'))`);
    await site.run("window.cardsBefore=structuredClone(state.equipmentCards);openEquipmentEditor('gear-5')");
    assert.deepEqual(await shown(), ['#icon-boots', '']);
    await write('equipmentEditorItem', 'Go-Goggles');
    assert.equal((await shown())[1], 'https://cdn.jsde', 'the picture of the item');
    await write('equipmentEditorItem', '');
    await site.run("document.querySelector('[data-editor-look=gallery]').click();document.querySelector('[data-editor-icon=feather]').click()");
    assert.deepEqual(await shown(), ['#icon-feather', '']);
    assert.equal(await site.run('document.activeElement.dataset.editorIcon'), 'feather');
    // The picture is made small before it is kept.
    await site.run(`(async()=>{const canvas=Object.assign(document.createElement('canvas'),{width:900,height:600});canvas.getContext('2d').fillRect(0,0,900,600);
      const file=new File([await new Promise(done=>canvas.toBlob(done))],'own.png',{type:'image/png'}),list=new DataTransfer();list.items.add(file);
      const field=$('equipmentEditorPicture');field.files=list.files;await readGearPicture(field);})()`);
    assert.equal((await shown())[1], 'data:image/webp;');
    await site.run("$('equipmentCardForm').requestSubmit();undefined");
    assert.deepEqual(await site.run("(async()=>{const image=new Image();image.src=state.equipmentCards.find(({id})=>id==='gear-5').image;await image.decode();return [image.width,image.height];})()"), [160, 107]);
    // An item whose picture can't be loaded shows its icon.
    await site.run("Object.assign(state.equipmentCards.find(({id})=>id==='gear-5'),{image:'',itemId:'go-goggles'});renderEquipment();document.querySelector('#customEquipmentList .gear-picture').dispatchEvent(new Event('error'))");
    assert.deepEqual(await site.run("[document.querySelectorAll('#customEquipmentList .gear-picture').length,[...document.querySelectorAll('#customEquipmentList .game-icon')].every(icon=>icon.getClientRects().length)]"), [0, true]);
    await site.run('missingPictures.clear();state.equipmentCards=cardsBefore;refreshEquipmentEffects();undefined');
  });

  await t.test('the editor of a gear card writes what it gives, line by line', async () => {
    await open('equipment', 1440);
    const lines = () => site.run("[...document.querySelectorAll('.equipment-gift-row')].map(row=>[...row.querySelectorAll('.equipment-gift-kind,select,input:not([type=checkbox])')].map(field=>field.value??field.textContent).join(' '))");
    const press = kind => site.run(`document.querySelector('[data-add-gift="${kind}"]').click()`);
    const write = (selector, value) => site.run(`(field=>{field.value=${JSON.stringify(value)};field.dispatchEvent(new Event('change',{bubbles:true}));})($('equipmentCardDialog').querySelector('${selector}'))`);
    const save = () => site.run("(()=>{$('equipmentCardForm').requestSubmit();return $('equipmentCardDialog').open?$('equipmentEditorError').textContent:'';})()");
    await site.run("window.cardsBefore=structuredClone(state.equipmentCards);openEquipmentEditor('gear-5')");
    for (const kind of ['skill', 'capability', 'capability', 'ability', 'move']) await press(kind);
    assert.match(await save(), /Choose a Capability, or remove its line/);
    await write('[data-gift-name="0"]', 'Stealth');
    await write('[data-gift-value="0"]', '2');
    await write('[data-gift-value="0"]', '9');
    await write('[data-gift-name="1"]', 'overland');
    await write('[data-gift-value="1"]', '3');
    await write('[data-gift-name="2"]', 'Naturewalk');
    await write('[data-gift-name="3"]', 'Infiltrator');
    await write('[data-gift-name="4"]', 'Nothing');
    assert.deepEqual(await lines(), ['SKILL Stealth 2', 'CAPABILITY overland 3', 'CAPABILITY Naturewalk', 'ABILITY Infiltrator', 'MOVE Nothing']);
    assert.match(await save(), /Choose the terrains of Naturewalk/);
    await site.run("document.querySelector('[data-gift-terrain][value=Cave]').click()");
    assert.match(await save(), /“Nothing” is not a Move of these rules/);
    await site.run("document.querySelector('[data-remove-gift=\"4\"]').click()");
    assert.equal(await save(), '');
    assert.deepEqual(await site.run("state.equipmentCards.find(({id})=>id==='gear-5').gives"), [
      { kind: 'skill', name: 'Stealth', value: 2 }, { kind: 'capability', name: 'Overland', id: 'overland', value: 3 },
      { kind: 'capability', name: 'Naturewalk', id: 'naturewalk', terrains: ['Cave'] }, { kind: 'ability', name: 'Infiltrator', id: 'infiltrator' }
    ]);
    await site.run("openEquipmentEditor('gear-5')");
    assert.equal((await lines()).length, 4, 'the card opens as it was saved');
    const fill = part => site.run(`getComputedStyle(document.querySelector('${part}')).backgroundImage`);
    await site.run("$('equipmentCardDialog').close();equipGearCard('gear-5');activateTab('trainerHud')");
    assert.equal(await fill('.is-gear-boosted'), await fill('.stat-equipment-fill'), 'the gear has one colour, on the Skills and the Stats');
    // The parts of the bar of a Stat follow each other without a gap, up to its value.
    const bars = await site.run(`[...document.querySelectorAll('#combatStats .stat-fill')].map(bar=>{const box=one=>one.getBoundingClientRect();
      const ends=[box(bar).left,...[...bar.children].flatMap(part=>[box(part).left,box(part).right]),box(bar).right];
      return [0,2,4,6].every(index=>Math.abs(ends[index]-ends[index+1])<.1)&&box(bar).width/box(bar.parentElement).width;})`);
    const effective = await site.run('STAT_NAMES.map(stat=>effectiveStats()[stat])'), highest = Math.max(...effective);
    bars.forEach((share, index) => assert.ok(Math.abs(share - effective[index] / highest) < .01, `bar ${index}: ${share}`));
    await site.run("unequipSlot('feet');state.equipmentCards=cardsBefore;renderEquipment();undefined");
  });

  await t.test('a gear card gives Edges and Features, shown in blue in their category', async () => {
    await open('equipment', 1440);
    const press = kind => site.run(`document.querySelector('[data-add-gift="${kind}"]').click()`);
    const write = (selector, value) => site.run(`(field=>{field.value=${JSON.stringify(value)};field.dispatchEvent(new Event('change',{bubbles:true}));})($('equipmentCardDialog').querySelector('${selector}'))`);
    const save = () => site.run("(()=>{$('equipmentCardForm').requestSubmit();return $('equipmentCardDialog').open?$('equipmentEditorError').textContent:'';})()");
    await site.run("window.cardsBefore=structuredClone(state.equipmentCards);openEquipmentEditor('gear-5')");
    await press('edge');
    await write('[data-gift-name="0"]', 'Basic Skills');
    assert.match(await save(), /Basic Skills can’t be given by gear/);
    await write('[data-gift-name="0"]', 'Skill Stunt');
    assert.match(await save(), /Choose what Skill Stunt asks for/);
    await write('[data-gift-option="0"][data-option-key="skillName"]', 'Charm');
    await write('[data-gift-option="0"][data-option-key="choice"]', 'Haggle');
    await press('feature');
    await write('[data-gift-name="1"]', 'Signature Move');
    await write('[data-option-key="statChoice"]', 'Speed');
    await write('[data-gift-option="1"][data-option-key="choice"]', 'Tackle');
    assert.equal(await save(), '');
    assert.deepEqual(await site.run("state.equipmentCards.find(({id})=>id==='gear-5').gives"), [
      { kind: 'edge', name: 'Skill Stunt', id: 'skill-stunt', options: { skillName: 'Charm', choice: 'Haggle' } },
      { kind: 'feature', name: 'Signature Move', id: 'signature-move', options: { statChoice: 'Speed', choice: 'Tackle' } }
    ]);
    // Signature Move chooses a Move that the Trainer knows for good (Core p. 63).
    await site.run("state.trainerMoves[0].learned=true;equipGearCard('gear-5');activateTab('skillsAndEdges')");
    const cards = list => site.run(`[...document.querySelectorAll('#${list} .is-gear')].map(card=>[card.querySelector('strong'),...card.querySelectorAll('.deck-stat,.deck-line b')].map(text=>text.textContent).join(' · '))`);
    assert.ok((await cards('edgesList')).includes('Skill Stunt · Charm, Haggle'));
    await site.run("[...document.querySelectorAll('#edgesList .is-gear')].find(card=>/Haggle/.test(card.textContent)).querySelector('button').click()");
    assert.ok((await cards('featuresList')).includes('Signature Move · +1 SPEED · Tackle'));
    assert.equal(await site.run("document.querySelectorAll('.is-gear [data-remove],.is-gear select,.is-gear input').length"), 0, 'nothing to change here');
    await site.run("[...document.querySelectorAll('#edgesList [data-edit-custom-equipment=\"gear-5\"]')][0].click()");
    assert.equal(await site.run("$('equipmentEditorName').value"), 'Running Shoes');
    await site.run("$('equipmentCardDialog').close();unequipSlot('feet');state.equipmentCards=cardsBefore;refreshEquipmentEffects();undefined");
  });

  await t.test('the party has its storage beside it, then under it', async () => {
    await open('partyManagement', 1440);
    const [deck, storage] = await places('.party-deck-slots', '.pokemon-storage');
    assert.ok(beside(deck, storage));
    assert.equal(await columns('.party-deck-slots'), 6);
    const [figure, limit] = await places('.vital-value input', '.vital-value');
    assert.ok(figure.height < 30 && figure.width < 80 && limit.height < 30, 'the Hit Points and their limit are on one line of the dossier');
    await open('partyManagement', 1250);
    assert.equal(await columns('.party-deck-slots'), 3);
    for (const width of [700, 320]) {
      await open('partyManagement', width);
      const [narrow, under] = await places('.party-deck-slots', '.pokemon-storage');
      assert.ok(below(narrow, under), `storage at ${width}`);
      assert.equal(await columns('.pokemon-move-grid'), 1, `Moves at ${width}`);
    }
  });

  await t.test('each Type has its colours and its two sceneries', async () => {
    const types = [...new Set(require('../catalog.json').moves.map(move => move.type))];
    const looks = await site.run(`${JSON.stringify(types)}.map(type=>{const element=document.createElement('i');element.className=typeClass(type);document.body.append(element);const style=getComputedStyle(element),read=name=>style.getPropertyValue(name).trim();const look=[read('--type'),read('--type-edge'),read('--scenery'),read('--panel-scenery'),read('--type-tint')];element.remove();return look;})`);
    assert.equal(types.length, 18);
    looks.forEach(([colour, edge, scenery, panel, tint], index) => {
      const name = types[index].toLowerCase();
      assert.ok(colour && edge && colour !== edge && tint, name);
      assert.ok(scenery.includes(`assets/types/${name}.webp`) && panel.includes(`assets/types/panel/${name}.webp`), name);
    });
    // Two Types are told apart by their colour: far enough from each other in OKLab, which follows the eye.
    const colours = looks.map(([colour]) => oklab(colour));
    colours.forEach((one, index) => colours.slice(index + 1).forEach((other, next) =>
      assert.ok(Math.hypot(...one.map((part, at) => part - other[at])) > 0.1, `${types[index]} and ${types[index + 1 + next]}`)));
    // The name of a Type is readable on it.
    const tags = await site.run(`${JSON.stringify(types)}.map(type=>{document.body.insertAdjacentHTML('beforeend',pokemonTypeTag(type));
      const tag=document.body.lastElementChild,{color,backgroundColor}=getComputedStyle(tag);tag.remove();return [color,backgroundColor];})`);
    tags.forEach((pair, index) => {
      const [dark, light] = pair.map(colour => luminance(colour.match(/\d+/g).slice(0, 3).map(part => part / 255))).sort((a, b) => a - b);
      assert.ok((light + 0.05) / (dark + 0.05) >= 4.5, `text on ${types[index]}`);
    });
  });

  await t.test('a tag shows the symbol of its Type beside its name, and most pairs of Types fit on a line of the small cards', async () => {
    await site.load(trainer);
    const types = [...new Set(require('../catalog.json').moves.map(move => move.type))];
    // Tags whose symbol goes out of them or over their name.
    const misplaced = `[...document.querySelectorAll('.pokemon-type-tag')].filter(tag=>tag.getClientRects().length).filter(tag=>{
      const name=document.createRange();name.selectNode(tag.lastChild);const symbol=tag.querySelector('.type-symbol').getBoundingClientRect(),box=tag.getBoundingClientRect();
      return symbol.top<box.top||symbol.bottom>box.bottom||symbol.left<box.left||symbol.right>name.getBoundingClientRect().left;}).map(tag=>tag.textContent)`;
    // Share of the pairs of Types that take two lines in a place.
    const onTwoLines = place => site.run(`((box,types)=>{const pairs=types.flatMap((one,index)=>types.slice(index+1).map(other=>[one,other]));
      return pairs.filter(pair=>{box.innerHTML=pair.map(pokemonTypeTag).join('');const [first,second]=box.children;return second.offsetTop>first.offsetTop+4;}).length/pairs.length;
    })([...document.querySelectorAll('${place}')].find(one=>one.getClientRects().length),${JSON.stringify(types)})`);
    for (const [tab, place] of [['partyManagement', '.party-slot-tags'], ['trainerHud', '.hud-party-tags']]) for (const width of [1440, 390]) {
      await open(tab, width);
      assert.deepEqual(await site.run(misplaced), [], `${tab} at ${width}`);
      const share = await onTwoLines(place);
      assert.ok(share < 0.4, `${place} at ${width}: ${share}`);
    }
  });

  await t.test('the Contest Stats are folded until they are used or opened, in tiles, then in lines on a phone', async () => {
    await site.load(trainer);await open('partyManagement', 1440);
    const seen = selector => site.run(`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility())`);
    assert.deepEqual([await seen('.pokemon-contest .poffin-gauge'), await seen('.contest-stat')], [true, false]);
    await site.run("document.querySelector('[data-contest-fold]').click()");
    assert.equal(await seen('.contest-stat'), true);
    await site.run("(button=>{button.focus();button.click();})(document.querySelector('[data-poffin=Cute][data-delta=\"1\"]'))");
    assert.deepEqual([await seen('.contest-stat'), await site.run('selectedPokemon().poffins.Cute'), await site.run('document.activeElement.dataset.poffin')], [true, 1, 'Cute']);
    for (const [width, lines] of [[1440, 1], [390, 5], [320, 5]]) {
      await site.resize(width);
      assert.equal(await site.run("new Set([...document.querySelectorAll('.contest-stat')].map(one=>one.getBoundingClientRect().top)).size"), lines, String(width));
      assert.equal(await site.run("[...document.querySelectorAll('.contest-stat,[data-contest-fold]')].some(one=>one.scrollWidth>one.clientWidth+1)"), false, String(width));
    }
    // Once it is used, the panel opens by itself, and the player can still fold it. The dossier keeps its height, and so its scenery.
    const dossierHeight = () => site.run("document.querySelector('.pokemon-dossier').offsetHeight");
    await site.run("contestFolds.clear();renderPokemonParty()");
    assert.equal(await seen('.contest-stat'), true);
    const height = await dossierHeight();
    await site.run("document.querySelector('[data-contest-fold]').click()");
    assert.deepEqual([await seen('.contest-stat'), await dossierHeight()], [false, height]);
    await site.load(trainer);
  });

  await t.test('the Background field takes the whole width of the form', async () => {
    await open('trainerHud', 1440);
    await site.run("document.querySelectorAll('.identity-panel details').forEach(part=>{part.open=true;})");
    const [form, field] = await places('.identity-fields-grid', '.background-field');
    assert.ok(Math.abs(form.width - field.width) <= ROUNDING);
    assert.equal((await style('#background', 'resize')).resize, 'vertical');
  });

  await t.test('the wallpaper follows its setting, under a shade that keeps the text readable', async () => {
    const opacity = async value => { await site.run(`wallpaper.opacity=${value};applyWallpaper()`); return Number((await style('body', 'opacity', '::before')).opacity); };
    assert.deepEqual([await opacity(0), await opacity(80)], [0, 0.8]);
    assert.match((await style('body', 'backgroundImage', '::after')).backgroundImage, /gradient/);
  });

  await t.test('the notes are sorted in tabs, and typing in one is never interrupted', async () => {
    await site.load(trainer);await open('itemsGear', 1440);
    const click = selector => site.run(`document.querySelector(${JSON.stringify(selector)}).click()`);
    const count = selector => site.run(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    const type = async (selector, text) => {
      await site.run(`(field=>{field.focus();field.select();})(document.querySelector(${JSON.stringify(selector)}))`);
      await site.send('Input.insertText', { text });
    };
    const notes = await site.run('state.notes.length');
    assert.deepEqual([await count('#trainerNoteList .deck-card'), await count('#trainerNoteList .deck-group'), await count('#noteCategory input')], [notes, 3, 0]);
    // A note is written in the tab opened. Its title is that of its card at once.
    await click('#noteTabs [data-deck-category=quests]');
    await click('[data-add-note]');
    assert.equal(await site.run("document.activeElement.matches('[data-note-title]')"), true);
    await site.send('Input.insertText', { text: 'Find the map' });
    assert.equal(await site.run("document.querySelector('#trainerNoteList .is-open strong').textContent"), 'Find the map');
    assert.equal(await site.run('state.notes.at(-1).category'), 'quests');
    // A category of the player: its tab follows the name while it is typed, and the field keeps the focus.
    await click('[data-add-note-category]');
    await type('[data-note-category-name]', 'Factions');
    assert.equal(await site.run("document.activeElement.matches('[data-note-category-name]')"), true);
    assert.match(await site.run("document.querySelector('#noteTabs .is-active').textContent"), /FACTIONS\s*0 NOTES/);
    // Nothing goes out of the panel, at any width.
    for (const width of [1440, 1000, 390]) {
      await site.resize(width);
      assert.deepEqual(await site.run(`[...document.querySelectorAll('.trainer-notes-panel :is(.deck-tab,.deck-card,input,button)')]
        .filter(one=>one.scrollWidth>one.clientWidth+1&&one.tagName!=='INPUT').map(one=>one.textContent.trim())`), [], String(width));
    }
    // Another Trainer doesn't have this category: every note is shown.
    await site.load(trainer);
    assert.equal(await count('#trainerNoteList .deck-card'), notes);
  });

  await t.test('Enter confirms what is typed in a field', async () => {
    // Types a text in a field with the keyboard, then Enter, and waits for what it does.
    async function enter(selector, text) {
      await site.run(`(field=>{field.focus();field.select();})(document.querySelector(${JSON.stringify(selector)}))`);
      await site.send('Input.insertText', { text });
      const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
      await site.send('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...key });
      await site.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
      await site.settle();
    }
    const focused = () => site.run("document.activeElement.id||document.activeElement.tagName");

    await open('trainerHud', 1440);
    await enter('#hpValue', '12');
    assert.deepEqual([await site.run('state.hp'), await focused()], [12, 'BODY']);

    // The panel is drawn again, and would give the focus back to the field.
    await open('partyManagement', 1440);
    await enter('[data-pokemon-value=hp]', '9');
    assert.deepEqual([await site.run('pokemonView(selectedPokemon()).hp'), await focused()], [9, 'BODY']);

    await open('skillsAndEdges', 1440);
    const edges = await site.run('state.edges.length');
    await enter('#edgeToAdd', 'Traveler');
    assert.deepEqual([await site.run('state.edges.length'), await site.run('state.edges.at(-1).name'), await focused()], [edges + 1, 'Traveler', 'edgeToAdd']);
    await enter('#edgeToAdd', 'No such Edge');
    assert.equal(await site.run('state.edges.length'), edges + 1);

    await open('trainerClasses', 1440);
    await enter('#featureToAdd', 'Dive');
    assert.deepEqual([await site.run('state.features.at(-1).name'), await focused()], ['Dive', 'featureToAdd']);

    // A form is sent once, by its own button.
    await open('itemsGear', 1440);
    const items = await site.run('state.equipmentInventory.length');
    await enter('#inventoryAddName', 'Antidote');
    assert.equal(await site.run('state.equipmentInventory.length'), items + 1);
    await site.run("unfoldCard('0',{dataset:{deck:'notes'}});undefined");
    await enter('[data-note-text]', 'First line');
    assert.equal(await site.run('state.notes[0].text'), 'First line\n');
    // A long name wraps in its field, but stays one line: Enter confirms it.
    const name = 'A strange stone that nobody could identify, found by the harbor';
    await site.run("unfoldCard(String(state.equipmentInventory.findIndex(item=>!bookItem(item.name))),{dataset:{deck:'equipmentInventory'}});undefined");
    await enter('[data-inventory-name]', name);
    assert.deepEqual([await site.run(`state.equipmentInventory.some(item => item.name === ${JSON.stringify(name)})`), await focused()], [true, 'BODY']);
    const seen = `[...document.querySelectorAll('[data-inventory-name]')].find(field => field.value === ${JSON.stringify(name)})`;
    assert.ok(await site.run(`(field => field.scrollHeight <= field.clientHeight + 1)(${seen})`), 'the whole name is seen');

    await site.run(`${RESET};${DIALOGS['pokemon-form']};undefined`);
    await enter('#pokemonForm [name=nickname]', 'Ember');
    assert.deepEqual(await site.run("[selectedPokemon().nickname,$('pokemonDialog').open]"), ['Ember', false]);

    // The throw has no submit button: Enter only confirms the field.
    await site.run(`${RESET};${DIALOGS.capture};undefined`);
    await enter('#captureDialog [name=level]', '7');
    assert.deepEqual([await site.run("[capture.values.level,$('captureDialog').open]"), await focused()], [['7', true], 'BODY']);
    await site.run(RESET);
  });

  await t.test('a new Trainer is guided through the creation on a copy: the sheet only changes with DONE', async () => {
    const button = () => site.run("document.querySelector('[data-open-advance]')?.textContent||''");
    const click = selector => site.run(`document.querySelector(${JSON.stringify(selector)}).click();undefined`);
    await site.load(null);
    await open('trainerHud', 1440);
    const sheet = "[localStorage.getItem(TRAINER_KEY),document.querySelector('main').innerHTML]", before = await site.run(sheet);
    assert.match(await button(), /START CREATION\s*24 LEFT/);
    await click('[data-open-advance]');
    // The Background uses the action of the Skill Matrix, and an Edge keeps the fields of its card.
    await click('#advanceDialog [data-skill-rank="Athletics"][data-rank-index="3"]');
    await click('[data-advance-step="1"]');
    await click('[data-advance-take="edges"][data-advance-id="basic-skills"]');
    const skill = "#advanceDialog [data-entry='edges'][data-key='skillName']";
    await site.run(`(select=>{select.value='Command';select.dispatchEvent(new Event('change',{bubbles:true}));})(document.querySelector("${skill}"))`);
    assert.deepEqual(await site.run("[state.skills.Athletics,state.edges[0].skillName,$('advanceDialog').open]"), ['Adept', 'Command', true]);
    assert.equal(await site.run("document.querySelector('#advanceDialog .advance-row.is-taken').className"), 'learn-row advance-row is-taken', 'valid: no red');
    // Novice Command opens Ace Trainer; a Class the Trainer doesn't qualify for is only in the folded list, with what it needs.
    await click('[data-advance-step="2"]');
    assert.ok(await site.run("Boolean(document.querySelector('[data-advance-take=classes][data-advance-id=ace-trainer]'))"));
    assert.match(await site.run("document.querySelector('.advance-locked').textContent"), /CLASSES NOT OPEN YET[\s\S]*Needs/);
    await click('[data-advance-take="classes"][data-advance-id="ace-trainer"]');
    assert.equal(await site.run('state.classes[0].name'), 'Ace Trainer');
    // Its Features are chosen in its tree, as in the Classes tab, in a tab of its own.
    assert.equal(await site.run("document.querySelectorAll('#advanceDialog .class-tree-viewport').length"), 0, 'the lists have no tree');
    await click('[data-advance-tab="0"]');
    assert.ok(await site.run("Boolean(document.querySelector('#advanceDialog .class-tree-viewport[data-tree-class-id=ace-trainer] .tree-node'))"));
    // A name of a tab only goes on the next line between two words, down to a phone.
    for (const width of [390, 440, 620, 1440]) {
      await site.resize(width);
      await site.run("state.classes.push({name:'Coordinator'},{name:'Researcher'},{name:'Capture Specialist'});renderAdvanceDialog();undefined");
      const broken = await site.run(`[...document.querySelectorAll('#advanceDialog .class-tab-copy strong')].filter(({firstChild:text})=>[...text.data.matchAll(/\\S+/g)].some(({0:word,index})=>{
        const range=document.createRange();range.setStart(text,index);range.setEnd(text,index+word.length);return new Set([...range.getClientRects()].map(({top})=>top)).size>1;})).map(({textContent})=>textContent)`);
      await site.run('state.classes.length=1;renderAdvanceDialog();undefined');
      assert.deepEqual(broken, [], `at ${width}`);
    }
    await site.resize(1440);
    await click('[data-advance-tab="-1"]');
    // The search keeps its field, and the focus in it.
    await site.run("(field=>{field.focus();field.value='Agility';field.dispatchEvent(new Event('input',{bubbles:true}));})(document.querySelector('[data-advance-search]'))");
    assert.deepEqual(await site.run("[document.activeElement.dataset.advanceSearch,document.activeElement.value]"), ['', 'Agility']);
    // DONE waits for every step.
    await click('[data-advance-step="3"]');
    assert.deepEqual(await site.run("[document.querySelector('[data-finish-advance]').disabled,[...document.querySelectorAll('.advance-blockers button')].map(({textContent})=>textContent)]"),
      [true, ['1. BACKGROUND', '2. EDGES', '3. FEATURES', '4. STATS']]);
    await click('.advance-blockers [data-advance-step="1"]');
    assert.equal(await site.run('advance.step'), 1, 'what blocks DONE opens its step');
    // Nothing shows behind the window, nor is saved. The × and Escape ask before they lose the choices (decided by the user).
    const facts = "[$('advanceDialog').open,state.edges.length]";
    assert.deepEqual(await site.run(sheet), before);
    await site.run('window.asked=0;window.confirm=()=>{asked++;return false;};undefined');
    await click('#advanceDialog .window-close');
    await site.run("$('advanceDialog').dispatchEvent(new Event('cancel',{cancelable:true}));undefined");
    assert.deepEqual(await site.run(`[...${facts},asked]`), [true, 1, 2], 'refused: the window stays');
    assert.equal(await site.run("window.dispatchEvent(new Event('beforeunload',{cancelable:true}))"), false, 'leaving the page warns too');
    await site.run('window.confirm=()=>true;undefined');
    await click('#advanceDialog .window-close');
    assert.deepEqual(await site.run(facts), [false, 0]);
    assert.deepEqual(await site.run(sheet), before);
    // Opened again, and kept this time.
    await click('[data-open-advance]');
    await site.run("takeFromAdvance('edges','basic-skills');finishAdvance();undefined");
    assert.deepEqual(await site.run(`[...${facts},JSON.parse(localStorage.getItem(TRAINER_KEY)).edges[0].takenAt]`), [false, 1, 1]);
    assert.equal(await button(), '', 'the creation is done');
    await site.load(trainer);
    await open('trainerHud', 1440);
    assert.equal(await button(), '', 'built freely, with choices left: no button');
  });

  await t.test('the window offers only what the slots left can take; the tabs stay free (decided by the user)', async () => {
    const count = selector => site.run(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    const step = index => site.run(`showAdvanceStep(${index});undefined`);
    await site.load(null);
    await open('trainerHud', 1440);
    // Four Edges: none is offered, until one is removed.
    await site.run("state.edges=Array.from({length:4},()=>({name:'Basic Skills',skillName:'Combat'}));openAdvance();undefined");
    await step(1);
    assert.equal(await count('[data-advance-take=edges]'), 0);
    assert.match(await site.run("$('advanceContent').textContent"), /Every Edge slot is taken/);
    await site.run("document.querySelector('[data-remove=edges]').click();undefined");
    assert.ok(await count('[data-advance-take=edges]') > 0, 'removing one brings the list back');
    // A Class and three General Features fill the regular slots: only the free Training Feature is left (Core p. 13).
    await site.run(`state.classes=[{name:'Ace Trainer'}];
      state.features=generalFeatures().filter(item=>item.category!=='Training'&&!item.repeatable).slice(0,3)
       .map(item=>({name:item.name,featureId:item.id}));refreshPrerequisiteViews();undefined`);
    await step(2);
    assert.equal(await count('[data-advance-take=classes]'), 0, 'a Class would use a Feature slot');
    await site.run("document.querySelector('[data-advance-tab=\"0\"]').click();undefined");
    assert.equal(await count('#advanceDialog .tree-node-action.add'), 0, 'so would a Class Feature');
    await site.run("document.querySelector('[data-advance-tab=\"-1\"]').click();undefined");
    const offered = await site.run("[...document.querySelectorAll('[data-advance-take=features]')].map(button=>featureOf({featureId:button.dataset.advanceId})?.category)");
    assert.ok(offered.length && offered.every(category => category === 'Training'), offered.join());
    await site.run("document.querySelector('[data-advance-take=features]').click();undefined");
    assert.equal(await count('[data-advance-take]'), 0);
    assert.match(await site.run("$('advanceContent').textContent"), /Every Feature slot is taken/);
    await site.run('finishAdvance();undefined');
    await open(TABS.classes, 1440);
    assert.ok(await count('#classesList .tree-node-action.add') > 0, 'the Classes tab still offers them');
  });

  await t.test('the Edges a Feature gives are chosen with the Edges; RESET starts the window again', async () => {
    const count = selector => site.run(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    const edgesStep = () => site.run("document.querySelectorAll('.advance-steps small')[1].textContent");
    await site.load(null);
    await open('trainerHud', 1440);
    await site.run("state.rulesVersion='homebrew';useRules();openAdvance();showAdvanceStep(2);undefined");
    await site.run("takeFromAdvance('features','ow-the-edge');undefined");
    assert.match(await edgesStep(), /4 of 4 left · 2 options to choose/, 'Ow The Edge gives two Edges to choose (homebrew)');
    await site.run('showAdvanceStep(1);undefined');
    assert.equal(await count('#advanceContent .feature-options [data-pick-feature="ow-the-edge"]'), 2);
    // An Edge without options of its own: a Skill Edge would ask for its Skill.
    await site.run(`const field=document.querySelector('[data-pick-feature="ow-the-edge"]');
      const plain=id=>{const item=catalogFor('edges').find(edge=>edge.id===id);return !edgeOptionKeys(item).length&&!item.choice;};
      field.value=[...field.options].find(option=>option.value&&!option.disabled&&plain(option.value)).value;
      field.dispatchEvent(new Event('change',{bubbles:true}));undefined`);
    assert.match(await edgesStep(), /1 option to choose/);
    assert.match(await site.run("$('advanceContent').textContent"), /given by Ow The Edge/, 'the Edge it gave is among those taken');
    await site.run('finishAdvance();undefined');
    await open(TABS.edges, 1440);
    await site.run("unfoldCard(String(state.features.findIndex(({name})=>/^Ow/.test(name))),{dataset:{deck:'features'}});undefined");
    assert.equal(await count('#featuresList [data-pick-feature="ow-the-edge"]'), 2, 'its card in the tab has the same fields');
    const lists = '[state.features.length,state.edges.length]', noReset = "document.querySelector('[data-reset-advance]').disabled";
    await site.run("openAdvance();takeFromAdvance('edges','basic-skills');undefined");
    assert.deepEqual([await site.run(lists), await site.run(noReset)], [[1, 2], false]);
    await site.run('window.confirm=()=>true;document.querySelector("[data-reset-advance]").click();undefined');
    assert.deepEqual([await site.run(lists), await site.run(noReset)], [[1, 1], true], 'as the sheet is, with nothing more to start again');
    await site.run("$('advanceDialog').close()");
  });

  await t.test('the button of the creation or the Level up lengthens the portrait: nothing above it moves', async () => {
    // Where the name and the + are in the portrait, and how high it is. The demonstration Trainer isn't a valid sheet.
    const measure = `(()=>{const card=document.querySelector('.trainer-portrait').getBoundingClientRect();
      const top=selector=>Math.round(document.querySelector(selector).getBoundingClientRect().top-card.top);
      const planned=parseFloat(getComputedStyle(document.querySelector('.trainer-portrait')).minHeight);
      return {name:top('.portrait-name-input'),symbol:top('.avatar-symbol'),height:Math.round(card.height),planned};})()`;
    const moved = [];
    await site.load(trainer);
    await site.run('canLevelUp=()=>true;renderAdvance();undefined');
    for (const tab of [TABS.trainer, TABS.classes]) for (const width of [1440, 1100, 900, 390]) {
      await open(tab, width);
      assert.ok(await site.run("Boolean(document.querySelector('#advanceAction .advance-button'))"), 'a button shows');
      const shown = await site.run(measure);
      await site.run("$('advanceAction').innerHTML='';undefined");
      const hidden = await site.run(measure);
      await site.run('renderAdvance();undefined');
      const room = await site.run("parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--advance-height'))+parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--advance-gap'))");
      // Without the button, the + and the Level never make it taller than planned (v0.4.199).
      if (Math.abs(hidden.height - hidden.planned) > 1 || shown.name !== hidden.name || shown.symbol !== hidden.symbol || Math.abs(shown.height - hidden.height - room) > 1) {
        moved.push(`${tab} at ${width}: ${JSON.stringify({ shown, hidden })}`);
      }
    }
    assert.deepEqual(moved, []);
  });

  await t.test('the Experience Bank passes 10, and LEVEL UP or a Milestone gives one Level at a time (Core p. 461)', async () => {
    const click = selector => site.run(`document.querySelector(${JSON.stringify(selector)}).click();undefined`);
    const facts = "[state.level,state.experience,$('levelDisplay').textContent,$('experience').value]";
    await site.load(trainer);
    await open('trainerHud', 1440);
    // The demonstration Trainer isn't a valid sheet: what makes one is checked in advance.test.js.
    await site.run('canLevelUp=()=>experienceBank()>=10&&state.level<MAX_TRAINER_LEVEL;undefined');
    await site.run("(field=>{field.value='23';field.dispatchEvent(new Event('change',{bubbles:true}));})($('experience'))");
    assert.deepEqual(await site.run(facts), [20, 23, '20', '23'], 'the Level waits for the button');
    assert.match(await site.run("$('advanceAction').textContent"), /LEVEL UP\s*TO LEVEL 21/);
    await click('[data-level-up]');
    assert.deepEqual(await site.run(facts), [21, 13, '20', '23'], 'only the copy of the window has the new Level');
    assert.deepEqual(await site.run("[$('advanceDialog').open,$('advanceTitle').textContent]"), [true, 'Level 21'], 'what the Level gives');
    assert.match(await site.run("document.querySelector('.advance-steps').textContent"), /MILESTONES[\s\S]*EDGES[\s\S]*FEATURES[\s\S]*STATS/);
    await click('#advanceDialog .window-close');
    assert.deepEqual(await site.run(facts), [20, 23, '20', '23'], 'closed before DONE: neither the Level nor its cost');
    await click('[data-level-up]');
    await site.run('finishAdvance();undefined');
    assert.deepEqual(await site.run(facts), [21, 13, '21', '13'], 'DONE brings both');
    // The Level opens its window: a Milestone keeps the bank, a correction only sets the Level.
    await click('#levelDisplay');
    assert.equal(await site.run("$('levelDialog').open"), true);
    await click('[data-milestone-level-up]');
    await site.run('finishAdvance();undefined');
    assert.deepEqual(await site.run(facts), [22, 13, '22', '13']);
    await click('#levelDisplay');
    await site.run("(form=>{form.elements.level.value='20';form.requestSubmit();})($('levelForm'))");
    assert.deepEqual(await site.run(`[...${facts},$('levelDialog').open,$('advanceDialog').open]`), [20, 13, '20', '13', false, false]);
  });

  await t.test('a Pokémon that gains a Level shows LEVEL UP on its dossier until its player is DONE (Core p. 202)', async () => {
    const click = selector => site.run(`document.querySelector(${JSON.stringify(selector)}).click();undefined`);
    const button = "document.querySelector('#pokemonDossier .advance-button')?.textContent||''";
    await site.load(trainer);
    await open('partyManagement', 1440);
    assert.equal(await site.run(button), '', 'a save from before has nothing to see');
    // Typed on the dossier, Experience for one more Level opens the window.
    await site.run(`(field=>{const pokemon=selectedPokemon(),next=pokemonView(pokemon).progress.next;
      field.value=String(next);field.dispatchEvent(new Event('change',{bubbles:true}));})(document.querySelector('[data-pokemon-value=experience]'))`);
    assert.deepEqual(await site.run("[$('growthDialog').open,$('growthEyebrow').textContent]"), [true, 'LEVEL UP · CORE P. 202']);
    const points = "Object.values(selectedPokemon().statPoints).reduce((sum,value)=>sum+value,0)";
    const before = await site.run(points);
    await click('#growthContent [data-pokemon-stat="HP"][data-delta="1"]');
    assert.deepEqual(await site.run(`[${points},$('growthDialog').open]`), [before + 1, true], 'a Stat point spent in the window');
    await site.run("$('growthDialog').close()");
    assert.match(await site.run(button), /LEVEL UP\s*LV\. \d+ → \d+/);
    for (const width of [700, 390]) {
      await open('partyManagement', width);
      assert.ok(await site.run('document.documentElement.scrollWidth<=innerWidth'), `nothing overflows at ${width}`);
    }
    await click('#pokemonDossier .advance-button');
    await click('[data-growth-seen]');
    assert.equal(await site.run("$('growthEyebrow').textContent"), 'EXPERIENCE & EVOLUTION');
    await site.run("$('growthDialog').close()");
    assert.equal(await site.run(button), '');
  });

  await t.test('the Stats of a Pokémon keep their place at every width, by Base or not, and the order chosen is remembered', async () => {
    const click = selector => site.run(`document.querySelector(${JSON.stringify(selector)}).click();undefined`);
    // In each row, a part that covers the next one, or that leaves the row.
    const crowded = root => `[...document.querySelectorAll('${root} .pokemon-stat-row')].flatMap(row=>{
      const seen=[...row.children].filter(part=>part.getClientRects().length),text=part=>{const range=document.createRange();range.selectNodeContents(part);return range.getBoundingClientRect();};
      const boxes=seen.map(part=>/^(STRONG|SMALL|B)$/.test(part.tagName)||part.matches('.pokemon-stat-max')?text(part):part.getBoundingClientRect());
      const edge=row.getBoundingClientRect().right+1;
      return boxes.flatMap((box,index)=>box.right>edge||boxes[index+1]&&box.right>boxes[index+1].left+1?[row.className+' '+index]:[]);})`;
    await site.load(trainer);
    // With all that changes the Base Relations: a Poké Edge, a Feature and the rules version.
    await site.run(`PTU_CATALOG.pokemonRules={outOfBaseRelations:['HP']};state.classes.push({name:'Stat Ace',choice:'Speed'});
      updatePokemon(selectedPokemon().id,{pokeEdges:[{id:'attack-conflict',name:'Attack Conflict',choice:'Special Attack'}]});undefined`);
    const wrong = [];
    for (const width of [1440, 1250, 1000, 700, 390, 320]) for (const order of ['base', 'stat']) {
      await open('partyManagement', width);
      await click(`#pokemonDossier [data-stat-order="${order}"]`);
      const said = await site.run("[...document.querySelectorAll('#pokemonDossier .stat-freedom strong')].map(({textContent,parentElement})=>[textContent,parentElement.scrollWidth<=parentElement.clientWidth])");
      assert.deepEqual(said.sort(), [['NO LONGER A LIMIT', true], ['NOT LIMITED', true], ['OUT OF THE BASE RELATIONS', true]], `${order} at ${width}`);
      for (const [place, show] of [['#pokemonDossier', ''], ['#growthContent', 'selectedPokemon().seenLevel=40;openGrowthDialog();']]) {
        await site.run(`${show}undefined`);
        const found = await site.run(crowded(place));
        if (found.length) wrong.push(`${place} ${order} at ${width}: ${found}`);
      }
      await site.run("$('growthDialog').close()");
    }
    assert.deepEqual(wrong, []);
    // Chosen in the window, the order changes the dossier too, keeps the focus, and is there after a reload.
    await site.run('openGrowthDialog();undefined');
    await click('#growthContent [data-stat-order="base"]');
    assert.deepEqual(await site.run("[document.querySelectorAll('#pokemonDossier .stat-tier').length>0,document.activeElement.dataset.statOrder,localStorage.getItem(STAT_ORDER_KEY),$('growthDialog').contains(document.activeElement)]"),
      [true, 'base', 'base', true]);
    await site.run("$('growthDialog').close()");
  });

  await t.test('a dated choice is retrained from the Level window, once the question of the book is answered (Core p. 22)', async () => {
    const click = selector => site.run(`document.querySelector(${JSON.stringify(selector)}).click();undefined`);
    const apply = "document.querySelector('[data-retrain-apply]').disabled";
    // The demonstration Trainer has three dated choices: Arcane Training at Level 19, Kip Up and a point of Speed at Level 20.
    await site.load(trainer);
    await open('trainerHud', 1440);
    await click('#levelDisplay');
    assert.match(await site.run("$('levelContent').textContent"), /RETRAINING[\s\S]*BANK 4 XP[\s\S]*Level 19[\s\S]*Arcane Training[\s\S]*Level 20/);
    await click('[data-retrain-open="0"]');
    assert.deepEqual(await site.run(`[$('retrainDialog').open,$('levelDialog').open,$('retrainTitle').textContent,${apply}]`),
      [true, false, 'Arcane Training · Level 19', true], 'nothing is retrained before an answer and a choice');
    await click('[data-retrain-pick="0"]');
    assert.equal(await site.run(apply), true, 'a replacement alone is not enough');
    await click('[data-retrain-confirm]');
    const replacement = await site.run('retraining.offer[0].name');
    await click('[data-retrain-apply]');
    assert.deepEqual(await site.run("[state.experience,state.features.at(-1).name,state.features.at(-1).takenAt,$('levelDialog').open]"),
      [2, replacement, 19, true], 'the bank pays, and the replacement takes the Level of the choice');
    await site.run("$('levelDialog').close()");
  });

  await t.test('Pokémon files of another site are imported, a wrong one refused, and SELECT opens the dossier of one', async () => {
    const file = JSON.stringify({ name: 'Sneasel', level: 16, nickname: 'Frost', nature: { name: 'Relaxed' },
      abilities: [{ name: 'Inner Focus' }], moves: [{ name: 'Icy Wind' }], hitPoints: 35, hitPointsMax: 59 });
    await site.load(trainer);
    await open('partyManagement', 1440);
    const before = await site.run('state.pokemon.length');
    await site.run(`importPokemonFiles([new File([${JSON.stringify(file)}],'frost.json'),new File(['not json'],'notes.json')])`);
    const [count, imported, title, text] = await site.run('[state.pokemon.length,state.pokemon.at(-1),'
      + "$('pokemonImportTitle').textContent,$('pokemonImportContent').textContent]");
    assert.equal(count, before + 1);
    assert.deepEqual([imported.nickname, imported.speciesName, imported.damage], ['Frost', 'Sneasel', 24]);
    assert.equal(title, '1 Pokémon imported');
    assert.match(text, /Frost · Sneasel · Lv\. 16[\s\S]*Assumed: [\d,]+ Experience[\s\S]*notes\.json: not imported, as it isn't a JSON file\./);
    await site.run("document.querySelector('[data-import-select]').click();undefined");
    assert.deepEqual(await site.run("[$('pokemonImportDialog').open,selectedPokemonId===state.pokemon.at(-1).id]"), [false, true]);
  });

  await t.test('the Moves and Abilities of the Trainer and of a Pokémon have the same cards, and a Type keeps a drawing without its icon', async () => {
    await site.load({ ...trainer, trainerMoves: [{ name: 'Tackle', details: '' }, { name: 'Secret Handshake', details: '' }] });
    // Look of the first visible card of a selector: that of the card, of its icon, and the place of the icon in it.
    const look = selector => site.run(`(card=>{const badge=card.querySelector('.card-badge'),at=badge.getBoundingClientRect(),from=card.getBoundingClientRect();
      const {borderRadius,padding}=getComputedStyle(card);return [borderRadius,padding,at.width,at.height,at.left-from.left,at.top-from.top];})([...document.querySelectorAll(${JSON.stringify(selector)})].find(one=>one.getClientRects().length))`);
    for (const width of [1440, 390]) {
      await open('equipmentMoves', width);
      const move = await look('#trainerMoveList .element-card'), ability = await look('#trainerAbilityList .element-card');
      await open('partyManagement', width);
      assert.deepEqual(await look('.element-card[class*="type-"]'), move, `Moves at ${width}`);
      assert.deepEqual(await look('.element-card:not([class*="type-"])'), ability, `Abilities at ${width}`);
    }
    // The Damage Base stands out from the other figures.
    const size = async selector => parseFloat((await style(selector, 'fontSize')).fontSize);
    assert.ok(await size('.card-damage>b') > await size('.card-foot b') * 1.5);
    const scenery = await style('.element-card[class*="type-"]', 'backgroundImage');
    assert.match(scenery.backgroundImage, /assets\/types\/panel\//, 'the picture of its Type is behind a Move');
    // The picture hides the drawing, which shows once the picture fails, and stays when the card is drawn again.
    const drawing = "(badge=>[Boolean(badge.querySelector('.type-picture')),badge.querySelector('.type-icon').getClientRects().length>0])([...document.querySelectorAll('.element-card .card-badge[class*=type-]')].find(one=>one.getClientRects().length))";
    assert.deepEqual(await site.run(drawing), [true, false]);
    await site.run("[...document.querySelectorAll('.element-card .type-picture')].find(one=>one.getClientRects().length).dispatchEvent(new Event('error'))");
    assert.deepEqual(await site.run(drawing), [false, true]);
    await site.run('render()');
    assert.deepEqual(await site.run(drawing), [false, true]);
    // What the Pokémon knows stands out in the list, without the colours of a problem.
    await site.run("openLearnDialog('move');undefined");
    const [known, other] = await site.run("['.is-row.is-known','.is-row:not(.is-known)'].map(selector=>getComputedStyle(document.querySelector('dialog[open] '+selector)).borderTopColor)");
    assert.notEqual(known, other);
  });

  await t.test('the scenery stays behind the Pokémon on every portrait, and is large enough for a portrait as wide as the page', async () => {
    await site.load(trainer);
    await open('partyManagement', 1440);
    for (const portrait of ['.pokemon-art', '.party-slot-art', '.hud-party-art:not(.is-empty)']) {
      const scenery = await style(`${portrait}>.type-scenery`, 'filter'), light = await style(portrait, 'backgroundImage', '::after');
      assert.match(scenery.filter, /blur\(\dpx\) brightness\(0\.\d+\)/, portrait);
      assert.match(light.backgroundImage, /radial-gradient/, portrait);
    }
    for (const width of [620, 390]) {
      await open('partyManagement', width);
      const [picture, portrait] = await site.run(`(async()=>{const layer=document.querySelector('.pokemon-art>.type-scenery'),image=new Image();
        image.src=getComputedStyle(layer).backgroundImage.match(/url\\("([^"]+)"/)[1];
        await new Promise(done=>{image.onload=done;});return [image.naturalWidth,layer.clientWidth];})()`);
      assert.ok(picture * 1.5 > portrait, `${picture}px for a portrait of ${portrait}px`);
    }
  });

  assert.deepEqual(site.errors, [], 'errors of the page');
});
