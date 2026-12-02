/**
 * Tallinn Tastebuds — the roll a list is built from.
 *
 * GET /api/v1/find            the whole roll
 * GET /api/v1/find?q=<words>   the twenty of it the words reach best, from
 *                              two letters — the one search of the city, for
 *                              the app, the blog editor's picker and anything
 *                              else that wants a place found; see search()
 *     &near=<lat>,<lng>        nearest first, and `distance` in metres a row
 *     &bbox=<s>,<w>,<n>,<e>    only that part of the map
 *     &limit=<n>               up to sixty rather than twenty
 * GET /api/v1/find?ids=a,b,…   just those places — the cards in a post
 *
 * One answer, two sources, and two things ask for it whole — the picker on
 * the lists page, and the find bar across the top of the map:
 *
 *   data/places.json   the map and the hand-kept CSV beside it. Seventy-nine
 *                      places I have been to, and the only ones that link
 *                      through to a write-up.
 *
 *   google_venues      the Google Places export, in the database. Every place
 *                      in Tallinn you can eat or drink in — about eleven
 *                      hundred of them — so that somebody building "top ten
 *                      bars" can find the bar whether or not I have filmed
 *                      it. See db/schema.sql. And whatever the find bar
 *                      has since looked up on Google Maps when nothing here
 *                      answered — ./lookup.js — museums included, which
 *                      arrive carrying `kind: 'see'`.
 *
 * WHY IT IS ONE ANSWER AND NOT TWO
 *
 * A picker showing the same restaurant twice, once under my id and once under
 * Google's, is a picker that can put the same place on a list twice and draw
 * it as two rows. So the two rolls are merged here, once, on the way out: the
 * map's own entry always wins, and a Google row is dropped when it is that
 * same place — either because the table says so (map_id) or because the name
 * is the name.
 *
 * WHY IT IS CACHED WHEN NOTHING ELSE ON THIS FEATURE IS
 *
 * A list is read by its owner in the middle of writing it, so /api/v1/me/lists
 * answers no-store. This is the opposite kind of thing: it changes when a
 * deploy or a sync changes it, it is the same for everybody, and it is the
 * one big answer on the page. Five minutes.
 *
 * And a second keeping besides, which is the one that matters. The
 * `max-age` only tells the browser; Cloudflare does not keep a Function's
 * answer at the edge because of it, so every request still ran this file.
 * And building the roll reads every row of google_venues — 1,127 rows read
 * for one request, measured against production in November 2026 — which on
 * D1's free plan is five million a day for the whole site: about four and a
 * half thousand asks of this route, `?q=` with a word nobody typed before
 * included, and every read the site makes fails until midnight UTC — the
 * saves, the lists, signing in. So the merged roll is also kept in the
 * isolate: a bare GET and every `?q=` are answered out of memory. It used to be
 * kept five minutes, which was still the table read whole every five minutes
 * by every isolate awake — at least 9,225 rows by the afternoon of
 * 2026-11-18, the day's dearest table. Now the roll is built out of the one
 * copy of the table the isolate keeps, googleTable() in ./_lib.js, which
 * reads only the rows that changed since it last looked, and is built again
 * only when that copy moved. A `?q=` that finds nothing from three letters
 * asks it to look at once — at most once a minute — and searches again, so a
 * place somebody has just looked up on Google Maps through another isolate
 * is found by the next person to type its name.
 *
 * And a third, in the colo, for the CPU rather than the rows. Building the
 * roll — a kitchen out of forty-odd expressions for each of eleven hundred
 * rows, the tags, the merge, the sort — took a fresh isolate 35 to 55 ms of
 * the Free plan's ten in `node tools/cpuperf.mjs`, and at this site's traffic
 * nearly every request lands on a fresh isolate. The roll changes when a
 * deploy or a write does, a few times a week, and is the same for
 * everybody. So it is kept in the colo too, as the bytes a bare GET answers,
 * filed under rollKey(): the deployment's two files, Google's two marks out
 * of venueMarks() in ./_lib.js and ROLL_SHAPE, for a day at the most. A bare
 * GET then hands those bytes on without reading them, under 3 ms; a `?q=`
 * parses them and the search index kept beside them, packIndex() in
 * ./_find.js, rather than folding eleven hundred rows again — 55 ms to 26 on
 * a fresh isolate here, most of what is left the search itself. A write that
 * moves a mark files the next roll under a new key in every colo at once, and
 * a search that finds nothing reads the marks within the minute, as before.
 *
 * WHAT A ROW CARRIES BEYOND A NAME, AND FOR WHOM
 *
 * The map's find bar searches this same roll — see the find section of
 * assets/app.js — and a name and a street were all it had to search a Google
 * row by, so "pizza" found the pizzerias with pizza in the name and not the
 * fifty-three the export files under it. Two things ride on a Google row now
 * that the picker never reads: `kitchens`, what Google says the place cooks
 * in the directory's cuisine ids, the same kitchensOf() the directory and
 * the chat read a row with, so the bar can say them in eleven languages; and
 * `category`, Google's own word for what the place is — "Kebab Shop",
 * "Cocktail Bar" — which is matched and never printed, because a
 * Ukrainian reader typing "kebab" should find the kebab shops and should
 * not be shown Google's English for one. Measured over the export as it
 * stands, the two together are fifty kilobytes before compression and five
 * and a half after, on a roll the bar has already decided to download whole.
 *
 * And `tags`: everything else Google says a place is. The export files a
 * place under one category and several tags — a bakery is also "Pastry
 * Shop; Dessert Shop; Confectionery" — and only the first was searched, so
 * "pastry" found the six places Google calls a Pastry Shop first and not
 * the eight more that are one. tagsFor() below is what rides: lowercase,
 * the word "restaurant" off the end, and the handful that say nothing about
 * what is eaten there left out. They are matched like the category and
 * never printed on a place — hidden tags, the owner's words for them — and
 * they are also most of the words the find bar offers under the field while
 * somebody is still typing. About two and a half a row.
 *
 * And `serves`: what somebody who has eaten there says a place serves, out
 * of data/serves.json, on any row of either half. Google's tags say what a
 * place is and never what is good there — One Sixty Smokehouse is a
 * Barbecue Restaurant to Google and the owner goes for the burger, F-Hoone
 * is a Restaurant and the write-up says pizza and pelmeni — so "burger"
 * found everything with burger in its name and neither of those. The file
 * is keyed by the id a row has here, the map's or Google's, and a row is
 * found by its words exactly as by its category. A file that cannot be read
 * costs those words and not the roll.
 *
 * And a place of mine is lent its linked row's kitchens and tags on the way past:
 * nothing on my map records a cuisine beyond a name and its dishes, so
 * "thai" reached my Thai place only when its write-up said the word. The
 * chat's Function lends the same thing for the same reason (cooksOf() in
 * ./ask.js); this is where the two rolls are already joined, so it is one
 * line here rather than a second join in the browser.
 *
 * THE FIND BAR'S ORDER
 *
 * Google's `rating`, `reviews`, `rank` and `category` ride on the roll for
 * the same reader. A Google row carries its own; a place of mine is lent its
 * linked row's, by map_id, the way it is lent the kitchens — the category so
 * that "coffee" can tell a coffee shop of mine from a bakery Google lends a
 * coffee kitchen to. The bar offers at most
 * three of my places first, best by Google's reviews, and everything after
 * that — mine included — in the order `rank` puts the whole export in. None
 * of the four is ever printed on a row of the bar; the owner's reasoning is
 * under **The find bar's order** in docs/handbook.md. The picker reads none of them.
 *
 * WHAT A SHUT ROW IS FOR
 *
 * A place Google calls temporarily closed used to be left out of the roll
 * altogether, on the argument that it is not somewhere to send anybody. That
 * made the find bar answer "Nothing matches" to the name of a place that is
 * on that street with its sign up, which reads as the site not knowing the
 * city. So the row is in the roll now, carrying `closed: true`, for the one
 * reader that can say so beside it: the find bar draws it under every open
 * row with Google's words on it. Nothing else offers one — `?q=` drops them
 * in findIndex(), so the app and the blog editor's picker answer as they
 * did, and the lists page's picker leaves them out of the roll it reads. A
 * Google row tied to a place of mine lends that place nothing here: whether
 * a place of mine is shut is `closed` in data/restaurants.json and nobody
 * else's to say.
 */

