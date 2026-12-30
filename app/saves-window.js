// The two windows of the saves: the earlier saves of the Trainer with what each one changed, and the Trainers of the folder to load.

const savesDialog=$('savesDialog'),loadDialog=$('loadDialog');
// The save selected, -1 for the sheet as it is now, and whether it is compared with now rather than with the save before it.
const savesView={index:-1,toNow:false};
// The Trainers found in the folder, [{file, trainer, saves}], or null while they are read.
let folderTrainers=null;

function openSaves(){
 Object.assign(savesView,{index:unsavedChanges().length||!trainerSaves.length?-1:0,toNow:false});
 renderSaves();
 if(!savesDialog.open)savesDialog.showModal();
}
function renderSaves(){
 $('savesFile').textContent=trainerFile.name||'NO FILE YET';
 $('savesTitle').textContent=fileConflict?'This file changed elsewhere':'Saves';
 $('savesContent').innerHTML=fileConflict?conflictMarkup():savesMarkup();
}

// ---------- The folder

function folderMarkup(title,note,isReady=true){
 const buttons=(saveFolder.access==='ask'?'<button type="button" data-reconnect-folder>RECONNECT</button>':'')
  +`<button type="button" data-change-save-folder>${saveFolder.handle?'CHANGE':'CHOOSE'} FOLDER…</button>`;
 return `<div class="${classNames('save-folder',!isReady&&'is-late')}"><svg aria-hidden="true">`
  +`<use href="#save-icon-folder"/></svg><p><strong>${esc(title)}</strong>`
  +`<small>${esc(note)}</small></p>${canUseFolder()?buttons:''}</div>`;
}
function trainerFolderMarkup(){
 if(!canUseFolder())return folderMarkup(trainerFile.name||'No file yet',
  'This browser can’t write in a folder: SAVE downloads the file. Between two saves, your changes are only in this browser.',false);
 if(!saveFolder.handle)return folderMarkup('No folder yet',
  'SAVE asks for a folder of your disk, once. Your Trainers are then written there.',false);
 if(!trainerFile.name)return folderMarkup(saveFolder.handle.name,'This Trainer isn’t there yet: SAVE writes its file.',false);
 const title=`${saveFolder.handle.name} / ${trainerFile.name}`;
 if(saveFolder.access==='ask')return folderMarkup(title,
  'The browser asks you to allow this folder again. Nothing is written there until then.',false);
 if(diskProblem)return folderMarkup(title,`Not written on the disk: ${diskProblem}`,false);
 return folderMarkup(title,trainerFile.pending?'Writing on your disk…':'On your disk · every change is written there by itself');
}

// ---------- The saves and their changes

// The changes that a line of the list shows, or null for the oldest save, which has nothing before it.
function changesOf(index){
 if(index<0)return unsavedChanges();
 const before=trainerSaves[index+1];
 return before?comparedTrainers(before.trainer,trainerSaves[index].trainer):null;
}
function savesMarkup(){
 savesView.index=Math.min(savesView.index,trainerSaves.length-1);
 const lines=[-1,...trainerSaves.keys()].map(saveLine);
 // The changes come right after their save, where the window is too narrow for two columns.
 lines.splice(savesView.index+2,0,saveChangesMarkup());
 return trainerFolderMarkup()+`<div class="save-history" style="--saves:${trainerSaves.length+1}">${lines.join('')}</div>`
  +'<footer class="window-actions"><span class="advance-note">The last save and the 10 before it are kept, in the file too.</span>'
  +'<button type="button" data-new-trainer>NEW TRAINER</button></footer>';
}
function saveLine(index){
 const {at,trainer}=index<0?{trainer:sheetTrainer()}:trainerSaves[index],found=changesOf(index),count=found?.length;
 const text=index<0?(count?`${changeText(count)} to save`:'Nothing to save')
  :dotted(index===0&&'Last save',found?changeText(count):'The first one kept');
 return `<button type="button" class="${classNames('save-line',index<0&&count&&'is-changed')}" data-show-save="${index}"`
  +` aria-pressed="${index===savesView.index}"><strong>${esc(index<0?'Now, on the sheet':saveDate(at))}</strong>`
  +`<b>LV ${esc(trainer.level||1)}</b><small>${esc(text)}</small></button>`;
}
function saveChangesMarkup(){
 const {index,toNow}=savesView,isNow=index<0;
 const found=toNow&&!isNow?comparedTrainers(trainerSaves[index].trainer,sheetTrainer()):changesOf(index);
 const title=isNow?'Since the last save':toNow?'From this save to now':'What this save changed';
 const compare=(value,label)=>`<button type="button" data-compare-save="${value}" aria-pressed="${toNow===(value==='now')}">${label}</button>`;
 return `<section class="save-changes"><header><h3>${title}</h3>${isNow?'':'<button type="button" class="save-back" '
  +`data-go-back-save="${index}">GO BACK TO THIS SAVE</button>`}</header>`
  +(isNow?'':`<div class="save-compare">${compare('before','SINCE THE SAVE BEFORE')}${compare('now','UP TO NOW')}</div>`)
  +(found?.length?areaMarkup(found):`<p class="advance-note">${found?'No change.':'No save before this one is kept.'}</p>`)+'</section>';
}
function areaMarkup(rows){
 const areas=[...new Set(rows.map(({area})=>area))];
 return areas.map(area=>`<section><h4>${esc(area)}</h4><ul>${rows.filter(row=>row.area===area).map(changeRow).join('')}</ul></section>`).join('');
}
const CHANGE_MARKS={added:['＋','Added'],removed:['−','Removed'],changed:['↻','Changed']};
function changeRow({kind,name,details}){
 const [mark,word]=CHANGE_MARKS[kind];
 return `<li class="save-change is-${kind}"><i aria-hidden="true">${mark}</i><span><span class="visually-hidden">${word}: </span>${esc(name)}</span>`
  +`<small>${esc(dotted(...details))}</small></li>`;
}
function conflictMarkup(){
 const rows=comparedTrainers(fileConflict.trainer,sheetTrainer());
 return '<p class="advance-note">Another computer, or another tab, wrote this file while this sheet changed too. Choose the one to go on with:'
  +' the other one is kept in the saves.</p>'
  +`<section class="save-changes"><header><h3>From the file to this sheet</h3></header>${areaMarkup(rows)}</section>`
  +'<footer class="window-actions"><button type="button" data-resolve-conflict="file">TAKE THE FILE</button>'
  +'<button type="button" class="is-primary" data-resolve-conflict="sheet">KEEP THIS SHEET</button></footer>';
}

