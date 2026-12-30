# Technical debt

Display defects and styling debt, being fixed before the next rules (see the roadmap in `CLAUDE.md`). Add to it whenever you notice something, and delete a line once it is fixed. Rules the sheet can't apply yet belong in `PENDING.md`.

Defects seen in Chrome, on the six tabs at 1920, 1440, 1250, 1100, 1000, 900, 800, 700, 620, 390 and 320 px wide, with a level 20 Trainer.

## Readability and touch

27. **Explanations only in a `title`**, out of reach on a touch screen. Each needs a visual choice, shown to the user first: where the points of a Stat come from (`app/trainer.js`), how a Virtuoso Skill counts and which Rank a Skill Edge gives (`app/skills.js`), the state of a node of a Class tree and why a Feature can't be added (`app/class-tree.js`, `app/choices.js`), what gives an Ability or a Capability of the profile (`app/profile.js`, also in its rules window), and what NEW DAY does (`app/pokemon/eggs.js`, `training.js`). Set aside (decided by the user, v0.4.197): touch screens are not a priority for now.

28. **A few Pokémon pictures may be refused.** jsDelivr answers 403 to some files of the PokeAPI collection, which is over its limit of 50 MB. In a sample of a quarter of the species (v0.4.215), only one large picture was, and the small one took its place. The icons of the Types already come from GitHub: `source` in `data/sprites.yaml` could do the same if more were refused.
29. **What is already taken is red in the lists of Poké Edges and Trainer Features** of the Pokémon window, while the known Moves and Abilities are amber since v0.4.215. The cards of these two weren't part of that change.
30. **The + of the Experience Bank is cut off in a narrow profile**, on Equipment & Moves at 720px, where the profile is only 220px wide (seen in v0.4.226).

## Speed

19. **A full render takes about 32 ms, and a change that affects prerequisites 23 ms**, with a level 20 Trainer (70 and 59 ms until v0.4.195, more than 100 ms until v0.4.191), against 5 to 20 ms for opening a tab (`npm run visual` measures them). Most of what is left is the browser reading the HTML of every tab, the hidden ones too: drawing only the tab on screen, and the others when they open, would be the next step. Low priority (decided by the user, v0.4.196): the sheet already loads and responds well.
20. **A visit downloads 6.6 MB of code and data**, 1.2 MB once compressed as GitHub Pages sends it (v0.4.197). The catalogue is 5.9 MB of it (0.9 MB compressed), half of it the changes of the homebrew version.

## Plan

Agreed with the user, one lot at a time. Each leaves the site ready to publish.

1. **Safety net**, done: `npm run visual` compares the look and the speed before and after a change, and `tests/layout.test.js` checks the layout in a browser instead of the text of `styles.css`.
2. **Shared colours and breakpoints**, done: one palette and a short list of widths, at the top of `styles.css`. The declarations that a later one replaced are gone. `tests/styles.test.js` keeps it so.
3. **Styles rebuilt panel by panel**, done: one section for each tab, one for the windows and one for the base. `tests/layout.test.js` checks every text and control of the tabs and of the windows.
4. **`app.js` split**, done: one file for each tab or window, in `app/`, with readable lines. It stays plain JavaScript, without a build tool. Moving code and rewriting it stay apart. Five steps:
   1. Done: the tests read the source in one place, and the Class trees are placed by one engine.
   2. Done: the Pokémon tab and its windows, moved as they are. The page loads as fast, on a slow network too.
   3. Done: the other tabs and the base, moved as they are. `app.js` is gone, and the tests find functions by name.
   4. Done (v0.4.190): the large shared listeners (clicks, changes, typing) are small functions, kept with their tab and run by `app/actions.js`.
   5. Done: readable lines, file by file. `tests/line-length.test.js` refuses lines over 150 characters (there were 211, the longest of 943). Done (v0.4.191): Classes, Features, Edges and prerequisites. Done (v0.4.192): the Trainer tab, the rules, the species, and the state, lookups and wallpaper. Done (v0.4.193): Equipment & Moves, and Inventory & Notes. Done (v0.4.194): the Pokémons & Party tab, with the dossier in a file of its own, the form of a Pokémon, and the Class tree. Done (v0.4.195): the windows of the Pokémon (Abilities and Moves, Poké Edges, Features, growth, training, eggs, captures).
5. **The rules still in `app/` move into engines**, done (v0.4.210), so that other projects can use them and a rules version can later replace a formula (step 6 of the roadmap). Each step moves without rewriting, and the functions of `app/` only read the Trainer and the catalogue for the engine. Four steps:
   1. Done (v0.4.207): the figures of the Trainer (`app/trainer-values.js`), in `trainer-engine.js`: Stat tags, the Stats with their bonuses, Hit Points and Injuries, Action Points and Evasion. The Injuries are counted in whole numbers: 8 of them on 50 Hit Points left 9 instead of 10.
   2. Done (v0.4.208): the Abilities, Moves and Special Capabilities of the Trainer (`app/trainer-elements.js`), in the same engine: what is owned of the links an Edge or a Feature gives, their sources, the Move of an Ability with Connection, the Special Capabilities with their terrains, and the Moves written on the sheet.
   3. Done (v0.4.209): the prerequisites (`app/prerequisites.js`). `prerequisite-engine.js` says what a context must give, and has the conditions of an element at a Rank, their links, the waivers, the count of [Tag] Features and the Types of the Type-Linked Classes; `feature-engine.js` has `givesFeature`. The context itself still reads `state`, through a dozen functions of `app/` that all read it: building it from a given Trainer would mean rewriting them all, and `asTrainerAt()` still sets `state` back for a moment. Not planned.
   4. Done (v0.4.210): the rules of the view of a Pokémon (`app/pokemon/view.js`), in `pokemon-engine.js`: what the Features of the Trainer and the Poké Edges give it, its figures, what it learns, its Capabilities and what prerequisites read of it. `app/pokemon/view.js` finds in the catalogue and the Trainer what they need. The conversion of an imported file is in `pokemon-import-engine.js`, apart from the rules: it follows the format of another site.

Small display defect: the rules of an element changed by two entries of the same pack, such as Air Cutter or Slash in the homebrew, say “Changed by Homebrew” twice.

Lots 2 and 4 must change next to nothing on the screen. A visual choice outside the defects listed here is shown to the user first. Saves and rules are not touched.

Three guidelines for each lot, from the user: avoid regressions, keep the site as fast, and make the code easy to read for a person or an AI, with comments.
