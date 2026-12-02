/**
 * Tallinn Tastebuds — /, the map, in the language its address names; every
 * place on it at an address of its own; and what one place's link looks like
 * in a message.
 *
 * The map is one static file with an English head: an English title, an
 * English description, `<html lang="en">`, and a canonical tag pointing every
 * address at the bare one. The other nine languages exist only once
 * assets/app.js has run and rewritten the page in place. That is fine for a
 * person and wrong for a search engine, in two different ways:
 *
 *   A crawler that does not run the script — Bing on many of its visits,
 *   Yandex on most — reads the file as served: English, with no places in it
 *   at all, since the rows are drawn from data/restaurants.json after the
 *   fact.
 *
 *   A crawler that does — Google — sees the page in whatever language the
 *   script picks for a visitor with no history, which is English again, and
 *   is then told by the canonical tag that /?lang=ru is the same document as
 *   /. So it indexes one page, once, in English.
 *
 * Either way, somebody searching in Russian, Estonian or Finnish for where to
 * eat in this city was never going to find a map that has been written in all
 * three since the day it went up.
 *
 * So this route serves the same file with the head written for the language
 * the address names. ?lang=ru is a page — the map, in Russian — with
 *
 *   <html lang="ru">, the Russian title, the Russian description, a
 *   canonical tag naming /?lang=ru itself, an hreflang link to every one of
 *   the ten addresses so a search engine knows they are one page in ten
 *   languages rather than ten copies of one, the card tags in Russian, and
 *   the JSON-LD block — the site and every open place on it, with each
 *   write-up in Russian — that assets/app.js used to build after the map had
 *   drawn, where only a crawler that runs scripts could ever read it.
 *
 * / is English and is also the x-default. The page underneath still follows
 * the visitor: assets/app.js reads ?lang= first, a stored choice second, the
 * browser third, so a person and a crawler arriving at the same address see
 * the same language.
 *
 * A PLACE IS AN ADDRESS, AND A CARD
 *
 * ?spot=badam has always opened the map standing on Badam, and it was a deep
 * link: the canonical tag folded it back into the bare page, so a search for
 * the place by name found the whole map or nothing, and a link to it pasted
 * into WhatsApp, Telegram or Slack unfurled as the site — one card for all
 * seventy-odd places, with the one thing the message was about in the part
 * of the link nobody reads. Now it is a page and a card: the same file, the
 * same map, the same panel opening on the same place, with a head of its
 * own. The place's name for a title, its write-up for a description, a
 * canonical naming /?spot=badam itself, the same hreflang set for the same
 * place in the other nine languages, a JSON-LD block describing that one
 * place rather than seventy, and the page's text led by the place with the
 * other sixty-nine by name, each linked to its own address — which is what
 * makes seventy addresses seventy pages rather than one page under seventy
 * names, and what lets a crawler walk from any of them to all of them.
 *
 * The card is the same head read by an unfurler, and four things about it
 * are decisions. It speaks the language the link carries: somebody who
 * shares ?lang=et has chosen Estonian for the person they are sending it to,
 * which is the opposite of what a shared list does and right for the
 * opposite reason — a list's card has no reader to ask, and this link says.
 * The picture is the place's first photograph where it has one, with no
 * width or height claimed for it, because nothing here knows a photo's
 * dimensions without opening the file and a size claimed wrongly is worse
 * than one an unfurler measures for itself; a place with no photographs gets
 * the mark, whose size is known. The type is `place`, with the coordinates
 * under it, because that is the true one and a true type costs no more than
 * a vague one. And the description for the card is cut at a space before
 * two hundred characters, since an unfurler cuts its own somewhere between
 * two and three hundred without asking where the words are; the description
 * for a search engine is the whole write-up.
 *
 * A GOOGLE PLACE IS A CARD, AND NOT A PAGE
 *
 * ?spot= with a Google key opens that venue out of the find bar's roll —
 * any of the export's eleven hundred, and anything somebody has since found
 * with Look for it on Google Maps, which is kept there. The card's Share
 * button hands that link out, so the link gets a card of its own too: the
 * name for a title, the street and foundCard's line saying it is not one of
 * this site's own places, and the mark for a picture, because nothing here
 * holds a photograph of it. Read out of google_venues by its key, once per
 * colo per place like every other card here, and only while the row is one
 * the roll would offer. It is not a page: the canonical, the JSON-LD and the
 * text are the map's, the way a closed place's are, because a thousand
 * addresses whose every word is Google's description would be a thousand
 * thin pages under this site's name, and none of them is somewhere it vouches
 * for. **A Google place has a link too** under **Sharing a place**.
 *
 * A closed place keeps its card and is not a page. Its ?spot= link still
 * opens, because links that were shared still work, and the card says so
 * first — closedFlag, in the card's language, before the write-up, so a card
 * cannot sell a kitchen that is not cooking. But marking up a business that
 * no longer serves anyone would be a false statement about the world, so the
 * canonical goes back to the map's own address, the JSON-LD and the text are
 * the map's, and tools/sitemap.mjs leaves it out. ?type=, ?style= and ?list=
 * stay deep links, left off every canonical and given the map's own card: a
 * filter has no name and no photograph.
 *
 * THE PLACES, AS TEXT
 *
 * The head is not the whole of it. A reader that runs no script — Bing on
 * a bad day, and every AI assistant's fetcher on every day: ChatGPT-User,
 * Claude-User, PerplexityBot read a page as text and throw the scripts away,
 * JSON-LD included — got four hundred characters out of this page and not
 * one place name, because the rows are drawn by assets/app.js into an empty
 * #list-body. So this route fills that element too: every open place, in
 * the alphabet, as an ordinary list — the name linked to its own address,
 * its kinds in the page's language, its address, its write-up in the page's
 * language, and the dishes to order, which are the words somebody types
 * when they want khachapuri or a hazy IPA rather than a restaurant. Some
 * forty kilobytes of markup around eleven of prose, and the words that were
 * always the point of the site are finally in the page as served.
 *
 * Nobody sees it. renderList() in assets/app.js empties #list-body before
 * it draws the first row, and the panel it sits in is closed until the
 * script opens it, so a visitor's browser never paints these. They are for
 * the reader that never runs the script — and for the one that does, since
 * a crawler that renders the page finds the same seventy places drawn by the
 * script a moment later, under the same title: renderPanel() writes a
 * place's name into the tab while it is open and the site's own otherwise,
 * which is what this route wrote into the head.
 *
 * THE PAGE COMES FROM context.next(), NOT FROM A FILENAME
 *
 * The other routes name the file they serve — '/lists.html' through
 * shell(), say — because the address each answers at is not
 * its file's. This one's is: "/" *is* index.html, and asking Pages for
 * "/index.html" by name is asking for a path it answers with a 308 back to
 * "/". context.next() has no such question in it: it is, by definition, what
 * this request would have been answered with had this route not existed, so
 * the bytes are right whatever Pages decides to do with a filename, and the
 * headers arrive with them — the Cache-Control that revalidates for the
 * sake of the ?v= stamps, the nosniff, the referrer policy, all written once
 * in _headers and copied off that answer rather than restated here. The ETag
 * is the one thing dropped: it is a hash of a document with a different head
 * and different text on it. What a browser loses is the 304; hashing the
 * whole answer per request to give one back would save it a few kilobytes it
 * is about to spend on the tiles.
 *
 * THE PAGE IS KEPT IN THE COLO, AND THE BROWSER GETS ITS 304 BACK
 *
 * Everything above is built from three files that change only when a deploy
 * changes them, and for a year it was built again on every visit: the page
 * fetched out of the deployment, the head swapped, the JSON-LD serialised,
 * seventy places written out as text, and all of it sent, because without an
 * ETag the browser's revalidation could never be answered with a 304. The
 * map is the page every visit to this site begins on, so that was the whole
 * site paying for its front door on each opening.
 *
 * Now the rendered page is put in the Cache API — caches.default, the same
 * per-colo cache /api/v1/saves keeps its counts in — under the page's own
 * address with nothing else on it: the language and the place, which are
 * the two things the page is rendered from, and the deployment, which is
 * the third. ?type=, ?style=, ?list= and the ?from= a shared link carries
 * are not in the key, because they are not in the render, so one copy of
 * the map answers every tracked link to it. A visit that finds the copy
 * skips the fetch and the render both and costs a cache read.
 *
 * THE DEPLOYMENT IS IN THE KEY
 *
 * The page changes when a deploy changes it and not otherwise, so the right
 * life for a copy is the life of the deployment that rendered it, and the
 * wrong one is a clock: a clock either serves yesterday's map for a while
 * after a deploy or throws away a good copy every few minutes for nothing.
 * Pages hands a Function no deployment id at runtime — the CF_PAGES_*
 * variables are the build's — but it does hand one in effect: the asset
 * server puts an ETag on every static file, a hash of its bytes, and a
 * deployment that changed the page or the data it is rendered from changed
 * one of those four. deployStamp() in functions/_shell.js reads the four
 * ETags once per isolate — an isolate belongs to one deployment and the
 * files cannot change under it — and folds them into one short stamp, with
 * the commit beside them where Pages hands one over, which coloKey() writes
 * into the address the copy is kept under. A new deployment is new isolates
 * with a new stamp, so its first visit in each colo misses, renders and
 * keeps, and the copies the old deployment left are never asked for again;
 * they fall out on their own when MAP_TTL runs out, a day, which is long
 * enough that a map nobody has redeployed is a map nobody is rendering. The
 * browser is not told any of this: it revalidates on every visit, as it
 * always did, and the ETag answers it.
 *
 * What the stamp depends on is the four files being readable, and when they
 * are not the answer is the static page, the same as when the data cannot
 * be read. KEPT IN THE COLO in functions/_shell.js is the mechanism, which
 * the lists pages and the blog share; what is the map's own is which files,
 * how long, and that the copy is everybody's — nothing on this page is
 * anybody's in particular, so a signed-in visit is served from it too.
 *
 * And the copy carries an ETag again. The static file's was dropped because
 * it described a document with a different head and different text on it,
 * and hashing the whole answer per request to replace it was not worth the
 * kilobytes it saved; hashed once per cache fill it is. A browser that holds
 * the map sends If-None-Match and gets a 304 and nothing else back, which is
 * what the revalidating rule in _headers was always meant to end in.
 *
 * The Cache API stores nothing told max-age=0, which is what _headers tells
 * the browser, so the copy in the colo is written `public, max-age=MAP_TTL`
 * and the browser is told REVALIDATE on the way out — the same move
 * privately() in functions/api/_lib.js makes for the owner's routes. That
 * puts the map's cache rule in functions/_shell.js as well as in _headers,
 * and tools/validate.mjs holds the two to each other.
 *
 * WHAT IT COSTS
 *
 * Nothing new per invocation. _routes.json already sends every request for a
 * page through functions/_middleware.js, so a Functions invocation was being
 * spent on / before this file existed; this is the same invocation doing
 * less. The data files come out of the deployment through the ASSETS
 * binding, a subrequest rather than a fetch across the internet, and are
 * kept for five minutes per isolate by dataFile() in functions/api/_lib.js,
 * the way the places are; the stamp reads data/ui.json's ETag, the other
 * files' and the page's once per isolate and keeps the answer for good.
 * What a visitor pays is the JSON-LD and the list on the wire — some
 * eighty-five kilobytes before compression, twenty or so after, on a page
 * that was ten compressed — once, and the 304 after that.
 *
 * The CPU is the other cost, and the one the Free plan's ten milliseconds a
 * request is drawn on. Until 2026-12-02 the route parsed data/ui.json whole —
 * every string in eleven languages, 960 KB — on every fresh isolate before it
 * asked the colo for its copy, so a hit paid for the render's ingredients
 * and threw them away: 15 ms on the colo's copy and 20 cold, in
 * `node tools/cpuperf.mjs`, the most of any route and the commonest request.
 * Now the colo is asked with what the key needs and no more — the language
 * index, the places without their write-ups, the stamp — and on a miss the
 * page reads the one language it is rendered in, data/lang/<code>.json, its
 * words and its write-ups, which tools/languages.mjs writes out of
 * data/ui.json and data/restaurants.json. Those two stay in RENDERED_FROM,
 * read for their ETags alone, because every file the page is made from is
 * written out of them and so they move whenever any of those does. A colo
 * hit went from 15 ms to 6, and a miss parses two languages' write-ups
 * rather than eleven.
 *
 * WHEN IT CANNOT
 *
 * The page or a data file missing from the deployment is a broken build, and
 * the answer is the static file, English head, no JSON-LD — the map exactly
 * as it was served before this route existed. This is an improvement on the
 * load, never a requirement for it. Nothing but a 200 is put in the colo: a
 * page the asset server could not give is not a page to keep.
 */

