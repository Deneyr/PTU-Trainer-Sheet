/* Evaluates prerequisite conditions from catalogue relations (see data/README.md).
 * A condition is an object whose first known key names its kind, for example
 *   {feature:'sage-sage'}  {skill:['Focus','Command'],rank:'Master'}  {any:[…]}
 * Results have three states: ok, invalid (confirmed unmet) and unknown (it can't be judged yet). They say why: missing is what is unmet,
 * choose the choices that the player hasn't made, and review what only a person can confirm.
 *
 * The context is what the program knows of the Trainer. Each kind reads only its own members, so a context may leave out those of the
 * kinds it never meets. Ids are those of the catalogue.
 *   feature       featureName(id), hasFeature(id): owned or given by another Feature, featureRank(id): its Rank, or null if unknown
 *   edge          edgeName(id), hasEdge(id), edgeChoices(id): the names chosen with each copy of it, those left empty aside
 *   skill         skillNames: the 17 Skills, skillRank(name): 1 (Pathetic) to 6 (Master)
 *   level         trainerLevel
 *   classFeatures className(id), classFeatureCount(id): the Features of that Class, each Rank counted
 *   taggedFeatures taggedFeatureCount(tag, except): see taggedFeatureCount() below
 *   chosenOption  chosenOptions(classId): {names, label, plural, allowed}: the options chosen with a Class, and how many it allows now;
 *                 className(id)
 *   knownMoves    knownMoves(): the Moves {frequency, type} known for good, without these fields for one that isn't in the catalogue.
 *                 ownChoices: the options chosen with the judged element, such as Types
 *   stat          statValue(name)
 *   specialization, specializationSkill, matchingSpecialization: specialization: {label, count, options: [{name, skills}]} of the
 *                 judged Class entry, or null; classChoices(classId): {taken, options, all, label}; className(id)
 *   typeLinkedClass linkedTypes(): see linkedTypes() below; edgeChoices(id), edgeName(id), hasEdge(id)
 *   ownedPokemon  ownedPokemon(): [{types, totals, speciesId, abilityKeywords, family, moves,
 *                 poffinDice}]; speciesName(id); specialization for 'chosen'
 *   item          hasItem(id), itemName(id)
 *   gameMaster    gmAgreed: whether the player says that the Game Master agrees to the judged element
 *   pokemonLevel, pokeEdge, capability, trainerCapability, abilityKeyword, investedStat: pokemon: {level, edgeName(id), hasEdge(id),
 *                 hasCapability(name), trainerHas(name), hasAbilityKeyword(name), statPoints(stat)}
 */
