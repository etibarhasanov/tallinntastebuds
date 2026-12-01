/**
 * Tallinn Tastebuds — the way from here to a place: on foot, by bike, by bus
 * or by car.
 *
 * GET /api/v1/route?from=59.4370,24.7536&to=59.4389,24.7291[&mode=foot|bike|car|bus][&heading=250][&avoid=mainroads,cobbles]
 *                    [&at=2026-11-29T18:30[&arrive=1]]
 *
 *   mode is foot when it is left out. heading is the way the asker is
 *   already moving, in degrees from north — SETTING OFF THE WAY THEY ARE
 *   GOING below. avoid, by bike, is the rider's own rules — A RIDER'S OWN
 *   RULES below — and the owner's when it is left out.
 *
 *   at is when, on Tallinn's clock, and arrive=1 makes it the time to be
 *   there by rather than the time to set off — for the bus, and by bike for
 *   the train, which are the two answers a timetable decides. A walk, a
 *   ride and a drive take as long at midnight as at noon here, so they read
 *   neither. Left out, it is now; past or ahead, it is that time, and more
 *   than WHEN_AHEAD days either way is `400 bad-time`. LEAVING LATER below.
 *
 *   Every answer, refusals included, says `"version": 1` and carries an
 *   `API-Version: 1` header — A VERSION ON EVERY ANSWER below.
 *
 *   foot, bike, car → { "meters": 1830, "seconds": 1320,
 *                 "line": [ [59.4370, 24.7536], … ],
 *                 "steps": [ { "at": [59.4372, 24.7541], "meters": 140,
 *                              "turn": "right", "name": "Narva maantee" },
 *                            … ],
 *                 "others": [ { "meters": 2100, "seconds": 1440,
 *                               "line": [...], "steps": [...] }, … ] }
 *
 *             `meters`, `seconds` and `line` are the way the router likes
 *             best. `others` is up to OTHERS more it found between the same
 *             two points, each in the same three fields — and empty where
 *             it found the one, which on a short way is most of the time.
 *             `steps` is where that way turns — see THE TURNS below.
 *
 *             By bike, `prefer` beside them: { "avoid": ["mainroads"],
 *             "kept": true } — the rules the ways were asked under, and
 *             whether BRouter found them under those rules.
 *
 *   bus  → { "trips": [ { "seconds": 1320, "leave": "14:01",
 *                   "legs": [ { "line": [...] },
 *                             { "name": "17", "color": "0064B0",
 *                               "from": "Vabaduse väljak", "at": "14:09",
 *                               "line": [...] }, … ] }, … ] }
 *
 *             A leg that is a ride carries the line's name; a walk does not.
 *             `leave` is when to set off from the point asked from: the
 *             planner starts the walk so that it reaches the stop as the
 *             ride does, so `seconds` is counted from then and has no wait
 *             in it. A journey that starts on board leaves at its first
 *             ride's `at`.
 *
 * What draws the line on the map when the arrow in a place's top strip is
 * pressed — see paintDirections() and showRoute() in assets/app.js. The bar
 * that stands on the map has four modes, Walk · Bike · Bus · Car, and each asks this
 * route once; the page shows our own answer first and keeps Google's
 * directions as a quiet link under it.
 *
 * WHERE EACH ANSWER COMES FROM
 *
 * Walking and driving are the OpenStreetMap Germany routing service, its foot
 * and car profiles: the same request shape, a different path. Cycling is
 * BRouter first, under the owner's rules — NICE WAYS BY BIKE below — and
 * that service's bike profile where BRouter has no answer. The bike
 * profile prefers cycle paths and lanes and, where there is none, takes a
 * pedestrian street or a footpath at walking pace — so one line can cross
 * the Old Town, which is the thing a bike route from Google cannot do.
 * The bus is
 * peatus.ee, the national journey planner the Transport Administration
 * (Transpordiamet) runs — an OpenTripPlanner over the consolidated timetable
 * of every operator in Estonia, Tallinn's buses, trams and trolleybuses
 * among them, open to anybody without a key. It is asked "from here to there,
 * leaving now" and answers up to TRIPS journeys, each a run of legs: a walk
 * to a stop, a ride, maybe a change, a walk to the door. A journey that is
 * all walking is dropped, because Walk already says that better.
 *
 * NICE WAYS BY BIKE
 *
 * Since 2026-11-23 a bike way is asked of BRouter first, which takes
 * rules with a request where the router takes none. The owner's: a
 * park is ridden, at ten kilometres an hour; a main road, its lane and the
 * path beside it are dearer for their traffic; no way is a big round trip;
 * and of the ways found the quietest is the first. ./_brouter.js asks, and
 * NICE WAYS below is what is made of the answer: up to three ways — two of
 * BRouter's, and a third through a door or where people ride — kept off
 * the streets every bike way keeps off, through a door where one is still
 * a shortcut, in the same fields and the same words as ever.
 *
 * The doors, the ridden way first, keeping off, the spurs, the settling
 * and the ways either side, as the sections after this one have them, are
 * the bike way the router makes. It is the answer where BRouter has none,
 * where the asker gave a heading, and at the two ends of a ride between
 * cities.
 *
 * A BIKE ROUTE AND THE DOORS
 *
 * By bike the router's way is not always the answer. Where a saved ride
 * crossed between two points the router can only join the long way round,
 * or by a path it has a bike pushed along — a door, data/doors.json — and
 * going through it is better, the way through the door, or through as
 * many as three, is the first one and the router's own is the first of
 * `others`. Same fields, same words; DOORS below.
 *
 * And where people have ridden one of the ways between the two points,
 * that way and held their pace on it, it says `ridden: true` beside it —
 * first of the router's ways, where it stands among BRouter's — and where
 * they ride a street none of the ways takes, a way through it can be one
 * of them — RIDDEN below.
 *
 * And by bike some streets are not offered at all. A way that rides Tartu
 * maantee, Liivalaia, Pärnu maantee from Vabaduse väljak to Liivalaia, or
 * Laagna tee for more than a crossing is asked for again round it, and only
 * the ways that keep off are answered — KEEPING OFF below.
 *
 * And by bike no way goes through a wall, a passage the map has and the
 * ground has not: a street shut at one end, a yard behind a gate. Both
 * routers believe the map, so BRouter is told and the router's ways that go
 * through one are left out — WALLS below.
 *
 * And by bike and on foot no way rides out and straight back the way it
 * came — SPURS below. Nor, by bike, does a way keep the bend it made to
 * reach a point it was asked through — SETTLING below.
 *
 * And by bike a way can be a train: ride to a station, an Elron train with
 * the bike on it, ride on. Those are `trains`, answered beside the ways —
 * TRAINS below.
 *
 * And by bike from one city to another, only the ends are refined: the
 * long road between them is the router's, cut at the junctions where it
 * leaves the one city and enters the other, and kept in `route_middles` so
 * the next rider is not asked for it again — LONG RIDES below.
 *
 * A RIDER'S OWN RULES
 *
 * The owner's rules are every rider's until the rider says otherwise.
 * Rattatee has switches for three — keep off main roads' shoulders, on;
 * keep off cobbles, off; keep off stairs, off — and from 2026-11-28 sends
 * them as `avoid`, the words of those that are on: `avoid=mainroads` is
 * the defaults, `avoid=` nothing avoided, and no `avoid` at all, which is
 * every page and every app built before it, the defaults too. A word this
 * does not know is left out rather than refused. ./_brouter.js reads the
 * words and asks BRouter under them — A RIDER'S OWN RULES there — and an
 * answer on the defaults is asked exactly as before, so it is the same
 * answer kept at the edge and the same pinned trips.
 *
 * Only BRouter's ways can keep a rider's rules. With a heading, between
 * cities, and wherever BRouter has no answer, the ways are the router's as
 * they always were, and the answer says so: `prefer` carries the words it
 * read, and `kept` is true only where BRouter found the ways. With main
 * roads not kept off, the ways come quickest first rather than quietest.
 * The streets in KEEP_OFF and the WALLS are kept off under every rule, the
 * one because they are the owner's, the other because they are not there.
 *
 * And every one of those rules is held to the trips it must not move.
 * data/bike-trips.json pins trips across town, two points each and the
 * ways answered between them, confirmed where the owner has looked at them
 * on the map and said they are right, and carrying their words where they
 * said they are wrong. `node tools/routecheck.mjs` runs this file for each
 * over what the two routers were recorded answering, and a change here is
 * run against it before it is pushed: a way that moved is the owner's to
 * judge from a picture, not a pin to rewrite. The owner tries a trip
 * against this route on /admin/ways. The bike ways, pinned in
 * docs/handbook.md.
 *
 * SETTING OFF THE WAY THEY ARE GOING
 *
 * A way asked for in the middle of a ride is not the same question as one
 * asked for standing still. Rattatee asks again when its rider has plainly
 * left the way, and the router, told only where they are, answers the
 * shortest way from that spot — which for somebody riding away from the old
 * way is "turn around", the advice they have just ridden a hundred and
 * fifty metres past. So it sends `heading` with that question, and the
 * router is told to leave the first point within HEADING_RANGE degrees of
 * it: the new way goes on the way the rider is going and turns where it
 * next can. It is rounded to HEADING_STEP degrees so riders on one street
 * share a cached answer, and a heading that is not a number is no heading
 * rather than a refusal, as is one the router has no street for.
 *
 * With a heading the answer is the router's own ways, kept off the streets
 * every bike way keeps off, and nothing put together from doors, which are
 * stitched from the spot outward in whichever direction they run: one that
 * started backwards would be the same "turn around" under another name.
 * Nor is any way put first as ridden, which costs a read of the database
 * that a new way every few hundred metres should not. The one time the
 * answer is BRouter's is where every way the router set off by goes
 * through a wall — WALLS below. Nothing else about the answer changes, and
 * a page or an app that sends none is answered exactly as before.
 *
 * MORE THAN ONE WAY
 *
 * The router is asked for alternatives and answers the ones it thinks are
 * worth a look: different streets, not much longer. They are what the bar on
 * the map and the card in Rattatee offer as a choice, a small button each.
 * The first way stays where it always was, at the top level, so a page or an
 * installed app that reads `meters`, `seconds` and `line` and nothing else
 * is answered exactly as before; `others` is the only thing added. The
 * router says how long and how far and never why one is nicer, so neither
 * does this — though by bike the order says it: BRouter's ways come the
 * quietest first.
 *
 * And by bike, where that leaves fewer than three, the router is asked for
 * a way round on either side of the straight line — EITHER SIDE below.
 *
 * ONE ROUND AT A TIME
 *
 * By bike every refinement below asks the router again, and each used to
 * wait for the one before it: the router, the doors, the streets kept off,
 * the ways either side, the rides, the settling. A round is half a second
 * or more to the router in Germany and back, so a bike way took two to four
 * seconds where a walk takes one request, and on 2026-11-23 the owner found
 * it very slow — six, from Tõnismägi to Viimsi. So whatever needs nothing
 * from the round before it is asked beside it. The two ways round either
 * side need only the ends, and are asked with the router's first request.
 * The router's ways are kept off the streets to keep off while the doors
 * are asked about, and kept off again with the door's way only where a
 * door wins. The first three ways are settled while the rides are read.
 * Every answer is the one it was; what it costs is the requests whose
 * answers go unused — the two ways round on a ride the router already gave
 * three ways for, the streets kept off a second time where a door wins, and
 * one settling where the ridden way was further down than third.
 *
 * THE TURNS
 *
 * The router knows where a way turns as well as where it runs, and until
 * Rattatee wanted to say them aloud nobody asked it. `steps` is that, one
 * object a turn in the order they come: `at`, the corner; `meters`, how far
 * along the way from its start the corner is; `turn`, one of the words in
 * TURNS, or `roundabout` — with `exit`, counted from one, where the router
 * counted it — or `arrive`, which is always the last; and `name`, the street
 * the turn is onto, empty where the router has none. The words are few on
 * purpose: each is one recording in the app, so a sharp left is a left and a
 * slight one is keeping left. Setting off is not a step, and neither is a
 * street that changes its name under a rider going straight on. Corners
 * closer together than KNOT are one step, said as the turn they make
 * between them, since a phone says a corner forty metres out and would
 * otherwise be saying the next while the rider is in this one; and one of
 * OSRM's corners on its own is said as its line bends, or not where it
 * goes straight on (A CORNER ON ITS OWN, by untie()). It is a
 * field added beside `line` in each way and nothing else moves, so the map
 * and an app installed before it read what they always did.
 *
 * A way of BRouter's has the same steps in the same words, out of its own
 * turn hints, and no street's name in any of them: its map carries none.
 * Rattatee's row is then the turn alone.
 *
 * One step is not a corner: `tunnel`, where the way goes into one, with the
 * tunnel's name where the router has it, so Rattatee can say "enter the
 * tunnel" on the Veerenni path under the railway. The router marks the
 * stretch after a junction as a tunnel rather than the tunnel itself, so a
 * path under four tracks is four short tunnels to it; tunnel stretches less
 * than TUNNEL_GAP apart are one tunnel and said once. A word an app does not
 * know is one it leaves out, so a phone with Rattatee from before it hears
 * the turns it always did.
 *
 * WHY A ROUTE HERE AND NOT A FETCH FROM THE BROWSER
 *
 * The same reasons /api/v1/geocode is one. The upstreams are free public
 * infrastructure and a worker can keep an answer in Cloudflare's cache where a
 * page cannot. Both ends are held to Estonia's box and rounded before they go
 * upstream: the start to four decimals, about eleven metres, and the end to
 * five, so the hundred people who press the arrow on one restaurant from one
 * street are one upstream request and a route that starts on the wrong side of
 * the road by a metre is not a different one. A walk, a ride or a drive is cached a
 * day, since streets do not move; a bus journey a minute, since it leaves at
 * a time and the time goes. The browser is told to keep a walk, a ride or a drive for
 * an hour and a bus journey for the same minute.
 *
 * NO SESSION, AND WHY THAT IS FINE
 *
 * Nothing here is private: both ends are the caller's own and a place's own.
 * The route is bounded the other way instead — two points inside the box
 * `inEstonia()` in ./_lib.js draws round the country, a walk of at most MAX_WALK, and
 * an answer cached — so it is no use as an open routing proxy for anywhere
 * else. The location the browser sends is read, answered and forgotten; it is
 * never stored and never counted.
 *
 * WHEN IT FAILS
 *
 * Every refusal is one word: 400 `bad-points` for an end that is not two
 * numbers inside the box, 400 `bad-mode`, 404 `no-route` where the upstream
 * found none — for a bus, none with a ride in it — 422 `too-far` for a walk
 * past MAX_WALK, 429 `busy` when an upstream says it is, and 502 `upstream`
 * for anything else it answered, or failed to.
 *
 * Nothing waits on it. The page keeps the panel it had, says there is no
 * route for that mode, and the other three tabs and the Google link in the same
 * bar are still there.
 *
 * A VERSION ON EVERY ANSWER
 *
 * The map page and both apps once asked /api/v1/route first and /api/route
 * where it did not answer, and told the two apart by `version`: the old
 * address answered the same ways with no trains, because an installed app
 * that read `others` alone could not have drawn or spoken one. The old
 * address went on 2026-11-21 — functions/_middleware.js answers it with a
 * 410 — so every answer is this one, called by the v1 catch-all,
 * ./v1/[[path]].js. An installed build still takes an answer without
 * `version` to mean an older deployment and asks the old address, so the
 * field stays on every answer, refusals included.
 */

import { json, inEstonia, cityOf, km, dataFile, wrongDatabase } from './_lib.js';
import { riddenShare, riddenPlace } from './_sections.js';
import { brouterWays, preference, rough, grounded } from './_brouter.js';
import { VERSION } from '../_public.js';
import { watchWay } from './_seen.js';

const OSRM = {
  foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/',
  bike: 'https://routing.openstreetmap.de/routed-bike/route/v1/bike/',
  car: 'https://routing.openstreetmap.de/routed-car/route/v1/driving/'
};

const PEATUS = 'https://api.peatus.ee/routing/v1/routers/estonia/index/graphql';

/* Sent so the service can see who is asking, the way /api/v1/geocode does. */
const AGENT = 'TallinnTastebuds/1.0 (+https://tallinntastebuds.ee)';

/* A day for a walk, a ride or a drive: streets do not move, and the same two rounded
   points are the same way for everybody. A minute for a bus, which is the
   next departure and stops being it. */
const CACHE_SECONDS = { foot: 86400, bike: 86400, car: 86400, bus: 60 };

/* Past this a walk is "you would take a bus", which is not a walk and not
   what the line is for. Ten kilometres is two hours on foot. A ride and a
   drive have no cap of their own: the box already holds both ends inside
   the city. */
const MAX_WALK = 10000;

/* How many journeys the bar offers: the next one and two after it. */
const TRIPS = 3;

/* And how many ways besides the first a walk, a ride or a drive is offered
   with: three in all, the same count as the journeys, when the router finds
   that many. */
const OTHERS = 2;

/* Tallinn is ~25 km across; a line of a few hundred vertices is plenty and
   keeps the answer small enough to send on a phone. A bus journey shares it
   out between its legs. */
const MAX_POINTS = 600;

/* A heading is rounded to this many degrees, and the way must set off
   within this many either side of it. */
const HEADING_STEP = 15;
const HEADING_RANGE = 45;

