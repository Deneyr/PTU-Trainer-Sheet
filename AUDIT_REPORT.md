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

- Presentation-only CSS change. The input remains editable and the native number spinner stays hidden.

## v0.4.96 — Stat breakdown in tooltip

- Stat totals remain visually compact; hovering the total reveals `(allocated + Feature bonus)` when applicable.
- No changes to Stat allocation or Feature bonus calculations.

## v0.4.96 — Compact single-line Stat breakdown

Stat totals and the orange/green allocation breakdown now stay on one fixed-height line. The breakdown uses a compact inline layout and cannot wrap, so the Stat rows do not grow when Feature bonuses are present.

## v0.4.96 — Inline Stat bonus breakdown

- Combat Stats now show the effective total followed inline by its breakdown, e.g. `9 (7 + 2)`. The allocated value keeps the orange color and the Feature bonus uses the same emerald green as its bar segment.

## v0.4.92 — Rewarding Feature bonus color

- Removed the verbose base/user and Feature text labels from Combat Stat bars, including the redundant legend.
- Feature bonuses are now shown only as a small, right-aligned numeric `+N` beneath the relevant bar; no label is shown when the bonus is zero.

## v0.4.89 — Stat allocation separation and palette audit

- Added `allocatedStatValue`, `allocatedStatExtra`, and `allocatedStatPoints` as the single source for manual allocation checks.
- Stat budget usage, per-Stat cap checks, and +/- stepper guards now explicitly use manually allocated values; effective values include Feature bonuses but cannot block a manual allocation or make a point appear already distributed.
- Added regression assertions for an Attack value whose effective total exceeds the manual allocation due to acquired Features, while retaining the manual cap and allocation count.
- Changed the user-allocation segment to burnt orange and the Feature segment to golden yellow, keeping both in the existing warm palette.

## v0.4.89 — Feature-granted Combat Stats audit

- Removed the previous `statTagPresent()` budget inflation. The Stat allocation budget now follows Trainer progression and selected Stat milestones only.
- Added acquisition-derived Stat bonus aggregation for Class roots, acquired Class Features, and General Features. Class roots are counted once through their Class acquisition; a duplicated root record cannot double-count the same bonus.
- Added saved per-acquisition choices for `[+Any Stat]` and alternative tags such as `[+Attack or Special Attack]`.
- Added the Druid Oath selector and the Core/Supplement-defined mapping: Flower → Special Attack; Fungal → Special Defense; Wood → Attack. The chosen Oath applies to the Druid root and every acquired Druid Feature carrying `[+Special]`. Druid without an Oath is visibly invalid.
- Effective Stats now drive the radar, Evasion calculations, and Trainer HP. Manual allocation validation and controls continue to use only `state.stats`.
- Stat bars display the base-plus-user value followed by the Feature-granted segment.
- Added `stat-feature-bonus.test.js` (19 assertions) covering fixed bonuses, choices, independent acquisitions, root de-duplication, Druid Oaths, and separation from the Stat budget.
- All automated tests and JavaScript syntax checks passed. No browser visual test is claimed.

## v0.4.89 change audit

- Trainer Identity uses comma-separated Type Ace specializations; class entries continue to use ` / ` between distinct Classes.
- Added regression assertion in `trainer-identity.test.js`.

## v0.4.88 change audit

- Changed Type Ace feature counting to support excluding the feature currently being validated.
- Move Sync validation excludes its own acquisition from the prerequisite count, so removing another qualifying Feature makes it invalid if the count falls below three.
- HUD summary labels now include the Type for non-shared Type Ace Features using their explicit specialization ownership metadata, with a fallback to the current specialization records.
- Shared Type Ace Features remain global and are not given a misleading specialization suffix.
- Non-Type Ace rendering and validation paths are unchanged.
- Automated tests and JavaScript syntax checks are recorded in the delivery summary; no browser visual test is claimed.

## v0.4.88 — Type Ace requires an acquired specialization
- Type Ace aggregate validation now returns a confirmed invalid state when no specialization has its Type Ace Class Feature root acquired.
- Selecting/creating a Type tab remains navigation only and does not satisfy the requirement.
- The validation message explicitly asks the player to acquire the Type Ace Class Feature for at least one specialization.
- Added a behavioral regression assertion for the empty-root case; existing acquired-specialization validation behavior is unchanged.

## v0.4.88 — Trainer Identity class grouping

- Type Ace specialization names in the per-Class identity entry use comma separators.
- Distinct Class entries continue to use ` / `, yielding e.g. `TYPE ACE · FLYING, GROUND / AURA GUARDIAN`.
- Regression assertion updated to cover the per-Class identity rendering.


## v0.4.90 change audit

- Restored the original orange gradient on the base + user allocation segment of Combat Stat bars (`#d78348` → `#f3b66f`).
- Replaced the Feature bonus segment's neighboring yellow with a contrasting steel-blue gradient (`#647f9f` → `#a8bdd8`), keeping both segments visually distinct and harmonious.
- No calculation, validation, or catalogue behavior changed.


## v0.4.106 — Wallpaper default and asset organization

- Default wallpaper intensity is now 80%; existing saved user values are preserved.
- Bundled fonts now live in `assets/fonts/`; stylesheet URLs were updated.
