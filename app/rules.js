// The window that shows the rules of any element, the links that open it, and the rules version of the Trainer.

/* What each kind of linked element is called, and how its rules are written. line: its figures, for a list.
 * sources: what gives it to the Trainer. */
const ELEMENT_KINDS={
 ability:{title:'Abilities',rules:abilityRulesMarkup,sources:ability=>trainerAbilities().get(ability)},
 move:{title:'Moves',rules:moveRulesMarkup,line:moveLine,sources:move=>trainerMoves().get(move)},
 capability:{title:'Capabilities',rules:capabilityRulesMarkup,sources:capability=>trainerSpecialCapabilities().get(capability)?.sources},
 pokeEdge:{title:'Poké Edges',rules:pokeEdgeRulesMarkup},
 skill:{title:'Skills',rules:skillRulesMarkup},
 item:{title:'Items',rules:item=>itemRulesMarkup(item)},
 species:{title:'Species',rules:speciesRulesMarkup},
 moveKeyword:{title:'Move keywords',rules:textRulesMarkup},
 rule:{title:'Rules',rules:textRulesMarkup}
};
// A link that opens the rules of an element, with a detail printed after its name.
function elementLink(kind,id,detail=''){
 const attribute=kind.replace(/[A-Z]/g,letter=>`-${letter.toLowerCase()}`),{name}=listElement(kind,{id});
 const link=`<button type="button" class="feature-rules-link" data-${attribute}-rules="${esc(id)}">${esc(name)}</button>`;
 return detail===''?link:`${link} ${esc(detail)}`;
}
function rulesButton({id,name}){
 return `<button type="button" class="feature-rules-button" data-feature-rules="${esc(id)}"
  aria-label="Read the rules of ${esc(name)}">FULL RULES</button>`;
}

// ---------- The window

// Rules opened from other rules leave a way back to them until the dialog is closed.
const rulesTrail=[];
function openRules(markup){
 const dialog=$('featureRulesDialog'),content=$('featureRulesContent');
 if(dialog.open)rulesTrail.push({nodes:[...content.childNodes],top:dialog.scrollTop});
 // The nodes of the trail are taken out first: writing the new rules over them would empty them.
 content.replaceChildren();
 content.innerHTML=markup;
 $('featureRulesBack').hidden=!rulesTrail.length;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
function previousRules(){
 const previous=rulesTrail.pop();
 if(!previous)return;
 $('featureRulesContent').replaceChildren(...previous.nodes);
 $('featureRulesBack').hidden=!rulesTrail.length;
 $('featureRulesDialog').scrollTop=previous.top;
}
function openFeatureRules(id){
 const item=listFeature(id)||catalogFor('edges').find(edge=>edge.id===id);
 if(item)openRules(featureRulesMarkup(item));
}
// The name is the one written in the inventory: it may tell which variety it is.
function openItemRules(name){
 const found=window.PTUItemEngine.findItem(catalogFor('items'),name);
 if(found)openRules(`<section class="feature-rules"><h3>${esc(found.item.name)}</h3>${itemRulesMarkup(found.item,found.variant)}</section>`);
}
function openElementRules(kind,id){
 const element=listElement(kind,{id});
 if(!element)return;
 const {rules,sources}=ELEMENT_KINDS[kind],givers=(sources?.(element)||[]).join(', ');
 openRules(`<section class="feature-rules">
  <h3>${esc(element.name)}</h3>${givers&&`<p class="feature-rules-tags">Given by ${esc(givers)}</p>`}${rules(element)}
 </section>`);
}

// ---------- The reference rules, and the rules version

// Every reference rule, in the groups of the catalogue.
function referenceMarkup(){
 const rules=catalogFor('rules'),groups=[...new Set(rules.map(({group})=>group))];
 const section=(title,list)=>`<h4>${esc(title)}</h4>${list.map(rule=>rulesEntry(rule.name,`p. ${rule.sourcePage}`,rule)).join('')}`;
 const ofGroup=group=>section(group,rules.filter(rule=>rule.group===group))+(group==='Skill Checks'?section('Skills',catalogFor('skills')):'');
 return `<section class="feature-rules"><h3>Reference rules</h3>${rulesVersionMarkup()}${groups.map(ofGroup).join('')}</section>`;
}
// Rules version of the Trainer and of the next ones. There is nothing to choose with a single version.
function rulesVersionMarkup(){
 const {versionsOf,findVersion}=window.PTUVersionEngine,known=findVersion(rulesCatalog,state.rulesVersion);
 if(versionsOf(rulesCatalog).length<2)return `<dl>${rulesLine('RULES VERSION',rulesVersionName(state.rulesVersion))}</dl>`;
 const current=known?'':`<option value="" selected>${esc(state.rulesVersion)}: unknown version</option>`;
 const unknown='This site doesn\'t have the rules version of this Trainer, so the newest one it knows is used.';
 return `<div class="rules-version">
  ${rulesVersionField('RULES OF THIS TRAINER','data-rules-version',state.rulesVersion,current)}
  ${rulesVersionField('RULES OF NEW TRAINERS','data-default-rules',preferredRules(),'<option value="">Newest version</option>')}
 </div>${known?.author?`<dl>${rulesLine('CREATED BY',known.author)}</dl>`:''}${rulesParagraphs(known?known.notes:unknown)}`;
}
// first: an option before those of the versions.
function rulesVersionField(label,attribute,selected,first){
 const {versionsOf,isCustom}=window.PTUVersionEngine,versions=versionsOf(rulesCatalog),custom=versions.filter(isCustom);
 const options=list=>list.map(({id,name})=>optionTag(id,name,{selected:id===selected})).join('');
 return `<label><span>${label}</span><select ${attribute}>${first}${options(versions.filter(version=>!isCustom(version)))}
  ${custom.length?`<optgroup label="Custom versions">${options(custom)}</optgroup>`:''}</select></label>`;
}
// Elements this Trainer loses or gains with a version aren't deleted: switching back restores them.
function setRulesVersion(id){
 if(!id)return;
 state.rulesVersion=id;
 useRules();
 render();save();
}
function setPreferredRules(id){
 try{localStorage.setItem(DEFAULT_RULES_KEY,id);}
 catch{alert('This choice could not be saved in the browser.');}
}

$('featureRulesBack').addEventListener('click',previousRules);
$('featureRulesDialog').addEventListener('close',()=>{rulesTrail.length=0;});
$('rulesBtn').addEventListener('click',()=>openRules(referenceMarkup()));
onAction('change',{
 rulesVersion:(_,{value})=>{setRulesVersion(value);$('featureRulesContent').innerHTML=referenceMarkup();},
 defaultRules:(_,{value})=>setPreferredRules(value)
});
onAction('click',{featureRules:openFeatureRules,itemRules:openItemRules});
// Items open by name, above, and the other elements by id.
for(const kind of Object.keys(ELEMENT_KINDS).filter(kind=>kind!=='item'))onAction('click',{[`${kind}Rules`]:id=>openElementRules(kind,id)});