import { mapPlaces, placesIn, dataFile, languageIndex, wordsIn, venueEntry, wrongDatabase } from './api/_lib.js';
import {
  SITE, esc, seed, rehead, canonical, fill, EMPTY,
  REVALIDATE, deployStamp, coloKey, fromColo, keepInColo
} from './_shell.js';

/* The language the static file is written in, which is also what an address
   with no ?lang= means, and what a ?lang= nobody speaks falls back to. The
   same constant is DEFAULT_LANG in assets/app.js. */
const DEFAULT_LANG = 'en';

/* What follows a place's name in its title: the same suffix head() in
   _shell.js puts after a list's name and assets/lists.js after a profile's,
   and the one renderPanel() in assets/app.js writes while a place is open. */
const SUFFIX = ' | Tallinn Tastebuds';

/* How long a colo keeps a rendered page, in seconds — a day. Not what
   decides when a deploy shows: the deployment is in the key, THE DEPLOYMENT
   IS IN THE KEY in the header, so this only says when the copies a
   deployment left behind are let go of. */
const MAP_TTL = 86400;

/* The four files a rendered page is made of, by the addresses the asset
   server knows them at — what deployStamp() reads. The page itself is asked
   for as "/" and not as "/index.html", for the reason the header gives under
   THE PAGE COMES FROM context.next(). The two sources stand for what
   tools/languages.mjs writes out of them and onRequest() reads — data/ui.json
   for the words of every language file, data/restaurants.json for their
   write-ups and for data/map.json — read here for their ETags alone, WHAT IT
   COSTS in the header; data/taxonomy.json is read as it is. A file joining
   the render joins this list. */
