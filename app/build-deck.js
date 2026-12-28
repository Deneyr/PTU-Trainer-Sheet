/* What a list drawn as a deck shows: the slots used, a tab for each category, and cards that unfold in place. The Edges are one;
 * General Features only have the slots for now. */

/* What the player looks at in each deck, which is never saved. category: the tab, `All` or a category of the book. search: the text
 * typed in the field that adds an element, which also filters the cards. open: the cards unfolded, by what cardKey() gives.
 * drawnFor: what the field was last drawn for. */
const DECK_VIEWS={edges:{category:'All',search:'',open:new Set(),drawnFor:''}};

// ---------- The slots

// How many slots are used, with a mark for each one. A mark over the limit is red.
function slotGauge({label,used,allowed}){
 const mark=index=>`<i class="${classNames(index<used&&'is-used',index>=allowed&&'is-over')}"></i>`;
 const marks=Array.from({length:Math.max(used,allowed)},(_,index)=>mark(index)).join('');
 return `<div class="slot-gauge${used>allowed?' is-over':''}"><span>${label}</span><strong>${used} / ${allowed}</strong>
  <span class="slot-gauge-marks" aria-hidden="true">${marks}</span></div>`;
}
function renderSlotGauges(){
 const {edges,features,trainingFeatures}=progressionSlots(),{regular,training}=featureSlotUse(takenFeatures().taken);
 $('edgesSlots').innerHTML=slotGauge({label:'SLOTS USED',used:edgesUsingSlots().length,allowed:edges});
 $('featuresSlots').innerHTML=slotGauge({label:'SLOTS · WITH CLASSES',used:regular,allowed:features})
  +slotGauge({label:'TRAINING',used:training,allowed:trainingFeatures});
}

// ---------- The tabs

/* tabs: [{category, label, icon, tone, entries}], the first one with all of them. unit: what an entry is called. */
function deckTabs(type,tabs,unit){
 const current=DECK_VIEWS[type].category;
 return `<div class="deck-tabs-track" role="group" aria-label="Categories">${tabs.map(({category,label,icon,tone,entries})=>{
  const isCurrent=category===current,alert=entries.some(isInvalidEntry);
  const mark=alert?'<b class="deck-alert" title="Something is wrong here">!<span class="visually-hidden"> to fix</span></b>':'';
  return `<button type="button" class="${classNames('deck-tab',`tone-${tone}`,isCurrent&&'is-active')}" data-deck-category="${esc(category)}"
   data-deck="${type}" data-focus-key="deck-tab-${esc(category)}" aria-pressed="${isCurrent}">${gameIcon(icon)}
   <span class="deck-tab-copy"><span>${label}${mark}</span><small>${entries.length} ${unit}${entries.length===1?'':'S'}</small></span></button>`;
 }).join('')}</div>`;
}
function showDeckCategory(type,category){
 DECK_VIEWS[type].category=category;
 renderEntries(type);
}
// What the search looks in: the name of an element and the options chosen with it.
function matchesDeckSearch({type,item,entry}){
 const text=DECK_VIEWS[type].search.trim().toLowerCase();
 return !text||`${item?.name||entry.name} ${item?chosenOptionsText(type,item,entry):''}`.toLowerCase().includes(text);
}
function searchDeck(type,{value}){
 DECK_VIEWS[type].search=value;
 renderEntries(type);
}

// ---------- The cards

/* An entry of the save is known by itself, as its index changes when another one goes; what gear gives, by its item. In the page, both
 * are an address: the index, or the text of the key. */
function cardKey({entry,item}){return entry.gear?`gear ${entry.gearId} ${item?.id}`:entry;}
function cardAddress(judged){return judged.entry.gear?cardKey(judged):String(judged.index);}
function unfoldCard(address,{dataset:{deck}}){
 const {open}=DECK_VIEWS[deck],key=/^\d+$/.test(address)?state[deck][address]:address;
 if(!open.delete(key))open.add(key);
 renderEntries(deck);
}
/* A card. address: what cardAddress() gives, or a text of its own. icon, tone: its drawing and its colours. kicker: the small line above
 * the name. line: under the name, while it is folded. aside: always shown beside. details: once unfolded.
 * status: valid, invalid or gear. */
