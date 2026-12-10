const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const js = fs.readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(require('path').join(__dirname, '..', 'styles.css'), 'utf8');
const fields = ['trainerId', 'region', 'sex', 'age', 'height', 'weight', 'background'];
for (const id of fields) {
  if (!html.includes(`id="${id}"`)) throw new Error(`Missing Trainer Identity field: ${id}`);
  if (!js.includes(`'${id}'`)) throw new Error(`Field is not wired to persistence: ${id}`);
}
if (!/<select id="sex">/.test(html)) throw new Error('Sex must be a combo box.');
if (!/<textarea id="background"[^>]*rows="3"/.test(html)) throw new Error('Background must be a multiline textarea.');
if (!css.includes('.identity-fields-grid .background-field{grid-column:1/-1}')) throw new Error('Background must span the identity form width.');
if (!css.includes('textarea{min-height:68px;resize:vertical')) throw new Error('Background textarea must be vertically resizable.');
if (!js.includes("typeAceAcquiredSpecializations().map(spec=>spec.type).join(', ')")) throw new Error('Type Ace specializations in Trainer Identity must use commas, not the class separator slash.');
console.log(`Trainer Identity: ${fields.length} fields, combo box, multiline resizable Background and persistence wiring verified.`);
