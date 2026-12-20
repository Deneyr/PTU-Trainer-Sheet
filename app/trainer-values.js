// The figures of the Trainer: Skill Edges, Stats, slots, Capabilities and Evasion.
function normalizeTrainerProgression(){state.level=Math.max(1,Math.min(50,Math.floor(Number(state.level)||1)));let xp=Math.max(0,Math.floor(Number(state.experience)||0));while(xp>=10&&state.level<50){state.level++;xp-=10}state.experience=state.level>=50?Math.min(9,xp):xp;(state.edges||[]).forEach(edge=>{if(edge&&typeof edge==='object')delete edge.level});}
function baseSkillIndex(n){return Math.max(0,RANKS.indexOf(state.skills[n]||'Untrained'))}// The entries whose Edge is in the rules of this Trainer keep their index.
function edgesInRules(){return state.edges.map(entry=>isOutOfRules('edges',entry)?{}:entry);}
function skillEdgeEffects(){const requiredLevels=Object.fromEntries(catalogFor('edges').map(item=>[item.name,requiredLevel(item)]));return window.PTUSkillEdgeEngine.calculate(state.skills,edgesInRules(),state.level,requiredLevels)}function skillCheckBonuses(){const result=window.PTUSkillEdgeEngine.calculateBonuses(edgesInRules(),state.level,SKILLS,catalogFor('edges'));return {...result,bonuses:window.PTUEquipmentEngine.addSkillBonuses(result.bonuses,equipmentEffects().skillBonuses)}}function effectiveSkillIndex(n){const effects=skillEdgeEffects();return Math.min(5,RANKS.indexOf(effects.effectiveRanks[n]||state.skills[n]||'Untrained'))}function rank(n){return effectiveSkillIndex(n)+1}function effectRanks(){return skillEdgeEffects().effectRanks}function requiredLevel(item){return window.PTUPrerequisiteEngine.requiredLevel({all:prerequisiteConditions(item)})}function levelAvailable(item){return requiredLevel(item)<=state.level}function milestoneChoices(){return window.PTUProgressionEngine.milestones(state.level)}
function statTagOptions(tags){const choices=[];for(const raw of tags||[]){const tag=String(raw).replace(/[\[\]]/g,'').trim();if(/^\+Any Stat$/i.test(tag))choices.push([...STAT_NAMES]);else{const match=tag.match(/^\+(.+?)\s+or\s+(.+)$/i);if(match){const pair=[match[1].trim(),match[2].trim()];if(pair.every(x=>STAT_NAMES.some(n=>n.toLowerCase()===x.toLowerCase())))choices.push(pair.map(x=>STAT_NAMES.find(n=>n.toLowerCase()===x.toLowerCase())));}}}return choices.flat().filter((x,i,a)=>a.indexOf(x)===i);}
function statTagBonuses(tags,choice){const result=Object.fromEntries(STAT_NAMES.map(n=>[n,0]));for(const raw of tags||[]){const tag=String(raw).replace(/[\[\]]/g,'').trim();const fixed=tag.match(/^\+(.+)$/);if(!fixed)continue;const value=fixed[1].trim();if(STAT_NAMES.some(n=>n.toLowerCase()===value.toLowerCase())){const stat=STAT_NAMES.find(n=>n.toLowerCase()===value.toLowerCase());result[stat]++;continue;}const options=/^Any Stat$/i.test(value)?STAT_NAMES:(value.match(/^(.+?)\s+or\s+(.+)$/i)||[]).slice(1).map(x=>STAT_NAMES.find(n=>n.toLowerCase()===String(x).trim().toLowerCase())).filter(Boolean);if(options.length&&options.includes(choice))result[choice]++;}return result;}

