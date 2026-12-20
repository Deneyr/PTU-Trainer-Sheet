// The Features used on a Pokémon (`onPokemon` in the catalogue): what is chosen with them, what is wrong, and how they are shown.
// What can be chosen when a Feature is used on a Pokémon: [{value, label}].
function featureUseOptions({element,chosen},view,{sources,moves}){
 const {choice}=element.onPokemon,nameOf=id=>listElement('move',{id}).name;
 switch(choice?.of){
  case 'grant':return pokemonGrants(element,chosen).flatMap(grant=>{
   if(grant.move)return [{value:grant.move,label:nameOf(grant.move)}];
   const {name}=listElement('ability',{id:grant.ability}),classOptions=catalogFor('classes').find(({id})=>id===element.classId)?.choice?.options.map(option=>option.name);
   const details=grant.detail==='chosen'?(chosen.length?chosen:classOptions):grant.detail?[grant.detail]:[];
   return details.length?details.map(detail=>({value:`${grant.ability}|${detail}`,label:`${name} (${detail})`})):[{value:grant.ability,label:name}];
  });
  case 'learn':{
   const ahead=choice.aheadByChosenSkills?view.level+chosen.reduce((sum,name)=>sum+rank(name),0):0;
   const listed=source=>moveGroups(source).find(group=>choice.from?.includes(group)),shownAs=(source,group=listed(source))=>group&&!['level','later'].includes(group)?{...source,group}:source;
   return [...sources].filter(([id,source])=>(!choice.options||choice.options.includes(id))&&(!choice.from||listed(source)||(source.group==='later'&&Number(source.at)<=ahead))).map(([id,source])=>({value:id,label:`${nameOf(id)} (${moveOrigin(shownAs(source),view)})`})).concat(choice.from?[]:choice.options.filter(id=>!sources.has(id)).map(id=>({value:id,label:nameOf(id)}))).sort((a,b)=>a.label.localeCompare(b.label));
  }
  case 'known':return moves.entries.filter(({element:move,outOfRules,ability})=>!outOfRules&&!ability&&(!choice.type||move.type===choice.type)&&(!choice.damageClass||move.damageClass===choice.damageClass)).map(({element:move})=>({value:move.id,label:move.name}));
  case 'baseStats':return pokemonEngine.spreadOptions(choice.spreads);
  case 'type':{
   const own=view.species?.types||[],types=connectionTypes();
   return types.flatMap(type=>[...(own.length<2&&!own.includes(type)?[{value:type,label:`${type} added`}]:[]),...own.filter(other=>other!==type).map(other=>({value:`${type}|${other}`,label:`${type} instead of ${other}`}))]);
  }
  default:return [];
 }
}
// The Type of Elemental Connection on the sheet, or every Type until it is chosen.
function connectionTypes(){const edge=state.edges.find(entry=>sameName(entry.name,'Elemental Connection')),type=edge?.type||edge?.choice;return type?[type]:[...new Set(catalogFor('moves').map(move=>move.type))].sort();}
// Names of the modifications listed by the Feature, such as those of Signature Technique (Core p. 76).
function modificationOptions(element){return (element.details||[]).flatMap(({title,items=[]})=>items.map(({name})=>({value:name,label:`${name} (${title})`})));}
function featureUseProblems({useResults:used}){
 return used.flatMap(({element,choice,choice2,forgotten},index)=>{
  const {name,onPokemon:rules}=element,same=used.filter(use=>use.element.id===element.id),nth=used.slice(0,index).filter(use=>use.element.id===element.id).length;
  return [
   rules.choice&&!choice&&`${name}: choose its ${rules.choice.label}.`,
   rules.modification&&!choice2&&!forgotten&&`${name}: choose its modification.`,
   rules.times&&nth===rules.times&&`${name} can be used ${rules.times===1?'once':`${rules.times} times`} on a Pokémon.`,
   rules.onlyOne&&nth===1&&same.filter(use=>use.active).length>1&&`${name}: only one at a time. The earlier Move must be forgotten.`
  ];
 }).filter(Boolean);
}
// A field to choose one of these options, with the chosen one even when it is no longer offered.
function useSelect(key,index,label,options,value,kept){
 return `<select data-${key}="${index}" data-focus-key="${key}-${index}" aria-label="${esc(label)}"><option value="">Choose: ${esc(label)}…</option>${value&&!options.some(option=>option.value===value)?`<option value="${esc(value)}" selected>${esc(kept)}</option>`:''}${options.map(option=>`<option value="${esc(option.value)}" ${option.value===value?'selected':''}>${esc(option.label)}</option>`).join('')}</select>`;
}
function tutorCost(rules){return rules.givesTutorPoints?`+${rules.givesTutorPoints} TP`:rules.tutorPoints?`${rules.tutorPoints} TP`:'Free';}
function featureUseMarkup(use,index,view,learning){
 const {element,outOfRules,choice,choice2}=use,name=element?.name||use.name,rules=outOfRules?{}:element.onPokemon,asked=rules.choice,result=outOfRules?null:view.useResults[view.uses.slice(0,index).filter(other=>!other.outOfRules).length];
 const field=!asked?'':asked.of==='text'?`<input type="text" maxlength="60" data-use-choice="${index}" data-focus-key="use-choice-${index}" aria-label="${esc(`${asked.label} of ${name}`)}" placeholder="${esc(asked.label)}" value="${esc(choice)}">`:useSelect('use-choice',index,asked.label,featureUseOptions(use,view,learning),choice,listElement('move',{id:choice})?.name||choice.replace('|',' · '));
 const note=!result||result.active?'':result.forgotten?'Forgotten: no effect any more.':'Replaced by a later use.';
 return `<article class="pokemon-ability-card poke-edge-card"><p><strong>${outOfRules?esc(name):`<button type="button" class="feature-rules-link" data-feature-rules="${esc(element.id)}">${esc(name)}</button>`}</strong> ${esc(outOfRules?'Not in these rules':result.gives?`+${result.gives} TP`:result.cost?`${result.cost} TP`:'Free')}</p>${field}${rules.modification?useSelect('use-detail',index,'modification',modificationOptions(element),choice2,choice2):''}<small>${esc(element?.effect||'')}</small>${note?`<small class="is-review">${note}</small>`:''}<button type="button" class="pokemon-forget" data-use-remove="${index}" aria-label="Remove ${esc(name)}" title="Remove ${esc(name)}">×</button></article>`;
}
function featureUsesMarkup(view,learning){
 const always=view.constant.map(({element})=>`<button type="button" class="feature-rules-link" data-feature-rules="${esc(element.id)}">${esc(element.name)}</button>`).join(' · ');
 return `${always?`<div class="tutor-ledger"><span>Always applied: ${always}</span></div>`:''}${view.uses.map((use,index)=>featureUseMarkup(use,index,view,learning)).join('')}<button type="button" class="pokemon-learn-slot" data-learn="feature" data-focus-key="learn-feature-slot"><span aria-hidden="true">＋</span> USE A FEATURE</button>`;
}
// The Features to use on a Pokémon: those of the Trainer, then the others, that another Trainer may use.
function featureListMarkup(view,learning,search=''){
 const query=search.trim().toLowerCase(),owned=ownedFeatureIds(),usable=[...catalogFor('features'),...catalogFor('grantedFeatures')].filter(item=>item.onPokemon&&!item.onPokemon.always&&(!query||`${item.name} ${item.className||''} ${item.effect}`.toLowerCase().includes(query))).sort((a,b)=>a.name.localeCompare(b.name));
 const row=item=>{
  const times=view.uses.filter(({id})=>id===item.id).length,{times:limit}=item.onPokemon;
  return `<li class="learn-row ${times?'is-known':''}"><div><p><strong><button type="button" class="feature-rules-link" data-feature-rules="${esc(item.id)}">${esc(item.name)}</button></strong> ${esc([tutorCost(item.onPokemon),item.className,limit&&(limit===1?'once':`up to ${limit} times`),item.target].filter(Boolean).join(' · '))}</p><small>${esc(item.effect)}</small></div>${limit&&times>=limit?'<span class="learn-fixed">USED</span>':`<button type="button" class="pokemon-action" data-use-feature="${esc(item.id)}" data-focus-key="use-${esc(item.id)}" aria-label="Use ${esc(item.name)}">＋ USE</button>`}</li>`;
 };
 const section=(title,list)=>list.length?`<h3>${title} <small>${list.length}</small></h3><ul>${list.map(row).join('')}</ul>`:'',used=view.uses.map((use,index)=>featureUseMarkup(use,index,view,learning)).join('');
 return (used?`<h3>Used <small>${view.uses.length}</small></h3><div class="poke-edge-taken">${used}</div>`:'')+(section('Your Features',usable.filter(({id})=>owned.has(id)))+section('Features of other Trainers',usable.filter(({id})=>!owned.has(id)))||'<p class="pokemon-panel-empty">Nothing has this name.</p>');
}
// Records the uses of Features. The Move that one teaches is learned with it, and forgotten when the use is removed or changed.
function setFeatureUses(pokemon,features){
 const taught=list=>list.map(use=>taughtMove({...use,element:listFeature(use.id)})).filter(Boolean),before=taught(pokemon.features),after=taught(features);
 const kept=pokemon.moves.filter(({id})=>!before.includes(id)||after.includes(id)),added=after.filter(id=>!before.includes(id)&&!kept.some(move=>move.id===id));
 updatePokemon(pokemon.id,{features,moves:[...kept,...added.map(id=>({id,name:listElement('move',{id}).name}))]});
}
function clickFeatureUse({dataset},pokemon){
 if(dataset.useFeature){
  const element=listFeature(dataset.useFeature),view=pokemonView(pokemon),options=element.onPokemon.choice?featureUseOptions({element,chosen:chosenWith(element)},view,pokemonLearning(view)):[];
  setFeatureUses(pokemon,[...pokemon.features,{id:element.id,name:element.name,choice:options.length===1?options[0].value:'',choice2:''}]);
 }else if(dataset.useRemove)setFeatureUses(pokemon,pokemon.features.filter((_,index)=>index!==Number(dataset.useRemove)));
 else return false;
 return true;
}
function changeFeatureUse({dataset,value}){
 const field=dataset.useChoice!==undefined?'choice':dataset.useDetail!==undefined?'choice2':'';if(!field)return false;
 const pokemon=selectedPokemon(),index=Number(dataset.useChoice??dataset.useDetail);
 setFeatureUses(pokemon,pokemon.features.map((use,place)=>place===index?{...use,[field]:value.trim()}:use));
 return true;
}
