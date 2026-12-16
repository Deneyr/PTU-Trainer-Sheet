# Pending logic

Rules that are already transcribed but wait for a part of the sheet that doesn't exist yet. They are sorted by what unblocks them: once that part is done, go through its section, implement each line and delete it.

- What can be fixed today belongs in "Known gaps" in `CLAUDE.md`, not here.
- Each line gives the element, the page, what the sheet does meanwhile and what to do later.
- Every `manual` prerequisite in `data/` must be quoted here word for word, in backquotes. `tests/pending.test.js` checks it, in both directions.

## Once Abilities are in the database

- **Awareness** (Enduring Soul, Core p. 99): `3 Pokémon with a Defensive Ability`. The page prints an asterisk without its note, but "Defensive" is an Ability keyword (Core p. 310): record the keywords of each Ability. Counting also needs the Pokémon to be tracked.
- **Last Chance and Type Strategist** (Type Ace, Core p. 119): their text is in the `details` of the Class Feature. Link them to the Abilities, one for each Type.
- **Abilities gained by the Trainer**: link them to their Ability. Those chosen on the sheet are only names: Martial Artist (Core p. 161), Dancer (Core p. 157), Hunter (Core p. 159), Musical Ability (Core p. 164), Underhanded Tactics (Core p. 169), Travel Archive (Core p. 134), The Power of Aura (Core p. 177), Hex Maniac (Core p. 182), Lay on Hands (Core p. 189), Power of the Mind (Core p. 191), Telepathic Awareness (Core p. 193), Power of Rage (GoT p. 49), Slow or Steady (GoT p. 57), Skirmisher (GoT p. 61), Dark Soul (GoT p. 65), Spark Master and Body of Lightning (GoT p. 69), Glamour Mastery (GoT p. 71), Burning Passion (GoT p. 73), Gale Speed (GoT p. 75), Too Spooky (GoT p. 77), Earth Mother’s Blessing (GoT p. 81), Glacial Defense (GoT p. 83), Luminous Aura (GoT p. 85), Vile Body (GoT p. 87), Rock Power (GoT p. 89), Water’s Shroud (GoT p. 93). Given by an Embrace, with a second one from Broodlord (GoT p. 63), or by an Oath (GoT p. 79). Given without a choice: Run Away by Tumbler and Dodge by Quick Reflexes (Core p. 173), Infiltrator by Weightless Step (Core p. 184), Pickup by Oracle and Instinct by Two-Second Preview (Core p. 186), Probability Control by Warper (Core p. 195), Discipline by Unstoppable Will (GoT p. 57), Sniper by Marksman (GoT p. 59), Twisted Power by Twisted Soul (GoT p. 65), Regal Challenge by Noblesse Oblige (GoT p. 67), Levitate by Wind Runner (GoT p. 75), Frostbite by Winter is Coming (GoT p. 83), Illuminate by Blinding Brightness (GoT p. 85), Bulletproof by Impenetrable (GoT p. 91). Oceanic Feeling gives Wash Away or Storm Drain for one round (GoT p. 93).
- **Observation Party** (Chronicler, Core p. 134) gives the Ability chosen for Travel Archive to the Trainer's Pokémon.
- **Climatology** (Researcher, Core p. 145) gives Overcoat to the Trainer.

## Once Moves are in the database

