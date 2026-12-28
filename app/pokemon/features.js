// The Features used on a Pokémon (`onPokemon` in the catalogue): what is chosen with them, what is wrong, and how they are shown.

// ---------- What can be chosen

// What can be chosen when a Feature is used on a Pokémon: [{value, label}].
function featureUseOptions({element,chosen},view,{sources,moves}){
 const {choice}=element.onPokemon;
 switch(choice?.of){
  case 'grant':return pokemonGrants(element,chosen).flatMap(grant=>grantOptions(grant,element,chosen));
  case 'learn':return learnOptions(choice,chosen,view,sources);
  case 'known':return knownMoveOptions(choice,moves);
  case 'baseStats':return pokemonEngine.spreadOptions(choice.spreads);
  case 'type':return typeOptions(view.species?.types||[]);
  default:return [];
 }
}
// A Move the Pokémon knows, of the Type and the class asked. Those of an Ability with Connection are left out.
function knownMoveOptions(choice,moves){
 const fits=move=>(!choice.type||move.type===choice.type)&&(!choice.damageClass||move.damageClass===choice.damageClass);
 return moves.entries.filter(({element,outOfRules,ability})=>!outOfRules&&!ability&&fits(element))
  .map(({element})=>({value:element.id,label:element.name}));
}
// A Move, or an Ability with its detail: the one printed, or each option chosen with the Class (value "ability|detail").
function grantOptions(grant,element,chosen){
 if(grant.move)return [{value:grant.move,label:listElement('move',{id:grant.move}).name}];
 const {name}=listElement('ability',{id:grant.ability});
 const classOptions=catalogFor('classes').find(({id})=>id===element.classId)?.choice?.options.map(option=>option.name);
 const details=grant.detail==='chosen'?(chosen.length?chosen:classOptions):grant.detail?[grant.detail]:[];
 if(!details.length)return [{value:grant.ability,label:name}];
 return details.map(detail=>({value:`${grant.ability}|${detail}`,label:`${name} (${detail})`}));
}
// The Moves that a Feature teaches: those of some lists of the species, or a list of its own.
// aheadByChosenSkills: Moves of later Levels too, up to the Level plus the Ranks of the chosen Skills.
// A species of another rules version may list Moves that the rules of the Trainer don't have: they aren't offered.
function learnOptions(choice,chosen,view,sources){
 const ahead=choice.aheadByChosenSkills?view.level+chosen.reduce((sum,name)=>sum+rank(name),0):0;
 const listed=source=>pokemonEngine.moveGroups(source).find(group=>choice.from?.includes(group));
 const shownAs=(source,group=listed(source))=>group&&!['level','later'].includes(group)?{...source,group}:source;
 const opens=([id,source])=>listElement('move',{id})&&(!choice.options||choice.options.includes(id))
  &&(!choice.from||listed(source)||(source.group==='later'&&Number(source.at)<=ahead));
 const nameOf=id=>listElement('move',{id}).name;
 const fromLists=[...sources].filter(opens).map(([id,source])=>({value:id,label:`${nameOf(id)} (${moveOrigin(shownAs(source),view)})`}));
 const own=choice.from?[]:choice.options.filter(id=>!sources.has(id)).map(id=>({value:id,label:nameOf(id)}));
 return fromLists.concat(own).sort((a,b)=>a.label.localeCompare(b.label));
}
// A Type of Elemental Connection added to one Type, or in place of one of its Types (value "new|old").
function typeOptions(own){
 return connectionTypes().flatMap(type=>[
  ...(own.length<2&&!own.includes(type)?[{value:type,label:`${type} added`}]:[]),
  ...own.filter(other=>other!==type).map(other=>({value:`${type}|${other}`,label:`${type} instead of ${other}`}))
 ]);
}
// The Type of Elemental Connection on the sheet, or every Type until it is chosen.
function connectionTypes(){
 const edge=[...state.edges,...gearEntries('edges')].find(entry=>sameName(entry.name,'Elemental Connection')),type=edge?.type||edge?.choice;
 return type?[type]:[...new Set(catalogFor('moves').map(move=>move.type))].sort();
}
// Names of the modifications listed by the Feature, such as those of Signature Technique (Core p. 76).
function modificationOptions(element){
 return (element.details||[]).flatMap(({title,items=[]})=>items.map(({name})=>({value:name,label:`${name} (${title})`})));
}
function featureUseProblems({useResults:used}){
 return used.flatMap(({element,choice,choice2,forgotten},index)=>{
  const {name,onPokemon:rules}=element,same=used.filter(use=>use.element.id===element.id);
  const nth=used.slice(0,index).filter(use=>use.element.id===element.id).length;
  return [
   rules.choice&&!choice&&`${name}: choose its ${rules.choice.label}.`,
   rules.modification&&!choice2&&!forgotten&&`${name}: choose its modification.`,
   rules.times&&nth===rules.times&&`${name} can be used ${rules.times===1?'once':`${rules.times} times`} on a Pokémon.`,
   rules.onlyOne&&nth===1&&same.filter(use=>use.active).length>1&&`${name}: only one at a time. The earlier Move must be forgotten.`
  ];
 }).filter(Boolean);
}

