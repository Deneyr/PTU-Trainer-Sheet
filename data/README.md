# Rules data

These YAML files are the only place to edit rules data. `catalog.js` and `catalog.json` are generated from them.

```bash
npm install          # once
npm run build:data   # check the data and regenerate the catalogue
```

The build stops on a YAML error, an unknown or missing field, a duplicate, or a link to an element that doesn't exist. Each message names the file and the element.

## Layout

```text
trunk.yaml                  Official rules versions, oldest first
coverage.yaml               What is transcribed on each page of the books, and what isn't
01-core/
  pack.yaml                 Source book, and the display order of its Classes
  edges.yaml
  general-features.yaml
  granted-features.yaml     Features only gained through another Feature, such as Orders (optional)
  abilities.yaml            (optional)
  ability-keywords.yaml     Keywords of the Abilities, with their rules (optional)
  moves/<type>.yaml         Moves of one Type, which comes from the file name (optional)
  moves/<other>.yaml        Other Moves, such as the weapon ones. Each one gives its `type`
  move-keywords.yaml        Keywords of the Moves, with their rules (optional)
  range-keywords.yaml       Range Keywords, such as Burst, with the pattern that finds each one in a Range (optional)
  skills.yaml               The 17 Skills, with the Edges printed on the page of each one (optional)
  rules.yaml                Reference rules: fundamentals, Skill Checks, tags, frequencies, glossary (optional)
  items/<section>.yaml      One section of the book with its shared rules, and its items (optional)
  poke-edges.yaml           Poké Edges, with the rules they share and their categories (optional)
  capabilities.yaml         Basic and Special Capabilities, by group (optional)
  damage-chart.yaml         Dice and set damage of each Damage Base (optional)
  natures.yaml              Stat raised and lowered by each Nature, in the order of the book (optional)
  experience-chart.yaml     Total Experience needed for each Pokémon Level, 1 to 100 (optional)
  pokemon-rules.yaml        Rules about every Pokémon that a version may replace (optional)
  classes/<class-id>.yaml   One Class with all of its Features
02-game-of-throhs/          Same layout
  variants.yaml             Species made from others (optional)
03-pokedex/                 Same layout, and the species
  species/<type>.yaml       Families whose first stage has this first Type
  changes.yaml              New items of sections that exist
04-homebrew/                Community rules. Their source has no pages
<patch>/                    Same layout, with only the files it needs, and changes.yaml.
                            A large patch splits it into changes/<kind>.yaml
```

## Conventions

- **`id` is permanent.** Saved characters refer to it. Never rename an id or reuse an old one. The displayed `name` can change.
- **The order of entries matters.** It is the display order in the app.
- **`sourcePage` is the printed page** of the book, in quotes.
- **`activation`** is written `<frequency> – <action>`, for example `Scene x2 – Free Action`. It can be left out for an Edge, which is Static unless the book says otherwise.
- **`tags`** are the printed ones, without brackets: `[Class, +Speed, Ranked 3]`.
  `Gift` is a tag of the homebrew, for a Feature that gives others.
- **`effect`** is the full text of the book, with its printed `trigger`, `target` and `note`. Entries not transcribed yet have a short `summary` instead. An element has one or the other.
- **A Class** has the short `description` of the Class list, and the `introduction` and `roles` of its own page. The book prints the five points of the Roles as Poké Ball symbols: `{Crafting: 4, Trainer Combat: 1}`.
- **A reference rule** belongs to a `group` of the rules dialog. `explains: {tag: '^Ranked'}` also shows it in the rules of every Feature with such a tag; `frequency` does the same for Features and Edges, and `moveFrequency` for Moves.
- **`choice`** (Class) is the option picked with the Class, such as a Martial Artist Ability. The `tags` of the option apply to every Feature of the Class.
  Add `count` when the book asks for several, and `skillRank` when the options are Skills that need a minimum Rank. `plural` is only needed when the label doesn't just take an s.
  Add `countByFeatures: {2: 2, 4: 3}` when more options open with the Features of the Class: two from 2 Features, three from 4.
  An option can also list `skills` (the Type-Linked Skills), or `matches`: what it corresponds to in another Class, such as Attack for Cool.
  A Feature that asks for options, such as the Ability of Underhanded Tactics, has the same `choice`. The option of a Class Feature goes on its Class.
  A Ranked Feature asks for `count` options again at each Rank. Add `rank: 3` to an option that is only open from that Rank: `{name: Hex, rank: 3}`.
  Add `classChoice: Wood Oath` to an option that also needs that choice of the Class.
  A choice is free text, `{label: Weapon Type, text: true}`, when the catalogue can't list what it names yet. Edges can have a choice too.
  Add `of: ability` or `of: move` when the options are Abilities or Moves: each name must then be in the catalogue. On a free text, `of: move` offers the Moves known by the Trainer. An option that gives an Ability under another name has `ability: Unnerve`.
