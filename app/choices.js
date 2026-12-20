// The options chosen with a Class or a Feature, the Stat of each Rank, and the Ranks.
// Older saves kept one Class entry for every specialization of a [Branch] Class.
function normalizeSpecializations(){
 const {classSpecializations:legacySpecializations}=state;delete state.classSpecializations;delete state.selectedTypeAceSpecializationId;
 Object.assign(state,window.PTUSpecializationEngine.migrate({classes:state.classes||[],features:state.features||[],legacySpecializations},{classOf,featureOf}));
}
// Druid Oaths were saved apart before every Class choice shared the same field.
function normalizeClassChoices(){state.classes.forEach(entry=>{if(entry.statOath&&!entry.choice)entry.choice=entry.statOath;delete entry.statOath;});}

// Options chosen with a Class: a Martial Artist Ability, two Mentor Skills, the specialization of a [Branch] Class…
// A Feature can ask for one too, such as the Ability of Underhanded Tactics.
function classChoiceOptions(cls,entry){return window.PTUSpecializationEngine.chosenOptions(cls,entry);}
function classChoiceAllowed(cls,option){const needed=cls.choice.skillRank;return !needed||rank(option.name)>window.PTUPrerequisiteEngine.RANKS.indexOf(needed);}
function choiceCount(item,entry){return window.PTUSpecializationEngine.choiceCount(item,item.choice.countByFeatures?classFeatureCount(item.id,entry):0)*window.PTUFeatureEngine.rankOf(item,entry);}
// Whether an option needs another choice of the Class, such as a Move reserved to an Embrace or Oath.
function choiceClosed(item,option,entry){if(!option.classChoice)return false;const classEntry=classEntryOf(item,entry);return !classChoiceOptions(classOf(classEntry),classEntry).some(({name})=>name===option.classChoice);}
function otherEntriesOf(cls,entry){return state.classes.filter(other=>other!==entry&&classOf(other)?.id===cls.id);}
// Options reserved to a higher Rank of the Feature than the one they are chosen at.
function choicesAboveRank(item,entry){
 const {choiceKeys,choiceRank}=window.PTUSpecializationEngine;
 return choiceKeys(item,window.PTUFeatureEngine.maxRank(item)).filter((key,index)=>item.choice.options.some(option=>option.name===entry?.[key]&&option.rank>choiceRank(item,index)));
}
// Why the number or Rank of the options chosen with a Class or Feature is not valid, or ''.
function choiceIssue(item,entry){
 if(!item?.choice)return '';
 const {label,of,plural=`${label}s`,skillRank,text}=item.choice,count=choiceCount(item,entry),chosen=classChoiceOptions(item,entry);
 if(text)return window.PTUSpecializationEngine.writtenOptions(item,entry).length<count?`Enter ${count>1?`${count} different ${plural}`:`the ${label}`}`:of==='move'&&!isKnownMove(entry.choice)?`${entry.choice} is not a Move the Trainer knows`:'';
 if(chosen.length>count)return `Keep only ${count} ${count>1?plural:label}`;
 if(chosen.length<count||chosen.some(option=>!classChoiceAllowed(item,option))||choicesAboveRank(item,entry).length)return `Choose ${count>1?`${count} different ${plural}`:`one ${label}`}${skillRank?` at ${skillRank} Rank or higher`:''}`;
 return chosen.filter(option=>choiceClosed(item,option,entry)).map(option=>`${option.name} requires ${option.classChoice}`).join('; ');
}
function classChoiceIssue(cls,entry){
 if(!cls)return '';
 const others=otherEntriesOf(cls,entry);
 if(others.length&&!window.PTUSpecializationEngine.isBranch(cls))return `${cls.name} can only be taken once`;
 if(!cls.choice)return '';
 const issue=choiceIssue(cls,entry);if(issue)return issue;
 const repeated=classChoiceOptions(cls,entry).map(option=>option.name).filter(name=>others.some(other=>classChoiceOptions(cls,other).some(option=>option.name===name)));
 return repeated.length?`${repeated.join(', ')} is already chosen for another ${cls.name}`:'';
}

