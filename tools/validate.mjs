#!/usr/bin/env node
/**
 * Tallinn Tastebuds — data validator.
 *
 * Zero dependencies on purpose: CI runs `node tools/validate.mjs` with no
 * `npm install` in front of it, and it will still run in five years.
 *
 * Exit code 1 if anything in the "must fail" list below is wrong.
 * Warnings are printed but never fail the build.
 *
 * Fails on:
 *   - invalid JSON, wrong shapes, duplicate ids, ids that are not slugs
 *   - coordinates outside Tallinn's bounding box (catches swapped lat/lng)
 *   - a type used in restaurants.json that is not in taxonomy.json
 *   - a taxonomy type claiming a reserved id, such as "discount" or "saved"
 *   - a ground in data/city.json that is not what tools/city.mjs would write
 *     from the same export
 *   - a catalogue in data/places.json that is not what tools/places.mjs would
 *     write, holds a duplicate id, or has lost a place that is on the map
 *   - a file in data/lang/, or data/map.json, that is not what
 *     tools/languages.mjs would write from data/ui.json and
 *     data/restaurants.json — the one language at a time the map reads
 *   - a file in data/decks/ that is not what tools/decks.mjs would write from
 *     data/decks.json — the index and the one file per deck the Functions
 *     read instead of the whole — or a deck, lesson or song whose id is one
 *     of the folder's own two files
 *   - a db/google-venues.sql that is out of step with the Google Places export
 *   - a db/city-venues.sql that is out of step with the other cities' exports
 *     it is generated from, or a db/google-lists.sql — the five top tens and
 *     a top twenty under the `google-statistics` account — that is out of
 *     step with the same export
 *   - a sitemap.xml that is not what tools/sitemap.mjs would write from the
 *     languages in data/ui.json and the six lists
 *   - a diagram in flows/ that is not what tools/flows.mjs would write from
 *     data/flows.json, or a step in that file whose ref names a path that is
 *     not in the repository
 *   - a page that loads assets/track.js without its address in PAGES in
 *     functions/api/_visitors.js, which would count its every view as the
 *     map's
 *   - a page served through a Function with a head of its own — index.html,
 *     lists.html, flashcard.html — missing the pair of PAGE-HEAD markers that
 *     head goes between, which would leave it wearing its static head at
 *     every address without anything saying so; and an index.html or a
 *     lists.html whose empty element — #list-body, <main> — is not spelled
 *     the way fill() in functions/_shell.js matches it, which would leave a
 *     crawler with an empty page again
 *   - a taxonomy type missing a label in any language
 *   - an entry in data/serves.json for a place neither the map nor the
 *     Google export has, or one whose words are not plain lowercase words
 *   - a cuisine in data/cuisines.json missing a label in any language, or one
 *     the directory's KITCHENS table cannot produce
 *   - a KITCHENS pattern that no longer matches a single row of the Google
 *     Places export, or one whose id nothing can say in eleven languages
 *   - an assets/pins.js whose forty markers have drifted from the ids
 *     functions/api/_pins.js will let a list store, a glyph called `mark` in
 *     either table, a kind of place a list could also pick, a tone with no
 *     colour token behind it, or a marker nobody has named in eleven languages
 *     — the picker builds its keys, so nothing else would catch it
 *   - a UI string present in one language but missing in another
 *   - a string the site asks for — a data-i18n key in the markup, a t('key')
 *     in a script — that is in no language of data/ui.json at all
 *   - a colour token one style declares and another leaves out, which is a
 *     style quietly wearing the other one's value out of :root
 *   - a photo listed in the data that does not exist in the repo
 *   - a reel value that is not a real Instagram or TikTok permalink shape
 *   - a phone number that is not in international form, such as +372 661 0180
 *   - a deal in deals.json for a map place that does not exist, sharing a key with
 *     another deal, switched live with nothing written in it, carrying a
 *     name that restaurants.json disagrees with, or rolling a run of rates
 *     that leaves 1–99 or has nowhere in the offer line to put the one drawn
 *   - a story in stories.json with neither a start nor an end time, an end
 *     before its start, no video or photo (or both), a file that is not in
 *     the repo, a video too big for Cloudflare Pages to serve, or a link to a
 *     place that does not exist
 *   - the home or a tab of the guide on /azeri — azeri/data/guide/<tab>.json
 *     — with a sentence that is not written in all four of its languages, a
 *     topic with nothing to open, a block of a kind the route does not know,
 *     a table or a ladder that does not add up, a repeated id, a link of the
 *     guide's that is not https, or a question of the home whose one link
 *     names a tab or a topic the corner does not have
 *   - wrangler.toml pointing the preview deployments and the live site at the
 *     same D1 database, or at no database of their own
 *
 * Warns on:
 *   - placeholder blurbs, missing reels, missing phone numbers, missing blurb translations
 *   - unused taxonomy types, photo folders with no matching restaurant
 *   - a story that is still switched on after its time ran out, a story asked
 *     to stand for much longer than the 36 hours one gets by default, a video
 *     in stories/ that no story names, and a story video that is over the
 *     size budget or in a container story-media.yml has yet to convert
 *   - unknown keys in a restaurant object (catches typos)
 */

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

import { stale as staleStamps, PAGES as STAMPED } from './stamp.mjs';
import { stale as staleLean, LEAN } from './lean.mjs';
import { stale as staleCatalogue } from './places.mjs';
import { stale as staleLanguages } from './languages.mjs';
import { stale as staleDecks, RESERVED_FILES } from './decks.mjs';
import { stale as staleGoogleVenues, parseCsv } from './googlevenues.mjs';
import { stale as staleGoogleLists, LISTS as GOOGLE_LISTS, build as buildGoogleLists } from './googlelists.mjs';
import { stale as staleCity } from './city.mjs';
import { stale as staleCityVenues } from './cityvenues.mjs';
import { stale as staleSitemap } from './sitemap.mjs';
import { skyOf, skyName } from './sky.mjs';
import { stale as staleFlows, problems as flowProblems, load as loadFlows } from './flows.mjs';
/* The page ids a diagram's step may say it is counted by — see the flows
   block at the end. */
import { PAGES } from '../functions/api/_visitors.js';
/* The directory's own vocabulary. It is a table in the endpoint rather than a
   file, the way VENUE_TYPES is, and the checks below are what keep it honest:
   every id has a label in eleven languages, and every pattern still matches
   something in the export it was measured against. */
import { KITCHENS, NAMED, said } from '../functions/api/venues.js';
/* The forty markers a list may wear. The server half of a table that is
   written out twice — assets/pins.js is the other — so the checks below are
   what make "change one, change the other" something other than a promise in
   a comment. */
import { PIN_GLYPHS, DEFAULT_PIN } from '../functions/api/_pins.js';
import { NETWORKS, SPEAKS, LINE_LANGS } from '../functions/api/_profile.js';
/* The security headers every Function's answer carries, which `_headers`
   has to carry too for the files the Functions never see. */
import { SECURITY } from '../functions/_security.js';

/* How many places a list may hold, from the route that enforces it, so the
   check below is the server's number and not a fourth copy of it. */
/* The languages the flashcards are in, from the file both Functions that
   serve that page read it out of — so the warning below about a card nobody
   has translated is about the same three the page will actually offer, rather
   than a third copy of the list drifting quietly away from them. */
import { DECK_LANGS } from '../functions/api/_lib.js';
import { LEVEL_DRAW } from '../functions/api/_level.js';
/* The elements two pages ship empty for a Function to fill with text, from
   the module that fills them, so the spelling held here is the one matched. */
import { EMPTY } from '../functions/_shell.js';
/* What the map's route tells a browser about caching, which `_headers` has to
   say for the static file at / too. */
import { REVALIDATE } from '../functions/_shell.js';
import { STORY_HOURS, HOUR_MS, storyWindow, storyPhase } from './clock.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const PHOTOS = join(ROOT, 'photos');

/* Tallinn's bounding box, generously drawn. Anything outside it is a typo:
   a swapped lat/lng lands near 24.7N 59.4E, in the Arabian Sea. */
const BBOX = { latMin: 59.32, latMax: 59.52, lngMin: 24.50, lngMax: 25.00 };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MONTH = /^[0-9]{4}-(0[1-9]|1[0-2])$/;
/* Instagram shows two shapes depending on where you copied from: the plain
   permalink, and the profile-prefixed one you get while browsing your own
   grid (…instagram.com/tallinntastebuds/reel/ABC123/). Both are real. */
const REEL_INSTAGRAM = /^https:\/\/www\.instagram\.com\/(?:[A-Za-z0-9._]{1,30}\/)?(reel|reels|p|tv)\/[A-Za-z0-9_-]{5,}\/?(\?.*)?$/;
/* TikTok posts live in the same "reel" field — renaming it would touch every
   place in the data for no gain. */
const REEL_TIKTOK = /^https:\/\/www\.tiktok\.com\/@[A-Za-z0-9._]{1,30}\/video\/[0-9]{6,}\/?(\?.*)?$/;
const isReel = (u) => REEL_INSTAGRAM.test(u) || REEL_TIKTOK.test(u);
const PHOTO_FILE = /^[A-Za-z0-9._-]+\.(webp|jpg|jpeg|png|avif)$/i;
const HTTP_URL = /^https?:\/\/[^\s]+$/;
/* International form with spaces for readability: "+372 661 0180". Estonian
   numbers are seven or eight digits, but the pattern stays country-agnostic so
   a place across the water can be listed the same way. */
const PHONE = /^\+[1-9][0-9]{0,3}(?: [0-9]{2,4}){1,4}$/;

const KNOWN_KEYS = new Set([
  'id', 'name', 'address', 'lat', 'lng', 'price', 'types', 'blurb',
  'mustOrder', 'reel', 'reelSummary', 'links', 'photos', 'website', 'phone', 'added', 'updated', 'visited', 'closed'
]);

/* visited is deliberately absent: a place you have been to but not filmed has
   no post to date it from, so the key may be left out entirely. */
const REQUIRED_KEYS = [
  'id', 'name', 'address', 'lat', 'lng', 'price', 'types', 'blurb',
  'mustOrder', 'reel', 'photos', 'closed'
];

const errors = [];
const warnings = [];

const fail = (where, message) => errors.push(`${where}: ${message}`);
const warn = (where, message) => warnings.push(`${where}: ${message}`);

function readJSON(relPath) {
  const abs = join(ROOT, relPath);
  if (!existsSync(abs)) {
    fail(relPath, 'file is missing');
    return null;
  }
  let raw;
  try {
    raw = readFileSync(abs, 'utf8');
  } catch (err) {
    fail(relPath, `could not be read (${err.message})`);
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    fail(relPath, `is not valid JSON — ${err.message}`);
    return null;
  }
}

const isPlainObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

/* ------------------------------------------------------------------ ui.json
   The set of languages the whole site speaks is defined here, and nowhere
   else. Everything downstream is checked against these keys. */

const ui = readJSON('data/ui.json');
let languages = [];

if (ui !== null) {
  if (!isPlainObject(ui)) {
    fail('data/ui.json', 'must be an object keyed by language code');
  } else {
    languages = Object.keys(ui);
    if (languages.length === 0) fail('data/ui.json', 'has no languages in it');

    for (const lang of languages) {
      if (!isPlainObject(ui[lang])) fail(`data/ui.json → ${lang}`, 'must be an object of string ids');
    }

    const usable = languages.filter((l) => isPlainObject(ui[l]));
    const everyKey = new Set();
    for (const lang of usable) for (const key of Object.keys(ui[lang])) everyKey.add(key);

    for (const key of [...everyKey].sort()) {
      const missing = usable.filter((lang) => !isNonEmptyString(ui[lang][key]));
      if (missing.length > 0 && missing.length < usable.length) {
        fail('data/ui.json', `string "${key}" is missing (or empty) in: ${missing.join(', ')}`);
      }
    }

    for (const lang of usable) {
      if (!isNonEmptyString(ui[lang].langName)) {
        fail(`data/ui.json → ${lang}`, 'needs a "langName" — it labels the language switch');
      }
    }
  }
}

if (languages.length === 0) languages = ['en'];

/* -------------------------------------------------------------- FLASHCARDS
   data/decks.json — the Estonian the flashcards page ships: fifty-six decks
   and two thousand five hundred and sixty-two cards, deployed as a file and
   read as one.
   It is content rather than interface, so the eleven languages of data/ui.json
   do not apply to it wholesale the way they do to a button — what it carries
   instead is the three it has been written in, in the shape a place's blurb
   is in: an object keyed by language, English required and the rest as they
   arrive. See **Flashcards** in docs/handbook.md; this block is all this file knows
   about that feature.

   The one check here that is not about the file being well formed is the last:
   a deck id shaped like a minted one. functions/api/flashcard.js tells a deck
   somebody wrote from a deck the site ships by exactly that — sixteen hex
   characters against a word — and two namespaces that can meet is a deck of
   yours that shadows one of ours, in a table keyed on the id of both. */

const decksFile = existsSync(join(DATA, 'decks.json')) ? readJSON('data/decks.json') : null;

