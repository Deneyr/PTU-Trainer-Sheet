// The rules of a Feature, a Class or an Edge, with what it gives, lets choose and lets craft.

// nested: a Feature shown with the one that gives it. It leaves out what its tags mean, and its own Features.
function featureRulesMarkup(item,nested=false){
 const picks=(item.picks||[]).map(pick=>({pick,options:pickOptions(pick)}));
 const tags=(item.tags||[]).map(tag=>`[${esc(tag)}]`).join(' ');
 const linked=['ability','move','capability','pokeEdge'].map(kind=>elementListMarkup(kind,item)).join('');
 const meanings=(item.tags||[]).map(tag=>explanationsMarkup('tag',tag,'tag')).join('')+explanationsMarkup('frequency',item.activation,'frequency');
 return `<section class="${classNames('feature-rules',nested&&'is-nested')}">
  <h3>${esc(item.name)}</h3>${tags&&`<p class="feature-rules-tags">${tags}</p>`}
  <dl>${rulesLines([
   ['PREREQUISITES',item.prerequisites],['FREQUENCY',item.activation],['COST',item.cost],['INGREDIENTS',item.ingredients],
   ['CONDITION',item.condition],['TRIGGER',item.trigger],['TARGET',item.target],[item.effect?'EFFECT':'SUMMARY',rulesText(item)],
   ['SPECIAL',item.specialRules],['NOTE',item.note],['SOURCE NOTE',item.dataNote]
  ])}</dl>
  ${choiceListMarkup(item)}${linked}${craftListMarkup(item)}${picks.map(pickTableMarkup).join('')}${detailsMarkup(item)}
  ${nested?'':meanings}${sourceLine(item)}
  ${nested?'':givenFeatures(item,picks).map(feature=>featureRulesMarkup(feature,true)).join('')}
 </section>`;
}
function classOfFeature(item){return catalogFor('classes').find(({id})=>id===item.classId);}
// Whether an option is chosen, or closed by another choice of the Class. current: the options chosen. ofClass: those of the Class.
function optionLook(option,current,ofClass){
 if(current.includes(option?.name))return 'is-chosen';
 return option?.classChoice&&ofClass.length&&!ofClass.includes(option.classChoice)?'is-unavailable':'';
}
// The options of a Class are shown with its own Feature. Abilities and Moves have a list with their rules: see elementListMarkup().
function choiceListMarkup(item){
 const cls=classOfFeature(item),isRoot=cls&&sameName(cls.name,item.name),{choice}=isRoot?cls:item;
 if(!choice?.options||choice.of)return '';
 const ofClass=chosenInClass(cls),current=isRoot?ofClass:chosenInFeature(item);
 const line=option=>`<li class="${optionLook(option,current,ofClass)}">${esc(dotted(option.name,...choiceFacts(option)))}</li>`;
 return `<h4>${esc(choice.label)}</h4><ul class="feature-rules-list">${choice.options.map(line).join('')}</ul>`;
}
// Picks with their own prerequisites are a printed table; the others are already listed in the effect.
function pickTableMarkup({pick,options}){
 if(!pick.features?.some(option=>option.requires))return '';
 const edgeName=id=>catalogFor('edges').find(edge=>edge.id===id)?.name||'';
 const nameOf=condition=>condition.is||listFeature(condition.feature)?.name||edgeName(condition.edge);
 const line=({id,requires=[]})=>{
  const {name,className}=listFeature(id);
  return `<li>${esc(name)} <small>${esc(dotted(className,requires.map(nameOf).join(', ')))}</small></li>`;
 };
 return `<h4>${esc(pick.label)}s</h4><ul class="feature-rules-list">${options.map(line).join('')}</ul>`;
}
// Features that this one gives, and those that can only be picked through it. Some depend on a choice of the Class.
function givenFeatures(item,picks){
 const chosen=chosenInClass(classOfFeature(item)),grantedOnly=new Set(catalogFor('grantedFeatures').map(({id})=>id));
 const byChoice=options=>chosen.length?chosen.map(choice=>options[choice]):Object.values(options);
 const grants=(window.PTU_CATALOG.relations.grants?.[item.id]||[]).flatMap(grant=>grant.byChoice?byChoice(grant.byChoice):[grant.feature]);
 const picked=picks.flatMap(({options})=>options).map(({id})=>id).filter(id=>grantedOnly.has(id)&&listFeature(id).classId===item.classId);
 return [...grants,...picked].map(listFeature).filter(Boolean);
}
// Abilities, Moves, Capabilities or Poké Edges an element gives or lets choose. Those tied to another choice of the Class are left out
// once it is made.
function elementListMarkup(kind,item){
 const all=elementsOf(kind,item).filter(link=>link.element),isTied=all.some(link=>link.choice&&link.chosen);
 const shown=all.filter(link=>!isTied||!link.choice||link.chosen);
 if(!shown.length)return '';
 const current=all.filter(link=>link.option&&link.chosen).map(link=>link.option.name),ofClass=chosenInClass(classOfFeature(item));
 const {title,rules,line}=ELEMENT_KINDS[kind],entry=link=>{
  const detail=dotted(elementLinkFacts(link),line?.(link.element)),look=optionLook(link.option,current,ofClass);
  return foldedRules(link.element.name,detail,rules(link.element),{open:shown.length<3,look});
 };
 return `<h4>${title}</h4>${shown.map(entry).join('')}`;
}
// What depends on the way an element is given: the option it comes with, its Rank, and for whom or how long.
function elementLinkFacts({option,choice,rank,pokemon,temporary,ifQualified,terrains}){
 const atRank=option?.rank||rank;
 return dotted(
  terrains?.join(', '),option?.ability&&option.name,atRank&&`Rank ${atRank}`,option?.classChoice,
  ...(option?.tags||[]).map(tag=>`[${tag}]`),choice,
  pokemon&&'for a Pokémon',temporary&&'temporary',ifQualified&&'if qualified'
 );
}
// Items an element lets its owner make, with their crafting cost and what each one needs.
function craftListMarkup(item){
 const crafts=window.PTU_CATALOG.relations?.crafts?.[item.id]||[];
 if(!crafts.length)return '';
 const entry=({item:id,cost,rank,choice,skill,skillRank})=>{
  const made=listElement('item',{id}),price=cost&&`made for ${window.PTUItemEngine.costText({cost})}`;
  const detail=dotted(rank&&`Rank ${rank}`,choice,skill&&`${skillRank} ${skill}`,price);
  return foldedRules(made.name,detail,itemRulesMarkup(made,null,true));
 };
 return `<h4>Items</h4>${crafts.map(entry).join('')}`;
}
