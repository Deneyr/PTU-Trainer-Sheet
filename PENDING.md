# Pending logic

Rules that are already transcribed but wait for a part of the sheet that doesn't exist yet. They are sorted by what unblocks them: once that part is done, go through its section, implement each line and delete it.

- What can be fixed today belongs in "Known gaps" in `CLAUDE.md`, not here.
- Each line gives the element, the page, what the sheet does meanwhile and what to do later.
- Every `manual` prerequisite in `data/` must be quoted here word for word, in backquotes. `tests/pending.test.js` checks it, in both directions.

## Rules not transcribed

`data/coverage.yaml` lists them page by page, with what each one waits for:

- **retraining**, **pokemon**, **combat**, **contests**: to transcribe with that part of the sheet.

## Once Trainers record their own Moves

- **Dance Form** (Core p. 157): the Trainer creates two Dance Moves, plus one for each other Dancer Feature. They are entered by hand in Trainer Moves. Record them from the printed template, with their Combat Stages and Contest Type, and the template of Beguiling Dance. Check their number. Until then they count as Moves to review in `knownMoves`.
- **Soul Investment** (GoT p. 54) adds one Novice and one Expert Arcane Weapon Move to the weapon while it is Bound. One Adept and one Master in the homebrew.
- **Rune Master** (homebrew): a second instance of Hidden Power with 3 Rune Master Features, and a third with 5.
- **Moves used by other rules**: “Provocateur Moves”, “Rogue Moves”, “Roughneck Moves”, “Tumbler Moves”, “Aura Guardian Moves”, “Sage Moves”, “Telekinetic Moves”, “Herald of Pride Moves”, “Glamour Weaver Moves”, “Druid Moves”, “Prism Moves” and “Apparition Moves” are those taught by its Features. Play Them Like a Fiddle, Cutthroat, Scoundrel's Strike, Fearsome Display, Flip Out, Sword of Body and Soul, Sage's Benediction and Psionic Overload change them (Core pp. 167–191), and so do Rouse the Dragon’s Blood, Enchanting Transformation, Magical Burst, Overgrowth, Prismatic Alignment, Miasmic Spray and Haunted Wounds (GoT pp. 67–87). With Hex Maniac Studies, Curse is used as by a Ghost-Type (Core p. 182).
- **Signature Move** (Core p. 63): the chosen Move goes up one Frequency step. The card still shows the printed Frequency.
- **Tutoring** (Core p. 59): `Special (See Effect)` means a Move known by the Trainer, or by 3 of their Pokémon. The second case also needs the Pokémon to be tracked. Record the three Moves Mastered each time it is taken.
- **Expanded Repertoire** (homebrew Edge): the Adept Weapon or Arcane Weapon Move chosen is free text. Arcane Weapon Moves are Novice or Expert in GoT (pp. 44–45). The homebrew makes them Adept and Master (decided by the user), and the sheet gives them at those Ranks. Add the Move to those of the Trainer when they wield a Weapon of its type.
- **Ninja’s Arsenal** (homebrew): the Trainer counts as knowing Smokescreen, Spikes and Toxic Spikes for Features and prerequisites, without learning them.
- **Moves for a time**, marked `temporary` in `grants`: Seed Bag, for the day (Core p. 143), and Natural Fighter, by terrain (Core p. 149). They are only shown in the rules.

## Once Pokémon are tracked

