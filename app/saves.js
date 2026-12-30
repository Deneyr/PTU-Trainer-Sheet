/* SAVE, LOAD and RESET (decided by the user). The file of the Trainer, in the folder chosen by the player, is the reference: every change is
 * written there by itself, and SAVE adds a save to its history. The browser keeps a copy of both, for when the folder can't be used.
 * The format of the file and the comparison of two saves are in save-engine.js, the folder in save-folder.js. */

const saveEngine=window.PTUSaveEngine;
const SAVES_KEY='ptu-trainer-saves-v1',FILE_KEY='ptu-trainer-file-v1';
const DISK_DELAY=1500;
// The saves of the Trainer, from the newest.
let trainerSaves=[];
/* The file of the Trainer: name, empty until its first save; modified, its date when it was last read or written here, which tells when
 * something else changed it; pending, whether the sheet has something that the file doesn't have yet. */
let trainerFile=newTrainerFile();
// What the disk refused, and the content of a file changed elsewhere while the sheet changed too, until the player chooses.
let diskProblem='',fileConflict=null;

function newTrainerFile(name='',modified=0){return {name,modified,pending:false};}
// The Trainer of the sheet, even while the window of the Level up works on its copy.
function sheetTrainer(){return trainerDraft?.sheet||state;}
function trainerCopy(){return JSON.parse(JSON.stringify(sheetTrainer()));}
function comparedTrainers(before,after){
 return saveEngine.changes(before,after,{levelOf:experience=>pokemonEngine.levelFor(window.PTU_CATALOG.experienceChart,experience||0)});
}
// What changed since the last save, or since a new Trainer.
function unsavedChanges(){
 const trainer=sheetTrainer();
 return comparedTrainers(trainerSaves[0]?.trainer||{...DEFAULT_STATE,rulesVersion:trainer.rulesVersion},trainer);
}

// ---------- The copy of the browser

