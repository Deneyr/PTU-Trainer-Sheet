## v0.4.108 — GitHub repository and Pages deployment

- Added a GitHub Actions workflow that validates the project on pushes and pull requests and deploys to GitHub Pages after successful validation on `main`.
- Added a dedicated static-site build that publishes only the runtime application files and `assets/`, with checks for missing local entry-point assets.
- Added Node.js validation scripts, repository hygiene files, contribution guidance, publication notices, and a complete GitHub Pages setup guide.
- Kept the application dependency-free at runtime; no gameplay rules or character-sheet behavior changed.

## v0.4.106 — Simplified assets and Class Feature HUD tags

- Simplified the wallpaper library to a single `assets/backgrounds/` folder. Add image files there and register them in `manifest.js`; the selector continues to search names, categories and tags.
- Fixed the ACTIVE FEATURES HUD: selecting an ordinary Class now displays a tag for its automatically granted root Class Feature. Type Ace remains explicit and only appears when its root Feature is actually acquired for a specialization.
- Existing Feature acquisition data and PTU rules are unchanged; duplicate root tags are prevented.

## v0.4.103 — Expanded wallpaper intensity range

- Expanded the background image intensity control from 8–48% to 0–100%, allowing the wallpaper to be fully hidden or displayed at full source opacity.
- Preserved the default 26% setting and correctly supports saving/restoring a 0% value.
- No gameplay rules or character-sheet calculations changed.

## v0.4.103 — Sculpted atmospheric wallpaper gradient

- Replaced the uniform dark overlay with a layered, asymmetric treatment: a soft central aperture, deep vignette, diagonal shadow sweep, warm amber bloom, cool steel bounce, and a quiet lower fade.
- Preserved the existing wallpaper intensity control, image positioning, panel layout, and text contrast strategy. No rule or character-sheet logic changed.

## v0.4.103 — Custom background image

- Added a WALLPAPER control with image selection, preview, adjustable image intensity, and restore-default action.
- The background is resized and compressed locally, then stored in this browser; no image upload or external service is involved.
- A multi-layer dark gradient, subtle warm highlights, and restrained blur integrate the image behind the existing HUD without changing its layout.

## v0.4.103 — Current Hit Points field width

- The editable current HP field now sizes itself to the number of digits it contains, including while typing; the separator and maximum stay evenly spaced.

## v0.4.98 — Even spacing in Hit Points display

The current HP value, slash separator and injury-adjusted maximum now use a shared inline-flex group with a uniform 5px gap, ensuring equal spacing on both sides of the separator.

## v0.4.98 — Discreet Hit Points input

- No catalogue or rule data changed.

## v0.4.96 — Stat breakdown in tooltip

- Presentation-only change: the allocated Stat points and Feature bonus breakdown is now in the Stat total tooltip.

## v0.4.96 — Compact single-line Stat breakdown

Stat totals and the orange/green allocation breakdown now stay on one fixed-height line. The breakdown uses a compact inline layout and cannot wrap, so the Stat rows do not grow when Feature bonuses are present.

## v0.4.96 — Inline Stat bonus breakdown

- Combat Stats now show the effective total followed inline by its breakdown, e.g. `9 (7 + 2)`. The allocated value keeps the orange color and the Feature bonus uses the same emerald green as its bar segment.

## v0.4.92 — Rewarding Feature bonus color

- Removed the verbose base/user and Feature text labels from Combat Stat bars, including the redundant legend.
- Feature bonuses are now shown only as a small, right-aligned numeric `+N` beneath the relevant bar; no label is shown when the bonus is zero.

## v0.4.89 — Stat allocation display

- No catalogue/rule data changed. Manual allocation is explicitly distinct from effective Stats after Feature bonuses. The bar uses orange for base + user allocation and golden yellow for Feature-granted points.

## v0.4.89 — Stat-tag interpretation

No catalogue data was changed. Runtime handling now interprets the existing `[+Stat]`, `[+Any Stat]`, and `[+Attack or Special Attack]` tags. The four `[+Special]` entries belong to Druid in *Game of Throhs*; their effect is conditional on the selected Flower/Fungal/Wood Oath and is mapped using the source's Stat Tag table (p. 79), not guessed as a generic Stat.

## v0.4.89 — Trainer Identity display

- Type Ace specialization names in the Trainer Identity class subtitle use `, ` as their separator. `/` remains the separator between Classes.

## v0.4.88 — Type Ace validation and HUD labels

No catalogue data changes. Runtime behavior only:
- Move Sync checks three other acquired Type Ace Feature acquisitions, excluding itself.
- Specialization-owned Type Ace Feature tags in the Trainer HUD include their Type; shared Features remain unsuffixed.

## v0.4.88 — Trainer Identity formatting
No catalogue data changes. In Trainer Identity, Type Ace specializations are comma-separated inside the Type Ace Class entry; `/` remains reserved for separating distinct Classes.


## v0.4.90 — Stat bar palette

No catalogue data changed. The user-allocation segment uses the original orange gradient; Feature-granted Stat points use a contrasting steel-blue gradient.


## v0.4.106 — Wallpaper default and asset organization

- Default wallpaper intensity is now 80%; existing saved user values are preserved.
- Bundled fonts now live in `assets/fonts/`; stylesheet URLs were updated.
