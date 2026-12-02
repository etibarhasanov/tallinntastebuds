/* Tallinn Tastebuds — the Google Places directory.
 *
 * /admin/google, and only the admin page links to it. The map is
 * seventy-five places I have been to and it is the whole point of Tallinn
 * Tastebuds; this is the other eleven hundred, out of Google's export, with
 * Google's ratings and Google's opening hours on them. Being on this page is
 * not a recommendation and the page says so in its first paragraph, which is
 * the entire reason it is kept apart from the map rather than folded into it.
 *
 * WHAT IT DOES
 *
 * One request to /api/admin/venues, which answers the owner with the whole
 * roll — this page is /admin/google and nobody else's, see
 * functions/api/_admin.js — and everything after that happens in the browser: a
 * search, four narrowing controls, three orders, and a map beside the list with
 * a dot for every match. See functions/api/venues.js for why the filtering is
 * this side and not in a WHERE clause — briefly, the map needs every matching
 * pin whatever the filter says, and "open now" is a question about a week of
 * opening hours rather than something SQL can answer.
 *
 * And a second tab, the week's Top 100: one request to /api/admin/top100, the
 * first time the tab is shown, for the hundred highest in the week's ranking
 * with where each stood the week before, drawn as a numbered list with an
 * arrow per row. Asking for it is what makes the week's ranking —
 * functions/api/_rank.js — so the tab is current whenever it is looked at,
 * and the directory's printed positions are as old as the last week it was.
 *
 * And a third, Growth: one request to /api/admin/growth, the first time the
 * tab is pressed, for every place Google has answered about twice — where its
 * review count started, the last two answers, what it gathers in a month and
 * what places its size usually do — drawn as a table that is filtered and
 * sorted here, with a row that opens onto the place's line. Nothing in it is
 * kept: the route reads the history each time, so the table is as new as
 * Google's last answer.
 *
 * Plain browser JavaScript, no modules, no build step, same as every other
 * file in assets/. It shares the tokens, the card, the eyebrow, the search
 * field and the price gauge with assets/styles.css and adds only what a
 * directory has in assets/venues.css.
 *
 * NOTHING HERE IS ENGLISH BY ACCIDENT
 *
 * Google files these places in English — "Sushi Restaurant", "Mon 11:00-22:00"
 * — and none of that reaches the page. The endpoint turns the category into
 * cuisine ids that data/cuisines.json and data/taxonomy.json say in ten
 * languages, and the week into seven days with the day names taken off, so
 * what arrives is "11:00-22:00" and an index. The three things left as Google
 * wrote them are the times, which are digits and a hyphen, and the name of the
 * restaurant and its street, which is what you would say to a taxi driver.
 */