- **`repeatable: true`** marks an Edge or Feature that the book lets a Trainer take any number of times. A `Ranked X` tag or `maxTimes` covers a limited number.
- **`linkedType`** (Class) is the Type a Type-Linked Class is linked to (GoT p. 47), or `chosen` when it is the one chosen with the Class, as for Type Ace.
- **Names of Moves and Abilities** in `choice` follow their own entry in the Core book, even where a Feature spells them differently (Faint Attack). The `effect` keeps the printed text.
- **A `[Branch]` Class** can be taken once per option of its `choice`, which it must have. Each of its other Features is either tagged `Branch`, and can be taken for every specialization, or has `specialization: Bug`, and belongs to that one only.
- **An Ability** has the `keywords` printed in its effect, such as `Defensive`. `connection` is the Move of the keyword Connection. `evasionBonus` adds to the Evasion of a Trainer who has it, and `stab` is as below. Ids are only unique among Abilities, or among Moves, so a link always says `ability:` or `move:`.
- **An Ability** can have `capabilityBonuses`. When it raises a Capability that is already there by another figure, that one is in `capabilityIncreases` (Levitate).
- **A Move** has the printed lines. `ac` is left out when the book says None, and `damageBase` is a number or the printed text (`See Effect`). Its `keywords` come from the `range`: only write those printed elsewhere, such as `[Vortex]`. `capabilityBonuses` are those of its `special` that the sheet tracks. Weapon Moves have a `weaponRank`, a `limitation` and `weaponSuggestions`, and `arcane: true` for those of Arcane Weapons. `dataNote` says where the book contradicts itself.
- **An item** belongs to the section of its file, which gives the rules printed once for all of them, and the inventory `category`. An item can have its own `category`, and a `group` such as Tier 1 Berries.
  `cost` is the printed price, left out when there is none. `slots` are the Equipment slots a Trainer can use for it, and `twoHanded: true` takes both hands. `held: true` marks a Held Item. `megaEvolution` is `ring` for what a Trainer wears and `stone` for what a Pokémon holds to Mega Evolve. `baseStat` is the Base Stat that a Vitamin raises by 1, and `tutorPoints` what it gives to a Pokémon. `eggCase` is for what carries eggs: how many `places`, and the `speed` at which they get older. `firstInheritance` is the Level at which a book brings the first Inheritance Move.
  `variants` lists its kinds, such as `[Red, Orange]` or `{name: Old Rod, cost: 1000}`, or is `Type`, `Stat`, `Contest Stat` or `Species`. `aliases` are other printed names.
  `note: treat` shows a footnote written once in the `notes` of the section. `also` holds what another section prints about the same item.
  A weapon has a `weaponType` and its `weaponMoves` by Combat Rank; `arcane: true` marks an Arcane Weapon.
  `equipped` holds what the sheet applies while a Trainer wears the item: `evasionBonus`, `damageReduction`, `capabilityBonuses`, `skillBonus: {skills, bonus, maxTotal}`, `skillRanks: {Stealth: 1}`, `abilities: [infiltrator]`, `moves: [ember]`, `edges: [{edge: wallrunner}]` and `features: [{feature: type-expertise, options: {choice: Fire, statChoice: Attack}}]` (with every option they ask for: `choice`, `choice2`, `statChoice`, `type`, `skillName`, `skillNameA`, `skillNameB`, `skillCategory`; neither the Edges that raise a Skill, nor Class Features, nor Features with `picks`), `capabilities` (below), `statBonus` (the Stat is the variant), `unique` (only one item with this name applies) and `byVariant: {name: effects}`. Only put permanent effects there: one that depends on the situation stays in the text.
  A TM has the id of its `move`. `reagents` are those of an Alchemized Item.
