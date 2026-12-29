# CLAUDE.md

Automated Trainer character sheet for **Pokémon Tabletop United (PTU) 1.05**. It is a static HTML/CSS/vanilla JS page with no framework, bundler or runtime dependency. It is deployed to GitHub Pages, and all data stays in the browser.

## Working agreement

- Reply to the user in French. Keep code, UI labels, rule terms and repo docs in English.
- Prioritise clean code, robustness and responsive design. Work out how a change fits the architecture first; don't add a localised patch or a class-specific special case where data or a shared helper would do.
- Never invent or paraphrase game mechanics. Check the PDFs in `documentation/` and cite the page. If the book is ambiguous, ask.
- Every behaviour change needs a regression test. Run `npm run validate` before calling work done.
- **No regression and no slowdown.** Before changing the styles or the rendering, run `npm run visual:save`; after it, `npm run visual` lists each screenshot that differs and each time that got slower. Look at every difference, and explain it.
- **Write for the next reader**, human or AI: short functions and lines, names that say what things are, and a comment for the reason or the rule behind the code rather than for what it does.
- Don't claim a visual result you haven't seen in a browser. `tests/layout.test.js` is the only test that draws the page.
- **Mock-ups** of a visual change are screenshots in `.mockups/` (git-ignored), given to the user by their path. Delete those of a change once it is decided or done, so that the folder only holds what is still being discussed.
- **Other projects reuse this one** (catalogue, engines, and later the panels), but it knows nothing of them: its purpose stays a pleasant, automated sheet for PTU players. Keep rule logic in pure engines, and update `INTERFACE.md`, which documents what they can take, whenever a part of it changes.

## Commands

```bash
npm install                                # once: yaml, the only (dev) dependency
npm run build:data                         # data/*.yaml → catalog.js + catalog.json
npm run build:icons                        # data/icons.yaml → assets/icons/icons.js (downloads only what is new)
npm run validate                           # check + test + build:pages (same steps as CI)
npm test                                   # node --test tests/*.test.js
node --test tests/skill-edge-engine.test.js  # one file; run from the repo root (tests use relative paths)
npm run visual:save                        # screenshots of every tab and window at every width, and speed, into .visual/ (about 5 min)
npm run visual                             # the same after a change: report in .visual/index.html. -- edges: only these scenes
npm run compare:reference                  # documentation/data → documentation/comparison/index.html (local only)
npx serve .                                # or any static server; README's python server also works
```

Node 22+, and Google Chrome for the layout test and the visual comparison. On this Windows machine, `git` and `python` are not on PATH.

## Architecture

Classic scripts share one global scope. Load order in `index.html` matters:

`assets/backgrounds/manifest.js` → `assets/icons/icons.js` → `catalog.js` → the fifteen engines → `app/` (`state.js` first, `start.js` last)

The functions of one file can call those of any other, as everything is loaded before `app/start.js` starts the page. Only what runs while a file loads (constants, `addEventListener`) needs the files before it.