const CLOCK = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Tallinn', hour: '2-digit', minute: '2-digit', hour12: false
});

/* LEAVING LATER. The bar on the map lets somebody ask for the bus at 18:30,
   or to be there by nine tomorrow — routeWhen in assets/app.js. peatus.ee
   takes the day, the time and arriveBy as they are, so `at` is passed on as
   the clock in Tallinn says it and turned into a moment only for the
   trains, which are chosen here against it. An answer for a time is
   cached for WHEN_CACHE rather than a minute: a timetable for 18:30 does
   not change while somebody reads it, and the address carries the time. */
const WHEN_AHEAD = 14;
const WHEN_CACHE = 600;

/* THE WAYS ARE KEPT, THE TIMETABLE IS ASKED. A time is in the address, so a
   rider trying 07:00, then 07:30, then Arrive by 09:00 is three addresses
   and three misses at the edge — and every one of them used to work the
   bike ways out again: BRouter asked again (from Cloudflare's cache, for
   the most part, but asked), and up to SCORE_ROWS, AREA_KEYS and
   PLACE_KEYS rows read again to name the ridden way, about a thousand,
   for ways that had not changed. The hour moves the train and nothing
   else, the router having no traffic. The owner's words on 2026-11-30:
   the time is all that changed, so why ask anything else?

   So by bike with no heading — every question a plan asks, and the card
   before a ride — the ways, as they are answered, are kept in this colo's
   cache for WAYS_KEPT under the two points and the rider's rules, and a
   question that differs only in its time takes them from there and asks
   peatus.ee alone, beside the bike legs to and from the station, which
   are BRouter's or the router's own cached answers. Ten minutes, as an
   answer for a time is kept: long enough for somebody to try every hour
   of tomorrow morning, short enough that a change to data/bike.brf or to
   what riders have ridden shows within the quarter-hour. With a heading
   the ways are where somebody is going, mid-ride, and are never kept. */
const WAYS_KEPT = 600;

function waysKey(from, to, prefer) {
  return new Request('https://ways.route.internal/bike?from=' + from.lat + ',' + from.lng +
    '&to=' + to.lat + ',' + to.lng + '&avoid=' + ((prefer && prefer.avoid) || []).join(','));
}

/* The ways kept for this trip, or null. */
async function heldWays(key) {
  if (!key || typeof caches === 'undefined') return null;
  try {
    const hit = await caches.default.match(key);
    return hit ? await hit.json() : null;
  } catch (e) {
    return null;
  }
}
const TALLINN_WALL = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Tallinn', hourCycle: 'h23',
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
});

function when(q) {
  const raw = q.get('at');
  if (!raw) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(raw);
  if (!m) return { bad: true };
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return { bad: true };
  /* The moment that is this clock in Tallinn: the same numbers read as UTC,
     less Tallinn's offset at about that time — two hours or three. */
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  const wall = {};
  for (const part of TALLINN_WALL.formatToParts(new Date(asUtc))) wall[part.type] = Number(part.value);
  const ms = 2 * asUtc - Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
  /* A time already gone is a time too: somebody asking what ran at eight
     this morning wants the eight o'clock buses, not the next ones. Until
     2026-11-30 a past time to leave was taken for now, and the answer
     looked like the time had been ignored. The fortnight holds both ways. */
  if (Math.abs(ms - Date.now()) > WHEN_AHEAD * 86400000) return { bad: true };
  return { ms: ms, date: raw.slice(0, 10), time: raw.slice(11) + ':00', arrive: q.get('arrive') === '1' };
}

/* The same moment as peatus.ee's plan() reads it, or nothing for now. */
function planWhen(at) {
  return at ? ', date: "' + at.date + '", time: "' + at.time + '", arriveBy: ' + (at.arrive ? 'true' : 'false') : '';
}

function point(raw, places) {
  const [a, b] = String(raw || '').split(',');
  const lat = Number(a);
  const lng = Number(b);
  if (!a || !b || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (!inEstonia(lat, lng)) return null;
  return { lat: Number(lat.toFixed(places)), lng: Number(lng.toFixed(places)) };
}

/* [lat, lng] pairs at five decimals, about a metre, thinned evenly to `max`
   and always keeping the last point so the line reaches the door. */
function thin(points, max) {
  const step = Math.max(1, Math.ceil(points.length / Math.max(2, max)));
  const line = [];
  for (let i = 0; i < points.length; i += step) line.push(points[i]);
  if (line[line.length - 1] !== points[points.length - 1]) line.push(points[points.length - 1]);
  return line.map((p) => [Number(p[0].toFixed(5)), Number(p[1].toFixed(5))]);
}

/* Google's encoded polyline, which is what OpenTripPlanner hands a leg's
   shape back as: precision five, zig-zag signed, five bits a character. */
function decode(text) {
  const out = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  while (i < text.length) {
    for (const axis of [0, 1]) {
      let shift = 0;
      let value = 0;
      let byte;
      do {
        byte = text.charCodeAt(i++) - 63;
        value |= (byte & 31) << shift;
        shift += 5;
      } while (byte >= 32 && i < text.length);
      const delta = value & 1 ? ~(value >> 1) : value >> 1;
      if (axis === 0) lat += delta; else lng += delta;
    }
    out.push([lat / 1e5, lng / 1e5]);
  }
  return out;
}

/* `heading`, where the asker gave one, as the router takes it: for the
   first of `points` points, and none for the rest. */
function bearings(heading, points) {
  return heading === null ? '' : '&bearings=' + heading + ',' + HEADING_RANGE + ';'.repeat(points - 1);
}

async function street(context, mode, from, to, heading, at) {
  /* Asked at once, beside the router, so the train costs no time of its
     own; read only once the bike ways are known, since a train is offered
     only where it beats them. TRAINS below. */
  const asked = mode === 'bike' ? departures(from, to, at).then((found) => ({ found: found, at: at })) : null;

  /* The same trip asked a moment ago, at another time or none: its ways
     as they were — THE WAYS ARE KEPT, THE TIMETABLE IS ASKED above. */
  context.waysKey = mode === 'bike' && heading === null ? waysKey(from, to, context.prefer) : null;
  const held = await heldWays(context.waysKey);
  if (held) {
    context.held = true;
    context.brouter = held.brouter;
    context.unkept = held.unkept;
    return answered(context, from, to, held.ways, asked, held.nice ? (a, b) => niceRide(context, a, b) : ride);
  }

  /* By bike from one city to another, the ends are refined and the middle
     is kept — LONG RIDES below. Anything it cannot do is the ride as
     below. */
  const long = mode === 'bike' && heading === null ? await longRide(context, from, to) : null;
  if (long) return answered(context, from, to, long, asked);

  /* By bike the ways are BRouter's, found by the owner's rules — NICE WAYS
     below. Where it has none the ride is the router's, as below; with a
     heading it is not asked, and a ride between cities has gone above. */
  const nice = mode === 'bike' && heading === null ? await niceWays(context, from, to) : null;
  if (nice) return answered(context, from, to, nice, asked, (a, b) => niceRide(context, a, b));

  /* By bike the ways round either side need nothing but the two ends, so
     they are asked now, beside the router — ONE ROUND AT A TIME in the
     header. */
  const sides = mode === 'bike' && heading === null ? sideWays(from, to) : null;

  const url = OSRM[mode] + from.lng + ',' + from.lat + ';' + to.lng + ',' + to.lat +
    '?overview=full&geometries=geojson&steps=true&alternatives=';

  /* Asked for the others, and asked again for the one way if the router
     will not answer that: a router that stops taking a count of
     alternatives costs the buttons and never the line. Before either, with
     a heading, asked to set off that way — and without it where the router
     has no street there running that way. */
  const tries = (heading === null ? [] : [OTHERS + bearings(heading, 2)]).concat([OTHERS, 'false']);
  let res;
  try {
    for (const tail of tries) {
      res = await ask(url + tail, mode);
      if (res.ok || res.status === 429) break;
    }
  } catch (e) {
    return json({ error: 'upstream' }, 502);
  }
  if (res.status === 429) return json({ error: 'busy' }, 429);
  if (!res.ok) return json({ error: 'upstream' }, 502);

  let body;
  try { body = await res.json(); } catch (e) { return json({ error: 'upstream' }, 502); }
  const routes = body && body.code === 'Ok' && Array.isArray(body.routes) ? body.routes : [];
  const first = way(routes[0]);
  if (!first) return json({ error: 'no-route' }, 404);
  if (!Number.isFinite(first.meters) || !Number.isFinite(first.seconds)) return json({ error: 'upstream' }, 502);
  if (mode === 'foot' && first.meters > MAX_WALK) return json({ error: 'too-far', meters: first.meters }, 422);

  /* An alternative that came back broken, or a walk past the cap, is one
     fewer button and not a refusal: the first way is the answer. */
  const others = routes.slice(1, 1 + OTHERS).map(way).filter((other) => other &&
    Number.isFinite(other.meters) && Number.isFinite(other.seconds) &&
    !(mode === 'foot' && other.meters > MAX_WALK));

  let found = [first].concat(others);

  /* By bike a way through a wall is no way — WALLS below. The router cannot
     be told of one, so its ways that go through are left out. Where that is
     all of them and BRouter has not been asked, which is a way wanted with
     a heading, BRouter is: it knows the walls and not the heading, so the
     ways of its that set off as the rider is going come first, and where
     none does the first begins by turning round — said once, where the
     router's way would have ended with no way on. */
  if (mode === 'bike' && found.some(walled)) {
    const open = found.filter((one) => !walled(one));
    const nice = !open.length && heading !== null ? await niceWays(context, from, to, false) : null;
    if (nice) {
      /* The way a line would be going ridden back to its start is the way
         it sets off, turned round: ahead is within a quarter turn of the
         heading. */
      const ahead = (one) => {
        const back = arriving(one.line.slice().reverse());
        return back !== null && Math.abs((back - heading + 360) % 360 - 180) <= 90;
      };
      return answered(context, from, to, nice.filter(ahead).concat(nice.filter((one) => !ahead(one))), asked,
        (a, b) => niceRide(context, a, b));
    }
    if (open.length) found = open;
  }

  /* By bike a way through a door goes first, and the router's own best
     becomes the next of the others — still offered, a button down. Not
     where it is the door's line pushed, though: that is one way twice, the
     slower time under a button of its own. And not with a heading, which
     only the router's ways set off by.

     The router's own ways are kept off the streets to keep off while the
     doors are asked about, and that is the answer wherever no door wins,
     which is nearly everywhere; where one does, its way is kept off with
     them, as it always was. */
  const shortest = Math.min(...found.map((one) => one.meters));
  const [through, kept] = await Promise.all([
    mode === 'bike' && heading === null
      ? doors(context).then((all) => viaDoor(all, [from.lat, from.lng], [to.lat, to.lng], Math.min(...found.map(reach)), DOORS_DEEP))
      : null,
    mode === 'bike' ? keepOff(found, from, to, shortest, heading) : found
  ]);
  let ways = through
    ? await keepOff([through].concat(found.filter((other) =>
      Math.abs(other.meters - through.meters) > SAME_WAY || other.seconds < through.seconds)), from, to, shortest, heading)
    : kept;
  if (mode === 'bike' || mode === 'foot') {
    ways = ways.map(unspur).filter((way, i, all) => !all.slice(0, i).some((before) => alike(way, before)));
  }
  if (sides && ways.length <= OTHERS) ways = await eitherSide(ways, from, to, sides);
  /* A way that keeps off goes before one that does not, wherever it was
     found — KEEPING OFF below. */
  if (mode === 'bike') {
    ways = ways.map((way) => ({ way, rides: ridden(way).meters > KEEP_OFF_MIN }))
      .sort((a, b) => a.rides - b.rides).map((one) => one.way);
  }
  /* And of all of those, the one riders made the most of goes in front —
     RIDDEN below — and a way asked through a made-up point is asked again
     through its own streets, which can make two ways one — SETTLING below.
     The first three are settled while the rides are read, and the ridden
     way too where it was further down. */
  const more = mode === 'bike' && heading === null
    ? await riddenWay(context, [from.lat, from.lng], [to.lat, to.lng], ways.slice(0, 1 + OTHERS), (points) => oneWay(points))
    : null;
  const weighed = more ? ways.concat(more) : ways;
  const [best, settled] = await Promise.all([
    mode === 'bike' && heading === null ? riddenBest(context, weighed, shortest) : -1,
    Promise.all(ways.slice(0, 1 + OTHERS).map((one) => settle(one, heading)))
  ]);
  if (best >= 0) {
    const front = best < settled.length ? settled[best] : await settle(weighed[best], heading);
    ways = [Object.assign(front, { ridden: true })].concat(settled.filter((way, i) => i !== best)).slice(0, 1 + OTHERS);
  } else {
    ways = settled;
  }
  ways = ways.filter((way, i, all) => !all.slice(0, i).some((before) => alike(way, before)));
  /* A way round a street, through a door or round either side can go
     through a wall the router's own kept out of: not offered where another
     way is — WALLS below. */
  if (mode === 'bike' && !ways.every(walled)) ways = ways.filter((one) => !walled(one));
  return answered(context, from, to, ways, asked);
}

/* A way as it is answered: the fields the pages and the apps read, and
   nothing it carries for the work here — how much of it is beside traffic.
   `ridden` is on the way riders made the most of, wherever it comes. */
const shown = (way) => Object.assign({ meters: way.meters, seconds: way.seconds, line: way.line, steps: way.steps },
  way.ridden ? { ridden: true } : {});

/* The ways as the answer: the first at the top level, the rest as
   `others`, and by bike the trains that beat them — their rides to and
   from the station by `leg`, the router the ways came from. Worked out
   afresh, by bike with no heading, they are kept for the next time asked
   of the same trip — THE WAYS ARE KEPT, THE TIMETABLE IS ASKED above. */
async function answered(context, from, to, ways, asked, leg = ride) {
  if (context.waysKey && !context.held && ways.length && typeof caches !== 'undefined' && context.waitUntil) {
    const kept = { ways: ways.map(shown), nice: leg !== ride, brouter: Boolean(context.brouter), unkept: Boolean(context.unkept) };
    context.waitUntil(caches.default.put(context.waysKey, new Response(JSON.stringify(kept), {
      headers: { 'content-type': 'application/json', 'cache-control': 'max-age=' + WAYS_KEPT }
    })).catch(() => {}));
  }
  const best = ways[0];
  const answer = { meters: best.meters, seconds: best.seconds, line: best.line, steps: best.steps, others: ways.slice(1).map(shown) };
  if (best.ridden) answer.ridden = true;
  if (!asked) return json(answer, 200, 3600);
  /* A train leaves at a time and the time goes, so an answer with one in it
     is kept a minute, as a bus journey is; one without, the hour the ways
     alone would be — and one asked for a time, WHEN_CACHE. `asked` carries
     the time it was asked for beside the departures. */
  const { found, at } = await asked;
  answer.trains = await byTrain(from, to, found, Math.min(...ways.map((w) => w.seconds)), leg, at);
  return json(answer, 200, at ? WHEN_CACHE : answer.trains.length ? CACHE_SECONDS.bus : 3600);
}

/* ------------------------------------------------------------------ doors
 * A door is a stretch somebody really cycled between two points the router
 * can only join the long way round, or only by having the bike pushed: a
 * gap in a fence, a crossing, a path OpenStreetMap does not have, a path
 * across a park it has as a footpath. tools/doors.mjs finds them in the
 * saved rides and writes data/doors.json — { id, meters, around, brouter,
 * line } each — and a bike route is the router's way or, where it is better, the
 * router to one end of a door, the door, and the router on from the other.
 * Doors in docs/handbook.md is the reasoning.
 *
 * Better is measured by reach(): a way's metres, or the metres a ride
 * covers at PACE in the time the router gives it where that is more. An
 * ordinary street comes out at its own length; a path the router pushes a
 * bike along comes out at more than twice it, which is what it costs a
 * rider. A door is ridden, so it reaches exactly as far as it is long, and
 * a way through one goes first wherever it reaches DOOR_GAIN metres and a
 * tenth less than the best the router offered. Less than that is noise:
 * GPS error and a corner cut are worth a few metres each and neither is a
 * door. The bar was eighty metres and a seventh, by length alone, until
 * the owner asked for a door to be offered more readily.
 *
 * A door is ridden either way. The ones worth asking about are picked as
 * the crow flies first, since that costs nothing: a door whose ends are
 * further from the two points than the saving it could make is not asked
 * about. At most DOORS are, nearest-looking first, two requests each, and
 * the first that wins is taken.
 *
 * And a way can go through more than one. The way in to a door and the way
 * on from it are ways between two points like any other, so each is put to
 * the doors again, DOORS_DEEP times over: three doors a route at the most,
 * and twelve requests where every one of them was worth asking about.
 *
 * Nothing waits on any of it: no file, a door that does not parse, a leg the
 * router will not answer — each is the router's own way, exactly as before.
 */
const DOORS = 2;
const DOORS_DEEP = 1;
const DOOR_GAIN = 50;
const DOOR_RATIO = 0.9;

/* What a door is ridden at, in metres a second: fifteen kilometres an hour,
   which is what the router's bike profile makes of a plain street. */
const DOOR_SPEED = 4.2;

/* And what the router makes of a street once its corners are counted,
   twelve: the pace a way's time is turned back into metres at. A whole
   ride has its corners on every way compared, so they are counted here;
   tools/doors.mjs, which measures stretches of two hundred metres, leaves
   them out and counts at DOOR_SPEED — A CORNER IS NOT A DOOR there. */
const PACE = 3.3;
const reach = (way) => Math.max(way.meters, way.seconds * PACE);

/* Two ways within this many metres of each other in length are taken for
   one line. */
const SAME_WAY = 25;

/* Nearer than this to a door's end, the way starts or stops at the door and
   there is no leg to ask the router for. */
const AT_DOOR = 15;

const metres = (a, b) => km({ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] }) * 1000;

