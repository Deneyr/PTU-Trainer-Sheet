/* The saves of a Trainer, and what changed between two of them.
 * A save is {at: ISO date, trainer: the whole Trainer}. A list of saves goes from the newest to the oldest. Whole Trainers are kept rather
 * than their changes: each one can be read alone, and the changes are worked out when they are shown.
 * The file of a Trainer is the Trainer itself, as before the saves existed, with one more field:
 *   saves: {pictures: [data URL], list: [saves]}, where a picture is written `picture:0` in the Trainers of the list, so that it is only
 *   there once, however many saves have it. */
(function(root){
  'use strict';
  // The last save, and the 10 before it (asked by the user).
  const SAVE_LIMIT=11;
  const PICTURE='picture:';
  // What the sheet notes for itself: it changes nothing for the player.
  const OWN_NOTES=new Set(['guidedLevel','hpMax','statLog']);
  const LONGEST_VALUE=40;
  const isObject=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
  const isTrainer=data=>isObject(data)&&isObject(data.skills)&&isObject(data.stats);
  const listOf=value=>Array.isArray(value)?value:[];

  // ---------- Two values

  // An option never chosen is missing, null or empty, depending on the panel.
  const isEmpty=value=>value===undefined||value===null||value==='';
  function isSame(before,after){
    if(before===after||isEmpty(before)&&isEmpty(after))return true;
    // An empty group is one whose every option is empty.
    if(isEmpty(before)&&isObject(after))return isSame({},after);
    if(isEmpty(after)&&isObject(before))return isSame(before,{});
    if(typeof before!=='object'||typeof after!=='object'||!before||!after)return false;
    if(Array.isArray(before)!==Array.isArray(after))return false;
    if(Array.isArray(before))return before.length===after.length&&before.every((value,index)=>isSame(value,after[index]));
    return fieldsOf(before,after).every(name=>isSame(before[name],after[name]));
  }
  const fieldsOf=(before,after)=>[...new Set([...Object.keys(before),...Object.keys(after)])];
  const withoutNotes=trainer=>Object.fromEntries(Object.entries(trainer).filter(([name])=>!OWN_NOTES.has(name)));
  // Whether nothing that the player sees differs between two Trainers.
  const isSameTrainer=(before,after)=>isSame(withoutNotes(before),withoutNotes(after));

  // ---------- The list of saves

  // Adds a save, unless the Trainer is still as in the last one.
  function addSave(saves,trainer,at){
    return saves.length&&isSameTrainer(saves[0].trainer,trainer)?saves:[{at,trainer},...saves].slice(0,SAVE_LIMIT);
  }
  // The newest saves of several lists, each one once.
  function mergeSaves(...lists){
    const byDate=new Map(lists.flat().map(save=>[save.at,save]));
    return [...byDate.values()].sort((a,b)=>a.at<b.at?1:-1).slice(0,SAVE_LIMIT);
  }
  const haveCommonSave=(some,others)=>some.some(({at})=>others.some(save=>save.at===at));

  // ---------- The file

  // A copy of a value where each text is changed by a function.
  function mapTexts(value,change){
    if(typeof value==='string')return change(value);
    if(Array.isArray(value))return value.map(one=>mapTexts(one,change));
    return isObject(value)?Object.fromEntries(Object.entries(value).map(([name,one])=>[name,mapTexts(one,change)])):value;
  }
  function packSaves(saves){
    const places=new Map();
    const pack=text=>{
      if(!text.startsWith('data:'))return text;
      if(!places.has(text))places.set(text,places.size);
      return PICTURE+places.get(text);
    };
    const list=mapTexts(saves,pack);
    return {pictures:[...places.keys()],list};
  }
  function unpackSaves(packed){
    const pictures=listOf(packed?.pictures);
    const unpack=text=>{
      const place=text.startsWith(PICTURE)?text.slice(PICTURE.length):'';
      return /^\d+$/.test(place)?String(pictures[place]||''):text;
    };
    const readable=listOf(packed?.list).filter(save=>isTrainer(save?.trainer)&&!Number.isNaN(Date.parse(save.at)));
    return mergeSaves(mapTexts(readable.map(({at,trainer})=>({at:new Date(at).toISOString(),trainer})),unpack));
  }
  const writeFile=(trainer,saves)=>({...trainer,saves:packSaves(saves)});
  /* The Trainer of a file and its saves, or null when it isn't one. at: the date of the file, for one written before the saves existed:
   * what it holds is then its only save. */
  function readFile(data,at){
    if(!isTrainer(data))return null;
    const {saves:packed,...trainer}=data,saves=unpackSaves(packed);
    return {trainer,saves:saves.length?saves:[{at,trainer:structuredClone(trainer)}]};
  }
  // The name of a new file for a Trainer, that none of the files taken has. A disk refuses some characters, and doesn't see the case.
  function fileName(name,taken=[]){
    const base=String(name||'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'').slice(0,60)||'Trainer';
    const used=new Set(taken.map(one=>one.toLowerCase()));
    let file=`${base}.json`;
    for(let number=2;used.has(file.toLowerCase());number++)file=`${base} (${number}).json`;
    return file;
  }

  // ---------- What changed. A row is {area, kind: 'added', 'removed' or 'changed', name, details: [texts]}.

  const arrow=(before,after)=>`${before} → ${after}`;
  const isShort=value=>typeof value==='number'||typeof value==='string'&&value.length<=LONGEST_VALUE&&!/^data:|\n/.test(value);
  // “12 → 13” for short values, and only that it changed for the others.
  function valueChange(before,after,write=String){
    const shown=value=>isEmpty(value)?'—':write(value);
    return [before,after].every(value=>isEmpty(value)||isShort(value))?arrow(shown(before),shown(after)):'changed';
  }
  const capital=text=>text.charAt(0).toUpperCase()+text.slice(1);
  const dollars=value=>`$${Number(value).toLocaleString('en-US')}`;
  const nameOf=entry=>String((typeof entry==='string'?entry:entry?.name)||'Unnamed');

  /* The changes of a list whose entries have a key. Several can have the same one, as an Edge taken twice: those that didn't change are
   * put together first. named: the name shown. added: what is said of a new or removed entry. changed: the details of one that changed. */
  function listRows(before,after,{key=nameOf,named=nameOf,added=()=>[],changed}){
    const waiting=[...listOf(before)],rows=[],unmatched=[];
    const take=test=>{const place=waiting.findIndex(test);return place<0?null:waiting.splice(place,1)[0];};
    for(const entry of listOf(after))if(take(one=>key(one)===key(entry)&&isSame(one,entry))===null)unmatched.push(entry);
    for(const entry of unmatched){
      const old=take(one=>key(one)===key(entry));
      rows.push(old===null?{kind:'added',name:named(entry),details:added(entry)}
        :{kind:'changed',name:named(entry),details:orChanged(changed(old,entry))});
    }
    return [...rows,...waiting.map(entry=>({kind:'removed',name:named(entry),details:added(entry)}))];
  }
  const orChanged=details=>details.length?details:['changed'];

  // The options chosen with a Class, a Feature or an Edge.
  const OPTION=/^(choice|statChoice|skillName|skillCategory|specialization|type)/;
  const optionsOf=entry=>isObject(entry)?Object.keys(entry).filter(name=>OPTION.test(name)):[];
  const ENTRIES={
    key:entry=>entry?.classId||entry?.featureId||nameOf(entry),
    added:entry=>[optionsOf(entry).map(name=>entry[name]).filter(value=>value&&isShort(value)).join(', ')].filter(Boolean),
    changed(before,after){
      const ranks=[before.rank||1,after.rank||1],names=[...new Set([...optionsOf(before),...optionsOf(after)])];
      return [...(ranks[0]===ranks[1]?[]:[`Rank ${arrow(...ranks)}`]),
        ...names.filter(name=>!isSame(before[name],after[name])).map(name=>valueChange(before[name],after[name]))];
    }
  };
  const ITEMS={
    added:({quantity})=>[`× ${quantity}`],
    changed:(before,after)=>before.quantity===after.quantity?[]:[arrow(`× ${before.quantity}`,`× ${after.quantity}`)]
  };
  const noteName=({title,text})=>String(title||text||'Empty note').split('\n')[0].slice(0,LONGEST_VALUE);
  const NOTES={key:noteName,named:noteName,added:()=>['Note'],changed:()=>['Note changed']};

  // What is said of each field of a Pokémon. Those that aren't here are “other details”.
  const POKEMON_LISTS={moves:['learned','forgot'],abilities:['has','lost'],pokeEdges:['has','lost'],features:['has','lost']};
  const POKEMON_VALUES={nickname:'Name',gender:'Gender',nature:'Nature',heldItem:'Item',loyalty:'Loyalty',damage:'Damage',injuries:'Injuries',form:'Form'};
  const POKEMON_GROUPS={statPoints:'Stat points',vitamins:'Vitamins',suppressants:'Stat Suppressants',poffins:'Poffins',notes:'Notes',skills:'Skills',background:'Background',
    inheritance:'Inheritance Moves',image:'Picture',shiny:'Shiny'};
  // Two names of the same thing, or a mark without anything to say.
  const POKEMON_SILENT=new Set(['speciesId','seenLevel']);
  const pokemonName=({nickname,speciesName})=>String(nickname||speciesName||'Pokémon');
  function pokemonDetails(before,after,levelOf){
    const details=[],other=[];
    for(const field of fieldsOf(before,after).filter(name=>!isSame(before[name],after[name]))){
      if(field==='speciesName')details.unshift(`evolved, ${arrow(before.speciesName,after.speciesName)}`);
      else if(field==='experience')details.push(experienceChange(before.experience,after.experience,levelOf));
      else if(POKEMON_LISTS[field]){
        const [gained,lost]=POKEMON_LISTS[field],rows=listRows(before[field],after[field],{changed:()=>['changed']});
        const verbs={added:gained,removed:lost,changed:'changed'};
        details.push(...rows.map(({kind,name})=>`${verbs[kind]} ${name}`),...(rows.length?[]:[`order of its ${capital(field)}`]));
      }else if(POKEMON_VALUES[field]){
        details.push(`${POKEMON_VALUES[field]} ${valueChange(before[field]||(typeof after[field]==='number'?0:''),after[field],one=>capital(String(one)))}`);
      }else if(POKEMON_GROUPS[field])details.push(`${POKEMON_GROUPS[field]} changed`);
      else if(!POKEMON_SILENT.has(field))other.push(field);
    }
    return other.length?[...details,'other details']:details;
  }
  function experienceChange(before,after,levelOf){
    const levels=[levelOf(before),levelOf(after)];
    return levels[0]===levels[1]?`Experience ${arrow(before||0,after||0)}`:`Level ${arrow(...levels)}`;
  }
  function pokemonRows(before,after,{levelOf}){
    const placeOf=(trainer,id)=>listOf(trainer.pokemonParty).includes(id)?'party':'storage';
    const old=new Map(listOf(before.pokemon).map(one=>[one.id,one])),now=new Map(listOf(after.pokemon).map(one=>[one.id,one]));
    const rows=[];
    for(const [id,pokemon] of now){
      if(!old.has(id)){rows.push({kind:'added',name:pokemonName(pokemon),details:[`Level ${levelOf(pokemon.experience)}, in the ${placeOf(after,id)}`]});continue;}
      const isMoved=placeOf(before,id)!==placeOf(after,id),isChanged=!isSame(old.get(id),pokemon);
      if(!isMoved&&!isChanged)continue;
      const details=isChanged?pokemonDetails(old.get(id),pokemon,levelOf):[];
      rows.push({kind:'changed',name:pokemonName(pokemon),details:orChanged([...details,...(isMoved?[`to the ${placeOf(after,id)}`]:[])])});
    }
    const released=[...old].filter(([id])=>!now.has(id)).map(([,pokemon])=>({kind:'removed',name:pokemonName(pokemon),
      details:[`Level ${levelOf(pokemon.experience)}`]}));
    return [...rows,...released];
  }
  function gearRows(before,after){
    const isWorn=({equipmentLoadout},{id})=>Object.values(equipmentLoadout||{}).includes(id);
    const rows=listRows(before.equipmentCards,after.equipmentCards,{key:({id})=>id,added:()=>['Gear'],changed:()=>['Gear card edited']});
    const kept=listOf(after.equipmentCards).filter(card=>isWorn(before,card)!==isWorn(after,card));
    return [...rows,...kept.map(card=>({kind:'changed',name:nameOf(card),details:[isWorn(after,card)?'put on':'taken off']}))];
  }

  /* Every field of the Trainer, in the order shown: {fields, area, label, rows}. A field without its own rows is one value. A group
   * that differs without any row to say how, as when an order changed, is named by its label: nothing that differs is ever left out. */
  const value=(area,label,field,write)=>({area,label,fields:[field],
    rows:(before,after)=>[{kind:'changed',name:label,details:[valueChange(before[field],after[field],one=>write?write(one):String(one))]}]});
  const list=(area,label,field,rules)=>({area,label,fields:[field],rows:(before,after)=>listRows(before[field],after[field],rules)});
  // A group of values by name, such as the Stats.
  const values=(area,label,field)=>({area,label,fields:[field],rows:(before,after)=>{
    const [old,now]=[before[field]||{},after[field]||{}];
    return fieldsOf(old,now).filter(name=>!isSame(old[name],now[name]))
      .map(name=>({kind:'changed',name,details:[valueChange(old[name],now[name])]}));
  }});
  const whole=(area,label,...fields)=>({area,label,fields,rows:()=>[]});
  const TRAINER='Trainer',CLASSES='Classes & Features',SKILLS='Skills & Edges',GEAR='Equipment & Moves',POKEMON='Pokémon',BAG='Inventory & Notes';
  const PARTS=[
    value(TRAINER,'Level','level'),value(TRAINER,'Experience Bank','experience'),values(TRAINER,'Combat Stats','stats'),
    whole(TRAINER,'Level bonuses','statMilestones'),value(TRAINER,'Hit Points','hp'),value(TRAINER,'Injuries','injuries'),
    value(TRAINER,'Action Points','ap'),value(TRAINER,'Name','name'),value(TRAINER,'Trainer ID','trainerId'),value(TRAINER,'Region','region'),
    value(TRAINER,'Sex','sex'),value(TRAINER,'Age','age'),value(TRAINER,'Height','height'),value(TRAINER,'Weight','weight'),
    value(TRAINER,'Background','background'),value(TRAINER,'Portrait','avatarData'),value(TRAINER,'Rules version','rulesVersion'),
    list(CLASSES,'Order of the Classes','classes',ENTRIES),list(CLASSES,'Order of the Features','features',ENTRIES),
    values(SKILLS,'Skills','skills'),list(SKILLS,'Order of the Edges','edges',ENTRIES),
    {area:GEAR,label:'Gear',fields:['equipmentCards','equipmentLoadout'],rows:gearRows},
    whole(GEAR,'Board of the gear','equipmentLayout','equipmentSlots'),
    list(GEAR,'Moves','trainerMoves',{added:()=>['Move'],changed:()=>['Move changed']}),
    {area:POKEMON,label:'Order of the Pokémon',fields:['pokemon','pokemonParty','pokemonStorage'],rows:pokemonRows},
    list(POKEMON,'Eggs','eggs',{key:({id,speciesId})=>id||speciesId,named:({speciesName})=>`Egg of ${speciesName||'a Pokémon'}`,
      changed:(before,after)=>before.days===after.days?[]:[`Day ${arrow(before.days||0,after.days||0)}`]}),
    value(BAG,'Cash','money',dollars),list(BAG,'Order of the bag','equipmentInventory',ITEMS),list(BAG,'Order of the notes','notes',NOTES),
    whole(BAG,'Categories of the notes','noteCategories')
  ];
  const NAMED=new Set(PARTS.flatMap(({fields})=>fields));
  /* What changed from a Trainer to another. levelOf: the Level of a Pokémon, from its Experience. An empty list means isSameTrainer().
   * A field that PARTS doesn't know, from another version of the sheet, is reported too. */
  function changes(before,after,{levelOf=()=>'?'}={}){
    const unknown=fieldsOf(before,after).filter(name=>!NAMED.has(name)&&!OWN_NOTES.has(name)).map(name=>whole(TRAINER,`Other (${name})`,name));
    return [...PARTS,...unknown].filter(({fields})=>!fields.every(name=>isSame(before[name],after[name]))).flatMap(({area,label,rows})=>{
      const found=rows(before,after,{levelOf});
      return (found.length?found:[{kind:'changed',name:label,details:['changed']}]).map(row=>({area,...row}));
    });
  }

  root.PTUSaveEngine=Object.freeze({SAVE_LIMIT,isSameTrainer,addSave,mergeSaves,haveCommonSave,writeFile,readFile,packSaves,unpackSaves,fileName,changes});
})(typeof window!=='undefined'?window:globalThis);
