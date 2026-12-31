/* What a list drawn as a deck shows: the slots used, a tab for each category, and cards that unfold in place. The Edges and the General
 * Features are two of them. The gear cards (app/equipment/cards.js), the bag (app/inventory.js) and the notes (app/notes.js) use its parts. */

/* What the player looks at in each deck, which is never saved. category: the tab, `All` or a category of the book. open: the cards
 * unfolded, by what cardKey() gives, by the id of a gear card, or by the item of the bag or the note. search: the text typed in the
 * search of the gear cards. drawnFor: what the field that adds an element was last drawn for. */
const deckView=()=>({category:'All',search:'',open:new Set(),drawnFor:''});
const DECK_VIEWS={edges:deckView(),features:deckView(),gear:deckView(),equipmentInventory:deckView(),notes:deckView()};
// How the decks that aren't lists of entries are drawn.
const DECK_DRAWS={gear:()=>renderCustomEquipmentInventory(),equipmentInventory:()=>renderInventory(),notes:()=>renderNotes()};
// Draws again what the player looks at, the page staying where it is.
function redrawDeck(type){
 if(!DECK_DRAWS[type]){renderEntries(type);return;}
 const scroll=captureRenderScroll();
 DECK_DRAWS[type]();
 restoreRenderScroll(scroll);
}

// ---------- The slots

// How many slots are used, with a mark for each one. A mark over the limit is red.
function slotGauge({label,used,allowed}){
 return `<div class="slot-gauge${used>allowed?' is-over':''}"><span>${label}</span><strong>${used} / ${allowed}</strong>
  ${gaugeMarks(used,allowed)}</div>`;
}
function gaugeMarks(used,allowed){
 const mark=index=>`<i class="${classNames(index<used&&'is-used',index>=allowed&&'is-over')}"></i>`;
 const marks=Array.from({length:Math.max(used,allowed)},(_,index)=>mark(index)).join('');
 return `<span class="slot-gauge-marks" aria-hidden="true">${marks}</span>`;
}
function renderSlotGauges(){
 const {edges,features,trainingFeatures}=progressionSlots(),{regular,training}=featureSlotUse(takenFeatures().taken);
 const classes=state.classes.filter(entry=>String(entry.name||'').trim()).length;
 $('classesSlots').innerHTML=slotGauge({label:'CLASSES',used:classes,allowed:CLASS_SLOTS});
 $('edgesSlots').innerHTML=slotGauge({label:'SLOTS USED',used:edgesUsingSlots().length,allowed:edges});
 $('featuresSlots').innerHTML=slotGauge({label:'SLOTS · WITH CLASSES',used:regular,allowed:features})
  +slotGauge({label:'TRAINING',used:training,allowed:trainingFeatures});
}

// ---------- The deck

/* Draws the tabs, the field and the cards of the tab opened.
 * categories: {category: {label, tone}} in the order they are shown, tone being its colours in the styles. What is in none of them goes
 *   in the last one. icons: the group of their icons. unit: what an entry is called, EDGE or FEATURE.
 * field: the field that adds an element, as addByNameControl() takes it, with every element it can add.
 * cards(entries, category): the cards, or an empty text when none is shown. category is the tab opened: with `All`, it is called for each
 *   category, under its title. */
function drawDeck(type,entries,{categories,icons,unit,field,cards}){
 const names=Object.keys(categories),categoryOf=({item})=>categories[item?.category]?item.category:names.at(-1);
 const own=names.map(category=>({...categories[category],category,entries:entries.filter(judged=>categoryOf(judged)===category)}));
 const all={category:'All',label:'ALL',tone:'all',entries:own.flatMap(tab=>tab.entries)};
 const isWrong=judged=>cardStatus(judged)==='invalid';
 const tabs=[all,...own].map(tab=>({...tab,icon:iconName(icons,tab.category),alert:tab.entries.some(isWrong)}));
 const shown=tabs.find(({category})=>category===DECK_VIEWS[type].category),isAll=shown.category==='All';
 const groups=()=>tabs.slice(1).map(tab=>deckGroup(tab,unit,cards(tab.entries,'All'))).join('');
 $(`${type}Tabs`).innerHTML=deckTabs(type,tabs,unit);
 drawDeckField(type,shown,field);
 $(`${type}List`).innerHTML=(isAll?groups():cards(shown.entries,shown.category))||noCards(shown,unit);
}
// The field offers the elements of the tab. It is only drawn again for another tab or rules version, so that it keeps what is typed in it.
function drawDeckField(type,{category,label},{items,...field}){
 const view=DECK_VIEWS[type],key=`${category} ${state.rulesVersion}`;
 if(view.drawnFor===key)return;
 view.drawnFor=key;
 $(`${type}AddControl`).innerHTML=addByNameControl({
  ...field,label:category==='All'?field.label:`${field.label} · ${label}`,items:items.filter(item=>category==='All'||item.category===category)
 });
}
function noCards({category,label},unit){
 return deckEmpty(`NO ${category==='All'?'':`${label} `}${unit}S`,'Choose one in the field above.');
}

