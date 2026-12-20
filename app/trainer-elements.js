// The Abilities, Moves and Special Capabilities of the Trainer, worked out from what gives them.
// Abilities, Moves, Capabilities or Poké Edges of an element with what is chosen for it on the sheet. A Class Feature has the options of its Class.
function elementsOf(kind,item){
 const cls=catalogFor('classes').find(candidate=>candidate.id===item.classId),isRoot=cls&&classRootFeature(cls)?.id===item.id,chosen=(owner,entries)=>entries.flatMap(entry=>classChoiceOptions(owner,entry)).map(option=>option.name);
 const ofClass=cls?chosen(cls,state.classes.filter(entry=>classOf(entry)?.id===cls.id)):[],entries=state.features.filter(entry=>featureOf(entry)?.id===item.id),own=isRoot?ofClass:item.choice?chosen(item,entries):[];
 const rank=Math.max(1,...entries.map(entry=>window.PTUFeatureEngine.rankOf(item,entry)));
 return window.PTUFeatureEngine.linkedElements(kind,{choice:(isRoot?cls:item).choice,grants:window.PTU_CATALOG.relations?.grants?.[item.id],own,ofClass,rank}).map(link=>({...link,...(link.terrains==='chosen'&&{terrains:ofClass}),element:listElement(kind,link)}));
}
// What the Features and Edges of the Trainer give them for good: [{…link, element, source}], with the name of each one.
// temporary: also what they only give for a time.
function trainerLinks(kind,temporary=false){
 const edges=catalogFor('edges').filter(edge=>state.edges.some(entry=>sameName(entry?.name,edge.name)));
 return [...edges,...[...ownedFeatureIds()].map(listFeature)].flatMap(item=>elementsOf(kind,item).filter(link=>link.element&&link.chosen&&!link.pokemon&&(temporary||!link.temporary)).map(link=>({...link,source:item.name})));
}
// Abilities or Moves of the Trainer: Map of each one → names of the Features and Edges giving it.
function trainerElements(kind){
 const owned=new Map();
 trainerLinks(kind).forEach(({element,source})=>owned.set(element,[...new Set([...(owned.get(element)||[]),source])]));
 return owned;
}
// Special Capabilities of the Trainer: Map of each one → {sources, terrains}, from Features, Edges, Abilities, Moves and equipped gear.
// Those that last for a time are only shown in the rules.
function trainerSpecialCapabilities(){
 const owned=new Map(),of=(list,source)=>(list||[]).filter(link=>!link.temporary).map(link=>({...link,element:listElement('capability',{id:link.capability}),source}));
 [...trainerLinks('capability'),...[...trainerAbilities().keys(),...trainerMoves().keys()].flatMap(own=>of(own.capabilities,own.name)),...equippedGear().flatMap(({card,item})=>of(item?.equipped?.capabilities,card.name))]
  .filter(({terrains})=>!terrains||terrains.length).forEach(({element,terrains=[],source})=>{const known=owned.get(element)||{sources:[],terrains:[]};owned.set(element,{sources:[...new Set([...known.sources,source])],terrains:[...new Set([...known.terrains,...terrains])]});});
 return owned;
}
// Whether the Trainer has a Special Capability: undefined when it is only for a time.
function trainerHasCapability(name){
 if([...trainerSpecialCapabilities().keys()].some(element=>element.name===name))return true;
 return trainerLinks('capability',true).some(({element})=>element.name===name)?undefined:false;
}
function capabilityLabel(capability,terrains=[]){return capability.name+(terrains.length?` (${terrains.join(', ')})`:'');}
function trainerAbilities(){return trainerElements('ability');}
// Moves the Trainer learns, with those that the keyword Connection of an Ability teaches (Core p. 310).
function trainerMoves(){
 const moves=trainerElements('move');
 trainerAbilities().forEach((sources,ability)=>{const move=ability.connection&&listElement('move',{name:ability.connection});if(move)moves.set(move,[...(moves.get(move)||[]),ability.name]);});
 return moves;
}
function isKnownMove(name){const {learned,written}=knownMoves();return [...learned,...written].some(move=>sameName(move.name,name));}
// learned: from the sheet. written: those of the equipped Weapons and the ones entered by hand; without a Frequency when unknown.
function knownMoves(){
 const learned=[...trainerMoves().keys()],names=[...weaponMoves().map(({move})=>move.name),...(state.trainerMoves||[]).map(move=>String(move.name||'').trim())].filter(Boolean);
 return {learned,written:names.map(name=>listElement('move',{name})||{name}).filter((move,index,list)=>!learned.includes(move)&&list.findIndex(other=>sameName(other.name,move.name))===index)};
}
