// The Inventory & Notes tab.

// The categories of the bag, in the order of their tabs. tone: their colours in the styles.
const INVENTORY_CATEGORIES=[
 {id:'pokeballs',label:'Poké Balls',tone:'combat'},{id:'medicine',label:'Medicine',tone:'training'},{id:'food',label:'Food',tone:'pokemon'},
 {id:'battle',label:'Battle',tone:'other'},{id:'tms',label:'TMs & HMs',tone:'own'},{id:'resources',label:'Resources',tone:'gear'},
 {id:'keyItems',label:'Key Items',tone:'skill'}
];
// The bag is a deck (app/build-deck.js): this is its tab and the cards unfolded. The tab `All` shows every category.
const BAG='equipmentInventory';
function shownCategory(){return DECK_VIEWS[BAG].category;}

// ---------- Money and the items of the books

function moneyText(value){return `$${value.toLocaleString('en-US')}`;}
function setMoney(value){
 state.money=Math.max(0,Math.floor(Number(value)||0));
 $('money').value=state.money;
 save();
 renderInventoryOffer();
}
function bookItem(name){return window.PTUItemEngine.findItem(catalogFor('items'),name);}
// How many of an item the bag holds, whatever the name typed for it.
function ownedCount(item){
 const isIt=({name})=>item&&bookItem(name)?.item===item;
 return state.equipmentInventory.reduce((sum,entry)=>sum+(isIt(entry)?Number(entry.quantity)||0:0),0);
}
/* To call once an item of the bag changed: few prerequisites ask for an item, so the lists of the build are only judged again for one of
 * these. */