// ---------- The tabs

/* tabs: [{category, label, icon, tone, entries, alert, art}], the first one with all of them. art: what is drawn instead of the icon.
 * unit: what an entry is called. extra: a button after the tabs. */
function deckTabs(type,tabs,unit,extra=''){
 const current=DECK_VIEWS[type].category;
 return `<div class="deck-tabs-track" role="group" aria-label="Categories">${tabs.map(({category,label,icon,tone,entries,alert,art})=>{
  const isCurrent=category===current;
  const mark=alert?'<b class="deck-alert" title="Something is wrong here">!<span class="visually-hidden"> to fix</span></b>':'';
  return `<button type="button" class="${classNames('deck-tab',`tone-${tone}`,isCurrent&&'is-active')}" data-deck-category="${esc(category)}"
   data-deck="${type}" data-focus-key="${type}-tab-${esc(category)}" aria-pressed="${isCurrent}">${art||gameIcon(icon)}
   <span class="deck-tab-copy"><span>${esc(label)}${mark}</span><small>${unitCount(entries,unit)}</small></span></button>`;
 }).join('')}${extra}</div>`;
}
function unitCount({length},unit){return `${length} ${unit}${length===1?'':'S'}`;}
function showDeckCategory(type,category){
 DECK_VIEWS[type].category=category;
 redrawDeck(type);
}
function searchDeck(type,{value}){
 DECK_VIEWS[type].search=value;
 redrawDeck(type);
}

// ---------- The cards

/* An entry of the save is known by itself, as its index changes when another one goes; what gear gives, by its item. In the page, both
 * are an address: the index, or the text of the key. */
function cardKey({entry,item}){return entry.gear?`gear ${entry.gearId} ${item?.id}`:entry;}
function cardAddress(judged){return judged.entry.gear?cardKey(judged):String(judged.index);}
function unfoldCard(address,{dataset:{deck}}){
 // A gear card is known by its id.
 const {open}=DECK_VIEWS[deck],key=/^\d+$/.test(address)&&deck!=='gear'?state[deck][address]:address;
 if(!open.delete(key))open.add(key);
 redrawDeck(deck);
}
// What the state of an entry changes on its card.
const cardMark=(mark,hidden)=>`${mark}<span class="visually-hidden"> ${hidden}</span>`;
const DECK_STATUS={
 valid:{look:'',mark:'✓'},worn:{look:'is-worn',mark:''},stored:{look:'',mark:''},gear:{look:'is-gear',mark:'✓'},
 review:{look:'needs-review',mark:cardMark('?','To choose or confirm')},invalid:{look:'is-invalid',mark:'⚠ INVALID'}
};
/* A card. address: what cardAddress() gives, or a text of its own. icon, tone: its drawing and its colours. kicker: the small line above
 * the name, if any. line: under the name, while it is folded. aside: always shown beside. details: once unfolded.
 * status: valid, invalid, review or gear, or worn and stored for a gear card. art: what is drawn instead of the icon.
 * drag: the data attribute of a card that can be dragged. Its head can't be a <button>, as Firefox never drags one. */
function deckCard({type,address,key,icon,tone,kicker,name,line,aside='',details,status='valid',look='',art,drag=''}){
 const isOpen=DECK_VIEWS[type].open.has(key),state=DECK_STATUS[status];
 const classes=classNames('deck-card',`tone-${tone}`,state.look,isOpen&&'is-open',look);
 const [head,end]=drag?['div role="button" tabindex="0"','div']:['button type="button"','button'];
 return `<article class="${classes}" ${drag&&`${drag} draggable="true"`}>
  <${head} class="deck-card-head" data-unfold="${esc(address)}" data-deck="${type}" data-focus-key="${type}-card-${esc(address)}"
   aria-expanded="${isOpen}">
   <span class="deck-medal">${art||gameIcon(icon)}</span>
   <span class="deck-copy">${kicker?`<small>${esc(kicker)}</small>`:''}<strong>${esc(name)}</strong>${isOpen?'':line}</span>
   <span class="deck-mark">${state.mark}</span>
   <span class="deck-fold" aria-hidden="true">${isOpen?'▴':'▾'}</span>
  </${end}>${aside}${isOpen?`<div class="deck-details">${details()}</div>`:''}
 </article>`;
}
/* The card of an entry, as judgeEntry() judged it. fields: what the player chooses on it. kicker: what is above its name, unless
 * something else gives it. */
