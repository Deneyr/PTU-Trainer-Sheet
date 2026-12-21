/* PTU 1.05 starting Skill allocation validation.
 * Character Creation, Core Rulebook pp. 13-14 and Quick-Start p. 18.
 * Background ranks are stored as base ranks; Skill Edges are evaluated separately.
 */
(function(root){
  'use strict';
  const RANKS=['Pathetic','Untrained','Novice','Adept','Expert','Master'];
  // A Background raises 1 Skill to Adept and 1 to Novice, and lowers 3 to Pathetic (Core p. 13).
  const BACKGROUND={Adept:1,Novice:1,Pathetic:3};
  function validate({skills={},skillNames=[],level=1}={}){
    const trainerLevel=Math.max(1,Number(level)||1);
    if(trainerLevel!==1)return {applicable:false,valid:true,issues:[],summary:'Starting Skill allocation rules apply at Trainer Level 1.'};
    const issues=[];
    const names=[...new Set([...Object.keys(skills||{}),...(Array.isArray(skillNames)?skillNames:[])])];
    const counts=Object.fromEntries(RANKS.map(rank=>[rank,0]));
    names.forEach(name=>{
      const rank=RANKS.includes(skills[name])?skills[name]:'Untrained';
      counts[rank]++;
    });
    if(counts.Adept!==1)issues.push(`Background: choose exactly 1 Skill at Adept Rank (currently ${counts.Adept}).`);
    if(counts.Novice!==1)issues.push(`Background: choose exactly 1 different Skill at Novice Rank (currently ${counts.Novice}).`);
    if(counts.Pathetic!==3)issues.push(`Background: lower exactly 3 different Skills to Pathetic Rank (currently ${counts.Pathetic}).`);
    if(counts.Expert||counts.Master)issues.push('Background: no Skill may start above Adept Rank.');
    const validRanks=new Set(RANKS);
    Object.entries(skills||{}).forEach(([name,rank])=>{if(!validRanks.has(rank))issues.push(`${name}: unknown Skill Rank “${rank}”.`);});

    // The Skills still to raise or lower: only what is missing, as one too many is an issue, not a choice.
    const left=Object.fromEntries(Object.entries(BACKGROUND).map(([rank,count])=>[rank,Math.max(0,count-counts[rank])]));
    return {applicable:true,valid:issues.length===0,issues,counts,left,summary:issues.length?'Starting Skill allocation needs attention.':'Background Skill allocation is valid.'};
  }
  root.PTUSkillCreationEngine={validate,RANKS};
})(typeof window!=='undefined'?window:globalThis);
