/**
 * Tallinn Tastebuds — walking a list.
 *
 * A list is a set of places, and the question about a set of places is
 * whether you have been to them. This is that, as a game: a member starts a
 * walk on any list they can read, goes to each place, presses Check in while
 * standing there, and is finished when every place on the list is checked.
 * It may take an afternoon or a month. Nothing is bought and nobody at the
 * place is asked anything.
 *
 * GET  /api/v1/walk?list=<id>
 *
 *   { ready, user, admin, radius,
 *     walk:   null | { started, finished, mode, note, order: [place, …] },
 *     checks: [ { place, at, note } ],          the reader's own
 *     board:  [ { name, started, finished, mode, note } ]
 *                                               everybody who finished, fastest first
 *     notes:  [ { place, name, note, at } ] }   everybody's comments, newest first
 *
 *   Open to anybody who can read the list: the board and the comments are
 *   public, the way the list is. `walk` and `checks` are the session's own
 *   and empty without one. `ready: false` is a database that has not had
 *   the two tables applied yet, and the page then draws the route and no
 *   way to start — see WHEN THE TABLES ARE NOT THERE.
 *
 * GET  /api/v1/walk?list=<id>&who=<name>
 *
 *   { ready, who, checks: [ { place, at } ] }
 *
 *   One finisher's own walk, leg by leg — HOW SOMEBODY ELSE WALKED IT.
 *
 * GET  /api/v1/walk?mine=1
 *
 *   { ready, mine: null | { id, title, pin, checked, total },
 *     walks: [ the same shape … ] }
 *
 *   The session's own walks that are still going, the one last moved first
 *   and at most GOING of them, for the Play card on the front page —
 *   assets/discover.js, which asks only when somebody is signed in and puts
 *   them at the front of the routes it can be swiped through. `mine` is the
 *   first of them, as it was before there were several. Empty signed out,
 *   with nothing going, or where a list has since gone private or away.
 *
 * POST /api/v1/walk  { action, list, … }   a session, every one
 *
 *   start   { order?, mode? }    begins the walk; pressing it twice is one walk
 *   mode    { mode }             `foot`, `bike`, `car` or `mixed`, asked once
 *                                the walk is finished and changeable after
 *   check   { lat, lng }         checks the nearest unchecked place, if it is
 *                                within RADIUS metres; 409 `far` otherwise,
 *                                with the place and how far it is
 *   note    { place, note }      a comment on a place the session has checked,
 *                                or with place '' on the whole of a finished
 *                                walk; '' takes it away
 *   order   { order }            the member's own order; [] is the shortest again
 *   again   {}                   throws the walk away — its checks, their
 *                                comments, its time on the board — so that
 *                                Start begins a new one
 *   unnote  { place, name }      the owner of the site taking down somebody's
 *                                comment, and nobody else
 *
 *   Each answers what GET does, so the page redraws from one shape.
 *
 * WHERE YOU ARE IS READ AND FORGOTTEN
 *
 * A check sends the phone's coordinates, and this compares them with the
 * coordinates of the places left and stores which place and when. The
 * coordinates themselves are in no table, no log line and no count — the
 * same promise /api/v1/route makes, kept the same way. What is stored is what
 * the board then shows: that this account stood at this door at this time.
 *
 * HOW SOMEBODY ELSE WALKED IT
 *
 * The board said how long a walk took and nothing about how it went, and
 * the interesting half is the parts: that this person did the two bakeries
 * on Telliskivi eighteen minutes apart and then left the far one for a
 * week. Every one of those times is already in `walk_checks`, so a name on
 * the board opens into the places in the order they were really checked —
 * which is often not the order the route suggested — with the gap between
 * each pair. It is a read of its own, made when a name is pressed rather
 * than carried by every load of the page, because most readers press none
 * of them and a board holds fifty.
 *
 * Only a finished walk opens, which is the rule the board is drawn by
 * already: being on it is what made these times public, and a walk still
 * going belongs to the person walking it. What comes back is the place and
 * the time and nothing else — there were never any coordinates to give.
 *
 * IT CAN BE FAKED, AND THAT IS ACCEPTED
 *
 * A browser's location is whatever the browser says it is. Nothing here can
 * tell a person on Telliskivi from a person with developer tools open, and
 * nothing here pretends to. The prize for finishing is the owner's to hand
 * out by hand and is not in this code, which is where a judgement about
 * whether somebody really walked it belongs.
 *
 * HOW THEY WENT ROUND
 *
 * A walk is not only walked. How somebody went — on foot, by bike, by car,
 * or a mix of them — is theirs to say, and it is said once, at the end:
 * the card of a finished walk asks "How did you go round?" and the answer
 * is the word beside their time on the board, since an hour by car and an
 * hour on foot are not the same hour. It is asked at the end because that
 * is when anybody knows, and because the estimate on the card no longer
 * needs it — the page shows the time on foot, by bike and by car side by
 * side. One board for all of them, the owner's decision: the word says how
 * the time was made and the reader weighs it.
 *
 * Taken on trust like everything else here, and changeable after the
 * finish as often as its walker likes. A walk nobody has said anything
 * about is '' and the board says nothing beside it. Until 2026-11-13 the
 * page asked before the start, with `foot` already pressed, so the walks
 * from before then say `foot` whether anybody chose it or not; they are
 * left as they are. A phone holding an old page still sends a mode with
 * Start, and it is kept.
 *
 * THE ORDER IS A SUGGESTION
 *
 * The page works out the shortest order in the browser and a member may
 * drag it into their own; that order is stored here so it follows them to
 * another phone. A check ignores it entirely: whichever unchecked place is
 * nearest is the one that is checked, so the places can be walked in any
 * order at all.
 *
 * FINISHED IS DECIDED AT THE CHECK
 *
 * A walk is finished at the moment a check leaves no place with a location
 * unchecked, and stays finished: a place its author adds to the list a week
 * later does not take anybody's name off the board. A place with no
 * location — a row the catalogue has lost — cannot be stood at and is not
 * counted either way.
 *
 * STARTING AGAIN THROWS THE FIRST ONE AWAY
 *
 * There is one walk per person per list, so starting again is not a second
 * row: it deletes the first, with every check and comment on it, and the
 * name comes off the board until the new one is finished. Keeping the old
 * time while a new clock runs would be two walks under one key, and a board
 * that showed the better of them would be a board anybody could improve by
 * trying until it came out right. The page asks before it sends this.
 *
 * WHEN THE TABLES ARE NOT THERE
 *
 * db/schema.sql is applied by hand and there is always an afternoon between
 * the deploy and somebody running it. Until then GET answers `ready: false`
 * with empty rows and every POST is 503 `not-ready`; the list page is
 * untouched, because nothing in assets/ waits on this route.
 *
 * NOTHING HERE IS CACHED, for the reason nothing in ./lists.js is: `walk`
 * and `checks` are per person.
 */

