'use strict';
const fs=require('fs');
const path=require('path');
const assert=require('assert');
const vm=require('vm');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const start=app.indexOf('function sameName(');
const end=app.indexOf('\nfunction prerequisiteContext',start);
assert(start>=0&&end>start,'The production Class Feature counter is available');
const sandbox={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','feature-engine.js'),'utf8'),sandbox);
const context={
 state:{classes:[{name:'Ace Trainer'},{name:'Commander'}],features:[{featureId:'ace-extra',name:'Ace Extra',classId:'ace-trainer'}]},
 listFeature:id=>({
  'ace-extra':{id,name:'Ace Extra',category:'Class Feature',classId:'ace-trainer'},
  'ace-trainer-root':{id,name:'Ace Trainer',category:'Class Feature',classId:'ace-trainer'},
  'commander-root':{id,name:'Commander',category:'Class Feature',classId:'commander'}
 }[id]||null),
 catalogFor:kind=>kind==='classes'?[{id:'ace-trainer',name:'Ace Trainer'},{id:'commander',name:'Commander'}]:[],
 window:{...sandbox.window,PTU_CATALOG:{classFeatureTrees:{'ace-trainer':['ace-trainer-root'],'commander':['commander-root']}}}
};
const fn=vm.runInNewContext(`${app.slice(start,end)}\nclassFeatureCount`,context);
assert.strictEqual(fn(),3,'Ordinary Class Features are counted exactly as before: acquired Features plus each selected Class root');
assert.strictEqual(fn('ace-trainer'),2,'Class-specific Feature counts include only the selected Class and its automatically granted root');
assert.strictEqual(context.state.classes.length,2,'Ordinary Classes remain separate entries and consume their own slots');
assert(context.state.classes.every(x=>!Object.prototype.hasOwnProperty.call(x,'selectedSpecializationId')),'Ordinary Class entries do not gain specialization state');
assert(/const check=isTypeAce\?typeAceNodeStatus\(node,typeAceSpec\):prereqStatus\(node\)/.test(app),'Non-Type-Ace class trees continue through the existing prerequisite evaluator');
assert(/classItem\.id==='type-ace'\?typeAceFeatureIsDuplicate\(feature,specializationId\):state\.features\.some/.test(app),'Non-Type-Ace Feature duplicate checks retain their original global behavior');
assert(/cls\.id!=='type-ace'/.test(app),'Automatic Class root ownership remains unchanged for every ordinary Class');
console.log('Class specialization isolation: 7 regression assertions passed.');
