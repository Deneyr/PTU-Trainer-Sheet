'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const app = require('./helpers/app-source.js');
const { withCalls } = require('./helpers/app-functions.js');
const TESTED = ['NOTE_CATEGORIES', 'OTHER_NOTES', 'NOTE_CATEGORY_LENGTH', 'normalizeNotes', 'noteCategories', 'addNote', 'removeNote', 'sortNote', 'addNoteCategory', 'removeNoteCategory'];
const plain = value => JSON.parse(JSON.stringify(value));

// The functions of the notes, without a page. answer: what the player answers to a question.
function sheet(state, answer = true) {
  const nodes = {}, questions = [], context = {
    state, nodes, questions, esc: String, save() {}, renderNotes() {}, redrawDeck() {}, gameIcon: () => '', iconName: () => '',
    confirm: question => { questions.push(question); return answer; }, document: { querySelector: () => null },
    DECK_VIEWS: { notes: { category: 'All', open: new Set() } }, $: id => nodes[id] ||= { innerHTML: '' }
  };
  vm.createContext(context);
  vm.runInContext(withCalls(TESTED, Object.keys(context)), context);
  context.normalizeNotes();
  return context;
}

test('the free texts of older saves become notes, once, and a note without a category goes to Other', () => {
  const page = sheet({ inventory: 'Rope, map', movesAbilities: ' ', notes: [{ title: 'Quest' }, null] });
  page.normalizeNotes();
  assert.deepEqual(plain(page.state), {
    notes: [{ title: 'Quest', text: '', category: 'other' }, { title: 'Inventory', text: 'Rope, map', category: 'other' }], noteCategories: []
  });
  assert.match(app, /normalizePokemonRoster\(\);\n normalizeNotes\(\);/);
});

test('a save keeps the categories of the player, and a note whose category is unknown goes to Other', () => {
  const page = sheet({
    noteCategories: [{ id: 'own-2', label: 'Rumours' }, { id: 'quests', label: 'Fake' }, { id: '"><b>', label: 'Bad' }, null, { id: 'own-3' }],
    notes: [{ title: 'A', category: 'own-2' }, { title: 'B', category: 'quests' }, { title: 'C', category: 'own-9' }]
  });
  assert.deepEqual(plain(page.state.noteCategories), [{ id: 'own-2', label: 'Rumours' }, { id: 'own-3', label: '' }]);
  assert.deepEqual(plain(page.state.notes.map(({ category }) => category)), ['own-2', 'quests', 'other']);
  assert.deepEqual(plain(page.noteCategories().map(({ label }) => label)), ['Characters', 'Places', 'Quests', 'Sessions', 'Rumours', 'Unnamed', 'Other']);
});

test('a new note goes in the category opened, unfolded, and the tab follows a note that changes category', () => {
  const page = sheet({}), view = page.DECK_VIEWS.notes;
  page.addNote();
  view.category = 'quests';
  page.addNote();
  assert.deepEqual(plain(page.state.notes.map(({ category }) => category)), ['other', 'quests']);
  assert.ok(page.state.notes.every(note => view.open.has(note)));
  page.sortNote(1, 'places');
  assert.deepEqual([page.state.notes[1].category, view.category], ['places', 'places']);
  view.category = 'All';
  page.sortNote(1, 'quests');
  assert.equal(view.category, 'All');
});

test('removing a category of the player keeps its notes, and asks first when it has some', () => {
  const state = () => ({ noteCategories: [{ id: 'own-1', label: 'Rumours' }, { id: 'own-4', label: 'Empty' }], notes: [{ title: 'Ghost', category: 'own-1' }] });
  const refused = sheet(state(), false);
  refused.removeNoteCategory('own-1');
  assert.equal(refused.state.noteCategories.length, 2);
  const page = sheet(state());
  page.removeNoteCategory('own-4');
  assert.deepEqual([page.questions.length, page.state.noteCategories.length], [0, 1]);
  page.removeNoteCategory('own-1');
  assert.match(page.questions[0], /“Rumours”.*Other/);
  assert.deepEqual(plain([page.state.noteCategories, page.state.notes[0].category, page.DECK_VIEWS.notes.category]), [[], 'other', 'other']);
});

test('a new category has an id that no other one uses, and opens', () => {
  const page = sheet({ noteCategories: [{ id: 'own-4', label: 'Rumours' }] });
  page.addNoteCategory();
  assert.deepEqual([page.state.noteCategories.at(-1).id, page.DECK_VIEWS.notes.category], ['own-5', 'own-5']);
});

test('a note is only removed without a question when it is empty', () => {
  const page = sheet({ notes: [{ title: 'Empty' }, { title: 'Kept', text: 'Text' }] }, false);
  page.removeNote(0);page.removeNote(0);
  assert.deepEqual([page.state.notes.map(({ title }) => title).join(), page.questions.length], ['Kept', 1]);
});
