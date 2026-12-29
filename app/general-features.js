// The General Features: a deck (app/build-deck.js) by category. Those of a Class are taken from its tree.

// The categories in the order they are shown, as drawDeck() takes them.
const FEATURE_CATEGORIES={
 'Pokémon Raising and Battling':{label:'POKÉMON',tone:'pokemon'},
 Training:{label:'TRAINING',tone:'training'},
 Orders:{label:'ORDERS',tone:'orders'},
 Combat:{label:'COMBAT',tone:'combat'},
 Other:{label:'OTHER',tone:'other'}
};
function generalFeatures(){return catalogFor('features').filter(({category})=>category!=='Class Feature');}
// Also shown here: a Feature that isn't in the catalogue, and one whose Class the Trainer no longer has.
function isGeneralFeatureEntry(entry){
 const item=namedItem('features',entry);
 const isGeneral=item?item.category!=='Class Feature'&&!entry.classId:!entry.grantedBy||isOutOfRules('features',entry);
 return isGeneral||isOrphan(entry);
}

function drawGeneralFeatures(entries){
 drawDeck('features',entries,{
  categories:FEATURE_CATEGORIES,icons:'featureCategories',unit:'FEATURE',
  cards:shown=>deckCards(shown.filter(matchesDeckSearch).map(featureCard)),
  field:{
   id:'featureToAdd',listId:'featureCatalogOptions',label:'GENERAL FEATURE',prompt:'Search yours, or choose one to add…',
   items:generalFeatures(),action:'data-feature-add',button:'ADD FEATURE'
  }
 });
}
// A Feature that lost its Class is with the other ones.
function featureCard(judged){
 const {item,entry,index}=judged,category=FEATURE_CATEGORIES[item?.category]?item.category:'Other',{label,tone}=FEATURE_CATEGORIES[category];
 const icon=iconName('features',item?.id)||iconName('featureCategories',category),{maxRank,rankOf}=window.PTUFeatureEngine;
 const isFree=category==='Training'&&entry===freeTrainingEntry(),ranks=item?maxRank(item):1;
 const kicker=[label,isFree&&'FREE',ranks>1&&`RANK ${rankOf(item,entry)} / ${ranks}`].filter(Boolean).join(' · ');
 const fields=item&&!entry.gear?rankControl(item,entry,index)+statChoiceControl(item,entry,'features',index)
  +featurePickControls(item,entry)+choiceControl(item,entry,'features',index):'';
 return entryDeckCard(judged,{icon,tone,fields,kicker});
}

function addFeature(){
 const entry=({id,name})=>({name,featureId:id});
 const added=(item,taken)=>showAdded('features',item,taken);
 addNamed($('featureToAdd'),{list:generalFeatures(),owned:state.features,entry,added});
}
onAction('click',{featureAdd:addFeature});