- **A Capability** with a figure has the name of its `value` in `capability-engine.js`. The others are in the group Special. `terrains` on Naturewalk lists the terrains it can name in that rules version.
  A Capability with a figure whose rule for Trainers the book prints apart has it in `trainer: {text, sourcePage}` (Core p. 16), shown in its rules.
  An Ability, a Move or an `equipped` item lists what it gives in `capabilities`: `{capability: naturewalk, terrains: [Tundra]}`, with `temporary: true` when it depends on the situation. The build reads “Grants Threaded” in the `special` of a Move: only write what the book prints elsewhere.
- **A species** has the printed lines of its entry. Moves, Abilities, Capabilities and items are ids, and `evolution` names the species of the family.
  `species` is the name shared by entries that are forms or genders of one species, such as Wormadam. What an entry prints for Mega Evolution or another form on the same page goes in its `forms`. One with `statChanges` lasts until the end of the Scene, and the sheet can apply it. A Capability with `megaWithMove` replaces the Mega Stone once the Pokémon knows that Move (Delta Evolution).
  An Ability slot is an id, `{ability: type-aura, choice: Fire}`, or `{options: [drought, drizzle], note: …}` when the book offers two. A Special Capability is an id, or `{capability: naturewalk, terrains: [Forest]}`, with a `value` for Reach and Mountable X.
  `legendary: true` marks those of the Legendary chapter of the Pokédex (pp. 682–747), and those the reference of the homebrew marks. `genderRatio` is the percentage of males. `signatureMoves` are marked § in the Level Up list, and `heartScaleMoves` (N) in the Tutor list. `dataNote` lists the misprints corrected.
  `Evo` in `levelUpMoves` holds the Moves learned on evolving into it. `tmTutorMoves` is the one list of a source that doesn't split TM and Tutor Moves. An `evolution` step can name a `form` of its species: `{species: Raichu, form: Alola}` is the entry Raichu Alola. A source that prints no size leaves out `height`, `size`, `weight` and `weightClass` together.
- **`placeholder: true`** marks an Ability, Move, Capability or item that a book names without giving its rules. It only has a name, its `type` or `group` and the page that names it. A later version completes it with `set` and `unset: [placeholder]`. The base version has none left.
- **`rulesSource: community`** marks an element that its book only names: its rules come from the reference of the homebrew. The sheet says so. `dataNote` gives what was corrected in them.
- **A Poké Edge** has its cost in `tutorPoints`, for each Rank when it is Ranked. `repeatable` and `maxTimes` say how often a Pokémon can take it.
  `choice` is what is chosen with it: a `label`, and the kind in `of`. `skill`, `connection` (an Ability with Connection), `move` (with a `minAc`) and `evolutionMove` (of a Final Evolution) come from the Pokémon. `stat` and `capability` list their `options`; a Capability can have a `group` instead, and `owned: true` keeps those the Pokémon has.
  `applies` is what the sheet changes, for each Rank: `skillRanks`, `capability` and `ac` (added to the choice), `freesRelations` (the chosen Stat no longer holds back those of a lower Base, Core p. 204), `freesConnectedMove`, `teachesMove`, `abilitySlots`, `baseStats` (added to each one), `stopsEvolution`, `statPoints` with the `statPointsIn` they go to, and `baseStatTotal` (Stat Points up to that total). What isn't applied stays in the text.
- **`grantedFeatures`** (Class) holds the Features that can only be gained through another one, such as the Capture Techniques. `maxTimes` says how often one can be taken. Their printed prerequisites can stay as text only when they just repeat how the Feature is gained.
  A Recipe is one of them, with `category: Recipe`. The Feature that opens it has a `grants` link with `ifQualified: true`.