(function () {
  'use strict';

  var DEFAULT_LANG = 'en';
  /* The words, one language at a time: the list of languages, then the one
     this reader is in — data/lang/index.json and data/lang/<code>.json,
     written by tools/languages.mjs out of data/ui.json, which is eleven languages
     of every string the site has, 220 KB on the wire against the 25 or 30 of
     the one anybody is reading in. **One language at a time** under
     **Languages** in docs/handbook.md. */
  var LANGS_URL = '/data/lang/index.json';
  var LANG_URL = '/data/lang/';
  var LANG_KEY = 'ttb.lang';

  /* The two styles the site has, the key they are stored under and the one it
     opens on — the same names and the same default as assets/app.js, which is
     where they are actually chosen. There is no swatch on this page. */
  var STYLES = ['red', 'green', 'blue', 'plum'];
  var DEFAULT_STYLE = 'red';
  var STYLE_KEY = 'ttb.style';

  var API = '/api/admin/venues';
  /* The week's top hundred and how each place moved — functions/api/admin/
     top100.js, which also makes the week's ranking the first time it is asked
     in a new week. Asked for the first time the tab is shown, as Growth is,
     and not on every load of the page: until 2026-12-02 it went out beside
     the roll, and every load or refresh of the directory read the hundred and
     their week before — about fourteen hundred rows — for a tab that was
     mostly never opened. The cost of the change is that a week's ranking is
     made because the owner pressed Top 100, not because they opened the
     page, so the positions printed on the directory's cards are as old as
     the last week the tab was looked at. The order of the cards is this
     file's own arithmetic either way. */
  var TOP_API = '/api/admin/top100';
  /* How each place's review count has moved — functions/api/admin/growth.js.
     Asked for when the tab is first pressed rather than beside the roll: it
     reads the whole history, and most openings of this page are for the
     directory. */
  var GROWTH_API = '/api/admin/growth';
  /* What the Growth tab can be narrowed to and ordered by. The verdicts are
     the route's own words for a row; 'all' is none of them. */
  var GROWTH_FILTERS = ['all', 'ahead', 'pace', 'behind', 'check'];
  var GROWTH_SORTS = ['ahead', 'behind', 'month', 'gained', 'rank'];

  /* How many cards are built at once. Seven hundred articles is a second of
     layout on a phone and a scrollbar nobody can aim with, so the list grows a
     screenful at a time — and the map is what shows the whole match anyway. */
  var PAGE = 24;

  /* Monday first, which is how the endpoint numbers the week and how this city
     counts one. Used only to read the browser's own idea of the weekday. */
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  /* One "HH:MM-HH:MM" out of a day of Google's week. See spansOf(). */
  var SPAN = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/;

  /* The ratings worth offering. Four fifths of the export is 4.0 or better and
     more than half is 4.5 or better, so anything under 3.5 would be a filter
     that never removes anything. */
  var RATINGS = [4.5, 4.0, 3.5];

  /* Google's "$" to "$$$$" as the map's band of four, which is what the
     endpoint converts them to. There is no half step here: the map's own gauge
     can draw one because a hand-written band lands on 2.5, and Google's never
     does. */
  var PRICES = [1, 2, 3, 4];

  var SORTS = ['best', 'rating', 'reviews'];

  /* How many reviews a place needs before its own rating counts for half of
     its place in the "best overall" order — see weigh(). A hundred is under
     the export's median of 237, so most of the roll is judged on its own
     number, and a place with thirty reviews, however many stars, cannot
     stand above one with three thousand. */
  var PRIOR = 100;

  /* Where the map opens before anything has been drawn on it: the middle of
     Tallinn, wide enough to hold the whole export. Same point functions/api/
     _lib.js calls the city. */
  var CENTRE = [59.437, 24.7536];
  var ZOOM = 12;

  var state = {
    ui: {},            // one language's strings; see loadWords()
    lang: DEFAULT_LANG,
    /* id -> the label object for one cuisine, in every language. Two files
       feed it and they are deliberately disjoint: data/taxonomy.json already
       says asian, vegan, bakery, coffee, pub and fine-dining for the map's own
       chips, and data/cuisines.json carries the thirty-nine the export needs
       on top of those. Copying the six into the second file would be six
       translations to keep in step with another six. */
    labels: {},
    all: [],        // every venue the endpoint answered with
    shown: [],      // the ones matching the filters, in the chosen order
    pages: 1,       // how many screenfuls of cards are built
    selected: '',   // the venue whose card and dot are lit
    tab: 'all',     // 'all', the directory; 'top', the week's hundred; 'growth'
    top: undefined, // what TOP_API answered: undefined until the tab is shown,
                    // null while it is asked, false when the asking failed
    /* The Growth tab: undefined until it is first pressed, null while the
       answer is on its way, false when it did not come, and the answer. */
    growth: undefined,
    growthFilter: 'all',
    growthTop: false,   // only the places in Google's top hundred
    growthQ: '',        // what is typed into the tab's field, narrowing by name
    growthSort: 'ahead',
    growthOpen: '',     // the place whose row is opened onto its line

    q: '',
    open: false,
    cuisine: '',
    rating: 0,
    price: 0,
    sort: 'best'
  };

  var dom = {};
  /* Built once the language is known and read by the cuisine picker, which
     puts its words in order. Estonian files õ after w, and a page that sorted
     its own filter list the browser's way would be the one thing on it not in
     the reader's alphabet. */
  var collator = null;
  var map = null;
  var dots = null;        // the layer holding one circle per match
  var byPlace = {};       // place id -> its circle, for lighting one up
  var searchTimer = null;

  /* --------------------------------------------------------------- helpers */

  function $(id) { return document.getElementById(id); }

  function el(tag, props, kids) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'className') node.className = v;
        else if (k === 'textContent') node.textContent = v;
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

  function storeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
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

  /* One cuisine in the reading language. Never the id: a chip reading
     "middle-eastern" at somebody is the failure this whole arrangement exists
     to avoid, so an id with no label is dropped by the callers instead. */
  function label(id) {
    var row = state.labels[id];
    if (!row) return '';
    return row[state.lang] || row[DEFAULT_LANG] || '';
  }

  function getJSON(url) {
    return fetch(url, { headers: { accept: 'application/json' } }).then(function (res) {
      if (!res.ok) throw new Error(url + ': ' + res.status);
      return res.json();
    });
  }

  /* One language's strings and every language's own name for itself — see
     LANGS_URL. The language is picked out of the index the way every page
     picks it, pickLanguage(), and only then is its file asked for; t() holds
     that one pack and falls back to nothing but the key, which is safe
     because the validator holds every language to the same set of keys. */
  function loadWords() {
    return getJSON(LANGS_URL).then(function (names) {
      var lang = pickLanguage(Object.keys(names).sort());
      return getJSON(LANG_URL + lang + '.json').then(function (pack) {
        return { lang: lang, ui: pack.ui, names: names };
      });
    });
  }

  /* Same folding as the map's search and the lists picker's, for the same
     reason: nobody types Põhjala with the tilde or Šašlõkk with the caron. */
  function fold(value) {
    var out = String(value == null ? '' : value).toLowerCase();
    try { out = out.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* older engine */ }
    return out.replace(/[\u0131\u0130]/g, 'i').replace(/\u00f8/g, 'o').replace(/\u00df/g, 'ss');
  }

  function number(n) {
    try { return Number(n).toLocaleString(state.lang); } catch (e) { return String(n); }
  }

  /* One decimal, always, so a column of ratings lines up and 4 does not sit
     next to 4.6 looking like a different kind of number. */
  function score(n) {
    try {
      return Number(n).toLocaleString(state.lang, {
        minimumFractionDigits: 1, maximumFractionDigits: 1
      });
    } catch (e) { return String(n); }
  }

  /* ------------------------------------------------------- look and feel */

  /* The style the site is wearing. The map has the swatches and writes the
     choice to localStorage; this page reads it, exactly as the lists and pass
     pages do — walking from the map to the directory should not feel like
     leaving. Everything drawn here is built out of the tokens every style
     restates, so this one attribute is the whole of it. */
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

  function pickLanguage(langs) {
    var fromUrl = new URLSearchParams(window.location.search).get('lang');
    if (fromUrl && langs.indexOf(fromUrl) !== -1) return fromUrl;
    var stored = storeGet(LANG_KEY);
    if (stored && langs.indexOf(stored) !== -1) return stored;
    var prefs = navigator.languages || [navigator.language || ''];
    for (var i = 0; i < prefs.length; i++) {
      var base = String(prefs[i]).toLowerCase().split('-')[0];
      if (langs.indexOf(base) !== -1) return base;
    }
    return langs.indexOf(DEFAULT_LANG) !== -1 ? DEFAULT_LANG : langs[0];
  }

  function applyStaticStrings() {
    document.documentElement.lang = state.lang;
    var each = function (attr, apply) {
      var nodes = document.querySelectorAll('[' + attr + ']');
      for (var i = 0; i < nodes.length; i++) apply(nodes[i], nodes[i].getAttribute(attr));
    };
    each('data-i18n', function (n, k) { n.textContent = t(k); });
    each('data-i18n-aria-label', function (n, k) { n.setAttribute('aria-label', t(k)); });
    each('data-i18n-placeholder', function (n, k) { n.setAttribute('placeholder', t(k)); });
  }

  /* ------------------------------------------------------------- the clock
   * "Open now" is asked of Tallinn's clock and not the reader's. Somebody
   * looking this up from Lisbon at nine in the evening is asking what is open
   * in Tallinn, where it is eleven, and answering in their own timezone would
   * be wrong in the one way they could not spot.
   *
   * Same reading assets/app.js takes for story windows: Intl knows the offset
   * in force today, whatever the reader's own machine is set to.
   *
   * The fallback, for a browser built without tzdata, is that reader's own
   * clock — not Estonia's rule written out a second time. The two disagree by
   * an hour or two for somebody abroad, and they do not disagree at all for
   * anybody standing in the city this page is a directory of, which is who is
   * asking what is open now.
   */
  function tallinnClock() {
    var now = new Date();
    try {
      var parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Tallinn', hour12: false,
        weekday: 'short', hour: '2-digit', minute: '2-digit'
      }).formatToParts(now);
      var f = {};
      for (var i = 0; i < parts.length; i++) f[parts[i].type] = parts[i].value;
      var day = DAYS.indexOf(f.weekday);
      if (day !== -1) {
        return { day: day, minute: (Number(f.hour) % 24) * 60 + Number(f.minute) };
      }
    } catch (e) { /* no tzdata in this browser's build */ }

    /* getDay() counts from Sunday and the endpoint's weeks start on Monday. */
    return {
      day: (now.getDay() + 6) % 7,
      minute: now.getHours() * 60 + now.getMinutes()
    };
  }

  function clockOf(minutes) {
    var h = Math.floor(minutes / 60) % 24;
    var m = minutes % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /* One day of Google's week as minutes past midnight.
   *
   * The endpoint sends the times exactly as Google wrote them — "11:00-22:00",
   * or "12:00-15:00, 17:00-22:00" where a kitchen shuts in the afternoon —
   * because that is what the map's own card for one of these places prints,
   * and one parser of that column is enough for the whole site. Turning a day
   * into numbers is what "open now" needs and it is four lines, so it happens
   * here rather than being a second shape sent down the wire.
   *
   * A pair whose close is earlier than its open runs past midnight: "14:00-
   * 04:00" comes back as [840, 240], and 683 of the week-days in the export
   * do that, most of them by closing at 00:00.
   */
  function spansOf(day) {
    var out = [];
    if (!day) return out;
    var chunks = String(day).split(',');
    for (var i = 0; i < chunks.length; i++) {
      var at = SPAN.exec(chunks[i]);
      if (at) out.push([Number(at[1]) * 60 + Number(at[2]), Number(at[3]) * 60 + Number(at[4])]);
    }
    return out;
  }

  /* Where a place stands right now, or null when Google gave no hours at all —
   * seventy-seven of them did not, and "we do not know" is a different sentence
   * from "shut", so the two are kept apart all the way to the card. An empty
   * week is how the endpoint says the first; a null day inside one is how it
   * says the place does not open that day.
   *
   * `at` is the minute that matters: when it is open, the one it shuts; when
   * it is shut, the next one it opens today, or null if that is tomorrow.
   */
  function opening(venue, clock) {
    if (!venue.hours) return null;

    var today = spansOf(venue.hours[clock.day]);
    var i;
    for (i = 0; i < today.length; i++) {
      var from = today[i][0], to = today[i][1];
      if (to > from ? (clock.minute >= from && clock.minute < to) : (to < from && clock.minute >= from)) {
        return { open: true, at: to };
      }
    }

    /* The other half of the same case: at two in the morning the place that is
       open is the one that opened yesterday evening. */
    var last = spansOf(venue.hours[(clock.day + 6) % 7]);
    for (i = 0; i < last.length; i++) {
      if (last[i][1] < last[i][0] && clock.minute < last[i][1]) {
        return { open: true, at: last[i][1] };
      }
    }

    var next = null;
    for (i = 0; i < today.length; i++) {
      if (today[i][0] > clock.minute && (next === null || today[i][0] < next)) next = today[i][0];
    }
    return { open: false, at: next };
  }

  function openingLine(venue, clock) {
    var now = opening(venue, clock);
    if (!now) return { text: t('venuesHoursUnknown'), open: false, known: false };
    if (now.open) return { text: t('venuesOpenUntil', { time: clockOf(now.at) }), open: true, known: true };
    if (now.at !== null) return { text: t('venuesOpensAt', { time: clockOf(now.at) }), open: false, known: true };
    return { text: t('venuesShutToday'), open: false, known: true };
  }

  /* ------------------------------------------------------------- the URL
   * What the page is showing, in the address bar, so a filtered directory can
   * be sent to somebody. Same idea as the map's ?type= and ?spot=, and the
   * same rule: only what somebody else could use. Which card is open is not in
   * here — it is a place on a list, not a page of its own.
   */
  function readUrl() {
    var p = new URLSearchParams(window.location.search);
    state.q = p.get('q') || '';
    state.open = p.get('open') === '1';
    state.cuisine = p.get('cuisine') || '';
    /* Both checked against the list of what the control can actually hold
       rather than against a range: a ?price=2.5 that passed a range test would
       match no venue and leave the select showing something it is not. */
    var rating = Number(p.get('rating'));
    state.rating = RATINGS.indexOf(rating) !== -1 ? rating : 0;
    var price = Number(p.get('price'));
    state.price = PRICES.indexOf(price) !== -1 ? price : 0;
    var sort = p.get('sort');
    state.sort = SORTS.indexOf(sort) !== -1 ? sort : 'best';
    var tab = p.get('tab');
    state.tab = tab === 'top' || tab === 'growth' ? tab : 'all';
  }

  function writeUrl() {
    var p = new URLSearchParams(window.location.search);
    var set = function (key, value) {
      if (value) p.set(key, String(value));
      else p.delete(key);
    };
    set('q', state.q);
    set('open', state.open ? '1' : '');
    set('cuisine', state.cuisine);
    set('rating', state.rating || '');
    set('price', state.price || '');
    set('sort', state.sort === 'best' ? '' : state.sort);
    set('tab', state.tab === 'all' ? '' : state.tab);

    var query = p.toString();
    try {
      window.history.replaceState(
        null, '', window.location.pathname + (query ? '?' + query : '')
      );
    } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------ narrowing */

  function haystack(venue) {
    if (venue.hay === undefined) {
      var words = [venue.name, venue.address || ''];
      /* The cuisines in the reading language too, so searching "jaapani"
         finds the sushi places an Estonian reader would never have typed
         "japanese" to reach. Kept on the row once built: there is no language
         switch on this page — boot picks one and nothing changes it — so this
         can never go stale under a reader. */
      for (var i = 0; i < venue.kitchens.length; i++) words.push(label(venue.kitchens[i]));
      venue.hay = fold(words.join(' '));
    }
    return venue.hay;
  }

  function matches(venue, needle, clock) {
    if (state.cuisine && venue.kitchens.indexOf(state.cuisine) === -1) return false;
    if (state.rating && !(venue.rating >= state.rating)) return false;
    if (state.price && venue.price !== state.price) return false;
    if (state.open) {
      /* A place Google says is temporarily closed is not open now whatever its
         week says, and one with no hours at all is not something to promise. */
      if (venue.closed) return false;
      var now = opening(venue, clock);
      if (!now || !now.open) return false;
    }
    if (needle && haystack(venue).indexOf(needle) === -1) return false;
    return true;
  }

  /* The score "best overall" orders by, written onto every row once the roll
     has landed.

     Google's rating alone is a poor first page. Nineteen rows in the export
     are a flat 5.0 and none of them has more than a hundred and fifty
     reviews; sorted by the number, a tea shop with thirty-four sits above a
     restaurant that four thousand people rated 4.8, and the tie-break on
     review count never gets a say because the ratings are not tied. That
     order is still offered — it is Google's number, plainly — but it is not
     the one the page opens on.

     This is the Bayesian average, the same arithmetic IMDb's top list uses:
     each rating is pulled towards the whole roll's mean by a weight that
     fades as the review count grows.

         (n / (n + PRIOR)) * rating  +  (PRIOR / (n + PRIOR)) * mean

     With PRIOR at a hundred, thirty reviews at 5.0 comes out about 4.53 —
     the top half, not the top — and 4.8 from six thousand stays 4.79. The
     mean is the roll's own, weighted by review count, so it tracks the next
     export rather than being a constant that was true the year it was typed.
     Nothing on a card prints the score: the rating and the count shown are
     Google's, and this only decides who is above whom. */
  function weigh(list) {
    var stars = 0, votes = 0;
    list.forEach(function (venue) {
      if (typeof venue.rating !== 'number' || typeof venue.reviews !== 'number') return;
      stars += venue.rating * venue.reviews;
      votes += venue.reviews;
    });
    var mean = votes ? stars / votes : 0;
    list.forEach(function (venue) {
      var n = typeof venue.reviews === 'number' ? venue.reviews : 0;
      var rating = typeof venue.rating === 'number' ? venue.rating : mean;
      venue.best = (n * rating + PRIOR * mean) / (n + PRIOR);
    });
  }

  /* The three orders the page offers, by the name the control uses. state.sort
     can only ever hold one of them: readUrl() checks what arrives in the
     address bar and the select holds nothing else.

     There used to be five. A–Z went because nobody scans eleven hundred
     places by name — somebody who knows the name types it into the search —
     and nearest-first went with the permission prompt it needed, the reverting
     it did when the prompt was refused, and the distance under every address.
     The three left are all readings of the two numbers on the card. */
  var ORDERS = {
    best: function (a, b) { return (b.best || 0) - (a.best || 0) || (b.reviews || 0) - (a.reviews || 0); },
    /* Reviews break the tie, because a lone five-star rating and four hundred
       of them are not the same claim. */
    rating: function (a, b) { return (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0); },
    reviews: function (a, b) { return (b.reviews || 0) - (a.reviews || 0); }
  };

  function order(list) {
    var by = ORDERS[state.sort];
    /* Whatever the order, somewhere shut for good goes to the bottom of it. It
       stays in the list because a directory that quietly dropped sixty-five
       places would have somebody walking to one to find out, but it is never
       the first thing anybody is offered. */
    return list.sort(function (a, b) {
      if (!a.closed !== !b.closed) return a.closed ? 1 : -1;
      return by(a, b);
    });
  }

  function narrow() {
    var needle = fold(state.q).trim();
    var clock = tallinnClock();

    state.shown = state.all.filter(function (venue) { return matches(venue, needle, clock); });
    order(state.shown);
    state.pages = 1;
  }

  /* ------------------------------------------------------------- the cards */

  /* Four slots, always four, the filled ones in the accent. The map's gauge in
     assets/app.js can light half a slot because a hand-written price band
     lands on 2.5; Google's never does — "$" to "$$$$" is four whole steps — so
     this one has two states rather than three. Same markup and the same
     .price rules in assets/styles.css draw it. */
  function priceGauge(band) {
    var wrap = el('span', {
      className: 'price', role: 'img', 'aria-label': t('priceOf', { n: number(band) })
    });
    for (var i = 1; i <= 4; i++) {
      wrap.appendChild(el('i', { className: i <= band ? 'on' : null, textContent: '€' }));
    }
    return wrap;
  }

  /* Google's own page for a place, built from the key rather than carried in
     the answer. The export has a maps_url column and it is deliberately not
     sent: it is forty kilobytes of the roll, and this is the documented Google
     Maps URL for exactly the same place — the key is what identifies it, and
     the name is only there so the tab has a title before Google resolves it. */
  function mapsUrl(venue) {
    return 'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(venue.name) + '&query_place_id=' + encodeURIComponent(venue.id);
  }

  /* The route to it, by the same key — and the destination beside the key
     is the name and the street, not the coordinates. It was the coordinates
     for a while, and Google Maps on a phone labelled the end of the route
     "Dropped pin" with the key sitting right there in the address: the
     string is what it draws, the key only decides which listing the string
     means. directionsUrl() in assets/app.js sends the same shape from the
     map, and says so at more length. */
  function directionsUrl(venue) {
    return 'https://www.google.com/maps/dir/?api=1&destination=' +
      encodeURIComponent(venue.address ? venue.name + ', ' + venue.address : venue.name) +
      '&destination_place_id=' + encodeURIComponent(venue.id);
  }

  /* A link off the card to somebody else's site or to Google's. Everything
     built with this leaves the page, so all of it opens in a new tab; the two
     links that do not — the phone number and the door to the map — are built
     where they are used. */
  function outLink(venue, key, href, event, className) {
    return TTBTrack.click(el('a', {
      className: 'venue-link' + (className ? ' ' + className : ''),
      href: href,
      target: '_blank',
      rel: 'noopener',
      textContent: t(key)
    }), event, { venue: venue.name });
  }

  function card(venue, clock) {
    var node = el('article', {
      className: 'venue card' + (venue.closed ? ' is-closed' : '') +
        (state.selected === venue.id ? ' is-lit' : ''),
      'data-id': venue.id
    });

    /* The name is a button and not a heading with a link in it: pressing it
       lights this place on the map beside the list, which is a thing that
       happens on this page rather than somewhere to go. */
    /* The glyph for what this place is, in front of its name — the same pin
       its dot is tinted after and the same one the map draws for it when a
       list puts it on the screen. aria-hidden: the two words under the name
       already say the kind, in the reader's own language, and a screen
       reader announcing "cocktail" before every bar on a page of bars is a
       decoration read aloud. */
    var kind = TTBPins.forKinds(venue.kitchens);
    node.appendChild(el('h2', { className: 'venue-name' }, [
      el('button', {
        type: 'button',
        className: 'venue-pick',
        'aria-label': t('openPlace', { name: venue.name })
      }, [
        TTBPins.paint(el('span', { className: 'venue-glyph', 'aria-hidden': 'true' }), kind),
        el('span', { textContent: venue.name })
      ])
    ]));

    var facts = el('p', { className: 'venue-facts' });
    /* Where Google's two numbers put this place among all of them. Not worked
       out here: ranked() in tools/googlevenues.mjs writes it into a column and
       /api/venues sends it, on the same arithmetic and the same PRIOR as
       weigh() above — and functions/api/_rank.js renumbers it once a week
       from the numbers the table holds — so under "Best overall" the cards
       count 1, 2, 3 down the screen, and under "Highest rated" they
       deliberately do not.

       First on the row, because it is the only number on a card that is about
       the whole city rather than about this place. The total is the roll that
       actually arrived rather than a constant somebody would have to edit
       after every refresh, and the sentence saying whose numbers these are
       goes in the title, the way .venue-score beside it hands over Google's
       rating. */
    if (typeof venue.rank === 'number') {
      facts.appendChild(el('span', {
        className: 'venue-rank',
        title: t('venuesRankTitle', {
          n: number(venue.rank),
          total: number(state.all.length)
        }),
        textContent: t('venuesRank', { n: number(venue.rank) })
      }));
    }
    if (typeof venue.rating === 'number') {
      facts.appendChild(el('span', {
        className: 'venue-score',
        title: t('venuesRated', { n: score(venue.rating) }),
        textContent: score(venue.rating)
      }));
      facts.appendChild(el('span', { className: 'venue-star', 'aria-hidden': 'true', textContent: '★' }));
    }
    if (typeof venue.reviews === 'number') {
      facts.appendChild(el('span', {
        className: 'venue-reviews',
        textContent: venue.reviews === 1
          ? t('venuesReviewsOne')
          : t('venuesReviews', { n: number(venue.reviews) })
      }));
    }
    if (venue.price) facts.appendChild(priceGauge(venue.price));
    if (facts.firstChild) node.appendChild(facts);

    var ids = venue.kitchens.slice();
    /* Whatever is being filtered by goes first. Only two of these fit on a
       phone without wrapping, and they arrive in the order /api/venues sends
       them — what Google's own category and cuisine say about the place before
       what its tag list adds, most exact word first within each — which means
       picking Beer/pub could hand back a card reading "Burgers · American".
       True, and it looks like a mistake. A card should always say why it is in
       the list. */
    if (state.cuisine) {
      var at = ids.indexOf(state.cuisine);
      if (at > 0) ids.unshift(ids.splice(at, 1)[0]);
    }
    var kitchens = ids.map(label).filter(Boolean);
    if (kitchens.length) {
      node.appendChild(el('p', {
        className: 'venue-kitchens',
        textContent: kitchens.slice(0, 2).join(' · ')
      }));
    }

    var when = openingLine(venue, clock);
    node.appendChild(el('p', {
      className: 'venue-when' + (when.open ? ' is-open' : '') + (when.known ? '' : ' is-unknown'),
      textContent: venue.closed ? t('venuesShutFor') : when.text
    }));

    if (venue.address) {
      node.appendChild(el('p', { className: 'venue-where' }, [venue.address]));
    }

    var links = el('p', { className: 'venue-links' });
    /* The one row that is not Google's: sixty of these are places on my
       map, and this is the door to the write-up. First in the row because it
       is the only thing on this page that carries an opinion. */
    if (venue.mapId) {
      links.appendChild(TTBTrack.click(el('a', {
        className: 'venue-link venue-mine',
        href: '/?spot=' + encodeURIComponent(venue.mapId),
        textContent: t('venuesOnMap')
      }), 'place_link', { place: venue.name, map: 'mine' }));
    }
    if (venue.phone) {
      links.appendChild(TTBTrack.click(el('a', {
        className: 'venue-link',
        /* A tel: href is what makes a phone dial rather than navigate, and it
           wants the digits without the spaces the export writes them with.
           Not a new tab: it is not a page, and a browser handed one leaves an
           empty tab behind on the way to the dialler. */
        href: 'tel:' + venue.phone.replace(/[^+0-9]/g, ''),
        textContent: t('call')
      }), 'venue_call', { venue: venue.name }));
    }
    if (venue.website) links.appendChild(outLink(venue, 'website', venue.website, 'venue_website'));
    if (typeof venue.lat === 'number') {
      links.appendChild(outLink(venue, 'directions', directionsUrl(venue), 'venue_directions'));
    }
    links.appendChild(outLink(venue, 'venuesMaps', mapsUrl(venue), 'venue_google', 'venue-google'));
    node.appendChild(links);

    return node;
  }

  function renderList() {
    var clock = tallinnClock();
    var upto = Math.min(state.shown.length, state.pages * PAGE);

    clear(dom.list);
    for (var i = 0; i < upto; i++) dom.list.appendChild(card(state.shown[i], clock));

    dom.count.textContent = state.shown.length === 0
      ? (state.q ? t('searchNone', { q: state.q }) : t('noResults'))
      : state.shown.length === 1 ? t('listCountOne') : t('listCount', { n: number(state.shown.length) });

    dom.more.hidden = upto >= state.shown.length;
    dom.clear.hidden = !(state.q || state.open || state.cuisine || state.rating || state.price);
  }

  /* --------------------------------------------------------------- the map */

  /* A dot per match rather than a pin per match. Eleven hundred of the map's
     own markers is eleven hundred elements and a page that stops scrolling;
     circles on the canvas renderer are one path each and the whole export
     draws in a frame. They are not the map's pins for the same reason the page
     is not the map: nothing on it has been visited.

     Which is also why the kind is said in the fill and not in a glyph. Every
     other place on this site that draws a Google row draws its pin — a cup
     for a café, a croissant for a bakery, see "The pins" in docs/handbook.md — and
     eleven hundred of those would be eleven hundred elements again, which is
     the one thing this page was written to avoid. The tone carries as much of
     it as a five-pixel circle can: three colours for the five kinds, so the
     drinking half of the city is visibly a different colour from the eating
     half before anything has been read. The card beside it draws the glyph
     itself, at a size where a glyph works. */
  function paintDots() {
    if (!map || !dots) return;

    dots.clearLayers();
    byPlace = {};

    var css = getComputedStyle(document.documentElement);
    var accent = css.getPropertyValue('--accent').trim() || '#a81e28';
    var muted = css.getPropertyValue('--muted').trim() || '#6f6654';
    var paper = css.getPropertyValue('--paper').trim() || '#fbf8f1';

    /* The three tones, read once for the whole pass rather than once per
       dot: a computed style is a layout question and there are eleven
       hundred of these. A style switch repaints, so they are never stale. */
    var tones = {};
    TTBPins.TONES.forEach(function (id) {
      tones[id] = css.getPropertyValue('--pin-' + id).trim() || accent;
    });

    var bounds = [];
    state.shown.forEach(function (venue) {
      if (typeof venue.lat !== 'number' || typeof venue.lng !== 'number') return;
      var lit = state.selected === venue.id;
      var dot = window.L.circleMarker([venue.lat, venue.lng], {
        radius: lit ? 9 : 5,
        color: paper,
        weight: lit ? 2.5 : 1.5,
        fillColor: venue.closed ? muted : tones[TTBPins.toneOf(TTBPins.forKinds(venue.kitchens))],
        fillOpacity: venue.closed ? 0.5 : 0.9
      });
      dot.on('click', function () { select(venue.id, false); });
      /* A text node: Leaflet writes a string tooltip as HTML, and this is
         Google's name for the place, not ours. tooltipFor() in app.js. */
      dot.bindTooltip(document.createTextNode(venue.name), { direction: 'top', offset: [0, -6] });
      dot.addTo(dots);
      byPlace[venue.id] = dot;
      bounds.push([venue.lat, venue.lng]);
    });

    return bounds;
  }

  /* Redrawn and refitted: what a filter change does to the map. Kept apart
     from paintDots because selecting a place redraws the dots and must not
     move the view out from under the person who pressed one. */
  function refitMap() {
    var bounds = paintDots();
    if (!bounds || !bounds.length) return;
    map.fitBounds(bounds, { padding: [28, 28], maxZoom: 16, animate: false });
  }

  function drawMap() {
    if (map || !window.L || !window.TTBBasemap) return;

    /* preferCanvas is the whole reason eleven hundred dots is a frame rather
       than a stall: without it Leaflet gives each circle its own SVG path in
       the document. Everything else here is Leaflet's own default. */
    map = window.L.map('venues-map', { preferCanvas: true }).setView(CENTRE, ZOOM);

    window.TTBBasemap
      .layer(window.L, { dark: getComputedStyle(document.documentElement).colorScheme === 'dark' })
      .addTo(map);

    dots = window.L.layerGroup().addTo(map);
  }

  /* ---------------------------------------------- the numbers kept current
   * A card pressed here is a Google place somebody is reading the numbers
   * of, which is the moment functions/api/_refresh.js asks Google whether its
   * rating, reviews and week still hold — the same moment an open on the map
   * is. So the site is told, through the route every press goes to, as a
   * `venue` rather than a `place`: only the owner can open this page, and
   * while a press here counted as an open, the owner's own look through
   * Google's list sat on /admin/stats beside the city's opens on the map.
   * functions/api/stats.js says what a `venue` is.
   *
   * Once per venue per load — `asked` — because pressing a card lights it and
   * pressing it again puts it out. Nothing waits on the answer and the page
   * draws the same either way. */
  var asked = {};

  function askRefresh(id) {
    if (asked[id]) return;
    asked[id] = true;
    fetch('/api/stats', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'venue', id: id })
    }).catch(function () { /* the numbers wait for the next open, the card still opened */ });
  }

  /* ------------------------------------------------------------ selecting */

  /* One place lit in both halves at once. `fromList` says which half was
     pressed, because the other is the one that has to move: a card press pans
     the map, a dot press scrolls the list — and doing both would fight
     whichever the person is actually looking at. */
  function select(id, fromList) {
    state.selected = state.selected === id ? '' : id;
    if (state.selected) {
      for (var n = 0; n < state.shown.length; n++) {
        if (state.shown[n].id === id) {
          TTBTrack.event('venue_select', { venue: state.shown[n].name, from: fromList ? 'list' : 'map' });
          break;
        }
      }
      askRefresh(id);
    }

    /* A dot can be pressed for a place whose card has not been built yet: the
       list grows a screenful at a time and the map has always shown the whole
       match. Grow it until the card exists rather than scrolling to nothing. */
    if (state.selected && !fromList) {
      var at = -1;
      for (var i = 0; i < state.shown.length; i++) {
        if (state.shown[i].id === state.selected) { at = i; break; }
      }
      if (at >= 0) state.pages = Math.max(state.pages, Math.ceil((at + 1) / PAGE));
    }

    renderList();
    paintDots();

    if (!state.selected) return;

    if (fromList) {
      var dot = byPlace[state.selected];
      if (map && dot) map.setView(dot.getLatLng(), Math.max(map.getZoom(), 15), { animate: true });
    } else {
      /* On a phone the list it is being scrolled to is the half that is not on
         screen, so pressing a dot swaps them: without this the only thing a
         tap on the map does is redraw a card nobody can see. */
      if (document.body.classList.contains('venues-on-map')) showMap(false);
      var node = dom.list.querySelector('[data-id="' + state.selected + '"]');
      if (node && node.scrollIntoView) node.scrollIntoView({ block: 'nearest' });
    }
  }

  /* Under the stylesheet's breakpoint the list and the map cannot share a phone
   * screen, so one is shown at a time. The class goes on the body and the
   * stylesheet decides what it means, which keeps the width in the one file
   * that knows it.
   *
   * Revealing the map is not just a display change. Leaflet measures its
   * container when it is drawn, and this one is drawn inside a hidden column,
   * so it has always believed it was nothing by nothing — which is why the
   * fit it did at boot has to be done again the first time anybody looks at
   * it. Whatever is selected wins over the fit: somebody who pressed a card
   * and then pressed Map is asking to see that place, not the whole city.
   */
  /* How tall the pinned bar actually is, in a custom property the stylesheet
     reads. It is not a constant anywhere: five controls in eleven languages wrap
     differently, a phone scrolls them sideways into one row, and the switch
     below them is only drawn under the breakpoint. The map is the window less
     this, so guessing at it would be a map that is short on one language and
     off the bottom of the screen on another. */
  function measureBar() {
    document.documentElement.style.setProperty('--venues-bar', dom.bar.offsetHeight + 'px');
  }

  function showMap(on) {
    document.body.classList.toggle('venues-on-map', on);
    dom.seeMap.setAttribute('aria-pressed', on ? 'true' : 'false');
    dom.seeList.setAttribute('aria-pressed', on ? 'false' : 'true');
    if (!on || !map) return;

    /* Straight up under the bar, because the map is as tall as the window less
       that bar and half of it would otherwise be below the fold of the phone
       that just asked to see it. scrollIntoView would put it behind the bar
       instead, which is what the offset is subtracting. */
    var top = dom.mapWrap.getBoundingClientRect().top + window.pageYOffset - dom.bar.offsetHeight;
    window.scrollTo(0, Math.max(0, top));
    map.invalidateSize();
    var dot = state.selected ? byPlace[state.selected] : null;
    if (dot) map.setView(dot.getLatLng(), Math.max(map.getZoom(), 15), { animate: false });
    else refitMap();
  }

  /* ------------------------------------------------------ the top hundred */

  /* A day the route named — 'YYYY-MM-DD', or the ms a ranking was made at —
     in the reading language. UTC, because the route's weeks are. Without a
     year while the day is in this one: the lines it goes in are mostly about
     this week and the one before, and a year would be the longest word in
     the sentence. With one otherwise, because a bare day is read as this
     year's — from the second of December Growth's forecast is for the last
     day of the year after, and "By Dec 31" over 5,126 for a place standing
     at 1,477 read as a sum gone wrong (2026-12-02). */
  function dayOf(when) {
    var d = typeof when === 'number' ? new Date(when) : new Date(when + 'T00:00:00Z');
    var how = { day: 'numeric', month: 'short', timeZone: 'UTC' };
    if (d.getUTCFullYear() !== new Date().getUTCFullYear()) how.year = 'numeric';
    try {
      return d.toLocaleDateString(state.lang, how);
    } catch (e) { return String(when); }
  }

  /* One row of the hundred: where it stands, how far it came, its name — a
     button, like a card's, because pressing it opens the place in the
     directory with its dot lit — and Google's two numbers. The arrow is a
     glyph and the words are in the label, because an arrow needs no language
     and a screen reader needs no arrow. */
  function topRow(place) {
    var row = el('li', {
      className: 'top-row' + (place.closed ? ' is-closed' : ''),
      'data-id': place.id
    });
    row.appendChild(el('span', { className: 'top-pos', textContent: t('venuesRank', { n: number(place.rank) }) }));

    var move;
    if (!state.top.previous) {
      /* Nothing to compare against yet; the column stays so the names line up. */
      move = el('span', { className: 'top-move' });
    } else if (place.was === null) {
      move = el('span', { className: 'top-move is-new', textContent: t('venuesTopNew') });
    } else if (place.was === place.rank) {
      move = el('span', { className: 'top-move is-same', 'aria-label': t('venuesTopSame'), textContent: '—' });
    } else {
      var up = place.was > place.rank;
      var by = Math.abs(place.was - place.rank);
      move = el('span', {
        className: 'top-move ' + (up ? 'is-up' : 'is-down'),
        'aria-label': t(up ? 'venuesTopUp' : 'venuesTopDown', { n: number(by) }),
        textContent: (up ? '▲' : '▼') + number(by)
      });
    }
    row.appendChild(move);

    row.appendChild(el('button', {
      type: 'button',
      className: 'venue-pick top-name',
      'aria-label': t('openPlace', { name: place.name })
    }, [el('span', { textContent: place.name })]));

    var facts = el('span', { className: 'top-facts' });
    if (typeof place.rating === 'number') {
      facts.appendChild(el('span', { className: 'venue-score', textContent: score(place.rating) }));
      facts.appendChild(el('span', { className: 'venue-star', 'aria-hidden': 'true', textContent: '★' }));
    }
    if (typeof place.reviews === 'number') {
      facts.appendChild(el('span', {
        className: 'venue-reviews',
        textContent: place.reviews === 1 ? t('venuesReviewsOne') : t('venuesReviews', { n: number(place.reviews) })
      }));
    }
    row.appendChild(facts);
    return row;
  }

  /* The whole tab, from what TOP_API answered. Three things it can say: the
     tables are not applied, so there is no ranking to show and the line says
     so; the first ranking, which has nothing to be compared against, so the
     rows carry no arrows and the line says when the arrows start; and a week
     against the one before. */
  function renderTop() {
    /* Shown before the strings have landed — a link straight to the tab —
       there is nothing to say it in yet; boot() draws it again once there is. */
    if (state.ui.venuesTopNone === undefined) return;
    clear(dom.topList);
    var top = state.top;
    if (!top || !top.ready || !top.top) {
      dom.topLead.textContent = '';
      dom.topLine.textContent = top === null ? t('growthReading')
        : top === false ? t('loadError')
        : t('venuesTopNone');
      return;
    }
    dom.topLead.textContent = t('venuesTopLead', { total: number(top.ranked) });
    dom.topLine.textContent = top.previous
      ? t('venuesTopLine', {
        date: dayOf(top.at), moved: number(top.moved), entered: number(top.entered), next: dayOf(top.next)
      })
      : t('venuesTopFirst', { date: dayOf(top.at), next: dayOf(top.next) });
    top.top.forEach(function (place) { dom.topList.appendChild(topRow(place)); });
  }

  /* -------------------------------------------------------------- growth */

  /* A count with its sign, whole: +71, 0, −2 as the language writes it. */
  function signed(n) {
    var whole = Math.round(n);
    return (whole > 0 ? '+' : '') + number(whole);
  }

  /* The rows the chips and the order leave, out of what the route answered.
     A jump has no pace to be ordered by — its month is the leap itself — so
     under the three orders that read the pace it goes last whichever way
     they run. */
  function growthRows() {
    var q = fold(state.growthQ);
    var rows = state.growth.places.filter(function (place) {
      if (q && fold(place.name).indexOf(q) < 0) return false;
      if (state.growthFilter !== 'all' && place.verdict !== state.growthFilter) return false;
      return !state.growthTop || (place.rank !== null && place.rank <= 100);
    });
    var sort = state.growthSort;
    var key = function (place) {
      if (sort === 'gained') return -place.gained;
      if (sort === 'rank') return place.rank === null ? Infinity : place.rank;
      if (place.verdict === 'check') return Infinity;
      if (sort === 'month') return -place.month;
      return sort === 'behind' ? place.ratio : -place.ratio;
    };
    return rows.sort(function (a, b) { return key(a) - key(b) || a.name.localeCompare(b.name); });
  }

  /* A count over the day it was Google's answer, or a dash where the place
     has no such point. */
  function growthPoint(point) {
    if (!point) return el('td', { className: 'growth-none', textContent: '–' });
    return el('td', {}, [number(point.n), el('span', { className: 'growth-day', textContent: dayOf(point.at) })]);
  }

  /* The verdict as a word, with an arrow where there is a direction: an
     arrow needs no language, and the word is what a screen reader says. */
  function growthVerdict(verdict) {
    var word = verdict === 'ahead' ? t('growthIsAhead')
      : verdict === 'behind' ? t('growthIsBehind')
      : verdict === 'check' ? t('growthIsCheck')
      : t('growthIsPace');
    var arrow = verdict === 'ahead' ? '▲ ' : verdict === 'behind' ? '▼ ' : '';
    return el('td', {
      className: 'growth-verdict' + (verdict === 'ahead' || verdict === 'check' ? ' is-up' : ''),
      textContent: arrow + word
    });
  }

  /* One place: its rank, its name — a button, because pressing it opens the
     row onto the place's line — and the nine numbers. */
  function growthRow(place) {
    var open = state.growthOpen === place.id;
    var check = place.verdict === 'check';
    return el('tr', { 'data-id': place.id }, [
      el('td', {
        className: place.rank === null ? 'growth-none' : 'growth-rank',
        textContent: place.rank === null ? '–' : t('venuesRank', { n: number(place.rank) })
      }),
      el('th', { scope: 'row' }, [el('button', {
        type: 'button',
        className: 'growth-name',
        'aria-expanded': open ? 'true' : 'false',
        textContent: place.name
      })]),
      growthPoint(place.first),
      growthPoint(place.prev),
      growthPoint(place.last),
      el('td', { textContent: signed(place.gained) }),
      el('td', { textContent: signed(place.month) }),
      el('td', { textContent: number(Math.round(place.usual)) }),
      el('td', { textContent: check ? '' : place.ratio.toFixed(1) + '×' }),
      growthVerdict(place.verdict),
      el('td', {
        className: place.forecast === null ? 'growth-none' : null,
        textContent: place.forecast === null ? '–' : number(place.forecast)
      })
    ]);
  }

  /* The place's line: every answer as a dot, the count over the first and
     the last of them, and this month's pace carried to the forecast's day as
     a dashed line ending in a hollow dot — hollow because nobody has counted
     it. A function of the row and nothing else, sized by its viewBox the way
     the chart on /insights is, whose classes these are. */
  function growthChart(place) {
    var NS = 'http://www.w3.org/2000/svg';
    var W = 340, H = 120, L = 14, R = 22, T = 22, B = 26;
    var points = place.series.map(function (p) { return { at: p[0], n: p[1] }; });
    var ahead = place.forecast === null ? null : { at: state.growth.forecastAt, n: place.forecast };
    var all = ahead ? points.concat([ahead]) : points;
    var from = all[0].at, to = all[all.length - 1].at;
    var lo = Infinity, hi = -Infinity;
    all.forEach(function (p) { lo = Math.min(lo, p.n); hi = Math.max(hi, p.n); });
    var x = function (p) { return L + (to > from ? (p.at - from) / (to - from) : 0) * (W - L - R); };
    var y = function (p) { return H - B - (hi > lo ? (p.n - lo) / (hi - lo) : 0.5) * (H - T - B); };
    var path = function (list) {
      return list.map(function (p) { return x(p).toFixed(1) + ',' + y(p).toFixed(1); }).join(' ');
    };
    var node = function (tag, attrs, text) {
      var made = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { made.setAttribute(k, attrs[k]); });
      if (text !== undefined) made.textContent = text;
      return made;
    };

    var svg = node('svg', {
      'class': 'ins-chart', viewBox: '0 0 ' + W + ' ' + H, role: 'img',
      'aria-label': t('growthChartLabel', { name: place.name })
    });
    svg.appendChild(node('line', { 'class': 'ins-grid', x1: L, x2: W - R, y1: H - B, y2: H - B }));
    svg.appendChild(node('polyline', { 'class': 'ins-line', points: path(points) }));
    if (ahead) {
      svg.appendChild(node('polyline', { 'class': 'growth-ahead', points: path([points[points.length - 1], ahead]) }));
    }
    points.forEach(function (p) {
      svg.appendChild(node('circle', { 'class': 'ins-dot', cx: x(p).toFixed(1), cy: y(p).toFixed(1), r: 4 }));
    });
    if (ahead) {
      svg.appendChild(node('circle', { 'class': 'growth-hollow', cx: x(ahead).toFixed(1), cy: y(ahead).toFixed(1), r: 4 }));
    }
    /* Words on the first, the last and the forecast only: a place asked about
       every fortnight has more dots than a phone has room to label. */
    var named = [points[0], points[points.length - 1]].concat(ahead ? [ahead] : []);
    named.forEach(function (p, i) {
      var anchor = i === 0 ? 'start' : i === named.length - 1 ? 'end' : 'middle';
      var at = i === 0 ? L : i === named.length - 1 ? W - R + 12 : x(p);
      svg.appendChild(node('text', { x: at.toFixed(1), y: (y(p) - 9).toFixed(1), 'text-anchor': anchor }, number(p.n)));
      svg.appendChild(node('text', { x: at.toFixed(1), y: H - 8, 'text-anchor': anchor }, dayOf(p.at)));
    });
    return svg;
  }

  /* The row under an opened one: the line, and for a count that jumped the
     sentence saying why it has no pace. One cell as wide as the table, and
     inside it a block as wide as the screen — the stylesheet holds it to the
     left edge, so on a phone the line is whole wherever the table has slid. */
  function growthMore(place) {
    var line = el('div', { className: 'growth-line' }, [growthChart(place)]);
    line.appendChild(el('p', {
      className: 'growth-note',
      textContent: place.verdict === 'check'
        ? t('growthCheckNote')
        : t('growthChartNote', { date: dayOf(state.growth.forecastAt) })
    }));
    return el('tr', {}, [el('td', { className: 'growth-more', colspan: 11 }, [line])]);
  }

  /* A name pressed: the line goes in under its row, or comes out, and the
     line that was open elsewhere closes — in place, with every other row left
     where it is. It was renderGrowth() once, which empties the table and
     fills it again; the page is for a moment as short as its header, the
     window is carried up to fit it, and the row that was pressed is three
     screens below where the reader is left. */
  function toggleGrowth(row) {
    var was = dom.growthRows.querySelector('.growth-more');
    if (was) {
      var above = was.parentNode.previousElementSibling;
      var name = above && above.querySelector('.growth-name');
      if (name) name.setAttribute('aria-expanded', 'false');
      dom.growthRows.removeChild(was.parentNode);
    }
    if (!state.growthOpen) return;
    var place = null;
    state.growth.places.forEach(function (p) { if (p.id === state.growthOpen) place = p; });
    if (!place) return;
    row.querySelector('.growth-name').setAttribute('aria-expanded', 'true');
    dom.growthRows.insertBefore(growthMore(place), row.nextSibling);
  }

  /* The chips: the five verdicts with how many places each holds, pressed
     one at a time, and beside them the one that keeps the top hundred, which
     narrows whichever of them is pressed. */
  function growthChips() {
    var counts = state.growth.counts;
    clear(dom.growthChips);
    GROWTH_FILTERS.forEach(function (kind) {
      var n = number(counts[kind]);
      dom.growthChips.appendChild(el('button', {
        type: 'button', className: 'chip', 'data-filter': kind,
        'aria-pressed': state.growthFilter === kind ? 'true' : 'false',
        textContent: kind === 'ahead' ? t('growthAhead', { n: n })
          : kind === 'pace' ? t('growthPace', { n: n })
          : kind === 'behind' ? t('growthBehind', { n: n })
          : kind === 'check' ? t('growthCheck', { n: n })
          : t('growthAll', { n: n })
      }));
    });
    dom.growthChips.appendChild(el('button', {
      type: 'button', className: 'chip', 'data-filter': 'top',
      'aria-pressed': state.growthTop ? 'true' : 'false',
      textContent: t('growthTop')
    }));
  }

  /* The whole tab, from what GROWTH_API answered. Four things it can say:
     that it is being read, that it could not be, that the history is not in
     this database or holds nothing to compare yet, or the table. */
  function renderGrowth() {
    /* Pressed before the strings have landed — a link straight to the tab —
       there is nothing to say it in yet; boot() draws it again once there is. */
    if (state.ui.growthLine === undefined) return;
    var growth = state.growth;
    var have = !!growth && growth.ready && growth.places.length > 0;
    dom.growthBody.hidden = !have;
    if (!have) {
      dom.growthLine.textContent = growth === null ? t('growthReading')
        : growth === false ? t('loadError')
        : !growth.ready ? t('growthNone')
        : t('growthEmpty');
      return;
    }
    dom.growthLine.textContent = t('growthLine', {
      n: number(growth.counts.all), ahead: number(growth.counts.ahead),
      behind: number(growth.counts.behind), date: dayOf(growth.last)
    });
    dom.growthForecast.textContent = t('growthColForecast', { date: dayOf(growth.forecastAt) });
    growthChips();

    clear(dom.growthSort);
    GROWTH_SORTS.forEach(function (sort) {
      dom.growthSort.appendChild(el('option', {
        value: sort, selected: state.growthSort === sort,
        textContent: sort === 'behind' ? t('growthSortBehind')
          : sort === 'month' ? t('growthSortMonth')
          : sort === 'gained' ? t('growthSortGained')
          : sort === 'rank' ? t('growthSortRank')
          : t('growthSortAhead')
      }));
    });

    /* A name typed that no row answers to: the table gives way to a line
       saying so, and why a place somebody knows is open may not be in it. A
       chip that holds nothing is left as the empty table it always was —
       its own count already says nought. */
    var rows = growthRows();
    var none = !rows.length && !!state.growthQ.trim();
    dom.growthWrap.hidden = none;
    dom.growthNone.hidden = !none;
    if (none) dom.growthNone.textContent = t('growthSearchNone', { q: state.growthQ.trim() });

    clear(dom.growthRows);
    rows.forEach(function (place) {
      dom.growthRows.appendChild(growthRow(place));
      if (state.growthOpen === place.id) dom.growthRows.appendChild(growthMore(place));
    });
  }

  /* The table as it stands — the chips' rows in the chosen order — as CSV,
     for a spreadsheet. The header is the same in every language and the days
     are ISO, because this is for a program to read; the page is for a
     person. */
  function growthCsv() {
    var day = function (point) { return point ? new Date(point.at).toISOString().slice(0, 10) : ''; };
    var cell = function (value) {
      var text = value === null || value === undefined ? '' : String(value);
      return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    var lines = [['google_rank', 'name', 'first', 'first_date', 'previous', 'previous_date', 'latest', 'latest_date',
      'gained', 'reviews_per_month', 'usual_per_month', 'against_usual', 'verdict',
      'forecast_' + day({ at: state.growth.forecastAt })]];
    growthRows().forEach(function (p) {
      lines.push([p.rank, p.name, p.first && p.first.n, day(p.first), p.prev && p.prev.n, day(p.prev),
        p.last.n, day(p.last), p.gained, p.month, p.usual, p.verdict === 'check' ? '' : p.ratio, p.verdict, p.forecast]);
    });
    return lines.map(function (line) { return line.map(cell).join(','); }).join('\n') + '\n';
  }

  /* Onto the clipboard, and the button says so for a moment. Where the
     browser will not hand the clipboard over, the old way: a field holding
     the text, selected, and the copy command. */
  function copyGrowth() {
    var text = growthCsv();
    var done = function () {
      dom.growthCopy.textContent = t('growthCopied');
      window.setTimeout(function () { dom.growthCopy.textContent = t('growthCopy'); }, 2000);
    };
    var byHand = function () {
      var field = el('textarea', { readonly: true, 'aria-hidden': 'true' });
      field.value = text;
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      try { if (document.execCommand('copy')) done(); } catch (e) { /* nothing copied, and the button says nothing */ }
      document.body.removeChild(field);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, byHand);
    } else {
      byHand();
    }
  }

  /* The hundred, asked the first time the tab is shown and kept for the rest
     of the visit — the ranking moves once a week, and a refresh asks again. */
  function loadTop() {
    if (state.top !== undefined) return;
    state.top = null;
    getJSON(TOP_API).catch(function () { return false; }).then(function (answer) {
      state.top = answer || false;
      renderTop();
    });
  }

  /* The first press of the tab asks; every later one draws what came. */
  function loadGrowth() {
    if (state.growth !== undefined) return;
    state.growth = null;
    getJSON(GROWTH_API).catch(function () { return false; }).then(function (answer) {
      state.growth = answer && Array.isArray(answer.places) ? answer : answer ? { ready: false } : false;
      renderGrowth();
    });
  }

  /* Which of the page's three halves is on screen. The class goes on the
     body and the stylesheet decides what it means, the way venues-on-map
     does; the bar is measured again because the filters leave it under two
     of the tabs and the map's height reads off the bar. */
  function showTab(tab) {
    state.tab = tab;
    var top = tab === 'top';
    var growth = tab === 'growth';
    document.body.classList.toggle('venues-on-top', top);
    document.body.classList.toggle('venues-on-growth', growth);
    dom.tabAll.setAttribute('aria-pressed', tab === 'all' ? 'true' : 'false');
    dom.tabTop.setAttribute('aria-pressed', top ? 'true' : 'false');
    dom.tabGrowth.setAttribute('aria-pressed', growth ? 'true' : 'false');
    dom.top.hidden = !top;
    dom.growth.hidden = !growth;
    if (top) { loadTop(); renderTop(); }
    if (growth) { loadGrowth(); renderGrowth(); }
    measureBar();
    writeUrl();
    if (tab === 'all' && map) map.invalidateSize();
  }

  /* A row of the hundred pressed: the directory, with nothing narrowing it
     — a filter that happened to hide the place would make the press open
     nothing — and the place lit in both halves, the way a card press lights
     it. */
  function openFromTop(id) {
    showTab('all');
    state.q = '';
    state.open = false;
    state.cuisine = '';
    state.rating = 0;
    state.price = 0;
    fillControls();
    refresh();
    select(id, true);
    var node = dom.list.querySelector('[data-id="' + id + '"]');
    if (node && node.scrollIntoView) node.scrollIntoView({ block: 'center' });
  }

  /* ------------------------------------------------------------- controls */

  function option(value, text) {
    return el('option', { value: value, textContent: text });
  }

  function fillControls() {
    /* Only the cuisines something in the answer actually carries, so the
       picker cannot offer a word that returns nothing. Sorted by the label
       rather than the id: the order has to be the reading language's. */
    var present = {};
    state.all.forEach(function (venue) {
      venue.kitchens.forEach(function (id) { if (label(id)) present[id] = true; });
    });
    var ids = Object.keys(present);
    ids.sort(function (a, b) {
      var x = label(a), y = label(b);
      if (collator) return collator.compare(x, y);
      return fold(x) < fold(y) ? -1 : fold(x) > fold(y) ? 1 : 0;
    });

    clear(dom.cuisine);
    dom.cuisine.appendChild(option('', t('venuesCuisineAny')));
    ids.forEach(function (id) { dom.cuisine.appendChild(option(id, label(id))); });
    if (present[state.cuisine]) dom.cuisine.value = state.cuisine;
    else state.cuisine = '';

    clear(dom.rating);
    dom.rating.appendChild(option('', t('venuesRatingAny')));
    RATINGS.forEach(function (n) {
      dom.rating.appendChild(option(String(n), t('venuesRatingFrom', { n: score(n) })));
    });
    dom.rating.value = state.rating ? String(state.rating) : '';

    clear(dom.price);
    dom.price.appendChild(option('', t('venuesPriceAny')));
    /* One to four euro signs, which is a label that needs no language. */
    PRICES.forEach(function (band) {
      dom.price.appendChild(option(String(band), new Array(band + 1).join('€')));
    });
    dom.price.value = state.price ? String(state.price) : '';

    clear(dom.sort);
    dom.sort.appendChild(option('best', t('venuesSortBest')));
    dom.sort.appendChild(option('rating', t('venuesSortRating')));
    dom.sort.appendChild(option('reviews', t('venuesSortReviews')));
    dom.sort.value = state.sort;

    dom.search.value = state.q;
    dom.searchClear.hidden = !state.q;
    dom.open.setAttribute('aria-pressed', state.open ? 'true' : 'false');
  }

  /* Everything a control change does, in the one order it has to happen in:
     narrow, then draw both halves, then say so in the address bar. */
  function refresh() {
    state.selected = '';
    narrow();
    renderList();
    refitMap();
    writeUrl();
  }

  function wire() {
    dom.filters.addEventListener('submit', function (e) { e.preventDefault(); });

    dom.search.addEventListener('input', function () {
      state.q = dom.search.value;
      dom.searchClear.hidden = !state.q;
      /* A keystroke rebuilds eleven hundred dots and a screenful of cards, so
         it waits for the typing to stop rather than doing it per letter. */
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        refresh();
        /* Once the typing has stopped, so a word is one search and not one
           per letter — the same reason the redraw waits. */
        if (state.q) {
          TTBTrack.event('search', { search_term: state.q.toLowerCase(), scope: 'google', results: state.shown.length });
        }
      }, 140);
    });

    dom.searchClear.addEventListener('click', function () {
      TTBTrack.event('search_clear', { scope: 'google' });
      state.q = '';
      dom.search.value = '';
      dom.searchClear.hidden = true;
      dom.search.focus();
      refresh();
    });

    /* Every control on the bar under one name, told apart by which one moved
       and what it was moved to, so the report reads as one question: what do
       people narrow the city by? */
    function filtered(filter, value) {
      TTBTrack.event('venues_filter', { filter: filter, value: String(value), places_shown: state.shown.length });
    }

    dom.open.addEventListener('click', function () {
      state.open = !state.open;
      dom.open.setAttribute('aria-pressed', state.open ? 'true' : 'false');
      refresh();
      filtered('open', state.open ? 'on' : 'off');
    });

    dom.cuisine.addEventListener('change', function () {
      state.cuisine = dom.cuisine.value;
      refresh();
      filtered('cuisine', state.cuisine || 'any');
    });

    dom.rating.addEventListener('change', function () {
      state.rating = Number(dom.rating.value) || 0;
      refresh();
      filtered('rating', state.rating || 'any');
    });

    dom.price.addEventListener('change', function () {
      state.price = Number(dom.price.value) || 0;
      refresh();
      filtered('price', state.price || 'any');
    });

    dom.sort.addEventListener('change', function () {
      state.sort = dom.sort.value;
      refresh();
      filtered('sort', state.sort);
    });

    dom.clear.addEventListener('click', function () {
      TTBTrack.event('venues_clear');
      state.q = '';
      state.open = false;
      state.cuisine = '';
      state.rating = 0;
      state.price = 0;
      fillControls();
      refresh();
      dom.search.focus();
    });

    dom.more.addEventListener('click', function () {
      state.pages++;
      renderList();
      TTBTrack.event('venues_more', { page: state.pages });
    });

    /* One listener for every card there will ever be, on the container that
       outlives them: the list is rebuilt whole on every change, and a listener
       per card would be eleven hundred of them to hang and drop again. */
    dom.list.addEventListener('click', function (e) {
      var button = e.target.closest ? e.target.closest('.venue-pick') : null;
      if (!button) return;
      var article = button.closest('.venue');
      if (article) select(article.getAttribute('data-id'), true);
    });

    dom.seeMap.addEventListener('click', function () { showMap(true); TTBTrack.event('venues_view', { view: 'map' }); });
    dom.seeList.addEventListener('click', function () { showMap(false); TTBTrack.event('venues_view', { view: 'list' }); });

    dom.tabTop.addEventListener('click', function () { showTab('top'); TTBTrack.event('venues_tab', { tab: 'top' }); });
    dom.tabAll.addEventListener('click', function () { showTab('all'); TTBTrack.event('venues_tab', { tab: 'all' }); });
    dom.tabGrowth.addEventListener('click', function () { showTab('growth'); TTBTrack.event('venues_tab', { tab: 'growth' }); });

    /* The Growth tab's five controls. The chips and the rows are rebuilt on
       every draw, so each has one listener on the element that outlives them. */
    dom.growthChips.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.chip') : null;
      if (!chip) return;
      var filter = chip.getAttribute('data-filter');
      if (filter === 'top') state.growthTop = !state.growthTop;
      else state.growthFilter = filter;
      renderGrowth();
      TTBTrack.event('growth_filter', { filter: filter });
    });
    /* Per letter, with no wait: it is a hundred and some rows the tab
       already holds, not the directory's eleven hundred dots. */
    dom.growthSearch.addEventListener('input', function () {
      state.growthQ = dom.growthSearch.value;
      dom.growthSearchClear.hidden = !state.growthQ;
      renderGrowth();
    });
    dom.growthSearchClear.addEventListener('click', function () {
      state.growthQ = '';
      dom.growthSearch.value = '';
      dom.growthSearchClear.hidden = true;
      dom.growthSearch.focus();
      renderGrowth();
    });
    dom.growthSort.addEventListener('change', function () {
      state.growthSort = dom.growthSort.value;
      renderGrowth();
      TTBTrack.event('growth_sort', { sort: state.growthSort });
    });
    dom.growthRows.addEventListener('click', function (e) {
      var button = e.target.closest ? e.target.closest('.growth-name') : null;
      if (!button) return;
      var row = button.closest('tr');
      var id = row.getAttribute('data-id');
      state.growthOpen = state.growthOpen === id ? '' : id;
      toggleGrowth(row);
      TTBTrack.event('growth_open', { venue: button.textContent });
    });
    dom.growthCopy.addEventListener('click', function () {
      copyGrowth();
      TTBTrack.event('growth_copy');
    });

    /* One listener for the hundred, on the list that outlives them, as above. */
    dom.topList.addEventListener('click', function (e) {
      var button = e.target.closest ? e.target.closest('.top-name') : null;
      if (!button) return;
      var row = button.closest('.top-row');
      if (!row) return;
      TTBTrack.event('venue_select', { venue: button.textContent, from: 'top' });
      openFromTop(row.getAttribute('data-id'));
    });
  }

  /* ----------------------------------------------------------------- boot */

  function failed() {
    clear(dom.list);
    dom.count.textContent = t('venuesFail');
    dom.more.hidden = true;
    dom.clear.hidden = true;
  }

  function boot() {
    dom = {
      filters: $('venues-filters'),
      search: $('venues-search'),
      searchClear: $('venues-search-clear'),
      open: $('venues-open'),
      cuisine: $('venues-cuisine'),
      rating: $('venues-rating'),
      price: $('venues-price'),
      sort: $('venues-sort'),
      clear: $('venues-clear'),
      count: $('venues-count'),
      list: $('venues-list'),
      bar: $('venues-bar'),
      mapWrap: document.querySelector('.venues-map-wrap'),
      more: $('venues-more'),
      seeList: $('venues-see-list'),
      seeMap: $('venues-see-map'),
      tabAll: $('venues-tab-all'),
      tabTop: $('venues-tab-top'),
      top: $('venues-top'),
      topLead: $('venues-top-lead'),
      topLine: $('venues-top-line'),
      topList: $('venues-top-list'),
      tabGrowth: $('venues-tab-growth'),
      growth: $('venues-growth'),
      growthLine: $('growth-line'),
      growthBody: $('growth-body'),
      growthSearch: $('growth-search'),
      growthSearchClear: $('growth-search-clear'),
      growthNone: $('growth-none'),
      growthWrap: $('growth-wrap'),
      growthChips: $('growth-chips'),
      growthSort: $('growth-sort'),
      growthCopy: $('growth-copy'),
      growthForecast: $('growth-col-forecast'),
      growthRows: $('growth-rows')
    };

    applyStyle();
    readUrl();
    wire();
    showTab(state.tab);
    window.addEventListener('resize', measureBar);

    /* The two label files and the strings are the page; the roll is what goes
       in it. Asked for together rather than in turn, because the roll is the
       slow one and waiting for the strings first would add a round trip to it. */
    Promise.all([
      loadWords(),
      getJSON('/data/taxonomy.json'),
      getJSON('/data/cuisines.json'),
      getJSON(API).catch(function () { return null; })
    ]).then(function (loaded) {
      state.ui = loaded[0].ui;
      state.lang = loaded[0].lang;
      try { collator = new Intl.Collator(state.lang, { sensitivity: 'base' }); } catch (e) { /* folded instead */ }
      applyStaticStrings();
      /* After the strings, not before: the bar is as tall as the words in it. */
      measureBar();

      ((loaded[1] && loaded[1].types) || []).forEach(function (row) { state.labels[row.id] = row; });
      ((loaded[2] && loaded[2].cuisines) || []).forEach(function (row) { state.labels[row.id] = row; });

      drawMap();
      if (state.tab === 'top') renderTop();
      if (state.tab === 'growth') renderGrowth();

      if (!loaded[3] || !Array.isArray(loaded[3])) { failed(); return; }
      state.all = loaded[3];
      weigh(state.all);

      fillControls();
      refresh();
    }).catch(function (err) {
      /* The strings themselves may not have arrived, so there may be no
         language to say so in. Same last resort as the lists page: the pack's
         own line if it landed, and the sentence written out in English if it
         did not. It is the one place on this site an untranslated string is
         the better of two bad answers — the other is printing the key. */
      if (window.console && console.error) console.error(err);
      dom.count.textContent = state.ui.loadError ||
        'Something went wrong loading the data. Try refreshing the page.';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}());
