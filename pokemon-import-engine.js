/* Importing a Pokémon from the JSON file of another site (decided by the user): what a file holds is taken as it is, through the
 * elements of the catalogue given; what it leaves out is assumed, as for a Pokémon caught (Core pp. 203, 210); what can't be read
 * is left out, and said. The format is that of the other site, not a rule of PTU: it changes apart from the rules.
 *   pokemonFromFile(data, catalog) → {pokemon, title, taken, assumed, left}, or {refusal, rules}
 */
(function(root){
  'use strict';

  // The Stats of the files, by their short names.
  function fileStats(){return {HP:'HP',atk:'Attack',def:'Defense',spA:'Special Attack',spD:'Special Defense',spe:'Speed'};}
  // Names compared without case, spaces or punctuation: "U-Turn" is "U-turn".
  function sameImportName(a,b){
    const plain=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'');
    return Boolean(plain(a))&&plain(a)===plain(b);
  }
  function namedIn(list,name){return (list||[]).find(item=>sameImportName(item.name,name));}
  // The species of a file: its name, or its name with its form, as the Pokédex of this sheet writes it.
  function importedSpecies(data,catalog){
    const names=[data.name,data.displayName,data.form&&`${data.baseName||data.name} (${data.form})`].filter(Boolean);
    for(const name of names){
      const species=namedIn(catalog.species,name);
      if(species)return species;
    }
    return null;
  }
  /* A Pokémon of the sheet from the file of another site: {pokemon, title, taken, assumed, left}, or {refusal}. pokemon is a record
   * for pokemonEngine.add() (format at the top of pokemon-engine.js). taken, assumed and left are texts for the player. */
  function pokemonFromFile(data,catalog){
    if(!data||typeof data!=='object'||!data.name)return {refusal:'it isn\'t the file of a Pokémon'};
    const species=importedSpecies(data,catalog);
    // The rules version is named by the sheet: it isn't in the catalogue given.
    if(!species)return {refusal:`its species, ${data.name}, isn't in the rules of this Trainer`,rules:true};
    const level=Math.max(1,Math.min(100,Math.floor(Number(data.level)||1)));
    const experience=Number(catalog.experienceChart?.[level])||0,left=[];
    const nature=namedIn(catalog.natures,data.nature?.name),statPoints=importedStatPoints(data,left);
    const abilities=importedLinks(data.abilities,catalog.abilities,'Ability',left),moves=importedLinks(data.moves,catalog.moves,'Move',left);
    const changed=(data.moves||[]).filter(move=>move&&(move.db!==undefined||move.stabCustomized)).map(move=>move.name);
    if(changed.length)left.push(`the changes made to ${changed.join(', ')} on the other site. The sheet uses the rules of the Move.`);
    const skills=importedSkills(data.skills,species.skills),heldItem=importedItem(data.item);
    const pokemon={
      speciesId:species.id,speciesName:species.name,nickname:typeof data.nickname==='string'?data.nickname:'',
      gender:['Male','Female'].includes(data.gender)?data.gender:'',shiny:data.shiny===true,nature:nature?.id||'',experience,statPoints,
      heldItem,abilities,moves,skills,damage:Math.max(0,Math.floor(Number(data.hitPointsMax)-Number(data.hitPoints))||0),
      image:/^https:\/\//.test(String(data.image||''))?data.image:''
    };
    leftOut(data,nature,left);
    return {
      pokemon,title:[pokemon.nickname,species.name,`Lv. ${level}`].filter(Boolean).join(' · '),
      taken:[pokemon.gender,nature&&`${nature.name} Nature`,`${Object.values(statPoints).reduce((sum,points)=>sum+points,0)} Stat points`,
        abilities.map(({name})=>name).join(', '),moves.map(({name})=>name).join(', '),
        ...Object.entries(skills).map(([skill,roll])=>`${skill} ${roll} (set by the GM)`),heldItem&&`Held: ${heldItem}`,
        pokemon.damage?`${pokemon.damage} damage`:'Full Hit Points'].filter(Boolean).join(' · '),
      assumed:`${experience.toLocaleString('en-US')} Experience, the least for Level ${level} (Core p. 203) · Loyalty 2 (Core p. 210) · no Injury`,
      left
    };
  }
  // The Stat points are what the Stats hold above their Base with the Nature, less the bonuses of the other site.
  function importedStatPoints({stats={},baseWithNature={},statBonuses={}},left){
    const points={};
    for(const [short,stat] of Object.entries(fileStats())){
      const added=Math.floor((Number(stats[short])||0)-(Number(baseWithNature[short])||0)-(Number(statBonuses[short])||0));
      if(added>0)points[stat]=added;
    }
    if(Object.values(statBonuses).some(Number))left.push('the Stat bonuses of the other site, whose source the sheet doesn\'t know.');
    return points;
  }
  // Abilities or Moves, by their names in the Trainer's rules. One the rules don't have is said.
  function importedLinks(list,elements,kind,left){
    const links=[];
    for(const {name} of (Array.isArray(list)?list:[]).filter(Boolean)){
      const element=namedIn(elements,name);
      if(element)links.push({id:element.id,name:element.name});
      else left.push(`the ${kind} ${name}, which isn't in the rules of this Trainer.`);
    }
    return links;
  }
  // The Skills that differ from those of the species: the GM assigned them, or a Background changed them.
  function importedSkills(skills,ofSpecies={}){
    const roll=/^[1-6]d6([+-]\d+)?$/;
    return Object.fromEntries(Object.entries(skills&&typeof skills==='object'?skills:{})
      .filter(([skill,value])=>roll.test(value)&&value!==ofSpecies[skill]));
  }
  // The held item, by its name: the sheet links it to the catalogue as it does for one typed in EDIT.
  function importedItem(item){
    const name=typeof item==='string'?item:item?.name;
    return typeof name==='string'?name.trim():'';
  }
  // What the file holds and the sheet doesn't read yet.
  function leftOut(data,nature,left){
    if(data.nature?.name&&!nature)left.push(`the Nature ${data.nature.name}, which isn't in the rules of this Trainer.`);
    if(data.item&&!importedItem(data.item))left.push('the held item, whose format the sheet doesn\'t know yet. Add it in EDIT.');
    const edges=Array.isArray(data.pokeEdges)?data.pokeEdges.length:0;
    if(edges)left.push(`${edges} Poké Edge${edges>1?'s':''}, whose format the sheet doesn't know yet. Add ${edges>1?'them':'it'} on the dossier.`);
  }

  root.PTUPokemonImportEngine=Object.freeze({pokemonFromFile});
})(typeof window!=='undefined'?window:globalThis);