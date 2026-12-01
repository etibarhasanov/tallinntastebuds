#!/usr/bin/env node
/**
 * Tallinn Tastebuds — the Google Places export, into D1.
 *
 * Reads exports/tallinn_restaurants.csv — 1,113 places, 18 columns, the
 * cleaned form of the raw Google export; see exports/README.md — and writes
 * db/google-venues.sql, which is what actually loads them.
 *
 *   node tools/googlevenues.mjs           rewrite db/google-venues.sql
 *   node tools/googlevenues.mjs --check   report that it is stale, exit 1
 *   node tools/googlevenues.mjs --parts   also cut it into pieces to paste
 *
 * Then it goes into each database through the D1 console in the Cloudflare
 * dashboard — Storage & Databases, D1, the database, Console — pasted and
 * executed, into production. Preview used to be loaded first; since 2026-09-29
 * it is set aside until the owner replicates it, so production is the only
 * database written (Production only, for now, in CLAUDE.md). The console is
 * how it is done here, because it needs nothing installed and no token
 * anywhere; wrangler does the same from a terminal that is signed in:
 *
 *   wrangler d1 execute tallinntastebuds --remote --file=db/google-venues.sql
 *
 * WRITTEN TO BE PASTED, WHICH IS WHY THERE IS NOT ONE COMMENT IN IT
 *
 * The console's box folds a paste onto one line. A "--" comment runs to the
 * end of its line, so the first one in the file swallowed everything after
 * it and D1 was handed no query at all — a whole load, lost to a heading. So
 * the file carries statements and nothing else; what they are and why is
 * here, where a reader is, and not in a file that a machine reads.
 *
 * The console also has a ceiling on one paste that the whole file is over.
 * --parts cuts it at statement boundaries into pieces under eighty kilobytes,
 * the size that has been pasted and worked, and writes them outside the
 * repository: they are the same statements in the same order, and two copies
 * of the export in git would be two copies to keep in step.
 *
 * Zero dependencies, like every other tool in here, and it carries its own CSV
 * reader — exported, so anything else that needs one imports it from here
 * rather than growing a second.
 *
 * WHY A FILE OF SQL RATHER THAN A SCRIPT THAT TALKS TO D1
 *
 * Because the thing that touches the production database should be readable
 * before it runs. A generated .sql file can be diffed, reviewed and replayed;
 * a script holding an API token cannot be any of those, and it would need a
 * credential in CI that nothing else here needs.
 *
 * RE-RUNNABLE, AND THAT IS THE WHOLE DESIGN
 *
 * Every row is an upsert keyed on Google's own place_id. Running the file
 * twice changes nothing; running a refreshed export updates Google's columns
 * and leaves mine alone. Specifically:
 *
 *   overwritten   name, category, cuisine, rating, reviews, price, status,
 *                 address, postal_code, city, phone, website, opening_hours,
 *                 tags, latitude, longitude, maps_url, rank
 *   never touched map_id, hidden, note, first_seen_at
 *
 * That split is the point. Hand-curation that a sync can erase is curation
 * you will do twice.
 *
 * NEVER OVER WHAT GOOGLE HAS ANSWERED SINCE
 *
 * functions/api/_refresh.js asks Google about a place again when somebody
 * opens it, writes the seven columns in REFRESHED, and stamps `refreshed_at`.
 * On a row with that stamp those seven hold numbers newer than any export this
 * file could be reading, so the upsert leaves exactly those alone — a reload
 * of an old CSV cannot put last month's review count back over this
 * morning's — and still writes everything else, `rank` included, which is how
 * a reload fills in a column a half-finished load left empty. For the same
 * reason a stamped row keeps whatever `missing_since` the refresh gave it:
 * Google saying a place has closed for good outranks an older export still
 * listing it, and the missing mark at the end skips stamped rows so an export
 * that no longer carries a place cannot mark it missing while Google's more
 * recent answer says it is there.
 *
 * Loading this file therefore needs that column on the table — `ALTER TABLE
 * google_venues ADD COLUMN refreshed_at INTEGER`, in db/schema.sql — or it
 * stops at the first statement saying the column does not exist.
 *
 * THE ONE COLUMN GOOGLE DID NOT SEND
 *
 * `rank` is not in the export. It is this file's arithmetic on two columns
 * that are — the rating weighed by the review count — and it is overwritten
 * by every refresh for exactly that reason: it is a reading of Google's two
 * numbers and never a judgement of anybody's. overallOrder() below is the
 * whole of it, and the comment there is the argument.
 *
 * HOW A PLACE THAT LEFT THE EXPORT IS NOTICED
 *
 * The file closes by marking as missing every row whose key is not in the
 * list of keys it has just written — one statement, and the list is in it,
 * so what it touches can be read off the file. Nothing is ever deleted: a
 * list may be pointing at it, and somebody wrote a sentence about it. A row
 * that comes back is cleared by its own upsert.
 *
 * Nor is a row the find bar looked up on Google — functions/api/lookup.js,
 * which stamps `found_at`. It was never in an export, so its absence from
 * this one says nothing, and the mark skips it. That makes `found_at` a
 * prerequisite of loading the file, the way `refreshed_at` is.
 *
 * It used to open by marking every row missing and let the upserts clear
 * the marks, which reads as neat and is not: a file that stops after that
 * first statement has flagged the whole table, and nothing in it names a
 * row. Every statement here now touches only rows it names.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CSV = join(ROOT, 'exports', 'tallinn_restaurants.csv');
const OUT = join(ROOT, 'db', 'google-venues.sql');
const MAP = join(ROOT, 'data', 'restaurants.json');

/* ------------------------------------------------------------------- CSV
 * Written out rather than depended on, and it is RFC 4180 rather than
 * `split(',')`: an address is "Viru 24, 10140 Tallinn" more often than not,
 * so the quoting is the whole point. A doubled quote inside a quoted field is
 * one quote, and a newline inside one is part of the value — which the raw
 * Google export relies on heavily.
 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let started = false;

  /* A byte-order mark is what a spreadsheet puts at the front of a UTF-8
     file, and it would otherwise become part of the first column's name. */
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  const endField = () => { row.push(field); field = ''; started = false; };
  const endRow = () => {
    endField();
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
  };

  for (let i = 0; i < src.length; i++) {
    const c = src[i];

    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
      continue;
    }

    if (c === '"' && !started) { quoted = true; started = true; continue; }
    if (c === ',') { endField(); continue; }
    if (c === '\r') continue;
    if (c === '\n') { endRow(); continue; }
    field += c;
    started = true;
  }

  if (field !== '' || row.length) endRow();
  return rows;
}

