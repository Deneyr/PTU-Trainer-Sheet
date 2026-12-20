// Judges prerequisites with what the sheet knows. The conditions themselves are in prerequisite-engine.js.
// scope: Class entry the judged element belongs to, if any. knownIds: owned Features, when already computed.
function prerequisiteContext(cls,scope,knownIds){
 const item=(type,id)=>catalogFor(type).find(x=>x.id===id);
 const acquired=(list,id,type)=>list.find(x=>x.featureId===id||(!x.featureId&&String(x.name||'').toLowerCase()===String(item(type,id)?.name||'').toLowerCase()));
 let ownedIds=knownIds;const owned=()=>ownedIds??=ownedFeatureIds(scope);
 return {
  hasFeature:id=>owned().has(id),
  featureName:id=>listFeature(id)?.name||id,
  featureRank:id=>window.PTUFeatureEngine.rankOf(listFeature(id),acquired(state.features.filter(entry=>inScope(featureOf(entry),entry,scope)),id,'features')),
  hasEdge:id=>Boolean(acquired(state.edges,id,'edges')),
  edgeName:id=>item('edges',id)?.name||id,
  edgeChoices:id=>state.edges.filter(edge=>acquired([edge],id,'edges')).map(edge=>String(edge.type||edge.choice||edge.selectedType||'').trim()).filter(Boolean),
  edgeChoiceIsText:id=>Boolean(item('edges',id)?.choice?.text),
  skillNames:SKILLS.map(([name])=>name),
  skillRank:rank,
  trainerLevel:state.level,
  className:id=>item('classes',id)?.name||id,
  classFeatureCount:id=>classFeatureCount(id,scope),
  // A Feature taken in two specializations is two Features.
  taggedFeatureCount:(tag,except=[])=>{
   const repeated=state.features.filter(entry=>entry.specialization&&featureOf(entry)?.tags?.includes(tag)&&!except.includes(featureOf(entry).id)),ids=[...(knownIds||ownedFeatureIds())].filter(id=>!except.includes(id));
   return ids.filter(id=>listFeature(id)?.tags?.includes(tag)).length+repeated.length-new Set(repeated.map(entry=>featureOf(entry).id)).size;
  },
  statValue:name=>allocatedStatValue(name)+statFeatureBonuses()[name],
  knownMoves,
  chosenOptions:id=>{const cls=item('classes',id),entry=state.classes.find(x=>sameName(x.name,cls.name)),{label,plural=`${label}s`}=cls.choice;return {names:classChoiceOptions(cls,entry).map(option=>option.name),label,plural,allowed:choiceCount(cls,entry)};},
  // Types of the Trainer's Type-Linked Classes. open: one of them has no Type yet.
  linkedTypes:()=>{const lists=state.classes.map(entry=>({entry,linked:classOf(entry)?.linkedType})).filter(({linked})=>linked).map(({entry,linked})=>linked==='chosen'?classChoiceOptions(classOf(entry),entry).map(option=>option.name):[linked]);return {types:lists.flat(),open:lists.some(list=>!list.length)};},
  classChoices:id=>{const other=item('classes',id),entries=state.classes.filter(entry=>classOf(entry)?.id===id);return {taken:entries.length,options:entries.flatMap(entry=>classChoiceOptions(other,entry)),all:other.choice?.options||[]};},
  specialization:window.PTUSpecializationEngine.isBranch(cls)?{label:cls.choice.label,count:cls.choice.count||1,options:classChoiceOptions(cls,scope)}:null
 };
}
// Conditions of a catalogue item up to the given Rank; each Rank also requires the previous ones.
function prerequisiteConditions(item,targetRank=1){
 const {requires,requiresByRank}=window.PTU_CATALOG?.relations||{};
 return requires?.[item?.id]||Object.entries(requiresByRank?.[item?.id]||{}).filter(([number])=>Number(number)<=targetRank).flatMap(([,conditions])=>conditions);
}
// context.scope: Class entry the item is judged in; needed for what a [Branch] Class repeats.
function prereqStatus(item,context={}){
 const {evaluate,RANKS:ranks}=window.PTUPrerequisiteEngine,entry=state.features.find(x=>x.featureId&&x.featureId===item?.id&&inScope(item,x,context.scope));
 const cls=catalogFor('classes').find(x=>x.id===(item?.classId||item?.id)),scope=context.scope||(item?.classId?classEntryOf(item,entry):undefined);
 const {waive,requires}='waive' in context?context:acquisitionContext(entry,item);
 const conditions=waive==='all'?[]:requires||prerequisiteConditions(item,Math.max(1,Number(context.rank||entry?.rank)||1));
 const evaluation=prerequisiteContext(cls,scope,context.ownedIds);
 evaluation.ownChoices=item?.choice&&entry?classChoiceOptions(item,entry).map(option=>option.name):[];
 if(waive==='skills')evaluation.skillRank=()=>ranks.length;
 evaluation.ownedPokemon=()=>state.pokemon?.length?ownedPokemonFacts(item):undefined;evaluation.speciesName=id=>catalogFor('species').find(species=>species.id===id)?.name;
 return evaluate({all:conditions},evaluation);
}
// Whether a Feature gives another one, directly or as an option.
function givesFeature(source,id){
 return (window.PTU_CATALOG.relations?.grants?.[source.id]||[]).some(grant=>grant.feature===id)||(source.picks||[]).some(pick=>pick.features?.some(option=>option===id||option.feature===id));
}
// Features this item depends on. Links needed only from Rank 2 upwards are marked RANK.
function prerequisiteLinks(item){
 const {requires,requiresByRank}=window.PTU_CATALOG?.relations||{},links=conditions=>window.PTUPrerequisiteEngine.featureLinks({all:conditions});
 return [...links(requires?.[item.id]||[]),...Object.entries(requiresByRank?.[item.id]||{}).flatMap(([number,conditions])=>links(conditions).map(link=>Number(number)>1?{...link,rank:Number(number),operator:'RANK'}:link))];
}
function missingPrerequisiteMarkup(check){const items=[...new Set((check?.missing||[]).filter(Boolean))];return items.length?`<div class="prerequisite-missing"><span>MISSING</span>${items.map(x=>`<strong>${esc(x)}</strong>`).join('')}</div>`:'';}
function prerequisiteReviewMarkup(check){const items=[...new Set((check?.review||[]).filter(Boolean))];return items.length?`<div class="prerequisite-review"><span>REVIEW</span>${items.map(x=>`<strong>${esc(x)}</strong>`).join('')}</div>`:'';}
