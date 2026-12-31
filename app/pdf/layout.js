/* The PDF is a document of its own, in a frame outside the screen, that the browser prints. It is made of chapters:
 *   look    the class of its first page
 *   hero    html of what is always at the same place on its first page
 *   top     where the rest starts on it, in pixels
 *   sides   cards beside the hero, on the left and on the right in turn, as long as there is room
 *   areas   what follows, one under the other: {columns, items}, where items are the html of single elements
 *   title   the head of the pages that continue it
 * What doesn't fit goes on to a new page, so that nothing is ever cut. */
const PDF_CONTINUED_TOP=136;
const PDF_ROUNDING=1;

function nodesOf(html){
 const template=document.createElement('template');
 template.innerHTML=html;
 return [...template.content.children];
}

// ---------- The frame

// The icons are drawings that the pages point to: they need their own copy, made once the pages are written.
function iconDrawings(){return [...document.querySelectorAll('.icon-sprite,#iconSheet')].map(sheet=>sheet.outerHTML).join('');}
async function openPdfFrame(){
 const frame=document.createElement('iframe');
 frame.className='pdf-frame';
 frame.setAttribute('aria-hidden','true');
 frame.tabIndex=-1;
 const isLoaded=new Promise(done=>frame.addEventListener('load',done,{once:true}));
 frame.srcdoc='<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="pdf.css"></head><body></body></html>';
 document.body.append(frame);
 await isLoaded;
 // A text is measured with its own font.
 const {fonts}=frame.contentDocument;
 await Promise.all(['500','700','italic 700','italic 800'].map(face=>fonts.load(`${face} 16px "Barlow Condensed"`).catch(()=>{})));
 return frame;
}

// ---------- The pages

function addPdfPage(body,{look='',hue='',top,html}){
 const [page]=nodesOf(`<section class="${classNames('page',look)}">${html}<div class="flow" style="top:${top}px"></div></section>`);
 if(hue)page.style.setProperty('--gold',hue);
 body.append(page);
 return page;
}
/* When a slightly smaller text saves a page, it is used: a page that only holds the last two lines of a chapter is a waste. */
const PDF_SCALES=[1,.93,.86];
function layChapter(body,chapter){
 let kept=[];
 for(const scale of PDF_SCALES){
  const pages=layPages(body,chapter,scale),isBetter=!kept.length||pages.length<kept.length;
  (isBetter?kept:pages).forEach(page=>page.remove());
  if(isBetter)kept=pages;
  if(kept.length===1)return;
 }
}
// The pages of a chapter, with the text of its areas at this scale.
function layPages(body,chapter,scale){
 const {look,hue,hero,title,top}=chapter,first=addPdfPage(body,{look,hue,top,html:hero}),pages=[first];
 const spilt=laySides(first,chapter.sides||[]);
 const areas=[...(spilt.length?[{columns:3,items:spilt}]:[]),...chapter.areas].filter(({items})=>items.length);
 const nextPage=()=>addPdfPage(body,{hue,top:PDF_CONTINUED_TOP,html:pdfHead(title,'Continued')});
 for(const area of areas){
  let nodes=area.items.flatMap(nodesOf);
  while(nodes.length){
   const left=layArea(pages.at(-1).querySelector('.flow'),area.columns,nodes,scale);
   if(left.length)pages.push(nextPage());
   nodes=left;
  }
 }
 return pages;
}
/* Adds as much of an area as the page can hold, and returns what is left. An element that is taller than a whole page would never fit:
 * alone on a page, it is accepted as it is. */
function layArea(flow,columns,nodes,scale){
 const isFresh=!flow.children.length,[area]=nodesOf(`<div class="area" style="--columns:${columns};zoom:${scale}"></div>`);
 flow.append(area);
 // A height below 0 would be ignored.
 const room=Math.max(0,flow.getBoundingClientRect().bottom-area.getBoundingClientRect().top);
 area.style.maxHeight=`${room/scale}px`;
 let count=0;
 while(count<nodes.length){
  area.append(nodes[count]);
  if(isOverfull(area)&&!(isFresh&&!count))break;
  count++;
 }
 if(count===nodes.length)return [];
 // A title stays with what follows it.
 while(count&&nodes[count-1].matches('.title'))count--;
 nodes.slice(count).forEach(node=>node.remove());
 if(!count)area.remove();
 return nodes.slice(count);
}
// What doesn't fit in the columns makes one more beside them.
function isOverfull(area){
 return area.offsetHeight<1||area.scrollWidth>area.clientWidth+PDF_ROUNDING||area.scrollHeight>area.clientHeight+PDF_ROUNDING;
}
// Returns the cards that have no room beside the hero.
function laySides(page,cards){
 const sides=[...page.querySelectorAll('.side')];
 return cards.filter((card,index)=>{
  const [node]=nodesOf(card);
  // The side whose turn it is, or else the other one.
  return !sides.length||![index%2,(index+1)%2].some(side=>{
   sides[side].append(node);
   const isIn=sides[side].scrollHeight<=sides[side].clientHeight+PDF_ROUNDING;
   if(!isIn)node.remove();
   return isIn;
  });
 });
}

// ---------- The finish

// Gives each text of variable length the largest size that its place can hold.
const SMALLEST_TEXT=7;
function fitTexts(body){
 for(const text of body.querySelectorAll('[data-fit]')){
  const holds=size=>{
   text.style.fontSize=`${size}px`;
   return text.scrollWidth<=text.clientWidth+PDF_ROUNDING&&text.scrollHeight<=text.clientHeight+PDF_ROUNDING;
  };
  let low=SMALLEST_TEXT,high=Number(text.dataset.fit);
  if(holds(high))continue;
  while(high-low>.5){
   const middle=(low+high)/2;
   if(holds(middle))low=middle;else high=middle;
  }
  holds(low);
 }
}
function addPageFeet(body){
 const label=dotted(trainerTitle(),`Level ${state.level}`);
 [...body.querySelectorAll('.page')].forEach((page,index)=>{
  // The cover ends with the Classes.
  if(page.matches('.cover'))return;
  page.append(...nodesOf(`<footer class="foot"><span>${esc(label)}</span><span>Pokémon Tabletop United 1.05</span>
   <b>${String(index+1).padStart(2,'0')}</b></footer>`));
 });
}