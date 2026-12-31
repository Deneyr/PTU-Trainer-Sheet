'use strict';

/* The PDF, made in a browser: which pages it has, that nothing is cut, and that it is given to the print window. The look of its pages is
 * judged by eye. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { openSite, findChrome } = require('../scripts/visual/browser.js');
const { trainer } = require('../scripts/visual/trainer.js');
const { withCalls } = require('./helpers/app-functions.js');

const skip = !findChrome() && !process.env.CI && 'Google Chrome was not found';

test('a long text is cut after a sentence, or else between two words, and never loses anything', () => {
  const textPieces = Function(`${withCalls(['textPieces', 'PDF_PIECES', 'PDF_PIECE'])};return textPieces;`)(), words = text => text.split(/\s+/).join(' ');
  assert.deepEqual(textPieces('  One line.\n\nAnother one. '), ['One line.\nAnother one.'], 'short lines stay together');
  assert.deepEqual([undefined, '', ' \n '].map(textPieces), [[], [], []]);
  const sentences = 'A sentence of the story. '.repeat(100), pieces = textPieces(sentences);
  assert.ok(pieces.length > 3 && pieces.every(piece => piece.length <= 600 && piece.endsWith('.')));
  assert.equal(pieces.join(' '), words(sentences.trim()));
  const unended = 'word '.repeat(400).trim();
  assert.equal(textPieces(unended).join(' '), unended);
  assert.equal(textPieces('W'.repeat(1500)).join(''), 'W'.repeat(1500));
});

test('the PDF of a Trainer', { skip }, async t => {
  const site = await openSite(path.resolve(__dirname, '..'));
  t.after(() => site.close());
  // Makes the document without printing it, and describes each page: its look, its title, its text, and what goes out of its place.
  const documentOf = async (save, leftOut = []) => {
    await site.load(save);
    return site.run(`(async()=>{
      pdfView.left=new Set(${JSON.stringify(leftOut)});
      const run={frame:null,urls:[]};
      await makePdfDocument(run,chosenPdfParts());
      const pages=[...run.frame.contentDocument.querySelectorAll('.page')].map(page=>{
        const box=page.querySelector('.flow').getBoundingClientRect();
        const isOut=({left,right,bottom})=>left<box.left-1||right>box.right+1||bottom>box.bottom+1;
        const out=[...page.querySelectorAll('.area>*,.area .row>*')].filter(element=>isOut(element.getBoundingClientRect()));
        const tooLarge=[...page.querySelectorAll('.side,[data-fit]')].filter(isOverfull);
        return {look:page.className,title:page.querySelector('.head-title,.mon-name,.cover-first').textContent,text:page.textContent,
          continued:/Continued/.test(page.textContent),wrong:[...out,...tooLarge].map(element=>element.textContent.slice(0,60)),
          foot:page.querySelector('.foot b')?.textContent||'',pictures:page.querySelectorAll('[data-picture] img').length,
          icons:page.querySelectorAll('[data-picture] svg').length,
          bare:[...page.querySelectorAll('[data-scene]')].filter(place=>!place.querySelector('img')?.naturalWidth).length};
      });
      dropPdfDocument(run);
      return pages;
    })()`);
  };
  const wrong = pages => pages.flatMap(page => page.wrong.map(text => `${page.title}: ${text}`));

  await t.test('each part has its page, in order, and nothing is cut', async () => {
    const pages = await documentOf(trainer);
    assert.deepEqual(wrong(pages), []);
    assert.deepEqual(pages.filter(page => !page.continued).map(page => page.look),
      ['page cover', 'page trainer', 'page features', ...Array(6).fill('page mon'), 'page journal']);
    assert.deepEqual(pages.map(page => page.foot), pages.map((page, index) => index ? String(index + 1).padStart(2, '0') : ''));
    const text = pages.map(page => page.text).join(' ');
    const names = [...trainer.classes, ...trainer.features, ...trainer.edges, ...trainer.equipmentCards].map(({ name }) => name);
    const others = ['Ignis', 'Rattata', 'Bandages', 'Two sailors swear', 'Afraid of the rain.', 'Flamethrower', 'Phase Shift', 'Shadow Sneak'];
    assert.deepEqual([...names, ...others].filter(name => !text.includes(name)), [], 'everything is written');
    assert.ok(!text.includes('undefined') && !text.includes('NaN') && !text.includes('[object'));
    assert.ok(pages.every(page => !page.icons), 'every picture replaced its icon');
    assert.ok(pages.every(page => !page.bare), 'every scenery is loaded before the page is printed');
  });

  await t.test('long names and texts go on to other pages, whole', async () => {
    const story = Array.from({ length: 400 }, (_, index) => `Sentence number ${index} of a long story.`).join(' ');
    const pages = await documentOf({
      ...trainer, name: 'Maximilian-Alexander von Hohenzollern-Sigmaringen the Third', background: story,
      notes: [{ title: 'Story', text: story, category: 'quests' }, { title: 'Without spaces', text: 'W'.repeat(2000), category: 'quests' }],
      equipmentCards: trainer.equipmentCards.map(card => ({ ...card, description: story.slice(0, 700) })),
      equipmentInventory: Array.from({ length: 60 }, (_, index) => ({ name: `Thing ${index} of the attic`, category: 'keyItems', quantity: 1 })),
      pokemon: trainer.pokemon.map((one, index) => index ? one : { ...one, nickname: 'Sir Reginald the Unbelievably Magnificent', notes: story })
    });
    assert.deepEqual(wrong(pages), []);
    const count = (list, word) => list.map(page => page.text).join(' ').split(word).length - 1;
    assert.equal(count(pages.filter(page => /Maximilian/.test(page.title)), 'Sentence number'), 400, 'the background');
    assert.equal(count(pages.filter(page => /Reginald/.test(page.title)), 'Sentence number'), 400, 'the notes of the Pokémon');
    assert.equal(count(pages.filter(page => /Journal/.test(page.title)), 'of the attic'), 60, 'the bag');
    assert.ok(pages.some(page => page.continued));
  });

  await t.test('a new Trainer has a document too', async () => {
    const pages = await documentOf(null);
    assert.deepEqual(pages.map(page => [page.look, page.title]), [['page cover', 'Trainer'], ['page trainer', 'Trainer'], ['page features', 'Classes & Features']]);
    assert.deepEqual(wrong(pages), []);
  });

  await t.test('only the chosen parts are made, and an empty one is not offered', async () => {
    const pages = await documentOf(trainer, ['cover', 'features', 'gear', 'storage', ...trainer.pokemonParty.slice(1)]);
    assert.deepEqual(pages.map(page => page.title), ['Alexandra Montgomery', 'Ignis', 'Gear & Journal']);
    assert.ok(!/Bag|Storage/.test(pages[2].text) && pages[2].text.includes('Session 12'));
    await site.load(null);
    assert.deepEqual(await site.run('pdfParts().map(({id})=>id)'), ['cover', 'trainer', 'features']);
  });

  await t.test('the illustration comes first, a Shiny keeps its colours, and the icon of the Type is the last resort', async () => {
    await site.load(trainer);
    const pictures = await site.run("state.pokemonParty.map(id=>pokemonPictures(pokemonView(pokemonById(id))).filter(Boolean)[0].split('/').slice(-3).join('/'))");
    assert.match(pictures[0], /imagesHQ\/0006\.png$/);
    assert.match(pictures[2], /home\/shiny\/608\.png$/);
    assert.match(pictures[5], /other\/home\/201\.png$/, 'Unown has another letter in the illustrations');
    const [lead] = await site.run(`(async()=>{const {loadBitmap:bitmap,loadImage:image}=window;
      loadBitmap=loadImage=async()=>{throw Error('offline')};
      const run={frame:null,urls:[]};await makePdfDocument(run,chosenPdfParts());
      const pages=[...run.frame.contentDocument.querySelectorAll('.page')].map(page=>[page.querySelectorAll('[data-picture] img').length,page.querySelectorAll('[data-picture] svg').length]);
      dropPdfDocument(run);window.loadBitmap=bitmap;window.loadImage=image;return pages;})()`);
    assert.deepEqual(lead, [0, 7]);
  });

  await t.test('the button makes the document, prints it under the name of the Trainer, and closing the window drops it', async () => {
    await site.load(trainer);
    await site.run("document.querySelector('[data-open-pdf]').click();document.querySelector('[data-pdf-part=\"features\"]').click()");
    assert.equal(await site.run("pdfDialog.open&&pdfView.left.has('features')"), true);
    const printed = await site.run(`new Promise(done=>{const open=openPdfFrame;openPdfFrame=async()=>{openPdfFrame=open;const frame=await open();
      frame.contentWindow.print=()=>{done([document.title,frame.contentDocument.title,frame.contentDocument.querySelectorAll('.features').length]);
        frame.contentWindow.dispatchEvent(new Event('afterprint'));};return frame;};document.querySelector('[data-make-pdf]').click();})`);
    assert.deepEqual(printed, ['Alexandra Montgomery - Level 20', 'Alexandra Montgomery - Level 20', 0]);
    assert.deepEqual(await site.run("[document.title.includes('Trainer Profile'),document.querySelectorAll('.pdf-frame').length,document.querySelector('[data-make-pdf]').disabled]"), [true, 1, false]);
    await site.run('pdfDialog.close();new Promise(done=>setTimeout(done,50))');
    assert.deepEqual(await site.run("[pdfView.run,document.querySelectorAll('.pdf-frame').length]"), [null, 0]);
    assert.equal(await site.run('unsavedChanges().length&&state.name'), 'Alexandra Montgomery', 'the sheet is as before');
  });

  await t.test('closing the window while the document is made gives it up', async () => {
    await site.run("window.isPrinted=false;const drawn=printPdf;printPdf=()=>{window.isPrinted=true};openPdf();document.querySelector('[data-make-pdf]').click();pdfDialog.close();new Promise(done=>setTimeout(done,100))");
    const isOver = () => site.run("!document.querySelector('.pdf-frame')&&!pdfView.run");
    for (let tries = 0; !await isOver(); tries++) {
      assert.ok(tries < 100, 'the document is dropped');
      await new Promise(done => setTimeout(done, 100));
    }
    assert.equal(await site.run('window.isPrinted'), false);
  });

  assert.deepEqual(site.errors, []);
});