// ---------- How they are shown

// A field to choose one of these options, with the chosen one even when it is no longer offered.
function useSelect(key,index,label,options,value,kept){
 const lost=value&&!options.some(option=>option.value===value)?`<option value="${esc(value)}" selected>${esc(kept)}</option>`:'';
 const choices=optionTags(options,value);
 return `<select data-${key}="${index}" data-focus-key="${key}-${index}" aria-label="${esc(label)}">`
  +`<option value="">Choose: ${esc(label)}…</option>${lost}${choices}</select>`;
}
function tutorCost(rules){return rules.givesTutorPoints?`+${rules.givesTutorPoints} TP`:rules.tutorPoints?`${rules.tutorPoints} TP`:'Free';}
function featureRulesButton(id,name){return `<button type="button" class="feature-rules-link" data-feature-rules="${esc(id)}">${esc(name)}</button>`;}
// A use of a Feature on the Pokémon, with its choice and its modification. result: how the engine judged it.
function featureUseMarkup(use,index,view,learning){
 const {element,outOfRules,choice2}=use,name=element?.name||use.name,rules=outOfRules?{}:element.onPokemon;
 const result=outOfRules?null:view.useResults[view.uses.slice(0,index).filter(other=>!other.outOfRules).length];
 const cost=outOfRules?'Not in these rules':result.gives?`+${result.gives} TP`:result.cost?`${result.cost} TP`:'Free';
 const title=`<p><strong>${outOfRules?esc(name):featureRulesButton(element.id,name)}</strong> ${esc(cost)}</p>`;
 const modification=rules.modification?useSelect('use-detail',index,'modification',modificationOptions(element),choice2,choice2):'';
 const note=!result||result.active?'':result.forgotten?'Forgotten: no effect any more.':'Replaced by a later use.';
 const remove=forgetMarkup('data-use-remove',index,name);
 return `<article class="pokemon-ability-card poke-edge-card">${title}${useChoiceField(use,index,view,learning,name)}${modification}`
  +`<small>${esc(element?.effect||'')}</small>${note?`<small class="is-review">${note}</small>`:''}${remove}</article>`;
}
// What is chosen with a use: written freely, or one of its options.
function useChoiceField(use,index,view,learning,name){
 const asked=use.outOfRules?null:use.element.onPokemon.choice,{choice}=use;
 if(!asked)return '';
 if(asked.of==='text'){
  return `<input type="text" maxlength="60" data-use-choice="${index}" data-focus-key="use-choice-${index}" `
   +`aria-label="${esc(`${asked.label} of ${name}`)}" placeholder="${esc(asked.label)}" value="${esc(choice)}">`;
 }
 const kept=listElement('move',{id:choice})?.name||choice.replace('|',' · ');
 return useSelect('use-choice',index,asked.label,featureUseOptions(use,view,learning),choice,kept);
}
// The panel of the dossier: the Features that always apply, then those used on the Pokémon.
function featureUsesMarkup(view,learning){
 const always=view.constant.map(({element})=>featureRulesButton(element.id,element.name)).join(' · ');
 const uses=view.uses.map((use,index)=>featureUseMarkup(use,index,view,learning)).join('');
 return `${always?`<div class="tutor-ledger"><span>Always applied: ${always}</span></div>`:''}${uses}`
  +'<button type="button" class="pokemon-learn-slot" data-learn="feature" data-focus-key="learn-feature-slot">'
  +'<span aria-hidden="true">＋</span> USE A FEATURE</button>';
}
// The Features to use on a Pokémon: those of the Trainer, then the others, that another Trainer may use.
function featureListMarkup(view,learning,search=''){
 const query=search.trim().toLowerCase(),owned=new Set([...ownedFeatureIds(),...gearElements().map(({item})=>item.id)]);
 const usable=[...catalogFor('features'),...catalogFor('grantedFeatures')].filter(item=>item.onPokemon&&!item.onPokemon.always
  &&(!query||`${item.name} ${item.className||''} ${item.effect}`.toLowerCase().includes(query))).sort((a,b)=>a.name.localeCompare(b.name));
 const section=(title,list)=>list.length?`<h3>${title} <small>${list.length}</small></h3>`
  +`<ul>${list.map(item=>featureRowMarkup(item,view)).join('')}</ul>`:'';
 const used=view.uses.map((use,index)=>featureUseMarkup(use,index,view,learning)).join('');
 const sections=section('Your Features',usable.filter(({id})=>owned.has(id)))
  +section('Features of other Trainers',usable.filter(({id})=>!owned.has(id)));
 return (used?`<h3>Used <small>${view.uses.length}</small></h3><div class="poke-edge-taken">${used}</div>`:'')
  +(sections||'<p class="pokemon-panel-empty">Nothing has this name.</p>');
}
// A Feature to use, until it has been used as many times as it can be.
function featureRowMarkup(item,view){
 const times=view.uses.filter(({id})=>id===item.id).length,{times:limit}=item.onPokemon;
 const facts=esc(dotted(tutorCost(item.onPokemon),item.className,limit&&(limit===1?'once':`up to ${limit} times`),item.target));
 const action=limit&&times>=limit?'<span class="learn-fixed">USED</span>'
  :`<button type="button" class="pokemon-action" data-use-feature="${esc(item.id)}" data-focus-key="use-${esc(item.id)}" `
  +`aria-label="Use ${esc(item.name)}">＋ USE</button>`;
 const text=`<div><p><strong>${featureRulesButton(item.id,item.name)}</strong> ${facts}</p><small>${esc(item.effect)}</small></div>`;
 return `<li class="learn-row ${times?'is-known':''}">${text}${action}</li>`;
}

