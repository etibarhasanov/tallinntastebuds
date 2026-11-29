/**
 * Tallinn Tastebuds — flashcards, and the Estonian on them.
 *
 * A site about eating in Tallinn is read mostly by people who cannot read the
 * menu. This is the other half of that: fifty-five decks of Estonian, two
 * thousand five hundred cards, Estonian on the front and what it
 * means on the back, and a person turning them over one at a time. It lives
 * on its own subdomain — flashcard.tallinntastebuds.ee, routed by
 * functions/_middleware.js — because it is not the map,
 * and a sixth card on the account page reading "Flashcards" would have been a
 * second product filed under somebody's saved places.
 *
 * WHERE THE WORDS ACTUALLY ARE, WHICH IS MOSTLY NOT HERE
 *
 * The decks this site ships are data/decks.json, deployed as the files
 * tools/decks.mjs writes from it — an index for the shelf and one file per
 * deck — and read through ./_decks.js. They are content: somebody edits the
 * repository, the deploy carries them, and every reader gets the same two
 * thousand five hundred cards. Nothing about them is in the
 * database and nothing needs to be — a row per card per deployment would be a copy of a file
 * that only a deploy changes, and the first thing anybody would have to write
 * is the tool that keeps the two in step.
 *
 * What the tables hold is the three things a file cannot: the decks people
 * write for themselves, how far each person has got, and which of the shipped
 * cards readers say is wrong. See **Flashcards** in docs/handbook.md and the block at
 * the end of db/schema.sql.
 *
 * AND THE GRAMMAR, WHICH IS READ RATHER THAN TURNED OVER
 *
 * The same file carries the lessons — prose about why a word has three forms,
 * under a heading of their own on the shelf — and this file hands those on
 * whole as well: the shelf answer names them, ?deck=<lesson id> answers one
 * with its body, and a lesson somebody has read is one row in flashcard_known
 * under GRAMMAR_DECK below, written by the same `knew` action a card is.
 * Nothing else about a lesson is in the database, and nothing that counts or
 * gathers known cards can see that row: it is read on its own, under FILED,
 * flashcard_progress keeps no total for it, and wordsKnown() sums only over
 * the decks on the shelf. See **Grammar, which is
 * read rather than turned over** under **Flashcards** in docs/handbook.md.
 *
 * AND THE SONGS, WHICH ARE LISTENED TO
 *
 * The same again, a third time: `songs` in the file, each a video, its lines
 * with what they mean, and what every word in them means. The shelf answer
 * names them, ?deck=<song id> answers one whole — with the name of every deck
 * a word's base form is taught in, since the page opened at a song has no
 * shelf to look it up in — and Heard it is the `knew` action under SONG_DECK.
 * The words worth keeping are an ordinary deck in `decks`, with a level of
 * its own, and are counted like any other. See **Songs, which are listened
 * to** under **Flashcards** in docs/handbook.md.
 *
 * AND WHERE A TEST PUT SOMEBODY
 *
 * ?level=1 answers twenty-five questions out of data/decks/level.json, and
 * the `placed` action marks the answers and files one row under LEVEL_DECK
 * naming the stage they came to — which opens it, and every stage under it,
 * whatever the count of words: gatesFor() below. ./_level.js holds the test,
 * the marking and the placing, and its header is the argument; **Find your
 * level** under **Flashcards** in docs/handbook.md.
 *
 * AND THE CONVERSATIONS, WHICH ARE READ
 *
 * A fourth time: `talks` in the file, each a sheet from a language course —
 * scenes of turns, every turn who said it, the Estonian and what it means.
 * The shelf answer names them, ?deck=<talk id> answers one whole, and Read it
 * is the `knew` action under TALK_DECK. Nothing in a conversation is a card,
 * and nothing in the database is a conversation but that one row. See
 * **Conversations, which are read** under **Flashcards** in docs/handbook.md.
 *
 * AND THE NEWS, WHICH IS READ TOO
 *
 * A fifth: `news` in the file, each a story from an Estonian newsroom,
 * shortened, sentence by sentence with what each means, and whose it is in
 * `source`. The shelf answer names them as `news`, ?deck=<story id> answers
 * one whole as `story`, and I read it is the `knew` action under NEWS_DECK —
 * the same one row a conversation read is. See **News, which is read** under
 * **Flashcards** in docs/handbook.md.
 *
 * **Nothing here chooses which language a card is turned over into.** A deck
 * the site ships carries its name, the line under it and the back of every
 * card as an object keyed by language — English, Azerbaijani and Russian — and
 * this file hands that object on whole. Which one a reader sees is means() in
 * assets/flashcard.js, per card, against the language the page is being read
 * in — and that language is the one thing this file does settle, in the
 * section below, because the list it is settled against lives on this side. A
 * deck somebody wrote carries one string per side, in whatever language they
 * typed, and there is nothing to choose between.
 *
 * THE WORDS ON THE PAGE COME WITH THE DECKS
 *
 * Every page on this site used to fetch data/ui.json whole on the way in: ten
 * languages of every string the site has, 85 KB gzipped, to print eighty of
 * them in one language. That was the biggest thing between opening this page
 * and seeing a card, and the least of it was used. So the GET below carries
 * the page's words in its answer — the one language block the page will print
 * from, eight to ten KB gzipped, in the same request that brings the decks —
 * and the page fetches nothing else. The other pages were cut down later the
 * other way, each fetching one language's file out of data/lang/; this one
 * still asks for nothing but this route, and wordsFor() reads the same file
 * for it.
 *
 * Which language is decided here rather than on the page, because the list
 * of languages this feature has is on this side: the page sends what it would
 * have picked from, in order (?lang=, then the choice stored on the map, then
 * the browser's own languages), and wordsFor() in ./_lib.js takes the first
 * that list speaks. It is the same rule pickLanguage() applies on every other
 * page, moved to where the list is, and it lives in _lib.js rather than here
 * because the owner's routes under /api/admin/ answer the same way for the
 * same reason. The whole block
 * goes rather than the eighty keys, because a list of keys here would be a
 * second copy of what assets/flashcard.js asks for, and the validator could
 * not see them drift. A caller that wants fewer names them itself, with
 * `?ui=` — wordsWanted() below, and Kohuke is why.
 *
 * AND THE LIST IS THREE LANGUAGES LONG, NOT TEN
 *
 * Every call to wordsFor() from this file passes DECK_LANGS — English,
 * Azerbaijani and Russian, the three data/decks.json writes the back of a card
 * in. The site speaks ten and this feature speaks three, and the header of
 * DECK_LANGS in ./_lib.js is the argument: the back of a flashcard is the
 * lesson rather than the chrome around it, so a Finnish door over an English
 * answer is a promise the cards cannot keep. ?lang=fi is therefore English
 * here and Finnish everywhere else on the site, which is the one place this
 * page deliberately disagrees with the rest of it.
 *
 * And the three codes go in the answer, because the page has a switch on it
 * and the switch has to be able to name them: `langs` is those three, sorted
 * by code the way the map sorts its own menu, each with the name that language
 * has for itself. Three short pairs, well under a hundred bytes against the
 * eight to ten KB already in the answer — and the page can draw the menu out
 * of the same one request it draws the cards from. Picking one then asks this
 * route again for that block alone.
 *
 * IT IS THE SAME ACCOUNT AS THE MAP
 *
 * No second users table, no second password, no second sign-in route. An
 * owner is a users.id out of ./account.js, and one line in sessionCookie() in
 * ./_lib.js scopes the session cookie to the domain rather than the host, so
 * signing in on the map is being signed in here. That line arrived for
 * splitwise, the bill-splitting subdomain since taken out, and this feature
 * is now its only reader: it goes when this does.
 *
 * SIGNED OUT, THE DECKS STILL WORK
 *
 * Everything the site ships is readable with no account at all: the decks and
 * every card in them are a file, and a file has nobody to check. What an
 * account buys is that pressing "Knew it" is remembered — on the account, not
 * on the device, so the deck you got half through on a phone is half through
 * on a laptop. Signed out, the page keeps the run in the tab and offers an
 * account at the end of it. That is the same shape the map's saves have and
 * the same sentence they are offered with.
 *
 * Which is why the two marking actions below arrive in a burst on the load
 * after somebody signs in: the page holds what it answered signed out and
 * posts it once there is a session — keep() in assets/flashcard.js. Nothing
 * here treats them differently, and nothing needs to. They are the same two
 * actions with the same checks, sent a few dozen at a time instead of one at
 * a time, and a card that is already in a box simply moves up from it.
 *
 * WHAT THIS FILE IS ALLOWED TO DO
 *
 * The rules ./lists.js is written to, because the argument is the same: D1
 * has no public endpoint, so the attack surface of these four tables is
 * exactly this file.
 *
 *   - Every query is a prepared statement with bound parameters. Nothing from
 *     a request is ever concatenated into SQL.
 *   - **A deck somebody wrote has exactly one reader, and it is its owner.**
 *     There is no sharing here and no link that buys anything — unlike a list
 *     on the map, where holding the link is the permission. Every
 *     read of a deck out of the database goes through deckOf(), which takes
 *     the session's own id, and a deck belonging to somebody else answers the
 *     way a deck that does not exist answers.
 *   - **Every write takes a session but one**, including the two that only say
 *     a card was known. The exception is `report`, which says a shipped card
 *     is wrong: the decks turn over signed out and most of the people reading
 *     them are, so an account in front of that is a mistake that never gets
 *     reported. It is filed under a hashed network fingerprint rather than
 *     under a person — see flashcard_reports in db/schema.sql — which is what
 *     makes it the one write here that needs SAVE_SALT.
 *   - A card marked known is checked against the deck it claims to be in —
 *     the shelf's index for a built-in deck, the table for somebody's own,
 *     and the index again for a lesson under GRAMMAR_DECK — so the progress
 *     table cannot be filled with rows about cards that do not exist.
 *   - Everything anybody types is capped in length before it is stored, and
 *     the counts below cap how much of it there can be.
 *
 * NOTHING HERE IS CACHED. The decks list carries the reader's own progress in
 * it, and json() without a maxAge is no-store — a session-gated answer behind
 * a public max-age is the one mistake ./_lib.js names in its own header.
 */

