/* The cards of the Moves and Abilities, the same for the Trainer and its Pokémon, and in the list to choose from. A card has the same
 * places everywhere; who shows it only gives what is its own: where the element comes from, the figures of its user, its buttons. */

// The icon of a drawing of index.html: ability, move, written, or a class of Moves.
function cardIcon(name){return `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#card-icon-${name}"/></svg>`;}
function typeBadge(type){
 return `<span class="card-badge ${typeClass(type)}" role="img" aria-label="${esc(type)}" title="${esc(type)}">${typePicture(type)}</span>`;
}
function drawnBadge(name){return `<span class="card-badge is-drawn" aria-hidden="true">${cardIcon(name)}</span>`;}
// Physical, Special or Status. The few Static Moves have the icon of Status.
function moveClassMark(name){
 if(!name)return '';
 const icon=['Physical','Special'].includes(name)?name.toLowerCase():'status';
 return `<span class="card-class">${cardIcon(icon)}${esc(name)}</span>`;
}
// Its Damage Base, the figure that stands out on the card of a Move, with its dice (Core p. 237).
function moveDamage({damageBase,stab}){
 if(typeof damageBase!=='number')return '';
 const dice=window.PTU_CATALOG.damageChart?.[damageBase]?.dice||'';
 return `<div class="card-damage"><b><small>DB</small> ${damageBase}</b><span>${dice}${stab?' <em>STAB</em>':''}</span></div>`;
}

/* A card: the head, the lines of the element, then its foot. In html, already escaped: badge, name, facts (under the name), damage (on the
 * right), body, link (after the origin) and action (its buttons). ac, range and origin are texts. isRow: a line of a list, more
 * compact. isKnown: the Pokémon has it already. */
function cardMarkup({badge,name,facts=[],damage='',body='',ac='',range='',origin='',link='',action='',look='',isRow=false,isKnown=false}){
 const tag=isRow?'li':'article',source=dotted(origin&&esc(origin),link),shown=facts.filter(Boolean).join('');
 const foot=(ac?`<span>AC <b>${esc(ac)}</b></span>`:'')+(range?`<span>${esc(range)}</span>`:'')
  +(source?`<span class="card-origin">${source}</span>`:'');
 return `<${tag} class="${classNames('element-card',isRow&&'is-row',isKnown&&'is-known',look)}"><div class="card-head">${badge}`
  +`<div class="card-title-block"><div class="card-name">${name}</div>${shown?`<div class="card-facts">${shown}</div>`:''}</div>${damage}</div>`
  +`${body?`<div class="card-body">${body}</div>`:''}${foot?`<div class="card-foot">${foot}</div>`:''}${action}</${tag}>`;
}
function cardFact(text){return text?`<span>${esc(text)}</span>`:'';}
/* The card of a Move, with the figures of its user: ac, damageBase and stab replace those of the catalogue. A Move without a Type, such
 * as the attacks of an Arcane Weapon, has a neutral icon. place: what cardMarkup() takes besides. */
function moveCard(move,place){
 const {type,damageClass,frequency,ac,range}=move;
 return cardMarkup({
  badge:type?typeBadge(type):drawnBadge('move'),look:type?typeClass(type):'',facts:[moveClassMark(damageClass),cardFact(frequency)],
  damage:moveDamage(move),ac,range,...place
 });
}
// The card of an Ability. tier: Basic, Advanced or High, for a Pokémon.
function abilityCard(ability,{tier='',...place}){
 const line=(label,text)=>text?`<p><b>${label}</b> ${esc(text)}</p>`:'',effect=rulesText(ability);
 return cardMarkup({
  badge:drawnBadge('ability'),facts:[cardFact(tier),cardFact(ability?.activation)],range:ability?.range,
  body:line('Trigger',ability?.trigger)+line('Target',ability?.target)+(effect?`<p class="card-effect">${esc(effect)}</p>`:''),...place
 });
}