| File | Role |
|---|---|
| `data/` | Rules data in YAML, the only place to edit it. Format and conventions: `data/README.md` |
| `data/coverage.yaml` | Inventory of every page of the books: transcribed, applied, missing (and what it waits for) or no rule. `tests/coverage.test.js` checks it |
| `scripts/build-catalog.js` | Validates `data/` and generates both catalogue files. `FIELDS` lists the accepted fields |
| `catalog.js` | Generated. `window.PTU_CATALOG`: 61 classes, 61 edges, 539 features, 76 `grantedFeatures` (only gained through another Feature, including Recipes), 396 `abilities`, 5 `abilityKeywords`, 648 `moves`, 33 `moveKeywords`, 10 `rangeKeywords`, 17 `skills`, 65 `rules` (reference rules), 21 `itemSections`, 430 `items`, 20 `pokeEdges`, `pokeEdgeRules` (what they share), 88 `capabilities`, `capabilityGroups`, `damageChart`, 36 `natures`, `experienceChart`, 766 `species` (31 of them variants), `relations`, `classFeatureTrees` (class id → feature ids) |
| `catalog.json` | Generated. Same data as plain JSON. Used by a test, not published |
| `prerequisite-engine.js` | `PTUPrerequisiteEngine`: evaluates prerequisite conditions, also used by the data build. Its header says what a context must give. It also has the conditions of an element at a Rank, their links, the waivers, and the facts a context works out |
| `skill-edge-engine.js` | `PTUSkillEdgeEngine`: rank-up Edge chains per Skill, Virtuoso, and flat Skill Check bonuses |
| `skill-creation-engine.js` | `PTUSkillCreationEngine`: the Background Skills (the base Ranks, judged at every Level), and those left to raise or lower |
| `equipment-engine.js` | `PTUEquipmentEngine`: normalises gear cards and loadout, sums Stat bonuses, applies the effects of linked items, and gives the attacks of Weapons |
| `capability-engine.js` | `PTUCapabilityEngine`: Power, jumps, movement, Throwing Range and Weight Class. Edges declare `capabilityBonuses`, `capabilityPerEvasion` or `capabilitySkillSubstitute` in the catalogue |
| `progression-engine.js` | `PTUProgressionEngine`: milestones, Stat points and their allocation, Edge and Feature slots, bonus Skill Edges, and what is left to choose |
| `trainer-engine.js` | `PTUTrainerEngine`: Stat tags, the Stats with their bonuses, Hit Points and Injuries, Action Points and Evasion of a Trainer, and which Abilities, Moves and Special Capabilities it has from what gives them |
| `specialization-engine.js` | `PTUSpecializationEngine`: options chosen with a Class, `[Branch]` specializations, and migration of older saves |
| `feature-engine.js` | `PTUFeatureEngine`: Feature Ranks, Stat choice of each Rank, Features, Abilities and Moves given by other Features, and picks |
| `version-engine.js` | `PTUVersionEngine`: builds the catalogue of a rules version from the changes of each patch, compares two catalogues (used by the data build), and finds an element in any version |
| `item-engine.js` | `PTUItemEngine`: finds an item from the name typed in the inventory, with its variant and price |
| `pokemon-engine.js` | `PTUPokemonEngine`: Level, Stats, Base Relations and Hit Points of a Pokémon, slots of its Abilities, sources of its Moves, what a Level or an evolution brings, what Features and Poké Edges give it, its figures and Capabilities, and the places of the roster (party and storage) |
| `pokemon-import-engine.js` | `PTUPokemonImportEngine`: a Pokémon from the JSON file of another site, through the catalogue given (`pokemonFromFile`) |
| `class-tree-engine.js` | `PTUClassTreeEngine`: links between the Features of a Class, and the place of each one in its tree |
| `capture-engine.js` | `PTUCaptureEngine`: Capture Rate of a wild Pokémon, modifiers of the Balls, items and Features, Accuracy and Capture Rolls |
| `app/state.js` | Names of the rules, `state`, the small helpers (`$()`, `esc()`, `classNames()`, `optionTag()`, `optionTags()`, `windowFooter()`), and how the Trainer is saved, loaded and imported |
| `app/actions.js` | `onAction()`: the table of what the buttons and the fields do, filled by each file, and the Enter key |
| `app/lookups.js` | Finds the elements of the catalogue, in the rules version of the Trainer: `useRules()`, `catalogFor()`, `listElement()`, and `byId()` and `byName()`, which index each list |
| `app/icons.js` | `gameIcon()`: the icons of the Skills, Edges, General Features and gear, from game-icons.net (`data/icons.yaml`). Their licence asks to name their authors, at the foot of the page |
| `app/wallpaper.js` | Background image, logo, and the images chosen by the player |
| `app/acquisitions.js`, `choices.js`, `picks.js` | Entries of the Classes and Features, the options and Ranks chosen with them, and the elements they let pick |
| `app/prerequisites.js` | `prerequisiteContext()`, `prereqStatus()` |
| `app/gear-entries.js` | The Edges and General Features that the gear worn gives, as entries derived from its cards, and the options they ask for. `activeElements()` is every Edge and Feature that applies, those of the gear included |
| `app/trainer-elements.js`, `trainer-values.js` | What the Trainer has for good (Abilities, Moves, Special Capabilities), and their figures (Stats, Hit Points, slots, Evasion), read from `state` and the catalogue for `trainer-engine.js` |
| `app/skills.js`, `profile.js`, `trainer.js` | The Trainer tab: Skill Matrix; profile; Experience, Combat Stats, derived values and Hit Points |
| `app/builds.js` | What the lists of Classes, Edges and General Features share: `renderEntries()`, how an entry is judged (`judgeEntry()`), the parts of its card, and adding or removing one |
| `app/build-deck.js` | A list drawn as a deck: the gauge of the slots, the tabs, the search, and the cards that unfold in place. `drawDeck()` draws the Edges and the General Features, and the gear cards use its parts |
| `app/classes.js`, `class-tree.js`, `edges.js`, `general-features.js` | How each list is drawn. Only the selected Class is, with its tree |
| `app/validation.js` | What is reported above these lists |
| `app/history.js` | The Level of each choice made while its Level is guided, and what their order breaks |
| `app/draft.js` | The copy of the Trainer that the CREATION and LEVEL UP window works on: opened, started again, given up or applied |
| `app/retraining.js` | Retraining (Core p. 22): the dated choices that can be given back, their cost, what still needs them, and what takes their place |
| `app/advance.js` | The START CREATION / LEVEL UP button and its window, step by step, and the Level window (Milestone, correction). It takes through the same functions as the tabs |
| `app/rules.js`, `element-rules.js`, `feature-rules.js`, `species.js` | The window of the rules and its links; the rules of each kind of element; those of a Feature, a Class or an Edge; the entry of a species |
| `app/element-cards.js` | The cards of the Moves and Abilities, the same for the Trainer, the Pokémon and the list to choose from: `moveCard()`, `abilityCard()`. Never draw one elsewhere |
| `app/inventory.js` | The Inventory & Notes tab |
| `app/equipment/` | Equipment & Moves: the board and its sockets (`board.js`, `layout-editor.js`), the lines between them (`connectors.js`), gear cards (`cards.js`, `editor.js`), Moves and Abilities (`moves.js`) |
| `app/page.js` | `render()` and `refreshPrerequisiteViews()`, which draw several tabs again |
| `app/pokemon/view.js` | What the sheet shows about a Pokémon, from its record: `pokemonView()`, `pokemonLearning()`. They find in the catalogue and the Trainer what `pokemon-engine.js` needs |
| `app/pokemon/art.js` | Pictures, colours and sceneries of the Types, and marks |
| `app/pokemon/party.js` | The Pokémons & Party tab: party, storage, the party on the Trainer tab, and drag and drop |
| `app/pokemon/stats.js` | The Stats of a Pokémon as bars, by Base or in the usual order, with what the Base Relations leave to each one |
| `app/pokemon/dossier.js` | The dossier of the selected Pokémon: profile, forms of a Scene, problems, and the panels of its Moves, Abilities and Skills |
| `app/pokemon/form.js`, `learn.js`, `growth.js`, `training.js`, `eggs.js`, `capture.js`, `import.js` | One window each: the form of a Pokémon, its Abilities and Moves, Experience and evolution, training, eggs, captures, and the report of an import |
| `app/pokemon/poke-edges.js`, `features.js` | Poké Edges, and Features used on a Pokémon: shown in the dossier and in the window of `learn.js` |
| `app/start.js` | `activateTab()` and the start of the page. Always the last script |
| `styles.css` | All styling |
| `scripts/build-pages.js` | Copies `index.html`, the styles, the scripts and the assets to `dist/` (git-ignored; never edit it) |
| `scripts/site-files.js` | The scripts of the site, read from `index.html`. Used by the build, the syntax check (`scripts/check-syntax.js`), the visual comparison and the tests |
| `scripts/visual-check.js` | Compares screenshots and speed before and after a change. `scripts/visual/` holds the browser (`browser.js`, also used by `tests/layout.test.js`), the scenes (`scenes.js`), the demonstration Trainer (`trainer.js`) and the comparison of pictures (`png.js`). Add a new tab or window to `scenes.js` |
| `scripts/compare-reference.js` | Compares the core and the homebrew of the reference site (`documentation/data`, git-ignored) with each other and with our base. `scripts/reference/` holds its readers (`read-reference.js`, `read-catalog.js`), the pure comparison (`compare.js`) and the pages (`report.js`) |