- **`cost`, `ingredients`, `condition`** are the printed lines of those names.
- **`capabilityBonuses`** (`{overland: 2}`), **`capabilityTotals`** (`{levitate: {base: 4, halfRank: [Acrobatics, Perception]}}`), **`capabilityPerEvasion`** (`{overland: {evasion: speed, divisor: 3, max: 2}}`, a third of the Speed Evasion up to 2), **`swimAtOverland`** and **`capabilitySkillSubstitute`** change the Trainer's Capabilities, on any Edge or Feature.
- **`experience`** changes the Experience of the Trainer's Pokémon, on any Edge or Feature. For Experience Training: `trainingLimit: {skill, times}` is another way to count the Pokémon trained in a day (the Rank of the Skill, multiplied by `times`), `trainingSkills` lists the Skills that can replace Command for the bonus, and `trainingBonus` adds to it. The sheet takes the best of each. `percent` raises all the Experience gained, only for Pokémon `under` a Level and while the Trainer owns one above `withAbove`.
- **`stab`**, on an Edge, a Feature or an Ability, says on which Moves it always gives STAB: `types` is a list of Types, or `chosen` for those of the `choice` of a Feature, and `moves` a list of ids. One that depends on the situation stays in the text.
- **`egg`** is for an Edge or a Feature that makes eggs. `parents: true` asks for two Pokémon, `from` is the item it starts from and `tool` the one it needs, and `species` lists the only species it can give. `level` is the Level on hatching (1 by default) and `hatchDays` replaces the Hatch Rate of the species. `choose` says which traits its owner chooses (`nature`, `ability`, `gender`): from a Rank of `skill`, or always with `true`.
- **`capture`** says what an item, an Edge or a Feature changes when its owner catches a Pokémon. As in the books, a `modifier` to the Capture Roll is negative when it helps. A Ball keeps its printed `modifier` beside this field, and the one in `capture` adds to it.
  `when` is the one condition the sheet checks: `halfLevel` (under half the Level of the active Pokémon), `mate` (same evolutionary line and opposite gender), `speciesOwned`, `typeOfVariant` (the Type in the name of the item), `types`, `underLevel`, `movementAbove`, `evolvesWith` (a `group` of items), or `eachWeightClassAbove`, which counts the modifier several times. `ask` is a question to the player instead, for what the sheet can't know. Only one element of a `group` applies, and `skill: {name, rank}` is the Rank needed.
  `rounds` replaces the printed modifier of a Ball: its total at the start of the encounter, then after each round. `accuracy` and `range` are for the throw. `highestRank` takes away the highest Rank of these Skills, `stacks` is how many the player can spend for 1 each, and `swapDigits` switches those of the roll. `fainted` allows a Pokémon with 0 Hit Points, `hitPoints: one` counts it as having 1, and `injuries` are those it takes when the Ball hits. `loyalty` and `heals` are for the Pokémon captured.
- **`picks`** lists what a Feature lets the player choose: see below.
- **`details`** holds long rules printed apart from the effect, as a list of `title`, `text` and `items`. `specialRules` is the text printed after “Special:”.
- **`prerequisites`** is the text shown to players. `relations` is what the app evaluates. They always go together.
- **Don't repeat what the build adds**: the source book, the Class name, and the prerequisites of the Class Feature that shares its Class's name.
- **Errata** already applied to this base are explained in `prerequisiteNotes` (Class) or `dataNote` (Class Feature), with what the book prints.
- Put quotes around text that contains `: ` or ` #`, or that starts with a symbol such as `[` or `*`.

## Relations

The `relations` block holds an element's links to other elements. The build publishes them apart from the elements, in `catalog.relations`.

- `requires` is a list of conditions that must all be met.
- `requiresByRank` replaces it for a `Ranked X` Feature, with one list per Rank. A Rank also needs the conditions of the Ranks before it.
- `grants` lists the Features the element gives: `feature: id`, or `byChoice: {Guts: id, ...}` when it depends on the Class `choice`. Add `ifQualified: true` when the element is only gained once its own prerequisites are met.
  `ability: id` gives an Ability and `move: id` a Move. Add `choice: Fire` when it depends on the Class `choice`, `rank: 2` when it needs that Rank of the Feature, `pokemon: true` when a Pokémon gains it instead of the Trainer, and `temporary: true` when it is only for a time. `detail: Normal` is the Type of an Ability such as Type Strategist, or `detail: chosen` for the Type chosen with the Class. What the options of a `choice` already offer isn't repeated here.
  `capability: id` gives a Capability, with the same marks. Naturewalk also needs its `terrains`, or `terrains: chosen` for those chosen with the Class.
  `pokeEdge: id` gives a Poké Edge to a Pokémon. Without `ifQualified: true`, its prerequisites are ignored.
