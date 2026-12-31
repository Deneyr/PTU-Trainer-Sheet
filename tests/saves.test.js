'use strict';

/* SAVE, LOAD and RESET in a browser, with a real folder: the private one that Chrome gives each site stands for the folder of the disk,
 * as the window that chooses one can't be used here. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { openSite, findChrome } = require('../scripts/visual/browser.js');
const { trainer } = require('../scripts/visual/trainer.js');

const skip = !findChrome() && !process.env.CI && 'Google Chrome was not found';

test('the saves of a Trainer', { skip }, async t => {
  const site = await openSite(path.resolve(__dirname, '..'));
  t.after(() => site.close());
  // The folder chosen: `name`, in the private folder of the site.
  const choose = name => site.run(`window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('${name}',{create:true});undefined`);
  // Presses a button, then waits for all it started: a fixed delay is too short on a busy machine. Counts the async functions at work.
  const press = selector => site.run(`(async()=>{
    if(!window.atWork){
      window.atWork=new Set();
      for(const name of Object.getOwnPropertyNames(window)){
        const act=Object.getOwnPropertyDescriptor(window,name).value;
        if(act?.constructor?.name!=='AsyncFunction')continue;
        window[name]=(...given)=>{const work=act(...given),over=()=>atWork.delete(work);atWork.add(work);work.then(over,over);return work;};
      }
    }
    document.querySelector('${selector}').click();
    for(let quiet=0;quiet<3;quiet=atWork.size?0:quiet+1){await diskWriting;await new Promise(done=>setTimeout(done,20));}
  })()`);
  const files = () => site.run('folderFileNames().then(names=>names.sort())');
  const file = name => site.run(`folderFile('${name}').then(one=>one.text()).then(JSON.parse)`);
  const bar = () => site.run("[$('saveFileName').textContent,$('saveFileState').textContent.replace(/·.*/,'·'),$('saveBtn').disabled,$('resetBtn').disabled]");
  const money = value => site.run(`state.money=${value};$('money').value=${value};save();writeToDisk().then(()=>{})`);
  // Writes the file as another computer would.
  const elsewhere = (name, change) => site.run(`(async()=>{const data=JSON.parse(await (await folderFile('${name}')).text());(${change})(data);
    await new Promise(done=>setTimeout(done,20));await writeFolderFile('${name}',JSON.stringify(data));})()`);
  // The page starts again with what the browser kept.
  const visitAgain = async () => {
    await site.run('window.isEarlierVisit=true;setTimeout(()=>location.reload());undefined');
    const isReady = () => site.run("!window.isEarlierVisit&&document.readyState==='complete'&&saveFolder.access==='granted'").catch(() => false);
    for (let tries = 0; !await isReady(); tries++) {
      assert.ok(tries < 200, 'the page finds its folder again');
      await new Promise(done => setTimeout(done, 100));
    }
    await site.run('diskWriting.then(()=>{})');
  };

  await site.load(null);
  await choose('Trainers');

  await t.test('a new Trainer has nothing to save, and one never saved can only be saved', async () => {
    assert.deepEqual(await bar(), ['New Trainer', 'nothing to save yet', true, true]);
    await site.load(trainer);
    await choose('Trainers');
    assert.deepEqual(await bar(), ['No file yet', 'not saved yet', false, true]);
  });

  await t.test('SAVE writes the file in the folder, then every change goes there by itself', async () => {
    await press('[data-save-trainer]');
    assert.deepEqual(await bar(), ['Alexandra Montgomery.json', 'saved ·', true, true]);
    assert.deepEqual(await files(), ['Alexandra Montgomery.json']);
    await money(777);
    assert.deepEqual((await bar()).slice(1), ['1 change to save', false, false]);
    const written = await file('Alexandra Montgomery.json');
    assert.deepEqual([written.money, written.saves.list.length, written.saves.list[0].trainer.money], [777, 1, 12345]);
    // Without waiting to be asked, too.
    await site.run('state.money=778;$("money").value=778;save();new Promise(done=>setTimeout(done,DISK_DELAY+400))');
    assert.equal((await file('Alexandra Montgomery.json')).money, 778);
  });

  await t.test('RESET goes back to the last save, and an earlier save comes back as a change', async () => {
    await press('[data-reset-trainer]');
    assert.deepEqual([await site.run('state.money'), ...(await bar()).slice(2)], [12345, true, true]);
    await money(500);
    await press('[data-save-trainer]');
    assert.equal(await site.run('trainerSaves.length'), 2);
    await site.run('openSaves()');
    await press('[data-show-save="1"]');
    await press('[data-go-back-save="1"]');
    assert.deepEqual(await site.run('[state.money,trainerSaves.length,unsavedChanges().length,savesDialog.open]'), [12345, 2, 1, false]);
  });

  await t.test('the window of the Level up never reaches the file', async () => {
    await site.run("state.classes[0].picked='kept';save();startDraft(()=>{state.level=33;});writeToDisk().then(()=>{})");
    assert.equal((await file('Alexandra Montgomery.json')).level, 20);
    await site.run('discardDraft();delete state.classes[0].picked;save();writeToDisk().then(()=>{})');
  });

  await t.test('the next visit finds the folder, the file and the saves again', async () => {
    await visitAgain();
    assert.deepEqual(await site.run('[saveFolder.access,trainerFile.name,trainerSaves.length,state.money]'), ['granted', 'Alexandra Montgomery.json', 2, 12345]);
  });

  await t.test('a browser that lost everything loads it all from the folder', async () => {
    await site.load(null);
    await site.run('Object.assign(saveFolder,{handle:null,access:""});undefined');
    await choose('Trainers');
    await press('[data-load-trainer]');
    await press('#loadDialog [data-change-save-folder]');
    assert.equal(await site.run("document.querySelectorAll('[data-open-trainer-file]').length"), 1);
    await press('[data-open-trainer-file]');
    assert.deepEqual(await site.run('[state.name,trainerSaves.length,unsavedChanges().length,trainerFile.pending,loadDialog.open]'), ['Alexandra Montgomery', 2, 1, false, false]);
  });

  await t.test('a file changed elsewhere is followed, unless the sheet changed too', async () => {
    await elsewhere('Alexandra Montgomery.json', 'data=>{data.money=42;}');
    await site.run('syncWithDisk().then(()=>{})');
    assert.deepEqual(await site.run('[state.money,Boolean(fileConflict)]'), [42, false]);
    await elsewhere('Alexandra Montgomery.json', 'data=>{data.money=43;}');
    await money(44);
    assert.deepEqual(await site.run('[state.money,Boolean(fileConflict),savesDialog.open]'), [44, true, true]);
    assert.equal((await file('Alexandra Montgomery.json')).money, 43, 'nothing is written over it before the choice');
    await press('[data-resolve-conflict="file"]');
    await site.run('writeToDisk().then(()=>{})');
    // The other one is the save before it.
    assert.deepEqual(await site.run('[state.money,unsavedChanges().length,trainerSaves[1].trainer.money,fileConflict]'), [43, 0, 44, null]);
    assert.equal((await file('Alexandra Montgomery.json')).saves.list[1].trainer.money, 44);
  });

  await t.test('a new Trainer of the same name gets a file of its own', async () => {
    await press('#savesDialog [data-new-trainer]');
    assert.deepEqual(await bar(), ['New Trainer', 'nothing to save yet', true, true]);
    await site.run("$('name').value='Alexandra Montgomery';save()");
    await press('[data-save-trainer]');
    assert.deepEqual(await files(), ['Alexandra Montgomery (2).json', 'Alexandra Montgomery.json']);
    assert.equal((await file('Alexandra Montgomery.json')).money, 43);
  });

  await t.test('another folder gets the file, and follows the one it already has', async () => {
    await choose('Moved');
    await site.run('changeFolder().then(()=>{})');
    assert.deepEqual([await files(), await site.run('trainerFile.name')], [['Alexandra Montgomery (2).json'], 'Alexandra Montgomery (2).json']);
    await choose('Trainers');
    await site.run('changeFolder().then(()=>{})');
    assert.equal((await files()).length, 2);
  });

  await t.test('an old export is loaded with one save, and what is no Trainer is refused', async () => {
    const load = text => site.run(`loadTrainerFile(new File([${JSON.stringify(text)}],'old.json')).then(()=>{})`);
    await load(JSON.stringify(trainer));
    assert.deepEqual(await site.run('[state.name,state.level,trainerSaves.length,unsavedChanges().length,trainerFile.name]'), ['Alexandra Montgomery', 20, 1, 0, '']);
    assert.equal((await bar())[2], false, 'its file isn’t in the folder yet');
    await load('{"skills":1}');
    await load('not JSON');
    assert.equal(await site.run('state.level'), 20);
  });

  await t.test('a folder to allow again, and a disk that refuses, are told on the bar', async () => {
    await press('[data-save-trainer]');
    await site.run("saveFolder.access='ask';renderSaveBar()");
    assert.deepEqual([(await bar())[1], await site.run("$('reconnectBtn').hidden")], ['folder to reconnect', false]);
    await site.run("saveFolder.access='granted';window.writeFolderFile=async()=>{throw Error('no room left');};undefined");
    await money(1);
    assert.deepEqual([(await bar())[1], await site.run('trainerFile.pending')], ['not written on the disk', true]);
  });

  await t.test('without folders, SAVE downloads the file and LOAD asks for one', async () => {
    await site.load(trainer);
    await site.run(`window.canUseFolder=()=>false;window.downloads=[];HTMLAnchorElement.prototype.click=function(){downloads.push(this.download);};
      $('importInput').click=()=>downloads.push('asked');undefined`);
    await press('[data-save-trainer]');
    await press('[data-load-trainer]');
    assert.deepEqual(await site.run('downloads'), ['Alexandra Montgomery.json', 'asked']);
    assert.deepEqual(await bar(), ['Alexandra Montgomery.json', 'saved ·', true, true]);
  });

  assert.deepEqual(site.errors, []);
});