import { json, catalogue, dataFile, nearTallinn, tagsOf, venueEntry, venuesByIds, wrongDatabase,
  googleTable, venueMarks } from './_lib.js';
import { coloKey, deployStamp, fromColo, keepInColo } from '../_shell.js';
import { find, findIndex, packIndex, unpackIndex } from './_find.js';
import { kitchensOf } from './venues.js';

/* How a name is compared when deciding whether two rows are one place. The
   same folding the map's search and the picker's do, so "Põhjala" and
   "Pohjala" are one name here too. */
function fold(value) {
  return String(value == null ? '' : value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

/* Google's word for a door that should open again, as the export writes it. */
const SHUT = 'Temporarily closed';

/* Google's tags for a row as words to search by: lowercase, "Ramen
   Restaurant" as "ramen", none twice. NOT_A_TAG is what the export says of
   a place that is not about eating there — a third of the rows are a "Food
   Store" or do "Meal Takeaway" — and a tag that was only "Restaurant" says
   nothing the map's own type does not. */
const NOT_A_TAG = new Set([
  'restaurant', 'service', 'food store', 'meal takeaway', 'meal delivery', 'food delivery',
  'catering service', 'manufacturer', 'association or organization', 'event venue',
  'wholesaler', 'supplier'
]);

function tagsFor(row) {
  const tags = tagsOf(row)
    .split(';')
    .map((tag) => tag.trim().toLowerCase().replace(/\s+restaurant$/, ''))
    .filter((tag) => tag && !NOT_A_TAG.has(tag));
  return [...new Set(tags)];
}

/* The export's half of the roll, out of the copy of google_venues the
   isolate keeps — googleTable() in ./_lib.js. hidden is the curation switch —
   a duplicate, or a car park Google thinks is a restaurant. missing_since is
   a row the last sync no longer carried. A place Google calls temporarily
   closed is kept, and says so: see WHAT A SHUT ROW IS FOR at the top. A row
   carries `rank` and `kind` where the table has them, and the roll does
   without where it does not. */
function googleRows(table) {
  return [...table.rows.values()].filter((row) => !row.hidden && row.missing_since == null);
}

/* Where the colo keeps the roll: this route's bare address, filed under the
   deployment's two files the roll is made of, Google's two marks and
   ROLL_SHAPE — so a deploy that changed either file, or a write that changed
   a row, files the next roll somewhere new. Null without the marks, where
   nothing is kept in the colo. ROLL_SHAPE moves when the code that builds a
   row does: a deploy that changes kitchensOf() or tagsFor() and neither file
   would otherwise be answered out of yesterday's roll until ROLL_TTL let it
   go. */
const ROLL_FROM = ['/data/places.json', '/data/serves.json'];
const ROLL_SHAPE = '1';
const ROLL_TTL = 86400;
const ROLL_RULE = 'public, max-age=300';

async function rollKey(context, soon) {
  if (typeof caches === 'undefined') return null;
  const marks = await venueMarks(context.env, soon);
  if (!marks) return null;
  const stamp = await deployStamp(context, ROLL_FROM).catch(() => null);
  if (!stamp) return null;
  return coloKey(new URL('/api/v1/find', context.request.url).toString(),
    [stamp, marks.all, marks.some, ROLL_SHAPE].join('.'));
}

/* The whole roll, merged and sorted: what a bare GET answers, and what ?q=
   searches. Null when the map's half cannot be read. Kept in the isolate and
   in the colo under rollKey(), and built only where neither has it — see WHY
   IT IS CACHED at the top — and only a roll that has Google's half in it is
   kept, so a database that failed to answer is asked again on the next
   request rather than leaving the find bar without the city. `soon` is a
   search that found nothing: see venueMarks(). */
let kept = null;
let keptKey = '';

async function cityRoll(context, soon) {
  const { env } = context;
  const key = await rollKey(context, soon);
  if (key && kept && keptKey === key.url) return kept;
  if (key) {
    const hit = await caches.default.match(key).catch(() => null);
    const roll = hit ? await hit.json().catch(() => null) : null;
    if (Array.isArray(roll)) {
      kept = roll;
      keptKey = key.url;
      return roll;
    }
  }

  let table = null;
  if (env.DB && !(await wrongDatabase(env))) {
    table = await googleTable(env, soon).catch(() => null);
  }
  /* No key — the marks unreadable, or no Cache API — and the roll is kept
     in the isolate alone, by the version of the table's copy, as it was
     before the colo kept it. */
  const tableKey = table ? 'table:' + table.version : '';
  if (!key && kept && tableKey && keptKey === tableKey) return kept;

  /* The map's places first: they carry ids that are already written into
     lists, and they are the only rows that link to a write-up. Unreadable is
     not fatal — the export below is most of the roll — but it is the half
     this site actually stands behind, so it is worth saying nothing at all
     rather than answering a catalogue that lost it. */
  let roll;
  try {
    roll = await catalogue(context);
  } catch (e) {
    return null;
  }

  const out = [...roll.values()].map((p) => ({
    id: p.id,
    name: p.name,
    address: p.address || '',
    lat: typeof p.lat === 'number' ? p.lat : null,
    lng: typeof p.lng === 'number' ? p.lng : null,
    map: !!p.map,
    mapId: null,
    kitchens: [],
    tags: []
  }));

  /* What the merge refuses: an id already in the answer, a Google row the
     table has tied to a place on my map, and a row whose name is a name the
     catalogue already carries. */
  const mine = new Map(out.map((p) => [p.id, p]));
  const ids = new Set(mine.keys());
  const names = new Set(out.map((p) => fold(p.name)));

  /* The export is the wider half and the one that can be missing: a preview
     database with the schema applied but no sync run against it has the table
     and no rows in it, and the picker should still open on the map's places
     rather than on an error. */
  if (table) {
    /* The open rows first, so that of two rows with one name — a branch
       that shut and the one still trading — the open one is the one the
       name keeps. */
    const rows = googleRows(table);
    rows.sort((a, b) => (a.status === SHUT) - (b.status === SHUT));

    for (const row of rows) {
      if (typeof row.name !== 'string' || !row.name) continue;
      if (ids.has(row.place_id)) continue;
      if (row.map_id && ids.has(row.map_id)) {
        /* The row goes, and what Google says it cooks stays with the place
           it is a row for — and so do Google's numbers for it, which the
           find bar orders my places by and never prints: see "The find
           bar's order" at the top. */
        const place = mine.get(row.map_id);
        place.kitchens = kitchensOf(row);
        place.tags = tagsFor(row);
        if (typeof row.rating === 'number') place.rating = row.rating;
        if (typeof row.reviews === 'number') place.reviews = row.reviews;
        if (typeof row.rank === 'number') place.rank = row.rank;
        if (row.category) place.category = row.category;
        continue;
      }
      const name = fold(row.name);
      if (names.has(name)) continue;
      ids.add(row.place_id);
      names.add(name);
      const entry = { ...venueEntry(row), kitchens: kitchensOf(row), tags: tagsFor(row), category: row.category || '' };
      if (typeof row.rank === 'number') entry.rank = row.rank;
      if (row.status === SHUT) entry.closed = true;
      out.push(entry);
    }
  }

  /* What each is known to serve, on either half, by the id it has here. */
  const serves = await dataFile(context, '/data/serves.json').catch(() => null);
  const served = new Map(((serves && serves.places) || []).map((entry) => [entry.id, entry.serves]));
  for (const row of out) {
    if (served.has(row.id)) row.serves = served.get(row.id);
  }

  /* Alphabetical, folded, so the sheet reads down the way a phone book does
     and a place is where somebody expects to find it whichever roll it came
     from. Each name is folded once rather than twice a comparison: a sort
     of some twelve hundred rows compares them some fourteen thousand times,
     and the folding — normalize() and two expressions — was nine
     milliseconds of a fresh isolate's first answer, the most of anything in
     it but the kitchens (`node tools/cpuperf.mjs --profile find`). */
  const folded = new Map(out.map((row) => [row, fold(row.name)]));
  out.sort((a, b) => {
    const x = folded.get(a);
    const y = folded.get(b);
    return x < y ? -1 : x > y ? 1 : 0;
  });

  if (table) {
    kept = out;
    keptKey = key ? key.url : tableKey;
  }
  if (table && key) {
    context.waitUntil(caches.default.put(key, new Response(JSON.stringify(out), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=' + ROLL_TTL }
    })).catch(() => {}));
  }
  return out;
}

/* ?q= — the one search of the city: the app's map and its picker, the blog
   editor's picker, and in time the find bar. ./_find.js is the matching and
   says why it is the find bar's own; this is what it is handed.

   The roll's haystacks are folded once per roll and kept beside it, with the
   three files that say what a kind is called and what only the map knows
   about a place of mine — data/map.json for its kinds, its dishes and
   whether it has shut. Each is read through the five-minute readers in
   ./_lib.js, and a file that cannot be read costs the words it carried and
   not the search. */
const SEARCH_MAX = 20;
const SEARCH_MOST = 60;

let index = null;
let indexOf = null;

/* The three files the index is folded out of, which its colo key carries
   beside the roll's. */
const INDEX_FROM = ['/data/taxonomy.json', '/data/cuisines.json', '/data/map.json'];

async function searchIndex(context, roll) {
  if (indexOf === roll) return index;

  /* The colo's copy, kept beside the roll under the roll's key and these
     files' — packIndex() in ./_find.js. Only where the roll is itself the
     colo's under the same key, which is what makes the two the same rows. */
  const rolled = await rollKey(context);
  const stamp = rolled && keptKey === rolled.url && (await deployStamp(context, INDEX_FROM).catch(() => null));
  const key = stamp ? new Request(rolled.url + '&index=' + stamp) : null;
  if (key) {
    const hit = await caches.default.match(key).catch(() => null);
    const kept = hit ? unpackIndex(roll, await hit.json().catch(() => null)) : null;
    if (kept) {
      index = kept;
      indexOf = roll;
      return index;
    }
  }

  const file = (path) => dataFile(context, path).catch(() => null);
  const [taxonomy, cuisines, map] = await Promise.all([
    file('/data/taxonomy.json'), file('/data/cuisines.json'), file('/data/map.json')
  ]);
  index = findIndex(
    roll,
    (taxonomy && taxonomy.types) || [],
    (cuisines && cuisines.cuisines) || [],
    new Map((Array.isArray(map) ? map : []).map((place) => [place.id, place]))
  );
  indexOf = roll;
  if (key) {
    context.waitUntil(caches.default.put(key, new Response(JSON.stringify(packIndex(index)), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=' + ROLL_TTL }
    })).catch(() => {}));
  }
  return index;
}