function refreshForItem(name){
 const id=bookItem(name)?.item.id;
 if(id&&catalogConditions().some(({item})=>item===id))refreshPrerequisiteViews();
}
// A kind the catalogue doesn't list, such as Fossil (Kabuto), only matches the same name.
function sameItem(a,b){
 const first=bookItem(a),second=bookItem(b);
 return sameName(a,b)||!!first&&first.item===second?.item&&first.variant===second.variant&&!/\(/.test(a+b);
}
// The price of an item of the books, or undefined when it has no single price.
function bookPrice(known){return known?window.PTUItemEngine.priceOf(known.item,known.variant):undefined;}
// What the bag holds, and what the books ask for it. An item without a single price isn't counted.
function renderInventorySummary(){
 const total=read=>state.equipmentInventory.reduce((sum,item)=>sum+read(item),0);
 $('inventoryCount').textContent=total(item=>item.quantity).toLocaleString('en-US');
 $('inventoryValue').textContent=moneyText(total(item=>(bookPrice(bookItem(item.name))||0)*item.quantity));
}
// The item named in the field to add, how many, and what they cost.
function inventoryOffer(){
 const name=$('inventoryAddName').value.trim(),known=name?bookItem(name):null;
 const quantity=clamp(Math.floor(Number($('inventoryAddQuantity').value)||1),1,999),price=bookPrice(known);
 return {name,quantity,known,cost:price===undefined?undefined:price*quantity};
}
function renderInventoryOffer(){
 const {name,known,cost}=inventoryOffer(),poor=cost>(Number(state.money)||0);
 $('inventoryBuy').disabled=cost===undefined||poor;
 $('inventoryBuy').textContent=cost===undefined?'BUY':`BUY · ${moneyText(cost)}`;
 const knownNote=known&&dotted(itemLine(known.item,known.variant),poor&&'Not enough cash');
 $('inventoryAddNote').textContent=!name?'':known?knownNote:'Not in the books: it is kept as you type it.';
}
// The same item again only raises its quantity. The tab opened is then the one that has it.
function addInventoryItem(name,quantity){
 let item=state.equipmentInventory.find(item=>sameItem(item.name,name));
 if(item)item.quantity=Math.min(999,item.quantity+quantity);
 else{
  item={name,category:bookItem(name)?.item.category||(shownCategory()==='All'?'resources':shownCategory()),quantity};
  state.equipmentInventory.push(item);
 }
 showCategoryOf(item);
}
function showCategoryOf({category}){
 if(shownCategory()!=='All')DECK_VIEWS[BAG].category=category;
}
// The items, as an older or edited save may hold them.
function normalizeInventoryItems(){
 const items=Array.isArray(state.equipmentInventory)?state.equipmentInventory:[];
 const isCategory=id=>INVENTORY_CATEGORIES.some(category=>category.id===id);
 state.equipmentInventory=items.filter(item=>item&&typeof item==='object').map(item=>({
  name:String(item.name||''),category:isCategory(item.category)?item.category:INVENTORY_CATEGORIES[0].id,
  quantity:Math.max(0,Math.min(999,Math.floor(Number(item.quantity)||0)))
 }));
}

// ---------- The bag

function renderInventory(){
 const entries=state.equipmentInventory.map((item,index)=>({item,index,known:bookItem(item.name)}));
 const own=INVENTORY_CATEGORIES.map(category=>({...bagTab(category),entries:entries.filter(({item})=>item.category===category.id)}));
 const all={category:'All',label:'ALL',tone:'all',icon:iconName('itemCategories','All'),entries};
 $('inventoryTabs').innerHTML=deckTabs(BAG,[all,...own],'ITEM');
 $('inventoryList').innerHTML=shownCategory()==='All'?own.map(bagGroup).join('')||noItems()
  :bagCards(own.find(({category})=>category===shownCategory()))||noItems();
 renderItemNames();renderInventorySummary();renderInventoryOffer();
}
function bagTab({id,label,tone}){
 const icon=iconName('itemCategories',id),url=window.PTUItemEngine.categoryPictureUrl(rulesCatalog.sprites,id);
 return {category:id,label:label.toUpperCase(),tone,art:pictureOverIcon(url,icon)};
}
// With every category shown, each one that holds something has its title.
function bagGroup(tab){
 const {label,tone,art,entries}=tab,count=`${entries.length} ITEM${entries.length===1?'':'S'}`;
 if(!entries.length)return '';
 return `<section class="bag-group tone-${tone}"><h3 class="deck-title">${art}${esc(label)}<small>${count}</small></h3>${bagCards(tab)}</section>`;
}
function bagCards({entries,tone}){return deckCards(entries.map(entry=>bagCard(entry,tone)));}
function noItems(){
 return state.equipmentInventory.length?deckEmpty('NO ITEMS IN THIS CATEGORY','Add or buy one in the field above.')
  :deckEmpty('THE BAG IS EMPTY','Add or buy an item in the field above.');
}
// The field that adds an item offers those of the tab, as with the Edges. The other lists of items offer all of them.
function renderItemNames(){
 const items=catalogFor('items'),{itemNames}=window.PTUItemEngine,category=shownCategory(),bag=$('bagItemNames');
 const fill=(list,offered)=>{list.innerHTML=itemNames(offered).map(name=>`<option value="${esc(name)}"></option>`).join('');};
 if(!$('itemNames').options.length)fill($('itemNames'),items);
 if(bag.options.length&&bag.dataset.category===category)return;
 bag.dataset.category=category;
 fill(bag,items.filter(item=>category==='All'||item.category===category));
 const label=INVENTORY_CATEGORIES.find(({id})=>id===category)?.label.toUpperCase();
 $('inventoryAddLabel').textContent=label?`ITEM · ${label}`:'ITEM';
}

// ---------- The card of an item

function bagCard({item,index,known},tone){
 const facts=known?itemFacts(known):'Not in the books';
 return deckCard({
  type:BAG,address:String(index),key:item,tone,art:itemArt(item,known),name:shownName(item,known),status:'stored',
  kicker:(known?known.item.group||itemSection(known.item.section).name:'Your own item').toUpperCase(),
  line:`<span class="deck-line">${esc(facts)}<b class="bag-used-up"> · USED UP</b></span>`,
  look:item.quantity?'':'is-used-up',aside:quantityStepper(item,index),details:()=>bagDetails(item,index,known)
 });
}
// "TM 35" is enough to add a TM, which is then named with its Move.
function shownName({name},known){return known?.item.move?known.item.name:name||'Unnamed item';}
function itemFacts({item,variant}){
 return dotted(item.modifier&&`Capture ${item.modifier}`,item.weaponType,window.PTUItemEngine.costText(item,variant)||'No price');
}
// The picture of the item of the books over its icon, or over that of its section. An item of the player has the icon of its category.
function itemArt({category},known){
 if(!known)return gameIcon(iconName('itemCategories',category));
 const {item,kind}=known,moveType=item.move&&listElement('move',{id:item.move})?.type;
 const icon=iconName('gear',item.id)||iconName('items',item.id)||iconName('weapons',item.weaponType)||iconName('itemSections',item.section);
 return pictureOverIcon(window.PTUItemEngine.pictureUrl(rulesCatalog.sprites,{id:item.id,kind,moveType}),icon);
}
function quantityStepper({name,quantity},index){
 const step=(delta,sign,word,isOff)=>`<button type="button" data-inventory-step="${delta}" data-inventory-index="${index}"
  data-focus-key="bag-${word}-${index}" aria-label="One ${esc(name)} ${word}" ${isOff?'disabled':''}>${sign}</button>`;
 return `<div class="inventory-quantity">${step(-1,'−','less',!quantity)}<input type="number" min="0" max="999" step="1" value="${quantity}"
  data-inventory-quantity="${index}" aria-label="Quantity of ${esc(name)}">${step(1,'＋','more')}</div>`;
}
// The name of an item of the books doesn't change. The player names and sorts the others.
function bagDetails(item,index,known){
 const rules=known?`<button type="button" class="feature-rules-button" data-item-rules="${esc(item.name)}"
  aria-label="Read the rules of ${esc(known.item.name)}">FULL RULES</button>`:'';
 const text=()=>`<p class="deck-text">${esc(itemText(known.item))}</p>
  <div class="deck-facts"><span>${esc(itemFacts(known))}</span><span>${esc(pageReference(known.item))}</span></div>`;
 return `${known?text():ownItemFields(item,index)}
  <div class="deck-actions">${rules}<button type="button" class="deck-remove" data-remove-inventory-item="${index}"
   aria-label="Remove ${esc(item.name)}">REMOVE</button></div>`;
}
// A TM has the text of its Move.
function itemText(item){
 const move=item.move&&listElement('move',{id:item.move});
 return rulesText(item)||(move?`${moveLine(move)}\n${rulesText(move)}`:'The books give it no effect of its own.');
}
function ownItemFields(item,index){
 const options=INVENTORY_CATEGORIES.map(({id,label})=>`<option value="${id}" ${id===item.category?'selected':''}>${label}</option>`).join('');
 return `<div class="own-item"><label><span>NAME</span><textarea rows="1" autocomplete="off" placeholder="Item name"
   data-inventory-name="${index}" data-one-line>${esc(item.name)}</textarea></label>
  <label><span>CATEGORY</span><select data-inventory-sort="${index}">${options}</select></label></div>
  <p class="deck-text">Not in the books: what it does is up to your Game Master.</p>`;
}
// An item of the catalogue goes to its own category, which is then shown.
function sortInventoryItem(item){
 const known=item&&bookItem(item.name);
 if(known){item.category=known.item.category;showCategoryOf(item);}
 renderInventory();if(known)refreshForItem(item.name);save();
}

// ---------- Notes

// The two free texts of older saves become notes.
function normalizeNotes(){
 const old=[['Inventory',state.inventory],['Moves & Abilities',state.movesAbilities]]
  .filter(([,text])=>String(text||'').trim()).map(([title,text])=>({title,text}));
 const notes=(Array.isArray(state.notes)?state.notes:[]).filter(note=>note&&typeof note==='object');
 state.notes=[...notes,...old].map(note=>({title:String(note.title||''),text:String(note.text||'')}));
 delete state.inventory;delete state.movesAbilities;
}
function renderNotes(){
 $('trainerNoteList').innerHTML=state.notes.map(noteCard).join('')
  ||'<p class="equipment-empty-state">No notes yet. Keep here your quests, contacts and clues.</p>';
}
function noteCard(note,index){
 return `<article class="trainer-note">${gameIcon(iconName('interface','note'))}
  <input type="text" maxlength="80" value="${esc(note.title)}" placeholder="Title" data-note-title="${index}" aria-label="Note title"><button
   type="button" class="inventory-remove" data-remove-note="${index}" aria-label="Remove the note ${esc(note.title)}">×</button>
  <textarea rows="4" placeholder="Quests, contacts, clues…" data-note-text="${index}" aria-label="Note text">${esc(note.text)}</textarea>
 </article>`;
}

// ---------- What the controls do

// The buttons ADD and BUY share the form. Buying needs a price and the cash for it.
function addOrBuyItem(buy){
 const {name,quantity,cost}=inventoryOffer();
 if(!name){$('inventoryAddName').focus();return;}
 if(buy&&(cost===undefined||cost>state.money))return;
 addInventoryItem(name,quantity);
 $('inventoryAddName').value='';$('inventoryAddQuantity').value=1;
 if(buy)setMoney(state.money-cost);
 renderInventory();refreshForItem(name);save();$('inventoryAddName').focus();
}
// The buttons GAIN and SPEND share the form. Cash never goes below zero.
function changeFunds(spend){
 const field=$('fundsAmount'),amount=Math.max(0,Math.floor(Number(field.value)||0));
 if(!amount){field.focus();return;}
 const left=(Number(state.money)||0)+(spend?-amount:amount);
 if(left<0){alert(`This Trainer only has ${moneyText(Number(state.money)||0)}.`);return;}
 setMoney(left);field.value='';
}
$('inventoryAdd').addEventListener('submit',event=>{
 event.preventDefault();
 addOrBuyItem(event.submitter?.value==='buy');
});
$('fundsChange').addEventListener('submit',event=>{
 event.preventDefault();
 changeFunds(event.submitter?.value==='spend');
});

function stepInventoryItem(index,delta){
 const item=state.equipmentInventory[index];
 item.quantity=clamp(item.quantity+delta,0,999);
 redrawDeck(BAG);refreshForItem(item.name);save();
}
function removeInventoryItem(index){
 const [{name}]=state.equipmentInventory.splice(index,1);
 renderInventory();refreshForItem(name);save();
}
// Typing a quantity doesn't draw the card again, which would interrupt it.
function typeQuantity(index,field){
 const item=state.equipmentInventory[index];
 item.quantity=clamp(Math.floor(Number(field.value)||0),0,999);
 field.closest('.deck-card').classList.toggle('is-used-up',!item.quantity);
 field.previousElementSibling.disabled=!item.quantity;
 renderInventorySummary();refreshForItem(item.name);save();
}
function addNote(){
 state.notes.push({title:'',text:''});
 renderNotes();save();
 document.querySelector(`[data-note-title="${state.notes.length-1}"]`)?.focus();
}
function removeNote(index){
 const {title,text}=state.notes[index];
 if(text.trim()&&!confirm(`Remove the note “${title||'Untitled'}”?`))return;
 state.notes.splice(index,1);
 renderNotes();save();
}
onAction('click',{
 inventoryStep:(delta,{dataset})=>stepInventoryItem(Number(dataset.inventoryIndex),Number(delta)),
 removeInventoryItem:index=>removeInventoryItem(Number(index)),
 addNote,
 removeNote:index=>removeNote(Number(index))
});
// What is typed is saved at once. The list is only drawn again once the field is left, so that typing isn't interrupted.
onAction('input',{
 // The field wraps a long name, but a name has one line: a pasted line break is a space.
 inventoryName:(index,field)=>{
  if(/\n/.test(field.value))field.value=field.value.replace(/\s*\n\s*/g,' ');
  state.equipmentInventory[index].name=field.value;save();
 },
 inventoryQuantity:typeQuantity,
 noteTitle:(index,{value})=>{state.notes[index].title=value;save();},
 noteText:(index,{value})=>{state.notes[index].text=value;save();}
});
onAction('change',{
 inventoryName:index=>sortInventoryItem(state.equipmentInventory[index]),
 inventorySort:(index,{value})=>{
  const item=state.equipmentInventory[index];
  item.category=value;showCategoryOf(item);renderInventory();save();
 }
});
$('money').addEventListener('input',({target})=>{state.money=Number(target.value)||0;renderInventoryOffer();save();});
$('inventoryAdd').addEventListener('input',renderInventoryOffer);
