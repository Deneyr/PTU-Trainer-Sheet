# Technical debt

Display defects and styling debt, being fixed before the next rules (see the roadmap in `CLAUDE.md`). Add to it whenever you notice something, and delete a line once it is fixed. Rules the sheet can't apply yet belong in `PENDING.md`.

Defects seen on v0.4.154 in Chrome, on the six tabs at 1920, 1440, 1250, 1100, 1000, 900, 800, 700, 620, 390 and 320 px wide, with a level 20 Trainer.

## Information lost

1. **Skill names are cut off in the Skill Matrix** (Trainer tab): 5 of 17 at 1920 px, 12 at 1440, 15 at 1100, 14 at 390. At 1000 px all 17 are, down to one letter. The two columns leave no room between the icon, the dice and the Rank.
2. **The Skill Check bonus disappears with the name** (Trainer tab): the `+2` badge is inside the name, so it is cut off first. Show it next to the dice, `2d6+2`.
3. **Class tabs** (Classes & Features): `SURVIVALIST` is cut off at 390 px and below.

## Layout

4. **`MOVEMENT` breaks into `MOVEMEN / T`** in Derived Stats around 1000 px.
5. **Empty areas**: right of the profile at 800 px.
6. **Panels don't share the same right edge** at 1440 px: Pokémons & Party stops before the navigation bar.
7. **The milestone selectors touch the left edge** of the Combat Stats panel, without its padding.
8. **The `+` of the empty portrait overlaps the Class names** at 390 px.
9. **The tab bar is cut off at 900 px and below** with nothing to show that it scrolls.

## Readability and touch

10. **Text under 10 px**: milestone labels and selectors (7 px), Skill Check bonuses, Type tags, gear badges and their `EDIT` button, panel codes such as `CLASS CATALOGUE`, `ADD FEATURE` and `ADD EDGE`.
11. **Controls under 24 px high on a phone**: Skill Rank segments, `−` / `+` buttons, milestone selectors, rule links, equipment sockets.
12. **Explanations only in a `title`**, out of reach on a touch screen: what Virtuoso's `MASTER · 8` means, the Weight Class limits, the source of Skill Check bonuses.

## Styles

13. **`styles.css` is a stack of overrides**: 2,887 lines, 326 `!important`, 81 media queries (v0.4.177), and some selectors written up to 20 times. Rebuild it panel by panel.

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
3. **Styles rebuilt panel by panel**, one tab for each lot, with the defects of that tab (13 with 1 to 12).
4. **`app.js` split**, one file for each tab or window, with readable lines and a single layout of the class tree (17, 18). It stays plain JavaScript, without a build tool.

Lots 2 and 4 must change next to nothing on the screen. A visual choice outside the defects listed here is shown to the user first. Saves and rules are not touched.

Three guidelines for each lot, from the user: avoid regressions, keep the site as fast, and make the code easy to read for a person or an AI, with comments.