// Milestones where the Trainer took something else than Stat points, for Features that then give a Stat bonus.
function milestoneStatLevels(item){return item?.milestoneStats?milestoneChoices().filter(m=>['edges','feature'].includes(state.statMilestones?.[m.level])).map(m=>m.level):[];}
function statFeatureBonuses(){
 const {rankOf,statChoiceKey}=window.PTUFeatureEngine,total=Object.fromEntries(STAT_NAMES.map(n=>[n,0]));
 const add=(tags,choice)=>{const values=statTagBonuses(tags,choice);STAT_NAMES.forEach(n=>total[n]+=values[n]);};
 // The tags of a Class choice apply to every Feature of that Class, and each Rank applies all tags again.
 const rootIds=new Set(),choiceTags=new Map();
 state.classes.forEach(entry=>{
  const cls=classOf(entry);if(!cls)return;
  const root=classRootFeature(cls);if(root)rootIds.add(root.id);
  choiceTags.set(entry,classChoiceOptions(cls,entry).flatMap(option=>option.tags||[]));
  add([...cls.tags,...choiceTags.get(entry)],entry.statChoice||'');
 });
 state.features.forEach(entry=>{
  const item=featureOf(entry);if(!item||rootIds.has(item.id))return;
  for(let rank=1;rank<=rankOf(item,entry);rank++)add([...(item.tags||[]),...(choiceTags.get(classEntryOf(item,entry))||[])],entry[statChoiceKey(rank)]||'');
  milestoneStatLevels(item).map(level=>entry[`milestoneStat${level}`]).filter(stat=>item.milestoneStats.options.includes(stat)).forEach(stat=>total[stat]+=item.milestoneStats.amount);
 });
 return total;
}

function allocatedStatValue(name){const baseline=name==='HP'?10:5;const value=Number(state.stats?.[name]);return Number.isFinite(value)?value:baseline;}
function allocatedStatExtra(name){return allocatedStatValue(name)-(name==='HP'?10:5);}
function effectiveStats(){const bonuses=statFeatureBonuses(),equipmentBonuses=equipmentStatBonuses();return Object.fromEntries(STAT_NAMES.map(n=>[n,allocatedStatValue(n)+bonuses[n]+equipmentBonuses[n]]));}

function statAllocation(){return window.PTUProgressionEngine.allocation(Object.fromEntries(STAT_NAMES.map(name=>[name,allocatedStatExtra(name)])),state.level,state.statMilestones);}
function progressionSlots(){return window.PTUProgressionEngine.slots(state.level,state.statMilestones)}function maxHP(){return state.level*2+effectiveStats().HP*3+10}function effectiveMaxHP(){const injuries=Math.max(0,Math.min(9,Math.floor(Number(state.injuries)||0)));return Math.max(0,Math.floor(maxHP()*(1-injuries/10)))}function apMax(){return 5+Math.floor(state.level/5)}
function virtuosoText(counted,dice){return `Virtuoso: counts as Rank ${counted} for the Features and effects that depend on this Skill Rank. Skill Checks still roll ${dice}d6.`;}

function trainerCapabilities(){
 const owned=new Set(state.edges.map(entry=>String(entry?.name||'').toLowerCase()));
 return window.PTUCapabilityEngine.calculate(effectRanks(),[...catalogFor('edges').filter(item=>owned.has(item.name.toLowerCase())),...[...ownedFeatureIds()].map(listFeature),...trainerAbilities().keys(),...trainerMoves().keys(),equipmentEffects()],trainerEvasion(effectiveStats()));
}
// Stats give at most +6 Evasion. An Ability such as Instinct or a Shield adds to it, but Evasion from all sources never raises an
// Accuracy Check by more than +9 (Core p. 234).
function trainerEvasion(stats){
 const bonus=[...trainerAbilities().keys()].reduce((sum,ability)=>sum+(ability.evasionBonus||0),equipmentEffects().evasion),evasion=name=>Math.min(9,Math.min(6,Math.floor(stats[name]/5))+bonus);
 return {physical:evasion('Defense'),special:evasion('Special Defense'),speed:evasion('Speed')};
}
