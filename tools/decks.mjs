#!/usr/bin/env node
/**
 * Tallinn Tastebuds — the decks, one file each.
 *
 * data/decks.json is the Estonian the flashcards ship — the decks of cards,
 * the grammar lessons, the songs, the conversations and the news — in one
 * file, because one file is what a person edits: a word is found with grep,
 * a deck is read top to bottom, and a change is one diff. It is also over a megabyte, and a Function that
 * wanted one deck out of it had to parse all of it: on a fresh isolate about
 * four milliseconds of the ten the Workers free plan gives a request, paid
 * before the database was asked anything, and growing with every deck.
 * **Where the words are, and it is mostly not the database** under
 * **Flashcards** in docs/handbook.md has the arithmetic.
 *
 * So the source stays exactly as it is, and this writes what the Functions
 * actually read out of it:
 *
 *   data/decks/index.json    the shelf: every deck with its name, its line,
 *                            its level, the day it went in and the ids of its
 *                            cards — ids rather than cards, because the shelf
 *                            counts what somebody knows and what is due and
 *                            never shows a card — and every lesson, song and
 *                            conversation and news story the same, without
 *                            its body, its verses, its scenes or its
 *                            paragraphs. The five lists under the five keys
 *                            the source has, in the source's order.
 *
 *   data/decks/<id>.json     one deck, lesson, song, conversation or news
 *                            story, whole, exactly as it is in the source —
 *                            except that a conversation and a story carry
 *                            what each of their words means, out of the
 *                            glossary every conversation shares,
 *                            `talkWords`, where their own `words` do not
 *                            say, and where on the shelf the word is
 *                            taught, which the source never says: glossed()
 *                            below. The five share one folder because they
 *                            share one address — ?d=<id> — and
 *                            tools/validate.mjs keeps their ids apart.
 *
 *   data/decks/spoken.json   every string the voice may say, sorted: the front
 *                            of every card and the Estonian of its sentence,
 *                            every sentence and every form in a grammar
 *                            lesson, every line of a song and every sentence
 *                            of a conversation or a news story. What
 *                            /api/v1/say holds a request to, so that it
 *                            never needs the cards to answer whether a text
 *                            is on one.
 *
 *   data/decks/words.json    every card of every deck but a song's, in the
 *                            file's order, as one flat list: the deck it is
 *                            in, the card as the source has it without its
 *                            `build`, and `find` — its Estonian (the front
 *                            and its forms) and its back in each language,
 *                            folded the way a search folds what was typed.
 *                            What the flashcards' door for assistants,
 *                            functions/flashcard/mcp.js, looks a word up in:
 *                            "bread" or "хлеб" or "leiba" finds *leib*
 *                            without the route parsing two megabytes or
 *                            folding ten thousand strings to do it — the
 *                            folding is done here, once, and is the slow
 *                            half. A song's deck is left out because its
 *                            cards' sentences are the song's lines, and that
 *                            door does not hand out lyrics; a news story's
 *                            for the same reason, its sentences being a
 *                            newsroom's.
 *
 *   data/decks/level.json    the questions Find your level draws its test
 *                            from, each written out whole: the source names
 *                            a card or a lesson's example, and this is the
 *                            Estonian, what it means in each language and
 *                            the wrong answers to stand beside the right
 *                            one — levelFile() below. What ?level=1 on
 *                            /api/v1/flashcard reads, so that a test of
 *                            twenty-five questions out of a dozen decks is
 *                            one file and not a dozen.
 *
 * WHO READS WHAT
 *
 * functions/api/_decks.js is the ways of reading the folder, for
 * functions/api/flashcard.js and functions/flashcard.js — the shelf out of
 * the index, a deck, a lesson or a song out of its file, and the two decks
 * gathered out of somebody's rows out of the files those rows name, or out of
 * the source once when they name more than a few: the header of that module
 * says why. functions/api/say.js reads spoken.json and nothing else, and
 * functions/flashcard/mcp.js reads words.json beside the index and a deck's
 * or a lesson's own file. functions/api/_visitors.js reads the index for the ids a
 * visitor's report may say it was about. Nothing in a browser reads any of
 * them: the page asks /api/v1/flashcard, which answers with what it read. One
 * app does, since 2026-11-19: Kohuke fetches a deck's, a lesson's, a song's
 * or a conversation's own file, and the index for the names of the decks,
 * wherever it can put the route's answer together without the route — so
 * the shape of data/decks/<id>.json and of the index's `decks` is a promise
 * to a phone that cannot be updated in a day: add a field, never rename or
 * remove one. **What the app reads** in CLAUDE.md has the whole of it.
 * tools/validate.mjs and tools/sitemap.mjs read the source, as they always
 * did, and the validator fails the build on a file here that is not what
 * this would write.
 *
 * Four names are the folder's own and no deck, lesson or song may take them:
 * RESERVED_FILES below, which the validator holds every id against.
 *
 *   node tools/decks.mjs           rewrite the files above
 *   node tools/decks.mjs --check   report that they are out of date, exit 1
 *
 * Zero dependencies, like every other tool in here.
 */

