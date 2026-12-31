// The last pages of the PDF: the gear around the silhouette, the bag, the notes and the storage. parts: those that the player asks for.

function journalChapter(parts){
 const title='Gear & Journal',hasGear=parts.has('gear'),worn=hasGear?equippedGear():[];
 const line=hasGear?`${moneyText(state.money)}  /  ${worn.length} ${worn.length===1?'item':'items'} worn`:'';
 const figure=worn.length?`<div class="gear-glow"></div><img class="gear-figure" src="${chosenSilhouette().src}" alt="">
  <div class="side is-left"></div><div class="side is-right"></div>`:'';
 const labels=new Map(getEquipmentCards().map(({id,label})=>[id,label]));
 return {
  look:'journal',hero:pdfHead(title,line)+figure,title,top:figure?536:PDF_CONTINUED_TOP,
  sides:worn.map(({slotId,card})=>pdfGear(card,labels.get(slotId))),
  areas:[...(hasGear?bagAreas(worn):[]),...(parts.has('notes')?[noteArea()]:[]),...(parts.has('storage')?[storageArea()]:[])]
 };
}

// ---------- Gear and bag

function pdfGear(card,label){
 const item=gearItem(card),text=[card.description.trim(),rulesText(item)].filter(Boolean).join('\n');
 const gifts=gearGifts(card).map(gift=>gift.text).join(' · ');
 return `<article class="gear"><i class="item-art">${gearArt(card)}</i><div><p class="label">${esc(label||'')}</p>
  <h3>${esc(card.name.trim()||'Unnamed equipment')}</h3></div>
  ${gifts?`<p class="gifts">${esc(gifts)}</p>`:''}${text?`<p>${pdfRules(text)}</p>`:''}</article>`;
}
function bagAreas(worn){
 const isWorn=new Set(worn.map(({card})=>card.id)),stored=state.equipmentCards.filter(({id})=>!isWorn.has(id));
 const categories=gearCategories(),labelOf=({categoryId})=>categories.find(({id})=>id===categoryId)?.label;
 const order=INVENTORY_CATEGORIES.map(({id})=>id),held=state.equipmentInventory.filter(({quantity})=>Number(quantity)>0);
 const items=held.sort((a,b)=>order.indexOf(a.category)-order.indexOf(b.category)).map(bagItem);
 return [
  {columns:3,items:stored.length?[pdfTitle('Other gear'),...stored.map(card=>pdfGear(card,labelOf(card)))]:[]},
  {columns:1,items:items.length?[pdfTitle('Bag'),...pdfRows(items,4)]:[]}
 ];
}
function bagItem(entry){
 const known=bookItem(entry.name);
 return `<div class="bag-item"><i class="item-art">${itemArt(entry,known)}</i><b>${esc(shownName(entry,known))}</b>
  <strong>×${Number(entry.quantity)}</strong></div>`;
}

// ---------- Notes and storage

function noteArea(){
 const written=state.notes.filter(({title,text})=>title.trim()||text.trim()),labels=new Map(noteCategories().map(({id,label})=>[id,label]));
 const order=[...labels.keys()],sorted=[...written].sort((a,b)=>order.indexOf(a.category)-order.indexOf(b.category));
 const note=entry=>{
  const [first='',...more]=textPieces(entry.text);
  const head=`<p class="label">${esc(labels.get(entry.category))}</p><h3>${esc(noteTitle(entry))}</h3>`;
  return [`<article class="note">${head}<p>${esc(first)}</p></article>`,...more.map(pdfText)];
 };
 return {columns:3,items:sorted.length?[pdfTitle('Notes'),...sorted.flatMap(note)]:[]};
}
function storageArea(){
 const views=state.pokemonStorage.map(pokemonById).filter(Boolean).map(pokemon=>pokemonView(pokemon));
 const stored=views.map(view=>`<div class="stored">${pdfPokemonPicture(view,'stored-art')}<b>${esc(pdfPokemonName(view))}</b>
  <span>Lv ${view.level}</span></div>`);
 return {columns:1,items:stored.length?[pdfTitle('Storage'),...pdfRows(stored,8)]:[]};
}