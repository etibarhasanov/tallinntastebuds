#!/usr/bin/env node
/**
 * Tallinn Tastebuds — what a request costs in CPU, route by route.
 *
 *     node tools/cpuperf.mjs                    every route, a table
 *     node tools/cpuperf.mjs --only find        the routes whose name has "find"
 *     node tools/cpuperf.mjs --profile home     where one route's cold request
 *                                               spends its time, function by function
 *     node tools/cpuperf.mjs --profile find --cached
 *                                               the same, for a fresh isolate
 *                                               with the colo's copy waiting
 *     node tools/cpuperf.mjs --json             the table as JSON, for comparing
 *     node tools/cpuperf.mjs --runs 5           five isolates a state, not three
 *     node tools/cpuperf.mjs --answers          a fingerprint of every route's
 *                                               answer, cold and from the colo:
 *                                               a change that should only be
 *                                               faster prints the same lines
 *     node tools/cpuperf.mjs --root <dir>       any of the above, of another
 *                                               checkout — git worktree add
 *                                               <dir> <commit> — for before
 *
 * WHY THIS EXISTS
 *
 * The Workers Free plan gives a request 10 ms of CPU and may end one that
 * takes longer with error 1102. On the $5 plan the limit is thirty seconds,
 * so nothing has ever failed here — and nothing has ever been measured
 * either. On 2026-12-02 Cloudflare's own figures for the project, over thirty
 * days, were 8 ms at the median, 20 ms at the 75th percentile and 78 ms at the
 * 99th: a quarter of every request over the Free plan's line. Those figures
 * are for the project whole. Pages Functions keep no log per request unless
 * one is switched on, so which route is the quarter could not be read off the
 * dashboard. This answers that, here, before anything is switched.
 *
 * WHAT IT MEASURES
 *
 * Every route is run the way Pages runs it — functions/_middleware.js first,
 * then the file Pages would pick for the address, then the static file
 * behind it — over the real files of this checkout, in three states:
 *
 *   cold    a fresh isolate and nothing kept in the colo: the first request
 *           after a deploy, or after the isolate was let go of. The isolate
 *           is a fresh Node process, so every module-level cache is empty.
 *   colo    a fresh isolate, the colo's Cache API already holding what the
 *           cold request put in it. With about one request every sixteen
 *           seconds across the world, this is the common case: an isolate
 *           does not live long, the colo's cache does.
 *   warm    the same isolate asked again, the median of ten: what a busy
 *           isolate pays.
 *
 * Nothing here waits — every stand-in answers at once — so a request's time
 * on the clock is its CPU, and from it is taken out what in a Worker happens outside the
 * isolate and is not billed: the database's own work (D1 runs the SQL on
 * another machine), reading a file for env.ASSETS (the asset server's), the
 * Cache API's storage, and every fetch() to the internet, which here answers
 * a 503 at once. What is left is ours: parsing what came back, building the
 * answer, hashing, the regular expressions. A promise handed to waitUntil()
 * is waited for and counted, because a Worker bills it to the same request.
 *
 * WHAT IT CANNOT KNOW
 *
 * - Cloudflare's machines are not this one. The numbers are for comparing
 *   routes with each other and a change with what was there before; the
 *   distance from here to Cloudflare is read once against the dashboard's
 *   median, and the BUDGET line is drawn under ours with that in mind.
 * - The database is a fresh copy of db/schema.sql with no rows, so a route
 *   whose cost grows with what it reads — the owner's pages under /admin/,
 *   a long list — costs more in production than here. Those are named in
 *   the table as reading the database, so the row is read with that in mind.
 * - Startup — evaluating every module of the bundle when an isolate begins —
 *   is printed once, apart: Cloudflare limits it separately and does not
 *   count it against a request's ten milliseconds.
 *
 * Zero dependencies, like everything in tools/: node:sqlite for the
 * database, node:inspector for --profile. Node 22.
 */

import { readFileSync, existsSync, readdirSync, statSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';

/* The checkout measured: this one, or the one --root names — an older
   commit checked out beside it, so a change is measured against what was
   there before by the same tool. */
const AT = process.argv.indexOf('--root');
const ROOT = AT === -1 ? resolve(dirname(fileURLToPath(import.meta.url)), '..') : resolve(process.argv[AT + 1]);
const SELF = fileURLToPath(import.meta.url);
const SITE = 'https://tallinntastebuds.ee';
const FLASH = 'https://flashcard.tallinntastebuds.ee';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };

/* The Free plan's line, in milliseconds of CPU; how many warm requests the
   warm figure is the median of; and how many fresh isolates each cold and
   colo figure is the median of, --runs to change it. */
const BUDGET = 10;
const WARM_RUNS = 10;
const RUNS = Math.max(1, Number(value('--runs')) || 3);

const restaurants = JSON.parse(readFileSync(join(ROOT, 'data', 'restaurants.json'), 'utf8'));
const OPEN = restaurants.find((p) => !p.closed);
const DECKS = JSON.parse(readFileSync(join(ROOT, 'data', 'decks', 'index.json'), 'utf8'));
const A_DECK = (DECKS.decks || [])[0] || {};

/* ------------------------------------------------------------ the routes
 * What a visitor asks for most, and each page and route the apps read.
 * `db` marks a route whose cost grows with rows this empty database does
 * not have. Add a route here when it joins functions/.
 */
const json = (body) => ({ method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
const SCENARIOS = [
  { name: 'home', url: SITE + '/' },
  { name: 'home-et', url: SITE + '/?lang=et' },
  { name: 'home-spot', url: SITE + '/?spot=' + encodeURIComponent(OPEN.id) },
  { name: 'static-page', url: SITE + '/account' },
  { name: 'stats-post', url: SITE + '/api/stats', init: json({ kind: 'arrive', id: '/', lang: 'en' }) },
  { name: 'find', url: SITE + '/api/v1/find' },
  { name: 'find-q', url: SITE + '/api/v1/find?q=pizza' },
  { name: 'discover', url: SITE + '/api/v1/discover', db: true },
  { name: 'saves', url: SITE + '/api/v1/saves' },
  { name: 'account', url: SITE + '/api/v1/account' },
  { name: 'seen', url: SITE + '/api/v1/seen' },
  { name: 'counter', url: SITE + '/api/counter', db: true },
  { name: 'venues', url: SITE + '/api/venues?ids=' + encodeURIComponent(OPEN.id) },
  { name: 'geocode', url: SITE + '/api/v1/geocode?q=vabaduse' },
  { name: 'route-bike', url: SITE + '/api/v1/route?from=59.437,24.745&to=59.43,24.76&mode=bike' },
  { name: 'v1-places', url: SITE + '/api/v1/places?limit=50' },
  { name: 'v1-place-ru', url: SITE + '/api/v1/places/' + encodeURIComponent(OPEN.id) + '?lang=ru' },
  { name: 'v1-search-et', url: SITE + '/api/v1/places?q=kohv&lang=et' },
  { name: 'v1-lists', url: SITE + '/api/v1/lists', db: true },
  { name: 'lists-page', url: SITE + '/lists', db: true },
  { name: 'profile-page', url: SITE + '/u/etibar', db: true },
  { name: 'blog', url: SITE + '/blog' },
  { name: 'privacy', url: SITE + '/privacy' },
  { name: 'rattatee', url: SITE + '/rattatee' },
  { name: 'azeri', url: SITE + '/azeri' },
  { name: 'azeri-api', url: SITE + '/api/azeri?lang=az' },
  { name: 'flashcard-page', url: FLASH + '/' },
  { name: 'flashcard-deck', url: SITE + '/flashcard?d=' + encodeURIComponent(A_DECK.id || '') },
  { name: 'flashcard-api', url: SITE + '/api/v1/flashcard?lang=en' },
  { name: 'flashcard-api-deck', url: SITE + '/api/v1/flashcard?lang=en&deck=' + encodeURIComponent(A_DECK.id || '') },
  { name: 'ask', url: SITE + '/api/v1/ask', init: json({ q: 'somewhere for coffee', lang: 'fi' }) },
  { name: 'gone-410', url: SITE + '/api/places' },
  { name: 'not-the-site', url: SITE + '/docs/handbook.md' }
];

const stores = new Map();


/* =============================================================== parent */

async function parent() {
  const only = value('--only');
  const profile = value('--profile');
  const chosen = SCENARIOS.filter((s) => (profile ? s.name === profile : !only || s.name.includes(only)));
  if (!chosen.length) {
    console.error('No route called ' + (profile || only) + '. They are: ' + SCENARIOS.map((s) => s.name).join(', '));
    process.exit(1);
  }
  const scratch = mkdtempSync(join(tmpdir(), 'cpuperf-'));
  const rows = [];
  let startup = null;
  try {
    for (const s of chosen) {
      const colo = join(scratch, s.name + '.json');
      if (profile) {
        /* --cached: the request a fresh isolate makes with the colo's copy
           waiting, which needs a cold request first to have put it there. */
        if (flag('--cached')) run(s.name, colo, 'cold');
        console.log(run(s.name, colo, flag('--cached') ? 'profile-colo' : 'profile').report);
        return;
      }
      if (flag('--answers')) {
        const a = run(s.name, colo, 'cold');
        const b = run(s.name, colo, 'colo');
        console.log(s.name.padEnd(20) + String(a.status).padEnd(5) + a.answer + '  ' + b.answer);
        continue;
      }
      /* Each state is a fresh process, so each is asked RUNS times and the
         median kept: one cold isolate on a busy machine is a third either
         side of the next. */
      const colds = [];
      const warms = [];
      for (let i = 0; i < RUNS; i++) colds.push(run(s.name, colo, 'cold'));
      for (let i = 0; i < RUNS; i++) warms.push(run(s.name, colo, 'colo'));
      const mid = (list, key) => list.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(list.length / 2)];
      startup = startup == null ? mid(colds, 'startup') : startup;
      rows.push({
        name: s.name, status: colds[0].status, db: !!s.db,
        cold: mid(colds, 'cpu'), colo: mid(warms, 'cpu'), warm: mid(warms, 'warm'),
        error: colds[0].error || warms[0].error || null
      });
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }

  if (flag('--answers')) return;
  if (flag('--json')) { console.log(JSON.stringify({ startup, budget: BUDGET, rows }, null, 2)); return; }

  const pad = (s, n) => String(s).padEnd(n);
  const num = (ms) => (ms == null ? '—' : ms.toFixed(1)).padStart(7) + (ms > BUDGET ? ' !' : '  ');
  console.log('CPU per request in ms, this machine; ! is over the Free plan\'s ' + BUDGET + ' ms.\n');
  console.log(pad('route', 20) + pad('status', 8) + '   cold     colo     warm');
  for (const r of rows.sort((a, b) => b.cold - a.cold)) {
    console.log(pad(r.name, 20) + pad(r.status, 8) + num(r.cold) + num(r.colo) + num(r.warm) +
      (r.db ? '  reads rows this copy lacks' : '') + (r.error ? '  ' + r.error : ''));
  }
  console.log('\nStartup, every module evaluated once per isolate: ' + startup.toFixed(1) + ' ms (limited apart, not per request).');
  console.log('cold: new isolate, empty colo cache.  colo: new isolate, colo cache warm.  Each the median of ' + RUNS + ' isolates.');
  console.log('warm: the same isolate asked again, the median of ' + WARM_RUNS + '.');
}

function run(name, colo, phase) {
  const out = spawnSync(process.execPath,
    ['--no-warnings', SELF, '--child', name, '--colo', colo, '--phase', phase, '--root', ROOT],
    { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (out.status !== 0) throw new Error(name + ' (' + phase + ') failed:\n' + out.stderr);
  return JSON.parse(out.stdout.trim().split('\n').pop());
}

/* ================================================================ child
 * One isolate: this process. Everything a Worker has that Node has not is a
 * stand-in below, and each stand-in adds the CPU it spends to `outside`,
 * which is taken off the request's count.
 */

let outside = 0;
/* Wall time, not process.threadCpuUsage(): the kernel counts thread CPU in
   ticks of four milliseconds, too coarse for a ten-millisecond budget. Every
   stand-in answers at once and does its work synchronously, so a request
   here never waits on anything, and the wall clock between its first line
   and its last is CPU — the stand-ins' share taken off by offTheBill(). */
const cpu = () => performance.now();
function offTheBill(fn) {
  const t = cpu();
  try { return fn(); } finally { outside += cpu() - t; }
}

async function child(name, coloFile, phase) {
  const scenario = SCENARIOS.find((s) => s.name === name);
  const env = makeEnv();
  installCaches((phase === 'colo' || phase === 'profile-colo') && existsSync(coloFile) ? JSON.parse(readFileSync(coloFile, 'utf8')) : {});
  installFetch();

  await warmNode();
  const t0 = cpu();
  const routes = await loadRoutes();
  const startup = cpu() - t0;

  const ask = () => serve(routes, env, scenario);

  let session = null;
  if (phase.startsWith('profile')) {
    const inspector = await import('node:inspector/promises');
    session = new inspector.Session();
    session.connect();
    await session.post('Profiler.enable');
    await session.post('Profiler.setSamplingInterval', { interval: 50 });
    await session.post('Profiler.start');
  }

  const first = await measure(ask);

  if (session) {
    const { profile } = await session.post('Profiler.stop');
    console.log(JSON.stringify({ report: report(profile, first) }));
    return;
  }

  let warm = null;
  if (phase === 'colo') {
    const runs = [];
    for (let i = 0; i < WARM_RUNS; i++) runs.push((await measure(ask)).cpu);
    runs.sort((a, b) => a - b);
    warm = runs[Math.floor(runs.length / 2)];
  } else {
    writeFileSync(coloFile, JSON.stringify(dumpCaches()));
  }
  console.log(JSON.stringify({ cpu: first.cpu, status: first.status, error: first.error, answer: first.answer, startup, warm }));
}

async function measure(ask) {
  outside = 0;
  const t = cpu();
  let status = 0;
  let error = null;
  let body = new ArrayBuffer(0);
  try {
    const { res, later } = await ask();
    body = await res.arrayBuffer();
    await Promise.allSettled(later);
    status = res.status;
  } catch (e) {
    error = String(e && e.message || e).split('\n')[0];
  }
  const spent = cpu() - t - outside;
  const answer = createHash('sha1').update(String(status)).update(Buffer.from(body)).digest('hex').slice(0, 12);
  return { cpu: spent, status, error, answer };
}

/* Node's Request, Response, URL, streams and WebCrypto are JavaScript of its
   own, loaded and compiled the first time each is used; the Workers runtime's
   are native and are not. So each is used once before anything is measured,
   on nothing of the site's — otherwise every route's cold figure carries
   some fifteen milliseconds that are Node's alone. */
async function warmNode() {
  for (let i = 0; i < 3; i++) {
    const req = new Request('https://example.com/a?b=c', { method: 'POST', body: '{"a":1}', headers: { 'content-type': 'application/json', cookie: 'x=y' } });
    await req.clone().json();
    await req.text();
    const res = new Response('<p>x</p>', { status: 200, headers: { etag: '"1"' } });
    new Response(res.body, res).headers.set('x', 'y');
    await res.clone().text();
    await new Response(new Uint8Array([1, 2])).arrayBuffer();
    await new Response('{"a":[1]}').json();
    Response.redirect('https://example.com/', 301);
    new URL('/x', 'https://example.com').searchParams.get('a');
    new TextEncoder().encode('x');
    new TextDecoder().decode(new Uint8Array([120]));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('k'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('x'));
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode('x'));
    crypto.getRandomValues(new Uint8Array(8));
    crypto.randomUUID();
    new Intl.Collator('en').compare('a', 'b');
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tallinn' }).format(new Date());
    'a'.localeCompare('b');
    btoa('x'); atob('eA==');
    structuredClone({ a: 1 });
  }
}

/* ------------------------------------------------------- the file router
 * Pages' own rules, as much of them as this site uses: a file is a route at
 * its path, index.js is its directory, [name].js one segment, [[path]].js
 * the rest; an underscore file is a module; a static segment beats a
 * parameter, a parameter beats the rest. onRequest<Method> before onRequest.
 */
async function loadRoutes() {
  const middleware = await import(pathToFileURL(join(ROOT, 'functions', '_middleware.js')).href);
  const routes = [];
  const walk = async (dir) => {
    for (const entry of readdirSync(dir).sort()) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) { await walk(path); continue; }
      if (!entry.endsWith('.js') || entry.startsWith('_')) continue;
      const parts = relative(join(ROOT, 'functions'), path).split(sep);
      parts[parts.length - 1] = parts[parts.length - 1].replace(/\.js$/, '');
      if (parts[parts.length - 1] === 'index') parts.pop();
      const mod = await import(pathToFileURL(path).href);
      routes.push({ parts, mod, rank: parts.map((p) => (p.startsWith('[[') ? 2 : p.startsWith('[') ? 1 : 0)) });
    }
  };
  await walk(join(ROOT, 'functions'));
  /* Every other module of the bundle, so startup is the whole bundle's. */
  for (const file of allModules(join(ROOT, 'functions'))) await import(pathToFileURL(file).href);
  return { middleware: middleware.onRequest, routes };
}

function allModules(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? allModules(path) : entry.endsWith('.js') ? [path] : [];
  });
}

