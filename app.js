'use strict';
/* RepSet web app: the same workouts, pictures, options and adjustments as the iPhone app,
   read from a published Google Sheet, saved on the phone, usable offline. */

const DEFAULT_LINK = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSR9WsawUszpup2YR1TVVHph-JjRCz7H8PijSHo3G_G5k662-zjdGwSiEJeKP1pznK-ylUCSEYwoCSw/pubhtml';
const BUILT_IN = ['Monday', 'Thursday'];
/* Weight-plate colors: each has a darker rim, and a timer ring that stands out against it. */
const ACCENTS = { red: ['#C41F30', '#8F1220', '#2F6BFF'], blue: ['#1D4FD7', '#12348F', '#FFD21F'], green: ['#1B7A43', '#0F512B', '#2F6BFF'], purple: ['#6B3FC4', '#472788', '#FFD21F'] };
const accentKey = () => { const k = LS.get('accent', 'red'); return ACCENTS[k] ? k : 'red'; };

/* ---------- Small helpers ---------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const trim = s => String(s ?? '').trim();
const capFirst = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const clean = n => Number.isInteger(n) ? String(n) : n.toFixed(1);
function firstNumber(s) { const m = String(s ?? '').match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null; }
const pad = n => String(n).padStart(2, '0');
function clock(sec) { const s = Math.max(0, Math.round(sec)); return s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`; }
function duration(sec) { if (sec < 60) return `${sec} sec`; if (sec % 60 === 0) return `${sec / 60} min`; return `${clock(sec)} min`; }
function dateTime(d) { d = new Date(d); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }

function durationSeconds(raw) {
  const t = trim(raw).toLowerCase();
  if (!t) return null;
  if (t.includes(':')) {
    const p = t.split(':').map(firstNumber).filter(x => x !== null);
    if (p.length === 2) return Math.trunc(p[0] * 60 + p[1]);
  }
  const n = firstNumber(t);
  if (n === null) return null;
  if (t.includes('sec') || (t.endsWith('s') && !t.includes('min'))) return Math.trunc(n);
  if (t.includes('min') || t.endsWith('m')) return Math.trunc(n * 60);
  return n <= 10 ? Math.trunc(n * 60) : Math.trunc(n);   // bare number: small = minutes
}
const looksLikeDuration = raw => { const t = String(raw).toLowerCase(); return (t.includes('min') || t.includes('sec') || t.includes(':')) && durationSeconds(raw) !== null; };

/* ---------- Icons ---------- */
const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  gear: I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  refresh: I('<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>'),
  chevron: I('<path d="m9 6 6 6-6 6"/>'),
  back: I('<path d="m15 6-6 6 6 6"/>'),
  up: I('<path d="m6 15 6-6 6 6"/>'),
  down: I('<path d="m6 9 6 6 6-6"/>'),
  updown: I('<path d="m7 9 5-5 5 5M7 15l5 5 5-5"/>'),
  dumbbell: I('<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'),
  clock: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  timer: I('<circle cx="12" cy="13" r="8"/><path d="M12 9v4M10 2h4"/>'),
  scale: I('<path d="M6 20h12l-2-11H8z"/><circle cx="12" cy="6" r="2.5"/>'),
  repeat: I('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>'),
  sets: I('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'),
  stopwatch: I('<circle cx="12" cy="14" r="7"/><path d="M12 10v4M9 3h6"/>'),
  flame: I('<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 0-6 0-9z"/>'),
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  x: I('<path d="M6 6l12 12M18 6 6 18"/>'),
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  minus: I('<path d="M5 12h14"/>', 'stroke-width="3"'),
  plus: I('<path d="M12 5v14M5 12h14"/>', 'stroke-width="3"'),
  check: I('<path d="m5 12 5 5 9-10"/>', 'stroke-width="3"'),
  trophy: I('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
  list: I('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>'),
  figure: I('<circle cx="12" cy="4.5" r="2"/><path d="M5 9h14M12 9v6l-3 6M12 15l3 6"/>', 'stroke-width="1.6"'),
};