if (decksFile !== null) {
  if (!isPlainObject(decksFile) || !Array.isArray(decksFile.decks)) {
    fail('data/decks.json', 'must be an object with a "decks" array');
  } else {
    /* The cap both sides of a card are held to in the Function. A shipped
       card longer than a typed one would be a card the page draws and nobody
       could have written. */
    const MAX_SIDE = 60;
    /* And a taste, which is drawn three lines deep on a card most of a phone
       wide — see `tasted` below. */
    const MAX_TASTE = 36;
    /* DECK_LANGS is imported above, and English is the one of the three that
       binds. It is not a preference: it is what assets/flashcard.js falls back
       to for anybody who asked for one of the site's other seven, so a card
       without it is a card that draws nothing for most of the site's readers.
       The other two only warn, which is the footing a place's blurb is on — a
       card added today and translated on Thursday is still a card, and a build
       that failed over it would mean nothing could be added without all three
       at once. */
    const MINTED = /^[0-9a-f]{16}$/;
    /* The four the page draws headings for, in the order LEVELS in
       assets/flashcard.js draws them. A deck with any other level would fall
       to the bottom under no heading, which is a deck nobody finds. */
    const LEVELS = new Set(['start', 'eat', 'more', 'deep']);
    /* And a fifth that is not a stage: the deck a song carries its new words
       in, which the page draws under the Songs heading beside the song rather
       than under any of the four. Only a deck a song names may have it — one
       that no song points at would be drawn under nothing. */
    const SONG_LEVEL = 'song';
    /* And a sixth on the same footing: the deck a news story carries its new
       words in, drawn under the story on the News part. Only a deck a story
       names may have it. */
    const NEWS_LEVEL = 'news';
    const newsDecks = new Set(
      (Array.isArray(decksFile.news) ? decksFile.news : [])
        .map((story) => isPlainObject(story) ? story.deck : null)
        .filter(isNonEmptyString)
    );
    const songDecks = new Set(
      (Array.isArray(decksFile.songs) ? decksFile.songs : [])
        .map((song) => isPlainObject(song) ? song.deck : null)
        .filter(isNonEmptyString)
    );
    /* And a sixth, on the songs' footing: the deck of cards a lesson is
       followed by — each of the five case lessons, and the adjectives — which
       the page draws straight after the lesson that names it, under whichever
       heading the lesson is under. Only a deck a lesson names may have it,
       for the same reason. See **The cases, one at a time** under
       **Flashcards** in docs/handbook.md. */
    const CASE_LEVEL = 'case';
    const caseDecks = new Set(
      (Array.isArray(decksFile.lessons) ? decksFile.lessons : [])
        .map((lesson) => isPlainObject(lesson) ? lesson.deck : null)
        .filter(isNonEmptyString)
    );
    /* The two ids a shipped deck may not have: functions/api/flashcard.js
       assembles a deck of each name out of somebody's own rows — the cards
       they got wrong, and the cards they know — and two decks answering to
       one id is a run that reads the wrong rows. */
    const RESERVED = new Set(['missed', 'review']);
    /* And the third, which is not a deck at all: the deck id a lesson read is
       filed under in flashcard_known — GRAMMAR_DECK in the same route. A
       shipped deck of that name would have its known rows counted as lessons
       read and its cards' rows read back as lessons. */
    RESERVED.add('grammar');
    /* And the fourth, for the same reason: the deck id a song heard is filed
       under — SONG_DECK in the route. */
    RESERVED.add('songs');
    /* And the two names tools/decks.mjs keeps for the files in data/decks/
       that are not a deck: the index the shelf is drawn from, and the list of
       everything the voice may say. A deck, lesson or song of either name
       would be written over one of them. */
    for (const name of RESERVED_FILES) RESERVED.add(name);
    /* And the deck id a conversation read is filed under — TALK_DECK in the
       route — and the one a news story read is, NEWS_DECK. */
    RESERVED.add('talks');
    RESERVED.add('news');
    const deckIds = new Set();

    /* A deck's name, the line under it, the back of a card, or what a card's
       sentence means: one object keyed by language, held to the same four rules
       wherever it stands.

       An "et" fails outright and is the only one of the four worth explaining:
       Estonian is what the front of the card asks, so an Estonian answer on the
       back is a card answering itself, and the page deliberately never reads
       one — means() in assets/flashcard.js says why at more length. The
       sentence is the exception and is checked apart, because its "et" is the
       Estonian sentence rather than a translation of anything. */
    const said = (pack, at, what, cap) => {
      if (!isPlainObject(pack)) {
        fail(at, `${what} must be an object keyed by language, not a bare string`);
        return;
      }
      if (!isNonEmptyString(pack.en)) {
        fail(at, `${what} has no "en", which is what every other language falls back to`);
      }
      for (const [lang, one] of Object.entries(pack)) {
        if (lang === 'et') {
          fail(at, `${what} has an "et" — Estonian is what the card asks, never what it answers`);
        } else if (!languages.includes(lang)) {
          fail(at, `${what} speaks "${lang}", which is not a language of data/ui.json`);
        } else if (!isNonEmptyString(one)) {
          fail(at, `${what} has an empty "${lang}"`);
        } else if (cap && one.length > cap) {
          fail(at, `${what} has a "${lang}" of ${one.length} characters, past the ${cap} the page draws`);
        }
      }
      for (const lang of DECK_LANGS) {
        if (!(lang in pack)) warn(at, `${what} has no "${lang}" yet`);
      }
    };

    /* A taste: the one line of Estonian a deck, a lesson or a song shows on
       its card on the Start view of the flashcards, with what it means left
       for the tap. Optional, short enough for a teaser card, and for a
       deck or a song tied to the words it teaches — a card's front, or the
       start of a line that is sung — so a card rewritten later cannot leave
       the Start view advertising a word the deck no longer has. A lesson's is its
       own, since a lesson has no cards; partCard() in assets/flashcard.js. */
    const tasted = (taste, at, what, ours) => {
      if (taste === undefined) return;
      if (!isNonEmptyString(taste)) { fail(at, `${what} has a "taste" that is not a line of Estonian`); return; }
      if (taste.length > MAX_TASTE) fail(at, `${what} has a "taste" of ${taste.length} characters, past the ${MAX_TASTE} its card draws`);
      if (ours && !ours(taste)) fail(at, `${what} has a "taste", "${taste}", that none of its own words say`);
    };

    /* And the day it went in, which is what the Start view of the flashcards
       reads to put a New tag on the newest deck, lesson or song for two weeks
       — newest() in assets/flashcard.js. The ones already in the file were
       read out of this repo's own history, the way a place's `added` was.
       Missing is a warning rather than a failure: the thing still works, it
       just can never be new, which is exactly what somebody adding one without
       a date would want told and not stopped by. */
    const dated = (day, at, what) => {
      if (day === undefined) { warn(at, `${what} has no "added" — the Start view can never call it new`); return; }
      if (!isNonEmptyString(day) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(Date.parse(day))) {
        fail(at, `${what} has an "added" that is not a day like 2026-10-06: ${JSON.stringify(day)}`);
      }
    };

    decksFile.decks.forEach((deck, i) => {
      const where = `data/decks.json → decks[${i}]`;
      if (!isPlainObject(deck)) { fail(where, 'must be an object'); return; }
      if (!isNonEmptyString(deck.id)) { fail(where, 'has no "id"'); return; }
      if (!SLUG.test(deck.id)) fail(where, `id "${deck.id}" is not a lowercase slug`);
      if (MINTED.test(deck.id)) {
        fail(where, `id "${deck.id}" is shaped like a deck somebody wrote — see functions/api/flashcard.js`);
      }
      if (deckIds.has(deck.id)) fail(where, `id "${deck.id}" is used twice`);
      if (RESERVED.has(deck.id)) {
        fail(where, `id "${deck.id}" is reserved — see functions/api/flashcard.js and tools/decks.mjs`);
      }
      deckIds.add(deck.id);

      said(deck.name, where, `deck "${deck.id}" name`);
      said(deck.why, where, `deck "${deck.id}" why`);
      dated(deck.added, where, `deck "${deck.id}"`);
      tasted(deck.taste, where, `deck "${deck.id}"`,
        (taste) => Array.isArray(deck.cards) && deck.cards.some((c) => c && c.front === taste));
      if (deck.level === SONG_LEVEL) {
        if (!songDecks.has(deck.id)) fail(where, `deck "${deck.id}" has the level "${SONG_LEVEL}" and no song names it`);
      } else if (deck.level === NEWS_LEVEL) {
        if (!newsDecks.has(deck.id)) fail(where, `deck "${deck.id}" has the level "${NEWS_LEVEL}" and no story names it`);
      } else if (deck.level === CASE_LEVEL) {
        if (!caseDecks.has(deck.id)) fail(where, `deck "${deck.id}" has the level "${CASE_LEVEL}" and no lesson names it`);
      } else if (!LEVELS.has(deck.level)) {
        fail(where, `deck "${deck.id}" has a level of "${deck.level}", which is not one of: ${[...LEVELS].join(', ')}`);
      }

      if (!Array.isArray(deck.cards) || deck.cards.length === 0) {
        fail(where, `deck "${deck.id}" has no cards`);
        return;
      }

      const cardIds = new Set();
      deck.cards.forEach((card, j) => {
        const at = `${where} → cards[${j}]`;
        if (!isPlainObject(card)) { fail(at, 'must be an object'); return; }
        if (!isNonEmptyString(card.id)) { fail(at, 'has no "id"'); return; }
        if (!SLUG.test(card.id)) fail(at, `id "${card.id}" is not a lowercase slug`);
        if (cardIds.has(card.id)) fail(at, `id "${card.id}" is used twice in "${deck.id}"`);
        cardIds.add(card.id);

        /* The front is one string and is the Estonian; the back is what it
           means, in each language the deck has been written in. */
        if (!isNonEmptyString(card.front)) {
          fail(at, `card "${card.id}" has no "front"`);
        } else if (card.front.length > MAX_SIDE) {
          fail(at, `card "${card.id}" has a "front" of ${card.front.length} characters, past the ${MAX_SIDE} the page draws`);
        }
        said(card.back, at, `card "${card.id}" back`, MAX_SIDE);

        /* The word in a sentence, where a card has one: the Estonian, and what
           it means in the same languages the back is in. Both halves or
           neither, because the page draws the Estonian and what it means as
           two lines and half of it would be a card with a stray clause on
           it. */
        if (card.sentence !== undefined) {
          if (!isPlainObject(card.sentence) || !isNonEmptyString(card.sentence.et)) {
            fail(at, `card "${card.id}" has a "sentence" with no Estonian in it`);
          } else {
            const { et, ...means } = card.sentence;
            said(means, at, `card "${card.id}" sentence`);
          }
        }

        /* The genitive and the partitive, where a word has them. Optional —
           a card that is a phrase has no principal parts and most of two
           decks are phrases — but exactly two where it is there at all, in
           that order, because the page draws them in a row of three with the
           nominative and a row of two would be silently wrong rather than
           visibly missing. */
        if (card.forms !== undefined) {
          if (!Array.isArray(card.forms) || card.forms.length !== 2) {
            fail(at, `card "${card.id}" has "forms" that are not exactly two — the genitive and the partitive, in that order`);
          } else {
            card.forms.forEach((form, k) => {
              if (!isNonEmptyString(form)) {
                fail(at, `card "${card.id}" has an empty form at ${k}`);
              } else if (form.length > MAX_SIDE) {
                fail(at, `card "${card.id}" has a form of ${form.length} characters, past the ${MAX_SIDE} the page draws`);
              }
            });
          }
        }

        /* How the case on a card in a lesson's deck is built: the word's three
           forms, which of them the ending goes on, the ending, and what that
           makes — "kokk koka kokka", "koka + na → kokana" — and the case's
           name and sense. Optional, because "Kus sa oled?" has no word in a
           case to build, and only on a case deck, because everywhere else the
           three forms are `forms` above. The arithmetic is checked rather than
           trusted: a line on a card saying koka + na makes something other
           than koka + na would be teaching the one thing the line is there to
           teach wrong. And the form it ends at has to be on the front, or the
           card is explaining a word it does not show. See **The cases, one at
           a time** under **Flashcards** in docs/handbook.md. */
        if (card.build !== undefined) {
          const b = card.build;
          const name = `card "${card.id}" build`;
          if (deck.level !== CASE_LEVEL) {
            fail(at, `${name} is on a deck that is not a "${CASE_LEVEL}" deck — elsewhere the three forms are "forms"`);
          } else if (!isPlainObject(b) || !Array.isArray(b.forms) || b.forms.length !== 3 || !b.forms.every(isNonEmptyString)) {
            fail(at, `${name} needs "forms": the three a dictionary gives, nominative, genitive and partitive`);
          } else {
            const on = b.on;
            if (on !== undefined && !(Number.isInteger(on) && on >= 0 && on <= 2)) {
              fail(at, `${name} has an "on" that is not 0, 1 or 2`);
            }
            if ((b.from === undefined) !== (b.end === undefined)) {
              fail(at, `${name} needs both "from" and "end", or neither`);
            } else if (b.from !== undefined) {
              if (!isNonEmptyString(b.from) || !isNonEmptyString(b.end)) {
                fail(at, `${name} has an empty "from" or "end"`);
              } else if (b.makes !== b.from + b.end) {
                fail(at, `${name} says ${b.from} + ${b.end} makes "${b.makes}"`);
              } else if (on !== undefined && b.forms[on] !== b.from) {
                fail(at, `${name} builds on "${b.from}" but marks "${b.forms[on]}" as the form it comes from`);
              }
            } else if (on === undefined) {
              fail(at, `${name} has no ending and no "on", so nothing on it says which form the card is in`);
            } else if (b.makes !== b.forms[on]) {
              fail(at, `${name} marks "${b.forms[on]}" but says the card is "${b.makes}"`);
            }
            if (b.short !== undefined && (!isNonEmptyString(b.short) || b.from === undefined)) {
              fail(at, `${name} has a "short" with no ending it is short for`);
            }
            const shown = b.short !== undefined ? b.short : b.makes;
            if (!isNonEmptyString(shown) || !card.front.toLowerCase().includes(shown.toLowerCase())) {
              fail(at, `${name} ends at "${shown}", which is not on the front "${card.front}"`);
            }
            if (!isPlainObject(b.case) || !isNonEmptyString(b.case.et)) {
              fail(at, `${name} has no case named`);
            } else {
              const { et, ...means } = b.case;
              said(means, at, `${name} case`);
            }
          }
        }
      });
    });

    /* The grammar lessons, which are read rather than turned over: an id, a
       name, the line under it, and a body of blocks — a paragraph, a small
       heading, a table of three Estonian forms with what the word means, or a
       run of sentences shaped like a card's.
       Every text on one is held to the three languages a card's back is, through
       said() above, and a lesson's id is held to the decks' namespace: a lesson
       opens at ?d=<id> the way a deck does, so the two lists cannot share a
       name. Optional as a whole — a file with no "lessons" is the shelf without
       a grammar heading — and held to its shape where it is there. See
       **Grammar, which is read rather than turned over** under **Flashcards**
       in docs/handbook.md. */
    if (decksFile.lessons !== undefined && !Array.isArray(decksFile.lessons)) {
      fail('data/decks.json', '"lessons" must be an array');
    }
    (Array.isArray(decksFile.lessons) ? decksFile.lessons : []).forEach((lesson, i) => {
      const where = `data/decks.json → lessons[${i}]`;
      if (!isPlainObject(lesson)) { fail(where, 'must be an object'); return; }
      if (!isNonEmptyString(lesson.id)) { fail(where, 'has no "id"'); return; }
      if (!SLUG.test(lesson.id)) fail(where, `id "${lesson.id}" is not a lowercase slug`);
      if (deckIds.has(lesson.id)) fail(where, `id "${lesson.id}" is already a deck's or a lesson's`);
      if (RESERVED.has(lesson.id)) fail(where, `id "${lesson.id}" is reserved — see functions/api/flashcard.js and tools/decks.mjs`);
      deckIds.add(lesson.id);

      said(lesson.name, where, `lesson "${lesson.id}" name`);
      said(lesson.why, where, `lesson "${lesson.id}" why`);
      dated(lesson.added, where, `lesson "${lesson.id}"`);
      tasted(lesson.taste, where, `lesson "${lesson.id}"`, null);
      /* A lesson may name the deck that follows it on the shelf, and that
         deck has to be in the file with the level only such a deck has. */
      if (lesson.deck !== undefined) {
        const own = decksFile.decks.find((deck) => isPlainObject(deck) && deck.id === lesson.deck);
        if (!own) fail(where, `lesson "${lesson.id}" names a deck "${lesson.deck}" that is not in the file`);
        else if (own.level !== CASE_LEVEL) fail(where, `lesson "${lesson.id}" names deck "${lesson.deck}", whose level is not "${CASE_LEVEL}"`);
      }
      /* And which heading on the shelf it is drawn under: "cases" for the
         five that teach the cases one at a time, under The cases, one by one;
         nothing for the rest, under Grammar. Separate from `deck`, because a
         Grammar lesson can be followed by a deck too — the adjectives are —
         and before the two were separate, naming a deck moved a lesson under
         the cases' heading. */
      if (lesson.heading !== undefined && lesson.heading !== 'cases') {
        fail(where, `lesson "${lesson.id}" has a "heading" of "${lesson.heading}", which is not "cases"`);
      }

      if (!Array.isArray(lesson.body) || lesson.body.length === 0) {
        fail(where, `lesson "${lesson.id}" has no body`);
        return;
      }
      lesson.body.forEach((block, j) => {
        const at = `${where} → body[${j}]`;
        if (!isPlainObject(block)) { fail(at, 'must be an object'); return; }
        const kinds = ['say', 'head', 'table', 'examples'].filter((kind) => kind in block);
        if (kinds.length !== 1) { fail(at, 'must be exactly one of "say", "head", "table" or "examples"'); return; }

        /* Sentences: each the Estonian and what it means, the shape a card's
           sentence has, held to the same rule — both halves or neither. */
        if (block.examples !== undefined) {
          if (!Array.isArray(block.examples) || block.examples.length === 0) {
            fail(at, '"examples" must be a list of at least one sentence');
            return;
          }
          block.examples.forEach((one, k) => {
            const row = `${at} → examples[${k}]`;
            if (!isPlainObject(one) || !isNonEmptyString(one.et)) {
              fail(row, 'a sentence with no Estonian in it');
              return;
            }
            const { et, ...means } = one;
            said(means, row, 'what the sentence means');
          });
          return;
        }

        if (block.say !== undefined) {
          said(block.say, at, 'paragraph');
          /* *…* marks Estonian inside a paragraph, and the page draws it as
             an <i lang="et">; an odd number of them is a sentence with an
             asterisk printed in it. */
          for (const [lang, one] of Object.entries(isPlainObject(block.say) ? block.say : {})) {
            if (typeof one === 'string' && (one.split('*').length - 1) % 2 !== 0) {
              fail(at, `the "${lang}" paragraph has an unmatched *`);
            }
          }
        } else if (block.head !== undefined) {
          said(block.head, at, 'heading');
        } else {
          const table = block.table;
          if (!isPlainObject(table) || !Array.isArray(table.heads) || table.heads.length !== 3 ||
              !Array.isArray(table.rows) || table.rows.length === 0) {
            fail(at, 'a table is three "heads" and at least one row');
            return;
          }
          table.heads.forEach((one, k) => said(one, at, `head ${k}`));
          table.rows.forEach((one, k) => {
            const row = `${at} → rows[${k}]`;
            if (!isPlainObject(one) || !Array.isArray(one.et) || one.et.length !== 3 || !one.et.every(isNonEmptyString)) {
              fail(row, 'a row is exactly three Estonian forms in "et", and what they mean in "means"');
              return;
            }
            said(one.means, row, 'what the row means');
          });
        }
      });
    });

    /* The songs, which are listened to rather than turned over: an id in the
       decks' namespace, for the reason a lesson's is; a name and a line; the
       eleven characters of a YouTube video; who wrote it, where that is known;
       the deck its new words are in;
       verses of lines, each the Estonian and what it means; and `words`, what
       every word in those lines means, keyed by the word as it is sung,
       lowercased. Every word the page draws is a word somebody can tap, so a
       line with a word `words` does not know fails, and so does an entry no
       line sings. The split is WORD in assets/flashcard.js, written twice
       because neither file can import the other. A word's `deck` is where its base
       form is taught, and has to be a deck with a card of that front, or the
       tap box would send somebody to a deck without it. See **Songs, which are
       listened to** under **Flashcards** in docs/handbook.md. */
    const WORD = /[A-Za-z\u00C0-\u024F]+/g;
    if (decksFile.songs !== undefined && !Array.isArray(decksFile.songs)) {
      fail('data/decks.json', '"songs" must be an array');
    }
    const fronts = new Map(decksFile.decks.filter(isPlainObject).map((deck) => [
      deck.id,
      new Set((Array.isArray(deck.cards) ? deck.cards : []).map((card) => String(card && card.front || '').toLowerCase()))
    ]));
    (Array.isArray(decksFile.songs) ? decksFile.songs : []).forEach((song, i) => {
      const where = `data/decks.json → songs[${i}]`;
      if (!isPlainObject(song)) { fail(where, 'must be an object'); return; }
      if (!isNonEmptyString(song.id)) { fail(where, 'has no "id"'); return; }
      if (!SLUG.test(song.id)) fail(where, `id "${song.id}" is not a lowercase slug`);
      if (deckIds.has(song.id)) fail(where, `id "${song.id}" is already a deck's, a lesson's or a song's`);
      if (RESERVED.has(song.id)) fail(where, `id "${song.id}" is reserved — see functions/api/flashcard.js and tools/decks.mjs`);
      deckIds.add(song.id);

      said(song.name, where, `song "${song.id}" name`);
      said(song.why, where, `song "${song.id}" why`);
      dated(song.added, where, `song "${song.id}"`);
      tasted(song.taste, where, `song "${song.id}"`, (taste) => Array.isArray(song.verses) &&
        song.verses.some((verse) => Array.isArray(verse) && verse.some((line) => line && String(line.et || '').indexOf(taste) === 0)));
      if (!isNonEmptyString(song.video) || !/^[A-Za-z0-9_-]{11}$/.test(song.video)) {
        fail(where, `song "${song.id}" has a "video" that is not a YouTube id`);
      }
      /* Who wrote it: the words, the music, or both, as names — not translated,
         since a name is not. Optional, because a song can arrive before anybody
         has found out, and the page draws only the half it is given. */
      if (song.credit !== undefined) {
        const credit = song.credit;
        const halves = isPlainObject(credit) ? Object.keys(credit) : [];
        if (!halves.length || halves.some((k) => !['words', 'music'].includes(k) || !isNonEmptyString(credit[k]))) {
          fail(where, `song "${song.id}" has a "credit" that is not a name for "words", "music" or both`);
        }
      }
      const own = decksFile.decks.find((deck) => isPlainObject(deck) && deck.id === song.deck);
      if (!own) fail(where, `song "${song.id}" names a deck "${song.deck}" that is not in the file`);
      else if (own.level !== SONG_LEVEL) fail(where, `song "${song.id}" names deck "${song.deck}", whose level is not "${SONG_LEVEL}"`);

      const words = isPlainObject(song.words) ? song.words : null;
      if (!words) { fail(where, `song "${song.id}" has no "words"`); return; }
      if (!Array.isArray(song.verses) || song.verses.length === 0) {
        fail(where, `song "${song.id}" has no verses`);
        return;
      }
      const sung = new Set();
      song.verses.forEach((verse, j) => {
        const at = `${where} → verses[${j}]`;
        if (!Array.isArray(verse) || verse.length === 0) { fail(at, 'a verse is a list of lines'); return; }
        verse.forEach((line, k) => {
          const row = `${at}[${k}]`;
          if (!isPlainObject(line) || !isNonEmptyString(line.et)) { fail(row, 'a line has no Estonian in "et"'); return; }
          const { et, ...means } = line;
          said(means, row, 'what the line means');
          for (const word of et.match(WORD) || []) {
            const key = word.toLowerCase();
            sung.add(key);
            if (!isPlainObject(words[key])) fail(row, `"${word}" is sung and "words" does not say what it means`);
          }
        });
      });
      for (const [key, word] of Object.entries(words)) {
        const at = `${where} → words.${key}`;
        if (!sung.has(key)) fail(at, `"${key}" is in "words" and no line sings it`);
        if (!isPlainObject(word)) { fail(at, 'must be an object'); continue; }
        if (!isNonEmptyString(word.base)) fail(at, `"${key}" has no "base"`);
        said(word.means, at, `"${key}" means`);
        if (word.note !== undefined) said(word.note, at, `"${key}" note`);
        if (word.deck !== undefined) {
          const has = fronts.get(word.deck);
          if (!has) fail(at, `"${key}" names a deck "${word.deck}" that is not in the file`);
          else if (!has.has(String(word.base).toLowerCase())) {
            fail(at, `"${key}" says "${word.base}" is in "${word.deck}", which has no card of that front`);
          }
        }
      }
    });

    /* The conversations, which are read: an id in the decks' namespace, for
       the reason a lesson's is; a name and a line; `source`, whose sheet it
       is, a name and so never translated; and `scenes`, each an optional
       `ask` — the question put, the Estonian in `et` and what it means — over
       a list of `turns`, each `who` said it and its `lines`, a sentence each,
       the Estonian in `et` and what it means. A turn's `who` is a name or an
       Estonian role word and is never translated either. Nothing in one is
       a card, but every word in one is a press, as a song's is: `talkWords`, one glossary for every
       conversation keyed by the word as it is written, lowercased, says what
       each means, and a conversation's own `words` says it differently for a
       word that means something else there. So a question or a sentence with
       a word neither knows fails, and so does a glossary entry no conversation
       says and an own entry its conversation does not. Where a word is
       taught on the shelf is not written here — tools/decks.mjs finds it.
       See **Conversations, which are read** under **Flashcards** in
       docs/handbook.md. */
    if (decksFile.talks !== undefined && !Array.isArray(decksFile.talks)) {
      fail('data/decks.json', '"talks" must be an array');
    }
    const glossary = isPlainObject(decksFile.talkWords) ? decksFile.talkWords : null;
    if (decksFile.talks !== undefined && !glossary) fail('data/decks.json', '"talkWords" must be an object, the glossary the conversations share');
    const talked = new Set();
    /* One entry of either: the form a dictionary files it under, and what it
       means here; a note where one is owed. */
    const glossed = (word, at, key) => {
      if (!isPlainObject(word)) { fail(at, 'must be an object'); return; }
      if (!isNonEmptyString(word.base)) fail(at, `"${key}" has no "base"`);
      said(word.means, at, `"${key}" means`);
      if (word.note !== undefined) said(word.note, at, `"${key}" note`);
      if (word.deck !== undefined) fail(at, `"${key}" names a deck — tools/decks.mjs finds where a conversation's word is taught`);
    };
    (Array.isArray(decksFile.talks) ? decksFile.talks : []).forEach((talk, i) => {
      const where = `data/decks.json → talks[${i}]`;
      if (!isPlainObject(talk)) { fail(where, 'must be an object'); return; }
      if (!isNonEmptyString(talk.id)) { fail(where, 'has no "id"'); return; }
      if (!SLUG.test(talk.id)) fail(where, `id "${talk.id}" is not a lowercase slug`);
      if (deckIds.has(talk.id)) fail(where, `id "${talk.id}" is already a deck's, a lesson's, a song's or a conversation's`);
      if (RESERVED.has(talk.id)) fail(where, `id "${talk.id}" is reserved — see functions/api/flashcard.js`);
      deckIds.add(talk.id);

      said(talk.name, where, `conversation "${talk.id}" name`);
      said(talk.why, where, `conversation "${talk.id}" why`);
      dated(talk.added, where, `conversation "${talk.id}"`);
      if (talk.source !== undefined && !isNonEmptyString(talk.source)) {
        fail(where, `conversation "${talk.id}" has a "source" that is not a name`);
      }
      if (!Array.isArray(talk.scenes) || talk.scenes.length === 0) {
        fail(where, `conversation "${talk.id}" has no scenes`);
        return;
      }
      tasted(talk.taste, where, `conversation "${talk.id}"`, (taste) =>
        talk.scenes.some((scene) => isPlainObject(scene) && Array.isArray(scene.turns) &&
          scene.turns.some((turn) => {
            /* The opening of a sentence, or of a turn read straight through —
               "Vabandust! Hei! Halloo!" is three sentences and one taste. */
            const lines = turn && Array.isArray(turn.lines) ? turn.lines.map((line) => String(line && line.et || '')) : [];
            return lines.join(' ').indexOf(taste) === 0 || lines.some((et) => et.indexOf(taste) === 0);
          })));
      talk.scenes.forEach((scene, j) => {
        const at = `${where} → scenes[${j}]`;
        if (!isPlainObject(scene)) { fail(at, 'a scene is an object'); return; }
        if (scene.ask !== undefined) {
          if (!isPlainObject(scene.ask) || !isNonEmptyString(scene.ask.et)) {
            fail(at, 'an "ask" has no Estonian in "et"');
          } else {
            const { et, ...means } = scene.ask;
            said(means, at, 'what the question means');
          }
        }
        if (!Array.isArray(scene.turns) || scene.turns.length === 0) { fail(at, 'a scene is a list of turns'); return; }
        scene.turns.forEach((turn, k) => {
          const row = `${at} → turns[${k}]`;
          if (!isPlainObject(turn)) { fail(row, 'a turn is an object'); return; }
          if (!isNonEmptyString(turn.who)) fail(row, 'a turn has no "who"');
          if (!Array.isArray(turn.lines) || turn.lines.length === 0) { fail(row, 'a turn is a list of "lines", a sentence each'); return; }
          turn.lines.forEach((line, m) => {
            const one = `${row} → lines[${m}]`;
            if (!isPlainObject(line) || !isNonEmptyString(line.et)) { fail(one, 'a line has no Estonian in "et"'); return; }
            const { et, ...means } = line;
            said(means, one, 'what the sentence means');
          });
        });
      });
      /* Every word in a question or a sentence is a press, so each has to
         say what it means. */
      const own = talk.words === undefined ? {} : isPlainObject(talk.words) ? talk.words : null;
      if (!own) { fail(where, `conversation "${talk.id}" has "words" that is not an object`); return; }
      const inIt = new Set();
      talk.scenes.forEach((scene, j) => {
        if (!isPlainObject(scene)) return;
        const lines = [['ask', scene.ask]];
        (Array.isArray(scene.turns) ? scene.turns : []).forEach((turn, k) => {
          (turn && Array.isArray(turn.lines) ? turn.lines : []).forEach((line, m) => lines.push([`turns[${k}] → lines[${m}]`, line]));
        });
        for (const [name, line] of lines) {
          if (!isPlainObject(line) || typeof line.et !== 'string') continue;
          for (const word of line.et.match(WORD) || []) {
            const key = word.toLowerCase();
            inIt.add(key);
            talked.add(key);
            if (!isPlainObject(own[key]) && !(glossary && isPlainObject(glossary[key]))) {
              fail(`${where} → scenes[${j}] → ${name}`, `"${word}" is said and neither "talkWords" nor the conversation's "words" says what it means`);
            }
          }
        }
      });
      for (const [key, word] of Object.entries(own)) {
        const at = `${where} → words.${key}`;
        if (!inIt.has(key)) fail(at, `"${key}" is in the conversation's "words" and nobody in it says it`);
        glossed(word, at, key);
      }
    });
    for (const [key, word] of Object.entries(glossary || {})) {
      const at = `data/decks.json → talkWords.${key}`;
      if (!talked.has(key)) fail(at, `"${key}" is in "talkWords" and no conversation says it`);
      glossed(word, at, key);
    }

    /* The news: `news`, each a story from an Estonian newsroom, shortened
       and read sentence by sentence — its headline as it was printed in
       `title`, which is Estonian and never translated, the headline's
       meaning in `name`, a line or two saying what it is about in `why`,
       and `paras`, paragraphs of sentences each `{ et, …pack }`. `source`
       is whose story it is, and is never optional: `name` (the newsroom),
       `date` (the day it was published), `url` (the story, which the page
       links to for the whole of it) and `by` where a byline names somebody.
       As in a conversation, every word is a press: `words` says what each
       means that `talkWords`, the glossary the conversations share, does
       not, keyed the same way, so a word neither knows fails, and so does a
       word in `words` no sentence says. `deck`, as a song's, names the deck
       of `news` level the story's new words are cards in; and a word's
       `deck` says where it is taught, as a song's word's does, and has to
       have a card of that front. See **News, which is read** under
       **Flashcards** in docs/handbook.md. */
    if (decksFile.news !== undefined && !Array.isArray(decksFile.news)) {
      fail('data/decks.json', '"news" must be an array');
    }
    (Array.isArray(decksFile.news) ? decksFile.news : []).forEach((story, i) => {
      const where = `data/decks.json → news[${i}]`;
      if (!isPlainObject(story)) { fail(where, 'must be an object'); return; }
      if (!isNonEmptyString(story.id)) { fail(where, 'has no "id"'); return; }
      if (!SLUG.test(story.id)) fail(where, `id "${story.id}" is not a lowercase slug`);
      if (MINTED.test(story.id)) fail(where, `id "${story.id}" is shaped like a deck somebody wrote — see functions/api/flashcard.js`);
      if (deckIds.has(story.id)) fail(where, `id "${story.id}" is already a deck's, a lesson's, a song's, a conversation's or a story's`);
      if (RESERVED.has(story.id)) fail(where, `id "${story.id}" is reserved — see functions/api/flashcard.js`);
      deckIds.add(story.id);

      if (!isNonEmptyString(story.title)) fail(where, `story "${story.id}" has no "title", the headline in Estonian`);
      said(story.name, where, `story "${story.id}" name`);
      said(story.why, where, `story "${story.id}" why`);
      dated(story.added, where, `story "${story.id}"`);
      const source = story.source;
      if (!isPlainObject(source)) {
        fail(where, `story "${story.id}" has no "source" — every story says whose it is`);
      } else {
        if (!isNonEmptyString(source.name)) fail(where, `story "${story.id}" has a "source" with no "name"`);
        if (!isNonEmptyString(source.url) || !HTTP_URL.test(source.url)) fail(where, `story "${story.id}" has a "source" with no "url" to the story`);
        if (!isNonEmptyString(source.date) || !/^\d{4}-\d{2}-\d{2}$/.test(source.date) || isNaN(Date.parse(source.date))) {
          fail(where, `story "${story.id}" has a "source" whose "date" is not a day like 2026-11-29`);
        }
        if (source.by !== undefined && !isNonEmptyString(source.by)) fail(where, `story "${story.id}" has a "source" whose "by" is not a name`);
      }
      if (story.deck !== undefined) {
        const own = decksFile.decks.find((deck) => isPlainObject(deck) && deck.id === story.deck);
        if (!own) fail(where, `story "${story.id}" names a deck "${story.deck}" that is not in the file`);
        else if (own.level !== NEWS_LEVEL) fail(where, `story "${story.id}" names deck "${story.deck}", whose level is not "${NEWS_LEVEL}"`);
      }
      if (!Array.isArray(story.paras) || story.paras.length === 0) {
        fail(where, `story "${story.id}" has no "paras"`);
        return;
      }
      const inIt = new Set();
      story.paras.forEach((para, j) => {
        const at = `${where} → paras[${j}]`;
        if (!Array.isArray(para) || para.length === 0) { fail(at, 'a paragraph is a list of sentences'); return; }
        para.forEach((line, k) => {
          const one = `${at}[${k}]`;
          if (!isPlainObject(line) || !isNonEmptyString(line.et)) { fail(one, 'a sentence has no Estonian in "et"'); return; }
          const { et, ...means } = line;
          said(means, one, 'what the sentence means');
          for (const word of et.match(WORD) || []) inIt.add(word.toLowerCase());
        });
      });
      const own = story.words === undefined ? {} : isPlainObject(story.words) ? story.words : null;
      if (!own) { fail(where, `story "${story.id}" has "words" that is not an object`); return; }
      for (const key of inIt) {
        if (!isPlainObject(own[key]) && !(glossary && isPlainObject(glossary[key]))) {
          fail(where, `"${key}" is in story "${story.id}" and neither "talkWords" nor the story's "words" says what it means`);
        }
      }
      for (const [key, word] of Object.entries(own)) {
        const at = `${where} → words.${key}`;
        if (!inIt.has(key)) fail(at, `"${key}" is in the story's "words" and no sentence of it says it`);
        if (!isPlainObject(word)) { fail(at, 'must be an object'); continue; }
        const { deck, ...gloss } = word;
        glossed(gloss, at, key);
        if (deck !== undefined) {
          const has = fronts.get(deck);
          if (!has) fail(at, `"${key}" names a deck "${deck}" that is not in the file`);
          else if (!has.has(String(word.base).toLowerCase())) fail(at, `"${key}" says "${word.base}" is in "${deck}", which has no card of that front`);
        }
      }
    });

    /* The questions of Find your level: `level`, each naming a card or a
       lesson's example and nothing of its own but the wrong forms a gap is
       offered with — so a question cannot say something the shelf does not,
       and what it means is already written in three languages. A card is
       asked at the stage its deck is in, which is what makes passing a
       stage's questions mean knowing that stage; a lesson's example is asked
       as grammar. tools/decks.mjs writes them out and functions/api/_level.js
       draws a test from them: LEVEL_DRAW there is how many of each, and a
       stage with fewer than that is a test that cannot be drawn. See **Find
       your level** under **Flashcards** in docs/handbook.md. */
    if (decksFile.level !== undefined && !Array.isArray(decksFile.level)) {
      fail('data/decks.json', '"level" must be an array of questions');
    }
    const asks = Array.isArray(decksFile.level) ? decksFile.level : [];
    const askIds = new Set();
    const perStage = {};
    asks.forEach((ask, i) => {
      const where = `data/decks.json → level[${i}]`;
      if (!isPlainObject(ask)) { fail(where, 'a question must be an object'); return; }
      perStage[ask.stage] = (perStage[ask.stage] || 0) + 1;
      if (ask.lesson !== undefined) {
        if (ask.stage !== 'grammar') fail(where, 'a lesson\'s example is asked at stage "grammar"');
        if (!isNonEmptyString(ask.id) || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(ask.id)) fail(where, '"id" must be a lowercase slug');
        if (askIds.has(ask.id)) fail(where, `id "${ask.id}" is asked twice`);
        askIds.add(ask.id);
        const lesson = (Array.isArray(decksFile.lessons) ? decksFile.lessons : []).find((l) => isPlainObject(l) && l.id === ask.lesson);
        const said = ((lesson && Array.isArray(lesson.body)) ? lesson.body : [])
          .flatMap((block) => (isPlainObject(block) && Array.isArray(block.examples)) ? block.examples : [])
          .some((one) => isPlainObject(one) && one.et === ask.et);
        if (!said) fail(where, `"${ask.et}" is not an example in the lesson "${ask.lesson}"`);
        if (!isNonEmptyString(ask.gap) || String(ask.et || '').split(ask.gap).length !== 2) {
          fail(where, `"gap" must be in the sentence exactly once, so there is one place to leave out`);
        }
        const wrong = Array.isArray(ask.wrong) ? ask.wrong : [];
        if (wrong.length < 2 || !wrong.every(isNonEmptyString) || new Set(wrong.concat(ask.gap)).size !== wrong.length + 1) {
          fail(where, '"wrong" must be at least two forms, each different and none of them the answer');
        }
        return;
      }
      const deck = decksFile.decks.find((d) => isPlainObject(d) && d.id === ask.deck);
      const card = deck && Array.isArray(deck.cards) ? deck.cards.find((c) => isPlainObject(c) && c.id === ask.card) : null;
      if (!card) { fail(where, `no card "${ask.card}" in a deck "${ask.deck}"`); return; }
      if (deck.level !== ask.stage) fail(where, `"${ask.deck}" is a "${deck.level}" deck, asked at stage "${ask.stage}"`);
      const id = ask.deck + '.' + ask.card;
      if (askIds.has(id)) fail(where, `${id} is asked twice`);
      askIds.add(id);
      if (ask.also !== undefined) {
        if (!ask.write) fail(where, '"also" is another way of writing the answer, and only a written question has one');
        if (!Array.isArray(ask.also) || !ask.also.every((one) => isNonEmptyString(one) && one.length <= MAX_SIDE)) {
          fail(where, `"also" must be a list of answers, each at most ${MAX_SIDE} characters`);
        }
      }
    });
    if (asks.length) {
      for (const [stage, n] of Object.entries(LEVEL_DRAW)) {
        if ((perStage[stage] || 0) < n) fail('data/decks.json → level', `a test draws ${n} questions at stage "${stage}" and there are ${perStage[stage] || 0}`);
      }
      for (const stage of Object.keys(perStage)) {
        if (!(stage in LEVEL_DRAW)) fail('data/decks.json → level', `"${stage}" is not a stage a test draws from`);
      }
      /* And three wrong answers to stand beside the right one, which only
         the written-out file can say: they are the neighbours of the card in
         its deck, chosen by tools/decks.mjs. */
      const drawnFile = existsSync(join(DATA, 'decks', 'level.json')) ? readJSON('data/decks/level.json') : [];
      for (const one of Array.isArray(drawnFile) ? drawnFile : []) {
        if (one && one.kind === 'pick' && (!Array.isArray(one.wrong) || one.wrong.length < 3)) {
          fail('data/decks.json → level', `${one.id} has fewer than three wrong answers to pick among — ask it as "write", or ask another card`);
        }
      }
    }
  }
}
/* ---------------------------------------------------------- end FLASHCARDS */

