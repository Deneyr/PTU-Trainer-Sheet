// Finds the elements of the catalogue, in the rules version of the Trainer.
const DEFAULT_RULES_KEY='ptu-default-rules-v1';
// Every rules version. window.PTU_CATALOG is the one of the Trainer: see useRules().
const rulesCatalog=window.PTU_CATALOG;

// Loads the rules version of the Trainer. An element renamed since is renamed on the sheet.
function useRules(){
 window.PTU_CATALOG=window.PTUVersionEngine.catalogAt(rulesCatalog,state.rulesVersion);
 for(const id of ['itemNames','gearNames','moveNames','speciesNames'])$(id)?.replaceChildren();
 for(const type of ['classes','edges','features'])for(const entry of state[type]||[]){
  const id=knownElement(type,entry)?.id,current=id&&elementLists(type).flatMap(catalogFor).find(element=>element.id===id);
  if(current)Object.assign(entry,{name:current.name},entry.className&&{className:current.className});
 }
}
function elementLists(type){return type==='features'?['features','grantedFeatures']:[type];}
// What an entry is in the newest rules version that has it, even when the one of the Trainer doesn't.
function knownElement(type,entry){return window.PTUVersionEngine.findElement(rulesCatalog,elementLists(type),{id:entry?.featureId,name:entry?.name});}
// An entry that only other rules versions have. It is kept on the sheet and flagged.
function isOutOfRules(type,entry){
 const isEntry=element=>entry?.featureId?element.id===entry.featureId:sameName(element.name,entry?.name);
 return !elementLists(type).flatMap(catalogFor).some(isEntry)&&Boolean(knownElement(type,entry));
}
function rulesVersionName(id){return window.PTUVersionEngine.findVersion(rulesCatalog,id)?.name||id;}
function catalogFor(type){return (window.PTU_CATALOG?.[type]||[])}
function sameName(a,b){return String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();}

function listFeature(id){
 if(!id)return undefined;
 const isWanted=feature=>feature.id===id;
 return catalogFor('features').find(isWanted)||catalogFor('grantedFeatures').find(isWanted);
}
// Abilities, Moves, items and Poké Edges are linked by id, or by name in a choice.
function listElement(kind,{id,name}){
 const lists={
  ability:'abilities',move:'moves',item:'items',pokeEdge:'pokeEdges',capability:'capabilities',moveKeyword:'moveKeywords',
  skill:'skills',species:'species',rule:'rules'
 };
 return catalogFor(lists[kind]).find(element=>id?element.id===id:sameName(element.name,name));
}

// Rules version of the new Trainers of this site.
function preferredRules(){try{return localStorage.getItem(DEFAULT_RULES_KEY)||'';}catch{return '';}}
