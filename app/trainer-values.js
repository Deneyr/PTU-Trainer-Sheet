// The figures of the Trainer: Skill Ranks, Stats, slots, Hit Points, Capabilities and Evasion.

// Saves may hold more Experience than a Level asks for: it gives the Levels it is worth, up to Level 50 (Core p. 19).
function normalizeTrainerProgression(){
 const level=clamp(Math.floor(Number(state.level)||1),1,50),experience=Math.max(0,Math.floor(Number(state.experience)||0));
 state.level=Math.min(50,level+Math.floor(experience/10));
 const left=experience-(state.level-level)*10;
 state.experience=Math.min(9,left);
 // Older saves recorded the Level each Edge was taken at.
 (state.edges||[]).forEach(edge=>{if(edge&&typeof edge==='object')delete edge.level;});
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
// A render reads it for each prerequisite on a Skill: it is worked out again only when what it depends on has changed,
// the Skills, Edges and Level of the Trainer or the Edges of its rules version. Its result is shared: never change it.
function skillEdgeEffects(){
 const edges=catalogFor('edges'),key=JSON.stringify([state.skills,state.edges,state.level]),last=skillEdgeEffects.last;
 if(last?.key===key&&last.edges===edges)return last.effects;
 const requiredLevels=Object.fromEntries(edges.map(item=>[item.name,requiredLevel(item)]));
 const effects=window.PTUSkillEdgeEngine.calculate(state.skills,edgesInRules(),state.level,requiredLevels);
 skillEdgeEffects.last={key,edges,effects};
 return effects;
}
// The flat bonuses of the Skill Checks, from the Edges and the equipped gear.
function skillCheckBonuses(){
 const result=window.PTUSkillEdgeEngine.calculateBonuses(edgesInRules(),state.level,SKILLS,catalogFor('edges'));
 return {...result,bonuses:window.PTUEquipmentEngine.addSkillBonuses(result.bonuses,equipmentEffects().skillBonuses)};
}
// The Rank used by the rules, from 1 to 6. effects: to give when several Skills are read, as they are long to work out.
function rank(name,effects=skillEdgeEffects()){
 return Math.min(RANKS.length,RANKS.indexOf(effects.effectiveRanks[name]||state.skills[name]||'Untrained')+1);
}
// The same, except that a Virtuoso Skill counts as 8: only for what scales with a Rank.
function effectRanks(){return skillEdgeEffects().effectRanks;}
function virtuosoText(counted,dice){
 return `Virtuoso: counts as Rank ${counted} for the Features and effects that depend on this Skill Rank. Skill Checks still roll ${dice}d6.`;
}

// ---------- Stats

// The Stats that a tag such as [+Speed], [+Attack or Special Attack] or [+Any Stat] names.
function statsOfTag(tag){
 const text=String(tag).replace(/[\[\]]/g,'').trim();
 if(!text.startsWith('+'))return [];
 if(/^\+Any Stat$/i.test(text))return STAT_NAMES;
 const stats=text.slice(1).split(/\s+or\s+/i).map(name=>STAT_NAMES.find(stat=>sameName(stat,name)));
 return stats.every(Boolean)?stats:[];
}
// The Stats to choose from, when a tag leaves the choice.
function statTagOptions(tags){
 return [...new Set((tags||[]).map(statsOfTag).filter(stats=>stats.length>1).flat())];
}
function statTagBonuses(tags,choice){
 const bonuses=Object.fromEntries(STAT_NAMES.map(stat=>[stat,0]));
 for(const stats of (tags||[]).map(statsOfTag)){
  const raised=stats.length===1?stats[0]:stats.find(stat=>stat===choice);
  if(raised)bonuses[raised]++;
 }
 return bonuses;
}
// Milestones where the Trainer took something else than Stat points, for Features that then give a Stat bonus.
function milestoneStatLevels(item){
 if(!item?.milestoneStats)return [];
 return milestoneChoices().map(({level})=>level).filter(level=>['edges','feature'].includes(state.statMilestones?.[level]));
}
function statFeatureBonuses(){
 const {rankOf,statChoiceKey}=window.PTUFeatureEngine,total=Object.fromEntries(STAT_NAMES.map(stat=>[stat,0]));
 const add=(tags,choice)=>{
  const bonuses=statTagBonuses(tags,choice);
  STAT_NAMES.forEach(stat=>{total[stat]+=bonuses[stat];});
 };
 // The tags of a Class choice apply to every Feature of that Class, and each Rank applies all tags again.
 const rootIds=new Set(),choiceTags=new Map();
 for(const entry of state.classes){
  const cls=classOf(entry);
  if(!cls)continue;
  rootIds.add(classRootFeature(cls)?.id);
  choiceTags.set(entry,classChoiceOptions(cls,entry).flatMap(option=>option.tags||[]));
  add([...cls.tags,...choiceTags.get(entry)],entry.statChoice||'');
 }
 for(const entry of state.features){
  const item=featureOf(entry);
  if(!item||rootIds.has(item.id))continue;
  const tags=[...(item.tags||[]),...(choiceTags.get(classEntryOf(item,entry))||[])];
  for(let number=1;number<=rankOf(item,entry);number++)add(tags,entry[statChoiceKey(number)]||'');
  for(const level of milestoneStatLevels(item)){
   const stat=entry[`milestoneStat${level}`],{options,amount}=item.milestoneStats;
   if(options.includes(stat))total[stat]+=amount;
  }
 }
 return total;
}
// What a Stat starts from, before any point (Core pp. 12–15).
function baseStat(name){return name==='HP'?10:5;}
function allocatedStatValue(name){
 const value=Number(state.stats?.[name]);
 return Number.isFinite(value)?value:baseStat(name);
}
function allocatedStatExtra(name){return allocatedStatValue(name)-baseStat(name);}
function effectiveStats(){
 const bonuses=statFeatureBonuses(),gear=equipmentStatBonuses();
 return Object.fromEntries(STAT_NAMES.map(stat=>[stat,allocatedStatValue(stat)+bonuses[stat]+gear[stat]]));
}
// The Stat points spent in each Stat, above what it starts from.
function statExtras(){return Object.fromEntries(STAT_NAMES.map(stat=>[stat,allocatedStatExtra(stat)]));}
function statAllocation(){return window.PTUProgressionEngine.allocation(statExtras(),state.level,state.statMilestones);}

/* What the Trainer still has to choose (Core pp. 13–21): the Background Skills at Level 1, then milestones, Stat points, Edges and
 * Features. The slots used are counted as the lists of Edges and Features count them, so both say the same. */
function trainerChoicesLeft(){
 const {regular,training}=featureSlotUse(takenFeatures().taken),background=backgroundCheck();
 const left=window.PTUProgressionEngine.choicesLeft({
  level:state.level,chosen:state.statMilestones,extras:statExtras(),
  edges:edgeSlotFacts(edgesUsingSlots()),features:regular,training
 });
 const skills=background.applicable?background.left:{Adept:0,Novice:0,Pathetic:0};
 return {...left,skills,count:left.count+skills.Adept+skills.Novice+skills.Pathetic};
}

// ---------- Hit Points, Action Points, Capabilities and Evasion (Core p. 16)

function maxHP(){return state.level*2+effectiveStats().HP*3+10;}
// Each Injury takes away a tenth of the maximum (Core p. 250).
function effectiveMaxHP(){
 const injuries=clamp(Math.floor(Number(state.injuries)||0),0,9);
 return Math.max(0,Math.floor(maxHP()*(1-injuries/10)));
}
function apMax(){return 5+Math.floor(state.level/5);}
function trainerCapabilities(){
 const edges=catalogFor('edges').filter(item=>state.edges.some(entry=>sameName(entry?.name,item.name)));
 const features=[...ownedFeatureIds()].map(listFeature);
 const sources=[...edges,...features,...trainerAbilities().keys(),...trainerMoves().keys(),equipmentEffects()];
 return window.PTUCapabilityEngine.calculate(effectRanks(),sources,trainerEvasion(effectiveStats()));
}
// Stats give at most +6 Evasion. An Ability such as Instinct or a Shield adds to it, but Evasion from all sources never raises an
// Accuracy Check by more than +9 (Core p. 234).
function trainerEvasion(stats){
 const bonus=[...trainerAbilities().keys()].reduce((sum,ability)=>sum+(ability.evasionBonus||0),equipmentEffects().evasion);
 const evasion=name=>Math.min(9,Math.min(6,Math.floor(stats[name]/5))+bonus);
 return {physical:evasion('Defense'),special:evasion('Special Defense'),speed:evasion('Speed')};
}
