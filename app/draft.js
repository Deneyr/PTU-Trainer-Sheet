/* The copy of the Trainer that the CREATION and LEVEL UP window works on (decided by the user). Every rule reads the Trainer from
 * `state`: while a copy is open, `state` is this copy, and the Trainer of the sheet waits here. Nothing is saved, and the tabs aren't
 * drawn again, until it is kept (save() in state.js, page.js). Only one is open at a time, behind a window that covers the page. */

// sheet: the Trainer of the sheet. selectedClass: the Class shown in the Classes tab. prepare(): what a Level up changes in the copy
// before any choice. start: the choices it starts with (draftChoices()).
let trainerDraft=null;

function isDrafting(){return Boolean(trainerDraft);}
function startDraft(prepare){
 discardDraft();
 trainerDraft={sheet:structuredClone(state),selectedClass:selectedClassIndex,prepare};
 prepareDraft();
}
function prepareDraft(){
 trainerDraft.prepare();
 trainerDraft.start=draftChoices();
}
// Everything the window can change.
function draftChoices(){
 const {classes,edges,features,skills,stats,statMilestones}=state;
 return JSON.stringify([classes,edges,features,skills,stats,statMilestones]);
}
function isDraftChanged(){return isDrafting()&&draftChoices()!==trainerDraft.start;}
// Puts the Trainer of the sheet back in `state`. The copy can start from it again, so it stays untouched.
function restoreSheet(){
 replaceTrainer(structuredClone(trainerDraft.sheet));
 selectedClassIndex=trainerDraft.selectedClass;
}
function restartDraft(){
 restoreSheet();
 prepareDraft();
}
function discardDraft(){
 if(!isDrafting())return;
 restoreSheet();
 trainerDraft=null;
}
// The copy becomes the Trainer: the whole sheet is drawn and saved with it.
function applyDraft(){
 trainerDraft=null;
 render();save();
}
