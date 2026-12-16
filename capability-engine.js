/* PTU Trainer Capabilities derived from Skill Ranks (Core p. 16).
 * Catalogue entries passed as sources can declare:
 *   capabilityBonuses: {power, highJump, longJump, overland, swim, throwing}
 *   capabilitySkillSubstitute: Skill usable in place of Athletics/Acrobatics
 *   swimAtOverland: Swim equals Overland instead of half
 */
(function(root){
  'use strict';
  const CAPABILITIES=['power','highJump','longJump','overland','swim','throwing'];
  const NOVICE=3,ADEPT=4,MASTER=6,MAX_RANK=8;

  function rankValue(ranks,skill){
    const value=Math.floor(Number(ranks?.[skill]));
    return Number.isFinite(value)?Math.max(1,Math.min(MAX_RANK,value)):2;
  }

  // ranks: effective Skill Ranks, 1 (Pathetic) to 6 (Master), or 8 with Virtuoso (Core p. 52).
  // sources: the acquired catalogue entries, each listed once.
  function calculate(ranks={},sources=[]){
    const entries=(Array.isArray(sources)?sources:[]).filter(Boolean);
    const athletics=rankValue(ranks,'Athletics'),acrobatics=rankValue(ranks,'Acrobatics'),combat=rankValue(ranks,'Combat');
    // A substitution is optional ("you may use"), so it never lowers a value.
    const substitute=Math.max(0,...entries.filter(item=>item.capabilitySkillSubstitute).map(item=>rankValue(ranks,item.capabilitySkillSubstitute)));
    const powerRank=Math.max(athletics,substitute),jumpRank=Math.max(acrobatics,substitute);
    // Overland only replaces the lower of the two Ranks.
    const overlandRanks=Math.max(athletics,acrobatics)+Math.max(Math.min(athletics,acrobatics),substitute);
    const overland=3+Math.floor(overlandRanks/2)+bonus('overland');

    function bonus(capability){
      return entries.reduce((sum,item)=>sum+(Number(item.capabilityBonuses?.[capability])||0),0);
    }
    return {
      power:4+(powerRank>=NOVICE?1:0)+(combat>=ADEPT?1:0)+bonus('power'),
      highJump:(jumpRank>=ADEPT?1:0)+(jumpRank>=MASTER?1:0)+bonus('highJump'),
      longJump:Math.floor(jumpRank/2)+bonus('longJump'),
      overland,
      swim:(entries.some(item=>item.swimAtOverland)?overland:Math.floor(overland/2))+bonus('swim'),
      throwing:4+athletics+bonus('throwing')
    };
  }
  root.PTUCapabilityEngine={calculate,CAPABILITIES};
})(typeof window!=='undefined'?window:globalThis);