const RENDERED_FROM = ['/', '/data/ui.json', '/data/taxonomy.json', '/data/restaurants.json'];

/* How much of a write-up goes under the name on a card. The blurbs run to 370
   characters and an unfurler cuts its own at somewhere between 200 and 300
   without asking where the words are, so this cuts first, and at a space. */
const MAX_CARD = 200;

function clip(text) {
  if (text.length <= MAX_CARD) return text;
  const cut = text.slice(0, MAX_CARD);
  const space = cut.lastIndexOf(' ');
  /* Half the budget, so a language that does not put spaces between its words
     gets a hard cut at the limit rather than a two-word card. */
  const kept = space > MAX_CARD / 2 ? cut.slice(0, space) : cut;
  return kept.replace(/[\s.,;:!?—–-]+$/, '') + '…';
}

/* An address on the map: the bare page; ?spot= for a place; &lang= for any
   language but English, which is what the file says without help. In that
   order, which is the order assets/app.js writes them into the address bar,
   so the address a crawler is given and the one a visitor copies are the
   same string. Nothing here invents an address the site did not have. */
function addressOf(request, lang, spot) {
  const url = new URL(canonical(request, '/'));
  if (spot) url.searchParams.set('spot', spot);
  if (lang !== DEFAULT_LANG) url.searchParams.set('lang', lang);
  return url.toString();
}

