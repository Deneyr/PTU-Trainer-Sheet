# Technical debt

Display defects and styling debt, to fix together once the sheet complies with the books (see the roadmap in `CLAUDE.md`). Add to it whenever you notice something, and delete a line once it is fixed. Rules the sheet can't apply yet belong in `PENDING.md`.

Measured on v0.4.154 in Chrome, on the six tabs at 1920, 1440, 1250, 1100, 1000, 900, 800, 700, 620, 390 and 320 px wide, with a level 20 Trainer.

## Information lost

1. **Skill names are cut off in the Skill Matrix** (Trainer tab): 5 of 17 at 1920 px, 12 at 1440, 15 at 1100, 14 at 390. At 1000 px all 17 are, down to one letter. The two columns leave no room between the icon, the dice and the Rank.
2. **The Skill Check bonus disappears with the name** (Trainer tab): the `+2` badge is inside the name, so it is cut off first. Show it next to the dice, `2d6+2`.
3. **Party cards** (Pokémons & Party): the nickname and Held Item lines are cut off at most widths.
4. **Class tabs** (Classes & Features): `SURVIVALIST` is cut off at 390 px and below.

## Layout

5. **The page scrolls sideways between about 900 and 1023 px**, on every tab: by 23 px at 1000 and 40 px at 900. The top bar doesn't wrap: the version leaves the screen, `EXPORT` breaks onto two lines and the title touches the buttons. At 900 px the `[INVENTORY]` link goes past the edge too.
6. **The Body equipment card touches the panel header** (Equipment & Moves) when its description takes two lines.
7. **`MOVEMENT` breaks into `MOVEMEN / T`** in Derived Stats around 1000 px.
8. **Empty areas**: right of the profile at 800 px, and under the middle column of Equipment & Moves at 1440 px.
9. **Panels don't share the same right edge** at 1440 px: Pokémons & Party and Inventory stop before the navigation bar.
10. **The milestone selectors touch the left edge** of the Combat Stats panel, without its padding.
11. **The `+` of the empty portrait overlaps the Class names** at 390 px.
12. **The tab bar is cut off at 390 px** with nothing to show that it scrolls.

## Readability and touch

13. **Text under 10 px**: milestone labels and selectors (7 px), Skill Check bonuses, Type tags, gear badges and their `EDIT` button, panel codes such as `CLASS CATALOGUE`, `ADD FEATURE` and `ADD EDGE`.
14. **Controls under 24 px high on a phone**: Skill Rank segments, `−` / `+` buttons, milestone selectors, rule links, equipment sockets.
15. **Explanations only in a `title`**, out of reach on a touch screen: what Virtuoso's `MASTER · 8` means, the Weight Class limits, the source of Skill Check bonuses.

## Styles

16. **`styles.css` is a stack of overrides**: 3,234 lines, 403 `!important`, 95 media queries, and some selectors written up to 20 times. Rebuild it panel by panel.
17. **Too many breakpoints**: the main ones are 1250, 900, 700 and 620 px, but many others are used once or twice (680, 720, 760, 920, 1050, 1120, 1320, 1350, 1450…). Keep a short list.
18. **More than 1,500 distinct hex colours**. Move them to a small set of variables.
19. **19 test files read `styles.css`**, some for an exact string or comment. Replace them with checks of the behaviour before the rebuild.

## Beyond styles

20. **The default wallpaper weighs 1.8 MB**. Existing saves point to its path, so keep it or migrate them.
21. **Two inventories**: the Inventory tab still has the old free text fields for items, Moves and Abilities, next to the Inventory Bag and the Trainer Moves of Equipment & Moves. Merge them without losing the text of existing saves (ask the user first).
22. **The class tree layout exists twice**: `classFeatureGraph()` and `compactClassTreeGraph()`.
23. **`app.js` has 11 lines of more than 1,000 characters**, hard to review. Some tests depend on their exact text.

## Suggested order

Tests (19) first, then shared variables and breakpoints (17, 18), then each panel with its own defects (16 with 1 to 15), and the rest last.