**Engines are pure**: no DOM, no access to `state`, inputs passed as arguments. Put new rule logic there. A new script only has to be added to `index.html`: the build, the checks and the tests read their list there.

### State and data flow

There is one mutable global, `state`, saved to localStorage under `ptu-trainer-sheet-v1`. The wallpaper has its own key, `ptu-trainer-wallpaper-v1`.

- **Rules version:** `state.rulesVersion` is the id of a version of `data/trunk.yaml`. `catalog.js` holds the first version in full and the `changes` of each other one from its parent. A custom version has a `from` (a trunk version): it stands beside the trunk, nothing builds on it, and it is never the default by itself. `useRules()` sets `window.PTU_CATALOG` to the catalogue of the Trainer's version, and `rulesCatalog` keeps the published one: call it after changing the version, before rendering. A save without a version is on the first one. The default for new Trainers has its own key, `ptu-default-rules-v1`. An entry that only another version has is never deleted: `isOutOfRules()` flags it and it has no effect.
- **Startup:** `load()` → `applyTrainerData()`, which resets `state` to its defaults, applies the save, then runs `normalizeSpecializations()` → `normalizeTrainerProgression()` → `normalizeEquipmentState()` → `render()`. JSON import uses the same function. Old saves must keep loading, so any change to the state shape needs a migration there.
- **Change:** a file registers what its controls do by data attribute, `onAction('click',{statStep:…})` for `data-stat-step` → a small function changes `state` → calls the relevant `render*()` → `save()`. Rendering replaces `innerHTML`. Don't add a listener on `document` for a button; an element has one action of each kind. The windows of the Pokémon and the gear editor have listeners of their own.
- `refreshPrerequisiteViews()` re-renders everything that depends on prerequisites. Call it after changing level, Skills, Edges, Features or Classes.
- Store only player choices. Derive everything else on render.

Values that must not be confused:

