/* What draws several tabs again. While the CREATION or LEVEL UP window works on a copy of the Trainer (app/draft.js), it is the only
 * thing drawn: the tabs behind it keep showing the Trainer as it is saved. */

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
 if(isDrafting()){renderAdvanceDialog();return;}
 renderBuild();
 renderTrainerMoves();
 renderTrainerAbilities();
}

// After a change of the Stat points alone.
function refreshStatViews(){
 if(isDrafting()){renderAdvanceDialog();return;}
 renderStats();
 renderDerived();
 renderAdvance();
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