/* `near=lat,lng` and `bbox=south,west,north,east`, each a list of numbers
   near Tallinn or nothing at all: a point somewhere else measures nothing
   worth ordering by. */
function numbers(value, count) {
  const out = String(value || '').split(',').map(Number);
  return out.length === count && out.every(Number.isFinite) ? out : null;
}

async function search(context, roll, query) {
  const typed = String(query.get('q') || '').slice(0, 80);
  const near = numbers(query.get('near'), 2);
  const limit = Math.floor(Number(query.get('limit')));
  return find(await searchIndex(context, roll), typed, {
    near: near && nearTallinn(near[0], near[1]) ? { lat: near[0], lng: near[1] } : null,
    box: numbers(query.get('bbox'), 4),
    limit: limit >= 1 ? Math.min(limit, SEARCH_MOST) : SEARCH_MAX
  });
}

/* ?ids=a,b,… — the places a post's cards name, for the name and the street
   on each card, without the roll. The map's out of the catalogue, open or
   closed; the rest out of the export by key, hidden or shut included, since a
   card written last spring still says which place it was. Fifty at most. */
async function byIds(context, ids) {
  let roll;
  try {
    roll = await catalogue(context);
  } catch (e) {
    return null;
  }
  const out = [];
  const rest = [];
  for (const id of ids) {
    const p = roll.get(id);
    if (p) out.push({ id: p.id, name: p.name, address: p.address || '', map: !!p.map });
    else rest.push(id);
  }
  if (rest.length && context.env.DB && !(await wrongDatabase(context.env))) {
    const found = await venuesByIds(context.env, rest).catch(() => new Map());
    for (const v of found.values()) out.push({ id: v.id, name: v.name, address: v.address || '', map: false });
  }
  return out;
}