- `crafts` lists the items the element lets its owner make: `item: id`, with the crafting `cost`. Add `rank: 2` for a Rank of the Feature, `choice: Charm` for a Class option, or `skill: Intuition` and `skillRank: Adept` for a Skill Rank.

```yaml
relations:
  requires:
    - feature: sage-sage
    - {skill: [Focus, Command], rank: Master}   # one of these Skills
    - any:
        - edge: basic-balls
        - edge: apricorn-balls
```

| Condition | Meaning |
|---|---|
| `feature: id` | Owns the Feature. Add `rank: 2` for a minimum Rank. For a Class, use its Class Feature |
| `edge: id` | Owns the Edge. Add `choice: Psychic` for a given choice, or `choice: specialization` for the one chosen with the Class. When the choice of the Edge is free text, its field offers this exact text, and another one doesn't meet the condition |
| `skill: Focus`, `rank: Expert` | Has the Skill at that Rank. Use a list for alternatives, `any` for every Skill, and `count: 2` to need several |
| `typeLinkedClass: elemental-connection` | Owns a Class whose `linkedType` is the Type chosen with that Edge |
| `level: 20` | Trainer Level |
| `classFeatures: class-id`, `count: 4` | Owns that many Features of the Class |
| `taggedFeatures: Orders`, `count: 2` | Owns that many Features with the tag, including what they grant. `except: [ids]` leaves some out |
| `chosenOption: mentor` | One of the options chosen with the Class. Add `is: Charm` for a given one, `count: 2` for several, or `rank: Expert` for a minimum Rank when they are Skills |
| `knownMoves: 2` | Has learned that many Moves for good: those the sheet works out, and those written by hand and marked as learned. Add `frequency: [Scene, Daily]`, or `type: chosen` for Moves of the Type chosen with the element |
| `ownedPokemon: 3` | Owns that many Pokémon, in the party or in the storage. Add `type`, `withStat` with `min` (both accept `chosen`, for the option of the Class), `withPoffins` with `min` for the dice that a Contest Stat has from Poffins (`chosen` too), `species: unown` or `withKeyword: Defensive` for an Ability keyword. With `sameFamily: true` or `sameMove: true`, they must share an evolutionary line or a Move |
| `item: datajack` | Has the item in the inventory |
| `stat: Speed`, `min: 20` | Has the Stat total |
| `specialization: Bug` | Specialization of the `[Branch]` Class the element belongs to |
| `specializationSkill: Adept` | One of the `skills` of that specialization at this Rank |
| `matchingSpecialization: style-expert` | Owns that `[Branch]` Class with the option whose `matches` is this specialization |
| `pokemonLevel: 20`, `pokeEdge: id`, `capability: [Firestarter, Zapper]` (one of them), `trainerCapability: Aura Pulse`, `abilityKeyword: Connection`, `investedStat: Attack` with `min: 5` | Only for Poké Edges: they are about the Pokémon, or its Trainer. Left to manual review without a Pokémon to check. A Capability that the Trainer only has for a time counts |
| `any: [...]`, `all: [...]` | Groups conditions |
| `gameMaster: text` | The Game Master decides. The player ticks GM AGREED once on the card. Only for Edges and General Features |
| `manual: text` | The sheet can't check it, nor ask for it. Use it only until the sheet tracks what it needs. It is shown for manual review, and must be listed in `PENDING.md` |

## Variants

`variants.yaml` holds species made from others, such as the Pegasus. The build makes an entry from each one and from the species of the rules version, after every patch: `{id: pegasus, name: Pegasus, species: [rapidash]}` gives `rapidash-pegasus`, “Rapidash (Pegasus)”. Only write what changes. The `rule` of the file is the reference rule that explains them.

