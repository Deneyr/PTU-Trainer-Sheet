// The options chosen with a Class, a Feature or an Edge, the Stat of each Rank, and the Ranks.

// Older saves kept one Class entry for every specialization of a [Branch] Class.
function normalizeSpecializations(){
 const {classSpecializations:legacySpecializations,classes=[],features=[]}=state;
 delete state.classSpecializations;
 delete state.selectedTypeAceSpecializationId;
 Object.assign(state,window.PTUSpecializationEngine.migrate({classes,features,legacySpecializations},{classOf,featureOf}));
}
// Druid Oaths were saved apart before every Class choice shared the same field.
function normalizeClassChoices(){
 state.classes.forEach(entry=>{
  if(entry.statOath&&!entry.choice)entry.choice=entry.statOath;
  delete entry.statOath;
 });
}

// ---------- Options: a Martial Artist Ability, two Mentor Skills, the specialization of a [Branch] Class…
// A Feature can ask for one too, such as the Ability of Underhanded Tactics.

function classChoiceOptions(cls,entry){return window.PTUSpecializationEngine.chosenOptions(cls,entry);}
function classChoiceAllowed(cls,option){
 const needed=cls.choice.skillRank;
 return !needed||rank(option.name)>window.PTUPrerequisiteEngine.RANKS.indexOf(needed);
}
// The number of options to choose now: each Rank asks for new ones.
function choiceCount(item,entry){
 const features=item.choice.countByFeatures?classFeatureCount(item.id,entry):0;
 return window.PTUSpecializationEngine.choiceCount(item,features)*window.PTUFeatureEngine.rankOf(item,entry);
}
// Whether an option needs another choice of the Class, such as a Move reserved to an Embrace or Oath.
function choiceClosed(item,option,entry){
 if(!option.classChoice)return false;
 const classEntry=classEntryOf(item,entry);
 return !classChoiceOptions(classOf(classEntry),classEntry).some(({name})=>name===option.classChoice);
}
function otherEntriesOf(cls,entry){return state.classes.filter(other=>other!==entry&&classOf(other)?.id===cls.id);}
// Options reserved to a higher Rank of the Feature than the one they are chosen at.
function choicesAboveRank(item,entry){
 const {choiceKeys,choiceRank}=window.PTUSpecializationEngine,keys=choiceKeys(item,window.PTUFeatureEngine.maxRank(item));
 return keys.filter((key,index)=>item.choice.options.some(option=>option.name===entry?.[key]&&option.rank>choiceRank(item,index)));
}
// Why the number or Rank of the options chosen with a Class or Feature is not valid, or ''.
function choiceIssue(item,entry){
 if(!item?.choice)return '';
 const {label,plural=`${label}s`,skillRank,text}=item.choice,count=choiceCount(item,entry);
 if(text)return writtenChoiceIssue(item,entry,count>1?`${count} different ${plural}`:`the ${label}`);
 const chosen=classChoiceOptions(item,entry);
 if(chosen.length>count)return `Keep only ${count} ${count>1?plural:label}`;
 const isRefused=chosen.some(option=>!classChoiceAllowed(item,option))||choicesAboveRank(item,entry).length;
 if(chosen.length<count||isRefused){
  return `Choose ${count>1?`${count} different ${plural}`:`one ${label}`}${skillRank?` at ${skillRank} Rank or higher`:''}`;
 }
 return chosen.filter(option=>choiceClosed(item,option,entry)).map(option=>`${option.name} requires ${option.classChoice}`).join('; ');
}
// The same for an option that the player writes. needed: what is asked for.
function writtenChoiceIssue(item,entry,needed){
 if(window.PTUSpecializationEngine.writtenOptions(item,entry).length<choiceCount(item,entry))return `Enter ${needed}`;
 if(item.choice.of!=='move'||isKnownMove(entry.choice))return '';
 const isWritten=state.trainerMoves.some(({name})=>sameName(name,entry.choice));
 return isWritten?`Tick LEARNED FOR GOOD on the card of ${entry.choice}, if the Trainer knows it for good`
  :`${entry.choice} is not a Move the Trainer knows`;
}
function classChoiceIssue(cls,entry){
 if(!cls)return '';
 const others=otherEntriesOf(cls,entry);
 if(others.length&&!window.PTUSpecializationEngine.isBranch(cls))return `${cls.name} can only be taken once`;
 if(!cls.choice)return '';
 const issue=choiceIssue(cls,entry);
 if(issue)return issue;
 const elsewhere=optionsElsewhere(cls,others),repeated=classChoiceOptions(cls,entry).map(({name})=>name).filter(name=>elsewhere.has(name));
 return repeated.length?`${repeated.join(', ')} is already chosen for another ${cls.name}`:'';
}
/* What is empty or wrong in the options of an entry, whatever its list: the Type of Elemental Connection, the options of its choice,
 * the Stat of each Rank and of each milestone. The cards, the Class trees, the window and the reports all read it, so that they agree.
 * The Skill of a Skill Edge is judged by its own rules (skillEdgeProblems()), and the picks of a Feature by pickIssues(). */