function match(routes, pathname, method) {
  const segs = pathname.split('/').filter(Boolean);
  const found = [];
  for (const r of routes) {
    const params = {};
    let ok = true;
    let i = 0;
    for (const p of r.parts) {
      if (p.startsWith('[[')) { params[p.slice(2, -2)] = segs.slice(i); i = segs.length; break; }
      if (i >= segs.length) { ok = false; break; }
      if (p.startsWith('[')) params[p.slice(1, -1)] = segs[i];
      else if (p !== segs[i]) { ok = false; break; }
      i++;
    }
    if (!ok || i !== segs.length) continue;
    const handler = r.mod['onRequest' + method[0] + method.slice(1).toLowerCase()] || r.mod.onRequest;
    if (handler) found.push({ r, params, handler });
  }
  found.sort((a, b) => {
    for (let i = 0; i < Math.max(a.r.rank.length, b.r.rank.length); i++) {
      const d = (a.r.rank[i] ?? -1) - (b.r.rank[i] ?? -1);
      if (d) return d;
    }
    return b.r.parts.length - a.r.parts.length;
  });
  return found[0] || null;
}

async function serve({ middleware, routes }, env, scenario) {
  const request = new Request(scenario.url, scenario.init);
  const later = [];
  const url = new URL(request.url);
  const hit = match(routes, url.pathname, request.method);
  const context = {
    request, env, params: hit ? hit.params : {}, data: {},
    waitUntil: (p) => { later.push(p); },
    passThroughOnException: () => {},
    next: (input) => {
      const req = input ? (typeof input === 'string' ? new Request(new URL(input, request.url), request) : input) : request;
      return hit ? hit.handler({ ...context, request: req, next: () => env.ASSETS.fetch(req) }) : env.ASSETS.fetch(req);
    }
  };
  return { res: await middleware(context), later };
}

