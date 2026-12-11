// Behaviour tests for template/app.js against the built data, without a browser.
// Run after a build: node scripts/test-page.cjs
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'docs/index.html'), 'utf8');
const built = JSON.parse(page.match(/<script type="application\/json" id="course-data">([\s\S]*?)<\/script>/)[1].replace(/<\\\//g, '</'));
delete built.course.paths;  // the tests below set their own paths
const code = fs.readFileSync(path.join(root, 'template/app.js'), 'utf8');
const n = built.lessons.length;
assert(n >= 2, 'tests need at least two lessons');

function boot(data, stored = {}, blocked = false) {
  const nodes = {}, layouts = {}; let frame = 0;
  const el = s => nodes[s] ??= {
    id: s.replace('#', ''), textContent: s === '#course-data' ? JSON.stringify(data) : '', innerHTML: '', value: '', hidden: false, open: false, disabled: false,
    style: { setProperty() {} }, events: {}, dataset: {}, classList: { toggle() { return false }, add() {}, remove() {}, contains() { return false } },
    setAttribute(k, v) { this[k] = v }, querySelector(x) { return el(s + ' ' + x) }, addEventListener(k, fn) { this.events[k] = fn },
    focus() {}, scrollIntoView() {}, showModal() { this.open = true }, close() { this.open = false },
    getBoundingClientRect() {
      if (s === '.progress-shell') return { top: 56, bottom: 96 };
      if (this.hidden) return { top: 0, bottom: 0 };
      const id = s.replace(/^#(?:card|prose)-/, ''), b = layouts[id];
      return b ? (s.startsWith('#prose-') ? { top: b.proseTop, bottom: b.bottom } : { top: b.cardTop, bottom: b.bottom }) : { top: 100000, bottom: 105000 };
    }
  };
  const options = data.course.paths ? data.course.paths.options.map(p => Object.assign(el('role-' + p.id), { dataset: { role: p.id } })) : [];
  const cards = data.lessons.map(l => Object.assign(el('#card-' + l.id), { dataset: { lesson: l.id } }));
  const ctx = {
    document: { documentElement: { dataset: { theme: 'light' } }, querySelector: el, getElementById: id => el('#' + id),
      querySelectorAll: s => s === '[data-role]' ? options : s === '[data-save]' ? [el('save')] : s === '.reading-article' ? cards : [], addEventListener() {} },
    history: { scrollRestoration: 'auto', pushState() {}, replaceState() {} }, location: { hash: '', origin: 'http://localhost' },
    localStorage: { getItem: k => { if (blocked) throw Error(); return stored[k] ?? null }, setItem: (k, v) => { if (blocked) throw Error(); stored[k] = v } },
    scrollY: 0, innerWidth: 1280, innerHeight: 900, scrollTo() {}, matchMedia: () => ({ matches: false }), URL, getSelection: () => ({ removeAllRanges() {}, addRange() {} }),
    requestAnimationFrame: fn => { fn(); return ++frame }, setTimeout() { return 1 }, clearTimeout() {}, addEventListener() {}
  };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  return { el, stored, layouts, run: s => vm.runInContext(s, ctx) };
}
function show(a, i, top, bottom) {
  for (const id of Object.keys(a.layouts)) delete a.layouts[id];
  const id = built.lessons[i].id;
  a.layouts[id] = { cardTop: top - 100, proseTop: top, bottom };
  a.run(`jumpTo('${id}',null,false);restoring=false;processReading()`);
}

// 1. No paths: no dialog, every article counts.
const a = boot(built);
assert.equal(a.el('#role-dialog').open, false, 'no path dialog without "paths"');
show(a, 0, -200, 800);
assert.equal(a.el('#course-count').textContent, built.strings.countDone.replace('{n}', 1).replace('{t}', n));
for (let i = 1; i < n; i++) assert.equal(a.run(`state.reading['${built.lessons[i].id}']||0`), 0, 'unvisited articles stay unread');
show(a, 1, -4000, 4000);
const L1 = built.lessons[1].id;
const partial = a.run(`state.reading['${L1}']`); assert(partial > 0 && partial < 100);
show(a, 1, 300, 9000); assert.equal(a.run(`state.reading['${L1}']`), partial, 'scrolling back keeps the highest progress');
for (let i = 1; i < n; i++) show(a, i, -200, 800);
assert.equal(a.el('#course-percent').textContent, '100%');
assert.equal(a.el('#finish').hidden, false, 'finish section appears at 100%');
assert.equal(a.el('#confetti').dataset.fired, '1');

// 2. Saved position and last article come back after a reload.
a.run(`state.lastRead='${L1}';state.positions['${L1}']={y:3456,anchor:'section-2',ratio:.42};save()`);
const b = boot(built, a.stored);
assert.equal(b.run('activeId'), L1); assert.equal(b.run(`state.positions['${L1}'].ratio`), .42);

// 3. Storage blocked: the page still runs and says so.
const c = boot(built, {}, true); assert.equal(c.el('save').textContent, built.strings.cannotSave);

// 4. Optional paths: dialog opens, only listed articles are required.
const withPaths = JSON.parse(JSON.stringify(built));
withPaths.course.paths = { question: 'q', options: [{ id: 'all', label: 'All', required: 'all' }, { id: 'quick', label: 'Quick', required: [n] }] };
const d = boot(withPaths);
assert.equal(d.el('#role-dialog').open, true, 'path dialog opens on first visit');
d.run("state.role='quick';state.roleSelected=true;restoring=false;updateProgress()");
assert.equal(d.el('#course-count').textContent, built.strings.countRequired.replace('{n}', 0).replace('{t}', 1));
show(d, n - 1, -200, 800); assert.equal(d.el('#course-percent').textContent, '100%', 'finishing the one required article completes the quick path');

// 5. Lesson ids follow the folder, not the position, so reordering keeps reading progress.
assert(built.lessons.every(l => l.id === 'l-' + l.dir.split('/').pop().replace(/[^\w-]/g, '-')), 'ids come from folder names');

// 6. Levels: the sidebar gets one heading per run of articles in the same level.
const withLevels = JSON.parse(JSON.stringify(built));
withLevels.lessons.forEach((l, i) => { l.level = i < 1 ? 'Level A' : 'Level B' });
const e = boot(withLevels);
assert.equal((e.el('#lessons').innerHTML.match(/class="level-title"/g) || []).length, 2, 'one heading per level');
const noLevels = JSON.parse(JSON.stringify(built)); noLevels.lessons.forEach(l => { l.level = '' });
assert(!boot(noLevels).el('#lessons').innerHTML.includes('level-title'), 'no headings without levels');

// 7. Search: title hits rank above headings, headings above text; highlights are escaped.
const f = boot(built);
f.run(`searchIndex=[
 {l:lessons[1],section:'section-2',heading:'Intro',kind:2,text:'body mentions <b>skill</b> & more'},
 {l:lessons[0],section:'section-1',heading:'Skill basics',kind:1,text:'Skill basics'},
 {l:lessons[1],section:'',heading:'',kind:0,text:'All about Skill'}]`);
const r = f.run("searchFor('skill')");
assert.equal(r.total, 3); assert.equal(r.groups[0][0].kind, 0, 'title hit first'); assert.equal(r.groups[0].length, 2, 'hits grouped by article');
assert.equal(r.groups[1][0].kind, 1);
assert.equal(f.run("snippet('a <b>skill</b> & amp',['skill','amp'])"), 'a &lt;b&gt;<mark>skill</mark>&lt;/b&gt; &amp; <mark>amp</mark>', 'escaped, every term marked');
assert.equal(f.run("searchFor('skill nothing').total"), 0, 'every term must match');
assert.equal(JSON.stringify(f.run("termRanges('Skill skills ski',['skill','ski'])")), '[[0,5],[6,11],[13,16]]', 'overlapping matches merge');
assert.equal(f.run("searchFor('  ').total"), 0);

console.log(`PASS: ${n} articles; automatic progress; unvisited stay unread; monotonic partial progress; 100% finish + confetti; saved position; storage fallback; optional paths; ids stable across reordering; level headings; search ranking, escaping and match ranges.`);