/* Where a rendered page is kept in the colo: its own address, with only the
   three things it was rendered from on it — the language, the place and the
   deployment. A closed place is on the key too — it is not a page, but its
   card is its own — which is why this takes the place asked for rather than
   the page it makes. */
function mapKey(request, lang, spot, stamp) {
  return coloKey(addressOf(request, lang, spot && spot.id), stamp);
}

/* The write-up in this language, or the English one while the translation is
   still owed — tools/validate.mjs warns on a missing one rather than failing. */
function blurbOf(place, lang) {
  return place.blurb && (place.blurb[lang] || place.blurb[DEFAULT_LANG]) || '';
}

/* What the chips a place carries are called in this language. */
function kindsOf(place, types, lang) {
  return (place.types || []).map((id) => {
    const type = types.find((t) => t.id === id);
    return type ? (type[lang] || type[DEFAULT_LANG] || id) : id;
  });
}

/* A place's first photograph, on the live host even from a preview: an unfurler is not a
   browser and does not resolve a relative URL, and a preview's address
   outlives nothing. Empty for a place that has none. */
function photoOf(place) {
  const photo = place.photos && place.photos[0];
  return photo
    ? SITE + '/photos/' + encodeURIComponent(place.id) + '/' + encodeURIComponent(photo)
    : '';
}