/* The filter row carries two chips that are not types: Discount, which reads
   data/deals.json instead of a place's types, and Saved, which reads the
   places this browser has kept. A taxonomy type claiming either id would
   give the row two chips answering to one name, each filtering the other's
   places out. */
const RESERVED_TYPE_IDS = new Set(['discount', 'saved']);

/* ------------------------------------------------------------ taxonomy.json */

const taxonomy = readJSON('data/taxonomy.json');
const typeIds = new Set();

if (taxonomy !== null) {
  if (!isPlainObject(taxonomy) || !Array.isArray(taxonomy.types)) {
    fail('data/taxonomy.json', 'must be an object with a "types" array');
  } else {
    taxonomy.types.forEach((type, i) => {
      const where = `data/taxonomy.json → types[${i}]`;
      if (!isPlainObject(type)) { fail(where, 'must be an object'); return; }
      if (!isNonEmptyString(type.id)) { fail(where, 'has no "id"'); return; }
      if (!SLUG.test(type.id)) fail(where, `id "${type.id}" is not a lowercase slug`);
      if (typeIds.has(type.id)) fail(where, `id "${type.id}" is used twice`);
      if (RESERVED_TYPE_IDS.has(type.id)) {
        fail(where, `id "${type.id}" is reserved for the filter chip of the same name`);
      }
      typeIds.add(type.id);

      for (const lang of languages) {
        if (!isNonEmptyString(type[lang])) {
          fail(where, `type "${type.id}" has no "${lang}" label`);
        }
      }
      /* `words` is the one key that is not a label: what else somebody types
         when they mean this kind of place, in no language in particular —
         "cappuccino" for Coffee. Both searches on the map and the chat's
         reader match it like a label and nothing ever prints it; see
         **Searching the list** in docs/handbook.md. */
      if ('words' in type && !isNonEmptyString(type.words)) {
        fail(where, `type "${type.id}" has "words" that is not a non-empty string of words joined by "/"`);
      }
      /* `chip` is the other: false keeps a type off the map's chip row while
         it stays a type everywhere else — Tea, which two places carry. Only
         false means anything; leaving it out is the chip. */
      if ('chip' in type && type.chip !== false) {
        fail(where, `type "${type.id}" has "chip" that is not false — leave it out for a chip`);
      }
      for (const key of Object.keys(type)) {
        if (key !== 'id' && key !== 'words' && key !== 'chip' && !languages.includes(key)) {
          warn(where, `type "${type.id}" has an extra key "${key}" that is not a language in ui.json`);
        }
      }
    });
  }
}

/* ---------------------------------------------------------- cuisines.json
 * The directory at /google files each of Google's 1,113 places under the
 * cuisines it looks like it cooks, and says those words in eleven languages. Two
 * files hold the labels and they are meant to be disjoint: taxonomy.json above
 * already says asian, vegan, bakery, coffee, pub and fine-dining for the map's
 * own chips, and this one carries the thirty-nine the export needs on top of
 * them. Copying the six across would be six translations to keep in step with
 * another six, so the page reads both files instead — see label() in
 * assets/venues.js.
 *
 * Which ids exist at all is decided by KITCHENS in functions/api/venues.js, so
 * the three checks here are the three ways the two halves can part company: an
 * id nothing can say, a label nothing can reach, and a name in both files.
 */

const cuisines = readJSON('data/cuisines.json');
const cuisineIds = new Set();

if (cuisines !== null) {
  if (!isPlainObject(cuisines) || !Array.isArray(cuisines.cuisines)) {
    fail('data/cuisines.json', 'must be an object with a "cuisines" array');
  } else {
    cuisines.cuisines.forEach((cuisine, i) => {
      const where = `data/cuisines.json → cuisines[${i}]`;
      if (!isPlainObject(cuisine)) { fail(where, 'must be an object'); return; }
      if (!isNonEmptyString(cuisine.id)) { fail(where, 'has no "id"'); return; }
      if (!SLUG.test(cuisine.id)) fail(where, `id "${cuisine.id}" is not a lowercase slug`);
      if (cuisineIds.has(cuisine.id)) fail(where, `id "${cuisine.id}" is used twice`);
      if (typeIds.has(cuisine.id)) {
        fail(where, `id "${cuisine.id}" is already a type in data/taxonomy.json — the two files hold different ids, and the page reads whichever has one`);
      }
      cuisineIds.add(cuisine.id);

      for (const lang of languages) {
        if (!isNonEmptyString(cuisine[lang])) {
          fail(where, `cuisine "${cuisine.id}" has no "${lang}" label`);
        }
      }
      /* `words`, as on a type: what else somebody types when they mean this
         kitchen, which the find bar and the chat's reader match and nothing
         prints — "vein" and "вино" for Wine bar. */
      if ('words' in cuisine && !isNonEmptyString(cuisine.words)) {
        fail(where, `cuisine "${cuisine.id}" has "words" that is not a non-empty string of words joined by "/"`);
      }
      for (const key of Object.keys(cuisine)) {
        if (key !== 'id' && key !== 'words' && !languages.includes(key)) {
          warn(where, `cuisine "${cuisine.id}" has an extra key "${key}" that is not a language in ui.json`);
        }
      }
    });
  }
}

