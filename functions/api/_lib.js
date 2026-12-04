/**
 * Tallinn Tastebuds — the pieces every API route needs.
 *
 * Underscore-prefixed files under functions/ are not routed, so this is a
 * module and never an endpoint. Everything here is shared by the routes under
 * functions/api/ — the answer shape, the session and how one is opened, which
 * database this is, the two rolls of places, the site's own words, and the
 * move that carries a browser's saves onto the account somebody has just
 * signed in to (two routes do that now: ./account.js and ./google.js). The
 * page routes a directory up reach in here too, for a session, for the
 * database check and for the map's places: functions/list/[id].js,
 * functions/u/[name].js, functions/lists/index.js and functions/index.js —
 * and the public API, which is not a page but reads the map's places, the
 * box around Tallinn, the folding and the distance from here rather than
 * keeping copies. Four things at the bottom hold a
 * value between requests — which database this deployment is holding, the
 * places on the map, the catalogue a list draws from, and the data files
 * read as they are — and all four are caches of something that only a
 * deploy changes, kept per isolate and re-asked every five minutes. Nothing
 * else here remembers anything.
 */

export function json(body, status, maxAge) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': maxAge ? 'public, max-age=' + maxAge : 'no-store'
    }
  });
}

/* An owner-only answer that the colo may keep and the browser may not. The
   Cache API stores nothing marked private, so the copy put in the colo is
   built public with a maxAge; this is the same body on its way to the
   browser, told `private, no-store` so nothing in between can pass it on.
   The four routes under /api/admin/ that cache do this, and it lived in
   each of them until the third. */
export function privately(res) {
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'private, no-store');
  return out;
}

/* The owner's four pages that read the counts — /admin/stats, /visitors,
   /found and /flows — are worked out once a UTC day per colo and held until
   midnight: the owner reads them to see how the site is used, not to watch
   it move, and said so on 2026-11-21. ownersDay() puts the date in the
   route's cache key, so the first open after midnight is the day's one
   read and the copy only has to outlast its day, OWNERS_TTL. The answer
   carries `asOf`, when it was worked out, which assets/counted.js turns into
   the line under each page's chips. Before, it was five minutes, and every
   open past them read the tables again. */
export const OWNERS_TTL = 86400;

export function ownersDay(url) {
  url.searchParams.set('day', new Date().toISOString().slice(0, 10));
  return new Request(url.toString());
}

/* A hash of the answer itself, so the tag changes when and only when the
   answer does. No version column to keep in step with anything. Weak,
   because what leaves the colo is compressed on the way out and a strong tag
   would be claiming the bytes are the bytes. /api/v1/saves tags its counts with
   it and functions/index.js the map; it lived in saves.js until the second. */
export async function weakTag(body) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(body));
  return 'W/"' + hex(digest).slice(0, 16) + '"';
}

/* The answer, or a 304 with nothing in it when the browser already holds the
   copy its If-None-Match names. Only the tag and the cache rule ride on the
   304: they are what a browser updates on one, and the rest it already has. */
export function withNotModified(request, res) {
  const tag = res.headers.get('etag');
  if (tag && request.headers.get('if-none-match') === tag) {
    return new Response(null, {
      status: 304,
      headers: { etag: tag, 'cache-control': res.headers.get('cache-control') }
    });
  }
  return res;
}

export function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || '';
}

export function hex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomHex(bytes) {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return hex(b.buffer);
}

export async function sha256Hex(text) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

/* HMAC-SHA256 under a secret out of the Pages environment, as hex. Two things
   here want exactly this and neither wants it for the same reason: a
   fingerprint is a value that must not be reversible, and a sealed cookie is
   a value that must not be forgeable. Both are one key and one message, so
   the WebCrypto dance is written once. */
export async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

/* One-way and salted with a secret that lives in the Pages environment. The
   raw address never reaches the database, so a copy of a table tells nobody
   where anybody was. */
export async function fingerprint(secret, ip, ua) {
  return hmacHex(secret, ip + '|' + ua);
}

/* The privacy page promises the fingerprint "is cleared once it is no longer
   needed", and for a while nothing cleared it: the saves, the feedback and
   the flashcard reports each kept theirs for as long as the row lived.
   login_fails and view_seen were always swept; these three were not. The
   notes under a game of chess were a fourth until the owner took the page
   out on 2026-11-26.

   How long each one is needed is how far back its cap looks:

     - the feedback is capped per hour, so a day is the hour with room to
       spare;
     - a save and a flashcard report also use it to count one network once —
       PER_PLACE_CAP saves of a place, one report of a card — so those keep it
       for a month. Past that the same network can save the place or report the
       card again, which is the trade: a month of a stranger's fingerprint
       against a count that can be nudged by one, once a month.

   The column is NOT NULL in all three, so cleared is an empty string rather
   than NULL, which no fingerprint can equal — hmacHex is always sixty-four
   hex characters, and that is also how a row still holding one is told apart.
   flashcard_reports has the fingerprint in its primary key, so two cleared
   reports of the same card would be one key; each gets '#' and its rowid
   instead, unique and about nobody.

   Called after the answer from each of the three routes' writes, and it never
   throws. Three statements run apart rather than as one batch(), which is one
   transaction: a table not applied yet fails its own statement and leaves the
   other two to land. Each touches only the rows that have aged past their
   window since the last run, so it is a read and a handful of writes. */
const FINGERPRINT_DAY = 24 * 60 * 60 * 1000;
const FINGERPRINT_MONTH = 30 * FINGERPRINT_DAY;

const FORGET = [
  ['feedback', "''", 'created_at', FINGERPRINT_DAY],
  ['saves', "''", 'created_at', FINGERPRINT_MONTH],
  ['flashcard_reports', "'#' || rowid", 'created_at', FINGERPRINT_MONTH]
];

export function forgetFingerprints(env) {
  const now = Date.now();
  return Promise.all(FORGET.map(([table, cleared, at, keep]) =>
    env.DB
      .prepare(`UPDATE ${table} SET ip_hash = ${cleared} WHERE length(ip_hash) = 64 AND ${at} < ?`)
      .bind(now - keep)
      .run()
      .catch(() => {})
  ));
}

/* ------------------------------------------------------------- passwords
 * PBKDF2-HMAC-SHA256 through WebCrypto, which is what a Worker has: there is
 * no bcrypt or argon2 in this runtime without shipping WASM, and PBKDF2 is
 * the standard, well-reviewed thing that is already here.
 *
 * The iteration count is stored on the row rather than baked in, so it can be
 * raised later and old rows re-hashed on their next successful sign-in
 * without a migration.
 *
 * ON THE NUMBER, WHICH IS A COMPROMISE AND SHOULD BE READ AS ONE
 *
 * The ceiling here is not security, it is Cloudflare's CPU budget. The
 * Workers free plan allows 10ms per request, and PBKDF2-SHA256 measured on a
 * comparable machine costs roughly:
 *
 *     10,000 iterations    ~5ms     fits
 *     50,000               ~25ms    over
 *    100,000               ~49ms    over
 *    210,000 (OWASP)      ~112ms    far over
 *
 * So the default is 10,000: the most that reliably fits, and well below what
 * anybody would recommend in the abstract. What it protects is a username and
 * a list of restaurants — no email, no address, no payment — and it is the
 * difference between a leaked table being readable and being work, not a
 * claim to be proof against a serious attacker.
 *
 * It is deliberately not a constant. Set PW_ITERATIONS in the Pages project
 * to raise it — on the paid plan, where the budget is 30 seconds rather than
 * 10 milliseconds, 210,000 is the number to use. Existing accounts are not
 * stranded by that: each row carries the count its own hash was made with, so
 * old passwords keep verifying, and the sign-in path re-derives a row that is
 * behind the current setting the next time its owner signs in successfully.
 */
const PW_DEFAULT_ITERATIONS = 10000;
const PW_MAX_ITERATIONS = 600000;

export function pwIterations(env) {
  const asked = parseInt((env && env.PW_ITERATIONS) || '', 10);
  if (!asked || asked < 1000) return PW_DEFAULT_ITERATIONS;
  return Math.min(asked, PW_MAX_ITERATIONS);
}

export async function derivePassword(password, saltHex, iterations) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']
  );
  const salt = new Uint8Array(saltHex.match(/.{2}/g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' },
    key,
    256
  );
  return hex(bits);
}

/* Compares in time that does not depend on where the first difference is, so
   the comparison itself cannot be used to learn the hash one byte at a time. */
export function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/* -------------------------------------------------------------- sessions
 * The cookie carries a random token; the database stores only its SHA-256.
 * A leaked copy of the sessions table is then a list of hashes and not a
 * drawer full of working keys.
 *
 * Server-set and HttpOnly for two reasons. Page scripts cannot read it, so
 * nothing on the page can leak somebody's session — and Safari's seven-day
 * cap on script-written storage does not apply to a cookie the server set,
 * which is the difference between a sign-in lasting a week and lasting a
 * year on an iPhone.
 */
export const SESSION_COOKIE = 'ttb_s';
export const SESSION_DAYS = 365;

