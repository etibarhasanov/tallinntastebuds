#!/usr/bin/env node
/**
 * Tallinn Tastebuds — the sitemap.
 *
 * Reads the languages out of data/ui.json, the places out of
 * data/restaurants.json, the decks out of data/decks.json, the posts out of
 * data/blog.json, Google's six lists out of tools/googlelists.mjs and the
 * faces out of assets/faces/, and writes sitemap.xml: the map at each of its
 * eleven addresses, every open place at its own in the four languages people
 * search this city in, the directory, the blog and every post on it in each
 * language it is written in, the privacy policy, Rattatee's page in each of
 * the eleven languages, the Azerbaijani corner in its four, the flashcards
 * and every deck of them, the six lists in those same four languages, and a
 * profile for every face.
 *
 *   node tools/sitemap.mjs           rewrite sitemap.xml
 *   node tools/sitemap.mjs --check   report that it is out of date, exit 1
 *
 * tools/validate.mjs runs the check, so a language added to ui.json, a place
 * added to the map or a chip added to it cannot ship without its address
 * here.
 *
 * WHY IT IS GENERATED
 *
 * It was three addresses written by hand, and that was the right size for a
 * hand. What made it a file to generate is the map: functions/index.js
 * serves it in whichever of the eleven languages the address names, and a
 * search engine only treats eleven addresses as one page in eleven languages when
 * each of them links to all ten — so the map is ten entries of eleven lines
 * each, adding a language would mean touching every one of them, and every
 * place is another entry of the same shape that moves when the map does.
 *
 * WHAT IS IN IT, AND WHAT IS NOT
 *
 * The map, ten times, is the point of the file. The bare address is English
 * and is also the x-default — where somebody whose language is none of the
 * ten lands — and every other language is ?lang= on the same page, which is
 * the address assets/app.js writes into the address bar when somebody picks
 * that language, so nothing here is invented.
 *
 * Every open place, four times: ?spot= on the bare page and at ?lang=et,
 * fi and ru, each carrying the alternates for all eleven. functions/index.js
 * serves each address with the place's own head and the page's text led by
 * the place — see A PLACE IS AN ADDRESS TOO in its header — which is what
 * makes it a page rather than a deep link. It was listed in English only
 * for a year, on the reasoning that a crawler which reads the English entry
 * is told where the Russian page is. That holds for a crawler that follows
 * alternates, and for nothing else that reads this file: tools/indexnow.mjs
 * submits the addresses in a <loc> and no other, so Bing and Yandex — the
 * one a search in Russian is likeliest to be typed into — were being told
 * about every place in English and left to find the rest on their own time.
 * So the four languages people search this city in are listed outright,
 * SEARCHED below: English, and the three the handbook's **The words** names
 * queries for — Estonian, Finnish and Russian. The other seven are still
 * alternates on every entry and still not entries of their own, since eleven
 * of every place would be a file three times this size for readers nobody
 * has counted. A closed place is not a page and is not here. ?type=, ?style=
 * and ?list= are deep links into the page rather than pages of their own,
 * and the canonical tag on every one of them says so.
 *
 * /lists is here because it is the only page that links the lists together.
 * Every public list is indexable, but each was an island a crawler could
 * reach only if somebody had posted the link somewhere; this page is the way
 * in to all of them. People's own lists are still not listed one by one —
 * there are as many as people have made, they change as people write, and
 * the directory is where a crawler finds them. It was /lists/public until it
 * was not, and /lists/kept before that; both still answer, as 301s, and
 * neither is here, since a sitemap is for the address a page is at.
 *
 * The decks under /flashcard are here for the reason /blog is: the map's rail
 * links to /flashcard itself, but nothing on this site names a particular
 * deck, so this file is very nearly the only way a crawler arrives at one. What
 * is at those addresses is Estonian — functions/flashcard.js writes each
 * deck's words into the page as text — and somebody searching for what one of
 * them means should find it. The decks people write for themselves are not
 * here and could not be: they need their owner's session to read at all.
 *
 * The six lists the site itself wrote are the exception to that, and
 * are listed by name: Google's five top tens and a top twenty, generated on
 * ids that never move, and pages that answer the questions people actually
 * type — the top ten restaurants by Google's own rating. They are as fixed as the map itself, and there is no
 * reason for a crawler to wait to meet them through the directory. They are
 * also the only lists with words in every language, so functions/list/[id].js
 * serves each of the six at ?lang= with a head and a text of that language's
 * own, and each is here in the same four languages a place is, naming all
 * eleven as alternates.
 *
 * The Azerbaijani corner, /azeri, is here four times, because nothing on the
 * map links to it and it was for members until 2026-11-21: its home in
 * each of the four languages it is written in — Azerbaijani at the bare
 * address, the language it opens in, and the others at ?lang= — each naming
 * all four, the way the map's addresses do. functions/azeri.js writes the home into the page as text at
 * each of them. Its other tabs are not listed: the home links each of them,
 * in the text a crawler reads, and the guide's topics hang off those.
 *
 * A profile is in the database and this file cannot list what it does not
 * know, so the profiles here are the ones the repository knows exist: one
 * /u/<name> per assets/faces/<name>.jpg. A profile is otherwise found through
 * the bylines on its lists, and a profile that is a page of links and no
 * lists — see **Your page** under **Profiles** in docs/handbook.md — has no byline
 * anywhere, so without this a search could not reach it. A face in the
 * repository is the one signal that a profile is meant to be found by name.
 *
 * /blog is the one entry doing the whole job on its own: nothing on this
 * site links to the blog, on purpose, so this file is how a crawler learns the
 * address exists at all. It is still a page written to be found — a post per
 * thing this site does, in prose — which is why it is indexed at all, and
 * robots.txt says so where the Disallow lines are.
 *
 * And every post is listed too, one /blog?post=<id> each, in the order of
 * data/blog.json — and one more for every other language a post is written
 * in, /blog?post=<id>&lang=<code>, each naming the post's languages as
 * alternates, since functions/blog.js serves a post in the language its
 * address names where it has been written in it. Every one of them and not
 * SEARCHED's four: a post is in a language because somebody wrote it in it,
 * which is the whole case for its being found there. For a while only the
 * index was, on the reasoning that the
 * index links every post — which was true for a reader that ran the script
 * and nobody else, because the index was drawn by assets/blog.js into an
 * empty <main>. functions/blog.js writes the posts into the page as text now,
 * so the links are there for any crawler; the posts are here as well because
 * they are the pages on the blog written to answer what people type — where
 * to eat, the bakeries, the beer — and there is no reason to make a crawler
 * find them second-hand.
 *
 * NO DATES, NO FREQUENCIES, NO PRIORITIES
 *
 * The file used to carry a <lastmod>, a <changefreq> and a <priority> on
 * each entry, and it carries none now. Google says outright that it ignores
 * the last two, and that it trusts a <lastmod> only when it is consistently
 * right — and nothing in this repository knows when a page last changed. The
 * map changes with every blurb edited and every place closed, a list every
 * time somebody keeps it, and the date a hand wrote in was the day somebody
 * last remembered. A date that is wrong is worse than no date, because it
 * teaches a crawler to ignore the file.
 *
 * Zero dependencies, like every tool here: this has to still run in five
 * years with no `npm install`.
 */

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