- **Vitamins** (Core p. 299): those that raise a Base Stat are applied, and more than 5 is reported. Heart Booster (2 Tutor Points), PP Up (Frequency of a Move), Stat Suppressant and Rare Candy aren't recorded.
- **Skills** (Core p. 201): those of the species are shown. Skill Backgrounds and the social or Education Skills the GM assigns aren't recorded.
- **Flavors** liked and disliked, from the Nature (Core p. 200), aren't shown.
- **Held Items** are recorded by name: their effects on the Pokémon aren't applied.
- **Connection** (Ability keyword, Core p. 310): the Move takes a place and can't be forgotten. Advanced Connection (Poké Edge) frees that place.
- **Limits on Moves and Abilities** (Core p. 200): 6 Moves, 3 of them taught. Guidance (+1 Move) and Lifelong Learning (4 taught, Core p. 88) aren't applied, nor the Tutor Point of a TM (Core p. 300). A Move or an Ability that a Feature gives is added by hand as “Other source”. One taught by a Feature for Tutor Points should count as taught.
- **Evolution** (Core p. 202): the stone or item isn't taken from the inventory, and its condition text (gender, held item, Loyalty, time of day) isn't checked. Tutor Points gained by Level are announced, not recorded.
- **Inheritance Moves** (Core p. 213): one at Level 20 and every 10 Levels. The sheet offers every Egg Move of the species at any Level.
- **Levitate** (Ability, Core p. 322): a Levitate Speed of 4, or +2 to the existing one. The figures of the species are shown as printed.
- **Moves a Pokémon uses through a Feature**, marked `pokemon` in `grants`: Beautiful Ballet and the other Contest Features (Core pp. 115–117), Fairy Lights (Core p. 122), Parfumier, while the Incense is held (Core p. 137).
- **Foiling Foliage** (Type Ace, Core p. 124): one known Grass-Type Status Move of a Pokémon takes no Move Slot.
- **Awareness** (Enduring Soul, Core p. 99): `3 Pokémon with a Defensive Ability`. Count the Pokémon with an Ability that has the keyword Defensive.
- **Abilities given to a Pokémon for a time**, marked `pokemon` and `temporary` in `grants`: Stat Embodiment (Core p. 113), Style Entrainment (Core p. 115), Targeted Profiling (Core p. 134). Observation Party gives the Ability chosen for Travel Archive (Core p. 134): only that one of its two links applies.
- **Abilities with rules made for a Pokémon**: Color Theory, Fabulous Trim, Poltergeist, Serpent’s Mark and Zen Mode depend on its form or pattern (Core pp. 313–336).
- **Stat Ace**: `1 Pokémon with the chosen stat of 15 or more`, `3 Pokémon with the chosen stat at 20 or higher`.
- **Style Expert**: `1 Pokémon with 3d6 in a specific Contest Stat from Poffins`, `3 Pokémon with 3d6 in a specific Contest Stat from Poffins`.
- **Type Ace** (Core p. 119): `1 Pokémon of the chosen Type`, `2 different Pokémon of the chosen Type`.
- **Rune Master** (GoT p. 51): `Own 2 Unown`. It gives Letter Press to the Trainer's Unown. Rewrite changes the Type of Hidden Power, or the letter of an Unown.
- **Type Sync** (GoT p. 47): adds the Type of Elemental Connection to a Pokémon, or replaces one of its Types. Once per Pokémon, and once for each Rank above Untrained of the highest of three Education Skills.
- **Species Savant** (Core p. 59): `3 different individual Pokémon of the same evolutionary line`. It then gives +1 to each Base Stat of the chosen family, which is free text on the sheet.
- **Tutor Points spent by Features to give an Ability**, marked `pokemon` in `grants`: Cheer Brigade (Friend Guard, Core p. 93), Effective Methods (Exploit or Tolerance, Core p. 96), Vim and Vigor (Vigor, Core p. 99), Ramming Speed (Run Up, Core p. 103), Savage Strike (Cruelty, Core p. 105), Dance Practice (Spinning Dance or Own Tempo, Core p. 157), Pack Tactics (Pack Hunt or Teamwork, Core p. 159), Type Ace (Last Chance or Type Strategist, 2 Tutor Points, Core p. 119), Culinary Appreciation (Gluttony, Core p. 131), Instant Analysis (Forewarn, Core p. 140). Extra Ordinary gives the other one without a cost (Core p. 126). Check the cost, the limits on targeting a Pokémon again, and record the Ability.
- **Tutor Points spent by Features to give or modify a Move**: Signature Technique (Ace Trainer, modifies a Move of the Move List; 1 Tutor Point is refunded when it is replaced or forgotten), Innovation (Core pp. 83–84), Move Tutor and Egg Tutor (Core p. 88), Stat Training (Core p. 112), Move Sync (Core p. 119). Move Sync changes the Type of one Move, only one at a time; its effects can change too (Core p. 468). Also Choreographer, as often as wanted (Core p. 157), Archive Tutor (Core p. 134), Weather Systems (Core p. 145), Ancient Heritage and Genetic Memory (Core p. 146), with their own exceptions on cost and limits.
- **Training Experience** (Core pp. 53–54): Train the Reserves doubles the number of Pokémon, Trainer of Champions gives +5. Beast Master uses Intimidate and Groomer an Education Skill for the bonus Experience.
- **Grace** (Core p. 53): 2 more Poffins for each Pokémon.
- **Enduring Soul** (Core p. 99): HP added on level up ignores Base Relations, and other Stats need no correction.
- **Pokémon changed by a Feature**: Dietician, up to 7 Vitamins (Core p. 131); Versatile Wardrobe, two extra Held Item slots (Core p. 137); Fossil Restoration, 2 fewer Tutor Points (Core p. 146); Re-Balancing, Base Stats (Core p. 147).

