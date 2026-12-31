// The page of a Pokémon of the party in the PDF.

const POKEMON_GROUND=520;
// A bar of the Stats is full at the highest one, and never for less than this.
const LOWEST_FULL_STAT=25;

function pdfPokemonName({pokemon,name}){return pokemon.nickname||name;}
function pokemonChapter(view){
 const {pokemon,name,types,level}=view,learning=pokemonLearning(view),[first,second]=types,title=pdfPokemonName(view);
 const gender={Male:'♂',Female:'♀'}[pokemon.gender],form=view.form?.name.replace('Mega Evolution','Mega');
 const line=[pokemon.nickname&&name,form,gender,pokemon.shiny&&'✦ Shiny'].filter(Boolean).join('  ');
 const hero=`${pdfScene(typeSceneUrl(first),'scene is-mon')}${second?pdfScene(typeSceneUrl(second),'scene is-mon is-second'):''}
  <div class="mon-night"></div>${pdfFitted('mon-ghost',name.split(' ')[0],230)}<div class="mon-blade"></div><div class="mon-shadow"></div>
  ${pdfPokemonPicture(view,'mon-art',POKEMON_GROUND)}<p class="mon-line label">${esc(line)}</p>
  ${pdfFitted(classNames('mon-name',title.length>12&&'is-long'),title,title.length>12?46:104)}
  <div class="mon-types">${types.map(pdfTypeTag).join('')}</div><div class="mon-level"><p class="label">Level</p><b>${level}</b></div>
  <div class="mon-stats">${pokemonStatBars(view)}</div><div class="mon-badges">${pokemonBadges(view)}</div>`;
 return {look:'mon',hue:typeHue(first),hero,title,top:630,areas:pokemonAreas(view,learning)};
}
function pokemonStatBars({stats}){
 const highest=Math.max(LOWEST_FULL_STAT,...STAT_NAMES.map(stat=>stats[stat].total));
 return STAT_NAMES.map(stat=>{
  const {base,total}=stats[stat],own=Math.min(base,total);
  return `<div class="mon-stat"><span>${STAT_LABELS[stat]}</span><b>${total}</b><div><i style="width:${barPercent(own/highest)}"></i>`
   +`<i class="is-added" style="width:${barPercent((total-own)/highest)}"></i></div></div>`;
 }).join('');
}
function pokemonBadges({pokemon,hp,hpLimit,evasion,nature}){
 const figure=(label,value)=>`<div class="badge"><span>${label}</span><b>${value}</b></div>`;
 const words=(label,value)=>`<div class="badge"><span>${label}</span>${pdfFitted('badge-words',value||'—',20)}</div>`;
 return figure('Hit Points',`${hp}<small> / ${hpLimit}</small>`)+figure('Phys. ev.',`+${evasion.physical}`)+figure('Spec. ev.',`+${evasion.special}`)
  +figure('Speed ev.',`+${evasion.speed}`)+words('Nature',nature&&natureLabel(nature))+words('Held item',pokemon.heldItem);
}

// ---------- What it knows

function pokemonAreas(view,learning){
 const {pokemon,abilities}=view,{moves}=learning,group=(title,items)=>items.length?[pdfTitle(title),...items]:[];
 // A short list stays whole, in one column.
 const block=(title,items)=>items.length?[`<div class="block">${pdfTitle(title)}${items.join('')}</div>`]:[];
 const known=[
  ...moves.entries.map(({element,name})=>pdfMove(element?pokemonMove(element,view):{},{name:element?.name||name})),
  ...moves.created.map(({choice,element})=>pdfMove({},{name:choice,origin:`By ${element.name}`}))
 ];
 return [
  {columns:1,items:group('Moves',pdfRows(known,known.length>4?3:2))},
  {columns:3,items:[
   ...group('Abilities',abilities.map(entry=>pdfAbility(entry.element,{name:abilityName(entry),origin:entry.source?`By ${entry.source}`:''}))),
   ...block('Skills',learning.skills.map(({name,roll})=>pdfFact(name,roll))),...block('Capabilities',pokemonCapabilityMarkup(view,learning)),
   ...group('Poké Edges',pokemonEdgeLines(view,learning)),
   ...group('Features',view.uses.map(({element,name})=>pdfChip(element?.name||name))),
   ...group('Notes',textPieces(pokemon.notes).map(pdfText))
  ]}
 ];
}
function pokemonCapabilityMarkup({species},{capabilities}){
 const nameOf=id=>listElement('capability',{id})?.name||id;
 const figures=Object.entries(capabilities.figures).map(([id,value])=>pdfFact(nameOf(id),value));
 const special=link=>{
  const {capability=link,terrains,value}=link;
  return dotted(nameOf(capability)+(terrains?` (${terrains.join(', ')})`:''),value);
 };
 const names=[...capabilities.special.map(special),...[...capabilities.added.keys()].map(nameOf)];
 const weight=species?.weightClass?[pdfFact('Weight Class',species.weightClass)]:[];
 const facts=[...figures,...weight],chips=[...new Set(names)].map(name=>pdfChip(name));
 return facts.length?[`<div class="capabilities">${facts.join('')}</div>`,...chips]:chips;
}
function pokemonEdgeLines({edges},{automaticEdges:given}){
 const line=({element,name,rank=1,choice=''})=>{
  const chosen=choice&&(listElement('move',{id:choice})||listElement('ability',{id:choice})||listElement('capability',{id:choice}))?.name||choice;
  const title=[element?.name||name,rank>1&&rank].filter(Boolean).join(' ');
  return `<article class="ability"><h3>${esc(title)} <small>${esc(chosen)}</small></h3><p>${pdfRules(element?.effect)}</p></article>`;
 };
 return [...edges,...given].map(line);
}