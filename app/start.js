// The tabs, then the start of the page: the last script, once everything else is defined.
function activateTab(tab){
 const allowed=['trainerHud','equipmentMoves','partyManagement','trainerClasses','skillsAndEdges','itemsGear'];
 if(!allowed.includes(tab))tab='trainerHud';
 if(tab!=='equipmentMoves'&&equipmentLayoutEditing){equipmentLayoutEditing=false;renderEquipment();}
 $('dashboard').dataset.activeTab=tab;
 document.querySelectorAll('[data-tab-panel]').forEach(panel=>{const tabs=panel.dataset.tabPanel.split(/\s+/);panel.hidden=!tabs.includes(tab)});
 document.querySelectorAll('.system-nav a').forEach(link=>{
   const active=link.getAttribute('href')==='#'+tab;
   link.classList.toggle('active',active);
   if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 });
 if(tab==='equipmentMoves')requestAnimationFrame(renderEquipmentConnectors);
 if(tab==='trainerHud')renderHudParty();
 if(tab==='partyManagement')renderPokemonParty();
 window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('.system-nav a').forEach(link=>link.addEventListener('click',event=>{
 event.preventDefault();
 activateTab(link.getAttribute('href').slice(1));
}));
document.querySelectorAll('.nav-hint').forEach((hint,index)=>hint.addEventListener('click',()=>{
 const tabs=['trainerHud','equipmentMoves','partyManagement','trainerClasses','skillsAndEdges','itemsGear'];
 const current=tabs.indexOf($('dashboard').dataset.activeTab);
 activateTab(tabs[(current+(index===0?-1:1)+tabs.length)%tabs.length]);
}));
addIconSheet();
activateTab('trainerHud');
startSaves(load());
