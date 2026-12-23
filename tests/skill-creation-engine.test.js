const test=require('node:test');
const assert=require('node:assert/strict');
require('../skill-creation-engine.js');
const validate=global.PTUSkillCreationEngine.validate;
const names=['Acrobatics','Athletics','Combat','Intimidate','Stealth','Survival','General Education','Medicine Education','Occult Education','Pokémon Education','Technology Education','Guile','Perception','Charm','Command','Focus','Intuition'];
function validSkills(){return Object.fromEntries(names.map(name=>[name,'Untrained']).map(([name,rank])=>[name,rank]).map(([name,rank],i)=>[name,i===0?'Adept':i===1?'Novice':i<5?'Pathetic':rank]));}
test('accepts the exact starting Background allocation',()=>{
 const result=validate({skills:validSkills(),skillNames:names,level:1});
 assert.equal(result.valid,true);assert.equal(result.counts.Adept,1);assert.equal(result.counts.Novice,1);assert.equal(result.counts.Pathetic,3);
});
test('requires exactly one Adept, one Novice, and three Pathetic Skills',()=>{
 const skills=validSkills();skills.Athletics='Untrained';skills.Combat='Untrained';
 const result=validate({skills,skillNames:names,level:1});
 assert.equal(result.valid,false);assert.ok(result.issues.some(x=>x.includes('exactly 1 different Skill at Novice')));
 assert.ok(result.issues.some(x=>x.includes('exactly 3 different Skills to Pathetic')));
});
test('says which Background Skills are still to raise or lower, never a negative number',()=>{
 assert.deepEqual(validate({skills:{},skillNames:names,level:1}).left,{Adept:1,Novice:1,Pathetic:3});
 assert.deepEqual(validate({skills:validSkills(),skillNames:names,level:1}).left,{Adept:0,Novice:0,Pathetic:0});
 const skills=validSkills();skills.Survival='Adept';skills.Combat='Untrained';
 assert.deepEqual(validate({skills,skillNames:names,level:1}).left,{Adept:0,Novice:0,Pathetic:1},'a second Adept is an issue, not a choice');
});
test('the base ranks stay the Background at every Level: one above Adept is an issue (decided by the user)',()=>{
 assert.equal(validate({skills:{},skillNames:names}).valid,false,'an empty Background is judged whatever the Level');
 const skills=validSkills();skills.Combat='Expert';skills.Stealth='Untrained';
 const result=validate({skills,skillNames:names});
 assert.equal(result.valid,false);assert.ok(result.issues.includes('Background: no Skill may start above Adept Rank.'));
 assert.deepEqual(result.left,{Adept:0,Novice:0,Pathetic:2});
});
test('treats omitted Skill keys as Untrained for counting',()=>{
 const skills=validSkills();delete skills.Intuition;
 const result=validate({skills,skillNames:names,level:1});
 assert.equal(result.valid,true);
});

test('validates only player-assigned base ranks and ignores Edge data',()=>{
 const result=validate({skills:validSkills(),skillNames:names,level:1,edges:[{name:'Basic Skills',skillName:'Combat'}],edgeResult:{effectiveRanks:{Athletics:'Master'}}});
 assert.equal(result.valid,true,"Edge acquisitions and effective ranks are outside this engine's responsibility");
});