import { json, sessionUser, wrongDatabase, together, km } from './_lib.js';
import { readList, LIST_ID } from './_lists.js';
import { adminIds } from './_admin.js';
import { asUsername } from './_account.js';
import { countUse } from './_visitors.js';

/* How near a door counts as being at it, in metres. Wide enough for a phone
   between the stone walls of the Old Town, where a fix is off by thirty or
   forty, and narrow enough that the next street is not the same place.
   Restated as the page's own sentence through `radius` in the answer, so
   there is one number. */
const RADIUS = 75;

/* The longest comment, the same 280 a sentence on a list gets. Restated as
   MAX_NOTE in assets/walk.js, whose field is the only one that writes it. */
const MAX_NOTE = 280;

/* The most places an order may name — MAX_ITEMS in ./lists.js, which is the
   most a list holds. */
const MAX_ORDER = 50;

/* How many names the board carries and how many comments a list does. A
   list walked by more than fifty people is a problem worth having, and is
   the day this becomes a page of its own. */
const BOARD = 50;
const NOTES = 100;

/* How many walks still going ?mine=1 answers. Somebody with more than five
   half-done has a list page for each, and the Play card is a nudge back to
   the latest of them rather than an index. */
const GOING = 5;

/* The ways to go round — HOW THEY WENT ROUND. Anything else, '' included,
   is a walk nobody has said anything about. Restated as MODES in
   assets/walk.js and assets/discover.js. */