- **Poké Edges** (Core pp. 204–205): they are in the catalogue, and only shown in the rules of the Features that give them. Record those of each Pokémon with their Tutor Points and choices (a different Skill, Move or Capability each time, the same Final Evolution for Underdog’s Lessons). Evaluate their prerequisites: their condition kinds always answer “unknown” for now. Remove and refund one whose prerequisites are lost. Pusher gives nine of them for free (Core p. 147), and Empowered Development three for 1 Tutor Point, once per Pokémon, without prerequisites (Core p. 89).

- **Virtuoso** gives +15 Experience in Experience Training (Core p. 202), and Heavy Metal, Light Metal and Sumo Stance change the Weight Class (Core pp. 320, 322, 332): a Trainer can't have those Abilities.

- **Mixed Power** (homebrew Poké Edge) gives Twisted Power to the Pokémon, marked `pokemon` in `grants`.
- **Homebrew Features that change Pokémon**: Enduring Soul (+1 HP Base Stat, and +1 more every 10 Levels), Shrug Off (Walk It Off, as an Ability), Flexible Preparations (10 Stat Points and a Move for the day), Innovation (no Move Slot), Ramming Speed (Rock Head also applies to Pass and Dash Moves). Gotta Catch ‘Em All counts Collector Stacks. Primordial Power gives Solid Rock or Mountain Peak for 2 Tutor Points, once per Pokémon. Pusher gives +25% Experience, This One’s Special changes a hatching Pokémon, and Re-Balancing costs no Tutor Point. Versatile Wardrobe adds two slots for Accessories or Off-Hand items.

## Homebrew prerequisites left to the Game Master

- **Defensive Hacking** (Edge): `Datajack Augmentation`. The Datajack is a placeholder item that anyone can have installed, and the sheet doesn’t track Augmentations: list those of the Trainer first.
- **Glitched Existence** (Edge): `Exposure to Glitch Phenomena` and `GM Permission`. Nothing on the sheet can tell.
- **Gravity Training** and **Psychic Navigator** (Edges) give Capabilities that the reference names without their rules: Gravitic Tolerance, with a range to choose (1-3 or 2-4), and Psychic Navigator.

## Homebrew rules without their source

The reference names them, but gives no rules for them. Each is a placeholder in `data/04-homebrew`, or has a `dataNote`.

- **Pokébots** and their Parts (Engineer Research Field), **Augmentations** (Upgrader Research Field), **Cap Cannon** and its ammunition (Capsule Science).
- **Poké Ball Modifications** (Poké Ball Mods): not even their names.
- **I Am Error** (Glitch Bender): its chart of Status Afflictions.
- **Study Points** (Bookworm, Researcher): 2, plus 1 for each other General Research Feature. They replace the Action Points Drained to study Books.

## Equipped gear: what remains

