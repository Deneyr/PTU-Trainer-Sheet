'use strict';

// Pages to read the comparison in a browser: one for each kind of element, and a summary.
const { plain } = require('./compare.js');

const esc = value => String(value ?? '').replace(/[&<>"]/g, sign => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[sign]));
const CHANGES = { added: 'Added by the homebrew', changed: 'Changed by the homebrew', removed: 'Removed by the homebrew', presentation: 'Written differently', same: 'Same in both versions' };
const BASES = { new: 'Not in our base', placeholder: 'Placeholder in our base', changed: 'Differs from our base', same: 'Same as our base', untracked: 'Not tracked by our base', missing: 'Only in our base' };
// A text of ours only written differently is the same rule.
const baseStatus = row => row.base.status === 'presentation' ? 'same' : row.base.status;

const STYLE = `body{margin:0 auto;max-width:1100px;padding:20px;font:15px/1.5 system-ui,sans-serif;color:#1c2730;background:#f5f6f7}h1{font-size:24px}a{color:#17598f}
table{border-collapse:collapse;width:100%;background:#fff}th,td{padding:6px 9px;border:1px solid #cfd6db;text-align:right}th:first-child,td:first-child,.names :is(th,td){text-align:left}.scroll{overflow-x:auto}
.filters{position:sticky;top:0;display:flex;flex-wrap:wrap;gap:6px 14px;padding:10px;background:#f5f6f7;border-bottom:1px solid #cfd6db}.filters input[type=search]{flex:1 1 220px;padding:6px 9px;font:inherit}
details{margin:6px 0;padding:7px 11px;border:1px solid #cfd6db;border-radius:6px;background:#fff}summary{cursor:pointer}details[hidden]{display:none}small{color:#5a6770}
.badge{display:inline-block;margin-left:6px;padding:0 7px;border-radius:9px;background:#e3e8ec;font-size:12px}.added,.new{background:#cdebd3}.removed,.missing{background:#f6d2d0}.changed{background:#fbe6b8}.placeholder{background:#d7e3fb}
h4{margin:12px 0 4px}dl{margin:0}dt{margin-top:7px;color:#5a6770;font-size:12px;font-weight:700}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}ins{background:#cdebd3;text-decoration:none}del{background:#f6d2d0}
@media(max-width:700px){.filters{position:static}}`;

// Words removed and added between two texts (longest common subsequence).
function wordDiff(from, to) {
  const a = from.split(/(\s+)/), b = to.split(/(\s+)/), width = b.length + 1, size = new Uint16Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) size[i * width + j] = a[i] === b[j] ? size[(i + 1) * width + j + 1] + 1 : Math.max(size[(i + 1) * width + j], size[i * width + j + 1]);
  const parts = [], push = (tag, text) => { const last = parts.at(-1); if (last?.tag === tag) last.text += text; else parts.push({ tag, text }); };
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { push('', a[i]); i++; j++; }
    else if (j >= b.length || (i < a.length && size[(i + 1) * width + j] >= size[i * width + j + 1])) push('del', a[i++]);
    else push('ins', b[j++]);
  }
  return parts.map(({ tag, text }) => tag ? `<${tag}>${esc(text)}</${tag}>` : esc(text)).join('');
}

const changeMarkup = ({ field, from, to, removed, added, origin }) => `<dt>${esc(field)}${origin === 'core' ? ' · already in the core of the site' : ''}</dt><dd>${from === undefined
  ? [...removed.map(item => `<del>${esc(item)}</del>`), ...added.map(item => `<ins>${esc(item)}</ins>`)].join(', ') : wordDiff(from, to)}</dd>`;
const fieldsMarkup = fields => Object.entries(fields).filter(([, value]) => value.length).map(([name, value]) => `<dt>${esc(name)}</dt><dd>${esc(Array.isArray(value) ? value.map(plain).join(', ') : plain(value))}</dd>`).join('');

function rowMarkup(row) {
  const { change, base } = row, sameDiff = change === 'changed' && base.status === 'changed' && JSON.stringify(row.changes) === JSON.stringify(base.changes.map(({ origin, ...rest }) => rest));
  const where = [row.group, row.option, row.parent].filter(Boolean).join(' › '), detail = [where, row.model && `after ${row.model}`, row.source, base.name && base.name !== row.name && `ours: ${base.name}`, base.page && `p. ${base.page}`].filter(Boolean).join(' · ');
  const body = [
    change === 'changed' ? `<h4>Core of the site → homebrew</h4><dl>${row.changes.map(changeMarkup).join('')}</dl>` : '',
    base.status === 'changed' ? sameDiff ? '<p><small>Our entry is the same as the core of the site.</small></p>' : `<h4>Our base → homebrew</h4>${base.options ? `<p><small>One Feature in our base, printed by the site for ${base.options.length} options: ${esc(base.options.join(', '))}. This is the text of the first one; the others only change the name of the option.</small></p>` : base.shared ? '<p><small>Our base has one Feature for every option.</small></p>' : ''}<dl>${base.changes.map(changeMarkup).join('')}</dl>` : '',
    ['new', 'placeholder', 'untracked', 'missing'].includes(base.status) || change === 'removed' ? `<h4>Full entry</h4><dl>${fieldsMarkup(row.fields)}</dl>` : ''
  ].join('');
  const renamed = row.renamed ? `<p><small>May be the same as “${esc(row.renamed.name)}”, under another name (${Math.round(row.renamed.similarity * 100)}% of the words in common).</small></p>` : '';
  const badge = (kind, label) => `<span class="badge ${kind}">${esc(label)}</span>`;
  return `<details data-change="${change}" data-base="${baseStatus(row)}"><summary><strong>${esc(row.name)}</strong> <small>${esc(detail)}</small>${base.status === 'missing' ? '' : badge(change, CHANGES[change])}${badge(baseStatus(row), BASES[baseStatus(row)])}${row.superseded ? badge('', 'Older version of the Class') : ''}${[...row.changes, ...base.changes || []].some(item => item.figures) ? badge('', 'figures') : ''}</summary>${renamed}${body}</details>`;
}

