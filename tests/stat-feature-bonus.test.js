const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const app=fs.readFileSync('app.js','utf8');
const start=app.indexOf('function statTagOptions(');
const end=app.indexOf('\nfunction progressionSlots',start);
assert(start>=0&&end>start,'Stat bonus model helpers are present');
const source=app.slice(start,end);
const STAT_NAMES=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
const classes=[
 {id:'capture-specialist',name:'Capture Specialist',tags:['Class','+Speed']},
 {id:'aura-guardian',name:'Aura Guardian',tags:['Class','+Attack or Special Attack']},
 {id:'type-ace',name:'Type Ace',tags:['Class','Branch']},
 {id:'druid',name:'Druid',tags:['Class','Special']}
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
 {id:'druid-green-path',name:'Green Path',classId:'druid',className:'Druid',tags:['+Special']},
 {id:'druid-call',name:"Druid's Call",classId:'druid',className:'Druid',tags:['+Special']}
];
const state={level:3,stats:{HP:10,Attack:5,Defense:5,'Special Attack':5,'Special Defense':5,Speed:5},equipmentCards:[],equipmentLoadout:{},classes:[
 {name:'Capture Specialist'},
 {name:'Aura Guardian',statChoice:'Special Attack'},
 {name:'Type Ace'},
 {name:'Druid',statOath:'Wood Oath'}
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
const ctx={STAT_NAMES,EQUIPMENT_SLOTS:[{id:'head'}],state,catalogFor:kind=>kind==='classes'?classes:features,listFeature:id=>features.find(x=>x.id===id),window:{PTU_CATALOG:{classFeatureTrees:{'capture-specialist':['capture-specialist-root'],'aura-guardian':['aura-guardian-root'],'type-ace':['type-ace-root'],'druid':['druid-root']}},PTUEquipmentEngine:{calculateBonuses:()=>equipmentBonuses}},milestoneChoices:()=>[]};
const helpers=vm.runInNewContext(`${source}\n({statTagOptions,statTagBonuses,statFeatureBonuses,effectiveStats,allocatedStatValue,allocatedStatExtra,allocatedStatPoints,statBudget,druidStatForOath})`,ctx);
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
assert.strictEqual(helpers.statBudget(),12,'Feature Stat tags do not inflate the Trainer progression allocation budget');
state.stats.Attack=10;
assert.strictEqual(helpers.effectiveStats().Attack,14,'A high effective Attack includes the four acquired Feature bonuses');
assert.strictEqual(helpers.allocatedStatExtra('Attack'),5,'The manual per-Stat allocation limit reads the five manually assigned points, not the effective total');
assert.strictEqual(helpers.allocatedStatPoints(),5,'The progression budget counts manual allocation only, never Feature bonuses');
assert.strictEqual(helpers.statTagBonuses(['+Attack or Special Attack'],'Attack').Attack,1,'Choosing Attack remains valid even when Feature bonuses make effective Attack exceed its manually allocated value');
assert.strictEqual(helpers.statTagBonuses(['+Special'],'Attack').Attack,0,'A +Special tag without a Druid Oath is not guessed as a Combat Stat');
assert.strictEqual(bonuses.Attack,4,'Wood Oath maps the Druid +Special tag to Attack for every acquired Druid Feature');
assert.strictEqual(helpers.druidStatForOath('Flower Oath'),'Special Attack','Flower Oath grants Special Attack');
assert.strictEqual(helpers.druidStatForOath('Fungal Oath'),'Special Defense','Fungal Oath grants Special Defense');
state.classes.find(x=>x.name==='Druid').statOath='Flower Oath';
const flowerBonuses=helpers.statFeatureBonuses();
assert.strictEqual(flowerBonuses['Special Attack'],4,'Changing to Flower Oath recalculates the root and all acquired Druid Feature bonuses');
assert.strictEqual(flowerBonuses.Attack,1,'Changing the Druid Oath removes its previous Attack bonuses');
assert(/data-key=\"statChoice\"/.test(app),'Acquired Features expose a persistent per-acquisition Stat choice control');
assert(/data-key=\"statOath\"/.test(app)&&/Wood Oath.*Attack/.test(app),'Druid exposes its manual-defined Oath choices and associated Stats');
assert(/druidOathMissing/.test(app),'Druid cannot be considered valid until an Oath is selected');
console.log('Stat Feature Bonus tests passed: 23 assertions');