/* The site is two hostnames — tallinntastebuds.ee and the flashcards
   subdomain under it — and a cookie set without a Domain is a cookie for the
   one host that set it. So signing in on the map would have been signing in on
   the map only, and the subdomain would have asked for the password again on a site the same person was already signed in
   to.
 *
   Scoping it to the domain is what makes one account cover all of them. It is
   not free: every subdomain of tallinntastebuds.ee receives this cookie, so
   nothing may be hosted under one that should not hold a session token. There
   is one subdomain and this file is where to come back to before there is a
   second.
 *
   Only where the domain is actually ours. A preview deployment answers at
   <branch>.tallinntastebuds.pages.dev, and a Set-Cookie naming another
   registrable domain is dropped by the browser outright — the sign-in would
   appear to work and the next request would arrive signed out. So the host is
   read from the request rather than assumed, and anything that is not the
   live domain or a subdomain of it gets the host-only cookie it always had.
 *
   This block arrived for splitwise, the bill-splitting subdomain, and stayed
   when splitwise was taken out because the flashcards sign people in by it
   too. It goes when the last subdomain goes,
   and then it is the SESSION_DOMAIN constant, the two lines that read it, the
   third parameter and the second Set-Cookie in the logout branch of
   account.js — and sessionCookie(token, days) is back to what it was.
   ownerCookie() in ./_admin.js reads it too, so the owner's browser is
   left out of the count on the subdomains as well, and keeps reading it
   after the last subdomain goes. */
export const SESSION_DOMAIN = 'tallinntastebuds.ee';

/* `request` may be null, which asks for the host-only cookie whatever the
   host is. Only signing out passes null, to clear the cookie a session made
   before this was domain-scoped as well as the one it makes now. */
export function sessionCookie(token, days, request) {
  const host = request ? new URL(request.url).hostname : '';
  const ours = host === SESSION_DOMAIN || host.endsWith('.' + SESSION_DOMAIN);

  const parts = [
    SESSION_COOKIE + '=' + (token || ''),
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    'Max-Age=' + (token ? days * 86400 : 0)
  ];
  if (ours) parts.push('Domain=' + SESSION_DOMAIN);
  return parts.join('; ');
}

/* A new session for an account, and the token to put in the cookie. Five
   places mint one — creating an account, signing in to one, coming back from
   Google, the iPhone app presenting the ticket its own Google trip ended in,
   and the app's Sign in with Apple — and all five do exactly this. The
   sixth, a password change, deliberately does not use it: there the insert has to be in the same batch
   as the delete that clears the old sessions, or a change could leave an
   account with none.

   The token goes to the browser and only its SHA-256 is stored, which is the
   whole argument for the sessions table looking the way it does. */
export async function openSession(env, userId) {
  const token = randomHex(32);
  await env.DB
    .prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, Date.now(), Date.now() + SESSION_DAYS * 86400000)
    .run();
  return token;
}

export function readCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const at = part.indexOf('=');
    if (at === -1) continue;
    if (part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return '';
}

/* Every session token the browser sent, in the order it sent them, shaped
   ones only and at most two.
 *
   There can be two because the cookie changed scope under people: a browser
   that signed in before sessionCookie() named a Domain holds a host-only
   `ttb_s`, and signing in again since has given it a domain-scoped one beside
   it, same name. Both are sent, and the browser sends the older first. That
   older one is usually dead — a password change deletes every session and
   sets only the new cookie, a Sign out on the subdomain could never clear it —
   and reading only the first `ttb_s`, as this did, answered "signed out" with
   a good session sitting right behind it in the same header. The owner saw
   that as a 404 on every page under /admin/. Two is the most the two scopes
   can make, so the cap costs nobody anything and keeps a header stuffed with
   copies from turning into that many reads. */
export function sessionTokens(request) {
  const raw = request.headers.get('Cookie') || '';
  const out = [];
  for (const part of raw.split(';')) {
    const at = part.indexOf('=');
    if (at === -1 || part.slice(0, at).trim() !== SESSION_COOKIE) continue;
    const token = part.slice(at + 1).trim();
    if (/^[0-9a-f]{64}$/.test(token) && !out.includes(token)) out.push(token);
    if (out.length === 2) break;
  }
  return out;
}

/* Who is signed in, or null. Every route that can act on somebody's behalf
   goes through this and nothing else — there is no other way to become a
   user in this codebase. The first token that names a live session wins;
   sessionTokens() above says why there may be more than one to try. */
export async function sessionUser(request, env) {
  for (const token of sessionTokens(request)) {
    const row = await env.DB
      .prepare(
        'SELECT u.id AS id, u.username AS username, s.expires_at AS expires_at ' +
        'FROM sessions s JOIN users u ON u.id = s.user_id ' +
        'WHERE s.token_hash = ?'
      )
      .bind(await sha256Hex(token))
      .first();

    if (row && row.expires_at >= Date.now()) return { id: row.id, username: row.username };
  }
  return null;
}

/* ------------------------------------------------- which database is this
 * The preview deployments and the live site run the same code against two
 * different D1 databases — `tallinntastebuds-preview` and `tallinntastebuds`
 * — and wrangler.toml is what keeps them apart. This is what notices when it
 * has not.
 *
 * Two halves have to agree. The deployment carries an ENVIRONMENT variable
 * out of wrangler.toml, saying which half of the split it belongs to; the
 * database carries a meta row saying which one it was stamped as. A preview
 * holding the live database disagrees with it, and this shuts the API down
 * rather than let a save pressed while checking a change land in the live
 * counts — the counts simply do not appear, which is a state the site already
 * handles, instead of a test row nobody can pick out of the table afterwards.
 *
 * It only ever blocks a disagreement. An unstamped database, or a deployment
 * with no ENVIRONMENT set, means the check cannot tell what it is looking at,
 * and refusing to run on a missing row would be a worse failure than the one
 * this guards against.
 *
 * One read per isolate rather than one per request: the answer is a property
 * of the binding, which cannot change under a running isolate, and the five
 * minutes are only so a database restamped by hand is picked up without a
 * redeploy.
 */
let stamp = null;
let stampAt = 0;

export async function wrongDatabase(env) {
  const expected = env.ENVIRONMENT || '';
  if (!env.DB || !expected) return false;

  if (stamp === null || Date.now() - stampAt > 300000) {
    try {
      const row = await env.DB
        .prepare("SELECT value FROM meta WHERE key = 'environment'")
        .first();
      stamp = row && typeof row.value === 'string' ? row.value : '';
    } catch (e) {
      /* No meta table at all: a database from before the split. Unknowable,
         so not blocked — and re-asked in five minutes rather than never, so
         applying db/schema.sql to it is enough to switch the check on. */
      stamp = '';
    }
    stampAt = Date.now();
  }

  return stamp !== '' && stamp !== expected;
}

/* ---------------------------------------------------------------- places
 * The map's own places, kept for five minutes per isolate. They come from the
 * deployed data/map.json rather than a copy in here, so adding a place to the
 * map is all it takes for saving to work on it.
 *
 * data/map.json is data/restaurants.json without the write-ups, which
 * tools/languages.mjs writes beside one file per language. It was
 * data/restaurants.json whole until 2026-12-02: 234 KB, 205 of them the
 * write-ups in eleven languages, parsed by every fresh isolate behind the
 * report every page sends, a save, Discover and the map's colo check, none of
 * which prints a word of them. 36 KB now. The four routes that print a
 * write-up ask placesIn() below for the one language they print.
 *
 * Two shapes of the same fetch, because two callers want different halves of
 * it and neither should cost a second request. /api/v1/saves and /api/v1/me/lists ask
 * only "is this a real id", which is the Set; Discover and the owner's
 * ranking want the places, which is the array. The array is what is read,
 * and the Set is built from it once beside it.
 */
let mapped = null;
let known = null;
let knownAt = 0;

/* A file out of the deployment, by path, as the response it comes in: read
   through the ASSETS binding where there is one, and over the network under
   a dev server without it. Throws where the file is not there. */
export async function deployed(context, path) {
  const url = new URL(path, context.request.url);
  const res = context.env.ASSETS
    ? await context.env.ASSETS.fetch(new Request(url.toString()))
    : await fetch(url.toString());
  if (!res.ok) throw new Error(path + ' unreadable: ' + res.status);
  return res;
}

export async function mapPlaces(context) {
  if (mapped && Date.now() - knownAt < 300000) return mapped;
  mapped = await (await deployed(context, '/data/map.json')).json();
  known = new Set(mapped.map((p) => p.id));
  knownAt = Date.now();
  return mapped;
}

/* The map's places with their write-ups, as data/restaurants.json carries
 * them — `blurb` by language — but in two languages and not eleven: `lang`
 * and English, out of data/lang/<code>.json, whose `blurbs` are each place's
 * write-up in that language or the next in BLURB_FALLBACK in
 * tools/languages.mjs. English beside it because a search in Estonian still
 * finds a word of the English write-up (haystack() in ../_public.js), and
 * because every reader says `blurb[lang] || blurb.en`. A language file that
 * cannot be read is a place with fewer write-ups, never an error. Kept per
 * isolate and language until the places or either file is read again. For
 * the map's page, the public API and /api/v1/ask.
 */