- **Skills:** `state.skills` is the *base* (Background) rank. `rank(name)` returns the *effective* rank, 1–6, including Edges. Use `rank()` for what asks for a Rank: prerequisites, Weapon Moves, options. `wornRank(name)` adds the Ranks of the gear worn, up to Master: use it for the dice and what is shown. What gear gives never meets a prerequisite (decided by the user): `trainerAbilities(false)`, `trainerMoves(false)` and `trainerSpecialCapabilities(false)` leave it out. `effectRanks()` is `wornRank()` except that a Virtuoso Skill counts as 8: use it only for effects that scale with a Rank, never for dice or prerequisites.
- **Stats:** `state.stats` is the *manual allocation*, including the 10/5 baseline. `effectiveStats()` adds Feature and equipment bonuses. The budget and caps use only the allocation; HP, Evasion and the radar use effective values.
- **Hit Points of the Trainer:** `state.hp` are the current ones, and `state.hpMax` the maximum they were last counted with: `followMaxHP()` adds what the maximum gained since, or takes what it lost (decided by the user).
- **Acquisitions** are records such as `{name, featureId, classId, className, level, rank, statChoice, statChoice2}`. `rank` defaults to 1, and each Rank has its own Stat choice. A Class entry keeps its options (Ability, Oath, Mentor Skills…) in `choice`, `choice2`. A Feature with a `choice` in the catalogue (Abilities or Moves to choose) stores it in `choice`, `choice2`… too, with new options at each Rank: `choiceCount()` gives the number allowed now. An option with a `classChoice` is only open with that choice of its Class (Embrace, Oath). Match on `featureId`; name matching exists only for legacy saves.
- **Class roots:** taking a Class implicitly grants its root Feature, which is *not* stored in `state.features`. `acquiredFeatureIds`, `classFeatureCount`, `statFeatureBonuses`, `renderProfile` and `renderValidation` each account for this.
- **Granted Features** are derived, never stored: `ownedFeatureIds()` is the acquired ones plus `grantedFeatureIds()`. They meet prerequisites but use no slot and don't count as Class Features (agreed with the user for Martial Achievements).
- **Picked elements** (Elite Trainer, Capture and Trickster Techniques, Dilettante…) are ordinary entries of `state.features` or `state.edges` with `grantedBy` (Feature id) and `pick`. Every calculation sees them, but they use no slot and don't count as Class Features. `pickSources()` lists what is open, and `prunePicks()` drops those whose source is gone: call it after removing or lowering an acquisition. Picks of Edges (Ow The Edge, Hobbyist…) count and are reported with the Edges, and chosen in the Edges step of the window; picks of Features stay with the Features (decided by the user). `picksOf(type)` gives those of one kind. The fields of a pick are in the Class trees, or on the card of a General Feature (`featurePickControls()`). A source with a `scope` is made in one entry of a `[Branch]` Class (Researcher's Field Feature): its Features are all in the tree of the Class, where the free one is taken with ＋ FREE, never from a list (`isTreePick()`, asked by the user).
- **Abilities and Moves of the Trainer** are derived by `trainerAbilities()` and `trainerMoves()`, never stored: the options chosen in a `choice` with `of: ability` or `of: move`, the `ability` of a chosen option (Embrace, Oath), and the `ability` and `move` links in `grants`. `state.trainerMoves` only holds what is entered by hand, such as weapon Moves. `elementsOf(kind, item)` also returns the ones meant for a Pokémon (`pokemon`) or for a time (`temporary`), which only appear in the rules.
- **STAB** is data (`stab` in the catalogue, on an Edge, a Feature or an Ability): no code for a given one. `damageBase()` of the Pokémon engine applies it for both, with the Types of a Pokémon and none for a Trainer, whose sources come from `trainerStab()`. Struggle Attacks, Weapon Moves (`weaponRank`) and the Moves that only [Weapon] Features teach (`movesTaughtByWeapon()`) never have it (Core pp. 240, 287).
- **Capabilities** are derived too. Those with a figure (`value` in the catalogue) come from `trainerCapabilities()`; the Special ones from `trainerSpecialCapabilities()`, with their sources and the terrains of Naturewalk. Abilities, Moves and items list theirs in a `capabilities` field, because their ids are only unique in their own list; Features and Edges use `grants`.
- **Pokémon:** `state.pokemon` holds the records (format at the top of `pokemon-engine.js`), and `state.pokemonParty` and `state.pokemonStorage` the places, by id. Every place that shows one goes through `pokemonView()`. `damage` is stored rather than the current Hit Points, and the Level is derived from `experience`. Change them with `updatePokemon()` or `movePokemon()`, which normalise, render and save. Experience goes through `experienceChange()`: the Levels it gives wait in `seenLevel` (0 when nothing is left to see, as in a save from before), and the dossier shows LEVEL UP until the player presses DONE in the growth window, which follows Core p. 202. A correction in EDIT leaves nothing to see. Loyalty starts at 2, from 0 to 6, and the player enters the Nature freely or rolls it (decided by the user).
- **Abilities and Moves of a Pokémon** are stored as links (`{id, name, choice}`), without their source: `pokemonLearning()` derives it from the species and the stages before it, so a taught Move becomes natural at the Level that teaches it. The Move of an Ability with Connection is derived too, and takes a place. Anything outside the lists of the species is accepted as “Other source”, uses no Ability slot and doesn't count as taught.
- **Poké Edges:** `pokemon.pokeEdges` holds `{id, name, rank, choice, species, granted}`. Their effects are data (`applies` and `choice` in the catalogue), summed by `edgeEffects()`: no code for a given one. `granted` is for one given by a Feature: no cost, no prerequisites. Lost prerequisites are reported, never removed.
- **Features and Pokémon:** `onPokemon` in the catalogue says what a Feature changes for good on a Pokémon (`data/README.md`): no code for a given one. Those with `always` are derived by `alwaysOnPokemon()`, never stored. `pokemon.features` holds one `{id, name, choice, choice2}` for each use of the others, judged by `featureUses()` and summed by `featureEffects()`. Change them with `setFeatureUses()`: the Move a Feature teaches is learned and forgotten with it. A Move taught for Tutor Points counts as taught, not as a TM (Core p. 200).
- **Prerequisites about Pokémon** (`ownedPokemon`) read `ownedPokemonFacts()`, which leaves out what the judged element or its Class changes. It uses `acquiredFeatureIds()`: granted Features would loop. A change of the Pokémon must call `refreshPrerequisiteViews()`.
- **Tutor Points** are derived by `tutorLedger()`. Only `tmPoints` (the most TM Moves ever paid, which `updatePokemon()` keeps) and `otherPoints` (entered by hand, negative for points gained) are stored.
- **Experience given to several Pokémon** goes through the training window (`trainingDialog`). What changes it is data (`experience` in the catalogue, on Edges and Features), read by `trainingRules()` and `experiencePercent()`. `pokemon.trained` says which ones had their Experience Training today. EXP on the dossier stays the raw amount typed.
- **Eggs** are records of their own, in `state.eggs` (format at the top of `pokemon-engine.js`), handled in `nurseryDialog`. What makes one is data (`egg` in the catalogue, on an Edge or a Feature): no code for a given one. Its traits are chosen or rolled when it hatches. `newDay()` makes every egg older and opens the Experience Training again, from both windows.
- **Captures** are made in `captureDialog`. The encounter (`capture.values`) stays in memory and is never saved. What changes the rolls is data (`capture` in the catalogue, on an item, an Edge or a Feature): no code for a given one. An `ask` is a question to the player about what the sheet can't know, and a condition it can't judge is `null`, shown as such. Nothing is blocked: the Game Master can have the Pokémon caught anyway.
- **Imported Pokémon** (decided by the user) come from the JSON files of another site, through ⇪ IMPORT on the party tab. `pokemonFromFile()` (`pokemon-import-engine.js`) is pure: what a file holds is taken as it is, if its species and elements are in the Trainer's rules version; what it leaves out is assumed as for a Pokémon caught (the least Experience of its Level, Loyalty 2, no Injury); what the sheet can't read (Poké Edges, the changes the other site makes to a Move, its Stat bonuses) is left out, and the report says so. The nickname is kept as it is. Each Pokémon joins the party, or the storage once it is full.
- **Trainer Experience** for a new species (Core p. 461) is proposed on a capture, a hatching and an evolution, with `newSpeciesField()`: the sheet doesn't record the species owned in the past, so the player can untick it.
- **Inheritance Moves:** `pokemon.inheritance` is the list of what it can inherit. `inheritMoves()` says which known Moves count as inherited, up to `inheritanceLimit()`. An Egg Move outside this list, and not taught by a Feature, is reported. `also` on a source of Moves holds the other lists that have it: read them all with `moveGroups()`.
- **Skills of a Pokémon** are derived by `skillRolls()` from the species, `skills` (rolls the Game Master assigned) and `background`.
- **Evolution:** `nextEvolutions()` reads the steps of the species. The sheet checks `minLevel` and `move`, shows `condition` and `item`, and never blocks. `evolvePokemon()` keeps the record and only changes the species, Abilities, Moves and, if asked, the Stat points. A species that isn't in its own evolution steps (fusions, some forms) has none.
- **Base Relations** (Core p. 198): `relationLimits()`, `relationTiers()` and `relationProblems()` of the Pokémon engine judge the Base and the points, never what a form changes. A `＋` that breaks them is marked, never blocked (decided by the user). The order of the Stats is a preference of the browser, under `ptu-pokemon-stat-order-v1`, not of the Trainer.
- **Forms of a Scene** (Mega Evolution): `pokemon.form` is the name of a form of the species with `statChanges`, and `pokemonView()` applies it. What lasts (problems, Poké Edges, Features, prerequisites of the Trainer) must be judged with `lastingView()`, without the form.
- **Variants** (GoT pp. 31–36) are in `variants.yaml`, which only says what changes: the build makes an entry from the species of each rules version (`variantOf`), so a patch of the species changes them too. `nextEvolutions()` marks as `variant` those that only the evolution has: the Game Master says whether they exist. What the book leaves open goes in their `note`, never invented.
- **Pictures of Pokémon** are never stored here: `data/sprites.yaml` gives their address in an outside collection (chosen by the user), and `pokemon.image` one chosen by the player. Draw them with `pokemonArt()` or `speciesArt()`, which keep the icon of the Type for when they can't be loaded. Each Type has one colour, `--type`, the same everywhere: the 18 must stay far from each other to the eye (asked by the user, tested), and `--type-tint` is the filter that gives it to the icon of the collection. `pokemonTypeTag()` shows its symbol and its name everywhere, tighter on the small cards of the party (chosen by the user). `typeScenery()` draws what stands behind: one image for each Type in `assets/types/`, named by the `--scenery` of its `.type-*` class, and the first Type fades into the second. These pictures are only 195px wide: on a wider place, such as the portrait on a phone, use those of the panels. `panelScenery()` does the same behind a panel, with `assets/types/panel/`: these pictures are darkened to keep the text readable (95% of their pixels under a luminance of 108 out of 255).
- **Icons of the Types** on the cards come from the same collection, on GitHub (`types` in `data/sprites.yaml`, `typeIconUrl()`): jsDelivr refuses some of its files. The drawing of the sheet is always under the picture, for when it fails.
- **Species** open from the Pokédex search of the party tab. Their entry links to the rules of what it names: rules opened from other rules get a BACK button (`rulesTrail`).
- **Placeholders** (`placeholder: true`) are elements a book names without their rules. They keep links valid until a later version completes them; `sourceLine()` says so on the sheet. The base version has none left (decided by the user: it must stand on its own). Those the Pokédex only names took their rules from the homebrew reference, and have `rulesSource: community`.
- **Inventory items** store only `{name, category, quantity}`. `findItem()` links the name to the catalogue on render, so `Type Booster (Fire)` or `Old Rod` works and any other name is kept as typed. Gear cards are separate, and stay by the sockets in Equipment & Moves (decided by the user).
- **Notes** are `state.notes`, `{title, text}`. `normalizeNotes()` turns the two free texts of older saves into notes.
- **Gear cards** are the player's own design: name, description, socket, Stat `bonuses`, and what it `gives` (`{kind, name, id, value, terrains, options}`: Skill Ranks, Capabilities, Abilities, Moves, Edges, General Features). `itemId`, `itemVariant` and `weapon` (`{type, arcane, moves}`) are optional, and a name alone never links a card. `equipmentEffects()` sums what the cards worn give and the `equipped` effects of their linked items, which can give the same things, and `weaponMoves()` derives the Moves of equipped Weapons. The Edges and Features of the gear (decided by the user) are entries with `gear` and `gearId`, derived by `gearEntries()`, never stored: they ignore their prerequisites, use no slot, meet no prerequisite, are at Rank 1, and give nothing more when the Trainer has them already, unless they are repeatable. Their options are chosen on the card. Skill Edges that raise a Rank and Features with picks aren't offered. They are shown in their category, in blue. What applies an effect reads `activeElements()` or `gearElements()`; what judges a prerequisite reads `edgesAndFeatures()`.
- **Categories of the gear** (decided by the user): the `categoryId` of a gear card is a category, not a socket. A socket of the book is its own category. One that the player adds has a `category`: a socket of the book (a second Accessory, the default), or the id of the first socket of a category of the player's own. `socketCategory()` gives it, and `gearCategories()` those that have a socket; the sockets of older saves have their own. What depends on the slot of a Weapon reads the category. `changeSocketCategory()` and `leaveCategory()` move the cards so that none is left without a category.
- **Look of a gear card:** `icon` (a name of the gallery) or `image` (a small picture, in the save) when the player chose one, and otherwise the picture of its item (`items` in `data/sprites.yaml`: only the exact item, decided by the user), or the icon of the item, of its kind of Weapon or of its category (`gearArt()`). There is no rarity (decided by the user): the colour is that of the category.
- **Board of the gear** (decided by the user): every socket has the same height, whatever its gear gives, so its card shows the effects that have room, and how many follow (`fitGiftLabels()`). An empty socket is dark and hatched, and a hand used by a Two-Handed item is neither. WHILE WORN (`renderWornEffects()`) lists all of them, in the colour of each socket. The colour of the category (`gearTone()`) leads on a card, a line and a node; orange only says that an item is worn, so no category is orange. A line leaves its card on the side where the icon and the light are; on a phone, `connectorLanes()` takes the lines between the two columns, except those of the cards the player moved.
- **Figures that the gear changes** are blue, with a ✦: the Derived Stats compare `derivedFigures()` with what it gives `withoutGear()`.
- **What is left to choose** is derived by `trainerChoicesLeft()` and `pokemonChoicesLeft()`, from `choicesLeft()` of the progression and Pokémon engines: only what is missing, as what is over a limit is a problem, not a choice. For the Trainer, it includes the Background Skills at every Level (the base Ranks of the Skill Matrix are the Background, decided by the user) and the options still empty in what is taken (`optionsLeft()`). `optionProblems()` says which ones, for the cards, the trees, the window and the reports alike. A pick is only asked for when the Trainer qualifies for one of its elements (`picksLeft()`): otherwise it stays open for later and holds nothing back (decided by the user, Core p. 140). A step of the window is done once nothing is left in it and `trainerProblemGroups()` reports nothing in it. The window only offers what the slots left can take, and the tabs stay free, where what is over is reported (decided by the user): once the Edge or Feature slots are full, nothing more is offered; with only the bonus Edges left, only the Skill Edges they can be, judged among the Edges of their own Level when these are dated (`bonusEdgeProblem()`); with only the free Training Feature left, only Training Features. The Feature of a Level 5, 30 or 40 milestone must be a General one (Core p. 19): `classFeatures` of `choicesLeft()` counts the slots left that a Class or a Class Feature may take, and `renderClassTree(…, {canAdd})` and `rankControl(…, canRaise)` offer nothing more without one. The reports of the sheet use them, and the CREATION and LEVEL UP windows offer it (plan agreed with the user, in five lots: all done). One button under the Experience (`advanceOffer()`), so that a Trainer can be built Level by Level or freely (decided by the user): START CREATION at Level 1 while nothing is chosen (`isUntouchedBuild()`); LEVEL UP once the bank holds 10 and the sheet is valid (nothing left to choose, no problem of `trainerProblems()`: what is only to check doesn't block); otherwise none. The window has the creation steps at Level 1 and those of a Level up after it; the Features of a Class taken are chosen in its tree, as in the Classes tab, in a tab of the Features step after CLASSES & FEATURES (decided by the user). Its taken rows look as the nodes of the trees (active, to check, invalid), and DONE waits for every step to be done, with what it waits for listed above it (`advanceBlockers()`). The window works on a copy (`app/draft.js`, decided by the user), at the new Level with its Experience already spent: while it is open, `state` *is* the copy, `save()` does nothing and only the window is drawn (`refreshPrerequisiteViews()`, `refreshStatViews()`). DONE applies it, closing discards it after a question, RESET starts it again. An action of the window must only end with these functions, never draw a tab itself. A Milestone on a sheet that isn't valid asks for all of it too: the correction sets the Level without the window.
- **Experience Bank** (decided by the user): `state.experience` can pass 10 and never changes the Level by itself. LEVEL UP spends 10 of it, one Level at a time (Core p. 461), once DONE is pressed. The Level number opens a window: a Milestone (+1 Level, bank kept) or a correction (sets the Level, nothing else). `gainTrainerExperience()` only fills the bank.
- **Level of each choice** (`app/history.js`, decided by the user): a choice is dated only when it is made while its Level is guided (`state.guidedLevel===state.level`), in the window, or in the tabs after DONE while the Trainer stays at this Level: `takenAt` on an entry, `rankedAt` (one Level or `null` for each Rank above the first), and `state.statLog` (`{stat, level}`) for the Stat points. A choice made freely, or after a correction, is never dated from a guess: it counts as made before the dated ones. `datedIssues()` judges each dated choice with the Trainer of its Level (`asTrainerAt()`), and the slots of each Level with `datedProblems()` of the progression engine. A correction never deletes anything: what is dated above the Level is reported. Its problems block LEVEL UP, as the other ones.
- **Retraining** (Core p. 22, plan agreed with the user in three lots, all done; the Level window lists the dated choices by Level, and `retrainDialog` retrains one): only a dated choice is retrained, as its replacement takes its place; a Trainer built freely retrains in the tabs (decided by the user). `retrainChoices()` lists them, and `retrainStatus()` gives the cost, paid from the Experience Bank (`retrainCost()` of the progression engine), and what blocks it: what would become invalid without it, Skill Edges included, blocks; what would only need a review is named, never blocks. Decided by the user: a Feature with Ranks gives back its last Rank first, one at a time; the root of a Class only goes once nothing depends on it; picked entries follow their source at no cost; a Milestone Stat point keeps the Attack or Special Attack limit of its Level. `retrainReplacements()` judges what can take its place with the Trainer of its Level, without it (`asTrainerAt()`): an Edge for an Edge; a Class, a Feature of a Class, a General Feature or one more Rank for a Feature slot; another Stat for a Stat point (`statMoveTargets()`). `retrain()` needs the player's answer to `retrainQuestion()` (the book's words on permanent effects and the GM), and the replacement takes the place and the Level of the choice.
- **Free Training Feature:** derived by `freeTrainingEntry()`, never stored. It is the first Training Feature whose prerequisites are unmet, or else the first one.
- **Repeatable elements** (`repeatable: true`, such as Skill Stunt or Tutoring) have one entry each time they are taken, and each uses a slot.
- **Decks** (asked by the user, `app/build-deck.js`): what the player looks at (`DECK_VIEWS`: tab, search, cards unfolded) is never saved. What is reported about the panel stays above the tabs, whatever the one opened. The field that adds an element offers those of the tab, and filters the cards as it is typed in. The tabs are the categories of the book. The panels are reworked in five lots: Edges and General Features (done), the gear cards (done), the gear board (done), and the Classes.
- **Recipes** are granted Features of category `Recipe`, given "if qualified" by the Feature that opens them. They are listed under the Class tree, not on the profile.
- **Options that grow** (Survivalist terrains) use `countByFeatures` in the Class `choice`; `classChoiceCount()` gives the number allowed now.
- **`[Branch]` Classes** have one `state.classes` entry per specialization, stored in `choice` (Researcher has two Fields: `choice`, `choice2`), and each uses a Class slot. A repeatable `[Branch]` Feature stores its `specialization`; a Feature tied to one option declares it in the catalogue and stores nothing. Each specialization counts its own Features and meets its own prerequisites (agreed with the user). There is no code for a given Class: a new one only needs the `Branch` tag, a `choice`, and its Features marked as in `data/README.md`.

