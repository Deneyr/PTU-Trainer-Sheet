// What every file uses: the names of the rules, the Trainer (`state`), and how it is saved, loaded and imported.
const RANKS=['Pathetic','Untrained','Novice','Adept','Expert','Master'];
const SKILLS=[
 ['Acrobatics','Body'],['Athletics','Body'],['Combat','Body'],['Intimidate','Body'],['Stealth','Body'],['Survival','Body'],
 ['General Education','Mind'],['Medicine Education','Mind'],['Occult Education','Mind'],['Pokémon Education','Mind'],
 ['Technology Education','Mind'],['Guile','Mind'],['Perception','Mind'],
 ['Charm','Spirit'],['Command','Spirit'],['Focus','Spirit'],['Intuition','Spirit']
];
const STAT_NAMES=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
const STAT_LABELS={HP:'HP',Attack:'ATT',Defense:'DEF','Special Attack':'SP. ATK','Special Defense':'SP. DEF',Speed:'SPD'};

// The Trainer, as it is saved. CLAUDE.md explains the fields that must not be confused.
// Its order is that of the saved and exported files.
const state={
 // guidedLevel: the Level last chosen in the window of the creation or the Level up (app/advance.js), else 0.
 // statLog: the Stat points spent while their Level was guided, as {stat, level} (app/history.js).
 // hpMax: the maximum the current Hit Points were last counted with (app/trainer.js), 0 in a save from before.
 level:1,guidedLevel:0,money:5000,injuries:0,ap:5,hp:42,hpMax:0,classes:[],edges:[],features:[],statMilestones:{},statLog:[],skills:{},
 trainerId:'#PTU-00001',region:'KANTO',sex:'',age:'',height:'',weight:'',background:'',avatarData:'',
 equipmentSlots:{},equipmentCards:[],equipmentLoadout:{},
 equipmentLayout:{positions:{},customCards:[],labels:{},hiddenSlots:[],cardPositions:{},silhouetteId:'trainer-a'},
 trainerMoves:[],equipmentInventory:[],notes:[],noteCategories:[],pokemon:[],pokemonParty:[],pokemonStorage:[],eggs:[],
 stats:{HP:10,Attack:5,Defense:5,'Special Attack':5,'Special Defense':5,Speed:5}
};

const TRAINER_KEY='ptu-trainer-sheet-v1';

SKILLS.forEach(([n])=>state.skills[n]='Untrained');
const DEFAULT_STATE=structuredClone(state);
// Inputs whose id is also the saved field name.
const TRAINER_TEXT_FIELDS=['name','background','trainerId','region','sex','age','height','weight'];
const RANK_SKILL_EDGES=['Basic Skills','Adept Skills','Expert Skills','Master Skills'];
const $=id=>document.getElementById(id);
function clamp(value,min,max){return Math.max(min,Math.min(max,value));}
// Makes a text safe to put in HTML.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// The names given, without those that are false or empty.
function classNames(...names){return names.filter(Boolean).join(' ');}
// Texts on one line, without those that are missing.
function dotted(...parts){return parts.filter(Boolean).join(' · ');}
/* An option of a list. One that can't be chosen (disabled) isn't shown (decided by the user), except the one already selected:
 * it stays, with its problem, so that the player sees it and can change it. */
function optionTag(value,label,{selected,disabled}={}){
 if(disabled&&!selected)return '';
 return `<option value="${esc(value)}" ${selected?'selected':''}>${esc(label)}</option>`;
}
// The options of a list, [{value, label}], with the chosen one selected.
function optionTags(options,chosen){return options.map(({value,label})=>optionTag(value,label,{selected:value===chosen})).join('');}
// The foot of a window's form: BACK, and the button that sends it. back: the data attribute of BACK.
function windowFooter(back,label){
 return `<footer class="window-actions"><button type="button" ${back}>BACK</button>`
  +`<button type="submit" class="is-primary">${label}</button></footer>`;
}

let saveFailureReported=false;
function save(){
 // A copy is saved once it is kept (app/draft.js).
 if(isDrafting())return;
 TRAINER_TEXT_FIELDS.forEach(id=>{if($(id))state[id]=$(id).value;});
 state.experience=+$('experience').value;
 state.money=+$('money').value;
 renderProfile();
 try{localStorage.setItem(TRAINER_KEY,JSON.stringify(state));saveFailureReported=false;}
 catch{
  // Once is enough: every change would report it.
  if(!saveFailureReported)alert('This Trainer could not be saved in the browser: storage is full or blocked. Export the sheet to keep your changes.');
  saveFailureReported=true;
 }
}
// Puts other data in place of the whole Trainer. The last source wins.
function replaceTrainer(...sources){
 Object.keys(state).forEach(key=>delete state[key]);
 Object.assign(state,...sources);
}
// Reads saved or imported data. Missing fields return to their defaults.
function applyTrainerData(data){
 replaceTrainer(structuredClone(DEFAULT_STATE),data);
 state.statMilestones=state.statMilestones||{};
 // A file may leave out some Skills: every rule needs them all.
 state.skills={...DEFAULT_STATE.skills,...state.skills};
 state.rulesVersion=window.PTUVersionEngine.startingVersion(rulesCatalog,data,preferredRules());
 useRules();
 normalizeClassChoices();
 normalizeClassPictures();
 normalizeSpecializations();
 normalizeTrainerProgression();
 if(!data.rulesVersion)normalizeGrantedPicks();
 const pendingEquipmentMigrations=normalizeEquipmentState();
 normalizePokemonRoster();
 normalizeNotes();
 TRAINER_TEXT_FIELDS.forEach(k=>{if($(k))$(k).value=state[k]??''});
 render();
 if(pendingEquipmentMigrations){
  const preserved=`${pendingEquipmentMigrations} legacy equipment entr${pendingEquipmentMigrations===1?'y was':'ies were'} preserved`;
  alert(`${preserved} but could not be migrated because the equipment-card limit was reached. Delete some cards and reload to retry.`);
 }
}

function load(){
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem(TRAINER_KEY));}catch{}
 applyTrainerData(saved||{});
}

$('importInput').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 const previous=structuredClone(state);
 try{
  const data=JSON.parse(await file.text());
  if(!data?.skills||!data.stats)throw Error('Invalid PTU Trainer file');
  applyTrainerData(data);save();
 }catch(err){applyTrainerData(previous);alert('Could not import file: '+err.message)}
 e.target.value='';
});

function exportTrainer(){
 save();
 const file=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),link=document.createElement('a');
 link.href=URL.createObjectURL(file);
 link.download='ptu-trainer.json';
 link.click();
 URL.revokeObjectURL(link.href);
}
function resetTrainer(){
 if(!confirm('Reset this Trainer profile?'))return;
 localStorage.removeItem(TRAINER_KEY);
 location.reload();
}
$('exportBtn').addEventListener('click',exportTrainer);
$('resetBtn').addEventListener('click',resetTrainer);
// save() reads these fields itself.
TRAINER_TEXT_FIELDS.forEach(id=>$(id)?.addEventListener('input',save));