const MODES = ['foot', 'bike', 'car', 'mixed'];
const modeOf = (raw) => (MODES.includes(raw) ? raw : '');

/* Everything the page draws, in one answer. `list` has been read through
   readList() by the caller, so a private list has already been refused. */
async function answer(env, list, user, extra) {
  const out = {
    ready: true,
    user: user ? user.username : null,
    admin: !!user && adminIds(env).has(String(user.id).toLowerCase()),
    radius: RADIUS,
    walk: null,
    checks: [],
    board: [],
    notes: [],
    ...extra
  };

  try {
    const board = await env.DB
      .prepare(
        'SELECT u.username AS name, w.started_at AS started, w.finished_at AS finished, ' +
        'w.mode AS mode, w.note AS note ' +
        'FROM walks w JOIN users u ON u.id = w.user_id ' +
        'WHERE w.list_id = ? AND w.finished_at IS NOT NULL ' +
        'ORDER BY (w.finished_at - w.started_at), w.finished_at LIMIT ?'
      )
      .bind(list.id, BOARD)
      .all();
    out.board = board.results.map((row) => ({ ...row, mode: modeOf(row.mode) }));

    const notes = await env.DB
      .prepare(
        'SELECT c.place AS place, u.username AS name, c.note AS note, c.checked_at AS at ' +
        'FROM walk_checks c JOIN users u ON u.id = c.user_id ' +
        "WHERE c.list_id = ? AND c.note != '' ORDER BY c.checked_at DESC LIMIT ?"
      )
      .bind(list.id, NOTES)
      .all();
    out.notes = notes.results;

    if (user) {
      const walk = await env.DB
        .prepare('SELECT started_at, finished_at, route, mode, note FROM walks WHERE user_id = ? AND list_id = ?')
        .bind(user.id, list.id)
        .first();
      if (walk) {
        out.walk = {
          started: walk.started_at,
          finished: walk.finished_at,
          mode: modeOf(walk.mode),
          note: walk.note,
          order: orderOf(walk.route)
        };
        const checks = await env.DB
          .prepare(
            'SELECT place, checked_at AS at, note FROM walk_checks ' +
            'WHERE user_id = ? AND list_id = ? ORDER BY checked_at'
          )
          .bind(user.id, list.id)
          .all();
        out.checks = checks.results;
      }
    }
  } catch (e) {
    /* The tables are not applied here yet. The page draws the route and
       nothing to press — WHEN THE TABLES ARE NOT THERE. */
    return { ...out, ready: false, walk: null, checks: [], board: [], notes: [] };
  }
  return out;
}

/* The stored order as the array it was, or [] for anything else. */
function orderOf(text) {
  try {
    const order = JSON.parse(text || '[]');
    return Array.isArray(order) ? order.filter((p) => typeof p === 'string') : [];
  } catch (e) {
    return [];
  }
}

/* An order somebody sent, held to the places this list has: an id it does
   not hold is dropped rather than refused, since the list may have changed
   under the page that sent it. */
function cleanOrder(raw, list) {
  if (!Array.isArray(raw)) return [];
  const on = new Set(list.items.map((item) => item.place));
  const seen = new Set();
  return raw
    .slice(0, MAX_ORDER)
    .filter((p) => typeof p === 'string' && on.has(p) && !seen.has(p) && seen.add(p));
}

