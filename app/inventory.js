// The Inventory & Notes tab.
const INVENTORY_CATEGORIES=[
 {id:'pokeballs',label:'Poké Balls',icon:'◉'},{id:'medicine',label:'Medicine',icon:'✚'},{id:'food',label:'Food',icon:'❖'},
 {id:'battle',label:'Battle',icon:'✦'},{id:'tms',label:'TMs & HMs',icon:'◎'},{id:'resources',label:'Resources',icon:'◆'},
 {id:'keyItems',label:'Key Items',icon:'◈'}
];

let activeInventoryCategory='all';

// The tab that shows every category.
const BAG='all';

// ---------- Money and the items of the books

function moneyText(value){return `$${value.toLocaleString('en-US')}`;}
function setMoney(value){
 state.money=Math.max(0,Math.floor(Number(value)||0));
 $('money').value=state.money;
 save();
 renderInventoryOffer();
}
function bookItem(name){return window.PTUItemEngine.findItem(catalogFor('items'),name);}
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
// The same item again only raises its quantity.
function addInventoryItem(name,quantity){
 const owned=state.equipmentInventory.find(item=>sameItem(item.name,name));
 if(owned)owned.quantity=Math.min(999,owned.quantity+quantity);
 else{
  const category=bookItem(name)?.item.category||(activeInventoryCategory===BAG?'resources':activeInventoryCategory);
  state.equipmentInventory.push({name,category,quantity});
 }
 if(activeInventoryCategory!==BAG)activeInventoryCategory=(owned||state.equipmentInventory[state.equipmentInventory.length-1]).category;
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
 if(!$('itemNames').options.length){
  $('itemNames').innerHTML=window.PTUItemEngine.itemNames(catalogFor('items')).map(name=>`<option value="${esc(name)}"></option>`).join('');
 }
 const inCategory=id=>state.equipmentInventory.map((item,index)=>({item,index})).filter(({item})=>id===BAG||item.category===id);
 $('inventoryCategoryTabs').innerHTML=[{id:BAG,label:'All',icon:'▤'},...INVENTORY_CATEGORIES]
  .map(category=>inventoryTab(category,inCategory(category.id).length)).join('');
 // With every category shown, the items follow the order of the tabs.
 const order=item=>INVENTORY_CATEGORIES.findIndex(category=>category.id===item.category);
 const shown=inCategory(activeInventoryCategory).sort((a,b)=>order(a.item)-order(b.item)||a.index-b.index);
 const empty=state.equipmentInventory.length?'No items in this category yet.':'The bag is empty. Add or buy an item above.';
 $('inventoryItemGrid').innerHTML=shown.map(renderInventoryItem).join('')||`<p class="equipment-empty-state">${empty}</p>`;
 renderInventorySummary();renderInventoryOffer();
}
function inventoryTab({id,label,icon},count){
 const isActive=activeInventoryCategory===id;
 return `<button type="button" class="${classNames('inventory-category-tab',isActive&&'is-active')}" role="tab" aria-selected="${isActive}"
  aria-controls="inventoryItemGrid" data-inventory-category="${id}"><span aria-hidden="true">${icon}</span>${label}<small>${count}</small></button>`;
}
// An item of the books has its own category, and a link to its rules. The player sorts the others.
function renderInventoryItem({item,index}){
 const known=bookItem(item.name),name=esc(item.name||'item');
 const icon=INVENTORY_CATEGORIES.find(category=>category.id===item.category)?.icon||'◆';
 return `<article class="${classNames('inventory-item',!item.quantity&&'is-used-up')}">
  <span class="inventory-item-icon" aria-hidden="true">${icon}</span>
  <label class="inventory-item-name"><span class="visually-hidden">Item name</span><textarea rows="1" autocomplete="off"
   placeholder="Item name" data-inventory-name="${index}" data-one-line aria-label="Inventory item name">${esc(item.name)}</textarea></label>
  <div class="inventory-quantity"><button type="button" data-inventory-step="-1" data-inventory-index="${index}" aria-label="One ${name} less"
   ${item.quantity?'':'disabled'}>−</button><input type="number" min="0" max="999" step="1" value="${item.quantity}"
   data-inventory-quantity="${index}" aria-label="Quantity"><button type="button" data-inventory-step="1" data-inventory-index="${index}"
   aria-label="One ${name} more">＋</button></div>
  <button type="button" class="inventory-remove" data-remove-inventory-item="${index}" aria-label="Remove ${name}">×</button>
  ${known?knownItemLine(item,known):itemSortField(item,index)}
 </article>`;
}
function knownItemLine(item,{item:book,variant}){
 return `<p>${esc(itemLine(book,variant))} · <button type="button" class="feature-rules-link" data-item-rules="${esc(item.name)}"
  aria-label="Read the rules of ${esc(book.name)}">Full rules</button></p>`;
}
function itemSortField(item,index){
 const options=INVENTORY_CATEGORIES.map(({id,label})=>`<option value="${id}" ${id===item.category?'selected':''}>${label}</option>`).join('');
 return `<label class="inventory-item-category"><span class="visually-hidden">Category</span><select
  data-inventory-sort="${index}">${options}</select></label>`;
}
// An item of the catalogue goes to its own category, which is then shown.
function sortInventoryItem(item){
 const known=item&&bookItem(item.name);
 if(known)item.category=known.item.category;
 if(known&&activeInventoryCategory!==BAG)activeInventoryCategory=item.category;
 renderInventory();save();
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
 return `<article class="trainer-note">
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
 renderInventory();save();$('inventoryAddName').focus();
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
 renderInventory();save();
 document.querySelector(`[data-inventory-step="${delta}"][data-inventory-index="${index}"]`)?.focus();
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
 inventoryCategory:id=>{activeInventoryCategory=id;renderInventory();},
 inventoryStep:(delta,{dataset})=>stepInventoryItem(Number(dataset.inventoryIndex),Number(delta)),
 removeInventoryItem:index=>{state.equipmentInventory.splice(Number(index),1);renderInventory();save();},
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
 inventoryQuantity:(index,{value})=>{
  state.equipmentInventory[index].quantity=clamp(Math.floor(Number(value)||0),0,999);
  renderInventorySummary();save();
 },
 noteTitle:(index,{value})=>{state.notes[index].title=value;save();},
 noteText:(index,{value})=>{state.notes[index].text=value;save();}
});
onAction('change',{
 inventoryName:index=>sortInventoryItem(state.equipmentInventory[index]),
 inventorySort:(index,{value})=>{state.equipmentInventory[index].category=value;renderInventory();save();}
});
$('money').addEventListener('input',({target})=>{state.money=Number(target.value)||0;renderInventoryOffer();save();});
$('inventoryAdd').addEventListener('input',renderInventoryOffer);
