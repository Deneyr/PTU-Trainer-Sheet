const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'..','skill-edge-engine.js'),'utf8'),{window});
const engine=window.PTUSkillEdgeEngine;
const levels={'Basic Skills':1,'Adept Skills':2,'Expert Skills':6,'Master Skills':12};

let result=engine.calculate({Athletics:'Untrained'},[
 {name:'Adept Skills',skillName:'Athletics'},
 {name:'Basic Skills',skillName:'Athletics'},
 {name:'Expert Skills',skillName:'Athletics'},
 {name:'Master Skills',skillName:'Athletics'}
],12,levels);
assert.equal(result.boosts.Athletics,4,'rank-up Edges form a complete progression chain');
assert.equal(result.effectiveRanks.Athletics,'Master','effective rank reaches Master');
assert.equal(Object.keys(result.issues).length,0,'valid sequential edges have no issues');
assert.deepEqual(Array.from(result.progression.Athletics,x=>[x.edgeName,x.from,x.to]),[
 ['Basic Skills','Untrained','Novice'],['Adept Skills','Novice','Adept'],['Expert Skills','Adept','Expert'],['Master Skills','Expert','Master']
],'each Edge is validated against the rank produced by the previous valid Edge');

result=engine.calculate({Athletics:'Pathetic'},[
 {name:'Master Skills',skillName:'Athletics'},
 {name:'Basic Skills',skillName:'Athletics'},
 {name:'Basic Skills',skillName:'Athletics'},
 {name:'Adept Skills',skillName:'Athletics'}
],12,levels);
assert.equal(result.effectiveRanks.Athletics,'Adept','two Basic Skills progress Pathetic to Novice before Adept');
assert.equal(Object.keys(result.issues).length,1,'only the out-of-sequence Master Edge is invalid');
assert.equal(result.issues[0], 'Requires Expert Athletics before this Edge can increase it.');
assert.deepEqual(Array.from(result.progression.Athletics.filter(x=>x.valid),x=>[x.from,x.to]),[
 ['Pathetic','Untrained'],['Untrained','Novice'],['Novice','Adept']
],'invalid later Edge does not invalidate earlier progression');

result=engine.calculate({Athletics:'Untrained'},[{name:'Expert Skills',skillName:'Athletics'}],6,levels);
assert.equal(result.boosts.Athletics,undefined,'Expert Edge cannot skip Novice and Adept');
assert.match(result.issues[0],/Requires Adept Athletics/,'invalid progression explains required rank');
result=engine.calculate({Athletics:'Untrained'},[{name:'Basic Skills',skillName:''}],1,levels);
assert.equal(result.boosts.Athletics,undefined,'unassigned Edge grants no boost');
assert.match(result.issues[0],/Choose a Skill/,'unassigned Edge is explained');
result=engine.calculate({Athletics:'Untrained'},[{name:'Adept Skills',skillName:'Athletics'}],1,levels);
assert.equal(result.boosts.Athletics,undefined,'Trainer Level requirement is enforced');
assert.match(result.issues[0],/Trainer Level 2/,'level failure is explained');
result=engine.calculate({Athletics:'Novice'},[{name:'Adept Skills',skillName:'Athletics'}],2,levels);
assert.equal(result.effectiveRanks.Athletics,'Adept','Adept Edge raises Novice to Adept');
result=engine.calculate({Athletics:'Master'},[{name:'Master Skills',skillName:'Athletics'}],12,levels);
assert.equal(result.boosts.Athletics,undefined,'rank cannot exceed Master');
result=engine.calculate({Athletics:'Untrained',Stealth:'Novice'},[
 {name:'Adept Skills',skillName:'Stealth'},
 {name:'Basic Skills',skillName:'Athletics'}
],2,levels);
assert.equal(result.effectiveRanks.Athletics,'Novice','progression is tracked independently for each Skill');
assert.equal(result.effectiveRanks.Stealth,'Adept','second Skill receives its own valid progression');

result=engine.calculate({Athletics:'Pathetic'},[{name:'Basic Skills',skillName:'Athletics'}],1,levels);
assert.equal(result.boosts.Athletics,undefined,'a Level 1 Basic Skills Edge cannot raise a Background-Pathetic Skill');
assert.match(result.issues[0],/lowered to Pathetic by the Background/,'the Background restriction is explained in the Skill Edge engine');
result=engine.calculate({Athletics:'Pathetic'},[{name:'Basic Skills',skillName:'Athletics'}],2,levels);
assert.equal(result.effectiveRanks.Athletics,'Untrained','the Background-only restriction no longer applies after character creation');
result=engine.calculate({Athletics:'Novice'},[{name:'Adept Skills',skillName:'Athletics'}],1,{...levels,'Adept Skills':1});
assert.equal(result.boosts.Athletics,undefined,'a Level 1 Skill Edge cannot raise a Skill above Novice');
assert.match(result.issues[0],/cannot raise a Skill above Novice/,'the character-creation rank cap is explained in the Skill Edge engine');
result=engine.calculate({Athletics:'Novice'},[{name:'Adept Skills',skillName:'Athletics'}],2,levels);
assert.equal(result.effectiveRanks.Athletics,'Adept','the Novice cap no longer applies after character creation');
const withEdge=engine.calculate({Athletics:'Untrained'},[{name:'Basic Skills',skillName:'Athletics'}],1,levels);
const afterRemoval=engine.calculate({Athletics:'Untrained'},[],1,levels);
assert.equal(withEdge.effectiveRanks.Athletics,'Novice','acquired Basic Skills Edge raises the effective rank');
assert.equal(afterRemoval.effectiveRanks.Athletics,'Untrained','removing the Skill Edge restores the base rank');
// Each Skill Stunt covers another use of a Skill at Novice Rank or higher (Core p. 52).
result=engine.calculate({Perception:'Novice',Athletics:'Untrained'},[
 {name:'Skill Stunt',skillName:'Perception',choice:'Tracking'},
 {name:'Skill Stunt',skillName:'Perception',choice:'tracking '},
 {name:'Skill Stunt',skillName:'Perception',choice:'Keeping watch'},
 {name:'Skill Stunt',skillName:'Athletics',choice:'Climbing'},
 {name:'Skill Stunt',choice:'Climbing'}
],12,levels);
assert.deepEqual(Object.entries(result.issues),[
 ['1','This Skill Stunt is already taken; choose a different use.'],['3','Requires Athletics at Novice Rank or higher.'],['4','Choose a Skill at Novice Rank or higher.']
]);
console.log('Skill Edge engine: progression and Edge-removal recalculation passed.');
