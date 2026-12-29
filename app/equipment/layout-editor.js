// EDIT LAYOUT: moves the sockets and their cards on the board, with a pointer or the arrow keys.
// Places are kept to a tenth of a percent.
const roundPlace=value=>Math.round(value*10)/10;
function setEquipmentNodePosition(id,x,y){
 const position={x:roundPlace(clampEquipmentCoordinate(x,50)),y:roundPlace(clampEquipmentCoordinate(y,50))};
 const customCard=state.equipmentLayout.customCards.find(card=>card.id===id);
 if(customCard){customCard.x=position.x;customCard.y=position.y;}
 else if(EQUIPMENT_SLOTS.some(slot=>slot.id===id))state.equipmentLayout.positions[id]=position;
 const node=document.querySelector(`[data-equipment-socket="${id}"]`);
 node?.style.setProperty('--socket-x',`${position.x}%`);
 node?.style.setProperty('--socket-y',`${position.y}%`);
 requestAnimationFrame(renderEquipmentConnectors);
}
function setEquipmentCardPosition(id,x,y){
 const position={x:roundPlace(clampEquipmentCoordinate(x,50)),y:roundPlace(clampEquipmentCardY(y,50))};
 state.equipmentLayout.cardPositions[id]=position;
 const card=document.querySelector(`[data-equipment-card="${id}"]`);
 if(card){
  card.classList.add('is-positioned');
  card.style.setProperty('--card-x',`${position.x}%`);
  card.style.setProperty('--card-y',`${position.y}%`);
 }
 const baseHeight=boardBaseHeight();
 if(Number.isFinite(baseHeight))updateEquipmentBoardHeight(getEquipmentCards(),baseHeight);
 requestAnimationFrame(renderEquipmentConnectors);
}
// The height of the board before the cards push it down: a card's place is a share of it.
function boardBaseHeight(){return Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));}
// Where a drag starts: the pointer, and how far it is from the centre of what it holds.
function dragStart(event,element,fields){
 const bounds=element.getBoundingClientRect();
 const offsetX=event.clientX-bounds.left-bounds.width/2,offsetY=event.clientY-bounds.top-bounds.height/2;
 return {...fields,pointerId:event.pointerId,offsetX,offsetY,moved:false};
}
const ARROW_STEPS={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
let activeEquipmentSocketDrag=null;
const equipmentSockets=$('equipmentSockets'),equipmentSilhouetteWrap=$('equipmentSilhouetteWrap');
equipmentSockets.addEventListener('pointerdown',event=>{
 const node=event.target.closest('[data-equipment-socket]');
 if(!equipmentLayoutEditing||!node||event.button!==0)return;
 activeEquipmentSocketDrag=dragStart(event,node,{id:node.dataset.equipmentSocket,node});
 node.setPointerCapture(event.pointerId);
 event.preventDefault();
});
equipmentSockets.addEventListener('pointermove',event=>{
 const drag=activeEquipmentSocketDrag;
 if(!drag||drag.pointerId!==event.pointerId)return;
 const bounds=equipmentSilhouetteWrap.getBoundingClientRect();
 if(!bounds.width||!bounds.height)return;
 const x=clampEquipmentCoordinate((event.clientX-bounds.left-drag.offsetX)/bounds.width*100,50);
 const y=clampEquipmentCoordinate((event.clientY-bounds.top-drag.offsetY)/bounds.height*100,50);
 drag.moved=true;
 setEquipmentNodePosition(drag.id,x,y);
});
function finishEquipmentSocketDrag(event){
 const drag=activeEquipmentSocketDrag;
 if(!drag||drag.pointerId!==event.pointerId)return;
 activeEquipmentSocketDrag=null;
 if(drag.node.hasPointerCapture(event.pointerId))drag.node.releasePointerCapture(event.pointerId);
 if(drag.moved)save();
}
equipmentSockets.addEventListener('pointerup',finishEquipmentSocketDrag);
equipmentSockets.addEventListener('pointercancel',finishEquipmentSocketDrag);
equipmentSockets.addEventListener('keydown',event=>{
 const node=event.target.closest('[data-equipment-socket]');
 if(!equipmentLayoutEditing||!node)return;
 const direction=ARROW_STEPS[event.key];
 if(!direction)return;
 event.preventDefault();
 const card=getEquipmentCards().find(item=>item.id===node.dataset.equipmentSocket);
 if(!card)return;
 const step=event.shiftKey?5:1;
 setEquipmentNodePosition(card.id,card.x+direction[0]*step,card.y+direction[1]*step);
 save();
});
let activeEquipmentCardDrag=null;
equipmentBoard.addEventListener('pointerdown',event=>{
 const handle=event.target.closest('[data-drag-equipment-card]');
 if(!equipmentLayoutEditing||!handle||event.button!==0)return;
 const card=handle.closest('.equipment-slot-card');
 activeEquipmentCardDrag=dragStart(event,card,{id:card.dataset.equipmentCard,card,handle});
 handle.setPointerCapture(event.pointerId);
 event.preventDefault();
});
equipmentBoard.addEventListener('pointermove',event=>{
 const drag=activeEquipmentCardDrag;
 if(!drag||drag.pointerId!==event.pointerId)return;
 const boardBounds=equipmentBoard.getBoundingClientRect(),cardBounds=drag.card.getBoundingClientRect();
 const baseHeight=boardBaseHeight();
 if(!boardBounds.width||!baseHeight)return;
 const minX=cardBounds.width/2/boardBounds.width*100,minY=cardBounds.height/2/baseHeight*100;
 const x=Math.max(minX,Math.min(100-minX,(event.clientX-boardBounds.left-drag.offsetX)/boardBounds.width*100));
 const y=Math.max(minY,(event.clientY-boardBounds.top-drag.offsetY)/baseHeight*100);
 drag.moved=true;
 setEquipmentCardPosition(drag.id,x,y);
});
function finishEquipmentCardDrag(event){
 const drag=activeEquipmentCardDrag;
 if(!drag||drag.pointerId!==event.pointerId)return;
 activeEquipmentCardDrag=null;
 if(drag.handle.hasPointerCapture(event.pointerId))drag.handle.releasePointerCapture(event.pointerId);
 if(drag.moved)save();
}
equipmentBoard.addEventListener('pointerup',finishEquipmentCardDrag);
equipmentBoard.addEventListener('pointercancel',finishEquipmentCardDrag);
equipmentBoard.addEventListener('keydown',event=>{
 const handle=event.target.closest('[data-drag-equipment-card]');
 if(!equipmentLayoutEditing||!handle)return;
 const direction=ARROW_STEPS[event.key];
 if(!direction)return;
 event.preventDefault();
 const card=handle.closest('.equipment-slot-card'),cardBounds=card.getBoundingClientRect(),boardBounds=equipmentBoard.getBoundingClientRect();
 // A card stays whole inside the board.
 const minX=cardBounds.width/2/boardBounds.width*100,minY=cardBounds.height/2/boardBaseHeight()*100,step=event.shiftKey?5:1;
 const position=getEquipmentCards().find(item=>item.id===card.dataset.equipmentCard)?.cardPosition;
 if(!position)return;
 const x=position.x+direction[0]*step,y=position.y+direction[1]*step;
 setEquipmentCardPosition(card.dataset.equipmentCard,clamp(x,minX,100-minX),clamp(y,minY,100-minY));
 save();
});

// The names of the parts of a card follow its label while it is typed.
function typeEquipmentCardLabel(id,field){
 const {labels,customCards}=state.equipmentLayout,customCard=customCards.find(card=>card.id===id);
 const slot=EQUIPMENT_SLOTS.find(item=>item.id===id);
 if(!customCard&&!slot)return;
 const label=field.value.slice(0,40),name=label.trim()||slot?.label||'Equipment';
 if(customCard)customCard.label=label;
 else if(label.trim()&&label.trim()!==slot.label)labels[id]=label.trim();
 else delete labels[id];
 const card=field.closest('.equipment-slot-card');
 const describe=(element,text)=>element?.setAttribute('aria-label',text);
 const socket=document.querySelector(`[data-equipment-socket="${id}"]`);
 describe(socket,`Move ${name} equipment node`);
 if(socket)socket.title=`${name} · drag to reposition`;
 describe(card.querySelector('[data-remove-equipment-card]'),`Remove ${name} card`);
 describe(card.querySelector('[data-drag-equipment-card]'),`Move ${name} card; use arrow keys to position`);
 renderCustomEquipmentInventory();
 save();
}
function selectEquipmentSilhouette(id){
 if(!EQUIPMENT_SILHOUETTES.some(item=>item.id===id))return;
 state.equipmentLayout.silhouetteId=id;
 renderEquipment();save();
 document.querySelector(`[data-select-equipment-silhouette="${id}"]`)?.focus();
}
// A new socket is one more Accessory, on the side that has the fewest.
function addEquipmentSocket(){
 const {customCards}=state.equipmentLayout,index=customCards.length,id=createEquipmentCardId();
 const cards=getEquipmentCards(),leftCount=cards.filter(card=>card.side==='left').length;
 customCards.push({
  id,label:'Extra Accessory',category:'accessory',item:'',x:index%2===0?38:62,y:Math.min(90,34+Math.floor(index/2)*12),
  side:leftCount<=cards.length-leftCount?'left':'right'
 });
 state.equipmentLoadout[id]=null;
 renderEquipment();save();
 document.querySelector(`[data-equipment-card-label="${id}"]`)?.focus();
}
// A category of the player is known by the id of its first socket: when that one leaves, the next one takes its place.
function leaveCategory(socket){
 const {customCards}=state.equipmentLayout,isOwn=socket.category===socket.id;
 const heir=isOwn&&customCards.find(other=>other!==socket&&other.category===socket.id);
 if(!heir)return;
 customCards.filter(({category})=>category===socket.id).forEach(other=>{other.category=heir.id;});
 state.equipmentCards.filter(({categoryId})=>categoryId===socket.id).forEach(card=>{card.categoryId=heir.id;});
}
/* Puts a socket of the player in another category, or in its own (its id). The cards of a category left without any socket follow it.
 * Otherwise, the one that the socket holds goes back to the bag. */
function changeSocketCategory(id,{value}){
 const socket=state.equipmentLayout.customCards.find(card=>card.id===id);
 if(!socket||socket.category===value)return;
 leaveCategory(socket);
 const left=socket.category;
 socket.category=value;
 if(getEquipmentCards().some(({category})=>category===left))state.equipmentLoadout[id]=null;
 else state.equipmentCards.filter(({categoryId})=>categoryId===left).forEach(card=>{card.categoryId=value;});
 refreshEquipmentEffects();
 document.querySelector(`[data-socket-category="${id}"]`)?.focus();
}
// Why a socket can't be removed, or an empty text.
function socketRemovalRefusal(id,slot,customCard){
 const own=customCard?.category||id,isLast=!getEquipmentCards().some(card=>card.id!==id&&card.category===own);
 const count=isLast?state.equipmentCards.filter(card=>card.categoryId===own).length:0;
 if(slot?state.equipmentSlots[id]:customCard?.item){
  return 'This socket contains legacy equipment that is waiting to be migrated. Delete some equipment cards and reload before removing this socket.';
 }
 const category=slot?.label||customCard?.label||'this';
 if(count)return `Move or delete all ${count} card${count===1?'':'s'} in ${category} category before removing this socket.`;
 return getEquipmentCards().length<=1?'At least one equipment socket must remain visible.':'';
}
// A socket of the book is only hidden, and can be restored.
function removeEquipmentSocket(id){
 const layout=state.equipmentLayout,slot=EQUIPMENT_SLOTS.find(item=>item.id===id);
 const customCard=layout.customCards.find(card=>card.id===id);
 const refusal=socketRemovalRefusal(id,slot,customCard);
 if(refusal){alert(refusal);return;}
 if(slot){
  state.equipmentSlots[id]='';
  layout.hiddenSlots=[...new Set([...layout.hiddenSlots,id])];
  delete layout.labels[id];
  delete layout.positions[id];
 }else{
  if(customCard)leaveCategory(customCard);
  layout.customCards=layout.customCards.filter(card=>card!==customCard);
 }
 delete state.equipmentLoadout[id];
 delete layout.cardPositions[id];
 renderEquipment();save();
}
onAction('click',{
 toggleEquipmentEditor:()=>{equipmentLayoutEditing=!equipmentLayoutEditing;renderEquipment();},
 selectEquipmentSilhouette,
 addEquipmentCard:addEquipmentSocket,
 removeEquipmentCard:removeEquipmentSocket,
 restoreEquipmentSlots:()=>{state.equipmentLayout.hiddenSlots=[];renderEquipment();save();}
});
onAction('input',{equipmentCardLabel:typeEquipmentCardLabel});
onAction('change',{socketCategory:changeSocketCategory});