/* ------------------------------------------------------- the stand-ins */

function makeEnv() {
  return {
    ENVIRONMENT: 'production', ADMINS: '', RIDER: '', SAVE_SALT: 'cpuperf',
    DB: makeD1(), ASSETS: makeAssets(),
    AI: { run: async () => { throw new Error('no AI here'); } }
  };
}

/* The asset server: a file of this checkout at its address, /x for x.html,
   /dir/ for its index.html, and 404.html for anything else. */
function makeAssets() {
  const file = (pathname) => {
    let p = join(ROOT, decodeURIComponent(pathname));
    if (pathname.endsWith('/')) p = join(p, 'index.html');
    if (existsSync(p) && statSync(p).isFile()) return p;
    if (existsSync(p + '.html')) return p + '.html';
    return null;
  };
  return {
    fetch: async (input) => {
      const url = new URL(typeof input === 'string' ? input : input.url);
      return offTheBill(() => {
        const p = file(url.pathname);
        const type = p && p.endsWith('.html') ? 'text/html; charset=utf-8'
          : p && p.endsWith('.json') ? 'application/json' : 'application/octet-stream';
        const body = readFileSync(p || join(ROOT, '404.html'));
        const tag = '"' + statSync(p || join(ROOT, '404.html')).size.toString(16) + '"';
        return new Response(body, { status: p ? 200 : 404, headers: { 'content-type': type, etag: tag } });
      });
    }
  };
}

