# Pending logic

Rules that are already transcribed but wait for a part of the sheet that doesn't exist yet. They are sorted by what unblocks them: once that part is done, go through its section, implement each line and delete it.

- What can be fixed today belongs in "Known gaps" in `CLAUDE.md`, not here.
- Each line gives the element, the page, what the sheet does meanwhile and what to do later.
- Every `manual` prerequisite in `data/` must be quoted here word for word, in backquotes. `tests/pending.test.js` checks it, in both directions.

## Once the Class is transcribed

These only need a Class choice (`choice`) and a condition that reads it, as for the Mentor Skills (`chosenSkill`).

- **Style Expert**, chosen Contest Stat: `Beauty as Chosen Stat`, `Cool as Chosen Stat`, `Cute as Chosen Stat`, `Smart as Chosen Stat`, `Tough as Chosen Stat`.
- **Fashionista** (Core p. 137), the two Fashionista Skills: `It must be one of your chosen Fashionista Skills`, `They must be two of your chosen Fashionista Skills`.
- **Chronicler** (Core p. 134), chosen Archives: `Technique Archive`, `Profile Archive`, `Travel Archive`.
- **Survivalist** (Core pp. 149–150), terrains chosen as Features are gained: `2 Mastered Terrains`, `4 Mastered Terrains`.

## Once Abilities are in the database

- **Awareness** (Enduring Soul, Core p. 99): `3 Pokémon with a Defensive Ability`. The page prints an asterisk without its note, but "Defensive" is an Ability keyword (Core p. 310): record the keywords of each Ability. Counting also needs the Pokémon to be tracked.
- **Abilities gained by the Trainer**: the Martial Artist's chosen Ability (Core p. 161) is only a name. Link it to its Ability.

## Once Moves are in the database

- **Trainer Moves** must be recorded on the sheet, with those learned from Features: Athletic Moves (Core p. 155) and Martial Training (Core p. 161) only display their `moveList`.
- **Fighter's Versatility** (Core p. 63): `Learned two Scene or Daily Moves`.
- **Signature Move** (Core p. 63): `Learned four Moves`. Moves known through temporary means don't count. The chosen Move is permanent and goes up one Frequency step.
- **Type Expertise** (Core p. 63): `3 Moves of the Chosen Type in your Move List`. One Type for each Rank.
- **Tutoring** (Core p. 59): `Special (See Effect)` means a Move known by the Trainer, or by 3 of their Pokémon. The second case also needs the Pokémon to be tracked.

## Once Pokémon are tracked

- **Stat Ace**: `1 Pokémon with the chosen stat of 15 or more`, `3 Pokémon with the chosen stat at 20 or higher`.
- **Style Expert**: `1 Pokémon with 3d6 in a specific Contest Stat from Poffins`, `3 Pokémon with 3d6 in a specific Contest Stat from Poffins`.
- **Type Ace** (Core p. 119): `1 Pokémon of the chosen Type`, `2 different Pokémon of the chosen Type`.
- **Rune Master** (GoT p. 51): `Own 2 Unown`.
- **Species Savant** (Core p. 59): `3 different individual Pokémon of the same evolutionary line`. It then gives +1 to each Base Stat of the chosen family.
- **Tutor Points spent by Features to give an Ability**: Cheer Brigade (Friend Guard, Core p. 93), Effective Methods (Exploit or Tolerance, Core p. 96), Vim and Vigor (Vigor, Core p. 99), Ramming Speed (Run Up, Core p. 103), Savage Strike (Cruelty, Core p. 105). Check the cost, the limits on targeting a Pokémon again, and record the Ability.
- **Tutor Points spent by Features to give or modify a Move**: Signature Technique (Ace Trainer, modifies a Move of the Move List; 1 Tutor Point is refunded when it is replaced or forgotten), Innovation (Core pp. 83–84), Move Tutor and Egg Tutor (Core p. 88).
- **Enduring Soul** (Core p. 99): HP added on level up ignores Base Relations, and other Stats need no correction.

## Once combat is modelled

- **Combat Stages**: the Athlete's Trained Stats and their default Stage (Core p. 155).
- **Action Points**: Bound and Drained AP, and Temporary AP such as Moment of Action (Core p. 93).
- **Momentum** (Duelist, Core p. 96): counter from 0 to 6 for each Pokémon, reset when it faints, is recalled or combat ends.
- **Hardened** (Taskmaster, Core p. 105): bonuses by number of Injuries. Press On! changes when the Pokémon faints and can double them.
- **Cheered, Excited, Motivated** (Cheerleader, Core p. 93).
- **Usage limits** by Scene or day, and by target.