/* The places somebody can stand at. */
export function doors(list) {
  return list.items.filter((item) => typeof item.lat === 'number' && typeof item.lng === 'number');
}

/* One finisher's own walk, leg by leg: the places in the order they were
   actually checked and the second each check happened, which is what the
   list's page draws under a name on the board — HOW SOMEBODY ELSE WALKED IT.

   Only for a walk that is finished, which is the same rule the board is
   drawn by: a name is on it because its owner walked the whole list, and
   nothing here opens a walk that is still going. The coordinates of a check
   were never stored, so this is the place and the time and nothing else. */
async function trace(env, list, name) {
  const rows = await env.DB
    .prepare(
      'SELECT c.place AS place, c.checked_at AS at FROM walk_checks c ' +
      'JOIN users u ON u.id = c.user_id ' +
      'JOIN walks w ON w.user_id = c.user_id AND w.list_id = c.list_id ' +
      'WHERE c.list_id = ? AND u.username = ? AND w.finished_at IS NOT NULL ' +
      'ORDER BY c.checked_at LIMIT ?'
    )
    .bind(list.id, name, MAX_ORDER)
    .all();
  return rows.results;
}

/* The session's walks that are still going — GET ?mine=1 — the one last
   moved first: the later of when it was started and its latest check, so the
   list somebody was out on yesterday leads the one they started last month
   and left. At most GOING of them, each read through readList() like every
   other list, so one that has gone private or away since is nothing to go
   back to and is dropped; `total` is its doors, the number a check counts
   towards, and `checked` how many of this walk's checks are still among them.
   `mine` is the first of `walks`, kept for a page from before the deck. */
async function going(context, user) {
  if (!user) return { ready: true, mine: null, walks: [] };
  const { env } = context;
  try {
    const { results: walks } = await env.DB
      .prepare(
        'SELECT w.list_id AS id, MAX(w.started_at, COALESCE(MAX(c.checked_at), 0)) AS moved ' +
        'FROM walks w LEFT JOIN walk_checks c ON c.user_id = w.user_id AND c.list_id = w.list_id ' +
        'WHERE w.user_id = ? AND w.finished_at IS NULL ' +
        'GROUP BY w.list_id ORDER BY moved DESC LIMIT ?'
      )
      .bind(user.id, GOING)
      .all();
    if (!walks.length) return { ready: true, mine: null, walks: [] };
    const [lists, checks] = await Promise.all([
      Promise.all(walks.map((walk) => readList(context, walk.id, user))),
      env.DB
        .prepare(
          'SELECT c.list_id AS id, c.place AS place FROM walk_checks c ' +
          'JOIN walks w ON w.user_id = c.user_id AND w.list_id = c.list_id ' +
          'WHERE c.user_id = ? AND w.finished_at IS NULL'
        )
        .bind(user.id)
        .all()
    ]);
    const out = lists.filter(Boolean).map((list) => {
      const left = new Set(doors(list).map((item) => item.place));
      const checked = checks.results.filter((row) => row.id === list.id && left.has(row.place)).length;
      return { id: list.id, title: list.title, pin: list.pin, checked, total: left.size };
    });
    return { ready: true, mine: out[0] || null, walks: out };
  } catch (e) {
    /* The tables are not applied here — WHEN THE TABLES ARE NOT THERE. */
    return { ready: false, mine: null, walks: [] };
  }
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const id = url.searchParams.get('list') || '';
  /* asUsername() and not the raw parameter: every route that takes a name
     goes through it rather than keeping a copy of what a username may be. */
  const who = asUsername(url.searchParams.get('who'));
  const empty = { ready: false, user: null, admin: false, radius: RADIUS, walk: null, checks: [], board: [], notes: [] };
  const mine = url.searchParams.get('mine') === '1';

  if (!env.DB || await wrongDatabase(env)) {
    if (mine) return json({ ready: false, mine: null, walks: [] }, 200);
    return json(who ? { ready: false, who, checks: [] } : empty, 200);
  }

  const user = await sessionUser(request, env);
  if (mine) return json(await going(context, user), 200);
  const list = await readList(context, id, user);
  if (!list) return json({ error: 'not-found' }, 404);

  /* `who` asks for that one person's walk instead of the page's own state:
     a second, small read made when a name on the board is pressed, rather
     than every walk of every list arriving with the page. A name with no
     finished walk answers an empty trace, which is what a walk thrown away
     since the board was drawn looks like. */
  if (who) {
    try {
      return json({ ready: true, who, checks: await trace(env, list, who) }, 200);
    } catch (e) {
      /* The tables are not applied here — WHEN THE TABLES ARE NOT THERE. */
      return json({ ready: false, who, checks: [] }, 200);
    }
  }

  return json(await answer(env, list, user), 200);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!env.DB) return json({ error: 'no-database' }, 503);
  if (await wrongDatabase(env)) return json({ error: 'wrong-database' }, 503);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'malformed' }, 400);
  }

  const user = await sessionUser(request, env);
  if (!user) return json({ error: 'signed-out' }, 401);

  /* Readable by this session, which is the whole of who may walk it: a
     public list, or the session's own. */
  const list = await readList(context, typeof body.list === 'string' ? body.list : '', user);
  if (!list || !LIST_ID.test(list.id)) return json({ error: 'not-found' }, 404);

  const action = body.action;
  const run = { start, mode, check, note, order, again, unnote }[action];
  if (!run) return json({ error: 'malformed' }, 400);

  try {
    return await countUse(context, 'lists', 'walk_' + action, run(env, list, user, body), user);
  } catch (e) {
    return json({ error: 'not-ready' }, 503);
  }
}

