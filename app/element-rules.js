// How the rules of each kind of element are written, for the window of rules.js.

// ---------- The parts they share

function rulesText(item){return String(item?.effect||item?.summary||item?.description||'').trim();}
function rulesHtmlLine(label,html){return html?`<div class="feature-rules-line"><dt>${esc(label)}</dt><dd>${html}</dd></div>`:'';}
function rulesLine(label,text){return rulesHtmlLine(label,text&&esc(text));}
// lines: [[label, text]]. Those without a text are left out.
function rulesLines(lines){return lines.map(([label,text])=>rulesLine(label,text)).join('');}
// A long text of the book, one block for each of its paragraphs.
function rulesParagraphs(text){return text?text.split('\n').map(line=>`<p class="feature-rules-text">${esc(line)}</p>`).join(''):'';}
function ruleTextMarkup({effect,items=[]}){
 const list=rulesLines(items.map(({name,text})=>[name,text]));
 return rulesParagraphs(effect)+(list&&`<dl>${list}</dl>`);
}
// Rules to unfold under their title. detail: a small text beside it.
function foldedRules(title,detail,html,{open=false,look=''}={}){
 return `<details class="rules-entry" ${open?'open':''}>
  <summary class="${look}">${esc(title)}${detail?` <small>${esc(detail)}</small>`:''}</summary>${html}
 </details>`;
}
function rulesEntry(name,label,rule){return foldedRules(name,label,ruleTextMarkup(rule));}
// Reference rules about a Feature Tag or a frequency: kind is tag, frequency or moveFrequency.
function explanationsMarkup(kind,value,label){
 const rules=catalogFor('rules').filter(({explains})=>explains?.[kind]&&new RegExp(explains[kind]).test(value||''));
 return rules.map(rule=>rulesEntry(rule.name,label,rule)).join('');
}
function detailsMarkup({details=[]}){
 return details.map(({title,text='',items=[]})=>{
  const list=items.length?`<dl>${rulesLines(items.map(entry=>[entry.name,entry.text]))}</dl>`:'';
  return `<h4>${esc(title)}</h4>${text?`<p class="feature-rules-text">${esc(text)}</p>`:''}${list}`;
 }).join('');
}

// ---------- Where they come from

function sourceName(id){return id==='core'?'Core 1.05':catalogFor('sources').find(source=>source.id===id)?.name||'';}
// Some sources have no pages.
function pageReference({source,sourcePage}){return dotted(sourceName(source),sourcePage&&`p. ${sourcePage}`);}
/* The page of the element, and those of the patches that changed it since. A placeholder is named by a book that doesn't print its
 * rules, and `rulesSource` says when they come from elsewhere. */
function sourceLine(item){
 const changes=(item.changedBy||[]).map(change=>`Changed by ${pageReference(change)}${change.note?`: ${change.note}`:''}`);
 const fromCommunity=item.rulesSource==='community'?'The book only names it. Its rules come from a community database.':'';
 const warning=item.placeholder?'This rules version names it without giving its rules.':fromCommunity;
 return `${rulesParagraphs(warning)}<p class="feature-rules-source">${esc([pageReference(item),...changes].join('\n'))}</p>`;
}

// ---------- Each kind

