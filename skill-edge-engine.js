/* PTU Skill Edge rank progression.
 * Rank-up Edges are resolved as a progression chain per Skill, not checked
 * independently against the final rank. This prevents a later Edge from
 * invalidating the earlier Edge that enabled it.
 */
(function(root){
  'use strict';
  const ORDER=['Basic Skills','Adept Skills','Expert Skills','Master Skills'];
  const RANKS=['Pathetic','Untrained','Novice','Adept','Expert','Master'];
  const VIRTUOSO='Virtuoso',VIRTUOSO_RANK=8,STUNT='Skill Stunt',NOVICE=3;
  const FROM={'Basic Skills':[0,1],'Adept Skills':[2],'Expert Skills':[3],'Master Skills':[4]};

  function calculate(skills={},edges=[],trainerLevel=1,requiredLevels={}){
    trainerLevel=Math.max(1,Number(trainerLevel)||1);
    const boosts={},issues={},progression={};
    const entries=(Array.isArray(edges)?edges:[])
      .map((edge,index)=>({edge,index,tier:ORDER.indexOf(edge?.name)}))
      .filter(x=>x.tier>=0)
      .sort((a,b)=>a.tier-b.tier||a.index-b.index);

    const baseRanks={};
    Object.keys(skills||{}).forEach(name=>{
      const idx=RANKS.indexOf(skills[name]);
      baseRanks[name]=idx<0?1:idx;
    });

    for(const entry of entries){
      const {edge,index}=entry;
      const skill=String(edge?.skillName||'').trim();
      if(!skill||!Object.prototype.hasOwnProperty.call(skills,skill)){
        issues[index]='Choose a Skill to receive this rank increase.';
        continue;
      }
      if(!Object.prototype.hasOwnProperty.call(progression,skill))progression[skill]=[];
      const requiredLevel=Number(requiredLevels[edge.name])||1;
      if(requiredLevel>trainerLevel){
        issues[index]=`Requires Trainer Level ${requiredLevel}.`;
        progression[skill].push({edgeIndex:index,edgeName:edge.name,valid:false,reason:issues[index]});
        continue;
      }

      const base=baseRanks[skill];
      if(trainerLevel===1&&edge.name==='Basic Skills'&&base===0){
        issues[index]=`${skill} was lowered to Pathetic by the Background and cannot be raised by Basic Skills during character creation.`;
        progression[skill].push({edgeIndex:index,edgeName:edge.name,valid:false,from:'Pathetic',reason:issues[index]});
        continue;
      }
      const current=Math.min(RANKS.length-1,base+(boosts[skill]||0));
      if(!FROM[edge.name].includes(current)){
        const expected=edge.name==='Basic Skills'?'Pathetic or Untrained':RANKS[FROM[edge.name][0]];
        issues[index]=`Requires ${expected} ${skill} before this Edge can increase it.`;
        progression[skill].push({edgeIndex:index,edgeName:edge.name,valid:false,from:RANKS[current],reason:issues[index]});
        continue;
      }

      const next=Math.min(RANKS.length-1,current+1);
      if(trainerLevel===1&&next>2){
        issues[index]=`Skill Edges cannot raise a Skill above Novice during character creation (would become ${RANKS[next]}).`;
        progression[skill].push({edgeIndex:index,edgeName:edge.name,valid:false,from:RANKS[current],to:RANKS[next],reason:issues[index]});
        continue;
      }
      boosts[skill]=(boosts[skill]||0)+1;
      progression[skill].push({edgeIndex:index,edgeName:edge.name,valid:true,from:RANKS[current],to:RANKS[next]});
    }

    const effectiveRanks={};
    Object.keys(baseRanks).forEach(skill=>{
      effectiveRanks[skill]=RANKS[Math.min(RANKS.length-1,baseRanks[skill]+(boosts[skill]||0))];
    });
    // Virtuoso (Core p. 52) changes what a Skill counts as for effects, not its Rank or its dice.
    const effectRanks=Object.fromEntries(Object.entries(effectiveRanks).map(([skill,rank])=>[skill,RANKS.indexOf(rank)+1]));
    (Array.isArray(edges)?edges:[]).forEach((edge,index)=>{
      if(edge?.name!==VIRTUOSO)return;
      const skill=String(edge.skillName||'').trim(),requiredLevel=Number(requiredLevels[VIRTUOSO])||1;
      if(requiredLevel>trainerLevel)issues[index]=`Requires Trainer Level ${requiredLevel}.`;
      else if(!Object.prototype.hasOwnProperty.call(effectiveRanks,skill))issues[index]='Choose a Skill at Master Rank.';
      else if(effectRanks[skill]===VIRTUOSO_RANK)issues[index]=`Virtuoso already applies to ${skill}; choose a different Skill.`;
      else if(effectiveRanks[skill]!=='Master')issues[index]=`Requires ${skill} at Master Rank.`;
      else effectRanks[skill]=VIRTUOSO_RANK;
    });
    // Each Skill Stunt covers another use of a Skill at Novice Rank or higher (Core p. 52).
    const stunts=new Set();
    (Array.isArray(edges)?edges:[]).forEach((edge,index)=>{
      if(edge?.name!==STUNT)return;
      const skill=String(edge.skillName||'').trim(),use=String(edge.choice||'').trim().toLowerCase(),key=`${skill}|${use}`;
      if(!Object.prototype.hasOwnProperty.call(effectiveRanks,skill))issues[index]='Choose a Skill at Novice Rank or higher.';
      else if(RANKS.indexOf(effectiveRanks[skill])+1<NOVICE)issues[index]=`Requires ${skill} at Novice Rank or higher.`;
      else if(use&&stunts.has(key))issues[index]='This Skill Stunt is already taken; choose a different use.';
      stunts.add(key);
    });
    return {boosts,issues,baseRanks,effectiveRanks,effectRanks,progression};
  }
  // edgeDefinitions: catalogue Edges; those with skillCheckBonuses grant fixed bonuses, once each.
  function calculateBonuses(edges=[],trainerLevel=1,skillDefinitions=[],edgeDefinitions=[]){
    const bonuses={},issues={},categorySkills={Body:[],Mind:[],Spirit:[]};
    (Array.isArray(skillDefinitions)?skillDefinitions:[]).forEach(([name,category])=>{if(categorySkills[category])categorySkills[category].push(name);});
    const usedEnhancements=new Set();
    (Array.isArray(edges)?edges:[]).forEach((edge,index)=>{
      const name=String(edge?.name||'');
      if(!['Categoric Inclination','Skill Enhancement'].includes(name))return;
      if((Number(trainerLevel)||1)<1)return;
      if(name==='Categoric Inclination'){
        const category=String(edge?.skillCategory||'');
        if(!Object.prototype.hasOwnProperty.call(categorySkills,category)){issues[index]='Choose Body, Mind, or Spirit for the +1 Skill Check bonus.';return;}
        categorySkills[category].forEach(skill=>bonuses[skill]=(bonuses[skill]||0)+1);
      }else{
        const a=String(edge?.skillNameA||'').trim(),b=String(edge?.skillNameB||'').trim();
        if(!a||!b||a===b||!skillDefinitions.some(([n])=>n===a)||!skillDefinitions.some(([n])=>n===b)){issues[index]='Choose two different Skills for the +2 bonuses.';return;}
        const duplicates=[a,b].filter(skill=>usedEnhancements.has(skill));
        if(duplicates.length){issues[index]=`Skill Enhancement can only apply once to each Skill: ${duplicates.join(', ')} already receives this bonus.`;return;}
        usedEnhancements.add(a);usedEnhancements.add(b);
        bonuses[a]=(bonuses[a]||0)+2;bonuses[b]=(bonuses[b]||0)+2;
      }
    });
    const owned=new Set((Array.isArray(edges)?edges:[]).map(edge=>String(edge?.name||'').toLowerCase()));
    (Array.isArray(edgeDefinitions)?edgeDefinitions:[]).filter(item=>item?.skillCheckBonuses&&owned.has(item.name.toLowerCase())).forEach(item=>{
      Object.entries(item.skillCheckBonuses).forEach(([skill,value])=>bonuses[skill]=(bonuses[skill]||0)+value);
    });
    return {bonuses,issues};
  }
  /* The Virtuoso Edges that something else than an Edge slot gives, such as gear: {ranks, issues}. ranks: {Skill: Rank} that these Skills
   * count as. The Edge asks for a Skill at Master Rank (Core p. 52), whatever its other prerequisites. */
  function addVirtuoso(edges,ranks){
    const raised={...ranks},issues={};
    edges.forEach(({name,skillName},index)=>{
      if(name!==VIRTUOSO)return;
      if(raised[skillName]===VIRTUOSO_RANK)issues[index]=`Virtuoso already applies to ${skillName}.`;
      else if(raised[skillName]!==RANKS.length)issues[index]=`Requires ${skillName||'a Skill'} at Master Rank.`;
      else raised[skillName]=VIRTUOSO_RANK;
    });
    return {ranks:raised,issues};
  }
  root.PTUSkillEdgeEngine={calculate,calculateBonuses,addVirtuoso,RANKS};
})(typeof window!=='undefined'?window:globalThis);