import {
  json, sessionUser, wrongDatabase, randomHex, wordsFor, fingerprint, clientIp,
  DECK_LANGS, forgetFingerprints
} from './_lib.js';
import { googleReady } from './_google.js';
/* The decks the site ships, as deployed: the shelf's index and one file per
   deck, lesson and song, and the id shape every one of them has. */
import { shelf, shippedOne, shippedDecks, WRITTEN } from './_decks.js';
import { LEVEL_DECK, STAGES, LEVEL_DRAW, questions, drawn, marked, placed } from './_level.js';
/* Every write that went through is counted — countUse() in ./_visitors.js. */
import { countUse } from './_visitors.js';

/* Caps, and all of them are about somebody with a script rather than somebody
   learning a language.
 *
 * MAX_CARDS is the one worth arguing about. Two hundred is several times the
 * longest deck this site ships, and well past what anybody turns over in a
 * sitting; past it the thing being asked for is a vocabulary manager and not a
 * deck of cards. */
const MAX_DECKS = 20;
const MAX_CARDS = 200;
const MAX_NAME = 60;
/* Both sides of a card. Sixty characters is a short sentence — "Kas ma saan
   maksta kaardiga?" is thirty-one — and the card draws it at a size somebody
   reads across a table. A paragraph on a flashcard is a note, and notes want
   a different feature. */
const MAX_SIDE = 60;

/* How many cards one network fingerprint may report in an hour. Twenty is far
   more than anybody turning cards over finds wrong in a sitting and far less
   than a script would want: the point is that a table nobody reads but me
   cannot be filled faster than I can read it. The same fingerprint the saves
   and the feedback are capped by, and the same shape of cap. */
const REPORTS_PER_HOUR = 20;
const HOUR = 3600000;

/* Not a cap on anybody, but on a statement: D1 binds at most a hundred
   parameters to one, so a read that names its rows names ninety-nine of them
   and keeps the hundredth for the owner. Only gathered() below needs it, and
   only because MAX_CARDS is twice this. */
const PER_READ = 99;

/* ------------------------------------------------------------- the boxes
 * A card known once stays known. Nothing below brings it back on its own:
 * stateOfRow() calls a card due only while it is in box nought, so a deck that
 * has been got right all the way through stays at "27 / 27" rather than
 * reading "20 due" a week later. That was the spacing, and it was switched
 * off on 2026-10-04 at the owner's word — a word known is a word known.
 *
 * The boxes are still climbed and due_at still written, because the rows
 * are worth keeping exactly as they were: the day somebody wants the
 * spacing back, it is the one line in stateOfRow() and nothing to backfill.
 * What follows is the scheme as it was, and as it would be again.
 *
 * How long a card waits before it is asked again, by the box it is in: one
 * day, three, a week, a fortnight, five weeks, eleven. Six rungs, and a card
 * that reaches the last one stays there, which is a little over four months
 * between askings — past that the thing being remembered is not the word, it
 * is the site.
 *
 * Leitner's scheme rather than SM-2, deliberately. SM-2 wants a grade out of
 * five and keeps an ease factor per card, and this page asks one question with
 * two answers: a scheduler cannot be cleverer than what it is told. Getting a
 * card wrong does not move it down a box either — it goes to box nought, due
 * now, so the card is back in the next run from the beginning and in the deck
 * of what you got wrong. MISSED below is that box.
 *
 * Days rather than a time of day, and the clock is the reader's own: a card
 * answered at eleven at night is due at eleven the next night rather than at
 * midnight in Tallinn. Nobody doing this in the evening should find their
 * deck empty because the day turned over in a city they are not in.
 */
const DAY = 86400000;
const BOXES = [1 * DAY, 3 * DAY, 7 * DAY, 14 * DAY, 35 * DAY, 77 * DAY];
const MAX_BOX = BOXES.length;

/* And box nought, which is not a rung: it is the card you pressed Show me
 * again on. The row stays rather than being deleted, so that the one thing
 * somebody wants after a run — "show me the ones I got wrong" — is a fact in
 * the table rather than something they have to remember.
 *
 * It is a box and not a column of its own because every read of this table
 * already reads the box, and a second column would be a second thing every
 * query had to say something about. Nought is below the first rung and above
 * nothing at all, which is exactly what a missed card is.
 */
const MISSED = 0;

/* The deck that is not a deck: every card, from every deck, that is sitting
   in box nought. It is assembled per request out of rows this person owns —
   there is no row in flashcard_decks for it and there never will be — and its
   id is reserved, so tools/validate.mjs refuses a shipped deck that claims
   the name. */
const MISSED_DECK = 'missed';

/* ---------------------------------------------------------- the stages
 * The four levels the decks page groups its rows under are stages now, and
 * two of them open on how many words this person knows: a hundred for Getting
 * by, four hundred for Going deeper. First words is always open, and so is At
 * a restaurant, which is named in no GATES entry on purpose — the four decks
 * between the door and the bill are what this site is about, and a stranger
 * at nought words gets them beside the first words rather than behind a
 * count. Adding `eat` here is the whole of gating it later.
 *
 * What is counted is what is *known* — every shipped card in a box above
 * nought, which is the same count the row's "9 / 22" is drawn from — rather
 * than what has been seen. That is WaniKani's rule and not Duolingo's: the
 * next level there opens when enough of the last one has reached a stage of
 * the spacing, and here that stage is the first rung, because this page
 * asks one question and has one answer to count. A deck somebody wrote does
 * not count, whichever box its cards are in — a hundred words typed and
 * pressed Knew it on would open every stage — and neither does the deck of
 * what you got wrong, since box nought is by definition not known.
 *
 * The numbers are here rather than in data/decks.json or on the page because
 * a threshold is a rule about the count and the count is computed here; the
 * page prints whatever this answer carries, so there is one copy to move.
 * docs/handbook.md, **Which decks are open** under **Flashcards**, is why a hundred
 * and four hundred.
 */
const GATES = { more: 100, deep: 400 };

/* What a stage is shut at for somebody who knows this many words, and nought
 * where it is open. One test, used by the list and by a deck asked for by its
 * address, so the two cannot come to disagree about which stage somebody is
 * in.
 *
 * A stage that is shut does not send its decks at all. It used to send every
 * one of them and leave the page to draw the rows without their links, which
 * meant the answer carried thirty-five decks nobody could open and the page
 * had a second copy of the rule to draw them under. Now the shelf the answer
 * describes is the shelf this person has: the page knows the four headings
 * and has `gates` and `words`, so it draws the heading and the line saying
 * what opens it out of what it already holds, and there is nothing to hide.
 *
 * Signed out is nought words, so a stranger gets First words and At a
 * restaurant, which has no gate, and the two shut headings under them. That
 * is the point of the stages — a page of fifty-three rows has nothing on it to
 * say where to start — and it is the one thing about them that changed after
 * they shipped.
 *
 * With no database there is no count to hold anybody to: `ready` false means
 * nothing was read, so nothing is shut and the whole shelf is drawn out of
 * the file, the way it was before any of this. A deck in no stage — one
 * somebody wrote, and the two gathered ones — is never held, which is what
 * `GATES[level]` being undefined says, and it is what holds the restaurant
 * stage open too.
 */
function shutAt(level, words, ready, gates) {
  if (!ready) return 0;
  const gate = gates[level] || 0;
  return gate > words ? gate : 0;
}

/* ------------------------------------------------------- find your level
 * The other way a stage opens: the test in ./_level.js, whose header is the
 * argument. Somebody it has placed at a stage has that stage and every one
 * under it open whatever their count of words — which is said to the page,
 * and to the app, as the stage opening at nought: `gates` in every answer is
 * what the stages open at *for this person*, so the one question either of
 * them asks, whether the gate is past the count, goes on being the whole of
 * the rule and neither needed to learn a second one.
 *
 * The count itself is not touched. Nothing is marked known that nobody
 * turned over: "you know 134 words" stays a fact, the deck of what you know
 * stays what you answered, and the decks that were skipped are still on the
 * shelf to be done.
 */

/* The stage this person was placed at, or null: the highest of their rows
   under LEVEL_DECK, since a test taken again on a worse day does not shut
   what an earlier one opened. Out of the rows standingOf() reads for every
   answer, so it costs no query of its own. */
function levelOf(known) {
  let at = null;
  for (const stage of STAGES) if (known.has(LEVEL_DECK + '/' + stage)) at = stage;
  return at;
}

/* GATES as they stand for somebody placed at `at`: nought for every stage up
   to and including it. */