/* D1 over a copy of db/schema.sql holding the Google directory and its lists
   as db/google-venues.sql and db/google-lists.sql have them — the 1,113
   venues /api/v1/find searches — and no member's rows. The SQL runs
   here, but its CPU is D1's in production and is taken off the bill. */
function makeD1() {
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  const db = new DatabaseSync(':memory:');
  for (const file of ['schema.sql', 'google-venues.sql', 'google-lists.sql']) {
    const sql = readFileSync(join(ROOT, 'db', file), 'utf8');
    try { db.exec(sql); } catch (e) {
      for (const stmt of sql.split(/;\s*\n/)) { try { db.exec(stmt); } catch (e2) { /* a statement this SQLite cannot take */ } }
    }
  }
  /* db/google-venues.sql stamps Google's two marks with the moment it was
     loaded, which here is a new moment for every isolate; in production
     every isolate reads the same marks. So they are pinned, or nothing kept
     in the colo under them — the roll /api/v1/find keeps — could ever be
     found by the next isolate. */
  db.exec("UPDATE meta SET value = '1' WHERE key IN ('venues_at', 'venues_all_at')");
  const clean = (a) => a.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v));
  const statement = (sql, bound = []) => ({
    bind: (...a) => statement(sql, clean(a)),
    all: async () => offTheBill(() => ({ results: db.prepare(sql).all(...bound), success: true, meta: { rows_read: 0 } })),
    first: async (col) => offTheBill(() => {
      const row = db.prepare(sql).get(...bound) || null;
      return col && row ? row[col] ?? null : row;
    }),
    run: async () => offTheBill(() => { db.prepare(sql).run(...bound); return { success: true, meta: { changes: 0 } }; }),
    raw: async () => offTheBill(() => db.prepare(sql).all(...bound).map((r) => Object.values(r)))
  });
  return {
    prepare: (sql) => statement(sql),
    batch: async (stmts) => { const out = []; for (const s of stmts) out.push(await s.all()); return out; },
    exec: async (sql) => offTheBill(() => { db.exec(sql); return { count: 1 }; })
  };
}