/* The doors as { meters, around, brouter, line }, each both ways round, or
   none: how long the door is, and how far the router and BRouter go
   instead. */
async function doors(context) {
  let file;
  try { file = await dataFile(context, '/data/doors.json'); } catch (e) { return []; }
  const both = [];
  for (const door of Array.isArray(file) ? file : []) {
    const line = door && Array.isArray(door.line) ? door.line : [];
    if (line.length < 2 || !Number.isFinite(door.meters)) continue;
    const round = { meters: door.meters, around: Number(door.around) || 0, brouter: Number(door.brouter) || 0 };
    both.push(Object.assign({ line: line }, round), Object.assign({ line: line.slice().reverse() }, round));
  }
  return both;
}

/* How a way to a door is asked for and what it is counted as: the router's
   one way and its reach. NICE WAYS has BRouter's, counted by its metres. */
const BY_ROUTER = { leg: leg, cost: reach };

/* The way from one [lat, lng] to another through a door, where that
   reaches less than `best` — the least reach of the ways the router has
   between them — by enough, or null. `deep` is how many more times its
   two legs may be put through a door of their own, and `by` which router
   the legs are asked of. */
async function viaDoor(all, start, end, best, deep, by = BY_ROUTER) {
  const worth = (meters) => best - meters >= DOOR_GAIN && meters <= best * DOOR_RATIO;
  const tries = all
    .map((door) => ({ door: door, least: metres(start, door.line[0]) + door.meters + metres(door.line[door.line.length - 1], end) }))
    .filter((t) => worth(t.least))
    .sort((a, b) => a.least - b.least);

  for (const { door } of tries.slice(0, DOORS)) {
    const [head, tail] = await Promise.all([
      by.leg(start, door.line[0]),
      by.leg(door.line[door.line.length - 1], end)
    ]);
    if (!head || !tail || !worth(by.cost(head) + door.meters + by.cost(tail))) continue;
    if (!deep) return stitch(head, door, tail);
    const [in2, on2] = await Promise.all([
      viaDoor(all, start, door.line[0], by.cost(head), deep - 1, by),
      viaDoor(all, door.line[door.line.length - 1], end, by.cost(tail), deep - 1, by)
    ]);
    return stitch(in2 || head, door, on2 || tail);
  }
  return null;
}

/* The router's one way between two points by bike, or a way of no length
   where they are the same place, or null where it has none. */
async function leg(a, b) {
  if (metres(a, b) < AT_DOOR) return { meters: 0, seconds: 0, line: [], steps: [] };
  return oneWay([a, b]);
}

/* The router's one way by bike through [lat, lng] points in order, setting
   off by `heading` where there is one, or null where it has none. The
   points in the middle ride along as `through`, for settle() to ask the
   way again around before it is answered — SETTLING below. A way through
   points of its own that boards a ferry is none: AT SEA below. */
async function oneWay(points, heading = null) {
  try {
    const res = await ask(OSRM.bike + points.map((p) => p[1] + ',' + p[0]).join(';') +
      '?overview=full&geometries=geojson&steps=true&alternatives=false' + bearings(heading, points.length), 'bike');
    if (!res.ok) return null;
    const body = await res.json();
    const route = body && body.code === 'Ok' && Array.isArray(body.routes) ? body.routes[0] : null;
    if (points.length > 2 && afloat(route)) return null;
    const found = way(route);
    if (!found || !Number.isFinite(found.meters) || !Number.isFinite(found.seconds)) return null;
    return points.length > 2 ? Object.assign(found, { through: points.slice(1, -1) }) : found;
  } catch (e) {
    return null;
  }
}

/* The way in, the door and the way on as one way. The turn into the door
   and the turn out of it are steps like any other — the router knows
   neither, and a rider told nothing would ride past — worked out from how
   the line bends there, CORNER metres either side, in the router's own
   words and with no street to name. So are the corners inside it, which a
   door of a few dozen metres seldom has and a longer one does. The leg in
   loses its `arrive`, since it has not. What BRouter's legs have beside
   traffic is added up, for NICE WAYS to order by; a door has none. */
function stitch(head, door, tail) {
  const into = head.meters;
  const out = head.meters + door.meters;
  const steps = head.steps.filter((s) => s.turn !== 'arrive');
  const enter = bend(head.line, door.line);
  if (enter) steps.push({ at: door.line[0], meters: into, turn: enter, name: '' });
  for (const c of corners(door.line)) steps.push({ at: c.at, meters: into + c.meters, turn: c.turn, name: '' });
  const leave = bend(door.line, tail.line);
  if (leave) steps.push({ at: door.line[door.line.length - 1], meters: out, turn: leave, name: '' });
  for (const s of tail.steps) steps.push(Object.assign({}, s, { meters: s.meters + out }));
  if (!tail.steps.length) steps.push({ at: door.line[door.line.length - 1], meters: out, turn: 'arrive', name: '' });
  const line = head.line.concat(door.line, tail.line);
  return {
    meters: out + tail.meters,
    seconds: head.seconds + Math.round(door.meters / DOOR_SPEED) + tail.seconds,
    line: thin(line, MAX_POINTS),
    steps: untie(steps, line),
    loud: (head.loud || 0) + (tail.loud || 0),
    shoulder: (head.shoulder || 0) + (tail.shoulder || 0)
  };
}

/* Where a line somebody rode turns a corner, with how far along it each
   corner is. The heading is read CORNER metres either side of a point
   rather than from one step to the next, which a phone's few metres of
   error would make a turn every time; a bend under a left or a right is not
   one, and neither is turning round, which on a ridden line is a phone
   wandering while its rider stood. One corner a CORNER, the sharpest. */
const CORNER = 20;

function corners(line) {
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + metres(line[i - 1], line[i]));
  const out = [];
  let a = 0;
  let b = 0;
  for (let i = 1; i < line.length - 1; i++) {
    while (along[i] - along[a + 1] >= CORNER) a++;
    while (b < line.length - 1 && along[b] - along[i] < CORNER) b++;
    if (along[i] - along[a] < CORNER || along[b] - along[i] < CORNER) continue;
    const turn = bend([line[a], line[i]], [line[i], line[b]]);
    if (turn !== 'left' && turn !== 'right') continue;
    const size = Math.abs(sharpness([line[a], line[i]], [line[i], line[b]]));
    const last = out[out.length - 1];
    if (last && along[i] - last.meters < CORNER) {
      if (size > last.size) Object.assign(last, { at: line[i], meters: Math.round(along[i]), turn: turn, size: size });
    } else {
      out.push({ at: line[i], meters: Math.round(along[i]), turn: turn, size: size });
    }
  }
  return out;
}

/* How far, in degrees either way, one line turns into the next. */
function sharpness(before, after) {
  const heading = (a, b) => Math.atan2(
    (b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI;
  return (heading(after[0], after[1]) -
    heading(before[before.length - 2], before[before.length - 1]) + 540) % 360 - 180;
}

/* The word for how the way bends where one line ends and the next begins,
   or '' where it goes straight on or one of them has no length to bend.

   Read CORNER metres either side of the joint, as corners() reads a ridden
   line, and not from the one step each side. Where a door begins and ends
   that step is a phone's, a dozen metres long, and on a straight path along
   Järvevana tee it swung by a third of a right angle from one point to the
   next — enough to make a keep right a turn right, which is what Rattatee
   said there. */
function bend(before, after) {
  if (before.length < 2 || after.length < 2) return '';
  const joint = before[before.length - 1];
  let back = before.length - 2;
  while (back > 0 && metres(before[back], joint) < CORNER) back--;
  let on = 1;
  while (on < after.length - 1 && metres(after[0], after[on]) < CORNER) on++;
  const turn = sharpness([before[back], joint], [after[0], after[on]]);
  const size = Math.abs(turn);
  if (size < 25) return '';
  if (size > 155) return 'around';
  return (size < 55 ? 'keep-' : '') + (turn < 0 ? 'left' : 'right');
}

/* ----------------------------------------------------------------- ridden
 * The way riders made the most of. Until 2026-11-19 a ridden way was put
 * together from the saved rides themselves, the newest forty lines near the
 * trip joined into a network and the cheapest way across it stitched to
 * the router's. It followed whoever had ridden last, in whichever direction
 * they had — a ride home downhill was offered as the way back up — and it
 * read lines where the city's rides had already been counted.
 *
 * So no way is stitched out of rides. The ways are the ones the router and
 * the doors offer and the ways round either side, kept off the streets in
 * KEEP_OFF and with their spurs off like any other, and each is weighed by
 * the squares under it: riddenShare() in ./_sections.js, which says how
 * much of a way people have ridden in the direction it runs, how surely,
 * and how well against the part of town it is in. The best of them by
 * that score is the ridden way, where at least RIDDEN_MIN metres and
 * RIDDEN_SHARE of it were ridden and it is no more than RIDDEN_LONGER
 * times the shortest. The answer says `ridden: true` beside it. Of the
 * router's ways it goes first and the others follow in the order they
 * had; of BRouter's, it is marked where it stands, since their order is
 * the owner's, the quietest first — NICE WAYS.
 *
 * That only ever weighed what a router drew, so a street no router
 * proposes was never offered however often it was ridden: on 2026-11-27
 * the owner asked the way from Herne to Balti jaam and every way went some
 * 250 m east of Kentmanni, whose squares heading north-west held five to
 * seven rides each. So since then there is one more candidate. Before the
 * ways are weighed, riddenWay() asks riddenPlace() in ./_sections.js for
 * where people ride between the two ends, that way, and the ways offered
 * do not — a square or two, found through the blocks — and asks the
 * router for one way through them. It is weighed with the rest under the
 * same three rules and offered only where it is the ridden way: first of
 * the router's, and of BRouter's in the last place, or the one before a
 * way through a door. Anything else, and the answer is what it would have
 * been. Driven under `pages dev` on 2026-11-27 over five rides up
 * Kentmanni, the trip offered a way of 2,434 m along it, marked ridden,
 * where the three of before were 2,498, 2,719 and 2,680 m.
 *
 * What it gives up is still the way no router knows: a ride across a yard
 * is offered only once it is a door. What it costs is a lookup by key in
 * `ride_blocks` and `ride_sections`, billed only for the keys somebody
 * rode and 600 keys asked at the most — WHAT A READ COSTS in
 * ./_sections.js — and one more router request where a place is found,
 * never with a `heading`. Nothing waits on it: no database, no table, no
 * key ridden — each is the ways exactly as they were.
 */
const RIDDEN_MIN = 200;
const RIDDEN_SHARE = 0.5;
const RIDDEN_LONGER = 1.4;

/* Which of the ways is the ridden one, or -1 where none is. */
async function riddenBest(context, ways, shortest) {
  const env = context.env || {};
  if (!env.DB) return -1;
  let weighed;
  try {
    if (await wrongDatabase(env)) return -1;
    weighed = await riddenShare(env, ways.map((way) => way.line));
  } catch (e) {
    return -1;
  }
  let best = -1;
  ways.forEach((way, i) => {
    const { share, score } = weighed[i];
    if (share < RIDDEN_SHARE || share * way.meters < RIDDEN_MIN || way.meters > shortest * RIDDEN_LONGER) return;
    if (best < 0 || score > weighed[best].score) best = i;
  });
  return best;
}

/* One more way, through where people ride and the ways offered do not —
   WHERE PEOPLE RIDE in ./_sections.js — asked of the router by `through`,
   which takes [lat, lng] points to pass in order: or null where there is
   no such place, no database, or a way through it that is one already
   offered. It is only ever a candidate: riddenBest() weighs it with the
   others, and it is offered only where it is the ridden way. */
async function riddenWay(context, start, end, ways, through) {
  const env = context.env || {};
  if (!env.DB || !ways.length) return null;
  let at;
  try {
    if (await wrongDatabase(env)) return null;
    at = await riddenPlace(env, start, end, ways.map((way) => way.line),
      (p, within) => ways.some((way) => apart(p, way.line) <= within));
  } catch (e) {
    return null;
  }
  if (!at.length) return null;
  const way = await through([start, ...at, end]);
  return way && !ways.some((one) => alike(way, one)) ? way : null;
}

/* A way with this share of its points within ALIKE_NEAR metres of another
   is that way: two ways that were one once their spurs came off, or a
   way round that turned out to be a way already offered. */
const ALIKE_NEAR = 25;
const ALIKE_SHARE = 0.8;

function alike(a, b) {
  return a.line.filter((p) => apart(p, b.line) <= ALIKE_NEAR).length >= a.line.length * ALIKE_SHARE;
}

/* ------------------------------------------------------------------ spurs
 * Nobody rides up a street and straight back down it to go on, and the
 * router's answers sometimes do. Asked through a point — KEEPING OFF — it
 * reaches the point wherever that snapped, up a side street or into a
 * square, and comes out the way it went in: on 2026-11-19 a way from the
 * south to Toompea rode 90 m up into Vabaduse väljak and back, a stub on
 * the line with a turn round said at its tip, and another from the same
 * start a stub at Vana-Lõuna. A start on the wrong side of a one-way street
 * does the same at the first metres. So by bike and on foot a way loses
 * every stretch where it goes out and comes back over its own line: from a
 * point to where the line returns within SPUR_NEAR of it, SPUR_MIN or more
 * further along, where every point going out is within SPUR_WIDE of the
 * way back and every point coming back is within it of the way out — so a
 * loop round a block, which comes back by other streets, is not one. The
 * turns inside it go, one is said where it was cut if the way bends there,
 * and its metres come off the way's, and its seconds by the same share.
 * Two ways that differed only by a spur are then one, and the second goes.
 * A drive keeps its turns round, which a one-way street can make real.
 */
const SPUR_NEAR = 12;
const SPUR_MIN = 30;
const SPUR_WIDE = 20;

function unspur(found) {
  let way = found;
  for (let cut = spur(way.line); cut; cut = spur(way.line)) {
    way = shorten(way, cut.i, cut.j + 1, cut.at, cut.gone);
  }
  return way;
}

/* A way with the stretch after point `i` and before point `j` taken out,
   `at` metres along and `gone` long. */
function shorten(way, i, j, at, gone) {
  const line = way.line.slice(0, i + 1).concat(way.line.slice(j));
  const steps = way.steps.filter((s) => s.turn === 'arrive' || s.meters < at - 1 || s.meters > at + gone + 1)
    .map((s) => (s.meters > at ? Object.assign({}, s, { meters: Math.max(0, Math.round(s.meters - gone)) }) : s));
  const turn = bend(line.slice(0, i + 1), line.slice(i));
  if (turn) {
    const after = steps.findIndex((s) => s.meters > at);
    steps.splice(after < 0 ? steps.length : after, 0, { at: line[i], meters: Math.round(at), turn: turn, name: '' });
  }
  return Object.assign({}, way, {
    meters: Math.max(0, Math.round(way.meters - gone)),
    seconds: Math.round(way.seconds * Math.max(0, 1 - gone / (way.meters || 1))),
    line: line,
    steps: untie(steps, line)
  });
}

/* The first spur on a line, from its root at `i` to its return at `j`, `at`
   metres along and `gone` long, or null. Measured flat, and each point is
   held only against the points in the squares SPUR_NEAR a side around it:
   every pair of a line of MAX_POINTS by metres() was seven milliseconds of
   a Function's ten. */
function spur(line) {
  const xy = line.map(flat);
  const gap = (a, b) => Math.hypot(xy[a][0] - xy[b][0], xy[a][1] - xy[b][1]);
  const along = [0];
  for (let k = 1; k < line.length; k++) along.push(along[k - 1] + gap(k - 1, k));
  const square = (k) => [Math.floor(xy[k][0] / SPUR_NEAR), Math.floor(xy[k][1] / SPUR_NEAR)];
  const cells = new Map();
  xy.forEach((p, k) => {
    const key = square(k).join(':');
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(k);
  });
  for (let i = 0; i < line.length - 2; i++) {
    const [cx, cy] = square(i);
    const back = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const j of cells.get((cx + dx) + ':' + (cy + dy)) || []) {
          if (along[j] - along[i] >= SPUR_MIN && gap(i, j) <= SPUR_NEAR) back.push(j);
        }
      }
    }
    /* The furthest return first, so a spur is cut from its root. */
    for (const j of back.sort((x, y) => y - x)) {
      let tip = i;
      for (let k = i + 1; k < j; k++) if (gap(i, k) > gap(i, tip)) tip = k;
      if (tip === i) continue;
      const out = line.slice(i, tip + 1);
      const home = line.slice(tip, j + 1);
      if (out.every((p) => apart(p, home) <= SPUR_WIDE) && home.every((p) => apart(p, out) <= SPUR_WIDE)) {
        return { i: i, j: j, at: along[i], gone: along[j] - along[i] };
      }
    }
  }
  return null;
}

