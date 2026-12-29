// The figures of the Trainer: Skill Ranks, Stats, slots, Hit Points, Capabilities and Evasion.

// The Level goes from 1 to 50 (Core p. 19). The Experience Bank keeps all it holds: LEVEL UP spends it (Core p. 461).
function normalizeTrainerProgression(){
 state.level=clamp(Math.floor(Number(state.level)||1),1,50);
 state.experience=Math.max(0,Math.floor(Number(state.experience)||0));
 normalizeHistory();
}
function milestoneChoices(){return window.PTUProgressionEngine.milestones(state.level);}
function progressionSlots(){return window.PTUProgressionEngine.slots(state.level,state.statMilestones);}
// The Level that the prerequisites of an element ask for.
function requiredLevel(item){return window.PTUPrerequisiteEngine.requiredLevel({all:prerequisiteConditions(item)});}
function levelAvailable(item){return requiredLevel(item)<=state.level;}

// ---------- Skill Ranks

function baseSkillIndex(name){return Math.max(0,RANKS.indexOf(state.skills[name]||'Untrained'));}
// The entries whose Edge is in the rules of this Trainer keep their index.
function edgesInRules(){return state.edges.map(entry=>isOutOfRules('edges',entry)?{}:entry);}
// The Level that each Edge asks for, by its name.
function skillEdgeLevels(){return Object.fromEntries(catalogFor('edges').map(item=>[item.name,requiredLevel(item)]));}
// A render reads it for each prerequisite on a Skill: it is worked out again only when what it depends on has changed,
// the Skills, Edges and Level of the Trainer or the Edges of its rules version. Its result is shared: never change it.
function skillEdgeEffects(){
 const edges=catalogFor('edges'),key=JSON.stringify([state.skills,state.edges,state.level]),last=skillEdgeEffects.last;
 if(last?.key===key&&last.edges===edges)return last.effects;
 const effects=window.PTUSkillEdgeEngine.calculate(state.skills,edgesInRules(),state.level,skillEdgeLevels());
 skillEdgeEffects.last={key,edges,effects};
 return effects;
}
// The flat bonuses of the Skill Checks, from the Edges and the equipped gear. Its issues follow the entries, then the Edges of the gear.
function skillCheckBonuses(){
 const edges=[...edgesInRules(),...gearEntries('edges')];
 const result=window.PTUSkillEdgeEngine.calculateBonuses(edges,state.level,SKILLS,catalogFor('edges'));
 return {...result,bonuses:window.PTUEquipmentEngine.addSkillBonuses(result.bonuses,equipmentEffects().skillBonuses)};
}
// The Rank used by the rules and the prerequisites, from 1 to 6. effects: to give when several Skills are read, as they are long to work out.
function rank(name,effects=skillEdgeEffects()){
 return Math.min(RANKS.length,RANKS.indexOf(effects.effectiveRanks[name]||state.skills[name]||'Untrained')+1);
}
// The same with the Ranks that the gear worn gives, up to Master whatever the Level (decided by the user): for the dice and the
// figures, never for what asks for a Rank, such as a prerequisite or the Moves of a Weapon.
function wornRank(name,own=rank(name),gained=equipmentEffects().skillRanks){return window.PTUEquipmentEngine.raisedRank(own,gained[name]);}
// The same again, except that a Virtuoso Skill counts as 8: only for what scales with a Rank.
function effectRanks(){return virtuosoOfGear().ranks;}
// These Ranks, with the Virtuoso Edges that the gear gives, and what is wrong with them.
function virtuosoOfGear(){
 const gained=equipmentEffects().skillRanks,own=Object.entries(skillEdgeEffects().effectRanks);
 const worn=Object.fromEntries(own.map(([name,value])=>[name,wornRank(name,value,gained)]));
 return window.PTUSkillEdgeEngine.addVirtuoso(gearEntries('edges'),worn);
}
function virtuosoText(counted,dice){
 return `Virtuoso: counts as Rank ${counted} for the Features and effects that depend on this Skill Rank. Skill Checks still roll ${dice}d6.`;
}

// ---------- Stats

// Milestones where the Trainer took something else than Stat points, for Features that then give a Stat bonus.
function milestoneStatLevels(item){
 if(!item?.milestoneStats)return [];
 return milestoneChoices().map(({level})=>level).filter(level=>['edges','feature'].includes(state.statMilestones?.[level]));
}
// The Stat tags of an entry, with the Stats chosen for them, as featureStatBonuses() of the engine takes them.
function statTagsOf(item,entry){
 const {rankOf,statChoiceKey}=window.PTUFeatureEngine;
 return {
  tags:item.tags,statChoices:Array.from({length:rankOf(item,entry)},(_,index)=>entry[statChoiceKey(index+1)]),
  milestoneStats:milestoneStatLevels(item).map(level=>({...item.milestoneStats,stat:entry[`milestoneStat${level}`]}))
 };
}
// What the Stat tags of the Classes and Features add (Core p. 58), worked out by the engine from the catalogue elements of the Trainer.
function statFeatureBonuses(){
 const rootIds=new Set(),classes=[],classIndex=new Map();
 for(const entry of state.classes){
  const cls=classOf(entry);
  if(!cls)continue;
  rootIds.add(classRootFeature(cls)?.id);
  classIndex.set(entry,classes.length);
  classes.push({tags:cls.tags,choiceTags:classChoiceOptions(cls,entry).flatMap(option=>option.tags||[]),statChoice:entry.statChoice});
 }
 const features=state.features.map(entry=>({entry,item:featureOf(entry)})).filter(({item})=>item&&!rootIds.has(item.id))
  .map(({entry,item})=>({...statTagsOf(item,entry),classIndex:classIndex.get(classEntryOf(item,entry))}));
 return window.PTUTrainerEngine.featureStatBonuses({classes,features});
}
function allocatedStatValue(name){
 const value=Number(state.stats?.[name]);
 return Number.isFinite(value)?value:window.PTUTrainerEngine.baseStat(name);
}
function allocatedStatExtra(name){return allocatedStatValue(name)-window.PTUTrainerEngine.baseStat(name);}
function effectiveStats(){
 const allocated=Object.fromEntries(STAT_NAMES.map(stat=>[stat,allocatedStatValue(stat)]));
 return window.PTUTrainerEngine.effectiveStats(allocated,statFeatureBonuses(),equipmentStatBonuses());
}
// The Stat points spent in each Stat, above what it starts from.
function statExtras(){return Object.fromEntries(STAT_NAMES.map(stat=>[stat,allocatedStatExtra(stat)]));}
function statAllocation(){return window.PTUProgressionEngine.allocation(statExtras(),state.level,state.statMilestones);}