import { readFileSync, writeFileSync, readdirSync, mkdirSync, unlinkSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
/* The fold a search applies to what was typed, so that what is written here
   is folded by the same function and the two cannot drift. */
import { foldWords, DECK_LANGS } from '../functions/api/_lib.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'data', 'decks.json');
const DIR = join(ROOT, 'data', 'decks');

/* The four files in the folder that are not a deck, a lesson or a song, and
   so the four ids none of them may have. tools/validate.mjs reserves them.
   `level` is reserved twice over: it is also the deck id the route files a
   placement under, LEVEL_DECK in functions/api/_level.js. */
export const RESERVED_FILES = ['index', 'spoken', 'words', 'level'];

/* A shipped id as data/decks.json spells one, and the only shape that gets a
   file: the same test functions/api/_decks.js applies before it builds a path
   out of one, so nothing this writes and nothing a route asks for can be
   anywhere but in the folder. The validator fails an id that is not a slug;
   this just declines to write it a file. */
const WRITTEN = /^[a-z0-9][a-z0-9-]{0,31}$/;

/* One space of indent, for the reason tools/languages.mjs gives: these are
   read by a Function and not a person, and one line would make every change
   to a card a diff of the whole file. */
function serialise(value) {
  return JSON.stringify(value, null, 1) + '\n';
}

/* A paradigm cell that holds two forms writes them either side of a middle dot
   — `köögisse · kööki` — which is a mark for the eye and not a word for the
   voice, so it is spoken as a short pause. The page sends a form through the
   same line, asForm() in assets/flashcard.js, and the two are kept the same
   by hand the way the pin tables are: neither can import the other. It lived
   in functions/api/say.js while that route built the list itself. */
function asForm(form) {
  return form.replace(/ · /g, ', ');
}

/* Every string the voice may say, out of all five lists — the rule /api/v1/say
   applied to the whole file before this tool existed, and exact: nothing a
   person typed is ever in it. Sorted, so that the file changes only when the
   words do. */
function spoken(file) {
  const set = new Set();
  for (const deck of file.decks || []) {
    for (const card of deck.cards || []) {
      if (card.front) set.add(card.front);
      if (card.sentence && card.sentence.et) set.add(card.sentence.et);
    }
  }
  for (const song of file.songs || []) {
    for (const verse of song.verses || []) {
      for (const line of verse || []) if (line && line.et) set.add(line.et);
    }
  }
  for (const lesson of file.lessons || []) {
    for (const block of lesson.body || []) {
      for (const one of block.examples || []) if (one && one.et) set.add(one.et);
      for (const row of (block.table && block.table.rows) || []) {
        for (const form of row.et || []) if (form) set.add(asForm(form));
      }
    }
  }
  /* A sentence of a conversation: a turn is written out sentence by
     sentence, the way a song is line by line, and the speaker beside each
     says that one sentence. */
  for (const talk of file.talks || []) {
    for (const scene of talk.scenes || []) {
      for (const turn of (scene && scene.turns) || []) {
        for (const line of (turn && turn.lines) || []) if (line && line.et) set.add(line.et);
      }
    }
  }
  /* And a sentence of a news story, the same way. */
  for (const story of file.news || []) {
    for (const para of story.paras || []) {
      for (const line of para || []) if (line && line.et) set.add(line.et);
    }
  }
  return [...set].sort();
}

/* Every card an assistant may look a word up among — words.json in the
   header. `find` is four strings, the Estonian and then DECK_LANGS' three in
   their order, each empty where the card has nothing in that language. */
function words(file) {
  const out = [];
  for (const deck of file.decks || []) {
    if (!deck || deck.level === 'song' || deck.level === 'news') continue;
    for (const card of deck.cards || []) {
      if (!card || !card.front || !card.back) continue;
      const { build, ...row } = card;
      out.push({
        deck: deck.id,
        ...row,
        find: [[card.front].concat(card.forms || []).join(' | ')]
          .concat(DECK_LANGS.map((lang) => card.back[lang] || ''))
          .map((text) => foldWords(text).trim())
      });
    }
  }
  return out;
}

/* What a word is, for splitting a sentence into words: WORD in
   assets/flashcard.js and tools/validate.mjs, a third time, since none of
   the three can import another. */
const WORD = /[A-Za-z\u00C0-\u024F]+/g;

/* A card's front as a word the glossary can name: lowercased, with the
   punctuation a front is written with — `Kas?`, `Tere!` — taken off. */
function bare(front) {
  return String(front || '').toLowerCase().replace(/^[^a-z\u00C0-\u024F]+|[^a-z\u00C0-\u024F]+$/g, '');
}

/* Where on the shelf each word is taught, by its base form: every deck in
   the file with a card of that front, in the file's order, a deck of the
   shelf's own before a song's or a story's, each with what its card means in
   English. A
   conversation's word names no deck in the source — there are nine hundred
   of them, and the shelf moves under them — so this finds it on every run,
   the way the song's tap box is told it by hand. deckFor() below picks one. */
function taught(file) {
  const where = new Map();
  const decks = (file.decks || []).filter((deck) => deck && Array.isArray(deck.cards));
  const late = (d) => d.level === 'song' || d.level === 'news';
  for (const deck of decks.filter((d) => !late(d)).concat(decks.filter(late))) {
    for (const card of deck.cards) {
      const key = bare(card && card.front);
      if (!key) continue;
      const found = where.get(key) || [];
      if (!found.some((one) => one.deck === deck.id)) found.push({ deck: deck.id, means: card.back && card.back.en });
      where.set(key, found);
    }
  }
  return where;
}

/* Which of those decks a conversation's word is taught in. Most bases are on
   one deck and that is the answer. Some are on two because Estonian spends
   one word on two things — *keel* is a language and a tongue, *kurk* a
   cucumber and a throat, *parem* better and the right-hand side — and the
   first in the file used to be the answer for all of them, so the day
   *Head to toe* took *keel* as a tongue, every conversation about a language
   class pointed at the body. So what the glossary says the word means picks:
   the deck whose card shares the earliest word of it, and where none shares
   one, the first, as before. That put *parem* on *better* rather than on the
   right-hand side, and *vanemad*, the parents, on the song deck whose
   *Vanem* is a parent rather than the comparatives' *older*, both of which
   the first in the file had got wrong. The same word on two decks meaning
   the same thing — *silm* on *Head to toe* and on *When something is wrong*
   — goes to the first, which is the one a learner reaches sooner. A word
   of a meaning is four letters and up, so *the*, *to* and *in* match
   nothing, with a plural's last *s* off, so *languages* is *language*. */
function deckFor(found, means) {
  if (!found) return undefined;
  const words = (text) => (String(text || '').toLowerCase().match(/[a-z]{4,}/g) || []).map((word) => word.replace(/s$/, ''));
  const said = words(means && means.en);
  let best = found[0];
  let at = Infinity;
  for (const one of found) {
    const theirs = new Set(words(one.means));
    const first = said.findIndex((word) => theirs.has(word));
    if (first !== -1 && first < at) {
      best = one;
      at = first;
    }
  }
  return best.deck;
}

/* What every word of some lines means, keyed by the word as it is written,
   lowercased: the thing's own `words` first and the glossary the
   conversations share, `talkWords`, after it — with the deck the word's
   base is taught in, where the source has not named one already. */
function glossed(lines, own, file, where) {
  const glossary = file.talkWords && typeof file.talkWords === 'object' ? file.talkWords : {};
  const words = {};
  for (const line of lines) {
    for (const found of String((line && line.et) || '').match(WORD) || []) {
      const key = found.toLowerCase();
      const word = own[key] || glossary[key];
      if (!word || words[key]) continue;
      const deck = word.deck || deckFor(where.get(bare(word.base)), word.means);
      words[key] = deck ? { ...word, deck } : { ...word };
    }
  }
  return words;
}

/* A conversation as its own file carries it: the source's, with `words`
   being what every word it uses means — out of the shared glossary unless
   the conversation says something else about a word in its own `words` —
   and the deck the word's base is taught in, where one is. */
function talkFile(talk, file, where) {
  const own = talk.words && typeof talk.words === 'object' ? talk.words : {};
  const lines = [];
  for (const scene of talk.scenes || []) {
    lines.push(scene && scene.ask);
    for (const turn of (scene && scene.turns) || []) lines.push(...((turn && turn.lines) || []));
  }
  return { ...talk, words: glossed(lines, own, file, where) };
}

/* And a news story the same way: every word of it a press, its own `words`
   saying what the ones the glossary has not got mean, and the deck it names
   for its new words left where the source put it. */
function storyFile(story, file, where) {
  const own = story.words && typeof story.words === 'object' ? story.words : {};
  const lines = [].concat(...(story.paras || []).map((para) => para || []));
  return { ...story, words: glossed(lines, own, file, where) };
}

/* How many wrong answers a question that is picked carries, for the route to
   draw three from: enough that the same word asked twice does not stand
   among the same three. */
const WRONG_POOL = 6;

/* The questions of Find your level, written out — `level` in the source,
   which names a card or a lesson's example and nothing else, so that a
   question can never say something the shelf does not.

   A card asked as `write` is its meaning and the front to type; any other
   card is its front and its meaning to pick, among the meanings of the cards
   nearest it in its own deck — nearest, because a deck runs by subject and
   the plausible wrong answer to *Juust* is *Milk* rather than *Signature* —
   leaving out any that shares a word of four letters or more with the right
   one or with a wrong one already taken, which is how *Thank you very much*
   is kept from standing beside *Thank you*, and *To download* beside *To
   download — said casually*. A lesson's example is the sentence with one word taken out,
   and the forms to choose between are written by hand in the source.
   tools/validate.mjs holds every one of them to existing; a question that
   names nothing is left out here rather than written half. */
function levelFile(file) {
  const out = [];
  const big = (text) => new Set(foldWords(text).split(' ').filter((word) => word.length >= 4));
  for (const ask of Array.isArray(file.level) ? file.level : []) {
    if (!ask || typeof ask !== 'object') continue;
    if (ask.lesson) {
      const lesson = (file.lessons || []).find((one) => one && one.id === ask.lesson);
      const said = ((lesson && lesson.body) || [])
        .flatMap((block) => (block && block.examples) || [])
        .find((one) => one && one.et === ask.et);
      if (!said || !ask.gap || !said.et.includes(ask.gap)) continue;
      const { et, ...means } = said;
      out.push({
        id: ask.id, stage: ask.stage, kind: 'gap', lesson: ask.lesson,
        et: et.replace(ask.gap, '___'), means, right: ask.gap, wrong: ask.wrong || []
      });
      continue;
    }
    const deck = (file.decks || []).find((one) => one && one.id === ask.deck);
    const cards = (deck && deck.cards) || [];
    const at = cards.findIndex((card) => card && card.id === ask.card);
    if (at < 0) continue;
    const card = cards[at];
    const id = ask.deck + '.' + ask.card;
    if (ask.write) {
      out.push({ id, stage: ask.stage, kind: 'write', means: card.back, right: card.front, also: ask.also || [] });
      continue;
    }
    const seen = big(card.back.en);
    const taken = new Set([card.back.en]);
    const wrong = cards
      .map((other, i) => ({ other, far: Math.abs(i - at) }))
      .filter(({ far }) => far > 0)
      .sort((a, b) => a.far - b.far)
      .map(({ other }) => other.back)
      .filter((back) => {
        if (!back || !back.en || taken.has(back.en)) return false;
        const words = [...big(back.en)];
        if (words.some((word) => seen.has(word))) return false;
        words.forEach((word) => seen.add(word));
        taken.add(back.en);
        return true;
      })
      .slice(0, WRONG_POOL);
    out.push({ id, stage: ask.stage, kind: 'pick', et: card.front, right: card.back, wrong });
  }
  return out;
}

/* A deck, lesson, song, conversation or news story as the index carries it:
   the source's row without the one part of it the shelf never draws — a
   deck's cards become their ids, a lesson loses its body, a song its verses
   and its words, a conversation its scenes, a story its paragraphs. */
function onShelf(one, kind) {
  const row = { ...one };
  if (kind === 'decks') row.cards = (Array.isArray(one.cards) ? one.cards : []).map((card) => card && card.id);
  if (kind === 'lessons') delete row.body;
  if (kind === 'songs') {
    delete row.verses;
    delete row.words;
  }
  if (kind === 'talks') {
    delete row.scenes;
    delete row.words;
  }
  if (kind === 'news') {
    delete row.paras;
    delete row.words;
  }
  return row;
}

/* Every file this writes, as { path: contents }. */
export function build() {
  const file = JSON.parse(readFileSync(SOURCE, 'utf8'));
  const out = {};
  const index = {};
  const where = taught(file);
  for (const kind of ['decks', 'lessons', 'songs', 'talks', 'news']) {
    const list = Array.isArray(file[kind]) ? file[kind].filter((one) => one && typeof one === 'object') : [];
    index[kind] = list.map((one) => onShelf(one, kind));
    for (const one of list) {
      const id = String(one.id || '');
      if (!WRITTEN.test(id) || RESERVED_FILES.includes(id)) continue;
      out[join(DIR, id + '.json')] = serialise(kind === 'talks' ? talkFile(one, file, where)
        : kind === 'news' ? storyFile(one, file, where)
        : one);
    }
  }
  out[join(DIR, 'index.json')] = serialise(index);
  out[join(DIR, 'spoken.json')] = serialise(spoken(file));
  out[join(DIR, 'level.json')] = serialise(levelFile(file));
  /* One card to a line: two and a half thousand of them indented a field to
     a line would be most of the file's weight in spaces. */
  out[join(DIR, 'words.json')] = '[\n' + words(file).map((row) => JSON.stringify(row)).join(',\n') + '\n]\n';
  return out;
}

/* A file in data/decks/ that build() would not write: a deck taken out of the
   source leaves one behind otherwise, which nothing would ask for and the
   deploy would carry for ever. */
function leftovers(files) {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .map((name) => join(DIR, name))
    .filter((path) => !(path in files));
}

/* The paths, relative to the repo, of every file that is not what build()
   would write, or is there and should not be. The validator asks this. */
export function stale() {
  let files;
  try {
    files = build();
  } catch (e) {
    return ['data/decks.json (unreadable: ' + e.message + ')'];
  }
  const wrong = Object.keys(files).filter((path) =>
    !existsSync(path) || readFileSync(path, 'utf8') !== files[path]);
  return wrong.concat(leftovers(files)).map((path) => path.slice(ROOT.length + 1));
}

/* Write every file build() names that is not already what it would be, and
   take out what leftovers() names. */
export function write() {
  const files = build();
  mkdirSync(DIR, { recursive: true });
  for (const path of leftovers(files)) unlinkSync(path);
  let changed = 0;
  for (const path of Object.keys(files)) {
    if (existsSync(path) && readFileSync(path, 'utf8') === files[path]) continue;
    writeFileSync(path, files[path]);
    changed++;
  }
  return { changed, files: Object.keys(files).length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const wrong = stale();
    if (!wrong.length) {
      console.log('OK — data/decks/ matches data/decks.json.');
      process.exit(0);
    }
    for (const path of wrong) console.log(`  FAIL  ${path} is not what tools/decks.mjs would write.`);
    console.log('\nRun `node tools/decks.mjs` and commit the result.');
    process.exit(1);
  }

  const { changed, files } = write();
  console.log(`data/decks/ — ${files - RESERVED_FILES.length} decks, lessons, songs, conversations and stories, the index, the voice's list, the words and the test; ${changed} file(s) rewritten.`);
}