- **Moves added to the Trainer's or a Pokémon's Move List**: Seed Bag, for the day (Core p. 143), Parfumier, while the Incense is held (Core p. 137), Natural Fighter, by terrain (Core p. 149).
- **Trainer Moves** must be recorded on the sheet, with those learned from Features: every Feature with a `moveList` only displays it. Aura Guardian, Aura Mastery (Core p. 177) and Hex Maniac Studies (Core p. 182) have their Moves chosen on the sheet, as names. With Hex Maniac Studies, Curse is used as by a Ghost-Type. The Elementalists choose some of theirs on the sheet too (GoT pp. 63–93). Soul Investment adds one Novice and one Expert Arcane Weapon Move while it is Bound (GoT p. 54).
- **Moves of a Class**: “Provocateur Moves”, “Rogue Moves”, “Roughneck Moves”, “Tumbler Moves”, “Aura Guardian Moves”, “Sage Moves”, “Telekinetic Moves”, “Herald of Pride Moves”, “Glamour Weaver Moves”, “Druid Moves”, “Prism Moves” and “Apparition Moves” are those taught by its Features. Play Them Like a Fiddle, Cutthroat, Scoundrel's Strike, Fearsome Display, Flip Out, Sword of Body and Soul, Sage's Benediction and Psionic Overload change them (Core pp. 167–191), and so do Rouse the Dragon’s Blood, Enchanting Transformation, Magical Burst, Overgrowth, Prismatic Alignment, Miasmic Spray and Haunted Wounds (GoT pp. 67–87).
- **Dance Form** (Core p. 157): the Trainer creates two Dance Moves, plus one for each other Dancer Feature. Record them, with their Combat Stages and Contest Type, and the template of Beguiling Dance. Check their number.
- **Fighter's Versatility** (Core p. 63): `Learned two Scene or Daily Moves`.
- **Moves learned from Edges** (`moveList`, Core pp. 54–55): Agility, Rock Smash, Confusion, Baby-Doll Eyes, Confide, Leer, After You, Astonish, Bulk Up and Work Up.
- **Signature Move** (Core p. 63): `Learned four Moves`. Moves known through temporary means don't count. The chosen Move is free text on the sheet: list the known ones instead. It is permanent and goes up one Frequency step.
- **Type Expertise** (Core p. 63): `3 Moves of the Chosen Type in your Move List`. One Type for each Rank.
- **Foiling Foliage** (Type Ace, Core p. 124): one known Grass-Type Status Move of a Pokémon takes no Move Slot. Also needs the Pokémon to be tracked.
- **Tutoring** (Core p. 59): `Special (See Effect)` means a Move known by the Trainer, or by 3 of their Pokémon. The second case also needs the Pokémon to be tracked. Record the three Moves Mastered each time it is taken.

## Once Pokémon are tracked

- **Stat Ace**: `1 Pokémon with the chosen stat of 15 or more`, `3 Pokémon with the chosen stat at 20 or higher`.
- **Style Expert**: `1 Pokémon with 3d6 in a specific Contest Stat from Poffins`, `3 Pokémon with 3d6 in a specific Contest Stat from Poffins`.
- **Type Ace** (Core p. 119): `1 Pokémon of the chosen Type`, `2 different Pokémon of the chosen Type`.
- **Rune Master** (GoT p. 51): `Own 2 Unown`. It gives Letter Press to the Trainer's Unown. Rewrite changes the Type of Hidden Power, or the letter of an Unown.
- **Type Sync** (GoT p. 47): adds the Type of Elemental Connection to a Pokémon, or replaces one of its Types. Once per Pokémon, and once for each Rank above Untrained of the highest of three Education Skills.
- **Species Savant** (Core p. 59): `3 different individual Pokémon of the same evolutionary line`. It then gives +1 to each Base Stat of the chosen family, which is free text on the sheet.
- **Tutor Points spent by Features to give an Ability**: Cheer Brigade (Friend Guard, Core p. 93), Effective Methods (Exploit or Tolerance, Core p. 96), Vim and Vigor (Vigor, Core p. 99), Ramming Speed (Run Up, Core p. 103), Savage Strike (Cruelty, Core p. 105), Dance Practice (Spinning Dance or Own Tempo, Core p. 157), Pack Tactics (Pack Hunt or Teamwork, Core p. 159), Type Ace (Last Chance or Type Strategist, 2 Tutor Points, Core p. 119), Culinary Appreciation (Gluttony, Core p. 131), Instant Analysis (Forewarn, Core p. 140). Extra Ordinary gives the other one without a cost (Core p. 126). Check the cost, the limits on targeting a Pokémon again, and record the Ability.
- **Tutor Points spent by Features to give or modify a Move**: Signature Technique (Ace Trainer, modifies a Move of the Move List; 1 Tutor Point is refunded when it is replaced or forgotten), Innovation (Core pp. 83–84), Move Tutor and Egg Tutor (Core p. 88), Stat Training (Core p. 112), Move Sync (Core p. 119). Move Sync changes the Type of one Move, only one at a time; its effects can change too (Core p. 468). Also Choreographer, as often as wanted (Core p. 157), Archive Tutor (Core p. 134), Weather Systems (Core p. 145), Ancient Heritage and Genetic Memory (Core p. 146), with their own exceptions on cost and limits.
- **Training Experience** (Core pp. 53–54): Train the Reserves doubles the number of Pokémon, Trainer of Champions gives +5. Beast Master uses Intimidate and Groomer an Education Skill for the bonus Experience.
- **Grace** (Core p. 53): 2 more Poffins for each Pokémon.
- **Enduring Soul** (Core p. 99): HP added on level up ignores Base Relations, and other Stats need no correction.
- **Pokémon changed by a Feature**: Dietician, up to 7 Vitamins (Core p. 131); Versatile Wardrobe, two extra Held Item slots (Core p. 137); Fossil Restoration, 2 fewer Tutor Points (Core p. 146); Pusher, free Poké Edges, and Re-Balancing, Base Stats (Core p. 147).

