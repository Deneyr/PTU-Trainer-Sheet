# Using this site as a dependency

This site is a character sheet for **Pokémon Tabletop United 1.05**. Its purpose is to give players a pleasant, automated sheet to write a Trainer with: it applies the rules and shows what breaks them, without locking anything. It knows nothing of the projects that use it, and none of them shapes it: what they can reuse is what the sheet needs anyway, kept in a form another program can load.

This document lists what another project can take, how to load it, and how stable each part is. It describes version 0.4.201.

## Stability

Nothing is stable yet: until version 1.0, any release may change a name, a field or a signature. `CHANGELOG.md` says what changed in each one. The parts marked **planned** don't exist yet.

The repository has no licence file yet. The catalogue holds the text of the PTU books, which belong to their authors. Ask the owner of this repository before reusing anything.

## What there is to reuse

| Part | Files | State |
|---|---|---|
| Rules data | `catalog.js` (browser), `catalog.json` (plain JSON) | Usable |
| Rules engines | the sixteen `*-engine.js` at the root | Usable, pure functions |
| Saved Trainer | the JSON file that SAVE writes | Usable, not yet versioned |
| Panels (markup and styles) | `app/`, `styles.css` | **Planned**: not separable yet |
| Who may change what | `app/actions.js` | **Planned** |

## The catalogue

`catalog.js` sets `window.PTU_CATALOG`; `catalog.json` holds the same data. Both are generated from `data/` by `npm run build:data`, and never edited by hand. `data/README.md` describes every field.

The catalogue holds the first rules version in full, and `versions` lists every version, oldest first, each with the `changes` from its parent. To get the full catalogue of one version:

```js
const rules = PTUVersionEngine.catalogAt(PTU_CATALOG, 'homebrew');
```

The ids of elements are permanent: saves refer to them. Prerequisites and links between elements are not on the elements but in `relations` (`requires`, `requiresByRank`, `grants`, `crafts`), keyed by element id.

## The engines

Each engine is a classic script with no dependency, wrapped in a function that puts one frozen object on `window` or, outside a browser, on `globalThis`. They touch neither the page nor any saved state: everything they need is passed as an argument. In Node, `require('./progression-engine.js')` and then `globalThis.PTUProgressionEngine`.

Two engines, `item-engine.js` and `equipment-engine.js`, still need `window`: in Node, set `globalThis.window = globalThis` first.

| Global | File | What it does | Core pages |
|---|---|---|---|
| `PTUPrerequisiteEngine` | `prerequisite-engine.js` | Judges a prerequisite condition: `ok`, `invalid` (confirmed unmet, named in `missing`) or `unknown` (not settled yet: `choose` names the choices still to make, and `review` what only a person can confirm). The comment at its top lists what the context must give for each kind of condition. `conditionsOf` and `prerequisiteLinks` read the conditions of an element at a Rank and its links in the catalogue's `relations`; `singleConditions` lists those of a group; `judgeConditions` applies a waiver; `taggedFeatureCount` and `linkedTypes` work out two facts of the context | — |
| `PTUProgressionEngine` | `progression-engine.js` | Milestones, Stat points and their allocation, Edge and Feature slots, bonus Skill Edges, the slots a Class Feature may take beside the General Features of the milestones (`classFeatureSlots`), what is left to choose (`choicesLeft`), what the Levels of the dated choices break (`datedProblems`), what Retraining costs (`retrainCost`, `RETRAIN_COSTS`) and where a dated Stat point can move (`statMoveTargets`), and the Maximum Level (`MAX_LEVEL`) | 13–15, 19–22 |
| `PTUTrainerEngine` | `trainer-engine.js` | The figures of a Trainer from numbers and tags: the Stats of a Stat tag (`statsOfTag`, `statTagOptions`, `statTagBonuses`), what the tags of Classes and Features add (`featureStatBonuses`), the Stats with their bonuses, Hit Points and Injuries, Action Points, Evasion; what the Trainer has of the links an Edge or a Feature gives (`ownedLinks`, `elementSources`), the Move of an Ability with Connection (`withConnections`), its Special Capabilities with their terrains (`specialCapabilities`), and the Moves it knows for good (`knownMoves`) |
| `PTUSkillEdgeEngine` | `skill-edge-engine.js` | Skill Ranks raised by Edges, Virtuoso, flat Skill Check bonuses | 33–34 |
| `PTUSkillCreationEngine` | `skill-creation-engine.js` | The Background Skills (the base Ranks, at every Level), and those left to choose | 13–14 |
| `PTUCapabilityEngine` | `capability-engine.js` | Power, jumps, movement, Throwing Range, Weight Class | 16 |
| `PTUFeatureEngine` | `feature-engine.js` | Feature Ranks, Features given by others, picked elements, whether a Feature gives another one (`givesFeature`) | 58 |
| `PTUSpecializationEngine` | `specialization-engine.js` | Options chosen with a Class, `[Branch]` Classes | 58, 65 |
| `PTUEquipmentEngine` | `equipment-engine.js` | Gear cards, the categories of the sockets (`normalizeCategories`), what the gear worn gives (`equipmentEffects`: Stats, Skill Ranks, Capabilities, Abilities, Moves, Edges and Features with their options) and a Rank raised by it (`raisedRank`), Weapon Moves | 286–295 |
| `PTUItemEngine` | `item-engine.js` | Finds an item from a typed name, with its variant, its kind and its price, and gives the address of its picture (`pictureUrl()`) | — |
| `PTUPokemonEngine` | `pokemon-engine.js` | A Pokémon's Level, Stats, what the Base Relations leave to each one (`relationLimits`, `relationTiers`, `relationProblems`, `heldBackBy`, with what the Poké Edges, the Features and the `pokemonRules` of the catalogue change in them), Hit Points, Abilities, Moves, evolution, eggs, training, what is left to choose (`choicesLeft`), and the Levels gained that its player hasn't seen yet (`seenFrom`, `seenAfter`). What the Features of the Trainer and its Poké Edges give it (`pokemonGrants`, `givenAbilities`, `raisedBaseStats`, `concernsSpecies`), its figures (`figures`), what it learns (`connectedMoves`, `featureLessons`, `lessonLists`, `tmMovesKnown`), its Capabilities (`capabilitiesOf`), its Contest Stats and the Poffins it can eat (`contest`, `poffinLimit`), the Damage Base of a Move with STAB, for a Trainer too (`damageBase`), the addresses of its pictures and of the icon of a Type (`spriteUrl`, `artworkUrl` for the large illustration, `typeIconUrl`), and what the prerequisites of its Trainer read of it (`prerequisiteFacts`). Those that need the catalogue take `grantsOf(id)`, the links of `relations.grants`, or a function that finds an element | 198–206, 310 |
| `PTUPokemonImportEngine` | `pokemon-import-engine.js` | A Pokémon from the JSON file of another site (`pokemonFromFile`): the record, with what it took, assumed and left out, or a refusal | 203, 210 |
| `PTUCaptureEngine` | `capture-engine.js` | Capture Rate, modifiers, Accuracy and Capture Rolls | 214, 271–273 |
| `PTUClassTreeEngine` | `class-tree-engine.js` | Links between the Features of a Class, and the place of each one: its `column` and `row` in a grid, and its `level` in an indented list with the `rails` that lead to it. The size of a node is up to the page | — |
| `PTUVersionEngine` | `version-engine.js` | Builds the catalogue of a rules version, compares two catalogues | — |