function gatesFor(at) {
  const reach = STAGES.indexOf(at);
  return Object.fromEntries(Object.entries(GATES)
    .map(([stage, gate]) => [stage, STAGES.indexOf(stage) <= reach ? 0 : gate]));
}

/* And the other one: every card, from every deck, that this person has got
   right at least once — box one and up — to go through whenever they like.
   It is gathered out of the same rows in the same way, and its id is
   reserved for the same reason. */
const REVIEW_DECK = 'review';

/* And the deck id a lesson read is filed under in flashcard_known. Not a deck
   at all, but the row is the same shape — this person, this thing, known —
   and a table of its own for two rows a person would be a table nobody needs.
   tools/validate.mjs keeps a shipped deck from taking the name; the row's
   card_id is the lesson's id out of data/decks.json. */
const GRAMMAR_DECK = 'grammar';

/* And a song heard, the same way: card_id is the song's id. */
const SONG_DECK = 'songs';

/* And a conversation read: card_id is the conversation's id. */
const TALK_DECK = 'talks';

/* And a news story read: card_id is the story's id. */
const NEWS_DECK = 'news';

/* The deck ids a row is filed under when it is not a card: a lesson read, a
   song heard, a conversation or a story read, where the test placed somebody. A lesson
   read must not be a card in either gathered deck, nor in any count on the
   shelf — so these rows are read on their own, by standingOf() below, and
   flashcard_progress keeps no total for them. */
const FILED = [GRAMMAR_DECK, SONG_DECK, TALK_DECK, NEWS_DECK, LEVEL_DECK];

/* Whether a known row is one of those, by the key standingOf() files it
   under. */
const readRow = (key) => FILED.includes(key.slice(0, key.indexOf('/')));

/* Sixteen hex characters: a deck's id, and a card's. Minted rather than
   slugged, because neither ever appears in a link anybody sends — see
   flashcard_decks in db/schema.sql. */
const MINTED = /^[0-9a-f]{16}$/;

function mintedId() {
  return randomHex(8);
}

/* Trim, cap, and flatten the newlines somebody's phone keyboard put in, so no
   field here can be stored longer than the card that draws it. The same three
   lines ./lists.js keeps, kept here rather than shared: a feature that is
   meant to be removable in an afternoon does not put a helper in a shared
   file to be unpicked out of it later. */
