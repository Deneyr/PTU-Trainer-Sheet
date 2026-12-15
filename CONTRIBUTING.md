# Contributing

Thanks for helping improve the PTU Trainer Sheet. Keep changes focused and preserve the project's rule-accuracy and modularity requirements.

## Before opening a change

1. Keep user-interface labels and PTU rule terminology in English.
2. Do not invent, paraphrase, or alter game mechanics to fill gaps. Cite the relevant PTU source in the change notes when modifying rule data.
3. Prefer declarative catalogue data and reusable logic over class-specific conditionals.
4. Add or update regression tests for behavior changes.
5. Keep assets local and document their source and license.

## Local development

- Use Node.js 20 or newer for validation.
- Serve the project root with a local static server, for example `python -m http.server 8000`, then open `http://localhost:8000`.
- Run `npm install` once to get the YAML parser used by the data build.
- Edit rules data in `data/`, never in `catalog.js` or `catalog.json`, then run `npm run build:data`. See [data/README.md](data/README.md).
- Run `npm run validate` before submitting. This checks the catalogue and JavaScript syntax, runs the test suite, and builds the same static site artifact used by GitHub Pages.

## Adding a wallpaper

1. Put the optimized image directly in `assets/backgrounds/`.
2. Add an entry to `assets/backgrounds/manifest.js` with `name`, `category`, `tags`, and a `src` path relative to the repository root (for example `assets/backgrounds/forest.webp`).
3. Use a descriptive, lowercase filename and prefer WebP or optimized JPEG/PNG.
4. Include attribution/license information where required.

## Pull requests

Describe the user-visible change, list the tests run, and identify any PTU source material involved. Do not include personal character exports, browser storage, credentials, or unrelated generated files.