import { LISTS as GOOGLE_LISTS } from './googlelists.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'sitemap.xml');
const UI = join(ROOT, 'data', 'ui.json');
const PLACES = join(ROOT, 'data', 'restaurants.json');
const DECKS = join(ROOT, 'data', 'decks.json');
const POSTS = join(ROOT, 'data', 'blog.json');
const FACES = join(ROOT, 'assets', 'faces');

/* The host, spelled out. robots.txt, the pages' own og: tags,
   tools/indexnow.mjs and functions/_shell.js each name it too — docs/handbook.md
   under **Getting found** is the list to walk when it changes. */
const SITE = 'https://tallinntastebuds.ee';

/* The language the map is served in with no ?lang= on the address, which is
   the language index.html is written in. The same constant is DEFAULT_LANG
   in assets/app.js and in functions/index.js. */
const DEFAULT_LANG = 'en';
/* The languages a place and one of Google's six lists are listed in, beside
   being named as alternates in all eleven — WHAT IS IN IT in the header.
   Narrowed to what data/ui.json speaks, so a language that left the site
   leaves this file without a second edit. */
const SEARCHED = ['en', 'et', 'fi', 'ru'];
/* The four languages the corner is written in, sorted by code — GUIDE_LANGS
   in functions/api/azeri.js and LANGS in functions/azeri.js, in another
   order — and the one at its bare address, DEFAULT_LANG there. Change one,
   change the others. */
const CORNER_LANGS = ['az', 'en', 'et', 'ru'];
const CORNER_HOME = 'az';

/* The one thing an address here could carry that XML would read as markup,
   and ?spot=…&lang=… carries it. */
const x = (text) => String(text).replace(/&/g, '&amp;');

