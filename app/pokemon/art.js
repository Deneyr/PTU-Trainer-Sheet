// How a Pokémon looks: its pictures, the colours, icons and sceneries of its Types, and its marks.
function typeClass(type){return `type-${esc(type||'Normal').toLowerCase()}`;}
function typeIcon(type){
 return `<svg class="type-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#type-icon-${esc(type||'Normal').toLowerCase()}"/></svg>`;
}
// Picture of a Pokémon over the icon of its first Type, which shows when there is none. Pictures come from another site (data/sprites.yaml).
const missingPictures=new Set();
function speciesArt(id,type,{shiny=false,small=false,image='',form=''}={}){
 // The large picture and the small one take the place of each other when one can't be loaded.
 const {sprites}=rulesCatalog,address=size=>pokemonEngine.spriteUrl(sprites,id,{shiny,small:size,form});
 const isNew=(link,index,list)=>link&&list.indexOf(link)===index&&!missingPictures.has(link);
 const [url,next='']=(image?[image]:[address(small),address(!small)]).filter(isNew);
 if(!url)return typeIcon(type);
 // The small pictures are framed so that each Pokémon fills its place.
 const fit=!image&&url===address(true)&&url!==address(false)&&pokemonEngine.spriteFit(sprites,id,form);
 const place=fit?` style="transform:translate(${fit.x.toFixed(1)}%,${fit.y.toFixed(1)}%) scale(${fit.scale.toFixed(3)})"`:'';
 const after=`${next?` data-next-picture="${esc(next)}"`:''}${place} decoding="sync" draggable="false" referrerpolicy="no-referrer"`;
 return `<img class="pokemon-sprite" src="${esc(url)}" alt=""${after}>${typeIcon(type)}`;
}
function pokemonArt({pokemon,species,types,form},small=false){
 return speciesArt(species?.id,types[0],{shiny:pokemon.shiny,small,image:pokemon.image,form:form?.name});
}
// The scenery behind a Pokémon: that of its first Type, which fades into that of the second one.
function typeScenery(types){
 const layer=(type,index)=>`<span class="type-scenery ${typeClass(type)} ${index?'is-second':''}" aria-hidden="true"></span>`;
 return types.slice(0,2).map(layer).join('');
}
// The softer scenery of a panel, which fades out along the other diagonal.
function panelScenery(types){return `<span class="panel-scenery" aria-hidden="true">${typeScenery(types)}</span>`;}
// The round icon of a Type, over the drawing of the sheet, which shows when the picture can't be loaded. See data/sprites.yaml.
function typePicture(type){
 const url=pokemonEngine.typeIconUrl(rulesCatalog.sprites,type),isShown=url&&!missingPictures.has(url);
 const picture=isShown?`<img class="type-picture" src="${esc(url)}" alt="" decoding="sync" draggable="false" referrerpolicy="no-referrer">`:'';
 return picture+typeIcon(type);
}
function pokemonTypeTag(type){
 return `<span class="pokemon-type-tag ${typeClass(type)}"><span class="type-symbol">${typePicture(type)}</span>${esc(type)}</span>`;
}
function genderMark({gender}){
 return gender?` <i class="gender-mark is-${gender.toLowerCase()}" role="img" aria-label="${gender}">${gender==='Male'?'♂':'♀'}</i>`:'';
}
function formMark({form}){return form?`<em class="form-mark">${esc(form.name.replace('Mega Evolution','Mega'))}</em>`:'';}
function shinyMark({shiny}){return shiny?' <i class="shiny-mark" role="img" aria-label="Shiny">✦</i>':'';}

// A picture that can't be loaded leaves its place to the next one, or to the drawing under it: that of the Type, or the icon of the item.
document.addEventListener('error',({target})=>{
 if(!(target instanceof HTMLImageElement)||!target.matches('.pokemon-sprite,.type-picture,.gear-picture'))return;
 missingPictures.add(target.getAttribute('src'));
 const {nextPicture}=target.dataset;
 if(nextPicture){
  target.removeAttribute('data-next-picture');
  target.removeAttribute('style');
  target.src=nextPicture;
 }else target.remove();
},true);