const blurbed = new Map();

export async function placesIn(context, lang) {
  const places = await mapPlaces(context);
  const codes = [...new Set([lang, DEFAULT_LANG])].filter((code) => LANG_TAG.test(String(code || '')));
  const files = await Promise.all(codes.map((code) => dataFile(context, '/data/lang/' + code + '.json').catch(() => null)));
  const key = codes.join(',');
  const kept = blurbed.get(key);
  if (kept && kept.places === places && kept.files.every((file, i) => file === files[i])) return kept.out;
  const out = places.map((place) => {
    const blurb = {};
    codes.forEach((code, i) => {
      const said = files[i] && files[i].blurbs && files[i].blurbs[place.id];
      if (typeof said === 'string' && said) blurb[code] = said;
    });
    return Object.keys(blurb).length ? { ...place, blurb } : place;
  });
  blurbed.set(key, { places, files, out });
  return out;
}

export async function knownPlaces(context) {
  await mapPlaces(context);
  return known;
}

/* ---------------------------------------------------------------- Tallinn
 * The box a point has to fall inside to be one of ours: fourteen kilometres
 * each way from the middle, the owner's number since 2026-11-20 and the same
 * as the other three cities'. It takes in Pirita, Peetri, Viimsi as far up
 * the peninsula as Leppneeme, Tabasalu, Laagri, Saue, Jüri and Muuga; it
 * stops a kilometre or two short of Rohuneeme at the peninsula's tip, runs
 * through Maardu, and leaves Keila and Saku out. Until that day it was some
 * sixty kilometres, to Paldiski and past Kehra, so a ride kept from out
 * there is still in `rides` and still counted, and an installed Rattatee
 * that records one now is told `malformed` and lists it as not kept.
 *
 * It lives here rather than beside any of its users because there are
 * several: /api/v1/ask and the public API refuse a point to measure from
 * that is outside it, /api/v1/geocode asks Photon to look only inside it when
 * it is not told where the asker is, and it is the first of THE FOUR CITIES
 * below, which /api/v1/rides holds every point of a ride to.
 * Copies would be drifting copies, and the drift would show up as an address
 * the geocoder was happy to find and the save then refused.
 */
export const TALLINN = { lat: 59.437, lng: 24.7536, degLat: 0.126, degLng: 0.247 };

export function nearTallinn(lat, lng) {
  return Math.abs(lat - TALLINN.lat) <= TALLINN.degLat &&
    Math.abs(lng - TALLINN.lng) <= TALLINN.degLng;
}

/* ---------------------------------------------------------- the four cities
 * Where a ride may be recorded, routed and searched for, which since
 * 2026-11-20 is more than Tallinn: Rattatee records a ride anywhere, and the
 * owner asked for Tartu, Pärnu and Narva beside it, each with what lies
 * around it.
 *
 * Every box is fourteen kilometres each way from the middle, the owner's
 * number, Tallinn's — TALLINN above — included: 0.126 of a degree of
 * latitude, and 0.24 of longitude at 58.4 north or 0.247 at 59.4. Narva's
 * stops in the east at
 * the river, which is the border; fourteen kilometres west and north of the
 * middle is what takes in Narva-Jõesuu, asked for by name. North of the
 * town the river runs north-west to the sea, so a thin wedge of its far
 * bank is inside the rectangle all the same. A ride there would be counted
 * like any other; a rectangle cannot follow a river, and nothing here is
 * worth a polygon.
 *
 * No two boxes touch, so a point is in one city or in none, and cityOf()
 * says which. THE MAP IS STILL TALLINN'S: nearTallinn() is what /api/v1/ask,
 * the public API and the places roll measure "near" against, because
 * the places are Tallinn's.
 *
 * THE CITIES ARE WHERE A RIDE IS COUNTED, AND ONLY THAT. nearCity() is
 * /api/v1/rides' alone: a ride is some 320 rows written into ride_sections
 * down streets nobody has ridden, out of 100,000 a day, and four cities
 * fill their squares where a country would not. Finding a way and finding
 * an address write nothing, so those are held to whole countries —
 * COUNTRIES below.
 *
 * Rattatee restates the boxes, to drop a point outside them before it is
 * sent. Change one here, change it there.
 */
export const CITIES = [
  {
    id: 'tallinn', lat: TALLINN.lat, lng: TALLINN.lng,
    south: TALLINN.lat - TALLINN.degLat, north: TALLINN.lat + TALLINN.degLat,
    west: TALLINN.lng - TALLINN.degLng, east: TALLINN.lng + TALLINN.degLng
  },
  { id: 'tartu', lat: 58.378, lng: 26.729, south: 58.252, north: 58.504, west: 26.489, east: 26.969 },
  { id: 'parnu', lat: 58.3859, lng: 24.4971, south: 58.26, north: 58.512, west: 24.257, east: 24.737 },
  { id: 'narva', lat: 59.3772, lng: 28.1903, south: 59.251, north: 59.503, west: 27.943, east: 28.21 }
];

/* The city a point is in, or null. */
export function cityOf(lat, lng) {
  for (const city of CITIES) {
    if (lat >= city.south && lat <= city.north && lng >= city.west && lng <= city.east) return city;
  }
  return null;
}

export function nearCity(lat, lng) {
  return cityOf(lat, lng) !== null;
}

/* ------------------------------------------------------------------ Estonia
 * Where a way may be asked with a train or a bus in it, since the timetable
 * is Estonia's — functions/api/route.js — and the first of COUNTRIES below.
 * Until 2026-12-04 it was also the whole of where a way or an address could
 * be asked for.
 *
 * One rectangle, from the south of Võrumaa to the islands off the north
 * coast and from the west of Saaremaa to the Narva river. A country is not
 * a rectangle, so a strip of northern Latvia and of Russia east of Lake
 * Peipus is inside it, and a way asked for there is answered like any
 * other.
 */
export const ESTONIA = { south: 57.5, north: 59.7, west: 21.7, east: 28.21 };

export function inEstonia(lat, lng) {
  return lat >= ESTONIA.south && lat <= ESTONIA.north &&
    lng >= ESTONIA.west && lng <= ESTONIA.east;
}

/* ---------------------------------------------------------------- Countries
 * Where a way may be asked for and an address searched for: /api/v1/route,
 * /api/v1/geocode, a pin put on a list and a walk's check-in. Estonia since
 * 2026-11-20, and Finland, Latvia and Lithuania beside it since 2026-12-04,
 * when the owner asked for Rattatee to work there. A way and an address
 * write no row, a check-in writes none for where it was, and a pin is one
 * row under its account's own cap, which is why these may have four
 * countries when a counted ride has four cities.
 *
 * A COUNTRY IS A FEW RECTANGLES. One does for Estonia and for Latvia.
 * Lithuania is two, so that most of Kaliningrad's region, south of the
 * Nemunas, is outside it; Finland is five, stepped up its east side so
 * that Vyborg, St Petersburg and Sortavala are outside, and up its west so
 * that Umeå and Luleå are. Each is drawn a little wide of the border, which
 * a rectangle cannot follow: Sovetsk across the river from Panemunė,
 * Haparanda across the bridge from Tornio and the north of Norway above
 * Lapland are inside one, and a way asked for there is answered like any
 * other. What they are for is refusing Stockholm, Warsaw, Minsk, St
 * Petersburg and everywhere further, so the route is no use as a router
 * for the world on somebody else's server.
 *
 * NOT FROM ONE TO ANOTHER. A way is found inside one country: together()
 * is true of two points only where one country's rectangles hold both, so
 * Tallinn to Helsinki and Riga to Vilnius are refused as a point outside
 * always was. There is a sea or a day's ride between them, and no train or
 * ferry here to carry a bike across. Where two countries' rectangles lie
 * over each other — Valga and Valka, Šiauliai inside Latvia's — a way over
 * that border is found, since both ends are in one of them.
 *
 * The app restates none of this: it asks, and is answered or refused.
 */
export const COUNTRIES = [
  { id: 'ee', boxes: [ESTONIA] },
  { id: 'lv', boxes: [{ south: 55.67, north: 58.09, west: 20.9, east: 28.25 }] },
  {
    id: 'lt',
    boxes: [
      { south: 55.05, north: 56.46, west: 20.93, east: 26.85 },
      { south: 53.89, north: 55.05, west: 22.7, east: 26.1 }
    ]
  },
  {
    id: 'fi',
    boxes: [
      { south: 59.75, north: 61.0, west: 19.0, east: 27.9 },
      { south: 61.0, north: 62.0, west: 20.9, east: 30.2 },
      { south: 62.0, north: 64.0, west: 20.9, east: 31.6 },
      { south: 64.0, north: 68.0, west: 23.3, east: 30.6 },
      { south: 68.0, north: 70.1, west: 20.5, east: 29.4 }
    ]
  }
];

const inBox = (box, lat, lng) => lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east;

/* The countries whose rectangles hold a point: none, one, or two where
   they lie over each other. */
export function countriesAt(lat, lng) {
  return COUNTRIES.filter((country) => country.boxes.some((box) => inBox(box, lat, lng)));
}

