/**
 * Tallinn Tastebuds — turning a typed address into a point.
 *
 * GET /api/v1/geocode?q=Tellisk
 *   → { "results": [ { "lat": 59.4389, "lng": 24.7291,
 *                      "label": "Telliskivi 60a", "where": "Tallinn" }, … ] }
 *
 * GET /api/v1/geocode?at=59.4372,24.7536
 *   → { "results": [ { "lat": …, "lng": …, "label": "Tartu mnt 14",
 *                      "where": "Kesklinn, Tallinn" } ] }
 *   the other way round: what is at a point, one row or none. The map asks
 *   it when somebody long-presses or right-clicks the map for Directions
 *   from or to there, so the menu can say which street it is — openWayMenu()
 *   in assets/app.js. Inside COUNTRIES in ./_lib.js only — `400 far`
 *   anywhere else; the point rounded to four decimals,
 *   eleven metres, so a pin dropped twice on one building is asked once.
 *
 * GET /api/v1/geocode?q=Riia&near=58.38,26.72
 *   the same, anywhere in the country that point is in, what is nearest it
 *   first. Rattatee sends where its rider is: in Estonia since 2026-11-20,
 *   and in Finland, Latvia and Lithuania since 2026-12-04 — COUNTRIES in
 *   ./_lib.js, which /api/v1/route answers inside too, so a street found
 *   here is one a way can be asked to. With no `near`, or one outside all
 *   four, the search is Tallinn's, as it was for everybody before
 *   2026-11-20.
 *
 * Three things ask. The "add a place" form on the lists page asks through
 * the route: it has a map with a draggable pin, and dragging is still the
 * thing that decides where a place is — see the note above addForm() in
 * assets/lists.js. This is the shortcut: type the street, pick it off the
 * list, and the pin is already on the right building before anybody drags
 * anything. The map asks through the route too, from the sheet behind the
 * locate button — openWhere() in assets/app.js — where a visitor whose phone
 * will not say where they are, or who is planning from a hotel room, types a
 * street or a district and the dot every distance is measured from goes
 * there. And the chat on the map asks through suggest() below, in the
 * Function rather than over the wire, when a question says "near Laulupeo"
 * — see WHERE THE VISITOR IS in functions/api/ask.js — and takes the first
 * suggestion as the point to measure from.
 *
 * WHY PHOTON AND NOT NOMINATIM
 *
 * This route used to call Nominatim, which answered one finished address at a
 * time. It could not be the thing behind a suggestion list: Nominatim's usage
 * policy asks in as many words for no autocomplete, because a search engine
 * built for whole queries gets one request per keystroke and falls over.
 *
 * Photon is the same OpenStreetMap data indexed for exactly the opposite —
 * it is built to answer a prefix, it is what Komoot's own search box uses,
 * and it wants no key. So the suggestions are honest rather than a policy
 * being quietly ignored, and there is one upstream instead of two.
 *
 * It is still asked politely. The form does not send a request per keystroke
 * — it waits for a pause in the typing and for three characters — and every
 * query that does go out is cached here for a day, keyed on the query itself,
 * so the prefixes of "Telliskivi" that every person in Tallinn types are
 * fetched once between all of them.
 *
 * WHY IT IS A ROUTE HERE AND NOT A FETCH FROM THE BROWSER
 *
 * Caching, mostly: a worker can put an answer in Cloudflare's cache and a
 * page cannot, and prefix queries are the case where that matters most. It
 * also means the answers are bounded and reshaped before they are handed
 * over — a point outside the box /api/v1/me/lists will accept is dropped here, so a
 * suggestion can never put the pin somewhere the save would then reject, and
 * the page is handed four fields rather than a GeoJSON document.
 *
 * OPEN TO ANYBODY, AND WHAT BOUNDS IT INSTEAD
 *
 * This route asked for a session for its first year, not because a street
 * name is private but because an open geocoding proxy on somebody else's
 * quota is a thing that gets found and used, and everybody who could see the
 * add-a-place form was signed in already. The sheet behind the locate button
 * ended that: a stranger whose phone has refused the map is exactly who
 * needs to type where they are, and a sign-in in front of that question is
 * a question nobody asked. So the route is open, the owner's decision in as
 * many words, and it is bounded the way the chat's use always was rather
 * than by who is asking: three characters before anything goes upstream,
 * MAX_Q on what does, LIMIT rows back, and a day in Cloudflare's cache for
 * the upstream call and now for the answer too — the same prefix typed by
 * everybody in Tallinn reaches Photon once. What an abuser gets for their
 * trouble is five rows of OpenStreetMap, which they could fetch from Photon
 * directly with less effort than finding this.
 *
 * IF THIS EVER NEEDS TO BE BETTER
 *
 * Estonia has an official address service — Maa-amet's In-ADS — which knows
 * every building in the country and is the right answer for an Estonian-only
 * site. It is not here because OpenStreetMap covers Tallinn's restaurants
 * well, and because this file's whole upstream is four lines: swapping it is
 * a change to ask() below and nothing else.
 */

