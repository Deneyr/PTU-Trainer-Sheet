// What draws several tabs again.

function renderBuild(){
 ['classes','edges','features'].forEach(renderEntries);
 renderProgressionCounts();
 renderProfile();
 renderSkills();
 renderStats();
 renderDerived();
 renderAdvance();
}
// Everything that depends on prerequisites: to call after a change of level, Skills, Edges, Features, Classes or Pokémon.
function refreshPrerequisiteViews(){
 renderBuild();
 renderTrainerMoves();
 renderTrainerAbilities();
}

function render(){
 renderExperience();
 $('money').value=state.money??5000;
 renderBuild();
 // It also draws the Moves and the Abilities.
 renderEquipment();
 renderInventory();
 renderNotes();
 renderPokedexSearch();
 renderPokemonParty();
}