/* Every id the endpoint can hand the page has to be a word somebody can read,
   and every label has to be an id the endpoint can hand it. A cuisine only one
   side knows about is a chip that says nothing or a translation nobody sees. */
const kitchenIds = new Set(KITCHENS.map(([id]) => id));
for (const id of kitchenIds) {
  if (!cuisineIds.has(id) && !typeIds.has(id)) {
    fail('functions/api/venues.js', `KITCHENS has "${id}", which is in neither data/cuisines.json nor data/taxonomy.json — the directory would have nothing to call it`);
  }
}
for (const id of cuisineIds) {
  if (!kitchenIds.has(id)) {
    fail('data/cuisines.json', `cuisine "${id}" is in no KITCHENS pattern, so nothing can ever be filed under it`);
  }
}

/* And the patterns themselves, against the export they were measured on. A
   word that has stopped matching anything is a line the next person has to
   work out the intent of — the same standard VENUE_TYPES in
   functions/api/_lib.js is held to, and the reason "european" is not in the
   table at all. */
{
  const csv = join(ROOT, 'exports', 'tallinn_restaurants.csv');
  if (existsSync(csv)) {
    const rows = parseCsv(readFileSync(csv, 'utf8'));
    const head = rows[0] || [];
    const at = (name) => head.indexOf(name);
    /* Built by the endpoint's own said(), not by a second copy of it here. One
       pattern in that table asks which column a word came from, so a haystack
       assembled differently would answer this check on a string the site never
       builds. */
    const haystacks = rows.slice(1).map((row) => said({
      category: row[at('category')], cuisine: row[at('cuisine')], tags: row[at('tags')]
    }));

    for (const [id, pattern] of KITCHENS) {
      if (!haystacks.some((text) => pattern.test(text))) {
        fail('functions/api/venues.js', `the KITCHENS pattern for "${id}" matches nothing in the Google Places export any more`);
      }
    }

    /* NAMED reads the name rather than the three columns, so it is held to
       the names: a word that no longer names anything is the same dead line. */
    const names = rows.slice(1).map((row) => String(row[at('name')] || '').toLowerCase());
    for (const [id, pattern] of NAMED) {
      if (!kitchenIds.has(id)) {
        fail('functions/api/venues.js', `NAMED has "${id}", which is not a KITCHENS id — a name could file a place under nothing`);
      }
      if (!names.some((name) => pattern.test(name))) {
        fail('functions/api/venues.js', `the NAMED pattern for "${id}" matches no name in the Google Places export any more`);
      }
    }
  }
}

/* --------------------------------------------------------- restaurants.json */

const places = readJSON('data/restaurants.json');
const seenIds = new Set();
/* Kept so deals.json can be checked against it: the pass pages carry the name
   in the deal rather than downloading the whole map to read one string. */
const placeNames = new Map();
const usedTypes = new Set();

if (places !== null) {
  if (!Array.isArray(places)) {
    fail('data/restaurants.json', 'must be an array of restaurant objects');
  } else {
    if (places.length === 0) warn('data/restaurants.json', 'is empty — the map will have no pins');

    places.forEach((place, i) => {
      const label = isNonEmptyString(place && place.id) ? place.id : `index ${i}`;
      const where = `${label}`;

      if (!isPlainObject(place)) { fail(`data/restaurants.json → index ${i}`, 'must be an object'); return; }

      for (const key of REQUIRED_KEYS) {
        if (!(key in place)) fail(where, `is missing "${key}"`);
      }
      for (const key of Object.keys(place)) {
        if (!KNOWN_KEYS.has(key)) warn(where, `has an unknown key "${key}" — typo?`);
      }

      /* id */
      if (!isNonEmptyString(place.id)) {
        fail(where, '"id" must be a non-empty string');
      } else {
        if (!SLUG.test(place.id)) {
          fail(where, `id "${place.id}" is not a lowercase slug (a-z, 0-9 and single hyphens)`);
        }
        if (seenIds.has(place.id)) fail(where, `id "${place.id}" is used more than once`);
        seenIds.add(place.id);
      }

      /* name, address */
      if (!isNonEmptyString(place.name)) fail(where, '"name" must be a non-empty string');
      else if (isNonEmptyString(place.id)) placeNames.set(place.id, place.name);
      if (!isNonEmptyString(place.address)) fail(where, '"address" must be a non-empty string');

      /* coordinates */
      const { lat, lng } = place;
      if (typeof lat !== 'number' || !Number.isFinite(lat)) {
        fail(where, '"lat" must be a number');
      } else if (lat < BBOX.latMin || lat > BBOX.latMax) {
        fail(where, `lat ${lat} is outside Tallinn (${BBOX.latMin}–${BBOX.latMax}) — lat and lng swapped?`);
      }
      if (typeof lng !== 'number' || !Number.isFinite(lng)) {
        fail(where, '"lng" must be a number');
      } else if (lng < BBOX.lngMin || lng > BBOX.lngMax) {
        fail(where, `lng ${lng} is outside Tallinn (${BBOX.lngMin}–${BBOX.lngMax}) — lat and lng swapped?`);
      }

      /* price — whole bands and the half steps between them: 1, 1.5, ... 4 */
      if (typeof place.price !== 'number' || !Number.isFinite(place.price) ||
          place.price < 1 || place.price > 4 || (place.price * 2) % 1 !== 0) {
        fail(where, `"price" must be 1 to 4 in steps of 0.5, got ${JSON.stringify(place.price)}`);
      }

      /* types */
      if (!Array.isArray(place.types)) {
        fail(where, '"types" must be an array of type ids');
      } else {
        const seenHere = new Set();
        place.types.forEach((id) => {
          if (!isNonEmptyString(id)) { fail(where, 'has an empty value in "types"'); return; }
          if (seenHere.has(id)) warn(where, `lists the type "${id}" twice`);
          seenHere.add(id);
          usedTypes.add(id);
          if (typeIds.size > 0 && !typeIds.has(id)) {
            fail(where, `uses the type "${id}", which is not in data/taxonomy.json`);
          }
        });
      }

      /* blurb */
      if (!isPlainObject(place.blurb)) {
        fail(where, '"blurb" must be an object keyed by language');
      } else {
        const written = languages.filter((lang) => isNonEmptyString(place.blurb[lang]));
        if (written.length === 0) {
          fail(where, '"blurb" has no text in any language');
        } else {
          for (const lang of languages) {
            if (!isNonEmptyString(place.blurb[lang])) warn(where, `blurb has no "${lang}" translation`);
          }
        }
        for (const key of Object.keys(place.blurb)) {
          if (!languages.includes(key)) warn(where, `blurb has an extra language "${key}" that is not in ui.json`);
        }
        for (const lang of written) {
          /* TODO and PLACEHOLDER are matched in caps only, the way anyone
             actually leaves them. Case-insensitive caught "o dia todo", which
             is ordinary Portuguese and not a note to self. */
          if (/\bTODO\b|\bPLACEHOLDER\b/.test(place.blurb[lang]) ||
              /lorem ipsum/i.test(place.blurb[lang])) {
            warn(where, `blurb (${lang}) is still a placeholder`);
          }
        }
        /* House style: no em or en dashes in the prose. They kept creeping in
           and had to be swept out by hand once already. */
        for (const lang of written) {
          if (/[\u2014\u2013]/.test(place.blurb[lang])) {
            warn(where, `blurb (${lang}) contains an em or en dash`);
          }
        }
      }

      /* mustOrder */
      if (!Array.isArray(place.mustOrder)) {
        fail(where, '"mustOrder" must be an array (use [] when there is nothing yet)');
      } else if (place.mustOrder.some((d) => !isNonEmptyString(d))) {
        fail(where, '"mustOrder" has an empty entry');
      }

      /* reel */
      if (typeof place.reel !== 'string') {
        fail(where, '"reel" must be a string ("" when there is no reel yet)');
      } else if (place.reel === '') {
        warn(where, 'has no reel yet');
      } else if (!isReel(place.reel)) {
        fail(where, `reel "${place.reel}" is not a video permalink — expected https://www.instagram.com/reel/SHORTCODE/ or https://www.tiktok.com/@user/video/ID`);
      }

      /* reelSummary — optional, one sentence a person wrote about what the
         reel shows, which the public API hands out as reel_summary. It is the
         only thing anybody's code is told about the video, so it is about a
         video that exists and is never longer than a sentence. */
      if ('reelSummary' in place) {
        if (!isNonEmptyString(place.reelSummary)) fail(where, '"reelSummary" must be a non-empty string, or left out');
        else if (!place.reel) fail(where, 'has a "reelSummary" but no reel for it to describe');
        else if (place.reelSummary.length > 200) fail(where, '"reelSummary" is over 200 characters — one plain sentence');
      }

      /* links — optional: the phrases of the write-up that are links in the
         panel, each an address on this site. The write-up itself stays plain
         text, since it is read in a dozen places that draw no links, so a
         phrase that is not in the write-up it was written for is a link
         nobody will ever see, and that is the mistake this is here to catch. */
      if ('links' in place) {
        if (!Array.isArray(place.links) || !place.links.length) {
          fail(where, '"links" must be a non-empty array, or left out');
        } else {
          place.links.forEach((link, n) => {
            const at = `links[${n}]`;
            if (!link || typeof link !== 'object') { fail(where, `${at} must be an object with "href" and "text"`); return; }
            if (typeof link.href !== 'string' || !/^\/(?!\/)/.test(link.href)) {
              fail(where, `${at}.href must be an address on this site, starting with one "/"`);
            }
            const blurbs = place.blurb && typeof place.blurb === 'object' ? place.blurb : {};
            if (typeof link.text === 'string') {
              if (!link.text.trim()) fail(where, `${at}.text is empty`);
              else for (const lang of Object.keys(blurbs)) {
                if (isNonEmptyString(blurbs[lang]) && !blurbs[lang].includes(link.text)) {
                  fail(where, `${at}.text "${link.text}" is not in the ${lang} write-up`);
                }
              }
            } else if (link.text && typeof link.text === 'object') {
              for (const lang of Object.keys(link.text)) {
                if (!languages.includes(lang)) fail(where, `${at}.text has unknown language "${lang}"`);
                else if (!isNonEmptyString(link.text[lang])) fail(where, `${at}.text.${lang} is empty`);
                else if (!isNonEmptyString(blurbs[lang]) || !blurbs[lang].includes(link.text[lang])) {
                  fail(where, `${at}.text.${lang} "${link.text[lang]}" is not in the ${lang} write-up`);
                }
              }
              for (const lang of Object.keys(blurbs)) {
                if (isNonEmptyString(blurbs[lang]) && !(lang in link.text)) {
                  warn(where, `${at}.text has no ${lang}, so that write-up carries no link`);
                }
              }
            } else {
              fail(where, `${at}.text must be a string, or an object by language`);
            }
          });
        }
      }

      /* photos */
      if (!Array.isArray(place.photos)) {
        fail(where, '"photos" must be an array of filenames');
      } else if (isNonEmptyString(place.id)) {
        place.photos.forEach((file) => {
          if (!isNonEmptyString(file)) { fail(where, 'has an empty entry in "photos"'); return; }
          if (!PHOTO_FILE.test(file)) {
            fail(where, `photo "${file}" should be a bare filename such as 01.webp, with no folders in it`);
            return;
          }
          const abs = join(PHOTOS, place.id, file);
          if (!existsSync(abs)) fail(where, `photo "${file}" is listed but photos/${place.id}/${file} does not exist`);
        });
      }

      /* website — optional; "" and a missing key both mean "no website" */
      if ('website' in place && place.website !== '') {
        if (!isNonEmptyString(place.website) || !HTTP_URL.test(place.website)) {
          fail(where, '"website" must be a full http(s) URL, or "" / the key left out');
        }
      }

      /* phone — optional; "" and a missing key both mean "no number", and the
         panel drops the Call button rather than showing a dead one. */
      if ('phone' in place && place.phone !== '') {
        if (!isNonEmptyString(place.phone) || !PHONE.test(place.phone)) {
          fail(where, `"phone" must look like +372 661 0180, or be "" / the key left out, got ${JSON.stringify(place.phone)}`);
        }
      } else if (!place.closed) {
        warn(where, 'has no "phone", so there is nothing to call');
      }

      /* added — the day this place first appeared in this file — and
         updated — the day an edit on admin.html last gave it new
         photographs. Together they order New on the map on /discover
         (newsDay() in assets/discover.js), which is the one thing that reads
         either. Both optional: the dates on the older places were read out of
         this repo's git history, and a place nobody has re-photographed has
         no `updated`. Held to being real dates when they are there. */
      for (const key of ['added', 'updated']) {
        if (key in place && (!isNonEmptyString(place[key]) || !/^\d{4}-\d{2}-\d{2}$/.test(place[key]))) {
          fail(where, `"${key}" must look like 2026-08-25, got ${JSON.stringify(place[key])}`);
        }
      }
      if (place.updated && place.added && place.updated < place.added) {
        fail(where, `"updated" (${place.updated}) is before "added" (${place.added})`);
      }

      /* visited — optional, but must be a real month when present */
      if ('visited' in place) {
        if (!isNonEmptyString(place.visited) || !MONTH.test(place.visited)) {
          fail(where, `"visited" must look like 2026-02 or be left out entirely, got ${JSON.stringify(place.visited)}`);
        }
      } else if (place.reel) {
        warn(where, 'has a video but no "visited" month');
      }

      /* closed — false, true, or "temporary". Two kinds of shut door, and
         the string is the one that is meant to go away again: the pin keeps
         its colour, the flag says so, and the admin page's Google tab is
         what raises and lowers it. See **Close a place instead of deleting
         it** in docs/handbook.md. */
      if (typeof place.closed !== 'boolean' && place.closed !== 'temporary') {
        fail(where, '"closed" must be true, false or "temporary"');
      }
    });
  }
}

/* ---------------------------------------------------------------- deals.json
   Optional. Missing, empty, or full of switched-off entries all mean the same
   thing to the site: no place shows a discount. What is checked here is that
   an entry which IS switched on cannot be half-finished — a deal pointing at
   a place that does not exist, or with no words to show a guest, would reach
   the till before anyone noticed.

   The keys are not secrets. They ship in a public file on a static site and
   anyone can read them; the hourly rotation is what does the work. See the
   README before treating one as though it were private.

   A deal may carry a roll — { base, spread, step } — instead of one rate,
   and then its offer line writes {rate} where the number goes: the pass
   pages fill in the rate that was drawn and the map the run it could be.
   The three numbers are held to a run that stays inside 1–99 and to a
   spread that is a whole number of steps, so the code that walks the run
   never has to think about either; the staff page lists one code per rate,
   which is why a long run is warned about.

   A deal's id is a place on the map, or Google's key for a place the map has
   no write-up of — a market that gives members something off is somewhere
   the site sends people without being somewhere it vouches for. Such a key
   is in no file here, only in google_venues, so it is held to the shape of
   one and its name is taken on trust: see "A discount at a place that is
   not on the map" in the README.

   A deal may also carry a student rate — { rate, offer } — paid instead of
   the offer to an account whose users.student_until has not passed, a date
   the owner sets in the database by hand. Its code signs that rate the way a roll's does, so
   it is one second code an hour beside the deal's own, and it is held apart
   from a roll: a run of rates and a rate that depends on who you are would
   need a staff page nobody could read down.

   And a deal may name the languages it is shown in — "langs": ["az"] — for
   an offer meant for the people who read the site in one of them. The map
   and the guest's deal.html leave the deal off in every other language; the
   staff and verify pages are the restaurant's and work in any. */

const DEAL_KEYS = new Set(['id', 'name', 'live', 'key', 'offer', 'terms', 'from', 'until', 'roll', 'student', 'langs']);
const DEAL_KEY_CHARS = /^[0-9A-HJKMNP-TV-Z]{16,64}$/;
const ROLL_KEYS = ['base', 'spread', 'step'];
const ROLL_MAX_RATES = 12;
const RATE_SLOT = '{rate}';
const DAY = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
/* The shape googleSpot() in functions/index.js opens a ?spot= by, and
   functions/api/pass.js admits: capitals, which no slug has. */
const GOOGLE_KEY = /^[A-Za-z0-9_-]{16,128}$/;

const dealsPath = join(DATA, 'deals.json');
const deals = existsSync(dealsPath) ? readJSON('data/deals.json') : [];
const seenDeals = new Set();
const seenKeys = new Set();

