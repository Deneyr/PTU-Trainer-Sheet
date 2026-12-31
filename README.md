# Pokémon Tabletop United — Trainer Sheet

A browser-based Trainer character sheet for **Pokémon Tabletop United 1.05**. The interface is a static HTML/CSS/JavaScript application: it can run locally and can be published with GitHub Pages without a backend.

> Unofficial fan-made project. See [NOTICE.md](NOTICE.md) for trademark and source-material notices.

## Features

- Trainer identity, level and progression, combat Stats, Hit Points, derived values and skill ranks.
- Class and Class Feature trees, General Features, Edges, prerequisites and validation.
- [Branch] Classes (Stat Ace, Style Expert, Type Ace, Researcher) taken once per specialization, each with its own Features.
- Feature-granted Stat bonuses and saved choices where applicable.
- Create and edit equipment in a separate editor, with a description, socket category and selectable Combat Stat increases.
- Browse equipment cards by category of socket, or search them by name and by effect, then drag a card onto its matching socket. Empty sockets say how many items could go in them; equipped cards can be removed with the × button. The board lists everything the equipped gear gives. Cards also have an EQUIP button, for touch screens. Assigned bonuses apply to the Trainer's Stats.
- Inventory & Notes: cash, an inventory bag that knows the items of the books and their prices, and notes sorted by category.
- Existing free-text equipment entries migrate into categorized cards when a profile is loaded. The last socket of a category cannot be hidden or removed while it still contains cards.
- Trainers saved as files in a folder of the disk, with their last 11 saves, what each one changed, and a way back to any of them.
- An illustrated PDF of the Trainer, the party, the gear and the notes, made by the browser.
- Custom wallpaper picker, a bundled default wallpaper, a searchable built-in wallpaper manifest and local personal-image import.
- Every change is also kept in the browser. The application does not currently provide accounts or cloud synchronization.

## Run locally

The project has no runtime package dependencies. Use Node.js 22+ for tests and validation.

1. Download or clone this repository.
2. Start a static web server from the repository root:

   ```bash
   python -m http.server 8000
   ```