/* An address on the map, in a language, standing on a place or not: the
   same rule addressOf() in functions/index.js applies, in the same order. */
function mapAt(lang, spot) {
  const url = new URL(SITE + '/');
  if (spot) url.searchParams.set('spot', spot);
  if (lang !== DEFAULT_LANG) url.searchParams.set('lang', lang);
  return url.toString();
}

function entry(loc, alternates) {
  const lines = ['  <url>', '    <loc>' + x(loc) + '</loc>'];
  for (const alt of alternates || []) {
    lines.push('    <xhtml:link rel="alternate" hreflang="' + alt.lang + '" href="' + x(alt.href) + '"/>');
  }
  lines.push('  </url>');
  return lines.join('\n');
}

/* The profiles the repository knows exist: one per photograph in
   assets/faces/, named for the username — and only a file named in lowercase
   ASCII letters, digits and hyphens, so a stray file cannot become an
   address. That is narrower than asUsername() in functions/api/_account.js
   lets an account be called now, on purpose: the owner names these files by
   hand, and a face for a name outside it is a line here that encodes it, when
   the first one arrives. Sorted, so the file is the same whatever order the
   disk answers. */
function faceNames() {
  if (!existsSync(FACES)) return [];
  return readdirSync(FACES)
    .filter((f) => /^[a-z0-9][a-z0-9-]{2,23}\.jpg$/.test(f))
    .map((f) => f.slice(0, -4))
    .sort();
}

/* How many languages a place and a list are listed in: SEARCHED, less any
   the site has stopped speaking. */
function searched(langs) {
  return SEARCHED.filter((code) => langs.includes(code));
}

export function render(langs, placeIds, shelfIds, faces, posts) {
  /* Sorted by code, the way the switcher lists them and functions/index.js
     writes them into the head. */
  const codes = langs.slice().sort();
  const listed = searched(langs);
  /* One page's address in every language it has, on every language's entry,
     itself included — a search engine only trusts the set when each page
     returns it whole — with the English twice, once as itself and once as
     where a reader of none of them lands. `at` is the page's address in a
     language. */
  const inEach = (at, among) => [{ lang: 'x-default', href: at(DEFAULT_LANG) }]
    .concat((among || codes).map((code) => ({ lang: code, href: at(code) })));
  const alternates = (spot) => inEach((code) => mapAt(code, spot));

  const entries = [];
  for (const code of codes) entries.push(entry(mapAt(code), alternates()));
  entries.push(entry(SITE + '/lists'));
  entries.push(entry(SITE + '/blog'));
  /* A post, at its address in each language it is written in — the English
     first, the way the file has always listed it — and no alternates for one
     written in English alone. postPath() in functions/blog.js spells the
     same address. */
  for (const post of posts || []) {
    const postAt = (code) => SITE + '/blog?post=' + post.id + (code === DEFAULT_LANG ? '' : '&lang=' + code);
    const others = post.langs.filter((code) => code !== DEFAULT_LANG).sort();
    const set = others.length ? inEach(postAt, [DEFAULT_LANG].concat(others).sort()) : [];
    for (const code of [DEFAULT_LANG].concat(others)) entries.push(entry(postAt(code), set));
  }
  /* The privacy policy, in English — the version that counts; the nine
     translations are the same page at ?lang= and say so at the top. */
  entries.push(entry(SITE + '/privacy'));
  /* Rattatee's page, in every language the site speaks and each naming all
     eleven, the way the map's addresses do: unlike the policy no version of
     it is the one that counts, and it is written to be found by a rider
     searching in any of them — functions/rattatee.js. */
  const appAt = (code) => SITE + '/rattatee' + (code === DEFAULT_LANG ? '' : '?lang=' + code);
  for (const code of codes) entries.push(entry(appAt(code), inEach(appAt)));
  const cornerAt = (code) => SITE + '/azeri' + (code === CORNER_HOME ? '' : '?lang=' + code);
  const corner = [{ lang: 'x-default', href: cornerAt(CORNER_HOME) }]
    .concat(CORNER_LANGS.map((code) => ({ lang: code, href: cornerAt(code) })));
  for (const code of CORNER_LANGS) entries.push(entry(cornerAt(code), corner));
  for (const name of faces) entries.push(entry(SITE + '/u/' + name));
  /* The flashcards. A rail pill on the map links to /flashcard now, so that
     one address is found the way any linked page is; this file is still very
     nearly the only way in for a crawler to a particular deck, since neither
     the rail nor the row behind a sign-in on /account.html names one. One
     address for the decks and one per deck, which is where the Estonian
     actually is. No alternates: the cards are English and Estonian and there
     is no tenth translation of them to point at. */
  entries.push(entry(SITE + '/flashcard'));
  for (const id of shelfIds) entries.push(entry(SITE + '/flashcard?d=' + id));
  /* Google's six, and then every open place, each in the languages SEARCHED
     names and each naming all eleven — pathOf() in functions/list/[id].js
     and addressOf() in functions/index.js spell the same addresses. */
  for (const list of GOOGLE_LISTS) {
    const listAt = (code) => SITE + '/list/' + list.id + (code === DEFAULT_LANG ? '' : '?lang=' + code);
    for (const code of listed) entries.push(entry(listAt(code), inEach(listAt)));
  }
  for (const id of placeIds) {
    for (const code of listed) entries.push(entry(mapAt(code, id), alternates(id)));
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!-- GENERATED by tools/sitemap.mjs from data/ui.json, data/restaurants.json,',
    '     data/decks.json, data/blog.json, tools/googlelists.mjs and assets/faces/.',
    '     Do not edit by hand: the header of that tool says what is here, what is',
    '     deliberately not, and why nothing carries a date. -->',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    ''
  ].join('\n');
}

