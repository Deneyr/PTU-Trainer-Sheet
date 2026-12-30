// Finds the elements of the catalogue, in the rules version of the Trainer.
const DEFAULT_RULES_KEY='ptu-default-rules-v1';
// Every rules version. window.PTU_CATALOG is the one of the Trainer: see useRules().
const rulesCatalog=window.PTU_CATALOG;

// Loads the rules version of the Trainer. An element renamed since is renamed on the sheet.
function useRules(){
 window.PTU_CATALOG=window.PTUVersionEngine.catalogAt(rulesCatalog,state.rulesVersion);
 const nameLists=['itemNames','bagItemNames','gearNames','moveNames','speciesNames','gearAbilityNames','gearCapabilityNames',
  'gearEdgeNames','gearFeatureNames'];
 for(const id of nameLists)$(id)?.replaceChildren();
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
// Names are compared without case or the spaces around them.
function nameKey(name){return String(name||'').trim().toLowerCase();}
function sameName(a,b){return nameKey(a)===nameKey(b);}

// The element of a list of the catalogue with this id, or with this name (as sameName() compares them).
function byId(list,id){return catalogIndex(list,'id').get(id);}
function byName(list,name){return catalogIndex(list,'name').get(nameKey(name));}
// A render looks up thousands of elements, so each list is indexed the first time: a catalogue never changes once built,
// and useRules() gives new lists. The first element of an id or a name wins, as with find().
// The indexes are kept on the function, so that tests that take it without the rest of the file have them too.
function catalogIndex(list,field){
 const indexes=catalogIndex.indexes||={id:new WeakMap(),name:new WeakMap()};
 let index=indexes[field].get(list);
 if(!index){
  index=new Map();
  for(const element of list){
   const key=field==='name'?nameKey(element.name):element.id;
   if(!index.has(key))index.set(key,element);
  }
  indexes[field].set(list,index);
 }
 return index;
}

function listFeature(id){
 if(!id)return undefined;
 return byId(catalogFor('features'),id)||byId(catalogFor('grantedFeatures'),id);
}
// Abilities, Moves, items and Poké Edges are linked by id, or by name in a choice.
function listElement(kind,{id,name}){
 const lists={
  ability:'abilities',move:'moves',item:'items',pokeEdge:'pokeEdges',capability:'capabilities',moveKeyword:'moveKeywords',
  skill:'skills',species:'species',rule:'rules',edge:'edges',feature:'features'
 };
 const list=catalogFor(lists[kind]);
 return id?byId(list,id):byName(list,name);
}

// Rules version of the new Trainers of this site.
function preferredRules(){try{return localStorage.getItem(DEFAULT_RULES_KEY)||'';}catch{return '';}}