/* Pressing Start twice is one walk, and the first press is the one the
   clock runs from. */
async function start(env, list, user, body) {
  await env.DB
    .prepare('INSERT OR IGNORE INTO walks (user_id, list_id, started_at, route, mode) VALUES (?, ?, ?, ?, ?)')
    .bind(user.id, list.id, Date.now(), JSON.stringify(cleanOrder(body.order, list)), modeOf(body.mode))
    .run();
  return json(await answer(env, list, user), 200);
}

/* Any time there is a walk, and the page asks once it is finished — HOW
   THEY WENT ROUND. Something that is not one of MODES is refused rather
   than kept as nothing, so a typo cannot unsay an answer. */
async function mode(env, list, user, body) {
  if (!modeOf(body.mode)) return json({ error: 'mode' }, 400);
  const done = await env.DB
    .prepare('UPDATE walks SET mode = ? WHERE user_id = ? AND list_id = ?')
    .bind(modeOf(body.mode), user.id, list.id)
    .run();
  if (!done.meta.changes) return json({ error: 'not-started' }, 409);
  return json(await answer(env, list, user), 200);
}

async function check(env, list, user, body) {
  const here = { lat: Number(body.lat), lng: Number(body.lng) };
  if (!Number.isFinite(here.lat) || !Number.isFinite(here.lng)) return json({ error: 'malformed' }, 400);

  const walk = await env.DB
    .prepare('SELECT finished_at FROM walks WHERE user_id = ? AND list_id = ?')
    .bind(user.id, list.id)
    .first();
  if (!walk) return json({ error: 'not-started' }, 409);

  const { results } = await env.DB
    .prepare('SELECT place FROM walk_checks WHERE user_id = ? AND list_id = ?')
    .bind(user.id, list.id)
    .all();
  const done = new Set(results.map((r) => r.place));
  const left = doors(list).filter((item) => !done.has(item.place));
  if (!left.length) return json(await answer(env, list, user), 200);

  /* Somewhere in another country than a place is far from it, and is said
     so without a distance: "you are 1,900 km from Pudel" is a sentence
     about a VPN or a desk abroad, not about a walk. together() in ./_lib.js
     is the test, since a list made from Rattatee can be of places in
     Finland, Latvia or Lithuania and is walked there. */
  let nearest = null;
  let metres = Infinity;
  for (const item of left) {
    if (!together(here, item)) continue;
    const d = km(here, item) * 1000;
    if (d < metres) { metres = d; nearest = item; }
  }
  if (!nearest || metres > RADIUS) {
    return json({
      error: 'far',
      place: nearest ? nearest.place : null,
      meters: nearest ? Math.round(metres) : null
    }, 409);
  }

  const now = Date.now();
  const statements = [
    env.DB
      .prepare('INSERT OR IGNORE INTO walk_checks (user_id, list_id, place, checked_at) VALUES (?, ?, ?, ?)')
      .bind(user.id, list.id, nearest.place, now)
  ];
  /* The last one — FINISHED IS DECIDED AT THE CHECK. Only where it is not
     finished already, so the time on the board is the first time. */
  if (left.length === 1) {
    statements.push(env.DB
      .prepare('UPDATE walks SET finished_at = ? WHERE user_id = ? AND list_id = ? AND finished_at IS NULL')
      .bind(now, user.id, list.id));
  }
  await env.DB.batch(statements);

  return json(await answer(env, list, user, { checked: nearest.place }), 200);
}

