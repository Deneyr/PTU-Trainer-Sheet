/* Judges prerequisites with what the sheet knows. The conditions, their rules and what a context must give are in
 * prerequisite-engine.js: this file reads the Trainer from `state` and the catalogue for it.
 * scope: Class entry the judged element belongs to, if any. knownIds: owned Features, when already computed. */
function prerequisiteContext(cls,scope,knownIds){
 const item=(type,id)=>catalogFor(type).find(x=>x.id===id);
 const acquired=(list,id,type)=>list.find(entry=>entry.featureId===id||!entry.featureId&&sameName(entry.name,item(type,id)?.name));
 const inSameScope=()=>state.features.filter(entry=>inScope(featureOf(entry),entry,scope));
 const edgeChoice=({type,choice,selectedType})=>String(type||choice||selectedType||'').trim();
 let ownedIds=knownIds;
 const owned=()=>ownedIds??=ownedFeatureIds(scope);
 return {
  hasFeature:id=>owned().has(id),
  featureName:id=>listFeature(id)?.name||id,
  featureRank:id=>window.PTUFeatureEngine.rankOf(listFeature(id),acquired(inSameScope(),id,'features')),
  hasEdge:id=>Boolean(acquired(state.edges,id,'edges')),
  edgeName:id=>item('edges',id)?.name||id,
  edgeChoices:id=>state.edges.filter(edge=>acquired([edge],id,'edges')).map(edgeChoice).filter(Boolean),
  skillNames:SKILLS.map(([name])=>name),
  skillRank:rank,
  trainerLevel:state.level,
  className:id=>item('classes',id)?.name||id,
  classFeatureCount:id=>classFeatureCount(id,scope),
  taggedFeatureCount:(tag,except)=>window.PTUPrerequisiteEngine.taggedFeatureCount(
   [...(knownIds||ownedFeatureIds())].map(listFeature),state.features.filter(entry=>entry.specialization).map(featureOf),tag,except),
  statValue:name=>allocatedStatValue(name)+statFeatureBonuses()[name],
  knownMoves,
  chosenOptions:id=>{
   const cls=item('classes',id),entry=state.classes.find(({name})=>sameName(name,cls.name)),{label,plural=`${label}s`}=cls.choice;
   return {names:classChoiceOptions(cls,entry).map(option=>option.name),label,plural,allowed:choiceCount(cls,entry)};
  },
  linkedTypes:()=>{
   const linked=state.classes.map(entry=>({entry,cls:classOf(entry)})).filter(({cls})=>cls?.linkedType);
   // Only a Class whose Type is chosen with it has options to read.
   const chosen=({entry,cls})=>cls.linkedType==='chosen'?classChoiceOptions(cls,entry).map(({name})=>name):[];
   return window.PTUPrerequisiteEngine.linkedTypes(linked.map(one=>({linkedType:one.cls.linkedType,chosen:chosen(one)})));
  },
  classChoices:id=>{
   const other=item('classes',id),entries=state.classes.filter(entry=>classOf(entry)?.id===id);
   const {options:all=[],label}=other.choice||{};
   return {taken:entries.length,options:entries.flatMap(entry=>classChoiceOptions(other,entry)),all,label};
  },
  itemName:id=>item('items',id)?.name||id,
  hasItem:id=>ownedCount(item('items',id))>0,
  specialization:window.PTUSpecializationEngine.isBranch(cls)
   ?{label:cls.choice.label,count:cls.choice.count||1,options:classChoiceOptions(cls,scope)}
   :null
 };
}
// Conditions of a catalogue item up to the given Rank.
function prerequisiteConditions(item,targetRank=1){
 return window.PTUPrerequisiteEngine.conditionsOf(window.PTU_CATALOG?.relations,item?.id,targetRank);
}
// Every single condition of the catalogue, whatever its element.
function catalogConditions(){
 const {requires={},requiresByRank={}}=window.PTU_CATALOG.relations||{};
 const ofRanks=Object.values(requiresByRank).flatMap(ranks=>Object.values(ranks).flat());
 return window.PTUPrerequisiteEngine.singleConditions([...Object.values(requires).flat(),...ofRanks]);
}
/* context.scope: Class entry the item is judged in; needed for what a [Branch] Class repeats. context.gmAgreed: what the player answered
 * on the card of the entry (gameMasterField()). */
function prereqStatus(item,context={}){
 const entry=state.features.find(one=>one.featureId&&one.featureId===item?.id&&inScope(item,one,context.scope));
 const cls=catalogFor('classes').find(({id})=>id===(item?.classId||item?.id));
 const scope=context.scope||(item?.classId?classEntryOf(item,entry):undefined);
 const {waive,requires}='waive' in context?context:acquisitionContext(entry,item);
 const evaluation=prerequisiteContext(cls,scope,context.ownedIds);
 evaluation.ownChoices=item?.choice&&entry?classChoiceOptions(item,entry).map(option=>option.name):[];
 evaluation.gmAgreed=Boolean(context.gmAgreed);
 evaluation.ownedPokemon=()=>ownedPokemonFacts(item);
 evaluation.speciesName=id=>catalogFor('species').find(species=>species.id===id)?.name;
 const conditions=requires||prerequisiteConditions(item,Math.max(1,Number(context.rank||entry?.rank)||1));
 return window.PTUPrerequisiteEngine.judgeConditions(conditions,evaluation,waive);
}
// Whether a Feature gives another one, directly or as an option.
function givesFeature(source,id){return window.PTUFeatureEngine.givesFeature(source,id,window.PTU_CATALOG.relations?.grants?.[source.id]);}
// Features this item depends on. Links needed only from Rank 2 upwards are marked RANK.
function prerequisiteLinks(item){return window.PTUPrerequisiteEngine.prerequisiteLinks(window.PTU_CATALOG?.relations,item.id);}
function prerequisiteList(texts,label,look){
 const items=[...new Set((texts||[]).filter(Boolean))].map(text=>`<strong>${esc(text)}</strong>`);
 return items.length?`<div class="${look}"><span>${label}</span>${items.join('')}</div>`:'';
}
function missingPrerequisiteMarkup(check){return prerequisiteList(check?.missing,'MISSING','prerequisite-missing');}
// What can't be judged yet. isChosen: false when the choices to make are already told beside.
function prerequisitePendingMarkup(check,isChosen=true){
 return prerequisiteList(isChosen?check?.choose:[],'TO CHOOSE','prerequisite-review')
  +prerequisiteList(check?.review,'TO CONFIRM','prerequisite-review');
}
// The same in one line. A choice to make is only told alone: there is nothing to confirm in it.
function pendingText({review=[],choose=[]}){
 return review.length?`To confirm: ${[...review,...choose].join(', ')}`:`To choose: ${choose.join(', ')}`;
}
