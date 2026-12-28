/* The Edges and General Features that the gear worn gives: entries like those of the save, with `gear` and `gearId`, the name and the id
 * of the card. They are derived, never stored. They apply whatever their prerequisites, use no slot, and never meet a prerequisite
 * (decided by the user): what judges one must not read this file. */
const GEAR_ENTRY_KINDS={edges:'edge',features:'feature'};
/* What gear can give. The Edges that raise a Skill are left out, as a card gives Skill Ranks itself, and so are the Features that let
 * pick others, as it gives these directly (decided by the user). */
function gearChoices(type){return catalogFor(type).filter(item=>canBeGiven(type,item));}
function canBeGiven(type,{name,category,picks}){
 return type==='edges'?!RANK_SKILL_EDGES.includes(name):category!=='Class Feature'&&!picks;
}
// An element that the Trainer has already, or that another card gives, is only given again when it can be taken several times.
function gearEntries(type){
 const given=equipmentEffects().given.filter(({kind})=>kind===GEAR_ENTRY_KINDS[type]);
 if(!given.length)return [];
 const seen=new Set();
 return given.flatMap(({id,options,source,cardId})=>{
  const item=byId(catalogFor(type),id);
  if(!item||!canBeGiven(type,item)||!item.repeatable&&(seen.has(id)||isTaken(type,item)))return [];
  seen.add(id);
  return [{...options,name:item.name,...(type==='features'&&{featureId:id}),gear:source,gearId:cardId}];
 });
}
function isTaken(type,{id,name}){
 return state[type].some(entry=>type==='features'?featureOf(entry)?.id===id:sameName(entry?.name,name));
}
// The Features that those of the gear give in turn, such as the two Orders of Ravager Orders.
function featuresGivenByGear(){
 const grants=window.PTU_CATALOG.relations?.grants||{},entries=gearEntries('features').filter(({featureId})=>grants[featureId]);
 if(!entries.length)return [];
 const owned=ownedFeatureIds();
 return entries.flatMap(({featureId,gear,gearId})=>[...grantedFeatureIds(new Set([featureId]),owned).keys()].filter(id=>!owned.has(id))
  .map(id=>({name:listFeature(id).name,featureId:id,gear,gearId})));
}
// All of them with their element: [{item, entry}].
function gearElements(){
 return [
  ...gearEntries('edges').map(entry=>({item:namedItem('edges',entry),entry})),
  ...[...gearEntries('features'),...featuresGivenByGear()].map(entry=>({item:featureOf(entry),entry}))
 ];
}
// The Edges and Features that apply now, each one once: those of the Trainer, and those of the gear.
function activeElements(){return [...new Set([...edgesAndFeatures(),...gearElements().map(({item})=>item)])];}
// What their Stat tags add.
function gearFeatureStats(){
 const features=gearElements().map(({item,entry})=>({tags:item.tags,statChoices:[entry.statChoice]}));
 return window.PTUTrainerEngine.featureStatBonuses({features});
}
// What the rules of the Skill Edges report about the Edges of the gear, by their index in gearEntries().
function gearEdgeProblems(){
 const bonuses=skillCheckBonuses().issues,{issues}=virtuosoOfGear();
 return gearEntries('edges').map((_,index)=>issues[index]||bonuses[state.edges.length+index]||'');
}

// ---------- The options that an Edge or a Feature asks for, chosen on the card

/* Its fields: [{key, caption, names, list}]. key: where an entry keeps it. names: what to choose from, or none for a text, with the id of
 * the `list` that can fill it. A Feature is given at its first Rank (decided by the user). */
function optionFields(type,item){
 const {choice,name,tags}=item,stats=window.PTUTrainerEngine.statTagOptions(tags),keys=choice?window.PTUSpecializationEngine.choiceKeys(item):[];
 const skillField=({key,caption})=>({key,caption,names:key==='skillCategory'?['Body','Mind','Spirit']:SKILLS.map(([skill])=>skill)});
 return [
  ...(type==='edges'?SKILL_EDGE_FIELDS[name]||[]:[]).map(skillField),
  ...(type==='edges'&&edgeOptionKeys(item).includes('type')?[{key:'type',caption:'CONNECTED TYPE',names:ELEMENTAL_TYPES}]:[]),
  ...keys.map((key,index)=>({
   key,caption:choice.label.toUpperCase()+(keys.length>1?` ${index+1}`:''),names:choice.options?.map(option=>option.name),
   list:choice.of==='move'?'moveNames':''
  })),
  ...(stats.length?[{key:'statChoice',caption:'STAT · +1',names:stats}]:[])
 ];
}
// The options chosen, in words: “Stealth, Acrobatics”, “+1 Attack”.
function chosenOptionsText(type,item,options={}){
 return optionFields(type,item).filter(({key})=>options[key]).map(({key})=>(key==='statChoice'?'+1 ':'')+options[key]).join(', ');
}
function gearOptionsLine({type,item,entry}){
 const text=chosenOptionsText(type,item,entry);
 return text&&`<p class="gear-options"><strong>${esc(text)}</strong> · chosen on the item</p>`;
}
