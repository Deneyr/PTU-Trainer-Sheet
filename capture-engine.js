/* PTU captures (Core pp. 214, 271-273): Capture Rate of a wild Pokémon, and what changes the rolls of the Trainer who throws a Poké Ball.
 * Balls, other items, Edges and Features say what they change in their `capture` field (data/README.md): there is no code for a given one.
 * As in the books, a modifier to the Capture Roll is negative when it helps.
 */
(function(root){
  'use strict';
  const ACCURACY_CHECK=6,CRITICAL=-10;
  // What its Hit Points change. Fainted ones can't be captured, unless an effect allows it: they count as 25% or lower.
  const HIT_POINTS=[
    {id:'above',label:'Above 75%',value:-30},{id:'75',label:'75% or lower',value:-15},{id:'50',label:'50% or lower',value:0},{id:'25',label:'25% or lower',value:15},
    {id:'one',label:'Exactly 1 Hit Point',value:30},{id:'fainted',label:'0 or less (Fainted)',value:15}
  ];
  // Status Afflictions (Core pp. 246-247).
  const CONDITIONS=[
    {label:'Persistent',value:10,names:['Burned','Frozen','Paralyzed','Poisoned']},
    {label:'Volatile',value:5,names:['Asleep','Bad Sleep','Confused','Cursed','Disabled','Enraged','Flinched','Infatuated','Suppressed']},
    {label:'Stuck',value:10,names:['Stuck']},
    {label:'Slowed',value:5,names:['Slowed']}
  ];
  const sum=lines=>lines.reduce((total,{value})=>total+value,0);

  /* evolutions: how many it has left. conditions: names of CONDITIONS. adjustment: what the Game Master adds.
   * Returns {rate, lines: [{label, value}]}. */
  function captureRate({level,hitPoints='above',evolutions=0,shiny,legendary,conditions=[],injuries=0,adjustment=0}){
    const health=HIT_POINTS.find(({id})=>id===hitPoints),evolution=evolutions>=2?10:evolutions===1?0:-10;
    const lines=[
      {label:'Base',value:100},{label:`Level ${level}`,value:-2*level},{label:`Hit Points: ${health.label.toLowerCase()}`,value:health.value},
      {label:`${evolutions?evolutions>=2?'Two evolutions':'One evolution':'No evolution'} remaining`,value:evolution},
      ...(shiny?[{label:'Shiny',value:-10}]:[]),...(legendary?[{label:'Legendary',value:-30}]:[]),
      ...CONDITIONS.flatMap(({names,value})=>names.filter(name=>conditions.includes(name)).map(label=>({label,value}))),
      ...(injuries?[{label:injuries>1?`${injuries} Injuries`:'1 Injury',value:5*injuries}]:[]),...(adjustment?[{label:'Game Master',value:adjustment}]:[])
    ];
    return {rate:sum(lines),lines};
  }

  /* How many times the condition of a modifier is met, or null when a fact is missing.
   * target: {level, types, gender (Genderless without any), family: names of its evolutionary line, stones: groups of the items it evolves with,
   * weightClass, movement: its highest Movement Capability, owned: whether its Trainer has one}. active: {level, gender, family} or undefined. */
  function timesMet(when,variant,target,active){
    const [[kind,value]]=Object.entries(when),known=(fact,met)=>fact===undefined||fact===null||fact===''?null:Number(met(fact));
    return {
      halfLevel:()=>known(active,({level})=>target.level<level/2),
      mate:()=>{
        if(target.gender==='Genderless'||active?.gender==='Genderless')return 0;
        if(active&&!active.family.some(name=>target.family.includes(name)))return 0;
        return known(active?.gender,gender=>target.gender!==gender)&&known(target.gender,()=>true);
      },
      speciesOwned:()=>Number(target.owned),
      typeOfVariant:()=>known(variant,type=>target.types.includes(type)),
      types:()=>Number(value.some(type=>target.types.includes(type))),
      underLevel:()=>Number(target.level<value),
      movementAbove:()=>known(target.movement,movement=>movement>value),
      eachWeightClassAbove:()=>known(Number.isInteger(target.weightClass)?target.weightClass:null,weightClass=>true)&&Math.max(0,target.weightClass-value),
      evolvesWith:()=>Number(target.stones.includes(value))
    }[kind]();
  }

  /* ball: the item, with its printed modifier. others: [{element, variant}], what the Trainer has and whose Skill Rank is enough.
   * asked: ids of the elements whose question is answered with yes. rounds: since the beginning of the encounter.
   * stacks: how many its owner spends. critical: a Natural 20 on the Accuracy Roll. other: what the Game Master adds.
   * Returns {total, lines: [{id, label, value}], ball: whether its condition is met (null when unknown, undefined without one), and the sum of the
   * other effects: accuracy, range, injuries, loyalty, heals, fainted, hitPoints, swapDigits, stacks: the most that can be spent}. */
  function modifiers({ball,others=[],asked=[],rankOf=()=>0,rounds=0,stacks=0,critical=false,other=0,target,active}){
    const lines=[],effects={accuracy:0,range:0,injuries:0,loyalty:0,heals:false,fainted:false,hitPoints:'',swapDigits:false,stacks:0};
    let state;
    const add=({id,name,capture={}},variant)=>{
      if(capture.ask&&!asked.includes(id))return;
      const times=capture.when?timesMet(capture.when,variant,target,active):1;
      if(id===ball?.id&&(capture.when||capture.ask))state=times===null?null:times>0;
      const value=(capture.modifier||0)*(times||0)-(capture.highestRank?Math.max(...capture.highestRank.map(rankOf)):0);
      if(value)lines.push({id,label:variant?`${name} (${variant})`:name,value});
      for(const key of ['accuracy','injuries','loyalty'])effects[key]+=capture[key]||0;
      for(const key of ['range','stacks'])effects[key]=Math.max(effects[key],capture[key]||0);
      for(const key of ['heals','fainted','swapDigits','hitPoints'])effects[key]=capture[key]||effects[key];
    };
    if(ball){
      const printed=ball.capture?.rounds?ball.capture.rounds[Math.min(rounds,ball.capture.rounds.length-1)]:Number(ball.modifier)||0;
      if(printed)lines.push({id:ball.id,label:ball.name,value:printed});
      if(ball.capture?.ask)state=false;
      add(ball);
    }
    others.forEach(({element,variant})=>add(element,variant));
    const spent=Math.min(stacks,effects.stacks);
    if(spent)lines.push({id:'stacks',label:`${spent} Stack${spent>1?'s':''} spent`,value:-spent});
    if(critical)lines.push({id:'critical',label:'Natural 20 on the Accuracy Roll',value:CRITICAL});
    if(other)lines.push({id:'other',label:'Other modifier',value:other});
    return {...effects,total:sum(lines),lines,ball:state};
  }

  // The Accuracy Roll of a thrown Poké Ball. evasion: the highest one it hits, or null for a miss (Core p. 236).
  function throwBall(roll,bonus){
    const total=roll+bonus,evasion=total-ACCURACY_CHECK;
    return {total,critical:roll===20,evasion:roll===20?Infinity:roll===1||evasion<0?null:evasion};
  }
  function captureRoll({roll,level,modifier,rate}){
    const total=roll-level+modifier;
    return {total,natural:roll===100,captured:roll===100||total<=rate};
  }
  // Share of the rolls that capture it, in percent.
  function chance({level,modifier,rate}){return Math.max(0,Math.min(99,rate+level-modifier))+1;}
  // 91 becomes 19. A 1 becomes 10, never a natural 100, which has no digits to switch.
  function swapDigits(roll){return roll===100?roll:roll%10*10+Math.floor(roll/10);}

  root.PTUCaptureEngine=Object.freeze({HIT_POINTS,CONDITIONS,ACCURACY_CHECK,captureRate,modifiers,throwBall,captureRoll,chance,swapDigits});
})(globalThis);