/* --------------------------------------------------------------- settling
 * A point the router is asked through — KEEPING OFF and EITHER SIDE — is
 * made up: square to a street or to the straight line, so far out. It says
 * which side a way goes round and nothing about which street, and the
 * router has to touch it wherever it snapped — a dead end, a car park, a
 * path across a park — and bends the way to get there. Each bend came back
 * as a shape of its own and was given a rule of its own: a stub up into
 * Vabaduse väljak and back, which SPURS cut; on 2026-11-19 a loop down one
 * lane of the car park by the athletics hall and up another, which was cut
 * as a pocket; and on 2026-11-21, in a picture from Rattatee, a way from
 * Herne to Vana Villem that turned off Võistluse down a path to a dead end
 * in the sports grounds the point had snapped beside. Its stub came off as
 * a spur, and the path down to it and the turn back onto Toonela tee were
 * left — a hook neither rule knew — and it said 18 minutes for a way that
 * is 12, since the forty metres of dead end the router had priced at two
 * and a half minutes came off by their share of the metres.
 *
 * So no way is answered with the line it was asked for through a made-up
 * point, whatever shape the bend took. Once it is found it is asked for
 * again through two points of its own line, SETTLE before and SETTLE after
 * where it came nearest the made-up point, or its ends where those are
 * nearer. They are on streets the way really rides, so the way in and the
 * way on are the ones it had and the side it went round is the side it goes
 * round; between them the router rides what it likes best, which is at
 * least as good by its own measure as what the line did to touch the point;
 * and the metres, seconds and turns are all the router's. A way asked
 * through two made-up points, as one kept off a street on its side is,
 * settles round each, and round both at once where the stretches meet.
 *
 * A way that settles onto a street in KEEP_OFF for further than it rode one
 * keeps the line it had, as does one that settles through a wall it kept
 * out of — WALLS below — and one that settles into a way already offered
 * is offered once. It is done last, to the ways that are answered and not to
 * every way tried: one router request for each answered way that was asked
 * through a point, three at the most, and no row. Nothing waits on it: a way
 * the router will not answer again is the way as it was.
 */
const SETTLE = 300;

async function settle(found, heading = null) {
  const { through = [], ...way } = found;
  if (!through.length) return way;
  const xy = way.line.map(flat);
  const along = [0];
  for (let k = 1; k < xy.length; k++) along.push(along[k - 1] + Math.hypot(xy[k][0] - xy[k - 1][0], xy[k][1] - xy[k - 1][1]));
  const last = xy.length - 1;
  const stretches = [];
  for (const [vx, vy] of through.map(flat)) {
    const off = (k) => Math.hypot(xy[k][0] - vx, xy[k][1] - vy);
    let tip = 0;
    for (let k = 1; k <= last; k++) if (off(k) < off(tip)) tip = k;
    let a = tip;
    while (a > 0 && along[tip] - along[a] < SETTLE) a--;
    let b = tip;
    while (b < last && along[b] - along[tip] < SETTLE) b++;
    stretches.push([a, b]);
  }
  const joined = [];
  for (const [a, b] of stretches.sort((x, y) => x[0] - y[0])) {
    const before = joined[joined.length - 1];
    if (before && a <= before[1]) before[1] = Math.max(before[1], b);
    else joined.push([a, b]);
  }
  const points = [0].concat(...joined, last).filter((k, i, all) => k !== all[i - 1]);
  const again = await oneWay(points.map((k) => way.line[k]), heading);
  if (!again) return way;
  const settled = unspur(again);
  if (ridden(settled).meters > Math.max(KEEP_OFF_MIN, ridden(way).meters)) return way;
  if (walled(settled) && !walled(way)) return way;
  return Object.assign(way, { meters: settled.meters, seconds: settled.seconds, line: settled.line, steps: settled.steps });
}

/* ------------------------------------------------------------ keeping off
 * Some streets the router likes and a rider does not. Tartu maantee is the
 * first: a cycleway beside six lanes of traffic, from Viru väljak to the
 * Ülemiste junction, which the router's bike profile reads as the best way
 * into the centre from the south-east. The owner asked for it not to be
 * offered. Liivalaia, and Pärnu maantee from the lights at Vabaduse väljak
 * down to the Liivalaia crossing, followed on 2026-11-18: the same six
 * lanes and buses, and the owner rides neither. Laagna tee followed on
 * 2026-11-22, and it is worse than any of them: the router put a ride from
 * Herne to Tondiraba on the carriageway itself, four kilometres of dual
 * carriageway, as the quickest way. OSRM's public server cannot
 * be told to avoid a street, so where a way rides one the router is asked
 * again, through a point either side of the stretch ridden, KEEP_OFF_AWAY
 * metres out and square to it, which it snaps to the nearest street it can
 * ride — a parallel one. A way down Pärnu maantee and on along Liivalaia
 * rides two, and the stretch the points are set beside is the street it
 * rides most: a stretch from the first street's start to the second's end
 * is a diagonal through neither, and the points either side of it land on
 * the streets themselves.
 *
 * One point beside the middle of a long stretch can leave both its ends
 * ridden: from Lasnamäe to Vabaduse väljak the router rode five kilometres
 * of Laagna tee, and every way round its middle came back to the street for
 * its last kilometre and a half. So where no way keeps off and the one
 * riding least is a way round, it is asked about once more, through its own
 * point and a point either side of what it still rides, and where that
 * rides less, those ways are the ones offered.
 *
 * A way rides a street for as many metres of it as lie within the street's
 * `width` of its line, not counting the first and last KEEP_OFF_ENDS: a
 * place on Tartu maantee is still reached, and crossing it is not riding
 * it. A way riding KEEP_OFF_MIN or less keeps off. A way round counts only
 * when it is at most KEEP_OFF_LONGER times the shortest way, so a detour
 * across the city is not offered as one.
 *
 * Where any way keeps off, only those are offered — the router's own in
 * the router's order first, then the ways round, quickest first. Where
 * none does, as from a door on Tartu maantee itself, the ones that ride
 * least of it are, and a way down its whole length beside them is not;
 * and a way round either side that does keep off goes before them —
 * EITHER SIDE below.
 * The answer's shape does not change, so the map and both apps simply get
 * a different line. Nothing waits on it: a way round the router will not
 * answer is one fewer to choose from, and no way round at all is the
 * router's answer as it was.
 */
const KEEP_OFF = [
  {
    /* The widest band, so the longest crossing: at AREA_WEIGHT BRouter
       would not cross it straight from Juhkentali to Juhan Kunderi, where
       the owner did on 2026-11-25, and went 220 m round on its pavement.
       Its own `weight` is lighter — ASKED FOR in NICE WAYS. */
    name: 'Tartu maantee',
    width: 60,
    weight: 30,
    line: [[59.43575, 24.7552], [59.4349, 24.758], [59.43339, 24.76096], [59.43279, 24.76266],
      [59.43255, 24.76354], [59.43166, 24.76757], [59.43115, 24.76933], [59.42996, 24.77235],
      [59.42935, 24.77385], [59.42845, 24.77592], [59.42765, 24.77767], [59.427, 24.77903],
      [59.42569, 24.7816], [59.42475, 24.78383], [59.42405, 24.78543], [59.42292, 24.78737],
      [59.42258, 24.78784]]
  },
  {
    /* Its whole length, from the Pärnu maantee crossing to Juhkentali; the
       line is the router's own, read off its car profile on 2026-11-18.
       Forty metres rather than sixty, since Kaupmehe and Tatari run close
       beside it and riding those is the point. */
    name: 'Liivalaia',
    width: 40,
    line: [[59.42719, 24.74268], [59.42719, 24.74318], [59.42726, 24.74376], [59.4274, 24.74466],
      [59.42762, 24.74605], [59.42791, 24.74777], [59.42813, 24.7492], [59.42833, 24.75051],
      [59.42841, 24.75103], [59.42889, 24.75404], [59.42911, 24.75536], [59.42925, 24.75611]]
  },
  {
    /* From the lights at Vabaduse väljak down to the Liivalaia crossing,
       and no further: the owner's stretch, the router's line. */
    name: 'Pärnu maantee',
    width: 40,
    line: [[59.43248, 24.74567], [59.43194, 24.74558], [59.43159, 24.74548], [59.43098, 24.74528],
      [59.4305, 24.74508], [59.43009, 24.74443], [59.42969, 24.7438], [59.4293, 24.74337],
      [59.42877, 24.74281], [59.42837, 24.74247], [59.42729, 24.74254]]
  },
  {
    /* The carriageway itself, not a path beside it: the router's bike line
       lay on its car line to the metre for four kilometres on 2026-11-22,
       from Herne to Tondiraba. From the Konstantin Türnpu end to where it
       comes out at the Väo junction; the line is the middle of the router's
       two carriageways, each at most 21 m from it, so forty metres takes
       both.

       In two lines, with a gap of 150 m where Ilvesesild goes over it: the
       bridge down from Majaka to Gonsiori is nowhere near a car, and with
       the band under it BRouter paid for the crossing as it would for one
       on the carriageway, and took the owner's ride of 2026-11-30 from T1
       to Balti jaama turg another way down the hill — 2026-12-01. */
    name: 'Laagna tee',
    width: 40,
    line: [[59.43025, 24.77945], [59.43055, 24.78095], [59.43074, 24.78156], [59.43175, 24.78434]]
  },
  {
    name: 'Laagna tee',
    width: 40,
    line: [[59.43254, 24.7869], [59.43437, 24.79196], [59.43477, 24.79344],
      [59.43496, 24.79468], [59.43509, 24.79627], [59.43508, 24.79742], [59.43485, 24.80212],
      [59.4349, 24.80341], [59.43508, 24.8049], [59.43537, 24.80615], [59.43868, 24.8181],
      [59.43911, 24.81996], [59.43929, 24.822], [59.44032, 24.84649], [59.44041, 24.849],
      [59.44042, 24.8528], [59.44056, 24.85501], [59.44282, 24.87082], [59.44296, 24.87277],
      [59.44313, 24.879], [59.44343, 24.88169], [59.44693, 24.89943]]
  }
];
const KEEP_OFF_MIN = 150;
const KEEP_OFF_ENDS = 150;
const KEEP_OFF_AWAY = [350, 700];
const KEEP_OFF_LONGER = 1.5;

/* A point as metres east and north, near enough flat across a city. */
const EAST = 111320 * Math.cos(59.43 * Math.PI / 180);
const NORTH = 110540;
const flat = (p) => [p[1] * EAST, p[0] * NORTH];

