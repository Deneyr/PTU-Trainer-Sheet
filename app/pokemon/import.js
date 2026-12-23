/* Importing Pokémon from the files of another site (decided by the user): the window that reads the files and reports what it did.
 * The conversion of a file is in pokemon-import-engine.js. */

const pokemonImportDialog=$('pokemonImportDialog');
// The report of the last import, until its window closes: [{pokemon id, title, place, taken, assumed, left}] and the refusals.
let pokemonImportReport={rows:[],refused:[]};
// ---------- The import and its report

function chooseImportFiles(){$('pokemonImportInput').click();}
/* Imports each file, in its order: each Pokémon joins the party, or the storage once the party is full, as one caught. A file that
 * can't be read or converted is refused, and the others are still imported. */
async function importPokemonFiles(files){
 const rows=[],refused=[];
 for(const file of files){
  const converted=await convertedFile(file);
  if(converted.refusal){refused.push(refusalText(file.name,converted));continue;}
  setPokemonRoster(pokemonEngine.add(pokemonRoster(),converted.pokemon));
  rows.push({...converted,id:state.pokemon.at(-1).id});
 }
 if(rows.length){selectedPokemonId=rows[0].id;renderPokemonParty();refreshPrerequisiteViews();save();}
 pokemonImportReport={rows,refused};
 openImportReport();
}
async function convertedFile(file){
 try{return window.PTUPokemonImportEngine.pokemonFromFile(JSON.parse(await file.text()),window.PTU_CATALOG);}
 catch{return {refusal:'it isn\'t a JSON file'};}
}
function refusalText(name,{refusal,rules}){
 return `${name}: not imported, as ${refusal}${rules?` (${rulesVersionName(state.rulesVersion)})`:''}.`;
}
// Where an imported Pokémon is now.
function importPlace(id){
 const inParty=state.pokemonParty.indexOf(id);
 if(inParty>=0)return `PARTY ${inParty+1} / ${pokemonEngine.PARTY_LIMIT}`;
 const stored=state.pokemonStorage.indexOf(id);
 return stored>=0?`STORAGE · BOX ${Math.floor(stored/STORAGE_BOX_SIZE)+1}`:'RELEASED';
}
function openImportReport(){
 const {rows,refused}=pokemonImportReport,count=rows.length;
 $('pokemonImportTitle').textContent=`${count||'No'} Pokémon imported`;
 const stored=rows.some(({id})=>state.pokemonStorage.includes(id));
 $('pokemonImportContent').innerHTML=(count?'<p class="advance-rule">What the files hold is taken as it is. What they leave out is assumed, '
  +'and can be changed in EDIT on the dossier.</p>'
  +`<ul class="learn-rows">${rows.map(importRow).join('')}</ul>`:'')
  +refused.map(text=>problemLine(text)).join('')
  +`<footer class="window-actions"><span class="advance-note">${stored?'The party was full: the others went to the storage.':''}</span>`
  +'<button type="button" class="is-primary" data-close-pokemon-import>DONE</button></footer>';
 if(!pokemonImportDialog.open)pokemonImportDialog.showModal();
}
function importRow({id,title,taken,assumed,left}){
 return `<li class="learn-row advance-row"><div><p><strong>${esc(title)}</strong> <span>${esc(importPlace(id))}</span></p>`
  +`<small>${esc(taken)}</small><p class="advance-note">Assumed: ${esc(assumed)}</p>`
  +left.map(text=>problemLine(`Left out: ${text}`)).join('')
  +`</div><button type="button" class="pokemon-action" data-import-select="${esc(id)}">SELECT</button></li>`;
}
// SELECT shows its dossier.
function selectImported(id){
 pokemonImportDialog.close();
 selectPokemon(id);
 $('pokemonDossier')?.scrollIntoView({block:'start'});
}

onAction('click',{importPokemon:chooseImportFiles,importSelect:selectImported,closePokemonImport:()=>pokemonImportDialog.close()});
$('pokemonImportInput').addEventListener('change',async ({target})=>{
 const files=[...target.files];
 target.value='';
 if(files.length)await importPokemonFiles(files);
});
pokemonImportDialog.addEventListener('click',({target})=>{if(target===pokemonImportDialog)pokemonImportDialog.close();});