/* A comment goes on a check, or on a walk that is finished, and nowhere
   else: either statement can only touch a row this session made by standing
   somewhere, so nobody comments on a place they have not been to, nobody
   sums up a walk they have not done, and nobody writes on somebody else's
   row. */
async function note(env, list, user, body) {
  const place = typeof body.place === 'string' ? body.place : '';
  const text = String(body.note || '').replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE);
  const done = await (place
    ? env.DB
      .prepare('UPDATE walk_checks SET note = ? WHERE user_id = ? AND list_id = ? AND place = ?')
      .bind(text, user.id, list.id, place)
    : env.DB
      .prepare('UPDATE walks SET note = ? WHERE user_id = ? AND list_id = ? AND finished_at IS NOT NULL')
      .bind(text, user.id, list.id)
  ).run();
  if (!done.meta.changes) return json({ error: 'not-checked' }, 409);
  return json(await answer(env, list, user), 200);
}

async function order(env, list, user, body) {
  const done = await env.DB
    .prepare('UPDATE walks SET route = ? WHERE user_id = ? AND list_id = ?')
    .bind(JSON.stringify(cleanOrder(body.order, list)), user.id, list.id)
    .run();
  if (!done.meta.changes) return json({ error: 'not-started' }, 409);
  return json(await answer(env, list, user), 200);
}

/* STARTING AGAIN THROWS THE FIRST ONE AWAY. Both tables in one batch, so a
   walk is never left without its checks or checks without their walk. */
async function again(env, list, user) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM walk_checks WHERE user_id = ? AND list_id = ?').bind(user.id, list.id),
    env.DB.prepare('DELETE FROM walks WHERE user_id = ? AND list_id = ?').bind(user.id, list.id)
  ]);
  return json(await answer(env, list, user), 200);
}

/* The comments are public and written by anybody with an account, so
   somebody has to be able to take one down, and it is the owner of the
   site: ADMINS, the same list the pages under /admin/ are locked to. The
   check stays; only the words go. */
async function unnote(env, list, user, body) {
  if (!adminIds(env).has(String(user.id).toLowerCase())) return json({ error: 'not-found' }, 404);
  const place = typeof body.place === 'string' ? body.place : '';
  const whose = 'user_id = (SELECT id FROM users WHERE username = ?)';
  await (place
    ? env.DB
      .prepare("UPDATE walk_checks SET note = '' WHERE list_id = ? AND place = ? AND " + whose)
      .bind(list.id, place, asUsername(body.name))
    : env.DB
      .prepare("UPDATE walks SET note = '' WHERE list_id = ? AND " + whose)
      .bind(list.id, asUsername(body.name))
  ).run();
  return json(await answer(env, list, user), 200);
}