function skillRulesMarkup(skill){
 const edges=(skill.edges||[]).map(id=>catalogFor('edges').find(edge=>edge.id===id).name).join(', ');
 return `<p class="feature-rules-tags">${esc(skill.category)} Skill</p>${rulesParagraphs(skill.effect)}
  <dl>${rulesLines([['YOUR TRAINER',trainerSkillText(skill.name)],['EDGES',edges]])}</dl>${sourceLine(skill)}`;
}
// Rank, dice and bonus of the Trainer in a Skill, in words.
function trainerSkillText(name){
 const own=rank(name),dice=wornRank(name,own),bonus=skillCheckBonuses().bonuses[name]||0,counted=effectRanks()[name];
 return [
  `${RANKS[dice-1]}: ${dice}d6${bonus?`+${bonus}`:''}.`,
  dice>own&&`${window.PTUEquipmentEngine.ranksText('',dice-own).trim()} from equipped gear.`,
  bonus&&`+${bonus} from acquired Edges and equipped gear.`,
  counted>dice&&virtuosoText(counted,dice)
 ].filter(Boolean).join(' ');
}
// Rules of an Ability, with those of its keywords (Core p. 310).
function abilityRulesMarkup(ability){
 const keywords=(ability.keywords||[]).map(name=>catalogFor('abilityKeywords').find(keyword=>keyword.name===name)).filter(Boolean);
 const keywordText=({effect,dataNote,items=[]})=>[effect,dataNote,...items.map(({name,text})=>`${name}: ${text}`)].filter(Boolean).join('\n');
 return `<dl>${rulesLines([
  ['FREQUENCY',ability.activation],['RANGE',ability.range],['TRIGGER',ability.trigger],['TARGET',ability.target],
  ['EFFECT',ability.effect],['SOURCE NOTE',ability.dataNote],
  ...keywords.map(keyword=>[`KEYWORD · ${keyword.name.toUpperCase()}`,keywordText(keyword)])
 ])}</dl>${sourceLine(ability)}`;
}
// Figures of a Move in one line, for the lists of the rules.
function moveLine({type,frequency,ac,damageBase,damageClass,range}){
 return dotted(type,frequency,ac&&`AC ${ac}`,typeof damageBase==='number'&&`DB ${damageBase}`,damageClass,range);
}
function moveRulesMarkup(move){
 const named=(list,names=[])=>names.map(name=>catalogFor(list).find(keyword=>keyword.name===name)).filter(Boolean);
 const keywords=[...named('rangeKeywords',move.rangeKeywords),...named('moveKeywords',move.keywords)];
 const chart=window.PTU_CATALOG.damageChart?.[move.damageBase],damage=chart?`${move.damageBase}: ${chart.dice}, or ${chart.set[1]}`:move.damageBase;
 return `<dl>${rulesLines([
  ['TYPE',move.type],['FREQUENCY',move.frequency],['AC',move.ac],['DAMAGE BASE',damage],['CLASS',move.damageClass],['RANGE',move.range],
  ['TRIGGER',move.trigger],['SET-UP EFFECT',move.setUpEffect],['RESOLUTION EFFECT',move.resolutionEffect],['EFFECT',move.effect],
  ['SPECIAL',move.special],['NOTE',move.note],['CONTEST',dotted(move.contestType,move.contestEffect)],
  ['WEAPON MOVE',move.weaponRank],['LIMITATION',move.limitation],['WEAPON SUGGESTIONS',move.weaponSuggestions],
  ['SOURCE NOTE',move.dataNote]
 ])}</dl>${explanationsMarkup('moveFrequency',move.frequency,'frequency')}
 ${keywords.map(keyword=>rulesEntry(keyword.name,'keyword',keyword)).join('')}${sourceLine(move)}`;
}
function itemSection(id){return catalogFor('itemSections').find(section=>section.id===id);}
// Section, group and price of an item in one line, as on its inventory card.
function itemLine(item,variant=null){
 const group=item.group||itemSection(item.section).name,price=window.PTUItemEngine.costText(item,variant);
 return dotted(group,item.modifier&&`Capture ${item.modifier}`,item.weaponType,price);
}
// When nested, it leaves out the rules of the section, which a list of items would repeat.
function itemRulesMarkup(item,variant=null,nested=false){
 const {variantsOf,costText}=window.PTUItemEngine,move=item.move&&listElement('move',{id:item.move});
 const varieties=variantsOf(item).map(entry=>entry.name+(entry.cost?` ${costText(item,entry)}`:'')).join(', ');
 const weaponMoves=Object.entries(item.weaponMoves||{}).map(([rank,id])=>[`${rank.toUpperCase()} MOVE`,listElement('move',{id})?.name]);
 return `<dl>${rulesLines([
  ['COST',costText(item,variant)],['MODIFIER',item.modifier],
  ['SLOT',item.twoHanded?'Main Hand and Off-Hand':item.slots?.join(' or ')],
  ['WEAPON',item.weaponType&&`${item.weaponType}${item.arcane?' Arcane':''}`],...weaponMoves,['REAGENTS',item.reagents],
  [typeof item.variants==='string'?item.variants.toUpperCase():'VARIETY',variant?.name||varieties],
  ['EFFECT',item.effect],['NOTE',item.note],['SOURCE NOTE',item.dataNote],...otherItemSection(item)
 ])}</dl>${move?`<h4>${esc(move.name)}</h4>${moveRulesMarkup(move)}`:''}${nested?'':itemSectionRules(item)}${sourceLine(item)}`;
}
// What another section of the books says about the same item.
function otherItemSection({also}){
 if(!also)return [];
 const price=also.cost&&window.PTUItemEngine.costText(also);
 return [[`ALSO IN ${itemSection(also.section).name.toUpperCase()}`,dotted(also.effect,price,also.note,`p. ${also.sourcePage}`)]];
}
function itemSectionRules(item){
 const {name,effect,details=[]}=itemSection(item.section),rules=[...(effect?[{title:name,text:effect}]:[]),...details];
 return rules.map(({title,text,items})=>rulesEntry(title,'section rules',{effect:text,items})).join('');
}
// trainer: how the figure of a Trainer is worked out, where the book gives it apart (Power, the jumps, Overland, Swim).
function capabilityRulesMarkup(capability){
 const group=window.PTU_CATALOG.capabilityGroups.find(({name})=>name===capability.group),{trainer}=capability;
 const trainerLabel=trainer&&`FOR A TRAINER · ${pageReference({source:capability.source,sourcePage:trainer.sourcePage}).toUpperCase()}`;
 return `<dl>${rulesLines([
  ['EFFECT',capability.effect],[trainerLabel,trainer?.text],[`${group.name.toUpperCase()} CAPABILITIES`,group.effect],
  ['SOURCE NOTE',capability.dataNote]
 ])}</dl>${detailsMarkup(capability)}${sourceLine(capability)}`;
}
// Rules of a Poké Edge. They all share the rules printed before their list (Core p. 204).
function pokeEdgeRulesMarkup(edge){
 const cost=`${edge.tutorPoints} Tutor Point${edge.tutorPoints>1?'s':''}${edge.tags?' each Rank':''}`;
 return `<dl>${rulesLines([
  ['TAGS',edge.tags?.map(tag=>`[${tag}]`).join(' ')],['PREREQUISITES',edge.prerequisites],['COST',cost],['EFFECT',edge.effect],
  ['NOTE',edge.note],['SOURCE NOTE',edge.dataNote],['ALL POKÉ EDGES',window.PTU_CATALOG.pokeEdgeRules.effect]
 ])}</dl>${sourceLine(edge)}`;
}
// A rule that is only a text with its list of entries: reference rules and keywords of the Moves.
function textRulesMarkup(rule){return ruleTextMarkup(rule)+sourceLine(rule);}