if (deals !== null && !Array.isArray(deals)) {
  fail('data/deals.json', 'the top level must be an array');
} else if (Array.isArray(deals)) {
  deals.forEach((deal, i) => {
    const where = `data/deals.json[${i}]`;
    if (!isPlainObject(deal)) { fail(where, 'must be an object'); return; }

    for (const key of Object.keys(deal)) {
      if (!DEAL_KEYS.has(key)) warn(where, `unknown key "${key}"`);
    }

    const google = isNonEmptyString(deal.id) && GOOGLE_KEY.test(deal.id) && /[A-Z]/.test(deal.id);
    if (!isNonEmptyString(deal.id) || !(SLUG.test(deal.id) || google)) {
      fail(where, '"id" must be a place\'s slug from restaurants.json, or a Google key');
    } else {
      if (seenDeals.has(deal.id)) fail(where, `duplicate deal for "${deal.id}"`);
      seenDeals.add(deal.id);
      /* A slug is the join to restaurants.json, and a deal for a place that
         is not on the map, and is not Google's either, can never be opened
         from it. */
      if (!google && seenIds.size && !seenIds.has(deal.id)) {
        fail(where, `"${deal.id}" is not a place in restaurants.json`);
      }
    }

    /* The restaurant's name, copied from restaurants.json so that deal.html,
       verify.html and staff.html never have to load it. Copied data goes
       stale, so this is the check that stops it: rename a place on the map
       and CI says so here rather than a guest finding the old name over the
       QR code. */
    if (!isNonEmptyString(deal.name)) {
      fail(where, '"name" must be the restaurant\'s name, copied from restaurants.json or google_venues');
    } else if (placeNames.has(deal.id) && placeNames.get(deal.id) !== deal.name) {
      fail(where, `"name" is "${deal.name}" but restaurants.json calls this place "${placeNames.get(deal.id)}"`);
    }

    if (typeof deal.live !== 'boolean') {
      fail(where, '"live" must be true or false — leave it false until the restaurant has agreed');
    }

    if (!isNonEmptyString(deal.key) || !DEAL_KEY_CHARS.test(deal.key)) {
      fail(where, '"key" must be 16 to 64 characters from the code alphabet (0-9 A-Z, no I L O U)');
    } else if (seenKeys.has(deal.key)) {
      /* Two places sharing a key means either one verifies the other's
         codes, which is the one way this can go quietly wrong. */
      fail(where, 'two deals share a key — every place needs its own');
    } else {
      seenKeys.add(deal.key);
    }

    for (const field of ['offer', 'terms']) {
      if (deal[field] === undefined) continue;
      if (!isPlainObject(deal[field])) { fail(where, `"${field}" must be an object of translations`); continue; }
      for (const lang of Object.keys(deal[field])) {
        if (!languages.includes(lang)) fail(where, `"${field}" has unknown language "${lang}"`);
        else if (!isNonEmptyString(deal[field][lang])) fail(where, `"${field}.${lang}" is empty`);
      }
    }

    const rolled = deal.roll !== undefined;
    if (rolled) {
      const roll = deal.roll;
      if (!isPlainObject(roll)) {
        fail(where, '"roll" must be an object like { "base": 15, "spread": 10, "step": 5 }');
      } else {
        for (const key of Object.keys(roll)) {
          if (!ROLL_KEYS.includes(key)) warn(where, `unknown key "roll.${key}"`);
        }
        const whole = ROLL_KEYS.every((key) => Number.isInteger(roll[key]));
        if (!whole) {
          fail(where, '"roll" needs whole numbers for "base", "spread" and "step"');
        } else if (roll.step < 1 || roll.spread < roll.step || roll.spread % roll.step !== 0) {
          /* A spread smaller than the step is a fixed rate wearing a roll, and
             one that is not a whole number of steps would land the top and
             bottom of the run off the step everything else is on. */
          fail(where, '"roll.spread" must be a whole number of "roll.step"s, and at least one');
        } else if (roll.base - roll.spread < 1 || roll.base + roll.spread > 99) {
          fail(where, `"roll" runs from ${roll.base - roll.spread}% to ${roll.base + roll.spread}% — every rate has to be between 1 and 99`);
        } else if (roll.spread / roll.step * 2 + 1 > ROLL_MAX_RATES) {
          warn(where, `"roll" has ${roll.spread / roll.step * 2 + 1} rates, and the counter's screen lists a code for each of them`);
        }
      }
    }

    if (deal.student !== undefined) {
      const student = deal.student;
      if (!isPlainObject(student)) {
        fail(where, '"student" must be an object like { "rate": 25, "offer": { "en": "25% off for students" } }');
      } else {
        for (const key of Object.keys(student)) {
          if (key !== 'rate' && key !== 'offer') warn(where, `unknown key "student.${key}"`);
        }
        if (!Number.isInteger(student.rate) || student.rate < 1 || student.rate > 99) {
          fail(where, '"student.rate" must be a whole number between 1 and 99');
        }
        if (rolled) fail(where, 'a deal has a "roll" or a "student" rate, not both');
        if (!isPlainObject(student.offer) || !isNonEmptyString(student.offer.en)) {
          fail(where, '"student.offer" needs at least "en" — it is the line a student and the waiter read');
        } else {
          for (const lang of Object.keys(student.offer)) {
            if (!languages.includes(lang)) fail(where, `"student.offer" has unknown language "${lang}"`);
            else if (!isNonEmptyString(student.offer[lang])) fail(where, `"student.offer.${lang}" is empty`);
          }
          if (deal.live === true) {
            for (const lang of languages) {
              if (!isNonEmptyString(student.offer[lang])) warn(where, `live deal has no "student.offer" in ${lang}`);
            }
          }
        }
      }
    }

    /* The number in the offer line is the rate, so a rolled deal's line has
       to leave room for whichever one is drawn, and a fixed deal's must not
       print a placeholder nothing will fill. */
    if (isPlainObject(deal.offer)) {
      for (const lang of Object.keys(deal.offer)) {
        const has = typeof deal.offer[lang] === 'string' && deal.offer[lang].includes(RATE_SLOT);
        if (rolled && !has) fail(where, `"offer.${lang}" needs ${RATE_SLOT} where the drawn rate goes, since this deal has a roll`);
        if (!rolled && has) fail(where, `"offer.${lang}" writes ${RATE_SLOT}, which only a deal with a "roll" fills in`);
      }
    }

    if (deal.langs !== undefined) {
      if (!Array.isArray(deal.langs) || !deal.langs.length) {
        fail(where, '"langs" must be a list of language codes like ["az"], or left out to show the deal in every language');
      } else {
        for (const lang of deal.langs) {
          if (!languages.includes(lang)) fail(where, `"langs" has unknown language "${lang}"`);
          else if (deal.live === true && !(isPlainObject(deal.offer) && isNonEmptyString(deal.offer[lang]))) {
            fail(where, `"langs" shows the deal in ${lang}, which has no "offer" line`);
          }
        }
      }
    }

    for (const field of ['from', 'until']) {
      if (deal[field] === undefined) continue;
      if (!isNonEmptyString(deal[field]) || !DAY.test(deal[field])) {
        fail(where, `"${field}" must be a date like 2026-09-01`);
      }
    }
    if (deal.from && deal.until && DAY.test(deal.from) && DAY.test(deal.until) && deal.from > deal.until) {
      fail(where, '"from" is after "until", so the deal can never run');
    }

    /* A live deal is about to be shown to a stranger, so it is held to more
       than a dormant one: it needs words, and it needs them in English at
       minimum, which is what every page falls back to. */
    if (deal.live === true) {
      if (!isPlainObject(deal.offer) || !isNonEmptyString(deal.offer.en)) {
        fail(where, 'a live deal needs "offer.en" — that is the line the guest and the waiter both read');
      }
      for (const lang of languages) {
        if (isPlainObject(deal.offer) && !isNonEmptyString(deal.offer[lang])) {
          warn(where, `live deal has no "offer" in ${lang}`);
        }
      }
      if (deal.until && DAY.test(deal.until) && deal.until < todayStamp()) {
        warn(where, `is live but finished on ${deal.until}`);
      }
    }
  });
}

function todayStamp() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/* -------------------------------------------------------------- stories.json
   Optional, and empty most of the time: a story is up for a day and then it
   is not. What is checked is that one which IS live can actually be watched —
   the video is in the repo, the clock reads forwards, and the link it carries
   goes somewhere that exists. A story is on screen for six seconds with no
   way back to it, so there is no version of "the reader will work it out".

   Times are Tallinn wall clock, "2026-09-14T21:00", because that is the clock
   the person writing the file and the person watching the video are both
   reading. assets/app.js turns them into instants, and tools/clock.mjs works
   out the window an entry stands for: "from" plus 36 hours unless "until"
   says otherwise. */

const STORY_KEYS = new Set(['id', 'live', 'video', 'photo', 'seconds', 'poster', 'from', 'until', 'caption', 'spot', 'link', 'linkLabel']);
const STAMP = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T([01][0-9]|2[0-3]):[0-5][0-9]$/;
const VIDEO_FILE = /^[A-Za-z0-9._-]+\.(mp4|webm|mov|m4v)$/i;
/* Two ceilings on a story file, and only one of them is negotiable. Cloudflare
   Pages refuses to serve anything over 25 MB at all, so that is a failure;
   stories/README.md asks for eight, because a phone on a tram gives up long
   before a file that size arrives, and that is worth saying rather than
   stopping for. */
const PAGES_LIMIT = 25 * 1024 * 1024;
const STORY_BUDGET = 8 * 1024 * 1024;
const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;
const POSTER_FILE = /^[A-Za-z0-9._-]+\.(webp|jpg|jpeg|png|avif)$/i;
/* Where an explicitly written "until" stops being a story. Two days is what
   the README has always said is the most anyone will wait, and the default
   window is a day and a half, so this only ever fires on a deliberate one. */
const LONG_WINDOW_MS = 48 * HOUR_MS;

const STORIES = join(ROOT, 'stories');
const storiesPath = join(DATA, 'stories.json');
const stories = existsSync(storiesPath) ? readJSON('data/stories.json') : [];
const seenStories = new Set();
const usedStoryFiles = new Set();

if (stories !== null && !Array.isArray(stories)) {
  fail('data/stories.json', 'the top level must be an array');
} else if (Array.isArray(stories)) {
  stories.forEach((story, i) => {
    const where = `data/stories.json[${i}]`;
    if (!isPlainObject(story)) { fail(where, 'must be an object'); return; }

    for (const key of Object.keys(story)) {
      if (!STORY_KEYS.has(key)) warn(where, `unknown key "${key}"`);
    }

    if (!isNonEmptyString(story.id) || !SLUG.test(story.id)) {
      fail(where, '"id" must be a lowercase slug');
    } else if (seenStories.has(story.id)) {
      /* Watched is remembered per id, so two stories sharing one would each
         mark the other as seen and the ring would go grey a story early. */
      fail(where, `duplicate story id "${story.id}"`);
    } else {
      seenStories.add(story.id);
    }

    if (typeof story.live !== 'boolean') {
      fail(where, '"live" must be true or false');
    }

    /* A story is one thing or the other. Both would be two stories filed as
       one, and the viewer would have to pick — which is a decision nobody
       writing the file meant to hand it. */
    if (story.video !== undefined && story.photo !== undefined) {
      fail(where, 'a story is either a "video" or a "photo", not both');
    } else if (story.video === undefined && story.photo === undefined) {
      fail(where, 'a story needs a "video" or a "photo"');
    }

    if (story.video !== undefined) {
      if (!isNonEmptyString(story.video) || !VIDEO_FILE.test(story.video)) {
        fail(where, '"video" must be a filename inside stories/, such as "kokomo-brunch.mp4"');
      } else {
        usedStoryFiles.add(story.video);
        const file = join(STORIES, story.video);
        if (!existsSync(file)) {
          fail(where, `"stories/${story.video}" is not in the repo`);
        } else {
          /* A story posted from a phone lands in whatever that browser could
             write, and .github/workflows/story-media.yml converts it within a
             minute or two. So this says what is wrong rather than stopping:
             the story is watchable by most of the people looking at it in the
             meantime, and by all of them shortly after. */
          if (/\.(mov|m4v)$/i.test(story.video)) {
            warn(where, `"${story.video}" is a QuickTime file — story-media.yml re-wraps it as .mp4, or run the ffmpeg line in stories/README.md`);
          } else if (/\.webm$/i.test(story.video)) {
            warn(where, `"${story.video}" is a WebM, which Safari will not play — story-media.yml converts it to .mp4`);
          }
          const bytes = statSync(file).size;
          if (bytes > PAGES_LIMIT) {
            fail(where, `"stories/${story.video}" is ${mb(bytes)} — Cloudflare Pages refuses to serve a file over ${mb(PAGES_LIMIT)}`);
          } else if (bytes > STORY_BUDGET) {
            warn(where, `"stories/${story.video}" is ${mb(bytes)} — stories/README.md asks for under ${mb(STORY_BUDGET)}`);
          }
        }
      }
    }

    if (story.photo !== undefined) {
      if (!isNonEmptyString(story.photo) || !POSTER_FILE.test(story.photo)) {
        fail(where, '"photo" must be an image filename inside stories/, such as "kokomo-window.webp"');
      } else {
        usedStoryFiles.add(story.photo);
        if (!existsSync(join(STORIES, story.photo))) {
          fail(where, `"stories/${story.photo}" is not in the repo`);
        }
      }
    }

    /* Seconds are what a photograph has instead of a length, so they mean
       nothing next to a video, and a photograph nobody can read in the time
       given is worse than no photograph. */
    if (story.seconds !== undefined) {
      if (typeof story.seconds !== 'number' || !isFinite(story.seconds)
          || story.seconds < 2 || story.seconds > 20) {
        fail(where, '"seconds" must be a number between 2 and 20');
      } else if (story.video !== undefined) {
        warn(where, '"seconds" does nothing on a video — the file already has a length');
      }
    }

    if (story.poster !== undefined) {
      if (!isNonEmptyString(story.poster) || !POSTER_FILE.test(story.poster)) {
        fail(where, '"poster" must be an image filename inside stories/');
      } else {
        usedStoryFiles.add(story.poster);
        if (!existsSync(join(STORIES, story.poster))) {
          fail(where, `"stories/${story.poster}" is not in the repo`);
        }
        if (story.photo !== undefined) {
          warn(where, '"poster" does nothing on a photo story — the photo is already the picture');
        }
      }
    }

    for (const field of ['from', 'until']) {
      if (story[field] === undefined) continue;
      if (!isNonEmptyString(story[field]) || !STAMP.test(story[field])) {
        fail(where, `"${field}" must be a Tallinn date and time like 2026-09-14T21:00`);
      }
    }
    /* The countdown is the point: a story is a thing that goes away, so it has
       to be possible to say when. It rarely has to be written down, though —
       "from" and the 36 hours every story gets is the usual way to say it, and
       the only one that survives being scheduled a week out and forgotten. */
    const window = storyWindow(story);
    if (!window.until) {
      fail(where, '"from" or "until" is required — without one of them nothing knows when the story goes away');
    } else if (window.from && window.fromMs >= window.untilMs) {
      fail(where, '"from" is not before "until", so the story can never be up');
    } else if (window.explicit && window.from && window.untilMs - window.fromMs > LONG_WINDOW_MS) {
      const hours = Math.round((window.untilMs - window.fromMs) / HOUR_MS);
      warn(where, `stands for ${hours} hours — a story gets ${STORY_HOURS}, and past two days nobody is hurrying. Leave "until" out for the default, or make it a "reel" on the place.`);
    }

    for (const field of ['caption', 'linkLabel']) {
      if (story[field] === undefined) continue;
      if (!isPlainObject(story[field])) { fail(where, `"${field}" must be an object of translations`); continue; }
      for (const lang of Object.keys(story[field])) {
        if (!languages.includes(lang)) fail(where, `"${field}" has unknown language "${lang}"`);
        else if (!isNonEmptyString(story[field][lang])) fail(where, `"${field}.${lang}" is empty`);
      }
    }

    /* One link, and one only. Two would put two buttons' worth of intent
       behind one, and whichever the code picked would be a surprise. */
    if (story.spot !== undefined && story.link !== undefined) {
      fail(where, 'a story carries either "spot" or "link", not both');
    }
    if (story.spot !== undefined) {
      if (!isNonEmptyString(story.spot) || !SLUG.test(story.spot)) {
        fail(where, '"spot" must be a place id from restaurants.json');
      } else if (seenIds.size && !seenIds.has(story.spot)) {
        fail(where, `"${story.spot}" is not a place in restaurants.json`);
      }
    }
    if (story.link !== undefined && (!isNonEmptyString(story.link) || !HTTP_URL.test(story.link))) {
      fail(where, '"link" must be a full http(s) address');
    }

    /* A live story is on somebody's screen right now, so it is held to more
       than a draft: it needs to still be running, and to say something in
       English at minimum, which is what every language falls back to. */
    if (story.live === true) {
      if (window.until && window.untilMs <= Date.now()) {
        warn(where, `is live but ran out on ${window.until.replace('T', ' ')} — \`node tools/stories.mjs --tick\` files it away`);
      }
      if (isPlainObject(story.caption) && !isNonEmptyString(story.caption.en)) {
        warn(where, 'has a caption but none in English, which is the fallback every language uses');
      }
    }
  });
}

if (existsSync(STORIES)) {
  for (const entry of readdirSync(STORIES)) {
    if (entry === 'README.md') continue;
    if (statSync(join(STORIES, entry)).isDirectory()) {
      warn('stories/', `"${entry}/" is a folder — stories are single files named in data/stories.json`);
    } else if (!usedStoryFiles.has(entry)) {
      /* Not a failure: a video can sit in the repo for a day before its entry
         goes live. It is worth saying, because a story nobody wrote an entry
         for is a story nobody can watch. */
      warn('stories/', `"${entry}" is not named by any story in data/stories.json`);
    }
  }
}

/* ----------------------------------------------------------------- blog.json
   The posts at /blog — one per thing this site does, what it does and why it
   does it that way. A flat file the page reads whole; there is no endpoint
   and nothing here reaches a database.

   Two things are worth failing a build over. An id is in the address of a
   post, so a duplicate one is two posts answering to the same link and a
   malformed one is a link that cannot be typed. And a post is prose in a
   language block, so a block in a language data/ui.json does not speak is
   words nobody on this site can ever be shown — the language switch only
   offers the ten, and the page has no other way to reach an eleventh.

   What is deliberately NOT checked is the thing ui.json is held to: a post
   does not need all eleven languages. It is several hundred words of somebody's
   writing, the same as a story's caption or a place's blurb, and those have
   always been written in the languages they have been written in. English is
   required because it is what the page falls back to, and a reader whose
   language a post is not in is told so in their own. See "The blog" in
   docs/handbook.md. */

const BLOG_KEYS = new Set(['id', 'date', 'link', 'title', 'standfirst', 'clip', 'body']);
const BLOG_SAID = ['title', 'standfirst', 'body'];

/* The four files one clip is: the looping picture and its first frame, in
   each of the two styles. tools/blogclips.mjs draws all four from one scene
   in clips/scenes/, and a post that says it has a clip and does not is a
   broken image on a page nobody would think to check. */
const CLIP_FILES = (id) => [`${id}.png`, `${id}-still.png`, `${id}-green.png`, `${id}-green-still.png`];
/* What a clip should not weigh. They come in near two hundred kilobytes; a
   megabyte means a scene that moves something enormous on every frame, or the
   dirty-rectangle arithmetic in the tool quietly failing, and both are worth
   being told about. */
const CLIP_BUDGET = 600 * 1024;

const CLIPS_DIR = join(ROOT, 'clips');
const usedClipFiles = new Set();

/* The one piece of markup a post may carry: [words](/path), drawn as a link
   by assets/blog.js and by functions/blog.js, which both refuse anything that
   does not start with a single slash. So that is held here as a failure
   rather than left to vanish into plain brackets on the page — and a link to
   a place on the map, ?spot=<id>, is held to a place that is on it and open,
   since a post sending somebody to a closed place is sending them to a card
   that says so. A list's address cannot be checked from here: lists live in
   the database. */
const BLOG_LINK = /\[([^\]]+)\]\(([^)]*)\)/g;
const openSpots = new Set((Array.isArray(places) ? places : [])
  .filter((p) => p && !p.closed).map((p) => p.id));

function blogLinks(where, lang, para) {
  for (const [, words, href] of para.matchAll(BLOG_LINK)) {
    if (!/^\/(?!\/)\S*$/.test(href)) {
      fail(where, `"body" in ${lang} links "${words}" to "${href}", which is not a path on this site`);
      continue;
    }
    const spot = new URL(href, 'https://x').searchParams.get('spot');
    if (spot !== null && !openSpots.has(spot)) {
      fail(where, `"body" in ${lang} links "${words}" to ?spot=${spot}, which is not an open place in data/restaurants.json`);
    }
  }
}

const blogPath = join(DATA, 'blog.json');
const blog = existsSync(blogPath) ? readJSON('data/blog.json') : [];
const seenPosts = new Set();