function words(value, max) {
  return String(typeof value === 'string' ? value : '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/* ------------------------------------------------------------ the shipped
 * The index tools/decks.mjs writes from data/decks.json, and one file per
 * deck, lesson and song, read through ./_decks.js and the five-minute
 * per-isolate cache every other data file on this site is read through. The
 * shelf is drawn from the index — every deck with the ids of its cards, every
 * lesson and song without its body — and a thing asked for by its id comes
 * out of its own file — the source is read only by the two gathered decks
 * below, when their rows span more than a few decks. tools/validate.mjs
 * holds every deck, lesson and song to its shape, so nothing here has to.
 */
/* An example, where a card has one: the Estonian, and what it means in each
   language the deck is written in. Held to the shape here rather than trusted,
   because it is drawn as two lines and a half-written one would be a card with a
   stray sentence on it. The two asked for are the two the page cannot do
   without — the Estonian, and the English every other language falls back to;
   the rest ride along beside them. */
function isSentence(value) {
  return !!value && typeof value.et === 'string' && value.et !== '' &&
    typeof value.en === 'string' && value.en !== '';
}

/* A deck on the shelf, by its id: a row of the index, with the ids of its
   cards and never the cards. */
function shippedDeck(decks, id) {
  return decks.find((d) => d.id === id) || null;
}

/* A lesson as the page reads it: its name and line for the shelf, its body
   when it is the one open, and whether this person has pressed Got it on it —
   which is a known row under GRAMMAR_DECK, read the way a card's is. And the
   deck that follows it, where the lesson names one: the page draws that deck
   straight under the lesson's tile, and Got it goes on into it rather than
   back to the shelf. And which heading the lesson is drawn under — "cases"
   for the five taught one at a time, nothing for the rest — which the page
   reads to draw the shelf and the lesson's eyebrow. */
function lessonAnswer(lesson, known, whole) {
  return {
    id: lesson.id,
    name: lesson.name,
    why: lesson.why || null,
    taste: lesson.taste || null,
    added: lesson.added || null,
    deck: lesson.deck || null,
    heading: lesson.heading || null,
    ...(whole ? { body: lesson.body } : {}),
    read: stateOf(known, GRAMMAR_DECK, lesson.id).known
  };
}

/* A deck a song, a conversation or a story points at, as its id and name:
   the page opened at one has no shelf in hand to look a deck's name up in.
   Null where it points at nothing on the shelf. */
function namedDeck(decks, id) {
  const deck = id ? shippedDeck(decks, id) : null;
  return deck ? { id: deck.id, name: deck.name } : null;
}

/* A song as the page reads it: its name and line for the shelf, and — when it
   is the one open — the video, who wrote it, the verses, and what every word means, with
   the deck a word is taught in named rather than only pointed at. The page
   opened at a song has no shelf in hand to look a deck's name up in, and a
   tap box saying "also in weather" in whatever language is not a sentence. */
function songAnswer(song, decks, known, whole) {
  const answer = {
    id: song.id,
    name: song.name,
    why: song.why || null,
    taste: song.taste || null,
    added: song.added || null,
    heard: stateOf(known, SONG_DECK, song.id).known
  };
  if (!whole) return answer;
  const words = {};
  for (const [key, word] of Object.entries(song.words || {})) {
    words[key] = { ...word, deck: namedDeck(decks, word.deck) };
  }
  return {
    ...answer,
    video: song.video,
    credit: song.credit || null,
    deck: namedDeck(decks, song.deck),
    verses: song.verses,
    words
  };
}

/* A conversation as the page reads it: its name and line for the shelf, and
   — when it is the one open — whose sheet it is, the scenes, each turn as
   the file has it, and what every word in them means, with the deck a word
   is taught in named rather than only pointed at, for the reason a song's
   is. tools/decks.mjs wrote the words into the conversation's file out of
   the glossary they share. Read is a known row under TALK_DECK, read the
   way a lesson's is. */
function talkAnswer(talk, decks, known, whole) {
  const answer = {
    id: talk.id,
    name: talk.name,
    why: talk.why || null,
    taste: talk.taste || null,
    added: talk.added || null,
    read: stateOf(known, TALK_DECK, talk.id).known
  };
  if (!whole) return answer;
  const words = {};
  for (const [key, word] of Object.entries(talk.words || {})) {
    words[key] = { ...word, deck: namedDeck(decks, word.deck) };
  }
  return { ...answer, source: talk.source || null, scenes: talk.scenes, words };
}

/* A news story as the page reads it: the headline as it was printed, what
   it means and what the story is about for the shelf, whose it is and the
   deck of its new words, which the shelf draws under it, and — when it is
   the one open — its paragraphs and what its harder words mean, each deck
   named by namedDeck(). The source goes on the shelf as well as the page,
   because a story is somebody else's and its row says whose. Read is a
   known row under NEWS_DECK, read the way a conversation's is. */
function newsAnswer(story, decks, known, whole) {
  const answer = {
    id: story.id,
    title: story.title,
    name: story.name,
    why: story.why || null,
    added: story.added || null,
    source: story.source,
    deck: namedDeck(decks, story.deck),
    read: stateOf(known, NEWS_DECK, story.id).known
  };
  if (!whole) return answer;
  const words = {};
  for (const [key, word] of Object.entries(story.words || {})) {
    words[key] = { ...word, deck: namedDeck(decks, word.deck) };
  }
  return { ...answer, paras: story.paras, words };
}

/* ------------------------------------------------------------- somebody's
 * Both halves of "a deck you wrote": the row, and only ever your own. There
 * is no second lookup that takes an id without an owner, which is what makes
 * the ownership rule a property of this file rather than of each caller.
 */
async function deckOf(env, id, user) {
  if (!user || !MINTED.test(String(id || ''))) return null;
  return env.DB
    .prepare('SELECT id, name, created_at FROM flashcard_decks WHERE id = ? AND owner = ?')
    .bind(id, user.id)
    .first();
}

async function cardsOf(env, deckId) {
  const { results } = await env.DB
    .prepare('SELECT id, front, back FROM flashcard_cards WHERE deck_id = ? ORDER BY created_at LIMIT ?')
    .bind(deckId, MAX_CARDS)
    .all();
  return results || [];
}

/* The decks this person wrote, for the shelf, each with how many cards it
   holds — a count by idx_flashcard_cards_deck, which the shelf's two numbers
   for the deck are drawn against. It used to come with a second read of the
   id of every card in them, for the count of what was due; that is the size
   less what is known now, out of flashcard_progress. */
async function ownDecks(env, user) {
  const { results } = await env.DB
    .prepare(
      'SELECT d.id AS id, d.name AS name, ' +
      '(SELECT COUNT(*) FROM flashcard_cards WHERE deck_id = d.id) AS cards ' +
      'FROM flashcard_decks d WHERE d.owner = ? ORDER BY d.updated_at DESC LIMIT ?'
    )
    .bind(user.id, MAX_DECKS)
    .all();
  return results || [];
}

/* ---------------------------------------------------- what somebody knows
 * Every answer here says how far this person has got, and until November
 * 2026 every answer worked it out by reading every row they had in
 * flashcard_known — one for every card they had ever answered — to get a
 * handful of numbers per deck: on the shelf, on every deck opened, and after
 * every card added to a deck of their own. On 2026-11-19 the heaviest learner
 * had 785 rows, and that read grew with every word they learnt. That is the
 * read rule 3 of **Every read has a price** in CLAUDE.md forbids.
 *
 * So the numbers are kept now, in flashcard_progress: a row per person and
 * deck, saying how many of its cards are known and how many missed, changed
 * in the same batch as every write that moves a card between the two — see
 * tallied() below. Each answer reads only the rows of flashcard_known it is
 * about:
 *
  *   - the rows filed under FILED, always: the lessons read, songs heard,
 *     conversations and stories read and the test's placement, a few rows,
 *     through the key's (user_id, deck_id);
 *   - the deck the address names, through the same, never more than the
 *     deck's own size;
 *   - for the missed deck, box nought, through idx_flashcard_known_box, at
 *     most MAX_CARDS rows;
 *   - for the review deck, the first MAX_CARDS known cards in
 *     idx_flashcard_known_due's order — the order the old read of everything
 *     came back in, so the order that deck has always had. `+box` keeps the
 *     planner off the box index, which would read every known row and sort
 *     them to get that order.
 *
 * Measured on production on 2026-11-19 for the heaviest learner, by
 * rows_read: every answer read 786 rows of flashcard_known. Now the filed
 * rows read 7, the tallies a row a deck answered in — 25 for them — and the
 * deck they know most of, food, 105; the review deck, the first 200 known
 * cards, 498. None of those grows with what somebody has learnt past a
 * deck's size and MAX_CARDS. The writes add two lookups on the key and an
 * upsert on flashcard_progress's to each answer.
 *
 * **Until db/schema.sql has been run again, the table is not there** —
 * the file makes it and fills it from flashcard_known in one go —
 * and the batch fails on that one error: the answer is then worked out the
 * way it always was, from one read of every row, in the same order. Not
 * remembered per isolate the way readingPins() remembers a missing column:
 * the table can arrive at any minute, and the writes below must start
 * keeping it the moment it does.
 */
const untallied = (e) => /no such table: flashcard_progress/i.test(String((e && e.message) || e));

/* What one row of flashcard_known says about its card. Known is a rung, not a
   row: a card in box nought is one somebody has seen and got wrong, which is
   the opposite of knowing it. Due is box nought and nothing else. A card got
   right stays known and is never brought back on its own — the owner's call,
   after a deck of twenty-seven read "20 due" a week after every one of them
   had been answered. due_at is still written and still climbs; it is just not
   read here, so the spacing is one line from coming back. */
function stateOfRow(row) {
  return { known: row.box > MISSED, missed: row.box === MISSED, due: row.box === MISSED };
}

/* `known`, a Map of "<deck>/<card>" to the state of each row this answer
   reads, and `tally`, a Map of deck id to { known, missed } for every deck
   this person has answered a card in. `asked` is the deck the address names,
   or nothing for the shelf. */
async function standingOf(env, user, asked) {
  const known = new Map();
  const tally = new Map();
  if (!user) return { known, tally };

  /* Written out whole rather than put together, so that tools/sqlcheck.mjs
     can ask the planner about each; the five placeholders are FILED's. */
  const reads = [
    env.DB
      .prepare('SELECT deck_id, card_id, box FROM flashcard_known WHERE user_id = ? AND deck_id IN (?, ?, ?, ?, ?)')
      .bind(user.id, ...FILED)
  ];
  if (asked === MISSED_DECK) {
    reads.push(env.DB
      .prepare('SELECT deck_id, card_id, box FROM flashcard_known WHERE user_id = ? AND box = ? ' +
               'AND deck_id NOT IN (?, ?, ?, ?, ?) ORDER BY deck_id, due_at LIMIT ?')
      .bind(user.id, MISSED, ...FILED, MAX_CARDS));
  } else if (asked === REVIEW_DECK) {
    reads.push(env.DB
      .prepare('SELECT deck_id, card_id, box FROM flashcard_known WHERE user_id = ? AND +box > ? ' +
               'AND deck_id NOT IN (?, ?, ?, ?, ?) ORDER BY deck_id, due_at LIMIT ?')
      .bind(user.id, MISSED, ...FILED, MAX_CARDS));
  } else if (asked && !FILED.includes(asked)) {
    reads.push(env.DB
      .prepare('SELECT deck_id, card_id, box FROM flashcard_known WHERE user_id = ? AND deck_id = ?')
      .bind(user.id, asked));
  }

  let rows;
  try {
    const [totals, ...got] = await env.DB.batch([
      env.DB.prepare('SELECT deck_id, known, missed FROM flashcard_progress WHERE user_id = ?').bind(user.id),
      ...reads
    ]);
    for (const row of totals.results || []) tally.set(row.deck_id, { known: row.known, missed: row.missed });
    rows = got.flatMap((one) => one.results || []);
  } catch (e) {
    if (!untallied(e)) throw e;
    rows = (await env.DB
      .prepare('SELECT deck_id, card_id, box FROM flashcard_known WHERE user_id = ? ORDER BY deck_id, due_at')
      .bind(user.id)
      .all()).results || [];
    for (const row of rows) {
      if (FILED.includes(row.deck_id)) continue;
      const was = stateOfRow(row);
      const deck = tally.get(row.deck_id) || { known: 0, missed: 0 };
      if (was.known) deck.known += 1;
      if (was.missed) deck.missed += 1;
      tally.set(row.deck_id, deck);
    }
  }
  for (const row of rows) known.set(row.deck_id + '/' + row.card_id, stateOfRow(row));
  return { known, tally };
}

/* How many of a deck's cards this person knows, out of a tally. Capped at
   the deck's size, since a card taken out of data/decks.json leaves its row
   — and its count — behind. */
function knownIn(tally, deckId, size) {
  return Math.min((tally.get(deckId) || { known: 0 }).known, size);
}

/* ------------------------------------------------------------ days in a row
 * Which days this person answered a card on, one row a day in
 * flashcard_days, for the line the front door opens with: "4 days in a row",
 * or "you've been away 9 days". **Days in a row** under **Flashcards** in
 * docs/handbook.md is the argument for counting it at all, which this page refused
 * to do until November 2026.
 *
 * The day is the reader's own, sent by the page with every answer, because a
 * streak broken by midnight in a city somebody is not in is a streak that
 * lies. It is held to two days either side of the server's — a clock set to
 * 1970 would otherwise be a year of days — and the server's is used instead
 * when it is not. Both functions survive the table's absence: a deploy lands
 * before anybody runs the CREATE, and that afternoon is a welcome with no
 * count rather than an answer that fails. */
const A_DAY = /^\d{4}-\d{2}-\d{2}$/;

function dayOf(said) {
  const server = Date.now();
  if (typeof said === 'string' && A_DAY.test(said)) {
    const at = Date.parse(said + 'T12:00:00Z');
    if (Math.abs(at - server) <= 2.5 * DAY) return said;
  }
  return new Date(server).toISOString().slice(0, 10);
}

async function noteDay(env, user, said) {
  try {
    await env.DB
      .prepare('INSERT OR IGNORE INTO flashcard_days (user_id, day) VALUES (?, ?)')
      .bind(user.id, dayOf(said))
      .run();
  } catch (e) { /* no table yet: the answer itself has already been written */ }
}

/* The last day practised and how many days ran into it, unbroken, for the
   front door's line and the line under the words on Start. What that
   means today is the page's to work out, against the reader's own today —
   this side does not know what day it is where they are. A year is as far
   back as it counts, which is a count nobody will reach before this comment
   is out of date. */
async function daysOf(env, user) {
  if (!user) return null;
  try {
    const { results } = await env.DB
      .prepare('SELECT day FROM flashcard_days WHERE user_id = ? ORDER BY day DESC LIMIT 366')
      .bind(user.id)
      .all();
    const days = (results || []).map((r) => r.day);
    if (!days.length) return null;
    let run = 1;
    while (run < days.length &&
           Date.parse(days[run - 1] + 'T12:00:00Z') - Date.parse(days[run] + 'T12:00:00Z') === DAY) run += 1;
    return { last: days[0], run: run };
  } catch (e) {
    return null;
  }
}

/* How many of the shipped cards this person knows, across every deck: the
   number the stages open on. Summed over the decks on the shelf rather than
   over every total this person has, so that a card in a deck somebody wrote —
   which is in the same tables under its own minted deck id — is never in it. */
function wordsKnown(decks, tally) {
  return decks.reduce((words, deck) => words + knownIn(tally, deck.id, deck.cards.length), 0);
}

/* What one card's row says, for callers that do not want to think about a
   card that has no row at all. Never answered is not known, not missed, and
   due — which is how an unseen card has always behaved. */
const NEW_CARD = { known: false, missed: false, due: true };

function stateOf(known, deckId, cardId) {
  return known.get(deckId + '/' + cardId) || NEW_CARD;
}

/* One deck as the page reads it, whichever kind of deck it is: one of the
   site's own out of data/decks.json, or one somebody wrote out of the two
   tables. Three callers were building this object by hand and had already
   begun to differ over `why`, which only a shipped deck has — so it is built
   in one place and the differences are the arguments.

   `known` is the Map out of standingOf(), keyed "<deck>/<card>", which is the
   same key the table is keyed on, and answering whether that card is due.

   Two booleans per card and they are not the same question. `known` is
   whether this person has ever got it right, which is what the count on the
   deck's row is made of. `due` is whether it is in the run: a card nobody
   has ever answered is due because it has never been asked, a card got
   wrong is due until it is got right, and a card answered right is not due
   again. */
function deckAnswer(deck, cards, own, known) {
  return {
    id: deck.id,
    name: deck.name,
    why: own ? null : (deck.why || null),
    /* Which stage a shipped deck is in, so that a deck opened by its address
       can be held to that stage's gate the way its row is. A deck of your own
       and the two gathered decks are in none and are never held. */
    level: own ? null : (deck.level || null),
    own: own,
    cards: cards.map((c) => {
      const was = stateOf(known, c.deck || deck.id, c.id);
      return {
        /* A card in the missed deck says which deck it is really from, so
           that answering it there writes to the row it came from rather than
           minting a second one under a deck that does not exist. */
        deck: c.deck || deck.id,
        id: c.id,
        front: c.front,
        back: c.back,
        forms: Array.isArray(c.forms) && c.forms.length ? c.forms : null,
        sentence: isSentence(c.sentence) ? c.sentence : null,
        /* How the case on a card in a lesson's deck is built, out of the
           word's three forms. Only the case decks carry it, and the validator
           holds its arithmetic; a card of somebody's own never has one. */
        build: c.build || null,
        known: was.known,
        due: was.due
      };
    })
  };
}

/* ------------------------------------------------ the two gathered decks
 * Every card, from every deck, that is sitting in box nought, as one deck —
 * and every card that has been got right at least once, as another. Each is
 * the thing people actually want after a run: show me the ones I got wrong,
 * and show me what I have learnt. They are queries rather
 * than tables: the rows are already there, and a second table holding the
 * same cards under a different name is two places for a card to be.
 *
 * The cards come back from two places, because the rows do. A shipped deck's
 * card is in that deck's own file under data/decks/, read through
 * shippedDecks() in ./_decks.js: the files of the decks the rows name, side
 * by side, when they are a few, and data/decks.json once when they are more
 * than that, which is what this read every time before the decks were cut up
 * — the subrequests a request may make are capped, and a person who knows
 * words in every deck would otherwise make fifty. One of
 * somebody's own is a row in flashcard_cards, and is fetched by id — capped,
 * like everything here, so an account that has pressed Show me again five
 * hundred times gets the first two hundred rather than a query that grows
 * without a ceiling. The review
 * deck is the one where the cap can bite for an ordinary reader — eight
 * hundred known cards is somebody who has been through everything the site
 * ships — and what it costs them is the tail of a deck they are going
 * through by choice, since nothing in it is ever due.
 *
 * Each card keeps the id of the deck it is really from, so that answering it
 * here writes to that row. Nothing is ever written under either id.
 */
async function gathered(context, user, index, id, want) {
  const { env } = context;
  if (!want.length) return null;

  const asked = want.slice(0, MAX_CARDS);
  const files = await shippedDecks(context, index, [...new Set(asked.map((one) => one.deck))]);

  const cards = [];
  const mine = [];
  for (const one of asked) {
    const deck = files.get(one.deck) || null;
    const card = deck && deck.cards.find((c) => c.id === one.card);
    if (card) cards.push({ ...card, deck: one.deck });
    else if (MINTED.test(one.deck) && MINTED.test(one.card)) mine.push(one);
  }

  /* Only over decks this person owns — the join is what keeps a card id
     somebody guessed from answering.
   *
     In runs of PER_READ, because this was one read for all of them and D1
     refuses a statement with more than a hundred parameters bound to it. The
     ceiling here is MAX_CARDS, which is two hundred, so somebody who had
     pressed Show me again on a hundred cards of their own decks got an error
     where the deck should have been — and the deck it broke is the one that
     fills up when things are going badly, which is exactly when nobody wants
     to be told to come back later. */
  for (let at = 0; at < mine.length; at += PER_READ) {
    const ids = mine.slice(at, at + PER_READ).map((one) => one.card);
    const { results } = await env.DB
      .prepare('SELECT c.id AS id, c.deck_id AS deck, c.front AS front, c.back AS back ' +
               'FROM flashcard_cards c JOIN flashcard_decks d ON d.id = c.deck_id ' +
               'WHERE d.owner = ? AND c.id IN (' + ids.map(() => '?').join(',') + ')')
      .bind(user.id, ...ids)
      .all();
    for (const row of results || []) cards.push(row);
  }

  return { id: id, name: null, why: null, cards: cards };
}

/* The rows of a person's, as the "<deck>/<card>" keys standingOf() files them
   under, split back into the two ids. */
function keyed(key) {
  const cut = key.indexOf('/');
  return { deck: key.slice(0, cut), card: key.slice(cut + 1) };
}

function missedDeck(context, user, index, known) {
  const want = [];
  known.forEach((was, key) => { if (was.missed && !readRow(key)) want.push(keyed(key)); });
  return gathered(context, user, index, MISSED_DECK, want);
}

/* Every known card, in the order the rows came. None of them is due — a card
   known stays known — so the page opens this on its rested card and Go
   through it anyway has the whole of what somebody knows to go through. */
function reviewDeck(context, user, index, known) {
  const want = [];
  known.forEach((was, key) => { if (was.known && !readRow(key)) want.push(keyed(key)); });
  return gathered(context, user, index, REVIEW_DECK, want);
}

/* ---------------------------------------------------------------- reading */

/* Which of the page's words go with an answer, when the caller says.

   Left out, `ui` is the whole block, as it always was: this page prints from
   it, and the argument in the header above for sending the block rather than
   a list of keys is still the page's. Kohuke, the flashcards' own iPhone
   app, prints two hundred of those twelve hundred strings and opens a deck
   at a time, and was being sent the other thousand with every card it asked
   for — sixty-five KB of an answer whose deck was four. So `?ui=` takes the
   beginnings of the keys a caller prints, comma-separated — `flash,account`
   — and the block is cut to the keys that start with one of them; and
   `?ui=` with nothing after it is no block at all, which is what a caller
   that already holds its strings sends for a deck. The list is the caller's,
   in the caller's code, so there is no second copy of anybody's keys on this
   side to drift. `lang` and `langs` go either way: they are three short pairs
   and the language is what the answer was settled in.

   Twelve beginnings at most and none longer than twenty-four characters, so
   a query string cannot make this a loop over anything it likes; past that
   the rest are ignored rather than refused, since the worst a short list can
   do is leave a string in English. */
const UI_PREFIXES = 12;
const UI_PREFIX_LENGTH = 24;

function wordsWanted(words, asked) {
  if (asked === null) return words;
  const prefixes = asked.split(',')
    .map((p) => p.trim())
    .filter((p) => p && p.length <= UI_PREFIX_LENGTH)
    .slice(0, UI_PREFIXES);
  const ui = {};
  for (const [key, value] of Object.entries(words.ui || {})) {
    if (prefixes.some((p) => key.startsWith(p))) ui[key] = value;
  }
  return { ...words, ui: ui };
}

export async function onRequestGet(context) {
  const { request, env } = context;

  /* The decks the site ships come out of a file, so they are drawn whatever
     the database is doing. `ready` is about the other two things this page
     can do — remembering where you got to, and the decks you wrote yourself —
     and the page says one quiet line where it is false rather than refusing
     to draw. */
  const params = new URL(request.url).searchParams;

  /* A test for Find your level: twenty-five questions out of the hundred,
     and nothing else — not the session, not the shelf, not the words, since
     the page that asks already has all three and the answer is the same
     whoever is asking. Above the database for that reason: a test is drawn
     out of a file. */
  if (params.get('level')) return json({ test: drawn(await questions(context)) }, 200);

  const ready = !!env.DB && !(await wrongDatabase(env));
  const google = googleReady(env);
  /* The shelf and the session at once: on a fresh isolate the first is a read
     of the index tools/decks.mjs writes — the decks with their card ids, the
     lessons and the songs — and neither needs the other. */
  const [index, user] = await Promise.all([
    shelf(context),
    ready ? sessionUser(request, env) : null
  ]);
  const decks = index.decks;
  const who = user ? user.username : null;
  const asked = params.get('deck') || '';

  /* Everything this answer reads about the person, side by side rather than
     one after another: what they know — standingOf() above — and either the
     deck of their own the address names or, on the shelf, the decks they
     wrote. Each is a round trip to D1, and in a row they were most of the time
     a signed-in page spent waiting before it could draw a card. */
  const [{ known, tally }, mine, own, days] = await Promise.all([
    standingOf(env, user, asked),
    asked ? deckOf(env, asked, user) : null,
    !asked && user ? ownDecks(env, user) : null,
    /* Only where the page says them: the front door, which asks with
       ?hello=1 when the address it opened on named nothing, and the shelf,
       whose Start carries the run under the count of words. */
    params.get('hello') || !asked ? daysOf(env, user) : null
  ]);

  /* What every answer below carries, whichever deck it is about: the three
     facts about this deployment and this session, the words the page will
     print them with, and what the stages open on — how many words this person
     knows, and the two numbers that count is held against — as they stand
     for this person, who may have been placed past one by the test: see
     gatesFor() above. Those go with every answer and not only the list,
     because a link to a deck in a stage that has not opened yet lands on
     that deck and the page has to be able to say so there. `level` is the
     stage the test placed them at, for the line on Start that says so. */
  const words = wordsKnown(decks, tally);
  const level = levelOf(known);
  const gates = gatesFor(level);
  const base = {
    ready: ready, google: google, user: who,
    words: words, gates: gates, level: level, days: days,
    ...wordsWanted(await wordsFor(context, params.get('lang'), DECK_LANGS), params.get('ui'))
  };

  if (asked) {
    /* The two decks that are not decks. Only ever this person's own rows, so
       there is nothing here to own and nothing to check beyond having a
       session — and nothing to answer without one. */
    if (asked === MISSED_DECK || asked === REVIEW_DECK) {
      const which = asked === MISSED_DECK ? missedDeck : reviewDeck;
      const got = user ? await which(context, user, index, known) : null;
      if (!got) return json({ ...base, error: 'not-found' }, 404);
      const answer = deckAnswer(got, got.cards, false, known);
      answer[asked] = true;
      return json({ ...base, deck: answer }, 200);
    }

    if (mine) {
      const cards = await cardsOf(env, mine.id);
      return json({ ...base, deck: deckAnswer(mine, cards, true, known) }, 200);
    }

    /* The deck, the lesson, the song, the conversation or the story the
       address names, out of its own file: a deck with its cards, and the
       other four — which open at the same kind of address — whole. */
    const found = await shippedOne(context, index, asked);
    if (found && found.kind === 'deck') return json({ ...base, deck: deckAnswer(found.one, found.one.cards, false, known) }, 200);
    if (found && found.kind === 'lesson') return json({ ...base, lesson: lessonAnswer(found.one, known, true) }, 200);
    if (found && found.kind === 'song') return json({ ...base, song: songAnswer(found.one, decks, known, true) }, 200);
    if (found && found.kind === 'talk') return json({ ...base, talk: talkAnswer(found.one, decks, known, true) }, 200);
    if (found && found.kind === 'story') return json({ ...base, story: newsAnswer(found.one, decks, known, true) }, 200);

    /* A deck id that is somebody else's, one that was deleted, and one that
       was never anything are the same answer. */
    return json({ ...base, error: 'not-found' }, 404);
  }

  /* How many of a deck this person knows, and how many of it are waiting for
     them now. The second is the one the row prints when it is not nought —
     "6 due" is a reason to open a deck and "9 / 22" is a fact about one.

     A card in box nought counts towards the second and not the first, and
     that is the whole of what box nought means: it is not known, and it is
     due. It used to be left out of both, which made the row disagree with the
     deck behind it — nine of twenty-two known and nothing said to be waiting,
     and then opening it ran the three cards that had been got wrong. The run
     was right. Getting a word wrong does not take it out of the deck it
     belongs to — see mark() below, and **The deck of what you got wrong** in
     docs/handbook.md — so the row says so.

     It is waiting in the missed deck as well, and those are the same cards
     counted in two places on purpose. One place is the deck they came from
     and the other is every deck at once.

     Both numbers come out of the deck's tally: a card is known, or it is
     waiting — never answered, or got wrong — so what is due is the size less
     what is known. */

  /* And only the decks on the shelf this person has. A stage that has not
     opened sends none of its rows — shutAt() above says why, and the page
     draws its heading and the line saying what opens it out of `gates` and
     `words`, which every answer carries. A deck asked for by its address is
     not filtered, here or above: an arrival from a search result is not the
     list, and **Which decks are open** in docs/handbook.md says why each of the two
     is held differently. */
  const list = decks.filter((d) => !shutAt(d.level, words, ready, gates)).map((d) => ({
    id: d.id,
    name: d.name,
    why: d.why || null,
    /* The line its card on the Start view shows, where the file gives one —
       `tasted` in tools/validate.mjs holds it to the deck's own words — and
       the day it went in, which is what that view calls new or does not. */
    taste: d.taste || null,
    added: d.added || null,
    level: d.level || null,
    cards: d.cards.length,
    known: knownIn(tally, d.id, d.cards.length),
    due: d.cards.length - knownIn(tally, d.id, d.cards.length),
    own: false
  }));

  /* And the two that are assembled rather than stored, at the top where they
     belong: what somebody got wrong is the most useful thing on this page and
     the only part of it they did not choose, and what they have learnt is the
     other thing worth going back over. Each is left out entirely when it is
     empty — a row reading "0" would be a standing reminder of nothing.

     The review row counts every known card as its size and nothing as due,
     since a known card never is, so it reads "40 / 40" — the sentence every
     row says once there is nothing left to do in it. Summed over every
     tally this person has — a deck of their own, and one taken off the
     shelf since, included — as the two decks themselves are gathered. */
  let learnt = 0;
  let missed = 0;
  tally.forEach((deck) => { learnt += deck.known; missed += deck.missed; });
  if (learnt > 0) {
    list.unshift({
      id: REVIEW_DECK,
      name: null,
      why: null,
      level: null,
      cards: learnt,
      known: learnt,
      due: 0,
      own: false,
      review: true
    });
  }
  if (missed > 0) {
    list.unshift({
      id: MISSED_DECK,
      name: null,
      why: null,
      level: null,
      cards: missed,
      known: 0,
      due: missed,
      own: false,
      missed: true
    });
  }

  if (own) {
    own.forEach((row) => {
      list.push({
        id: row.id,
        name: row.name,
        why: null,
        cards: row.cards,
        level: null,
        known: knownIn(tally, row.id, row.cards),
        due: row.cards - knownIn(tally, row.id, row.cards),
        own: true
      });
    });
  }

  /* And the lessons, every one, with whether each has been read. They are in
     no stage and behind no gate: they are a file, prose, and the argument for
     holding a deck back — fifty-three rows with nothing saying where to start —
     does not reach five tiles under a heading of their own. */
  const lessons = index.lessons.map((l) => lessonAnswer(l, known, false));

  /* And the songs, on the same footing: a file, behind no gate, each with
     whether it has been heard. */
  const songs = index.songs.map((s) => songAnswer(s, decks, known, false));

  /* And the conversations, each with whether it has been read, and the news
     the same. */
  const talks = index.talks.map((c) => talkAnswer(c, decks, known, false));
  const news = index.news.map((n) => newsAnswer(n, decks, known, false));

  return json({ ...base, decks: list, lessons: lessons, songs: songs, talks: talks, news: news }, 200);
}

/* ---------------------------------------------------------------- writing */

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!env.DB) return json({ error: 'no-database' }, 503);
  /* A preview deployment holding the live database, or the reverse. A deck
     written while checking a change must not be a deck on the live site. */
  if (await wrongDatabase(env)) return json({ error: 'wrong-database' }, 503);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'malformed' }, 400);
  }

  const action = body.action;

  /* The one write here that asks for nobody, and it is above the session for
     that reason. Everything else on this page is about you — your decks, your
     progress — and this one is about the card: the decks turn over signed out,
     most of the people reading them are, and a mistake nobody can report
     without making an account is a mistake nobody reports. */
  if (action === 'report') return countUse(context, 'flashcards', action, report(context, body));

  /* Every other write, the two that only say a card was known included. There
     is nothing else on this page filed under anything but an account. */
  const user = await sessionUser(request, env);
  if (!user) return json({ error: 'signed-out' }, 401);
  const counted = (answer) => countUse(context, 'flashcards', action, answer, user);

  if (action === 'deck')   return counted(newDeck(context, body, user));
  if (action === 'knew')   return counted(mark(context, body, user, true));
  if (action === 'again')  return counted(mark(context, body, user, false));
  /* Starting a deck again is about this person's own rows and not about the
     deck, so it is routed above the ownership check with the two above it: a
     built-in deck has no row to own and is the one most likely to be reset. */
  if (action === 'reset')  return counted(reset(context, user, body.deck));
  if (action === 'placed') return counted(place(context, body, user));

  /* Everything left names a deck of this person's own, and reading it is how
     the ownership rule is applied — once, here, rather than in each of the
     four below. */
  const deck = await deckOf(env, body.deck, user);
  if (!deck) return json({ error: 'not-found' }, 404);

  if (action === 'rename')   return counted(rename(context, body, user, deck));
  if (action === 'drop')     return counted(dropDeck(context, user, deck));
  if (action === 'card')     return counted(addCard(context, body, user, deck));
  if (action === 'uncard')   return counted(dropCard(context, body, user, deck));
  if (action === 'editcard') return counted(editCard(context, body, user, deck));

  return json({ error: 'action' }, 400);
}