function deckCard({type,address,key,icon,tone,kicker,name,line,aside='',details,status='valid',look=''}){
 const isOpen=DECK_VIEWS[type].open.has(key),isInvalid=status==='invalid';
 const classes=classNames('deck-card',`tone-${tone}`,isInvalid&&'is-invalid',status==='gear'&&'is-gear',isOpen&&'is-open',look);
 return `<article class="${classes}">
  <button type="button" class="deck-card-head" data-unfold="${esc(address)}" data-deck="${type}" data-focus-key="deck-${esc(address)}"
   aria-expanded="${isOpen}">
   <span class="deck-medal">${gameIcon(icon)}</span>
   <span class="deck-copy"><small>${esc(kicker)}</small><strong>${esc(name)}</strong>${isOpen?'':line}</span>
   <span class="deck-mark">${isInvalid?'⚠<span class="visually-hidden"> Something is wrong</span>':'✓'}</span>
   <span class="deck-fold" aria-hidden="true">${isOpen?'▴':'▾'}</span>
  </button>${aside}${isOpen?`<div class="deck-details">${details()}</div>`:''}
 </article>`;
}
// The card of an entry, as judgeEntry() judged it. fields: what the player chooses on it.
function entryDeckCard(judged,{icon,tone,fields=''}){
 const {type,entry,item}=judged,problem=cardProblem(judged),given=entry.grantedBy&&listFeature(entry.grantedBy)?.name;
 const chosen=item?chosenOptionsText(type,item,entry):'',text=item?rulesText(item):'';
 const line=problem?`<span class="deck-line">${esc(problem)}</span>`
  :`<span class="deck-line">${chosen?`<b>${esc(chosen)}</b> · `:''}${esc(text)}</span>`;
 return deckCard({
  type,icon,line,tone:entry.gear?'gear':tone,name:item?.name||entry.name,address:cardAddress(judged),key:cardKey(judged),
  kicker:entry.gear?`✦ ${entry.gear.toUpperCase()}`:given?`GIVEN BY ${given.toUpperCase()}`:String(item?.category||'UNKNOWN').toUpperCase(),
  status:isInvalidEntry(judged)||judged.outOfRules||!item?'invalid':entry.gear?'gear':'valid',
  details:()=>entryDetails(judged,fields)
 });
}
// The first thing wrong with an entry, short enough for its folded card.
function cardProblem(judged){
 const {item,check,edgeProblem,tooEarly,options,outOfRules}=judged;
 if(outOfRules)return 'Not in the rules of this Trainer.';
 if(!item)return 'Not in the catalogue: check its name.';
 if(edgeProblem)return edgeProblem;
 if(!check.ok)return `${check.unknown?'To check':'Requires'}: ${item.prerequisites}`;
 return tooEarly?`Requires Trainer Level ${requiredLevel(item)}`:options[0]?`${options[0]}.`:'';
}
function entryDetails(judged,fields){
 const {type,entry,index,item,edgeProblem}=judged;
 const remove=entry.gear?editGearButton(judged):
  `<button type="button" class="deck-remove" data-remove="${type}" data-index="${index}">REMOVE</button>`;
 // A name that the catalogue doesn't know can be corrected.
 const name=item||judged.outOfRules?'':entryName(judged);
 if(!item)return `${name}${outOfRulesNotice(judged)}<div class="deck-actions">${remove}</div>`;
 const fact=(label,text)=>text?`<span><b>${label}</b> ${esc(text)}</span>`:'';
 return `${entrySource(judged)}<p class="deck-text">${esc(rulesText(item))}</p>${type==='edges'?edgeNote(item):''}
  ${entry.gear?gearOptionsLine(judged):fields}
  <div class="deck-facts">${fact('ACTIVATION',item.activation)}${fact('TRIGGER',item.trigger)}${fact('TARGET',item.target)}
   ${fact('PREREQUISITES',item.prerequisites)}<span>${esc(pageReference(item))}</span></div>
  ${edgeProblem?problemLine(edgeProblem):''}${prerequisiteWarning(judged)}${levelWarning(judged)}${optionWarnings(judged)}
  <div class="deck-actions">${rulesButton(item)}${remove}</div>`;
}
function deckTitle(text){return `<h3 class="deck-title">${text}</h3>`;}
function deckEmpty(title,hint){return `<div class="build-group-empty deck-empty"><strong>${esc(title)}</strong><small>${esc(hint)}</small></div>`;}

/* Shows the entry just added: in its tab, with the search cleared, and unfolded when it asks for something. */
function showAdded(type,item,entry){
 const view=DECK_VIEWS[type];
 view.search='';
 if(![item.category,'All'].includes(view.category))view.category=item.category;
 if(optionFields(type,item).length)view.open.add(entry);
}
onAction('click',{deckCategory:(category,{dataset})=>showDeckCategory(dataset.deck,category),unfold:unfoldCard});
onAction('input',{deckSearch:searchDeck});
