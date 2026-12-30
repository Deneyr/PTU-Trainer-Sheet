/* The folder of the disk where the files of the Trainers are (asked by the user: the sheet mustn't depend on the storage of the browser).
 * Only Chrome, Edge and their relatives give a page a folder, on a computer: elsewhere app/saves.js downloads the file instead.
 * The browser keeps the folder chosen, but not always the right to use it: it can ask for it again at each visit, on a click only. */

const FOLDER_STORE='folders',FOLDER_KEY='trainers';
function canUseFolder(){return 'showDirectoryPicker' in window;}
// access: '' without a folder, 'ask' until the player gives it back, or 'granted'.
const saveFolder={handle:null,access:''};

// ---------- The folder kept by the browser. Only this database can hold one: localStorage only holds texts.
function folderDatabase(mode,act){
 return new Promise((resolve,reject)=>{
  const opening=indexedDB.open('ptu-trainer-sheet',1);
  opening.onupgradeneeded=()=>opening.result.createObjectStore(FOLDER_STORE);
  opening.onerror=()=>reject(opening.error);
  opening.onsuccess=()=>{
   const database=opening.result,request=act(database.transaction(FOLDER_STORE,mode).objectStore(FOLDER_STORE));
   request.onsuccess=()=>{database.close();resolve(request.result);};
   request.onerror=()=>{database.close();reject(request.error);};
  };
 });
}
async function restoreFolder(){
 if(!canUseFolder())return;
 try{
  const handle=await folderDatabase('readonly',store=>store.get(FOLDER_KEY));
  if(handle)await useFolder(handle,()=>handle.queryPermission({mode:'readwrite'}));
 }catch{}
}
async function useFolder(handle,permission){
 saveFolder.handle=handle;
 saveFolder.access=await permission()==='granted'?'granted':'ask';
}

// ---------- What the player is asked. Both only work on a click, and return whether the folder can be used.
async function chooseFolder(){
 let handle;
 try{handle=await window.showDirectoryPicker({id:'ptu-trainers',mode:'readwrite'});}
 catch(error){
  // The player closed the window of the browser.
  if(error.name==='AbortError')return false;
  throw error;
 }
 await useFolder(handle,async ()=>'granted');
 // Without it, the folder is only asked again at the next visit.
 await folderDatabase('readwrite',store=>store.put(handle,FOLDER_KEY)).catch(()=>{});
 return true;
}
async function reconnectFolder(){
 await useFolder(saveFolder.handle,()=>saveFolder.handle.requestPermission({mode:'readwrite'}));
 return saveFolder.access==='granted';
}

// ---------- The files

// A file of the folder, or null when it isn't there.
async function folderFile(name){
 try{return await (await saveFolder.handle.getFileHandle(name)).getFile();}
 catch(error){if(error.name==='NotFoundError')return null;throw error;}
}
// The browser writes beside the file, then puts it in place: one that is interrupted leaves the file as it was.
async function writeFolderFile(name,text){
 const handle=await saveFolder.handle.getFileHandle(name,{create:true}),stream=await handle.createWritable();
 await stream.write(text);
 await stream.close();
 return (await handle.getFile()).lastModified;
}
async function folderFileNames(){
 const names=[];
 for await(const [name,{kind}] of saveFolder.handle.entries())if(kind==='file'&&/\.json$/i.test(name))names.push(name);
 return names;
}