/* ---------- Sheet parsing ---------- */
function parseCSV(text) {
  const rows = []; let row = [], field = '', q = false;
  text = text.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function parseWorkout(name, csv) {
  const rows = parseCSV(csv);
  const hi = rows.findIndex(r => r.some(h => ['exercise', 'exercises', 'name'].includes(trim(h).toLowerCase())));
  if (hi < 0) return null;
  const headers = rows[hi].map(h => trim(h).toLowerCase());
  const used = new Set();
  const find = (keys, exact = false) => {
    for (let i = 0; i < headers.length; i++) {
      const h = headers[i];
      if (used.has(i) || !h) continue;
      if (keys.some(k => exact ? h === k : h.includes(k))) { used.add(i); return i; }
    }
    return null;
  };
  const c = {};
  c.name = find(['exercise', 'exercises', 'name'], true);
  c.weight = find(['weight', 'kg', 'load']);
  c.restAfter = find(['rest after', 'between exercises', 'rest between exercise', 'rest exercise']);
  c.rest = find(['rest', 'pause', 'break']);
  c.reps = find(['rep']);
  c.sets = find(['set']);
  c.start = find(['start']);
  c.finish = find(['finish', 'end']);
  c.image = find(['image', 'gif', 'photo', 'picture']);
  c.duration = find(['duration', 'hold', 'time']);
  c.notes = find(['note', 'tip', 'comment']);
  const cell = (row, col) => col === null || col >= row.length ? '' : trim(row[col]);

  const exercises = [], notes = [];
  for (const row of rows.slice(hi + 1)) {
    const title = cell(row, c.name);
    if (!title) continue;
    const setsN = firstNumber(cell(row, c.sets));
    const sets = setsN === null ? 0 : Math.trunc(setsN);
    if (!(sets > 0)) { notes.push(title); continue; }   // e.g. the warm-up line
    let weight = cell(row, c.weight);
    const repsN = firstNumber(cell(row, c.reps));
    const reps = repsN === null ? null : Math.trunc(repsN);
    let hold = durationSeconds(cell(row, c.duration));
    if (reps === null && hold === null && looksLikeDuration(weight)) { hold = durationSeconds(weight); weight = ''; }
    const rest = durationSeconds(cell(row, c.rest)) ?? 60;
    const restAfter = durationSeconds(cell(row, c.restAfter)) ?? rest;
    const images = cell(row, c.image).split(/[\s,]+/).filter(u => /^https?:\/\//.test(u));
    const ex = {
      name: title, weight, sets, reps: hold === null ? (reps ?? 10) : null, hold, rest, restAfter,
      notes: cell(row, c.notes) || null, start: cell(row, c.start) || null, finish: cell(row, c.finish) || null,
      images, variants: [], optionLabel: null, matchName: null,
    };
    ex.variants = splitVariants(ex);
    exercises.push(ex);
  }
  return exercises.length ? { name, exercises, notes } : null;
}

/* "Chest fly (dumbbells/machine)" or "Leg press / Squat" -> one option each. */
function splitVariants(ex) {
  const name = trim(ex.name);
  let title, options, context;
  const m = name.match(/^(.*?)\s*\(([^()]*\/[^()]*)\)(.*)$/);
  if (m) {
    const base = trim(m[1]), suffix = trim(m[3]);
    options = m[2].split('/').map(trim).filter(Boolean);
    title = !suffix ? base : (suffix.startsWith(',') ? base + suffix : base + ' ' + suffix);
    context = o => `${base} ${o} ${suffix}`;
  } else if (name.includes('/') && !name.includes('(')) {
    options = name.split('/').map(trim).filter(Boolean);
    title = '';
    context = o => o;
  } else return [];
  if (options.length < 2) return [];
  const weights = splitWeight(ex.weight, options);
  return options.map((o, i) => ({
    ...ex, variants: [], name: title || capFirst(o), optionLabel: capFirst(o),
    matchName: context(o).toLowerCase(), weight: weights[i],
  }));
}
function words(s) {
  return new Set(String(s).toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)
    .map(w => w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w).filter(w => w.length > 2));
}
/* "Dumbbell 26 / Machine 40" with options [machine, dumbbells] -> ["40", "26"] */
function splitWeight(weight, options) {
  const parts = weight.split('/').map(trim);
  if (parts.length !== options.length || parts.length < 2) return options.map(() => weight);
  const result = options.map(() => null);
  let unused = parts.map((_, i) => i);
  parts.forEach((part, pi) => {
    const w = words(part);
    const oi = options.findIndex((o, i) => result[i] === null && [...words(o)].some(x => w.has(x)));
    if (oi >= 0) { result[oi] = part; unused = unused.filter(x => x !== pi); }
  });
  options.forEach((_, oi) => { if (result[oi] === null && unused.length) result[oi] = parts[unused.shift()]; });
  return result.map(p => { p = p ?? weight; const n = firstNumber(p); return n !== null && words(p).size <= 1 ? clean(n) : p; });
}

/* ---------- Exercise library (pictures and cues) ---------- */
const LIB = { guides: [], catalog: [], byId: {}, cache: new Map() };
const STOP = new Set(['the', 'a', 'with', 'on', 'and', 'or', 'of', 'to', 'in', 'single', 'machine', 'dumbbell', 'dumbbells', 'barbell', 'standing', 'bench']);
function tokens(s) {
  return new Set(String(s).toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)
    .map(w => w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w).filter(w => w.length > 1 && !STOP.has(w)));
}
function credit(e) {
  if (!e) return null;
  const who = !e.author || e.author.toLowerCase().includes('wger') ? 'wger.de contributors' : e.author;
  return `Image: ${who}, wger.de (${e.license || 'CC-BY-SA'})`;
}
function libInfo(name) {
  const key = trim(name).toLowerCase();
  if (LIB.cache.has(key)) return LIB.cache.get(key);
  let r;
  const g = LIB.guides.find(g => g.keywords.every(k => key.includes(k)));
  if (g) {
    const e = LIB.byId[g.wgerId];
    const own = (g.images || []).some(u => !/^https?:/.test(u));   // a picture stored in the app, not from wger
    r = { images: g.images || e?.images || [], start: g.start, finish: g.finish, description: e?.description, credit: own ? null : credit(e) };
  } else {
    const want = tokens(key); let best = null, score = 0;
    for (const e of LIB.catalog) {
      const have = tokens(e.name); let common = 0;
      for (const t of want) if (have.has(t)) common++;
      if (!common) continue;
      const s = common / new Set([...want, ...have]).size;
      if (s > score) { score = s; best = e; }
    }
    r = best && score >= 0.34 ? { images: best.images, description: best.description, credit: credit(best) } : { images: [] };
  }
  LIB.cache.set(key, r);
  return r;
}
function enrich(ex) {
  const i = libInfo(ex.matchName || ex.name);
  return { ...ex, images: ex.images.length ? ex.images : i.images, start: ex.start || i.start || null,
    finish: ex.finish || i.finish || null, description: i.description || null, credit: i.credit || null };
}

/* ---------- Plan: sheet, offline copy, options and your adjustments ---------- */
const store = { workouts: [], updatedAt: null, loading: false, error: null };
const sheetLink = () => { const v = localStorage.getItem('sheetLink'); return v === null ? DEFAULT_LINK : JSON.parse(v); };

