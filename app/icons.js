// The icons of the Skills, the Edges, the Features, the Classes and the gear, from game-icons.net (data/icons.yaml, assets/icons/icons.js).

// The name of the icon of an element, by its id. group: one of those of data/icons.yaml, such as skills or edgeCategories.
function iconName(group,id){return window.PTU_ICONS?.[group]?.[id]||'';}
// It takes the colour of the text around it, unless the styles paint it, and is only for show: what it stands for is always written beside it.
function gameIcon(name){
 drawOnce(name);
 return name?`<svg class="game-icon" viewBox="0 0 512 512" aria-hidden="true"><use href="#icon-${name}"></use></svg>`:'';
}
// A picture over the icon that shows when it can't be loaded, or when there is none. isOwn: a picture of the player.
function pictureOverIcon(url,icon,isOwn=false){
 const look=classNames('gear-picture',isOwn&&'is-own'),attributes='alt="" decoding="sync" draggable="false" referrerpolicy="no-referrer"';
 return (url&&!missingPictures.has(url)?`<img class="${look}" src="${esc(url)}" ${attributes}>`:'')+gameIcon(icon);
}
/* Each drawing is once in the page, and gameIcon() points to it, so that a list drawn again stays short. It is only added the first time
 * it is used: there are hundreds, and adding them all would slow the start of the page. Without a sheet, as in the tests, there is none. */
function drawOnce(name){
 const {sheet}=drawOnce,drawing=window.PTU_ICONS?.drawings[name];
 if(!sheet||!drawing||sheet.drawn.has(name))return;
 sheet.drawn.add(name);
 sheet.element.insertAdjacentHTML('beforeend',`<symbol id="icon-${name}" viewBox="0 0 512 512"><path d="${drawing}"/></symbol>`);
}
// The states of the Class trees whose icons are painted by a gradient, with `fill:url(#paint-…)` in the styles.
const ICON_PAINTS=['gold','teal','violet','red','slate'];
function addIconSheet(){
 const paints=ICON_PAINTS.map(name=>`<linearGradient id="paint-${name}" class="icon-paint-${name}" x2="0" y2="1">
  <stop offset="0"/><stop offset="1"/></linearGradient>`);
 // A gradient of a hidden drawing isn't painted everywhere, so this one is only without size.
 document.body.insertAdjacentHTML('beforeend',`<svg id="iconSheet" hidden aria-hidden="true"></svg>
  <svg class="icon-paints" width="0" height="0" aria-hidden="true"><defs>${paints.join('')}</defs></svg>`);
 drawOnce.sheet={element:$('iconSheet'),drawn:new Set()};
}