function storeSaves(){
 // The Trainer itself comes first: the oldest saves are left out when there isn't enough room. Those of the file stay there.
 for(let count=trainerSaves.length;count>=0;count--){
  try{localStorage.setItem(SAVES_KEY,JSON.stringify(saveEngine.packSaves(trainerSaves.slice(0,count))));return;}catch{}
 }
}
function storeFile(){try{localStorage.setItem(FILE_KEY,JSON.stringify(trainerFile));}catch{}}
function stored(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
/* The start of the page. trainer: the one stored, before the sheet put it in its current form: when it was as in its last save, it still is
 * after that, even if a new version of the sheet stores it in another way. */
async function startSaves(trainer){
 trainerSaves=saveEngine.unpackSaves(stored(SAVES_KEY));
 trainerFile={...newTrainerFile(),...stored(FILE_KEY)};
 if(trainer)followForm(trainer);
 renderSaveBar();
 await restoreFolder();
 await syncWithDisk();
}
function followForm(trainer){
 const [last,...others]=trainerSaves;
 if(last&&saveEngine.isSameTrainer(last.trainer,trainer))trainerSaves=[{...last,trainer:trainerCopy()},...others];
}

// ---------- The disk

function canWriteFile(){return saveFolder.access==='granted'&&Boolean(trainerFile.name)&&!fileConflict;}
let diskTimer=0,diskWriting=Promise.resolve(),changeCount=0;
// Called by save(), at each change of the Trainer.
function trainerChanged(){
 changeCount++;
 if(trainerFile.name){trainerFile.pending=true;storeFile();}
 clearTimeout(diskTimer);
 if(canWriteFile())diskTimer=setTimeout(writeToDisk,DISK_DELAY);
 renderSaveBar();
}
// The disk does one thing at a time, in their order.
function inTurn(act){
 diskWriting=diskWriting.then(()=>onDisk(act));
 return diskWriting;
}
// What is already being written is waited for.
function writeToDisk(){
 clearTimeout(diskTimer);
 return canWriteFile()&&trainerFile.pending?inTurn(writeTrainerFile):diskWriting;
}
async function writeTrainerFile(){
 if(!canWriteFile()||!trainerFile.pending)return;
 const file=trainerFile,found=await folderFile(file.name);
 if(found&&found.lastModified!==file.modified&&!await adoptFile(found))return;
 const written=changeCount;
 file.modified=await writeFolderFile(file.name,JSON.stringify(saveEngine.writeFile(trainerCopy(),trainerSaves)));
 if(changeCount===written)file.pending=false;
}
// Does something with the folder, and says what the disk refused instead of failing.
async function onDisk(act){
 try{await act();diskProblem='';}
 catch(error){
  if(error.name==='NotAllowedError')saveFolder.access='ask';
  else diskProblem=error.message||String(error);
 }
 storeFile();
 renderSaveBar();
}
// Reads the file again when the folder comes back, then writes what it doesn't have.
async function syncWithDisk(){
 await inTurn(async ()=>{
  if(!canWriteFile())return;
  const found=await folderFile(trainerFile.name);
  if(found)await adoptFile(found);
  else trainerFile.pending=true;
 });
 await writeToDisk();
}
/* Follows the file when something else wrote it, as another computer with the same folder. When the sheet changed too, the player
 * chooses. Returns whether the sheet can write in it. */
async function adoptFile(found){
 const read=await readTrainerFile(found);
 // It is no longer the file of a Trainer: the sheet has what was there.
 if(!read){trainerFile.modified=found.lastModified;return true;}
 const isSame=saveEngine.isSameTrainer(read.trainer,sheetTrainer());
 if(!isSame&&found.lastModified!==trainerFile.modified){
  if(!trainerFile.pending){openWritten(read,found);return false;}
  fileConflict={...read,modified:found.lastModified};
  openSaves();
  return false;
 }
 trainerFile.modified=found.lastModified;
 trainerSaves=saveEngine.mergeSaves(trainerSaves,read.saves);
 storeSaves();
 return true;
}
async function readTrainerFile(file){
 try{return saveEngine.readFile(JSON.parse(await file.text()),new Date(file.lastModified).toISOString());}catch{return null;}
}
// The Trainer chosen becomes the last save, and the other one the save before it: neither is lost.
function resolveConflict(choice){
 const {trainer,saves,modified}=fileConflict,ours=trainerCopy(),now=Date.now();
 const [chosen,other]=choice==='file'?[trainer,ours]:[ours,trainer];
 const both=[{at:new Date(now).toISOString(),trainer:chosen},{at:new Date(now-1).toISOString(),trainer:other}];
 fileConflict=null;
 openTrainer({trainer:chosen,saves:saveEngine.mergeSaves(both,trainerSaves,saves)},newTrainerFile(trainerFile.name,modified));
 savesDialog.close();
}

// ---------- SAVE

async function saveTrainer(){
 if(!canUseFolder()){addSave();downloadTrainer();return;}
 if(!await folderReady())return;
 if(!trainerFile.name)trainerFile=newTrainerFile(saveEngine.fileName(state.name,await folderFileNames()));
 addSave();
 await writeToDisk();
 if(diskProblem)alert(`The save is kept in the browser, but the file could not be written on the disk: ${diskProblem}`);
}
// Asks for the folder, or for the right to use it, when it is needed.
async function folderReady(){
 if(saveFolder.access==='granted')return true;
 if(!saveFolder.access)return chooseFolder();
 if(!await reconnectFolder())return false;
 await syncWithDisk();
 return !fileConflict;
}
function addSave(){
 trainerSaves=saveEngine.addSave(trainerSaves,trainerCopy(),new Date().toISOString());
 storeSaves();
 trainerChanged();
}
function downloadTrainer(){
 trainerFile=newTrainerFile(trainerFile.name||saveEngine.fileName(state.name));
 const file=new Blob([JSON.stringify(saveEngine.writeFile(trainerCopy(),trainerSaves))],{type:'application/json'});
 const link=document.createElement('a');
 link.href=URL.createObjectURL(file);
 link.download=trainerFile.name;
 link.click();
 URL.revokeObjectURL(link.href);
 storeFile();
 renderSaveBar();
}

// ---------- RESET and the earlier saves

function changeText(count){return `${count} change${count===1?'':'s'}`;}
// An earlier save comes back on the sheet as a change: no save is lost, and SAVE adds it to the history.
function goBackToSave(index){
 const {at,trainer}=trainerSaves[index],count=unsavedChanges().length;
 const lost=count?` ${changeText(count)} made since the last save will be lost.`:'';
 if(!confirm(`Go back to the save of ${saveDate(at)}?${lost}`))return;
 applyTrainerData(structuredClone(trainer));
 save();
 savesDialog.close();
}
function saveDate(at){
 return new Date(at).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
}

// ---------- LOAD and a new Trainer

/* Puts another Trainer on the sheet, with its saves and its file. One that was as in its last save still is once the sheet has put it
 * in its current form. */
function openTrainer({trainer,saves},file){
 applyTrainerData(structuredClone(trainer));
 trainerSaves=saves;
 trainerFile=file;
 diskProblem='';
 followForm(trainer);
 storeSaves();
 storeFile();
 save();
}
// The same from a file of the folder, which already has all of it.
function openWritten(read,file){
 openTrainer(read,newTrainerFile(file.name,file.lastModified));
 clearTimeout(diskTimer);
 trainerFile.pending=false;
 storeFile();
 renderSaveBar();
}
// Before another Trainer takes the sheet: the file gets the last changes, and the player is asked about what no file has.
async function leaveTrainer(){
 await writeToDisk();
 const count=unsavedChanges().length,isOnDisk=canWriteFile()&&!trainerFile.pending;
 return !count||isOnDisk||confirm(`${changeText(count)} of this Trainer are in no file and will be lost. Continue?`);
}
async function loadTrainerFile(file,name=''){
 const read=await readTrainerFile(file);
 if(!read){alert(`${file.name} is not the file of a PTU Trainer.`);return;}
 if(!await leaveTrainer())return;
 const previous=trainerCopy();
 try{if(name)openWritten(read,file);else openTrainer(read,newTrainerFile());}
 catch(error){applyTrainerData(previous);alert(`${file.name} could not be loaded: ${error.message}`);return;}
 loadDialog.close();
}
async function newTrainer(){
 if(!await leaveTrainer())return;
 openTrainer({trainer:{},saves:[]},newTrainerFile());
 for(const dialog of [savesDialog,loadDialog])dialog.close();
}
/* Another folder: the file of the Trainer goes there too. When the folder already has it, as after moving the folder, it is followed;
 * a file of the same name that belongs to another Trainer is left as it is. */
async function changeFolder(){
 await writeToDisk();
 if(!await chooseFolder()||!trainerFile.name)return;
 const found=await folderFile(trainerFile.name),read=found&&await readTrainerFile(found);
 const isOurs=!found||read&&saveEngine.haveCommonSave(read.saves,trainerSaves);
 trainerFile=newTrainerFile(isOurs?trainerFile.name:saveEngine.fileName(state.name,await folderFileNames()));
 trainerFile.pending=true;
 await syncWithDisk();
}

// ---------- The top bar

const SAVE_STATES={
 conflict:'changed elsewhere, choose',problem:'not written on the disk',ask:'folder to reconnect'
};
function saveState(){
 if(fileConflict)return 'conflict';
 if(diskProblem)return 'problem';
 return trainerFile.name&&saveFolder.access==='ask'?'ask':'';
}
function saveBarText(count){
 const problem=SAVE_STATES[saveState()];
 if(problem)return problem;
 if(!trainerSaves.length)return count?'not saved yet':'nothing to save yet';
 return count?`${changeText(count)} to save`:`saved · ${saveDate(trainerSaves[0].at)}`;
}
function renderSaveBar(){
 const count=unsavedChanges().length,look=saveState()?'is-late':count?'is-changed':'';
 $('saveBar').className=classNames('save-bar',look);
 $('saveFileName').textContent=trainerFile.name||(count||trainerSaves.length?'No file yet':'New Trainer');
 $('saveFileState').textContent=saveBarText(count);
 // A Trainer that comes from elsewhere can be saved as it is: its file isn't in the folder yet.
 $('saveBtn').disabled=!count&&(!trainerSaves.length||Boolean(trainerFile.name));
 $('resetBtn').disabled=!count||!trainerSaves.length;
 $('reconnectBtn').hidden=saveState()!=='ask';
 if(savesDialog.open)renderSaves();
}

// What the browser refuses is told, instead of leaving a button without effect.
function reported(act){
 return async (...values)=>{
  try{await act(...values);}catch(error){alert(`This could not be done: ${error.message||error}`);}
  renderSaveBar();
 };
}
onAction('click',{
 saveTrainer:reported(saveTrainer),resetTrainer:()=>goBackToSave(0),goBackSave:index=>goBackToSave(Number(index)),
 newTrainer:reported(newTrainer),resolveConflict
});
// Leaving the page doesn't wait for the disk: what isn't written then is at the next visit, from the copy of the browser.
document.addEventListener('visibilitychange',()=>{if(document.hidden)writeToDisk();});
