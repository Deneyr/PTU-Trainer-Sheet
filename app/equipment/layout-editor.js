// EDIT LAYOUT: moves the sockets and their cards on the board, with a pointer or the arrow keys.
function setEquipmentNodePosition(id,x,y){
 const position={x:Math.round(clampEquipmentCoordinate(x,50)*10)/10,y:Math.round(clampEquipmentCoordinate(y,50)*10)/10};
 const customCard=state.equipmentLayout.customCards.find(card=>card.id===id);
 if(customCard){customCard.x=position.x;customCard.y=position.y;}
 else if(EQUIPMENT_SLOTS.some(slot=>slot.id===id))state.equipmentLayout.positions[id]=position;
 const node=document.querySelector(`[data-equipment-socket="${id}"]`);
 if(node){node.style.setProperty('--socket-x',`${position.x}%`);node.style.setProperty('--socket-y',`${position.y}%`);}
 requestAnimationFrame(renderEquipmentConnectors);
}
function setEquipmentCardPosition(id,x,y){
 const position={x:Math.round(clampEquipmentCoordinate(x,50)*10)/10,y:Math.round(clampEquipmentCardY(y,50)*10)/10};
 state.equipmentLayout.cardPositions[id]=position;
 const card=document.querySelector(`[data-equipment-card="${id}"]`);
 if(card){card.classList.add('is-positioned');card.style.setProperty('--card-x',`${position.x}%`);card.style.setProperty('--card-y',`${position.y}%`);}
 const baseHeight=Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));
 if(Number.isFinite(baseHeight))updateEquipmentBoardHeight(getEquipmentCards(),baseHeight);
 requestAnimationFrame(renderEquipmentConnectors);
}
let activeEquipmentSocketDrag=null;
const equipmentSockets=$('equipmentSockets'),equipmentSilhouetteWrap=$('equipmentSilhouetteWrap');
equipmentSockets.addEventListener('pointerdown',event=>{
 const node=event.target.closest('[data-equipment-socket]');
 if(!equipmentLayoutEditing||!node||event.button!==0)return;
 const bounds=node.getBoundingClientRect();
 activeEquipmentSocketDrag={id:node.dataset.equipmentSocket,pointerId:event.pointerId,offsetX:event.clientX-bounds.left-bounds.width/2,offsetY:event.clientY-bounds.top-bounds.height/2,moved:false,node};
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
 const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 const direction=directions[event.key];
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
 const card=handle.closest('.equipment-slot-card'),bounds=card.getBoundingClientRect();
 activeEquipmentCardDrag={id:card.dataset.equipmentCard,pointerId:event.pointerId,offsetX:event.clientX-bounds.left-bounds.width/2,offsetY:event.clientY-bounds.top-bounds.height/2,card,handle,moved:false};
 handle.setPointerCapture(event.pointerId);
 event.preventDefault();
});
equipmentBoard.addEventListener('pointermove',event=>{
 const drag=activeEquipmentCardDrag;
 if(!drag||drag.pointerId!==event.pointerId)return;
 const boardBounds=equipmentBoard.getBoundingClientRect(),cardBounds=drag.card.getBoundingClientRect();
 const baseHeight=Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));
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
 const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},direction=directions[event.key];
 if(!direction)return;
 event.preventDefault();
 const card=handle.closest('.equipment-slot-card'),cardBounds=card.getBoundingClientRect(),boardBounds=equipmentBoard.getBoundingClientRect();
 const baseHeight=Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));
 const minX=cardBounds.width/2/boardBounds.width*100,minY=cardBounds.height/2/baseHeight*100,step=event.shiftKey?5:1;
 const position=getEquipmentCards().find(item=>item.id===card.dataset.equipmentCard)?.cardPosition;
 if(!position)return;
 const x=position.x+direction[0]*step,y=position.y+direction[1]*step;
 setEquipmentCardPosition(card.dataset.equipmentCard,Math.max(minX,Math.min(100-minX,x)),Math.max(minY,Math.min(100-minY,y)));
 save();
});