if (blog !== null && !Array.isArray(blog)) {
  fail('data/blog.json', 'the top level must be an array');
} else if (Array.isArray(blog)) {
  const today = todayStamp();

  blog.forEach((post, i) => {
    const where = `data/blog.json[${i}]`;
    if (!isPlainObject(post)) { fail(where, 'must be an object'); return; }

    for (const key of Object.keys(post)) {
      if (!BLOG_KEYS.has(key)) warn(where, `unknown key "${key}"`);
    }

    if (!isNonEmptyString(post.id) || !SLUG.test(post.id)) {
      fail(where, '"id" must be a lowercase slug — it is what ?post= names');
    } else if (seenPosts.has(post.id)) {
      fail(where, `duplicate post id "${post.id}" — two posts cannot share one address`);
    } else {
      seenPosts.add(post.id);
    }

    if (!isNonEmptyString(post.date) || !DAY.test(post.date)) {
      fail(where, '"date" must be a day, such as "2026-03-07"');
    } else if (post.date > today) {
      /* Every post is drawn, so a date after today is a post claiming to have
         been written tomorrow. Scheduling one is a story's job, not a post's. */
      fail(where, `"date" is ${post.date}, which is after today — every post on the page is drawn`);
    }

    /* An address on this site. The button at the foot of a post is "go and
       try it", and what it is offering to try is here. */
    if (post.link !== undefined && (!isNonEmptyString(post.link) || post.link[0] !== '/')) {
      fail(where, '"link" must be a path on this site, such as "/lists"');
    }

    /* The clip, when there is one: the sentence that says what it shows, and
       the four files it is. The sentence is what a reader who cannot see the
       picture is left with, so it is held to the same English-at-minimum rule
       the rest of the post is. */
    if (post.clip !== undefined) {
      if (!isPlainObject(post.clip)) {
        fail(where, '"clip" must be an object keyed by language, saying what the clip shows');
      } else {
        for (const lang of Object.keys(post.clip)) {
          if (!languages.includes(lang)) {
            fail(where, `"clip" is written in "${lang}", which data/ui.json does not speak`);
          } else if (!isNonEmptyString(post.clip[lang])) {
            fail(where, `"clip" in ${lang} must be a sentence — it is the alt on the picture`);
          }
        }
        if (!isNonEmptyString(post.clip.en)) {
          fail(where, '"clip" has no English, which is what every language falls back to');
        }
      }

      if (isNonEmptyString(post.id)) {
        for (const file of CLIP_FILES(post.id)) {
          usedClipFiles.add(file);
          const path = join(CLIPS_DIR, file);
          if (!existsSync(path)) {
            fail(where, `says it has a clip but "clips/${file}" is not in the repo — run \`node tools/blogclips.mjs --only ${post.id}\``);
          } else if (statSync(path).size > CLIP_BUDGET) {
            warn(where, `"clips/${file}" is ${mb(statSync(path).size)}, which is heavier than a clip should be`);
          }
        }
      }
    }

    /* The three things a post says, and they agree on their languages: a
       title in Estonian over paragraphs in English is a post that looks
       translated and is not. */
    const spoken = new Map();

    for (const field of BLOG_SAID) {
      const said = post[field];
      if (!isPlainObject(said)) {
        fail(where, `"${field}" must be an object keyed by language`);
        continue;
      }

      const langs = Object.keys(said);
      if (langs.length === 0) fail(where, `"${field}" says nothing in any language`);

      for (const lang of langs) {
        if (!languages.includes(lang)) {
          fail(where, `"${field}" is written in "${lang}", which data/ui.json does not speak`);
        }

        const value = said[lang];
        if (field === 'body') {
          if (!Array.isArray(value) || value.length === 0) {
            fail(where, `"body" in ${lang} must be an array of paragraphs`);
          } else if (!value.every(isNonEmptyString)) {
            fail(where, `"body" in ${lang} has a paragraph that is not text`);
          } else {
            for (const para of value) blogLinks(where, lang, para);
          }
        } else if (!isNonEmptyString(value)) {
          fail(where, `"${field}" in ${lang} must be a sentence`);
        }
      }

      spoken.set(field, new Set(langs));
    }

    if (spoken.size === BLOG_SAID.length) {
      for (const lang of spoken.get('title')) {
        const short = BLOG_SAID.filter((field) => !spoken.get(field).has(lang));
        if (short.length > 0) {
          fail(where, `is in ${lang} but its ${short.join(' and ')} ${short.length === 1 ? 'is' : 'are'} not`);
        }
      }

      for (const field of BLOG_SAID) {
        if (!spoken.get(field).has('en')) {
          fail(where, `"${field}" has no English, which is what every language falls back to`);
        }
      }
    }
  });
}

/* The other way round: a picture in clips/ that no post names, and a scene
   that no post is. Neither fails — a scene can be written before the post it
   illustrates — but both are worth saying, because a clip nobody draws is
   bytes being served to nobody. */
if (existsSync(CLIPS_DIR)) {
  for (const entry of readdirSync(CLIPS_DIR)) {
    if (entry === 'scenes' || entry === 'README.md') continue;
    if (!usedClipFiles.has(entry)) {
      warn('clips/', `"${entry}" is not named by any post in data/blog.json`);
    }
  }

  const scenes = join(CLIPS_DIR, 'scenes');
  if (existsSync(scenes)) {
    for (const entry of readdirSync(scenes)) {
      if (!entry.endsWith('.html')) continue;
      const id = entry.replace(/\.html$/, '');
      if (!seenPosts.has(id)) {
        warn('clips/scenes/', `"${entry}" is a scene for no post in data/blog.json`);
      }
    }
  }
}

/* ----------------------------------------------- privacy.json, rattatee.json
   The two pages written out of a file of prose, one language per address:
   the privacy policy at /privacy, which functions/privacy.js writes, and
   Rattatee's page at /rattatee, which functions/rattatee.js does. Unlike a
   blog post each is held to every language the site speaks. The policy is
   the page that says what the site keeps about the person reading it, and a
   reader sent to the English because their own was never written is a reader
   the policy did not speak to; the app's page is written to be found in every
   one of them, and an address whose words are English is not. So every piece
   is a string in all of them — the policy's `translated` may be empty in
   English alone, which is the version that counts and needs no note — and
   every section's paragraphs come in the same number in each, so no language
   is a paragraph short. A link in a paragraph goes to this site or to https,
   the two shapes prose() in functions/_shell.js makes a link of. */
function proseFile(name, route, pieces, reserved, more) {
  const where = 'data/' + name;
  const LINKED = /\[[^\]]+\]\(([^)\s]*)\)/g;
  let doc = null;
  try { doc = JSON.parse(readFileSync(join(ROOT, 'data', name), 'utf8')); } catch (e) {
    fail(where, `is missing or is not JSON — ${route} would answer with an empty page`);
    return;
  }
  const whole = (pack, at, emptyEnglish) => {
    for (const lang of languages) {
      const s = pack && pack[lang];
      if (typeof s !== 'string' || (!s && !(emptyEnglish && lang === 'en'))) fail(where, `${at} has no ${lang}`);
    }
  };
  const linked = (text, at, lang) => {
    for (const m of String(text).matchAll(LINKED)) {
      if (!/^(\/(?!\/)|https:\/\/)/.test(m[1])) fail(where, `${at} in ${lang} links to "${m[1]}", which is neither a path on this site nor https`);
    }
  };
  for (const [key, emptyEnglish] of pieces) whole(doc[key], key, emptyEnglish);
  const ids = new Set();
  for (const section of Array.isArray(doc.sections) ? doc.sections : []) {
    const at = 'section "' + (section && section.id) + '"';
    if (!section || !/^[a-z][a-z0-9-]*$/.test(section.id || '') || reserved.includes(section.id) || ids.has(section.id)) fail(where, `${at} has a missing, malformed or repeated id`);
    ids.add(section && section.id);
    whole(section && section.title, at + ' title');
    const english = section && section.body && section.body.en;
    for (const lang of languages) {
      const paras = section && section.body && section.body[lang];
      if (!Array.isArray(paras) || !paras.length || paras.some((p) => typeof p !== 'string' || !p)) {
        fail(where, `${at} body has no ${lang}`);
      } else if (Array.isArray(english) && paras.length !== english.length) {
        fail(where, `${at} body in ${lang} has ${paras.length} paragraphs where English has ${english.length}`);
      } else {
        for (const p of paras) linked(p, at, lang);
      }
    }
  }
  if (!ids.size) fail(where, 'has no sections');
  more(doc, where, whole, linked);
}

proseFile('privacy.json', '/privacy',
  [['title'], ['lead'], ['updatedLabel'], ['translated', true], ['contents']], ['contents'],
  (policy, where) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(policy.updated || '')) fail(where, '"updated" is not a YYYY-MM-DD date');
    for (const lang of languages) {
      if (typeof (policy.updatedLabel || {})[lang] === 'string' && !policy.updatedLabel[lang].includes('{date}')) {
        fail(where, `updatedLabel in ${lang} has no {date}`);
      }
    }
  });

/* The app's page also answers questions, each its question and its answer
   in every language, which functions/rattatee.js writes into the page and
   again as an FAQPage. Their card is #questions, so no section takes it. And
   it shows the app's screenshots, each a file in assets/rattatee/ that has to
   be there and a line saying what it shows, in every language, for a reader
   who cannot see it and for a search for pictures. */
proseFile('rattatee.json', '/rattatee',
  [['title'], ['description'], ['eyebrow'], ['lead'], ['store'], ['note'], ['questionsTitle']], ['questions'],
  (doc, where, whole, linked) => {
    const files = new Set();
    for (const shot of Array.isArray(doc.shots) ? doc.shots : []) {
      const at = 'screenshot "' + (shot && shot.file) + '"';
      if (!shot || !/^[a-z0-9-]+\.webp$/.test(shot.file || '') || files.has(shot.file)) fail(where, `${at} is missing, not a .webp named in lowercase, or named twice`);
      else if (!existsSync(join(ROOT, 'assets', 'rattatee', shot.file))) fail(where, `${at} is not in assets/rattatee/ — the page would show a broken picture`);
      files.add(shot && shot.file);
      whole(shot && shot.alt, at + ' alt');
    }
    if (!files.size) fail(where, 'has no screenshots');
    const ids = new Set();
    for (const q of Array.isArray(doc.questions) ? doc.questions : []) {
      const at = 'question "' + (q && q.id) + '"';
      if (!q || !/^[a-z][a-z0-9-]*$/.test(q.id || '') || ids.has(q.id)) fail(where, `${at} has a missing, malformed or repeated id`);
      ids.add(q && q.id);
      whole(q && q.q, at);
      whole(q && q.a, at + ' answer');
      for (const lang of languages) if (q && q.a && typeof q.a[lang] === 'string') linked(q.a[lang], at, lang);
    }
    if (!ids.size) fail(where, 'has no questions');
  });

/* ---------------------------------------------------- azeri/data/guide/*.json
   The home and the guide on /azeri: Home, Estonia, Studying and Estonian, a
   file to a tab, which /api/azeri answers in one of four languages. It is
   written by hand, and what goes wrong by hand is a sentence added in three
   languages and forgotten in the fourth — the route would then answer it in
   English to somebody reading Azerbaijani, and nothing would say so. So
   every piece of text is held to all four, or is a plain string where it is
   a name that is the same in each; every topic has a body to open, each
   block of it one of the kinds guideIn() in functions/api/azeri.js
   translates, and whole — a table a cell for every head, a ladder's bars on
   levels it has; and every address out is https, since they are the offices
   a reader is sent to, or a path on this site where a row leads to the
   flashcards. The home is the guide's shape with its sentence and its
   sections besides, and its topics are questions: no line under the name,
   and links into the corner itself — so an address of the corner has to
   name a tab it has, and a topic that tab has, or the answer would open on
   nothing. TABS and GUIDE_LANGS are functions/api/azeri.js's; CORNER_TABS
   is the page's own, TABS in assets/azeri.js. */
{
  const GUIDE_TABS = ['home', 'estonia', 'study', 'estonian'];
  const CORNER_TABS = ['home', 'films', 'estonia', 'study', 'estonian', 'food'];
  const GUIDE_LANGS = ['az', 'en', 'ru', 'et'];
  const HTTPS_URL = /^https:\/\/[^\s]+$/;
  const SITE_PATH = /^\/[a-z][^\s]*$/;
  const GUIDE_BLOCKS = ['p', 'head', 'steps', 'list', 'table', 'facts', 'ladder', 'rows'];
  const guides = new Map();
  for (const tab of GUIDE_TABS) {
    try { guides.set(tab, JSON.parse(readFileSync(join(ROOT, 'azeri', 'data', 'guide', `${tab}.json`), 'utf8'))); } catch (e) {
      fail(`azeri/data/guide/${tab}.json`, 'is missing or is not JSON — the tab would say it is not answering');
    }
  }
  /* An address of the corner, /azeri?tab=estonia&topic=housing: a tab the
     page has, and where it names a topic, one that tab's file has. */
  const inCorner = (url) => {
    const at = new URL(url, 'https://tallinntastebuds.ee');
    const tab = at.searchParams.get('tab') || 'home';
    const topic = at.searchParams.get('topic');
    if (!CORNER_TABS.includes(tab)) return false;
    if (!topic) return true;
    const guide = guides.get(tab);
    return !!guide && Array.isArray(guide.topics) && guide.topics.some((t) => t && t.id === topic);
  };
  for (const [tab, guide] of guides) {
    const where = `azeri/data/guide/${tab}.json`;
    const home = tab === 'home';
    const said = (text, at, plainToo) => {
      if (plainToo && isNonEmptyString(text)) return;
      for (const lang of GUIDE_LANGS) {
        if (!isPlainObject(text) || !isNonEmptyString(text[lang])) fail(where, `${at} has no ${lang}`);
      }
    };
    const linked = (url, at) => {
      if (typeof url !== 'string' || !HTTPS_URL.test(url)) fail(where, `${at} is not an https address`);
    };
    if (guide.tab !== tab) fail(where, `"tab" is ${JSON.stringify(guide.tab)}, not the file's own name`);
    if (!MONTH.test(guide.checked || '')) fail(where, '"checked" is not a YYYY-MM month');
    if (home) {
      /* The sentence saying who the corner is for: not drawn in the page
         since 2026-11-21, and still the description a search shows,
         through functions/azeri.js. */
      said(guide.say, '"say"');
      const sections = Array.isArray(guide.sections) ? guide.sections : [];
      if (!sections.length) fail(where, 'has no "sections" — the home is what says what is in the corner');
      sections.forEach((section, i) => {
        if (!isPlainObject(section) || !CORNER_TABS.includes(section.tab) || section.tab === 'home') {
          fail(where, `section ${i + 1} is not one of the corner's other tabs, ${CORNER_TABS.slice(1).join(', ')}`);
          return;
        }
        said(section.line, `section ${section.tab}: line`);
        for (const lang of GUIDE_LANGS) {
          const line = isPlainObject(section.line) && section.line[lang];
          if (isNonEmptyString(line) && line.split('{tab}').length !== 2) {
            fail(where, `section ${section.tab}: line in ${lang} does not name {tab} exactly once — the tab's name is the link in it`);
          }
        }
      });
    }
    if (!Array.isArray(guide.topics) || !guide.topics.length) { fail(where, 'has no topics'); continue; }
    const seen = new Set();
    guide.topics.forEach((topic, n) => {
      const at = `topic ${topic && topic.id ? topic.id : n}`;
      if (!isPlainObject(topic) || !SLUG.test(topic.id || '')) { fail(where, `${at} has no slug for an id`); return; }
      if (seen.has(topic.id)) fail(where, `${at} is there twice`);
      seen.add(topic.id);
      said(topic.name, `${at}: name`, true);
      if (!home) said(topic.covers, `${at}: covers`);
      else if (topic.covers !== undefined) fail(where, `${at} is a question and has a "covers" line, which the home does not draw`);
      if (topic.level !== undefined) said(topic.level, `${at}: level`, true);
      if (topic.url !== undefined) linked(topic.url, `${at}: url`);
      if (!Array.isArray(topic.body) || !topic.body.length) { fail(where, `${at} has no body to open`); return; }
      topic.body.forEach((block, b) => {
        const here = `${at}: block ${b + 1}`;
        const kinds = isPlainObject(block) ? Object.keys(block) : [];
        const kind = kinds[0];
        const value = isPlainObject(block) ? block[kind] : undefined;
        if (kinds.length !== 1 || !GUIDE_BLOCKS.includes(kind)) {
          fail(where, `${here} is not one of ${GUIDE_BLOCKS.join(', ')}, under one key`);
          return;
        }
        const many = (what) => {
          if (Array.isArray(value) && value.length) return true;
          fail(where, `${here} is a ${kind} with no ${what}`);
          return false;
        };
        if (kind === 'p' || kind === 'head') { said(value, here); return; }
        if (kind === 'steps' || kind === 'list') {
          if (!many('items')) return;
          value.forEach((item, i) => {
            if (!isPlainObject(item)) { fail(where, `${here}, item ${i + 1} is not an object`); return; }
            if (item.b !== undefined) said(item.b, `${here}, item ${i + 1}: b`, true);
            said(item.t, `${here}, item ${i + 1}: t`);
            if (item.url !== undefined) linked(item.url, `${here}, item ${i + 1}: url`);
          });
          return;
        }
        if (kind === 'facts') {
          if (!many('facts')) return;
          value.forEach((f, i) => {
            said(f && f.k, `${here}, fact ${i + 1}: k`);
            said(f && f.v, `${here}, fact ${i + 1}: v`);
          });
          return;
        }
        if (kind === 'rows') {
          if (!many('rows')) return;
          value.forEach((r, i) => {
            said(r && r.name, `${here}, row ${i + 1}: name`);
            said(r && r.why, `${here}, row ${i + 1}: why`);
            if (!r || typeof r.url !== 'string' || !(HTTPS_URL.test(r.url) || SITE_PATH.test(r.url))) {
              fail(where, `${here}, row ${i + 1} leads nowhere: its url is neither https nor a path on this site`);
            }
          });
          return;
        }
        if (kind === 'table') {
          const heads = isPlainObject(value) ? value.heads : null;
          const rows = isPlainObject(value) ? value.rows : null;
          if (!Array.isArray(heads) || !heads.length || !Array.isArray(rows) || !rows.length) {
            fail(where, `${here} is a table without heads or rows`);
            return;
          }
          heads.forEach((h, i) => said(h, `${here}, head ${i + 1}`, true));
          rows.forEach((row, r) => {
            if (!Array.isArray(row) || row.length !== heads.length) {
              fail(where, `${here}, row ${r + 1} has not one cell for each of the ${heads.length} heads`);
              return;
            }
            row.forEach((cell, c) => said(cell, `${here}, row ${r + 1}, cell ${c + 1}`, true));
          });
          return;
        }
        /* The ladder: every level it names is one of its own, a bar runs
           forward, and the washed column is a level that is there. */
        const levels = isPlainObject(value) && Array.isArray(value.levels) ? value.levels : [];
        if (!levels.length || !levels.every(isNonEmptyString) || new Set(levels).size !== levels.length) {
          fail(where, `${here} is a ladder without its levels, each once`);
          return;
        }
        const known = (l) => levels.includes(l);
        if (!known(value.mark)) fail(where, `${here}: mark ${JSON.stringify(value.mark)} is not one of its levels`);
        said(value.note, `${here}: note`);
        if (!Array.isArray(value.rows) || !value.rows.length) { fail(where, `${here} is a ladder with no rows`); return; }
        value.rows.forEach((r, i) => {
          const row = `${here}, row ${i + 1}`;
          if (!isPlainObject(r)) { fail(where, `${row} is not an object`); return; }
          said(r.name, `${row}: name`, true);
          const span = Array.isArray(r.span) && r.span.length === 2 && r.span.every(known)
            && levels.indexOf(r.span[0]) <= levels.indexOf(r.span[1]);
          const dots = Array.isArray(r.dots) && r.dots.length > 0 && r.dots.every(known);
          if ((r.span !== undefined) === (r.dots !== undefined) || !(span || dots)) {
            fail(where, `${row} needs a span of two of its levels, in order, or dots at levels it has — one, not both`);
          }
        });
      });
      if (!Array.isArray(topic.links)) { fail(where, `${at} has no "links", which may be empty but is always there`); return; }
      if (home && topic.links.length !== 1) fail(where, `${at} is a question with ${topic.links.length} links, not the one its answer ends in`);
      topic.links.forEach((link, i) => {
        if (!isPlainObject(link)) { fail(where, `${at}: link ${i + 1} is not an object`); return; }
        said(link.name, `${at}: link ${i + 1}: name`, true);
        if (!home) { linked(link.url, `${at}: link ${i + 1}`); return; }
        if (typeof link.url !== 'string' || !SITE_PATH.test(link.url)) fail(where, `${at}: link ${i + 1} is not a path on this site`);
        else if (link.url.startsWith('/azeri?') && !inCorner(link.url)) fail(where, `${at}: link ${i + 1}, ${link.url}, names a tab or a topic the corner does not have`);
      });
    });
  }
}

/* --------------------------------------------------------------- places.json
   The catalogue a list draws from: the map, plus whatever came out of
   data/places.csv. Generated by tools/places.mjs and never edited by hand, so
   most of what is checked here is that it is still what that tool would write.

   The rest is the part that cannot be re-derived. A catalogue id gets written
   into somebody's list, in a database this script cannot see, so the two
   things worth failing a build over are an id that is not a usable id and two
   places answering to the same one — either of which would put a sentence
   somebody wrote against the wrong restaurant. */

const catalogue = readJSON('data/places.json');
const catalogueIds = new Set();

