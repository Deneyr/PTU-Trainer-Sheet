'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const catalogSource = fs.readFileSync(path.join(__dirname, '..', 'catalog.js'), 'utf8');
const catalog = JSON.parse(catalogSource.match(/window\.PTU_CATALOG = (.*);/s)[1]);
const types = ['Bug','Dark','Dragon','Electric','Fairy','Fighting','Fire','Flying','Ghost','Grass','Ground','Ice','Normal','Poison','Psychic','Rock','Steel','Water'];
const typeAce = catalog.classes.find(x => x.id === 'type-ace');
assert(typeAce && Object.keys(typeAce.typeLinkedSkills).length === 18, 'The catalogue maps Type-Linked Skills for all 18 Types');
assert(/classSpecializations:\[\]/.test(app) && /function typeAceSpecializationId/.test(app), 'Specializations have a separate state collection and stable IDs');
assert(/specializationId/.test(app) && /specializationType/.test(app), 'Type Ace Features reference a specialization rather than a Class acquisition');
assert(/state\.classSpecializations\.push\(spec\)/.test(app) && /entry\.selectedSpecializationId=spec\.id/.test(app), 'Choosing a Type creates/selects a specialization without adding a Class slot');
assert(/state\.classes\.length>=4/.test(app), 'The four-slot limit remains applied to actual Class entries');
assert(/typeAceFeatureIsDuplicate/.test(app) && /includes\('Branch'\)/.test(app), 'Branch Features can repeat across specializations but not within one');
assert(/data-type-ace-root/.test(app) && /ACQUIRE CLASS FEATURE/.test(app), 'The root Class Feature remains an explicit, per-specialization choice');
assert(/Pokémon count\/type for \$\{type\} cannot yet be verified/.test(app), 'Untracked Pokémon counts remain explicit manual review');
assert(/3 Type Ace Features/.test(app) && /typeAceFeatureCount\(node\.id\)/.test(app), 'Move Sync counts acquired Type Ace Features across specializations');
assert(/Only one Type Ace specialization per Chosen Type/.test(app), 'Duplicate Types are validated at specialization level');
assert(/legacyMigration:true/.test(app) && /byLegacyId\.get/.test(app), 'Legacy Type Ace acquisitions and Feature ownership are migrated');
assert(/typeAceRootOwned\(typeAceSpec\)/.test(app), 'The displayed root state is scoped to the selected specialization');
assert(/if\(isTypeAceClass\(removedEntry\)\)/.test(app), 'Removing Type Ace removes its specializations and associated Features together');
assert(/\.type-ace-tab\.is-active/.test(css), 'The Type Ace specialization selector retains its active visual state');