const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${STYLE}</style></head><body><h1>${esc(title)}</h1>${body}</body></html>\n`;

function kindPage({ title, rows, note }) {
  const shown = rows.filter(row => !(row.change === 'same' || row.change === 'presentation') || !['same', 'presentation', 'untracked'].includes(row.base.status));
  const boxes = (name, labels) => Object.entries(labels).filter(([value]) => shown.some(row => (name === 'change' ? row.change : baseStatus(row)) === value)).map(([value, label]) => `<label><input type="checkbox" data-filter="${name}" value="${value}" checked> ${esc(label)}</label>`).join('');
  const script = `const all=[...document.querySelectorAll('details')],search=document.querySelector('[type=search]'),text=new Map(all.map(x=>[x,x.textContent.toLowerCase()]));
function show(){const on=n=>new Set([...document.querySelectorAll('[data-filter='+n+']:checked')].map(x=>x.value)),c=on('change'),b=on('base'),q=search.value.toLowerCase();let n=0;for(const x of all){x.hidden=!(c.has(x.dataset.change)&&b.has(x.dataset.base)&&text.get(x).includes(q));n+=!x.hidden;}document.getElementById('count').textContent=n;}
document.querySelector('.filters').addEventListener('input',show);show();`;
  return page(title, `<p><a href="index.html">Summary</a></p>${note ? `<p>${esc(note)}</p>` : ''}<div class="filters"><input type="search" placeholder="Search…" aria-label="Search">${boxes('change', CHANGES)}${boxes('base', BASES)}<span><b id="count"></b> entries</span></div>${shown.map(rowMarkup).join('\n')}<script>${script}</script>`);
}

// What the summary counts, for each kind.
const summaryColumns = (() => {
  const alive = row => row.change !== 'removed' && row.base.status !== 'missing', differs = row => alive(row) && row.base.status === 'changed', byHomebrew = row => row.change === 'added' || row.base.changes.some(change => change.origin === 'homebrew');
  const columns = [['Added', row => row.change === 'added'], ['Changed', row => row.change === 'changed'], ['Removed', row => row.change === 'removed'],
    ['Not in our base', row => alive(row) && row.base.status === 'new'], ['Placeholder in our base', row => alive(row) && row.base.status === 'placeholder'], ['Differs by the homebrew', row => differs(row) && byHomebrew(row)],
    ['Differs, already in the core of the site', row => differs(row) && !byHomebrew(row)], ['Same as our base', row => alive(row) && ['same', 'presentation'].includes(row.base.status)], ['Only in our base', row => row.base.status === 'missing']];
  return columns;
})();

function summaryPage(kinds, links) {
  const table = `<div class="scroll"><table><tr><th></th><th colspan="3">Core of the site → homebrew</th><th colspan="6">Homebrew, next to our base</th></tr><tr><th>Kind</th>${summaryColumns.map(([label]) => `<th>${label}</th>`).join('')}</tr>${kinds.map(kind => `<tr><td><a href="${kind.kind}.html">${esc(kind.title)}</a></td>${summaryColumns.map(([, test]) => `<td>${kind.rows.filter(test).length || ''}</td>`).join('')}</tr>`).join('')}</table></div>`;
  const linkTable = links.length ? `<h2>Names the homebrew uses without defining them</h2><div class="scroll"><table class="names"><tr><th>Name</th><th>Kind</th><th>Used by</th><th>Examples</th></tr>${links.map(link => `<tr><td>${esc(link.name)}${link.other ? ' <small>(defined by the third version)</small>' : ''}</td><td>${esc(link.kind)}</td><td>${link.count}</td><td>${esc(link.examples.join(', '))}</td></tr>`).join('')}</table></div>` : '';
  return page('Core and homebrew of the reference site', `<p>What is only in our base isn’t removed by the homebrew: the site leaves out some parts of the books, such as weapon Moves.</p>${table}${linkTable}`);
}

module.exports = { kindPage, summaryPage, summaryColumns, wordDiff };
