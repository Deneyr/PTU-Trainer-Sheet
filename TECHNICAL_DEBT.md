# Technical debt

Display defects and styling debt, being fixed before the next rules (see the roadmap in `CLAUDE.md`). Add to it whenever you notice something, and delete a line once it is fixed. Rules the sheet can't apply yet belong in `PENDING.md`.

Defects seen in Chrome, on the six tabs at 1920, 1440, 1250, 1100, 1000, 900, 800, 700, 620, 390 and 320 px wide, with a level 20 Trainer.

## Seen once

22. **The lines of the equipment board** (Equipment & Moves) started from old places of the cards, in one screenshot at 390 px. Not reproduced in 168 tries, with a slow processor too. If it comes back, see `renderEquipmentConnectors()`, which draws them a frame after `updateEquipmentBoardHeight()` moves the cards.

## Readability and touch

12. **Explanations only in a `title`**, out of reach on a touch screen: how Power is worked out.
23. **The end of a long name** typed for an item out of the books is hidden in its field (Inventory & Notes), as a field has only one line.

## Styles

25. **28 `!important`**, most of them to keep the same corners and surface on every button and field. `styles.css` is clean otherwise: 1,807 lines and 38 media queries (v0.4.185), against 2,887 lines, 326 `!important` and 81 media queries at first.

## Speed

19. **A full render takes about 32 ms, and a change that affects prerequisites 23 ms**, with a level 20 Trainer (70 and 59 ms until v0.4.195, more than 100 ms until v0.4.191), against 5 to 20 ms for opening a tab (`npm run visual` measures them). Most of what is left is the browser reading the HTML of every tab, the hidden ones too: drawing only the tab on screen, and the others when they open, would be the next step. Low priority (decided by the user, v0.4.196): the sheet already loads and responds well.
20. **A visit downloads 6.9 MB of code and data** before compression, 5.9 MB of it being the catalogue.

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

Lots 2 and 4 must change next to nothing on the screen. A visual choice outside the defects listed here is shown to the user first. Saves and rules are not touched.

Three guidelines for each lot, from the user: avoid regressions, keep the site as fast, and make the code easy to read for a person or an AI, with comments.