/* Google puts the coordinates in its own URLs in two shapes: the `@lat,lng`
   in the address bar, and the `!3dlat!4dlng` in a share link. Takeout hands
   back the second and no lat/lng columns at all, so this is what makes that
   export usable without a round trip to an API. */
export function coordsFromUrl(url) {
  const s = String(url || '');
  let m = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(s);
  if (!m) m = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(s);
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
}

export function fold(value) {
  return String(value == null ? '' : value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u0131\u0130]/g, 'i')
    .replace(/\s+/g, ' ')
    .trim();
}

/* The export's own column names, in the export's own order. The table mirrors
   them exactly — no renaming, not even latitude/longitude to the lat/lng the
   rest of the site uses — because the contract of that table is "the export,
   in SQL", and a contract with exceptions is one you have to look up. */
export const GOOGLE_COLUMNS = [
  'name', 'category', 'cuisine', 'rating', 'reviews', 'price', 'status',
  'address', 'postal_code', 'city', 'phone', 'website', 'opening_hours',
  'tags', 'latitude', 'longitude', 'maps_url'
];

/* Not in the export, worked out here from two columns that are: where this
   place stands among all of them once Google's rating is weighed by Google's
   review count. See ranked(). It travels with Google's columns rather than
   with mine because a refresh must overwrite it — a rank left over from last
   month's numbers is worse than no rank at all. */
const DERIVED = ['rank'];

/* The columns a refresh from Google writes — MOVING in functions/api/_refresh.js,
   restated because a tool cannot import a Function's module and the Function
   cannot import a tool. On a row the refresh has stamped, the upsert keeps
   these as they are; see NEVER OVER WHAT GOOGLE HAS ANSWERED SINCE. */
const REFRESHED = new Set(['rating', 'reviews', 'status', 'price', 'phone', 'website', 'opening_hours']);

