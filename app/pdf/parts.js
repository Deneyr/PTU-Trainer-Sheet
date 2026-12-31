/* The parts that the pages of the PDF share. Its styles are in pdf.css: the document is a page of its own (app/pdf/layout.js), which
 * doesn't know those of the sheet. */

// The colour of a Type, read once from the styles of the sheet, where it is written.
const typeHues=new Map();
function typeHue(type){
 if(!typeHues.has(type)){
  const probe=document.body.appendChild(document.createElement('i'));
  probe.className=typeClass(type);
  typeHues.set(type,getComputedStyle(probe).getPropertyValue('--type').trim());
  probe.remove();
 }
 return typeHues.get(type);
}
// The attribute that gives an element the colour of a Type.
function inTypeHue(type){return `style="--type:${typeHue(type)}"`;}

// A new Trainer has no name yet.
function trainerTitle(){return String(state.name||'').trim()||'Trainer';}

/* Free texts, whose lines are kept. A long one is cut in pieces, so that it can go on to the next column or page: after a sentence, or
 * else between two words, or else anywhere. */
const PDF_PIECE=600;
const PDF_PIECES=new RegExp(['[.!?…](?=\\s|$)','(?=\\s|$)',''].map(end=>`[^]{1,${PDF_PIECE}}${end}`).join('|'),'g');
function textPieces(text){
 const lines=String(text||'').split('\n').flatMap(line=>line.trim().match(PDF_PIECES)||[]).map(line=>line.trim()),pieces=[];
 for(const line of lines){
  const last=pieces.at(-1);
  if(last&&last.length+line.length<PDF_PIECE)pieces[pieces.length-1]=`${last}\n${line}`;else pieces.push(line);
 }
 return pieces;
}
// The Ranks of a Feature are written after a » in the books.
function pdfRules(text){return esc(String(text||'').trim()).replace(/\s*»\s*/g,'<br><i class="mark">▸</i> ').replace(/\n+/g,'<br>');}

function pdfText(text){return `<p class="more">${esc(text)}</p>`;}
function pdfTitle(text){return `<h2 class="title">${esc(text)}</h2>`;}
function pdfChip(text,detail='',look=''){
 return `<span class="${classNames('chip',look)}">${esc(text)}${detail?` <b>${esc(detail)}</b>`:''}</span>`;
}
// Items in rows of `count`, so that those of a row have the same height and a page never cuts one.
function pdfRows(items,count){
 const rows=Array.from({length:Math.ceil(items.length/count)},(_,row)=>items.slice(row*count,(row+1)*count));
 return rows.map(row=>`<div class="row" style="--count:${count}">${row.join('')}</div>`);
}
// A name on the left and its value on the right.
function pdfFact(name,value){return `<div class="fact"><span>${esc(name)}</span><b>${esc(value)}</b></div>`;}
function pdfTypeTag(type){return `<span class="type" ${inTypeHue(type)}>${typeIcon(type)}${esc(type)}</span>`;}
// A name of any length in a place of fixed size: its text is as large as this place lets it be, up to `size` (fitTexts()).
function pdfFitted(look,text,size){return `<div class="${look}" data-fit="${size}">${esc(text)}</div>`;}

/* A picture in its place, over what stands there when none can be loaded. addresses: from the best one to the last resort. ground: the
 * height, in the page, where the lowest point of what it shows must stand. */
function pdfPicture(addresses,behind,look,ground=0){
 const list=esc(JSON.stringify([...new Set(addresses)].filter(Boolean)));
 return `<div class="${look} picture" data-picture="${list}"${ground?` data-ground="${ground}"`:''}>${behind}</div>`;
}
/* The addresses of a Pokémon: the picture of its player, else the illustration, which only exists in the usual colours, else the
 * pictures of the sheet. */
function pokemonPictures({pokemon,species,form}){
 const {sprites}=rulesCatalog,options={shiny:pokemon.shiny,form:form?.name},{spriteUrl,artworkUrl}=pokemonEngine;
 return [
  pokemon.image,!pokemon.shiny&&artworkUrl(sprites,species?.id,form?.name),
  spriteUrl(sprites,species?.id,options),spriteUrl(sprites,species?.id,{...options,small:true})
 ];
}
function pdfPokemonPicture(view,look,ground){
 return `<div ${inTypeHue(view.types[0])}>${pdfPicture(pokemonPictures(view),typeIcon(view.types[0]),look,ground)}</div>`;
}
// The image behind a page or a card. type: the scenery of a Type, the large one or the small one.
function pdfScene(address,look='scene'){return `<div class="${look}" data-scene="${esc(address)}"></div>`;}
function typeSceneUrl(type,isLarge=true){return `assets/types/${isLarge?'panel/':''}${(type||'Normal').toLowerCase()}.webp`;}

// The head of a page: its title, a line above it, and a very large word behind.
function pdfHead(title,line='',ghost=title.split(' ')[0]){
 return `<div class="ghost">${esc(ghost)}</div><header class="head"><p class="label">${esc(line)}</p>${pdfFitted('head-title',title,66)}</header>`;
}

// ---------- Moves and Abilities

function pdfMove(move,{name=move.name,origin='',details=''}={}){
 const {type,damageClass,frequency,ac,range,damageBase,stab}=move,dice=window.PTU_CATALOG.damageChart?.[damageBase]?.dice;
 const effect=/^none\.?$/i.test(move.effect||'')?'':move.effect,hasDamage=typeof damageBase==='number';
 const damage=hasDamage?`<div class="move-damage">DB ${damageBase}<small>${esc(dotted(dice,stab&&'STAB'))}</small></div>`:'';
 const facts=[dotted(type,damageClass,frequency,ac&&`AC ${ac}`),range].filter(Boolean).map(line=>`<p class="move-facts">${esc(line)}</p>`).join('');
 return `<article class="move" ${type?inTypeHue(type):''}>${damage}<h3>${esc(name)}</h3>${facts}`
  +`<p>${pdfRules([effect,details].filter(Boolean).join('\n'))}</p>${origin?`<p class="origin">${esc(origin)}</p>`:''}</article>`;
}
function pdfAbility(ability,{name=ability?.name,origin=''}={}){
 const line=(label,text)=>text?`<b>${label}</b> ${esc(text.replace(/\.?$/,'.'))} `:'';
 return `<article class="ability"><h3>${esc(name)} <small>${esc(ability?.activation||'')}</small></h3>
  <p>${line('Trigger:',ability?.trigger)}${line('Target:',ability?.target)}${pdfRules(rulesText(ability))}</p>
  ${origin?`<p class="origin">${esc(origin)}</p>`:''}</article>`;
}