### Prerequisites

Every prerequisite is a structured condition in the element's `relations` block in `data/`; the `prerequisites` text is only for display. The build publishes relations apart from the objects: `PTU_CATALOG.relations.requires[id]` and `requiresByRank[id]`. `data/README.md` lists the condition kinds. `relations.grants[id]` lists the Features, Abilities, Moves, Capabilities and Poké Edges an element gives; `[Orders]` counts include them. `relations.crafts[id]` lists the items it lets its owner make. Every `manual` condition must be quoted in `PENDING.md`. To add a condition kind, extend `KINDS` in `prerequisite-engine.js` and the list of what a context gives at its top, `prerequisiteContext()` in `app/prerequisites.js`, and the checks in `build-catalog.js`. The kinds in `POKEMON_KINDS` are only for Poké Edges, and are judged with the `pokemon` of the context (`pokeEdgeStatus()`): without one, they stay `unknown`.

`prereqStatus(item)` evaluates them, and Class trees are drawn from the same links (`prerequisiteLinks`). Results have three states: `ok`, `invalid` (confirmed unmet) and `unknown` (needs manual review). Never turn `unknown` into pass or fail: what the sheet doesn't track is `unknown`. Pass `{scope: classEntry}` when judging something inside a Class: conditions on the specialization, "X Class Features" and prerequisite Features are then read in that entry.

