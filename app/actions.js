/* What the buttons and the fields of the page do. Each file registers those it draws, by the name of their data attribute:
 *   onAction('click',{statStep:(value,button)=>…})   for <button data-stat-step="HP">
 * One listener serves them all, as drawing a panel again replaces its controls. An element has one action of each kind. The windows with a
 * state of their own (Pokémon, gear card) keep their listeners. */
const ACTIONS={click:new Map(),change:new Map(),input:new Map()};
function onAction(kind,handlers){
 for(const [name,handler] of Object.entries(handlers)){
  if(ACTIONS[kind].has(name))throw Error(`Two actions are named ${name}`);
  ACTIONS[kind].set(name,handler);
 }
}
function runAction(kind,element){
 const name=Object.keys(element?.dataset||{}).find(key=>ACTIONS[kind].has(key));
 if(name)ACTIONS[kind].get(name)(element.dataset[name],element);
}
document.addEventListener('click',({target})=>runAction('click',target.closest('button,[role=button]')));
// What stands for a button is pressed with the same keys.
document.addEventListener('keydown',event=>{
 if(!['Enter',' '].includes(event.key)||event.repeat||!event.target.matches?.('[role=button]'))return;
 event.preventDefault();
 event.target.click();
});
document.addEventListener('change',({target})=>runAction('change',target));
document.addEventListener('input',({target})=>runAction('input',target));

// Enter confirms the field it is typed in. A form with a submit button already does it, and a text area keeps Enter for its new lines,
// except one marked data-one-line: a text of one line that wraps, such as a long name.
const TYPED_FIELDS='input:not([type=checkbox],[type=radio],[type=range],[type=file]),textarea[data-one-line]';
// What is typed in such a text area: a pasted line break is a space.
function oneLine(field){
 if(/\n/.test(field.value))field.value=field.value.replace(/\s*\n\s*/g,' ');
 return field.value;
}
function confirmField(field){
 const addButton=field.closest('.build-add')?.querySelector('button');
 // The list is drawn again: the new field is ready for the next name.
 if(addButton){addButton.click();$(field.id)?.focus({preventScroll:true});return;}
 // Leaving a field saves it. The active one can be its copy, when its panel was just drawn again.
 if(document.activeElement?.matches(TYPED_FIELDS))document.activeElement.blur();
}
document.addEventListener('keydown',event=>{
 const field=event.target;
 if(event.key!=='Enter'||event.repeat||event.isComposing||event.defaultPrevented)return;
 if(!field.matches?.(TYPED_FIELDS)||field.form?.querySelector('[type=submit]'))return;
 if(field.tagName==='TEXTAREA')event.preventDefault();
 // The browser first fills the field with the suggestion that Enter chose in its list.
 setTimeout(()=>confirmField(field));
});