export function inCountries(lat, lng) {
  return countriesAt(lat, lng).length > 0;
}

/* Whether two points, each { lat, lng }, are in one country together. */
export function together(a, b) {
  return countriesAt(a.lat, a.lng).some((country) => country.boxes.some((box) => inBox(box, b.lat, b.lng)));
}

/* Kilometres between two points as the crow flies, which is what a visitor
   is told they are: a rail yard or the bay can double the walk. /api/v1/ask
   measures a question's "near" with it and the public API orders a search
   by it. */
export function km(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

/* ---------------------------------------------------------------- words
 * Lowercased and with the accents taken off, and nothing else: "Põhja Konn"
 * and "pohja konn" are one string, "Пельменная" keeps every letter. It is
 * not fold() in /api/v1/find, which strips to a-z0-9 to ask whether two
 * names are one place; this has to leave words as words so a question can
 * land on one. The map's find bar folds the same way (fold() in
 * assets/app.js), and a Function cannot import from assets/, so this is the
 * server's copy: /api/v1/ask reads a question through it and the public API
 * a search.
 */
export function foldWords(value) {
  return String(value == null ? '' : value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/* ------------------------------------------------------------- catalogue
 * The other roll of places, and a wider one: data/places.json is the map plus
 * whatever came out of the Google Maps export, and it is what a list draws
 * from. Same five-minute cache per isolate, same reason — it changes when a
 * deploy changes it and not otherwise.
 *
 * A Map of whole entries rather than a Set of ids, because /api/v1/me/lists answers
 * with the address and the pin as well as the name: a shared list has to draw
 * completely for somebody who has never been here, and making that browser
 * fetch the entire catalogue to render ten rows would be a hundred kilobytes
 * for a page that needs a few hundred bytes of it.
 */
let roll = null;
let rollAt = 0;

export async function catalogue(context) {
  if (roll && Date.now() - rollAt < 300000) return roll;
  const places = await (await deployed(context, '/data/places.json')).json();
  roll = new Map(places.map((p) => [p.id, p]));
  rollAt = Date.now();
  return roll;
}

/* ------------------------------------------------------------ data files
 * A JSON file out of the deployment, by path, kept five minutes per isolate
 * the way the two rolls above are and for the same reason: it changes when a
 * deploy changes it and not otherwise. The two rolls keep their own readers
 * because each builds something beside the file — a Set of ids, a Map by id —
 * and this is for the files that are wanted as they are.
 *
 * functions/index.js reads data/taxonomy.json through it, for what to call a
 * kind of place in the language its address names. Nothing parses
 * data/ui.json whole any more: the map was the last reader, until 2026-12-02,
 * and paid for it on every fresh isolate — WHAT IT COSTS in its header. Every
 * Function that prints a string reads one language's file, through
 * languageIndex() and wordsIn() below, and every page reads the same — One
 * language at a time under Languages in docs/handbook.md.
 */
const files = new Map();

export async function dataFile(context, path) {
  const kept = files.get(path);
  if (kept && Date.now() - kept.at < 300000) return kept.value;
  const value = await (await deployed(context, path)).json();
  files.set(path, { value: value, at: Date.now() });
  return value;
}

/* ------------------------------------------------------- the languages
 * Every language the site speaks, each with its own name for itself:
 * data/lang/index.json, which tools/languages.mjs writes out of data/ui.json
 * beside one file per language. Eleven codes and eleven names, two hundred bytes,
 * read through the same five-minute cache every other data file is.
 *
 * Until October 2026 this was uiStrings(), data/ui.json whole — every string
 * in all eleven languages, 810 KB — read to answer which languages there are,
 * and in wordsFor() below to pick one block out of it. The pages had gone
 * over to the index and one file each by then (One language at a time under
 * Languages in docs/handbook.md); the Functions were the last readers of the whole
 * file, and on the flashcards a fresh isolate parsed it beside
 * data/decks.json, the two together most of the free plan's ten
 * milliseconds of CPU: measured in Node on an ordinary machine, 4.8 ms for
 * this file against 4.3 for the decks. The index and one language file are
 * under half a millisecond together.
 *
 * Three readers. wordsFor() below; functions/flashcard.js, which writes a
 * deck's head in the language the link carried and so has to ask whether the
 * site speaks it at all; and ./_visitors.js, which asks the same of every
 * language a visitor's report names.
 *
 * uiStrings() is also the record of how the site went down once, and the
 * record stays with its successor. It went out with the commit that wrote
 * wordsFor(), which read the same file for the other shape and looked like
 * the whole of what anybody wanted from it. Nothing failed: nothing in CI
 * loaded the Functions then, and the import a route still carried took the
 * entire deployment down rather than that one route — Pages bundles every
 * module under functions/ into one Worker, and an ES module resolves its
 * imports before any of it runs. tools/functions-check.mjs imports every one
 * of them now, in CI, and is what would have said so.
 *
 * Throws the way dataFile() throws, and every caller catches. */
export function languageIndex(context) {
  return dataFile(context, '/data/lang/index.json');
}

/* ------------------------------------------------------------- the words
 * The page's strings in one language, and which language that is.
 *
 * Four routes answer with the words the page will print rather than leaving
 * it to fetch them for itself: /api/v1/flashcard, where the decks and the
 * strings arrive together — see THE WORDS ON THE PAGE COME WITH THE DECKS in
 * its header — and the three under /api/admin/, each one request
 * on the way in for the same reason. The whole block goes rather than a list
 * of keys, because a list here would be a second copy of what the page asks
 * for and the validator could not see the two drift.
 *
 * `asked` is what the page sends: a comma-separated list of what it would have
 * picked from, most wanted first, straight out of the address bar, the store
 * and the browser — so it is untrusted and shaped here before anything looks
 * it up. A tag is lowercased and cut at its hyphen (en-GB is en), anything
 * that is not two or three letters after that is dropped, and only the first
 * ten are read at all. It is the same rule pickLanguage() applies on every
 * other page, moved to where the list of languages is.
 *
 * The first the index lists wins; English if none does; the index's first
 * language if it somehow has no English. The strings themselves are that
 * language's own file, data/lang/<code>.json, read through wordsIn() below
 * and the same five-minute cache every other data file is, so a missing or
 * malformed one is an empty block rather than a throw — the page then prints
 * its keys, which is the same thing it did when the file failed to fetch.
 *
 * `langs` comes back beside them: every language the index lists, each with
 * the name it has for itself, for a page that draws a switch. The flashcards
 * page does and reads it; /admin/stats does not and drops it on the way past. A
 * handful of short pairs either way, which is a couple of hundred bytes
 * against the eight to ten KB of strings already in the answer, so it is not
 * worth a second shape of this function to leave out.
 *
 * `only` is for a caller that speaks fewer languages than the site does, and
 * there is one: the flashcards. See DECK_LANGS below.
 */
const DEFAULT_LANG = 'en';
const LANG_TAG = /^[a-z]{2,3}$/;

/* The three languages the flashcards are in, English first.
 *
 * The site speaks ten and this one feature speaks three, and the reason is
 * what a flashcard is. The back of a card is the lesson rather than the
 * chrome around it, and data/decks.json writes it in English, Azerbaijani and
 * Russian — so a page offering Finnish would put a Finnish door, a Finnish
 * switch and a Finnish count around two thousand five hundred
 * English answers, which is a promise the words on the cards cannot keep. Better to
 * say three and mean them.
 *
 * It lives here rather than in either file that reads it because both do:
 * functions/flashcard.js writes the head and the words into the page, and
 * ./flashcard.js answers the page's one request, and a second copy of this
 * list is how the head and the switch come to disagree. Write a fourth
 * language into every card's `back` in data/decks.json and add its code here;
 * data/ui.json already speaks it, and nothing else has to change.
 */
export const DECK_LANGS = ['en', 'az', 'ru'];

function languageOf(asked, langs) {
  const wanted = String(asked || '')
    .split(',')
    .slice(0, 10)
    .map((tag) => tag.trim().toLowerCase().split('-')[0])
    .filter((tag) => LANG_TAG.test(tag));
  return wanted.find((tag) => langs.includes(tag)) ||
    (langs.includes(DEFAULT_LANG) ? DEFAULT_LANG : langs[0] || DEFAULT_LANG);
}

/* One language's strings: the `ui` block of data/lang/<code>.json, which is
   that language's block of data/ui.json as it stands. The file also carries
   every place's write-up in that language, for the map, and that part is
   left where it is. Empty where the file cannot be read or is not the shape
   the tool writes, so a page prints its keys rather than failing to draw.
   The code is held to the shape of one before it goes into a path — the two
   callers only ever pass one out of the index, and this is what makes that
   true of the function rather than of its callers. */
export async function wordsIn(context, lang) {
  if (!LANG_TAG.test(String(lang || ''))) return {};
  try {
    const file = await dataFile(context, '/data/lang/' + lang + '.json');
    return file && file.ui && typeof file.ui === 'object' ? file.ui : {};
  } catch (e) {
    return {};
  }
}

export async function wordsFor(context, asked, only) {
  let index = null;
  try {
    index = await languageIndex(context);
  } catch (e) {
    index = null;
  }
  const spoken = index && typeof index === 'object' ? Object.keys(index) : [];
  /* `only` narrows both halves of the answer at once, and it has to be both:
     a caller that offered three languages in its switch and then honoured a
     fourth in ?lang= would be a page reading in a language it does not admit
     to having. Anything in `only` the index does not list is not a language
     either, so the index stays the authority and this only ever subtracts. */
  const langs = only ? spoken.filter((code) => only.includes(code)) : spoken;
  const lang = languageOf(asked, langs);
  const block = await wordsIn(context, lang);
  /* The menu's own rows: the code, and the name that language has for itself.
     Sorted by code rather than by name, which is what the map's switch does
     and for its reason — the codes are Latin whatever the language writes
     itself in, so Русский keeps the place `ru` gives it instead of trailing
     the Latin names a collator would put it after. A language with no name
     falls back to its code, the way the map's switch does; an index that
     could not be read is an empty list, and the page then draws no switch
     at all rather than one with nothing in it. */
  const names = langs.slice().sort().map((code) => ({
    code: code,
    name: (typeof index[code] === 'string' && index[code]) || code
  }));
  return { lang: lang, langs: names, ui: block };
}

/* --------------------------------------------------------------- venues
 * google_venues — the Google Places export, eleven hundred and eleven places
 * this city can eat in, in the database rather than in a file. See the table in
 * db/schema.sql for why it is a mirror and what the columns mean.
 *
 * The catalogue above is the map plus a hand-kept CSV, and it is small. This
 * is everywhere else, and a list may point at either: a list item's place_id
 * holds a catalogue slug or a Google key, and the two cannot be confused —
 * a slug is lowercase and a Google key always carries capitals.
 *
 * Nothing here is cached the way the catalogue is. The catalogue is a file
 * that changes when a deploy changes it; this is a table, and the two callers
 * that read it ask for a handful of rows by key.
 */

/* Google's category and cuisine, said in the map's own words.
 *
 * The export files a place as "Sushi Restaurant" and "Japanese";
 * data/taxonomy.json calls those `restaurant` and `asian`, and carries both
 * in eleven languages. A list row draws the taxonomy ids for the same reason
 * every other visible string on this site comes out of a translated file: a
 * picker that prints Google's English at a Ukrainian reader is the one thing
 * this codebase refuses to do.
 *
 * Only the descriptive half of the taxonomy is reachable from here. `casual`,
 * `date`, `laptop`, `hidden-gem` and `cheap-eats` are verdicts about a place
 * I have eaten at, and no amount of Google's category text is evidence for
 * one. `caucasian` is descriptive too, and the one kind Google never says:
 * nothing in the export's category, cuisine or tags reads Georgian, Armenian
 * or Azerbaijani — Tbilisi, Suliko and Pirosmani are all "Eastern European
 * Restaurant" to Google. Their names say it instead, so CAUCASIAN below is
 * matched against the name as well, which no other kind is.
 *
 * Category, cuisine and the leftover tags are matched as one string, which is
 * what makes "Bar & Grill" both a pub and a restaurant. Counted over the
 * export as it stands: 1,098 of the 1,110 rows come out with at least one
 * type, exactly one comes out with four, and the twelve with none are kebab
 * shops, sandwich shops, a juice bar, a theatre and a caterer — which get no
 * types at all rather than a wrong one.
 *
 * Every word below matches at least one of those rows. "Diner", "eatery",
 * "patisserie", "tavern" and "poke" all read like they belong in this table
 * and matched nothing at all, so they are not in it, for the same reason
 * `caucasian` is not: a line that has never run is a line the next person has
 * to work out the intent of. Worth re-measuring against a refreshed export —
 * counting the rows each word is the only match for takes a minute and says
 * which of these have started or stopped earning their place.
 */
/* What Google does not say about a place and the owner does, by Google's key.
 *
 * Google's rows are filed by Google's words, because nobody here has been to
 * most of them — but somebody has been to some, and Google is sometimes
 * short a word. Gourmet Coffee is a Restaurant tagged Coffee Shop and Cafe,
 * and the owner knows it for its tea as well. So these words are added to
 * the end of the row's tags wherever a row is read — VENUE_TYPES below and
 * KITCHENS in ./venues.js, through said() there — and never written to the
 * database, which stays a mirror of what Google says: a refresh of the export
 * cannot overwrite a word that was never in it. One line per place, a word
 * the tables already read, and only ever more words, not fewer — a place
 * Google has wrong is `hidden`, which is the curation switch for that. See
 * **What counts as Coffee, and what counts as Tea** in docs/handbook.md. */
export const SAID_TOO = new Map([
  ['ChIJcQIweVCTkkYRZi0y-o4yPiM', 'tea house']  // Gourmet Coffee, L. Koidula 13a
]);

/* A row's tags with the owner's words on the end. */
export function tagsOf(row) {
  const extra = SAID_TOO.get(row.place_id);
  return [row.tags, extra].filter(Boolean).join('; ');
}

const VENUE_TYPES = [
  ['restaurant',  /restaurant|bistro|steak|grill|buffet/],
  ['bakery',      /bakery|pastry|donut|dessert/],
  ['coffee',      /cafe|coffee|brunch|cafeteria/],
  /* Tea was half of `coffee` until October 2026, when the owner split the
     two. Fourteen rows of the export say one of these: the tea houses, the
     bubble tea bars and the shops selling leaves — and the eight of them
     that also say coffee or cafe are both, which is what a place with good
     coffee and good tea should be. */
  ['tea',         /tea house|tea store|teahouse|bubble tea/],
  ['pub',         /\bbar\b|\bpub\b|brewpub|brewery|beer|wine|cocktail/],
  ['asian',       /asian|japanese|sushi|ramen|izakaya|chinese|thai|korean|vietnamese|taiwanese|indonesian|malaysian|filipino|noodle|dumpling/],
  ['vegan',       /vegan|vegetarian/],
  ['fine-dining', /fine dining/]
];

/* Georgian, Armenian and Azerbaijani kitchens, by the words their names carry
   — the owner's ask, on 2026-12-02, for "More like it" under a Caucasian place
   of mine to find the city's others. Every word matched a row of the export
   that day: the Georgian (Gruusia, Tbilisi, Batumi, Suliko, Pirosmani), the
   Armenian (Armeenia, Aparan), the Azerbaijani (Azerbaijan, Bakinski) and the
   ones that say Caucasus outright (Kaukaasia). Šašlõkk and mangal are left
   out on purpose: they are on a pizza-and-sushi bistro and the Turkish grills
   as often as on a Caucasian kitchen. A place whose name says none of these
   and is one is a line in SAID_TOO, with "caucasian" for its word. */
const CAUCASIAN = /gruusia|tbilisi|batumi|suliko|pirosmani|kaukaasia|caucasian|armeenia|aparan|azerbaijan|bakinski/;

/* One venue as the catalogue draws a place — with two things the catalogue
 * has no column for, and one flag that says where they came from.
 *
 * The name, the address, the pin, `map` and `mapId` are what all three rolls
 * answer with, so a row can be drawn without knowing which one it came out
 * of. `types`, `price`, `rating`, `reviews` and `google` are the exception,
 * and a deliberate one: they are Google's description of a place I have never
 * eaten at, and the page that draws them has to be able to say so. See
 * sourceLine() in assets/lists.js and in assets/app.js, which are the two
 * things that read them, and which print the attribution before anything
 * else on the line.
 *
 * The score travels here and nowhere near the map's own places. There are no
 * scores on this site — none of the seventy-nine places I have eaten at is
 * ranked, and none ever will be — and this is not one: it is Google's number,
 * on Google's place, with Google's name on it, which is the only shape in
 * which a number like that can be honest here. The one exception is the find
 * bar's order, which /api/v1/find lends a place of mine its linked row's
 * numbers for and never prints — **The find bar's order** in docs/handbook.md.
 *
 * The contact half — the phone, the site, the week of opening hours and the
 * Google listing — is not here. It is added by venuesByIds() below, because
 * it is drawn on one card and asked for by one caller: the picker fetches all
 * 1,110 rows and would carry ninety kilobytes of numbers no row on that page
 * prints.
 *
 * The address is Google's street line and the two columns beside it, joined
 * the way the catalogue writes one: "Kopli tn 16, 10412 Tallinn".
 */
export function venueEntry(row) {
  const where = [row.address, [row.postal_code, row.city].filter(Boolean).join(' ')]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(', ');

  /* Google's "$" to "$$$$" as the map's band of four. db/schema.sql keeps the
     string verbatim rather than converting it on the way in — a mirror that
     stores an opinion has stopped being a mirror — and says the conversion is
     one line wherever it is actually needed. This is that line. A hundred
     and eighteen of the rows carry no price at all and get no gauge. */
  const dollars = /^\$+$/.test(row.price || '') ? String(row.price).length : 0;
  const said = [row.category, row.cuisine, tagsOf(row)].join(' ').toLowerCase();

  return {
    id: row.place_id,
    name: row.name,
    address: where,
    lat: typeof row.latitude === 'number' ? row.latitude : null,
    lng: typeof row.longitude === 'number' ? row.longitude : null,
    /* Sixty-five of them are also places on my map. `map` is what makes a row
       link to a write-up instead of out to Google, and `mapId` is where that
       write-up lives — the map's own id, not Google's key. */
    map: !!row.map_id,
    mapId: row.map_id || null,
    types: VENUE_TYPES.filter((pair) => pair[1].test(said)).map((pair) => pair[0])
      .concat(CAUCASIAN.test(said + ' ' + String(row.name || '').toLowerCase()) ? ['caucasian'] : []),
    price: dollars >= 1 && dollars <= 4 ? dollars : null,
    /* Google's own, both of them, and null where the export has neither. The
       count travels with the score because a 5.0 is worth what the number of
       people behind it is worth, and one without the other is the half that
       flatters. */
    rating: typeof row.rating === 'number' ? row.rating : null,
    reviews: typeof row.reviews === 'number' ? row.reviews : null,
    /* `see`, `shop` or `other`, and only on a row the find bar looked up on
       Google Maps that is not somewhere to eat or drink — a museum — so the
       map draws it the plain pin and not a fork. Absent on `eat`, and
       wherever the row was read without the column, which is every reader
       but the two that offer such a row: /api/v1/find and /api/v1/lookup. */
    ...(row.kind && row.kind !== 'eat' ? { kind: row.kind } : {}),
    /* Not "is this row from the table" — the id already says that. It is
       "whose description this is", and it travels with the description so
       that nothing downstream can draw one without the other. */
    google: true
  };
}

/* The clause that keeps a reader of google_venues to the places to eat and
 * drink, when the table can tell them apart.
 *
 * Since November 2026 the table holds more than the export: the find bar's
 * "Look for it on Google Maps" (functions/api/lookup.js) keeps whatever
 * Google answered, so the next person typing the same word finds it without
 * asking again — and what Google answers to "Kumu" is a museum. Each row says
 * what sort of place it is in `kind`: `eat` for every row of the export and
 * every café or bar looked up, `see`, `shop` or `other` for the rest. The
 * find bar offers all four. The four things that read the table as the
 * city's restaurants — the directory, the weekly ranking, the chat and the
 * refresh that keeps the numbers current — read `eat` alone, through this.
 *
 * The column arrives by a hand-run ALTER, and the code is live before
 * anybody runs it, so it is asked about once per isolate the way `rank` is
 * in ./venues.js: a database without it has no looked-up rows either, and
 * the clause is empty. Only "no such column" is remembered; a database that
 * is down answers empty this once and is asked again next time. A non-empty
 * answer is also how a reader learns the column is there to select. */
let kindColumn;
export async function eatOnly(env) {
  if (kindColumn === undefined) {
    try {
      await env.DB.prepare('SELECT kind FROM google_venues LIMIT 0').all();
      kindColumn = true;
    } catch (e) {
      if (!/no such column/i.test(String((e && e.message) || e))) return '';
      kindColumn = false;
    }
  }
  return kindColumn ? " AND kind = 'eat'" : '';
}

/* ---------------------------------------------------------- Google's rows
 * google_venues, kept in the isolate and the colo, for everything that reads
 * it whole.
 *
 * Three things read the table whole: the roll /api/v1/find searches and the
 * two slices the chat picks from. Each
 * used to keep a copy of its own and read it again on a clock — five
 * minutes for the roll and the chat's thousand rows, one minute for the
 * chat's linked rows — though the table changes a few times a week. Every
 * isolate awake all day read it about 750,000 times a row; on 2026-11-18 it
 * was the day's dearest table. So there is one copy here, every
 * column of every row, and each reader takes its slice out of memory.
 *
 * HOW IT LEARNS WHAT CHANGED
 *
 * A row that changes is stamped with `changed_at`, and two rows of `meta`
 * say when anything did: `venues_at` when some rows changed, `venues_all_at`
 * when all of them may have. venuesChanged() below writes both kinds, and it
 * is called by everything that changes what a reader would answer — a place
 * looked up (lookup.js) or tied to a place of mine (admin/tie.js), the one
 * row a refresh asked Google about (_refresh.js), the week's ranking, which
 * renumbers every row (_rank.js) — and the last lines of
 * db/google-venues.sql say all of it changed.
 *
 * The copy asks the two `meta` rows every CHECK_EVERY: two rows by the key.
 * Nothing moved, and that is the whole cost. Some rows moved, and it reads
 * just those — changed_at past the last look, a range on
 * idx_google_venues_changed — and swaps them in. All of it moved, and it
 * reads the table again.
 *
 * And a search that finds nothing asks sooner, at most once per MISS_EVERY,
 * because the likeliest reason a word finds nothing is a place somebody has
 * just looked up on Google Maps through another isolate. That check costs
 * the two rows and the new ones, so a loop of made-up words costs two rows a
 * minute and not the table each time — which a search of the table by name
 * would, since a name cannot be found by an index.
 *
 * The isolate a writer ran in looks at once; the others within CHECK_EVERY,
 * or a minute after somebody searched for the new place. A correction run by
 * hand stamps nothing, so the whole table is read again after WHOLE_EVERY
 * whatever the stamps say.
 *
 * ONE READ A COLO, NOT ONE AN ISOLATE
 *
 * An isolate is not the site's to keep. Cloudflare wakes several in each
 * colo that has visitors and throws them away when it likes, and each new
 * one began with no copy and read all 1,177 rows. On 2026-11-21 the table
 * was the day's dearest, at least 12,504 rows by the afternoon, for a table
 * that had changed in thirty — the day's fill in ./_refresh.js among them,
 * which reads it on its own. So the copy is also kept in the colo, in the
 * Cache API, filed under `venues_all_at` — the way a list's copies are
 * filed under `lists_at` in ./_lists.js — with `venues_at` and
 * the time of its last look inside it. An isolate with nothing in hand reads
 * the two marks as ever, takes the colo's copy filed under the same
 * `venues_all_at`, reads the rows changed since that copy's last look if
 * `venues_at` has moved, and puts the result back for the next one. The
 * table is read whole once a colo: after the week's ranking or an export,
 * when the day is up — the time it was read whole travels with the copy —
 * or when the colo lets the copy go. 824 KB as JSON for the export's 1,113
 * rows, under two milliseconds to parse, measured in Node on 2026-11-21.
 *
 * The day's worst, per isolate awake all day: 96 reads of two rows and the
 * rows that changed — thirty or so from the refresh, a few looked up. Per
 * colo, the table once more, 1,177 rows. Where a new isolate read it whole,
 * now one per colo does.
 *
 * BEFORE THE COLUMN IS THERE
 *
 * `changed_at` and its index arrive by hand (db/schema.sql), and this is
 * live before. Reading only the changed rows then fails on "no such column",
 * and the copy reads the table whole instead — once a stamp moves, never on
 * the clock. The stamp on a row fails quietly the same way. A database
 * without the `meta` rows reads as nothing having changed; one whose `meta`
 * cannot be read keeps the copy it has. And `SELECT *` is on purpose: rank,
 * kind and the rest arrived the same way, and a row carries whichever of
 * them the table has, where naming them would throw. */
const SOME_CHANGED = 'venues_at';
const ALL_CHANGED = 'venues_all_at';
/* Both, for a reader that keeps a copy of its own of something drawn from
   this table and files it under them: a list's page — listsMark() in
   ./_lists.js. */
export const VENUE_MARKS = [SOME_CHANGED, ALL_CHANGED];
const CHECK_EVERY = 15 * 60 * 1000;
const MISS_EVERY = 60 * 1000;
const WHOLE_EVERY = 24 * 60 * 60 * 1000;
/* How far back a look reaches past the last one, for the clocks of two
   isolates that disagree and a write that landed while the look was being
   made. A row read twice is swapped in twice and nothing else. */
const SKEW = 2 * 60 * 1000;

let google = null;
let reading = null;
let version = 0;

/* { rows: Map of place_id -> row, version }, or null where the table has
   never been read. `version` moves whenever any row did, which is what a
   reader keeps its slice by. `soon` is a search that found nothing. */
export async function googleTable(env, soon) {
  if (!env.DB) return null;
  const now = Date.now();
  if (google && now - google.at < WHOLE_EVERY && now - google.looked < (soon ? MISS_EVERY : CHECK_EVERY)) {
    return google;
  }
  if (!reading) reading = lookAgain(env).finally(() => { reading = null; });
  return reading;
}

/* The two marks, `venues_at` and `venues_all_at`: two rows of meta by its
   key. Throws where meta cannot be read. */
async function readMarks(env) {
  const { results } = await env.DB
    .prepare('SELECT key, value FROM meta WHERE key IN (?, ?)')
    .bind(SOME_CHANGED, ALL_CHANGED)
    .all();
  const value = (key) => ((results || []).find((row) => row.key === key) || {}).value || '';
  return { some: value(SOME_CHANGED), all: value(ALL_CHANGED) };
}

/* The marks alone, for a reader that keeps what it builds out of the table
 * in the colo and files it under them — the roll /api/v1/find answers,
 * cityRoll() in ./places.js — and so can answer out of the colo without the
 * table at all. Kept per isolate and read again on googleTable()'s clock:
 * CHECK_EVERY, or MISS_EVERY for a search that found nothing. Four rows a
 * read against production on 2026-12-02, two keys found and the IN list's
 * two, so at worst four rows per isolate a minute. Null without a database,
 * on the wrong one, or where meta has never been read; a read that fails
 * keeps the marks there were. venuesChanged() below forgets them, so a
 * write in this isolate is seen by its next read.
 */
let lastMarks = null;

export async function venueMarks(env, soon) {
  if (!env.DB || (await wrongDatabase(env))) return null;
  const now = Date.now();
  if (lastMarks && now - lastMarks.at < (soon ? MISS_EVERY : CHECK_EVERY)) return lastMarks;
  try {
    lastMarks = { ...(await readMarks(env)), at: now };
  } catch (e) {
    if (lastMarks) lastMarks.at = now;
  }
  return lastMarks;
}

async function lookAgain(env) {
  const now = Date.now();
  let marks = null;
  try {
    marks = await readMarks(env);
  } catch (e) {
    /* No meta, or no database: keep what there is, and look again later. */
    if (google) {
      google.looked = now;
      return google;
    }
  }

  /* No copy here that still holds — the isolate's first look, its day gone,
     or every row changed — so the one the colo keeps under the same
     `venues_all_at`, if another isolate left one. */
  if (marks && !holds(google, marks, now)) {
    const kept = await fromColo(marks.all, now);
    if (kept) google = kept;
  }

  if (holds(google, marks, now)) {
    if (marks.some === google.some) {
      google.looked = now;
      return google;
    }
    try {
      /* The rows changed since the last look: a range on
         idx_google_venues_changed, as many rows as changed. */
      const { results } = await env.DB
        .prepare('SELECT * FROM google_venues WHERE changed_at > ?')
        .bind(google.since)
        .all();
      const rows = new Map(google.rows);
      for (const row of results || []) rows.set(row.place_id, row);
      google = { ...google, rows, version: ++version, some: marks.some, looked: now, since: now - SKEW };
      await intoColo(google, now);
      return google;
    } catch (e) {
      /* No changed_at yet: read it whole, below. */
    }
  }

  try {
    /* The whole table, 1,177 rows on 2026-11-19 — once a day per colo,
       after the week's ranking or an export, and before the column is there
       once a change. */
    const { results } = await env.DB.prepare('SELECT * FROM google_venues').all();
    google = {
      rows: new Map((results || []).map((row) => [row.place_id, row])),
      version: ++version,
      some: marks ? marks.some : '',
      all: marks ? marks.all : '',
      at: now,
      looked: now,
      since: now - SKEW
    };
    /* Filed only under marks that were read: a copy made while `meta` could
       not be read is this isolate's alone. */
    if (marks) await intoColo(google, now);
  } catch (e) {
    /* The database is down: the copy there was, or none. */
  }
  return google;
}

/* Whether a copy is still good for these marks: made whole within
   WHOLE_EVERY, and no `venues_all_at` since. Some rows having moved is
   still good — they are read on their own. */
function holds(copy, marks, now) {
  return !!(copy && marks && now - copy.at < WHOLE_EVERY && marks.all === copy.all);
}

/* The colo's copy is filed under the site's own address, since the readers
   hand this env and not their request, and under /api/admin/, which
   _middleware.js answers 403 to anybody but the owner before any route runs
   — the same as the visitor days in ./_visitors.js — so nothing a visitor
   asks for can be answered out of it. `venues_all_at` is in the address, and
   COLO_SHAPE moves when what is kept does. */
const COLO_AT = 'https://tallinntastebuds.ee/api/admin/kept/google-venues';
const COLO_SHAPE = '1';

function coloKey(all) {
  const url = new URL(COLO_AT);
  url.searchParams.set('all', all);
  url.searchParams.set('shape', COLO_SHAPE);
  return new Request(url.toString());
}

/* The copy the colo keeps under this `venues_all_at`, as googleTable() keeps
   one, or null — none there, past its day, or no Cache API (the tools in
   tools/ load these modules in Node). */
async function fromColo(all, now) {
  if (typeof caches === 'undefined') return null;
  try {
    const hit = await caches.default.match(coloKey(all));
    if (!hit) return null;
    const kept = await hit.json();
    if (!kept || !Array.isArray(kept.rows) || kept.all !== all || !(now - kept.at < WHOLE_EVERY)) return null;
    return {
      rows: new Map(kept.rows.map((row) => [row.place_id, row])),
      version: ++version,
      some: kept.some,
      all: kept.all,
      at: kept.at,
      looked: now,
      since: kept.since
    };
  } catch (e) {
    return null;
  }
}

/* This isolate's copy, into the colo for the next isolate that wakes there,
   until its day is up — `at`, when it was read whole, travels with it, so a
   copy handed on is read whole again when the first one would have been.
   Awaited, so the copy is there before the answer goes: about 824 KB, put
   by the isolate that read the table whole and again by each that read a
   change into it. Never throws. */
async function intoColo(copy, now) {
  if (typeof caches === 'undefined') return;
  const seconds = Math.floor((copy.at + WHOLE_EVERY - now) / 1000);
  if (seconds <= 0) return;
  try {
    const body = JSON.stringify({
      rows: [...copy.rows.values()],
      some: copy.some,
      all: copy.all,
      at: copy.at,
      since: copy.since
    });
    await caches.default.put(coloKey(copy.all), new Response(body, {
      headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + seconds }
    }));
  } catch (e) {
    /* The next isolate reads the table, as before. */
  }
}

/* Says what changed, after a writer's own write has gone through: `ids` the
   Google keys of the rows it changed, or 'all'. Run apart from the write and
   never throwing, so it can cost the readers a late look and never the write
   itself. This isolate looks again on its next read. */
export async function venuesChanged(env, ids) {
  const now = Date.now();
  if (google) google.looked = 0;
  lastMarks = null;
  const all = ids === 'all';
  const keys = all ? [] : (ids || []).filter((id) => typeof id === 'string' && id).slice(0, 50);
  if (keys.length) {
    try {
      await env.DB
        .prepare('UPDATE google_venues SET changed_at = ? WHERE place_id IN (' + keys.map(() => '?').join(', ') + ')')
        .bind(now, ...keys)
        .run();
    } catch (e) {
      /* No changed_at yet: the stamp below is still worth writing. */
    }
  }
  if (!all && !keys.length) return;
  const mark = 'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value';
  try {
    await env.DB.batch([SOME_CHANGED].concat(all ? [ALL_CHANGED] : [])
      .map((key) => env.DB.prepare(mark).bind(key, String(now))));
  } catch (e) {
    /* No meta table: the readers find out within WHOLE_EVERY. */
  }
}

/* A row that is somewhere to eat or drink: what eatOnly() asks in SQL, for a
   row already in memory. A table without `kind` has nothing else in it. */
export function eats(row) {
  return row.kind === undefined || row.kind === null || row.kind === 'eat';
}

/* The venues behind a set of ids, as a Map. Ids that are not in the table —
   a catalogue slug, a key from an export that no longer carries it — are
   simply not in the answer, which is what every caller here already handles.

   The list is bound one placeholder per id and capped well above the twenty
   places a list can hold, so nothing a request sends decides the shape of the
   statement and nothing it sends can make it long. */
export async function venuesByIds(env, ids) {
  const keys = (Array.isArray(ids) ? ids : [])
    .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 128)
    .slice(0, 50);
  if (!env.DB || keys.length === 0) return new Map();

  const holes = keys.map(() => '?').join(', ');
  const { results } = await env.DB
    .prepare(
      'SELECT place_id, name, category, cuisine, tags, price, rating, reviews, ' +
      'address, postal_code, city, phone, website, opening_hours, maps_url, ' +
      'latitude, longitude, map_id ' +
      'FROM google_venues WHERE place_id IN (' + holes + ')'
    )
    .bind(...keys)
    .all();

  return new Map((results || []).map((row) => [row.place_id, venueCard(row)]));
}

/* A venue with its contact half: the entry above plus the number to ring,
 * the site to read, the week as seven days and the Google listing all three
 * came off. Kept apart from venueEntry() because these four columns are
 * selected by the two callers that draw a card — venuesByIds() above for a
 * place on somebody's list, and /api/v1/ask for a place it is recommending —
 * and by nothing that draws a row. A place off the export has no write-up
 * behind its name, and until this travelled the card the map drew for one
 * was a name, an address and a Directions button, while the row it came from
 * held all four. */
export function venueCard(row) {
  return {
    ...venueEntry(row),
    phone: row.phone || '',
    website: row.website || '',
    hours: venueHours(row.opening_hours),
    mapsUrl: row.maps_url || ''
  };
}

/* Google's one-line week as seven days the browser can draw.
 *
 * The column holds "Mon 11:00-22:00; Tue closed; ..." — one line, 24-hour,
 * semicolons between days, and the only English in it is the word "closed".
 * That word is the reason this is parsed here rather than sent as it stands:
 * a card that prints "closed" at a Ukrainian reader has broken the rule every
 * other string on this site keeps, and a day the place is shut is exactly the
 * day somebody needs to read.
 *
 * Out comes an array of seven, Monday first, each either the times as Google
 * wrote them — "11:00-22:00", or "12:00-15:00, 17:00-22:00" where a kitchen
 * shuts in the afternoon — or null for a day it does not open. The times are
 * digits and a hyphen and carry no language at all, so they travel verbatim.
 *
 * An empty column, or one in a shape this does not recognise, comes back as
 * an empty array: no hours rather than a week with holes in it. Seventy-seven
 * of the 1,110 rows carry no hours.
 */
const HOUR_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export function venueHours(text) {
  const week = [null, null, null, null, null, null, null];
  let said = false;

  for (const part of String(text || '').split(';')) {
    const m = /^\s*([a-z]{3})\s+(\S.*?)\s*$/i.exec(part);
    if (!m) continue;
    const day = HOUR_DAYS.indexOf(m[1].toLowerCase());
    if (day === -1) continue;
    said = true;
    /* Left null, which is what the card draws as shut. */
    if (/^closed$/i.test(m[2])) continue;
    week[day] = m[2];
  }

  return said ? week : [];
}

/* ----------------------------------------------------------- added places
 * The third roll, and the smallest: the places somebody added by hand because
 * neither the catalogue nor google_venues had them. See added_places in
 * db/schema.sql, and addPlace() in lists.js which is the only thing that
 * writes one.
 */

/* Which of the three kinds of id a list row holds.
 *
 *   catalogue   180-degrees                   lowercase, digits and hyphens
 *   Google      ChIJUdUjCV2TkkYRcg8TxVp1XUI   always carries a capital
 *   added here  new_k3fmqw8x2p                lowercase, and has an underscore
 *
 * Both halves of the test are needed, and that is measured rather than
 * assumed. Counted over the two tables as they actually stand:
 *
 *   all 75 catalogue ids     lowercase, and not one contains an underscore
 *   215 of 1,110 Google keys DO contain an underscore
 *   0 of 1,110 Google keys   are all-lowercase
 *
 * So "contains an underscore" on its own would misread 215 real places as
 * added-by-hand and send them to the wrong table; "is lowercase" on its own
 * would not separate one from a catalogue slug. Together they are exact, with
 * nothing on either roll matching. The "new_" prefix is for a person reading a
 * row in the database; this is what the code trusts.
 *
 * Re-run the count if google_venues is ever re-synced from a different export:
 *
 *   SELECT SUM(place_id = lower(place_id) AND instr(place_id,'_') > 0)
 *     FROM google_venues;   -- must be 0
 */
export function isAdded(id) {
  return typeof id === 'string' && id === id.toLowerCase() && id.indexOf('_') !== -1;
}

/* One added place as the catalogue draws a place, so the rest of the lists
   code cannot tell which of the three rolls an entry came out of.

   `map` is false and `mapId` is null, always: those two mean "this is also on
   data/restaurants.json, so link the row to its write-up", and a place
   somebody typed in has no write-up. Being on the map is still the verdict. */
export function addedEntry(row) {
  return {
    id: row.id,
    name: row.name,
    address: row.address || '',
    lat: typeof row.lat === 'number' ? row.lat : null,
    lng: typeof row.lng === 'number' ? row.lng : null,
    map: false,
    mapId: null
  };
}

/* The added places behind a set of ids, as a Map. Same contract as
   venuesByIds: ids that are not in the table are simply not in the answer,
   which every caller already handles.

   Not filtered by owner, and that is deliberate. Only its author sees one of
   these in a picker, but a list is shared and a stranger opening it has to see
   every place on it — including this one, with its pin. Filtering by the
   reader here would draw somebody's list with a hole in it. */
export async function addedByIds(env, ids) {
  const keys = (Array.isArray(ids) ? ids : [])
    .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 128)
    .slice(0, 50);
  if (!env.DB || keys.length === 0) return new Map();

  const holes = keys.map(() => '?').join(', ');
  const { results } = await env.DB
    .prepare('SELECT id, name, address, lat, lng FROM added_places WHERE id IN (' + holes + ')')
    .bind(...keys)
    .all();

  const out = new Map();
  results.forEach((row) => out.set(row.id, addedEntry(row)));
  return out;
}