function applyTabs(tabs) {
  store.workouts = tabs.map(t => parseWorkout(t.name, t.csv)).filter(Boolean).map(w => ({
    ...w, exercises: w.exercises.map(e => ({ ...enrich(e), variants: e.variants.map(enrich) })),
  }));
}
async function loadBuiltIn() {
  const tabs = await Promise.all(BUILT_IN.map(async n => ({ name: n, csv: await (await fetch(`data/${n}.csv`)).text() })));
  applyTabs(tabs);
  store.updatedAt = null;
}
async function getText(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('notPublished');
  return r.text();
}
function tabsIn(html) {
  const out = []; let m;
  const re = /items\.push\(\{name: "((?:[^"\\]|\\.)*)", pageUrl: "[^"]*", gid: "(\d+)"/g;
  while ((m = re.exec(html))) {
    let n = m[1];
    try { n = JSON.parse('"' + n.replace(/\\x([0-9a-f]{2})/gi, '\\u00$1') + '"'); } catch { /* keep as is */ }
    out.push([n, m[2]]);
  }
  return out;
}
async function fetchSheet(link) {
  const lines = link.split('\n').map(trim).filter(Boolean);
  if (lines.length > 1 || link.includes('output=csv')) {
    return Promise.all(lines.map(async (l, i) => {
      const parts = l.split('|').map(trim);
      const name = parts.length > 1 ? parts[0] : (lines.length > 1 ? `Workout ${i + 1}` : 'Workout');
      return { name, csv: await getText(parts[parts.length - 1]) };
    }));
  }
  const t = trim(link);
  let m = t.match(/^(https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/[\w-]+)/);
  if (m) {
    const base = m[1];
    let tabs = tabsIn(await getText(`${base}/pubhtml`));
    if (!tabs.length) tabs = [['Workout', '0']];
    return Promise.all(tabs.map(async ([name, gid]) => ({ name, csv: await getText(`${base}/pub?gid=${gid}&single=true&output=csv`) })));
  }
  m = t.match(/^(https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+)/);
  if (m) return [{ name: 'Workout', csv: await getText(`${m[1]}/export?format=csv&gid=0`) }];
  throw new Error('badLink');
}
const ERRORS = {
  badLink: "That doesn't look like a Google Sheets link.",
  notPublished: "Google didn't return the sheet. In Google Sheets, use File > Share > Publish to web, then paste that link.",
  noExercises: 'No exercises found. Row 1 needs the columns Exercise, Set Weight, Sets, Reps, Rest.',
};
async function refresh() {
  const link = sheetLink();
  if (!link || store.loading) return;
  store.loading = true; render();
  try {
    const tabs = await fetchSheet(link);
    const before = store.workouts;
    applyTabs(tabs);
    if (!store.workouts.length) { store.workouts = before; throw new Error('noExercises'); }
    store.updatedAt = Date.now();
    store.error = null;
    LS.set('sheetCache', { date: store.updatedAt, tabs });
  } catch (e) {
    store.error = ERRORS[e.message] || (navigator.onLine ? ERRORS.notPublished : 'No internet: showing the last saved copy.');
  }
  store.loading = false;
  render();
}

const choices = () => LS.get('variantChoices', {});
function resolve(base) {
  if (!base.variants.length) return base;
  return base.variants[Math.min(choices()[base.name] ?? 0, base.variants.length - 1)];
}
function setChoice(base, i) { const c = choices(); c[base.name] = i; LS.set('variantChoices', c); }

const adj = () => LS.get('planAdjustments', {});
const planKey = (base, w) => `${w}|${base.name}`;
const weightKey = (base, w) => `${w}|${base.name}|${resolve(base).optionLabel || ''}|weight`;
/* The exercise as you'll do it: chosen option + your changes. */
function effective(base, w) {
  const e = { ...resolve(base) };
  const a = adj()[planKey(base, w)];
  if (a) {
    if (a.sets != null) e.sets = a.sets;
    if (a.reps != null && e.reps != null) e.reps = a.reps;
    if (a.hold != null && e.hold != null) e.hold = a.hold;
    if (a.rest != null) { if (base.restAfter === base.rest) e.restAfter = a.rest; e.rest = a.rest; }
  }
  const wa = adj()[weightKey(base, w)];
  if (wa && wa.weight != null) e.weight = clean(wa.weight);
  return e;
}
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const weightStep = (kg, dir) => dir > 0 ? (kg < 20 ? 1 : 2.5) : (kg <= 20 ? 1 : 2.5);
function change(field, dir, base, w, minSets = 1) {
  const cur = effective(base, w), all = adj();
  if (field === 'weight') {
    const k = weightKey(base, w), now = firstNumber(cur.weight) ?? 0;
    all[k] = { ...(all[k] || {}), weight: Math.max(0, now + weightStep(now, dir) * dir) };
  } else {
    const k = planKey(base, w), p = { ...(all[k] || {}) };
    if (field === 'sets') p.sets = clamp(cur.sets + dir, Math.max(minSets, 1), 20);
    if (field === 'reps') p.reps = clamp((cur.reps ?? 10) + dir, 1, 100);
    if (field === 'hold') p.hold = clamp((cur.hold ?? 30) + 5 * dir, 5, 600);
    if (field === 'rest') p.rest = clamp(cur.rest + 15 * dir, 0, 600);
    all[k] = p;
  }
  LS.set('planAdjustments', all);
}
function isAdjusted(base, w) {
  const a = adj(); const p = a[planKey(base, w)];
  return (p && Object.values(p).some(v => v != null)) || a[weightKey(base, w)]?.weight != null;
}
function resetAdjust(base, w) { const a = adj(); delete a[planKey(base, w)]; delete a[weightKey(base, w)]; LS.set('planAdjustments', a); }

const weightLabel = e => { const w = trim(e.weight); if (!w) return null; return /^\d+(\.\d+)?$/.test(w) ? `${clean(parseFloat(w))} kg` : w; };
const volumeLabel = e => e.hold != null ? `${e.sets} × ${duration(e.hold)} hold` : `${e.sets} × ${e.reps ?? 0} reps`;
const estSeconds = e => e.sets * ((e.hold ?? (e.reps ?? 10) * 4) + 20) + Math.max(e.sets - 1, 0) * e.rest;
function resolvedWorkout(w) { return w.exercises.map(b => effective(b, w.name)); }
function estMinutes(exs) {
  const s = exs.reduce((a, e) => a + estSeconds(e), 0) + exs.slice(0, -1).reduce((a, e) => a + e.restAfter, 0);
  return Math.max(5, Math.round(s / 60 / 5) * 5);
}
const totalSets = exs => exs.reduce((a, e) => a + e.sets, 0);

/* ---------- Pictures ---------- */
function pic(urls, compact = false) {
  const u = (urls || []).slice(0, 2);
  if (!u.length) return `<div class="pic empty ${compact ? 'compact' : ''}">${ICON.figure}</div>`;
  const figs = u.map((x, i) => `<figure class="f${i}"><div class="im"><img src="${esc(x)}" alt=""></div>${compact ? '' : `<figcaption>${i ? 'FINISH' : 'START'}</figcaption>`}</figure>`);
  return `<div class="pic ${compact ? 'compact' : ''}" data-n="${u.length}">${figs.join('<span class="arrow">→</span>')}</div>`;
}
/* Two tall pictures = start and finish side by side; a wide one already shows both. */
function picLoaded(img) {
  if (!img.closest('.f0')) return;
  const box = img.closest('.pic');
  if (box.dataset.n === '2' && img.naturalWidth / img.naturalHeight < 1.4) box.classList.add('pair');
}
// Image load events don't bubble, so listen in the capture phase. (The security policy blocks inline onload.)
document.addEventListener('load', e => { if (e.target instanceof HTMLImageElement && e.target.closest('.pic')) picLoaded(e.target); }, true);

