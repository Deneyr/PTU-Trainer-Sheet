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
01-core/
  pack.yaml                 Source book, and the display order of its Classes
  edges.yaml
  general-features.yaml
  granted-features.yaml     Features only gained through another Feature, such as Orders (optional)
  classes/<class-id>.yaml   One Class with all of its Features
02-game-of-throhs/          Same layout
```

## Conventions

- **`id` is permanent.** Saved characters refer to it. Never rename an id or reuse an old one. The displayed `name` can change.
- **The order of entries matters.** It is the display order in the app.
- **`sourcePage` is the printed page** of the book, in quotes.
- **`activation`** is written `<frequency> – <action>`, for example `Scene x2 – Free Action`. It can be left out for an Edge, which is Static unless the book says otherwise.
- **`tags`** are the printed ones, without brackets: `[Class, +Speed, Ranked 3]`.
- **`effect`** is the full text of the book, with its printed `trigger`, `target` and `note`. Entries not transcribed yet have a short `summary` instead. An element has one or the other.
- **`moveList`** gives the Moves a Feature teaches, by Rank. Write `{move: Counter, choice: Limber}` for a Move that needs a given Class choice.
- **A Class** has the short `description` of the Class list, and the `introduction` and `roles` of its own page.
- **`choice`** (Class) is the option picked with the Class, such as a Martial Artist Ability. The `tags` of the option apply to every Feature of the Class.
  Add `count` when the book asks for several, and `skillRank` when the options are Skills that need a minimum Rank.
- **`grantedFeatures`** (Class) holds the Features that can only be gained through another one, such as the Capture Techniques. `maxTimes` says how often one can be taken. Their printed prerequisites can stay as text only when they just repeat how the Feature is gained.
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
| `edge: id` | Owns the Edge. Add `choice: Psychic` for a given choice, or `choice: chosenType` for Type Ace |
| `skill: Focus`, `rank: Expert` | Has the Skill at that Rank. Use a list for alternatives, `any` for every Skill, and `count: 2` to need several |
| `level: 20` | Trainer Level |
| `classFeatures: class-id`, `count: 4` | Owns that many Features of the Class |
| `taggedFeatures: Orders`, `count: 2` | Owns that many Features with the tag, including what they grant |
| `chosenSkill: mentor` | One of the Skills chosen with the Class. Add `is: Charm` for a given Skill, or `rank: Expert` for a minimum Rank |
| `stat: Speed`, `min: 20` | Has the Stat total |
| `chosenType: Bug`, `typeLinkedSkill: Adept` | Type Ace specialization |
| `any: [...]`, `all: [...]` | Groups conditions |
| `manual: text` | The sheet can't check it. It is shown for manual review, and must be listed in `PENDING.md` |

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
```

- An option can replace the normal prerequisites: `{feature: coaching-athlete, requires: [{edge: swimmer}]}`.
- `skills` limits the Skills a picked Skill Edge can apply to.
- `per: statMilestone` counts the Level milestones spent on Stat points (Dabbler).
- `fallback: true` opens every Feature the Trainer qualifies for, once all the options are owned (Elite Trainer).

The accepted fields are listed in `FIELDS` in [`scripts/build-catalog.js`](../scripts/build-catalog.js).

## Adding a Class

1. Create `classes/<class-id>.yaml`. An existing Class file is a good model. Its first Feature is the Class Feature, with the same name as the Class.
2. Add the id to `classes` in `pack.yaml`.
3. Run `npm run build:data`, then `npm run validate`.