Gear cards apply the permanent effects of their item (`equipped` in `data/`). These effects are only shown.

- **Equipment that depends on the situation** (Core pp. 293–294): Flippers while submerged, Snow Boots on ice, Stealth Clothes, readied Shields, and a Shield used two-handed as a Small Melee Weapon.
- **Held Items used by Trainers** (Core pp. 296–297): only the Evasion of a Stat Booster is applied. Default Combat Stages, Accuracy and the others need combat.
- **Alchemized Items** (GoT pp. 41–43): the Abilities and Moves they grant, and their bonuses to Save Checks. Shadow Walkers keep the effects of the boots they are made from.
- **Dashing Makeover** (Fashionista, Core p. 137): the effects of an item without its slot.
- **Weapon of Choice** (Core p. 55): the weapon type is free text on the sheet: list the types instead.
- **Smith** (GoT p. 47): its links list the example weapons of each quality. The Moves of another weapon are decided with the Game Master.
- **Arcane Weapons** (GoT pp. 44–47): wielding one requires Arcane Training, which the sheet doesn't check. Soul Bond (Arcanist, GoT p. 54) isn't applied.
- **Backpacker Talents** (homebrew): Hat Trick, Sole Power and Wear it Better need Head, Feet or Body Equipment worth at least $1000. Gear cards have no price.
- **Sci-Fi Gear** (homebrew): the Hazmat Suit and the Spacesuit take the Body and Head slots together, and the sheet only joins the two hands (`twoHanded`). Mind Aegis gives Mindlock only with Iron Mind. Vacuum Immunity, Free Floating and Hazard Immunity are named without their rules.
- **Accessorize** (Core p. 137): a second Accessory Slot Item, of another type.
- **Hearty Meal** (Core p. 132): +2 maximum Action Points until the end of the next Extended Rest.
- **Crafting costs**: the cost is shown, but crafting doesn't change the cash or the inventory. Scrap pays for one category of items (Core p. 285).

## Trainer Capabilities: what remains

The sheet lists the Capabilities that the Trainer has for good. These are only shown in the rules.

- **Capabilities active for a time**, marked `temporary`: Aura Reader and Aura Pulse (Core p. 177), Blindsense (Ambient Aura, Core p. 177), Telepath (Core p. 193), Stealth (Wilderness Guide, Core p. 150), Magnetic, Zapper and Threaded (Improvised Gadgets, homebrew, while the item exists), X-Ray Vision (Experimental Designs, homebrew, with the Augmentation), Telekinetic under half Hit Points (Migraine, Core p. 323), Phasing or Mindlock (Phase Shift, GoT p. 35). While a Feature is Bound: Dead Silent and Phasing (GoT p. 77). Ambient Aura, Thought Detection, Telepathic Warning and Suggestion need theirs to be active.
- **Flight** (Wind Runner, GoT p. 75): a Sky Speed for a time, equal to the Levitate Speed plus the Acrobatics or Perception Rank.
- **Naturewalk** (Survivalist, Core p. 149): +2 to five Skills in each Mastered Terrain.
- **Gather Unown** (Rune Master, GoT p. 51): used as a level 20 Pokémon.
- **Re-Breather** (Core p. 293): Gilled, for up to an hour.
- **Figures that depend on a Rank**: lifting and range of Telekinetic, range of Telepath, speed of Wallclimber (Core pp. 308–309).

## Once combat is modelled

