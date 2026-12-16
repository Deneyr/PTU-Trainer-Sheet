# Pending logic

Rules that are already transcribed but wait for a part of the sheet that doesn't exist yet. They are sorted by what unblocks them: once that part is done, go through its section, implement each line and delete it.

- What can be fixed today belongs in "Known gaps" in `CLAUDE.md`, not here.
- Each line gives the element, the page, what the sheet does meanwhile and what to do later.
- Every `manual` prerequisite in `data/` must be quoted here word for word, in backquotes. `tests/pending.test.js` checks it, in both directions.

## Once Abilities are in the database

- **Awareness** (Enduring Soul, Core p. 99): `3 Pokémon with a Defensive Ability`. The page prints an asterisk without its note, but "Defensive" is an Ability keyword (Core p. 310): record the keywords of each Ability. Counting also needs the Pokémon to be tracked.
- **Last Chance and Type Strategist** (Type Ace, Core p. 119): their text is in the `details` of the Class Feature. Link them to the Abilities, one for each Type.
- **Abilities gained by the Trainer**: the Martial Artist's chosen Ability (Core p. 161) is only a name. Link it to its Ability.
- **Travel Archive** (Chronicler, Core p. 134): the choice between Keen Eye and Perception isn't recorded. Observation Party gives the same Ability to the Trainer's Pokémon.
- **Climatology** (Researcher, Core p. 145) gives Overcoat to the Trainer.

## Once Moves are in the database

- **Moves added to the Trainer's or a Pokémon's Move List**: Seed Bag, for the day (Core p. 143), Parfumier, while the Incense is held (Core p. 137), Natural Fighter, by terrain (Core p. 149).
- **Trainer Moves** must be recorded on the sheet, with those learned from Features: Athletic Moves (Core p. 155) and Martial Training (Core p. 161) only display their `moveList`.
- **Fighter's Versatility** (Core p. 63): `Learned two Scene or Daily Moves`.
- **Signature Move** (Core p. 63): `Learned four Moves`. Moves known through temporary means don't count. The chosen Move is permanent and goes up one Frequency step.
- **Type Expertise** (Core p. 63): `3 Moves of the Chosen Type in your Move List`. One Type for each Rank.
- **Foiling Foliage** (Type Ace, Core p. 124): one known Grass-Type Status Move of a Pokémon takes no Move Slot. Also needs the Pokémon to be tracked.
- **Tutoring** (Core p. 59): `Special (See Effect)` means a Move known by the Trainer, or by 3 of their Pokémon. The second case also needs the Pokémon to be tracked.

## Once Pokémon are tracked

- **Stat Ace**: `1 Pokémon with the chosen stat of 15 or more`, `3 Pokémon with the chosen stat at 20 or higher`.
- **Style Expert**: `1 Pokémon with 3d6 in a specific Contest Stat from Poffins`, `3 Pokémon with 3d6 in a specific Contest Stat from Poffins`.
- **Type Ace** (Core p. 119): `1 Pokémon of the chosen Type`, `2 different Pokémon of the chosen Type`.
- **Rune Master** (GoT p. 51): `Own 2 Unown`.
- **Species Savant** (Core p. 59): `3 different individual Pokémon of the same evolutionary line`. It then gives +1 to each Base Stat of the chosen family.
- **Tutor Points spent by Features to give an Ability**: Cheer Brigade (Friend Guard, Core p. 93), Effective Methods (Exploit or Tolerance, Core p. 96), Vim and Vigor (Vigor, Core p. 99), Ramming Speed (Run Up, Core p. 103), Savage Strike (Cruelty, Core p. 105), Type Ace (Last Chance or Type Strategist, 2 Tutor Points, Core p. 119), Culinary Appreciation (Gluttony, Core p. 131), Instant Analysis (Forewarn, Core p. 140). Extra Ordinary gives the other one without a cost (Core p. 126). Check the cost, the limits on targeting a Pokémon again, and record the Ability.
- **Tutor Points spent by Features to give or modify a Move**: Signature Technique (Ace Trainer, modifies a Move of the Move List; 1 Tutor Point is refunded when it is replaced or forgotten), Innovation (Core pp. 83–84), Move Tutor and Egg Tutor (Core p. 88), Stat Training (Core p. 112), Move Sync (Core p. 119). Move Sync changes the Type of one Move, only one at a time; its effects can change too (Core p. 468). Also Archive Tutor (Core p. 134), Weather Systems (Core p. 145), Ancient Heritage and Genetic Memory (Core p. 146), with their own exceptions on cost and limits.
- **Enduring Soul** (Core p. 99): HP added on level up ignores Base Relations, and other Stats need no correction.
- **Pokémon changed by a Feature**: Dietician, up to 7 Vitamins (Core p. 131); Versatile Wardrobe, two extra Held Item slots (Core p. 137); Fossil Restoration, 2 fewer Tutor Points (Core p. 146); Pusher, free Poké Edges, and Re-Balancing, Base Stats (Core p. 147).

## Once items are in the database

- **Recipes** (Chef, Fashionista, Apothecary, Crystal Artificer, Chemist): link each one to the items it makes, with their cost and ingredients.
- **Accessorize** (Core p. 137): a second Accessory Slot Item, of another type.
- **Hearty Meal** (Core p. 132): +2 maximum Action Points until the end of the next Extended Rest.

## Once Trainer Capabilities are recorded

- **Naturewalk** for each Mastered Terrain, with +2 to five Skills there (Survivalist, Core p. 149), **Stealth** (Forest Ranger, Core p. 151), **Mindlock** (Mental Resistance, Core p. 145).

## Once combat is modelled

- **Combat Stages**: the Athlete's Trained Stats and their default Stage (Core p. 155).
- **Action Points**: Bound and Drained AP, and Temporary AP such as Moment of Action (Core p. 93).
- **Momentum** (Duelist, Core p. 96): counter from 0 to 6 for each Pokémon, reset when it faints, is recalled or combat ends.
- **Hardened** (Taskmaster, Core p. 105): bonuses by number of Injuries. Press On! changes when the Pokémon faints and can double them.
- **Cheered, Excited, Motivated** (Cheerleader, Core p. 93).
- **Type-Linked Skill Rank** (Type Ace, Core pp. 120–128): many Features scale with it. Use the higher of the two Skills linked to the Type, from `effectRanks()`.
- **Usage limits** by Scene or day, and by target.
