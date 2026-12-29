// The lines from the cards of the board to their round sockets on the silhouette, in the colour of the category. Loaded before board.js,
// which can draw them again as soon as it watches the size of the board.

function svgElement(name,attributes){
 const element=document.createElementNS('http://www.w3.org/2000/svg',name);
 Object.entries(attributes).forEach(([key,value])=>element.setAttribute(key,String(value)));
 return element;
}
const CONNECTOR_DIRECTIONS={right:[1,0],left:[-1,0],bottom:[0,1],top:[0,-1]};
// The side of a card its line leaves from: the one beside the socket, unless there is no room there for a line.
function connectorSide(card,node){
 const room=12,x=node.left+node.width/2;
 if(x>card.right+room)return 'right';
 if(x<card.left-room)return 'left';
 return node.top+node.height/2>=card.top+card.height/2?'bottom':'top';
}
/* The curve from a card to its socket, in the coordinates of the board, whose top left corner is origin. It goes straight out of the side
 * of the card, and ends the same way on the edge of the socket. */
function connectorCurve(card,node,origin){
 const cardSide=connectorSide(card,node),[dx,dy]=CONNECTOR_DIRECTIONS[cardSide],radius=Math.min(node.width,node.height)/2;
 const startX=({right:card.right,left:card.left}[cardSide]??card.left+card.width/2)-origin.left;
 const startY=({bottom:card.bottom,top:card.top}[cardSide]??card.top+card.height/2)-origin.top;
 const endX=node.left+node.width/2-dx*radius-origin.left,endY=node.top+node.height/2-dy*radius-origin.top;
 const pull=Math.max(18,Math.hypot(endX-startX,endY-startY)*.42);
 const controls=`${startX+dx*pull} ${startY+dy*pull}, ${endX-dx*pull} ${endY-dy*pull}`;
 return {cardSide,start:[startX,startY],end:[endX,endY],path:`M ${startX} ${startY} C ${controls}, ${endX} ${endY}`};
}
/* On a phone, the silhouette stands under the cards: a line goes down between the two columns, in a lane of its own, then to its socket.
 * lane: {x, bottom}, where bottom is the end of the lowest card. */
function laneCurve(card,node,origin,{x,bottom}){
 const cardSide=x+origin.left>card.left+card.width/2?'right':'left',[dx]=CONNECTOR_DIRECTIONS[cardSide],turn=5;
 const startX=card[cardSide]-origin.left,startY=card.top+card.height/2-origin.top;
 const endX=node.left+node.width/2-origin.left,endY=node.top-origin.top;
 const down=`M ${startX} ${startY} H ${x-dx*turn} Q ${x} ${startY} ${x} ${startY+turn} V ${bottom}`;
 return {cardSide,start:[startX,startY],end:[endX,endY],path:`${down} C ${x} ${bottom+60}, ${endX} ${bottom+30}, ${endX} ${endY}`};
}
// The lanes of the cards of a phone that the player hasn't moved: card id → lane. The highest card has the one nearest the middle.
function connectorLanes(slots,cards,origin){
 const lanes=new Map(),bottom=Math.max(...[...cards.values()].map(card=>card.bottom))-origin.top+4,middle=origin.width/2;
 for(const side of ['left','right']){
  const own=slots.filter(slot=>slot.side===side&&!slot.isPositioned&&cards.has(slot.id));
  if(!own.length)continue;
  const card=cards.get(own[0].id),room=side==='left'?middle-(card.right-origin.left):card.left-origin.left-middle;
  // The room that the ends of the lines leave on the edge of the cards.
  const step=Math.min(5.2,Math.max(1,(room-14)/own.length));
  own.forEach(({id},index)=>lanes.set(id,{x:middle+(side==='left'?-1:1)*(3+index*step),bottom}));
 }
 return lanes;
}
// The plug between a card and its line: wide on the edge of the card, narrow on the side of the line.
function connectorPlug([x,y],side){
 const [dx,dy]=CONNECTOR_DIRECTIONS[side],corner=(out,along)=>`${x+dx*out+dy*along} ${y+dy*out+dx*along}`;
 return `M ${corner(0,-13)} L ${corner(5,-8)} L ${corner(5,8)} L ${corner(0,13)} Z`;
}
function connectorMarkup(slot,{cardSide,start,path}){
 const isSelected=slot.id===selectedEquipmentSlotId,isEquipped=!!String(slot.item||'').trim();
 const look=classNames('equipment-connector',`tone-${gearTone(slot.category)}`,isEquipped&&'is-equipped',isSelected&&'is-selected');
 const group=svgElement('g',{class:look,'data-equipment-link':slot.id});
 group.append(
  svgElement('path',{class:'equipment-connector-halo',d:path}),
  svgElement('path',{class:'equipment-connector-plug',d:connectorPlug(start,cardSide)}),
  svgElement('path',{class:'equipment-connector-line',d:path})
 );
 return group;
}
function renderEquipmentConnectors(){
 const svg=$('equipmentConnectors'),bounds=svg?.getBoundingClientRect();
 if(!bounds?.width||!bounds.height)return;
 svg.setAttribute('viewBox',`0 0 ${bounds.width} ${bounds.height}`);
 const slots=getEquipmentCards(),element=(kind,id)=>document.querySelector(`[data-equipment-${kind}="${id}"]`);
 const drawn=slots.filter(({id})=>element('card',id)&&element('socket',id));
 const cards=new Map(drawn.map(({id})=>[id,element('card',id).getBoundingClientRect()]));
 const lanes=equipmentLayoutMobile&&drawn.length?connectorLanes(drawn,cards,bounds):new Map();
 const curves=drawn.map(({id})=>{
  const card=cards.get(id),node=element('socket',id).getBoundingClientRect(),lane=lanes.get(id);
  return lane?laneCurve(card,node,bounds,lane):connectorCurve(card,node,bounds);
 });
 // The card is lit on the side its line starts from.
 drawn.forEach(({id},index)=>{element('card',id).dataset.linkEdge=curves[index].cardSide;});
 svg.replaceChildren(...drawn.map((slot,index)=>connectorMarkup(slot,curves[index])));
}
