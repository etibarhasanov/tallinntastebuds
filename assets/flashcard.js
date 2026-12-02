/**
 * Tallinn Tastebuds — /flashcard.html, and flashcard.tallinntastebuds.ee.
 *
 * WHAT THIS PAGE IS
 *
 * A site about eating in Tallinn is read mostly by people who cannot read the
 * menu. This is the other half of that: fifty-three decks of Estonian, two
 * thousand five hundred cards, Estonian on the front and what it
 * means on the back, and one card at a time with two words under it — Knew
 * it, and Show me again. Over the card, how the sitting is going; under it,
 * on the face that asks, the first letters of the answer for anybody who
 * wants them.
 *
 * THE BACK IS IN THE LANGUAGE THE PAGE IS BEING READ IN
 *
 * The decks the site ships say what a card means in three: English,
 * Azerbaijani and Russian. Which one a card is turned over into is not a choice
 * anybody makes here — it is whichever of those three this page is being read
 * in, out of ?lang=, ttb.lang or the browser's own languages, and English for
 * anybody who asked for one of the site's other seven. means() below is the
 * whole of it, and the reason it is one function is that a deck somebody wrote
 * has one side in one language and nothing to pick.
 *
 * THREE, WHERE EVERY OTHER PAGE HAS TEN
 *
 * This is the one page on the site that speaks fewer languages than the site
 * does, switch and all, and the header of DECK_LANGS in
 * functions/api/_lib.js is the whole of why: the back of a flashcard is the
 * lesson rather than the chrome around it, and a Finnish door around one
 * thousand nine hundred and sixty English answers is a promise the cards
 * cannot keep.
 * Nothing on this side knows the list — the route narrows it and sends what is
 * left, the same way it settles which of them this is being read in.
 *
 * Learning Estonian through an English you are shaky in is two languages'
 * work, and the people this site is written for are the ones it was hardest
 * on. See **Flashcards** in docs/handbook.md.
 *
 * It is on its own hostname because it is not the map, and a sixth card on
 * the account page reading "Flashcards" would have been a second product
 * filed under somebody's saved places.
 * functions/_middleware.js is what makes the subdomain the front door to this
 * page and sends every other address on it back to the map; the page itself
 * answers at /flashcard on every host, including the previews under
 * *.tallinntastebuds.pages.dev where a subdomain of the live domain cannot
 * exist at all.
 *
 * functions/flashcard.js serves the document. What that route is for is the
 * decks the site ships being indexed, so it writes the deck's own head and
 * its words into the page as text. Nothing here depends on that having happened — every answer this page
 * draws it fetches for itself, the route is an improvement on the load rather
 * than a requirement for it, and the <main> it writes into is emptied by
 * render() before anything is drawn.
 *
 * AND THE GRAMMAR, WHICH IS READ RATHER THAN TURNED OVER
 *
 * Six lessons sit on the shelf under a heading of their own, after the first
 * stage: why a noun has three forms, why Tallinn's street signs wear the
 * second of them, and the fourteen cases they open, why a verb does and every tense it grows into, and how an adjective compares and
 * what it is made from — and the last of those is followed by a deck of
 * comparatives, the way each case lesson is by its cards. Under them, a
 * second heading teaches the cases one at a time — five short lessons, each
 * followed by a deck of cards that uses only what it taught. Got it on a
 * lesson with a deck goes on into the deck rather than back to the shelf,
 * under either heading. A lesson is a tile
 * like a deck's and opens at the same kind of address, and what it opens to is
 * prose — paragraphs, small headings, a paradigm or two and the sentences that
 * use them, every form and every sentence a press that says it aloud — with
 * one filled action at its foot, Got it, which marks it read and goes back to
 * the shelf.
 * The mark is a known row under the deck id GRAMMAR below, written by the
 * same action a card is and kept in this tab the same way when there is no
 * account to write it to. lessonCard() is the whole of the drawing, and
 * **Grammar, which is read rather than turned over** under **Flashcards** in
 * docs/handbook.md is the reasoning.
 *
 * AND THE SONGS, WHICH ARE LISTENED TO
 *
 * After the grammar, a heading of songs: a tile for each, and the deck of its
 * words beside it as an ordinary row. A song opens to the video and the song
 * line by line, what each line means under it and every word in it a press
 * that opens a box saying what that word means there. Heard it at the foot is
 * Got it again, under the deck id SONGS. songCard() is the drawing, and
 * **Songs, which are listened to** under **Flashcards** in docs/handbook.md is the
 * reasoning.
 *
 * AND THE CONVERSATIONS, WHICH ARE READ
 *
 * After the songs, a heading of conversations: ten sheets from Keeletee's B1
 * course, each a question put to four people, or a scene at a restaurant
 * table, every turn the Estonian with what it means under it in the language
 * the page is being read in and a speaker beside it that says the turn aloud.
 * Read it at the foot is Got it again, under the deck id TALKS. talkCard() is
 * the drawing, and **Conversations, which are read** under **Flashcards** in
 * docs/handbook.md is the reasoning.
 *
 * AND THE NEWS, WHICH IS READ TOO
 *
 * Last, a part of its own: stories from an Estonian newsroom, shortened,
 * each with whose it is and a link to the whole. A story is read sentence by
 * sentence like a conversation, but its translation is hidden until the
 * button beside it is pressed — a headline's worth of Estonian is the thing
 * being practised, and a translation sitting under every line is read
 * instead of it — with Show all for somebody who wants them all at once.
 * Every word is a press, as a conversation's is. I read it at the foot is
 * Got it again, under the deck id NEWS. storyCard() is the drawing, and
 * **News, which is read** under **Flashcards** in docs/handbook.md is the
 * reasoning.
 *
 * WHERE YOU LEFT OFF
 *
 * The front door reopens what this device had open — the deck a run was going
 * in, or the lesson being read, or the song, or the conversation — rather than the shelf, for somebody signed
 * in. rememberHere() below writes it and boot() reads it; **Where you left
 * off** under **Flashcards** in docs/handbook.md says why it is the device's and not
 * the account's.
 *
 * HOW ANYBODY FINDS IT, WHICH IS ONE PILL
 *
 * A pill on the map's rail, third down, open to anybody who loads the map.
 * There was a row on /account.html too, behind a sign-in, and it was the
 * older of the two — the only door for a while, which meant a stranger on
 * the map never learnt the decks existed at all. The pill fixed that and the
 * row went after it: one door on the thing everybody opens first beats a
 * second one you have to sign in to reach, and the account page is shorter
 * for it. flash_open_rail is what the pill reports. See **How it is found**
 * under **Flashcards** in docs/handbook.md.
 *
 * Unlinked is not hidden, though: the decks are in sitemap.xml and indexed,
 * which is the blog's arrangement rather than the split page's. See
 * **Flashcards** in docs/handbook.md.
 *
 * SIGNED OUT, EVERY DECK STILL WORKS
 *
 * The decks the site ships are data/decks.json, and a file has nobody to
 * check. What an account buys is that pressing Knew it is remembered — on the
 * account rather than on the device, so the deck you got half through on a
 * phone is half through on a laptop. Signed out the run still runs, and it is
 * kept in this tab and nowhere else.
 *
 * SO FIVE WORDS ARE FREE AND THE REST OF A DECK IS NOT
 *
 * Signed out, a deck is opened, its first FREE_WORDS cards are turned over and
 * answered the way every card is, and then gateCard() below stands where the
 * next card would have been, until there is an account. It has no way past.
 *
 * That took three goes to arrive at and the two it replaced are worth knowing,
 * because each was a reasonable answer to a different question. The offer
 * stood only at the end of a run, on the reasoning that nobody should have to
 * make an account to find out whether a thing is worth one. Then it stood in
 * front of the deck, which put a form between somebody and a thing they had
 * not seen — dull, and the sensible thing to do with it is to go round it.
 * Then it stood one word in with a way past, which read well and left the page
 * doing the thing it cannot do: handing out card after card with nowhere to
 * put the answers.
 *
 * Because that is what the gate is actually about, and it is not the account.
 * A deck of flashcards is not a list of words to read. It is the asking again
 * tomorrow and again next week — BOXES in functions/api/flashcard.js is the
 * whole feature — and that needs a row per card per person. A run with nobody
 * to tell is the page pretending, and the person doing it finds out at the end
 * of the deck rather than at the start of it.
 *
 * Some words rather than none, because somebody shown nothing is being asked
 * to sign up for a description, and five to a tab rather than five a deck,
 * because five free words per deck across fifty-three decks is the product. It
 * was one word until October 2026, and one word was a card and then a form —
 * FREE_WORDS says what that cost. They are the tab's words: the run below is
 * sessionStorage, so tomorrow is somebody arriving again, and nothing here
 * follows anybody who has not signed in.
 *
 * And making the account keeps the run that argued for it, which took a
 * mechanism rather than a promise: both ways of signing in leave the page, so
 * the answers are written down as they are given and posted by the load that
 * comes back with a session. keep() below is the whole of it, and it is what
 * lets the card in front say honestly that pressing past costs nothing.
 *
 * The one thing this page sends without an account is a card being reported
 * wrong — wrongLine() below, and the rule it breaks is stated where it is
 * broken, in the header of functions/api/flashcard.js. The Estonian here is
 * mine and no native speaker has read it; the people turning the cards over
 * are the only proofreaders it has, and an account in front of that is a
 * mistake nobody reports.
 *
 * THE SIGN-IN FORM IS HERE, AND IT IS THE SECOND COPY ON THE SITE
 *
 * Worth being plain about. There is one password form on this site, in
 * assets/app.js, inside the sheet the map opens; /account.html and
 * /lists.html both send people there with ?then= rather than growing a copy.
 * This page has the second: ?then= is deliberately same-host, so sending
 * somebody from a subdomain to the map to sign in and back again is either an
 * open redirect or a dead end.
 *
 * A second copy of a form is not free. What makes it survivable is that it is
 * a copy of the *form* and not of the *API*. It posts the same two fields to the
 * same /api/v1/account with the same actions, reads the same errors out of the
 * same map, and prints the same strings out of data/ui.json — accountUsername,
 * accountPassword, accountNoReset, accountGoogle and the rest. Nothing about
 * accounts is decided here.
 *
 * If a third ever wants one, the answer is not a third copy: it is a shared
 * global beside assets/track.js — TTBAuth, drawing the form and owning the
 * three actions — and the two existing copies moved onto it. That is a
 * refactor of the sign-in on every page of this site and it is deliberately
 * not in the change that brought this page.
 *
 * ONE ADDRESS, AND IT IS A DECK
 *
 * ?d=<id> is the whole of the routing. Without it the page is the decks: the
 * ones the site ships that this person's stages have opened — nine of the
 * fifty-three before anybody has answered a card — and yours under them. With it, it is that deck,
 * turning over. A deck somebody wrote has exactly one reader and it is its owner —
 * there is no share link here and holding an id buys nothing, which is the
 * one place this feature deliberately differs from lists.
 *
 * AND THE ADDRESS CHANGES WITHOUT THE DOCUMENT CHANGING
 *
 * Both of those addresses draw out of the same <main> — the decks, a deck, the
 * editor, the end of a run and the gate are five things render() decides
 * between, not five pages — so for a long time the only reason opening a deck
 * was a page load was that `asked` was read off the address once, at boot.
 * It cost the radio. A document that goes takes its <audio> with it, and the
 * one on this page is pressed by somebody settling in to learn Estonian for
 * twenty minutes: open a deck, back to the decks, open the next one, and the
 * music stopped on every one of those, since the tap that would have started
 * it again was itself the next navigation. Six decks in, the radio had spent
 * the sitting reconnecting, or been refused outright and waited behind a
 * button that said it was on.
 *
 * So the two addresses are taken in the page, which is what assets/blog.js
 * does between its index and a post, for the same reason and in the same
 * words. go() asks the route for the decks, or for one deck, puts the answer
 * where boot() puts it and pushes the address the link carried; the browser's
 * back button comes through popstate and takes the same road. The links keep their real hrefs, so a middle click
 * still opens a deck in a new tab and the page a search engine is served is
 * unchanged — see functions/flashcard.js, which writes the deck into the
 * markup. What is gained is that the <audio> element never goes, so the radio
 * plays across a whole sitting rather than across one deck.
 *
 * WHAT IT READS, WHICH IS ONE THING
 *
 *   /api/v1/flashcard          the decks, how far you have got in each, and
 *                              every word on this page in the one language it
 *                              is being read in
 *   /api/v1/flashcard?deck=    one deck, whole, with its cards, and the same
 *   /api/v1/account            posted to, to sign in or create an account
 *   /api/v1/say?text=          a card's Estonian aloud, only when a speaker
 *                              under the card is pressed — see sayLine()
 *
 * Most other pages fetch data/ui.json whole on the way in — eleven languages of
 * every string the site has, 190 KB gzipped — to print their few dozen keys in
 * one of them; the map, the pass, the blog and the lists page read one
 * language's file out of data/lang/ instead, written by tools/languages.mjs.
 * Here the words ride in the same answer as the decks: the page
 * sends what it would have picked a language from, in order, and the route
 * answers with the language it settled on and that language's block, eight to
 * ten KB. One request before a card can be drawn rather than two, and a tenth
 * of the bytes. The header of functions/api/flashcard.js has the rest.
 */