function entryDeckCard(judged,{icon,tone,fields='',kicker}){
 const {type,entry,item}=judged,problem=cardProblem(judged),given=entry.grantedBy&&listFeature(entry.grantedBy)?.name;
 // The Stat chosen is among the bonuses that cardUse() shows.
 const {statChoice,...options}=entry,chosen=item?chosenOptionsText(type,item,options):'',text=item?rulesText(item):'';
 const line=problem?`<span class="deck-line">${esc(problem)}</span>`
  :`<span class="deck-line">${chosen?`<b>${esc(chosen)}</b> · `:''}${esc(text)}</span>`;
 return deckCard({
  type,icon,line:cardUse(judged)+line,tone:entry.gear?'gear':tone,name:item?.name||entry.name,address:cardAddress(judged),key:cardKey(judged),
  kicker:entry.gear?`✦ ${entry.gear.toUpperCase()}`:given?`GIVEN BY ${given.toUpperCase()}`:item?kicker:'UNKNOWN',
  status:cardStatus(judged),
  details:()=>entryDetails(judged,fields)
 });
}
function cardStatus(judged){
 if(isInvalidEntry(judged)||judged.outOfRules||!judged.item)return 'invalid';
 return needsReview(judged)?'review':judged.entry.gear?'gear':'valid';
}
// When it can be used, unless it always applies, and what it adds to the Stats.
function cardUse({item,entry}){
 if(!item)return '';
 const use=/^Static$/i.test(item.activation||'Static')?'':`<span>${esc(item.activation)}</span>`;
 const bonuses=Object.entries(window.PTUTrainerEngine.featureStatBonuses({features:[statTagsOf(item,entry)]})).filter(([,bonus])=>bonus);
 const stats=bonuses.map(([stat,bonus])=>`<b class="deck-stat">+${bonus} ${esc(stat.toUpperCase())}</b>`).join('');
 return use||stats?`<span class="deck-use">${use}${stats}</span>`:'';
}
// The first thing wrong with an entry, short enough for its folded card.
function cardProblem(judged){
 const {item,check,edgeProblem,tooEarly,options,outOfRules,orphan}=judged;
 if(outOfRules)return 'Not in the rules of this Trainer.';
 if(!item)return 'Not in the catalogue: check its name.';
 if(edgeProblem)return edgeProblem;
 if(orphan)return `${check.reason}.`;
 if(!check.ok)return check.unknown?pendingText(check):`Requires: ${item.prerequisites}`;
 return tooEarly?`Requires Trainer Level ${requiredLevel(item)}`:options[0]?`${options[0]}.`:'';
}
function entryDetails(judged,fields){
 const {type,entry,index,item,edgeProblem}=judged;
 const remove=entry.gear?editGearButton(judged):
  `<button type="button" class="deck-remove" data-remove="${type}" data-index="${index}">REMOVE</button>`;
 // A name that the catalogue doesn't know can be corrected.
 const name=item||judged.outOfRules?'':entryName(judged);
 if(!item)return `${name}${outOfRulesNotice(judged)}<div class="deck-actions">${remove}</div>`;
 const fact=(label,text)=>text?`<span><b>${label}</b> ${esc(text)}</span>`:'',tags=(item.tags||[]).map(tag=>`[${tag}]`).join(' ');
 return `${entrySource(judged)}<p class="deck-text">${esc(rulesText(item))}</p>${type==='edges'?edgeNote(item):''}
  ${entry.gear?gearOptionsLine(judged):fields+gameMasterField(judged)}
  <div class="deck-facts">${fact('ACTIVATION',item.activation)}${fact('TRIGGER',item.trigger)}${fact('TARGET',item.target)}
   ${fact('TAGS',tags)}${fact('PREREQUISITES',item.prerequisites)}<span>${esc(pageReference(item))}</span></div>
  ${edgeProblem?problemLine(edgeProblem):''}${prerequisiteWarning(judged)}${levelWarning(judged)}${optionWarnings(judged)}
  <div class="deck-actions">${rulesButton(item)}${remove}</div>`;
}
function deckCards(cards){return cards.length?`<div class="deck-cards">${cards.join('')}</div>`:'';}
function deckTitle(text){return `<h3 class="deck-title">${text}</h3>`;}
// With every category shown, each one that holds something has its title. It takes a tab, and its cards.
function deckGroup({label,tone,icon,art,entries},unit,cards){
 if(!entries.length)return '';
 return `<section class="deck-group tone-${tone}"><h3 class="deck-title">${art||gameIcon(icon)}${esc(label)}
  <small>${unitCount(entries,unit)}</small></h3>${cards}</section>`;
}
function deckEmpty(title,hint){return `<div class="deck-empty"><strong>${esc(title)}</strong><small>${esc(hint)}</small></div>`;}

/* Shows the entry just added: in its tab, and unfolded when it asks for something. */
function showAdded(type,item,entry){
 const view=DECK_VIEWS[type];
 if(![item.category,'All'].includes(view.category))view.category=item.category;
 if(optionFields(type,item).length||entryPickProblems(type,item,entry).length)view.open.add(entry);
}
onAction('click',{deckCategory:(category,{dataset})=>showDeckCategory(dataset.deck,category),unfold:unfoldCard});
onAction('input',{deckSearch:searchDeck});