/* ---------- Accent color ---------- */
function applyAccent() {
  const [c, rim, ring] = ACCENTS[accentKey()], st = document.documentElement.style;
  st.setProperty('--accent', c); st.setProperty('--rim', rim); st.setProperty('--ring', ring);
}

/* ---------- Sound and keeping the screen on ---------- */
let audio = null;
function unlockAudio() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { /* no sound */ }
}
function beep(freq = 880, ms = 160, times = 1) {
  if (!audio) return;
  for (let i = 0; i < times; i++) {
    const t = audio.currentTime + i * (ms / 1000 + 0.08);
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + ms / 1000 + 0.02);
  }
}
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* not supported */ }
}

/* ---------- Workout session (timers are end times, so they survive the screen locking) ---------- */
let S = LS.get('activeSession', null);
let menuOpen = false, lastBeep = -1;
const sWorkout = () => store.workouts.find(w => w.name === S?.w);
const sBase = () => sWorkout().exercises[S.ex];
const sCur = () => effective(sBase(), S.w);
/* Sets finished per exercise, so you can do them in any order. */
const doneSets = i => (S.log || {})[i] || 0;
const isDone = i => doneSets(i) >= effective(sWorkout().exercises[i], S.w).sets;
/* Today's order: exercise numbers from the plan, in the order you'll do them. It lives in the
   session only, so the next workout starts in the plan's own order again. */
function sOrder() {
  const n = sWorkout().exercises.length;
  const o = (S.order || []).filter(i => i < n);
  for (let i = 0; i < n; i++) if (!o.includes(i)) o.push(i);   // the sheet may have changed mid-workout
  return o;
}
/* The next exercise not finished yet: the ones after this first, then any you skipped past. */
function nextIndex() {
  const o = sOrder(), n = o.length, at = o.indexOf(S.ex);
  for (let k = 1; k < n; k++) { const i = o[(at + k) % n]; if (!isDone(i)) return i; }
  return null;
}
/* Finished exercises and the one you're in the middle of keep their place. */
const canMove = i => !isDone(i) && !(i === S.ex && (S.phase !== 'working' || doneSets(i) > 0));
/* The exercise that i would trade places with: the nearest movable one above (-1) or below (1). */
function swapWith(i, dir) {
  if (!canMove(i)) return null;
  const o = sOrder();
  for (let p = o.indexOf(i) + dir; p >= 0 && p < o.length; p += dir) if (canMove(o[p])) return o[p];
  return null;
}
function moveExercise(i, dir) {
  const j = swapWith(i, dir);
  if (j === null) return;
  const o = sOrder(), a = o.indexOf(i), b = o.indexOf(j);
  const at = o.indexOf(S.ex);
  o[a] = j; o[b] = i; S.order = o;
  // The current exercise hasn't been started and was moved later: do the one that took its place.
  if (canMove(S.ex) && o.indexOf(S.ex) > at) { S.ex = o[at]; S.set = doneSets(S.ex); }
  saveS();
}
const sNext = () => { const i = nextIndex(); return i === null ? null : effective(sWorkout().exercises[i], S.w); };
function jumpTo(i) {
  if (i === S.ex && S.phase === 'working') return;
  if (isDone(i)) { S.done -= doneSets(i); S.log[i] = 0; }   // redo a finished exercise from set 1
  S.ex = i; S.set = doneSets(i); S.phase = 'working'; S.next = false;
  saveS(); window.scrollTo(0, 0); render();
}
const sTotal = () => totalSets(resolvedWorkout(sWorkout()));
const remaining = () => Math.max(0, Math.ceil((S.end - Date.now()) / 1000));
const saveS = () => LS.set('activeSession', S && S.phase !== 'finished' ? S : null);

function startSession(name) {
  unlockAudio();
  S = { w: name, ex: 0, set: 0, done: 0, log: {}, phase: 'working', end: 0, total: 0, next: false, startedAt: Date.now(), finishedAt: null };
  saveS(); keepAwake(true); go({ v: 'session' });
}
function primary() {
  unlockAudio();
  const cur = sCur();
  if (S.phase === 'working') {
    if (cur.hold != null) { S.phase = 'holding'; S.end = Date.now() + cur.hold * 1000; S.total = cur.hold; lastBeep = -1; saveS(); render(); }
    else completeSet();
  } else if (S.phase === 'holding') completeSet();
  else if (S.phase === 'resting') endRest();
}
function completeSet() {
  const cur = sCur();
  S.done++; S.log = S.log || {}; S.log[S.ex] = doneSets(S.ex) + 1;
  if (S.set < cur.sets - 1) startRest(cur.rest, false);
  else if (sNext()) startRest(cur.restAfter, true);
  else finish();
}
function startRest(sec, next) {
  S.phase = 'resting'; S.end = Date.now() + sec * 1000; S.total = Math.max(sec, 1); S.next = next; lastBeep = -1;
  saveS(); render();
}
function adjustRest(sec) {
  if (S.phase !== 'resting') return;
  S.end = Math.max(Date.now(), S.end + sec * 1000); S.total = Math.max(S.total + sec, 1);
  saveS(); tick();
}
function endRest() {
  if (S.next) { const i = nextIndex(); if (i === null) { finish(); return; } S.ex = i; S.set = doneSets(i); } else S.set++;
  S.phase = 'working'; saveS(); window.scrollTo(0, 0); render();
  if (modal?.live || modal?.m === 'list') renderModal();   // open sheets show the rest is over
}
function skipExercise() {
  const cur = sCur();
  S.done += Math.max(0, cur.sets - doneSets(S.ex));
  S.log = S.log || {}; S.log[S.ex] = cur.sets;
  const i = nextIndex();
  if (i !== null) { S.ex = i; S.set = doneSets(i); S.phase = 'working'; saveS(); window.scrollTo(0, 0); render(); } else finish();
}
function previousExercise() {
  const o = sOrder(), at = o.indexOf(S.ex);
  if (at > 0) jumpTo(o[at - 1]);
}
function finish() {
  S.phase = 'finished'; S.finishedAt = Date.now();
  beep(1046, 180, 3); saveS(); keepAwake(false); render();
}
function endSession() { S = null; saveS(); keepAwake(false); go({ v: 'overview', w: view.w }); }

