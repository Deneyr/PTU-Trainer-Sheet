// The icons of the Skills, the Edges, the General Features and the gear, from game-icons.net (data/icons.yaml, assets/icons/icons.js).

// The name of the icon of an element, by its id. group: skills, edges, edgeCategories, features, featureCategories, gear, weapons or
// gearCategories.
function iconName(group,id){return window.PTU_ICONS?.[group]?.[id]||'';}
// It takes the colour of the text around it, and is only for show: what it stands for is always written beside it.
function gameIcon(name){
 return name?`<svg class="game-icon" viewBox="0 0 512 512" aria-hidden="true"><use href="#icon-${name}"></use></svg>`:'';
}
// Every drawing, once in the page: gameIcon() points to it, so that a list drawn again stays short.
function drawIconSheet(){
 const symbols=Object.entries(window.PTU_ICONS.drawings)
  .map(([name,drawing])=>`<symbol id="icon-${name}" viewBox="0 0 512 512"><path fill="currentColor" d="${drawing}"/></symbol>`);
 document.body.insertAdjacentHTML('beforeend',`<svg hidden aria-hidden="true">${symbols.join('')}</svg>`);
}