// ---------- Buttons and fields

// Records the uses of Features. The Move that one teaches is learned with it, and forgotten when the use is removed or changed.
function setFeatureUses(pokemon,features){
 const taught=list=>list.map(use=>taughtMove({...use,element:listFeature(use.id)})).filter(Boolean),before=taught(pokemon.features);
 const after=taught(features);
 const kept=pokemon.moves.filter(({id})=>!before.includes(id)||after.includes(id));
 const added=after.filter(id=>!before.includes(id)&&!kept.some(move=>move.id===id));
 updatePokemon(pokemon.id,{features,moves:[...kept,...added.map(id=>({id,name:listElement('move',{id}).name}))]});
}
// Each returns whether the button or the field was one of those of the Features.
function clickFeatureUse({dataset},pokemon){
 if(dataset.useFeature)useFeature(pokemon,listFeature(dataset.useFeature));
 else if(dataset.useRemove)setFeatureUses(pokemon,pokemon.features.filter((_,index)=>index!==Number(dataset.useRemove)));
 else return false;
 return true;
}
// A new use takes the only option there is at once.
function useFeature(pokemon,element){
 const view=pokemonView(pokemon);
 const options=element.onPokemon.choice?featureUseOptions({element,chosen:chosenWith(element)},view,pokemonLearning(view)):[];
 setFeatureUses(pokemon,[...pokemon.features,{id:element.id,name:element.name,choice:options.length===1?options[0].value:'',choice2:''}]);
}
function changeFeatureUse({dataset,value}){
 const field=dataset.useChoice!==undefined?'choice':dataset.useDetail!==undefined?'choice2':'';
 if(!field)return false;
 const pokemon=selectedPokemon(),index=Number(dataset.useChoice??dataset.useDetail);
 setFeatureUses(pokemon,pokemon.features.map((use,place)=>place===index?{...use,[field]:value.trim()}:use));
 return true;
}