function tick() {
  if (!S || view.v !== 'session') return;
  const el = $('#elapsed');
  if (el) el.textContent = clock(((S.finishedAt || Date.now()) - S.startedAt) / 1000);
  if (S.phase !== 'holding' && S.phase !== 'resting') return;
  const left = remaining();
  const rv = $('#remain'); if (rv) rv.textContent = clock(left);
  const mv = $('#mremain'); if (mv) mv.textContent = clock(left);
  drawRing();
  if (left <= 3 && left > 0 && left !== lastBeep) { lastBeep = left; beep(660, 120); }
  if (left === 0) {
    beep(988, 260, 2);
    if (S.phase === 'holding') completeSet(); else endRest();
  }
}
setInterval(tick, 250);
/* The rest ring drains smoothly: redrawn every screen frame from the exact time left, not whole seconds. */
function drawRing() {
  const ring = $('#ring');
  if (!ring || !S || (S.phase !== 'resting' && S.phase !== 'holding')) return;
  const exact = Math.max(0, (S.end - Date.now()) / 1000);
  ring.style.strokeDashoffset = String(ring.dataset.len * (1 - exact / S.total));
}
(function frame() { drawRing(); requestAnimationFrame(frame); })();

/* ---------- Navigation ---------- */
let view = { v: 'home' };
let modal = null;   // { m: 'settings' } or { m: 'detail', w, i }
function go(v) { view = v; menuOpen = false; window.scrollTo(0, 0); render(); }
function openModal(m) { modal = m; renderModal(); }
function closeModal() { modal = null; renderModal(); render(); }

function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }

/* ---------- Screens ---------- */
function render() {
  applyAccent();
  const app = $('#app');
  if (view.v === 'session' && S && sWorkout()) app.innerHTML = sessionHTML();
  else if (view.v === 'overview' && store.workouts[view.w]) app.innerHTML = overviewHTML(store.workouts[view.w]);
  else { view = { v: 'home' }; app.innerHTML = homeHTML(); }
  // Dark behind the status bar, light below; resting and finished are black all the way down.
  const dark = view.v === 'session' && S && (S.phase === 'resting' || S.phase === 'finished');
  document.body.style.background = dark ? 'var(--ink)' : 'linear-gradient(var(--ink) 50%, var(--paper) 50%) fixed';
  tick();
}

function homeHTML() {
  const resume = S && S.phase !== 'finished' && sWorkout() && Date.now() - S.startedAt < 4 * 3600e3;
  const source = store.loading ? 'Updating from your Google Sheet…'
    : store.updatedAt ? `From your Google Sheet · updated ${dateTime(store.updatedAt)}`
    : 'Built-in plan · connect your Google Sheet in Settings';
  return `<div class="home wrap">
    <header><div class="bar">
      <button class="icon-btn" data-act="refresh" aria-label="Reload sheet">${ICON.refresh}</button>
      <button class="icon-btn" data-act="settings" aria-label="Settings">${ICON.gear}</button>
    </div>
    <div class="greet">${greeting()}</div>
    <h1>Your workouts</h1></header>
    ${resume ? `<button class="banner" data-act="resume">${ICON.play}<span>Continue ${esc(S.w)} workout</span></button>` : ''}
    ${store.error ? `<div class="error">${esc(store.error)}</div>` : ''}
    ${store.workouts.map((w, i) => {
      const exs = resolvedWorkout(w);
      return `<button class="card" data-act="open" data-w="${i}">
        <div class="head"><h2>${esc(w.name)}</h2>${ICON.chevron}</div>
        <div class="stats"><span>${ICON.dumbbell}${exs.length} exercises</span><span>${totalSets(exs)} sets</span></div>
        <div class="thumbs">${exs.slice(0, 4).map(e => pic(e.images, true)).join('')}</div>
      </button>`;
    }).join('')}
    ${!store.workouts.length ? '<p class="source">No workouts yet. Tap the gear to connect your Google Sheet.</p>' : ''}
    <div class="source">${source}</div>
  </div>`;
}