/* How far a point is from a line, in metres. */
function apart(p, line) {
  const [x, y] = flat(p);
  let least = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = flat(line[i - 1]);
    const [bx, by] = flat(line[i]);
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    least = Math.min(least, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return least;
}

/* How far a way rides the streets to keep off, all of them together, and
   from where to where on the one it rides most. */
function ridden(way) {
  const on = KEEP_OFF.map(() => ({ meters: 0, start: null, end: null }));
  let gone = 0;
  for (let i = 1; i < way.line.length; i++) {
    const a = way.line[i - 1];
    const b = way.line[i];
    const step = metres(a, b);
    if (gone >= KEEP_OFF_ENDS && gone + step <= way.meters - KEEP_OFF_ENDS) {
      const k = KEEP_OFF.findIndex((street) => apart(a, street.line) < street.width && apart(b, street.line) < street.width);
      if (k >= 0) {
        on[k].meters += step;
        on[k].start = on[k].start || a;
        on[k].end = b;
      }
    }
    gone += step;
  }
  const most = on.reduce((x, y) => (y.meters > x.meters ? y : x));
  return { meters: on.reduce((sum, street) => sum + street.meters, 0), start: most.start, end: most.end };
}

/* `past` is a point the ways were asked through already — EITHER SIDE — and
   the ways round are asked through it too, in the order the two points come
   between the ends. */
async function keepOff(ways, from, to, shortest, heading = null, past = null) {
  const rides = ways.map(ridden);
  const worst = rides.reduce((a, b) => (b.meters > a.meters ? b : a));
  if (worst.meters <= KEEP_OFF_MIN) return ways;

  const [sx, sy] = flat(worst.start);
  const [ex, ey] = flat(worst.end);
  const length = Math.hypot(ex - sx, ey - sy) || 1;
  const middle = [(worst.start[0] + worst.end[0]) / 2, (worst.start[1] + worst.end[1]) / 2];
  const vias = [];
  for (const away of KEEP_OFF_AWAY) {
    for (const side of [1, -1]) {
      vias.push([
        Number((middle[0] + (ex - sx) / length * away * side / NORTH).toFixed(5)),
        Number((middle[1] - (ey - sy) / length * away * side / EAST).toFixed(5))
      ]);
    }
  }
  const [fx, fy] = flat([from.lat, from.lng]);
  const [tx, ty] = flat([to.lat, to.lng]);
  const along = (p) => (flat(p)[0] - fx) * (tx - fx) + (flat(p)[1] - fy) * (ty - fy);
  const through = (via) => (past ? [past, via].sort((a, b) => along(a) - along(b)) : [via]);
  const round = (await Promise.all(vias.map((via) =>
    oneWay([[from.lat, from.lng]].concat(through(via), [[to.lat, to.lng]]), heading))))
    .filter((way) => way && way.meters <= shortest * KEEP_OFF_LONGER)
    .sort((a, b) => a.seconds - b.seconds);

  const all = ways.concat(round);
  const on = rides.concat(round.map(ridden)).map((r) => r.meters);
  const least = Math.min(...on);

  /* Nothing kept off: the way round riding least goes round what it still
     rides, once — the points either side of a long stretch above. */
  const nearest = all[on.indexOf(least)];
  if (least > KEEP_OFF_MIN && !past && nearest.through) {
    const again = await keepOff([nearest], from, to, shortest, heading, nearest.through[0]);
    if (Math.min(...again.map((way) => ridden(way).meters)) < least) return again;
  }

  const room = least <= KEEP_OFF_MIN ? KEEP_OFF_MIN : least + KEEP_OFF_MIN;

  /* Two points either side can snap to one street: one button each. */
  const kept = [];
  all.forEach((way, i) => {
    if (on[i] <= room && !kept.some((k) => Math.abs(k.meters - way.meters) < 20 && Math.abs(k.seconds - way.seconds) < 20)) kept.push(way);
  });
  return kept;
}

/* ------------------------------------------------------------------ walls
 * A wall is the other thing from a door: a way the map has and the ground
 * has not. On 2026-11-25 the owner sent a picture from Rattatee, off the way
 * on Võistluse with the way drawn left off Juhkentali where there is no
 * passage, and marked the map: south from Juhkentali there is a way at
 * Püssirohu and a way into the park by Veski, and none between them.
 * OpenStreetMap has two. Staadioni is drawn as an ordinary street joined to
 * Juhkentali, and the yard of number 14 is entered by a service road with a
 * boom gate that says nothing about bikes and by a footpath beside it, with
 * a car park and a trodden path on into the park, and a road on down the
 * side of the sports hall. Both routers read that map and neither has
 * stood there: that evening BRouter's first way from Kadriorg to Herne
 * went down Staadioni, and the router's new way mid-ride turned in at the
 * gate. Of the sixteen trips pinned that day, five had a way through one
 * or the other.
 *
 * So a wall is written down here, as a street to keep off is, by whoever
 * has stood at it: a name, and a `bar` — two [lat, lng] points, a line
 * drawn across the passage where it is shut, a little wider than the
 * passage and clear of the street it opens off. A way goes through a wall
 * where its line crosses the bar, and by bike no way that does is offered
 * where another is. Not OpenStreetMap's to keep, for the reason a door is
 * not: somebody else can draw the street open again.
 *
 * BRouter is told. The bars near a trip go with the request as lines no
 * way crosses, beside the areas of the streets kept off, so its three ways
 * are found round them and a door's legs are too — NICE WAYS below.
 *
 * The router cannot be told, and a point made up beside a wall would bend
 * the way as every made-up point has. So its ways are read instead: one
 * through a wall is left out, a way that settles through one keeps the
 * line it had, and a way a refinement made — round a street kept off,
 * through a door, round either side — is dropped where another keeps out.
 * Where every way it found goes through one and the question had a
 * heading, BRouter is asked after all, which is the one time a way wanted
 * mid-ride is not the router's — street() says what becomes of the
 * heading. Where BRouter has no answer either, the router's ways are the
 * answer as they were: nothing waits on this.
 *
 * Bikes only. A wall is not held at the ends of a ride between cities, nor
 * on the ride to or from a station where BRouter had no answer, each of
 * which is the router's one way.
 *
 * It costs no request where no way meets a wall, which is nearly
 * everywhere, and three to BRouter where the router's ways with a heading
 * all do; a crossing worked out for each stretch of a way's line and each
 * wall, forty microseconds for a way of MAX_POINTS and the two walls; and
 * no row. The next wall is a line in WALLS and a sentence in Walls in
 * docs/handbook.md, and `node tools/routecheck.mjs` after it, since the
 * bars change what BRouter is asked for every trip near one.
 */
const WALLS = [
  {
    /* No passage down the street from Juhkentali, the owner's words. The
       bar lies thirty metres in from Juhkentali, across the carriageway
       and the pavement either side of it, so the houses on the street are
       still reached, from Võistluse. */
    name: 'Staadioni, south from Juhkentali',
    bar: [[59.42774, 24.76185], [59.42774, 24.76237]]
  },
  {
    /* No passage through the yard, the owner's words again. The bar lies
       across both ways the map has into it from Juhkentali, the road
       through the boom gate and the footpath west of it, twenty metres in
       and south of the path to the statues, which stays open. With the
       road alone barred, BRouter's first way from Juhkentali to Kalamaja
       came up the side of the sports hall and out by the footpath. */
    name: 'The yard of Juhkentali 14',
    bar: [[59.42811, 24.76055], [59.42811, 24.76105]]
  }
];

/* Whether the stretch from a to b crosses the one from c to d: each has
   its two ends on either side of the other. Left as degrees, which does
   not move a point from one side of a line to the other. */
function crosses(a, b, c, d) {
  const side = (p, q, r) => (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/* Whether a way goes through a wall. */
function walled(way) {
  return WALLS.some((wall) => way.line.some((p, i) => i > 0 && crosses(way.line[i - 1], p, wall.bar[0], wall.bar[1])));
}

/* ------------------------------------------------------------ either side
 * The router offers other ways only where it finds some it thinks worth a
 * look, and those are streets beside its first; and a way that rides a
 * street in KEEP_OFF is taken out. So a ride can come back with one way
 * where a rider knows three: from Juhkentali to Kalamaja on 2026-11-19 the
 * one offered ran through the Old Town, the router's way west of Toompea
 * rode Liivalaia and Pärnu maantee and was dropped, and nothing went round
 * to the east. The owner asked for a way on the other side.
 *
 * So where a bike ride has fewer ways than it has buttons for, the router
 * is asked twice more, through a point either side of the straight line
 * between the two ends: square to its middle, SIDE_SHARE of its length
 * out, no nearer than SIDE_LEAST and no further than SIDE_MOST. Each is a
 * way that goes round on that side, where there is a street to — a point
 * out in the bay is none, AT SEA below. One is
 * offered where it is no more than SIDE_LONGER times the shortest way
 * offered, keeps off the streets every way keeps off, and is not a way
 * already there — in either direction, since a way round that only leaves
 * the first for a block is that way. The quicker first, after the ways
 * that were there — and before them where they ride a street to keep off,
 * which street() sees to. A trip under SIDE_FROM has no sides to speak of.
 *
 * SIDE_LONGER is as much as it is because the shortest way was then often
 * one put together from a ride straight through the Old Town — RIDDEN
 * above says what became of those — and a way round it, before its spurs
 * come off, is over half as far again: held to half, which a way round a
 * street to keep off is, that ride was offered no way west on the day this
 * shipped. The router's own way through is as short, so it stays.
 *
 * It costs two router requests for every bike ride SIDE_FROM or longer
 * that nobody asked for between those two points that day — asked beside
 * the router's own, by sideWays(), and used only where the ride has fewer
 * than three ways — and up to eight more a side where that side has to be
 * taken off a street SIDE_TURNS times; and no row. Nothing waits on it: a
 * side the router will not answer is one way fewer, as it was. Not with a
 * heading, where a way round is a way back.
 */
const SIDE_FROM = 1000;
const SIDE_SHARE = 0.3;
const SIDE_LEAST = 300;
const SIDE_MOST = 1200;
const SIDE_LONGER = 1.75;
const SIDE_TURNS = 2;

/* The point either side and the router's way through it, asked before
   anything needs them — ONE ROUND AT A TIME in the header — or null for a
   ride with no sides. */
function sideWays(from, to) {
  const ends = [[from.lat, from.lng], [to.lat, to.lng]];
  const [sx, sy] = flat(ends[0]);
  const [ex, ey] = flat(ends[1]);
  const length = Math.hypot(ex - sx, ey - sy);
  if (length < SIDE_FROM) return null;
  const away = Math.min(SIDE_MOST, Math.max(SIDE_LEAST, length * SIDE_SHARE));
  return [1, -1].map((side) => {
    const via = [
      Number(((from.lat + to.lat) / 2 + (ex - sx) / length * away * side / NORTH).toFixed(5)),
      Number(((from.lng + to.lng) / 2 - (ey - sy) / length * away * side / EAST).toFixed(5))
    ];
    return { via: via, asked: oneWay([ends[0], via, ends[1]]) };
  });
}

async function eitherSide(ways, from, to, sides) {
  const shortest = Math.min(...ways.map((way) => way.meters));
  /* A way round that rides a street to keep off is asked for again round
     that, still through its side's point, SIDE_TURNS times at the most:
     west of Toompea the router's way is Liivalaia and Pärnu maantee, the
     first turn leaves a block of Liivalaia in it, and the second is
     Kentmanni and Tatari. Four router requests a turn. keepOff() holds
     its ways round to KEEP_OFF_LONGER times the length it is given, so it
     is given one that makes that SIDE_LONGER times the shortest. */
  const round = (await Promise.all(sides.map(async ({ via, asked }) => {
    let found = [await asked].filter(Boolean);
    for (let turn = 0; turn < SIDE_TURNS && found.length; turn++) {
      const least = found.reduce((a, b) => (ridden(b).meters < ridden(a).meters ? b : a));
      if (ridden(least).meters <= KEEP_OFF_MIN) break;
      found = await keepOff([least], from, to, shortest * SIDE_LONGER / KEEP_OFF_LONGER, null, via);
    }
    return found;
  })))
    .flat()
    .map(unspur)
    .filter((way) => way.meters <= shortest * SIDE_LONGER && ridden(way).meters <= KEEP_OFF_MIN)
    .sort((a, b) => a.seconds - b.seconds);
  const all = ways.slice();
  for (const way of round) {
    if (!all.some((before) => alike(way, before) || alike(before, way))) all.push(way);
  }
  return all;
}

/* ----------------------------------------------------------------- at sea
 * A point made up beside the straight line can land in the water, and the
 * router snaps it to the nearest thing out there it can travel: a ferry's
 * line. On 2026-11-23, in a picture from the map app, a ride from Tõnismägi
 * to a kebab shop in Viimsi ran beside Tallinna laht, the point on its west
 * side was out in the bay, and the router took it to the Aegna ferry's line
 * forty metres off — a crossing it reports as pushing a bike. The way rode
 * to the pier by Linnahall, out along the ferry and back; SPURS took the
 * ferry off, the hook down to the pier stayed, and since the router's own
 * ways rode a street kept off it went first: 66 minutes and 14.8 km ahead
 * of 54 and 12.5. A way round is a way round on that side where there is a street,
 * and a ferry is not one.
 *
 * So a way asked through points of its own — either side, round a street
 * kept off, and settling — that boards a ferry anywhere is no way, and
 * oneWay() answers none: the router classes every crossing it boards one
 * at, and that is read rather than its mode or its name. A ride that wants
 * a ferry, to Aegna or an island, keeps the router's own ways and is
 * offered no way round them. A side that lands in the bay now costs one
 * router request, where it was up to nine.
 */
function afloat(route) {
  return (route && Array.isArray(route.legs) ? route.legs : []).some((leg) =>
    (Array.isArray(leg.steps) ? leg.steps : []).some((s) =>
      (s && Array.isArray(s.intersections) ? s.intersections : []).some((i) =>
        Array.isArray(i.classes) && i.classes.includes('ferry'))));
}

/* -------------------------------------------------------------- nice ways
 * A bike way is BRouter's, found by the owner's rules in data/bike.brf —
 * ./_brouter.js says why a second router, and what a way of its carries.
 * This is what is made of its ways. Nothing here is asked through a
 * made-up point, so nothing here needs its bend taken out.
 *
 * ASKED FOR at once: the way it likes best and the one after it — NICE_WAYS,
 * two, since 2026-11-28, where it was three. A request is what brouter.de
 * rations, and the owner asked for two ways and a train rather than three:
 * on the pinned trips of that day the third was dropped from twelve of
 * eighteen, and on two of them it had been the quietest and so the first.
 * With them, the
 * the streets in KEEP_OFF sent as areas to stay out of. An area is a band
 * along a stretch of the street, AREA_EXTRA metres wider than half the
 * street's `width` either side of its line, and has a weight rather than
 * being closed: riding a street's length is dear and crossing it is not.
 * On 2026-11-23, at AREA_WEIGHT, a ride that took 1.7 km of Tartu maantee
 * took 72 m of it, and crossing Liivalaia in its middle cost what some
 * 250 m of quiet street do. But a crossing is not free, and where a band is
 * wide a crossing can cost more than riding the band's edge: on 2026-11-25
 * the owner crossed Tartu maantee straight from Juhkentali to Juhan
 * Kunderi, and at fifty BRouter would not, and went 220 m round, half of it
 * on Tartu maantee's own pavement, which is what the band is there to
 * stop. Tartu maantee's band is the widest, and its `weight` is thirty,
 * where it crosses as the owner did. Thirty for every street was tried
 * the same day and was wrong: from Herne to Toompea the first way then rode
 * 280 m of Pärnu maantee by Vabaduse väljak where it had ridden 74, and
 * that shoulder is the owner's own example of the fast way that is not the
 * nice one. A band made narrower was no answer either: at forty metres the
 * crossing went through the gap where two stretches of it meet at a bend,
 * for nothing, and the pavement fell outside. BRouter ignores an area that
 * one end of the way stands in, so a street is cut at its corners into
 * stretches of AREA_PIECE metres or more and a place on Liivalaia puts out
 * only the stretch it is on; and only the stretches within AREA_NEAR of the
 * trip are sent, since the address has to carry them. The bars of the WALLS
 * within the same reach go beside them, as lines with no weight, which
 * BRouter does not cross at all.
 *
 * OFFERED, of what comes back:
 *
 *   A way rides no stretch round for nothing where the other
 *   rides it straight — DETOURS below.
 *
 *   Two ways that are one are offered once, and a way more than
 *   NICE_LONGER times the shortest is not offered at all — no big round
 *   trips, in the owner's words.
 *
 *   A way through a door — DOORS above — goes in where it is DOOR_GAIN
 *   metres and a tenth shorter than the shortest of them, its two legs
 *   BRouter's and counted by their metres, and the way of BRouter's it
 *   shortens goes out as the same way. The doors left in data/doors.json
 *   are the ones BRouter cannot get through either: tools/doors.mjs holds
 *   each to both routers and writes how far BRouter goes round it, and a
 *   door that could not save a tenth of the trip is not asked about — on
 *   a ride across town, none is. A door that could is a round of requests
 *   more.
 *
 *   SHOULDERS. A rider who keeps off main roads — the default — is not
 *   offered a way that rides more of a main road's own roadway, a painted
 *   lane or not, than the way that rides least of it: `shoulder` in
 *   ./_brouter.js, to the SHOULDER_STEP. On 2026-12-01 the first way to
 *   Võllamägi rode 180 m of Liivalaia's lane and the second the pavement
 *   beside it, the two as loud as each other by the map, and the owner
 *   said "avoid is avoid", and then that a way riding beside the cars is
 *   not to be offered to that rider at all: the pavement is fine, the
 *   roadway is not. Where that leaves one way, or where every way rides
 *   some roadway, BRouter is asked again, kept out of the roadway the
 *   ways rode, and ways of those that ride none are offered — offCars()
 *   below: in the empty place, since two ways and the train is what the
 *   owner chose on 2026-11-28, or in place of all of them. From Balti jaam
 *   to Võllamägi that turned the way along Toompuiestee's lane into one
 *   along its pavement; and once a footway with nothing said about bikes
 *   cost more than a quiet street, in data/bike.brf, both of BRouter's
 *   ways from Balti jaama turg rode the same 98 m of that lane, and it is
 *   the second case that finds two with none. Where BRouter finds none,
 *   the ways riding least of a roadway are offered — a way there has to
 *   be. The way through a door and the way through where people ride are
 *   held to the same.
 *
 *   Quiet first, always, and beside traffic next: the owner's order, given
 *   on seeing ten trips drawn. The ways left are put by how much of each is
 *   beside traffic or in a road's lanes — `loud` there — to the QUIET_STEP
 *   — less than that apart they are as quiet as each other — and then the
 *   shorter first. Three at the most,
 *   and a way through a door is one of the three. A rider who does not
 *   keep off main roads has them quickest first — A RIDER'S OWN RULES.
 *
 *   KEEPING OFF's other rule, that where any way keeps off only those are
 *   offered, is the router's and not held here. The areas keep BRouter's
 *   first way off those streets — 94 m at the most on the ten trips — and
 *   a way that rides one is as far beside traffic as a way gets, so it
 *   comes last and is still there to choose: beside traffic next.
 *
 *   The way riders made the most of — RIDDEN above — says `ridden: true`
 *   where it comes in that order and is not moved to the front; a way
 *   through where people ride, asked of BRouter too, takes the last place
 *   where it is that way.
 *
 * NOT ASKED with a heading, nor between cities. BRouter's own heading
 * does nothing on brouter.de, and a closed circle behind the rider turned
 * one start of three round when it was tried; a ride between cities is cut
 * at junctions that are the router's. Both are the router's ways as they
 * were, and so is any ride BRouter has no answer for. The one way with a
 * heading that is asked for here is where the router's all go through a
 * wall — WALLS above.
 *
 * It costs two requests to BRouter a ride, two more for each door that
 * could win and one for each ride to or from a station, where the router's
 * refinements took eight to thirty; and the one read of `ride_sections` a
 * bike ride always made.
 */
const NICE_WAYS = 2;
const ROUGH_SPARE = 20;
const NICE_LONGER = 1.25;
const QUIET_STEP = 100;
const SHOULDER_STEP = 25;
const ROADWAY_HALF = 4;
const ROADWAY_PIECE = 25;
const ROADWAY_WEIGHT = 400;
const OFF_CARS_ROUNDS = 3;
const AREA_PIECE = 300;
const AREA_EXTRA = 5;
const AREA_WEIGHT = 50;
const AREA_NEAR = 1500;

/* A line as the corners of a band `half` metres either side of it, the way
   BRouter takes a polygon: lon,lat after lon,lat round the outside. */
function band(line, half) {
  const left = [];
  const right = [];
  line.forEach((p, i) => {
    const [ax, ay] = flat(line[Math.max(0, i - 1)]);
    const [bx, by] = flat(line[Math.min(line.length - 1, i + 1)]);
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const east = -(by - ay) / length * half / EAST;
    const north = (bx - ax) / length * half / NORTH;
    left.push([p[1] + east, p[0] + north]);
    right.push([p[1] - east, p[0] - north]);
  });
  return left.concat(right.reverse()).map((q) => q[0].toFixed(5) + ',' + q[1].toFixed(5)).join(',');
}

/* What BRouter is told to stay out of for a trip between two [lat, lng]
   points, as ./_brouter.js sends it — ASKED FOR above: the streets to keep
   off as areas, and the walls as bars. The stretches are cut once an
   isolate. */
let stretches = null;

function keptOut(a, b) {
  if (!stretches) {
    stretches = [];
    for (const street of KEEP_OFF) {
      let piece = [street.line[0]];
      let run = 0;
      for (let i = 1; i < street.line.length; i++) {
        piece.push(street.line[i]);
        run += metres(street.line[i - 1], street.line[i]);
        if (run >= AREA_PIECE || i === street.line.length - 1) {
          stretches.push({ line: piece, area: band(piece, street.width / 2 + AREA_EXTRA) + ',' + (street.weight || AREA_WEIGHT) });
          piece = [street.line[i]];
          run = 0;
        }
      }
    }
  }
  const [ax, ay] = flat(a);
  const [bx, by] = flat(b);
  const near = (p) => {
    const [x, y] = flat(p);
    return x > Math.min(ax, bx) - AREA_NEAR && x < Math.max(ax, bx) + AREA_NEAR &&
      y > Math.min(ay, by) - AREA_NEAR && y < Math.max(ay, by) + AREA_NEAR;
  };
  return {
    areas: stretches.filter((stretch) => stretch.line.some(near)).map((stretch) => stretch.area).join('|'),
    bars: WALLS.filter((wall) => wall.bar.some(near)).map((wall) => wall.bar.map((p) => p[1] + ',' + p[0]).join(',')).join('|')
  };
}

/* BRouter's one way between two points, as it answers it, or a way of no
   length where they are the same place, or null where it has none. */
async function niceLeg(context, a, b) {
  if (metres(a, b) < AT_DOOR) return { meters: 0, seconds: 0, line: [], steps: [], loud: 0, shoulder: 0 };
  const found = await brouterWays(context, [a, b], 1, keptOut(a, b));
  return found && found[0] ? found[0] : null;
}

/* --------------------------------------------------------------- detours
 * BRouter's second and third ways are not its second and third best. Each
 * is found to be different from the ones before it, and is made different
 * wherever it can be — so where the first way rides the nice street, the
 * second leaves it anyway for a stretch and comes back. On 2026-11-25 the
 * owner rode from Herne to Lasnamäe on the second way, the one marked
 * Ridden, and left it where it did that: for its last kilometre it swung
 * up to 300 m north round a park and back, where the first way went
 * straight along the park's south side, which is the way the owner rode;
 * and near the start it went a few dozen metres round a corner the first
 * went straight past. Asked for those stretches alone, BRouter rides what
 * the owner rode. The owner's words: no need for these detours.
 *
 * So a way gives a stretch up to another of BRouter's ways where the other
 * leaves the same point and comes back to the same point no louder, and
 * where the way's stretch is a detour: DETOUR_LONGER times the other's and
 * DETOUR_MORE metres more, and DETOUR_DEARER times as dear by the rules —
 * a stretch the rules would not have taken but for its being different.
 * The loop by the park was 2.5 km where the first way rode 2.1, and priced
 * a third dearer. Two ways across town that BRouter offers as a choice are
 * priced nearer each other: on the pinned trips of that day the dearest
 * stretch left alone was 1.21 times the other's, and the cheapest detour
 * taken 1.26 times — a loop by Ülemiste and one in the Old Town, both
 * round a block for nothing. Choosing between ways across town is what the
 * three buttons are for: the owner's order puts the quiet one first and
 * the others are still there to choose. Taking every stretch that was
 * merely longer and dearer, as this did first on 2026-11-25, took those
 * too and left most of the pinned trips one way; and bounding a detour by
 * its length instead, a kilometre and a half, let the park's loop through,
 * since the two ways there part for 2.5 km.
 *
 * The points are the map's own nodes, and two ways on one street share
 * them to the digit, so a stretch starts and ends exactly on the other's
 * line and is found by looking its points up among the other's, with no
 * distance measured. Its turns are then the other way's; its metres,
 * seconds and metres beside traffic the way's, less its own stretch's and
 * with the other's, out of the running totals ./_brouter.js keeps; and two
 * ways that have become one are offered once. A way through a door neither
 * gives a stretch nor takes one: its legs are asked for alone.
 *
 * It costs no request and no row: every point of a way looked up among
 * another's, three ways each against two.
 */
const DETOUR_LONGER = 1.15;
const DETOUR_MORE = 100;
const DETOUR_DEARER = 1.25;

/* `found` with every stretch it rides round for nothing taken from one of
   `others` — DETOURS above. */
function undetour(found, others) {
  let way = found;
  for (const other of others) {
    if (other === found) continue;
    for (let cut = detour(way, other); cut; cut = detour(way, other)) way = borrow(way, other, cut);
  }
  return way;
}

/* The first stretch of `way` that leaves `other` and comes back to it, from
   point `i` to point `j` of the way and from `oi` to `oj` of the other,
   where the way's is a detour and the other's no louder; or null. */
function detour(way, other) {
  if (!way.totals || !other.totals) return null;
  const on = new Map(other.line.map((p, k) => [p[0] + ',' + p[1], k]));
  const stretch = (totals, a, b) => totals[b].map((sum, n) => sum - totals[a][n]);
  let i = -1;
  for (let j = 0; j < way.line.length; j++) {
    const oj = on.get(way.line[j][0] + ',' + way.line[j][1]);
    if (oj === undefined) continue;
    const oi = i < 0 ? undefined : on.get(way.line[i][0] + ',' + way.line[i][1]);
    if (oi !== undefined && oj > oi && (j > i + 1 || oj > oi + 1)) {
      const [meters, , cost, loud] = stretch(way.totals, i, j);
      const [theirs, , dear, noisy] = stretch(other.totals, oi, oj);
      const round = meters >= theirs * DETOUR_LONGER && meters - theirs >= DETOUR_MORE && cost >= dear * DETOUR_DEARER;
      if (round && noisy <= loud) return { i, j, oi, oj };
    }
    i = j;
  }
  return null;
}

/* `way` with its points `i` to `j` given up for `other`'s `oi` to `oj`: the
   line, the turns and the running totals of the other's stretch, and every
   total after it moved by the difference. */
function borrow(way, other, { i, j, oi, oj }) {
  const [was, then, from, to] = [way.totals[i], way.totals[j], other.totals[oi], other.totals[oj]];
  const moved = to.map((sum, n) => sum - from[n] - (then[n] - was[n]));
  const steps = way.steps.filter((s) => s.meters < was[0] - 1)
    .concat(other.steps.filter((s) => s.turn !== 'arrive' && s.meters >= from[0] - 1 && s.meters <= to[0] + 1)
      .map((s) => Object.assign({}, s, { meters: Math.round(s.meters - from[0] + was[0]) })))
    .concat(way.steps.filter((s) => s.turn === 'arrive' || s.meters > then[0] + 1)
      .map((s) => Object.assign({}, s, { meters: Math.max(0, Math.round(s.meters + moved[0])) })));
  return Object.assign({}, way, {
    meters: Math.max(0, Math.round(way.meters + moved[0])),
    seconds: Math.max(0, Math.round(way.seconds + moved[1])),
    loud: Math.max(0, Math.round(way.loud + moved[3])),
    shoulder: Math.max(0, Math.round(way.shoulder + moved[4])),
    line: way.line.slice(0, i).concat(other.line.slice(oi, oj), way.line.slice(j)),
    steps: steps,
    totals: way.totals.slice(0, i)
      .concat(other.totals.slice(oi, oj).map((t) => t.map((sum, n) => sum - from[n] + was[n])))
      .concat(way.totals.slice(j).map((t) => t.map((sum, n) => sum + moved[n])))
  });
}

/* The ways by bike from one point to another, quietest first, or null
   where BRouter has none — OFFERED above. The running totals are left
   behind once the detours are out, since thinning the line unpicks them.
   `look` false asks for no way through where people ride: a rider
   already going, whose ways these are only where a wall stopped the
   router's, is not held up by one more request — RIDDEN below. */
async function niceWays(context, from, to, look = true) {
  const start = [from.lat, from.lng];
  const end = [to.lat, to.lng];
  const found = await brouterWays(context, [start, end], NICE_WAYS, keptOut(start, end));
  if (!found || !found.length) return null;

  const once = (way, i, all) => !all.slice(0, i).some((before) => alike(way, before));
  let ways = found
    .map((way) => undetour(way, found))
    .map(({ totals, ...way }) => Object.assign(way, { line: thin(way.line, MAX_POINTS), steps: untie(way.steps, way.line) }))
    .filter(once);
  /* A rider who avoids cobbles or stairs is offered the ways with the
     least of them, and no round trip is counted against a way that
     goes round them — A RIDER'S OWN RULES above. On the defaults every
     way has none. Nor are they offered a door, a stretch somebody rode
     that nothing says the ground of; nor the way through where people
     ride where it has more of either than the ways offered. */
  const least = Math.min(...ways.map((way) => rough(way, context.prefer)));
  ways = ways.filter((way) => rough(way, context.prefer) <= least + ROUGH_SPARE);
  const shortest = Math.min(...ways.map((way) => way.meters));
  ways = ways.filter((way) => way.meters <= shortest * NICE_LONGER);

  /* Only the doors that could win are asked about: one saves at most what
     BRouter goes round it, `brouter` less `meters`, and has to save a
     tenth of the way. */
  const could = grounded(context.prefer) ? [] : (await doors(context)).filter((door) =>
    door.brouter - door.meters >= Math.max(DOOR_GAIN, shortest * (1 - DOOR_RATIO)));
  const through = await viaDoor(could, start, end, shortest, DOORS_DEEP,
    { leg: (a, b) => niceLeg(context, a, b), cost: (way) => way.meters });
  if (through) ways = [through].concat(ways).filter(once);

  /* Quiet first, the owner's order; quickest first for a rider who does
     not keep off main roads — A RIDER'S OWN RULES above. And for the rider
     who does, a way with more of a main road's roadway than the least of
     them is not offered at all — SHOULDERS above. */
  const quiet = !context.prefer || context.prefer.avoid.includes('mainroads');
  const step = (metres, by) => Math.round((metres || 0) / by);
  const shoulder = (way) => step(way.shoulder, SHOULDER_STEP);
  const order = (a, b) => quiet
    ? shoulder(a) - shoulder(b) || step(a.loud, QUIET_STEP) - step(b.loud, QUIET_STEP) || a.meters - b.meters
    : a.seconds - b.seconds || a.meters - b.meters;
  ways.sort(order);
  const fewest = shoulder(ways[0]);
  const beside = quiet ? ways.filter((way) => shoulder(way) > fewest) : [];
  if (quiet) ways = ways.filter((way) => shoulder(way) <= fewest);
  if (quiet && (fewest > 0 || ways.length < NICE_WAYS)) {
    const clear = fewest > 0 ? [] : ways;
    const found = await offCars(context, start, end, beside.concat(fewest > 0 ? ways : []), clear,
      NICE_WAYS - clear.length, shortest, least);
    if (found.length) ways = clear.concat(found).sort(order);
  }
  const level = shoulder(ways[0]);
  const offered = ways.slice(0, 1 + OTHERS);
  if (through && ways.includes(through) && !offered.includes(through)) offered[OTHERS] = through;

  /* And one more, through where people ride, weighed with them: where it
     is the ridden way it takes the last place, or the one before a way
     through a door, and the order of the rest stands — RIDDEN below. */
  const candidate = look ? await riddenWay(context, start, end, offered, (points) => niceThrough(context, points)) : null;
  const more = candidate && rough(candidate, context.prefer) <= least + ROUGH_SPARE &&
    !(quiet && shoulder(candidate) > level) ? candidate : null;
  const weighed = more ? offered.concat(more) : offered;
  const best = await riddenBest(context, weighed, Math.min(...offered.map((way) => way.meters)));
  if (best === offered.length) {
    const last = offered.length <= OTHERS ? offered.length : offered[OTHERS] === through ? OTHERS - 1 : OTHERS;
    offered[last] = Object.assign({}, more, { ridden: true });
  } else if (best >= 0) {
    offered[best] = Object.assign({}, offered[best], { ridden: true });
  }
  return offered;
}

/* Lines of roadway cut into pieces of ROADWAY_PIECE metres or so, each a
   band of its own, so that riding along a stretch enters one band after
   another and crossing it enters one. */
function pieces(lines) {
  const cut = [];
  for (const line of lines) {
    let piece = [line[0]];
    let run = 0;
    for (let i = 1; i < line.length; i++) {
      piece.push(line[i]);
      run += metres(line[i - 1], line[i]);
      if (run >= ROADWAY_PIECE || i === line.length - 1) {
        cut.push(piece);
        piece = [line[i]];
        run = 0;
      }
    }
  }
  return cut;
}

/* Up to `need` ways that ride no roadway — SHOULDERS above — for a trip
   where leaving out the ways beside the cars left fewer than two, or where
   every way rides some: BRouter asked again for its two ways, told to keep
   out of each stretch of roadway the ways in `beside` rode as well as what
   the trip keeps out of, and those of them that ride none, are not one of
   `kept` or each other and are no round trip. On 2026-12-01 the owner said
   two ways and the train is what was agreed, and from Balti jaam to
   Võllamägi there was one: the way left out rode 98 m of Toompuiestee's
   lane.

   A stretch of roadway is cut into pieces of ROADWAY_PIECE metres, each a
   band ROADWAY_HALF metres either side of its line — too narrow to take
   the pavement beside it along — weighted ROADWAY_WEIGHT. BRouter pays an
   area's weight once on the way in, so riding along a stretch pays it at
   every piece and crossing it pays it once. Both other ways were tried and
   were wrong. One weighted band a stretch was paid once whichever, and
   BRouter rode the same 98 m of Toompuiestee's lane. A band with no
   weight, which BRouter does not enter at all, closed the crossings of
   the street too: from Balti jaam the second way to Võllamägi went 240 m
   down Pärnu maantee and back up it, the corner where it should have
   crossed being inside a band; the owner asked why it did not take the
   pedestrian passage. At sixty a piece BRouter still rode the lane, and
   at a hundred and fifty. Where the ways found ride roadway of their own
   — on that trip 26 m of the slip lane beside it — that is kept out of as
   well and asked again, up to
   OFF_CARS_ROUNDS. Two requests a round, six at the most, only on a trip
   that lost a way or rides a roadway, and none on any other. `roadway` is
   where BRouter's own answer rode, so a way that took a stretch of
   another's in DETOURS is asked about where it rode before that. */
async function offCars(context, start, end, beside, kept, need, shortest, least) {
  const out = keptOut(start, end);
  const chosen = [];
  const fits = (one) => Math.round(one.shoulder / SHOULDER_STEP) === 0 && one.meters <= shortest * NICE_LONGER &&
    rough(one, context.prefer) <= least + ROUGH_SPARE && !kept.concat(chosen).some((other) => alike(one, other));
  let roadway = beside.flatMap((way) => way.roadway || []);
  for (let round = 0; round < OFF_CARS_ROUNDS && roadway.length && chosen.length < need; round++) {
    const areas = [out.areas].concat(pieces(roadway).map((line) => band(line, ROADWAY_HALF) + ',' + ROADWAY_WEIGHT))
      .filter(Boolean).join('|');
    const found = ((await brouterWays(context, [start, end], NICE_WAYS, { areas: areas, bars: out.bars })) || [])
      .map(({ totals, ...one }) => one);
    for (const one of found) if (chosen.length < need && fits(one)) chosen.push(one);
    roadway = roadway.concat(found.flatMap((one) => one.roadway || []));
  }
  return chosen.map((way) => Object.assign(way, { line: thin(way.line, MAX_POINTS), steps: untie(way.steps, way.line) }));
}

/* BRouter's one way through [lat, lng] points in order, kept out of what
   the two ends keep out of, as niceWays() makes its own: no spur, its line
   thinned and its turns untied. Or null. */
async function niceThrough(context, points) {
  const start = points[0];
  const end = points[points.length - 1];
  const found = await brouterWays(context, points, 1, keptOut(start, end));
  if (!found || !found[0]) return null;
  const { totals, ...way } = unspur(found[0]);
  return Object.assign(way, { line: thin(way.line, MAX_POINTS), steps: untie(way.steps, way.line) });
}

/* ------------------------------------------------------------- long rides
 * A bike way from one city to another is a short ride, a long road and a
 * short ride, and everything above — the doors, the streets kept off, the
 * ways round either side, the settling — was written for the short ones.
 * Each asks the router for the whole way again: on 2026-11-22 a way from
 * Tallinn to Tartu, 192 km, was 23 router requests and about five
 * megabytes, nearly all of it the same road re-asked to keep a few
 * kilometres of it off Tartu maantee, and the next rider from another
 * street paid all of it again. The owner asked for the refinements to be
 * done on the ends alone and for the long middle to be kept.
 *
 * So between the cities in CITIES (./_lib.js) a way is cut in three where
 * it crosses their boxes: the start to the EXIT, the first of the router's
 * junctions outside the start's city; the exit to the ENTRY, the last
 * junction before the end's city; and the entry to the end. A junction is
 * one of the router's manoeuvres, a node of the map, so everybody who
 * leaves by the same road leaves by the same junction and the middle
 * between two junctions is the same road whoever rides it. The ends are
 * refined as a ride in the city is — a door, the streets kept off, the
 * bend settled — and the three joined, the turn at each junction read off
 * how the line bends there, since a rider can come to one from any side.
 * A long ride is offered no ways round either side, which beside a hundred
 * kilometres of line are nothing, and is not weighed by the rides, which
 * are counted in the cities.
 *
 * THE MIDDLES ARE KEPT
 *
 * Each middle is a row of `route_middles` (db/schema.sql), at most MIDDLES
 * for a pair of cities. A ride between two cities reads them, one statement
 * on the key's front, and where there are some it does not ask the long way
 * at all: it asks the router from the start to each middle's exit and from
 * its entry to the end — the way on from the entry setting off the way the
 * middle arrives, so it does not turn back on itself — refines those,
 * joins them, and offers the quickest first and the rest as `others`.
 * Middles that share an exit share its ride.
 *
 * It asks the long way where the pair has no middle yet; for one ride in
 * LEARN_ONE_IN when it has, at random, so a new road or a better exit from
 * another part of town is found; and for the first ride after any of the
 * pair's middles is MIDDLE_AGE old. Asked so, it asks for the steps and
 * not the whole line beside them, which is the same line twice. The ways
 * it answers are cut, their middles written with the time, and the pair
 * held to MIDDLES: those just answered first, then the rest newest first,
 * and a middle no long ask has answered with for MIDDLE_AGE goes. The ways
 * it answered are the answer, their ends refined.
 *
 * Between a city and somewhere that is not one — Tallinn and Haapsalu —
 * the long way is asked every time, there being no second junction to keep
 * a middle between, and only the city's end is refined. A ride between two
 * places in no city, or between two points nearer than LONG_FROM, is a ride
 * as above. So is one with a heading: Rattatee asking mid-ride wants the
 * way it is going on, which a kept middle may not be.
 *
 * WHAT IT COSTS
 *
 * With middles kept: one read of MIDDLES rows at the most, and for each
 * exit and each entry the router asked once for a few kilometres, and
 * again round a street kept off where the ride rides one. Learning: the
 * long ask, a write of MIDDLES rows at the most and the deletes beside
 * them, for the first ride of a pair and one in LEARN_ONE_IN after. Nothing
 * waits on the table: without it, or without a database, every long ride
 * asks the long way and refines its ends, which is still most of the
 * saving; and anything that cannot be put together is the ride as above.
 */
const LONG_FROM = 20000;
const MIDDLES = 3;
const LEARN_ONE_IN = 20;
const MIDDLE_AGE = 30 * 24 * 3600 * 1000;

const junctionKey = (p) => p[0].toFixed(6) + ',' + p[1].toFixed(6);
const middleKey = (m) => junctionKey(m.exit) + '>' + junctionKey(m.entry);

/* The ways of a long ride, best first, or null where it is not one or
   could not be put together. */
async function longRide(context, from, to) {
  const a = cityOf(from.lat, from.lng);
  const b = cityOf(to.lat, to.lng);
  if ((!a && !b) || (a && b && a.id === b.id)) return null;
  const start = [from.lat, from.lng];
  const end = [to.lat, to.lng];
  if (metres(start, end) < LONG_FROM) return null;

  const env = context.env || {};
  const now = Date.now();
  const known = a && b ? await knownMiddles(env, a.id, b.id) : [];
  const learn = !known.length || Math.random() * LEARN_ONE_IN < 1 || known.some((m) => now - m.askedAt > MIDDLE_AGE);

  let pieces;
  if (learn) {
    pieces = (await longWays(start, end)).map((route) => cutWay(route, a, b)).filter(Boolean)
      .filter((p, i, all) => !a || !b || all.findIndex((q) => middleKey(q.middle) === middleKey(p.middle)) === i);
    if (!pieces.length) return null;
    if (a && b) await keepMiddles(env, a.id, b.id, pieces.map((p) => p.middle), known, now);
  } else {
    pieces = known.map((middle) => ({ head: null, middle: middle, tail: null }));
  }

  const heads = new Map();
  const tails = new Map();
  const once = (all, key, make) => {
    if (!all.has(key)) all.set(key, make());
    return all.get(key);
  };
  const ways = (await Promise.all(pieces.map(async (p) => {
    const [head, tail] = await Promise.all([
      a ? once(heads, junctionKey(p.middle.exit), () => refineEnd(context, p.head, start, p.middle.exit)) : null,
      b ? once(tails, junctionKey(p.middle.entry), () => refineEnd(context, p.tail, p.middle.entry, end, arriving(p.middle.line))) : null
    ]);
    if ((a && !head) || (b && !tail)) return null;
    return joinLong([head, p.middle, tail]);
  }))).filter(Boolean).sort((x, y) => x.seconds - y.seconds);
  return ways.length ? ways.slice(0, 1 + OTHERS) : null;
}

/* The router's ways from one end to the other, up to 1 + OTHERS of them,
   with their steps and no line besides — each step carries its own piece
   of it. None where it will not answer. */
async function longWays(start, end) {
  const url = OSRM.bike + start[1] + ',' + start[0] + ';' + end[1] + ',' + end[0] +
    '?overview=false&geometries=geojson&steps=true&alternatives=';
  for (const tail of [OTHERS, 'false']) {
    try {
      const res = await ask(url + tail, 'bike');
      if (res.status === 429) return [];
      if (!res.ok) continue;
      const body = await res.json();
      return body && body.code === 'Ok' && Array.isArray(body.routes) ? body.routes.slice(0, 1 + OTHERS) : [];
    } catch (e) {
      return [];
    }
  }
  return [];
}

/* One of the router's long ways cut where it leaves `a`'s box and where it
   enters `b`'s, either of which may be null for an end in no city:
   { head, middle, tail }, the middle carrying its `exit` and `entry` as
   [lat, lng], or null where the way has no junction to cut at. */
function cutWay(route, a, b) {
  const legs = route && Array.isArray(route.legs) ? route.legs : [];
  const steps = legs.length === 1 && Array.isArray(legs[0].steps) ? legs[0].steps : [];
  const last = steps.length - 1;
  if (last < 2) return null;
  const at = (s) => {
    const p = s && s.maneuver && Array.isArray(s.maneuver.location) ? s.maneuver.location.map(Number) : [];
    return p.length === 2 && p.every(Number.isFinite) ? [p[1], p[0]] : null;
  };
  const outside = (city, s) => {
    const p = at(s);
    return !!p && !(p[0] >= city.south && p[0] <= city.north && p[1] >= city.west && p[1] <= city.east);
  };
  let i = 0;
  if (a) {
    i = steps.findIndex((s, k) => k > 0 && k < last && outside(a, s));
    if (i < 0) return null;
  }
  let j = last + 1;
  if (b) {
    j = -1;
    for (let k = last - 1; k > i; k--) {
      if (outside(b, steps[k])) { j = k; break; }
    }
    if (j < 0) return null;
  }
  const middle = piece(steps.slice(i, j));
  const head = a ? piece(steps.slice(0, i)) : null;
  const tail = b ? piece(steps.slice(j)) : null;
  if (!middle || (a && !head) || (b && !tail)) return null;
  middle.exit = a ? at(steps[i]) : null;
  middle.entry = b ? at(steps[j]) : null;
  return { head: head, middle: middle, tail: tail };
}

/* A run of the router's steps as a way of its own, with `name` the street
   its first step is on — the one a rider turns onto where it is joined. */
function piece(steps) {
  const coords = [];
  for (const s of steps) {
    for (const c of s && s.geometry && Array.isArray(s.geometry.coordinates) ? s.geometry.coordinates : []) {
      const before = coords[coords.length - 1];
      if (!before || before[0] !== c[0] || before[1] !== c[1]) coords.push(c);
    }
  }
  const found = way({
    distance: steps.reduce((n, s) => n + (Number(s && s.distance) || 0), 0),
    duration: steps.reduce((n, s) => n + (Number(s && s.duration) || 0), 0),
    geometry: { coordinates: coords },
    legs: [{ steps: steps }]
  });
  return found && Object.assign(found, { name: steps[0] && typeof steps[0].name === 'string' ? steps[0].name : '' });
}

/* An end of a long ride, refined as a ride in the city is: `given`, the
   router's own piece of the long way, or the router asked for it — setting
   off by `heading` where there is one, and without it where the router has
   no street running that way. Null where it has no way at all.

   The doors are asked about only where one could win. A door saves at most
   what the router's way round it is longer than it — `around` less
   `meters`, 691 m for the best of them on 2026-11-22 — and wins only where
   it saves a tenth of the way, DOOR_RATIO; an end from the middle of
   Tallinn out to its box is twenty-odd kilometres, which no door can be a
   tenth of, and asking cost four router requests an end for nothing. */
async function refineEnd(context, given, start, end, heading = null) {
  const found = given || (heading !== null && await oneWay([start, end], heading)) || await oneWay([start, end]);
  if (!found) return null;
  let ways = [found];
  const all = await doors(context);
  const most = Math.max(0, ...all.map((door) => door.around - door.meters));
  const through = reach(found) * (1 - DOOR_RATIO) <= most
    ? await viaDoor(all, start, end, reach(found), DOORS_DEEP)
    : null;
  if (through) {
    ways = [through].concat(ways.filter((other) =>
      Math.abs(other.meters - through.meters) > SAME_WAY || other.seconds < through.seconds));
  }
  ways = (await keepOff(ways, { lat: start[0], lng: start[1] }, { lat: end[0], lng: end[1] }, found.meters)).map(unspur);
  return settle(ways[0]);
}

/* The way a line is going at its end, in whole degrees from north, rounded
   the way a heading is — SETTING OFF THE WAY THEY ARE GOING. */
function arriving(line) {
  const b = line[line.length - 1];
  let k = line.length - 2;
  while (k > 0 && metres(line[k], b) < CORNER) k--;
  const a = line[k];
  if (!a || metres(a, b) < 1) return null;
  const degrees = Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI;
  return (Math.round(degrees / HEADING_STEP) * HEADING_STEP % 360 + 360) % 360;
}

/* The pieces of a long ride as one way. Each piece's own turns go in after
   the metres before it; the turn where two meet is read off how the line
   bends there, under the street the second piece starts on, and the turn
   the router said there for whichever way it came from goes. */
function joinLong(parts) {
  const all = parts.filter(Boolean);
  let line = [];
  let meters = 0;
  let seconds = 0;
  const steps = [];
  all.forEach((p, n) => {
    if (n) {
      const turn = bend(line, p.line);
      if (turn) steps.push({ at: p.line[0], meters: Math.round(meters), turn: turn, name: p.name || '' });
    }
    for (const s of p.steps) {
      if ((n && s.meters === 0) || (s.turn === 'arrive' && n < all.length - 1)) continue;
      steps.push(Object.assign({}, s, { meters: s.meters + Math.round(meters) }));
    }
    line = line.concat(p.line);
    meters += p.meters;
    seconds += p.seconds;
  });
  return { meters: Math.round(meters), seconds: Math.round(seconds), line: thin(line, MAX_POINTS), steps: untie(steps, line) };
}

/* The middles kept from city `a` to city `b`, or none — no database, no
   table, a row that will not read. MIDDLES rows at the most, on the key's
   front: (from_city, to_city). */
async function knownMiddles(env, a, b) {
  if (!env.DB) return [];
  try {
    if (await wrongDatabase(env)) return [];
    const { results } = await env.DB
      .prepare('SELECT exit, entry, meters, seconds, line, steps, name, asked_at FROM route_middles ' +
        'WHERE from_city = ? AND to_city = ? LIMIT ?')
      .bind(a, b, MIDDLES)
      .all();
    return (results || []).map(middleOf).filter(Boolean);
  } catch (e) {
    return [];
  }
}

function middleOf(row) {
  try {
    const exit = String(row.exit).split(',').map(Number);
    const entry = String(row.entry).split(',').map(Number);
    const line = JSON.parse(row.line);
    const steps = JSON.parse(row.steps);
    if (exit.length !== 2 || entry.length !== 2 || !exit.concat(entry).every(Number.isFinite)) return null;
    if (!Array.isArray(line) || line.length < 2 || !Array.isArray(steps)) return null;
    return {
      exit: exit, entry: entry, line: line, steps: steps,
      meters: Number(row.meters) || 0, seconds: Number(row.seconds) || 0,
      name: typeof row.name === 'string' ? row.name : '', askedAt: Number(row.asked_at) || 0
    };
  } catch (e) {
    return null;
  }
}

/* The middles a long ask answered with, written with the time, and the
   pair held to MIDDLES — THE MIDDLES ARE KEPT. Each row by its whole key,
   and never throws: a middle that could not be kept is asked for again. */
async function keepMiddles(env, a, b, found, known, now) {
  if (!env.DB) return;
  const fresh = found.filter((m, i) => found.findIndex((other) => middleKey(other) === middleKey(m)) === i);
  const stay = known
    .filter((m) => now - m.askedAt <= MIDDLE_AGE && !fresh.some((f) => middleKey(f) === middleKey(m)))
    .sort((x, y) => y.askedAt - x.askedAt);
  const kept = fresh.concat(stay).slice(0, MIDDLES);
  const gone = known.filter((m) => !kept.some((k) => middleKey(k) === middleKey(m)));
  const writes = fresh.filter((m) => kept.includes(m)).map((m) => env.DB
    .prepare(
      'INSERT INTO route_middles (from_city, to_city, exit, entry, meters, seconds, line, steps, name, asked_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (from_city, to_city, exit, entry) DO UPDATE SET ' +
      'meters = excluded.meters, seconds = excluded.seconds, line = excluded.line, steps = excluded.steps, ' +
      'name = excluded.name, asked_at = excluded.asked_at'
    )
    .bind(a, b, junctionKey(m.exit), junctionKey(m.entry), m.meters, m.seconds,
      JSON.stringify(m.line), JSON.stringify(m.steps), m.name || '', now))
    .concat(gone.map((m) => env.DB
      .prepare('DELETE FROM route_middles WHERE from_city = ? AND to_city = ? AND exit = ? AND entry = ?')
      .bind(a, b, junctionKey(m.exit), junctionKey(m.entry))));
  if (!writes.length) return;
  try {
    if (await wrongDatabase(env)) return;
    await env.DB.batch(writes);
  } catch (e) {
    /* No table yet: the next ride between the two asks the long way again. */
  }
}

function ask(url, mode) {
  return fetch(url, {
    headers: { 'user-agent': AGENT, accept: 'application/json' },
    cf: { cacheTtl: CACHE_SECONDS[mode], cacheEverything: true }
  });
}

/* What the router calls the way a turn bends, and the word it is answered
   with: its eight in six of ours, a recording each in Rattatee. */
const TURNS = {
  uturn: 'around',
  'sharp left': 'left',
  left: 'left',
  'slight left': 'keep-left',
  straight: 'straight',
  'slight right': 'keep-right',
  right: 'right',
  'sharp right': 'right'
};

/* The word for one of the router's manoeuvres, or '' for one nobody needs
   telling: setting off, leaving a roundabout the exit was already counted
   for, and a street that is renamed or joined while going straight on. */
function turnOf(maneuver) {
  const type = String(maneuver.type || '');
  if (type === 'arrive') return 'arrive';
  if (type === 'roundabout' || type === 'rotary') return 'roundabout';
  if (type === 'depart' || type === 'notification' || type.startsWith('exit ')) return '';
  const turn = TURNS[maneuver.modifier] || '';
  if (turn === 'straight' && (type === 'new name' || type === 'continue' || type === 'merge')) return '';
  return turn;
}

/* How far past the last stretch of tunnel the next one is a tunnel of its
   own rather than more of the same one: THE TURNS in the header. */
const TUNNEL_GAP = 100;

/* How far into one of the router's steps a point on its line is: along the
   line, vertex by vertex, to the vertex nearest the point. A junction is
   one of the line's vertices, so nearest is the one. */
function into(s, location) {
  const line = s.geometry && Array.isArray(s.geometry.coordinates) ? s.geometry.coordinates : [];
  let best = 0;
  let near = Infinity;
  let along = 0;
  for (let i = 0; i < line.length; i++) {
    if (i) along += km({ lat: line[i - 1][1], lng: line[i - 1][0] }, { lat: line[i][1], lng: line[i][0] }) * 1000;
    const off = Math.abs(line[i][0] - location[0]) + Math.abs(line[i][1] - location[1]);
    if (off < near) { near = off; best = along; }
  }
  return best;
}

/* Where one of the router's routes turns: THE TURNS in the header. A way
   whose steps did not come, or came in a shape this does not know, has none
   and is still a way. */
function turns(route) {
  const out = [];
  let meters = 0;
  let tunnel = -Infinity;
  const legs = Array.isArray(route.legs) ? route.legs : [];
  for (const leg of legs) {
    for (const s of Array.isArray(leg.steps) ? leg.steps : []) {
      const m = (s && s.maneuver) || {};
      /* A way asked through a point — KEEPING OFF — arrives there too, and
         rides on; only the last leg's arrival is one. */
      const turn = turnOf(m) === 'arrive' && leg !== legs[legs.length - 1] ? '' : turnOf(m);
      const at = Array.isArray(m.location) ? [Number(m.location[1]), Number(m.location[0])] : [];
      if (turn && Number.isFinite(at[0]) && Number.isFinite(at[1])) {
        const step = {
          at: [Number(at[0].toFixed(5)), Number(at[1].toFixed(5))],
          meters: Math.round(meters),
          turn: turn,
          name: typeof s.name === 'string' ? s.name : ''
        };
        if (turn === 'roundabout' && Number.isInteger(m.exit) && m.exit > 0) step.exit = m.exit;
        out.push(step);
      }
      for (const i of s && Array.isArray(s.intersections) ? s.intersections : []) {
        if (!Array.isArray(i.classes) || !i.classes.includes('tunnel') || !Array.isArray(i.location)) continue;
        const along = meters + into(s, i.location);
        if (along - tunnel > TUNNEL_GAP) {
          out.push({
            at: [Number(Number(i.location[1]).toFixed(5)), Number(Number(i.location[0]).toFixed(5))],
            meters: Math.round(along),
            turn: 'tunnel',
            name: typeof s.name === 'string' ? s.name : ''
          });
        }
        tunnel = along;
      }
      meters += Number(s && s.distance) || 0;
    }
  }
  return out;
}

/* Corners nearer each other than this are one corner to a rider. The router
   names every one it passes, and on a bike way through town they come in
   knots: a crossing taken on the pavements is a right, a left ten metres on
   and a right again, each true where it stands. Rattatee says a corner once
   it is within forty metres, so the second of a knot was being said while
   the rider was still in the first — "left" in the middle of a right turn,
   which is how this was found. A knot is said as the one turn it makes
   overall, measured CORNER metres before its first corner and after its
   last, under the last corner's street, at the first corner; one that comes
   out straight, a jog across a road, is not said at all. A knot is held to
   twice KNOT end to end, so a pavement zigzagging for a block is a few
   knots in turn rather than one that swallows the real corner after it.

   Tried on eighteen bike ways across town and their alternatives: 974
   turns, a third of them within forty metres of the one before, became 643
   with 37; and a turn whose side disagreed with how the line bends 25 m
   either side of it went from 34 to 10. Forty metres instead of thirty
   left two crowded but strung corners into knots long enough to say the
   wrong side 20 times, so thirty it is. */
const KNOT = 30;

/* The words a knot is made of: a roundabout keeps its exit and the arrival
   is the arrival, so neither is folded into anything. */
const KNOTTED = new Set(['left', 'right', 'keep-left', 'keep-right', 'straight', 'around']);

/* A CORNER ON ITS OWN is held to the line as a knot is, where it says a
   side: the router names a corner by the streets that meet there, and
   where two of them meet a third a few metres apart that name can be
   nothing like the bend. On 2026-11-30 the owner rode down Väike-Kloostri
   into Rataskaevu, nearly straight on across the end of Pikk, and was told
   "Turn left": OSRM had the last metres before the corner along Pikk,
   heading 104°, and called the 180° after it a left. So a lone left,
   right or keep is said only where the line bends to that side, CORNER
   metres either side of it; the other side, and it is said as the line
   bends; straight on, and it is not said at all. A straight, a turning
   round, a roundabout and the arrival are left as the router said them.
   OSRM's ways alone, `lone` in way(): BRouter reads its corners off its
   own line, and held to this its pinned ways lost or turned round a
   dozen corners that were right. */
const SIDED = /^(keep-)?(left|right)$/;
const side = (turn) => turn.replace('keep-', '');

function untie(steps, line, lone = false) {
  if (steps.length < 2 || line.length < 2) return steps;
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + metres(line[i - 1], line[i]));
  const vertex = (at) => {
    let best = 0;
    let near = Infinity;
    line.forEach((p, i) => {
      const d = metres(p, at);
      if (d < near) { near = d; best = i; }
    });
    return best;
  };
  const out = [];
  for (let i = 0; i < steps.length;) {
    let j = i;
    while (j + 1 < steps.length && KNOTTED.has(steps[i].turn) && KNOTTED.has(steps[j + 1].turn) &&
      steps[j + 1].meters - steps[j].meters < KNOT && steps[j + 1].meters - steps[i].meters < KNOT * 2) j++;
    if (j === i && !(lone && SIDED.test(steps[i].turn))) {
      out.push(steps[i++]);
      continue;
    }
    const first = vertex(steps[i].at);
    const last = Math.max(first, vertex(steps[j].at));
    let back = first;
    while (back > 0 && along[first] - along[back] < CORNER) back--;
    let ahead = last;
    while (ahead < line.length - 1 && along[ahead] - along[last] < CORNER) ahead++;
    /* At either end of the line there may be nothing to read a heading off:
       the knot is said as the router said it. */
    if (back === first || ahead === last) {
      out.push(...steps.slice(i, j + 1));
    } else {
      const turn = bend([line[back], line[first]], [line[last], line[ahead]]);
      /* A corner on its own keeps the router's word where the line bends
         to the same side, keep or turn as it said. */
      if (j === i && turn && side(turn) === side(steps[i].turn)) out.push(steps[i]);
      else if (turn) out.push(Object.assign({}, steps[i], { turn: turn, name: steps[j].name }));
    }
    i = j + 1;
  }
  return out;
}

/* One of the router's routes as the four fields the answer carries, or null
   for one with no line to draw. */
function way(route) {
  const coords = route && route.geometry && Array.isArray(route.geometry.coordinates)
    ? route.geometry.coordinates : null;
  if (!coords || coords.length < 2) return null;
  /* GeoJSON is [lon, lat]; this is the second place that flips it, as
     /api/v1/geocode's shape() is the first. */
  const line = coords.map((c) => [c[1], c[0]]);
  return {
    meters: Math.round(Number(route.distance)),
    seconds: Math.round(Number(route.duration)),
    line: thin(line, MAX_POINTS),
    steps: untie(turns(route), line, true)
  };
}

async function transit(from, to, at) {
  const query = '{ plan(from: {lat: ' + from.lat + ', lon: ' + from.lng + '}, ' +
    'to: {lat: ' + to.lat + ', lon: ' + to.lng + '}, numItineraries: ' + (TRIPS + 2) + planWhen(at) +
    ') { itineraries { startTime duration ' +
    'legs { startTime transitLeg ' +
    'route { shortName color } from { name } legGeometry { points } } } } }';

  let res;
  try {
    res = await fetch(PEATUS, {
      method: 'POST',
      headers: { 'user-agent': AGENT, accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ query: query })
    });
  } catch (e) {
    return json({ error: 'upstream' }, 502);
  }
  if (res.status === 429) return json({ error: 'busy' }, 429);
  if (!res.ok) return json({ error: 'upstream' }, 502);

  let body;
  try { body = await res.json(); } catch (e) { return json({ error: 'upstream' }, 502); }
  /* No transportModes in the question: the planner's own default is every
     kind of transit plus walking, which is what is wanted, and an enum one
     deployment spells differently would fail the whole query rather than
     one mode. Two more journeys are asked for than offered, because a walk
     with no ride in it comes back among them and is dropped below. A query
     the planner refuses answers 200 with `errors` and no plan; its first
     message goes to the log so the next person can see why. */
  const plan = body && body.data && body.data.plan;
  if (body && Array.isArray(body.errors) && body.errors.length) console.error('peatus', body.errors[0].message);
  if (!plan || !Array.isArray(plan.itineraries)) return json({ error: 'upstream' }, 502);

  const rides = plan.itineraries
    .filter((it) => Array.isArray(it.legs) && it.legs.some((l) => l.transitLeg))
    .slice(0, TRIPS);
  if (!rides.length) return json({ error: 'no-route' }, 404);

  const trips = rides.map((it) => ({
    seconds: Math.round(Number(it.duration)),
    leave: CLOCK.format(new Date(Number(it.startTime))),
    legs: it.legs.map((l) => {
      const path = l.legGeometry && l.legGeometry.points ? decode(l.legGeometry.points) : [];
      const leg = { line: path.length >= 2 ? thin(path, MAX_POINTS / it.legs.length) : [] };
      if (l.transitLeg) {
        leg.name = (l.route && l.route.shortName) || '';
        leg.color = l.route && /^[0-9A-Fa-f]{6}$/.test(l.route.color || '') ? l.route.color : '';
        leg.from = (l.from && l.from.name) || '';
        leg.at = CLOCK.format(new Date(Number(l.startTime)));
      }
      return leg;
    })
  }));

  return json({ trips: trips }, 200, at ? WHEN_CACHE : CACHE_SECONDS.bus);
}

/* ----------------------------------------------------------------- trains
 * A bike goes on an Elron train, and from the right corner of the city the
 * train is quicker: ride to Ülemiste, ride the RE33 two stops, ride on. The
 * owner did exactly that on 2026-11-17 and saved the ride. So by bike the
 * answer carries `trains` beside the ways:
 *
 *   "trains": [ { "seconds": 960, "meters": 5120, "leave": "14:01",
 *                 "legs": [ { "kind": "bike", "meters": 1330, "seconds": 330,
 *                             "line": [...], "steps": [...] },
 *                           { "kind": "train", "name": "RE33",
 *                             "headsign": "Tallinn",
 *                             "from": "Ülemiste", "to": "Kitseküla",
 *                             "at": "14:09", "until": "14:13",
 *                             "meters": 3366, "line": [...] },
 *                           { "kind": "bike", ... } ] } ]
 *
 * `headsign` is where the train itself is going, which is rarely where the
 * rider gets off: it is the word on the platform's board and on the front
 * of the train — Tallinn, Tartu, Aegviidu — and so the sign to follow at a
 * station whose two platforms are a subway apart. The planner's own word
 * for it, `tripHeadsign`, or '' where it has none. It knows no track
 * number: every Elron stop's `platformCode` is null. Since 2026-11-25,
 * asked for by Rattatee's rider, who got to the platform with a station to
 * get off at and a board that named another.
 *
 * `seconds` is from setting off to the door: the ride to the station,
 * TRAIN_BOARD on the platform, the train and the ride on. `leave` is when
 * to set off. The wait before that is not counted, because it is spent at
 * home or at the table rather than on the way, and counting it hid the train
 * nearly always: on the first morning it was tried the next one from
 * Ülemiste was forty-one minutes off, and an Elron line runs every half hour
 * to hour. So a train is a way with a time on it, the way a bus journey is,
 * and the bar says when it goes. A bike leg is the
 * same four fields a way has, and its last step `arrive` — at the station
 * for the first, at the door for the last; a leg of no length, from a door
 * on the platform, is left out.
 *
 * Where it comes from: peatus.ee is asked once for bike and rail together —
 * the planner carries the bike on board — and says which station, which
 * train and when. It says nothing about which way to turn, so the two rides
 * either side are asked of the same bike router every way here comes from,
 * kept off the same streets, and they are what the turns are spoken from.
 * One train and no change: two trains with a bike is not a way anybody
 * takes across a city.
 *
 * Offered only where it is quicker than the quickest bike way, and then
 * the next one that can still be caught and leaves within TRAIN_WAIT. Up to
 * TRAIN_PAIRS pairs of stations are worked out and the quickest of them is
 * offered — one since 2026-11-28, where it was two, each pair being two
 * rides asked of BRouter, and the planner's first pair being the one it
 * likes best — TRAINS in all: two trains beside the bike ways read as two
 * nearly-the-same ways on the bar, and the owner asked on 2026-11-19 for one
 * train and the rest bike. Nothing waits on it: the planner down, slow
 * or with nothing to say, a ride to a station the router will not answer —
 * each is `trains: []` and the ways exactly as they were.
 */
const TRAINS = 1;

/* Pairs of stations a train is worked out for before the quickest is kept:
   two router requests each. Two until 2026-11-28, which was the cost of
   offering two trains; one now, the planner's first, so a ride with a
   train asks two where it asked four. */
const TRAIN_PAIRS = 1;

/* Departures asked for: the planner answers the next few, the first of
   which may already be out of reach once the ride to the station is known. */
const TRAIN_ASK = 4;

/* Seconds on the platform before the train: buying nothing, but lifting a
   bike up the step of an Elron car and finding the bike space. */
const TRAIN_BOARD = 120;

/* How long ahead a train is worth offering: an hour, which is the gap
   between Elron's trains through Tallinn at its emptiest. Past it the way
   is a plan for later, and the planner's next departures are not asked
   that far anyway. */
const TRAIN_WAIT = 3600;

/* Each departure the planner offers with one train in it: which train and
   where it is going, the stations, as names and points, when it leaves and
   arrives, and the rail between. */
async function departures(from, to, at) {
  const place = 'name lat lon';
  const query = '{ plan(from: {lat: ' + from.lat + ', lon: ' + from.lng + '}, ' +
    'to: {lat: ' + to.lat + ', lon: ' + to.lng + '}, numItineraries: ' + TRAIN_ASK + planWhen(at) + ', ' +
    'transportModes: [{mode: BICYCLE}, {mode: RAIL}]) { itineraries { legs { ' +
    'mode transitLeg startTime endTime distance route { shortName } trip { tripHeadsign } ' +
    'from { ' + place + ' } to { ' + place + ' } legGeometry { points } } } } }';
  try {
    const res = await fetch(PEATUS, {
      method: 'POST',
      headers: { 'user-agent': AGENT, accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ query: query })
    });
    if (!res.ok) return [];
    const body = await res.json();
    if (body && Array.isArray(body.errors) && body.errors.length) console.error('peatus trains', body.errors[0].message);
    const plan = body && body.data && body.data.plan;
    return (plan && Array.isArray(plan.itineraries) ? plan.itineraries : []).map((it) => {
      const rides = (Array.isArray(it.legs) ? it.legs : []).filter((l) => l.transitLeg);
      const train = rides[0];
      if (rides.length !== 1 || train.mode !== 'RAIL' || !train.from || !train.to) return null;
      const at = Number(train.startTime);
      const until = Number(train.endTime);
      const line = train.legGeometry && train.legGeometry.points ? decode(train.legGeometry.points) : [];
      if (!Number.isFinite(at) || !Number.isFinite(until) || line.length < 2) return null;
      return {
        name: (train.route && train.route.shortName) || '',
        headsign: (train.trip && train.trip.tripHeadsign) || '',
        from: { name: train.from.name || '', lat: Number(train.from.lat), lng: Number(train.from.lon) },
        to: { name: train.to.name || '', lat: Number(train.to.lat), lng: Number(train.to.lon) },
        at: at,
        until: until,
        meters: Math.round(Number(train.distance)) || 0,
        line: line
      };
    }).filter(Boolean);
  } catch (e) {
    return [];
  }
}

