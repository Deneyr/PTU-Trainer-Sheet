# Technical debt

Display defects and styling debt, being fixed before the next rules (see the roadmap in `CLAUDE.md`). Add to it whenever you notice something, and delete a line once it is fixed. Rules the sheet can't apply yet belong in `PENDING.md`.

Defects seen in Chrome, on the six tabs at 1920, 1440, 1250, 1100, 1000, 900, 800, 700, 620, 390 and 320 px wide, with a level 20 Trainer.

## Seen once

22. **The lines of the equipment board** (Equipment & Moves) started from old places of the cards, in one screenshot at 390 px. Not reproduced in 168 tries, with a slow processor too. If it comes back, see `renderEquipmentConnectors()`, which draws them a frame after `updateEquipmentBoardHeight()` moves the cards.

## Readability and touch

26. **A Pokémon whose species only another rules version has** (a Trainer moved from the homebrew to the base version): a Feature used on it that teaches a Move of its lists, such as Move Tutor, stops the drawing of the tab, as these Moves aren't in the rules of the Trainer (`featureUseOptions()`, `app/pokemon/features.js`). To fix with that file. The same fault in its form is fixed (v0.4.194).

12. **Explanations only in a `title`**, out of reach on a touch screen: how Power is worked out.
23. **The end of a long name** typed for an item out of the books is hidden in its field (Inventory & Notes), as a field has only one line.

## Styles

25. **28 `!important`**, most of them to keep the same corners and surface on every button and field. `styles.css` is clean otherwise: 1,807 lines and 38 media queries (v0.4.185), against 2,887 lines, 326 `!important` and 81 media queries at first.

## Beyond styles

18. **211 lines of `app/` have over 150 characters** (the longest has 943), hard to review.

## Speed

19. **A full render, or a change that affects prerequisites, takes 60 to 80 ms** with a level 20 Trainer (more than 100 ms until v0.4.191), against 5 to 20 ms for opening a tab (`npm run visual` measures them).
20. **A visit downloads 6.9 MB of code and data** before compression, 5.9 MB of it being the catalogue.

## Plan

Agreed with the user, one lot at a time. Each leaves the site ready to publish.

1. **Safety net**, done: `npm run visual` compares the look and the speed before and after a change, and `tests/layout.test.js` checks the layout in a browser instead of the text of `styles.css`.
2. **Shared colours and breakpoints**, done: one palette and a short list of widths, at the top of `styles.css`. The declarations that a later one replaced are gone. `tests/styles.test.js` keeps it so.
3. **Styles rebuilt panel by panel**, done: one section for each tab, one for the windows and one for the base. `tests/layout.test.js` checks every text and control of the tabs and of the windows.
4. **`app.js` split** (18), one file for each tab or window, in `app/`, with readable lines. It stays plain JavaScript, without a build tool. Moving code and rewriting it stay apart. Five steps:
   1. Done: the tests read the source in one place, and the Class trees are placed by one engine.
   2. Done: the Pokémon tab and its windows, moved as they are. The page loads as fast, on a slow network too.
   3. Done: the other tabs and the base, moved as they are. `app.js` is gone, and the tests find functions by name.
   4. Done (v0.4.190): the large shared listeners (clicks, changes, typing) are small functions, kept with their tab and run by `app/actions.js`.
   5. Readable lines: `renderEntries()` and the other long functions, file by file. `tests/line-length.test.js` refuses lines over 150 characters, and lists the files still to split. Done (v0.4.191): Classes, Features, Edges and prerequisites. Done (v0.4.192): the Trainer tab, the rules, the species, and the state, lookups and wallpaper. Done (v0.4.193): Equipment & Moves, and Inventory & Notes. Done (v0.4.194): the Pokémons & Party tab, with the dossier in a file of its own, the form of a Pokémon, and the Class tree.

Lots 2 and 4 must change next to nothing on the screen. A visual choice outside the defects listed here is shown to the user first. Saves and rules are not touched.

Three guidelines for each lot, from the user: avoid regressions, keep the site as fast, and make the code easy to read for a person or an AI, with comments.
