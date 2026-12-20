const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const app=require('./helpers/app-source.js');
const start=app.indexOf('function statTagOptions(');
const end=app.indexOf('\nfunction progressionSlots',start);
assert(start>=0&&end>start,'Stat bonus model helpers are present');
const lookup=app.slice(app.indexOf('function sameName('),app.indexOf('function acquiredFeatureIds('));
const source=`${app.slice(start,end)}\n${lookup}`;
const engine={window:{}};for(const file of ['specialization-engine.js','feature-engine.js','progression-engine.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),engine);
const STAT_NAMES=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
const classes=[
 {id:'capture-specialist',name:'Capture Specialist',tags:['Class','+Speed']},
 {id:'aura-guardian',name:'Aura Guardian',tags:['Class','+Attack or Special Attack']},
 {id:'type-ace',name:'Type Ace',tags:['Class','Branch']},
 {id:'druid',name:'Druid',tags:['Class','Special'],choice:{label:'Oath',options:[{name:'Flower Oath',tags:['+Special Attack']},{name:'Fungal Oath',tags:['+Special Defense']},{name:'Wood Oath',tags:['+Attack']}]}}
];
const features=[
 {id:'capture-specialist-root',name:'Capture Specialist',classId:'capture-specialist',tags:['Class','+Speed']},
 {id:'aura-guardian-root',name:'Aura Guardian',classId:'aura-guardian',tags:['Class','+Attack or Special Attack']},
 {id:'type-ace-root',name:'Type Ace',classId:'type-ace',tags:['Class','Branch']},
 {id:'blur',name:'Blur',tags:['+Speed']},
 {id:'fighter-versatility',name:'Fighter’s Versatility',tags:['+Any Stat']},
 {id:'type-expertise',name:'Type Expertise',tags:['Ranked 2','+Any Stat']},
 {id:'class-branch',name:'Branch Training',classId:'capture-specialist',tags:['Class','+Defense']},
 {id:'unknown-special',name:'Unmapped Bonus',tags:['+Special']},
 {id:'druid-root',name:'Druid',classId:'druid',className:'Druid',tags:['Class','Special']},
 {id:'druid-green-path',name:'Green Path',classId:'druid',className:'Druid',tags:[]},
 {id:'druid-call',name:"Druid's Call",classId:'druid',className:'Druid',tags:[]}
];
const state={level:3,stats:{HP:10,Attack:5,Defense:5,'Special Attack':5,'Special Defense':5,Speed:5},equipmentCards:[],equipmentLoadout:{},classes:[
 {name:'Capture Specialist'},
 {name:'Aura Guardian',statChoice:'Special Attack'},
 {name:'Type Ace'},
 {name:'Druid',choice:'Wood Oath'}
],features:[
 {name:'Capture Specialist',featureId:'capture-specialist-root'}, // legacy duplicate of the selected Class root
 {name:'Blur',featureId:'blur'},
 {name:'Fighter’s Versatility',featureId:'fighter-versatility',statChoice:'HP'},
 {name:'Type Expertise',featureId:'type-expertise',statChoice:'Attack'},
 {name:'Branch Training',featureId:'class-branch'},
 {name:'Type Ace',featureId:'type-ace-root',classId:'type-ace',specializationId:'type-ace:fire'},
 {name:'Unmapped Bonus',featureId:'unknown-special'},
 {name:'Druid',featureId:'druid-root',classId:'druid',className:'Druid'},
 {name:'Green Path',featureId:'druid-green-path',classId:'druid',className:'Druid'},
 {name:"Druid's Call",featureId:'druid-call',classId:'druid',className:'Druid'}
]};
const equipmentBonuses=Object.fromEntries(STAT_NAMES.map(stat=>[stat,0]));
const ctx={prunePicks(){},rank:()=>6,STAT_NAMES,EQUIPMENT_SLOTS:[{id:'head'}],state,catalogFor:kind=>kind==='classes'?classes:features,listFeature:id=>features.find(x=>x.id===id),window:{...engine.window,PTU_CATALOG:{classFeatureTrees:{'capture-specialist':['capture-specialist-root'],'aura-guardian':['aura-guardian-root'],'type-ace':['type-ace-root'],'druid':['druid-root']}},PTUEquipmentEngine:{calculateBonuses:()=>equipmentBonuses,equipmentEffects:()=>({stats:Object.fromEntries(STAT_NAMES.map(stat=>[stat,0]))})}},esc:String,prereqStatus:(item,{rank})=>({ok:rank<3,missing:[],reason:'Rank '+rank+' refused'}),milestoneChoices:()=>[]};
const helpers=vm.runInNewContext(`${source}\n({statTagOptions,statTagBonuses,statFeatureBonuses,effectiveStats,allocatedStatValue,allocatedStatExtra,statAllocation,statChoiceMissing,statChoiceControl,classChoiceIssue,rankControl,stepFeatureRank})`,ctx);
assert.deepStrictEqual(Array.from(helpers.statTagOptions(['+Any Stat'])),STAT_NAMES,'+Any Stat exposes all six Trainer Combat Stats');
assert.deepStrictEqual(Array.from(helpers.statTagOptions(['+Attack or Special Attack'])),['Attack','Special Attack'],'alternative Stat tags expose only the two allowed Stats');
const bonuses=helpers.statFeatureBonuses();
assert.strictEqual(bonuses.Speed,2,'A Class root and a General Feature each grant their own +Speed bonus');
assert.strictEqual(bonuses['Special Attack'],1,'A Class with an alternative Stat tag applies its saved choice');
assert.strictEqual(bonuses.HP,1,'+Any Stat applies the selected HP bonus');
assert.strictEqual(bonuses.Attack,4,'A second +Any Stat acquisition and two Druid Features apply independently');
assert.strictEqual(bonuses.Defense,1,'Acquired Class Features contribute their own Stat tags');
assert.strictEqual(bonuses['Special Defense'],0,'Unselected or absent bonuses do not add Stats');
assert.strictEqual(helpers.effectiveStats().HP,11,'Effective Stats include Feature bonuses without mutating allocated Stats');
equipmentBonuses.HP=2;
assert.strictEqual(helpers.effectiveStats().HP,13,'Effective Stats add equipped gear separately from Feature bonuses');
equipmentBonuses.HP=0;
assert.strictEqual(state.stats.HP,10,'Feature bonus calculation leaves manually allocated Stats unchanged');
assert.strictEqual(helpers.statAllocation().total,12,'Feature Stat tags do not inflate the Trainer progression allocation budget');
state.stats.Attack=10;
assert.strictEqual(helpers.effectiveStats().Attack,14,'A high effective Attack includes the four acquired Feature bonuses');
assert.strictEqual(helpers.allocatedStatExtra('Attack'),5,'The manual per-Stat allocation limit reads the five manually assigned points, not the effective total');
assert.strictEqual(helpers.statAllocation().used,5,'The progression budget counts manual allocation only, never Feature bonuses');
assert.strictEqual(helpers.statTagBonuses(['+Attack or Special Attack'],'Attack').Attack,1,'Choosing Attack remains valid even when Feature bonuses make effective Attack exceed its manually allocated value');
assert.strictEqual(helpers.statTagBonuses(['+Special'],'Attack').Attack,0,'An unknown +Special tag is not guessed as a Combat Stat');
assert.strictEqual(bonuses.Attack,4,'Wood Oath gives its tag to every acquired Druid Feature');
state.classes.find(x=>x.name==='Druid').choice='Flower Oath';
const flowerBonuses=helpers.statFeatureBonuses();
assert.strictEqual(flowerBonuses['Special Attack'],4,'Changing to Flower Oath recalculates the root and all acquired Druid Feature bonuses');
assert.strictEqual(flowerBonuses.Attack,1,'Changing the Druid Oath removes its previous Attack bonuses');
// Each Rank applies the tags again, with its own choice (Core p. 58).
const expertise=state.features.find(x=>x.featureId==='type-expertise'),expertiseItem=features.find(x=>x.id==='type-expertise');
expertise.rank=2;
assert.strictEqual(helpers.statChoiceMissing(expertiseItem,expertise),true,'Rank 2 needs its own Stat choice');
assert.match(helpers.statChoiceControl(expertiseItem,expertise,'features',0),/data-key="statChoice"[\s\S]*data-key="statChoice2"/,'One control per Rank');
expertise.statChoice2='Defense';
assert.strictEqual(helpers.statChoiceMissing(expertiseItem,expertise),false,'Every Rank has its choice');
const ranked=helpers.statFeatureBonuses();
assert.deepStrictEqual([ranked.Attack,ranked.Defense],[1,2],'Each Rank increases the Stat chosen for it');
const stepped=state.features.indexOf(expertise),buttons=()=>helpers.rankControl(expertiseItem,expertise,stepped,{}).match(/<button.*?<\/button>/g).map(button=>button.includes('disabled'));
assert.deepStrictEqual(buttons(),[false,true],'The highest Rank can only be lowered');
helpers.stepFeatureRank(stepped,-1);
assert.deepStrictEqual([expertise.rank,'statChoice2' in expertise,expertise.statChoice],[1,false,'Attack'],'Lowering a Rank drops only its own Stat choice');
assert.deepStrictEqual(buttons(),[true,false],'Rank 1 can only be raised');
const strict={id:'x',name:'X',tags:['Ranked 3']};
assert.match(helpers.rankControl(strict,{rank:2},0,{}),/title="Rank 3 refused" disabled/,'A Rank whose prerequisites are unmet is refused, with its reason');
assert.strictEqual(helpers.rankControl({id:'y',tags:[]},{},0,{}),'','Unranked Features have no stepper');
state.features.push({featureId:'druid-green-path',rank:3});features.find(x=>x.id==='druid-green-path').tags=['Ranked 3'];
state.features=state.features.filter((x,i,all)=>all.findIndex(y=>y.featureId===x.featureId)===i);state.features.find(x=>x.featureId==='druid-green-path').rank=3;
assert.strictEqual(helpers.statFeatureBonuses()['Special Attack'],6,'The tags of a Class choice apply again for each Rank');
assert.strictEqual(helpers.classChoiceIssue(classes.find(x=>x.id==='druid'),state.classes.find(x=>x.name==='Druid')),'','A chosen Oath is valid');
delete state.classes.find(x=>x.name==='Druid').choice;
assert.strictEqual(helpers.classChoiceIssue(classes.find(x=>x.id==='druid'),state.classes.find(x=>x.name==='Druid')),'Choose one Oath','Druid needs an Oath');
console.log('Stat Feature Bonus tests passed');
