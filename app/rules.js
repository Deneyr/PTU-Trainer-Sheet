// The window that shows the rules of any element, and the links that open it.
function rulesText(item){return String(item?.effect||item?.summary||item?.description||'').trim();}

function rulesLine(label,text){return text?`<div class="feature-rules-line"><dt>${esc(label)}</dt><dd>${esc(text)}</dd></div>`:'';}
function sourceName(id){return id==='core'?'Core 1.05':catalogFor('sources').find(source=>source.id===id)?.name||'';}
// Some sources have no pages.
function pageReference({source,sourcePage}){return `${sourceName(source)}${sourcePage?` · p. ${sourcePage}`:''}`;}
// The page of the element, and those of the patches that changed it since. A placeholder is named by a book that doesn't print its rules, and `rulesSource` says when they come from elsewhere.
function sourceLine(item){return `${item.placeholder?rulesParagraphs('This rules version names it without giving its rules.'):item.rulesSource==='community'?rulesParagraphs('The book only names it. Its rules come from a community database.'):''}<p class="feature-rules-source">${esc([pageReference(item),...(item.changedBy||[]).map(change=>`Changed by ${pageReference(change)}${change.note?`: ${change.note}`:''}`)].join('\n'))}</p>`;}
// A long text of the book, one block for each of its paragraphs.
function rulesParagraphs(text){return text?text.split('\n').map(line=>`<p class="feature-rules-text">${esc(line)}</p>`).join(''):'';}
// One rule to unfold, with its list of entries. The label says what it is.
function rulesEntry(name,label,{effect,items=[]}){return `<details class="rules-entry"><summary>${esc(name)}${label?` <small>${esc(label)}</small>`:''}</summary>${ruleTextMarkup({effect,items})}</details>`;}
function ruleTextMarkup({effect,items=[]}){return `${rulesParagraphs(effect)}${items.length?`<dl>${items.map(item=>rulesLine(item.name,item.text)).join('')}</dl>`:''}`;}
// Reference rules about a Feature Tag or a frequency: kind is tag, frequency or moveFrequency.
function explanationsMarkup(kind,value,label){return catalogFor('rules').filter(rule=>rule.explains?.[kind]&&new RegExp(rule.explains[kind]).test(value||'')).map(rule=>rulesEntry(rule.name,label,rule)).join('');}
// Rank, dice and bonus of the Trainer in a Skill, in words.
function trainerSkillText(name){
 const dice=rank(name),bonus=skillCheckBonuses().bonuses[name]||0,counted=effectRanks()[name];
 return [`${RANKS[dice-1]}: ${dice}d6${bonus?`+${bonus}`:''}.`,bonus?`+${bonus} from acquired Edges and equipped gear.`:'',counted>dice?virtuosoText(counted,dice):''].filter(Boolean).join(' ');
}
function skillRulesMarkup(skill){
 const edges=(skill.edges||[]).map(id=>catalogFor('edges').find(edge=>edge.id===id).name).join(', ');
 return `<p class="feature-rules-tags">${esc(skill.category)} Skill</p>${rulesParagraphs(skill.effect)}<dl>${rulesLine('YOUR TRAINER',trainerSkillText(skill.name))}${rulesLine('EDGES',edges)}</dl>${sourceLine(skill)}`;
}
// Rules version of the Trainer and of the next ones. There is nothing to choose with a single version.
function rulesVersionMarkup(){
 const versions=window.PTUVersionEngine.versionsOf(rulesCatalog),known=window.PTUVersionEngine.findVersion(rulesCatalog,state.rulesVersion);
 if(versions.length<2)return `<dl>${rulesLine('RULES VERSION',rulesVersionName(state.rulesVersion))}</dl>`;
 const {isCustom}=window.PTUVersionEngine,custom=versions.filter(isCustom),trunk=versions.filter(version=>!isCustom(version)),options=(list,selected)=>list.map(version=>`<option value="${esc(version.id)}" ${version.id===selected?'selected':''}>${esc(version.name)}</option>`).join('');
 const select=(label,attribute,selected,first='')=>`<label><span>${label}</span><select ${attribute}>${first}${options(trunk,selected)}${custom.length?`<optgroup label="Custom versions">${options(custom,selected)}</optgroup>`:''}</select></label>`;
 const unknown=known?'':`<option value="" selected>${esc(state.rulesVersion)}: unknown version</option>`;
 return `<div class="rules-version">${select('RULES OF THIS TRAINER','data-rules-version',state.rulesVersion,unknown)}${select('RULES OF NEW TRAINERS','data-default-rules',preferredRules(),'<option value="">Newest version</option>')}</div>${known?.author?`<dl>${rulesLine('CREATED BY',known.author)}</dl>`:''}${known?rulesParagraphs(known.notes):rulesParagraphs('This site doesn\'t have the rules version of this Trainer, so the newest one it knows is used.')}`;
}
// Elements this Trainer loses or gains with a version aren't deleted: switching back restores them.
function setRulesVersion(id){if(!id)return;state.rulesVersion=id;useRules();render();save();}
// Every reference rule, in the groups of the catalogue.
function referenceMarkup(){
 const rules=catalogFor('rules'),groups=[...new Set(rules.map(rule=>rule.group))];
 const section=(title,list)=>`<h4>${esc(title)}</h4>${list.map(entry=>rulesEntry(entry.name,`p. ${entry.sourcePage}`,entry)).join('')}`;
 return `<section class="feature-rules"><h3>Reference rules</h3>${rulesVersionMarkup()}${groups.map(group=>section(group,rules.filter(rule=>rule.group===group))+(group==='Skill Checks'?section('Skills',catalogFor('skills')):'')).join('')}</section>`;
}
// Rules of an Ability, with those of its keywords (Core p. 310).
function abilityRulesMarkup(ability){
 const keywords=(ability.keywords||[]).map(name=>catalogFor('abilityKeywords').find(keyword=>keyword.name===name)).filter(Boolean);
 return `<dl>${rulesLine('FREQUENCY',ability.activation)}${rulesLine('RANGE',ability.range)}${rulesLine('TRIGGER',ability.trigger)}${rulesLine('TARGET',ability.target)}${rulesLine('EFFECT',ability.effect)}${rulesLine('SOURCE NOTE',ability.dataNote)}${keywords.map(({name,effect,dataNote,items=[]})=>rulesLine(`KEYWORD · ${name.toUpperCase()}`,[effect,dataNote,...items.map(item=>`${item.name}: ${item.text}`)].filter(Boolean).join('\n'))).join('')}</dl>${sourceLine(ability)}`;
}
// Figures of a Move in one line, as on its card.
function moveLine(move){return [move.type,move.frequency,move.ac&&`AC ${move.ac}`,typeof move.damageBase==='number'&&`DB ${move.damageBase}`,move.damageClass,move.range].filter(Boolean).join(' · ');}
function moveRulesMarkup(move){
 const named=(type,names=[])=>names.map(name=>catalogFor(type).find(keyword=>keyword.name===name)).filter(Boolean);
 const chart=window.PTU_CATALOG.damageChart?.[move.damageBase],keywords=[...named('rangeKeywords',move.rangeKeywords),...named('moveKeywords',move.keywords)];
 const lines=[['TYPE',move.type],['FREQUENCY',move.frequency],['AC',move.ac],['DAMAGE BASE',move.damageBase&&(chart?`${move.damageBase}: ${chart.dice}, or ${chart.set[1]}`:move.damageBase)],['CLASS',move.damageClass],['RANGE',move.range],['TRIGGER',move.trigger],['SET-UP EFFECT',move.setUpEffect],['RESOLUTION EFFECT',move.resolutionEffect],['EFFECT',move.effect],['SPECIAL',move.special],['NOTE',move.note],['CONTEST',[move.contestType,move.contestEffect].filter(Boolean).join(' · ')],['WEAPON MOVE',move.weaponRank],['LIMITATION',move.limitation],['WEAPON SUGGESTIONS',move.weaponSuggestions],['SOURCE NOTE',move.dataNote]];
 return `<dl>${lines.map(([label,text])=>rulesLine(label,text)).join('')}</dl>${explanationsMarkup('moveFrequency',move.frequency,'frequency')}${keywords.map(keyword=>rulesEntry(keyword.name,'keyword',keyword)).join('')}${sourceLine(move)}`;
}
// When nested, it leaves out the rules of the section, which a list of items would repeat.
function itemRulesMarkup(item,variant=null,nested=false){
 const engine=window.PTUItemEngine,move=item.move&&listElement('move',{id:item.move}),section=catalogFor('itemSections').find(entry=>entry.id===item.section),names=engine.variantsOf(item).map(entry=>entry.name+(entry.cost?` ${engine.costText(item,entry)}`:'')),also=item.also,alsoIn=also&&catalogFor('itemSections').find(entry=>entry.id===also.section);
 const weaponMoves=Object.entries(item.weaponMoves||{}).map(([rank,id])=>[`${rank.toUpperCase()} MOVE`,listElement('move',{id})?.name]);
 const lines=[['COST',engine.costText(item,variant)],['MODIFIER',item.modifier],['SLOT',item.twoHanded?'Main Hand and Off-Hand':item.slots?.join(' or ')],['WEAPON',item.weaponType&&`${item.weaponType}${item.arcane?' Arcane':''}`],...weaponMoves,['REAGENTS',item.reagents],[typeof item.variants==='string'?item.variants.toUpperCase():'VARIETY',variant?.name||names.join(', ')],['EFFECT',item.effect],['NOTE',item.note],['SOURCE NOTE',item.dataNote],...(also?[[`ALSO IN ${alsoIn.name.toUpperCase()}`,[also.effect,also.cost&&engine.costText(also),also.note,`p. ${also.sourcePage}`].filter(Boolean).join(' · ')]]:[])];
 const entry=(title,effect,items)=>rulesEntry(title,'section rules',{effect,items});
 return `<dl>${lines.map(([label,text])=>rulesLine(label,text)).join('')}</dl>${move?`<h4>${esc(move.name)}</h4>${moveRulesMarkup(move)}`:''}${nested?'':(section.effect?entry(section.name,section.effect):'')+(section.details||[]).map(detail=>entry(detail.title,detail.text,detail.items)).join('')}${sourceLine(item)}`;
}
// Section, group and price of an item in one line, as on its inventory card.
function itemLine(item,variant=null){const section=catalogFor('itemSections').find(entry=>entry.id===item.section);return [item.group||section.name,item.modifier&&`Capture ${item.modifier}`,item.weaponType,window.PTUItemEngine.costText(item,variant)].filter(Boolean).join(' · ');}
// Items an element lets its owner make, with their crafting cost and what each one needs.
function craftListMarkup(item){
 const crafts=window.PTU_CATALOG.relations?.crafts?.[item.id]||[];if(!crafts.length)return '';
 return `<h4>Items</h4>${crafts.map(({item:id,cost,rank,choice,skill,skillRank})=>{const made=listElement('item',{id}),detail=[rank&&`Rank ${rank}`,choice,skill&&`${skillRank} ${skill}`,cost&&`made for ${window.PTUItemEngine.costText({cost})}`].filter(Boolean).join(' · ');return `<details class="rules-entry"><summary>${esc(made.name)}${detail?` <small>${esc(detail)}</small>`:''}</summary>${itemRulesMarkup(made,null,true)}</details>`;}).join('')}`;
}
function capabilityRulesMarkup(capability){
 const group=window.PTU_CATALOG.capabilityGroups.find(entry=>entry.name===capability.group);
 return `<dl>${rulesLine('EFFECT',capability.effect)}${rulesLine(`${group.name.toUpperCase()} CAPABILITIES`,group.effect)}${rulesLine('SOURCE NOTE',capability.dataNote)}</dl>${detailsMarkup(capability)}${sourceLine(capability)}`;
}
// Rules of a Poké Edge. They all share the rules printed before their list (Core p. 204).
function pokeEdgeRulesMarkup(edge){
 const points=`${edge.tutorPoints} Tutor Point${edge.tutorPoints>1?'s':''}${edge.tags?' each Rank':''}`,shared=window.PTU_CATALOG.pokeEdgeRules;
 return `<dl>${rulesLine('TAGS',edge.tags?.map(tag=>`[${tag}]`).join(' '))}${rulesLine('PREREQUISITES',edge.prerequisites)}${rulesLine('COST',points)}${rulesLine('EFFECT',edge.effect)}${rulesLine('NOTE',edge.note)}${rulesLine('SOURCE NOTE',edge.dataNote)}${rulesLine('ALL POKÉ EDGES',shared.effect)}</dl>${sourceLine(edge)}`;
}
// A link that opens the rules of an element, with a detail printed after its name.
function elementLink(kind,id,detail=''){const element=listElement(kind,{id});return `<button type="button" class="feature-rules-link" data-${kind.replace(/[A-Z]/g,letter=>`-${letter.toLowerCase()}`)}-rules="${esc(id)}">${esc(element.name)}</button>${detail!==''?` ${esc(detail)}`:''}`;}