/* One of your own decks, whole, which is what every write that changes a deck
   comes back with — the page redraws from it rather than patching the row it
   just changed. */
async function ownDeckAnswer(env, deck, user) {
  /* The same reads the page's own load of this deck does, rather than a
     second query shaped almost like them: one place in this file knows how
     that table is read, and it is standingOf(). */
  const [cards, { known }] = await Promise.all([cardsOf(env, deck.id), standingOf(env, user, deck.id)]);
  return deckAnswer(deck, cards, true, known);
}

/* ------------------------------------------------------------ the tallies
 * flashcard_progress is only worth reading while it agrees with
 * flashcard_known, so a write that moves a card between known, missed and
 * nothing is sent in one batch with the statement that moves its deck's
 * totals the same way — D1 runs a batch as one transaction, so the two
 * cannot come apart. The total goes first, because it is worked out from the
 * row as it stands before the write: a card answered twice in a row, or got
 * wrong again, changes nothing.
 *
 * Until db/schema.sql has been run again the table is not there, and
 * the batch is sent again without it — every time rather than remembered,
 * so that the first write after the table arrives keeps it. Nothing is lost
 * by the writes before then: the file counts every row there is when it
 * fills the table. The rows filed under FILED are never tallied; standingOf()
 * reads them for what they are.
 */