/* The Cache API, in memory, written out between the cold run and the colo
   run so the second isolate finds what the first one kept. */
function installCaches(saved) {
  for (const [name, entries] of Object.entries(saved)) {
    stores.set(name, new Map(Object.entries(entries)));
  }
  const open = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    const key = (req) => (typeof req === 'string' ? req : req.url);
    return {
      match: async (req) => offTheBill(() => {
        const e = m.get(key(req));
        return e ? new Response(Buffer.from(e.body, 'base64'), { status: e.status, headers: e.headers }) : undefined;
      }),
      put: async (req, res) => {
        const body = Buffer.from(await res.arrayBuffer());
        offTheBill(() => m.set(key(req), { status: res.status, headers: [...res.headers], body: body.toString('base64') }));
      },
      delete: async (req) => offTheBill(() => m.delete(key(req)))
    };
  };
  globalThis.caches = { default: open('default'), open: async (name) => open(name) };
}
function dumpCaches() {
  const out = {};
  for (const [name, m] of stores) out[name] = Object.fromEntries(m);
  return out;
}

/* The internet: nobody answers, at once. */
function installFetch() {
  globalThis.fetch = async () => offTheBill(() => new Response('{"error":"offline"}', { status: 503, headers: { 'content-type': 'application/json' } }));
}

/* ------------------------------------------------------------- --profile
 * The cold request's samples, by function: self time, where the CPU actually
 * went, and the file and line, with the stand-ins' own frames left out so the
 * list is the site's code and what it calls into. */
function report(profile, first) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const dt = new Map();
  for (let i = 0; i < profile.samples.length; i++) {
    dt.set(profile.samples[i], (dt.get(profile.samples[i]) || 0) + (profile.timeDeltas[i] || 0) / 1000);
  }
  const self = new Map();
  let total = 0;
  for (const [id, ms] of dt) {
    const f = byId.get(id).callFrame;
    if (f.functionName === '(idle)' || f.functionName === '(program)' || f.url === 'node:inspector') continue;
    const where = f.url ? relative(ROOT, fileURLToPath(f.url.startsWith('file:') ? f.url : pathToFileURL(f.url))) + ':' + (f.lineNumber + 1) : '(native)';
    const label = (f.functionName || '(anonymous)') + '  ' + where;
    self.set(label, (self.get(label) || 0) + ms);
    total += ms;
  }
  const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 25);
  return 'The request: ' + first.cpu.toFixed(1) + ' ms of CPU on the bill, status ' + first.status +
    (first.error ? ', ' + first.error : '') + '.\nSampled self time (wall, the stand-ins included), top 25 of ' +
    total.toFixed(1) + ' ms:\n\n' +
    top.map(([label, ms]) => ms.toFixed(2).padStart(8) + ' ms  ' + label).join('\n');
}

if (flag('--child')) await child(value('--child'), value('--colo'), value('--phase'));
else await parent();