// What each kind of linked element is called, and how its rules and its line are written.
const ELEMENT_KINDS={ability:{title:'Abilities',rules:abilityRulesMarkup,sources:ability=>trainerAbilities().get(ability)},move:{title:'Moves',rules:moveRulesMarkup,line:moveLine,sources:move=>trainerMoves().get(move)},capability:{title:'Capabilities',rules:capabilityRulesMarkup,sources:capability=>trainerSpecialCapabilities().get(capability)?.sources},pokeEdge:{title:'Poké Edges',rules:pokeEdgeRulesMarkup},skill:{title:'Skills',rules:skillRulesMarkup},item:{title:'Items',rules:item=>itemRulesMarkup(item)},species:{title:'Species',rules:speciesRulesMarkup},moveKeyword:{title:'Move keywords',rules:keyword=>`${ruleTextMarkup(keyword)}${sourceLine(keyword)}`},rule:{title:'Rules',rules:rule=>`${ruleTextMarkup(rule)}${sourceLine(rule)}`}};
// Abilities, Moves, Capabilities or Poké Edges an element gives or lets choose. Those tied to another choice of the Class are left out once it is made.
function elementListMarkup(kind,item){
 const all=elementsOf(kind,item).filter(link=>link.element),tied=all.some(link=>link.choice&&link.chosen),shown=all.filter(link=>!tied||!link.choice||link.chosen);
 if(!shown.length)return '';
 const chosen=all.filter(link=>link.option&&link.chosen).map(link=>link.option.name),cls=catalogFor('classes').find(candidate=>candidate.id===item.classId),ofClass=state.classes.filter(entry=>cls&&classOf(entry)?.id===cls.id).flatMap(entry=>classChoiceOptions(cls,entry)).map(option=>option.name);
 const {title,rules,line}=ELEMENT_KINDS[kind],detail=({option,choice,rank,pokemon,temporary,ifQualified,terrains,element})=>[terrains?.join(', '),option?.ability&&option.name,(option?.rank||rank)&&`Rank ${option?.rank||rank}`,option?.classChoice,...(option?.tags||[]).map(tag=>`[${tag}]`),choice,pokemon&&'for a Pokémon',temporary&&'temporary',ifQualified&&'if qualified',line?.(element)].filter(Boolean).join(' · ');
 const status=({option})=>chosen.includes(option?.name)?'is-chosen':option?.classChoice&&ofClass.length&&!ofClass.includes(option.classChoice)?'is-unavailable':'';
 return `<h4>${title}</h4>${shown.map(link=>`<details class="rules-entry" ${shown.length<3?'open':''}><summary class="${status(link)}">${esc(link.element.name)}${detail(link)?` <small>${esc(detail(link))}</small>`:''}</summary>${rules(link.element)}</details>`).join('')}`;
}
function rulesButton(item){return `<button type="button" class="feature-rules-button" data-feature-rules="${esc(item.id)}" aria-label="Read the rules of ${esc(item.name)}">FULL RULES</button>`;}
function detailsMarkup(item){
 return (item.details||[]).map(({title,text='',items=[]})=>`<h4>${esc(title)}</h4>${text?`<p class="feature-rules-text">${esc(text)}</p>`:''}${items.length?`<dl>${items.map(entry=>rulesLine(entry.name,entry.text)).join('')}</dl>`:''}`).join('');
}
// Full rules of a Feature, with its Move list and the Features it gives.
function featureRulesMarkup(item,nested=false){
 const cls=catalogFor('classes').find(x=>x.id===item.classId),chosenIn=(owner,entries)=>entries.flatMap(entry=>classChoiceOptions(owner,entry)).map(option=>option.name),chosen=chosenIn(cls,state.classes.filter(entry=>cls&&classOf(entry)?.id===cls.id));
 const line=rulesLine;
 const isRoot=cls&&sameName(cls.name,item.name);
 const asking=isRoot?cls:item,current=isRoot?chosen:chosenIn(item,state.features.filter(entry=>featureOf(entry)?.id===item.id));
 const options=asking.choice?.options&&!asking.choice.of?`<h4>${esc(asking.choice.label)}</h4><ul class="feature-rules-list">${asking.choice.options.map(option=>`<li class="${current.includes(option.name)?'is-chosen':option.classChoice&&chosen.length&&!chosen.includes(option.classChoice)?'is-unavailable':''}">${esc([option.name,option.rank&&`Rank ${option.rank}`,option.classChoice,option.ability,option.matches,option.skills?.join(' / '),...(option.tags||[]).map(tag=>`[${tag}]`)].filter(Boolean).join(' · '))}</li>`).join('')}</ul>`:'';
 // Picks with their own prerequisites are a printed table; the others are already listed in the effect.
 const nameOf=condition=>condition.is||listFeature(condition.feature)?.name||catalogFor('edges').find(edge=>edge.id===condition.edge)?.name||'';
 const picked=(item.picks||[]).map(pick=>({pick,options:pickOptions(pick)})),tables=picked.filter(({pick})=>pick.features?.some(option=>option.requires)).map(({pick,options})=>`<h4>${esc(pick.label)}s</h4><ul class="feature-rules-list">${options.map(({id,requires=[]})=>`<li>${esc(listFeature(id).name)} <small>${esc([listFeature(id).className,requires.map(nameOf).join(', ')].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>`).join('');
 const grants=[...(window.PTU_CATALOG.relations.grants?.[item.id]||[]).flatMap(grant=>grant.byChoice?(chosen.length?chosen.map(choice=>grant.byChoice[choice]):Object.values(grant.byChoice)):[grant.feature]),...picked.flatMap(({options})=>options.map(option=>option.id)).filter(id=>catalogFor('grantedFeatures').some(feature=>feature.id===id&&feature.classId===item.classId))].map(listFeature).filter(Boolean);
 return `<section class="feature-rules ${nested?'is-nested':''}"><h3>${esc(item.name)}</h3>${item.tags?.length?`<p class="feature-rules-tags">${item.tags.map(tag=>`[${esc(tag)}]`).join(' ')}</p>`:''}<dl>${line('PREREQUISITES',item.prerequisites)}${line('FREQUENCY',item.activation)}${line('COST',item.cost)}${line('INGREDIENTS',item.ingredients)}${line('CONDITION',item.condition)}${line('TRIGGER',item.trigger)}${line('TARGET',item.target)}${line(item.effect?'EFFECT':'SUMMARY',rulesText(item))}${line('SPECIAL',item.specialRules)}${line('NOTE',item.note)}${line('SOURCE NOTE',item.dataNote)}</dl>${options}${elementListMarkup('ability',item)}${elementListMarkup('move',item)}${elementListMarkup('capability',item)}${elementListMarkup('pokeEdge',item)}${craftListMarkup(item)}${tables}${detailsMarkup(item)}${nested?'':(item.tags||[]).map(tag=>explanationsMarkup('tag',tag,'tag')).join('')+explanationsMarkup('frequency',item.activation,'frequency')}${sourceLine(item)}${nested?'':grants.map(feature=>featureRulesMarkup(feature,true)).join('')}</section>`;
}
// Rules opened from other rules leave a way back to them until the dialog is closed.
const rulesTrail=[];
function openRules(markup){
 const dialog=$('featureRulesDialog'),content=$('featureRulesContent');
 if(dialog.open)rulesTrail.push({nodes:[...content.childNodes],top:dialog.scrollTop});
 content.replaceChildren();content.innerHTML=markup;$('featureRulesBack').hidden=!rulesTrail.length;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
function previousRules(){
 const previous=rulesTrail.pop();if(!previous)return;
 $('featureRulesContent').replaceChildren(...previous.nodes);$('featureRulesBack').hidden=!rulesTrail.length;$('featureRulesDialog').scrollTop=previous.top;
}
function openFeatureRules(id){const item=listFeature(id)||catalogFor('edges').find(edge=>edge.id===id);if(item)openRules(featureRulesMarkup(item));}
// The name is the one written in the inventory: it may tell which variety it is.
function openItemRules(name){
 const found=window.PTUItemEngine.findItem(catalogFor('items'),name);if(!found)return;
 openRules(`<section class="feature-rules"><h3>${esc(found.item.name)}</h3>${itemRulesMarkup(found.item,found.variant)}</section>`);
}
function openElementRules(kind,id){
 const element=listElement(kind,{id});if(!element)return;
 const sources=ELEMENT_KINDS[kind].sources?.(element)||[];
 openRules(`<section class="feature-rules"><h3>${esc(element.name)}</h3>${sources.length?`<p class="feature-rules-tags">Given by ${esc(sources.join(', '))}</p>`:''}${ELEMENT_KINDS[kind].rules(element)}</section>`);
}

$('featureRulesBack').addEventListener('click',previousRules);
$('featureRulesDialog').addEventListener('close',()=>{rulesTrail.length=0;});

$('featureRulesDialog').addEventListener('change',e=>{
 if(e.target.matches('[data-rules-version]')){setRulesVersion(e.target.value);$('featureRulesContent').innerHTML=referenceMarkup();}
 if(e.target.matches('[data-default-rules]'))try{localStorage.setItem(DEFAULT_RULES_KEY,e.target.value);}catch{alert('This choice could not be saved in the browser.');}
});
$('rulesBtn').addEventListener('click',()=>openRules(referenceMarkup()));

onAction('click',{featureRules:openFeatureRules,itemRules:openItemRules});
// Items open by name, above, and the other elements by id.
for(const kind of Object.keys(ELEMENT_KINDS).filter(kind=>kind!=='item'))onAction('click',{[`${kind}Rules`]:id=>openElementRules(kind,id)});