/* save_counts is brought level with saves by the write that changes them, and
   it is recomputed FROM saves rather than nudged by one: an increment that ran
   when an insert had quietly hit its conflict clause would drift, and nothing
   would ever notice. Runs inside the same batch() as the write it follows. */
export const RECOUNT_SQL =
  'INSERT INTO save_counts (place_id, n) ' +
  'VALUES (?, (SELECT COUNT(*) FROM saves WHERE place_id = ?)) ' +
  'ON CONFLICT(place_id) DO UPDATE SET n = excluded.n';

/* ------------------------------------------------------------ a page at most
 * No statement brings back more than a hundred rows, and most far fewer —
 * the owner's rule, set on 2026-11-19, with pagination as the way to keep
 * it. A table a person can fill without limit (their saves, the places they
 * added) or that grows with use (a game's moves, the places anybody saved)
 * is read here a page of PAGE at a time, each page starting where the last
 * one's key stopped, so every statement is a search of the key that reads
 * PAGE rows at most. The
 * answer a page or an app gets is still the whole list: the apps decode
 * `saved` whole and cannot be updated in a day, and an answer cut at the
 * first page would quietly lose what came after it.
 *
 * `page(after)` is the prepared statement for the rows after the cursor —
 * `after` is null for the first page — and must end in LIMIT PAGE, ordered by
 * the key `cursor(row)` reads off the last row. */