/* The two that are numbers in SQL and text in a CSV. Everything else is text,
   including price ("$$") and postal_code, which has leading zeroes to lose. */
export const NUMERIC = new Set(['rating', 'reviews', 'latitude', 'longitude']);

/* Google's key: "ChIJUdUjCV2TkkYRcg8TxVp1XUI". Checked rather than trusted,
   because it becomes a primary key and it is what a list item will hold. */
const PLACE_ID = /^[A-Za-z0-9_-]{20,255}$/;

/* SQLite string literal: double the quotes, and nothing else is special. The
   values here are names and addresses, not code, but this is the one function
   in the repository that turns somebody else's data into SQL text, so it is
   written to be right rather than to be short. */
export function q(value) {
  return "'" + String(value == null ? '' : value).replace(/'/g, "''") + "'";
}

/* A number, or NULL for a cell with none in it. The empty test comes first for
   the reason overallOrder() below gives: Number('') is 0, and a row Google has
   not rated yet would load as 0.0 from 0 reviews — which the panel on the map
   prints as a score — instead of as no score at all. */
export function num(value) {
  const cell = String(value == null ? '' : value).trim();
  if (cell === '') return 'NULL';
  const n = Number(cell);
  return Number.isFinite(n) ? String(n) : 'NULL';
}

/* Milliseconds, evaluated by SQLite when the file runs rather than baked in
   here. Two reasons: the generated file then has no clock in it, so --check
   can compare it byte for byte; and the timestamp is when the sync actually
   happened rather than when somebody last ran this tool. */
export const NOW = "CAST(strftime('%s','now') AS INTEGER) * 1000";

/* Any export in the cleaned 18-column shape, not only Tallinn's: the other
   cities in tools/cityvenues.mjs are read through this same function, so the
   checks below hold for every one of them and there is one CSV contract in the
   repository rather than one per city. */
export function read(csv = CSV) {
  const name = relative(ROOT, csv);
  if (!existsSync(csv)) throw new Error(`${name} is not here`);
  const rows = parseCsv(readFileSync(csv, 'utf8'));
  if (rows.length < 2) throw new Error(`${name} has no rows`);

  /* The header is read rather than assumed, and then checked: a refreshed
     export that quietly drops a column should fail here, loudly, rather than
     write NULLs over eleven hundred rows of real data. */
  const header = rows[0].map((h) => h.trim());
  const at = {};
  header.forEach((column, i) => { at[column] = i; });

  const missing = ['place_id', ...GOOGLE_COLUMNS].filter((c) => at[c] === undefined);
  if (missing.length) {
    throw new Error(
      name + ' is missing column(s) this expects: ' + missing.join(', ') +
      '\nIt carries: ' + header.join(', ')
    );
  }

  const places = [];
  const seen = new Set();

  for (let i = 1; i < rows.length; i++) {
    const cell = (c) => String(rows[i][at[c]] || '').trim();
    const id = cell('place_id');
    if (!id) continue;
    if (!PLACE_ID.test(id)) throw new Error(`${name} row ${i + 1}: "${id}" is not a Google place id`);
    /* Google's key is unique in this export — all 1,113 of them — and the table
       makes it a primary key, so a duplicate would silently become one row
       with the later one's values. Better to stop. */
    if (seen.has(id)) throw new Error(`${name} row ${i + 1}: place_id ${id} appears twice`);
    seen.add(id);

    const place = { place_id: id };
    for (const c of GOOGLE_COLUMNS) place[c] = cell(c);
    places.push(place);
  }

  return places;
}

/* The 60 places that are on my map as well as in the export.
 *
 * Matched on the coordinates rather than the name, because the names disagree
 * — "Põhjala Tap Room" against "Põhjala Brewery & Tap Room" — while a
 * restaurant's front door does not move. The name is then a sanity check
 * rather than the test: two different restaurants inside sixty metres of each
 * other is a shopping centre, and the name is what tells them apart.
 */
const SAME_PLACE_M = 60;

function metresApart(a, b) {
  const lat = ((a.lat + b.lat) / 2) * Math.PI / 180;
  const dy = (a.lat - b.lat) * 111320;
  const dx = (a.lng - b.lng) * 111320 * Math.cos(lat);
  return Math.sqrt(dx * dx + dy * dy);
}

/* Does either name contain the other, once folded down to letters and digits?
   "Pudel" against "Pudel Baar" passes; "Pudel" against "Kompressor" does not.
   Punctuation and spacing go, because they are exactly what the two sources
   disagree about and never what makes two restaurants different — Google's
   "Elmans Bite's" and the map's "Elmans Bites" are the same doorway, and the
   apostrophe was the only thing that said otherwise.

   Or does every word of the shorter name appear in the longer? Google writes
   "Fotografiska Tallinn Café & Bakery" for the map's "Fotografiska Café &
   Bakery", and with the city dropped into the middle neither string contains
   the other — while the bare "Fotografiska" upstairs is contained by both, so
   without this the café's row was handed the restaurant's write-up. The two
   tests are kept separate rather than replaced by the word one alone: split
   into words, "Bite's" is "bite" and "s", and Elmans would stop matching.

   Safe to be this loose only because the caller has already required the two
   pins to be within sixty metres of each other. */
function namesAgree(a, b) {
  const bare = (s) => fold(s).replace(/[^a-z0-9]/g, '');
  const x = bare(a);
  const y = bare(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;

  const words = (s) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
  const [shorter, longer] = [words(a), words(b)].sort((p, q) => p.length - q.length);
  return shorter.every((w) => longer.includes(w));
}

export function overlaps(places) {
  const curated = JSON.parse(readFileSync(MAP, 'utf8'));
  const found = [];

  for (const place of places) {
    const lat = Number(place.latitude);
    const lng = Number(place.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    let best = null;
    for (const mine of curated) {
      const m = metresApart({ lat: lat, lng: lng }, { lat: mine.lat, lng: mine.lng });
      if (m > SAME_PLACE_M) continue;
      if (!namesAgree(place.name, mine.name)) continue;
      if (!best || m < best.m) best = { id: mine.id, name: mine.name, m: m };
    }
    if (best) found.push({ place_id: place.place_id, map_id: best.id, name: place.name, mine: best.name });
  }
  return found;
}

/* ------------------------------------------------------------------- rank */

/* How many reviews a place needs before its own rating counts for half. The
   same hundred assets/venues.js weighs "Best overall" with, and deliberately
   not the three hundred tools/googlelists.mjs uses: the top tens single out
   ten names for the whole city and want a heavy thumb on a small count, while
   this is a position on every row of a directory somebody is already reading
   Google's numbers off. It has to be the page's constant, because the page
   sorts by its own arithmetic and prints this column beside it — two priors
   would put the ranks out of order on the order they are shown in. */
const RANK_PRIOR = 100;

/* Where each place stands in the whole export, written onto the rows.
 *
 * WHY THE ORDER IS NOT THE RATING
 *
 * Nineteen rows in the export are a flat 5.0 and none of them has more than a
 * hundred and fifty reviews. Ranked on the rating alone, "the best place in
 * Tallinn" is a tea shop thirty-four people liked, sitting above a restaurant
 * six and a half thousand people rated 4.8 — and the tie-break on the count
 * never gets a say, because the ratings are not tied.
 *
 * So this is the Bayesian average, the arithmetic IMDb's top list has used for
 * years and the one already on this site in two places — weigh() in
 * assets/venues.js and tools/googlelists.mjs:
 *
 *     (n / (n + PRIOR)) * rating  +  (PRIOR / (n + PRIOR)) * mean
 *
 * `mean` is the export's own review-weighted mean — 4.39 as it stands — so it
 * tracks the next refresh rather than being a number that was true the year
 * somebody typed it. Every rating is pulled towards it by a weight that fades
 * as the count grows: thirty reviews at 5.0 comes out around 4.53, the top
 * half rather than the top, and 4.8 from six thousand stays 4.79.
 *
 * IT IS THE SAME ORDER /google ALREADY OPENS ON
 *
 * That page weighs the whole roll in the browser and sorts by it, so the rank
 * this column carries and the order the cards are in have to agree or the
 * first screen counts 1, 2, 4, 3. Three things therefore match assets/venues.js
 * exactly and are not free to drift: the constant above, the mean taken over
 * every rated row including the closed ones, and closed places sorted below
 * every open one however well they score — a directory that put somewhere shut
 * for good at the top of the city would have somebody walking to it to find
 * out. Ties go to the bigger review count, and then to the key, which the page
 * has no need of and this file does: a generated file has to come out the same
 * every run or --check reports a change nobody made.
 *
 * A row Google gave no rating or no review count for is not ranked at all and
 * its column stays NULL — there is no honest place to put it among the rows it
 * did give numbers for, and both the route and the card already draw nothing
 * where the rank is absent. 1,111 of the 1,113 carry both today — the two
 * without are Kokomo and Nullijook, typed in by hand until Google's numbers
 * for them arrive — so the ranks run 1 to 1,111 with no gaps, and the page's
 * "of 1,111" counts the ranked rows rather than the table, which keeps it
 * exact either way.
 *
 * overallOrder() below is the arithmetic itself, exported: tools/googlelists.mjs
 * takes its first twenty, open only, for "Top 20 places, by
 * Google" — the sixth list under google-statistics, and the whole point of
 * exporting this rather than a second copy of it is that a list built from a
 * fresh weighing could rank a place fourth that this column calls ninth. One
 * arithmetic, read twice, ranked() below keeps its own shape — a place_id to
 * a position — because that is the whole of what the rank column needs.
 */
export function overallOrder(places) {
  /* read() hands every cell over as a trimmed string and Number('') is 0
     rather than NaN, so the empty test has to come before the finite one.
     Without it a place Google rated nothing would arrive as 0.0 from 0
     reviews, score exactly the mean, and sit in the middle of the city. */
  const rated = places.filter((place) =>
    place.rating !== '' && place.reviews !== '' &&
    Number.isFinite(Number(place.rating)) && Number.isFinite(Number(place.reviews))
  );

  let stars = 0;
  let votes = 0;
  for (const place of rated) {
    stars += Number(place.rating) * Number(place.reviews);
    votes += Number(place.reviews);
  }
  const mean = votes ? stars / votes : 0;

  const order = rated
    .map((place) => ({
      ...place,
      rating: Number(place.rating),
      reviews: Number(place.reviews),
      closed: place.status === 'Temporarily closed',
      score: (Number(place.reviews) * Number(place.rating) + RANK_PRIOR * mean) / (Number(place.reviews) + RANK_PRIOR)
    }))
    .sort((a, b) => {
      if (a.closed !== b.closed) return a.closed ? 1 : -1;
      return b.score - a.score || b.reviews - a.reviews ||
        (a.place_id < b.place_id ? -1 : a.place_id > b.place_id ? 1 : 0);
    });

  return { mean, order };
}

export function ranked(places) {
  const scores = new Map();
  overallOrder(places).order.forEach((place, i) => { scores.set(place.place_id, i + 1); });
  return scores;
}

/* -------------------------------------------------------------------- write */

export function build() {
  const places = read();
  const matched = overlaps(places);
  const ranks = ranked(places);

  const cols = ['place_id', ...GOOGLE_COLUMNS, ...DERIVED];
  const setters = [...GOOGLE_COLUMNS, ...DERIVED]
    .map((c) => REFRESHED.has(c)
      ? `    ${c} = CASE WHEN google_venues.refreshed_at IS NULL THEN excluded.${c} ELSE google_venues.${c} END`
      : `    ${c} = excluded.${c}`)
    .join(',\n');

  /* One entry per statement, and no comments between them — see the header
     for why. The file is these joined with a blank line. */
  const out = [];

  /* Rows per INSERT. The console and wrangler both send one request per
     statement, so a row-at-a-time file is 1,113 round trips to Cloudflare
     and several minutes of watching a progress bar; batched, it is
     twenty-three and a few seconds. Fifty keeps each statement around 26KB,
     which is comfortably inside every limit involved and still small enough
     to read one of if something ever goes wrong. */
  const BATCH = 50;

  for (let i = 0; i < places.length; i += BATCH) {
    const chunk = places.slice(i, i + BATCH);
    const rows = chunk.map((place) => {
      const values = cols.map((c) => {
        if (c === 'place_id') return q(place[c]);
        /* The one column that is not a cell of the CSV, so it does not go
           through num(): that one reads a string out of the export and an
           empty cell comes back 0 rather than NULL, which is right for a
           coordinate nobody sent and wrong for a position nobody holds. */
        if (c === 'rank') {
          const at = ranks.get(place.place_id);
          return Number.isFinite(at) ? String(at) : 'NULL';
        }
        return NUMERIC.has(c) ? num(place[c]) : q(place[c]);
      });
      return `  (${values.join(', ')}, ${NOW}, ${NOW})`;
    });

    out.push(
      `INSERT INTO google_venues (${cols.join(', ')}, first_seen_at, synced_at)\nVALUES\n` +
      rows.join(',\n') + '\n' +
      `ON CONFLICT(place_id) DO UPDATE SET\n${setters},\n` +
      `    synced_at = ${NOW},\n` +
      '    missing_since = CASE WHEN google_venues.refreshed_at IS NULL THEN NULL ELSE google_venues.missing_since END;'
    );
  }

  /* Whatever is in the table and not in the list above has left the export.
     Marked rather than deleted: a list may be pointing at it. A place that
     comes back is cleared by its own upsert. Not a row a refresh has touched,
     for the reason under NEVER OVER WHAT GOOGLE HAS ANSWERED SINCE, and not
     a row the find bar looked up, which no export ever carried. */
  out.push(
    `UPDATE google_venues SET missing_since = ${NOW}\n` +
    'WHERE missing_since IS NULL AND refreshed_at IS NULL AND found_at IS NULL AND place_id NOT IN (\n' +
    places.map((place) => '  ' + q(place.place_id)).join(',\n') + '\n);'
  );

  /* The places that are also on my map, so a list row pointing at one can
     link through to its write-up. Only ever set when it is empty, so a
     correction made by hand survives every future run of this file. */
  for (const m of matched) {
    out.push(
      `UPDATE google_venues SET map_id = ${q(m.map_id)} ` +
      `WHERE place_id = ${q(m.place_id)} AND map_id IS NULL;`
    );
  }

  /* And last, that all of the table changed, so the copy of it each isolate
     keeps is read again whole at its next look rather than the next day —
     googleTable() in functions/api/_lib.js. Both marks, because a look that
     sees only the first moved reads the rows stamped since, and nothing here
     stamps a row. */
  for (const key of ['venues_at', 'venues_all_at']) {
    out.push(
      `INSERT INTO meta (key, value) VALUES ('${key}', ${NOW})\n` +
      'ON CONFLICT(key) DO UPDATE SET value = excluded.value;'
    );
  }

  return {
    sql: out.join('\n\n') + '\n',
    statements: out,
    places: places,
    matched: matched,
    ranks: ranks
  };
}

/* The file, cut at statement boundaries into pieces the console will take in
   one paste. Written next to nothing in the repository: the pieces are the
   file, and the file is what is committed. */
const PART_BYTES = 80 * 1024;

export function parts(statements) {
  const pieces = [];
  let piece = [];
  let size = 0;
  for (const statement of statements) {
    const bytes = Buffer.byteLength(statement, 'utf8') + 2;
    if (piece.length && size + bytes > PART_BYTES) {
      pieces.push(piece);
      piece = [];
      size = 0;
    }
    piece.push(statement);
    size += bytes;
  }
  if (piece.length) pieces.push(piece);
  return pieces.map((p) => p.join('\n\n') + '\n');
}

export function stale() {
  try {
    const want = build().sql;
    const got = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
    return want !== got;
  } catch (e) {
    return true;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');

  if (check) {
    if (!stale()) {
      console.log('OK — db/google-venues.sql matches the export beside it.');
      process.exit(0);
    }
    console.log('  FAIL  db/google-venues.sql is not what tools/googlevenues.mjs would write.');
    console.log('\nRun `node tools/googlevenues.mjs` and commit the result.');
    process.exit(1);
  }

  const result = build();
  writeFileSync(OUT, result.sql);

  console.log(
    `db/google-venues.sql — ${result.places.length} places, ` +
    `${result.matched.length} matched to the map.`
  );

  if (process.argv.includes('--parts')) {
    const dir = join(tmpdir(), 'google-venues');
    mkdirSync(dir, { recursive: true });
    const pieces = parts(result.statements);
    pieces.forEach((piece, i) => {
      writeFileSync(join(dir, `part-${String(i + 1).padStart(2, '0')}.txt`), piece);
    });
    console.log(`\n${pieces.length} pieces to paste into the D1 console, in order, in ${dir}`);
  } else {
    console.log('\nPaste it into the D1 console, production only; --parts cuts it to size.');
  }
}