/* Every open place, in the alphabet — the one order that does not depend on
   where anybody is standing. assets/app.js draws its own order over this a
   moment later. */
function openPlaces(places) {
  const collator = new Intl.Collator('en', { sensitivity: 'base' });
  return places
    .filter((place) => !place.closed)
    .sort((a, b) => collator.compare(a.name, b.name));
}

/* ---------------------------------------------------------- the places
 * One place as text, for the reader that never runs the script — see the
 * header. The name links to the place's own address; then its kinds, its
 * street, its write-up and the dishes to order, all in the page's language.
 * `heading` is h3 in the list of seventy and h2 when the page is the place.
 * No classes: nothing styles it, because nothing ever shows it.
 */
function placeText(request, place, types, ui, lang, heading) {
  const blurb = blurbOf(place, lang);
  return '<' + heading + '><a href="' + esc(addressOf(request, lang, place.id)) + '">' +
      esc(place.name) + '</a></' + heading + '>' +
    '<p>' + esc(kindsOf(place, types, lang).join(' · ')) + '</p>' +
    '<address>' + esc(place.address) + '</address>' +
    (blurb ? '<p>' + esc(blurb) + '</p>' : '') +
    (place.mustOrder && place.mustOrder.length
      ? '<p>' + esc(ui.mustOrder) + ': ' + esc(place.mustOrder.join(', ')) + '</p>'
      : '');
}

/* The map's text: all seventy, each whole. */
function listOfPlaces(request, places, types, ui, lang) {
  return '<ol>' + openPlaces(places)
    .map((place) => '<li>' + placeText(request, place, types, ui, lang, 'h3') + '</li>')
    .join('') + '</ol>';
}

/* A place's text: that one whole, then the other sixty-nine by name, each
   linked to its own address. */
function onePlace(request, spot, places, types, ui, lang) {
  const others = openPlaces(places)
    .filter((place) => place.id !== spot.id)
    .map((place) => '<li><a href="' + esc(addressOf(request, lang, place.id)) + '">' + esc(place.name) + '</a></li>');
  return placeText(request, spot, types, ui, lang, 'h2') + '<ol>' + others.join('') + '</ol>';
}

/* ------------------------------------------------------ structured data
 * JSON-LD describing the page and what is on it, built from the same
 * restaurants.json the map draws from, so it can never drift out of sync
 * the way a hand-written block would. Closed places are left out: marking up
 * a business that no longer serves anyone is a false statement about the
 * world, not an SEO trick worth playing.
 */