function optionProblems(type,item,entry){
 if(!item)return [];
 const missingStats=milestoneStatLevels(item).filter(level=>!item.milestoneStats.options.includes(entry[`milestoneStat${level}`]));
 return [
  type==='edges'&&edgeOptionKeys(item).includes('type')&&!entry.type&&'Choose a Type',
  type==='classes'?classChoiceIssue(item,entry):choiceIssue(item,entry),
  statChoiceMissing(item,entry)&&'Choose the Stat it increases',
  ...missingStats.map(level=>`Choose the Stat increased for the Level ${level} milestone`)
 ].filter(Boolean);
}
// Names of the options chosen in other entries of a Class.
function optionsElsewhere(cls,others){return new Set(others.flatMap(other=>classChoiceOptions(cls,other)).map(({name})=>name));}

/* Fields of the options of an entry. type and index: its place in the state.
 * An option too many, after a Rank was lowered, keeps its field so that the player can remove it. */
function choiceControl(item,entry,type,index){
 if(!item?.choice)return '';
 const allKeys=window.PTUSpecializationEngine.choiceKeys(item,window.PTUFeatureEngine.maxRank(item));
 const filled=allKeys.findLastIndex(key=>entry?.[key])+1,keys=allKeys.slice(0,Math.max(choiceCount(item,entry),filled));
 const field=item.choice.text?writtenChoiceField:listedChoiceField,label=item.choice.label;
 return keys.map((key,offset)=>{
  const number=keys.length>1?` ${offset+1}`:'',attributes=`data-entry="${type}" data-index="${index}" data-key="${key}"`;
  return `<label class="stat-feature-choice class-choice">
   <span>${esc(label.toUpperCase())}${number}</span>${field({item,entry,type,index,keys,key,offset,number,attributes})}
  </label>`;
 }).join('');
}
// The field of a free text offers what the prerequisites of other elements ask of it, such as Dowsing for a Skill Stunt: they need this
// exact text.
function writtenChoiceField({item,entry,type,index,key,number,attributes}){
 const {label,of}=item.choice,asked=of==='move'?[]:textsAskedOf(item),listId=`asked-${type}-${index}-${key}`;
 const list=of==='move'?'list="knownMoveNames"':asked.length?`list="${listId}"`:'';
 return `<input type="text" autocomplete="off" ${list} ${attributes}
  aria-label="${esc(item.name)}: ${esc(label)}${number}" placeholder="Enter ${esc(label)}…" value="${esc(entry?.[key])}">`
  +(asked.length?`<datalist id="${listId}">${asked.map(text=>`<option value="${esc(text)}"></option>`).join('')}</datalist>`:'');
}
function textsAskedOf({id}){
 return [...new Set(catalogConditions().filter(({edge,choice})=>edge===id&&choice).map(({choice})=>choice))];
}
function listedChoiceField({item,entry,type,keys,key,offset,number,attributes}){
 const {label,options}=item.choice,{isBranch,choiceRank}=window.PTUSpecializationEngine,isSpecialization=type==='classes'&&isBranch(item);
 const elsewhere=isSpecialization?optionsElsewhere(item,otherEntriesOf(item,entry)):new Set();
 const isBlocked=option=>elsewhere.has(option.name)||!classChoiceAllowed(item,option)||option.rank>choiceRank(item,offset)
  ||choiceClosed(item,option,entry)||keys.some(other=>other!==key&&entry?.[other]===option.name);
 const list=options.map(option=>optionTag(option.name,dotted(option.name,choiceFacts(option).join(' ')),{
  selected:entry?.[key]===option.name,disabled:isBlocked(option)
 }));
 const isLast=offset===keys.length-1,notes=[
  isSpecialization&&isLast&&`[Branch] · Add ${item.name} again to take another specialization. Each one uses a Class slot.`,
  options.some(option=>option.tags)&&`Its Stat tags apply to every ${item.name} Feature, and again for each Rank.`
 ];
 return `<select ${attributes} aria-label="Choose the ${esc(item.name)} ${esc(label)}${number}">
   <option value="" ${isSpecialization&&entry?.[key]?'disabled':''}>CHOOSE…</option>${list.join('')}
  </select>${notes.filter(Boolean).map(note=>`<small>${esc(note)}</small>`).join('')}`;
}
// What an option asks for or gives, beside its name: a list of short texts.
function choiceFacts({rank,classChoice,ability,matches,skills,tags=[]}){
 return [rank&&`Rank ${rank}`,classChoice,ability,matches,skills?.join(' / '),...tags.map(tag=>`[${tag}]`)].filter(Boolean);
}

// ---------- What the Game Master must agree to

/* The box that the player ticks once the Game Master agrees to what the prerequisites leave to them (`gameMaster` in the data): the sheet
 * can't know it. It is kept on the entry of the Edge or General Feature. */