export const PAGE = 50;

export async function inPages(page, cursor) {
  const rows = [];
  let after = null;
  for (;;) {
    const { results } = await page(after).all();
    const got = results || [];
    rows.push(...got);
    if (got.length < PAGE) return rows;
    after = cursor(got[got.length - 1]);
  }
}

/* The places one owner has saved — an account's users.id, or a browser's own
   id — newest first. Paged on idx_saves_owner, which is (owner) and so
   (owner, rowid) underneath: rowid is the order the rows went in, and so the
   order of created_at, since a save is written once with the time it was
   made and a claim moves a row's owner without making a new one. Read by
   GET /api/v1/account and every sign-in's answer, by /api/v1/apple, by deleting
   an account and by claimDeviceSaves() below. PAGE rows read a page; the
   most anybody had saved on 2026-11-19 was eight, one page. */
export async function savedBy(env, owner) {
  const rows = await inPages(
    (after) => env.DB
      .prepare('SELECT rowid AS at, place_id FROM saves WHERE owner = ? AND rowid < ? ORDER BY rowid DESC LIMIT ' + PAGE)
      .bind(owner, after === null ? Number.MAX_SAFE_INTEGER : after),
    (row) => row.at
  );
  return rows.map((r) => r.place_id);
}

/* ------------------------------------------------------- claiming the saves
 * Move a device's saves onto an account.
 *
 * Two routes do this and both do it at the same moment — the one where
 * somebody stops being a browser and starts being an account. /api/v1/account
 * does it on a sign-up and a sign-in; /api/google does it when the round trip
 * comes back as somebody this site already knows.
 *
 * UPDATE OR IGNORE, then DELETE, and the order matters. A row that cannot
 * move — because the account already has that place, saved on another device
 * — is left alone by the update rather than failing the whole statement, and
 * the delete then clears it away. The effect is a merge: the union of what
 * the device had and what the account had, with nothing counted twice.
 *
 * Both places' counts are then recomputed from the rows, so a place that was
 * saved on two devices by one person who has now signed in on both drops from
 * two to one, which is the true number.
 */
