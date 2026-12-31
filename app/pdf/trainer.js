// The page of the Trainer in the PDF: Stats, Hit Points, derived values and Skills, then what it knows.

function trainerChapter(){
 const {region,sex,age,height,weight,background}=state,title=trainerTitle();
 const line=[region,sex,age&&`${age} years`,height,weight].map(text=>String(text||'').trim()).filter(Boolean).join('  /  ');
 const stats=effectiveStats(),entries=STAT_NAMES.map(stat=>({label:STAT_LABELS[stat],value:stats[stat]}));
 const hero=`${pdfScene('assets/backgrounds/background.webp','scene is-hall')}<div class="hall-shade"></div>${pdfHead(title,line,'Trainer')}
  <div class="trainer-radar">${radarMarkup(entries,'Combat Stats',{hasFigures:true})}</div>
  <div class="trainer-vitals">${trainerVitals()}</div><div class="trainer-skills">${trainerSkillColumns()}</div>`;
 return {
  look:'trainer',hero,title,top:762,
  areas:[{columns:1,items:textPieces(background).map(text=>`<p class="quote">${esc(text)}</p>`)},{columns:3,items:trainerKnowledge()}]
 };
}

// ---------- The figures

function trainerVitals(){
 const {hp,injuries,ap,weight}=state,limit=effectiveMaxHP(),most=maxHP(),figures=derivedFigures();
 const badge=([label,value])=>`<div class="badge"><b>${value}</b><span>${label}</span></div>`;
 const evasion=[['Physical evasion',figures.physical],['Special evasion',figures.special],['Speed evasion',figures.speed]];
 const badges=[...evasion.map(([label,value])=>[label,`+${value}`]),['Damage reduction',figures.damageReduction||0]];
 const facts=[
  ['Action Points',`${ap} / ${apMax()}`],['Power',figures.power],['Overland',figures.overland],['Swim',figures.swim],
  ['High Jump',`${figures.highJump} m`],['Long Jump',`${figures.longJump} m`],['Throwing Range',`${figures.throwing} m`],
  ['Weight Class',window.PTUCapabilityEngine.weightClass(weight)||'—']
 ];
 return `<div class="hit-points"><span class="label">Hit Points</span><p>${hp}<small> / ${limit}</small></p></div>
  <div class="bar"><i style="width:${barPercent(hp/most)}"></i></div>
  <p class="hit-points-note"><span>Injuries ${injuries}</span><span>Maximum without Injuries ${most}</span></p>
  <div class="badges">${badges.map(badge).join('')}</div><div class="facts is-double">${facts.map(fact=>pdfFact(...fact)).join('')}</div>`;
}
function trainerSkillColumns(){
 const {bonuses}=skillCheckBonuses(),ids=new Map(catalogFor('skills').map(({id,name})=>[name,id]));
 const skill=name=>{
  const rank=wornRank(name),pips=RANKS.map((_,index)=>`<i class="${index<rank?'is-on':''}"></i>`).join(''),bonus=bonuses[name];
  return `<div class="skill"><span class="skill-icon">${gameIcon(iconName('skills',ids.get(name)))}</span><b>${esc(name)}</b>
   <strong>${rank}d6${bonus?`<small>${bonus>0?'+':''}${bonus}</small>`:''}</strong><span class="pips">${pips}</span></div>`;
 };
 const column=([group,{skills}])=>`<div class="is-${group.toLowerCase()}">${pdfTitle(group)}${skills.map(skill).join('')}
  ${group==='Spirit'?trainerJourney():''}</div>`;
 return Object.entries(skillGroups()).map(column).join('');
}
// Under the shortest group of Skills.
function trainerJourney(){
 const {money,experience,pokemon}=state;
 return `<div class="journey">${pdfFact('Money',moneyText(money))}${pdfFact('Experience Bank',experience)}${pdfFact('Pokémon',pokemon.length)}</div>`;
}

// ---------- What the Trainer knows

function trainerKnowledge(){
 const isNamed=({name})=>Boolean(String(name||'').trim());
 const edges=[...state.edges.filter(isNamed),...gearEntries('edges')].map(entry=>
  pdfChip(entry.name,dotted(chosenOptionsText('edges',namedItem('edges',entry)||entry,entry),entry.gear)));
 const capabilities=[...trainerSpecialCapabilities()].map(([element,{terrains}])=>pdfChip(capabilityLabel(element,terrains),'','is-capability'));
 const abilities=[...trainerAbilities()].map(([ability,sources])=>pdfAbility(ability,{origin:`By ${sources.join(', ')}`}));
 const group=(title,items)=>items.length?[pdfTitle(title),...items]:[];
 return [...group('Edges',edges),...group('Capabilities',capabilities),...group('Abilities',abilities),...group('Moves',trainerPdfMoves())];
}
// The same Moves as on the Equipment & Moves tab: those it learned, the attacks of its Weapons, and those entered by hand.
function trainerPdfMoves(){
 const stab=trainerStab(),byWeapon=movesTaughtByWeapon();
 const learned=[...trainerMoves()].map(([move,sources])=>
  pdfMove(byWeapon.has(move)?move:withStab(move,[],stab),{origin:`By ${sources.join(', ')}`}));
 const attacks=weaponAttacks().map(({title,attack,source})=>pdfMove(attack,{name:title,origin:source}));
 const written=state.trainerMoves.filter(({name,details})=>name.trim()||details.trim()).flatMap(({name,details})=>{
  const known=listElement('move',{name}),[first='',...more]=textPieces(details);
  return [pdfMove(known?withStab(known,[],stab):{},{name:name.trim()||'Unnamed Move',details:first}),...more.map(pdfText)];
 });
 return [...learned,...attacks,...written];
}