Validation is advisory: the sheet reports over- or under-spending rather than blocking most edits.

### Pokémon tab

Plan agreed with the user, in seven lots. Done: 1 (data, engine, save), 2 (creation and Stats), 3 (Abilities and Moves), 4 (levelling and evolution), 5 (Tutor Points, Poké Edges and Skill Backgrounds) and 6 (prerequisites about Pokémon, Features that change them). Lot 7, split in five, is done too: 7A (training and Experience), 7B (Mega Evolution: its Stat changes add to the current Stats, until the end of the Scene), 7C (eggs, breeding and fossils), 7D (captures) and 7E (the variants of GoT). Its rules are all in full text, with the optional ones (Core p. 496): the Baby Template stays a text. Combat stays apart. The look follows `documentation/party-tab-reference.png` (local), with the storage beside the party (chosen by the user).

## Pitfalls

- **Tests run functions of the application without a page**: `withCalls(names, given)` of `tests/helpers/app-functions.js` finds them by name, with those they call, whatever their file. `given` are the names the test provides itself. Some tests still assert the exact text of the code or of the HTML. Search `tests/` before renaming or reformatting, and update a test only when the intent really changed.
- **No line of `app/` is over 150 characters** (`tests/line-length.test.js`). Split long markup between two tags, by joining strings, so that no space is added between them.
- **The space between two tags shows** when both are inline: compare the screenshots after splitting HTML over several lines.
- **Never test the text of `styles.css`**, except for the rules that all of it must respect (`tests/styles.test.js`): check the result in `tests/layout.test.js`. It is skipped without Chrome, except on the CI.
- **Never change a list of the catalogue in place**: `byId()` and `byName()` (`app/lookups.js`) index each list the first time, and `skillEdgeEffects()` keeps its result until the Skills, Edges, Level or rules version change. Never change that result either: it is shared.
- **Never edit `catalog.js` or `catalog.json`.** Edit `data/`, run `npm run build:data` and commit the result. `npm run check` fails if they are out of date.
- **Catalogue ids are permanent**: saves refer to them.
- **`styles.css` has one `====` section for each tab**, plus the base, the windows, the profile, and what several tabs share (“Builds”, “Choices”). One rule for each thing: edit the one that applies instead of adding an override. Every button and field takes its corners, and every field its surface, from the base rules; `!important` is only for what hides an element (`tests/styles.test.js`). A window is a `dialog.window` with a `.window-body` and a `.window-head`; its fields are `.form-field`, in a `.form-grid`. A test rejects classes that the page never uses.
- **Colours and widths come from the top of `styles.css`**: the palette (`--slate-35`, `--amber-75`…, named by lightness; `color-mix()` for a translucent one) and the only breakpoints, 1250, 1100, 900, 700, 620, 440 and 380px. `tests/styles.test.js` rejects any other. `app/equipment/board.js` also uses 620px.
- **A new persisted text field** only needs an input whose id is listed in `TRAINER_TEXT_FIELDS`.
- **A new tab** needs a nav link, `data-tab-panel` (space-separated tab ids) and an entry in `activateTab()`.
- Escape user and imported text with `esc()` before `innerHTML`.
- **Tests read the source of the application** with `require('./helpers/app-source.js')`, never from a file by its name.
- Files use LF and UTF-8 without BOM. Some tests depend on LF.
- On release, update the version in `package.json`, `package-lock.json` (twice), `index.html` (twice) and `CHANGELOG.md`. `tests/version.test.js` checks that they agree.
- `documentation/` is git-ignored. The PDFs are copyrighted and large: never commit them.