function languages() {
  return Object.keys(JSON.parse(readFileSync(UI, 'utf8')));
}

/* Everything on the shelf the site ships, by id, in the order of the file —
   which is the order it is drawn in: the decks, then the grammar lessons, the
   songs and the conversations, which open at the same kind of address. The
   decks people write for themselves are not here and never will be: they
   need their owner's session to read at all. Nor is the news, nor the deck
   of a story's words, whose sentences are the story's: a newsroom's words
   lent to learners and served with a noindex — functions/flashcard.js says
   why. */
function shelfIds() {
  if (!existsSync(DECKS)) return [];
  const file = JSON.parse(readFileSync(DECKS, 'utf8'));
  const list = (key) => (Array.isArray(file[key]) ? file[key] : []);
  const decks = list('decks').filter((deck) => deck && deck.level !== 'news');
  return [...decks, ...list('lessons'), ...list('songs'), ...list('talks')].map((one) => one.id);
}

/* Every post on the blog, in the order of the file: its id and the languages
   it is written in, which tools/validate.mjs holds its title, its standfirst
   and its body to alike. */
function posts() {
  if (!existsSync(POSTS)) return [];
  return JSON.parse(readFileSync(POSTS, 'utf8'))
    .map((post) => ({ id: post.id, langs: Object.keys(post.title || {}) }));
}

/* Every open place, by id, in the order of the file — which is the order a
   place was added in and never moves, so the file only changes when the map
   does. */
function placeIds() {
  return JSON.parse(readFileSync(PLACES, 'utf8'))
    .filter((place) => !place.closed)
    .map((place) => place.id);
}

export function stale() {
  try {
    const want = render(languages(), placeIds(), shelfIds(), faceNames(), posts());
    const got = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
    return want !== got;
  } catch (e) {
    return true;
  }
}

function main() {
  const check = process.argv.includes('--check');
  const langs = languages();
  const ids = placeIds();
  const shelf = shelfIds();
  const faces = faceNames();
  const written = posts();
  const next = render(langs, ids, shelf, faces, written);
  const now = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
  /* Counted off the file rather than added up beside it: a sum here was one
     more thing to change whenever render() listed something new. */
  const count = (next.match(/<loc>/g) || []).length;
  const listed = searched(langs).length;
  const versions = written.reduce((n, post) => n + new Set(post.langs.concat(DEFAULT_LANG)).size, 0);

  if (check) {
    if (now === next) {
      console.log(`${OUT} is up to date — ${count} addresses.`);
      return;
    }
    console.error(`${OUT} is out of date. Run: node tools/sitemap.mjs`);
    process.exit(1);
  }

  writeFileSync(OUT, next);
  console.log(
    `${OUT} — ${count} addresses: the map in ${langs.length} languages, ${ids.length} places in ${listed}, ` +
    `/lists, /blog and ${written.length} posts at ${versions} addresses, /privacy, /rattatee in ${langs.length} languages, the Azerbaijani corner in ${CORNER_LANGS.length} languages, ` +
    `/flashcard and ${shelf.length} decks, lessons, songs and conversations, ` +
    `${GOOGLE_LISTS.length} Google lists in ${listed} languages, and ${faces.length} ${faces.length === 1 ? 'profile' : 'profiles'} with a face.`
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