assert(/typeAceRootOwned\(typeAceSpecializations\(\)\.find\(spec=>spec\.type===t\)\)/.test(app), 'A Type tab is marked acquired only when its own root Class Feature is owned');
assert(/sharedAcrossSpecializations/.test(app), 'Shared Type Ace Features are modeled independently from specialization ownership');
assert(/typeAceAggregateStatus\(\)/.test(app) && /typeAceAcquiredSpecializations\(\)/.test(app), 'Type Ace Class validation aggregates only specializations whose root Class Feature is acquired');
assert(/typeAceAcquiredSpecializations\(\)\.map\(x=>x\.type\)\.join\(', '\)/.test(app), 'Type Ace specializations in the Class entry use commas, preserving slash for distinct Classes');
assert(/\.type-ace-tab\.is-active\{border-color:#74808a/.test(css) && /\.type-ace-tab\.is-acquired\{border-color:#c49a68/.test(css), 'Active navigation is visually distinct from acquired-root highlighting');
assert(catalog.features.find(x=>x.id==='type-ace-type-refresh')?.sharedAcrossSpecializations, 'Type Refresh is catalogued as one shared Feature across Type trees');
assert(catalog.features.find(x=>x.id==='type-ace-move-sync')?.sharedAcrossSpecializations, 'Move Sync is catalogued as one shared Feature across Type trees');


// Exercise the real migration function against legacy and current save shapes.
const migrationStart = app.indexOf('function typeAceSpecializationId(');
const migrationEnd = app.indexOf('\nfunction normalizeTrainerProgression', migrationStart);
assert(migrationStart >= 0 && migrationEnd > migrationStart, 'Migration helpers are available');
const migrationSource = app.slice(migrationStart, migrationEnd);
const root = {id:'type-ace-type-ace',name:'Type Ace'};
function migrationContext(state) {
  return {TYPE_ACE_TYPES:types,state,listFeature:id=>id===root.id?root:null,window:{PTU_CATALOG:{features:[{id:'type-ace-type-refresh',classId:'type-ace',sharedAcrossSpecializations:true}]}}};
}
const legacy = {
  classes:[
    {name:'Type Ace',chosenType:'Fire',classInstanceId:'type-ace:fire'},
    {name:'Type Ace',chosenType:'Bug',classInstanceId:'type-ace:bug'},
    {name:'Ace Trainer',level:2}
  ],
  classSpecializations:[],
  features:[
    {featureId:root.id,name:'Type Ace',classId:'type-ace',classInstanceId:'type-ace:fire'},
    {featureId:'type-ace-fire-feature',name:'Fire Feature',classId:'type-ace',classInstanceId:'type-ace:fire',classInstanceType:'Fire'},
    {featureId:'type-ace-bug-feature',name:'Bug Feature',classId:'type-ace',classInstanceId:'type-ace:bug',classInstanceType:'Bug'},
    {featureId:'type-ace-type-refresh',name:'Type Refresh',classId:'type-ace',classInstanceId:'type-ace:fire',classInstanceType:'Fire'},
    {featureId:'type-ace-type-refresh',name:'Type Refresh',classId:'type-ace',classInstanceId:'type-ace:bug',classInstanceType:'Bug'}
  ],level:8,edges:[]
};
const ctx = migrationContext(legacy);
vm.runInNewContext(`${migrationSource}\nnormalizeTypeAceInstances()`,ctx);
assert.strictEqual(legacy.classes.filter(x=>x.name==='Type Ace').length,1,'Multiple legacy Type Ace Class slots collapse into one Class entry');
assert.strictEqual(legacy.classes.length,2,'Unrelated Class entries remain untouched');
assert.deepStrictEqual(legacy.classSpecializations.map(x=>x.type).sort(),['Bug','Fire'],'Every distinct legacy Type becomes a specialization');
assert(legacy.features.find(x=>x.featureId==='type-ace-fire-feature').specializationId==='type-ace:fire','Legacy Fire Feature ownership is preserved');
assert(legacy.features.find(x=>x.featureId==='type-ace-bug-feature').specializationId==='type-ace:bug','Legacy Bug Feature ownership is preserved');
assert(legacy.features.some(x=>x.featureId===root.id&&x.specializationId==='type-ace:bug'&&x.legacyMigration),'Previously implicit legacy root Feature is retained for each legacy acquisition');
assert.strictEqual(legacy.features.filter(x=>x.featureId==='type-ace-type-refresh').length,1,'Legacy per-Type copies of a shared Feature collapse to one acquisition');
assert(!legacy.features.find(x=>x.featureId==='type-ace-type-refresh').specializationId,'A migrated shared Feature is no longer owned by one Type only');
const before = JSON.stringify(legacy);
vm.runInNewContext(`${migrationSource}\nnormalizeTypeAceInstances()`,ctx);
assert.strictEqual(JSON.stringify(legacy),before,'Migration is idempotent and does not duplicate specializations or root Features');

const fresh={classes:[{name:'Type Ace',level:1,selectedSpecializationId:'type-ace:bug'}],classSpecializations:[{id:'type-ace:bug',classId:'type-ace',type:'Bug'}],features:[],level:1,edges:[]};
vm.runInNewContext(`${migrationSource}\nnormalizeTypeAceInstances()`,migrationContext(fresh));
assert.strictEqual(fresh.classes.length,1,'A new Type Ace acquisition remains one Class slot');
assert.strictEqual(fresh.classSpecializations.length,1,'A new Type Ace Class initializes the first Type specialization');
assert.strictEqual(fresh.classSpecializations[0].type,'Bug','The initial specialization is the first Type in the configured list');
assert.strictEqual(fresh.features.length,0,'The initial Type Ace root is not automatically acquired');
const oldest={classes:[{name:'Type Ace',level:3}],features:[],level:3,edges:[]};
vm.runInNewContext(`${migrationSource}\nnormalizeTypeAceInstances()`,migrationContext(oldest));
assert.strictEqual(oldest.classSpecializations[0].type,'Bug','The oldest legacy saves without a saved Type receive the historical first-Type default');
assert(oldest.features.some(x=>x.featureId===root.id&&x.legacyMigration),'The oldest legacy saves retain their previously implicit root Feature');

// Exercise actual specialization helpers.
const helperStart=app.indexOf('function typeAceRootOwned(');
const helperEnd=app.indexOf('\nfunction compactClassTreeGraph',helperStart);
const helperSource=app.slice(helperStart,helperEnd);
const helperCtx={RANKS:['Pathetic','Untrained','Novice','Adept','Expert','Master'],TYPE_ACE_TYPES:types,
 state:{classes:[{name:'Type Ace'}],classSpecializations:[{id:'type-ace:fire',type:'Fire'},{id:'type-ace:bug',type:'Bug'}],edges:[],features:[]},
 catalogFor:kind=>kind==='classes'?[{id:'type-ace',typeLinkedSkills:{Fire:['Focus','Intimidate'],Bug:['Command','Survival']}}]:[],
 rank:name=>({Focus:3,Intimidate:1,Command:3,Survival:1}[name]||1),
 listFeature:id=>id==='type-ace-type-ace'?{id,classId:'type-ace'}:id==='type-ace-branch'?{id,classId:'type-ace',tags:['Branch']}:id==='type-ace-type-refresh'?{id,classId:'type-ace',tags:['Branch'],sharedAcrossSpecializations:true,prerequisites:'Type Ace'}:id==='type-ace-move-sync'?{id,classId:'type-ace',tags:['Branch'],sharedAcrossSpecializations:true,prerequisites:'3 Type Ace Features'}:null,
 prereqStatus:()=>({ok:true,unknown:false,missing:[],review:[]})};
const helperRuntime={...helperCtx,typeAceSpecializations:()=>helperCtx.state.classSpecializations};
const helpers=vm.runInNewContext(`${helperSource}\n({typeAceRootOwned,typeAceAcquiredSpecializations,typeAceFeatureIsDuplicate,typeAceFeatureCount,typeAceSkillRank,typeAceEntryStatus,typeAceNodeStatus,typeAceFeatureIsShared,typeAceAggregateStatus})`,helperRuntime);
const noRootAggregate=helpers.typeAceAggregateStatus();
assert(!noRootAggregate.ok&&noRootAggregate.invalid&&!noRootAggregate.unknown&&noRootAggregate.missing.some(x=>x.includes('at least one specialization'))&&noRootAggregate.review.length===0,'Type Ace is invalid until at least one specialization root Class Feature is acquired; merely selecting or creating tabs does not satisfy this requirement');
helperCtx.state.features=[{featureId:'type-ace-type-ace',classId:'type-ace',specializationId:'type-ace:fire',classInstanceId:'type-ace:fire'},{featureId:'type-ace-branch',classId:'type-ace',specializationId:'type-ace:fire',classInstanceId:'type-ace:fire'}];
assert(helpers.typeAceRootOwned(helperCtx.state.classSpecializations[0]),'Root ownership is true for its own specialization');
assert(!helpers.typeAceRootOwned(helperCtx.state.classSpecializations[1]),'Root ownership does not leak to another specialization');
const repeat={id:'type-ace-branch',name:'Branch Feature',tags:['Branch']};
assert(helpers.typeAceFeatureIsDuplicate(repeat,'type-ace:fire'),'A Branch Feature cannot be acquired twice in one specialization');
assert(!helpers.typeAceFeatureIsDuplicate(repeat,'type-ace:bug'),'A Branch Feature may be acquired in a different specialization');
assert(helpers.typeAceFeatureCount()===2,'Type Ace feature counting counts distinct Feature/specialization acquisitions');
assert.deepStrictEqual(Array.from(helpers.typeAceAcquiredSpecializations(),x=>x.type),['Fire'],'Only the specialization with its root Feature is considered acquired');

const sharedRefresh={id:'type-ace-type-refresh',name:'Type Refresh',classId:'type-ace',tags:['Branch'],sharedAcrossSpecializations:true};
assert(helpers.typeAceFeatureIsShared(sharedRefresh),'Type Refresh is identified as shared');
assert(!helpers.typeAceFeatureIsDuplicate(sharedRefresh,'type-ace:bug'),'An unowned shared Feature is available from every Type tree');
helperCtx.state.features.push({featureId:'type-ace-type-refresh',name:'Type Refresh',classId:'type-ace'});
assert(helpers.typeAceFeatureIsDuplicate(sharedRefresh,'type-ace:bug')&&helpers.typeAceFeatureIsDuplicate(sharedRefresh,'type-ace:fire'),'Acquiring a shared Feature in one tree makes it owned in every tree');
assert(helpers.typeAceFeatureCount()===3,'A shared Feature contributes exactly one global Type Ace Feature acquisition');
const moveSync={id:'type-ace-move-sync',name:'Move Sync',classId:'type-ace',sharedAcrossSpecializations:true};
helperCtx.state.features.push({featureId:moveSync.id,name:moveSync.name,classId:'type-ace'});
assert(helpers.typeAceNodeStatus(moveSync,helperCtx.state.classSpecializations[0]).ok,'Move Sync is valid when three other Type Ace Features are acquired');
helperCtx.state.features=helperCtx.state.features.filter(x=>x.featureId!=='type-ace-branch');
const invalidMoveSync=helpers.typeAceNodeStatus(moveSync,helperCtx.state.classSpecializations[0]);
assert(!invalidMoveSync.ok&&invalidMoveSync.missing.some(x=>x.includes('(2/3)')),'Removing a prerequisite Type Ace Feature invalidates the already-acquired Move Sync node');
assert(/specializationType\?` · \$\{specializationType\}`/.test(app)||/specializationType\?` · \$\{specializationType\}`/.test(app),'HUD labels append the owning specialization to Type Ace Feature names');
const aggregate=helpers.typeAceAggregateStatus();
assert(aggregate.review.some(x=>x.startsWith('Fire:'))&&!aggregate.review.some(x=>x.startsWith('Bug:')),'Type Ace aggregate validation includes only the specialization whose root Feature is acquired');
helperCtx.state.features.push({featureId:'type-ace-type-ace',classId:'type-ace',specializationId:'type-ace:bug',classInstanceId:'type-ace:bug'});
const aggregateBoth=helpers.typeAceAggregateStatus();
assert(aggregateBoth.review.some(x=>x.startsWith('Fire:'))&&aggregateBoth.review.some(x=>x.startsWith('Bug:')),'Acquiring the second root adds that specialization to the aggregate validation');

assert(helpers.typeAceEntryStatus(null,helperCtx.state.classSpecializations[0]).unknown,'A qualifying Type-Linked Skill leaves the untracked Pokémon roster check in REVIEW');
helperRuntime.rank=name=>({Focus:1,Intimidate:1}[name]||1);
const status=helpers.typeAceEntryStatus(null,helperCtx.state.classSpecializations[0]);
assert(!status.ok&&!status.unknown&&status.missing.some(x=>x.includes('Novice')),'Insufficient Type-Linked Skill rank remains a confirmed failure');
assert(/const acquiredTypes=typeAceAcquiredSpecializations\(\)\.map\(x=>x\.type\)/.test(app), 'Chosen Type summary is derived only from acquired root Features');
assert(/acquiredTypes\.join\(' · '\)\|\|'NONE ACQUIRED'/.test(app), 'Chosen Type summary has an explicit empty state instead of showing the selected navigation tab');
assert(/typeAceAcquiredSpecializations\(\)\.length} SPECIALIZATION\$\{typeAceAcquiredSpecializations\(\)\.length===1\?'':'S'\} ACQUIRED/.test(app), 'Class tab specialization counter counts acquired roots only');

console.log('Type Ace specialization model: static, migration and behavioral assertions passed.');