/* The departures as ways to choose: a ride to the station and one from it
   for each pair of stations, by `leg` — ride() or niceRide() — and the
   first departure of each pair that can
   be caught within TRAIN_WAIT, kept where it beats `quickest`, the best
   bike way's seconds — and of those, the quickest TRAINS. With `at` the
   wait is counted from then; asked to be there by then, it is the last
   departure that still gets there, and one that can still be caught where
   that time is still to come. */
async function byTrain(from, to, found, quickest, leg, at) {
  const pairs = new Map();
  for (const d of found) {
    const key = d.from.name + '>' + d.to.name;
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key).push(d);
  }
  const now = Date.now();
  const from0 = at && !at.arrive ? at.ms : now;
  /* "Can still be caught" is about a moment still to come: asked to be
     there by a time already gone, any train that got there counts. */
  const catchable = at && at.arrive && at.ms < now ? 0 : now;
  const out = [];
  for (const list of Array.from(pairs.values()).slice(0, TRAIN_PAIRS)) {
    const first = list[0];
    const [head, tail] = await Promise.all([
      leg(from, first.from),
      leg(first.to, to)
    ]);
    if (!head || !tail) continue;
    const setOff = (d) => d.at - (head.seconds + TRAIN_BOARD) * 1000;
    const go = at && at.arrive
      ? list.slice().sort((a, b) => b.at - a.at)
        .find((d) => setOff(d) >= catchable && d.until + tail.seconds * 1000 <= at.ms)
      : list.slice().sort((a, b) => a.at - b.at)
        .find((d) => setOff(d) >= from0 && setOff(d) - from0 <= TRAIN_WAIT * 1000);
    if (!go) continue;
    const seconds = head.seconds + TRAIN_BOARD + Math.round((go.until - go.at) / 1000) + tail.seconds;
    if (seconds >= quickest) continue;
    const legs = [];
    if (head.meters) legs.push(Object.assign({ kind: 'bike' }, head));
    legs.push({
      kind: 'train',
      name: go.name,
      headsign: go.headsign,
      from: go.from.name,
      to: go.to.name,
      at: CLOCK.format(new Date(go.at)),
      until: CLOCK.format(new Date(go.until)),
      meters: go.meters,
      line: thin(go.line, MAX_POINTS / 3)
    });
    if (tail.meters) legs.push(Object.assign({ kind: 'bike' }, tail));
    out.push({
      seconds: seconds,
      meters: head.meters + go.meters + tail.meters,
      leave: CLOCK.format(new Date(setOff(go))),
      legs: legs
    });
  }
  return out.sort((a, b) => a.seconds - b.seconds).slice(0, TRAINS);
}