(function(root){
  'use strict';
  const RANKS=['Pathetic','Untrained','Novice','Adept','Expert','Master'];
  const met=()=>({ok:true,unknown:false,invalid:false,reason:'',missing:[],review:[],choose:[]});
  const unmet=(...missing)=>({
    ok:false,unknown:false,invalid:true,reason:`Unmet prerequisite: ${missing.join('; ')}`,missing,review:[],choose:[]
  });
  const pending=(review,choose)=>({
    ok:false,unknown:true,invalid:false,reason:review.length?'Prerequisite needs manual review':'Prerequisite waits for a choice',
    missing:[],review,choose
  });
  const review=(...items)=>pending(items,[]);
  const toChoose=(...choices)=>pending([],choices);
  const unique=list=>[...new Set(list)];
  // The choice made with the Class being judged, such as the Type of a Type Ace.
  const ownChoice=({specialization})=>`${specialization?.label||'Specialization'} of this Class`;
  const judge=(pokemon,label,test)=>!pokemon?review(label):test()?met():unmet(label);

  function skillLabel(condition){
    const names=[].concat(condition.skill),count=condition.count||1;
    if(condition.skill==='any')return `${count} ${count>1?'Skills':'Skill'} at ${condition.rank} Rank`;
    if(names.length===1)return `${condition.rank} ${names[0]}`;
    return count>1?`${count} of ${names.join(', ')} at ${condition.rank} Rank`:`${condition.rank} ${names.join(' or ')}`;
  }

  const KINDS={
    all:(condition,context)=>{
      const failed=condition.all.map(child=>evaluate(child,context)).filter(result=>!result.ok);
      if(!failed.length)return met();
      const [missing,reviewed,choose]=['missing','review','choose'].map(list=>unique(failed.flatMap(result=>result[list])));
      return missing.length?{...unmet(...missing),review:reviewed,choose}:pending(reviewed,choose);
    },
    // Once a choice is made, one of the alternatives may be met: until then, only the choices are asked for.
    any:(condition,context)=>{
      const results=condition.any.map(child=>evaluate(child,context));
      if(results.some(result=>result.ok))return met();
      const open=results.filter(result=>result.unknown);
      if(open.length&&open.every(result=>!result.review.length))return toChoose(...unique(open.flatMap(result=>result.choose)));
      const alternatives=results.map(result=>[...result.missing,...result.review,...result.choose].join(' + '));
      const detail=`One of: ${unique(alternatives).join(' / ')}`;
      return open.length?review(detail):unmet(detail);
    },
    feature:({feature,rank=1},context)=>{
      const name=context.featureName(feature),label=rank>1?`${name} Rank ${rank}`:name;
      if(!context.hasFeature(feature))return unmet(label);
      if(rank<=1)return met();
      // Ranks may not be recorded on the sheet: never report those as unmet.
      const owned=context.featureRank(feature);
      return owned==null?review(label):owned>=rank?met():unmet(label);
    },
    edge:({edge,choice},context)=>{
      const own=choice==='specialization',wanted=own?context.specialization?.options[0]?.name:choice,label=context.edgeName(edge)+(choice?` (${wanted||`Chosen ${context.specialization?.label}`})`:'');
      if(!context.hasEdge(edge))return unmet(label);
      if(!choice)return met();
      if(!wanted)return toChoose(ownChoice(context));
      // An Edge such as Skill Stunt can be owned several times.
      const selected=context.edgeChoices(edge);
      if(selected.some(name=>name.toLowerCase()===wanted.toLowerCase()))return met();
      return selected.length?unmet(label):toChoose(label);
    },
    skill:(condition,context)=>{
      const names=condition.skill==='any'?context.skillNames:[].concat(condition.skill);
      const qualified=names.filter(name=>context.skillRank(name)>=RANKS.indexOf(condition.rank)+1).length;
      return qualified>=(condition.count||1)?met():unmet(skillLabel(condition));
    },
    // The next three read the options chosen for the Class being judged: see specialization-engine.js.
    specialization:({specialization:wanted},context)=>{
      const {specialization:chosen}=context;
      if(chosen?.options.some(option=>option.name===wanted))return met();
      return !chosen||chosen.options.length<chosen.count?toChoose(ownChoice(context)):unmet(`${wanted} as Chosen ${chosen.label}`);
    },
    // One of the Skills linked to the chosen option, such as the Type-Linked Skills (Core p. 119).
    specializationSkill:({specializationSkill:rank},context)=>{
      const skills=unique((context.specialization?.options||[]).flatMap(option=>option.skills||[]));
      return skills.length?evaluate({skill:skills,rank},context):toChoose(ownChoice(context));
    },
    // Another Class whose chosen option corresponds to this one, such as Style Expert for Stat Ace (Core p. 112).
    matchingSpecialization:({matchingSpecialization:classId},context)=>{
      const {taken,options,all,label:choice}=context.classChoices(classId),name=context.className(classId),wanted=context.specialization?.options||[];
      if(!taken)return unmet(name);
      if(options.some(option=>wanted.some(own=>own.name===option.matches)))return met();
      if(!wanted.length)return toChoose(ownChoice(context));
      if(options.length<taken)return toChoose(`${choice} of ${name}`);
      const matching=all.filter(option=>wanted.some(own=>own.name===option.matches)).map(option=>option.name);
      return unmet(`${name} (${matching.join(' or ')||'matching choice'})`);
    },
    // A Class linked to the Type chosen with an Edge (GoT p. 47).
    typeLinkedClass:({typeLinkedClass:edge},context)=>{
      const {types,open}=context.linkedTypes(),[wanted]=context.edgeChoices(edge),ofEdge=`Type of ${context.edgeName(edge)}`;
      if(wanted&&types.includes(wanted))return met();
      if(!wanted&&types.length&&context.hasEdge(edge))return toChoose(ofEdge);
      return open?toChoose('Type of a Type-Linked Class'):unmet(`Class linked to ${wanted||`the ${ofEdge}`}`);
    },
    level:({level},context)=>context.trainerLevel>=level?met():unmet(`Trainer Level ${level}`),
    classFeatures:({classFeatures,count},context)=>{
      const owned=context.classFeatureCount(classFeatures);
      return owned>=count?met():unmet(`${count} ${context.className(classFeatures)} Features (${owned}/${count})`);
    },
    taggedFeatures:({taggedFeatures,count,except},context)=>{
      const owned=context.taggedFeatureCount(taggedFeatures,except);
      return owned>=count?met():unmet(`${count} [${taggedFeatures}] ${count>1?'Features':'Feature'} (${owned}/${count})`);
    },
    // Options chosen with a Class: Mentor Skills, Mastered Terrains… With a rank, the options are Skills.
    // Until every choice is made, nothing is confirmed.
    chosenOption:({chosenOption:classId,is,rank,count=1},context)=>{
      const {names,label,plural,allowed}=context.chosenOptions(classId);
      const wanted=count>1?`${count} ${plural}`:`a ${label}`,text=is?`${is} as ${wanted}`:rank?`${rank} in ${wanted}`:wanted;
      if(names.filter(name=>(!is||name===is)&&(!rank||context.skillRank(name)>=RANKS.indexOf(rank)+1)).length>=count)return met();
      return names.length<allowed?toChoose(`${allowed>1?plural:label} of ${context.className(classId)}`):unmet(text);
    },
    /* Moves that the Trainer knows for good. One written by hand that isn't in the catalogue has no Frequency nor Type: a condition on
     * these is left to a person. type 'chosen': a Type chosen with the element, or any Type until then. */
    knownMoves:({knownMoves:count,frequency,type},context)=>{
      const chosen=context.ownChoices||[],hasFrequency=move=>!frequency||frequency.some(name=>move.frequency?.startsWith(name));
      const possible=context.knownMoves().filter(move=>hasFrequency(move)||!move.frequency),known=possible.filter(hasFrequency);
      // How many count, by Type when the condition asks for one: the least among the Types chosen, or the most of any Type.
      const counted=(list,ofType)=>{
        if(!type)return list.length;
        if(chosen.length)return Math.min(...chosen.map(name=>list.filter(ofType(name)).length));
        const types=unique(list.map(move=>move.type));
        return Math.max(0,...types.map(name=>list.filter(ofType(name)).length));
      };
      const owned=counted(known.filter(move=>!type||move.type),name=>move=>move.type===name);
      if(owned>=count)return met();
      const what=[count,'known',frequency?.join(' or '),`Move${count>1?'s':''}`,type&&`of ${chosen.length?'each chosen':'one'} Type`];
      const label=`${what.filter(Boolean).join(' ')} (${owned}/${count})`;
      return counted(possible,name=>move=>!move.type||move.type===name)>=count?review(label):unmet(label);
    },
    stat:({stat,min},context)=>context.statValue(stat)>=min?met():unmet(`${min} ${stat} Stat`),
    /* Pokémon of the Trainer, in the party or in the storage. With sameFamily or sameMove, they must share it. withPoffins: a Contest
     * Stat with at least min dice from Poffins. 'chosen' is the option chosen with the Class. Until it is chosen, any Type or Stat may
     * do: too few Pokémon are too few whatever the choice. */
    ownedPokemon:(condition,context)=>{
      const {ownedPokemon:count,type,withStat:stat,withPoffins:contest,min,species,withKeyword:abilityKeyword,sameFamily,sameMove}=condition;
      const chosen=context.specialization?.options[0]?.name,resolve=value=>value==='chosen'?chosen:value;
      const wantedType=resolve(type),wantedStat=resolve(stat),wantedContest=resolve(contest);
      const isOpen=Boolean(type&&!wantedType||stat&&!wantedStat||contest&&!wantedContest);
      const ready=({poffinDice={}})=>Object.keys(poffinDice).filter(name=>poffinDice[name]>=min);
      const fits=context.ownedPokemon().filter(pokemon=>(!wantedType||pokemon.types.includes(wantedType))
        &&(!wantedStat||pokemon.totals[wantedStat]>=min)&&(!species||pokemon.speciesId===species)
        &&(!wantedContest||ready(pokemon).includes(wantedContest))
        &&(!abilityKeyword||pokemon.abilityKeywords.includes(abilityKeyword)));
      const most=keys=>{const tally=new Map();for(const key of keys)if(key)tally.set(key,(tally.get(key)||0)+1);return Math.max(0,...tally.values());};
      const owned=sameFamily?most(fits.map(({family})=>family)):sameMove?most(fits.flatMap(({moves})=>[...new Set(moves)]))
        :contest&&!wantedContest?most(fits.flatMap(ready)):fits.length;
      if(owned>=count)return isOpen?toChoose(ownChoice(context)):met();
      const what=[
        count,species?context.speciesName?.(species)||species:'Pokémon',type&&`of the ${wantedType||'chosen'} Type`,
        stat&&`with ${wantedStat||'the chosen Stat'} at ${min} or more`,
        contest&&`with ${min}d6 in ${wantedContest||'one Contest Stat'} from Poffins`,abilityKeyword&&`with a ${abilityKeyword} Ability`,
        sameFamily&&'of the same evolutionary line',sameMove&&'that know the same Move'
      ];
      return unmet(`${what.filter(Boolean).join(' ')} (${owned}/${count})`);
    },
    item:({item},context)=>context.hasItem(item)?met():unmet(`${context.itemName(item)} in the inventory`),
    // What the Game Master decides, and the player confirms once.
    gameMaster:({gameMaster},{gmAgreed})=>gmAgreed?met():review(gameMaster),
    // Conditions on a Pokémon, for its Poké Edges (Core pp. 204–205). context.pokemon describes it: without one, nothing can be said.
    pokemonLevel:({pokemonLevel},{pokemon})=>judge(pokemon,`Pokémon Level ${pokemonLevel}`,()=>pokemon.level>=pokemonLevel),
    pokeEdge:({pokeEdge},{pokemon})=>judge(pokemon,`Poké Edge ${pokemon?.edgeName(pokeEdge)||pokeEdge}`,()=>pokemon.hasEdge(pokeEdge)),
    capability:({capability},{pokemon})=>judge(pokemon,`${[].concat(capability).join(', ').replace(/, ([^,]+)$/,' or $1')} Capability`,()=>[].concat(capability).some(name=>pokemon.hasCapability(name))),
    trainerCapability:({trainerCapability},{pokemon})=>judge(pokemon,`a Trainer with the ${trainerCapability} Capability`,()=>pokemon.trainerHas(trainerCapability)),
    abilityKeyword:({abilityKeyword},{pokemon})=>judge(pokemon,`an Ability with the Keyword ${abilityKeyword}`,()=>pokemon.hasAbilityKeyword(abilityKeyword)),
    investedStat:({investedStat,min},{pokemon})=>judge(pokemon,`${min} Level-Up Stat Points in ${investedStat}`,()=>pokemon.statPoints(investedStat)>=min),
    manual:({manual})=>review(manual)
  };
  const POKEMON_KINDS=['pokemonLevel','pokeEdge','capability','trainerCapability','abilityKeyword','investedStat'];
  const kindOf=condition=>Object.keys(KINDS).find(kind=>condition?.[kind]!==undefined);

  function evaluate(condition,context){
    const kind=kindOf(condition);
    return kind?KINDS[kind](condition,context):review('Unsupported prerequisite');
  }

  // Lowest Trainer Level at which the condition can be met.
  function requiredLevel(condition){
    if(condition?.level)return condition.level;
    if(condition?.all)return Math.max(1,...condition.all.map(requiredLevel));
    if(condition?.any?.length)return Math.min(...condition.any.map(requiredLevel));
    return 1;
  }

  // The single conditions of a list, those of its groups included.
  function singleConditions(conditions){
    return conditions.flatMap(condition=>condition.all||condition.any?singleConditions(condition.all||condition.any):[condition]);
  }

  // Every Feature a condition points to, for drawing dependency links.
  function featureLinks(condition,operator='AND'){
    if(condition?.feature)return [{id:condition.feature,rank:condition.rank||null,operator}];
    if(condition?.all)return condition.all.flatMap(child=>featureLinks(child,operator));
    if(condition?.any)return condition.any.flatMap(child=>featureLinks(child,'OR'));
    return [];
  }

  // ---------- The conditions of an element (data/README.md)

  /* Its conditions up to a Rank. relations: those of the catalogue, {requires, requiresByRank}. requiresByRank has one list for each
   * Rank of a Ranked Feature, and a Rank also needs the conditions of the Ranks before it. */
  function conditionsOf(relations,id,rank=1){
    if(relations?.requires?.[id])return relations.requires[id];
    return Object.entries(relations?.requiresByRank?.[id]||{}).filter(([number])=>Number(number)<=rank).flatMap(([,conditions])=>conditions);
  }
  // The Features it depends on, for drawing links. Those needed only from Rank 2 upwards are marked RANK, with that Rank.
  function prerequisiteLinks(relations,id){
    const links=conditions=>featureLinks({all:conditions});
    const ofRank=([number,conditions])=>links(conditions).map(link=>Number(number)>1?{...link,rank:Number(number),operator:'RANK'}:link);
    return [...links(relations?.requires?.[id]||[]),...Object.entries(relations?.requiresByRank?.[id]||{}).flatMap(ofRank)];
  }
  /* Judges conditions, with what waives them. 'all': none applies, as for the Training Feature given at creation "regardless of
   * prerequisites" (Core p. 13) or a pick that waives them all. 'skills': every Skill counts as Master, for a pick such as Dilettante. */
  function judgeConditions(conditions,context,waive){
    if(waive==='all')return met();
    return evaluate({all:conditions},waive==='skills'?{...context,skillRank:()=>RANKS.length}:context);
  }

  // ---------- Facts that the context works out

  /* How many [Tag] Features the Trainer has. owned: its Features, from the catalogue. specialized: the Feature of each entry taken in
   * a specialization of a [Branch] Class: one taken in two specializations is two Features. except: ids not counted. */
  function taggedFeatureCount(owned,specialized,tag,except=[]){
    const isCounted=item=>item?.tags?.includes(tag)&&!except.includes(item.id);
    const repeated=specialized.filter(isCounted).map(item=>item.id);
    return owned.filter(isCounted).length+repeated.length-new Set(repeated).size;
  }
  /* The Types of the Trainer's Type-Linked Classes. classes: [{linkedType, chosen}], where linkedType is a Type, or 'chosen' for the
   * Type chosen with the Class (chosen: its names). open: one of them has no Type yet. */
  function linkedTypes(classes){
    const lists=classes.map(({linkedType,chosen=[]})=>linkedType==='chosen'?chosen:[linkedType]);
    return {types:lists.flat(),open:lists.some(list=>!list.length)};
  }
  root.PTUPrerequisiteEngine=Object.freeze({
    evaluate,requiredLevel,singleConditions,featureLinks,conditionsOf,prerequisiteLinks,judgeConditions,taggedFeatureCount,linkedTypes,
    kinds:Object.freeze(Object.keys(KINDS)),pokemonKinds:Object.freeze(POKEMON_KINDS),RANKS:Object.freeze(RANKS)
  });
})(typeof window!=='undefined'?window:globalThis);