## Rules database roadmap

Agreed with the user. Done: step 1 (YAML conversion) and step 2 (fields normalised, prerequisites and tags checked against the books and structured).

Objects and relations share a file but are separate concepts: a link is written once, in the `relations` block of the element where the book prints it. Patches will replace a whole `requires` expression, but add or remove single `grants` links.

3. In progress: every Class, Feature, Edge, Ability, Move, item, Poké Edge and Capability of both books is in full text (`effect`). Equipped gear applies its permanent effects. Coverage is proved page by page in `data/coverage.yaml`: update it with each transcription. What is still missing there waits for an unfinished part of the sheet. Use the books' full text instead of summaries.
4. Done: rules versions. The engine, the patch format (`data/README.md`) and the choice on the sheet are done. The second version, `homebrew` (`data/04-homebrew`), is published since v0.4.160; its changes to Confusion and Suppressed wait for combat (`PENDING.md`). Its Abilities, Moves, Edges, Poké Edges, Capabilities and General Features are done, with every Class, including the new Backpacker, Medic and Glitch Bender, and the items. Its species are done too: those it adds (generations 7 to 9 and Hisui), and its changes to those of the base version (Move lists as they are; what the reference only loses from the book stays as in the book). Its reference is the homebrew of another site, in `documentation/data`; its latest release is in `documentation/data2`, and the patch follows it (Mega Evolutions and their Abilities named without rules as placeholders, Heart Scale marks and Move lists as they are, Mew's “any TM/Tutor” rule kept). Its third version (`community`) is an intermediate one to leave out (decided by the user). `npm run compare:reference` lists every difference, and with `-- --version=homebrew documentation/data2` those left to transcribe. The reference leaves out the Target of most Abilities: keep ours, except when the Ability no longer targets anything. The core of that site isn't our base: it already holds errata, playtest rules and generations 7–8, so each difference is marked with its origin. Decided by the user: the patch includes those differences too; it takes from the third version only the definitions that the homebrew uses without having them; what only our base has (weapon Moves, some Abilities) stays. Decided by the user for the Features: a difference with the book that has no erratum and looks like a mistake stays as in the book, and is asked about in the issues file; Arcane Weapon Moves become Adept and Master; Hero’s Journey has 4 Ranks; what *Do Porygon Dream of Mareep* names without its rules (Pokébots, Augmentations, Cap Cannon, the chart of I Am Error) is a placeholder. Errors found in the reference go in `documentation/reference-issues.md` (local), written for the person who maintains that site: add to it with each lot, with the exact quote, and say when the book has the same error. The Pokédex of the tabletop is a system of its own: never check or correct it against the video games (decided by the user). Take the Move lists of the homebrew as they are, and leave out their “Legacy” marks, which only name video games. `data/trunk.yaml` is a linear trunk: Core + GoT + Pokédex Playtest, then later versions, each building on all previous ones. Patches add, change and remove elements. A published version never changes, except to fix a transcription error.
5. In progress: custom versions (`from` in `data/trunk.yaml`, guide in `data/README.md`). Two friends of the user each have one, based on the homebrew and unrelated to each other. They add, change and remove anything the database holds, are written in YAML by hand or transcribed here from their text, and are public (decided by the user). One version per character, and no custom version on another. Their texts are still to come. Custom ids are prefixed with the version id; the build refuses the same new id in two versions.
6. Formulas in the data, such as that of the Hit Points, so that a version can replace them. Until then, a custom rule of this kind goes in `PENDING.md`.

The technical debt comes before the next rules (decided by the user): `TECHNICAL_DEBT.md` lists it, with its plan, whose five lots are done; what is left there is set aside or of low priority (decided by the user). Add to that list any display defect you notice.

Each character stores its rules version; the site setting is only the default for new ones. Packs will be stacked in the browser by a pure engine. Elements removed by a version are flagged on the character, never deleted.

## PTU rules reference

Printed page numbers equal PDF page numbers in both books. "GoT" is *Game of Throhs*, an optional supplement. The Pokédex Playtest 1.05+ (generations 1–6) is in the base version. The Alola and Galar ones are left out, as they depend on later patches (decided by the user).

**General (Core p. 219):** always round down. Percentages add. Specific rules beat general ones.

**Character creation (pp. 12–18)**
- Background: 1 Skill at Adept, 1 at Novice, 3 at Pathetic, the rest Untrained. At level 1, Edges can't raise Pathetic Skills or take any Skill above Novice.
- 4 Edges, 4 Features, plus 1 free Training Feature *that ignores prerequisites*.
- Base Stats are HP 10 and 5 in the others, plus 10 points with at most 5 in one Stat. $5000.

**Advancement (pp. 19–22), max level 50, 10 XP per level**
- Every level: +1 Stat point. Odd levels: +1 Feature. Even levels: +1 Edge.
- Levels 2 / 6 / 12 unlock Adept / Expert / Master and give a bonus *Skill Edge* that can't be used to reach the newly unlocked rank.
- Milestones, choose one. Level 5: Stat points or 1 General Feature. Levels 10 and 20: Stat points or 2 Edges. Levels 30 and 40: Stat points, 2 Edges or 1 General Feature.
- Milestone Stat points come on even levels up to the next milestone and must go to Attack or Special Attack. Level 5 also gives +2 retroactively, for levels 2 and 4, under the same restriction (confirmed by the user).
- Retraining costs XP: Feature 2, Edge 1, Stat point 1. Anything serving as a prerequisite can't be retrained.

**Skills (pp. 33–34):** 17 Skills in Body, Mind and Spirit. Ranks 1–6 are Pathetic, Untrained, Novice, Adept, Expert, Master; roll that many d6.

**Derived values (p. 16)**

| Value | Formula |
|---|---|
| Trainer Hit Points | level × 2 + HP × 3 + 10 |
| Pokémon Hit Points (p. 198) | level + HP × 3 + 10 |
| Action Points | 5 + level / 5 |
| Evasion (Physical / Special / Speed) | Defense / Sp. Defense / Speed ÷ 5, max +6 from Stats. All sources together raise an Accuracy Check by at most +9 (p. 234) |
| Power | 4, +1 at Novice Athletics, +1 at Adept Combat |
| High Jump | 0, +1 at Adept Acrobatics, +1 more at Master |
| Long Jump | Acrobatics rank / 2 |
| Overland | 3 + (Athletics + Acrobatics) / 2 |
| Swim | Overland / 2 |
| Throwing Range | 4 + Athletics rank |

Check against the book's example, level 1 with Adept Athletics and Novice Acrobatics: Power 5, High Jump 0, Long Jump 1, Overland 6, Swim 3, Throwing 8.

**Features and Classes (pp. 57–66)**
- Edges and Features can be taken once unless the text or a tag says otherwise.
- `[Class]`: at most 4. The Class Feature counts as a Feature of that Class and is required for the others.
- `[+Stat]`: +1 to that Stat.
- `[Ranked X]`: can be taken X times. Each rank uses a Feature slot, reapplies its tags and counts toward "X Class Features" prerequisites.
- `[Branch]` on a Class (Stat Ace, Style Expert, Type Ace, Researcher): can be taken again with another specialization, *each time using a Class slot*.
- `[Training]` / `[Orders]` / `[Stratagem]`: a Training Feature is used as either Training or an Order. A Pokémon can be under one Training and one Stratagem at a time.
- Frequencies: Static, At-Will, Scene, Daily, X AP, Bind X AP (locked while active), Drain X AP (until an Extended Rest). AP refreshes each Scene.

**Injuries (pp. 250–252):** each one cuts maximum Hit Points by 1/10. 5 or more is Heavily Injured; 10 is death. Fractional effects (a Tick is 1/10) use the real maximum.

**Equipment (pp. 286–295):** slots are Head, Main Hand, Off-Hand, Body, Feet and Accessory, one item each. Two-handed items fill both hands. A Focus gives +5 to one Stat *after* Combat Stages, and only one applies.

**Pokémon (pp. 198–206), for future work:** Stat points = level + 10, respecting Base Relations after Nature. Natures change HP by 1 and other Stats by 2. Up to 6 Moves, at most 3 from TMs/Tutors. Extra Abilities at levels 20 and 40. 1 Tutor Point at hatching, then 1 at level 5 and every 5 levels. Max level 100, party of 6.

**GoT (pp. 44–93):** adds Arcane Weapons, the general Features Arcane Training, Smith and Type Sync (p. 47), and 22 Classes. Most Elementalist Classes require Elemental Connection of their Type. Druid (Oath) and Swarmlord (Embrace) get a Stat tag on every Class Feature, depending on that choice.

## Known gaps between the app and the rules

Verified against the code. None is deliberate: all are to be fixed, following the books strictly. Ask only when a book is ambiguous.

Rules that wait for an unfinished part of the sheet (Abilities, Moves, Pokémon, combat) are in `PENDING.md`, sorted by what unblocks them. Add to it whenever you transcribe a rule the sheet can't apply yet, and go through the matching section when that part is finished.

- Only the choices made while their Level is guided are dated. For the others, the sheet judges the final totals: it reports what no order of choices could give, not every mistake of order.
- Effects that depend on the situation, or on a Skill Rank other than for Capabilities, are only shown (`PENDING.md`). A Virtuoso Skill shows "MASTER · 8" in the Skill Matrix for those.
- **Backpacker** (homebrew): its two Skill Stunts must use the two Skills of its Skill Enhancement. The sheet doesn’t check it.