/* A bike leg to or from a station: the router's way, kept off the streets
   every bike way keeps off, with its line thinned to a third of a way's. */
async function ride(a, b) {
  const start = [a.lat, a.lng];
  const end = [b.lat, b.lng];
  if (!start.concat(end).every(Number.isFinite)) return null;
  const one = await leg(start, end);
  if (!one || !one.meters) return one;
  const [kept] = await keepOff([one], { lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }, one.meters);
  const way = await settle(kept || one);
  return { meters: way.meters, seconds: way.seconds, line: thin(way.line, MAX_POINTS / 3), steps: way.steps };
}

/* The same ride by BRouter, for a train offered beside its ways, and the
   router's where it has none. */
async function niceRide(context, a, b) {
  const start = [a.lat, a.lng];
  const end = [b.lat, b.lng];
  if (!start.concat(end).every(Number.isFinite)) return null;
  const one = await niceLeg(context, start, end);
  if (!one) return ride(a, b);
  return { meters: one.meters, seconds: one.seconds, line: thin(one.line, MAX_POINTS / 3), steps: untie(one.steps, one.line) };
}

/* The answer before `version` goes on it: every refusal here is a return of
   its own, and onRequestGet() below puts the version on whichever came. */
function unversioned(context, q) {
  const from = point(q.get('from'), 4);
  const to = point(q.get('to'), 5);
  if (!from || !to) return json({ error: 'bad-points' }, 400);
  const mode = q.get('mode') || 'foot';
  const at = mode === 'bus' || mode === 'bike' ? when(q) : null;
  if (at && at.bad) return json({ error: 'bad-time' }, 400);
  if (mode === 'bus') return transit(from, to, at);
  if (!OSRM[mode]) return json({ error: 'bad-mode' }, 400);
  /* Whole degrees from north, rounded and wrapped: 359 is north too. */
  const raw = q.get('heading');
  const degrees = raw === null || raw.trim() === '' ? NaN : Number(raw);
  const heading = Number.isFinite(degrees)
    ? (Math.round(degrees / HEADING_STEP) * HEADING_STEP % 360 + 360) % 360
    : null;
  /* The site's own account, asking the way by bike, is where Tallinn
     Tastebuds was last seen — watchWay() in ./_seen.js, after the answer
     has gone and for that one account alone. Nothing about the way changes. */
  watchWay(context, mode, from, to);
  if (mode === 'bike') context.prefer = preference(q.get('avoid'));
  return street(context, mode, from, to, heading, at);
}

/* The answer with `version` first in it — A VERSION ON EVERY ANSWER. */
export async function onRequestGet(context) {
  const res = await unversioned(context, new URL(context.request.url).searchParams);
  let body;
  try { body = await res.json(); } catch (e) { body = { error: 'upstream' }; }
  /* By bike, the rules the ways were asked under — A RIDER'S OWN RULES. */
  if (context.prefer && !body.error) {
    body.prefer = { avoid: context.prefer.avoid, kept: Boolean(context.brouter) && !context.unkept };
  }
  const out = new Response(JSON.stringify(Object.assign({ version: VERSION }, body)), res);
  out.headers.set('API-Version', String(VERSION));
  return out;
}