- `types`, `capabilities` (those with a figure), `addCapabilities` and `removeCapabilities` (the Special ones), `swapStats: [Special Attack, Defense]`.
- `replaceAbilities: {plus: technician}` changes the slot that has this Ability, `addAbilities: {advanced: [id]}` adds one, and `abilities` replaces them all.
- `replaceMoves: {haze: ingrain}` gives the new Move the Level of the old one; a list gives several. `addMoves: {42: [giga-drain]}` adds Moves at a Level. These only change the Level Up list. `switchMoves` changes a Move in every list.
- `trainerFeature` is a Feature the Pokémon gains, `livingWeapon: {adept: id, master: id}` the Moves it gives when wielded, and `shift: {ability, to}` the variant that an Ability turns it into.
- `note` is for the player, about what the book leaves to the Game Master. `dataNote` explains a reading of the book.

The evolution is worked out. Stages with the same variant `id` follow each other, and `evolvesFrom` names another `id` for the stage before, with the `condition` to evolve. A stage without the variant is the usual species.

## Pictures of the species

`sprites.yaml` gives the picture of each species, for every rules version: its number in the PokeAPI collection, or the `https` address of another picture, such as that of a species of a custom version. A species without one shows the icon of its Type, and a variant has that of the species it is made from. A test checks that those of the trunk all have one. `forms` does the same for the forms of a Scene, by species then by the name of the form. `types` gives the folder of the round icons of the Types and the number of each one; without one, the drawing of the sheet shows. `frames` tells where each Pokémon stands in its small picture, so that the storage shows it whole and as large as possible; without one, the picture is shown as it is. `artwork` gives the large illustrations of the PDF, from another collection: a species has the file of its number (`0006.png`), `names` those of the forms, by number, and `except` the species whose illustration shows something else. `items` gives the folder of the pictures of the items: `ids` lists the items named as their picture, `names` those with another name, `kinds` the pictures of the kinds of an item (`Old Rod`), `discs` that of a TM by the Type of its Move, and `categories` what stands for each category of the bag. Only the exact same item, when its picture is legible: the others show an icon. A picture that jsDelivr refuses is given by its whole address. To take new pictures of the collection, change the commit in `source` and measure the frames again: the box around the visible pixels of the normal and shiny pictures.