export async function onRequestGet(context) {
  const query = new URL(context.request.url).searchParams;

  if (query.has('ids')) {
    const ids = [...new Set(String(query.get('ids')).split(',').filter((id) => id && id.length <= 128))].slice(0, 50);
    const out = await byIds(context, ids);
    return out ? json(out, 200, 300) : json({ error: 'places' }, 503);
  }

  /* The whole roll is the colo's bytes as they were kept, handed on without
     being read: no parse, no build — the one answer of this route a fresh
     isolate gives inside a couple of milliseconds. */
  if (!query.has('q')) {
    const key = await rollKey(context);
    const hit = key && (await fromColo(context.request, key, ROLL_RULE).catch(() => null));
    if (hit) return hit;
  }

  const roll = await cityRoll(context);
  if (!roll) return json({ error: 'places' }, 503);
  if (!query.has('q')) return json(roll, 200, 300);

  /* Nothing found from three letters, and the likeliest reason is a place
     somebody has just looked up on Google Maps through another isolate: ask
     the table what changed, at most once a minute — googleTable() in
     ./_lib.js — and search again if anything did. */
  const found = await search(context, roll, query);
  if (found.length || String(query.get('q') || '').trim().length < 3) return json(found, 200, 300);
  const again = await cityRoll(context, true);
  if (!again || again === roll) return json(found, 200, 300);
  return json(await search(context, again, query), 200, 300);
}