/* What the Trainer still has to choose (Core pp. 13–21): the Background Skills, milestones, Stat points, Edges and Features, and
 * the options of what is taken. The slots used are counted as the lists of Edges and Features count them, so both say the same. */
function trainerChoicesLeft(){
 const {regular,general,training}=featureSlotUse(takenFeatures().taken),skills=backgroundCheck().left,options=optionsLeft();
 const left=window.PTUProgressionEngine.choicesLeft({
  level:state.level,chosen:state.statMilestones,extras:statExtras(),
  edges:edgeSlotFacts(edgesUsingSlots()),features:regular,general,training,guided:datedLevel()
 });
 const count=left.count+skills.Adept+skills.Novice+skills.Pathetic+options.edges+options.features;
 return {...left,skills,options,count};
}
/* The options still empty in what is taken, as a number of fields: an empty field is a choice left, while a wrong one is a problem
 * (validation.js). The options of the Edges, with the Edges that Features give (Ow The Edge, Hobbyist…), which the Edges step shows;
 * those of the Classes and Features, with the Features they give, which the Features step shows.
 * A pick without any element the Trainer qualifies for isn't one (picksLeft()). */
function optionsLeft(){
 const sum=(list,count)=>list.reduce((total,entry)=>total+count(entry),0);
 const picks=type=>sum(picksOf(type),picksLeft);
 const edges=sum(state.edges,entry=>{
  const item=namedItem('edges',entry);
  return item?edgeOptionKeys(item).filter(key=>!entry[key]).length+entryOptionsLeft(item,entry):0;
 });
 const classes=sum(state.classes,entry=>entryOptionsLeft(classOf(entry),entry));
 const features=sum(state.features,entry=>{
  const item=featureOf(entry),milestones=milestoneStatLevels(item);
  return entryOptionsLeft(item,entry)+milestones.filter(level=>!item.milestoneStats.options.includes(entry[`milestoneStat${level}`])).length;
 });
 return {edges:edges+picks('edges'),features:classes+features+picks('features')};
}
// The Stat of each Rank, and the options of its choice, still empty in an entry.
function entryOptionsLeft(item,entry){
 if(!item)return 0;
 const stats=window.PTUTrainerEngine.statTagOptions(item.tags),{rankOf,statChoiceKey}=window.PTUFeatureEngine;
 const ranks=Array.from({length:rankOf(item,entry)},(_,offset)=>entry[statChoiceKey(offset+1)]);
 const statsLeft=stats.length?ranks.filter(stat=>!stats.includes(stat)).length:0;
 if(!item.choice)return statsLeft;
 const {writtenOptions,chosenOptions}=window.PTUSpecializationEngine;
 const chosen=item.choice.text?writtenOptions(item,entry):chosenOptions(item,entry);
 return statsLeft+Math.max(0,choiceCount(item,entry)-chosen.length);
}

// ---------- Hit Points, Action Points, Capabilities and Evasion (Core p. 16)

function maxHP(){return window.PTUTrainerEngine.hitPoints(state.level,effectiveStats().HP);}
function effectiveMaxHP(){return window.PTUTrainerEngine.injuredHitPoints(maxHP(),state.injuries);}
function apMax(){return window.PTUTrainerEngine.actionPoints(state.level);}
function trainerCapabilities(){
 const sources=[...activeElements(),...trainerAbilities().keys(),...trainerMoves().keys(),equipmentEffects()];
 return window.PTUCapabilityEngine.calculate(effectRanks(),sources,trainerEvasion(effectiveStats()));
}
// Abilities such as Instinct and the equipped gear add to the Evasion that the Stats give.
function trainerEvasion(stats){
 const bonus=[...trainerAbilities().keys()].reduce((sum,ability)=>sum+(ability.evasionBonus||0),equipmentEffects().evasion);
 return window.PTUTrainerEngine.evasion(stats,bonus);
}
// What the Derived Stats show, by name.
function derivedFigures(){
 const {damageReduction}=equipmentEffects();
 return {...trainerCapabilities(),...trainerEvasion(effectiveStats()),damageReduction};
}
// What a function of the sheet gives when the Trainer wears nothing.
function withoutGear(read){
 const worn=state.equipmentLoadout;
 state.equipmentLoadout={};
 try{return read();}finally{state.equipmentLoadout=worn;}
}