async function tallied(env, total, writes) {
  try {
    return await env.DB.batch([total, ...writes]);
  } catch (e) {
    if (!untallied(e)) throw e;
    return env.DB.batch(writes);
  }
}

/* How a card's row standing as it does now, and the box it goes to,
   change its deck's totals: ?4 is 1 for a card now known and 0 for one now
   missed, and what the row was is taken off. One lookup a side on
   flashcard_known's key, and an upsert on flashcard_progress's. The WHERE
   true is SQLite's: without it the parser cannot tell an upsert's ON
   CONFLICT from a join's ON. */
const MOVE_TALLY =
  'INSERT INTO flashcard_progress (user_id, deck_id, known, missed) ' +
  'SELECT ?1, ?2, ' +
  '?4 - COALESCE((SELECT box > 0 FROM flashcard_known WHERE user_id = ?1 AND deck_id = ?2 AND card_id = ?3), 0), ' +
  '1 - ?4 - COALESCE((SELECT box = 0 FROM flashcard_known WHERE user_id = ?1 AND deck_id = ?2 AND card_id = ?3), 0) ' +
  'WHERE true ' +
  'ON CONFLICT (user_id, deck_id) DO UPDATE SET ' +
  'known = flashcard_progress.known + excluded.known, missed = flashcard_progress.missed + excluded.missed';

