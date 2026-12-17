/* PTU Trainer Capabilities derived from Skill Ranks, and Weight Class (Core p. 16).
 * Catalogue entries passed as sources can declare:
 *   capabilityBonuses: {power, highJump, longJump, overland, swim, throwing, sky, levitate, burrow, teleporter}
 *   capabilityTotals: {levitate: {base, halfRank: [Skill…]}}: the Speed is the base plus half of the highest of these Ranks
 *   capabilityPerEvasion: {overland: {evasion: 'speed', divisor, max}}: adds that Evasion divided by the divisor, up to the maximum
 *   capabilitySkillSubstitute: Skill usable in place of Athletics/Acrobatics
 *   swimAtOverland: Swim equals Overland instead of half
 */
(function(root){
  'use strict';
  const CAPABILITIES=['power','highJump','longJump','overland','swim','throwing','sky','levitate','burrow','teleporter'];
  // Movement Capabilities that a Trainer only has when something gives them (Core p. 223).
  const EXTRA=['sky','levitate','burrow','teleporter'];
  const NOVICE=3,ADEPT=4,MASTER=6,MAX_RANK=8;

  function rankValue(ranks,skill){
    const value=Math.floor(Number(ranks?.[skill]));
    return Number.isFinite(value)?Math.max(1,Math.min(MAX_RANK,value)):2;
  }

  // ranks: effective Skill Ranks, 1 (Pathetic) to 6 (Master), or 8 with Virtuoso (Core p. 52).
  // sources: the acquired catalogue entries, each listed once.
  // evasion: {physical, special, speed} of the Trainer.
  function calculate(ranks={},sources=[],evasion={}){
    const entries=(Array.isArray(sources)?sources:[]).filter(Boolean);
    const athletics=rankValue(ranks,'Athletics'),acrobatics=rankValue(ranks,'Acrobatics'),combat=rankValue(ranks,'Combat');
    // A substitution is optional ("you may use"), so it never lowers a value.
    const substitute=Math.max(0,...entries.filter(item=>item.capabilitySkillSubstitute).map(item=>rankValue(ranks,item.capabilitySkillSubstitute)));
    const powerRank=Math.max(athletics,substitute),jumpRank=Math.max(acrobatics,substitute);
    // Overland only replaces the lower of the two Ranks.
    const overlandRanks=Math.max(athletics,acrobatics)+Math.max(Math.min(athletics,acrobatics),substitute);
    const overland=3+Math.floor(overlandRanks/2)+bonus('overland');

    function bonus(capability){
      return entries.reduce((sum,item)=>sum+(Number(item.capabilityBonuses?.[capability])||0)+perEvasion(item.capabilityPerEvasion?.[capability]),0);
    }
    function perEvasion(rule){return rule?Math.max(0,Math.min(rule.max,Math.floor((evasion[rule.evasion]||0)/rule.divisor))):0;}
    const total=name=>Math.max(bonus(name),...entries.map(item=>item.capabilityTotals?.[name]).filter(Boolean).map(({base,halfRank})=>base+Math.floor(Math.max(...halfRank.map(skill=>rankValue(ranks,skill)))/2)));
    return {
      power:4+(powerRank>=NOVICE?1:0)+(combat>=ADEPT?1:0)+bonus('power'),
      highJump:(jumpRank>=ADEPT?1:0)+(jumpRank>=MASTER?1:0)+bonus('highJump'),
      longJump:Math.floor(jumpRank/2)+bonus('longJump'),
      overland,
      swim:(entries.some(item=>item.swimAtOverland)?overland:Math.floor(overland/2))+bonus('swim'),
      throwing:4+athletics+bonus('throwing'),
      ...Object.fromEntries(EXTRA.map(name=>[name,total(name)]).filter(([,value])=>value>0))
    };
  }
  /* Weight Class of a Trainer from the weight typed in the profile, or null without a number and a unit. Core p. 16 gives
   * Classes 3 to 5, the highest for a Trainer, and the chart of p. 342 the lighter ones and the limits in kilograms. */
  const WEIGHT_LIMITS={lb:{from:[25,55],above:[110,220]},kg:{from:[11,25],above:[50,100]}};
  function weightClass(text){
    const [,amount,unit]=String(text??'').match(/(\d+(?:[.,]\d+)?)\s*(kg|kilo|lb|pound)/i)||[];
    if(!unit)return null;
    const weight=Number(amount.replace(',','.')),{from,above}=WEIGHT_LIMITS[/^k/i.test(unit)?'kg':'lb'];
    return 1+from.filter(limit=>weight>=limit).length+above.filter(limit=>weight>limit).length;
  }
  root.PTUCapabilityEngine={calculate,weightClass,CAPABILITIES};
})(typeof window!=='undefined'?window:globalThis);