function schemaType(place) {
  const types = place.types || [];
  if (types.indexOf('bakery') !== -1) return 'Bakery';
  if (types.indexOf('pub') !== -1) return 'BarOrPub';
  if (types.indexOf('coffee') !== -1 || types.indexOf('tea') !== -1) return 'CafeOrCoffeeShop';
  return 'Restaurant';
}

/* The three kinds of place in data/taxonomy.json that name a kitchen rather
   than a room or an occasion, as schema.org's servesCuisine reads them: in
   English whatever the page's language, since it is a vocabulary and not a
   sentence. A place tagged none of them serves no cuisine this file can name,
   and says nothing rather than guess. */
const CUISINES = { asian: 'Asian', caucasian: 'Caucasian', vegan: 'Vegan' };

/* "Ankru 8, 11713 Tallinn" -> street, postcode and town as separate fields.
   Anything that does not match that shape is passed through whole. */
function postalAddress(address) {
  const out = { '@type': 'PostalAddress', addressCountry: 'EE' };
  const parts = String(address || '').split(',');
  const tail = (parts.length > 1 ? parts.pop() : '').trim();
  const code = tail.match(/^(\d{5})\s+(.+)$/);

  if (code) { out.postalCode = code[1]; out.addressLocality = code[2]; }
  else if (tail) { out.addressLocality = tail; }
  else { out.addressLocality = 'Tallinn'; }

  const street = parts.join(',').trim();
  if (street) out.streetAddress = street;
  return out;
}

/* One place, as schema.org sees it. */
function placeNode(request, place, lang) {
  const node = {
    '@type': schemaType(place),
    name: place.name,
    address: postalAddress(place.address),
    geo: { '@type': 'GeoCoordinates', latitude: place.lat, longitude: place.lng },
    url: addressOf(request, lang, place.id)
  };
  const blurb = blurbOf(place, lang);
  if (blurb) node.description = blurb;
  if (place.phone) node.telephone = place.phone;
  const photo = photoOf(place);
  if (photo) node.image = photo;
  const cuisines = (place.types || []).filter((type) => CUISINES[type]).map((type) => CUISINES[type]);
  if (cuisines.length) node.servesCuisine = cuisines;
  /* priceRange takes a run of euro signs, and half a sign is not something
     it can express, so a half step rounds up to the nearer whole band. */
  if (place.price) node.priceRange = '\u20ac'.repeat(Math.round(place.price));
  return node;
}

/* The site, and then either the one place this page is or the list of all
   of them. */