`icons.yaml` gives the icon of each Skill, Edge, General Feature and category of these two, by id, and those of the gear: `gearCategories` by socket of the book, `weapons` by kind of Weapon, `gear` by item, and `gallery`, the list the player chooses from. `items` are those of the other items, `itemSections` those of their sections, for the items without one, and `itemCategories` those of the categories of the bag. `classes` and `classFeatures` are those of the Classes and of their Features, `classGroups` those of the groups of the book, and `interface` what the sheet itself shows. Each one is `author/name` on [game-icons.net](https://game-icons.net). An Edge or a Feature without one, such as that of a custom version, has the icon of its category; a Class without one has that of its group, and a Class Feature that of its Class. `npm run build:icons` then downloads what is new; a test checks that those of the trunk all have one, and that every author is named at the foot of the page.

## Features and Pokémon

`onPokemon` on a Feature says what it changes for good on the record of a Pokémon. The sheet reads it: no code is written for a given Feature. An Edge can only have one with `always: true`. Effects for a time, or in combat, stay in `effect`.

With `always: true`, it applies to every Pokémon of the Trainer, and nothing is stored. `species: unown` keeps it to one species, and `chosenFamily: true` to the evolutionary line typed with the Feature. Its `grants` with `pokemon: true` or `pokeEdge` are given too.

Without `always`, the player uses it on one Pokémon, which keeps a record of each use:

| Field | Meaning |
|---|---|
| `tutorPoints: 2`, `givesTutorPoints: 3` | Tutor Points spent or gained |
| `freeFromLevelUp: true` | No cost when the Move is on the Level-Up list |
| `times: 1` | Uses allowed on one Pokémon |
| `lastOnly: true` | Only the latest use has an effect. `refund: 1` gives Tutor Points back for the others, and for a forgotten Move |
| `onlyOne: true` | One at a time: the earlier Move must be forgotten first |
| `choice: {label, of}` | What to choose. `of: grant` is one of its `grants` with `pokemon: true`; `learn` a Move to learn; `known` a known Move; `text` free text; `type` the Type of Elemental Connection, added or replacing one; `baseStats` one of the `spreads`, written `[number of Stats, amount]` |
| `choice.from`, `choice.options` | Sources of the Moves to learn (`level`, `later`, `egg`, `heartScale`, `tm`, `tutor`, `tmTutor`), and the only Moves allowed |
| `choice.aheadByChosenSkills: true` | Level-Up Moves up to the Level plus the Ranks of the Skills chosen with the Class |
| `choice.type`, `choice.damageClass` | Which known Moves can be chosen |
| `atHatching: paleontologist` | Offered when an egg made by this Edge or Feature hatches |
| `natural: true` or `[egg]` | The Move learned doesn't count as taught, or not from these sources |
| `createsMove`, `freesMove`, `changesMoveType`, `modification` | The Move is a new one, takes no Move Slot, becomes of the chosen Type, or gets one of the modifications in `details` |

Effects, for both kinds: `baseStats: 1` for each Base Stat (`baseStatsAfter: 4` for the fourth use only), `stat` (`chosen` or a name) with `statBonus`, `statPerTenLevels` and `ignoresRelations`, `moveLimit`, `taughtLimit`, `vitaminLimit`, `poffinLimit`, `abilitySlots`, and `contestDice` for the Contest Stats chosen with the Class. A use without a `choice` gives the only Ability of its `grants` with `pokemon: true`.

## Picks

A Feature such as Elite Trainer or Dilettante lets the player choose another Feature or an Edge, which uses no slot.

```yaml
picks:
  - id: edge                  # permanent, like any id
    label: Edge
    count: 2                  # for each Rank; 1 by default
    waive: skills             # ignores Skill prerequisites, or "all" of them
    edges:                    # or features:
      - acrobat
      - {category: Skill}     # every Edge of a category, or "any"
      - prerequisiteSkill: [General Education]   # every Edge with a prerequisite in one of these Skills, which must be met
```

- An option can replace the normal prerequisites: `{feature: coaching-athlete, requires: [{edge: swimmer}]}`.
- `skills` limits the Skills a picked Skill Edge can apply to.
- `per: statMilestone` counts the Level milestones spent on Stat points (Dabbler).
- `fallback: true` opens every Feature the Trainer qualifies for, once all the options are owned (Elite Trainer).
- `lasting: true`, with `waive`, also waives the prerequisites of the options that the Trainer takes later in the usual way (Movement Mastery).
- `{specialization: chosen}`, on the Class Feature of a `[Branch]` Class, opens the Features of the chosen specialization. The pick is made once per Class entry (Researcher).

The accepted fields are listed in `FIELDS` in [`scripts/build-catalog.js`](../scripts/build-catalog.js).

## Patches

A patch is a pack with a `changes.yaml`, listed in a new version of `trunk.yaml`:

```yaml
- id: playtest-packet
  name: Playtest Packet
  packs: [04-playtest-packet]
  notes: Shown under the version choice. Optional.
  draft: true               # optional: being written, so checked but not published
```

Each version builds on the one above it, and so on every one before. A [custom version](#custom-versions) names another base. The order of the packs matters, and a published version only changes to fix a transcription error. The build checks each version as a whole, then publishes the first one in full and what each later one changes.

What builds on a draft is a draft too. `loadCatalog(undefined, { drafts: true })` reads them, and so does `npm run compare:reference -- --version=<id>`, which lists what still differs from the reference site.

`sourcePage` and `classFeaturePage` are required, except when `pack.yaml` has no `pages`: its source has none. Correct the typing errors of a source, never its rules, and use `dataNote` when a correction is a choice.

New elements go in the usual files. `changes.yaml` has the rest, in up to four lists:

```yaml
classFeatures:                # new Features of a Class that exists
  - class: martial-artist
    after: martial-artist-second-strike   # optional, last by default
    id: …                     # then the same fields as in a Class file
grantedFeatures:              # new granted Features of that Class, such as Recipes, with the same two keys
  - class: researcher
    id: …
items:                        # new items of a section that exists
  - section: equipment
    id: …
changes:
  - type: edge                # class, edge, feature, ability, move, item, itemSection, pokeEdge, capability, species, skill, rule,
    id: swimmer               # abilityKeyword, moveKeyword or rangeKeyword
    sourcePage: '3'           # page of the patch
    set: {effect: …, prerequisites: Novice Athletics}
    unset: [note]
    requires: [{skill: Athletics, rank: Novice}]
    grants: {add: [{ability: guts}], remove: [{ability: run-away}]}
    note: Shown next to the source. Optional.
  - {type: feature, id: …, sourcePage: '4', remove: true}
```

- `set` replaces whole fields: give the full new text.
- `requires` or `requiresByRank` replaces all the conditions, and goes with the new `prerequisites` text. `set: {prerequisites: None}` removes them.
- `grants` and `crafts` add or remove single links. A link to remove only needs the fields that identify it.
- The Class Feature takes its name, prerequisites and relations from its Class: change the Class.
- Removing a Class removes its Features. Links to a removed element must be changed too, or the build stops.

## Custom versions

A custom version is someone's own rules, such as those of a campaign. It is a patch like any other, with a `from` in `trunk.yaml`:

```yaml
- id: my-world
  name: My World
  author: Alex              # its creator, or several: shown with the version
  from: homebrew            # the version it builds on
  packs: [05-my-world]
  notes: The rules of my campaign. Optional.
```

- `author` is required, and public: use the name or nickname its creator wants to show. Any other version can have one too.
- It has everything of its base and what it changes. Other custom versions don't see it, and nothing can build on it.
- Put it at the end of the file. `from` names a version above it that has no `from` itself.
- A correction of its base also reaches it. If that breaks one of its links, the build says where.
- It is published with the site: every visitor can read it and choose it.

### Writing one, step by step

1. Add the version to `trunk.yaml`, as above. With `draft: true` it is checked but stays off the site.
2. Create `data/05-my-world/pack.yaml`. Leave `pages` out when there is no book: no element then needs a `sourcePage`.

   ```yaml
   id: my-world
   name: My World
   label: My World
   scope: Custom rules
   classes: [my-world-lancer]        # only with new Classes: the files of classes/
   ```
3. Add what is new, in the same files as the other packs: `edges.yaml`, `general-features.yaml`, `classes/my-world-lancer.yaml`, `abilities.yaml`… Only create those you need.

   ```yaml
   # edges.yaml
   - id: my-world-tireless
     name: Tireless
     category: Combat
     effect: The full text of the Edge.
     prerequisites: Novice Athletics
     relations:
       requires: [{skill: Athletics, rank: Novice}]
   ```
4. Change or remove what the base has in `changes.yaml`. This file is required, even with `changes: []`.

   ```yaml
   changes:
     - type: edge
       id: swimmer                   # its id in the files of the base
       set: {effect: The full new text.}
     - {type: edge, id: weapon-of-choice, remove: true}
   ```

   Other elements may name the one you remove, in their conditions or lists. The build gives each of them: change them in the same file, or the version is refused.
5. Run `npm run build:data`, then `npm run validate`. Each message names the file and the element to correct.

Start each new id with the id of the version, as above. Characters refer to these ids, so never change one that is published, and two versions can't add the same one. A `name` can be anything, but one name per list.

Some rules about every Pokémon can be replaced too, in `pokemon-rules.yaml`. Only give those that change:

```yaml
outOfBaseRelations: [HP]   # these Stats leave the Base Relations: they hold nothing back, and nothing holds them back
```

Use the full text of each rule. What the sheet can't work out stays in the text, and the player applies it. A patch changes elements, not the other formulas of the sheet, such as that of the Hit Points: list such a rule in `PENDING.md`.

## Adding a Class

1. Create `classes/<class-id>.yaml`. An existing Class file is a good model. Its first Feature is the Class Feature, with the same name as the Class.
2. Add the id to `classes` in `pack.yaml`.
3. Run `npm run build:data`, then `npm run validate`.