function overviewHTML(w) {
  const wi = store.workouts.indexOf(w);
  const exs = resolvedWorkout(w);
  return `<div class="overview">
    <div class="nav wrap" style="width:100%"><button class="icon-btn plain" data-act="home" aria-label="Back">${ICON.back}</button><div class="title">${esc(w.name)}</div><span></span></div>
    <div class="ov-head wrap" style="width:100%">
      <div class="stats"><span>Strength</span><span>•</span><span>${exs.length} exercises</span></div>
      ${w.notes.map(n => `<div class="note"><span>${esc(n)}</span></div>`).join('')}
    </div>
    <div class="sheet"><div class="wrap">
      <h3>Exercises overview</h3>
      ${w.exercises.map((b, i) => rowHTML(b, w.name, wi, i)).join('')}
    </div></div>
    <div class="start-bar"><div class="wrap"><button class="primary dark" data-act="start" data-w="${wi}">${ICON.play}Start</button></div></div>
  </div>`;
}
function optionChip(b, label) {
  if (!b.variants.length) return '';
  const cur = Math.min(choices()[b.name] ?? 0, b.variants.length - 1);
  return `<span class="chip">${esc(label)}${ICON.updown}<select data-change="variant" data-name="${esc(b.name)}" aria-label="Choose option">
    ${b.variants.map((v, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${esc(v.optionLabel)}</option>`).join('')}</select></span>`;
}
function rowHTML(b, wname, wi, i) {
  const e = effective(b, wname);
  const label = e.optionLabel && e.optionLabel !== e.name ? e.optionLabel : 'Change';
  return `<div class="row" data-act="detail" data-w="${wi}" data-i="${i}" role="button">
    ${pic(e.images, true)}
    <div class="info">
      <div class="name">${esc(e.name)}</div>
      <div class="vol">${volumeLabel(e)}</div>
      ${optionChip(b, label)}
      <div class="meta">${weightLabel(e) ? `<span>${ICON.scale}${esc(weightLabel(e))}</span>` : ''}<span>${ICON.timer}${duration(e.rest)}</span></div>
    </div>
    <div class="idx">${i + 1}</div>
  </div>`;
}
function segHTML(b) {
  if (!b.variants.length) return '';
  const cur = Math.min(choices()[b.name] ?? 0, b.variants.length - 1);
  return `<div class="seg">${b.variants.map((v, i) =>
    `<button class="${i === cur ? 'on' : ''}" data-act="variant" data-name="${esc(b.name)}" data-i="${i}">${esc(v.optionLabel)}</button>`).join('')}</div>`;
}
function cuesHTML(e) {
  const items = [['Start', e.start], ['Finish', e.finish]].filter(x => x[1]);
  if (!items.length) return '';
  return `<div class="cues">${items.map(([t, c], i) => `<div class="cue"><div class="n">${i + 1}</div><div><div class="ct">${t}</div><p>${esc(c)}</p></div></div>`).join('')}</div>`;
}

/* The weight plate. With a timer it gets a ring that shrinks as the time runs out. */
function plateHTML(big, small, timed) {
  const len = 2 * Math.PI * 157, size = big.length > 5 ? 'xs' : big.length > 3 ? 'sm' : '';
  const ring = timed ? `<circle class="bg" cx="170" cy="170" r="157"/><circle id="ring" class="fg" cx="170" cy="170" r="157" stroke-dasharray="${len}" data-len="${len}" style="stroke-dashoffset:${len * (1 - Math.max(0, (S.end - Date.now()) / 1000) / S.total)}"/>` : '';
  return `<div class="plate ${timed ? 'timed' : ''}"><svg viewBox="${timed ? '0 0 340 340' : '34 34 272 272'}" aria-hidden="true">${ring}
      <circle class="rim" cx="170" cy="170" r="136"/><circle class="face" cx="170" cy="170" r="126"/><circle class="groove" cx="170" cy="170" r="112"/></svg>
    <div class="val"><b class="num ${size}" ${timed ? 'id="remain"' : ''}>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}</div></div>`;
}
function sessionHTML() {
  if (S.phase === 'finished') return finishedHTML();
  if (S.phase === 'resting') return restHTML();
  const w = sWorkout(), b = sBase(), e = sCur();
  const holding = S.phase === 'holding';
  const kg = firstNumber(e.weight) ?? 0, plain = /^\d+(\.\d+)?$/.test(trim(e.weight));
  const label = holding ? 'Done' : e.hold != null ? `Start set ${S.set + 1}` : `Done, set ${S.set + 1}`;
  const plate = holding ? plateHTML(clock(remaining()), '', true)
    : `<button class="round" data-act="adj" data-f="weight" ${kg > 0 ? '' : 'disabled'} aria-label="Less weight">${ICON.minus}</button>
      ${plain ? plateHTML(clean(parseFloat(e.weight)), 'kg') : plateHTML(trim(e.weight) || 'Bodyweight', '')}
      <button class="round" data-act="adj" data-f="weight" data-d="1" aria-label="More weight">${ICON.plus}</button>`;
  return `<div class="session wrap">
    <div class="s-head">${topHTML(sTotal())}
      <div class="kicker">Exercise ${sOrder().indexOf(S.ex) + 1} of ${w.exercises.length}</div>
      <div class="s-title"><h2 class="s-name">${esc(e.name)}</h2><div class="s-set">Set ${S.set + 1} of ${e.sets}</div></div>
    </div>
    ${pic(e.images)}
    <div class="s-body">
      ${segHTML(b)}
      <div class="lift">${plate}</div>
      ${cuesHTML(e)}
    </div>
    <div class="action"><div class="wrap">
      <button class="tile ${e.hold != null ? 'hold' : ''}" data-act="plan" aria-label="Change sets, reps and rest"><b class="num">${e.hold != null ? clock(e.hold) : e.reps ?? 0}</b><span>${e.hold != null ? 'hold' : 'reps'}</span>${ICON.updown}</button>
      <button class="primary accent" data-act="primary">${e.hold != null && !holding ? ICON.play : ICON.check}${label}</button></div></div>
  </div>`;
}
function topHTML(total) {
  return `<div class="s-top">
      <button class="icon-btn plain" data-act="end" aria-label="End workout">${ICON.x}</button>
      <div class="clock num"><span id="elapsed">0:00</span><small>elapsed</small></div>
      <div class="s-right"><button class="icon-btn plain" data-act="list" aria-label="All exercises">${ICON.list}</button>
      <button class="icon-btn plain" data-act="menu" aria-label="More">${ICON.more}</button></div>
    </div>
    ${menuOpen ? `<div class="menu"><button data-act="prev" ${sOrder()[0] === S.ex ? 'disabled' : ''}>Previous exercise</button><button data-act="skip">Skip exercise</button></div>` : ''}
    <div class="progress"><div style="width:${Math.round(100 * S.done / Math.max(total, 1))}%"></div></div>`;
}
function restHTML() {
  const e = sCur(), up = S.next ? sNext() : e;
  return `<div class="session dark wrap">
    <div class="s-head">${topHTML(sTotal())}
      <div class="kicker">${S.next ? 'Before the next exercise' : 'Between sets'}</div>
      <div class="s-title"><h2>Rest</h2><div class="s-set">of ${duration(S.total)}</div></div>
    </div>
    <div class="rest">
      ${plateHTML(clock(remaining()), '', true)}
      <div class="rest-btns"><button data-act="rest" data-s="-15">−15s</button><button class="skip" data-act="primary">Skip rest</button><button data-act="rest" data-s="15">+15s</button></div>
      ${up ? `<button class="upnext" data-act="upnext" aria-label="Show next exercise">${pic(up.images, true)}<div class="ut"><div class="label">Up next</div><b>${esc(up.name)}</b><span>${S.next ? `${volumeLabel(up)}${weightLabel(up) ? ' · ' + esc(weightLabel(up)) : ''}` : `Set ${S.set + 2} of ${e.sets}`}</span>${S.next && sWorkout().exercises[nextIndex()].variants.length ? `<span class="opt">${esc(up.optionLabel)} · tap to change</span>` : ''}</div>${ICON.chevron}</button>` : ''}
    </div>
  </div>`;
}
function finishedHTML() {
  const w = sWorkout();
  return `<div class="session dark wrap finished">
    <div class="trophy">${ICON.trophy}</div>
    <h2>Workout complete</h2>
    <p>${esc(w.name)} · ${dateTime(S.finishedAt)}</p>
    <div class="fstats"><div><b class="num">${clock((S.finishedAt - S.startedAt) / 1000)}</b><span>Time</span></div>
      <div><b>${S.done}</b><span>Sets</span></div><div><b>${Object.values(S.log || {}).filter(n => n > 0).length || S.ex + 1}</b><span>Exercises</span></div></div>
    <button class="primary accent" data-act="endDone">Done</button>
  </div>`;
}

/* ---------- Modals ---------- */
function renderModal() {
  const box = $('#modal');
  if (!modal) { box.innerHTML = ''; document.body.style.overflow = ''; return; }
  document.body.style.overflow = 'hidden';
  const old = box.querySelector('.modal');
  const keep = old?.scrollTop || 0;
  box.innerHTML = `<div class="backdrop ${old ? 'still' : ''}" data-act="backdrop">${modal.m === 'settings' ? settingsHTML() : modal.m === 'list' ? listHTML() : detailHTML()}</div>`;
  const m = box.querySelector('.modal'); if (m) m.scrollTop = keep;
}
function detailHTML() {
  const w = store.workouts[modal.w], b = w.exercises[modal.i], e = effective(b, w.name);
  const row = (icon, title, value, f, canLower) => `<div class="prow">${icon}<span class="pn">${title}</span>
    <button class="step" data-act="dadj" data-f="${f}" ${canLower ? '' : 'disabled'} aria-label="Less ${title}">${ICON.minus}</button>
    <span class="pv num">${esc(value)}</span>
    <button class="step" data-act="dadj" data-f="${f}" data-d="1" aria-label="More ${title}">${ICON.plus}</button></div>`;
  const resting = modal.live && S && S.phase === 'resting';
  return `<div class="modal detail">
    <div class="mhead"><span></span><div class="t">${esc(e.name)}</div><button class="done" data-act="close">Done</button></div>
    ${modal.live && !modal.edit ? `<div class="mrest">${resting ? `<span>${ICON.timer}Rest</span><b id="mremain" class="num">${clock(remaining())}</b>` : '<span>Rest is over</span><b>Go!</b>'}</div>` : ''}
    ${segHTML(b)}
    ${pic(e.images)}
    <div class="plan"><div class="ph"><span class="label">Your plan</span>${isAdjusted(b, w.name) ? '<button class="reset" data-act="reset">Reset to sheet</button>' : ''}</div>
      ${row(ICON.sets, 'Sets', String(e.sets), 'sets', e.sets > 1)}
      ${e.hold != null ? row(ICON.stopwatch, 'Hold', duration(e.hold), 'hold', e.hold > 5) : row(ICON.repeat, 'Reps', String(e.reps ?? 0), 'reps', (e.reps ?? 0) > 1)}
      ${row(ICON.scale, 'Weight', weightLabel(e) || 'Bodyweight', 'weight', (firstNumber(e.weight) ?? 0) > 0)}
      ${row(ICON.timer, 'Rest', duration(e.rest), 'rest', e.rest > 0)}
    </div>
    ${cuesHTML(e)}
    ${e.notes ? `<p>${esc(e.notes)}</p>` : ''}
    ${e.description ? `<details><summary>More details</summary><p>${esc(e.description)}</p></details>` : ''}
    ${e.credit ? `<div class="credit">${esc(e.credit)}</div>` : ''}
  </div>`;
}
/* The whole day's exercises during a workout: see where you are, tap one to go to it,
   or move it up or down for this workout only. */
function listHTML() {
  if (!S || !sWorkout()) return '';
  const w = sWorkout(), resting = S.phase === 'resting', upIdx = resting && S.next ? nextIndex() : null;
  return `<div class="modal darkmode list">
    <div class="mhead"><span></span><div class="t">${esc(w.name)}</div><button class="done" data-act="close">Back</button></div>
    ${resting ? `<div class="mrest"><span>${ICON.timer}Rest</span><b id="mremain" class="num">${clock(remaining())}</b></div>` : ''}
    <div class="xlist">${sOrder().map((i, pos) => {
      const e = effective(w.exercises[i], S.w), d = Math.min(doneSets(i), e.sets), fin = d >= e.sets;
      const now = upIdx !== null ? i === upIdx : i === S.ex;
      const status = fin ? `<span class="st ok">${ICON.check}</span>` : now ? `<span class="st now">${upIdx !== null ? 'NEXT' : 'NOW'}</span>` : d ? `<span class="st part">${d}/${e.sets}</span>` : `<span class="st n">${pos + 1}</span>`;
      const arrow = (dir, icon, text) => `<button data-act="move" data-i="${i}" data-dir="${dir}" ${swapWith(i, dir) === null ? 'disabled' : ''} aria-label="Move ${esc(e.name)} ${text}">${icon}</button>`;
      return `<div class="xrow ${now ? 'now' : ''} ${fin ? 'fin' : ''}"><button class="xgo" data-act="jump" data-i="${i}">
        ${pic(e.images, true)}
        <div class="xi"><b>${esc(e.name)}</b><span>${volumeLabel(e)}${weightLabel(e) ? ' · ' + esc(weightLabel(e)) : ''}</span></div>
        ${status}</button>
        ${canMove(i) ? `<div class="xmove">${arrow(-1, ICON.up, 'up')}${arrow(1, ICON.down, 'down')}</div>` : ''}</div>`;
    }).join('')}</div>
    <div class="foot">Tap an exercise to go to it. Use the arrows to change the order for this workout only. Your workout and timers keep running.</div>
  </div>`;
}
function settingsHTML() {
  const link = sheetLink(), acc = accentKey();
  const steps = ['Open your plan in Google Sheets.', 'File > Share > Publish to web. Choose “Entire document”, then Publish.', 'Copy the link it shows, paste it above and tap Load my sheet.'];
  return `<div class="modal darkmode">
    <div class="mhead"><span></span><div class="t">Settings</div><button class="done" data-act="close">Done</button></div>
    <div class="gtitle">Google Sheet</div>
    <div class="group"><textarea id="link" rows="4" placeholder="Paste the published link" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(link)}</textarea>
      <button class="line" data-act="load" ${store.loading ? 'disabled' : ''}>${store.loading ? 'Loading…' : 'Load my sheet'}</button></div>
    ${store.error ? `<div class="foot err">${esc(store.error)}</div>` : store.updatedAt ? `<div class="foot">Loaded ${store.workouts.length} workouts · ${dateTime(store.updatedAt)}. The app reloads the sheet each time it opens and keeps the last copy for offline use.</div>` : ''}
    <div class="gtitle">App color</div>
    <div class="group"><div class="swatches">${Object.entries(ACCENTS).map(([k, [c]]) =>
      `<button class="swatch ${k === acc ? 'on' : ''}" data-act="accent" data-k="${k}" aria-label="${capFirst(k)}"><span class="dot" style="background:${c}">${k === acc ? ICON.check : ''}</span>${capFirst(k)}</button>`).join('')}</div></div>
    <div class="gtitle">How to connect</div>
    <div class="group">${steps.map((s, i) => `<div class="hstep"><span class="n">${i + 1}</span><span>${s}</span></div>`).join('')}</div>
    <div class="foot">Columns in row 1: Exercise, Set Weight, Sets, Reps, Rest. Optional: Start, Finish, Image, Notes. Rows without Sets are shown as notes. For a timed exercise like a plank, leave Reps empty and write the time, e.g. “1 min”.</div>
    <div class="group" style="margin-top:16px"><button class="line danger" style="border-top:0" data-act="builtin">Use the built-in plan</button></div>
    <div class="foot" style="margin-top:14px">Exercise pictures and descriptions: wger.de, the free open exercise database (CC-BY-SA).</div>
  </div>`;
}

/* ---------- Taps ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (menuOpen) { menuOpen = false; render(); } return; }
  if (el.tagName === 'SELECT' || e.target.closest('select')) return;
  const d = el.dataset;
  switch (d.act) {
    case 'refresh': refresh(); break;
    case 'settings': openModal({ m: 'settings' }); break;
    case 'open': go({ v: 'overview', w: +d.w }); break;
    case 'home': go({ v: 'home' }); break;
    case 'resume': unlockAudio(); keepAwake(true); go({ v: 'session', w: store.workouts.indexOf(sWorkout()) }); break;
    case 'detail': openModal({ m: 'detail', w: +d.w, i: +d.i }); break;
    case 'upnext': openModal({ m: 'detail', w: store.workouts.indexOf(sWorkout()), i: S.next ? nextIndex() : S.ex, live: true }); break;
    case 'plan': openModal({ m: 'detail', w: store.workouts.indexOf(sWorkout()), i: S.ex, live: true, edit: true }); break;
    case 'start': startSession(store.workouts[+d.w].name); view.w = +d.w; break;
    case 'close': closeModal(); break;
    case 'backdrop': if (e.target === el) closeModal(); break;
    case 'variant': {
      const all = view.v === 'session' && !modal ? sWorkout().exercises : store.workouts[modal ? modal.w : view.w].exercises;
      const b = all.find(x => x.name === d.name); if (b) setChoice(b, +d.i);
      modal ? renderModal() : null; render(); break;
    }
    case 'dadj': {
      const w = store.workouts[modal.w];
      const minSets = modal.live && S && modal.i === S.ex ? S.set + (S.phase === 'resting' ? 2 : 1) : 1;   // can't drop sets you've already done
      change(d.f, d.d ? 1 : -1, w.exercises[modal.i], w.name, minSets); renderModal(); if (modal.live) render(); break;
    }
    case 'reset': { const w = store.workouts[modal.w]; resetAdjust(w.exercises[modal.i], w.name); renderModal(); break; }
    case 'adj': change(d.f, d.d ? 1 : -1, sBase(), S.w, S.set + 1); saveS(); render(); break;
    case 'primary': primary(); break;
    case 'rest': adjustRest(+d.s); break;
    case 'list': menuOpen = false; openModal({ m: 'list' }); break;
    case 'jump': { const i = +d.i; modal = null; renderModal(); jumpTo(i); break; }
    case 'move': moveExercise(+d.i, +d.dir); renderModal(); render(); break;
    case 'menu': menuOpen = !menuOpen; render(); break;
    case 'prev': menuOpen = false; previousExercise(); break;
    case 'skip': menuOpen = false; skipExercise(); break;
    case 'end': if (confirm('End this workout?')) endSession(); break;
    case 'endDone': endSession(); break;
    case 'accent': LS.set('accent', d.k); applyAccent(); renderModal(); break;
    case 'load': {
      localStorage.setItem('sheetLink', JSON.stringify(trim($('#link').value)));
      refresh().then(renderModal); renderModal(); break;
    }
    case 'builtin':
      if (!confirm('Stop using the Google Sheet and use the built-in plan?')) break;
      localStorage.setItem('sheetLink', JSON.stringify('')); localStorage.removeItem('sheetCache');
      store.error = null; loadBuiltIn().then(() => { renderModal(); render(); }); break;
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.change === 'variant') {
    const b = store.workouts[view.w].exercises.find(x => x.name === el.dataset.name);
    if (b) { setChoice(b, +el.value); render(); }
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (S && view.v === 'session' && S.phase !== 'finished') keepAwake(true); tick(); if (view.v === 'home') refresh(); }
});

/* ---------- Start ---------- */
(async function init() {
  applyAccent();
  const [guides, catalog] = await Promise.all([fetch('data/guides.json').then(r => r.json()), fetch('data/catalog.json').then(r => r.json())]);
  LIB.guides = guides; LIB.catalog = catalog; LIB.byId = Object.fromEntries(catalog.map(e => [e.id, e]));
  const cache = LS.get('sheetCache', null);
  if (cache && sheetLink()) { applyTabs(cache.tabs); store.updatedAt = cache.date; } else await loadBuiltIn();
  if (S && (!sWorkout() || Date.now() - S.startedAt > 4 * 3600e3)) { S = null; saveS(); }
  render();
  refresh();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  const hadWorker = !!navigator.serviceWorker?.controller; let reloaded = false;
  // When a new version is installed, load it straight away (not mid-workout).
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadWorker && !reloaded && (!S || S.phase === 'finished')) { reloaded = true; location.reload(); } });
})();
