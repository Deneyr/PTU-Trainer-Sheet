/* The PDF button and its window: the pages to include, then the document, given to the print window of the browser, whose “Save as PDF”
 * writes the file. Without a library, its text stays sharp and can be selected. */

const pdfDialog=$('pdfDialog');
// left: the parts that the player leaves out, for this visit. run: the document being made, or shown by the browser.
const pdfView={left:new Set(),run:null,message:''};

/* What the document can hold: [{id, label, note}]. A part of the Trainer that is empty isn't offered. */
function pdfParts(){
 const party=state.pokemonParty.map(pokemonById).filter(Boolean).map(pokemon=>pokemonView(pokemon));
 const count=(list,word)=>`${list.length} ${word}${list.length===1?'':'s'}`;
 const {equipmentCards,equipmentInventory,notes,pokemonStorage}=state;
 return [
  {id:'cover',label:'Cover',note:'The first Pokémon of the party, the Trainer and the party'},
  {id:'trainer',label:'Trainer',note:'Stats, Skills, Edges, Abilities and Moves'},
  {id:'features',label:'Classes & Features',note:'With the full text of each Feature'},
  ...party.map(view=>({id:view.pokemon.id,label:pdfPokemonName(view),note:`Level ${view.level} · a page of its own`,view})),
  (equipmentCards.length||equipmentInventory.length)&&{
   id:'gear',label:'Gear & bag',note:dotted(count(equipmentCards,'gear card'),count(equipmentInventory,'item'))
  },
  notes.length&&{id:'notes',label:'Notes',note:count(notes,'note')},
  pokemonStorage.length&&{id:'storage',label:'Storage',note:`${pokemonStorage.length} Pokémon`}
 ].filter(Boolean);
}
function chosenPdfParts(){return pdfParts().filter(({id})=>!pdfView.left.has(id));}

// ---------- The window

function openPdf(){
 pdfView.message='';
 renderPdfWindow();
 if(!pdfDialog.open)pdfDialog.showModal();
}
function renderPdfWindow(){
 const {run,message,left}=pdfView,isBusy=Boolean(run)&&!run.isReady;
 const choice=({id,label,note})=>`<label class="check-field"><input type="checkbox" data-pdf-part="${esc(id)}" ${left.has(id)?'':'checked'}
  ${isBusy?'disabled':''}><span>${esc(label)}<small>${esc(note)}</small></span></label>`;
 $('pdfContent').innerHTML=`<div class="pdf-parts">${pdfParts().map(choice).join('')}</div>
  <p class="pdf-help">The print window of your browser opens: choose <strong>Save as PDF</strong> there, and leave its other settings as they
   are. The pages are in A4, and the illustrations are loaded from the internet.</p>
  <footer class="window-actions"><span class="advance-note" id="pdfMessage" role="status">${esc(message)}</span>
   <button type="button" class="is-primary" data-make-pdf ${isBusy||!chosenPdfParts().length?'disabled':''}>CREATE THE PDF</button></footer>`;
}
function sayPdf(message){
 pdfView.message=message;
 if($('pdfMessage'))$('pdfMessage').textContent=message;
}

// ---------- The document

function pdfChapters(parts){
 const chosen=new Set(parts.map(({id})=>id)),party=pdfParts().filter(({view})=>view).map(({view})=>view);
 return [
  chosen.has('cover')&&coverChapter(party),chosen.has('trainer')&&trainerChapter(),chosen.has('features')&&featuresChapter(),
  ...party.filter(({pokemon})=>chosen.has(pokemon.id)).map(pokemonChapter),
  ['gear','notes','storage'].some(id=>chosen.has(id))&&journalChapter(chosen)
 ].filter(Boolean);
}
/* Makes the document of a run: {frame, urls: those of its pictures, isReady, isDropped}. onProgress: called with the share of the pictures
 * that are drawn. */
async function makePdfDocument(run,parts,onProgress=()=>{}){
 run.frame=await openPdfFrame();
 const {body}=run.frame.contentDocument;
 pdfChapters(parts).forEach(chapter=>layChapter(body,chapter));
 addPageFeet(body);
 body.insertAdjacentHTML('afterbegin',iconDrawings());
 fitTexts(body);
 run.urls=await drawPictures(body,onProgress);
 run.isReady=true;
}
// The document is only kept until the window closes, or until the next one.
function dropPdfDocument(run=pdfView.run){
 if(!run)return;
 run.isDropped=true;
 run.frame?.remove();
 run.urls.forEach(url=>URL.revokeObjectURL(url));
 if(pdfView.run===run)pdfView.run=null;
}
async function createPdf(){
 dropPdfDocument();
 const run={frame:null,urls:[],isReady:false,isDropped:false},parts=chosenPdfParts();
 pdfView.run=run;
 pdfView.message='Writing the pages…';
 renderPdfWindow();
 // Once the window is closed, nobody waits for the document any more: it is dropped as soon as it is made.
 const say=share=>{if(!run.isDropped)sayPdf(`Drawing the pictures… ${Math.round(share*100)}%`);};
 try{
  await makePdfDocument(run,parts,say);
  if(!run.isDropped)printPdf(run);
 }finally{
  if(run.isDropped||!run.isReady)dropPdfDocument(run);
  if(!pdfView.run?.isReady&&pdfView.run)return;
  renderPdfWindow();
 }
}
// The browser names the file from the title of the document, or from that of the page around it.
function printPdf({frame}){
 const {title}=document,view=frame.contentWindow,name=`${trainerTitle()} - Level ${state.level}`;
 view.addEventListener('afterprint',()=>{document.title=title;},{once:true});
 view.document.title=document.title=name;
 pdfView.message='Ready. Nothing was saved? Press the button again.';
 view.focus();
 view.print();
}

pdfDialog.addEventListener('close',()=>dropPdfDocument());
pdfDialog.addEventListener('click',({target})=>{if(target===pdfDialog)pdfDialog.close();});
onAction('click',{openPdf,closePdf:()=>pdfDialog.close(),makePdf:reported(createPdf)});
onAction('change',{pdfPart:(id,{checked})=>{
 pdfView.left[checked?'delete':'add'](id);
 pdfView.message='';
 renderPdfWindow();
}});