## Once items are in the database

- **Ninja's Arsenal** (Core p. 184): crafts an Antidote, Smoke Ball, Caltrops or Toxic Caltrops for $100.
- **Recipes** (Chef, Fashionista, Apothecary, Crystal Artificer, Chemist): link each one to the items it makes, with their cost and ingredients.
- **Crafting Edges** (Core p. 53) and **Poké Ball Crafter** (Core p. 64): the items they make, with their cost and tools.
- **Weapon of Choice** (Core p. 55): the weapon type is free text on the sheet: list the types instead.
- **Smith** (GoT p. 47): the weapons, shields and armor made at each Rank, with their cost.
- **Arcane Weapons** (GoT pp. 44–45): their Struggle Attacks, Novice and Expert Moves, and Soul Bond (Arcanist, GoT p. 54).
- **Accessorize** (Core p. 137): a second Accessory Slot Item, of another type.
- **Hearty Meal** (Core p. 132): +2 maximum Action Points until the end of the next Extended Rest.

## Once Trainer Capabilities are recorded

- **Naturewalk** for each Mastered Terrain, with +2 to five Skills there (Survivalist, Core p. 149), **Stealth** (Forest Ranger, Core p. 151; Art of Stealth, Core p. 56), **Mindlock** (Mental Resistance, Core p. 145), **Telekinetic** (Telekinetic, Core p. 191), **Gather Unown**, used as a level 20 Pokémon (Rune Master, GoT p. 51), **Threaded** and **Wallclimber** (How To Shoot Web, GoT p. 63), **Darkvision** (World of Darkness, GoT p. 65), **Magnetic** (Magnetize, GoT p. 69), **Heater** (Fiery Soul, GoT p. 73), **Tremorsense** and Naturewalk (Earthen Bond, GoT p. 81), Naturewalk (Green Path, GoT p. 79; The Cold Never Bothered Me Anyway, GoT p. 83), **Illusionist** (Lucent Mirage, GoT p. 85), **Gilled** (Maelstrom, GoT p. 93).
- **Levitate Speed** (Wind Runner, GoT p. 75): 4 + half of the higher of Acrobatics or Perception Rank. Flight adds one of these Ranks for a Sky Speed.
- **Capabilities active for a Scene**: Aura Reader and Aura Pulse (Aura Reader, Core p. 177), Blindsense (Ambient Aura, Core p. 177), Telepathy (Telepath, Core p. 193). While a Feature is Bound: Dead Silent (Silent Assassin) and Phasing (Shadow Form, GoT p. 77). Ambient Aura, Thought Detection, Telepathic Warning and Suggestion need theirs to be active.

## Once combat is modelled

- **Combat Stages**: the Athlete's Trained Stats and their default Stage (Core p. 155).
- **Edges that change combat values** (Core pp. 54–56): Dynamism (Initiative), Bad Mood (Critical Hit Range), Smooth (Evasion and Save Checks), Stamina (Temporary Hit Points), Instinctive Aptitude (+2 for AP spent on a roll). Type Expertise gives STAB for its Types (Core p. 63).
- **Action Points**: Bound and Drained AP, and Temporary AP such as Moment of Action (Core p. 93).
- **Momentum** (Duelist, Core p. 96): counter from 0 to 6 for each Pokémon, reset when it faints, is recalled or combat ends.
- **Hardened** (Taskmaster, Core p. 105): bonuses by number of Injuries. Press On! changes when the Pokémon faints and can double them.
- **Channeled Pokémon** (Channeler, Core p. 179): up to the Intuition Rank, with those Imprinted or under Spirit Boost. Also the Marks of Vision, up to half the Perception Rank (Oracle, Core p. 186).
- **Injuries of a Berserker** (GoT p. 49): with Lessons In Rage & Pain, those beyond the 5th don't lower maximum Hit Points, and each one adds to Damage.
- **Skills used instead of Combat** with Melee Weapons: Herald of Pride (Command or Intimidate, GoT p. 67), Apparition (Occult Education or Intimidate, GoT p. 77), Steelheart (Athletics or Focus, metal weapons only, GoT p. 91). Weapons must be modelled.
- **Glyphs** (Rune Master, GoT p. 51): up to the Occult Education Rank, with Hit Points equal to the Level.
- **Cheered, Excited, Motivated** (Cheerleader, Core p. 93).
- **Type-Linked Skill Rank** (Type Ace, Core pp. 120–128): many Features scale with it. Unless stated otherwise, use the higher of the two Skills linked to the Type (confirmed by the user), from `effectRanks()`.
- **Usage limits** by Scene or day, and by target.
