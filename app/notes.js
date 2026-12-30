// The notes of the Inventory & Notes tab, sorted by category. They are a deck (app/build-deck.js).

/* The categories that every Trainer has. tone: their colours in the styles. The player adds others: `state.noteCategories`, {id, label},
 * whose ids start with `own-`. */
const NOTE_CATEGORIES=[
 {id:'characters',label:'Characters',tone:'combat'},{id:'places',label:'Places',tone:'pokemon'},{id:'quests',label:'Quests',tone:'skill'},
 {id:'sessions',label:'Sessions',tone:'gear'}
];
// The last one, where a note without a category goes.
const OTHER_NOTES={id:'other',label:'Other',tone:'other'};
const NOTE_CATEGORY_LENGTH=24;

// Every category, in the order of the tabs. One that the player hasn't named yet still needs a name to be read.
function noteCategories(){
 const own=state.noteCategories.map(({id,label})=>({id,label:label.trim()||'Unnamed',tone:'own',isOwn:true}));
 return [...NOTE_CATEGORIES,...own,OTHER_NOTES];
}
function shownNoteCategory(){return DECK_VIEWS.notes.category;}
function showNoteCategory(id){
 if(shownNoteCategory()!=='All')DECK_VIEWS.notes.category=id;
}

// ---------- The save

// The notes and their categories, as an older or edited save may hold them. The two free texts of the oldest ones become notes.
function normalizeNotes(){
 const records=list=>(Array.isArray(list)?list:[]).filter(record=>record&&typeof record==='object');
 const own=new Map(records(state.noteCategories).filter(({id})=>/^own-\d+$/.test(id))
  .map(({id,label})=>[id,{id,label:String(label||'').slice(0,NOTE_CATEGORY_LENGTH)}]));
 state.noteCategories=[...own.values()];
 const old=[['Inventory',state.inventory],['Moves & Abilities',state.movesAbilities]]
  .filter(([,text])=>String(text||'').trim()).map(([title,text])=>({title,text}));
 const known=new Set(noteCategories().map(({id})=>id));
 state.notes=[...records(state.notes),...old].map(({title,text,category})=>({
  title:String(title||''),text:String(text||''),category:known.has(category)?category:OTHER_NOTES.id
 }));
 delete state.inventory;delete state.movesAbilities;
}

// ---------- The panel

function renderNotes(){
 // Another Trainer may not have the category opened.
 if(!noteCategories().some(({id})=>id===shownNoteCategory()))DECK_VIEWS.notes.category='All';
 const shown=state.noteCategories.find(({id})=>id===shownNoteCategory());
 $('noteCategory').innerHTML=shown?noteCategoryFields(shown):'';
 drawNotes();
}
// The tabs and the cards, without the field that names the category, so that typing in it isn't interrupted.
function drawNotes(){
 const entries=state.notes.map((note,index)=>({note,index}));
 const tabs=noteCategories().map(({id,label,tone,isOwn})=>({
  category:id,label:label.toUpperCase(),tone,icon:iconName('noteCategories',isOwn?'own':id),entries:entries.filter(({note})=>note.category===id)
 }));
 const all={category:'All',label:'ALL',tone:'all',icon:iconName('noteCategories','All'),entries};
 const shown=tabs.find(({category})=>category===shownNoteCategory());
 $('noteTabs').innerHTML=deckTabs('notes',[all,...tabs],'NOTE',newCategoryTab());
 $('trainerNoteList').innerHTML=(shown?noteCards(shown):tabs.map(tab=>deckGroup(tab,'NOTE',noteCards(tab))).join(''))||noNotes();
}
function newCategoryTab(){
 return `<button type="button" class="deck-tab tone-all is-new" data-add-note-category aria-label="Add a category of your own">
  <b aria-hidden="true">＋</b><span class="deck-tab-copy">NEW</span></button>`;
}
function noteCategoryFields({id,label}){
 return `<label><span>CATEGORY NAME</span><input type="text" maxlength="${NOTE_CATEGORY_LENGTH}" value="${esc(label)}" autocomplete="off"
   placeholder="Factions, rumours…" data-note-category-name="${id}"></label>
  <button type="button" class="deck-remove" data-remove-note-category="${id}">REMOVE CATEGORY</button>`;
}
function noNotes(){
 return state.notes.length?deckEmpty('NO NOTES IN THIS CATEGORY','＋ ADD NOTE writes one here.')
  :deckEmpty('NO NOTES YET','Keep here your quests, contacts and clues.');
}