import { json, TALLINN, nearTallinn, countriesAt, inCountries, together } from './_lib.js';

const ENDPOINT = 'https://photon.komoot.io/api';
const REVERSE = 'https://photon.komoot.io/reverse';

/* Sent so Komoot can see who is asking, the same courtesy Nominatim asks for
   in writing. Free public infrastructure is easier to keep free when the
   traffic on it has a name. */
const AGENT = 'TallinnTastebuds/1.0 (+https://tallinntastebuds.ee)';

const MIN_Q = 3;
const MAX_Q = 120;

/* Five is what fits under the field without covering the map underneath it,
   and more than five suggestions is a list somebody reads rather than picks
   from. */
const LIMIT = 5;

/* A day. Streets do not move, and the prefixes of a street name are typed by
   everybody who types that street. */
const CACHE_SECONDS = 86400;

/* What a search is biased towards and held inside. Tallinn's middle and
   Tallinn's box by default. With a `near` in one of the countries, that
   point and the country — the point rounded to a tenth of a degree, eleven
   kilometres north to south and six across, so everybody in one town sends
   Photon the same address and the day's cache in ask() is theirs together,
   where a rider's own five decimals would make every request the first.

   Photon takes one rectangle, so it is asked inside the one round all of
   the country's — both countries' where the point is in two, as Valga is —
   and holds() then drops what is in that rectangle and not in the
   country: St Petersburg, which is inside the one round Finland's five. */
const HERE = {
  lat: TALLINN.lat, lng: TALLINN.lng,
  south: TALLINN.lat - TALLINN.degLat, north: TALLINN.lat + TALLINN.degLat,
  west: TALLINN.lng - TALLINN.degLng, east: TALLINN.lng + TALLINN.degLng,
  holds: nearTallinn
};

function where(near) {
  const [lat, lng] = String(near || '').split(',').map(Number);
  const boxes = Number.isFinite(lat) && Number.isFinite(lng)
    ? countriesAt(lat, lng).flatMap((country) => country.boxes)
    : [];
  if (!boxes.length) return HERE;
  return {
    lat: Math.round(lat * 10) / 10, lng: Math.round(lng * 10) / 10,
    south: Math.min(...boxes.map((box) => box.south)), north: Math.max(...boxes.map((box) => box.north)),
    west: Math.min(...boxes.map((box) => box.west)), east: Math.max(...boxes.map((box) => box.east)),
    holds: (atLat, atLng) => together({ lat: lat, lng: lng }, { lat: atLat, lng: atLng })
  };
}

/* The upstream call and the shape it comes back in — the only part of this
   file that knows what Photon is. */
async function ask(q, around) {
  const url = new URL(ENDPOINT);
  url.searchParams.set('q', q);
  url.searchParams.set('limit', String(LIMIT * 2));
  url.searchParams.set('lang', 'en');
  /* Bias towards a point, then bound to a box. For Tallinn the bias is what
     puts a Tallinn Pärnu maantee above the one in Pärnu, and the box is
     what stops a query that matches nothing here from answering with
     somewhere it does match. For somebody who said where they are it is
     their own point, rounded by where() above, and the country. */
  url.searchParams.set('lat', String(around.lat));
  url.searchParams.set('lon', String(around.lng));
  url.searchParams.set('bbox', [around.west, around.south, around.east, around.north]
    .map((n) => n.toFixed(6)).join(','));

  const res = await fetch(url.toString(), {
    headers: { 'user-agent': AGENT, accept: 'application/json' },
    cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true }
  });
  if (res.status === 429) return { busy: true };
  if (!res.ok) return { failed: true };

  const body = await res.json();
  const features = body && Array.isArray(body.features) ? body.features : [];
  return { features: features };
}

/* Photon answers GeoJSON with an OSM tag soup attached. This is the whole of
   what the form needs out of it: a line to show, a line of context under it,
   and a point. */
