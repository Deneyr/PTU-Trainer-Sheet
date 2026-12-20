# Technical debt

Display defects and styling debt, being fixed before the next rules (see the roadmap in `CLAUDE.md`). Add to it whenever you notice something, and delete a line once it is fixed. Rules the sheet can't apply yet belong in `PENDING.md`.

Defects seen in Chrome, on the six tabs at 1920, 1440, 1250, 1100, 1000, 900, 800, 700, 620, 390 and 320 px wide, with a level 20 Trainer.

## Seen once

22. **The lines of the equipment board** (Equipment & Moves) started from old places of the cards, in one screenshot at 390 px. Not reproduced in 168 tries, with a slow processor too. If it comes back, see `renderEquipmentConnectors()`, which draws them a frame after `updateEquipmentBoardHeight()` moves the cards.

## Readability and touch

10. **Text under 11 px**: the labels of the windows that are forms. `tests/layout.test.js` checks every text and control of the tabs, but not of the windows.
11. **Controls under 24 px high on a phone**: not checked yet in the windows.
12. **Explanations only in a `title`**, out of reach on a touch screen: how Power is worked out.
23. **The end of a long name** typed for an item out of the books is hidden in its field (Inventory & Notes), as a field has only one line.

## Styles

13. **`styles.css` is still a stack of overrides** outside its `====` sections: 1,803 lines, 29 `!important` and 40 media queries in all (v0.4.183), against 2,887, 326 and 81 at first. Rebuild it panel by panel.

## Beyond styles

17. **The class tree layout exists twice**: `classFeatureGraph()` and `compactClassTreeGraph()`.
18. **`app.js` is one file of 3,429 lines, 186 of them over 300 characters** (the longest has 5,266), hard to review. 18 test files cut it by function name or read its exact text.

## Speed

19. **A full render, or a change that affects prerequisites, takes more than 100 ms** with a level 20 Trainer, against 5 to 20 ms for opening a tab (`npm run visual` measures them).
20. **A visit downloads 6.9 MB of code and data** before compression, 5.9 MB of it being the catalogue.

## Plan

Agreed with the user, one lot at a time. Each leaves the site ready to publish.

1. **Safety net**, done: `npm run visual` compares the look and the speed before and after a change, and `tests/layout.test.js` checks the layout in a browser instead of the text of `styles.css`.
2. **Shared colours and breakpoints**, done: one palette and a short list of widths, at the top of `styles.css`. The declarations that a later one replaced are gone. `tests/styles.test.js` keeps it so.
3. **Styles rebuilt panel by panel**, one tab for each lot, with the defects of that tab (10 to 13). Done: the frame of the site, the Trainer tab, Equipment & Moves, Pokémons & Party, Classes & Features, Skills & Edges and Inventory & Notes. Next: the windows.
4. **`app.js` split**, one file for each tab or window, with readable lines and a single layout of the class tree (17, 18). It stays plain JavaScript, without a build tool.

Lots 2 and 4 must change next to nothing on the screen. A visual choice outside the defects listed here is shown to the user first. Saves and rules are not touched.

Three guidelines for each lot, from the user: avoid regressions, keep the site as fast, and make the code easy to read for a person or an AI, with comments.
