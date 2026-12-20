// The Inventory & Notes tab.
const INVENTORY_CATEGORIES=[{id:'pokeballs',label:'Poké Balls',icon:'◉'},{id:'medicine',label:'Medicine',icon:'✚'},{id:'food',label:'Food',icon:'❖'},{id:'battle',label:'Battle',icon:'✦'},{id:'tms',label:'TMs & HMs',icon:'◎'},{id:'resources',label:'Resources',icon:'◆'},{id:'keyItems',label:'Key Items',icon:'◈'}];

let activeInventoryCategory='all';

const BAG='all';
function moneyText(value){return `$${value.toLocaleString('en-US')}`;}
function setMoney(value){state.money=Math.max(0,Math.floor(Number(value)||0));$('money').value=state.money;save();renderInventoryOffer();}
function bookItem(name){return window.PTUItemEngine.findItem(catalogFor('items'),name);}
// A kind the catalogue doesn't list, such as Fossil (Kabuto), only matches the same name.
function sameItem(a,b){const first=bookItem(a),second=bookItem(b);return sameName(a,b)||!!first&&first.item===second?.item&&first.variant===second.variant&&!/\(/.test(a+b);}
// What the bag holds, and what the books ask for it. An item without a single price isn't counted.
function renderInventorySummary(){
 const total=read=>state.equipmentInventory.reduce((sum,item)=>sum+read(item),0);
 $('inventoryCount').textContent=total(item=>item.quantity).toLocaleString('en-US');
 $('inventoryValue').textContent=moneyText(total(item=>{const known=bookItem(item.name);return known?(window.PTUItemEngine.priceOf(known.item,known.variant)||0)*item.quantity:0;}));
}
function inventoryOffer(){
 const name=$('inventoryAddName').value.trim(),quantity=Math.max(1,Math.min(999,Math.floor(Number($('inventoryAddQuantity').value)||1))),known=name?bookItem(name):null;
 const price=known?window.PTUItemEngine.priceOf(known.item,known.variant):undefined;
 return {name,quantity,known,cost:price===undefined?undefined:price*quantity};
}
function renderInventoryOffer(){
 const {name,known,cost}=inventoryOffer(),poor=cost>(Number(state.money)||0);
 $('inventoryBuy').disabled=cost===undefined||poor;
 $('inventoryBuy').textContent=cost===undefined?'BUY':`BUY · ${moneyText(cost)}`;
 $('inventoryAddNote').textContent=!name?'':known?[itemLine(known.item,known.variant),poor&&'Not enough cash'].filter(Boolean).join(' · '):'Not in the books: it is kept as you type it.';
}
// The same item again only raises its quantity.
function addInventoryItem(name,quantity){
 const owned=state.equipmentInventory.find(item=>sameItem(item.name,name));
 if(owned)owned.quantity=Math.min(999,owned.quantity+quantity);
 else state.equipmentInventory.push({name,category:bookItem(name)?.item.category||(activeInventoryCategory===BAG?'resources':activeInventoryCategory),quantity});
 if(activeInventoryCategory!==BAG)activeInventoryCategory=(owned||state.equipmentInventory[state.equipmentInventory.length-1]).category;
}
function renderInventory(){
 const items=catalogFor('items');
 if(!$('itemNames').options.length)$('itemNames').innerHTML=window.PTUItemEngine.itemNames(items).map(name=>`<option value="${esc(name)}"></option>`).join('');
 const inCategory=id=>state.equipmentInventory.map((item,index)=>({item,index})).filter(({item})=>id===BAG||item.category===id);
 $('inventoryCategoryTabs').innerHTML=[{id:BAG,label:'All',icon:'▤'},...INVENTORY_CATEGORIES].map(category=>`<button type="button" class="inventory-category-tab${activeInventoryCategory===category.id?' is-active':''}" role="tab" aria-selected="${activeInventoryCategory===category.id}" aria-controls="inventoryItemGrid" data-inventory-category="${category.id}"><span aria-hidden="true">${category.icon}</span>${category.label}<small>${inCategory(category.id).length}</small></button>`).join('');
 // With every category shown, the items follow the order of the tabs.
 const order=item=>INVENTORY_CATEGORIES.findIndex(category=>category.id===item.category),shown=inCategory(activeInventoryCategory).sort((a,b)=>order(a.item)-order(b.item)||a.index-b.index);
 $('inventoryItemGrid').innerHTML=shown.map(renderInventoryItem).join('')||`<p class="equipment-empty-state">${state.equipmentInventory.length?'No items in this category yet.':'The bag is empty. Add or buy an item above.'}</p>`;
 renderInventorySummary();renderInventoryOffer();
}
// An item of the books has its own category. The player sorts the others.
function renderInventoryItem({item,index}){
 const known=bookItem(item.name),name=esc(item.name||'item');
 return `<article class="inventory-item${item.quantity?'':' is-used-up'}">
  <span class="inventory-item-icon" aria-hidden="true">${INVENTORY_CATEGORIES.find(category=>category.id===item.category)?.icon||'◆'}</span>
  <label class="inventory-item-name"><span class="visually-hidden">Item name</span><input type="text" list="itemNames" autocomplete="off" value="${esc(item.name)}" placeholder="Item name" data-inventory-name="${index}" aria-label="Inventory item name"></label>
  <div class="inventory-quantity"><button type="button" data-inventory-step="-1" data-inventory-index="${index}" aria-label="One ${name} less" ${item.quantity?'':'disabled'}>−</button><input type="number" min="0" max="999" step="1" value="${item.quantity}" data-inventory-quantity="${index}" aria-label="Quantity"><button type="button" data-inventory-step="1" data-inventory-index="${index}" aria-label="One ${name} more">＋</button></div>
  <button type="button" class="inventory-remove" data-remove-inventory-item="${index}" aria-label="Remove ${name}">×</button>
  ${known?`<p>${esc(itemLine(known.item,known.variant))} · <button type="button" class="feature-rules-link" data-item-rules="${esc(item.name)}" aria-label="Read the rules of ${esc(known.item.name)}">Full rules</button></p>`:`<label class="inventory-item-category"><span class="visually-hidden">Category</span><select data-inventory-sort="${index}">${INVENTORY_CATEGORIES.map(category=>`<option value="${category.id}" ${category.id===item.category?'selected':''}>${category.label}</option>`).join('')}</select></label>`}
 </article>`;
}
// An item of the catalogue goes to its own category, which is then shown.
function sortInventoryItem(item){
 const known=item&&bookItem(item.name);
 if(known)item.category=known.item.category;
 if(known&&activeInventoryCategory!==BAG)activeInventoryCategory=item.category;
 renderInventory();save();
}
// The two free texts of older saves become notes.
function normalizeNotes(){
 const old=[['Inventory',state.inventory],['Moves & Abilities',state.movesAbilities]].filter(([,text])=>String(text||'').trim()).map(([title,text])=>({title,text}));
 state.notes=[...(Array.isArray(state.notes)?state.notes:[]).filter(note=>note&&typeof note==='object'),...old].map(note=>({title:String(note.title||''),text:String(note.text||'')}));
 delete state.inventory;delete state.movesAbilities;
}
function renderNotes(){
 $('trainerNoteList').innerHTML=state.notes.map((note,index)=>`<article class="trainer-note">
  <input type="text" maxlength="80" value="${esc(note.title)}" placeholder="Title" data-note-title="${index}" aria-label="Note title"><button type="button" class="inventory-remove" data-remove-note="${index}" aria-label="Remove the note ${esc(note.title)}">×</button>
  <textarea rows="4" placeholder="Quests, contacts, clues…" data-note-text="${index}" aria-label="Note text">${esc(note.text)}</textarea>
 </article>`).join('')||'<p class="equipment-empty-state">No notes yet. Keep here your quests, contacts and clues.</p>';
}

$('inventoryAdd').addEventListener('submit',event=>{
 event.preventDefault();
 const {name,quantity,cost}=inventoryOffer(),buy=event.submitter?.value==='buy';
 if(!name){$('inventoryAddName').focus();return;}
 if(buy&&(cost===undefined||cost>state.money))return;
 addInventoryItem(name,quantity);
 $('inventoryAddName').value='';$('inventoryAddQuantity').value=1;
 if(buy)setMoney(state.money-cost);
 renderInventory();save();$('inventoryAddName').focus();
});
$('fundsChange').addEventListener('submit',event=>{
 event.preventDefault();
 const field=$('fundsAmount'),amount=Math.max(0,Math.floor(Number(field.value)||0));
 if(!amount){field.focus();return;}
 const left=(Number(state.money)||0)+(event.submitter?.value==='spend'?-amount:amount);
 if(left<0){alert(`This Trainer only has ${moneyText(Number(state.money)||0)}.`);return;}
 setMoney(left);field.value='';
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
 inventoryName:(index,{value})=>{state.equipmentInventory[index].name=value;save();},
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