function statChoiceMissing(item,entry){
 const options=statTagOptions(item?.tags),{rankOf,statChoiceKey}=window.PTUFeatureEngine;
 return options.length>0&&Array.from({length:rankOf(item,entry)},(_,index)=>entry?.[statChoiceKey(index+1)]).some(choice=>!options.includes(choice));
}
function statChoiceControl(item,entry,type,index){
 const options=statTagOptions(item?.tags);if(!options.length)return '';
 const {maxRank,rankOf,statChoiceKey}=window.PTUFeatureEngine,ranked=maxRank(item)>1;
 return Array.from({length:rankOf(item,entry)},(_,offset)=>{
  const rank=offset+1,key=statChoiceKey(rank),selected=options.includes(entry?.[key])?entry[key]:'';
  return `<label class="stat-feature-choice"><span>${ranked?`RANK ${rank}`:'STAT BONUS'}</span><select data-entry="${type}" data-index="${index}" data-key="${key}" aria-label="Choose the Stat increased by ${esc(item.name)}${ranked?`, Rank ${rank}`:''}"><option value="">CHOOSE STAT…</option>${options.map(n=>`<option value="${esc(n)}" ${selected===n?'selected':''}>+1 ${esc(n)}</option>`).join('')}</select></label>`;
 }).join('');
}
function choiceControl(item,entry,type,index){
 if(!item?.choice)return '';
 const {label,of,options,text}=item.choice,{isBranch,choiceKeys,choiceRank}=window.PTUSpecializationEngine,allKeys=choiceKeys(item,window.PTUFeatureEngine.maxRank(item)),branch=type==='classes'&&isBranch(item);
 const keys=allKeys.slice(0,Math.max(choiceCount(item,entry),...allKeys.map((key,offset)=>entry?.[key]?offset+1:0))),count=keys.length;
 if(text)return keys.map((key,offset)=>`<label class="stat-feature-choice class-choice"><span>${esc(label.toUpperCase())}${count>1?` ${offset+1}`:''}</span><input type="text" autocomplete="off" ${of==='move'?'list="knownMoveNames" ':''}data-entry="${type}" data-index="${index}" data-key="${key}" aria-label="${esc(item.name)}: ${esc(label)}${count>1?` ${offset+1}`:''}" placeholder="Enter ${esc(label)}…" value="${esc(entry?.[key])}"></label>`).join('');
 const elsewhere=new Set(branch?otherEntriesOf(item,entry).flatMap(other=>classChoiceOptions(item,other)).map(option=>option.name):[]);
 const detail=option=>[option.rank&&`Rank ${option.rank}`,option.classChoice,option.ability,option.matches,option.skills?.join(' / '),...(option.tags||[]).map(tag=>`[${tag}]`)].filter(Boolean).join(' ');
 return keys.map((key,offset)=>`<label class="stat-feature-choice class-choice"><span>${esc(label.toUpperCase())}${count>1?` ${offset+1}`:''}</span><select data-entry="${type}" data-index="${index}" data-key="${key}" aria-label="Choose the ${esc(item.name)} ${esc(label)}${count>1?` ${offset+1}`:''}"><option value="" ${branch&&entry?.[key]?'disabled':''}>CHOOSE…</option>${options.map(option=>{const selected=entry?.[key]===option.name,blocked=elsewhere.has(option.name)||!classChoiceAllowed(item,option)||option.rank>choiceRank(item,offset)||choiceClosed(item,option,entry)||keys.some(other=>other!==key&&entry?.[other]===option.name);return `<option value="${esc(option.name)}" ${selected?'selected':blocked?'disabled':''}>${esc([option.name,detail(option)].filter(Boolean).join(' · '))}</option>`;}).join('')}</select>${branch&&offset===count-1?`<small>[Branch] · Add ${esc(item.name)} again to take another specialization. Each one uses a Class slot.</small>`:''}${options.some(option=>option.tags)?`<small>Its Stat tags apply to every ${esc(item.name)} Feature, and again for each Rank.</small>`:''}</label>`).join('');
}
function milestoneStatControl(item,entry,index){
 return milestoneStatLevels(item).map(level=>{const key=`milestoneStat${level}`,{amount,options}=item.milestoneStats;return `<label class="stat-feature-choice"><span>LEVEL ${level}</span><select data-entry="features" data-index="${index}" data-key="${key}" aria-label="Choose the Stat increased by ${esc(item.name)} for the Level ${level} milestone"><option value="">CHOOSE STAT…</option>${options.map(stat=>`<option value="${esc(stat)}" ${entry[key]===stat?'selected':''}>+${amount} ${esc(stat)}</option>`).join('')}</select></label>`;}).join('');
}
// Rank stepper of an acquired [Ranked X] Feature.
function rankControl(item,entry,index,context){
 const {maxRank,rankOf}=window.PTUFeatureEngine,max=maxRank(item);if(max<2)return '';
 const rank=rankOf(item,entry),next=rank<max?prereqStatus(item,{...context,rank:rank+1}):null,blocked=!next||(!next.ok&&!next.unknown);
 const hint=!next?'Highest Rank reached':blocked?next.reason:`Take Rank ${rank+1}${next.unknown?' (needs manual review)':''}`;
 return `<div class="feature-rank" role="group" aria-label="${esc(item.name)} Rank"><button type="button" data-rank-step="-1" data-index="${index}" aria-label="Lower the Rank of ${esc(item.name)}" ${rank<=1?'disabled':''}>−</button><span>RANK ${rank} / ${max}</span><button type="button" data-rank-step="1" data-index="${index}" aria-label="Raise the Rank of ${esc(item.name)}" title="${esc(hint)}" ${blocked?'disabled':''}>+</button></div>`;
}
function stepFeatureRank(index,delta){
 const entry=state.features[index],item=featureOf(entry);if(!item)return;
 const {maxRank,rankOf,statChoiceKey}=window.PTUFeatureEngine,rank=rankOf(item,entry);
 if(delta<0)delete entry[statChoiceKey(rank)];
 if(delta<0&&item.choice){const {choiceKeys}=window.PTUSpecializationEngine;choiceKeys(item,rank).slice(choiceKeys(item,rank-1).length).forEach(key=>delete entry[key]);}
 entry.rank=Math.max(1,Math.min(maxRank(item),rank+delta));
 if(delta<0)prunePicks();
}

onAction('click',{
 rankStep:(delta,{dataset})=>{stepFeatureRank(Number(dataset.index),Number(delta));refreshPrerequisiteViews();save();}
});