// ---------- The card of a note

function noteTitle({title}){return title.trim()||'Untitled';}
function noteCards({entries,tone,icon}){
 return deckCards(entries.map(({note,index})=>deckCard({
  type:'notes',address:String(index),key:note,tone,icon,name:noteTitle(note),status:'stored',
  line:`<span class="deck-line">${esc(note.text.trim()||'Nothing written yet.')}</span>`,details:()=>noteFields(note,index)
 })));
}
function noteFields({title,text,category},index){
 const options=optionTags(noteCategories().map(({id,label})=>({value:id,label})),category);
 return `<div class="card-fields"><label><span>TITLE</span><textarea rows="1" maxlength="80" autocomplete="off" placeholder="Untitled"
   data-note-title="${index}" data-one-line>${esc(title)}</textarea></label>
  <label><span>CATEGORY</span><select data-note-sort="${index}">${options}</select></label></div>
  <textarea class="note-text" rows="4" placeholder="Quests, contacts, clues…" data-note-text="${index}"
   aria-label="Note text">${esc(text)}</textarea>
  <div class="deck-actions"><button type="button" class="deck-remove" data-remove-note="${index}"
   aria-label="Remove the note ${esc(title)}">REMOVE</button></div>`;
}

// ---------- What the controls do

// A new note goes in the category opened, unfolded and ready to be named.
function addNote(){
 const note={title:'',text:'',category:shownNoteCategory()==='All'?OTHER_NOTES.id:shownNoteCategory()};
 state.notes.push(note);
 DECK_VIEWS.notes.open.add(note);
 renderNotes();save();
 document.querySelector(`[data-note-title="${state.notes.length-1}"]`)?.focus();
}
function removeNote(index){
 const note=state.notes[index];
 if(note.text.trim()&&!confirm(`Remove the note “${noteTitle(note)}”?`))return;
 state.notes.splice(index,1);
 redrawDeck('notes');save();
}
function sortNote(index,category){
 state.notes[index].category=category;
 showNoteCategory(category);
 redrawDeck('notes');save();
}
function addNoteCategory(){
 const id=`own-${1+Math.max(0,...state.noteCategories.map(own=>Number(own.id.slice('own-'.length))))}`;
 state.noteCategories.push({id,label:''});
 DECK_VIEWS.notes.category=id;
 redrawDeck('notes');save();
 document.querySelector('[data-note-category-name]')?.focus();
}
// Its notes are kept, in the last category.
function removeNoteCategory(id){
 const notes=state.notes.filter(({category})=>category===id),{label}=noteCategories().find(category=>category.id===id);
 if(notes.length&&!confirm(`Remove the category “${label}”? Its notes go to ${OTHER_NOTES.label}.`))return;
 notes.forEach(note=>{note.category=OTHER_NOTES.id;});
 state.noteCategories=state.noteCategories.filter(category=>category.id!==id);
 DECK_VIEWS.notes.category=notes.length?OTHER_NOTES.id:'All';
 redrawDeck('notes');save();
}
onAction('click',{
 addNote,removeNote:index=>removeNote(Number(index)),addNoteCategory,removeNoteCategory
});
// What is typed is saved at once, and the card isn't drawn again, which would interrupt it.
onAction('input',{
 noteTitle:(index,field)=>{
  const note=state.notes[index];
  note.title=oneLine(field);
  field.closest('.deck-card').querySelector('.deck-copy strong').textContent=noteTitle(note);
  save();
 },
 noteText:(index,{value})=>{state.notes[index].text=value;save();},
 noteCategoryName:(id,{value})=>{
  state.noteCategories.find(category=>category.id===id).label=value;
  drawNotes();save();
 }
});
onAction('change',{noteSort:(index,{value})=>sortNote(Number(index),value)});