function gameMasterField({type,item,entry,index}){
 const conditions=prerequisiteConditions(item,window.PTUFeatureEngine.rankOf(item,entry));
 const asked=window.PTUPrerequisiteEngine.singleConditions(conditions).map(({gameMaster})=>gameMaster).filter(Boolean);
 if(!asked.length)return '';
 return `<label class="check-field"><input type="checkbox" data-gm-agreed="${type}" data-index="${index}"
  data-focus-key="gm-${type}-${index}" ${entry.gmAgreed?'checked':''}> GM AGREED <small>${esc(asked.join(', '))}</small></label>`;
}
function setGameMasterAgreement(type,{checked,dataset}){
 const entry=state[type][Number(dataset.index)];
 if(checked)entry.gmAgreed=true;
 else delete entry.gmAgreed;
 refreshPrerequisiteViews();save();
}

// ---------- Stats

// The Stat chosen at each Rank is stored under its own key.
function statChoiceMissing(item,entry){
 const options=window.PTUTrainerEngine.statTagOptions(item?.tags),{rankOf,statChoiceKey}=window.PTUFeatureEngine;
 if(!options.length)return false;
 const chosen=Array.from({length:rankOf(item,entry)},(_,offset)=>entry?.[statChoiceKey(offset+1)]);
 return chosen.some(stat=>!options.includes(stat));
}
function statField({type,index,key,caption,hint,stats,amount,chosen}){
 return `<label class="stat-feature-choice"><span>${caption}</span>
  <select data-entry="${type}" data-index="${index}" data-key="${key}" aria-label="Choose the Stat increased by ${esc(hint)}">
   <option value="">CHOOSE STAT…</option>${stats.map(stat=>optionTag(stat,`+${amount} ${stat}`,{selected:chosen===stat})).join('')}
  </select>
 </label>`;
}
function statChoiceControl(item,entry,type,index){
 const stats=window.PTUTrainerEngine.statTagOptions(item?.tags);
 if(!stats.length)return '';
 const {maxRank,rankOf,statChoiceKey}=window.PTUFeatureEngine,isRanked=maxRank(item)>1;
 return Array.from({length:rankOf(item,entry)},(_,offset)=>{
  const number=offset+1,key=statChoiceKey(number);
  const caption=isRanked?`RANK ${number}`:'STAT BONUS',hint=`${item.name}${isRanked?`, Rank ${number}`:''}`;
  return statField({type,index,key,caption,hint,stats,amount:1,chosen:entry?.[key]});
 }).join('');
}
function milestoneStatControl(item,entry,index){
 return milestoneStatLevels(item).map(level=>{
  const key=`milestoneStat${level}`,{amount,options:stats}=item.milestoneStats,hint=`${item.name} for the Level ${level} milestone`;
  return statField({type:'features',index,key,caption:`LEVEL ${level}`,hint,stats,amount,chosen:entry[key]});
 }).join('');
}

// ---------- Ranks

// Rank stepper of an acquired [Ranked X] Feature. canRaise: whether a Feature slot is left for one more Rank, in the window.
function rankControl(item,entry,index,context,canRaise=true){
 const {maxRank,rankOf}=window.PTUFeatureEngine,max=maxRank(item),current=rankOf(item,entry);
 if(max<2)return '';
 const next=current<max&&canRaise?prereqStatus(item,{...context,rank:current+1}):null,isBlocked=!next||!next.ok&&!next.unknown;
 const hint=current<max&&!canRaise?'No Feature slot left':!next?'Highest Rank reached':isBlocked?next.reason
  :`Take Rank ${current+1}${next.unknown?` (${pendingText(next)})`:''}`;
 const name=esc(item.name);
 return `<div class="feature-rank" role="group" aria-label="${name} Rank">
  <button type="button" data-rank-step="-1" data-index="${index}" aria-label="Lower the Rank of ${name}" ${current<=1?'disabled':''}>−</button>
  <span>RANK ${current} / ${max}</span>
  <button type="button" data-rank-step="1" data-index="${index}" aria-label="Raise the Rank of ${name}" title="${esc(hint)}"
   ${isBlocked?'disabled':''}>+</button>
 </div>`;
}
// A Rank given back takes its Stat, its options and its picks with it.
function stepFeatureRank(index,delta){
 const entry=state.features[index],item=featureOf(entry);
 if(!item)return;
 const {maxRank,rankOf,statChoiceKey}=window.PTUFeatureEngine,current=rankOf(item,entry);
 if(delta<0){
  const {choiceKeys}=window.PTUSpecializationEngine;
  delete entry[statChoiceKey(current)];
  if(item.choice)choiceKeys(item,current).slice(choiceKeys(item,current-1).length).forEach(key=>delete entry[key]);
 }
 entry.rank=clamp(current+delta,1,maxRank(item));
 datedRanks(entry,entry.rank);
 if(delta<0)prunePicks();
}

onAction('click',{
 rankStep:(delta,{dataset})=>{stepFeatureRank(Number(dataset.index),Number(delta));refreshPrerequisiteViews();save();}
});
onAction('change',{gmAgreed:setGameMasterAgreement});