function shape(feature, around) {
  const geo = feature && feature.geometry;
  const at = geo && Array.isArray(geo.coordinates) ? geo.coordinates : null;
  if (!at) return null;

  /* GeoJSON is [lon, lat] and every other line in this codebase is the other
     way round. This is the one place that flips it. */
  const lng = Number(at[0]);
  const lat = Number(at[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (!around.holds(lat, lng)) return null;

  const p = feature.properties || {};

  /* A street with a number is an address; a street without one is a street,
     which is still a useful thing to pick. */
  const street = [p.street, p.housenumber].filter(Boolean).join(' ').trim();

  /* A named building or café comes back with `name` set, and it leads —
     somebody adding a place has very often typed the name into this field
     rather than the street, and finding it anyway is better than telling them
     they were in the wrong box. */
  const label = p.name || street;
  if (!label) return null;

  /* What tells two identical names apart, and nothing more: the street under
     a named venue, then the district, which is more use than "Estonia" to
     somebody who lives here. */
  const where = [street === label ? '' : street, p.district, p.city || p.town || p.village]
    .filter(Boolean)
    .join(', ');

  return {
    lat: lat,
    lng: lng,
    label: String(label).slice(0, 120),
    where: String(where).slice(0, 120),
    /* What the field is filled with when this is picked, which is not always
       what the row says: the field asks for the street a place is on, so
       picking "Fotografiska" has to write "Telliskivi 60a/8" into it. */
    fill: String(street || label).slice(0, 120)
  };
}

/* The lookup, whole: the query tidied, Photon asked, the answer shaped and
   the doubles dropped. The route below and /api/v1/ask both call this, so what
   either sends upstream is the same string for the same words — which is
   also what makes the day-long cache in ask() land for both. Answers one of
   { short }, { busy }, { failed } or { results }, and throws only when the
   fetch itself does.

   `near` is "lat,lng", where whoever is typing is: the search is the
   country's, nearest that point first. Without one, or with one outside
   the four countries, it is Tallinn's — what every caller asked before 2026-11-20 and
   what the map, the chat and an installed app still ask. */
export async function suggest(raw, near) {
  const q = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, MAX_Q);
  if (q.length < MIN_Q) return { short: true };

  const around = where(near);

  const answer = await ask(q, around);
  if (answer.busy || answer.failed) return answer;

  /* Photon will happily return the same street four times over, once per
     building on it, when what was typed was the street. Two suggestions
     reading identically is a list that looks broken, so the first of each
     wins and the rest are dropped. */
  const seen = new Set();
  const results = [];
  for (const feature of answer.features) {
    const made = shape(feature, around);
    if (!made) continue;
    const key = made.label + '|' + made.where;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(made);
    if (results.length >= LIMIT) break;
  }
  return { results: results };
}

/* What is at a point: Photon's nearest feature, shaped as a suggestion is,
   or no row. Rounded first, so the day's cache below is shared by everybody
   who drops a pin on the same doorstep, and the rounded point is what is
   answered — the menu's address is a label for the pin, never a correction
   of where it is. */
export async function whatIsAt(at) {
  const [rawLat, rawLng] = String(at || '').split(',').map(Number);
  if (!Number.isFinite(rawLat) || !Number.isFinite(rawLng) || !inCountries(rawLat, rawLng)) return { far: true };
  const lat = Math.round(rawLat * 1e4) / 1e4;
  const lng = Math.round(rawLng * 1e4) / 1e4;

  const url = new URL(REVERSE);
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lng));
  url.searchParams.set('lang', 'en');
  url.searchParams.set('limit', '1');
  const res = await fetch(url.toString(), {
    headers: { 'user-agent': AGENT, accept: 'application/json' },
    cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true }
  });
  if (res.status === 429) return { busy: true };
  if (!res.ok) return { failed: true };

  const body = await res.json();
  const feature = body && Array.isArray(body.features) ? body.features[0] : null;
  const made = feature ? shape(feature, { holds: inCountries }) : null;
  /* A building's own name — "Solaris" — says less to somebody choosing where
     to set off from than the street it is on, so the street leads here and
     the name goes under it, where a search lets the name lead. */
  const p = (feature && feature.properties) || {};
  if (made && made.fill !== made.label) {
    made.where = [p.name, p.district, p.city || p.town || p.village].filter(Boolean).join(', ').slice(0, 120);
    made.label = made.fill;
  }
  return { results: made ? [Object.assign(made, { lat: lat, lng: lng })] : [] };
}

export async function onRequestGet(context) {
  const asked = new URL(context.request.url).searchParams;
  if (asked.has('at')) {
    let found;
    try {
      found = await whatIsAt(asked.get('at'));
    } catch (e) {
      return json({ error: 'upstream' }, 502);
    }
    if (found.far) return json({ error: 'far' }, 400);
    if (found.busy) return json({ error: 'busy' }, 429);
    if (found.failed) return json({ error: 'upstream' }, 502);
    return json({ results: found.results }, 200, CACHE_SECONDS);
  }
  const q = asked.get('q');

  let answer;
  try {
    answer = await suggest(q, asked.get('near'));
  } catch (e) {
    return json({ error: 'upstream' }, 502);
  }
  /* Being told to slow down is not the same as a street that does not exist,
     and the form says something different for each. */
  if (answer.short) return json({ error: 'short' }, 400);
  if (answer.busy) return json({ error: 'busy' }, 429);
  if (answer.failed) return json({ error: 'upstream' }, 502);

  /* Cached on the way out for as long as the upstream call is, now that
     nothing about the answer depends on who asked: the same five rows for
     the same words, from the edge, without waking the Worker. While the
     route was behind a session this header would have handed a signed-in
     answer to somebody who was not, and the only cache was ask()'s. */
  return json({ results: answer.results }, 200, CACHE_SECONDS);
}