if (catalogue !== null) {
  if (!Array.isArray(catalogue)) {
    fail('data/places.json', 'must be an array of places');
  } else {
    catalogue.forEach((place, i) => {
      const where = `data/places.json → [${i}]`;
      if (!isPlainObject(place)) { fail(where, 'must be an object'); return; }
      if (!isNonEmptyString(place.id)) { fail(where, 'has no "id"'); return; }
      if (!SLUG.test(place.id)) fail(where, `id "${place.id}" is not a lowercase slug`);
      if (catalogueIds.has(place.id)) {
        fail(where, `id "${place.id}" is used twice — a list item pointing at it could not say which place it meant`);
      }
      catalogueIds.add(place.id);
      if (!isNonEmptyString(place.name)) fail(where, `"${place.id}" has no name`);

      /* Coordinates are optional here, unlike on the map: a place somebody
         exported from Google with no pin still belongs in the catalogue, it
         just cannot be put on one. Present, they have to be real. */
      const pinned = place.lat !== undefined || place.lng !== undefined;
      if (pinned) {
        if (typeof place.lat !== 'number' || typeof place.lng !== 'number') {
          fail(where, `"${place.id}" has one coordinate without the other, or a non-number`);
        }
      }
    });

    /* Every place on the map has to be in the catalogue, or a list could not
       hold one — which would be the odd result of a feature built on top of
       the map not being able to name anything on it. */
    for (const id of seenIds) {
      if (!catalogueIds.has(id)) {
        fail('data/places.json', `"${id}" is on the map but not in the catalogue — run \`node tools/places.mjs\``);
      }
    }
  }
}

/* ------------------------------------------------------------ serves.json
   What somebody who ate there says a place serves, for any place in the
   city: the search finds a row by these words and nothing prints them —
   **What a place serves** in docs/handbook.md. Keyed by the id the roll gives the
   row, so an entry for a place that is on neither half is a line that can
   never be found by, and the usual way to get one is a typo in the id. The
   `name` is for whoever reads the file and is held to nothing. */
{
  const serves = readJSON('data/serves.json');
  const where = 'data/serves.json';
  if (!isPlainObject(serves) || !Array.isArray(serves.places)) {
    fail(where, 'must be an object with a "places" array');
  } else {
    const known = new Set(Array.isArray(places) ? places.map((place) => place && place.id) : []);
    const csv = join(ROOT, 'exports', 'tallinn_restaurants.csv');
    if (existsSync(csv)) {
      const rows = parseCsv(readFileSync(csv, 'utf8'));
      const at = (rows[0] || []).indexOf('place_id');
      for (const row of rows.slice(1)) known.add(row[at]);
    }
    const seen = new Set();
    serves.places.forEach((entry, i) => {
      const at = `${where} → places[${i}]`;
      if (!isPlainObject(entry) || !isNonEmptyString(entry.id)) { fail(at, 'needs an "id"'); return; }
      if (seen.has(entry.id)) fail(at, `"${entry.id}" is listed twice`);
      seen.add(entry.id);
      if (!known.has(entry.id)) fail(at, `"${entry.id}" is neither a place on the map nor a place_id in the Google export`);
      const words = entry.serves;
      if (!Array.isArray(words) || !words.length) { fail(at, `"${entry.id}" needs a "serves" array with a word in it`); return; }
      words.forEach((word) => {
        if (!isNonEmptyString(word) || word !== word.toLowerCase().trim().replace(/\s+/g, ' ')) {
          fail(at, `"${entry.id}" serves ${JSON.stringify(word)}, which is not a plain lowercase word or phrase`);
        }
      });
      if (new Set(words).size !== words.length) fail(at, `"${entry.id}" serves the same thing twice`);
    });
  }
}

/* ------------------------------------------------------- google-venues.sql
   db/google-venues.sql is what loads the 1,113-venue Google Places export into
   D1, and it is generated from exports/tallinn_restaurants.csv. A deploy where
   the export moved and the SQL did not would be a database holding last
   month's Tallinn, so the two are checked against each other here the same way
   the asset stamps are. */

if (staleGoogleVenues()) {
  fail('db/google-venues.sql', 'is not what tools/googlevenues.mjs would write from exports/tallinn_restaurants.csv — run `node tools/googlevenues.mjs` and commit the result');
}

/* And the six lists Google wrote, which are the same export ordered — so a
   refresh of the export moves them too, and a deploy where the lists say
   last month's top ten is the same fault as the table above saying last
   month's Tallinn. */
if (staleGoogleLists()) {
  fail('db/google-lists.sql', 'is not what tools/googlelists.mjs would write from exports/tallinn_restaurants.csv — run `node tools/googlelists.mjs` and commit the result');
}

/* And the glyph each of the six wears, which tools/googlelists.mjs writes into
   the `pin` column. A word that is not one of the markers reaches D1 as a
   pin no page can draw, and every reader falls back to the default — the
   quietest way for the six to go back to looking alike, and the one the
   staleness check above cannot see, because the file would be exactly what
   the tool writes. */
for (const list of GOOGLE_LISTS) {
  if (!PIN_GLYPHS.includes(list.pin)) {
    fail('tools/googlelists.mjs', `dresses ${list.id} in "${list.pin}", which is not one of the markers in functions/api/_pins.js`);
  }
}

/* And what those lists say in eleven languages. assets/googlewords.js looks each
   list up by its id and each place's category by a key, and a list or a
   category it has no word for prints in English on every page — quietly, in
   a site that is otherwise read in ten. functions/_googlewords.js is the same
   table for the page as served, written out a second time because a Function
   cannot import a classic script, and a list it has no key for is a page
   served in English at every address. The languages agreeing with each
   other is checked above; this is the words agreeing with the lists. */
{
  const en = isPlainObject(ui.en) ? ui.en : {};
  for (const file of ['assets/googlewords.js', 'functions/_googlewords.js']) {
    const words = existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : '';
    for (const list of GOOGLE_LISTS) {
      const m = words.match(new RegExp(`'${list.id}': '([A-Za-z]+)'`));
      if (!m) fail(file, `has no title key for the list ${list.id}, so it prints in English on every page`);
      else if (!(m[1] in en)) fail(file, `looks the title of ${list.id} up under "${m[1]}", which data/ui.json does not have`);
    }
  }
  try {
    for (const list of buildGoogleLists().lists) {
      for (const place of list.places) {
        const key = 'gcat' + place.category.replace(/[^A-Za-z]/g, '');
        if (!(key in en)) fail('data/ui.json', `has no "${key}" for Google's category "${place.category}", which ${list.title} carries — add it in all eleven languages`);
      }
    }
  } catch (e) { /* the stale check above says why */ }
}

/* And the other cities — Tartu, Narva, Pärnu — which are kept in city_venues
   and read by nothing on the site. The same fault as google-venues.sql above
   if the file and the exports drift, and no file at all is right while no
   city has an export yet. */
if (staleCityVenues()) {
  fail('db/city-venues.sql', 'is not what tools/cityvenues.mjs would write from exports/<city>_restaurants.csv — run `node tools/cityvenues.mjs` and commit the result');
}

/* And the ground every list on /lists is drawn on, which is the same export
   again — about eleven hundred coordinates and nothing else. A refresh that
   moved the export and not this leaves the directory drawing last month's
   city under this month's lists: quieter than a stale table, because the
   panel still looks like a panel, and so worth the same check. */
if (staleCity()) {
  fail('data/city.json', 'is not what tools/city.mjs would write from exports/tallinn_restaurants.csv — run `node tools/city.mjs` and commit the result');
}

/* And that it is current. data/places.csv is the file that actually changes,
   and a deploy where it has moved and this has not would show a picker that
   disagrees with what the API will accept. */
if (staleCatalogue()) {
  fail('data/places.json', 'is not what tools/places.mjs would write from data/restaurants.json and data/places.csv — run `node tools/places.mjs` and commit the result');
}

/* And the map's own copies of the two files it used to fetch whole: each
   language's strings and write-ups in a file of its own, and the places
   without their write-ups. A string or a blurb changed without these
   rewritten is a map still printing yesterday's, in every language but none
   of the checks above, so this is what notices. */
for (const path of staleLanguages()) {
  fail(path, 'is not what tools/languages.mjs would write from data/ui.json and data/restaurants.json — run `node tools/languages.mjs` and commit the result');
}

/* And the flashcards' decks, one file each: the index the shelf is drawn
   from, a file per deck, lesson and song, and the list of what the voice may
   say, which is what the Functions read instead of data/decks.json whole. A
   deck added to the source and not written out is a deck the shelf never
   shows, in none of the checks above, so this is what notices. */
for (const path of staleDecks()) {
  fail(path, 'is not what tools/decks.mjs would write from data/decks.json — run `node tools/decks.mjs` and commit the result');
}

/* -------------------------------------------------- taxonomy / photo sweeps */

for (const id of typeIds) {
  if (!usedTypes.has(id)) warn('data/taxonomy.json', `type "${id}" is not used by any place`);
}

if (existsSync(PHOTOS)) {
  for (const entry of readdirSync(PHOTOS)) {
    const abs = join(PHOTOS, entry);
    if (!statSync(abs).isDirectory()) continue;
    if (!seenIds.has(entry)) {
      warn('photos/', `folder "${entry}/" has no matching restaurant id in restaurants.json`);
    }
  }
}

/* --------------------------------------------------------------- schema.json
   Only checked for being parseable — it is documentation for your editor,
   not something this script enforces at runtime. */

readJSON('data/schema.json');

/* --------------------------------------------------------- wrangler.toml
   The preview deployments and the live site must not share a database. What
   keeps them apart is four lines of wrangler.toml, and the failure mode if
   those four lines are ever wrong is silent: a save pressed on a preview URL
   while checking a change lands in the live counts and there is nothing in
   the row to say it was not real. Nobody notices for weeks.

   So it is checked here, on every push, with the same weight as bad data.
   Not a parse of the whole TOML — this file has no dependencies and is not
   going to grow a TOML parser for four keys — but the two environment blocks
   are found, and what matters about them is read out of each:

     - both exist, so neither environment is falling back to the top level;
     - they name different database ids, which is the whole point;
     - each says which environment it is, because functions/api/_lib.js
       compares that against the database's own stamp at runtime and a
       missing one turns that check off.

   The top level is not checked for a database id, because Pages only reads
   it for `wrangler pages dev`. */

const WRANGLER = 'wrangler.toml';
const wrangler = (() => {
  const abs = join(ROOT, WRANGLER);
  if (!existsSync(abs)) { fail(WRANGLER, 'file is missing'); return ''; }
  try {
    return readFileSync(abs, 'utf8');
  } catch (err) {
    fail(WRANGLER, `could not be read (${err.message})`);
    return '';
  }
})();

if (wrangler) {
  /* Everything from a [[env.<name>....]] or [env.<name>....] header up to the
     next header, so a value is only ever read out of the block it is in. */
  const sectionsFor = (env) => {
    const out = [];
    const header = new RegExp(`^\\[\\[?env\\.${env}\\.[^\\]]+\\]\\]?\\s*$`);
    let inside = false;
    for (const line of wrangler.split(/\r?\n/)) {
      if (/^\s*\[/.test(line)) inside = header.test(line.trim());
      if (inside) out.push(line);
    }
    return out.join('\n');
  };

  const valueIn = (text, key) => {
    const m = text.match(new RegExp(`^\\s*${key}\\s*=\\s*"([^"]*)"`, 'm'));
    return m ? m[1] : '';
  };

  const seen = {};
  for (const env of ['preview', 'production']) {
    const where = `${WRANGLER} → [env.${env}]`;
    const text = sectionsFor(env);
    if (!text) {
      fail(where, `has no configuration at all — Pages would hand ${env} deployments the top-level bindings, which is how the two environments end up sharing one database`);
      continue;
    }

    const id = valueIn(text, 'database_id');
    const name = valueIn(text, 'database_name');
    if (!id) fail(where, 'declares no D1 database_id');
    if (!name) fail(where, 'declares no D1 database_name');
    seen[env] = { id, name };

    /* Non-inheritable keys are all-or-nothing per environment in Pages: an
       environment that overrides the binding and forgets the vars gets no
       vars at all, not the top-level ones. */
    const declared = valueIn(text, 'ENVIRONMENT');
    if (!declared) {
      fail(where, 'sets no ENVIRONMENT var — functions/api/_lib.js compares it against the database\'s own stamp, and without it a database bound to the wrong environment goes unnoticed');
    } else if (declared !== env) {
      fail(where, `says ENVIRONMENT = "${declared}"`);
    }
  }

  if (seen.preview && seen.production) {
    if (seen.preview.id && seen.preview.id === seen.production.id) {
      fail(WRANGLER, `preview and production are bound to the same database (${seen.production.id}) — every save pressed on a preview URL would land in the live counts`);
    }
    if (seen.preview.name && seen.preview.name === seen.production.name) {
      fail(WRANGLER, `preview and production name the same database ("${seen.production.name}")`);
    }
  }
}

/* ------------------------------------------------------ security headers
   functions/_security.js is what functions/_middleware.js puts on every answer
   a Function gives; `_headers` has to say the same under `/*` for the files
   the asset server gives without ever asking a Function. Two copies of a list
   neither can read from the other, so the check is here: every header in
   SECURITY stands in the `/*` block, with the same value. */
{
  const where = '_headers';
  const text = readFileSync(join(ROOT, '_headers'), 'utf8');
  const block = {};
  let inAll = false;
  for (const line of text.split('\n')) {
    if (/^\S/.test(line) && !line.startsWith('#')) { inAll = line.trim() === '/*'; continue; }
    const hit = inAll && /^\s+([A-Za-z-]+):\s*(.*)$/.exec(line);
    if (hit) block[hit[1].toLowerCase()] = hit[2].trim();
  }
  for (const [name, value] of Object.entries(SECURITY)) {
    const said = block[name.toLowerCase()];
    if (said === undefined) fail(where, `the /* block has no ${name} — functions/_security.js puts it on every Function's answer, so the files the asset server gives would go without it`);
    else if (said !== value) fail(where, `the /* block says ${name}: ${said}, where functions/_security.js says ${value}`);
  }

  /* And the map's cache rule, which the same file spells for the static page
     and functions/_shell.js spells again for the copy functions/index.js
     keeps in the colo: the route hands the browser REVALIDATE whatever
     `_headers` says, so the two had better say the same, or the page would
     cache one way when the route answers and another when it hands the
     request back. */
  const rules = {};
  let at = '';
  for (const line of text.split('\n')) {
    if (/^\S/.test(line) && !line.startsWith('#')) { at = line.trim(); continue; }
    const hit = at && /^\s+Cache-Control:\s*(.*)$/i.exec(line);
    if (hit) rules[at] = hit[1].trim();
  }
  for (const path of ['/', '/index.html']) {
    if (rules[path] === undefined) fail(where, `${path} has no Cache-Control — functions/index.js tells the browser ${REVALIDATE}, and the static page would say nothing`);
    else if (rules[path] !== REVALIDATE) fail(where, `${path} says Cache-Control: ${rules[path]}, where REVALIDATE in functions/_shell.js says ${REVALIDATE}`);
  }
}

/* -------------------------------------------------------- the design rules
   Two of the rules in the README's "The design rules" are mechanical, so they
   are checked here rather than left to be noticed in review.

   Everything else on that list is about judgement — a second filled button on
   a card, a step that should have been its own view — and a linter that could
   tell those from the legitimate cases would be a larger program than this
   site. */

/* 1. A string the site asks for that is in no language at all.

   The cross-language check above catches a key that one language has and
   another has not. This catches the other half: markup carrying a data-i18n
   key, or a script calling t('key'), for a string nobody ever wrote. Both
   show a visitor the key itself, which is the one failure mode of this
   system that looks like a bug in the page rather than a missing word. */

const I18N_ATTRS = ['data-i18n', 'data-i18n-aria-label', 'data-i18n-placeholder', 'data-i18n-title'];
const KEY_SHAPE = /^[a-z][A-Za-z0-9]*$/;

if (ui !== null && isPlainObject(ui)) {
  const known = new Set();
  for (const lang of Object.keys(ui)) {
    if (isPlainObject(ui[lang])) for (const key of Object.keys(ui[lang])) known.add(key);
  }

  /* The root's pages and the owner's pages under admin/. */
  const ADMIN_PAGES = join(ROOT, 'admin');
  const pages = readdirSync(ROOT).filter((f) => f.endsWith('.html'))
    .concat(existsSync(ADMIN_PAGES)
      ? readdirSync(ADMIN_PAGES).filter((f) => f.endsWith('.html')).map((f) => 'admin/' + f)
      : []);
  for (const page of pages) {
    const text = readFileSync(join(ROOT, page), 'utf8');
    for (const attr of I18N_ATTRS) {
      const re = new RegExp(attr + '="([^"]+)"', 'g');
      let hit;
      while ((hit = re.exec(text)) !== null) {
        if (!known.has(hit[1])) fail(page, `asks for the string "${hit[1]}", which is in no language of data/ui.json`);
      }
    }
  }

  const ASSETS = join(ROOT, 'assets');
  const scripts = existsSync(ASSETS) ? readdirSync(ASSETS).filter((f) => f.endsWith('.js')) : [];
  for (const script of scripts) {
    /* Comparisons first: `t(out.error === 'capped' ? 'saveCapped' : …)` holds
       a string that is a value being tested and not a string id. */
    const text = readFileSync(join(ASSETS, script), 'utf8').replace(/[!=]==?\s*'[^']*'/g, '');
    const calls = text.match(/\bt\([^)]*\)/g) || [];
    for (const call of calls) {
      for (const lit of call.match(/'[^']*'/g) || []) {
        const key = lit.slice(1, -1);
        /* Only things shaped like a key. A t() call can hold a fallback or a
           separator, and neither is a missing string. */
        if (!KEY_SHAPE.test(key) || known.has(key)) continue;
        fail(`assets/${script}`, `calls t('${key}'), which is in no language of data/ui.json`);
      }
    }
  }
}

/* 1b. The pin tables, which are written out twice.

   functions/api/_pins.js holds the ids because the server is what decides
   whether the two strings a list wants to store are real; assets/pins.js
   holds the same ids plus the emoji each one draws, because the browser is
   what draws them. Neither can import the other — one is ESM on the Workers
   runtime and the other is ES5 served raw — so this is what keeps them the
   same table.

   And the labels with them. The picker builds its keys — pinKey('flame') is
   'pinFlame' — so the scanner above cannot see a single one of the forty, and
   a marker nobody had translated would reach a visitor as the word "pinFlame"
   on a swatch. The list is here, so they are checked the way a literal would
   have been. The five kinds of place are deliberately not checked for labels:
   nothing prints their names. */