The comment at the top of each file, and the one above each function, say what it takes and what it returns. `pokemon-engine.js` describes the record of a Pokémon and of an egg there.

### What a person decides

Some rules depend on the Game Master or on the situation. The engines never decide them: a prerequisite they can't judge is `unknown`, and an effect that needs an answer from a person is an `ask` (as in `PTUCaptureEngine`). A program that uses them must answer these itself; turning `unknown` into a pass or a fail is its own choice, not the engine's.

### Rules still in the sheet

The sheet still finds in its saved Trainer and the catalogue what the engines need: `app/pokemon/view.js` does it for a Pokémon, with the Features of its Trainer.

The context of prerequisites (`app/prerequisites.js`) reads the sheet's Trainer, through functions that all read its `state`. A program with a Trainer of its own builds its own context, as the top of `prerequisite-engine.js` describes it, and judges with `judgeConditions`.

## The saved Trainer

SAVE writes the whole Trainer as a JSON file, and LOAD reads it back. The Trainer as it is now is the file itself, and its `saves` field holds the earlier ones: a program that only wants the Trainer can ignore it. `PTUSaveEngine` (`save-engine.js`, format at its top) reads and writes this file (`readFile`, `writeFile`) and says what changed between two Trainers (`changes`). The same object, without `saves`, is kept in the browser's `localStorage` under `ptu-trainer-sheet-v1`. Its fields and their meaning are those of `state` in `app/state.js`; `CLAUDE.md` explains those that must not be confused (base and effective Skill Ranks, Stat allocation and effective Stats, acquisitions, picks).

A single Pokémon can also come from the JSON file of another site, through ⇪ IMPORT on the party tab. `PTUPokemonImportEngine.pokemonFromFile(data, catalog)` returns a Pokémon record (format at the top of `pokemon-engine.js`) with what it took, assumed and left out, or a refusal.

It stores only the player's choices: everything else is worked out from them and the catalogue. `rulesVersion` names the rules version of the Trainer. A save without it is on the first version. `experience` is the Experience Bank, which can hold more than 10: the Level only goes up when the player spends 10 of it (Core p. 461). `hp` are the current Hit Points, and `hpMax` the maximum they were last counted with: when the maximum has changed since, the difference goes to the current ones too. `guidedLevel` is only for the sheet: the Level last chosen in its window, with no rule behind it. A choice made in the window, or in the tabs while the Trainer stays at that Level, keeps the Level: `takenAt` on a Class, Edge or Feature entry, `rankedAt` on a Feature with several Ranks (the Level of each Rank above the first, `null` when unknown), and `statLog` for the Stat points (`{stat, level}`). A choice without them was made freely: its Level is unknown, and it counts as made before the dated ones.

The format has no version number of its own yet. Older saves keep loading because `applyTrainerData()` in `app/state.js` migrates them: a program that writes this JSON should load it the same way. **Planned**: a version number and a documented migration path.
