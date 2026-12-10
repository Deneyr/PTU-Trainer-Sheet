const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'..','skill-edge-engine.js'),'utf8'),{window});
const engine=window.PTUSkillEdgeEngine;
const skills=[['Athletics','Body'],['Acrobatics','Body'],['Technology Education','Mind'],['Command','Spirit']];
let result=engine.calculateBonuses([
 {name:'Categoric Inclination',skillCategory:'Body'},
 {name:'Skill Enhancement',skillNameA:'Athletics',skillNameB:'Command'}
],10,skills);
assert.equal(result.bonuses.Athletics,3,'Body +1 stacks with selected Skill Enhancement +2');
assert.equal(result.bonuses.Acrobatics,1,'Categoric Inclination applies to every Skill in the chosen category');
assert.equal(result.bonuses.Command,2,'Skill Enhancement applies +2 to the second selected Skill');
assert.equal(result.bonuses['Technology Education'],undefined,'unselected category receives no bonus');
result=engine.calculateBonuses([{name:'Skill Enhancement',skillNameA:'Athletics',skillNameB:'Athletics'}],10,skills);
assert.match(result.issues[0],/two different Skills/,'Skill Enhancement requires two different Skills');
assert.deepEqual(Object.keys(result.bonuses),[],'invalid choices grant no bonus');
result=engine.calculateBonuses([
 {name:'Skill Enhancement',skillNameA:'Athletics',skillNameB:'Command'},
 {name:'Skill Enhancement',skillNameA:'Athletics',skillNameB:'Acrobatics'}
],10,skills);
assert.equal(result.bonuses.Athletics,2,'first Skill Enhancement grants its selected bonus');
assert.equal(result.bonuses.Command,2,'first Edge grants its second selected bonus');
assert.equal(result.bonuses.Acrobatics,undefined,'duplicate Skill bonus invalidates the second Edge as a whole');
assert.match(result.issues[1],/only apply once/,'duplicate application is explained');
console.log('Skill Edge bonus engine: 9 assertions passed.');