export async function claimDeviceSaves(env, userId, clientId) {
  if (!clientId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(clientId)) {
    return [];
  }

  /* Every row filed under a browser's own random UUID is that browser's, so
     savedBy() needs no owner_kind beside it to find them; the two writes
     below keep theirs, so that nothing but a device's row is ever moved. */
  const touched = await savedBy(env, clientId);
  if (!touched.length) return [];

  const statements = [
    env.DB
      .prepare("UPDATE OR IGNORE saves SET owner = ?, owner_kind = 'user' WHERE owner = ? AND owner_kind = 'device'")
      .bind(userId, clientId),
    env.DB
      .prepare("DELETE FROM saves WHERE owner = ? AND owner_kind = 'device'")
      .bind(clientId)
  ];
  for (const place of touched) {
    statements.push(env.DB.prepare(RECOUNT_SQL).bind(place, place));
  }
  await env.DB.batch(statements);

  return touched;
}

export function countsKey(request) {
  return new Request(new URL('/api/v1/saves', request.url).toString());
}

/* Today in Tallinn, 'YYYY-MM-DD' — the day the restaurants' tills are on,
   which is the day a student's date is read against. sv-SE is the locale
   whose date reads that way, so two of these compare as strings, and so does
   one against a date somebody wrote by hand. Two callers: ./pass.js, which
   asks whether a student's date has passed, and ./account.js, which holds a
   date somebody asks for to today and the years after it. */
export function tallinnDay() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Tallinn' });
}