async function heldDecks(env, user) {
  const row = await env.DB
    .prepare('SELECT COUNT(*) AS n FROM flashcard_decks WHERE owner = ?')
    .bind(user.id)
    .first();
  return row ? row.n : 0;
}

/* A deck starts as a name and nothing in it. The empty state is a real one
   and the page draws it: a deck with no cards is the form that adds the
   first, rather than a deck that refuses to open. */
async function newDeck(context, body, user) {
  const { env } = context;

  const name = words(body.name, MAX_NAME);
  if (!name) return json({ error: 'name' }, 400);
  if (await heldDecks(env, user) >= MAX_DECKS) return json({ error: 'too-many' }, 429);

  const now = Date.now();
  const deck = { id: mintedId(), name: name, created_at: now };
  await env.DB
    .prepare('INSERT INTO flashcard_decks (id, owner, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .bind(deck.id, user.id, name, now, now)
    .run();

  return json({ deck: await ownDeckAnswer(env, deck, user) }, 200);
}

async function rename(context, body, user, deck) {
  const { env } = context;

  const name = words(body.name, MAX_NAME);
  if (!name) return json({ error: 'name' }, 400);

  await env.DB
    .prepare('UPDATE flashcard_decks SET name = ?, updated_at = ? WHERE id = ? AND owner = ?')
    .bind(name, Date.now(), deck.id, user.id)
    .run();

  deck.name = name;
  return json({ deck: await ownDeckAnswer(env, deck, user) }, 200);
}

/* And it takes everything in it, including what its owner had learnt off it.
   There is no archive and no undo: what this deletes is a list of words
   somebody typed, and keeping a copy of it against their wishes would be the
   site deciding it knew better.

   Only the owner can study their own deck — deckOf() opens it for nobody
   else — so every progress row on it is theirs, and naming them makes the
   delete a lookup on flashcard_known's key (user_id, deck_id, card_id)
   rather than a walk of every learner's rows: 2,737 of them in November
   2026. The same in dropCard() below. The deck's tally goes with them. */
async function dropDeck(context, user, deck) {
  const { env } = context;

  await tallied(env, env.DB.prepare('DELETE FROM flashcard_progress WHERE user_id = ? AND deck_id = ?').bind(user.id, deck.id), [
    env.DB.prepare('DELETE FROM flashcard_known WHERE user_id = ? AND deck_id = ?').bind(user.id, deck.id),
    env.DB.prepare('DELETE FROM flashcard_cards WHERE deck_id = ?').bind(deck.id),
    env.DB.prepare('DELETE FROM flashcard_decks WHERE id = ? AND owner = ?').bind(deck.id, user.id)
  ]);

  return json({ dropped: deck.id }, 200);
}

async function addCard(context, body, user, deck) {
  const { env } = context;

  const front = words(body.front, MAX_SIDE);
  const back = words(body.back, MAX_SIDE);
  if (!front) return json({ error: 'front' }, 400);
  if (!back) return json({ error: 'back' }, 400);

  const row = await env.DB
    .prepare('SELECT COUNT(*) AS n FROM flashcard_cards WHERE deck_id = ?')
    .bind(deck.id)
    .first();
  if (row && row.n >= MAX_CARDS) return json({ error: 'full' }, 429);

  const now = Date.now();
  await env.DB.batch([
    env.DB
      .prepare('INSERT INTO flashcard_cards (id, deck_id, front, back, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(mintedId(), deck.id, front, back, now),
    env.DB.prepare('UPDATE flashcard_decks SET updated_at = ? WHERE id = ?').bind(now, deck.id)
  ]);

  return json({ deck: await ownDeckAnswer(env, deck, user) }, 200);
}

/* The card goes and what its owner knew about it goes with it. Leaving the
   progress row would put a card somebody deleted back into their count the
   next time a card was minted with the same id, which is never — but the row
   would still be a fact about nothing. And the deck's tally gives up what
   the row was worth, worked out from the row before it goes. */
async function dropCard(context, body, user, deck) {
  const { env } = context;

  const id = String(typeof body.card === 'string' ? body.card : '');
  if (!MINTED.test(id)) return json({ error: 'not-found' }, 404);

  const now = Date.now();
  const total = env.DB
    .prepare('UPDATE flashcard_progress SET ' +
             'known = known - COALESCE((SELECT box > 0 FROM flashcard_known WHERE user_id = ?1 AND deck_id = ?2 AND card_id = ?3), 0), ' +
             'missed = missed - COALESCE((SELECT box = 0 FROM flashcard_known WHERE user_id = ?1 AND deck_id = ?2 AND card_id = ?3), 0) ' +
             'WHERE user_id = ?1 AND deck_id = ?2')
    .bind(user.id, deck.id, id);
  await tallied(env, total, [
    env.DB.prepare('DELETE FROM flashcard_known WHERE user_id = ? AND deck_id = ? AND card_id = ?').bind(user.id, deck.id, id),
    env.DB.prepare('DELETE FROM flashcard_cards WHERE id = ? AND deck_id = ?').bind(id, deck.id),
    env.DB.prepare('UPDATE flashcard_decks SET updated_at = ? WHERE id = ?').bind(now, deck.id)
  ]);

  return json({ deck: await ownDeckAnswer(env, deck, user) }, 200);
}

/* Both sides, changed in place. `created_at` is left alone on purpose: it is
   what cardsOf() orders by, and a typo fixed a week later must not jump that
   word to the back of the editor or to the front of the next run — see
   startRun() in assets/flashcard.js for what "the front" means there. A card
   that has been learnt keeps what it has been learnt as, wrong side and all;
   editing the words is not a way to reset its box, and dropping the card
   and adding it again already does that for anybody who wants it. */
async function editCard(context, body, user, deck) {
  const { env } = context;

  const id = String(typeof body.card === 'string' ? body.card : '');
  if (!MINTED.test(id)) return json({ error: 'not-found' }, 404);

  const front = words(body.front, MAX_SIDE);
  const back = words(body.back, MAX_SIDE);
  if (!front) return json({ error: 'front' }, 400);
  if (!back) return json({ error: 'back' }, 400);

  const now = Date.now();
  await env.DB.batch([
    env.DB
      .prepare('UPDATE flashcard_cards SET front = ?, back = ? WHERE id = ? AND deck_id = ?')
      .bind(front, back, id, deck.id),
    env.DB.prepare('UPDATE flashcard_decks SET updated_at = ? WHERE id = ?').bind(now, deck.id)
  ]);

  return json({ deck: await ownDeckAnswer(env, deck, user) }, 200);
}

/* ----------------------------------------------------------- knew it, or not
 * The whole of what an account buys here, and the only write most people will
 * ever make. Two actions, each writing the card's row whatever was there:
 * knowing it puts it up a box, and getting it wrong puts it in box nought —
 * see flashcard_known in db/schema.sql. Each goes with its deck's tally,
 * tallied() above, unless the row is filed under FILED rather than a card.
 *
 * The card is checked against the deck it claims to be in, whichever kind of
 * deck that is. Without that, this route would write any pair of strings a
 * request cared to send into a table nobody ever looks at closely.
 */
async function mark(context, body, user, knew) {
  const { env } = context;

  const deckId = String(typeof body.deck === 'string' ? body.deck : '');
  const cardId = String(typeof body.card === 'string' ? body.card : '');

  let real = false;
  if (MINTED.test(deckId)) {
    const deck = await deckOf(env, deckId, user);
    if (deck && MINTED.test(cardId)) {
      const row = await env.DB
        .prepare('SELECT id FROM flashcard_cards WHERE id = ? AND deck_id = ?')
        .bind(cardId, deckId)
        .first();
      real = !!row;
    }
  } else if (deckId === GRAMMAR_DECK && WRITTEN.test(cardId)) {
    /* A lesson read is a card known, under the one deck id no deck has, and
       the lesson has to be one the file ships for the same reason a card
       does. It climbs the boxes like a card and nothing reads which box it
       is in: known is the whole of the fact. */
    real = (await shelf(context)).lessons.some((l) => l.id === cardId);
  } else if (deckId === SONG_DECK && WRITTEN.test(cardId)) {
    /* And a song heard, under its own. */
    real = (await shelf(context)).songs.some((s) => s.id === cardId);
  } else if (deckId === TALK_DECK && WRITTEN.test(cardId)) {
    /* And a conversation read, under its own. */
    real = (await shelf(context)).talks.some((c) => c.id === cardId);
  } else if (deckId === NEWS_DECK && WRITTEN.test(cardId)) {
    /* And a story read, under its own. */
    real = (await shelf(context)).news.some((n) => n.id === cardId);
  } else if (WRITTEN.test(deckId) && WRITTEN.test(cardId)) {
    /* On the shelf and in that deck, by the card ids the index carries: no
       deck's file is read to say a card was known. */
    const deck = shippedDeck((await shelf(context)).decks, deckId);
    real = !!deck && deck.cards.includes(cardId);
  }
  if (!real) return json({ error: 'not-found' }, 404);

  /* Knew it: up a box, with the date that box would bring it back on —
     written and not read, see the boxes above: known is known. The box it
     goes to is read first rather than nudged in SQL, because "the next one
     after whatever it is now, and not past the last" is an arithmetic nobody
     should have to read out of an UPDATE — and the row usually does not
     exist yet, which is a card arriving in box one.

     Show me again: into box nought, where the missed deck finds it — rather
     than deleted, which is what this did before there was a missed deck and
     which threw away the one thing somebody wanted to look at afterwards.
     Due now, so it is in the next run of its own deck as well: getting a
     card wrong should not take it out of the deck it belongs to. */
  const now = Date.now();
  let box = MISSED;
  if (knew) {
    const had = await env.DB
      .prepare('SELECT box FROM flashcard_known WHERE user_id = ? AND deck_id = ? AND card_id = ?')
      .bind(user.id, deckId, cardId)
      .first();
    box = Math.min((had ? had.box : 0) + 1, MAX_BOX);
  }
  const write = env.DB
    .prepare('INSERT OR REPLACE INTO flashcard_known (user_id, deck_id, card_id, seen_at, box, due_at) ' +
             'VALUES (?, ?, ?, ?, ?, ?)')
    .bind(user.id, deckId, cardId, now, box, knew ? now + BOXES[box - 1] : now);
  if (FILED.includes(deckId)) await write.run();
  else await tallied(env, env.DB.prepare(MOVE_TALLY).bind(user.id, deckId, cardId, knew ? 1 : 0), [write]);

  /* Either answer is a day practised: a word got wrong was still a word
     looked at. See daysOf() above. */
  await noteDay(env, user, body.day);

  return json({ ok: true }, 200);
}

/* The answers to a test, marked here and filed: one row under LEVEL_DECK
   naming the stage they come to. The page sends what was said to each
   question it asked — `answers`, [{ id, said }] — and never what it made of
   them; an id that is not a question, or is one twice, is dropped, and so is
   anything past the length of a test. What comes back is where these answers
   put somebody, which is not always where they stand: levelOf() reads the
   highest row, and the shelf the page asks for next carries that. */
async function place(context, body, user) {
  const { env } = context;

  const all = await questions(context);
  const length = Object.values(LEVEL_DRAW).reduce((sum, n) => sum + n, 0);
  const asked = new Set();
  const marks = [];
  for (const one of Array.isArray(body.answers) ? body.answers.slice(0, length) : []) {
    const question = one && all.find((q) => q.id === one.id);
    if (!question || asked.has(question.id)) continue;
    asked.add(question.id);
    marks.push({ stage: question.stage, mark: marked(question, one.said) });
  }
  if (!marks.length) return json({ error: 'malformed' }, 400);

  const at = placed(marks);
  await env.DB
    .prepare('INSERT OR REPLACE INTO flashcard_known (user_id, deck_id, card_id, seen_at, box, due_at) VALUES (?, ?, ?, ?, 1, 0)')
    .bind(user.id, LEVEL_DECK, at, Date.now())
    .run();

  return json({ placed: at }, 200);
}

/* Start a deck again: this person's rows for it, and nobody else's. Reachable
   for a built-in deck as well as for one of your own, which is why it is not
   behind the ownership check the four above share — deckId is bound, never
   concatenated, and the user_id in the WHERE is the session's. */
async function reset(context, user, deckId) {
  const { env } = context;

  const id = String(deckId || '');
  if (!MINTED.test(id) && !WRITTEN.test(id)) return json({ error: 'not-found' }, 404);

  /* The review deck has nothing of its own to forget: it is every known row
     there is, and "forget everything I know" is not a button this site
     offers, so the page never sends this and the route refuses it rather
     than deleting nothing under a name and reporting that it did. And a
     placement is not a deck to start again: the test is taken again
     instead, and what it opened stays open. */
  if (id === REVIEW_DECK || id === LEVEL_DECK) return json({ error: 'not-found' }, 404);

  /* Emptying the missed deck is not deleting a deck's rows — it is taking the
     nought off every card that is in it, wherever it came from. Those cards go
     back to being unseen, which is what "forget what I know" means there —
     and every deck's tally has nothing missed in it. Both through the
     person's own rows: idx_flashcard_known_box, and the tallies' key. */
  if (id === MISSED_DECK) {
    await tallied(env, env.DB.prepare('UPDATE flashcard_progress SET missed = 0 WHERE user_id = ? AND missed > 0').bind(user.id), [
      env.DB.prepare('DELETE FROM flashcard_known WHERE user_id = ? AND box = ?').bind(user.id, MISSED)
    ]);
    return json({ reset: id }, 200);
  }

  await tallied(env, env.DB.prepare('DELETE FROM flashcard_progress WHERE user_id = ? AND deck_id = ?').bind(user.id, id), [
    env.DB.prepare('DELETE FROM flashcard_known WHERE user_id = ? AND deck_id = ?').bind(user.id, id)
  ]);

  return json({ reset: id }, 200);
}

/* ------------------------------------------------------- this card is wrong
 * The Estonian on this site is mine. The forms are the forms of common words
 * and I am confident in them; none of it has been read by anybody who grew up
 * with the language. The people turning the cards over are the only
 * proofreaders this deck has, and until now they had nowhere to say so.
 *
 * One press, no box to type in, no reason to choose from: what a reader can
 * tell me reliably is *that* something on this card is wrong, and the language
 * they were reading it in — which is two thirds of finding it, because a card's
 * back is written in three. Everything else is mine to look at.
 *
 * Nothing comes back but ok. There is no count on the card and there will not
 * be one: a number under a word would tell somebody learning it to distrust a
 * card that is very often perfectly right.
 */
async function report(context, body) {
  const { request, env } = context;

  /* The fingerprint is the whole of who this row belongs to, so without the
     salt there is nothing to file it under. Fail closed rather than write a
     row every press adds to — see /api/v1/saves, which takes the same bargain for
     the same reason. */
  if (!env.SAVE_SALT) return json({ error: 'no-salt' }, 503);

  const deckId = String(typeof body.deck === 'string' ? body.deck : '');
  const cardId = String(typeof body.card === 'string' ? body.card : '');

  /* Only a card the site ships, and only one that is really in the deck it
     claims to be in. A deck somebody wrote has an editor with a Remove on
     every row, so a report about one would be a loop; a pair of strings that
     is in no deck at all is what this check exists to keep out of the table. */
  if (!WRITTEN.test(deckId) || !WRITTEN.test(cardId)) return json({ error: 'not-found' }, 404);
  const deck = shippedDeck((await shelf(context)).decks, deckId);
  if (!deck || !deck.cards.includes(cardId)) return json({ error: 'not-found' }, 404);

  /* Settled the same way the page's words are, against the same three, so
     what is stored is a language a card actually has a back in rather than
     whatever was sent. A report says which of the backs was on screen, and
     there are three of those. */
  const { lang } = await wordsFor(context, body.lang, DECK_LANGS);

  const hash = await fingerprint(
    env.SAVE_SALT, clientIp(request), request.headers.get('user-agent') || ''
  );
  const now = Date.now();

  /* The table arrives by hand and a deploy does not wait for it, so there is
     always an afternoon where this code knows about it and the database does
     not. That afternoon is a press that says it did not work — which is true —
     rather than a 500, which is the one thing a route here must never answer. */
  try {
    const seen = await env.DB
      .prepare('SELECT COUNT(*) AS n FROM flashcard_reports WHERE ip_hash = ? AND created_at > ?')
      .bind(hash, now - HOUR)
      .first();
    if (seen && seen.n >= REPORTS_PER_HOUR) return json({ error: 'often' }, 429);

    /* OR IGNORE, because the fingerprint is in the primary key: pressing the
       same card again from the same network is the same person saying the same
       thing, and the answer is still yes. */
    await env.DB
      .prepare('INSERT OR IGNORE INTO flashcard_reports (deck_id, card_id, lang, ip_hash, created_at) ' +
               'VALUES (?, ?, ?, ?, ?)')
      .bind(deckId, cardId, lang, hash, now)
      .run();
    context.waitUntil(forgetFingerprints(env));
  } catch (e) {
    return json({ error: 'no-table' }, 503);
  }

  return json({ ok: true }, 200);
}