// ---------- LOAD

// Without a folder, the browser asks for the file itself.
async function openLoad(){
 if(!canUseFolder()){$('importInput').click();return;}
 folderTrainers=null;
 renderLoad();
 loadDialog.showModal();
 await listFolder();
}
async function listFolder(){
 if(saveFolder.access!=='granted'){renderLoad();return;}
 // The file of this Trainer must be up to date in the list.
 await writeToDisk();
 const files=await Promise.all((await folderFileNames()).map(folderFile));
 const read=await Promise.all(files.filter(Boolean).map(async file=>({file,...await readTrainerFile(file)})));
 folderTrainers=read.filter(({trainer})=>trainer).sort((a,b)=>b.saves[0].at<a.saves[0].at?-1:1);
 renderLoad();
}
function renderLoad(){
 $('loadContent').innerHTML=loadFolderMarkup()+`<div class="save-files">${(folderTrainers||[]).map(trainerLine).join('')}</div>`
  +'<footer class="window-actions"><button type="button" data-other-trainer-file>OTHER FILE…</button>'
  +'<button type="button" data-new-trainer>NEW TRAINER</button></footer>';
}
function loadFolderMarkup(){
 if(!saveFolder.handle)return folderMarkup('No folder yet','Choose the folder of your disk where your Trainers are, or a file on its own.',false);
 if(saveFolder.access==='ask')return folderMarkup(saveFolder.handle.name,'The browser asks you to allow this folder again.',false);
 const count=folderTrainers?.length;
 const note=folderTrainers?`${count||'No'} Trainer${count===1?'':'s'} in this folder of your disk`:'Reading the folder…';
 return folderMarkup(saveFolder.handle.name,note);
}
function trainerLine({file,trainer,saves}){
 const isOpen=file.name===trainerFile.name;
 return `<button type="button" class="save-line" data-open-trainer-file="${esc(file.name)}" aria-pressed="${isOpen}">`
  +`<strong>${esc(trainer.name||'Unnamed Trainer')}</strong><b>LV ${esc(trainer.level||1)}</b>`
  +`<small>${esc(dotted(file.name,isOpen&&'open now',`saved ${saveDate(saves[0].at)}`))}</small></button>`;
}
async function openFolderTrainer(name){
 if(name===trainerFile.name){loadDialog.close();return;}
 const file=await folderFile(name);
 if(file)await loadTrainerFile(file,name);
}

// ---------- The actions

async function withFolder(act){
 await act();
 if(loadDialog.open)await listFolder();
}
onAction('click',{
 openSaves,loadTrainer:reported(openLoad),openTrainerFile:reported(openFolderTrainer),otherTrainerFile:()=>$('importInput').click(),
 showSave:index=>{Object.assign(savesView,{index:Number(index),toNow:false});renderSaves();},
 compareSave:value=>{savesView.toNow=value==='now';renderSaves();},
 changeSaveFolder:reported(()=>withFolder(changeFolder)),reconnectFolder:reported(()=>withFolder(folderReady)),
 closeSaves:()=>savesDialog.close(),closeLoad:()=>loadDialog.close()
});
$('importInput').addEventListener('change',reported(async ({target})=>{
 const [file]=target.files;
 target.value='';
 if(file)await loadTrainerFile(file);
}));
for(const dialog of [savesDialog,loadDialog])dialog.addEventListener('click',({target})=>{if(target===dialog)dialog.close();});