{
  const pins = join(ROOT, 'assets', 'pins.js');
  if (!existsSync(pins)) {
    fail('assets/pins.js', 'is missing — every page that draws a pin loads it');
  } else {
    const text = readFileSync(pins, 'utf8');

    /* The two tables as the browser has them: the id out of each row, in the
       order they are written, which for MARKERS is the order the picker
       draws. */
    /* Each table read from its own opening line to its own closing bracket,
       rather than to whatever comment happens to follow it — a slice that
       ends at a comment reads the next table too the first time somebody
       rewrites that comment, and says the two files have drifted when they
       have not. */
    const ids = (from) => {
      const at = text.indexOf(from);
      if (at < 0) return [];
      const body = text.slice(at, text.indexOf('];', at));
      return (body.match(/^\s*\['([a-z-]+)',/gm) || [])
        .map((line) => line.replace(/^\s*\['/, '').replace(/',$/, ''));
    };
    const drawn = ids('var MARKERS = [');
    const places = ids('var PLACES = [');
    const tones = (text.match(/var TONES = \[([^\]]*)\]/) || [, ''])[1]
      .split(',').map((part) => part.trim().replace(/^'|'$/g, '')).filter(Boolean);

    const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    if (!same(drawn, PIN_GLYPHS)) {
      fail('assets/pins.js', `draws the markers [${drawn.join(', ')}], and functions/api/_pins.js allows [${PIN_GLYPHS.join(', ')}] — one of the two has moved`);
    }
    if (!tones.length) {
      fail('assets/pins.js', 'has no TONES list, so nothing says which colours the stylesheet has to carry');
    }
    /* And every colour a kind of place is filed under is one of them.
       A PLACES row naming a tone TONES has never heard of draws as the
       fallback accent and says nothing — the quietest way for the
       directory's map to stop telling the drinking half from the eating
       half, and the one the checks below would not have caught. */
    const placeTones = (text.slice(text.indexOf('var PLACES = ['), text.indexOf('];', text.indexOf('var PLACES = ['))
      ).match(/,\s*'([a-z-]+)'\]/g) || []).map((m) => m.replace(/^,\s*'/, '').replace(/'\]$/, ''));
    for (const tone of placeTones) {
      if (tones.indexOf(tone) < 0) {
        fail('assets/pins.js', `files a kind of place under the tone "${tone}", which is not in TONES — it would draw as the accent and say nothing`);
      }
    }
    if (!places.length) {
      fail('assets/pins.js', 'has no PLACES table, so no row off the Google export can say what kind of place it is');
    }
    /* The mouth is the mark and is never a choice. If it ever turns up in
       either table, a list could ask for it and the server would store it. */
    for (const id of [...drawn, ...places, ...PIN_GLYPHS]) {
      if (id === 'mark') fail('assets/pins.js', 'has "mark" among the glyphs a list may choose — the mouth goes on a place I have eaten at and nothing else');
    }
    /* And the two tables stay disjoint. A marker is what somebody chose about
       their list; a place glyph is what this site says a Google row IS. An id
       in both would let a list wear a cup, which is the list making a claim
       about a place rather than about itself — see the header of
       functions/api/_pins.js. */
    for (const id of places) {
      if (PIN_GLYPHS.indexOf(id) >= 0) {
        fail('assets/pins.js', `has "${id}" in both PLACES and the markers a list may choose — a list would be able to say what a place is`);
      }
    }
    if (PIN_GLYPHS.indexOf(DEFAULT_PIN) < 0) {
      fail('functions/api/_pins.js', `DEFAULT_PIN is "${DEFAULT_PIN}", which is not one of the glyphs`);
    }

    /* Every tone a pin can wear is a token the stylesheet declares, and both
       styles have to restate it — the check below is what proves the second
       half, and this is the first: a tone with no token at all would draw as
       the fallback in every style, and the kind it stands for would go quiet
       on the directory's map. */
    if (existsSync(join(ROOT, 'assets', 'styles.css'))) {
      const css = readFileSync(join(ROOT, 'assets', 'styles.css'), 'utf8');
      for (const tone of tones) {
        if (!css.includes(`--pin-${tone}:`)) {
          fail('assets/styles.css', `declares no --pin-${tone}, which assets/pins.js files a kind of place under — it would draw as the accent in both styles`);
        }
        if (!css.includes(`.pin-tone-${tone}`)) {
          fail('assets/styles.css', `has no .pin-tone-${tone} rule, so nothing can wear that tone`);
        }
      }
    }

    /* And the words. Built keys, checked as literals. */
    if (ui !== null && isPlainObject(ui)) {
      const known = new Set();
      for (const lang of Object.keys(ui)) {
        if (isPlainObject(ui[lang])) for (const key of Object.keys(ui[lang])) known.add(key);
      }
      const label = (prefix, id) =>
        prefix + id.replace(/-/g, '').charAt(0).toUpperCase() + id.replace(/-/g, '').slice(1);
      for (const id of PIN_GLYPHS) {
        const key = label('pin', id);
        if (!known.has(key)) fail('data/ui.json', `has no "${key}", which the pin picker asks for to name the ${id} glyph`);
      }
    }
  }
}

/* 1c. The three networks a profile can link to, which are written out twice.

   functions/api/_profile.js holds them because the server decides whether a
   handle is one before it stores it; assets/links.js holds the same three
   because the browser is what draws them and builds the address. Neither can
   import the other, so this is what keeps the two tables the same table —
   and the address in particular: a base that moved on one side only would
   send every link on every profile somewhere the other half never agreed to.
   Same arrangement as the pins above. */

{
  const links = join(ROOT, 'assets', 'links.js');
  if (!existsSync(links)) {
    fail('assets/links.js', 'is missing — /u/<name> and the editor on /edit both load it');
  } else {
    const text = readFileSync(links, 'utf8');
    /* Each row on its own line in that file, which is what makes this
       readable: the id, the address it builds, and the pattern that says
       what a handle on that site looks like. */
    const rows = (text.match(/^\s*\{ id: '[a-z]+',.*$/gm) || []).map((line) => ({
      id: (line.match(/id: '([a-z]+)'/) || [, ''])[1],
      base: (line.match(/base: '([^']+)'/) || [, ''])[1],
      re: (line.match(/re: (\/[^/]+\/)/) || [, ''])[1]
    }));

    const ids = (list) => list.map((n) => n.id).join(', ');
    if (ids(rows) !== ids(NETWORKS)) {
      fail('assets/links.js', `draws the networks [${ids(rows)}], and functions/api/_profile.js allows [${ids(NETWORKS)}] — one of the two has moved`);
    } else {
      for (const net of NETWORKS) {
        const drawn = rows.find((r) => r.id === net.id);
        if (drawn.base !== net.base) {
          fail('assets/links.js', `points ${net.id} at ${drawn.base}, and functions/api/_profile.js builds ${net.base} — a link would go somewhere the server never agreed to`);
        }
        /* The pattern is the cap — see the header of assets/links.js for why
           these three fields carry no maxlength — so this is what keeps the
           length in one place as well as the shape. */
        if (drawn.re !== String(net.re)) {
          fail('assets/links.js', `reads a ${net.id} handle as ${drawn.re} and functions/api/_profile.js as ${String(net.re)} — the page would accept a handle the server refuses, or refuse one it takes`);
        }
      }
    }

    /* And the languages somebody can say they speak, the same two-copies
       arrangement: the codes in SPEAKS there, in the same order, against the
       codes of the table here, each written `xx: '…'`. A code the picker
       offers and the server refuses is a Save that fails for no reason
       anybody could see. */
    const table = (text.match(/var SPEAKS = \{([\s\S]*?)\};/) || [, ''])[1];
    const drawn = [...table.matchAll(/\b([a-z]{2}): '/g)].map((m) => m[1]).join(', ');
    if (drawn !== SPEAKS.join(', ')) {
      fail('assets/links.js', `offers the languages [${drawn}], and functions/api/_profile.js allows [${SPEAKS.join(', ')}] — one of the two has moved`);
    }
  }

  /* And the languages a profile's line can be written again in, which are
     the site's own: a version is chosen by the language a page is read in,
     and a page is only ever read in one data/ui.json speaks. A language added
     to the site and not here is one whose readers can never be given a line
     of their own; one here and not on the site is a box on /edit that no
     reader's page could ever choose. The editor reads its list off ui.json,
     so it is this array that can fall behind. */
  if (languages.length) {
    const site = [...languages].sort().join(', ');
    const lines = [...LINE_LANGS].sort().join(', ');
    if (site !== lines) {
      fail('functions/api/_profile.js', `LINE_LANGS is [${lines}] and data/ui.json speaks [${site}] — a profile's line is written again in the site's own languages, no more and no fewer`);
    }
  }
}

/* 1d. The in-app browsers, which are written out twice.

   SOURCES in functions/api/_visits.js names Instagram's, TikTok's and
   Facebook's own browsers by their user agents, to file a visit and to count
   google_out_inapp; IN_APP in assets/device.js names the same three, so the
   sign-in forms stop offering Continue with Google where Google will refuse
   it. Neither dialect can import the other, so this is what keeps the
   patterns the same: an app the server counts and the page never notices is
   a button that goes on dead-ending, and the other way round is a line
   telling somebody in a browser that works that it does not. */

{
  const visits = readFileSync(join(ROOT, 'functions', 'api', '_visits.js'), 'utf8');
  const device = readFileSync(join(ROOT, 'assets', 'device.js'), 'utf8');
  const server = [...visits.matchAll(/\{ id: '([a-z]+)', ua: (\/.+?\/[a-z]*), hosts/g)]
    .map((m) => m[1] + ' ' + m[2]);
  const browser = [...device.matchAll(/^\s*\['([A-Za-z]+)', (\/.+?\/[a-z]*)\],?$/gm)]
    .map((m) => m[1].toLowerCase() + ' ' + m[2]);
  if (!browser.length) {
    fail('assets/device.js', 'has no IN_APP rows, so no sign-in form can tell an in-app browser');
  } else if (server.join('\n') !== browser.join('\n')) {
    fail('assets/device.js', `IN_APP is [${browser.join('; ')}] and SOURCES in functions/api/_visits.js is [${server.join('; ')}] — one of the two has moved`);
  }
}

/* 2. A colour token one style has and the other has not.

   Both styles are meant to restate every token, so that pressing the swatch
   changes the whole colour world. One that declares a token the other leaves
   out is a style wearing a value out of :root — which is the other style's,
   and reads as the one thing on the page that did not follow the swatch. */

const STYLE_BLOCK = /\[data-style="([a-z-]+)"\]\s*\{([^}]*)\}/g;
const cssPath = join(ROOT, 'assets', 'styles.css');
if (existsSync(cssPath)) {
  const css = readFileSync(cssPath, 'utf8');
  const declared = new Map();
  let block;
  while ((block = STYLE_BLOCK.exec(css)) !== null) {
    const names = new Set((block[2].match(/--[a-z0-9-]+\s*:/g) || []).map((d) => d.replace(/\s*:$/, '')));
    const already = declared.get(block[1]) || new Set();
    for (const name of names) already.add(name);
    declared.set(block[1], already);
  }

  const styles = [...declared.keys()];
  const everyToken = new Set();
  for (const style of styles) for (const name of declared.get(style)) everyToken.add(name);

  for (const style of styles) {
    for (const name of [...everyToken].sort()) {
      if (!declared.get(style).has(name)) {
        fail('assets/styles.css', `[data-style="${style}"] does not restate ${name}, which the other styles declare — it would wear whatever :root has`);
      }
    }
  }
}

/* ------------------------------------------------------------ asset stamps
   Every script and stylesheet is referenced with a hash of its own contents on
   the end, so a changed file is always a changed URL and no browser can pair
   an old copy of assets/app.js with today's restaurants.json. That guarantee
   is only worth anything if the stamps are current, so a stale one fails the
   build rather than shipping. See tools/stamp.mjs. */

/* And the lean copies, which are what the pages actually load: assets/app.js
   and assets/styles.css with the comments taken out, written by
   tools/lean.mjs. A stale copy is a page running last week's code against
   this week's data, which is the stamps' failure by another road; a page
   that loads the source instead of the copy sends a phone three fifths prose.
   "The lean copies" in docs/handbook.md. */
for (const { src, copy } of staleLean()) {
  fail(copy, `is not what tools/lean.mjs would write from ${src} — run \`node tools/lean.mjs\` and commit the result`);
}
for (const page of STAMPED) {
  const file = join(ROOT, page);
  if (!existsSync(file)) continue;
  const html = readFileSync(file, 'utf8');
  for (const src of Object.keys(LEAN)) {
    if (new RegExp(`(?:src|href)="/?${src.replace(/[.]/g, '\\.')}(?:\\?|")`).test(html)) {
      fail(page, `loads ${src} itself — load ${LEAN[src]}, the copy tools/lean.mjs writes without the comments`);
    }
  }
}

for (const ref of staleStamps()) {
  fail(ref.page, ref.want === null
    ? `"${ref.asset}" is referenced but is not in the repo`
    : `"${ref.asset}" is stamped ${ref.got || '(nothing)'} but its contents hash to ${ref.want} — run \`node tools/stamp.mjs\` and commit the result`);
}

/* ------------------------------------------------------------ the card's sky
   The streets under Discover's map card are pictures tools/sky.mjs drew of
   SKY at its zoom, in the sizes SKY_PICTURES names, both in
   assets/discover.js. A picture of somewhere the card no longer stands
   would put the pins on the wrong streets and nothing would say so, so
   assets/sky/sky.json, which the tool writes beside them, has to say the
   same as the script, and every picture the script can ask for has to be
   there. */
{
  const want = skyOf(readFileSync(join(ROOT, 'assets/discover.js'), 'utf8'));
  const drawn = readJSON('assets/sky/sky.json');
  if (drawn && JSON.stringify([drawn.at, drawn.zoom, drawn.pictures]) !==
      JSON.stringify([want.at, want.zoom, want.pictures])) {
    fail('assets/sky/sky.json', 'was drawn for another SKY or SKY_PICTURES than assets/discover.js has — run `node tools/sky.mjs` and commit the result');
  }
  for (const dark of [false, true]) {
    for (const size of want.pictures) {
      if (!existsSync(join(ROOT, 'assets/sky', skyName(dark, size)))) {
        fail('assets/sky/' + skyName(dark, size), 'is missing — run `node tools/sky.mjs` and commit the result');
      }
    }
  }
}

/* --------------------------------------------------------------- the head
   Seven pages are served through a Function that swaps the block between
   their PAGE-HEAD markers for a head of that address's own — the map in the
   language ?lang= names, a list, a person, the directory, a deck, a
   post on the blog, the privacy policy, Rattatee's page and the Azerbaijani
   corner in the language their addresses name. rehead()
   in functions/_shell.js leaves a page alone when it cannot find both
   markers, so a page that lost one would go on answering at every address
   with its static head and nothing would say so. Exactly one of each, the
   opening one first. */

for (const page of ['index.html', 'lists.html', 'flashcard.html', 'blog.html', 'privacy.html', 'rattatee.html', 'azeri.html']) {
  const html = readFileSync(join(ROOT, page), 'utf8');
  const open = html.indexOf('<!--PAGE-HEAD-->');
  const close = html.indexOf('<!--/PAGE-HEAD-->');
  if (open === -1 || close === -1 || close < open) {
    fail(page, 'needs one <!--PAGE-HEAD--> marker and then one <!--/PAGE-HEAD--> marker — the Function that serves this page writes its head between them');
  } else if (html.indexOf('<!--PAGE-HEAD-->', open + 1) !== -1 || html.indexOf('<!--/PAGE-HEAD-->', close + 1) !== -1) {
    fail(page, 'carries a PAGE-HEAD marker twice — rehead() in functions/_shell.js swaps the first pair and leaves the rest as text');
  }
}

/* Most of those pages have a second thing written into them, outside the
   head: what the page is about, as text, into an element the page ships
   empty — the map's places into #list-body, a list or the directory or a
   person into the list page's <main>, a deck, a post, the policy and the
   app's page into theirs, and the corner's home into the shelf under its tabs — EMPTY in
   functions/_shell.js is the list. fill() in functions/_shell.js matches
   the element's exact markup and does nothing when it is not there, so the
   spelling is held here rather than trusted. */
for (const [page, empty] of Object.entries(EMPTY)) {
  if (readFileSync(join(ROOT, page), 'utf8').indexOf(empty) === -1) {
    fail(page, `needs ${empty}, spelled exactly so and empty — the Function serving this page writes its text into it for the readers that run no script`);
  }
}

/* And the sitemap, which names the map at each of its ten addresses with a
   link to all ten on every one: a language added to ui.json without it is a
   page a search engine is never told about, and so is a place, a deck, a
   lesson, a song, a post, a Google list or a face. The message names every
   file the tool reads, because the one that moved is rarely the one a
   session would guess. */
if (staleSitemap()) {
  fail('sitemap.xml', 'is not what tools/sitemap.mjs would write from data/ui.json, data/restaurants.json, data/decks.json, data/blog.json, tools/googlelists.mjs and assets/faces/ — run `node tools/sitemap.mjs` and commit the result');
}

/* And the diagrams on /admin/flows — one BPMN file per kind of person, laid out
   by tools/flows.mjs from data/flows.json. Two ways for them to go wrong: a
   source edited without the tool re-run, which is the stamps' fault again,
   and a step whose ref names a file that has since moved, which is the one a
   diagram is actually for — it is an index into the code, and an entry
   pointing at nothing is worse than no entry. */
let flowDoc = null;
try { flowDoc = loadFlows(); } catch (e) { fail('data/flows.json', `does not parse: ${e.message}`); }
if (flowDoc) {
  const found = flowProblems(flowDoc);
  for (const line of found) fail('data/flows.json', line);
  /* A source with problems does not lay out, so staleness is only asked of
     one that does — otherwise every broken ref would fail twice. */
  if (!found.length) for (const file of staleFlows()) {
    fail(file, 'is not what tools/flows.mjs would write from data/flows.json — run `node tools/flows.mjs` and commit the result');
  }

  /* And what a step is counted by — its `when`, which **The numbers on it**
     in docs/handbook.md explains. tools/flows.mjs holds the shape; this holds the
     names, which it cannot: a page is one of PAGES in
     functions/api/_visitors.js, and a press is a name the **Analytics**
     tables in docs/handbook.md list, since that table is the list of what every
     page reports. A press renamed without its `when` would otherwise count
     nothing, quietly, for as long as nobody looked. */
  const pageIds = new Set(PAGES.map((p) => p.id));
  const readme = readFileSync(join(ROOT, 'docs/handbook.md'), 'utf8');
  const start = readme.indexOf('\n### Analytics');
  const stop = readme.indexOf('\n### ', start + 1);
  const pressNames = new Set([...readme.slice(start, stop > start ? stop : undefined).matchAll(/`([a-z][a-z0-9_]*)`/g)].map((m) => m[1]));
  for (const flow of flowDoc.flows) {
    for (const node of flow.nodes || []) {
      for (const signal of node.when || []) {
        const at = `data/flows.json → ${flow.id} → ${node.id}`;
        const paged = /^(?:page|view):([a-z]+)$/.exec(signal);
        if (paged) {
          if (!pageIds.has(paged[1])) fail(at, `"${signal}" names a page PAGES in functions/api/_visitors.js does not: ${[...pageIds].join(', ')}`);
          continue;
        }
        const [name, page] = signal.split('@');
        if (page !== undefined && !pageIds.has(page)) fail(at, `"${signal}" names a page PAGES in functions/api/_visitors.js does not`);
        if (!pressNames.has(name)) fail(at, `"${name}" is not a press name the Analytics tables in docs/handbook.md list — every name TTBTrack sends has a row there`);
      }
    }
  }
}

/* And every page that reports to the site's own count, named by its address
   in PAGES. An address no page there claims is counted as not found —
   pageOf() in functions/api/_visitors.js — so a new page that loads
   assets/track.js and is not named would put every view of it on the
   not-found row, quietly. 404.html is named by /404, the address it reports
   itself as through data-page on its tag. The
   owner's pages under admin/ send nothing and are not asked. */
for (const file of readdirSync(ROOT).filter((f) => f.endsWith('.html'))) {
  if (!/assets\/track\.js/.test(readFileSync(join(ROOT, file), 'utf8'))) continue;
  const at = file === 'index.html' ? '/' : '/' + file.replace(/\.html$/, '');
  if (!PAGES.some((p) => (p.paths || []).includes(at))) {
    fail(file, `loads assets/track.js, and no page in PAGES in functions/api/_visitors.js names ${at} — its views would be counted as not found`);
  }
}

/* ---------------------------------------------------------------- reporting */

const count = places && Array.isArray(places) ? places.length : 0;

if (warnings.length) {
  console.log('');
  for (const w of warnings) console.log(`  warn  ${w}`);
}

if (errors.length) {
  console.log('');
  for (const e of errors) console.log(`  FAIL  ${e}`);
  console.log('');
  console.log(`${errors.length} error${errors.length === 1 ? '' : 's'}, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}. Nothing was deployed.`);
  process.exit(1);
}

const liveDeals = Array.isArray(deals) ? deals.filter((d) => d && d.live === true).length : 0;
const liveStories = Array.isArray(stories)
  ? stories.filter((s) => s && storyPhase(s) === 'up').length
  : 0;

console.log('');
console.log(`OK — ${count} place${count === 1 ? '' : 's'}, ${typeIds.size} types, ${languages.length} languages (${languages.join(', ')}), ${liveDeals} live deal${liveDeals === 1 ? '' : 's'}, ${liveStories} live stor${liveStories === 1 ? 'y' : 'ies'}, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}.`);