- **Homebrew Abilities** that change Stats or Evasion all the time, such as Abominable (+5 Base HP): only `evasionBonus` is applied.
- **Homebrew Edges** that depend on the situation: Arcane Weapon Focus, Basic Runes, Fast Hands, Hawkeye, Opportunist, Saw That Coming, Shock Resistance, Through The Pain, You Can Do Better, and the bonus of Grace.
- **Homebrew Features** that depend on the situation: Combat Medic, Speed Demon (Speed Tokens), Strike There!, and the conditions Cheered and Excited, which change (Cheers, Bring it On!), Crystal Resonance (a Shard held in hand), Profile Archive and the Basic Fashion Items. Sage costs 0 to 2 AP depending on how it is used. Natural Selection uses the Damage Class chosen. Enduring Soul gives Temporary Hit Points at the start of each Scene. The cost of Coordinator goes up by 1 AP at each use of the day. Silent Assassin adds half the Intimidate or Occult Education Rank to Stealth Checks. Call to Adventure (+1d6 for AP spent on a Skill Check) and Handyman (Survival for items) depend on the roll.
- **STAB** (Core p. 236) is shown on the Moves of a Pokémon from its Types only. Abilities and Features that give it for other Moves, or change the Damage Base, aren't applied. The attacking Stat isn't added to the dice either.
- **Homebrew Status Afflictions**: Confusion and Suppressed change. Add both changes to the patch when the Afflictions of the base are transcribed.

- **Evasion from Moves and effects** (Core p. 234): it goes from -6 to +6, applies to every type of Evasion and is cleared with Combat Stages. Add it in `trainerEvasion()`, which already applies the +9 limit on all sources together.
- **Abilities of the Trainer** are listed with their rules, but only Instinct changes a value. The others depend on the situation, such as Sand Veil (+2 Evasion in a Sandstorm) or Infiltrator (+2 to Stealth Checks, Core p. 321).
- **Travel Archive** (Core p. 134): its Ability only applies in a recorded Location. **Oceanic Feeling** (GoT p. 93) gives its Abilities for one round: they are only shown in its rules.
- **Combat Stages**: the Athlete's Trained Stats and their default Stage (Core p. 155).
- **Edges that change combat values** (Core pp. 54–56): Dynamism (Initiative), Bad Mood (Critical Hit Range), Smooth (Evasion and Save Checks), Stamina (Temporary Hit Points), Instinctive Aptitude (+2 for AP spent on a roll). Type Expertise gives STAB for its Types (Core p. 63).
- **Action Points**: Bound and Drained AP, and Temporary AP such as Moment of Action (Core p. 93).
- **Books** (homebrew): each Rank studied lasts while 1 AP stays Drained for it, until an Extended Rest. Record the Books and Ranks studied with the Drained AP. Medic counts as Binding Rank 1 of the First Aid Manual and of the Combat Medic’s Primer for free.
- **Momentum** (Duelist, Core p. 96): counter from 0 to 6 for each Pokémon, reset when it faints, is recalled or combat ends.
- **Hardened** (Taskmaster, Core p. 105): bonuses by number of Injuries. Press On! changes when the Pokémon faints and can double them.
- **Channeled Pokémon** (Channeler, Core p. 179): up to the Intuition Rank, with those Imprinted or under Spirit Boost. Also the Marks of Vision, up to half the Perception Rank (Oracle, Core p. 186).
- **Injuries of a Berserker** (GoT p. 49): with Lessons In Rage & Pain, those beyond the 5th don't lower maximum Hit Points, and each one adds to Damage.
- **Skills used instead of Combat** with Melee Weapons: Herald of Pride (Command or Intimidate, GoT p. 67), Apparition (Occult Education or Intimidate, GoT p. 77), Steelheart (Athletics or Focus, metal weapons only, GoT p. 91), and Wayfarer (Survival, any Weapon, homebrew Backpacker Talent). Weapons must be modelled.
- **Glyphs** (Rune Master, GoT p. 51): up to the Occult Education Rank, with Hit Points equal to the Level.
- **Cheered, Excited, Motivated** (Cheerleader, Core p. 93).
- **Type-Linked Skill Rank** (Type Ace, Core pp. 120–128): many Features scale with it. Unless stated otherwise, use the higher of the two Skills linked to the Type (confirmed by the user), from `effectRanks()`.
- **Weight Class** (Core p. 16) is shown on the profile. It matters for falls (p. 249), grapples (p. 243) and Moves such as Low Kick (p. 366). Autotomize lowers it for an Encounter (p. 429).
- **Usage limits** by Scene or day, and by target.