function structuredData(request, places, ui, lang, spot) {
  const site = addressOf(request, lang);
  const graph = [{
    '@type': 'WebSite',
    '@id': site + '#website',
    url: site,
    name: 'Tallinn Tastebuds',
    inLanguage: lang,
    description: ui.tagline,
    sameAs: ['https://www.instagram.com/tallinntastebuds/']
  }];

  if (spot) {
    graph.push(placeNode(request, spot, lang));
  } else {
    const items = openPlaces(places).map((place, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: placeNode(request, place, lang)
    }));
    graph.push({
      '@type': 'ItemList',
      name: ui.documentTitle,
      inLanguage: lang,
      numberOfItems: items.length,
      itemListOrder: 'https://schema.org/ItemListUnordered',
      itemListElement: items
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

/* A Google venue for a ?spot= that names one, in the shape card() reads:
   the name, the street and the point, and `google` to say whose. Only a row
   the find bar's roll would offer — not hidden, not missing, not tied to a
   place of mine, which has its own card — and null for anything else, a
   database that cannot answer included, so the link falls back to the
   map's own card rather than failing. */
async function googleSpot(context, id) {
  const { env } = context;
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(id) || !/[A-Z]/.test(id)) return null;
  if (!env.DB || (await wrongDatabase(env))) return null;
  try {
    const row = await env.DB
      .prepare(
        'SELECT place_id, name, address, postal_code, city, latitude, longitude FROM google_venues ' +
        'WHERE place_id = ? AND hidden = 0 AND missing_since IS NULL AND map_id IS NULL'
      )
      .bind(id)
      .first();
    if (!row || !row.name) return null;
    const entry = venueEntry(row);
    return { id: entry.id, name: entry.name, address: entry.address, lat: entry.lat, lng: entry.lng, google: true };
  } catch (e) {
    return null;
  }
}

/* ------------------------------------------------------------- the card
 * What an unfurler reads: the site's own for the map, and the place's for a
 * place — see the header for the four decisions. The map's title and
 * description double as its card, since the site is the thing being shared.
 */
function card(request, spot, ui, lang, self) {
  if (!spot) {
    return [
      '<meta property="og:type" content="website">',
      '<meta property="og:url" content="' + esc(self) + '">',
      '<meta property="og:site_name" content="Tallinn Tastebuds">',
      '<meta property="og:title" content="' + esc(ui.documentTitle) + '">',
      '<meta property="og:description" content="' + esc(ui.tagline) + '">',
      '<meta property="og:image" content="' + SITE + '/assets/logo/og.jpg">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta name="twitter:card" content="summary_large_image">'
    ];
  }

  /* A place that has shut keeps its pin and its link — closedNote in
     data/ui.json promises exactly that — so the card says so before the
     write-up sells a kitchen that is not cooking. For good or for the
     moment: the two are different words on the card and the same rule. */
  const said = spot.google
    ? String(ui.foundCard || '').replace('{address}', spot.address || 'Tallinn')
    : blurbOf(spot, lang) || spot.address || '';
  const flag = spot.closed === 'temporary' ? ui.venuesShutFor : ui.closedFlag;
  const description = clip(spot.closed && flag ? flag + '. ' + said : said);
  const photo = spot.google ? '' : photoOf(spot);

  return [
    /* A restaurant at a coordinate is a place, which is a type Open Graph
       already has and the two properties under it are what it is for. */
    '<meta property="og:type" content="place">',
    '<meta property="place:location:latitude" content="' + esc(spot.lat) + '">',
    '<meta property="place:location:longitude" content="' + esc(spot.lng) + '">',
    '<meta property="og:url" content="' + esc(self) + '">',
    '<meta property="og:site_name" content="Tallinn Tastebuds">',
    /* The name on its own. og:site_name beside it already says where the link
       leads, so the suffix the <title> carries would spend the front of the
       card saying it a second time, and a restaurant's name is the point of
       the card. */
    '<meta property="og:title" content="' + esc(spot.name) + '">',
    '<meta property="og:description" content="' + esc(description) + '">',
    ...(photo ? [
      '<meta property="og:image" content="' + esc(photo) + '">',
      /* The name and nothing more. It is the one description of the picture
         that is true of all of them — a photograph of this place — without
         claiming which of the room, the plate or the sign it is, and being a
         proper noun it needs no translating into the card's language. */
      '<meta property="og:image:alt" content="' + esc(spot.name) + '">'
    ] : [
      '<meta property="og:image" content="' + SITE + '/assets/logo/og.jpg">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">'
    ]),
    '<meta name="twitter:card" content="summary_large_image">'
  ];
}

export async function onRequest(context) {
  const { request } = context;

  /* What the key is read out of, first — the language has to be one the
     site speaks and the place one the map knows before either is an
     address, and the deployment is the third thing on it — and nothing
     more, because a colo that holds the page needs nothing else: the words
     and the kinds are read below, on a miss alone. WHAT IT COSTS in the
     header. Without these there is nothing to render and nothing to look up,
     and the answer is the page as the asset server gives it — WHEN IT
     CANNOT. */
  let languages;
  let listed;
  let stamp;
  try {
    [languages, listed, stamp] = await Promise.all([
      languageIndex(context),
      mapPlaces(context),
      deployStamp(context, RENDERED_FROM)
    ]);
  } catch (e) {
    return context.next();
  }

  const params = new URL(request.url).searchParams;
  const asked = params.get('lang');
  const lang = asked && Object.prototype.hasOwnProperty.call(languages, asked) ? asked : DEFAULT_LANG;
  /* The place this address stands on, if it is one the map knows. */
  const wanted = params.get('spot');
  const known = wanted ? listed.find((place) => place.id === wanted) || null : null;
  /* A Google venue's card is read out of the database, so it is asked for
     only once the colo has no copy of this address — see googleSpot(). */
  const google = !known && wanted && /[A-Z]/.test(wanted) ? wanted : null;

  /* The copy this colo already holds, if it does — see the header. */
  const key = mapKey(request, lang, known || (google && { id: google }), stamp);
  const hit = await fromColo(request, key, REVALIDATE);
  if (hit) return hit;

  /* A miss: the words in this one language, the names of the kinds, and the
     places with their write-ups in it — placesIn() in ./api/_lib.js. A
     language file that cannot be read is wordsIn()'s empty block, and that
     is WHEN IT CANNOT too, the same as a taxonomy that will not parse. */
  let ui;
  let taxonomy;
  let places;
  try {
    [ui, taxonomy, places] = await Promise.all([
      wordsIn(context, lang),
      dataFile(context, '/data/taxonomy.json'),
      placesIn(context, lang)
    ]);
  } catch (e) {
    return context.next();
  }
  if (!ui.documentTitle) return context.next();
  /* The same place, with its write-up — and whether it is a page, which a
     closed place is not. */
  const spot = known && places.find((place) => place.id === known.id);
  const page = spot && !spot.closed ? spot : null;
  const venue = google ? await googleSpot(context, google) : null;
  const shown = spot || venue;

  /* The page, and the headers _headers gives it — see the header. */
  const res = await context.next();

  const self = addressOf(request, lang, page && page.id);
  const title = shown ? shown.name + SUFFIX : ui.documentTitle;
  const description = page ? blurbOf(page, lang) || ui.metaDescription : ui.metaDescription;

  let html = rehead(await res.text(), [
    '<title>' + esc(title) + '</title>',
    '<meta name="description" content="' + esc(description) + '">',
    '<link rel="canonical" href="' + esc(self) + '">',
    /* Every language's address for this same page, on every language's
       page — a search engine only trusts the set when each page returns it
       whole, itself included. x-default is where somebody whose language is
       none of the ten lands, which is the English page, the same as it
       always was. Sorted by code, the way the switcher lists them. */
    '<link rel="alternate" hreflang="x-default" href="' + esc(addressOf(request, DEFAULT_LANG, page && page.id)) + '">',
    ...Object.keys(languages).sort().map((code) =>
      '<link rel="alternate" hreflang="' + esc(code) + '" href="' + esc(addressOf(request, code, page && page.id)) + '">'),
    ...card(request, shown, ui, lang, shown ? addressOf(request, lang, shown.id) : self),
    '<script type="application/ld+json">' + seed(structuredData(request, places, ui, lang, page)) + '</script>'
  ].join('\n'));

  /* The two things outside the head block, both for the reader that never
     runs the script: the language on the root element, which assets/app.js
     sets too once it runs, and the places as text, which it empties before
     drawing its own rows. Both are exact matches on the static markup, and
     tools/validate.mjs holds index.html to the second so that a page edit
     cannot quietly leave a crawler with an empty list again. */
  if (lang !== DEFAULT_LANG) {
    html = html.replace('<html lang="' + DEFAULT_LANG + '">', '<html lang="' + esc(lang) + '">');
  }
  html = fill(html, EMPTY['index.html'], page
    ? onePlace(request, page, places, taxonomy.types, ui, lang)
    : listOfPlaces(request, places, taxonomy.types, ui, lang));

  /* The response this page would have had, with its head and its text
     swapped, kept in the colo for a day under the key and handed to the
     browser told to revalidate — keepInColo() replaces the ETag, which
     described the static file, and drops its Last-Modified and the
     Content-Length measured before the swap. */
  return keepInColo(context, key, new Response(html, { status: res.status, headers: res.headers }), MAP_TTL, REVALIDATE);
}