(function () {
  'use strict';

  var ACCOUNT_API = '/api/v1/account';
  var FLASH_API = '/api/v1/flashcard';

  /* The same two keys the map writes and every other page reads. Walking from
     the map to here should not feel like leaving. */
  var STYLE_KEY = 'ttb.style';
  var LANG_KEY = 'ttb.lang';

  var STYLES = ['red', 'green', 'blue', 'plum'];
  var DEFAULT_STYLE = 'red';
  var DEFAULT_LANG = 'en';

  /* The server binds all three; the fields only stop somebody at the keystroke
     instead of at the round trip. MAX_NAME and MAX_SIDE in
     functions/api/flashcard.js are the ones that count — change one, change
     the other. */
  var MAX_NAME = 60;
  var MAX_SIDE = 60;

  var state = {
    ui: {},          // every word on this page, in `lang` and no other
    lang: DEFAULT_LANG,
    langs: [],       // { code, name } for each language the site speaks
    ready: false,    // whether the database is bound and this is its half
    google: false,   // whether Continue with Google is configured here
    user: null,
    decks: [],       // every deck: the shipped ones, then yours
    deck: null,      // the one that is open, whole, with its cards
    lessons: [],     // the grammar on the shelf: id, name, why, read
    lesson: null,    // the one being read, whole, with its body
    songs: [],       // the songs on the shelf: id, name, why, heard
    song: null,      // the one being listened to, whole, with its words
    talks: [],       // the conversations on the shelf: id, name, why, read
    talk: null,      // the one being read, whole, with its scenes
    news: [],        // the news stories on the shelf: id, title, name, why, source, read
    story: null,     // the one being read, whole, with its paragraphs
    run: null,       // the cards left to turn over, and where in them we are
    gated: false,    // whether the gate stands in place of the next card
    words: 0,        // how many shipped cards this person knows, all decks
    wordsIn: 0,      // the same number as the route last answered it
    gates: {},       // what each stage opens at for this person, by level id, off the route
    level: null,     // the stage Find your level placed this person at, if it has
    locked: false,   // whether the open deck is in a stage not yet reached
    editing: false,  // a deck of your own, being written rather than turned
    editingCard: null, // the one row in the editor showing its fields open, or none
    view: 'in'       // which half of the sign-in form: 'in' or 'up'
  };

  /* Which deck the address is asking for. Read off the address on the way in
     and written by go() after that, because the address moves under this page
     now rather than taking the page with it. */
  var asked = new URLSearchParams(window.location.search).get('d') || '';

  /* And which part of the shelf is open: Start, the words, the grammar, the
     songs, the conversations or the news — the menu across the top of it,
     partsMenu() below. The address carries it as ?part=, so a link can open
     straight into the songs and the back button walks between them; anything
     it does not name is Start, which is where the front door opens. Kept while
     a deck is open, so the way out of one is back to the part it was opened
     from. */
  var PARTS = ['start', 'words', 'grammar', 'songs', 'talks', 'news'];

  function partFrom(search) {
    var said = new URLSearchParams(search).get('part') || '';
    return PARTS.indexOf(said) > 0 ? said : 'start';
  }

  var part = partFrom(window.location.search);

  /* And what /api/google says came of a round trip, read the same way. The
     five words are the ones in the header of functions/api/google.js; this
     page acts on four of them and lets 'linked' alone, because connecting is
     pressed on the account page and comes back there. */
  var googleSaid = new URLSearchParams(window.location.search).get('google') || '';

  /* Which of the two hostnames this is being read on, and what that changes.
     On the subdomain this page is the bare root and the map is one domain
     up. */
  var ON_SUBDOMAIN = window.location.hostname.indexOf('flashcard.') === 0;
  var HOME = ON_SUBDOMAIN ? '/' : '/flashcard';
  var MAP = ON_SUBDOMAIN ? 'https://tallinntastebuds.ee/' : '/';

  var main = null;

  /* One of this page's own addresses, carrying whatever ?style= and ?lang= the
     current one arrived with. This page is served from another origin — that
     is what a subdomain is — so the localStorage the map writes those two
     choices into is empty here and there is no swatch on this page to fill it.
     The query string is then the only thing carrying a choice, and dropping it
     on the first link would put somebody who asked for green and Estonian back
     on red and English before they had pressed anything. */
  function at(path) {
    var now = new URLSearchParams(window.location.search);
    var keep = new URLSearchParams();
    ['style', 'lang'].forEach(function (k) { if (now.get(k)) keep.set(k, now.get(k)); });
    var q = keep.toString();
    return q ? path + (path.indexOf('?') === -1 ? '?' : '&') + q : path;
  }

  function deckHref(id) {
    return at(HOME + '?d=' + encodeURIComponent(id));
  }

  /* The shelf, at one of its parts. Start is the bare address, so the one
     people are given stays the one they get. */
  function shelfHref(which) {
    return at(HOME + (which && which !== 'start' ? '?part=' + which : ''));
  }

  /* ------------------------------------------------- the two addresses, here
   * Opening a deck and coming back out of it, without the document going with
   * them. The head of this file says what that is for; this is the whole of
   * how it works, and it is go(), settle() and the links go() is reached from.
   * Nothing else on this page navigates any more — the one thing that still
   * did was the password form, and authForm() says what that cost.
   */

  /* Which trip is the current one. A deck row is a link and a link is easy to
     press twice, and the back button can arrive while an answer is still in
     the air; the last address asked for is the one that wins, and an answer
     that is no longer about it is dropped where it lands. A lock would have
     been the other way round — it would have dropped the back button and left
     the address saying one thing and the page showing another. */
  var trip = 0;

  /* How far down the decks were scrolled when one of them was opened. Thirty-
     four decks is several screens on a phone, and the way back to them used to
     be a page load, where the browser put somebody back where they had been.
     A deck is one screen and gets no such treatment: opening one always starts
     at the top of it. */
  var deckScroll = 0;

  /* Ask the route for an address and become it. The same request boot() makes
     and the same handling afterwards — settle() is that handling, shared — so
     a deck opened from a link is a deck opened the way a deck is opened.

     `push` is false for the back button, which has already moved the address,
     and true for every press that means to. The scroll and the focus are what
     a document navigation would have done and no longer does: the top of the
     page, and the card in hand or <main> under it. */
  function go(id, push) {
    var mine = ++trip;
    hello = '';
    test = null;
    if (!asked) deckScroll = window.pageYOffset || 0;

    /* The scroll the browser would put back on the back button is put back
       before the answer has landed, over a page that is still the deck, so it
       is turned off rather than raced with — and turned off here rather than
       as this file loads, so that a plain reload of the decks still lands
       where it was left. Nothing can go back until go() has pushed, so the
       first press is early enough. */
    try { window.history.scrollRestoration = 'manual'; } catch (e) { /* old browser */ }

    /* The answer Undo was holding goes now, before the walk, and not from
       render() once the next answer is in: settle() drops the run that holds
       it, so by then there was nothing left to send. Every walk out of a
       deck within a breath of answering — All the decks, the back button —
       lost the last card, a write never sent signed in and a word never kept
       signed out. Sent before the request, too, so the shelf it asks for has
       the answer in it as often as the two arrive in order. */
    flush();

    var query = new URLSearchParams();
    query.set('lang', state.lang);
    if (id) query.set('deck', id);

    ask(FLASH_API + '?' + query.toString()).then(function (answer) {
      if (mine !== trip) return;

      /* The site did not answer. The page stays where it is and says so in
         the language it is already reading in — which is the one thing a
         page load could not have done here: it would have left somebody on
         the browser's own error page, out of the deck and out of the tab's
         run with it. */
      if (answer.status === 0) { toast(t('flashErrGeneric')); return; }

      asked = id;
      if (push) {
        try {
          window.history.pushState(null, '', id ? deckHref(id) : shelfHref(part));
        } catch (e) { /* an old browser keeps the address; the page is right */ }
      }

      settle(answer.out);
      render();
      /* The focus first and the scroll after it: focusing an element scrolls
         it into view, and <main> is the whole page, so the other order threw
         the decks back to the top the moment they had been put back. */
      focusRun();
      window.scrollTo(0, id ? 0 : deckScroll);

      /* And the page view, which the tag used to count for us: every deck was
         a document and the tag counted every one. Nothing loads now, so it is
         reported the way assets/blog.js reports a walk between the index and
         a post, and titled the same way — render() has just put the deck's
         name in the tab. What stays as the server wrote it is the canonical
         and the og: tags, because the address a crawler or a chat window is
         served is always a fresh load of it, never this walk. */
      TTBTrack.view(document.title);
    });
  }

  /* An answer from /api/v1/flashcard, become the page. Everything here happens on
     the way in as well, which is why it is a function: boot() calls it with
     the first answer once it has set the language and the words up, and go()
     calls it with every answer after that.

     Everything a deck was holding is dropped first. A run, a card open in the
     editor and a gate all belong to the deck that was open, and carrying any
     of them into the next one is how a page that never reloads goes wrong. */
  function settle(out) {
    state.ready = !!out.ready;
    state.google = !!out.google;
    state.user = out.user || null;
    state.decks = out.decks || [];
    state.deck = out.deck || null;
    state.lessons = out.lessons || [];
    state.lesson = out.lesson || null;
    state.songs = out.songs || [];
    state.song = out.song || null;
    state.talks = out.talks || [];
    state.talk = out.talk || null;
    state.news = out.news || [];
    state.story = out.story || null;
    state.words = state.wordsIn = out.words || 0;
    if (out.days) userDays = out.days;
    state.gates = out.gates || {};
    state.level = out.level || null;
    state.run = null;
    state.gated = false;
    state.locked = false;
    state.editing = false;
    state.editingCard = null;

    /* And whatever this tab answered before there was an account to put it
       on — see keep() above.
     *
       Signed in, the writes go out now, and the answer they belong to was
       fetched before them, so the deck in hand is told as well. Without that
       second half, signing in at the end of a run would build a run of the
       whole deck again out of an answer that predates the very writes this
       load just sent, which is the thing being fixed wearing a different hat.
     *
       Signed out there is nowhere to send them and this tab is the whole of
       the record, so they are read rather than sent — and the same second
       half applies, for a longer-standing version of the same bug. Every
       answer was already being written down here and none of it was ever
       read back: the run rebuilt itself from the server's answer, which knows
       nothing about somebody with no account, so a reload started the deck at
       the top with fifteen answers sitting in storage. Now it does not, and
       walking out of a deck and into it again keeps them too. */
    var sent = (state.user && state.ready) ? sendKept() : kept();
    /* And a test taken before there was an account, the same way. */
    if (state.user && state.ready) sendPlaced();

    if (state.deck) {
      state.deck.cards.forEach(function (c) {
        var was = sent[from(c) + '/' + c.id];
        if (!was) return;
        c.known = was.knew;
        c.due = !was.knew;
      });
      startRun(false);
      /* And whether this deck is in a stage this person has not reached,
         since it has no row on the decks page while it is and the only way
         here is its address: a link somebody sent, a search result, the back
         button, a bookmark from before the stage shut.
       *
         Only signed in. Somebody with an account is being paced, and this is
         the deck their own page is not offering them yet. A stranger is not:
         they have no count, the stages hold their list rather than their
         links — gateFor() says why — and the one route into this page from
         outside is a search result, so the first thing they are shown has to
         be the thing they came for. What stands in front of them is the
         five-word gate under mark(), which always did. */
      state.locked = !!(state.user && gateFor(state.deck.level));
    }

    /* And a lesson read, a song heard or a conversation or story read in this
       tab before there was an account: the same store, under the deck id the
       route files each under, read back on to its tile and on to the page
       itself. */
    state.lessons.forEach(function (l) { if (sent[GRAMMAR + '/' + l.id]) l.read = true; });
    if (state.lesson && sent[GRAMMAR + '/' + state.lesson.id]) state.lesson.read = true;
    state.songs.forEach(function (s) { if (sent[SONGS + '/' + s.id]) s.heard = true; });
    if (state.song && sent[SONGS + '/' + state.song.id]) state.song.heard = true;
    state.talks.forEach(function (c) { if (sent[TALKS + '/' + c.id]) c.read = true; });
    if (state.talk && sent[TALKS + '/' + state.talk.id]) state.talk.read = true;
    state.news.forEach(function (n) { if (sent[NEWS + '/' + n.id]) n.read = true; });
    if (state.story && sent[NEWS + '/' + state.story.id]) state.story.read = true;

    /* A deck of your own with nothing in it yet opens as the editor rather
       than as a deck. There is nothing to turn over, and anything else would
       be an empty card with a word on it telling somebody to go and find the
       way to fill it. */
    if (state.deck && state.deck.own && !state.deck.cards.length) state.editing = true;

    /* Which deck, lesson, song, conversation or story is open, for the site's
       own count — WHAT IT WAS ABOUT in functions/api/_visitors.js. Once a
       load, however many answers come back for it. A deck of somebody's own is
       theirs alone and is left out, and so is anything data/decks.json does
       not ship, which the route checks. */
    var open = state.deck || state.lesson || state.song || state.talk || state.story;
    if (open && !open.own) TTBTrack.about('deck', open.id);

    /* And whether the gate is already up. One case here, and mark() has the
       ordinary other.
     *
       The tab has answered its FREE_WORDS signed out already — `sent` is what
       it is holding, read above rather than posted — so they are spent, on
       this deck and on every other. Without this line the reload button, or
       the way back to the decks and in again, would be the way past the gate:
       the run rebuilds from the route's answer, which has no idea who this is,
       and the next card would be handed over for nothing. Five words are five
       words, not five a deck opened.
     *
       Only where an account would work: with the database off there is
       nothing behind the form but a 503, nothing to sign in to, and nothing
       being kept from anybody — so the deck runs as it always did, which is
       the same rule authCard() is drawn under. */
    if (state.deck && !state.user && state.ready && answered(sent) >= FREE_WORDS) standGate();
  }

  /* A link to one of this page's two addresses, answered here rather than by
     the browser. The href stays exactly what it was, so a middle click, a
     ⌘-click and Open in new tab all still do what they say, and so does the
     page with no script behind it; what is taken is the plain left click,
     which is the one that would otherwise have taken the radio with it. */
  function inPage(node, id) {
    node.addEventListener('click', function (ev) {
      if (ev.defaultPrevented || ev.button || ev.metaKey ||
          ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      go(id, true);
    });
    return node;
  }

  /* --------------------------------------------------------------- helpers */

  function el(tag, props, kids) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'className') node.className = v;
        else if (k === 'textContent') node.textContent = v;
        else if (k === 'html') node.innerHTML = v;
        else node.setAttribute(k, v === true ? '' : String(v));
      });
    }
    (kids || []).forEach(function (kid) {
      if (kid === null || kid === undefined || kid === false) return;
      node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    });
    return node;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  var toastTimer = null;
  function toast(message) {
    var node = document.getElementById('toast');
    node.textContent = message;
    node.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.hidden = true; }, 3800);
  }

  function storeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }

  /* Wrapped for the reason every touch of localStorage on this site is: it
     throws outright in some private-browsing modes, and the page is meant to
     work with it absent. A language that cannot be remembered is a language
     that has to be picked again next visit, which is a worse page and not a
     broken one. */
  function storeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* no store */ }
  }

  /* ------------------------------------------- what this tab is holding for you
   * Signed out, an answer has nobody to tell: the run is this tab's, it is
   * read back out of here on the next load, and the account is offered
   * FREE_WORDS words into the decks this tab opens and again at the end of a
   * run.
   *
   * What that cost until this existed was the run itself. The card says
   * "Remember where you got to", and both ways of taking it up leave the page
   * — the password form reloads, Continue with Google goes to Google and comes
   * back — so the twenty cards that were the evidence the offer was worth
   * taking had gone by the time it was taken. Somebody who signed in at the
   * end of a deck was put back at the start of it, having been promised the
   * opposite in the sentence they pressed.
   *
   * So an answer given with nobody to tell is written down here, and the next
   * load that has a session posts it. One mechanism covers both ways in, which
   * is the reason it is storage rather than something held in this page: the
   * Google trip leaves the origin, and nothing in memory survives that.
   *
   * sessionStorage and not localStorage, because the run is the tab's — that
   * is the README's own sentence for it — and a tab that is closed on a deck
   * rather than signed in has said what it wanted. It is keyed by deck and
   * card, so a word answered wrong and then right in the same run arrives as
   * the answer it ended on rather than as two writes racing.
   */
  var KEPT_KEY = 'ttb.flash.kept';

  /* The deck id a lesson read is filed under, in the tab's store here and in
     flashcard_known on the account: GRAMMAR_DECK in functions/api/flashcard.js,
     written out twice because neither dialect can import the other. */
  var GRAMMAR = 'grammar';

  /* And the one a song heard is filed under: SONG_DECK in the same route. */
  var SONGS = 'songs';

  /* And the one a conversation read is filed under: TALK_DECK there. */
  var TALKS = 'talks';

  /* And the one a news story read is filed under: NEWS_DECK there. */
  var NEWS = 'news';

  /* How many words a tab may answer signed out before the gate goes up —
     see gateCard(). Five words to a tab, not five a deck.

     It was one. One word is a card turned and answered, and then a form: from
     1 to 5 October the gate stood 29 times and three accounts came out of the
     flashcards, and the page's views ended with nothing pressed three times in
     five. One card shows that the page has cards; it does not show what the
     page is for, which is a word you missed coming round again — and that
     only starts to happen a few cards in. Five is enough for a Show me again
     to be felt, and still a sample rather than a deck: the shortest deck the
     site ships is eighteen. keep() carries all five into the account, so the
     copy promises the words come along, not the word. */
  var FREE_WORDS = 5;

  /* How many cards the tab has answered, as opposed to lessons read, songs
     heard or conversations and stories read. The free words are spent by
     answers — see gateCard() — and reading or listening is not an answer, so
     none of those done signed out brings the gate nearer. A card answered
     twice is one word. */
  function answered(sent) {
    return Object.keys(sent).filter(function (k) {
      return [GRAMMAR, SONGS, TALKS, NEWS].every(function (filed) { return k.indexOf(filed + '/') !== 0; });
    }).length;
  }

  /* Past this, the rest are answered again next time — the direction a failed
     write already errs in, and the harmless one.

     It is a cap on one case now, and it is worth saying which. Signed out with
     the database bound, the gate stops a tab at FREE_WORDS, so this holds
     five answers and never comes near the number. What fills it is the database
     being off: nothing is gated then, because there is nothing to sign in to,
     and nothing is sent either, so a tab can go through deck after deck. Two
     hundred is a little over three of the longest deck the site ships, which is
     the coffee shop at sixty-one.

     That number read thirty until this was rewritten, from back when the
     longest deck was thirty, which is what a count written into a comment does
     if nothing sends anybody back to it. */
  var MAX_KEPT = 200;

  function kept() {
    try {
      var was = JSON.parse(window.sessionStorage.getItem(KEPT_KEY) || 'null');
      return was && typeof was === 'object' ? was : {};
    } catch (e) { return {}; }
  }

  function keep(deck, card, knew) {
    noteDayHere();
    var all = kept();
    var key = deck + '/' + card;
    if (!all[key] && Object.keys(all).length >= MAX_KEPT) return;
    all[key] = { deck: deck, card: card, knew: knew };
    try {
      window.sessionStorage.setItem(KEPT_KEY, JSON.stringify(all));
    } catch (e) { /* private browsing, or a full quota. The run is this page's,
                     which is where it stood before any of this. */ }
  }

  /* One answer, to the route: a card known or missed, a lesson read, a song
     heard. Three callers — flush(), sendKept() and markRead() — and each used
     to spell the body out; it carries the reader's own day now as well, which
     is what flashcard_days is kept by, so it is written once. */
  function sendAnswer(deck, card, knew, leaving) {
    return post(FLASH_API, { action: knew ? 'knew' : 'again', deck: deck, card: card, day: today() }, leaving);
  }

  /* ------------------------------------------------------------ days in a row
   * Which day it is here, and how many days in a row somebody has answered a
   * card — the line the front door opens with. Signed in, the route keeps the
   * days, one row each in flashcard_days, and says on the way in which was
   * the last and how many ran into it. Signed out it is this device's, under
   * ttb.flash.days, written by keep() on every answer and read by nothing but
   * the front door: the same two facts, kept where the person keeps them
   * rather than on a server that does not know who they are. See **Days in a
   * row** under **Flashcards** in docs/handbook.md.
   *
   * The day is the reader's own calendar day rather than Tallinn's, for the
   * reason **The spacing, which is off** gives for measuring from the answer:
   * somebody revising at eleven at night should not lose a day to a midnight
   * in a city they are not in. */
  var DAYS_KEY = 'ttb.flash.days';

  function today() {
    var d = new Date();
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  /* Whole days from one YYYY-MM-DD to another, at noon so that a clock going
     forward an hour in spring is still one day and not nought. */
  function daysBetween(from, to) {
    var at = function (day) { return Date.parse(day + 'T12:00:00Z'); };
    return Math.round((at(to) - at(from)) / 86400000);
  }

  function noteDayHere() {
    var was = storedDays();
    var now = today();
    if (was && was.last === now) return;
    var run = was && daysBetween(was.last, now) === 1 ? was.run + 1 : 1;
    storeSet(DAYS_KEY, JSON.stringify({ last: now, run: run }));
  }

  function storedDays() {
    try {
      var was = JSON.parse(storeGet(DAYS_KEY) || 'null');
      return was && typeof was.last === 'string' && was.run > 0 ? was : null;
    } catch (e) { return null; }
  }

  /* What the two facts mean today: a run still going — answered today or
     yesterday — or how long somebody has been away. A run of one is not said,
     because "1 day in a row" is not a sentence anybody wants, and neither is
     a day away, which is just yesterday. */
  function daysNow(days) {
    if (!days) return { run: 0, away: 0 };
    var gap = daysBetween(days.last, today());
    return gap <= 1 ? { run: days.run > 1 ? days.run : 0, away: 0 }
                    : { run: 0, away: gap };
  }

  /* Everything the tab was holding, now that there is somewhere to put it.
     Cleared before the writes go out rather than after: a load that fails
     halfway should lose the rest rather than send them all again on the next
     one, which is the same harmless direction as above. What comes back is
     what went, because the answer this page booted from was fetched before
     any of it landed — see boot(). */
  function sendKept() {
    var all = kept();
    var keys = Object.keys(all);
    if (!keys.length) return all;
    try { window.sessionStorage.removeItem(KEPT_KEY); } catch (e) { /* nothing was stored */ }
    keys.forEach(function (k) {
      sendAnswer(all[k].deck, all[k].card, all[k].knew);
    });
    return all;
  }

  function t(key, vars) {
    var s = state.ui[key];
    if (s === undefined) return key;
    if (vars) {
      Object.keys(vars).forEach(function (v) {
        s = s.split('{' + v + '}').join(String(vars[v]));
      });
    }
    return s;
  }

  /* What a deck is called, what the line under it says, what a card means and
     what its sentence means — in the language this page is being read in.
   *
     Two shapes arrive here and only one of them has anything to pick. A deck
     the site ships carries each of those as an object keyed by language:
     English, Azerbaijani and Russian today, and whichever the decks are
     written in next, with no code to change when they are — one line in
     DECK_LANGS in functions/api/_lib.js is the whole of adding a fourth. A
     deck somebody wrote carries a string per side, in whatever language they
     typed it in.

     `et` is never read out of one, even from a sentence that has one, and that
     is the one rule here worth stating: on this page Estonian is the thing
     being learnt rather than a language to learn it in, and sentence.et is the
     Estonian sentence itself. Somebody reading the map in Estonian gets the
     English back here, the way the other six the decks are not written in do.

     The route settles state.lang against DECK_LANGS now, so `et` cannot reach
     this line at all any more. It stays as the rail rather than the path: what
     it is guarding against is a card answering itself, and that is not a thing
     to leave to a list in another file. */
  function means(said) {
    if (typeof said === 'string') return said;
    if (!said) return '';
    var mine = state.lang === 'et' ? '' : said[state.lang];
    return mine || said[DEFAULT_LANG] || '';
  }

  /* Asked so that "the site did not answer" and "the site answered no" stay
     apart: the first is a network this page cannot fix and the second is a
     fact about the deployment or about the deck. Copied from
     assets/account.js, which says the same thing at more length.

     `started` is a fetch for the same address that is already under way —
     the one assets/flashcard-first.js sends before this file has arrived, and
     boot() is the only caller that passes one. */
  function ask(url, started) {
    return (started || fetch(url, { headers: { accept: 'application/json' } }))
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (out) {
          return { status: res.status, ok: res.ok, out: out || {} };
        });
      })
      .catch(function () { return { status: 0, ok: false, out: {} }; });
  }

  /* `keepalive` is for the one write sent as the tab goes away — see flush() —
     which a plain fetch would have cancelled along with the page. */
  function post(url, payload, keepalive) {
    return fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: !!keepalive
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (out) {
        return { ok: res.ok, out: out || {} };
      });
    }).catch(function () { return { ok: false, out: {} }; });
  }

  /* One sentence per refusal either route can send back, and the general one
     for anything else: a visitor should never be shown a word out of the
     source. The account half is the same map assets/app.js keeps, because it
     is the same API answering. */
  var ERRORS = {
    /* the accounts route */
    taken: 'accountErrTaken',
    'no-match': 'accountErrNoMatch',
    password: 'accountErrPassword',
    username: 'accountErrUsername',
    'slow-down': 'accountErrSlow',
    /* this one */
    'not-found': 'flashErrGone',
    'too-many': 'flashErrTooMany',
    often: 'flashErrOften',
    full: 'flashErrFull',
    name: 'flashErrName',
    front: 'flashErrFront',
    back: 'flashErrBack',
    'signed-out': 'accountErrSignedOut'
  };

  function say(out) {
    return t(ERRORS[out && out.error] || 'flashErrGeneric');
  }

  /* ------------------------------------------------------------------- boot
   * The style and the language, applied by the page itself before anything is
   * drawn. Every page on this site carries this block; see applyStyle() in
   * assets/lists.js, which is the fullest copy.
   */
  function applyStyle() {
    var fromUrl = new URLSearchParams(window.location.search).get('style');
    var stored = storeGet(STYLE_KEY);
    var style = STYLES.indexOf(fromUrl) !== -1 ? fromUrl
              : STYLES.indexOf(stored) !== -1 ? stored
              : DEFAULT_STYLE;

    document.documentElement.setAttribute('data-style', style);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var wash = getComputedStyle(document.documentElement).getPropertyValue('--wash').trim();
      if (wash) meta.setAttribute('content', wash);
    }
  }

  /* What this page would pick a language from, in the order every other page
     picks: ?lang=, then the choice the map stored, then the browser's own. The
     picking itself is wordsFor() in functions/api/_lib.js, because the
     list to pick against is DECK_LANGS over there rather than anything on this
     side — so this is the candidates, sent as they are, and what comes back is
     whichever of the three the cards are written in it found first, or English.
     Anything past ten is noise the route would not read anyway. */
  function wanted() {
    var list = [new URLSearchParams(window.location.search).get('lang'), storeGet(LANG_KEY)]
      .concat(navigator.languages || [navigator.language || '']);
    var out = [];
    list.forEach(function (tag) {
      tag = String(tag || '').toLowerCase().split('-')[0];
      if (tag && out.indexOf(tag) === -1) out.push(tag);
    });
    return out.slice(0, 10);
  }

  function applyStaticStrings() {
    document.documentElement.lang = state.lang;

    var each = function (attr, apply) {
      var nodes = document.querySelectorAll('[' + attr + ']');
      for (var i = 0; i < nodes.length; i++) apply(nodes[i], nodes[i].getAttribute(attr));
    };
    each('data-i18n', function (n, k) { n.textContent = t(k); });
    each('data-i18n-aria-label', function (n, k) { n.setAttribute('aria-label', t(k)); });
    each('data-i18n-title', function (n, k) { n.setAttribute('title', t(k)); });
  }

  /* -------------------------------------------------------- the language bar
   * Every other page on this site reads its language off the map's own switch
   * and has none of its own. This one could not: on
   * flashcard.tallinntastebuds.ee the ttb.lang the map writes belongs to
   * another origin and is always empty here, so the back of a card was the
   * browser's languages or English, with nothing on the page to say otherwise.
   * Somebody reading Estonian through an English they are shaky in is the
   * person this page was written for, and they were the one with no way to ask
   * for Russian.
   *
   * So it is the map's switch, in this page's header: the code you are in, a
   * menu of the three under it, each with the name that language has for
   * itself — three rather than the map's ten, because the cards are written in
   * three and a switch is a promise about what pressing it does.
   * Every rule it is drawn with is already in assets/styles.css — #lang-switch,
   * .btn-lang-now, .lang-list — and the codes come down with the words, from
   * wordsFor() in functions/api/flashcard.js, so the page still fetches one
   * thing on the way in.
   *
   * PICKING ONE DOES NOT RELOAD THE PAGE, and that is the whole of why this
   * is thirty lines rather than one. A reload would throw away the run, which
   * signed out is kept in this tab and nowhere else — press Russian halfway
   * through a deck and the deck would start again. The cards, the deck names
   * and the sentences are objects keyed by language and are already here; the
   * only thing that is not is the block of words around them, so that is the
   * only thing fetched, and the page redraws in place the way the map does.
   */
  var langBar = null;

  /* Drawn by assets/language.js, which owns the trigger, the menu and the two
     document listeners that shut it; this page keeps the press — pickLanguage()
     — because only it knows how to ask its own route for the words. */
  function renderLanguageSwitch() {
    if (!langBar) return;
    window.TTBLanguage.mount(langBar, state.langs, state.lang, pickLanguage, t('language'));
  }

  function pickLanguage(code) {
    if (code === state.lang) return;
    TTBTrack.event('language_select', { language: code });

    /* Three things have to hear it and only one of them is this tab. The store
       is what the next visit reads, and on the subdomain it is the first thing
       this page has ever had to put there; the address is what at() carries on
       to every link the page draws, so a deck opened from here opens in the
       language it was opened from; and the route is where the words are. */
    storeSet(LANG_KEY, code);
    var params = new URLSearchParams(window.location.search);
    params.set('lang', code);
    try {
      window.history.replaceState(null, '', window.location.pathname + '?' + params.toString());
    } catch (e) { /* an old browser keeps the address, and the links their old lang */ }

    ask(FLASH_API + '?lang=' + encodeURIComponent(code)).then(function (answer) {
      /* The site did not answer, or answered with an empty block — which is
         what the route sends when it cannot read data/ui.json. Either way the
         page stays in the language it is in and says so in that language: the
         one thing it must not do is start printing its own keys because
         somebody pressed a language. The choice is still stored and still in
         the address, so the next load is in it. */
      var words = answer.out.ui;
      if (!words || !Object.keys(words).length) {
        toast(t('flashErrGeneric'));
        return;
      }
      state.lang = answer.out.lang || code;
      state.ui = words;
      if (answer.out.langs && answer.out.langs.length) state.langs = answer.out.langs;
      /* And the station changes under it, the way it does on the map:
         somebody who has just asked for Russian is reading in Russian and
         listening to Наше Радио, rather than to whatever the language before
         it was playing. After the words and before the redraw, so the station's
         name and the sentence on the button change in the same frame as the
         rest of the page. */
      window.TTBRadio.language(state.lang);
      applyStaticStrings();
      /* render() writes the deck's own name over this where one is open. */
      document.title = t('flashDocumentTitle');
      renderLanguageSwitch();
      render();
    });
  }

  /* ------------------------------------------------------------------ radio
   * The map's button, playing the map's station, on a page that has no rail
   * to hang it from: assets/radio.js holds the station list, the <audio> and
   * the switch, and draws nothing — the page hands over the button in its
   * header, the words to put on it and somewhere to send the news, and owns
   * only the one thing that file cannot say, which is a stream that would not
   * start in the language this page is being read in.
   *
   * Mounted once the words are in and not before. What the button carries is
   * radioPlay and radioStop, and a page mounting it with an empty block would
   * hand a screen reader the key instead of a sentence — the one thing this
   * page must never do. Those words ride in with the cards, so the wait is
   * that one request rather than a second, and a load the route cannot answer
   * at all leaves the button hidden along with everything else here.
   *
   * ON THE MAP IT IS THE MAP'S, AND ON THE SUBDOMAIN IT STARTS FROM SILENCE
   *
   * Opened from the map's rail this page is in a frame over the map, and the
   * TTBRadio this mounts on is the map's: assets/radio.js, in a frame on its
   * own site, lends the button to the parent's radio instead of building one
   * — A PAGE INSIDE THE MAP there — so the music that was playing goes on
   * playing, and this page's language is a station the way the map's is.
   * Nothing here knows the difference, which is the point.
   *
   * The radio walks from the map to a list because both are one origin and
   * sessionStorage is where it writes down what was playing. This page is that
   * origin at /flashcard and is a site of its own on
   * flashcard.tallinntastebuds.ee — the same line that leaves ttb.lang empty
   * there and is why this header has a language switch on it at all. So on the
   * subdomain a radio playing on the map does not arrive with the visitor, and
   * the press that starts one is made here. Nothing is done about that: a
   * subdomain is a different site to a browser, and the alternative is this
   * page asking the map what it was playing.
   */
  function mountRadio() {
    window.TTBRadio.mount({
      button: document.getElementById('btn-radio'),
      name: document.getElementById('radio-name'),
      lang: state.lang,
      t: t,
      onchange: function (what) {
        if (what === 'fail') toast(t('radioFail'));
      }
    });
  }

  /* ----------------------------------------------------------------- pieces */

  function card(kids) {
    return el('section', { className: 'card lists-card' }, kids);
  }

  function heading(said, level) {
    return el(level || 'h1', { className: 'lists-title', textContent: said });
  }

  function foot(kids) {
    return el('p', { className: 'lists-row lists-foot' }, kids);
  }

  /* A hint sits inside the label, for the reason accountField() in
     assets/app.js gives: it is then part of what a screen reader reads when
     the field takes focus, rather than something only a sighted visitor
     finds. */
  function field(id, labelKey, opts) {
    opts = opts || {};
    var kids = [
      el('span', { className: 'ac-label', textContent: t(labelKey) }),
      el('input', {
        id: id,
        type: opts.type || 'text',
        autocomplete: opts.autocomplete || 'off',
        autocapitalize: opts.autocapitalize || 'none',
        autocorrect: 'off',
        spellcheck: 'false',
        maxlength: opts.maxlength || null,
        placeholder: opts.placeholder || null
      })
    ];
    if (opts.hint) kids.push(el('span', { className: 'ac-hint', textContent: opts.hint }));
    return el('label', { className: opts.className ? 'ac-field ' + opts.className : 'ac-field' }, kids);
  }

  function value(form, id) {
    var node = form.querySelector('#' + id);
    return node ? node.value.trim() : '';
  }

  /* The one refusal line a form is allowed to be carrying, put above the
     fields rather than under the button — nobody looks under a button they
     have just pressed — and cleared on the way into the next try. */
  function complain(form, message) {
    var old = form.querySelector('.ac-err');
    if (old) old.parentNode.removeChild(old);
    form.insertBefore(el('p', { className: 'ac-err', role: 'alert', textContent: message }),
                      form.firstChild);
  }

  /* A button that goes busy while the write is in flight and comes back if it
     is refused. `form`, where there is one, is the form this button is the
     action of: wiring the press to the form's submit event rather than to the
     button is what makes Enter in a field do what the button does. */
  function actor(labelKey, className, run, form) {
    var btn = el('button', { type: form ? 'submit' : 'button', className: className, textContent: t(labelKey) });
    var press = function () {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = t('accountWorking');
      run(function () {
        btn.disabled = false;
        btn.textContent = t(labelKey);
      });
    };
    if (form) form.addEventListener('submit', function (ev) { ev.preventDefault(); press(); });
    else btn.addEventListener('click', press);
    return btn;
  }

  /* Google's mark, four paths, drawn rather than fetched — the same block the
     map's sheet and the split page carry, for the reasons written out in full
     beside GOOGLE_MARK in assets/app.js. */
  var GOOGLE_MARK =
    '<svg viewBox="0 0 48 48" focusable="false">' +
    '<path fill="#4285F4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z"/>' +
    '<path fill="#34A853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z"/>' +
    '<path fill="#FBBC05" d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24s.85 6.91 2.34 9.88l7.35-5.7z"/>' +
    '<path fill="#EA4335" d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z"/>' +
    '</svg>';

  /* This page as it stands, less the word from the last trip: a stale ?google=
     carried into the next one would report something that did not just happen.
     Everything else is kept, the deck above all, so a trip comes back to the
     deck somebody was turning over. */
  function hereWithoutGoogle() {
    var params = new URLSearchParams(window.location.search);
    params.delete('google');
    var query = params.toString();
    return window.location.pathname + (query ? '?' + query : '');
  }

  /* No ?client= on the way out, unlike the map's: the saves are the map's and
     this page has never had a device id to claim rows under. */
  function googleHref() {
    return '/api/google?then=' + encodeURIComponent(hereWithoutGoogle());
  }

  function googleGo() {
    return TTBTrack.click(
      el('a', { className: 'ac-google', href: googleHref(), rel: 'nofollow' }, [
        el('span', { className: 'ac-google-mark', 'aria-hidden': 'true', html: GOOGLE_MARK }),
        el('span', { textContent: t('accountGoogle') })
      ]),
      'account_google', { via: 'flashcard' }
    );
  }

  /* Inside Instagram's, Facebook's or TikTok's own browser Google refuses to
     sign anybody in and never sends them back, so the button is not offered
     there: on Android it becomes the same trip from the phone's own browser,
     and on an iPhone, where no page can leave the app's browser, a line
     saying where in the app's menu to tap. googleInApp() in assets/app.js is
     the map's copy and says why; the two icons are the ones it draws. */
  function googleInApp() {
    var app = TTBDevice.inApp();
    var out = TTBDevice.outside(googleHref());
    if (!out) {
      return el('p', { className: 'ac-warn', role: 'note' }, [
        el('span', { className: 'ac-warn-ico', 'aria-hidden': 'true', html:
          '<svg viewBox="0 0 24 24" focusable="false"><path d="M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z"/>' +
          '<path d="M12 11v5"/><circle cx="12" cy="7.8" r=".9"/></svg>' }),
        el('span', { textContent: t('accountGoogleInApp', { app: app }) })
      ]);
    }
    return TTBTrack.click(
      el('a', { className: 'ac-google', href: out }, [
        el('span', { className: 'ac-google-mark', 'aria-hidden': 'true', html:
          '<svg viewBox="0 0 24 24" focusable="false" class="ac-out-ico"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/>' +
          '<path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>' }),
        el('span', { textContent: t('accountGoogleBrowser') })
      ]),
      'account_google_browser', { app: app, via: 'flashcard' }
    );
  }

  /* ------------------------------------------------------------- signing in
   * Continue with Google, or two fields and a switch between making an
   * account and signing in to one — the same actions, the same fields and the
   * same strings as the map's sheet. See the header for why there is a third
   * copy of this form on the site, and what would end that.
   */
  function authForm(saying) {
    var creating = state.view === 'up';
    var form = el('form', { className: 'ac-form' });
    saying.forEach(function (node) { form.appendChild(node); });

    /* Before the fields, the way the map's sheet draws it: the quick way
       first, then the rule, then the form for anybody who would rather not. */
    if (state.google) {
      form.appendChild(TTBDevice.inApp() ? googleInApp() : googleGo());
      form.appendChild(el('p', { className: 'ac-or' }, [
        el('span', { textContent: t('accountOr') })
      ]));
    }

    form.appendChild(field('fc-user', 'accountUsername', {
      autocomplete: 'username',
      maxlength: '24',
      hint: creating ? t('accountUsernameHint') : ''
    }));
    form.appendChild(field('fc-pass', 'accountPassword', {
      type: 'password',
      autocomplete: creating ? 'new-password' : 'current-password'
    }));

    /* What happens if the password goes, said before the button rather than
       discovered afterwards. The same sentence the map's sheet leads with. */
    if (creating) {
      form.appendChild(el('p', { className: 'ac-warn', textContent: t('accountNoReset') }));
    }

    form.appendChild(actor(creating ? 'accountCreate' : 'accountSignIn', 'go', function (done) {
      var pass = form.querySelector('#fc-pass');
      /* The try, the refusal and the account, as the map's sheet reports
         them, so SIGNING UP in functions/api/_visitors.js can say why people
         who pressed this did not come out of it with an account. There is no
         sheet here to count opening or shutting: the form is the page. */
      var view = creating ? 'up' : 'in';
      TTBTrack.event('account_try_' + view);
      post(ACCOUNT_API, {
        action: creating ? 'create' : 'login',
        username: value(form, 'fc-user'),
        password: pass ? pass.value : ''
      }).then(function (a) {
        if (!a.ok) {
          done();
          TTBTrack.refused(a.out, view);
          complain(form, say(a.out));
          return;
        }
        TTBTrack.event(creating ? 'account_create' : 'account_login', { via: 'flashcard' });
        TTBTrack.event('account_done_' + view);
        /* Straight back to the route rather than patching state: signing in
           changes every answer on this page, including how much of the deck on
           screen this browser is allowed to remember. go() asks it the same
           question the way in asks, so this is the whole answer again and not
           a patch — and the tab's kept answers go out with it, which is what
           this card was offered for.

           It used to be a reload, and on a phone that was the deck-switching
           bug wearing a different hat: the document went, the radio went with
           it, and Safari refused the rejoin, so somebody who signed in at the
           gate spent the rest of the sitting in silence behind a button that
           said the radio was on. Nothing loads now, and the deck is kept, so
           this lands back on the card the gate went up in front of. */
        go(asked, false);
      });
    }, form));

    var swap = el('button', {
      type: 'button',
      className: 'alt',
      textContent: t(creating ? 'accountSwitchSignIn' : 'accountSwitchCreate')
    });
    swap.addEventListener('click', function () {
      state.view = creating ? 'in' : 'up';
      TTBTrack.event('account_switch', { view: state.view, via: 'flashcard' });
      render();
    });
    form.appendChild(swap);

    return form;
  }

  /* The offer, at the foot of the decks and at the end of a run. Never the
     first thing on the page and never in front of anything: the decks above it
     all work, and what this card is about is the one thing that does not, which
     is being remembered. */
  function authCard() {
    return card([authForm([
      el('p', { className: 'eyebrow', textContent: t('flashKeepEyebrow') }),
      heading(t('flashKeepTitle'), 'h2'),
      el('p', { className: 'lists-say', textContent: t('flashKeepWhy') })
    ])]);
  }

  /* The gate. FREE_WORDS cards are turned over and answered signed out, and
     then this stands where the next card would have been, until there is an
     account. See the header for the argument; this is the shape of it.
   *
     There is no way past, and that is the whole change from the card it grew
     out of, which had one. A deck of flashcards is not a list of words to read
     — it is the asking again tomorrow, and again next week, and a page that
     cannot remember which ones you knew cannot do the only thing it is for. So
     turning card after card with nowhere to put the answers is not a lighter
     version of this page. It is the page pretending, and the person doing it
     finds out at the end of the deck rather than at the start.
   *
     Five words rather than none, and that is deliberate: somebody who has been
     shown nothing is being asked to sign up for a description. The words are
     the sample, real cards answered in the real way, and keep() above has
     written those answers into the tab, so what is already done comes with
     them when they make the account. That last part is why the copy can promise
     it.
   *
     The way out of a deck is not on this card and does not need to be: All the
     decks stands in the head above, where it stands on every view of a deck,
     and the whole of the decks page is still open signed out. What is behind
     the gate is the sixth word a tab answers, not the site. */
  function gateCard() {
    return card([authForm([
      el('p', { className: 'eyebrow', textContent: t('flashKeepEyebrow') }),
      heading(t('flashFirstTitle')),
      el('p', { className: 'lists-say', textContent: t('flashFirstWhy') })
    ])]);
  }

  /* Putting it on screen: the press is reported, and the form opens on Create
     account rather than on Sign in — the header of gateCard() and boot() below
     each say why. Both places that raise the gate come through here, so the two
     things that go with raising it cannot drift apart. */
  function standGate() {
    state.gated = true;
    TTBTrack.event('flash_keep_ask', { deck_id: state.deck.id });
    if (state.view === 'in') state.view = 'up';
  }

  /* ---------------------------------------------------------- the stages
   * Two of the four levels are stages, and they open on how many words this
   * person knows: `gates` off the route says at what, `words` says how many,
   * and both are the route's to compute — the page prints them and never
   * decides them, so there is one copy of the numbers. A level `gates` does
   * not name is open to everybody, which is how First words and At a
   * restaurant are drawn with their rows at nought words.
   *
   * What a stage that has not opened looks like is its heading and one line
   * under it saying what opens it, and no rows: the route sends the decks of
   * an open stage and none of the others, so there is nothing here to draw
   * without a link and nothing to hide. It used to send all forty-two and
   * leave the page to draw the rest as rows that did not open, which read as
   * a page half greyed out and put a second copy of the rule on this side.
   *
   * This is the one question the page still asks of the numbers, and it asks
   * it twice: once per heading in shippedCard(), so that a shut stage says
   * what opens it, and once in settle(), for a deck reached by its address.
   *
   * With the database off nothing is held — there is no count to hold anybody
   * to, so the whole shelf is drawn out of the file the way it was before any
   * of this, which is the same condition a row draws its count under. And a
   * deck of your own and the two gathered decks — what you got wrong, and
   * what you know — are in no stage, which the route says by giving them no
   * level, so there is nothing here to look up for them.
   *
   * Signed out is nought words and so the two gated stages are shut, headings
   * and all, which is the one thing about the stages that changed after they
   * shipped: a stranger handed fifty-three rows has nothing on the page telling
   * them where to start, and nine is where to start — the five of First words
   * and the four of At a restaurant, which has no gate.
   * What signed out is not held to is a deck reached by its address — see
   * settle() — because an arrival from a search result is not the list.
   */
  function gateFor(level) {
    if (!state.ready) return 0;
    var gate = state.gates[level] || 0;
    return gate > state.words ? gate : 0;
  }

  /* The stages the last run opened, if any: the ones whose gate the count
     passed since the route answered. The line on the end of a run. */
  function opened() {
    return LEVELS.filter(function (level) {
      var gate = state.gates[level.id] || 0;
      return gate > state.wordsIn && gate <= state.words;
    });
  }

  /* Where the next card would have been, for a deck opened in a stage this
     person has not reached: the number, how far off it is, and the head above
     it with All the decks on it — which is the whole of what this owes
     somebody, the same as the sign-in gate does. */
  function lockedCard() {
    var gate = gateFor(state.deck.level);
    /* Always found: a gate is only ever answered for a level in LEVELS. */
    var level = LEVELS.filter(function (l) { return l.id === state.deck.level; })[0];
    return card([
      el('p', { className: 'eyebrow', textContent: t(level.key) }),
      heading(t('flashLockedTitle', { n: gate })),
      el('p', { className: 'lists-say', textContent: t('flashLockedWhy', { known: state.words, left: gate - state.words }) })
    ]);
  }

  /* ------------------------------------------------------------- the decks */

  /* Two decks are gathered rather than stored — the words you missed, and the
     words you know — and everything the page says about a card in one of them
     names the deck the card is really from. gathered() is the one test for
     both, so the places that treat them alike cannot come to differ over
     which of the two they had in mind. */
  function gathered(deck) {
    return !!(deck && (deck.missed || deck.review));
  }

  /* Every deck has a name and a line under it, and two of them have neither
     in the data: the gathered decks are assembled per request and their
     words belong to the interface rather than to the content — so they are
     in data/ui.json, where every other word on this page is, in all ten that
     file speaks even though this page only ever prints three of them. The
     rest come out of data/decks.json in the three the decks are written in,
     which is what means() picks between. */
  function deckName(deck) {
    return deck.missed ? t('flashMissedName')
         : deck.review ? t('flashReviewName')
         : means(deck.name);
  }

  function deckWhy(deck) {
    return deck.missed ? t('flashMissedWhy')
         : deck.review ? t('flashReviewWhy')
         : (means(deck.why) || null);
  }

  /* A count with its figure set apart from the words around it, the same way
     countLine() sets the words known: split on the placeholder rather than
     printed through t()'s substitution, so the string stays one sentence in
     data/ui.json and a language that puts the number after the word gets it
     there. The figure is what a row is scanned for, so it is the one thing in
     the count that carries weight. */
  function figure(key, n, className) {
    var said = t(key).split('{n}');
    return el('span', { className: className }, [
      said[0] || '', el('b', { textContent: String(n) }), said.slice(1).join(String(n))
    ]);
  }

  /* How much of a deck is known, as a rule the width of the tile. The same
     track and fill the bar over a run is drawn with, so the page has one
     picture of "how far through" rather than two. It repeats the count beside
     it rather than replacing it — a length says nothing to somebody who
     cannot see it, and design rule 10 is about exactly that. */
  function meter(known, all) {
    var fill = el('span', { className: 'flash-fill' });
    fill.style.width = (all ? Math.round((known / all) * 100) : 0) + '%';
    return el('span', { className: 'flash-track', 'aria-hidden': 'true' }, [fill]);
  }

  function deckRow(deck) {
    /* One number at the foot of a tile, and which one depends on whether
       there is anything to do: "6 due" is a reason to open a deck, and
       "9 / 22" is a fact about one. Signed out neither applies and it is the
       size of the deck, which is the only thing true for everybody. */
    var tracked = !!(state.user && state.ready);
    var said = !tracked ? figure('flashCards', deck.cards, 'lists-count mono')
             : deck.due ? figure('flashDue', deck.due, 'lists-count mono is-due')
             : el('span', { className: 'lists-count mono',
                            textContent: t('flashKnownOf', { known: deck.known, n: deck.cards }) });

    var why = deckWhy(deck);
    var lifted = gathered(deck);

    /* The rule of how much is known sits at the foot of every tile a person
       has progress on. Not on the two gathered decks, which are made of
       progress rather than having any — "what you know" is every word known
       by definition, and a full bar there would say nothing. */
    var foot = el('span', { className: 'flash-meter' + (tracked && !deck.due ? ' is-rested' : '') }, [
      tracked && !lifted && deck.cards ? meter(deck.known || 0, deck.cards) : null,
      said
    ]);

    return el('li', { className: 'menu-item' }, [
      TTBTrack.click(
        inPage(el('a', { className: 'menu-row', href: deckHref(deck.id) }, [
          el('span', { className: 'menu-say' }, [
            el('span', { className: 'menu-name', textContent: deckName(deck) }),
            /* What the deck is, in the body face, because it is a sentence of
               prose — .flash-why in assets/flashcard.css carries the argument
               and the design rule behind it. */
            why ? el('span', { className: 'flash-why', textContent: why }) : null
          ]),
          el('span', { className: 'menu-go', 'aria-hidden': 'true',
                       html: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>' }),
          foot
        ]), deck.id),
        'flash_open', { deck_id: deck.id, own: deck.own ? 1 : 0 }
      )
    ]);
  }

  /* Where a deck stands, which is what the rows are put in the order of.
     Three rungs, and they are the three things a deck can be asking for:

       1  waiting, and started  cards are due and some have been got right —
                                this is picking up where you left off
       2  not started           nothing answered in it yet, so it is the new
                                thing rather than the unfinished one
       3  resting               everything known, which stays known

     An empty deck of your own is the middle rung rather than the bottom one.
     It has nothing to rest; it is a deck somebody made a minute ago and has
     not put a word in yet, and reading it as finished would file the one deck
     they are about to open under everything else. */
  function standing(deck) {
    if (!deck.cards) return 2;
    if (!deck.due) return 3;
    return deck.known ? 1 : 2;
  }

  /* Forty-two decks is a great many to leave in one order for ever, and the
     file's order is the order somebody meets them in rather than the order
     they are any use in: a deck you had been all the way through sat exactly
     where it always had, above every deck still waiting, for as long as the
     account lasted. So the rows go in the order of what each deck is asking
     for, and a finished one sinks.

     Nothing is pressed and nothing is stored. The two numbers this turns on —
     `due` and `known` — are already on every row the route answers, because
     they are what draws "6 due" against "22 / 22" at its foot. A press
     would have wanted somewhere to keep the answer, and it would have fought
     the deck itself besides: a card got wrong in a finished deck puts it back
     to waiting, and one put at the bottom by hand would still be at the
     bottom then. Sinking by what is due rises again on its own.

     Sorted and not filtered. Every deck is still a row, still opens, and still
     offers Go through it anyway — a deck somebody wants to sit and read is not
     to be hidden because they already know it. And stable, so
     inside a rung the order is the one it arrived in: the file's for the decks
     the site ships, most-recently-edited-first for the ones somebody wrote.

     Signed out, and with the database off, there is nothing to sort by. Every
     row says how many cards it holds, none of them says what is due, and the
     order stays the file's — the same line deckRow() draws its count under. */
  function deckList(decks, asIs, className) {
    var ul = el('ul', { className: 'menu flash-shelf' + (className ? ' ' + className : '') });
    var order = (state.user && state.ready && !asIs)
      ? decks.slice().sort(function (a, b) { return standing(a) - standing(b); })
      : decks;
    order.forEach(function (deck) { ul.appendChild(deckRow(deck)); });
    return ul;
  }

  /* A tile for something that is read or heard rather than turned over — a
     lesson, a song, a conversation, a news story: the same tile a deck gets,
     with one word at its foot saying whether it has been done. No rule and no
     count — there is nothing to be part-way through — and it never sinks:
     standing() sorts by what a deck is asking for, and these ask for nothing
     but a read. `done` is whether it has been, `word` is the word that says so
     either way, and `press` is the event the tap reports with the id under
     `key`. It was three copies of one function, one a kind, until the third
     arrived. A story is named by its headline, which is Estonian and never
     translated, with what it means as the line under it. */
  function readTile(thing, done, word, press, key) {
    var said = el('span', { className: 'lists-count mono' + (done ? ' is-read' : ''), textContent: word });
    var params = {};
    params[key] = thing.id;
    return el('li', { className: 'menu-item' }, [
      TTBTrack.click(
        inPage(el('a', { className: 'menu-row', href: deckHref(thing.id) }, [
          el('span', { className: 'menu-say' }, [
            thing.title
              ? el('span', { className: 'menu-name', lang: 'et', textContent: thing.title })
              : el('span', { className: 'menu-name', textContent: means(thing.name) }),
            thing.title
              ? el('span', { className: 'flash-why', textContent: means(thing.name) + ' · ' + storySource(thing) })
              : thing.why ? el('span', { className: 'flash-why', textContent: means(thing.why) }) : null
          ]),
          el('span', { className: 'menu-go', 'aria-hidden': 'true',
                       html: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>' }),
          el('span', { className: 'flash-meter' }, [said])
        ]), thing.id),
        press, params
      )
    ]);
  }

  /* The words are looked up here, one kind at a time, so that tools/validate.mjs
     sees every key as the literal it scans for. */
  function lessonRow(lesson) {
    return readTile(lesson, lesson.read, t(lesson.read ? 'flashRead' : 'flashUnread'), 'flash_lesson_open', 'lesson_id');
  }

  function songRow(song) {
    return readTile(song, song.heard, t(song.heard ? 'flashHeard' : 'flashUnheard'), 'flash_song_open', 'song_id');
  }

  function talkRow(talk) {
    return readTile(talk, talk.read, t(talk.read ? 'flashRead' : 'flashUnread'), 'flash_talk_open', 'talk_id');
  }

  function storyRow(story) {
    return readTile(story, story.read, t(story.read ? 'flashRead' : 'flashUnread'), 'flash_news_open', 'story_id');
  }

  function lessonList(lessons) {
    var ul = el('ul', { className: 'menu flash-shelf' });
    lessons.forEach(function (lesson) { ul.appendChild(lessonRow(lesson)); });
    return ul;
  }

  /* ----------------------------------------------------------------- parts
   * The shelf in five parts, with a menu across the top of it: Start, the
   * words, the grammar, the songs and the conversations.
   *
   * Because it was one column, and the column had become fifty-two decks with
   * four grammar lessons, the fourteen cases and four songs filed between its
   * first stage and its second. Somebody who came for a song scrolled past
   * Hello and goodbye to find it, and somebody who came for the words
   * scrolled past the cases. Each is a different thing to do — turn a card
   * over, read, listen — and the menu says so before anything is scrolled.
   *
   * Start is where the front door opens: one card for each of the other four,
   * saying what is in it and how much, and showing one thing out of it — the
   * newest, with a New tag, while it is a fortnight old or less, and otherwise
   * the first that has a line of Estonian to show. That line is the job the
   * Start here row did before this: from 30 September to 6 October two opens
   * in three ended without a deck opened, because tiles that say what a deck
   * is about never show what the page does, which is put a word in front of
   * you and ask. A line you cannot read yet is that question asked on the
   * front door, and the songs and the grammar are in it rather than three
   * screens down. A tap on it still reports `flash_taste`, so the two can be
   * read against each other on /admin/visitors.
   *
   * Moving between parts asks the route for nothing: the shelf is already in
   * hand, so it is a draw and an address. **The menu, and Start** under
   * **Flashcards** in docs/handbook.md.
   */

  /* How long something new is called new: two weeks from the `added` day the
     file gives it, which tools/validate.mjs holds to being a real day. */
  var NEW_DAYS = 14;

  /* Written out rather than looked up, so tools/validate.mjs sees all six. */
  function partName(which) {
    return which === 'words' ? t('flashPartWords')
         : which === 'grammar' ? t('flashGrammar')
         : which === 'songs' ? t('flashSongs')
         : which === 'talks' ? t('flashTalks')
         : which === 'news' ? t('flashNews')
         : t('flashPartStart');
  }

  /* Open a part of the shelf, from the menu or from a card on Start. */
  function pickPart(which) {
    if (which === part) return;
    part = which;
    try {
      window.history.pushState(null, '', shelfHref(which));
    } catch (e) { /* an old browser keeps the address; the page is right */ }
    render();
    window.scrollTo(0, 0);
    /* The press redrew the menu it was made on, so the focus goes back to the
       part now open rather than falling to the body. */
    var now = main.querySelector('.flash-parts .is-on');
    if (now) now.focus({ preventScroll: true });
  }

  /* A link to a part, answered here rather than by the browser — inPage()'s
     rule, and for its reason: the href is real, so a middle click still opens
     the part in a tab of its own. */
  function partLink(node, which, from) {
    node.addEventListener('click', function (ev) {
      if (ev.defaultPrevented || ev.button || ev.metaKey ||
          ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      pickPart(which);
    });
    return TTBTrack.click(node, 'flash_part', { part: which, from: from });
  }

  /* The menu: links rather than radios, because each part is an address of
     its own and a link is what says so. The lists page's segment is the look,
     stretched across the card, each pill as wide as its word, and scrolling
     sideways where the five do not fit. */
  function partsMenu() {
    var row = el('div', { className: 'lists-seg' });
    PARTS.forEach(function (which) {
      var on = which === part;
      row.appendChild(partLink(el('a', {
        className: 'lists-seg-opt' + (on ? ' is-on' : ''),
        href: shelfHref(which),
        'aria-current': on ? 'page' : null,
        textContent: partName(which)
      }), which, 'menu'));
    });
    return el('nav', { className: 'flash-parts', 'aria-label': t('flashParts') }, [row]);
  }

  /* Whether somebody is through with a thing: every card of a deck known, a
     lesson or a conversation read, a song heard. Only ever true signed in,
     since signed out the route sends no progress at all. */
  function finished(x) {
    return !!(x.read || x.heard || (x.cards && x.known >= x.cards));
  }

  /* The one thing a card on Start shows out of its part: the newest, while it
     is new, and otherwise the first with a line of Estonian to show — or the
     first at all. The newest is the earliest in the file of those added on the
     latest day, which is the one a run of them going in together opened with:
     the fourteen cases before the first of the lessons that teach them.

     Out of what somebody has not finished. The front door kept offering The
     first words, Ma ei saa aru and all, to a member who knew every card in
     it, which is an invitation to do again what they had just done rather
     than to go on. The file runs easy to hard, so the first thing left is the
     next thing. Somebody through all of a part is shown nothing out of it —
     a thing they already know is never the front door's offer — and the card
     still carries its name, its count and the way in. */
  function newest(things) {
    things = things.filter(function (x) { return !finished(x); });
    if (!things.length) return null;
    var latest = '';
    things.forEach(function (x) { if (x.added && x.added > latest) latest = x.added; });
    if (latest && Date.now() - Date.parse(latest) < NEW_DAYS * 86400000) {
      return { thing: things.filter(function (x) { return x.added === latest; })[0], fresh: true };
    }
    var tasted = things.filter(function (x) { return !!x.taste; })[0];
    return { thing: tasted || things[0], fresh: false };
  }

  /* A card on Start: what the part is, how much is in it, one thing out of
     it, and the way in. `what` is deck, lesson, song, talk or story, which is
     how the thing is named and what the tap reports. A story has no taste:
     its headline, as it was printed, is the line of Estonian it shows. */
  function partCard(which, things, what, count, say, lead) {
    var pick = newest(things);
    var thing = pick && pick.thing;
    var name = thing ? (what === 'deck' ? deckName(thing) : means(thing.name)) : '';
    var go = what === 'song' ? t('flashTasteSong')
           : what === 'lesson' ? t('flashTasteLesson')
           : what === 'talk' ? t('flashTasteTalk')
           : what === 'story' ? t('flashTasteNews')
           : t('flashTasteDeck');
    var line = thing && (thing.taste || thing.title);
    return el('li', { className: 'flash-part' }, [
      el('p', { className: 'flash-part-head' }, [
        el('span', { className: 'flash-part-name', textContent: partName(which) }),
        el('span', { className: 'lists-count mono', textContent: count })
      ]),
      el('p', { className: 'flash-part-say', textContent: say }),
      thing ? TTBTrack.click(
        inPage(el('a', { className: 'flash-part-pick', href: deckHref(thing.id) }, [
          el('span', { className: 'flash-part-kind mono' }, [
            pick.fresh ? el('span', { className: 'flash-new', textContent: t('flashIsNew') }) : null,
            el('span', { textContent: name })
          ]),
          line
            ? el('span', { className: 'flash-part-word', lang: 'et', textContent: line })
            : el('span', { className: 'flash-why', textContent: means(thing.why) || '' }),
          el('span', { className: 'flash-part-go mono', textContent: go })
        ]), thing.id),
        'flash_taste', { deck_id: thing.id, what: what }
      ) : null,
      partLink(el('a', { className: 'flash-part-in mono', href: shelfHref(which), textContent: lead }), which, 'start')
    ]);
  }

  /* The count itself, with the number set apart from the words around it: it
     is the thing the eye is meant to land on, and a figure in the middle of a
     sentence at the sentence's own size is a figure nobody sees.
   *
     `state.words` is the number, which is the one the stages are held against
     — wordsKnown() in functions/api/flashcard.js, shipped decks only, kept in
     step by mark() as a run goes. There is no second count of the same thing
     on this page and there should not be: this line says out loud what the
     stages are already deciding on quietly, which is most of why it belongs
     here.
   *
     Split on the placeholder rather than printed through t()'s substitution,
     which is how listsBy on the lists page and the rate on a deal card both
     put something of their own inside a translated sentence. The sentence
     stays one string in data/ui.json, in all eleven languages, so a language that
     puts the number somewhere else in the line gets it there. The days in a
     row are set the same way under it on Start — daysLine() below. */
  function countLine(key, n) {
    var said = t(key).split('{n}');
    return el('p', { className: 'flash-learned' }, [
      said[0] || '',
      el('b', { textContent: String(n) }),
      said.slice(1).join(String(n))
    ]);
  }

  /* The levels, in the order somebody meets them, and the string that names
     each. A deck with no level falls to the end under no heading at all, which
     is where the gathered decks would go if they were not lifted out above.

     Four headings and three stages: At a restaurant is second in the order
     and has no gate, because it is what this site is about and the four decks
     under it are the reason somebody who came for the map is on this page at
     all. The route says so by having no GATES entry for it, so gateFor()
     answers nought and it is drawn with its rows for a stranger at nought
     words, the same as First words. */
  var LEVELS = [
    { id: 'start', key: 'flashLevelStart' },
    { id: 'eat', key: 'flashLevelEat' },
    { id: 'more', key: 'flashLevelMore' },
    { id: 'deep', key: 'flashLevelDeep' }
  ];

  /* The level of the deck a song keeps its new words in. Not a stage: it is
     drawn in the songs' part beside the song, and nothing holds it back,
     since the route has no gate for it. */
  var SONG_LEVEL = 'song';

  /* And the level of the deck a news story keeps its new words in, on the
     same footing: drawn in the news's part under the story that names it. */
  var NEWS_LEVEL = 'news';

  /* And the level of the deck a lesson is followed by. Not a stage either:
     it is drawn in the grammar's part straight after the lesson that names
     it, under whichever heading that lesson is under, so it reads lesson,
     cards, lesson, cards. */
  var CASE_LEVEL = 'case';

  /* Whether a lesson names the deck that follows it — each of the cases
     taught one at a time does, and so does the adjectives lesson under
     Grammar — and, separately, whether it is drawn under The cases, one by
     one. The two were one test while only the case lessons had decks, and
     giving the adjectives a deck would have moved them under the cases'
     heading. */
  function followed(lesson) { return !!lesson.deck; }
  function underCases(lesson) { return lesson.heading === 'cases'; }

  /* The decks the site ships, the lessons, the songs and the conversations:
     the shelf, drawn as whichever of its six parts is open, under the menu
     that picks one. The eyebrow, the title and the menu are the same on all
     six, so moving between them changes what is under the menu and nothing
     above it. */
  function shippedCard() {
    var ours = state.decks.filter(function (d) { return !d.own && !gathered(d); });

    var kids = [
      el('p', { className: 'eyebrow', textContent: t('flashEyebrow') }),
      heading(t('flashTitle')),
      partsMenu(),
      /* Said once, quietly, and only where it is true: the database is not
         bound or this deployment is holding the other half's. Every deck below
         still turns over — they are a file — so this is a line rather than the
         page refusing to draw. */
      state.ready ? null : el('p', { className: 'lists-say', textContent: t('flashErrOff') })
    ];

    var drawn = part === 'grammar' ? grammarPart(ours)
              : part === 'songs' ? songsPart(ours)
              : part === 'talks' ? talksPart()
              : part === 'news' ? newsPart(ours)
              : part === 'words' ? wordsPart(ours)
              : startPart(ours);
    return card(kids.concat(drawn));
  }

  /* The one number that is about the person rather than about the decks:
     how many of the shipped words they know, over every deck. Fifty-three rows
     each saying "9 / 22" is fifty-three facts and no score, and this is the one
     that grows over a month — which is the thing that brings somebody back on
     a Tuesday. On Start and over the words, which are the two parts it is
     about.

     It is `state.words`, which is to say the stages' own number said out loud
     rather than a second count of the same thing — the page was already
     deciding what opens on it and saying nothing about it. See gateFor() above
     and **How many words you know** in docs/handbook.md.

     Only signed in, only where there is a database to have counted it, and
     only past nought. A nought here would be the page telling a stranger they
     have failed at something they have not started, and a count of what is
     remembered is a promise on a deployment that is remembering nothing. It
     appears on the load after the first card is known and rises from there. */
  function learned() {
    return state.user && state.ready && state.words > 0 ? countLine('flashLearned', state.words) : null;
  }

  /* And under it on Start, the days in a row, while a run is going: the same
     figure the front door's line opens with, kept on the page somebody comes
     back to rather than said once and gone. Signed out as well, out of this
     device's own store, since a run of days is the one thing a stranger has
     that is worth counting. Nothing after a break — the front door has said
     how long it was, and a nought here would be the page scolding. See
     **Days in a row** under **Flashcards** in docs/handbook.md. */
  function daysLine() {
    var days = daysNow(daysHere());
    return days.run ? countLine('flashDaysRun', days.run) : null;
  }

  /* The decks that are words, which is every deck the site ships but the ones
     a song, a news story or a case lesson keeps its words in — those are
     drawn beside the song, the story or the lesson, in the part that is
     theirs. */
  function wordDecks(ours) {
    return ours.filter(function (d) { return [SONG_LEVEL, NEWS_LEVEL, CASE_LEVEL].indexOf(d.level) === -1; });
  }

  /* Start: one card for each of the other five parts. See partCard(). */
  function startPart(ours) {
    var words = wordDecks(ours);
    var placedLine = state.level ? testCard() : null;
    var list = el('ul', { className: 'flash-parts-home' }, [
      state.level ? null : testCard(),
      partCard('words', words, 'deck', t('flashDeckCount', { n: words.length }),
               t('flashWordsSay'), t('flashGoWords')),
      state.lessons.length ? partCard('grammar', state.lessons, 'lesson',
               t('flashLessonCount', { n: state.lessons.length }), t('flashGrammarSay'), t('flashGoGrammar')) : null,
      state.songs.length ? partCard('songs', state.songs, 'song',
               t('flashSongCount', { n: state.songs.length }), t('flashSongsSay'), t('flashGoSongs')) : null,
      state.talks.length ? partCard('talks', state.talks, 'talk',
               t('flashTalkCount', { n: state.talks.length }), t('flashTalksSay'), t('flashGoTalks')) : null,
      state.news.length ? partCard('news', state.news, 'story',
               t('flashNewsCount', { n: state.news.length }), t('flashNewsSay'), t('flashGoNews')) : null
    ]);
    return [
      el('p', { className: 'lists-say', textContent: t('flashStartSay') }),
      placedLine,
      learned(),
      daysLine(),
      list
    ];
  }

  /* The words: the two gathered decks at the top, in the order the route
     sends them and not the order standing() would put them in — what somebody
     got wrong first, because it is the most useful thing on the page and the
     only part of it they did not choose, and under it what they know, to go
     back over whenever they like. Sorting them would put the second above the
     first whenever nothing had been got wrong, and a list of two that swaps
     itself is not worth reading. Then the stages. */
  function wordsPart(ours) {
    var lifted = state.decks.filter(gathered);
    var kids = [
      el('p', { className: 'lists-say', textContent: t('flashWhat') }),
      learned()
    ];
    if (lifted.length) kids.push(deckList(lifted, true, 'flash-lifted'));

    var words = wordDecks(ours);
    if (!words.length) {
      kids.push(el('p', { className: 'lists-none', textContent: t('flashNoneShipped') }));
      return kids;
    }

    /* Grouped by level, with the quiet heading the directory puts over a run
       of rows. Forty-two decks in one column was a list to scroll; four short
       under headings is a choice about where you are — and only the stages
       that have opened have rows under them at all. */
    var shown = false;
    LEVELS.forEach(function (level) {
      var these = ours.filter(function (d) { return d.level === level.id; });
      /* A stage that has not opened has no rows — the route sends none — and
         is drawn as its heading and one line saying what opens it and how far
         off that is. The heading stays because what is ahead has to be
         visible for the count to have something to be counted towards, and a
         stage that vanished until it opened would be a page that grew rows
         nobody asked for.
       *
         An open stage with nothing in it draws nothing at all, heading
         included. That is the older rule and it is about the file rather than
         about a person: the headings are for the decks, not the other way
         round. */
      var gate = gateFor(level.id);
      var first = gate && !shown;
      if (gate) shown = true;
      if (these.length || gate) {
        kids.push(el('h2', { className: 'lists-section', textContent: t(level.key) }));
        if (gate) {
          /* With the same rule a deck's tile wears under it, filled to how far
             the count has come towards the gate: the stage is somewhere to get
             to, and a length is how far off it is at a glance. The line beside
             it still says it in words. */
          kids.push(el('p', { className: 'flash-opens mono' }, [
            meter(state.words, gate),
            el('span', { textContent: t('flashOpens', { n: gate, left: gate - state.words }) })
          ]));
          /* And under the first that is shut, the other way it opens. */
          if (first) kids.push(testLink('alt flash-test-in', 'flashTestShut', 'words'));
        }
        /* A stage Find your level put somebody past is folded to one line
           saying so, with a way to open it — they were told they could skip
           these, and a page whose first screens are decks they skipped
           says otherwise. Never one with a word known in it: that is
           somebody who came back to it, and a fold would hide what they did.
           See skippedLine() below. */
        if (these.length && skipped(level.id, these)) {
          var open = unfolded(level.id);
          kids.push(skippedLine(level.id, these.length, open));
          if (open) kids.push(deckList(these));
        } else if (these.length) {
          kids.push(deckList(these));
        }
      }
    });

    var loose = words.filter(function (d) {
      return !LEVELS.some(function (l) { return l.id === d.level; });
    });
    if (loose.length) kids.push(deckList(loose));
    return kids;
  }

  /* ------------------------------------------------- the stages skipped
   * Somebody Find your level placed at a stage was told the ones under it
   * are theirs to skip, and the Words page used to open on them anyway —
   * five decks of First words and four of At a restaurant, every one saying
   * "27 due", before the stage they were sent to. So a skipped stage is its
   * heading and one line, ✓ Skipped by the test — 5 decks, with Show them;
   * the decks are a press away and nothing about them changed. Which stages
   * a person has opened is this device's, in localStorage, like the
   * language: it is a way of looking at the page and not a fact about them.
   * **Find your level** under **Flashcards** in docs/handbook.md.
   */
  var UNFOLD_KEY = 'ttb.flash.unfold';

  function skipped(level, decks) {
    if (!state.level) return false;
    var ids = LEVELS.map(function (l) { return l.id; });
    if (ids.indexOf(level) >= ids.indexOf(state.level)) return false;
    return !decks.some(function (d) { return d.known > 0; });
  }

  function unfoldedAll() {
    try { return JSON.parse(storeGet(UNFOLD_KEY) || '[]') || []; } catch (e) { return []; }
  }

  function unfolded(level) {
    return unfoldedAll().indexOf(level) !== -1;
  }

  function skippedLine(level, n, open) {
    var press = el('button', { type: 'button', className: 'alt', textContent: t(open ? 'flashSkipHide' : 'flashSkipShow') });
    press.addEventListener('click', function () {
      var all = unfoldedAll().filter(function (l) { return l !== level; });
      if (!open) all.push(level);
      storeSet(UNFOLD_KEY, JSON.stringify(all));
      render();
    });
    return el('p', { className: 'flash-opens flash-skipped mono' }, [
      el('span', {}, [el('b', { textContent: '\u2713 ' + t('flashSkipped') }), ' \u2014 ' + t('flashDeckCount', { n: n })]),
      press
    ]);
  }

  /* The grammar: the lessons under Grammar, then the cases, one at a time,
     each list a lesson, then the deck of cards that uses only what it taught
     where the lesson names one, then the next lesson. The pairing is the
     lesson's own `deck` and the split is its `heading`, neither anything in
     the ids. See **The cases, one at a time** in docs/handbook.md. */
  function grammarPart(ours) {
    var grammar = state.lessons.filter(function (l) { return !underCases(l); });
    var cases = state.lessons.filter(underCases);
    var kids = [];
    if (!grammar.length && !cases.length) {
      kids.push(el('p', { className: 'lists-none', textContent: t('flashNoneShipped') }));
      return kids;
    }
    var steps = function (lessons) {
      var ul = el('ul', { className: 'menu flash-shelf' });
      lessons.forEach(function (lesson) {
        ul.appendChild(lessonRow(lesson));
        var cards = followed(lesson) && ours.filter(function (d) { return d.id === lesson.deck; })[0];
        if (cards) ul.appendChild(deckRow(cards));
      });
      return ul;
    };
    if (grammar.length) kids.push(steps(grammar));
    if (cases.length) {
      kids.push(el('h2', { className: 'lists-section', textContent: t('flashCases') }));
      kids.push(steps(cases));
    }
    return kids;
  }

  /* The songs: each song's tile, and the deck of its words straight after it
     as an ordinary row. One song, then its words, then the next song: a song
     and the deck of what it teaches read as a pair, and three songs then three
     decks made somebody match them up. The pair is the id's first word —
     naera-naera and naera-words — and a deck that matches no song goes after
     them all rather than being dropped. */
  function songsPart(ours) {
    var sung = ours.filter(function (d) { return d.level === SONG_LEVEL; });
    if (!state.songs.length && !sung.length) {
      return [el('p', { className: 'lists-none', textContent: t('flashNoneShipped') })];
    }
    var songs = el('ul', { className: 'menu flash-shelf' });
    var first = function (id) { return String(id).split('-')[0]; };
    var left = sung.slice();
    state.songs.forEach(function (song) {
      songs.appendChild(songRow(song));
      left = left.filter(function (deck) {
        if (first(deck.id) !== first(song.id)) return true;
        songs.appendChild(deckRow(deck));
        return false;
      });
    });
    left.forEach(function (deck) { songs.appendChild(deckRow(deck)); });
    return [el('p', { className: 'lists-say', textContent: t('flashSongHow') }), songs];
  }

  /* The conversations: a tile each, in the order of the file, which is the
     order of the course they came from. No deck beside any of them — a
     conversation teaches by being read, and the words in it that are worth a
     card are on the shelf already. */
  function talksPart() {
    if (!state.talks.length) {
      return [el('p', { className: 'lists-none', textContent: t('flashNoneShipped') })];
    }
    var list = el('ul', { className: 'menu flash-shelf' });
    state.talks.forEach(function (talk) { list.appendChild(talkRow(talk)); });
    return [el('p', { className: 'lists-say', textContent: t('flashTalkHow') }), list];
  }

  /* The news: a tile each, in the order of the file, which puts the newest
     first, and the deck of a story's words straight after it, as a song's
     is after the song. */
  function newsPart(ours) {
    if (!state.news.length) {
      return [el('p', { className: 'lists-none', textContent: t('flashNoneShipped') })];
    }
    var list = el('ul', { className: 'menu flash-shelf' });
    state.news.forEach(function (story) {
      list.appendChild(storyRow(story));
      ours.forEach(function (deck) {
        if (story.deck && deck.id === story.deck.id && deck.level === NEWS_LEVEL) list.appendChild(deckRow(deck));
      });
    });
    return [el('p', { className: 'lists-say', textContent: t('flashNewsHow') }), list];
  }

  /* And the ones somebody wrote. Signed out this card is not drawn at all —
     the offer of an account is what stands in its place, and two cards both
     saying "you would need an account" is the page asking twice. */
  function yoursCard() {
    var mine = state.decks.filter(function (d) { return d.own; });

    return card([
      el('p', { className: 'eyebrow', textContent: t('flashYoursEyebrow') }),
      heading(t('flashYours'), 'h2'),
      mine.length
        ? deckList(mine)
        : el('p', { className: 'lists-none', textContent: t('flashYoursNone') }),
      newDeckForm()
    ]);
  }

  function newDeckForm() {
    var form = el('form', { className: 'ac-form' });
    form.appendChild(field('fc-newdeck', 'flashNewDeck', {
      maxlength: String(MAX_NAME),
      placeholder: t('flashNewDeckHint')
    }));
    form.appendChild(actor('flashMakeDeck', 'go', function (done) {
      var name = value(form, 'fc-newdeck');
      if (!name) { done(); complain(form, t('flashErrName')); return; }
      post(FLASH_API, { action: 'deck', name: name }).then(function (a) {
        if (!a.ok || !a.out.deck) { done(); complain(form, say(a.out)); return; }
        TTBTrack.event('flash_deck', { deck_id: a.out.deck.id });
        /* Straight into it, and into the half that writes rather than the half
           that turns cards over: a deck with nothing in it has nothing to turn
           and the next thing anybody wants is the first word. */
        go(a.out.deck.id, true);
      });
    }, form));
    return form;
  }

  /* ------------------------------------------------------- turning them over
   * A run is the cards of one deck in the order they will be shown, and where
   * in that order we are.
   *
   * What goes in it is what is **due**: everything never got right — never
   * answered, or sitting in box nought. A card known once stays known and is
   * not asked again unless asked for; stateOfRow() in functions/api/flashcard.js
   * decides, and this page is told per card and puts the due ones in.
   *
   * `all` is the way past it: Go through it again at the end of a run, and Go
   * through it anyway on a deck with nothing waiting, both build a run of the
   * whole deck — the ones not yet known first, then the ones that are — so
   * somebody who wants to go over what they already know can.
   *
   * Pressing Show me again still puts the card back on the end of the run, so
   * it comes round once more before the deck is finished — and, on the server,
   * drops it into box nought, due now, so it is in the next run from the
   * beginning too and in the deck of what you got wrong.
   *
   * `back` is which cards have had that second turn, because it is one turn
   * and not an unlimited supply. See mark().
   *
   * `said`, `knew` and `again` are the two tallies over the card: how the run
   * is going, where the bar over them says how far through it is. They count
   * **cards** rather than answers, which is the whole of what `said` is for —
   * a card got wrong and then known on its second turn moves from one tally
   * to the other rather than standing in both, and the two of them always add
   * up to the cards answered. See mark().
   *
   * `hint` is whether the card in hand has been given away a little. It
   * belongs to the run rather than to the card, because it is about the turn
   * somebody is taking rather than about the word: answering clears it, and a
   * card that comes round again at the end of a run arrives unhinted.
   */
  function startRun(all) {
    var cards = (state.deck && state.deck.cards) || [];
    /* A deck of your own arrives in the order you typed it — cardsOf() in
       functions/api/flashcard.js orders by created_at, because that is the
       order the editor below is supposed to show. A run is not the editor:
       the newest word always landing last would mean the word you just
       added is always the one you are least tested on, forever. So a run of
       your own deck sorts by id instead — minted at random and never
       changed by anything, including editing a card's words — which shuffles
       the deck exactly once, the moment the first two cards exist, and never
       again: the same id sorts the same way every time this runs. A deck the
       site ships keeps the file's own order, because that order is a
       progression somebody wrote on purpose and shuffling it would undo the
       one thing about it worth keeping. */
    if (state.deck && state.deck.own) {
      cards = cards.slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    }
    var queue = [];
    /* `c.due !== false` and not `c.due`: a card that arrives without the field
       at all is due. That is the safe direction, because a card wrongly called
       due is a card asked twice, and a card wrongly called resting is a card
       that silently leaves the deck. */
    cards.forEach(function (c) { if ((all || c.due !== false) && !c.known) queue.push(c); });
    cards.forEach(function (c) { if ((all || c.due !== false) && c.known) queue.push(c); });
    state.run = { queue: queue, at: 0, turned: false, back: {}, said: {},
                  knew: 0, again: 0, hint: false };
  }

  /* Which deck a card is really from, which is only ever different in the
     two gathered decks: those are assembled out of rows belonging to other
     decks, and everything said about a card there — the write, and the note
     that it has had its second turn — has to name the deck it came from
     rather than the one it is being shown in. */
  function from(word) {
    return word.deck || state.deck.id;
  }

  function current() {
    var run = state.run;
    return run && run.at < run.queue.length ? run.queue[run.at] : null;
  }

  /* How many cards of the open deck this person knows. Read off the deck in
     hand rather than asked for: every press has already changed it here. */
  function knownCount() {
    return ((state.deck && state.deck.cards) || []).filter(function (c) { return c.known; }).length;
  }

  /* Knew it, and its opposite. Both change the card in hand before the write
     goes out and neither waits for it: this is pressed a hundred times in a
     sitting and a card that hung on the network each time would be unusable.
   *
     A write that fails is deliberately silent. What it costs is that the card
     comes round again next time — the harmless direction — and what a toast
     would cost is an interruption in the middle of the one thing this page is
     for.

     Signed out there is nobody to write to, so the answer is written down in
     the tab instead and posted by the load that comes back with a session —
     keep() above. The run is still this tab's; what changed is that making an
     account at the end of it no longer throws the tab away. */
  function mark(word, knew, how) {
    var run = state.run;
    var key = from(word) + '/' + word.id;

    /* Everything this answer is about to change, written down first so that
       Undo can put it all back — undo() below. The previous answer's write is
       sent now, because only one answer can be taken back at a time. */
    flush();
    /* The front door's line has done its job once a card has been answered:
       the next card is drawn without it. */
    hello = '';
    var was = {
      word: word, knew: knew, known: word.known, words: state.words,
      at: run.at, turned: run.turned, hint: run.hint, length: run.queue.length,
      back: run.back[key], said: run.said[key], tallyKnew: run.knew, tallyAgain: run.again
    };

    /* The count the stages open on, kept in step with the answer so that the
       end of this run can say a stage has opened without asking the route
       again — see opened(). A shipped card newly known is one more, a known
       one got wrong is one fewer, and a deck of your own counts for nothing,
       the same as wordsKnown() in functions/api/flashcard.js. */
    if (!state.deck.own && knew !== !!word.known) state.words += knew ? 1 : -1;
    word.known = knew;
    /* `how` is the one thing worth knowing about the three ways of answering:
       whether anybody found the swipe, and whether anybody on a laptop found
       the arrows. A press, a swipe and an arrow key are the same answer and
       report the same event, with one parameter telling them apart. `face` is
       the same question about the front: a throw and an arrow can both answer
       a card nobody turned over, and this is how anybody will find out
       whether people do that. */
    TTBTrack.event(knew ? 'flash_knew' : 'flash_again', {
      deck_id: state.deck.id,
      how: how,
      face: state.run.turned ? 'back' : 'front',
      /* And whether the first letters had been asked for before this answer
         was given, which is the one question a hint raises: a Knew it after a
         hint is not quite a Knew it, and nothing else here can tell. The
         box is not touched by it — hintLine() says why the answer stays
         both people's to give — so this parameter is how anybody finds out
         whether that was the right call. */
      hint: state.run.hint ? 1 : 0
    });

    /* Held rather than sent, until the next answer or until the card in hand
       is no longer on screen — flush() says when. That is what makes Undo
       honest without a route of its own: an answer taken back was never
       written anywhere, so there is nothing on the server to unwind. */
    run.pending = { deck: from(word), card: word.id, knew: knew };
    run.last = was;

    /* Back on the end of the run, and once only.
     *
       It used to be every time, and a run of a deck somebody was struggling
       with then had no end: three cards answered wrong put three more on a
       queue that was already growing, the bar over the card filled towards a
       total that moved away from it, and the only way to leave was the way
       back to the decks. A second look is the point — it is the one the
       README promises — and a third in the same sitting is not learning, it is
       the page refusing to let go.

       Nothing is lost by stopping there. The card is in box nought on the
       server, so it is due at the top of the next run of this deck and it is
       in the deck of what you got wrong, which is where looking again
       belongs. */
    var again = key;
    if (!knew && !state.run.back[again]) {
      state.run.back[again] = true;
      state.run.queue.push(word);
    }

    /* The two tallies over the card, by card rather than by answer. A card
       answered a second time was already counted once — it is the one this
       run put back — so it moves across rather than adding to the pair, and
       Still learning falls by one as Know rises by one. */
    var said = state.run.said[again];
    if (said === 'knew') state.run.knew -= 1;
    else if (said === 'again') state.run.again -= 1;
    state.run.said[again] = knew ? 'knew' : 'again';
    if (knew) state.run.knew += 1;
    else state.run.again += 1;

    state.run.at += 1;
    state.run.turned = false;
    state.run.hint = false;

    /* And this is where the gate goes up, signed out: on the answer, in the
       place the next card would have been.
     *
       On the answer rather than on the turn, because the two words under a
       turned card are the question the page asked, and taking them away before
       they are pressed is asking something and then not listening. The word is
       finished, properly, and then the deck stops. See gateCard().
     *
       `current()` because a deck with nothing left has nothing to gate: the end
       of a run says its own thing and carries the same offer already. The
       answer just given is not in the tab yet — it waits on the next one for
       Undo, see flush() — so it is added to what the tab holds, unless the tab
       already holds it from the last time it came round. */
    var held = kept();
    if (!state.user && state.ready && current() &&
        answered(held) + (held[key] ? 0 : 1) >= FREE_WORDS) standGate();

    render();
    focusRun();
  }

  /* The one answer that has been given and not yet written, sent now.
   *
     An answer waits until the next one because Undo can take it back, and
     it is sent the moment Undo stops being on offer: the next card answered,
     the card in hand gone off the screen for any reason — the end of the run,
     the gate, the editor, the way back to the decks, all of which go through
     render() — and the tab going away, which is what `keepalive` is for.
     Signed out it is written down in the tab instead, the way every answer
     with nobody to tell is — keep() above. */
  function flush(leaving) {
    var run = state.run;
    var p = run && run.pending;
    if (!p) return;
    run.pending = null;
    run.last = null;
    if (state.user && state.ready) {
      sendAnswer(p.deck, p.card, p.knew, leaving);
    } else {
      keep(p.deck, p.card, p.knew);
    }
  }

  /* Undo: the last answer taken back, whichever of the three ways it was
     given. The card comes back from the side it left by, on the face it was
     answered from, with the tallies, the queue, the count the stages open on
     and whether it had been hinted all as they were — mark() wrote each of
     them down before it touched them. One answer deep, the way the undo on
     every card app is: the one somebody means is the one that just went. */
  function undo() {
    var run = state.run;
    var u = run && run.last;
    if (!u || run.flying) return;
    var key = from(u.word) + '/' + u.word.id;

    run.last = null;
    run.pending = null;
    u.word.known = u.known;
    state.words = u.words;
    run.queue.length = u.length;
    run.at = u.at;
    run.turned = u.turned;
    run.hint = u.hint;
    if (u.back) run.back[key] = u.back; else delete run.back[key];
    if (u.said) run.said[key] = u.said; else delete run.said[key];
    run.knew = u.tallyKnew;
    run.again = u.tallyAgain;

    TTBTrack.event('flash_undo', { deck_id: state.deck.id, was: u.knew ? 'knew' : 'again' });
    run.returning = u.knew ? 'knew' : 'again';
    render();
    run.returning = null;
    focusRun();
  }

  /* An answer, with the card thrown off the side it was answered towards
     first — right and green for Knew it, left and red for Show me again —
     and then mark(). The same flight for a throw, a press and an arrow key,
     so that the three ways of answering look like the same answer.
   *
     `flying` holds everything else off for the moment the card is
     in the air, so a second tap does not answer the next card unseen. And
     the answer is given only if the card is still the one in hand when it
     lands: anything that took the run away meanwhile has said what it wanted
     instead. */
  var FLIGHT_MS = 450;

  function answer(word, knew, how) {
    var run = state.run;
    if (run.flying) return;
    var node = main.querySelector('.flash-card');
    /* Somebody who has asked the page to hold still gets the card swapped
       rather than thrown. */
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!node || still) { mark(word, knew, how); return; }

    run.flying = true;
    var dir = knew ? 1 : -1;
    var far = Math.round((node.offsetWidth || 320) * 1.2 + 40);
    var verdict = node.querySelector('.flash-verdict');
    if (verdict) {
      verdict.textContent = knew ? t('flashKnew') : t('flashAgain');
      verdict.className = 'flash-verdict ' + (knew ? 'is-knew' : 'is-again');
      verdict.style.opacity = '1';
    }
    node.classList.remove('is-dragging', 'leans-knew', 'leans-again');
    node.classList.add('is-leaving', knew ? 'leans-knew' : 'leans-again');
    node.style.setProperty('--lean', '1');
    /* Read once so the browser has the card where it is now before it is
       told where to go, or a press would jump it straight to the end. */
    void node.offsetWidth;
    node.style.transform = 'translateX(' + (dir * far) + 'px) rotate(' + (dir * 14) + 'deg)';
    node.style.opacity = '0';

    setTimeout(function () {
      run.flying = false;
      if (state.run !== run || current() !== word) return;
      mark(word, knew, how);
    }, FLIGHT_MS);
  }

  /* How the case on a card in a lesson's deck is built, under what it means:
     the word's three forms, with the one the ending goes on picked out, and
     then the sum — koka + na → kokana — with the case's name and what it
     does at the end of the line. The point is that kokana is not a new word
     to learn but koka with -na on it, and the line says so without a word of
     interface: a plus, an arrow, and an equals sign for the short forms a
     sum does not reach (köögi + sse → köögisse = kööki). A card in the first
     lesson's deck has no ending, since that lesson is the three forms
     themselves, and is the row of three with the one on the card marked. */
  function buildLines(b) {
    var forms = el('p', { className: 'flash-forms', lang: 'et' }, b.forms.map(function (form, i) {
      return el('span', { className: 'flash-form' + (i === b.on ? ' is-stem' : ''), textContent: form });
    }));
    var sum = b.from ? el('span', { lang: 'et' }, [
      b.from + ' + ',
      el('span', { className: 'flash-end', textContent: b.end }),
      ' → ' + b.makes + (b.short ? ' = ' + b.short : '')
    ]) : null;
    /* The case's name is Estonian and what it does is in the language the
       page is read in, so only the name is marked lang="et". */
    var named = el('span', { className: 'flash-case' }, [
      el('span', { lang: 'et', textContent: b.case.et }),
      ' · ' + means(b.case)
    ]);
    return el('div', { className: 'flash-build' }, [forms, el('p', { className: 'flash-sum' }, [sum, named])]);
  }

  /* The card itself. A <button>, so the thumb, the keyboard and the screen
     reader all get the same thing — see .flash-card in assets/flashcard.css
     for why the whole card is the target and not a word on it. */
  function faceCard(word) {
    var turned = state.run.turned;
    var face = el('div', { className: 'flash-face' }, turned
      ? [
          /* The Estonian again, small, over what it means — on a card without
             the three forms below, which would otherwise be the one place on
             the answering side where the word being learnt did not appear at
             all. A card with forms says it there, first of the three. */
          word.forms ? null : el('p', { className: 'flash-echo', textContent: word.front }),
          el('p', { className: 'flash-back', textContent: means(word.back) }),
          /* The three forms, on the side that answers. A dictionary gives an
             Estonian noun as three — the nominative, the genitive and the
             partitive — because the last two are where the stem actually
             shows itself, and somebody who has learnt only the first cannot
             say "two coffees" or "without bread". The front stays one word:
             what is being asked is still "what does this mean". */
          word.forms ? el('p', { className: 'flash-forms' }, [
            el('span', { className: 'flash-form is-first', textContent: word.front }),
            el('span', { className: 'flash-form', textContent: word.forms[0] }),
            el('span', { className: 'flash-form', textContent: word.forms[1] })
          ]) : null,
          word.build ? buildLines(word.build) : null,
          /* And the word in a sentence, at the foot of the card. A word on its
             own is a thing to recognise; a word in a sentence is a thing to
             say, and the case it is standing in there is half of what the
             three forms above are for. The Estonian leads and what it means is
             under it in the quieter tone, which is the order the card itself
             is in. */
          word.sentence ? el('p', { className: 'flash-sentence' }, [
            el('span', { className: 'flash-said', textContent: word.sentence.et }),
            el('span', { className: 'flash-means', textContent: means(word.sentence) })
          ]) : null
        ]
      : [
          el('p', { className: 'flash-front', textContent: word.front }),
          /* The first letters of the answer, where they have been asked for.
             On the card rather than under it, in the quieter of the two faces
             the back uses, because it is part of the word being asked rather
             than a control: what changed when the button was pressed is the
             card, and a hint standing under it would leave the card looking
             untouched. See hintLine(). */
          state.run.hint ? el('p', { className: 'flash-hint', textContent: hintOf(word) }) : null
        ]);

    /* The line at the foot of the card — what to do with it, or whether you
       knew it — hung on the card rather than inside the face. It is placed
       absolutely against the card, and the face settles in on a transform,
       which makes the face the box it is placed against for as long as the
       animation runs: it stood at the foot of the words, mid-card, for a
       sixth of a second on every turn and then dropped to the foot. See
       .flash-card > .flash-turn in assets/flashcard.css. */
    var foot = el('p', { className: 'flash-turn', textContent: t(turned ? 'flashTurned' : 'flashTurn') });

    /* The word the card is heading for while it is being dragged. Drawn
       empty and filled by the drag, so nothing is built mid-gesture, and it
       says the answer in words as well as in the green or red the card leans
       into — design rule 10: a tint on its own says nothing to somebody who
       cannot see this one. */
    var verdict = el('p', { className: 'flash-verdict', 'aria-hidden': 'true' });

    /* No aria-live on it, and that is deliberate rather than an omission. It
       carried one, on a node render() replaces whole every time anything is
       pressed — which is the one arrangement a live region does not reliably
       announce, and where it does work it says the same thing taking the focus
       is about to say, twice. focusRun() below is what took over the job. */
    var node = el('button', {
      type: 'button',
      className: 'flash-card' + (turned ? ' is-turned' : '') +
                 (state.run.returning ? ' is-back-' + state.run.returning : '')
    }, [verdict, face, foot]);

    /* Wired on both faces, and it answers on both — the header of swipe()
       says why the front answers a throw and not a button. What comes back is
       the other thing the front needs from it: whether a drag happened, so
       that a scroll which started on the card does not turn it over on the
       way past. */
    var dragged = swipe(node, verdict, word);

    node.addEventListener('click', function () {
      /* A drag ends in a click too, and a card that turned over at the end of
         every swipe would show the next word's answer before its question.
         The press is still the only thing wired for turning it, because a
         keyboard and a screen reader activate a button without ever sending a
         pointer anywhere near it. */
      if (dragged() || state.run.flying) return;
      state.run.turned = !state.run.turned;
      if (state.run.turned && !turnSaid) {
        turnSaid = true;
        TTBTrack.event('flash_turn', { deck_id: state.deck.id });
      }
      render();
      focusRun();
    });

    return node;
  }

  /* Whether this load has reported flash_turn. Turning a card over is the
     first thing anybody does with one, and it reported nothing: somebody who
     arrived on a deck, turned five cards and closed the tab was a view that
     ended with nothing pressed, the same as somebody who never saw a card —
     and that was most of the flashcards' "idle" share, 62 of 103 views from
     1 to 5 October, against seventy seconds on screen a view. So the first
     turn of a load is reported, and only the first: every turn after it is
     already said by the flash_knew or flash_again that follows it, and a
     second name per card would only double the tally. */
  var turnSaid = false;

  /* Where the keyboard is after anything that starts or advances a run: the
     card turned over, a card answered, and the three buttons that build a run
     of a whole deck.
   *
     Every press in a run rebuilds the whole of <main>, so the element that had
     the focus is gone and the browser drops it on the body. Turning a card
     with the keyboard therefore meant tabbing in from the top of the page
     again, once per card, for the length of the deck — and a screen reader was
     told nothing at all about the word that had just appeared, because nothing
     had moved and the card's own live region was being replaced rather than
     updated.

     The new card is the answer to both. It is a <button>, so taking the focus
     announces it and the words on it, and it is the one thing on the screen a
     run is about. At the end of a run there is no card and the focus goes to
     <main>, which carries tabindex="-1" for the skip link and is the same
     landing the skip link uses.

     A thumb and a mouse are unaffected: focus moved by a script after a
     pointer press draws no focus ring, which is the whole of what :focus-visible
     is for. */
  function focusRun() {
    var card = main.querySelector('.flash-card');
    (card || main).focus();
  }

  /* ------------------------------------------------------------- the swipe
   * Left for Show me again, right for Knew it: the same two answers as the
   * buttons under the card, given with the thumb that is already on it. The
   * buttons stay — this is a second way to say the same thing, not a
   * replacement, and a gesture nobody discovers would otherwise be the only
   * way to use the page. The arrow keys are the third and are the same two
   * directions on a machine with no thumb on it — see wireKeys() below.
   *
   * It answers on either face, and that is the one way it differs from the
   * buttons, which are not drawn until the card is turned. A word you know on
   * sight is answered before the card is turned over, and one you do not know
   * is a Show me again before the back could add anything: it goes to the end
   * of the run and is turned over when it comes round. It did not use to — a
   * throw on the front did nothing, on the reasoning that the front has
   * nothing to answer — and what that cost was a tap on every card before it
   * could be got wrong. The buttons stay behind the turn because a Knew it
   * drawn under a word whose meaning nobody has seen invites a press that
   * cannot mean anything; a throw is a decision already made, and it takes a
   * quarter of the card to mean it.
   *
   * Pointer events rather than touch events, so one set of handlers covers a
   * thumb, a mouse and a stylus. setPointerCapture is what keeps the card
   * following a finger that has wandered off the edge of it.
   *
   * The card only takes the gesture over once it is clear the gesture is
   * horizontal. Until then a drag might be somebody scrolling the page, and
   * a card that grabbed every touch would make the page impossible to scroll
   * on a phone — which is most of them. `touch-action: pan-y` in
   * assets/flashcard.css is the other half of that: the browser keeps
   * vertical scrolling and hands this the horizontal.
   */
  var SWIPE_SLOP = 8;

  function swipe(node, verdict, word) {
    var startX = 0;
    var startY = 0;
    var dx = 0;
    var live = false;   // the gesture is ours: past the slop, and horizontal
    var moved = false;  // past the slop at all, whichever way it went
    var down = false;

    /* Measured once, when the finger lands, for the reason wireSheet() in
       assets/app.js gives about its own stops: nothing that decides where a
       gesture ends can change while the gesture is running, and reading it per
       move is a layout on every frame of a drag.

       `far` is how far it has to go to mean anything — a quarter of the card,
       which is a real movement of the thumb on a phone and a short one on a
       laptop, with a floor so it cannot become a twitch on a narrow screen. */
    var width = 0;
    var far = 0;

    function draw() {
      var past = Math.min(1, Math.abs(dx) / far);
      /* Eight degrees at the far end. A card that turns as it goes reads as a
         thing being moved rather than a thing sliding, which is what tells
         this gesture from a scroll that got away. */
      node.style.transform = 'translateX(' + Math.round(dx) + 'px) rotate(' + (dx / width * 8).toFixed(2) + 'deg)';
      verdict.textContent = dx > 0 ? t('flashKnew') : t('flashAgain');
      verdict.className = 'flash-verdict ' + (dx > 0 ? 'is-knew' : 'is-again');
      verdict.style.opacity = String(past);
      /* And the card leans the same way, green or red, as far as the drag
         has gone towards meaning it — the lean in assets/flashcard.css. */
      node.classList.toggle('leans-knew', dx > 0);
      node.classList.toggle('leans-again', dx < 0);
      node.style.setProperty('--lean', past.toFixed(3));
    }

    function rest() {
      node.classList.remove('is-dragging', 'leans-knew', 'leans-again');
      node.style.transform = '';
      node.style.removeProperty('--lean');
      verdict.style.opacity = '0';
    }

    node.addEventListener('pointerdown', function (ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      if (state.run.flying) return;
      down = true;
      live = false;
      moved = false;
      dx = 0;
      startX = ev.clientX;
      startY = ev.clientY;
      width = node.offsetWidth || 1;
      far = Math.max(64, width * 0.25);
    });

    node.addEventListener('pointermove', function (ev) {
      if (!down) return;
      var moveX = ev.clientX - startX;
      var moveY = ev.clientY - startY;

      if (!live) {
        if (Math.abs(moveX) < SWIPE_SLOP && Math.abs(moveY) < SWIPE_SLOP) return;
        /* Something moved, whichever way, and that is enough to mean this was
           not a press — see the note on the returned function below. Only the
           horizontal half goes on to be an answer. */
        moved = true;
        /* A gesture down the page ends here rather than going on to be an
           answer: it belongs to the page. It has set `moved`, so it will not
           turn the card when the finger comes up either; what it will not do
           is move it. */
        if (Math.abs(moveY) >= Math.abs(moveX)) { down = false; return; }
        live = true;
        node.classList.add('is-dragging');
        if (node.setPointerCapture) {
          try { node.setPointerCapture(ev.pointerId); } catch (e) { /* older browser, and it still works */ }
        }
      }

      dx = moveX;
      draw();
    });

    var release = function () {
      if (!down) return;
      down = false;
      if (!live) return;

      if (Math.abs(dx) >= far) {
        /* Answered, and the card carries on the way the thumb sent it, off
           the edge in its answer's colour — answer() above. It used to be
           left where the finger put it, and a right and a left looked the
           same the moment the finger came up. */
        answer(word, dx > 0, 'swipe');
        return;
      }
      rest();
    };

    /* Once the throw is ours, the page may not have it back. `pan-y` is
       settled at the start of a gesture in Chrome, but Safari on an iPhone
       goes on asking: a thumb that drifts a little downwards halfway through
       a throw — which a thumb arcing across a phone always does — starts the
       page scrolling there and then, and the browser takes the gesture with a
       pointercancel. The card sprang back from wherever it had been carried,
       a long way past `far` included, and the answer was lost; on a phone it
       read as the card hanging and refusing to go. So while it is live the
       scroll is refused one touchmove at a time, which is how the sheet and
       the result card in assets/app.js keep theirs. Non-passive, because the
       preventDefault is the whole of it; and only while live, so a drag that
       began as a scroll is still one. Pointer events come before the touch
       events of the same move, so the move that makes it live is already
       refused. */
    node.addEventListener('touchmove', function (ev) {
      if (live && ev.cancelable) ev.preventDefault();
    }, { passive: false });

    node.addEventListener('pointerup', release);
    node.addEventListener('pointercancel', function () {
      down = false;
      live = false;
      rest();
    });

    /* Whether the gesture that just ended was a drag rather than a press —
       asked by the click handler, which fires after pointerup and has no
       other way of telling.
     *
       It is `moved` and not `live`, so a drag down the page suppresses the
       turn as surely as a drag across it does. That is the sheet's rule in
       assets/app.js, where any movement past four pixels stops the release
       counting as a tap, and it is right for the same reason: somebody who
       has just scrolled has not asked for anything, and a card that turned
       over at the end of every scroll would be showing them the answer to a
       word they had not read.

       It answers once and forgets, so the next press starts from nothing. */
    return function () {
      var was = moved;
      moved = false;
      return was;
    };
  }

  /* --------------------------------------------------------- and the arrows
   * The throw, for a machine with nothing to throw with. The right arrow is
   * Knew it and the left arrow is Show me again — the same two answers the
   * buttons give and the same two the swipe gives, in the same direction the
   * card would have gone under a thumb, so somebody who has turned these over
   * on a phone already knows which way is which on a laptop.
   *
   * It answers on either face, because the swipe does and this is the swipe:
   * a word known on sight is answered before the card is turned over, and the
   * buttons stay behind the turn for the reason the header above gives.
   * Turning the card over needs nothing here — focusRun() leaves the focus on
   * the card after every answer, and a <button> with the focus on it is
   * turned over by Enter or by the space bar without a line of script.
   *
   * On the document rather than on the card, so a run answers the keyboard
   * wherever the focus is actually sitting: on All the decks, on Show me
   * again, on a card that has just been reported wrong, or on nothing at all
   * after a press somewhere idle. The alternative is an arrow that works only
   * while the one element nobody deliberately focused still has the focus,
   * which is a keyboard shortcut that mostly does not work.
   */
  function wireKeys() {
    /* The answer Undo was holding goes with the tab — flush(). pagehide for
       the tab closing, and visibilitychange for a phone that puts a tab away
       and may never wake it again. */
    window.addEventListener('pagehide', function () { flush(true); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        var had = state.run && state.run.last;
        flush(true);
        if (had && current()) render();
      }
    });

    document.addEventListener('keydown', function (ev) {
      /* Undo is Control-Z, or Command-Z on a Mac, which is what it is
         everywhere else — and the same rules as the arrows below about
         fields and the language menu, since in a field it is the field's. */
      var undoKey = (ev.key === 'z' || ev.key === 'Z') && (ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey;
      if (undoKey) {
        var at = ev.target;
        if (at && (at.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(at.tagName))) return;
        if (window.TTBLanguage.isOpen()) return;
        if (test || !state.run || !state.run.last || state.editing || state.gated) return;
        ev.preventDefault();
        undo();
        return;
      }

      /* S says the card aloud — the word, or the sentence where the back is
         up and has one: sayCard(). Under every rule the arrows are under,
         since an S in a field is a letter. */
      var sayKey = ev.key === 's' || ev.key === 'S';
      if (!sayKey && ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;

      /* An arrow with a modifier on it belongs to the browser or to a
         selection and never to the card: Alt and the left arrow is Back on
         Windows, and Command and the left arrow is Back on a Mac. Answering a
         card on the way out of the page would be the worst of both. */
      if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      if (ev.defaultPrevented) return;

      /* Nothing while anybody is typing. The editor is rows of fields of
         Estonian and the form under the gate is a name and a password; an
         arrow in one of those is the caret moving, and a card answered out
         from under somebody mid-word is a word spent on a keystroke that was
         about something else. */
      var on = ev.target;
      if (on && (on.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(on.tagName))) return;

      /* And nothing behind an open language menu, which stands over the card
         and is the thing the keyboard is in while it is open — the same rule
         the press anywhere else is under, in assets/language.js. */
      if (window.TTBLanguage.isOpen()) return;

      /* Only where a card is really on screen, which is the condition
         render() draws one under. The run outlives the two views that are not
         it — the editor, and the gate — so current() still has a word in hand
         on both, and answering it there would spend a card of a deck from a
         page that is showing a form. */
      if (test || !state.deck || state.editing || state.gated) return;
      var word = current();
      if (!word) return;

      if (sayKey) {
        if (!sayable(word)) return;
        ev.preventDefault();
        sayCard(word);
        return;
      }

      /* Left to itself an arrow scrolls the page sideways, which on a phone-
         width window is the card leaving. */
      ev.preventDefault();
      answer(word, ev.key === 'ArrowRight', 'key');
    });
  }

  /* The two tallies, over the card: what is still being learnt on the left and
     what is known on the right, of the cards this run has answered so far.
   *
     They are not the bar over them wearing different words. That one says
     how far through the deck this sitting is — a fact about the queue — and
     these say how the sitting is going, which is the thing somebody actually
     wants to know halfway down a deck and the thing that makes them finish it.
     Both start at nought and they always add up to the cards answered.
   *
     A row of their own under the bar rather than either end of it. Three numbers on one line is two too many at 390 px, which is the
     phone this page is measured against, and the bar's own count is the one
     that would have had to go.
   *
     The label is the mono every label on this site is in and the number is
     against it in the display face, which is the arrangement the end of a run
     already uses for the score it prints. Nothing here is pressable: they are
     facts about the run, and a count that looks like a button is a count
     somebody presses. */
  function tallyRow() {
    var run = state.run;

    var side = function (key, n, cls) {
      return el('span', { className: 'flash-tally-side ' + cls }, [
        el('span', { className: 'flash-tally-n', textContent: String(n) }),
        el('span', { className: 'flash-tally-say', textContent: t(key) })
      ]);
    };

    /* Undo stands between them, once there is an answer to take back. The
       arrow is aria-hidden because the word beside it is the whole of what
       it says. */
    var back = null;
    if (run.last) {
      back = el('button', { type: 'button', className: 'alt flash-undo' }, [
        el('span', { className: 'flash-undo-arrow', 'aria-hidden': 'true', textContent: '\u21B6' }),
        el('span', { textContent: t('flashUndo') })
      ]);
      back.addEventListener('click', undo);
    }

    return el('div', { className: 'flash-tally' }, [
      side('flashLearning', run.again, 'is-again'),
      back,
      side('flashKnow', run.knew, 'is-knew')
    ]);
  }

  /* The first letters of what the word means, for somebody who has it on the
     tip of their tongue and would otherwise have to turn the card over and
     lose it.
   *
     Two letters, or three where the word is long enough that two say nothing.
     The meaning is taken in whichever of the three languages this page is
     being read in, so a hint is in the alphabet the answer is in rather than
     always in English — Здр… for Здравствуйте.
   *
     Two rules past that, and both are about the meanings that are a phrase
     rather than a word, which is a good third of the decks.
   *
     **Half of a word, and no more**, so that a short one is not given away by
     the thing that was meant to help it: Ice hints I…, and a meaning of one
     letter — there are two of them, both Russian prepositions — hints nothing
     at all and draws no button. It applies to a word standing on its own and
     not to a phrase, because the rest of a phrase is still hidden: How are
     you? hints Ho…, where halving the first word would have hinted H… and
     said nothing anybody could use.
   *
     **And a phrase that opens with a very short word carries it along whole**
     — to bring hints to br…, not to…. The little word is not the lesson and
     spending the hint on it is the same as not offering one.
   *
     An empty string means there is nothing here worth hinting, and hintLine()
     below draws no button rather than one that hands over an ellipsis. */
  function hintOf(word) {
    var said = means(word.back).replace(/\s+/g, ' ').trim();
    if (!said) return '';

    var words = said.split(' ');
    var lead = '';
    while (words.length > 1 && words[0].length <= 2) {
      lead += words.shift() + ' ';
    }

    var first = words[0];
    var take = first.length >= 6 ? 3 : 2;
    if (words.length === 1 && !lead) take = Math.min(take, Math.floor(first.length / 2));
    if (take < 1) return '';

    return lead + first.slice(0, take) + '…';
  }

  /* And the press that asks for it, under the card and on the front of it
     only — the back is the answer, and a hint there would be a button offering
     what is already on the screen.
   *
     Under rather than on the card, which is where the apps that have one of
     these put it: the card is itself a <button>, so that the thumb, the
     keyboard and the screen reader all get one target, and nothing pressable
     can stand inside one. It is an .alt, alone on the row the two answers
     take over the moment the card is turned.
   *
     Pressed, it is gone and the letters are on the card. One hint and not a
     slow reveal: a second press would be a way of turning the card over
     without saying so.
   *
     The answer afterwards is still both answers. A Knew it that needed a hint
     is not quite a Knew it, and the honest-looking thing would be to take that
     press away — but every card here is answered with one boolean, did you
     know it, and a page that decides that on somebody's behalf is a page arguing
     with them about their own memory. So the card is answered the way every
     card is and the event carries `hint`, which is what will say in a month
     whether people hint and then know. See **The hint** in docs/handbook.md. */
  function hintLine(word) {
    if (state.run.hint || !hintOf(word)) return null;

    var ask = el('button', { type: 'button', className: 'alt', textContent: t('flashHint') });
    ask.addEventListener('click', function () {
      state.run.hint = true;
      TTBTrack.event('flash_hint', { deck_id: state.deck.id });
      render();
      focusRun();
    });

    return el('div', { className: 'flash-hintline' }, [ask]);
  }

  /* ------------------------------------------------------------ hearing it
   * The Estonian, said aloud: the word on the front, and on the back the word
   * again and the sentence under it where the card has one; in a grammar
   * lesson, each sentence under a paradigm by the speaker beside it, and each
   * form in the paradigm by pressing the form itself. A word read is half a
   * word — leib and leiba are one thing on the page and two in the mouth —
   * and the people turning these over have mostly never heard any of them.
   *
   * The sound is nobody's file. /api/v1/say asks the University of Tartu's
   * Estonian voice for the words when the button is pressed, and Cloudflare
   * keeps what comes back, so the second person to press Tere hears it from
   * the edge — see the header of functions/api/say.js. This side only hands
   * an address to one <audio> and follows what it does.
   *
   * One <audio> for the whole sitting, made on the first press and pointed at
   * each word in turn, because a phone lets a page play sound only from a
   * gesture and an element that has played once from one keeps being allowed
   * to. The radio has its own and neither touches the other.
   *
   * render() rebuilds <main> on every press, so what the buttons show lives
   * here rather than on them: `text` is what is being said and `now` whether
   * it is still on its way or already playing, and paintSay() puts that on
   * whichever buttons are on screen. A sound whose button has gone — the card
   * was answered, the deck was left — is stopped by render() itself, which is
   * the one place every one of those passes through.
   */
  var SAY_API = '/api/v1/say';

  /* Which recording of a word to ask for. The route answers with thirty days
     of cache, so a browser that has heard a word keeps it by its address for a
     month, and a change to how the voice sounds — VOICE or SPEED in
     functions/api/say.js — would reach nobody who had already pressed the
     button. So every address carries this, and it goes up by one with either:
     2 is the voice at its own pace, after 0.9 sounded robotic. The route does
     not read it; the edge keys on the voice and the pace itself. */
  var SAY_TAKE = 2;

  var voice = { audio: null, text: '', now: '', token: 0 };

  /* Only a card out of data/decks.json can be said, because that file is the
     whole of what the route will speak — a deck somebody typed is anything
     anybody chose, and the header of the route says why that stays unsaid. A
     shipped card's back is an object keyed by language and a typed one's is
     a string, and that holds in the gathered decks too, where the two are
     mixed. */
  function sayable(word) {
    return !!word && !state.deck.own && !!word.back && typeof word.back === 'object';
  }

  function paintSay() {
    var buttons = main.querySelectorAll('.flash-say');
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      var mine = b.getAttribute('data-say') === voice.text;
      b.classList.toggle('is-loading', mine && voice.now === 'loading');
      b.classList.toggle('is-playing', mine && voice.now === 'playing');
      b.setAttribute('aria-pressed', mine && voice.now ? 'true' : 'false');
    }
  }

  function hush() {
    voice.token++;
    if (voice.audio) voice.audio.pause();
    voice.text = '';
    voice.now = '';
    paintSay();
  }

  /* A second press on the one that is sounding stops it; a press on another
     one starts that one instead. Whatever goes wrong — the voice is down, the
     phone is offline, the browser refused — ends the same way: quiet, and one
     line saying the voice is not answering. The card goes on working, since
     nothing in a run waits on this. */
  function sayIt(text, what) {
    if (voice.text === text && voice.now) { hush(); return; }
    hush();

    if (!voice.audio) voice.audio = new Audio();

    var token = voice.token;
    var audio = voice.audio;
    var ours = function () { return token === voice.token; };
    var failed = function () {
      if (!ours()) return;
      hush();
      toast(t('flashSayFail'));
    };

    audio.onplaying = function () { if (ours()) { voice.now = 'playing'; paintSay(); } };
    audio.onended = function () { if (ours()) hush(); };
    audio.onerror = failed;

    voice.text = text;
    voice.now = 'loading';
    audio.src = SAY_API + '?take=' + SAY_TAKE + '&text=' + encodeURIComponent(text);
    var played = audio.play();
    /* A play() that was stopped by the next press rejects with an AbortError,
       which is this page changing its mind rather than anything failing. */
    if (played && played.catch) {
      played.catch(function (e) { if (!e || e.name !== 'AbortError') failed(); });
    }
    paintSay();

    TTBTrack.event('flash_say', {
      deck_id: (state.deck || state.song || state.lesson || state.talk || state.story || { id: '' }).id,
      what: what
    });
  }

  /* The speaker on its own, with no word beside it: what sits at the end of
     a song's line, of a lesson's sentence and of a conversation's turn, where
     the line itself is the word. The row under a card spells out what each
     of its presses would say, sayLine() below, because there two stand
     together. */
  function speaker(text, what, className) {
    var b = el('button', {
      type: 'button',
      className: 'alt flash-say ' + className,
      'data-say': text,
      'aria-pressed': 'false',
      'aria-label': t('flashSayAria', { text: text })
    }, [el('span', { className: 'flash-say-icon', 'aria-hidden': 'true' })]);
    b.addEventListener('click', function () { sayIt(text, what); });
    return b;
  }

  /* What the S key says: the sentence where the back is up and there is one,
     and the word otherwise — the same thing the last button in the row would
     say. */
  function sayCard(word) {
    if (!sayable(word)) return;
    if (state.run.turned && word.sentence && word.sentence.et) sayIt(word.sentence.et, 'sentence');
    else sayIt(word.front, 'word');
  }

  /* The row of them, under the card and over whatever answers it. On the
     front, one press for the word. On the back, the word again and, where
     there is one, the sentence — both there because the sentence is the thing
     to say and the word is the thing to learn, and somebody who wanted one has
     usually just heard the other.
   *
     Under rather than on the card for the reason the hint is: the card is a
     <button>, and nothing pressable can stand inside one. .alt like every
     other quiet press here, with the speaker drawn beside the word the way
     Undo draws its arrow. */
  function sayLine(word) {
    if (!sayable(word)) return null;

    var one = function (text, key, what) {
      var b = el('button', {
        type: 'button',
        className: 'alt flash-say',
        'data-say': text,
        'aria-pressed': 'false',
        'aria-label': t('flashSayAria', { text: text })
      }, [
        el('span', { className: 'flash-say-icon', 'aria-hidden': 'true' }),
        el('span', { textContent: t(key) })
      ]);
      b.addEventListener('click', function () { sayIt(text, what); });
      return b;
    };

    var kids = [];
    if (!state.run.turned) {
      kids.push(one(word.front, 'flashSay', 'word'));
    } else {
      kids.push(one(word.front, 'flashSayWord', 'word'));
      if (word.sentence && word.sentence.et) kids.push(one(word.sentence.et, 'flashSaySentence', 'sentence'));
    }
    return el('div', { className: 'flash-sayline' }, kids);
  }

  function runBar() {
    var run = state.run;
    var done = run.at;
    var all = run.queue.length;
    var fill = el('span', { className: 'flash-fill' });
    fill.style.width = (all ? Math.round((done / all) * 100) : 0) + '%';

    return el('div', { className: 'flash-bar' }, [
      el('span', { className: 'flash-count', textContent: t('flashAt', { at: done + 1, n: all }) }),
      el('span', { className: 'flash-track', 'aria-hidden': 'true' }, [fill])
    ]);
  }

  /* The head of a run: which deck this is, the way back out of it, and
     — on a deck of your own — the word that opens the editor.
   *
     The way out is here rather than under the card, and that is the second
     arrangement. It was an .alt in the row of controls, which meant it was
     drawn on the front of a card and replaced by Knew it and Show me again the
     moment one was turned over: halfway through a deck, having turned a card,
     there was nothing on the screen that left. Standing it in the head keeps
     it in one place whichever face is up, and leaves the row under the card
     saying only the two things that answer the card. */
  function runHead() {
    var kids = [
      el('span', { className: 'eyebrow', textContent: deckName(state.deck) }),
      backOut({ deck_id: state.deck.id })
    ];

    if (state.deck.own) {
      var edit = el('button', { type: 'button', className: 'alt', textContent: t('flashEdit') });
      edit.addEventListener('click', function () {
        state.editing = true;
        render();
      });
      kids.push(edit);
    }

    return el('div', { className: 'flash-deck' }, kids);
  }

  function studyView(word) {
    /* Neither answer under the card until it has been turned. Drawing Knew it
       against a word whose meaning nobody has seen yet would be inviting a
       press that cannot mean anything — and the way out of the deck is in the
       head above, where it stands whichever face is up. The card itself is
       the exception: it can be thrown from the front, and the header of
       swipe() says why a throw is not the invitation a drawn button would be.

       What does stand there on the front is the hint, which is the one press
       that belongs to a card nobody has seen the meaning of yet — and it is
       gone by the time the two answers arrive, so the row under the card asks
       one thing at a time either way. See hintLine(). Over both, on either
       face, the word said aloud, which is not a question about the card at
       all: see sayLine(). */
    if (!state.run.turned) {
      return [runHead(), runBar(), tallyRow(), pile(word), sayLine(word), hintLine(word), doorTest()];
    }

    var acts = el('div', { className: 'flash-acts' });

    var again = el('button', { type: 'button', className: 'alt', textContent: t('flashAgain') });
    again.addEventListener('click', function () { answer(word, false, 'press'); });
    acts.appendChild(again);

    var knew = el('button', { type: 'button', className: 'go', textContent: t('flashKnew') });
    knew.addEventListener('click', function () { answer(word, true, 'press'); });
    acts.appendChild(knew);

    return [runHead(), runBar(), tallyRow(), pile(word), sayLine(word), acts, wrongLine(word)];
  }

  /* Under a stranger's first card, the one line that says the test is there:
     for somebody who arrived knowing some Estonian, and is about to be asked
     what Tere means. Gone with the line over the card, at the first answer. */
  function doorTest() {
    if (hello !== 'first' || !state.ready) return null;
    return el('div', { className: 'flash-hintline' }, [testLink('alt flash-test-in', 'flashTestDoor', 'door')]);
  }

  /* The card in hand, standing on the edges of the ones still under it. The
     two edges are the wrapper's own, drawn in assets/flashcard.css, so they
     stay put while the card on top is dragged or thrown: what is revealed
     under a card on its way off the screen is the rest of the deck, which is
     what is actually there. Only while more than this one card is left —
     the last card of a run is the last card, and stands on nothing. */
  function pile(word) {
    var left = state.run.queue.length - state.run.at - 1;
    return el('div', { className: 'flash-pile' + (left > 0 ? ' has-more' : '') }, [faceCard(word)]);
  }

  /* --------------------------------------------------- this card is wrong
   * Under the two answers rather than beside them. The row above says what to
   * do with the word and this says what to do about the card, which is a
   * different question and a much rarer one — and a third control in that row
   * would make the page look like it was asking three things at once.
   *
   * Only on a deck the site ships. A deck you wrote has an editor with a
   * Remove on every row, so reporting your own words to me would be a loop,
   * and the gathered decks are somebody's own rows about cards that are all
   * reportable in the deck they came from.
   *
   * The Estonian here is mine and has not been read by anybody who grew up
   * with the language. The people turning these over are the only proofreaders
   * it has. See **This card is wrong** under **Flashcards** in docs/handbook.md.
   */
  function wrongLine(word) {
    if (state.deck.own || gathered(state.deck)) return null;

    /* role="status" because the press destroys the thing that was pressed:
       the button is gone by the time this is drawn, so a screen reader that
       was on it has nothing left to read and no reason to look here. The card
       answers the same problem the other way, by taking the focus — see
       focusRun() — which this line cannot, being a sentence rather than
       something to press. */
    if (word.reported) {
      return el('p', {
        className: 'flash-wrong flash-turn',
        role: 'status',
        textContent: t('flashWrongDone')
      });
    }

    /* This one does wait for the write, unlike the two above it. They are
       pressed a hundred times in a sitting and are silent when they fail
       because the cost of failing is that the card comes round again;
       this is pressed once, deliberately, and somebody who has just told me
       something is wrong should not be told it landed when it did not. */
    var btn = el('button', { type: 'button', className: 'alt', textContent: t('flashWrong') });
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      post(FLASH_API, {
        action: 'report',
        deck: from(word),
        card: word.id,
        /* Which of the three backs was on screen, which is the most useful
           thing this press can carry: the route stores it. */
        lang: state.lang
      }).then(function (a) {
        if (!a.ok) { btn.disabled = false; toast(say(a.out)); return; }
        TTBTrack.event('flash_wrong', { deck_id: state.deck.id, lang: state.lang });
        word.reported = true;
        render();
      });
    });

    return el('p', { className: 'flash-wrong' }, [btn]);
  }

  function backOut(params) {
    return TTBTrack.click(
      inPage(el('a', { className: 'alt', href: shelfHref(part), textContent: t('flashDecks') }), ''),
      'flash_back', params
    );
  }

  /* ------------------------------------------------------------ the end of it */

  /* A deck with nothing waiting: everything in it has been answered right,
     and a card known stays known. It is not the end-of-run card — there was
     no run — and it is not an error, it is a deck finished. The way
     past it is the same words the end of a run offers. */
  function restedCard() {
    var acts = el('div', { className: 'flash-doneacts' });

    var anyway = el('button', { type: 'button', className: 'go', textContent: t('flashAnyway') });
    anyway.addEventListener('click', function () {
      TTBTrack.event('flash_anyway', { deck_id: state.deck.id });
      startRun(true);
      render();
      focusRun();
    });
    acts.appendChild(anyway);

    return el('section', { className: 'card flash-done' }, [
      el('p', { className: 'flash-score', textContent: knownCount() + ' / ' + (state.deck.cards || []).length }),
      el('p', { className: 'lists-say', textContent: t('flashNothingDue') }),
      acts
    ]);
  }

  function doneCard() {
    var all = (state.deck.cards || []).length;
    var mine = knownCount();
    var acts = el('div', { className: 'flash-doneacts' });

    var again = el('button', { type: 'button', className: 'go', textContent: t('flashGoAgain') });
    again.addEventListener('click', function () {
      TTBTrack.event('flash_again_deck', { deck_id: state.deck.id });
      startRun(true);
      render();
      focusRun();
    });
    acts.appendChild(again);

    /* No way out of the deck here: the head above this card carries it, and
       two of them on one screen would be the page offering the same door
       twice. Only where there is something to forget, and only where it is kept
       anywhere — signed out the run was this tab's and closing it is the
       whole of forgetting.
     *
       The missed deck is the second sort of something, and it is not a count
       of what is known: every card in it is in box nought, so `mine` is nought
       there by construction and the button never appeared at all — on the one
       deck docs/handbook.md names it for. What it forgets there is the nought on
       every card in it at once, wherever the card came from.

       The review deck is the opposite case and gets no button: `mine` is the
       whole of it by construction, and what the button would forget there is
       every row this person has, from every deck. That is not a thing to
       offer under a run somebody has just finished, so the deck it came from
       is where a card is forgotten — and the route refuses the id in any
       case. */
    if (state.user && state.ready && !state.deck.review && (mine > 0 || state.deck.missed)) {
      var wipe = el('button', { type: 'button', className: 'alt is-danger', textContent: t('flashForget') });
      wipe.addEventListener('click', function () {
        post(FLASH_API, { action: 'reset', deck: state.deck.id }).then(function (a) {
          if (!a.ok) { toast(say(a.out)); return; }
          TTBTrack.event('flash_reset', { deck_id: state.deck.id });
          /* The missed deck is those rows and nothing else, so forgetting it
             is the deck itself going: there is nothing left here to go
             through again, and the decks page is where it was. Every other
             deck is a file or a table and stays where it is. */
          if (state.deck.missed) { go('', true); return; }
          state.deck.cards.forEach(function (c) { c.known = false; });
          startRun(true);
          render();
          focusRun();
        });
      });
      acts.appendChild(wipe);
    }

    var kids = [
      el('p', { className: 'flash-score', textContent: mine + ' / ' + all }),
      el('p', { className: 'lists-say', textContent: mine >= all ? t('flashAllKnown') : t('flashSomeLeft', { n: all - mine }) })
    ];

    /* And a stage this run opened, said here because here is where it
       happened: one line, no button, the decks page is the way in as always.
       Rarely two, and then two lines. */
    opened().forEach(function (level) {
      kids.push(el('p', { className: 'lists-say flash-opened', textContent: t('flashOpened', { stage: t(level.key) }) }));
    });

    kids.push(acts);

    return el('section', { className: 'card flash-done' }, kids);
  }

  /* --------------------------------------------------------- writing a deck
   * A deck of your own, as a list of pairs rather than as cards to turn over.
   * It is the same page rather than another address: the deck is already
   * loaded, and a second address for the same deck would be a second thing to
   * get wrong in a link.
   */
  function cardRow(word) {
    /* Open, this row is the same two fields addCardForm below adds a card
       with, pre-filled and posting to a card that already exists rather than
       a new one — one form either way, so a typo is fixed the way it was
       made rather than by removing the card and typing it again at the back
       of the editor's list. Only one row opens at a time: state.editingCard
       is the id of it, or none. */
    if (state.editingCard === word.id) {
      var form = el('form', { className: 'ac-form' });
      form.appendChild(el('div', { className: 'flash-pairfields' }, [
        field('fc-efront', 'flashFront', { maxlength: String(MAX_SIDE) }),
        field('fc-eback', 'flashBack', { maxlength: String(MAX_SIDE) })
      ]));
      form.querySelector('#fc-efront').value = word.front;
      form.querySelector('#fc-eback').value = word.back;

      var cancel = el('button', { type: 'button', className: 'alt', textContent: t('flashCancelEdit') });
      cancel.addEventListener('click', function () {
        state.editingCard = null;
        render();
      });

      var acts = el('div', { className: 'flash-doneacts' }, [
        actor('flashSaveCard', 'go', function (done) {
          var front = value(form, 'fc-efront');
          var back = value(form, 'fc-eback');
          if (!front) { done(); complain(form, t('flashErrFront')); return; }
          if (!back) { done(); complain(form, t('flashErrBack')); return; }

          post(FLASH_API, { action: 'editcard', deck: state.deck.id, card: word.id, front: front, back: back })
            .then(function (a) {
              if (!a.ok || !a.out.deck) { done(); complain(form, say(a.out)); return; }
              TTBTrack.event('flash_editcard', { deck_id: state.deck.id });
              state.deck = a.out.deck;
              state.editingCard = null;
              startRun(true);
              done();
              render();
            });
        }, form),
        cancel
      ]);
      form.appendChild(acts);

      return el('li', { className: 'flash-row' }, [form]);
    }

    var edit = el('button', { type: 'button', className: 'alt', textContent: t('flashEditCard') });
    edit.addEventListener('click', function () {
      state.editingCard = word.id;
      render();
    });

    var drop = el('button', { type: 'button', className: 'alt is-danger', textContent: t('flashRemove') });
    drop.addEventListener('click', function () {
      if (drop.disabled) return;
      drop.disabled = true;
      post(FLASH_API, { action: 'uncard', deck: state.deck.id, card: word.id }).then(function (a) {
        if (!a.ok || !a.out.deck) { drop.disabled = false; toast(say(a.out)); return; }
        TTBTrack.event('flash_uncard', { deck_id: state.deck.id });
        state.deck = a.out.deck;
        startRun(true);
        render();
      });
    });

    return el('li', { className: 'flash-row' }, [
      el('span', { className: 'flash-pair' }, [
        el('span', { className: 'flash-side', textContent: word.front }),
        el('p', { className: 'flash-gloss', textContent: means(word.back) })
      ]),
      el('span', { className: 'flash-rowacts' }, [edit, drop])
    ]);
  }

  function addCardForm() {
    var form = el('form', { className: 'ac-form' });
    form.appendChild(el('div', { className: 'flash-pairfields' }, [
      field('fc-front', 'flashFront', { maxlength: String(MAX_SIDE), placeholder: t('flashFrontHint') }),
      field('fc-back', 'flashBack', { maxlength: String(MAX_SIDE), placeholder: t('flashBackHint') })
    ]));
    form.appendChild(actor('flashAdd', 'go', function (done) {
      var front = value(form, 'fc-front');
      var back = value(form, 'fc-back');
      if (!front) { done(); complain(form, t('flashErrFront')); return; }
      if (!back) { done(); complain(form, t('flashErrBack')); return; }

      post(FLASH_API, { action: 'card', deck: state.deck.id, front: front, back: back }).then(function (a) {
        if (!a.ok || !a.out.deck) { done(); complain(form, say(a.out)); return; }
        TTBTrack.event('flash_card', { deck_id: state.deck.id });
        state.deck = a.out.deck;
        startRun(true);
        done();
        render();
        /* Back to the first field with everything cleared: this form is used
           twenty times in a row and the thing wanted next is always the next
           word. render() has replaced the nodes, so the field is found again
           rather than held. */
        var next = document.getElementById('fc-front');
        if (next) next.focus();
      });
    }, form));
    return form;
  }

  function editView() {
    var deck = state.deck;
    var kids = [
      el('p', { className: 'eyebrow', textContent: t('flashYoursEyebrow') }),
      heading(deckName(deck)),
      el('p', { className: 'lists-say', textContent: t('flashEditWhy') })
    ];

    if (deck.cards.length) {
      var ul = el('ul', { className: 'flash-rows' });
      deck.cards.forEach(function (c) { ul.appendChild(cardRow(c)); });
      kids.push(ul);
    } else {
      kids.push(el('p', { className: 'lists-none', textContent: t('flashEditNone') }));
    }

    kids.push(addCardForm());

    /* The two ways out of the editor, and the one way out of the deck
       altogether. Delete is last and quiet: it is the one press on this page
       that cannot be taken back. */
    var back = el('button', { type: 'button', className: 'alt', textContent: t('flashDone') });
    back.addEventListener('click', function () {
      state.editing = false;
      state.editingCard = null;
      startRun(false);
      render();
      focusRun();
    });

    var drop = el('button', { type: 'button', className: 'alt is-danger', textContent: t('flashDropDeck') });
    drop.addEventListener('click', function () {
      if (!window.confirm(t('flashDropSure'))) return;
      if (drop.disabled) return;
      drop.disabled = true;
      post(FLASH_API, { action: 'drop', deck: state.deck.id }).then(function (a) {
        if (!a.ok) { drop.disabled = false; toast(say(a.out)); return; }
        TTBTrack.event('flash_drop', { deck_id: state.deck.id });
        go('', true);
      });
    });

    kids.push(foot([back, drop]));
    return card(kids);
  }

  /* ------------------------------------------------------------ the grammar
   * A lesson, read rather than turned over: the head a deck has, with Grammar
   * where the deck's name would be and the same way out, and under it one
   * card of prose — the name, the line under it, then the body's blocks in
   * order, and Got it at the foot. It is the sheet's own order, design rule
   * 6, and Got it is the one filled action on it.
   */
  function lessonHead() {
    return el('div', { className: 'flash-deck' }, [
      el('span', { className: 'eyebrow', textContent: t(underCases(state.lesson) ? 'flashCases' : 'flashGrammar') }),
      backOut({ lesson_id: state.lesson.id })
    ]);
  }

  /* A paragraph, with the Estonian in it set apart: *…* in the data is an
     <i lang="et"> here, so the word being learnt reads as the word being
     learnt inside a sentence about it. The one piece of markup the content
     carries, and tools/validate.mjs holds the asterisks to pairs. */
  function prose(text) {
    return el('p', { className: 'flash-prose' }, text.split('*').map(function (part, i) {
      return i % 2 ? el('i', { lang: 'et', textContent: part }) : part;
    }));
  }

  /* A cell of a paradigm that holds two forms writes them either side of a
     middle dot — köögisse · kööki — which is a mark for the eye and not a
     word for the voice, so the voice is asked for them with a pause between.
     functions/api/say.js speaks a form only as its own asForm() writes it, so
     the two lines are kept the same by hand, the way the pin tables are. */
  function asForm(form) {
    return form.replace(/ · /g, ', ');
  }

  /* A paradigm: three heads, and rows of three Estonian forms with what the
     word means at the end of each. The forms are lang="et" for the same
     reason the paragraph's are, and each is a press that says it: the table
     is where leib, leiva and leiba stand side by side, and hearing the three
     differ is what the lesson is for. A press and not a speaker beside each,
     because three speakers a row would be the table; it says it is a press
     the way a word in a song does, with a dotted line under it, and the one
     sounding is underlined solid in the accent — paintSay() above puts
     is-playing on it like any other .flash-say, and a cell with no icon has
     only its underline to show it. */
  function paradigm(table) {
    var heads = table.heads.map(function (head) {
      return el('th', { scope: 'col', textContent: means(head) });
    });
    heads.push(el('th', { scope: 'col' }));
    var rows = table.rows.map(function (row) {
      var cells = row.et.map(function (form) {
        var said = asForm(form);
        var b = el('button', {
          type: 'button',
          className: 'flash-say flash-form',
          lang: 'et',
          'data-say': said,
          'aria-pressed': 'false',
          'aria-label': t('flashSayAria', { text: said }),
          textContent: form
        });
        b.addEventListener('click', function () { sayIt(said, 'form'); });
        return el('td', null, [b]);
      });
      cells.push(el('td', { textContent: means(row.means) }));
      return el('tr', null, cells);
    });
    return el('table', { className: 'flash-table' }, [
      el('thead', null, [el('tr', null, heads)]),
      el('tbody', null, rows)
    ]);
  }

  /* Sentences, each the Estonian over what it means — the card's own sentence
     drawn as a list, in the same two classes, so a sentence reads the same in
     a lesson as on the back of a card. A paragraph can only quote the
     Estonian inside an English sentence about it; this is the Estonian
     standing on its own line, the way it will be said — and beside each, the
     speaker that says it, where a song's line has its own. */
  function examples(list) {
    return el('ul', { className: 'flash-examples' }, list.map(function (one) {
      return el('li', null, [
        el('span', { className: 'flash-said', lang: 'et', textContent: one.et }),
        speaker(one.et, 'lesson', 'flash-example-say'),
        el('span', { className: 'flash-means', textContent: means(one) })
      ]);
    }));
  }

  function lessonCard() {
    var lesson = state.lesson;
    var kids = [
      heading(means(lesson.name)),
      lesson.why ? el('p', { className: 'lists-say', textContent: means(lesson.why) }) : null
    ];
    lesson.body.forEach(function (block) {
      if (block.say) kids.push(prose(means(block.say)));
      else if (block.head) kids.push(el('h2', { className: 'flash-lesson-head', textContent: means(block.head) }));
      else if (block.table) kids.push(paradigm(block.table));
      else if (block.examples) kids.push(examples(block.examples));
    });

    var got = el('button', { type: 'button', className: 'go',
                             textContent: t(followed(lesson) ? 'flashToCards' : 'flashGotIt') });
    got.addEventListener('click', function () {
      if (got.disabled) return;
      got.disabled = true;
      readLesson(lesson);
    });
    kids.push(foot([got]));

    var node = card(kids);
    node.classList.add('flash-lesson');
    return node;
  }

  /* Got it: the lesson is read — on the account where there is one, and in
     this tab where there is not, through keep(), the same store an answer
     with nobody to tell goes into — and the shelf is where you go next, at
     the place it was left. A case lesson goes on into its own deck instead,
     because that deck is the other half of it: the lesson says why *köögis*,
     the cards ask for it. Pressed on a lesson already read it is only the
     way on; the row it writes is the row that is there. markRead() below is
     the write, shared with Heard it and Read it. */
  function readLesson(lesson) {
    lesson.read = true;
    TTBTrack.event('flash_lesson_read', { lesson_id: lesson.id });
    markRead(GRAMMAR, lesson.id, lesson.deck || '');
  }

  /* The write behind Got it, Heard it and Read it: a `knew` under the deck id
     the route files that kind of thing under, on the account where there is
     one and kept in this tab where there is not, and then on to `next` — the
     shelf, or a case lesson's own deck. The write is waited for before the
     next page is asked for, so the tile does not say Not read yet over a row
     that landed a moment later. */
  function markRead(deck, id, next) {
    var back = function () { go(next, true); };
    if (state.user && state.ready) {
      sendAnswer(deck, id, true).then(back);
    } else {
      keep(deck, id, true);
      back();
    }
  }

  /* ------------------------------------------------------------------ a song
   * Listened to rather than turned over: the video, and under it the song line
   * by line — the Estonian, what it means, and a speaker that says the line
   * slowly in the voice the cards use. Every word in a line is a press, and
   * pressing one opens a box under its line saying what the word means here,
   * which form it comes from, a note where one is owed, and where on the shelf
   * the word is taught. One box open at a time, and pressing its word again
   * shuts it.
   *
   * The box opens and shuts in place rather than through render(), because
   * render() rebuilds <main> and that would start the video again from the
   * beginning on every press. Nothing else on this page is on screen long
   * enough for that to matter; a song is. See **Songs, which are listened
   * to** under **Flashcards** in docs/handbook.md.
   */

  /* What a word is, for splitting a line into presses: a run of Latin
     letters, õ, ä, ö, ü, š and ž included. tools/validate.mjs splits with the
     same class, written twice because neither can import the other, and fails
     a line with a word nobody has said the meaning of. */
  var WORD = /[A-Za-z\u00C0-\u024F]+/g;

  function songHead() {
    return el('div', { className: 'flash-deck' }, [
      el('span', { className: 'eyebrow', textContent: t('flashSongs') }),
      backOut({ song_id: state.song.id })
    ]);
  }

  /* YouTube's own player, from the address that sets no cookie until play is
     pressed. Where the video has gone or will not play, the player says so in
     its own frame and every line under it still works — nothing here waits on
     it. */
  function songVideo(song) {
    return el('div', { className: 'flash-song-video' }, [
      el('iframe', {
        src: 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(song.video) + '?rel=0',
        title: t('flashSongVideo', { name: means(song.name) }),
        allow: 'encrypted-media; picture-in-picture; fullscreen',
        allowfullscreen: true,
        referrerpolicy: 'strict-origin-when-cross-origin'
      })
    ]);
  }

  /* What one word says in its box. `one` is the song, the conversation or
     the story the word is in, and each carries `words`, keyed by the word as
     it is written, lowercased; a song's or a story's own deck is the one a
     box calls "the song's deck" or "the story's cards", and a conversation
     has none, so its boxes only ever say where else the word is taught. */
  function wordBox(one, key) {
    var word = one.words[key];
    var where = null;
    if (word.deck) {
      where = word.deck.id !== (one.deck && one.deck.id) ? t('flashAlsoIn', { deck: means(word.deck.name) })
        : one.paras ? t('flashInNewsDeck')
        : t('flashInSongDeck');
    }
    return el('div', { className: 'flash-song-gloss', role: 'note' }, [
      el('p', { className: 'flash-song-gloss-means' }, [
        el('b', { lang: 'et', textContent: key }), ' — ' + means(word.means)
      ]),
      word.base.toLowerCase() !== key
        ? el('p', { className: 'flash-song-gloss-base mono', lang: 'et', textContent: word.base })
        : null,
      word.note ? el('p', { className: 'flash-song-gloss-note', textContent: means(word.note) }) : null,
      where ? el('p', { className: 'flash-song-gloss-deck mono', textContent: where }) : null
    ]);
  }

  /* The Estonian of a line as a row of presses, written into `said`, with
     the punctuation between them left as it is. A pressed word's box opens
     at the end of `row`; `track` is what the press is counted as — the
     event, and the song, conversation or story it was in — and gets the
     word. */
  function pressLine(one, row, said, et, track) {
    var at = 0;
    var found;
    WORD.lastIndex = 0;
    while ((found = WORD.exec(et))) {
      if (found.index > at) said.appendChild(document.createTextNode(et.slice(at, found.index)));
      said.appendChild(wordPress(one, row, found[0], track));
      at = found.index + found[0].length;
    }
    if (at < et.length) said.appendChild(document.createTextNode(et.slice(at)));
    return said;
  }

  /* One line: the Estonian as a row of presses, the speaker beside it, and
     what it means under it. */
  function songLine(song, line) {
    var row = el('div', { className: 'flash-song-line' });
    row.appendChild(pressLine(song, row, el('p', { className: 'flash-song-et', lang: 'et' }), line.et,
      { event: 'flash_song_word', props: { song_id: song.id } }));
    row.appendChild(speaker(line.et, 'line', 'flash-song-say'));
    row.appendChild(el('p', { className: 'flash-song-means', textContent: means(line) }));
    return row;
  }

  function wordPress(one, row, text, track) {
    var key = text.toLowerCase();
    var b = el('button', {
      type: 'button',
      className: 'flash-song-w',
      'aria-expanded': 'false',
      textContent: text
    });
    b.addEventListener('click', function () {
      var open = b.getAttribute('aria-expanded') === 'true';
      shutWord();
      if (open || !one.words || !one.words[key]) return;
      b.setAttribute('aria-expanded', 'true');
      b.classList.add('is-open');
      row.appendChild(wordBox(one, key));
      var props = { word: key };
      for (var name in track.props) props[name] = track.props[name];
      TTBTrack.event(track.event, props);
    });
    return b;
  }

  /* Whichever box is open, shut. */
  function shutWord() {
    var boxes = main.querySelectorAll('.flash-song-gloss');
    for (var i = 0; i < boxes.length; i++) boxes[i].parentNode.removeChild(boxes[i]);
    var open = main.querySelectorAll('.flash-song-w.is-open');
    for (var j = 0; j < open.length; j++) {
      open[j].classList.remove('is-open');
      open[j].setAttribute('aria-expanded', 'false');
    }
  }

  /* Who wrote it, under the video: the words, the music, or both, whichever
     the file knows. Names, so never translated; only the word in front of
     each is. */
  function songCredit(song) {
    var credit = song.credit || {};
    var said = [];
    if (credit.words) said.push(t('flashSongWordsBy', { who: credit.words }));
    if (credit.music) said.push(t('flashSongMusicBy', { who: credit.music }));
    return said.length ? el('p', { className: 'flash-song-credit mono', textContent: said.join(' · ') }) : null;
  }

  function songCard() {
    var song = state.song;
    var kids = [
      heading(means(song.name)),
      el('p', { className: 'lists-say', textContent: t('flashSongHow') }),
      songVideo(song),
      songCredit(song)
    ];
    song.verses.forEach(function (verse, i) {
      var box = el('section', { className: 'flash-song-verse' }, [
        el('h2', { className: 'flash-song-head', textContent: t('flashVerse', { n: i + 1 }) })
      ]);
      verse.forEach(function (line) { box.appendChild(songLine(song, line)); });
      kids.push(box);
    });

    var heard = el('button', { type: 'button', className: 'go', textContent: t('flashHeardIt') });
    heard.addEventListener('click', function () {
      if (heard.disabled) return;
      heard.disabled = true;
      hearSong(song);
    });
    var acts = [heard];
    if (song.deck) {
      acts.push(TTBTrack.click(
        inPage(el('a', { className: 'alt', href: deckHref(song.deck.id), textContent: t('flashSongCards') }), song.deck.id),
        'flash_open', { deck_id: song.deck.id, own: 0 }
      ));
    }
    kids.push(foot(acts));

    var node = card(kids);
    node.classList.add('flash-song');
    return node;
  }

  /* Heard it: readLesson() again, under the songs' own deck id. */
  function hearSong(song) {
    song.heard = true;
    TTBTrack.event('flash_song_heard', { song_id: song.id });
    markRead(SONGS, song.id, '');
  }

  /* --------------------------------------------------------- a conversation
   * Read rather than turned over, and read rather than listened to: a sheet
   * from a language course, written out turn by turn. A scene is a question
   * put to several people, or a stretch of talk at a restaurant table with no
   * question over it; a turn is who is speaking, the Estonian, and what it
   * means under it in the language the page is being read in, with the
   * speaker at the end of the Estonian that says the whole turn in Mari's
   * voice — a sentence is the thing somebody will have to say across a
   * counter, and here is where it is a sentence rather than a word.
   *
   * The name over the turn is on a line of its own rather than in a column
   * beside it, which is how the sheets print it: a column for a name is a
   * third of 390 px, and the Estonian is what the width is for. Under the
   * name the turn goes sentence by sentence, the way a song goes line by
   * line — each with its speaker and what it means under it — since a
   * paragraph of Estonian over a paragraph of English leaves the reader to
   * find which half of one is which half of the other.
   *
   * Every word is a press, the way a song's is, and opens the same box under
   * its sentence — pressLine() and wordBox() above, with the sentence as the
   * row. The translation one line down says what the sentence means; the
   * box says what the one word in it does, which is the thing a sentence
   * translated whole hides. The words come from one glossary for every
   * conversation, `talkWords` in data/decks.json, which tools/decks.mjs
   * writes into each conversation's file as the words that conversation
   * uses. See **Conversations, which are read** under **Flashcards** in
   * docs/handbook.md.
   */

  function talkHead() {
    return el('div', { className: 'flash-deck' }, [
      el('span', { className: 'eyebrow', textContent: t('flashTalks') }),
      backOut({ talk_id: state.talk.id })
    ]);
  }

  /* What a press in a conversation is counted as. */
  function talkTrack(talk) {
    return { event: 'flash_talk_word', props: { talk_id: talk.id } };
  }

  /* One turn: who, and then each sentence of it — the Estonian as a row of
     presses with its speaker, and what it means under it. A word's box opens
     at the foot of its sentence. */
  function talkTurn(talk, turn) {
    var box = el('div', { className: 'flash-talk-turn' }, [
      el('p', { className: 'flash-talk-who mono', textContent: turn.who })
    ]);
    turn.lines.forEach(function (line) {
      var row = el('div', { className: 'flash-talk-line' });
      row.appendChild(pressLine(talk, row, el('p', { className: 'flash-talk-et', lang: 'et' }), line.et, talkTrack(talk)));
      row.appendChild(speaker(line.et, 'turn', 'flash-talk-say'));
      row.appendChild(el('p', { className: 'flash-talk-means', textContent: means(line) }));
      box.appendChild(row);
    });
    return box;
  }

  /* A scene: the question over it where there is one, in Estonian with what
     it means under — its words presses too, their box under the question —
     and then its turns. */
  function talkScene(talk, scene) {
    var box = el('section', { className: 'flash-talk-scene' });
    if (scene.ask) {
      var ask = el('div', { className: 'flash-talk-q' });
      ask.appendChild(pressLine(talk, ask, el('h2', { className: 'flash-talk-ask', lang: 'et' }), scene.ask.et, talkTrack(talk)));
      ask.appendChild(el('p', { className: 'flash-talk-ask-means', textContent: means(scene.ask) }));
      box.appendChild(ask);
    }
    scene.turns.forEach(function (turn) { box.appendChild(talkTurn(talk, turn)); });
    return box;
  }

  function talkCard() {
    var talk = state.talk;
    var kids = [
      heading(means(talk.name)),
      el('p', { className: 'lists-say', textContent: t('flashTalkHow') }),
      /* Whose sheet it is. A name, so never translated; the words around it
         are. */
      talk.source ? el('p', { className: 'flash-talk-source mono', textContent: t('flashTalkFrom', { who: talk.source }) }) : null
    ];
    talk.scenes.forEach(function (scene) { kids.push(talkScene(talk, scene)); });

    var read = el('button', { type: 'button', className: 'go', textContent: t('flashReadIt') });
    read.addEventListener('click', function () {
      if (read.disabled) return;
      read.disabled = true;
      readTalk(talk);
    });
    kids.push(foot([read]));

    var node = card(kids);
    node.classList.add('flash-talk');
    return node;
  }

  /* Read it: readLesson() again, under the conversations' own deck id. */
  function readTalk(talk) {
    talk.read = true;
    TTBTrack.event('flash_talk_read', { talk_id: talk.id });
    markRead(TALKS, talk.id, '');
  }

  /* ----------------------------------------------------------- a news story
   * A story from an Estonian newsroom, shortened, read the way a
   * conversation is — sentence by sentence, each with its speaker, every
   * word a press that opens what it means — but with what a sentence means
   * hidden until the button beside it is pressed. A translation under every
   * line is what the eye reads instead of the Estonian, and a story is long
   * enough for that to be the whole of the reading; the press is the reader
   * saying they tried. Show all, over the first paragraph, is for somebody
   * who would rather read the two side by side, and is the page's to
   * forget: every story opens with the translations hidden.
   *
   * Every word is a press because the owner tapped one that was not and got
   * the sentence: the first stories glossed only their harder words, and the
   * rest of a line looked exactly as tappable. The words come out of the
   * story's own `words` and, failing that, the glossary the conversations
   * share — tools/decks.mjs writes them into the story's file.
   *
   * Whose story it is is said three times, because it is somebody else's: on
   * its tile, under its headline, and at the foot with a link to the whole of
   * it. The headline is the newsroom's, printed as it was and never
   * translated; what it means is the line under it. See **News, which is
   * read** under **Flashcards** in docs/handbook.md.
   */

  /* The newsroom, the byline where there is one, and the day, as a line:
     names, so never translated, and the day as Estonia writes one. */
  function storySource(story) {
    var day = String(story.source.date).split('-').reverse().join('.');
    return [story.source.name, story.source.by, day].filter(Boolean).join(' · ');
  }

  function storyHead() {
    return el('div', { className: 'flash-deck' }, [
      el('span', { className: 'eyebrow', textContent: t('flashNews') }),
      backOut({ story_id: state.story.id })
    ]);
  }

  /* One sentence: the Estonian as a row of presses, a word each, and beside
     it two buttons — the language the meaning is in, which shows what the
     sentence means under it, and the speaker. The meaning was the sentence's
     own press until every word became one: a tap on a word is that word's,
     so the sentence's is a button of its own, named by the code of the
     language it would answer in, the way the switch in the header names
     one. */
  function storyLine(story, line) {
    var row = el('div', { className: 'flash-news-line' });
    row.appendChild(pressLine(story, row, el('p', { className: 'flash-news-et', lang: 'et' }), line.et,
      { event: 'flash_news_word', props: { story_id: story.id } }));
    var code = state.lang !== 'et' && line[state.lang] ? state.lang : DEFAULT_LANG;
    var meaning = el('button', {
      type: 'button',
      className: 'alt flash-news-mean mono',
      'aria-expanded': 'false',
      'aria-label': t('flashNewsMeaning'),
      textContent: code.toUpperCase()
    });
    meaning.addEventListener('click', function () {
      var shown = !row.classList.contains('is-open');
      row.classList.toggle('is-open', shown);
      meaning.setAttribute('aria-expanded', shown ? 'true' : 'false');
      if (shown) TTBTrack.event('flash_news_line', { story_id: story.id });
    });
    row.appendChild(el('div', { className: 'flash-news-acts' }, [meaning, speaker(line.et, 'news', 'flash-news-say')]));
    row.appendChild(el('p', { className: 'flash-news-means', textContent: means(line) }));
    return row;
  }

  function storyCard() {
    var story = state.story;
    var node;
    var all = el('button', { type: 'button', className: 'alt flash-news-all', 'aria-pressed': 'false', textContent: t('flashNewsShow') });
    all.addEventListener('click', function () {
      var shown = !node.classList.contains('is-all');
      node.classList.toggle('is-all', shown);
      all.setAttribute('aria-pressed', shown ? 'true' : 'false');
      all.textContent = t(shown ? 'flashNewsHide' : 'flashNewsShow');
      if (shown) TTBTrack.event('flash_news_all', { story_id: story.id });
    });

    var kids = [
      el('h1', { className: 'lists-title', lang: 'et', textContent: story.title }),
      el('p', { className: 'flash-news-means-title', textContent: means(story.name) }),
      el('p', { className: 'flash-news-source mono' }, [
        storySource(story) + ' · ',
        el('a', { href: story.source.url, target: '_blank', rel: 'noopener', textContent: t('flashNewsWhole', { who: story.source.name }) })
      ]),
      story.why ? el('div', { className: 'flash-news-gist' }, [
        el('p', { className: 'flash-news-gist-head mono', textContent: t('flashNewsShort') }),
        el('p', { textContent: means(story.why) })
      ]) : null,
      el('div', { className: 'flash-news-bar' }, [
        el('p', { className: 'flash-news-tap', textContent: t('flashNewsTap') }),
        all
      ])
    ];
    story.paras.forEach(function (para) {
      var box = el('div', { className: 'flash-news-para' });
      para.forEach(function (line) { box.appendChild(storyLine(story, line)); });
      kids.push(box);
    });
    kids.push(el('p', { className: 'flash-news-cut', textContent: t('flashNewsCut', { who: story.source.name }) }));

    var read = el('button', { type: 'button', className: 'go', textContent: t('flashReadIt') });
    read.addEventListener('click', function () {
      if (read.disabled) return;
      read.disabled = true;
      readStory(story);
    });
    var acts = [read];
    /* And its words as cards, as a song's are, each with its sentence out of
       the story. */
    if (story.deck) {
      acts.push(TTBTrack.click(
        inPage(el('a', { className: 'alt', href: deckHref(story.deck.id), textContent: t('flashNewsCards') }), story.deck.id),
        'flash_open', { deck_id: story.deck.id, own: 0 }
      ));
    }
    kids.push(foot(acts));

    node = card(kids);
    node.classList.add('flash-news');
    return node;
  }

  /* I read it: readLesson() again, under the news's own deck id. */
  function readStory(story) {
    story.read = true;
    TTBTrack.event('flash_news_read', { story_id: story.id });
    markRead(NEWS, story.id, '');
  }

  /* ------------------------------------------------- where you left off
   * What this device had open, so the front door can reopen it: the deck a
   * run is going in, or the lesson being read, or the song being heard, or
   * the conversation being read. Written on every draw and
   * cleared by the shelf, the end of a run, the gate, a shut stage and the
   * editor, so what is ever reopened is a card in hand or a page being read,
   * never a screen somebody had finished with. localStorage rather than the
   * account, because it is where this device was closed — a phone closed on
   * a deck and a laptop closed on the shelf were closed in two places — and
   * signed out as well as in: the answers of a run signed out are the tab's
   * and go with it, but which deck it was is this device's, and coming back
   * to it is the welcome a stranger who came back has earned. Nothing of it
   * reaches the server. boot() is the reader. See **Where you left off**
   * under **Flashcards** in docs/handbook.md.
   */
  var LAST_KEY = 'ttb.flash.last';

  /* And whether this device has opened the flashcards before at all, which
     LAST_KEY cannot say: it is cleared on purpose by a walk back to the shelf.
     Without it somebody who chose the shelf would be shown the first card as
     a stranger next time. Written by boot() once the first answer is drawn. */
  var BEEN_KEY = 'ttb.flash.been';

  /* The deck a stranger's front door opens on, at its first card — Tere. The
     most opened deck on the site, and one short word is a gentler first card
     than a question about a table. assets/flashcard-first.js names it too. */
  var FIRST_DECK = 'greetings';

  /* What the line over the front door says, while it says anything: 'first'
     for a stranger, 'back' for somebody coming back to where they were, and
     '' once they have answered a card or walked anywhere — helloLine(). */
  var hello = '';

  /* A member's days, as the route last said them — the last day practised
     and the run into it, on every answer for the front door or the shelf;
     daysOf() in functions/api/flashcard.js. Somebody signed out has theirs
     on this device instead, and daysHere() reads whichever is theirs. */
  var userDays = null;

  function daysHere() {
    return state.user ? userDays : storedDays();
  }

  function rememberHere() {
    var here = state.lesson ? state.lesson.id
             : state.song ? state.song.id
             : state.talk ? state.talk.id
             : state.story ? state.story.id
             : state.deck && current() && !state.gated && !state.locked && !state.editing ? state.deck.id
             : '';
    if (here) storeSet(LAST_KEY, here);
    else forgetHere();
  }

  function forgetHere() {
    try { window.localStorage.removeItem(LAST_KEY); } catch (e) { /* no store */ }
  }

  /* -------------------------------------------------------------- the deck is
   * gone, or was never there. A deck id in the address that answers with
   * nothing: somebody's own deck deleted in another tab, a shipped deck, a
   * lesson, a song or a conversation that has been taken out of the file, or
   * a link that was mistyped.
   * All of them are the same sentence and the way back to the decks.
   */
  function goneCard() {
    return card([
      el('p', { className: 'eyebrow', textContent: t('flashEyebrow') }),
      heading(t('flashGoneTitle')),
      /* Only ever a deck that is not there: a site that did not answer never
         reaches render() at all — see boot() — so this card cannot tell
         somebody their deck has gone when it was the network that dropped. */
      el('p', { className: 'lists-say', textContent: t('flashErrGone') }),
      foot([inPage(el('a', { className: 'alt', href: shelfHref(part), textContent: t('flashDecks') }), '')])
    ]);
  }

  /* ----------------------------------------------------------- the front door
   * The one line over what the front door opened on, set as a sentence
   * because it is a sentence. A stranger is told what this is and that the
   * card under it is the first; somebody coming back is welcomed, told how
   * many days they have answered in a row or how long they have been away,
   * and — signed in — how many words they know and how far into this deck
   * they are. Signed out there is no count of words to give, since the
   * answers were the tab's, so the line says the deck is where they were.
   * Gone with the first answer or the first walk anywhere: `hello` above.
   * See **The front door** under **Flashcards** in docs/handbook.md.
   */
  function helloLine() {
    if (!hello) return null;
    var line = el('p', { className: 'flash-hello' });
    if (hello === 'first') {
      line.textContent = t('flashHelloFirst');
      return line;
    }

    var days = daysNow(daysHere());
    var said = [days.away ? figure('flashHelloAway', days.away, '')
              : days.run ? figure('flashHelloRun', days.run, '')
              : el('span', { textContent: t('flashHelloBack') })];
    if (state.user) {
      if (state.words > 1) said.push(figure('flashHelloWords', state.words, ''));
      if (state.deck && !state.deck.own) {
        var of = state.deck.cards.length;
        var known = state.deck.cards.filter(function (c) { return c.known; }).length;
        if (known > 0) said.push(el('span', { textContent: t('flashHelloDeck', { k: known, m: of }) }));
      }
    } else {
      said.push(el('span', { textContent: t('flashHelloWhere') }));
    }
    said.forEach(function (part, i) {
      if (i) line.appendChild(document.createTextNode(' '));
      line.appendChild(part);
    });
    return line;
  }

  /* -------------------------------------------------------- find your level
   * Twenty-five questions, easy to hard, and at the end of them a stage: the
   * first one whose questions were not got right. Everything under it is
   * skipped, and signed in it opens — whatever the count of words says. The
   * route draws the test out of data/decks/level.json, marks the answers
   * again on their way in and files where they come to; this half asks the
   * questions, says Right, Almost or Not yet as each is answered, and draws
   * the ladder at the end. **Find your level** under **Flashcards** in
   * docs/handbook.md, and the header of functions/api/_level.js.
   *
   * It stands over whatever was open — the first card of a stranger's door,
   * the shelf — at its own address, ?level=1, so the back button leaves it
   * and a link can open it. Any walk anywhere, go() included, puts it down.
   */

  /* The test in hand, or null. `phase` is intro, ask or done; `asked` the
     questions, in the route's order; `at` the one on screen; `answers` what
     was said to each so far, [{ id, said }], which is what is sent; `marks`
     what this side made of them, [{ stage, mark }]; `said` the answer to the
     one on screen once it is given, and `opts` its choices, shuffled once
     rather than on every draw. */
  var test = null;

  /* Answers given signed out, waiting for an account to be filed under. The
     tab's, like the words in KEPT_KEY, for the same reason. */
  var LEVEL_KEY = 'ttb.flash.level';

  /* Copies of the route's, in functions/api/_level.js, kept the same by hand:
     neither dialect imports the other. The route's verdict is the one that is
     kept; these are for saying Right the moment it is right. */
  var LEVEL_DRAW = { start: 5, eat: 5, grammar: 4, more: 6, deep: 5 };
  var PASS = 0.8;
  var NEAR = 0.8;
  var TEST_GRAMMAR = 'grammar';

  /* Three answers in a row not known, among the stages' words, and the test
     stops: the rest only get harder, and a beginner walked through twenty
     questions they cannot read is a beginner who leaves. The grammar does
     not count towards it either way — somebody can know four hundred words
     and none of the cases. */
  var STOP_AFTER = 3;

  function testLength() {
    var n = 0;
    Object.keys(LEVEL_DRAW).forEach(function (k) { n += LEVEL_DRAW[k]; });
    return n;
  }

  function folded(text) {
    return String(text == null ? '' : text).toLowerCase()
      .replace(/[^a-z0-9À-ɏ]+/g, ' ').replace(/^ | $/g, '');
  }

  function alike(a, b) {
    if (!a.length || !b.length) return 0;
    var row = [];
    for (var j = 0; j <= b.length; j++) row.push(j);
    for (var i = 1; i <= a.length; i++) {
      var next = [i];
      for (j = 1; j <= b.length; j++) {
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      row = next;
    }
    return 1 - row[b.length] / Math.max(a.length, b.length);
  }

  /* marked() in the route, and how alike a near answer was, for the line
     that says so. */
  function markOf(q, said) {
    if (q.kind === 'pick') return { mark: said === q.right.en ? 1 : 0 };
    if (q.kind === 'gap') return { mark: said === q.right ? 1 : 0 };
    var mine = folded(said);
    var best = 0;
    var rights = [q.right].concat(q.also || []).map(folded);
    if (rights.indexOf(mine) !== -1) return { mark: 1 };
    rights.forEach(function (r) { best = Math.max(best, alike(mine, r)); });
    return best >= NEAR ? { mark: 0.5, near: Math.floor(best * 100) } : { mark: 0 };
  }

  /* placed() in the route. */
  function placedAt(marks) {
    for (var i = 0; i < LEVELS.length; i++) {
      var id = LEVELS[i].id;
      var mine = marks.filter(function (m) { return m.stage === id; });
      var got = 0;
      mine.forEach(function (m) { got += m.mark; });
      if (mine.length < LEVEL_DRAW[id] || got / mine.length < PASS) return id;
    }
    return LEVELS[LEVELS.length - 1].id;
  }

  function stageName(id) {
    return t(LEVELS.filter(function (l) { return l.id === id; })[0].key);
  }

  /* A score with its halves: 16½, ½, 3. */
  function halves(n) {
    var whole = Math.floor(n);
    return n === whole ? String(whole) : (whole ? whole : '') + '½';
  }

  function shuffled(list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var x = out[i]; out[i] = out[j]; out[j] = x;
    }
    return out;
  }

  /* The choices for the question on screen: a meaning to pick, printed in
     the reader's language and sent as its English, which is what the route
     compares; or a form, which is the same either way. */
  function choices(q) {
    if (q.kind === 'pick') {
      return shuffled([q.right].concat(q.wrong || [])).map(function (pack) {
        return { show: means(pack), said: pack.en };
      });
    }
    return shuffled([q.right].concat(q.wrong || [])).map(function (form) {
      return { show: form, said: form, et: true };
    });
  }

  /* The address the test is at, carrying ?style= and ?lang= like every other. */
  function testHref() {
    return at(HOME + '?level=1');
  }

  /* Open it: the intro at once, and the questions on their way while it is
     read. `from` is where it was opened from, for the count. */
  function openTest(push, from) {
    flush();
    hello = '';
    /* Whether the address was pushed to get here, so that Stop can be the
       back button rather than a second entry on top of the first. A test
       taken again is the same entry. */
    var pushed = push || !!(test && test.pushed);
    test = { pushed: pushed, phase: 'intro', asked: null, at: 0, answers: [], marks: [], said: null, opts: null, streak: 0, stopped: false, failed: false };
    var mine = test;
    if (push) {
      try { window.history.pushState({ test: 1 }, '', testHref()); } catch (e) { /* the page is right */ }
    }
    TTBTrack.event('flash_test_open', { from: from });
    ask(FLASH_API + '?level=1').then(function (a) {
      if (test !== mine) return;
      mine.asked = (a.ok && a.out.test) || [];
      if (!mine.asked.length) mine.failed = true;
      render();
    });
    render();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
    TTBTrack.view(document.title);
  }

  /* Put it down and go back to the shelf at `which`: a trip, because the
     shelf in hand may be a deck, or a shelf from before the test opened what
     it opened. */
  function closeTest(which) {
    if (!which && test && test.pushed) {
      window.history.back();
      return;
    }
    test = null;
    part = which || part;
    asked = '';
    go('', true);
  }

  function testLink(className, key, from) {
    var a = el('a', { className: className, href: testHref(), textContent: t(key) });
    a.addEventListener('click', function (ev) {
      if (ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      openTest(true, from);
    });
    return a;
  }

  /* One answer: marked, kept, and — three not known in a row among the
     stages' words — the end. */
  function answerTest(said) {
    var q = test.asked[test.at];
    var got = markOf(q, said);
    test.said = { text: said, mark: got.mark, near: got.near };
    test.answers.push({ id: q.id, said: said });
    test.marks.push({ stage: q.stage, mark: got.mark });
    if (q.stage !== TEST_GRAMMAR) test.streak = got.mark ? 0 : test.streak + 1;
    render();
    var next = main.querySelector('.flash-test-next');
    if (next) next.focus();
  }

  function nextQuestion() {
    test.at += 1;
    test.said = null;
    test.opts = null;
    if (test.streak >= STOP_AFTER || test.at >= test.asked.length) {
      test.stopped = test.at < test.asked.length;
      finishTest();
      return;
    }
    render();
    window.scrollTo(0, 0);
    var first = main.querySelector('.flash-test-opts .menu-row, #flash-test-said');
    if (first) first.focus();
  }

  /* The end: where the answers come to, and — signed in — filed. Signed out
     they wait in the tab for the account the result card offers. Either way
     the shelf is asked for again, since the deck to carry on from is on it
     and the test may have been opened over a single deck; and signed in,
     what the stages open at is the route's to say once the row is in. */
  function finishTest() {
    test.phase = 'done';
    test.placed = placedAt(test.marks);
    TTBTrack.event('flash_test_done', { placed: test.placed, asked: test.answers.length, stopped: test.stopped ? 1 : 0 });
    var mine = test;
    mine.saving = true;
    var filed = state.ready && state.user
      ? post(FLASH_API, { action: 'placed', answers: mine.answers })
      : Promise.resolve({ ok: true });
    if (state.ready && !state.user) {
      try { window.sessionStorage.setItem(LEVEL_KEY, JSON.stringify(mine.answers)); } catch (e) { /* the result still shows */ }
    }
    filed.then(function (a) {
      if (!a.ok) toast(say(a.out));
      return ask(FLASH_API + '?lang=' + encodeURIComponent(state.lang));
    }).then(function (b) {
      if (test !== mine) return;
      mine.saving = false;
      if (b.ok) { asked = ''; settle(b.out); }
      render();
    });
    render();
    window.scrollTo(0, 0);
  }

  /* Answers this tab gave signed out, filed now there is an account, and the
     shelf asked for again so that what they open is open. Once: they are
     taken out of the tab before they are sent. */
  function sendPlaced() {
    var answers;
    try { answers = JSON.parse(window.sessionStorage.getItem(LEVEL_KEY) || 'null'); } catch (e) { answers = null; }
    if (!answers || !answers.length) return;
    try { window.sessionStorage.removeItem(LEVEL_KEY); } catch (e) { /* nothing was stored */ }
    post(FLASH_API, { action: 'placed', answers: answers }).then(function (a) {
      if (a.ok) go(asked, false);
    });
  }

  function testHead() {
    var stop = el('button', { type: 'button', className: 'alt', textContent: t('flashTestStop') });
    stop.addEventListener('click', function () { closeTest(); });
    return el('div', { className: 'flash-deck' }, [
      el('span', { className: 'eyebrow', textContent: t('flashTest') }),
      stop
    ]);
  }

  function testIntro() {
    var start = el('button', { type: 'button', className: 'go', textContent: t('flashTestGo') });
    if (!test.asked) start.disabled = true;
    start.addEventListener('click', function () {
      test.phase = 'ask';
      render();
      var first = main.querySelector('.flash-test-opts .menu-row, #flash-test-said');
      if (first) first.focus();
    });
    var back = el('button', { type: 'button', className: 'alt', textContent: t('flashDecks') });
    back.addEventListener('click', function () { closeTest('words'); });
    return el('section', { className: 'card lists-card flash-done' }, [
      el('p', { className: 'eyebrow', textContent: t('flashTest') }),
      heading(t('flashTestTitle')),
      el('p', { className: 'lists-say', textContent: test.failed ? t('flashErrGeneric') : t('flashTestWhy', { n: testLength() }) }),
      el('div', { className: 'flash-doneacts' }, [test.failed ? null : start, back])
    ]);
  }

  /* The question: what is asked, on the flashcard's own paper and not
     pressable, and under it the choices as rows or a field to write in. */
  function testAsk() {
    var q = test.asked[test.at];
    var all = test.asked.length;
    var fill = el('span', { className: 'flash-fill' });
    fill.style.width = Math.round((test.at / all) * 100) + '%';

    var word;
    if (q.kind === 'gap') {
      var halvesOf = q.et.split('___');
      word = el('p', { className: 'flash-test-word is-small', lang: 'et' }, [
        halvesOf[0], el('span', { className: 'flash-test-gap', 'aria-label': '…' }, [' ']), halvesOf[1] || ''
      ]);
    } else if (q.kind === 'write') {
      word = el('p', { className: 'flash-test-word is-small', textContent: means(q.means) });
    } else {
      word = el('p', { className: 'flash-test-word', lang: 'et', textContent: q.et });
    }

    var kids = [
      testHead(),
      el('div', { className: 'flash-bar' }, [
        el('span', { className: 'flash-count', textContent: t('flashAt', { at: test.at + 1, n: all }) }),
        el('span', { className: 'flash-track', 'aria-hidden': 'true' }, [fill])
      ]),
      el('div', { className: 'flash-test-ask' }, [
        el('p', { className: 'flash-test-kind mono', textContent:
          q.kind === 'gap' ? t('flashTestGap') : q.kind === 'write' ? t('flashTestWrite') : t('flashTasteDeck') }),
        word,
        q.kind === 'gap' ? el('p', { className: 'flash-test-sub', textContent: means(q.means) }) : null
      ])
    ];

    var answered = !!test.said;
    var dunno = el('button', { type: 'button', className: 'alt', textContent: t('flashTestDunno') });
    dunno.addEventListener('click', function () { answerTest(''); });
    var next = el('button', { type: 'button', className: 'go flash-test-next', textContent: t('flashTestNext') });
    next.addEventListener('click', nextQuestion);

    if (q.kind === 'write') {
      var form = el('form', { className: 'ac-form flash-test-form' }, [
        field('flash-test-said', 'flashTestAnswer', { hint: t('flashTestHint'), maxlength: MAX_SIDE, autocapitalize: 'off' })
      ]);
      var input = form.querySelector('input');
      input.setAttribute('lang', 'et');
      if (answered) {
        input.value = test.said.text;
        input.readOnly = true;
      }
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (answered) { nextQuestion(); return; }
        if (!input.value.trim()) return;
        answerTest(input.value.trim());
      });
      kids.push(form);
      if (answered) {
        var mark = test.said.mark;
        kids.push(el('p', { className: 'flash-test-verdict ' + (mark === 1 ? 'is-right' : mark ? 'is-near' : 'is-wrong'), role: 'status' }, [
          el('b', { textContent: mark === 1 ? t('flashTestRight') : mark ? t('flashTestNear', { n: test.said.near }) : t('flashTestWrong') }),
          ' ',
          el('b', { lang: 'et', textContent: q.right })
        ]));
        kids.push(el('div', { className: 'flash-test-foot' }, [el('span'), next]));
      } else {
        var check = el('button', { type: 'submit', className: 'go', textContent: t('flashTestCheck') });
        form.appendChild(el('div', { className: 'flash-test-foot' }, [dunno, check]));
      }
      return kids;
    }

    if (!test.opts) test.opts = choices(q);
    var rightSaid = q.kind === 'pick' ? q.right.en : q.right;
    var rows = el('div', { className: 'menu flash-test-opts' });
    test.opts.forEach(function (o) {
      var row = el('button', { type: 'button', className: 'menu-row', lang: o.et ? 'et' : null }, [
        el('span', { textContent: o.show })
      ]);
      if (answered) {
        row.disabled = true;
        if (o.said === rightSaid) {
          row.className += ' is-right';
          row.appendChild(el('span', { className: 'flash-test-mark mono', textContent: '✓' }));
        } else if (o.said === test.said.text) {
          row.className += ' is-wrong';
          row.appendChild(el('span', { className: 'flash-test-mark mono', textContent: '✗' }));
        }
      } else {
        row.addEventListener('click', function () { answerTest(o.said); });
      }
      rows.appendChild(row);
    });
    kids.push(rows);
    kids.push(el('div', { className: 'flash-test-foot' }, answered ? [el('span'), next] : [dunno, el('span')]));
    return kids;
  }

  /* The end: the stage, the ladder of the four with what was got on each,
     and the deck to carry on from. */
  function testResult() {
    var placed = test.placed;
    var reach = LEVELS.map(function (l) { return l.id; }).indexOf(placed);
    var total = 0;
    test.marks.forEach(function (m) { total += m.mark; });

    function score(stage) {
      var mine = test.marks.filter(function (m) { return m.stage === stage; });
      if (!mine.length) return '—';
      var got = 0;
      mine.forEach(function (m) { got += m.mark; });
      return halves(got) + ' / ' + mine.length;
    }

    var ladder = el('ol', { className: 'flash-test-ladder' });
    LEVELS.forEach(function (level, i) {
      var gate = gateFor(level.id);
      var line = i < reach ? '✓ ' + t('flashTestSkip')
               : i === reach ? '← ' + t('flashTestFrom')
               : gate ? t('flashTestOpensAt', { n: gate })
               : t('flashTestOpen');
      ladder.appendChild(el('li', { className: 'flash-test-rung' + (i < reach ? ' is-passed' : i === reach ? ' is-here' : '') }, [
        el('span', { className: 'flash-test-rung-name', textContent: t(level.key) }),
        el('span', { className: 'flash-test-rung-n', textContent: score(level.id) }),
        el('span', { className: 'flash-test-rung-say mono', textContent: line })
      ]));
    });

    /* The grammar, which opens nothing: its score, and the lesson behind the
       first question of it that was not got right, where the shelf in hand
       names it. */
    var grammarAsked = test.answers.filter(function (a, i) { return test.marks[i].stage === TEST_GRAMMAR; });
    if (grammarAsked.length) {
      var missed = null;
      test.answers.forEach(function (a, i) {
        if (missed || test.marks[i].stage !== TEST_GRAMMAR || test.marks[i].mark === 1) return;
        var q = test.asked.filter(function (x) { return x.id === a.id; })[0];
        missed = q && state.lessons.filter(function (l) { return l.id === q.lesson; })[0];
      });
      ladder.appendChild(el('li', { className: 'flash-test-rung' }, [
        el('span', { className: 'flash-test-rung-name', textContent: t('flashGrammar') }),
        el('span', { className: 'flash-test-rung-n', textContent: score(TEST_GRAMMAR) }),
        missed ? el('span', { className: 'flash-test-rung-say mono', textContent: t('flashTestRead', { name: means(missed.name) }) }) : null
      ]));
    }

    var acts = el('div', { className: 'flash-doneacts' });
    /* The first deck of the stage not yet finished, where the shelf in hand
       has it — signed out, a gated stage's decks are not in it, and the
       account is the way on instead. */
    var next = state.decks.filter(function (d) { return !d.own && d.level === placed && !finished(d); })[0];
    if (next && !test.saving) {
      acts.appendChild(inPage(el('a', { className: 'go', href: deckHref(next.id), textContent: t('flashTestCarry', { deck: deckName(next) }) }), next.id));
    }
    var all = el('button', { type: 'button', className: 'alt', textContent: t('flashDecks') });
    all.addEventListener('click', function () { closeTest('words'); });
    acts.appendChild(all);
    var again = el('button', { type: 'button', className: 'alt', textContent: t('flashTestAgain') });
    again.addEventListener('click', function () { openTest(false, 'again'); });
    acts.appendChild(again);

    return el('section', { className: 'card lists-card flash-done' }, [
      el('p', { className: 'eyebrow', textContent: t('flashTestHere') }),
      el('p', { className: 'flash-test-here', textContent: stageName(placed) }),
      el('p', { className: 'lists-say', textContent: test.stopped
        ? t('flashTestStopped', { n: test.answers.length })
        : t('flashTestScore', { n: halves(total), m: test.answers.length }) }),
      ladder,
      state.ready && !state.user && gateFor(placed)
        ? el('p', { className: 'ac-note flash-test-keep', textContent: t('flashTestKeep', { stage: stageName(placed) }) })
        : null,
      acts
    ]);
  }

  /* The way in on Start: a card above the four until the test has placed
     somebody, and a line saying where it did after. Only where there is a
     database, since without one every stage is open already. */
  function testCard() {
    if (!state.ready) return null;
    if (state.level) {
      return el('p', { className: 'lists-say flash-test-you' }, [
        t('flashTestYou', { stage: stageName(state.level) }), ' ',
        testLink('alt flash-test-again', 'flashTestAgain', 'start')
      ]);
    }
    return el('li', { className: 'flash-part flash-test-part' }, [
      el('p', { className: 'flash-part-head' }, [
        el('span', { className: 'flash-part-name', textContent: t('flashTest') }),
        el('span', { className: 'lists-count mono', textContent: t('flashTestCount', { n: testLength() }) })
      ]),
      el('p', { className: 'flash-part-say', textContent: t('flashTestSay') }),
      testLink('flash-part-in mono', 'flashTestTake', 'start')
    ]);
  }

  /* ---------------------------------------------------------------- the page
   * One place decides what is on screen and decides it once, after every
   * answer is in.
   */
  function render() {
    clear(main);

    /* Undo is on offer only while a card of the run is on screen, so anything
       else this draws sends the answer it was holding back — flush(). */
    if (test || !(state.deck && !state.editing && !state.locked && !state.gated && current())) flush();

    /* The tab is part of what a link is: somebody with six tabs open should be
       able to tell which one is the Estonian. And back to the page's own name
       when the deck is closed, because closing one is no longer a page load
       and nothing else would ever put it back. */
    if (test) document.title = t('flashTest');
    else if (state.deck) document.title = deckName(state.deck);
    else if (state.lesson) document.title = means(state.lesson.name);
    else if (state.song) document.title = means(state.song.name);
    else if (state.talk) document.title = means(state.talk.name);
    else if (state.story) document.title = state.story.title;
    else document.title = t('flashDocumentTitle');

    var wrap = el('div', { className: 'lists-stack' });
    var add = function (node) { if (node) wrap.appendChild(node); };

    add(helloLine());

    if (test) {
      if (test.phase === 'intro' || !test.asked) add(testIntro());
      else if (test.phase === 'ask') testAsk().forEach(add);
      else {
        add(testResult());
        /* The account, where it is what the stage it placed somebody at
           opens with — the line on the result card says so. */
        if (test.phase === 'done' && state.ready && !state.user && gateFor(test.placed)) add(authCard());
      }
    } else if (asked && !state.deck && !state.lesson && !state.song && !state.talk && !state.story) {
      add(goneCard());
    } else if (state.lesson) {
      add(lessonHead());
      add(lessonCard());
    } else if (state.song) {
      add(songHead());
      add(songCard());
    } else if (state.talk) {
      add(talkHead());
      add(talkCard());
    } else if (state.story) {
      add(storyHead());
      add(storyCard());
    } else if (state.deck && state.editing) {
      add(editView());
    } else if (state.deck) {
      if (state.locked) {
        add(runHead());
        add(lockedCard());
      } else if (state.gated) {
        /* The head as well as the card. It names the deck this is about, and it
           carries All the decks — which is the whole of what a gate owes
           somebody: the deck stops, the site does not. */
        add(runHead());
        add(gateCard());
      } else {
        var now = current();
        if (now) studyView(now).forEach(add);
        else {
          add(runHead());
          /* Two different empties. A run that was never built because nothing
             was due is a deck already known; a run that has been gone
             through is the end of a sitting. They say different things and
             offer different ways on. */
          add(state.run && state.run.queue.length === 0 ? restedCard() : doneCard());
          if (!state.user && state.ready) add(authCard());
        }
      }
    } else {
      add(shippedCard());
      /* The offer of an account is only drawn where an account would work.
         With the database off there is nothing behind the form but a 503, and
         the line in the card above has already said that nothing is being
         remembered.
         Both under Start and the words only. The decks somebody wrote are
         words, and the offer is about keeping what you know of them; under
         the grammar, the songs or the conversations either is a card about
         something else. */
      if (part === 'start' || part === 'words') {
        if (state.user) add(yoursCard());
        else if (state.ready) add(authCard());
      }
    }

    main.appendChild(wrap);
    showPart();
    rememberHere();

    /* A word still sounding whose button is no longer on screen — the card
       was answered, undone or left — stops here, and one that is still there
       gets its button drawn the way it was. */
    if (voice.text) {
      var still = false;
      var says = main.querySelectorAll('.flash-say');
      for (var i = 0; i < says.length; i++) {
        if (says[i].getAttribute('data-say') === voice.text) still = true;
      }
      if (still) paintSay();
      else hush();
    }
  }

  /* The open part, scrolled into view in a menu too narrow for all six —
     the Conversations pill sits off the right edge in Azerbaijani, and a
     page opened at ?part=talks would otherwise open with its own pill out of
     sight. Only the row moves, never the page. */
  function showPart() {
    var on = main.querySelector('.flash-parts .is-on');
    if (!on) return;
    var row = on.parentNode;
    if (row.scrollWidth <= row.clientWidth) return;
    var edge = row.getBoundingClientRect();
    var pill = on.getBoundingClientRect();
    if (pill.left < edge.left) row.scrollLeft -= edge.left - pill.left + 6;
    else if (pill.right > edge.right) row.scrollLeft += pill.right - edge.right + 6;
  }

  /* What came of a round trip to Google, said once the page has drawn and
     knows who is signed in. */
  function sayGoogle() {
    /* `new` is an account the trip made on the way back, under a name drawn
       for it: said like a sign-in, since the name is the news either way,
       and counted as an account made. */
    if (googleSaid === 'in' || googleSaid === 'new') {
      if (googleSaid === 'new') TTBTrack.event('account_create', { via: 'google' });
      if (state.user) toast(t('accountSignedIn', { name: state.user }));
    } else if (googleSaid === 'taken') {
      toast(t('accountErrGoogleTaken'));
    } else if (googleSaid === 'failed') {
      toast(t('accountErrGoogle'));
    } else {
      return;
    }

    try {
      window.history.replaceState(null, '', hereWithoutGoogle());
    } catch (e) { /* an old browser keeps the parameter, which is harmless */ }
  }

  /* ------------------------------------------------------------------- boot */

  function boot() {
    main = document.getElementById('main');
    langBar = document.getElementById('lang-switch');

    /* The mark in the header goes to the map, and where the map is depends on
       which hostname this is. The markup carries the site's own spelling, so
       the page is right when the script never runs; this is the subdomain's. */
    if (ON_SUBDOMAIN) document.getElementById('brand-home').href = MAP;

    /* And the arrows, which answer the card in hand from wherever the focus
       is. See wireKeys(). */
    wireKeys();

    applyStyle();

    /* Who is signed in, the decks, and — where the address names one — that
       deck whole with its cards, and every word this page prints, in one
       answer. /api/v1/account is not read on the way in at all: the only thing
       this page ever wanted from it was a name to put in the sign-up field,
       and the form asks for that now rather than offering one. */
    /* Where this device left off, if the address does not say: the deck, the
       lesson, the song or the conversation the front door reopens instead of
       the shelf — see rememberHere(). Asked for in the same one request. */
    /* And where the address names nothing at all — no deck and no part of
       the shelf — the front door: a stranger is put in front of the first
       card of FIRST_DECK rather than a menu, which is **The front door**
       under **Flashcards** in docs/handbook.md. A link to a part of the shelf opens
       that part, the way a link to a deck opens the deck. */
    var testing = new URLSearchParams(window.location.search).has('level');
    var door = !asked && !testing && !new URLSearchParams(window.location.search).has('part');
    var resumed = door ? (storeGet(LAST_KEY) || '') : '';
    var fresh = door && !resumed && !storeGet(BEEN_KEY);
    if (resumed) asked = resumed;
    else if (fresh) asked = FIRST_DECK;

    var query = new URLSearchParams();
    query.set('lang', wanted().join(','));
    if (asked) query.set('deck', asked);
    /* Days in a row are asked for only here: nothing but the front door says
       them. assets/flashcard-first.js builds the same address. */
    if (door) query.set('hello', '1');

    /* Usually already asked: assets/flashcard-first.js works out the same
       address in the head and sends it while this file is still downloading.
       Taken only when the two addresses are the same, so a drift between the
       two files costs a request and never the wrong answer; and taken over
       either way, so a copy of that script arriving after this one asks
       nothing. */
    var url = FLASH_API + '?' + query.toString();
    var first = window.TTBFlashFirst;
    window.TTBFlashFirst = { url: '', response: null };

    ask(url, first && first.url === url ? first.response : null).then(function (answer) {
      /* Nothing arrived, not even the words to say so. What is left is the
         markup's own English and whatever functions/flashcard.js wrote into
         the page as text — the decks as a list of links, or one deck's words —
         which is readable and works, and better than the keys this page would
         print without a language. The map is one press away in the header. */
      if (answer.status === 0) return;

      state.lang = answer.out.lang || DEFAULT_LANG;
      state.ui = answer.out.ui || {};
      state.langs = answer.out.langs || [];
      applyStaticStrings();
      renderLanguageSwitch();
      mountRadio();
      document.title = t('flashDocumentTitle');

      /* The decks, the deck and the tab's own answers, put where they go. The
         same call go() makes for every address after this one — settle() is
         where the whole of that lives now. */
      settle(answer.out);

      /* And the back button, which is the other half of go(): the address has
         already moved by the time this arrives, so nothing is pushed. It is
         wired once the first answer is in, because there is nothing for it to
         draw until the words and the language are. */
      window.addEventListener('popstate', function () {
        var search = window.location.search;
        var id = new URLSearchParams(search).get('d') || '';
        part = partFrom(search);
        /* Into the test, which is the page's own state and not a trip; and
           out of it, which is — the end of a test asks for the shelf again,
           so whatever was under it may no longer be in hand. */
        var wantTest = new URLSearchParams(search).has('level');
        if (wantTest !== !!test) {
          if (wantTest) openTest(false, 'back');
          else go(id, false);
          return;
        }
        /* From one part of the shelf to another the decks are already in
           hand, so it is a draw rather than a trip — the same as the press
           that got here, pickPart(). */
        if (!id && !asked && !state.deck && !state.lesson && !state.song) {
          render();
          window.scrollTo(0, 0);
          return;
        }
        go(id, false);
      });

      var found = !!(state.deck || state.lesson || state.song || state.talk || state.story);
      storeSet(BEEN_KEY, '1');

      if (fresh && state.user) {
        /* Signed in on a device that has never opened this page: not a
           stranger, whatever the device says, so the shelf rather than the
           first card — asked for a second time, since the first answer was
           only the deck. Rare, and one of the two cases where this page makes
           two requests on the way in. */
        asked = '';
        go('', false);
      } else if ((resumed || fresh) && !found) {
        /* A deck, a lesson, a song or a conversation that has gone since it
           was left open — one of your own deleted in another tab, or one the
           file no longer ships. A member is put on the shelf; somebody signed
           out has no shelf of their own to be put on, so they get the
           stranger's door — unless it was the stranger's door that has gone,
           FIRST_DECK taken out of the file, when the shelf is all there is.
           The other of the two cases with two requests. */
        forgetHere();
        asked = '';
        if (state.user || fresh) {
          go('', false);
        } else {
          go(FIRST_DECK, true);
          /* After go(), which clears the line on every walk and draws when
             its answer lands, so the line is there by then. */
          hello = 'first';
          TTBTrack.event('flash_first', { deck_id: FIRST_DECK });
        }
      } else {
        if ((resumed || fresh) && found) {
          /* The address says where this is, as it would after a press, and
             the front door stays under it, so the back button leaves the deck
             rather than the site. */
          try {
            window.history.pushState(null, '', deckHref(asked));
          } catch (e) { /* an old browser keeps the address; the page is right */ }
          hello = fresh ? 'first' : 'back';
          TTBTrack.event(fresh ? 'flash_first' : 'flash_resume', { deck_id: asked });
        }
        render();
        if (testing) openTest(false, 'link');
      }
      /* The tag counted this address as the document loaded, deck and all, so
         only the walks from here are go()'s to report. */
      TTBTrack.seen();
      sayGoogle();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