3. Open [http://localhost:8000](http://localhost:8000).

Serving over HTTP is recommended instead of opening `index.html` directly, so browser storage and asset loading behave consistently.

## Validate and build

```bash
npm install          # once: installs the YAML parser used by the data build
npm run validate
```

Individual commands:

```bash
npm run build:data  # Regenerate the catalogue from data/
npm run check       # Catalogue freshness and JavaScript syntax checks
npm test            # Regression test suite
npm run visual:save # Screenshots and speed of the site before a change (needs Google Chrome)
npm run visual      # Compares them with the site after the change
npm run build:pages # Prepare the static site in dist/
npm run compare:reference # Compare the local reference data (documentation/data, not in the repository)
```

The Pages build copies only the files needed to run the application and its `assets/` directory. It also checks that local files referenced by `index.html` exist. Generated `dist/` output is ignored by Git.

## Publish with GitHub Pages

### 1. Create the repository

Create a repository on GitHub (for example, `ptu-trainer-sheet`). For a public website on GitHub Free, the repository must be public. Review [NOTICE.md](NOTICE.md) and make sure you have the right to publish the catalogue and any assets before choosing a public repository.

### 2. Push this project

From the project root, run the following commands, replacing the placeholder with your own repository URL:

```bash
git init -b main
git add .
git commit -m "Initial PTU Trainer Sheet project"
git remote add origin https://github.com/<YOUR-ACCOUNT>/<YOUR-REPOSITORY>.git
git push -u origin main
```

If Git reports that the repository already has a Git history, do not run `git init` again; add the remote and push the existing `main` branch instead.

### 3. Enable GitHub Pages

In the GitHub repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. The included workflow is `.github/workflows/pages.yml`.

Every push to `main` will:

1. Check the catalogue data and JavaScript syntax.
2. Run the regression tests.
3. Build the static site into `dist/`.
4. Deploy the site to GitHub Pages, but only if validation succeeds.

Pull requests run validation but do not publish the site. You can also start a deployment manually from **Actions → Validate and deploy GitHub Pages → Run workflow**.

After the first successful deployment, GitHub displays the website URL in **Settings → Pages** and in the workflow deployment environment. It will normally look like:

`https://<YOUR-ACCOUNT>.github.io/<YOUR-REPOSITORY>/`

### 4. Update the published site

Make changes locally, validate them, then commit and push:

```bash
npm run validate
git add .
git commit -m "Describe the change"
git push
```

GitHub Actions will publish the new version automatically after the checks pass.

## Project layout

```text
.
├── .github/workflows/pages.yml  # Validation and Pages deployment
├── assets/
│   ├── backgrounds/             # Wallpaper files and manifest
│   ├── fonts/                   # Bundled fonts and license
│   └── icons/                   # Icons of game-icons.net (CC BY 3.0), generated from data/icons.yaml
├── data/                        # PTU rules data in YAML (edit here)
├── scripts/build-catalog.js     # Checks data/ and generates the catalogue
├── scripts/build-icons.js       # Downloads the icons that data/icons.yaml names
├── scripts/build-pages.js       # Creates the deployable dist/ site
├── scripts/compare-reference.js # Compares the reference data with the rules database (local tool)
├── scripts/reference/           # Readers, comparison and report pages of that tool
├── scripts/visual-check.js      # Compares the look and the speed of the site before and after a change
├── scripts/visual/              # Browser, scenes and picture comparison of that tool
├── tests/                       # Node.js regression tests
├── app/                         # Application behavior and UI rendering: one file for each tab, window or subject
│   ├── state.js                 # The Trainer, and how it is saved and loaded (first script of the folder)
│   ├── equipment/               # Equipment & Moves
│   ├── pokemon/                 # Pokémons & Party, with its windows
│   ├── pdf/                     # The PDF of the Trainer
│   └── start.js                 # Tabs and start of the page (last script)
├── catalog.js / catalog.json    # Generated from data/; do not edit
├── prerequisite-engine.js       # Prerequisite evaluation
├── skill-edge-engine.js         # Skill and Edge calculations
├── skill-creation-engine.js     # Level 1 Background Skills
├── equipment-engine.js          # Custom equipment normalization and Stat bonuses
├── capability-engine.js         # Trainer Capabilities from Skill Ranks and Edges
├── progression-engine.js        # Milestones, Stat points, Edge and Feature slots
├── specialization-engine.js     # Class choices and [Branch] Classes
├── feature-engine.js            # Feature Ranks, granted Features and picks
├── class-tree-engine.js         # Links and places of the Features in a Class tree
├── capture-engine.js            # Capture Rate, Poké Balls and Capture Rolls
├── save-engine.js               # Saves of a Trainer and what changed between two of them
├── index.html
├── pdf.css                      # Styles of the PDF
└── styles.css
```

## Wallpapers

Place images directly in `assets/backgrounds/` and register them in `assets/backgrounds/manifest.js`. The selector reads the manifest; it cannot enumerate arbitrary files in a browser-hosted directory. See [assets/backgrounds/README.md](assets/backgrounds/README.md).

## Data, privacy and limitations

- In Chrome and Edge on a computer, SAVE asks once for a folder of the disk. Each Trainer is a JSON file there, and every change is written in it. The browser can ask to allow the folder again at a later visit.
- Firefox, Safari and phones don't give a page a folder: SAVE downloads the file, and LOAD opens one. Between two saves, the changes are only in the browser, and clearing its data loses them.
- Personal wallpaper settings are only in the browser.
- The files are handled in the browser; this project does not send them to a server.
- The pictures of the Pokémon come from the [PokeAPI sprites](https://github.com/PokeAPI/sprites) collection, loaded from jsDelivr when they are shown, as those of the items, and the icons of the Types from the same collection on GitHub. These services see the visitor's IP address and the pictures asked for, never the sheet. A picture chosen by the player is loaded from its own address. The large illustrations of the PDF come from the [HybridShivam/Pokemon](https://github.com/HybridShivam/Pokemon) collection on GitHub, only when a PDF is made. Without a connection, the icon of the Type shows instead.
- GitHub Pages is static hosting. Accounts, online synchronization and shared campaign storage would require a separate backend.
- A public GitHub repository makes its committed source and assets visible to everyone. Never commit personal character sheets, secrets or private files.

## Project documentation

- [Rules data format](data/README.md)
- [Changelog](CHANGELOG.md)
- [Contribution guide](CONTRIBUTING.md)
- [Notices](NOTICE.md)

## Rulebook credits and copyright

This is an unofficial, non-commercial fan project. The rules text and game data come from *Pokémon Tabletop United 1.05 Core* and its supplement *Game of Throhs*. They remain the property of their authors: Paradox (aka Doxy), system lead; castfromhp and zoofman, design team; KujiUn, data manager; and the contributors credited on page 2 of each book. Official site: <http://pokemontabletop.com/>. The pictures of the Pokémon belong to Nintendo, Creatures Inc., GAME FREAK inc. and The Pokémon Company. This repository doesn't hold them. The sceneries of the Types (`assets/types/`) were made for this project.

Both books carry this notice (p. 2):

> Pokémon® is a trademark of Nintendo and does not sponsor, authorize or endorse Pokémon: Tabletop United. Pokémon: Tabletop United is a free use fan distribution by fans, for fans of both tabletop RPGs and Pokémon®.

This project is not affiliated with or endorsed by the PTU authors, Nintendo, Game Freak or The Pokémon Company. Rights holders can request the removal of any content by opening an issue on this repository.

There is intentionally no blanket open-source license in this repository yet. Do not assume that the catalogue or third-party game material can be reused or redistributed independently of its source terms.
