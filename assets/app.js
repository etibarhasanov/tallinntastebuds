/* Tallinn Tastebuds — the whole application.
 *
 * Plain browser JavaScript, no modules, no build step. Leaflet is the only
 * dependency and it is already on the page by the time this file runs
 * (both script tags are deferred, so they execute in order).
 */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- config */

  var DEFAULT_LANG = 'en';
  var STORE_KEY = 'ttb.lang';
  var FALLBACK_CENTER = [59.437, 24.7536];

  /* Where the list is measured from when nobody has said where they are:
     Raekoja plats, the middle of the Old Town.

     Deliberately not FALLBACK_CENTER, and not the same point venues.js,
     lists.js and functions/api/_lib.js each call the city — that one is 470
     metres east of the square, nearer the Viru gate. It is a good place to
     open a map and a good middle for "near Tallinn" on a dragged pin, and
     neither of those is a claim about where somebody in town is standing.
     The difference is not academic: 67 of the 75 places change rank between
     the two points, and the nearest five are a different five. So the list
     gets a constant of its own rather than borrowing one that was chosen to
     answer a different question. */
  var OLD_TOWN = [59.4372, 24.7453];

  /* The tiles, the key and the attribution are in assets/basemap.js, loaded
     just before this file — three maps on this site draw the same basemap and
     used to hold three copies of it. See the note at the top of that file. */

  /* Four styles, two by day and two by night, in the order the Colour row
     behind More walks them: light, dark, light, dark, so one press always changes the light as
     well as the colour. There were seven, one per colour of the spectrum, and
     then two; four is the owner's choice of how many colour worlds a member
     can pick from — see **The four styles** in docs/handbook.md. `dark` is the half
     that needs different tiles: dark cards over the pale Positron basemap
     would be unreadable. Which form controls the browser draws is not decided
     here: each block in assets/styles.css says `color-scheme` itself. */
  var STYLES = [
    { id: 'red',   dark: false },
    { id: 'green', dark: true  },
    { id: 'blue',  dark: false },
    { id: 'plum',  dark: true  }
  ];
  var DEFAULT_STYLE = 'red';

  /* The one chip that is not a type. Discounts live in data/deals.json, not
     in the taxonomy, so this id is reserved rather than declared: the
     validator refuses a taxonomy type that tries to claim it, because two
     chips answering to the same id would filter each other's places. */
  var DEAL_FILTER = 'discount';
  /* A LIST IS NOT A FILTER
     There used to be a third reserved id here, `list`, and somebody's top ten
     narrowed the map by sitting in state.active next to Bakery and Discount.
     It was the wrong shape twice over. On the row it read as a kind of food —
     a category the map does not have. Underneath, it made the chips lie: All
     drawn unpressed with nothing else pressed either, over a map showing four
     places, because the thing doing the narrowing was a filter no chip stood
     for.

     So a list is a mode and not a filter. state.list holds one or it does
     not; while it does, it is what the map is showing and state.active is
     empty. The chips underneath are a different question, and asking one
     — any chip, All included — ends the mode: see forgetList(). */
  /* Every pin is the mark — the mouth out of the painting, cropped round.
     The circle is left to the one dot on the map that is not a place: the one
     that says where you are. So the sizes below are diameters of a picture,
     not radii of a dot, and the box the picture is drawn in is fixed, so a
     pin can change size without Leaflet re-anchoring anything under it. */
  /* The bookmark on a list, drawn the same on the map as on the lists page —
     it is the same gesture about the same object, and two shapes for it would
     read as two different things. Kept in step with ICON_KEEP in
     assets/lists.js by hand; there are two of them because the two pages
     share no script. */
  var ICON_KEEP = '<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>';

  var PIN_D = 22;            /* every pin */
  var PIN_D_WORDS = 17;      /* the write-up-only ones, drawn smaller */
  var PIN_D_SELECTED = 34;   /* the one you are looking at */
  var PIN_D_KEPT = 29;       /* the one you were looking at, panel now shut */
  var PIN_BOX = 46;          /* the icon box each of those is centred in */
  /* How close the map settles on a single place — opening one, closing one,
     or filtering down to one. Street level: near enough that the pin sits in
     a block you can recognise and walk from, rather than in a city. */
  var FOCUS_ZOOM = 16;
  var STYLE_KEY = 'ttb.style';
  /* The chips the rail stands outside the drawer on a phone, in this order, out
     of the thirteen chips and the discount. The three /admin/stats says get
     pressed; the discount only while one is live, since renderFilters draws
     it nowhere otherwise. */
  var FRONT_CHIPS = [DEAL_FILTER, 'bakery', 'hidden-gem'];
  /* ----------------------------------------------------------------- state */

  var state = {
    places: [],
    deals: [],           // data/deals.json, usually empty
    types: [],
    /* One language's strings and one language's write-ups, out of
       data/lang/<code>.json, and every language's own name for itself out of
       data/lang/index.json. Never all eleven at once: see loadLanguage(). */
    ui: {},
    blurbs: {},
    langNames: {},
    langs: [],
    q: '',
    /* What is typed into the find bar across the top of the map, which is a
       different field and a different question from `q` above — that one
       narrows the places on the map, this one reaches the whole city. See
       the find section further down. */
    find: '',
    lang: DEFAULT_LANG,
    langPinned: false,
    style: DEFAULT_STYLE,
    stylePinned: false,
    lastPick: null,
    active: [],          // selected type ids, OR semantics; empty means "All"
    saves: {},           // place id -> how many people, from /api/v1/saves
    saved: [],           // the places this browser (or account) has saved
    /* Somebody else's list, when the map was opened on one: /?list=<id>.
       Null on every other visit, and the map is exactly what it was.

       It is read once, during boot, and never changes afterwards — the only
       door into this is the address bar, so the list a page is showing is
       fixed for that page's life. Which means everything below can treat it
       as data and not as a thing that arrives late. */
    list: null,          // { id, title, by, items: [...] }, or null
    /* The places on that list which are not on the map. A list draws from
       data/places.json — the map plus the Google import — so most of a top
       ten is somewhere I have never filmed. These are the smallest possible
       stand-ins: a name, an address and a pin, marked `standIn` so nothing
       that renders a write-up mistakes one for a place that has one.

       They are held apart from state.places rather than mixed into it, and
       that is the whole design. state.places is the map: it feeds the type
       chips, the search, the just-added section, Surprise me and the
       structured data in the head, and none of those should grow a Google
       venue because somebody opened a link. Only the four loops that turn a
       place into a pin read both — and askPlaces below, which is the same
       kind of stand-in arriving by the other door. */
    listPlaces: [],
    /* What the map is narrowed to when the chat has answered: two or three
       place ids, and the hours that were true when it answered.

       An answer is a mode and not a filter, for exactly the reason a list is
       one — see the note at the top of this file. No chip stands for it,
       nothing on the filter row goes down while it is on, and the places it
       shows are the ones it names rather than the ones left after a narrowing.
       So pressing a chip or typing in the search puts it away, the way either
       puts a list away, instead of quietly narrowing an answer somebody is
       still reading.

       Null on arrival and on every visit that never asks anything. */
    answer: null,        // { picks: [{ id, why }], open: {} }, or null
    /* The conversation, oldest first — the thread the chat view draws, and
       what the model is shown again with every question so that "somewhere
       cheaper" means cheaper than what it just said. A turn is a question
       ({ q, ... }): pending from the moment it is typed until the Function
       has answered, and carrying the wish as the conversation had it when
       it was asked — see carry() in assets/ask.js — which is what the next
       question is read over. The newest with places in it is what
       state.answer holds and the map narrows to.

       Emptied when the chat is closed — closePanel() — the way a chat is:
       what was asked is a moment, not a record, and the next opening starts
       again from the site's first question. Never written anywhere. */
    asks: [],
    /* The Google rows an answer put on the map: stand-ins in the same shape
       as listPlaces, drawn by the same code, and gone the moment the answer
       is. Held apart from listPlaces because the two go away for different
       reasons — see forgetList() and forgetAnswer(). */
    askPlaces: [],
    /* And the third door into the same machinery: the Google venues the find
       bar at the top of the map has put there. Same stand-in shape as the two
       above, drawn by the same loops, held apart for the same reason — they
       go away when the field is emptied, which is neither of theirs. See
       forgetFound().

       One venue after a row in the dropdown is pressed: looking one place up
       is not narrowing the map, so a second pick replaces the first rather
       than leaving a trail of pins nobody asked to keep. Every Google venue in
       the results after Enter is pressed, which is the one time the bar does
       narrow the map — see state.results below. */
    foundPlaces: [],
    /* And the fourth: the Google venues somebody has saved, so that Places I
       saved can draw them. A bookmark is on every card, so a place out of
       the find bar, a list or an answer can be saved as readily as one of
       mine — and the next day none of those doors is open, and the saved
       filter would narrow the map to a place it had no pin for. These are
       seated by seatSaved() out of the find bar's own roll, the first time
       the filter is on with a saved id the map cannot place, and then stay:
       visiblePlaces() shows one only while that filter is on, so outside it
       they are pins nothing draws. See matchesFilters() for why a chip never
       answers for one. */
    savedPlaces: [],
    /* And the fifth: the places a live deal is filed under by Google's key,
       which are not on my map — see "A discount at a place that is not on
       the map" in the README. Seated by seatDeals() the first time the
       Discount chip is on, out of the same roll, and then they stay, shown
       only under that chip, the way the saved ones are under theirs. */
    dealPlaces: [],
    /* What the map is narrowed to after Enter in the find bar: every place
       the words reached, mine and the city's, in the order the card's arrows
       step through them — nearest the dot, or the middle of the map, first.

       A mode, the third one, and the one that hides the chips rather than
       giving way to them. A chip is a narrowing of my places and the results
       are mostly not my places; "ramen, but only the laptop-friendly ones"
       would be a chip nothing on the Google half can answer. So while results
       are up the chip row is put away, and emptying the field is what brings
       it back — with the map framed on everything, the way it opens.

       Null on arrival and for every visit that never presses Enter there. */
    results: null,       // { q, ids: [...] }, or null
    /* Who is signed in, and whether accounts work here at all. Both come
       from /api/v1/account and both are absent until it answers. */
    account: { ready: false, google: false, user: null, linked: false, password: true },
    selected: null,      // restaurant id, or null
    /* The place you last opened, kept lit on the map after the panel shuts.
       Closing a write-up used to put the pin back in the crowd, so the answer
       to "where was that one?" went out with the panel that raised the
       question. The mark outlives the panel and only a different place, or a
       filter that rules it out, takes it. */
    marked: null,        // restaurant id, or null
    /* The place a row on a list's own page opened, for as long as it is the
       one open. Closing it lands back on that list with the row in view
       rather than on the band, because the list is where the press came
       from — see openFromRow(). */
    fromRow: null,       // restaurant id, or null
    /* The place a Near here or More like it pill was pressed on, while the
       one it opened is open: { id, name }, drawn as the way back above the
       name — backPill(). Any other way of opening a place clears it, and
       Back and Forward set it from the history entry they land on. */
    cameFrom: null,
    view: 'list',        // 'list' | 'detail'
    lastFocus: null,
    /* The photograph up in the lightbox, and how far into it a pinch has
       gone: scale is 1 until two fingers say otherwise, x and y are where
       the zoomed picture's corner has been carried to. */
    lb: { photos: [], index: 0, base: '', name: '', opener: null, scale: 1, x: 0, y: 0 },
    stories: [],         // data/stories.json, usually empty
    /* The queue being watched right now: which stories are up, which one is
       on screen, whether a finger is holding it still, and what to give the
       focus back to when it closes. */
    story: {
      list: [], index: 0, opener: null, muted: true,
      held: false, dragging: false, swallow: false, downX: 0, downY: 0,
      /* A photograph has no clock of its own, so the viewer keeps one for it:
         how much of its time has been spent, and when the current run of it
         started. Holding banks the first and clears the second. */
      photoSpent: 0, photoFrom: 0
    }
  };

  var map = null;
  var markers = {};      // id -> L.Marker, the mark on a divIcon
  var closedRings = {};  // id -> L.CircleMarker, the dashed ring round a shut place
  var clusterPins = [];
  var hereMarker = null;
  var hereAccuracy = null;
  var routeLine = null;   // the way drawn on the map, while the bar is up: a feature group
  var routeFor = null;    // the place it is the way to, when the way was asked from its card
  var routeTo = null;     // what the way drawn goes to: that place, or an end picked on the Directions panel
  var routeStart = null;  // where it sets off when that is not the dot: an end picked on the panel
  var routePlanned = false; // whether the panel asked for it, rather than a place's card
  var routeWhen = null;   // { kind: 'leave' or 'arrive', day: 'YYYY-MM-DD', time: 'HH:MM' } on Tallinn's clock, or null for now
  var routeMode = /^(foot|bike|bus|car)$/.test(storeGet('ttb.routeMode') || '') ? storeGet('ttb.routeMode') : 'foot';
  var routeTrips = null;  // the bus journeys last answered, while Bus is up
  var routeWays = null;   // the ways last answered for a walk, a ride or a drive: the first, then `others`, then by bike `trains`
  var routeToken = 0;     // which press an answer belongs to, so a late one is dropped
  var routeFrom = null;   // where the way drawn was asked from, so a dot that has left it can ask again
  var routeAsked = 0;     // and when, so a moving dot asks at most once every ROUTE_REST
  var tileLayer = null;
  var haloMarker = null;
  var toastTimer = null;

  var dom = {};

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

  /* localStorage throws outright in some private-browsing modes, so every
     touch of it is wrapped and a failure is simply treated as "no preference". */
  function storeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }
  function storeDel(key) {
    try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function reduceMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function isNarrow() { return window.matchMedia('(max-width: 860px)').matches; }

  /* Whether there is room on screen for the places column and a place open
     beside it, rather than a place on top of it. The number is the
     stylesheet's — "the places column is always up" in assets/styles.css says
     why 1200 — and it is read from a query here rather than written down
     twice, because a layout that disagrees with itself about how wide it is
     draws one column and reserves room for two. */
  var pairMQ = window.matchMedia('(min-width: 1200px)');
  function pairFits() { return pairMQ.matches; }

  /* The places column stands open on a desktop from the moment the map draws
     and nothing shuts it, so the list is never the thing a close is about —
     see closePanel, which lands on it instead of closing. */
  function listIsFixed() { return !isNarrow(); }

  /* Interface string lookup: the language on screen, then the key. There is
     no English to fall back on in here any more, because only one language
     was fetched — and nothing needs one: tools/validate.mjs fails a key that
     one language has and another does not, so every file under data/lang/
     carries the whole set. */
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

  function typeLabel(id) {
    for (var i = 0; i < state.types.length; i++) {
      if (state.types[i].id === id) {
        return state.types[i][state.lang] || state.types[i][DEFAULT_LANG] || id;
      }
    }
    return id;
  }

  /* A place's write-up in the language on screen. Which translation stands
     in for one still owed — English, then Estonian, then Russian — was
     settled by tools/languages.mjs when it wrote the file, so a place missing
     here has none in any language. */
  function blurbFor(place) {
    return state.blurbs[place.id] || '';
  }

  /* The write-up as the paragraph's children: text, and a link wherever the
     place's `links` name a phrase of it. A write-up is plain text everywhere
     it travels — the card a shared link unfurls as, the public API, the iPhone app,
     a search result — so the links are not written into it. They sit beside
     it in the place's row, each an address on this site and the words of the
     write-up that carry it, one string where every language says the same
     thing (an @name) and one per language where they do not. Jaspier
     Pagariäri was the first: the account that said it and the list they said
     it on.

     A phrase is linked where it first occurs, and one the reading language's
     write-up does not contain is simply not linked — the write-up may have
     fallen back to English while the phrase did not, and a sentence with no
     link in it is still the sentence. The validator holds every phrase to
     the write-up it was written for, so that is the only way to miss. */
  function blurbKids(place, blurb) {
    var links = place.links || [];
    var found = [];
    links.forEach(function (link) {
      var said = typeof link.text === 'string' ? link.text : (link.text || {})[state.lang];
      var at = said ? blurb.indexOf(said) : -1;
      if (at >= 0) found.push({ at: at, said: said, href: link.href });
    });
    found.sort(function (a, b) { return a.at - b.at; });

    var kids = [];
    var from = 0;
    found.forEach(function (hit) {
      /* Two phrases over the same words: the earlier one keeps them. */
      if (hit.at < from) return;
      if (hit.at > from) kids.push(blurb.slice(from, hit.at));
      kids.push(blurbLink(place, hit));
      from = hit.at + hit.said.length;
    });
    if (from < blurb.length) kids.push(blurb.slice(from));
    return kids;
  }

  /* A profile reports what every byline reports, so the same door is one
     name in the numbers wherever it stands; anything else is a link out of
     a write-up, and says which place it was read on. */
  function blurbLink(place, hit) {
    var who = /^\/u\/([^\/?#]+)$/.exec(hit.href);
    var a = el('a', { href: hit.href, textContent: hit.said });
    return who
      ? TTBTrack.click(a, 'profile_open', { name: decodeURIComponent(who[1]) })
      : TTBTrack.click(a, 'writeup_link', { place: place.id });
  }

  /* Month names come from ui.json, not from Intl.
     Chromium reports az as a supported locale — supportedLocalesOf returns it
     and resolvedOptions().locale says "az" — and then formats April as "M04",
     because the month-name data is not in its ICU build. There is no honest
     feature test for that, and which locales are thin varies by browser and
     version. Reading the names from the data file makes the date identical
     everywhere and removes the dependency entirely. Intl stays only as a
     fallback for a language that has not filled the key in yet. */
  function formatMonth(ym) {
    var m = /^(\d{4})-(\d{2})$/.exec(ym || '');
    if (!m) return ym || '';
    var year = m[1];
    var index = Number(m[2]) - 1;

    var names = (t('months') || '').split('|');
    if (names.length === 12 && names[index]) {
      return t('monthYear', { month: names[index], year: year });
    }

    try {
      return new Intl.DateTimeFormat(state.lang, {
        year: 'numeric', month: 'long', timeZone: 'UTC'
      }).format(new Date(Date.UTC(Number(year), index, 1)));
    } catch (e) {
      return ym;
    }
  }

  /* The data holds the number the way you would read it out, spaces and all.
     A tel: href wants it without them, so strip everything but the digits and
     the leading plus rather than storing the same number twice. */
  function telHref(phone) {
    return 'tel:' + String(phone || '').replace(/[^+0-9]/g, '');
  }

  /* Everything that has a pin on the map right now: my seventy-six, plus the
     stand-ins for a list's places that are not among them, the ones an answer
     on the whole city put there, the ones the find bar put there, and the
     saved ones seatSaved() put there, and the discounted ones seatDeals()
     put there. A list, an answer and the find bar's
     results are never up together — each puts the others away before it
     draws — and one venue looked up in the find bar can be up with a list or
     an answer, because a pick narrows nothing. The saved and the discounted
     ones stay once seated and are shown only under their filter. The loops below do not
     need to know any of that.

     Deliberately not "everything the map knows about". state.places is the
     map and stays the map — the chips, the search, Surprise me, the just-added
     section and the JSON-LD in the head all read it directly and must not see
     a Google venue that arrived with a link. Only the loops that draw, dress,
     label and cluster pins ask for this wider set. */
  function allPlaces() {
    if (!state.listPlaces.length && !state.askPlaces.length && !state.foundPlaces.length &&
        !state.savedPlaces.length && !state.dealPlaces.length) {
      return state.places;
    }
    return state.places.concat(state.listPlaces, state.askPlaces, state.foundPlaces,
      state.savedPlaces, state.dealPlaces);
  }

  function byId(id) {
    for (var i = 0; i < state.places.length; i++) {
      if (state.places[i].id === id) return state.places[i];
    }
    /* And then the list's own, so a pin, a panel row and ?spot= all resolve
       to the same object whichever roll the place came off. */
    for (var j = 0; j < state.listPlaces.length; j++) {
      if (state.listPlaces[j].id === id) return state.listPlaces[j];
    }
    for (var k = 0; k < state.askPlaces.length; k++) {
      if (state.askPlaces[k].id === id) return state.askPlaces[k];
    }
    /* And the one the find bar looked up, by the same argument. */
    for (var m = 0; m < state.foundPlaces.length; m++) {
      if (state.foundPlaces[m].id === id) return state.foundPlaces[m];
    }
    /* And last, the saves and the discounts the map had no other door to —
       see seatSaved() and seatDeals(). */
    for (var n = 0; n < state.savedPlaces.length; n++) {
      if (state.savedPlaces[n].id === id) return state.savedPlaces[n];
    }
    for (var d = 0; d < state.dealPlaces.length; d++) {
      if (state.dealPlaces[d].id === id) return state.dealPlaces[d];
    }
    return null;
  }

  /* Why a place with no write-up is on this map at all, where there is
     something to say: it is on somebody's list. A stand-in arrives four
     other ways — the find bar, a saved one, one the Discount chip seated and
     the chat's answer — and for those the card opens on Google's numbers
     under Google's name and says nothing first: until 2026-12-01 each began
     "Not on my map", which the owner took off as a sentence about the site
     where the visitor had asked about the place.

     A venue picked from the find bar is not a mode — a list may perfectly
     well still be underneath it — so that one is asked about by name rather
     than inferred, which is why this takes a place. */
  function standInNote(place) {
    if (state.answer || (place && (holds(state.foundPlaces, place.id) ||
        holds(state.savedPlaces, place.id) || holds(state.dealPlaces, place.id)))) {
      return '';
    }
    return state.list && state.list.by
      ? t('listNotMineBy', { name: state.list.by })
      : t('listNotMine');
  }

  /* Whether one of the rolls of stand-ins holds this place. */
  function holds(places, id) {
    for (var i = 0; i < places.length; i++) {
      if (places[i].id === id) return true;
    }
    return false;
  }

  /* What the list says about one place — the sentence its owner wrote, which
     is the entire point of the feature. Empty for a place not on it. */
  function listSay(id) {
    if (!state.list) return '';
    for (var i = 0; i < state.list.items.length; i++) {
      if (state.list.items[i].place === id) return state.list.items[i].say || '';
    }
    return '';
  }

  function isOnList(id) {
    if (!state.list) return false;
    for (var i = 0; i < state.list.items.length; i++) {
      if (state.list.items[i].place === id) return true;
    }
    return false;
  }

  /* A place only shows a discount when one is set up, switched on, inside
     whatever run of dates it was given, and — where the deal names
     languages — read in one of them. Everything else — an entry still being
     drafted, a campaign that has finished, a place that has closed, a deal
     for Azerbaijani readers looked at in English — leaves the panel exactly
     as it was before any of this existed.

     assets/pass.js owns the date arithmetic and is loaded alongside this
     file; if it ever fails to arrive, no place has a deal and the map is
     none the wiser. */
  function liveDealFor(place) {
    if (!window.TTBPass || place.closed) return null;
    var deal = window.TTBPass.find(state.deals, place.id);
    return deal && dealIsOn(deal) ? deal : null;
  }

  function dealIsOn(deal) {
    return deal.live === true && window.TTBPass.windowState(deal) === 'open' &&
      (!deal.langs || deal.langs.indexOf(state.lang) !== -1);
  }

  /* The live deals filed under Google's key rather than under a place of
     mine: capitals, which no map id has. */
  function googleDeals() {
    if (!window.TTBPass) return [];
    return state.deals.filter(function (deal) {
      return /[A-Z]/.test(deal.id) && dealIsOn(deal);
    });
  }

  function toast(message) {
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { dom.toast.hidden = true; }, 3800);
  }

  /* ------------------------------------------------------------------ i18n */

  function pickLanguage(langs) {
    var fromUrl = new URLSearchParams(window.location.search).get('lang');
    if (fromUrl && langs.indexOf(fromUrl) !== -1) return { lang: fromUrl, pinned: true };

    var stored = storeGet(STORE_KEY);
    if (stored && langs.indexOf(stored) !== -1) return { lang: stored, pinned: true };

    var prefs = navigator.languages || [navigator.language || ''];
    for (var i = 0; i < prefs.length; i++) {
      var base = String(prefs[i]).toLowerCase().split('-')[0];
      if (langs.indexOf(base) !== -1) return { lang: base, pinned: false };
    }
    return { lang: langs.indexOf(DEFAULT_LANG) !== -1 ? DEFAULT_LANG : langs[0], pinned: false };
  }

  /* Fill in every element carrying a data-i18n / data-i18n-aria-label hook. */
  function applyStaticStrings() {
    document.documentElement.lang = state.lang;
    document.title = t('documentTitle');

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));
    }
    var aria = document.querySelectorAll('[data-i18n-aria-label]');
    for (var j = 0; j < aria.length; j++) {
      aria[j].setAttribute('aria-label', t(aria[j].getAttribute('data-i18n-aria-label')));
    }

    var holders = document.querySelectorAll('[data-i18n-placeholder]');
    for (var h = 0; h < holders.length; h++) {
      holders[h].setAttribute('placeholder', t(holders[h].getAttribute('data-i18n-placeholder')));
    }

    var titled = document.querySelectorAll('[data-i18n-title]');
    for (var k = 0; k < titled.length; k++) {
      titled[k].setAttribute('title', t(titled[k].getAttribute('data-i18n-title')));
    }
  }

  /* Open or shut, said in three places at once because three things need to
     know. The switch wears the state, which is what draws the menu and turns
     the chevron over; the trigger says it to a screen reader; and the body
     carries it so the stylesheet can lift the whole corner over the places
     column for as long as the menu is down.

     That last one is not decoration. Above 860px the column stands open from
     the moment the map draws, 98px down the right of the window, and the eleven
     languages drop from a button above it straight into that card — and the
     menu cannot climb over it on its own, because it hangs inside .controls
     and .controls has a z-index of its own. So the corner is raised rather
     than the menu, and only while there is a menu to raise it for:
     body.lang-open in assets/styles.css is the rule and the arithmetic. */
  function markLangMenu(open) {
    dom.langSwitch.classList.toggle('is-open', open);
    document.body.classList.toggle('lang-open', open);
    var now = dom.langSwitch.querySelector('.btn-lang-now');
    if (now) now.setAttribute('aria-expanded', String(open));
  }

  function closeLangMenu() { markLangMenu(false); }

  /* The switch reads in alphabetical order rather than in whatever order the
     blocks happen to sit in ui.json. It sorts on the code, not on the name:
     the codes are what the trigger and every row in the menu lead with, they
     are Latin whatever the language writes itself in, and sorting on them
     keeps Русский in the middle of the list where its code puts it instead
     of trailing the Latin names the way a collator would push it. Two
     lowercase ASCII letters, so a plain sort is the alphabet. */
  function sortLanguages(codes) {
    return codes.slice().sort();
  }

  function renderLanguageSwitch() {
    clear(dom.langSwitch);

    var now = el('button', {
      type: 'button',
      className: 'btn btn-lang-now',
      'aria-expanded': 'false',
      'aria-label': t('language')
    }, [
      el('span', { textContent: state.lang.toUpperCase() }),
      el('span', {
        className: 'caret',
        html: '<svg viewBox="0 0 10 6" aria-hidden="true" focusable="false"><path d="M1 1l4 4 4-4"/></svg>'
      })
    ]);
    now.addEventListener('click', function () {
      var open = !dom.langSwitch.classList.contains('is-open');
      markLangMenu(open);
      if (open) TTBTrack.event('language_open');
    });
    dom.langSwitch.appendChild(now);

    var list = el('div', { className: 'lang-list' });
    state.langs.forEach(function (code) {
      var name = state.langNames[code] || code;
      /* The code the trigger wears, so the row and the button it came from
         read as the same thing, and the language's own name for itself beside
         it — which is the whole reason the row of bare codes this replaced was
         a list of things nobody was looking for. */
      var btn = el('button', {
        type: 'button',
        className: 'btn btn-lang',
        lang: code,
        'aria-label': name,
        'aria-pressed': String(code === state.lang)
      }, [
        el('span', { className: 'lang-code', textContent: code.toUpperCase() }),
        el('span', { className: 'lang-name', textContent: name })
      ]);
      btn.addEventListener('click', function () { setLanguage(code); closeLangMenu(); });
      list.appendChild(btn);
    });
    dom.langSwitch.appendChild(list);
  }

  /* The map's words come one language to a file — data/lang/<code>.json, the
     strings and every place's write-up, written by tools/languages.mjs out of
     data/ui.json and data/restaurants.json. Ten languages of both used to be
     most of what a phone downloaded before the map drew, to print one of
     them; **Languages** in docs/handbook.md has the numbers. The price is that a
     switch is a request now rather than a lookup, which is a few dozen
     kilobytes once per language somebody actually picks. */
  function loadLanguage(code) {
    return getJSON('data/lang/' + code + '.json').then(function (pack) {
      return { lang: code, ui: (pack && pack.ui) || {}, blurbs: (pack && pack.blurbs) || {} };
    });
  }

  function seatLanguage(loaded) {
    state.lang = loaded.lang;
    state.ui = loaded.ui;
    state.blurbs = loaded.blurbs;
  }

  /* The language somebody pressed last, so that two presses in quick
     succession land on the second even when the first one's file arrives
     after it. */
  var wantedLang = null;

  function setLanguage(code) {
    if (state.langs.indexOf(code) === -1) return;
    /* Before the early return, so that pressing back to the language on
       screen while another is still on its way keeps the one on screen. */
    wantedLang = code;
    if (code === state.lang) return;
    loadLanguage(code).then(function (loaded) {
      if (wantedLang !== code) return;
      switchLanguage(loaded);
    }, function (err) {
      if (wantedLang !== code) return;
      if (window.console && console.error) console.error(err);
      /* Said in the language still on screen, which is the one that loaded. */
      toast(t('languageFail'));
    });
  }

  function switchLanguage(loaded) {
    var code = loaded.lang;
    seatLanguage(loaded);
    state.langPinned = true;
    storeSet(STORE_KEY, code);
    applyStaticStrings();
    renderLanguageSwitch();
    renderFilters();
    /* The six lists Google wrote are English in the database and are said
       again in the language just picked — see assets/googlewords.js. */
    if (state.list) TTBGoogleWords.list(state.list, t, state.lang);
    renderPanel();
    discover.draw();
    drawCounter();
    dressSeen();
    window.TTBRadio.language(code);
    /* The More sheet, if it is open, in the new language — its account row
       wears the name of whoever is signed in, or Account in these words. */
    paintAccountRow();
    renderStoryRing();
    if (dom.stories && !dom.stories.hidden) paintStoryText(state.story.list[state.story.index]);
    syncUrl();
    /* Every label on the page just changed language, and on a phone the rail
       buttons are the only ones whose label is not on screen to change with
       them. So they say themselves again, in the language just picked:
       somebody switching to Ukrainian is telling you they did not read the
       English one. */
    introduceRail();
    TTBTrack.event('language_select', { language: code });
  }

  /* ---------------------------------------------------------------- styles
   * Two palettes, brick and forest. Each is nothing but a block of custom
   * properties in styles.css, so switching one re-colours the whole site
   * without touching a single component rule.
   */

  function isDarkStyle(id) {
    for (var i = 0; i < STYLES.length; i++) {
      if (STYLES[i].id === id) return STYLES[i].dark;
    }
    return false;
  }

  function knownStyle(id) {
    for (var i = 0; i < STYLES.length; i++) if (STYLES[i].id === id) return true;
    return false;
  }

  function pickStyle() {
    var fromUrl = new URLSearchParams(window.location.search).get('style');
    if (fromUrl && knownStyle(fromUrl)) return { style: fromUrl, pinned: true };

    var stored = storeGet(STYLE_KEY);
    if (stored && knownStyle(stored)) return { style: stored, pinned: true };

    return { style: DEFAULT_STYLE, pinned: false };
  }

  function makeTiles(dark) {
    return TTBBasemap.layer(L, { dark: dark });
  }

  function applyStyle(id) {
    document.documentElement.setAttribute('data-style', id);

    var theme = document.querySelector('meta[name="theme-color"]');
    if (theme) theme.setAttribute('content', cssVar('--wash') || '#dceaf9');
  }

  function setStyle(id, opts) {
    if (!knownStyle(id)) return;
    var wasDark = isDarkStyle(state.style);
    state.style = id;
    if (!opts || opts.pin !== false) {
      state.stylePinned = true;
      storeSet(STYLE_KEY, id);
    }

    applyStyle(id);

    /* Only rebuild the basemap when the light/dark side actually changed. */
    if (map && tileLayer && isDarkStyle(id) !== wasDark) {
      /* Swapped while held, it stays held: releaseTiles() puts on the new one. */
      var held = !map.hasLayer(tileLayer);
      map.removeLayer(tileLayer);
      tileLayer = makeTiles(isDarkStyle(id));
      if (!held) {
        tileLayer.addTo(map);
        if (tileLayer.getContainer) tileLayer.getContainer().style.opacity = '';
        /* The other palette is a different set of tiles and none of them are
           warm. Ask for the neighbouring levels again, in the colour now up. */
        warmTiles();
      }
      /* The still map on Discover's card wears the same tiles. */
      if (discover) discover.draw();
    }

    paintMarkers();
    syncUrl();
    if (!opts || opts.pin !== false) TTBTrack.event('style_select', { style: id });
  }

  /* The rail is vertically centred, which collides with the brand card on a
     short window. Nudge it down only when it actually would. */
  function placeRail() {
    if (!dom.rail || !dom.brand) return;
    dom.rail.style.top = '';
    dom.rail.style.bottom = '';
    dom.rail.style.transform = '';
    /* With the sheet up the rail is anchored to its top edge by the
       stylesheet. Pinning a top as well would stretch it between the two. */
    if (isNarrow() && document.body.classList.contains('panel-open')) return;
    /* Measured to the foot of the brand: on a phone the mark and the handle,
       since the sentence is not in the header there. */
    var need = dom.brand.getBoundingClientRect().bottom + 14;
    /* And never so far down that the foot of the rail leaves the screen. The
       locate button used to be the thing it must not land on; the floor is
       the bottom of the window now, less the attribution strip and the same
       gap the rail keeps everywhere else. On a window too short for both, the
       rail stays centred and takes its chances with the card, which is where
       it was before the nudge. On a phone the arrow has gone back to
       standing in that corner — see the media query in assets/styles.css —
       but it is fixed to the window rather than to the rail, so it is not
       what the rail's foot is any more and it moves for nothing. */
    var floor = window.innerHeight - 46 - dom.rail.offsetHeight;
    if (need > floor) need = floor;
    if (dom.rail.getBoundingClientRect().top < need) {
      dom.rail.style.top = need + 'px';
      /* Below 860px the rail is centred by an auto margin between top: 0 and
         bottom: 0 rather than by a transform, so that the arrow fixed in
         the corner measures from the window and not from the rail's box. A
         top pinned against that bottom would only re-centre the rail in what
         is left under the brand instead of putting it where it is wanted. */
      dom.rail.style.bottom = 'auto';
      dom.rail.style.transform = 'none';
    }
  }

  /* One door rather than one per style: with two styles, whichever you
     were looking at, one of them was already pressed and did nothing, and a
     row of four would read like a settings screen. So it is one row behind
     More, and it shows the style you are about to get — the next one in STYLES, which
     alternates light and dark, so every press is a visible change. Written
     against STYLES rather than against the ids, which is why going from two
     to four styles changed nothing in it. */
  function nextStyle() {
    for (var i = 0; i < STYLES.length; i++) {
      if (STYLES[i].id === state.style) return STYLES[(i + 1) % STYLES.length].id;
    }
    return DEFAULT_STYLE;
  }

  function styleKey(id) {
    return 'style' + id.charAt(0).toUpperCase() + id.slice(1);
  }

  /* ------------------------------------------------------------------- map */

  /* hold: the page opens on Discover, and the tiles wait — see releaseTiles(). */
  function initMap(hold) {
    map = L.map('map', {
      zoomControl: false,
      attributionControl: true,
      center: FALLBACK_CENTER,
      zoom: 13,
      minZoom: 10,
      maxZoom: 19,
      zoomAnimation: !reduceMotion(),
      fadeAnimation: !reduceMotion(),
      /* 14.37 is a zoom. Leaflet rounds every zoom it is handed to a whole
         level unless this is off, and a map that can only be on a whole level
         has nothing to be smooth between — see ZOOMING BY THE PIXEL below,
         which is also where the wheel this switches off is rewritten. */
      zoomSnap: 0,
      scrollWheelZoom: false
    });

    tileLayer = makeTiles(isDarkStyle(state.style));
    if (!hold) tileLayer.addTo(map);

    /* The OpenStreetMap and CARTO credits are a licence condition — the
       attribution control stays on the page, always. */
    map.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>');

    takeWheel();

    /* Which pins share a dot depends on the zoom and on nothing else; which
       names fit depends on the whole view, so that one follows the pan too.
       Both go through settled(), which is the one thing that knows a move may
       still be happening. */
    map.on('zoomend', function () { settled(true); });
    map.on('moveend', function () { settled(false); });
  }

  /* --------------------------------------------------- zooming by the pixel
   *
   * Leaflet's own wheel handler gathers forty milliseconds of wheel and then
   * zooms a whole level, animated, to the nearest step. On a mouse that is
   * right: a notch is a step and there is nothing in between to report. On a
   * trackpad it is the wrong shape entirely. A gesture that means "a little
   * closer" arrives as a stream of two-pixel nudges, and the map answers
   * every forty milliseconds with a jump of a whole level and a quarter of a
   * second of animation over it. One gesture in and back out and the map has
   * jumped four times, blurred four times and landed somewhere nobody asked
   * for. That is the complaint, in the words it came in: not smooth at all
   * compared to Google Maps, on a trackpad.
   *
   * So the wheel is ours, and it is three things.
   *
   * A TARGET AND A CHASE. Every wheel event moves a target; a frame loop
   * walks the zoom towards it, closing a third of what is left each frame.
   * That is what makes a mouse notch glide rather than cut, and what keeps a
   * trackpad from being one animation restarted a hundred times: the target
   * is where the gesture is going, and the map is always on its way there.
   *
   * IT MOVES THE MAP THE WAY A PINCH DOES. map._move() with pinch: true is
   * the inside of Leaflet's own two-finger zoom. The reason to borrow it
   * rather than call setView() sixty times a second is that setView rebuilds
   * the tile grid on every call — it would throw away and re-request every
   * tile on screen, every frame. A pinch move only transforms what is already
   * drawn, which is why a phone has always zoomed smoothly here and a
   * trackpad has not. The tile grid looks after itself: a pinch move fires
   * Leaflet's zoom event, the tile layer answers every one of them, and on
   * the frame where the rounded zoom crosses into the next whole level it
   * builds that level's grid on top of the tiles it already has. Nothing
   * here has to notice the crossing, and nothing may: the first version of
   * this called map._resetView() at each one and again when the gesture
   * landed, and _resetView says viewprereset first, which the tile layer
   * answers by throwing away every tile on the screen. The blank quarter of
   * a second before the same tiles faded back in was a blink at every level
   * — and a gesture in and out crosses four or five of them. The landing is
   * instead the end of Leaflet's own animated zoom, in the same three calls
   * _onZoomTransitionEnd makes.
   *
   * These are private methods and they are pinned: index.html loads Leaflet
   * 1.9.4 by version, and TouchZoom in that same file does exactly this a few
   * lines further down. A Leaflet upgrade reads this comment first.
   *
   * IT LANDS WHERE THE FINGERS LEFT IT, nearly. Snapping to a whole level at
   * the end would put the jump back at the one moment the gesture is over and
   * cannot answer for it. But a landing a hair off a level is nobody's
   * intention either, and it costs a permanently scaled tile for nothing, so
   * anything within WHEEL_TIDY of a whole level eases the last of the way on
   * to it. A mouse notch is 0.9 of a level precisely so that it lands, tidied,
   * exactly one level from where it started: the mouse keeps its steps.
   *
   * Anyone who asked their machine for less motion gets the target at once
   * and no chase, which on a trackpad is still smooth — the gesture itself is
   * the animation — and on a mouse is the jump that setting asks for.
   */

  var WHEEL_PX = 140;      /* trackpad pixels to a zoom level */
  var WHEEL_PINCH = 40;    /* ctrl+wheel units to a zoom level */
  var WHEEL_NOTCH = 0.9;   /* one notch of a mouse wheel, in levels */
  var WHEEL_EASE = 0.32;   /* of the gap left, per frame at 60Hz */
  var WHEEL_GAP = 120;     /* ms of quiet that ends a gesture */
  var WHEEL_TIDY = 0.12;   /* land on a whole level from this close in */

  var wheel = {
    to: null,       /* the zoom being travelled to; null when at rest */
    at: null,       /* the place under the pointer, which stays under it */
    pt: null,       /* where the pointer is, in container pixels */
    chase: 0,       /* how much of the gap a frame closes; 1 is no chase */
    frame: 0,
    last: 0,        /* when the last wheel event arrived */
    tick: 0,        /* when the last frame ran */
    tidied: false
  };

  function holdZoom(zoom) {
    return Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), zoom));
  }

  function zooming() { return wheel.to !== null; }

  /* However many notches arrived at once, in zoom levels, and never more than
     three: a flick of a wheel with momentum behind it is still a request to
     go one way, not a request to cross the whole scale. */
  function wheelStep(count) {
    var many = Math.min(Math.abs(count), 3);
    return (count < 0 ? -WHEEL_NOTCH : WHEEL_NOTCH) * many;
  }

  /* How far this event means, in zoom levels.
   *
   * A trackpad sends a stream of small pixel deltas, dozens a second, and is
   * read continuously — WHEEL_PX of them is a level, which is about a level
   * and a half to a comfortable two-finger swipe. A mouse sends one large
   * event per notch and can have a notch be a step, because a notch is one:
   * there is nothing between two of them to report. Two tests say so, and
   * both are conservative. Lines and pages are a mouse outright, nothing else
   * sends them. A hundred pixels or more in one event is the notch Chrome,
   * Edge and Firefox write in pixels.
   *
   * Everything else is read continuously, including a Safari mouse, which
   * writes a notch as forty pixels and is indistinguishable from a brisk
   * trackpad. Three notches to a level there rather than one: slower than it
   * could be, and never a jump. That is the right way round. A test that
   * guessed from the legacy wheelDelta would catch Safari's mouse and would
   * also catch any trackpad whose first pixel happened to land on a multiple
   * of forty — and one jump of a whole level in the middle of a smooth
   * gesture is the thing this file exists to remove.
   *
   * Only the first event of a gesture may be read as a notch at all. Inside a
   * stream, a flick that happens to cross a hundred pixels is a trackpad with
   * momentum behind it, and it is read like the rest of the stream.
   *
   * A pinch on a trackpad arrives as ctrl+wheel, in much smaller numbers —
   * the browser's own page-zoom gesture, which the map takes over rather than
   * let the whole page scale out from under it. */
  function wheelLevels(e, fresh) {
    var up = -e.deltaY;
    if (!up) return 0;
    if (e.ctrlKey) return Math.max(-1, Math.min(1, up / WHEEL_PINCH));
    if (e.deltaMode === 1) return wheelStep(up / 3);        /* lines */
    if (e.deltaMode === 2) return wheelStep(up);            /* pages */
    if (fresh && Math.abs(up) >= 100) return wheelStep(up / 100);
    return up / WHEEL_PX;
  }

  /* One frame of the chase: put the map at `zoom` with the place under the
     pointer still under the pointer. That is the sum setZoomAround does,
     worked in projected pixels at the zoom being moved to, because how many
     pixels a metre is worth changes with every frame of this. */
  function wheelPlace(zoom) {
    var off = wheel.pt.subtract(map.getSize().divideBy(2));
    var centre = map.unproject(map.project(wheel.at, zoom).subtract(off), zoom);
    map._move(centre, zoom, { pinch: true, round: false });
  }

  /* The gesture is over and the map is where it is going. This is the end of
     Leaflet's own animated zoom, _onZoomTransitionEnd, call for call: a zoom
     event with nothing pinch-shaped on it, which the tile layer answers with
     one full update at the level it landed on — the tiles it holds stay where
     they are, the ones it is short of are asked for, and the other levels
     kept for the ride are let go once these have drawn — then move, then the
     pair that ends every move. Still mid-gesture while those fire, so that
     settled() puts them off with the rest and the pins are counted once, on
     the call below, rather than once for zoomend and again for moveend. */
  function wheelLand() {
    map.fire('zoom');
    map.fire('move');
    map._moveEnd(true);
    wheel.to = null;
    settled(true);
  }

  function wheelFrame() {
    wheel.frame = 0;
    if (!zooming()) return;

    var now = Date.now();
    var quiet = now - wheel.last > WHEEL_GAP;
    if (quiet && !wheel.tidied) {
      wheel.tidied = true;
      var whole = Math.round(wheel.to);
      if (Math.abs(wheel.to - whole) < WHEEL_TIDY) wheel.to = holdZoom(whole);
    }

    var zoom = map.getZoom();
    var gap = wheel.to - zoom;
    /* Of the gap, by the frame rather than by the second, so that a 120Hz
       screen does not arrive twice as fast as a 60Hz one. */
    var part = 1 - Math.pow(1 - wheel.chase, Math.min(now - wheel.tick, 64) / 16.7);
    wheel.tick = now;

    var next = Math.abs(gap) < 0.002 ? wheel.to : zoom + gap * part;

    /* The last frame is placed on the target itself rather than within a
       thousandth of it, so that a gesture tidied on to a whole level lands on
       the level and its tiles are drawn at the size they were cut. */
    var done = quiet && Math.abs(wheel.to - next) < 0.002;
    if (done) next = wheel.to;

    wheelPlace(next);

    if (done) { wheelLand(); return; }
    wheel.frame = window.requestAnimationFrame(wheelFrame);
  }

  function takeWheel() {
    map.getContainer().addEventListener('wheel', function (ev) {
      /* The page does not scroll under the map, and neither does the browser
         zoom out from under it on a ctrl+wheel pinch. */
      ev.preventDefault();

      var now = Date.now();
      var fresh = !zooming() || now - wheel.last > WHEEL_GAP;
      var levels = wheelLevels(ev, fresh);
      if (!levels) return;

      if (!zooming()) {
        /* A flyTo still in the air loses to the hand on the trackpad. */
        map._stop();
        map._moveStart(true, false);
        wheel.to = map.getZoom();
        wheel.tick = now;
        /* Asked once a gesture: nobody changes their mind about motion
           halfway through one, and matchMedia is not a per-frame question. */
        wheel.chase = reduceMotion() ? 1 : WHEEL_EASE;
      }

      wheel.last = now;
      wheel.tidied = false;
      wheel.pt = map.mouseEventToContainerPoint(ev);
      wheel.at = map.containerPointToLatLng(wheel.pt);
      wheel.to = holdZoom(wheel.to + levels);

      if (!wheel.frame) wheel.frame = window.requestAnimationFrame(wheelFrame);
    }, { passive: false });
  }

  /* ------------------------------------------------------- when it has moved
   *
   * syncMarkers() walks every place against every other to decide what shares
   * a dot, and paintLabels() walks every place to decide which names fit.
   * Both are fine once at the end of a move and ruinous sixty times a second,
   * and a smooth zoom is sixty Leaflet moves a second. So nothing runs them
   * while the wheel is still turning: a zoomend or moveend that arrives
   * mid-gesture — the landing fires both, one after the other — is put off
   * to a timer, and wheelLand() runs them once itself, after the gesture is
   * over. A cluster re-forming mid-gesture would be wrong anyway: the dots
   * would be rebuilt under a pointer that is still asking a question.
   */
  var SETTLE_MS = 160;
  var WARM_MS = 400;

  var settleTimer = 0;
  var warmTimer = 0;

  function settled(zoomed) {
    if (zooming()) {
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(function () { settled(true); }, SETTLE_MS);
      return;
    }
    window.clearTimeout(settleTimer);
    if (zoomed) syncMarkers();
    paintLabels();
    warmTiles();
    /* The find bar searches the part of the map on screen once it is zoomed
       in — see findArea() — so a dropdown left open across a move is asked
       again about where the map is now. */
    if (state.find && dom.findOut && !dom.findOut.hidden) renderFound();
  }

  /* The tiles either side of the one on screen, fetched into the browser's
     cache while nobody is asking for them, so that the next zoom draws out of
     the cache instead of the network. TTBBasemap.warm() is the whole of it
     and says why; this only names the palette that is up and keeps the work
     off the frame the move ended on. */
  function warmTiles() {
    window.clearTimeout(warmTimer);
    warmTimer = window.setTimeout(function () {
      if (map && map.hasLayer(tileLayer)) TTBBasemap.warm(map, { dark: isDarkStyle(state.style) });
    }, WARM_MS);
  }

  /* THE MAP UNDER DISCOVER WAITS FOR THE CARD. A bare address opens on
     Discover with the whole map built underneath it, hidden, and a map with
     its tiles on asks for every one of them at once — eighty-odd for the
     view and the ring Leaflet keeps round it, then the levels either side
     from warmTiles() — on a page where the only map anybody can see is the
     card's. On a first visit the card's streets waited in line behind all
     of them, and the card stood as pins on bare cream for seconds
     (2026-11-29). So boot builds the map without them, and they go on here:
     when the card's streets are in, which discover.js says through drawn(),
     or when the map comes up first, from standOnDiscover(). By the time
     anybody presses Open map they have mostly arrived. Called again after
     that, it is nothing. */
  function releaseTiles() {
    if (!map || map.hasLayer(tileLayer)) return;
    tileLayer.addTo(map);
    warmTiles();
  }

  /* The icon every pin is built from. One box, one span: the box is the
     anchor and takes no pointer, the span is the mark and takes all of them,
     so a tap only ever lands on the picture you can see rather than on the
     empty corners of a 46px square. Its size and its collar are set in
     dressPin, which is the one place that knows what a pin is saying. */
  function pinIcon() {
    return L.divIcon({
      className: 'pin-mark',
      html: '<span class="pin-face"></span>',
      iconSize: [PIN_BOX, PIN_BOX],
      iconAnchor: [PIN_BOX / 2, PIN_BOX / 2],
      tooltipAnchor: [0, 0]
    });
  }

  function buildMarkers() {
    var muted = cssVar('--muted') || '#536879';

    /* Both rolls: the map's places, and the stand-ins for a list's places that
       are not on it. Built at boot, when both are settled — the list arrives
       with the same Promise.all as restaurants.json.

       The stand-ins are the half that does not stay. A chip drops the list
       and dropPins() takes them off again; Back puts them back. So the body
       of this loop is a function of its own rather than a closure over the
       boot pass, and nothing here may assume it runs once. */
    allPlaces().forEach(function (place) { addPin(place, muted); });

    fitToPins();
    paintMarkers();   /* also syncs; gives every pin its filmed or unfilmed face */
  }

  /* The stand-ins going on and coming off, without disturbing the seventy-six
     that were on the map before anybody opened a link or looked one up. addPin() is skipped for
     a place that already has a marker: restoring is idempotent, and building
     a second Leaflet marker over the first would leave the first on the map
     with nothing left holding a reference to it. */
  function addPins(places) {
    var muted = cssVar('--muted') || '#536879';
    places.forEach(function (place) {
      if (!markers[place.id]) addPin(place, muted);
    });
  }

  function dropPins(places) {
    places.forEach(function (place) {
      var marker = markers[place.id];
      if (marker) {
        if (map && map.hasLayer(marker)) map.removeLayer(marker);
        /* Out of the register as well as off the map. syncMarkers() walks
           allPlaces() to decide what to hide, and a stand-in is not in
           allPlaces() any more — so a marker left behind here is one nothing
           would ever hide again: a pin for a place the map has forgotten,
           sitting there until the page is reloaded. */
        delete markers[place.id];
      }
      var ring = closedRings[place.id];
      if (ring) {
        if (map && map.hasLayer(ring)) map.removeLayer(ring);
        delete closedRings[place.id];
      }
    });
  }

  function addPin(place, muted) {
    var marker = L.marker([place.lat, place.lng], {
      icon: pinIcon(),
      keyboard: false,        /* the button semantics are added by hand below */
      bubblingMouseEvents: false
    });

    /* A text node, never the name as a string — tooltipFor() says why. */
    marker.bindTooltip(document.createTextNode(place.name), {
      className: 'pin-tip',
      direction: 'top',
      offset: [0, -15],
      opacity: 1
    });

    marker.on('click', function () { selectPlace(place.id, { fly: false }); });

    /* Leaflet builds a fresh element every time the marker is re-attached —
       clustering takes pins off the map and puts them back all day — so the
       button semantics and the pin's face are applied on every add, not
       once at construction. */
    marker.on('add', function () {
      var node = marker.getElement();
      if (!node) return;
      node.setAttribute('tabindex', '0');
      node.setAttribute('role', 'button');
      node.setAttribute('aria-label', t('openPlace', { name: place.name }) +
        (place.closed ? ', ' + shutWord(place) : ''));
      node.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
          ev.preventDefault();
          selectPlace(place.id, { fly: false });
        }
      });
      dressPin(place);
    });

    markers[place.id] = marker;
    marker.addTo(map);

    /* A shut place gets a second mark rather than a quieter version of the
       first one. Greying the dot was all it had, and grey is also what a
       write-up-only place looks like from three streets away — so the one
       thing worth knowing before you walk there was said in the same
       language as how much there is to read about it. The ring is drawn
       outside the pin, dashed, so the mark underneath keeps saying what
       there is to watch: a closed place you can still see a reel of is a
       full-collared mark inside a broken circle, two facts at once. Both
       kinds of shut door get the ring — it says "not tonight" — and only the
       one that is shut for good loses its colour; see dressPin(). */
    if (place.closed) {
      var ring = L.circleMarker([place.lat, place.lng], {
        radius: PIN_D / 2 + 4,
        weight: 1.5,
        color: muted,
        opacity: .9,
        dashArray: '2 3',
        fill: false,
        className: 'pin-shut',
        interactive: false
      });
      closedRings[place.id] = ring;
      ring.addTo(map);
      if (ring.bringToBack) ring.bringToBack();
    }
  }

  /* Four places sit 7km out. Fitting every one of them on a phone squeezes
     the fifty in the middle into a thumbnail, where the whole city is a
     single dot however it is drawn. So the fit has a floor: open on Tallinn,
     with the far ones a zoom-out away. */
  var FIT_FLOOR = 12;

  /* Move the map, over any distance. Leaflet's animated setView only works
     over short hops: hand it a target across the city and it starts a zoom
     animation whose CSS transition never runs, so the map ends the call
     exactly where it began — silently. That is the whole bug behind a filter
     chip that appears to do nothing. flyTo crosses the distance properly, and
     the arc it draws is the zoom-out-and-back-in the move actually is, so it
     takes every jump the current view does not already contain.

     AND IT TRAVELS RATHER THAN CUTS. Leaflet's own pan animation is a quarter
     of a second, which reads as the city being put somewhere else rather than
     going there — and this map moves under somebody who is in the middle of
     reading it, every time a place opens beside the list and the pin it is
     about has to come out from behind the panel — and it moves under a pointer
     resting on a row, which is a peek rather than a decision and wants to be
     quieter still. PAN_MS is 1.1s, slow enough that the eye follows the
     streets across rather than losing one city and finding another. FLY_MS is
     1.2s: flyTo arcs out and back, so it has further to cover and may take a
     little longer over it.

     Only the duration, because only the duration arrives: setView copies
     `animate` and `duration` into the pan options it hands the animation and
     leaves everything else behind, so an easeLinearity passed here is a line
     that reads as a decision and is thrown away. The curve is Leaflet's.

     Anyone who asked their machine for less motion gets neither, which is the
     first line of the function and the same answer the rest of the site
     gives. */
  var PAN_MS = 1.1;
  var FLY_MS = 1.2;

  function travelTo(centre, zoom, animate) {
    if (!animate || reduceMotion()) { map.setView(centre, zoom, { animate: false }); return; }
    if (map.getBounds().contains(centre) && Math.abs(zoom - map.getZoom()) <= 2) {
      map.setView(centre, zoom, { animate: true, duration: PAN_MS });
      return;
    }
    map.flyTo(centre, zoom, { duration: FLY_MS });
  }

  /* Frame a set of points. The zoom is worked out before the map moves rather
     than read back after a fitBounds: an animated fit does not report its new
     zoom until the animation has finished, so a floor applied afterwards
     would undo the move it was meant to correct.

     opts.floor lifts the low end (FIT_FLOOR by default, 0 to allow the whole
     way out to minZoom), opts.maxZoom caps the near end, opts.animate glides
     rather than jumps, opts.clearPanel fits into the strip of map the panel
     leaves rather than into the whole window. */
  function fitLatLngs(pts, opts) {
    if (!map || !pts.length) return;
    var o = opts || {};
    var bounds = L.latLngBounds(pts);
    var pad = isNarrow() ? L.point(48, 48) : L.point(96, 96);

    /* What stands on the map, as how far it reaches in from each side: the
       panel on the bottom of a phone and the right of a desktop, when the fit
       is asked to clear it, and otherwise the phone's floating chrome. A pin
       underneath either is not on screen in any sense a visitor would accept
       — the same judgement anyInView() already makes.

       All of it is added to the padding, and the centre is moved by half the
       difference between opposite sides. getBoundsZoom takes its padding as
       the total across both sides — it subtracts the point from the map's
       size — so that is the covered room taken out of the fit, and the move
       puts the set in the middle of what is left. It added half the panel for
       a long time, on the reading that the padding was per side, which left
       every fit into the strip a zoom level too close: the pair frameHere()
       frames arrived with one of the two under the panel as often as not.

       The panel is asked for rather than assumed: most fits on this map happen
       with the panel shut or about to shut, and a fit that always allowed for
       one would leave the map sitting off-centre for them. */
    var cover = null;
    if (o.clearPanel && dom.panel.classList.contains('is-open')) {
      cover = stripCover();
    } else if (isNarrow() && !document.body.classList.contains('panel-open')) {
      /* The chrome on its own, which on a phone is standing on the map rather
         than beside it: the name, the find bar and Filters across the top,
         the rail down the left and the arrow in the bottom corner. A
         symmetric 24px each side framed the city as though none of them were
         there, so the first thing a stranger saw was a cluster half under the
         die and a pin under Ask — places the page had drawn and then
         covered. */
      cover = chromeCover();
    }
    if (cover) pad = L.point(pad.x + cover.l + cover.r, pad.y + cover.t + cover.b);

    /* Down to the whole level below. getBoundsZoom used to do the rounding
       itself; it rounds to zoomSnap, which is now off so that the wheel can
       land between levels, and a fit is not a gesture — nothing is holding it
       between two levels, so it goes to the one it can show whole. */
    var floor = o.floor == null ? FIT_FLOOR : o.floor;
    var zoom = Math.max(
      Math.min(Math.floor(map.getBoundsZoom(bounds, false, pad)), o.maxZoom == null ? 16 : o.maxZoom),
      floor
    );

    var centre = bounds.getCenter();
    if (cover) {
      /* In projected pixels at the zoom being flown to, not at the current
         one: the same number of pixels is a different distance at each zoom,
         and the move has not happened yet. */
      var off = map.project(centre, zoom);
      off.x -= (cover.l - cover.r) / 2;
      off.y -= (cover.t - cover.b) / 2;
      centre = map.unproject(off, zoom);
    }

    travelTo(centre, zoom, !!o.animate);
  }

  /* How far in from each edge of the map the phone's floating chrome reaches,
     in pixels: the top row down to the foot of Filters, the rail's discs
     while it is a column down the left, and the arrow's top in the bottom
     corner. Nothing reaches in from the right. Measured rather than written
     down, because the top row is a different height in every language and
     the rail grows a pill when the account answers. Null when what is left
     would be too small to frame anything in, which is the same answer
     fitLatLngs gives a sheet dragged to full height. */
  function chromeCover() {
    var box = map.getContainer().getBoundingClientRect();
    var c = { l: 0, t: 0, r: 0, b: 0 };
    var bar = document.getElementById('filter-bar');
    var r = bar && bar.getBoundingClientRect();
    if (r && r.height) c.t = Math.max(0, r.bottom - box.top);
    /* A shut pill is a disc, so its height is its width; the rail's own right
       edge is not used because a pill opening its label mid-introduction
       would pad the fit for words that are about to go. */
    r = dom.rail && dom.rail.getBoundingClientRect();
    if (r && r.height > r.width) c.l = Math.max(0, r.left - box.left + dom.btnRandom.offsetHeight);
    r = dom.btnLocate && !dom.btnLocate.hidden && dom.btnLocate.getBoundingClientRect();
    if (r && r.height) c.b = Math.max(0, box.bottom - r.top);
    if (c.l > box.width - 160 || c.t + c.b > box.height - 160) return null;
    return c;
  }

  /* The same measurement with a place or the list open, for a fit that has
     to land in the strip the panel leaves — frameHere() putting you beside
     the nearest place, frameWithHere() putting you beside a roll. The panel
     is the side it covers, and the chrome still stands on what is left of
     the map: the top row down to the foot of the filter bar, and then the
     rail — on a phone a row of discs riding on the sheet's top edge with the
     arrow in the other corner, so the strip ends at the top of the taller of
     the two rather than of the sheet; above 860px
     a column down the left, which the fit clears by its right edge. Without
     that, a fit of two points put the one nearer the top under the brand
     card. Null for a sheet dragged to full height, which leaves no strip to
     fit into, so the plain fit is the honest answer; and just the panel when
     the chrome would leave too little to frame anything in. */
  function stripCover() {
    var box = map.getContainer().getBoundingClientRect();
    var narrow = isNarrow();
    var behind = narrow ? dom.panel.offsetHeight : dom.panel.offsetWidth;
    if (behind > (narrow ? box.height : box.width) - 120) return null;

    var panel = narrow ? { l: 0, t: 0, r: 0, b: behind } : { l: 0, t: 0, r: behind, b: 0 };
    var c = { l: 0, t: 0, r: panel.r, b: panel.b };
    var bar = dom.filterBar && dom.filterBar.getBoundingClientRect();
    if (bar && bar.height) c.t = Math.max(0, bar.bottom - box.top);
    var rail = dom.rail && dom.rail.getBoundingClientRect();
    if (rail && rail.height) {
      if (narrow && rail.height < rail.width) c.b = Math.max(c.b, box.bottom - rail.top);
      if (!narrow && rail.height > rail.width) c.l = Math.max(0, rail.right - box.left);
    }
    /* The arrow rides the same edge in the other corner, and stands taller
       than the row of discs. */
    var arrow = narrow && dom.btnLocate && !dom.btnLocate.hidden && dom.btnLocate.getBoundingClientRect();
    if (arrow && arrow.height && arrow.top > c.t) c.b = Math.max(c.b, box.bottom - arrow.top);
    if (c.l + c.r > box.width - 160 || c.t + c.b > box.height - 160) return panel;
    return c;
  }

  function fitToPins(opts) {
    var pool = visiblePlaces();
    /* A filter — or a list — matching nothing: fall back to the map rather
       than to an empty bounds, which frames nowhere. */
    if (!pool.length) pool = state.places;
    fitLatLngs(pool.map(function (p) { return [p.lat, p.lng]; }), opts);
  }

  /* Is any of this lot actually on the screen as it stands? Measured against
     the strip of map you can see rather than the map's full bounds: the panel
     covers the bottom of a phone and the right of a desktop, and a pin
     underneath it is not on screen in any sense a visitor would accept.

     With the sheet dragged to full height there is no strip left to judge, so
     the answer is yes — a map nobody can see is not worth moving. */
  function anyInView(places) {
    if (!map || !places.length) return false;
    var size = map.getSize();
    var right = size.x;
    var bottom = size.y;

    if (dom.panel.classList.contains('is-open')) {
      if (isNarrow()) bottom = size.y - dom.panel.offsetHeight;
      else right = size.x - dom.panel.offsetWidth;
    }
    if (bottom < 80 || right < 80) return true;

    return places.some(function (p) {
      var pt = map.latLngToContainerPoint([p.lat, p.lng]);
      return pt.x >= 0 && pt.x <= right && pt.y >= 0 && pt.y <= bottom;
    });
  }

  /* --------------------------------------------------------------- chosen
   * Whichever place is open has to be obvious on the map, especially after
   * Surprise me — otherwise the panel names somewhere and you have no idea
   * which of forty dots it is.
   *
   * Three things mark it: the mark grows and its collar takes the brighter
   * accent, a ring is drawn around it, and its name label is pinned open
   * instead of waiting for a hover it will never get on a phone.
   */

  /* Four, and --accent is deliberately not among them any more. A pin's
     ordinary tone is a class on its node — see TTBPins.dress() — so the only
     colours read here are the ones that outrank a choice: lit for the open
     pin and the one you last had open, muted for a place that has shut, and
     the two the locate dot is drawn from. */
  function markerColours() {
    return {
      lit: cssVar('--accent-lit') || '#0072ce',
      muted: cssVar('--muted') || '#536879',
      paper: cssVar('--paper') || '#f2f8ff',
      here: cssVar('--here') || '#c1420b',
      /* The way there, keyed by /api/v1/route's own mode — routeStretch(). */
      foot: cssVar('--way-foot') || '#1a8f4c',
      bike: cssVar('--way-bike') || '#7ab317',
      bus: cssVar('--way-bus') || '#e08a1e',
      car: cssVar('--way-car') || '#d23b3b'
    };
  }

  /* Chosen is the place whose panel is open; kept is the place the map is
     still holding lit without one — the one whose panel was open until you
     shut it, or the one a row on a list's own page sent you here standing on,
     see standOn(). Both are lit — bigger, named, haloed, never folded into a
     cluster — because both answer the same question about where something is.
     Kept is drawn a step down from chosen, so the map still says which of the
     two you are in. */
  function isChosen(place) { return !!place && place.id === state.selected; }
  function isKept(place) {
    return !!place && !!state.marked && place.id === state.marked && place.id !== state.selected;
  }
  function isLit(place) { return isChosen(place) || isKept(place); }

  function pinSize(place) {
    if (isChosen(place)) return PIN_D_SELECTED;
    if (isKept(place)) return PIN_D_KEPT;
    /* The three readings are three amounts of MY writing about a place, and a
       stand-in has none of them — so it is not the quietest of the three, it
       is outside the scale. It used to draw at PIN_D_WORDS, which made
       somebody's whole top ten the smallest thing on the map; and a glyph at
       17px is a smudge where the mark at 17px was still a mark. */
    if (place.standIn) return PIN_D;
    return pinDepth(place) === 'words' ? PIN_D_WORDS : PIN_D;
  }

  /* Which pin a place draws, and in which tone. The order is the feature —
     see "The pins" in docs/handbook.md.

     A place on my map is the mark, always. Not "unless the list said
     otherwise": the mouth is this site saying it has eaten there, so a list
     that chose a croissant and holds one of mine gets a croissant and a
     mouth. There is no glyph id that reaches it — 'mark' is not in
     TTBPins.GLYPHS and nothing in a request can name it.

     A stand-in that a list put on the screen wears that list's choice, which
     is what makes ten pins read as one person's ten. A stand-in that arrived
     any other way — the chat answering on the whole city — wears what it
     IS, read out of the kinds Google already sent with it. */
  function pinOf(place) {
    if (!place.standIn) return 'mark';
    if (state.list && isOnList(place.id)) return TTBPins.ofList(state.list);
    return TTBPins.forKinds(place.kitchens, place.types, place.kind);
  }

  /* How much of a place there is to look at, which is what the pin says:
     something to watch, something to look at, or the write-up alone. */
  function pinDepth(place) {
    if (place.reel) return 'reel';
    if (place.photos && place.photos.length) return 'photos';
    return 'words';
  }

  /* The pin's collar, drawn small: solid, a ring, a speck. Not a play triangle
     and a camera — those say what the word beside them already says, and at
     9px a camera is a smudge anyway. Echoing the pin is the one thing the
     badge can do that the word cannot: it makes every row a key to the map,
     so the three kinds of pin out there stop needing to be guessed at. */
  var DEPTH_GLYPH = {
    reel: '<svg viewBox="0 0 10 10" focusable="false"><circle cx="5" cy="5" r="3.9"/></svg>',
    photos: '<svg viewBox="0 0 10 10" focusable="false"><path fill-rule="evenodd" d="M5 1.1a3.9 3.9 0 100 7.8 3.9 3.9 0 000-7.8zm0 1.7a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4z"/></svg>',
    words: '<svg viewBox="0 0 10 10" focusable="false"><circle cx="5" cy="5" r="2.2"/></svg>'
  };

  /* The pin's three-way, said in words. A pin on the map is only legible when
     you already know the code and can compare it with its neighbours; a row
     in the list has neither, so it carries the name and the badge both. Same
     order of weight as the pins: the filmed places take the accent, the
     photographed ones an outline, and the rest a hairline the eye slides
     over.

     Instagram's word and TikTok's word are not the same word, and the rest of
     the page is careful about that, so the mark is too. */
  function depthMarkKey(place) {
    var depth = pinDepth(place);
    return depth === 'reel'
      ? (reelProvider(place.reel) === 'tiktok' ? 'markVideo' : 'markReel')
      : depth === 'photos' ? 'markPhotos' : 'markNone';
  }

  /* The dashed ring off the map, shrunk to badge size. The word "Closed" is
     the part you read; the ring is the part that tells you the broken circle
     around a dot out there is the same fact, so the map stops needing a key
     printed next to it. */
  var SHUT_GLYPH = '<svg viewBox="0 0 10 10" focusable="false"><circle cx="5" cy="5" r="3.9" stroke-dasharray="1.7 1.7"/></svg>';

  /* The play mark on the button that stands in for the player on a phone —
     watchButton(). A triangle, the one shape everybody reads as "a video". */
  var PLAY_GLYPH = '<svg viewBox="0 0 10 10" focusable="false"><path d="M3 1.8v6.4L8.4 5z"/></svg>';

  /* The pencil on the owner's Edit row at the foot of a place. */
  var EDIT_GLYPH = '<svg viewBox="0 0 24 24" focusable="false"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';

  /* Two kinds of shut door. `closed: true` is for good; `closed:
     "temporary"` is a door that should open again — Google's word for it,
     raised and lowered from the admin page's Google tab rather than by hand,
     see **Close a place instead of deleting it** in docs/handbook.md. Everything
     that asks "is it shut?" still asks `place.closed`, because a visitor is
     not sent to either; what differs is the word beside it, the note under
     it, and whether the pin keeps its colour. */
  function isPaused(place) {
    return place.closed === 'temporary';
  }

  /* The one-word badge, in whichever of the two shapes the place is in. The
     temporary one borrows the directory's phrase — venuesShutFor is what the
     "According to Google" block already prints for the same fact. */
  function shutWord(place) {
    return t(isPaused(place) ? 'venuesShutFor' : 'closed');
  }

  function shutMark(place) {
    return el('span', { className: 'shut-mark' }, [
      el('span', { className: 'shut-glyph', 'aria-hidden': 'true', html: SHUT_GLYPH }),
      el('span', { textContent: shutWord(place) })
    ]);
  }

  /* A closed place is not one fact but two, and the second one is the reason
     the entry is still here: the door is shut, and the reel is not. So the
     note says what is left rather than only what is gone, in whichever of
     the three shapes the place has — Instagram's word, TikTok's word, the
     photos, or nothing to see, which is the only case the plain note covers
     and the only case it ever read right in. */
  function closedNoteKey(place) {
    if (isPaused(place)) return 'closedTempNote';
    var depth = pinDepth(place);
    if (depth === 'reel') {
      return reelProvider(place.reel) === 'tiktok' ? 'closedVideoNote' : 'closedReelNote';
    }
    return depth === 'photos' ? 'closedPhotosNote' : 'closedNote';
  }

  function depthMark(place) {
    var depth = pinDepth(place);
    var key = depthMarkKey(place);
    return el('span', { className: 'depth-mark is-' + depth }, [
      el('span', { className: 'depth-glyph', 'aria-hidden': 'true', html: DEPTH_GLYPH[depth] }),
      el('span', { textContent: t(key) })
    ]);
  }

  /* A name standing open on the map is part of the pin, so it opens the place
     the same way the dot does. Leaflet's own `interactive` does the work: it
     lets pointer events reach the label and makes the marker the label's event
     parent, so one click handler serves both. A hover tooltip stays inert —
     it is only there because the pointer is already on the dot. */
  /* Three readings, not two: the open one wears the accent, the one you last
     had open wears the same label a shade quieter, and the rest are the grey
     names that fit.

     The name goes in as a text node. Leaflet writes a string tooltip with
     innerHTML, and a name here is not always one I typed: the Google rows
     anybody can add from the find bar carry whatever the business called
     itself on Google, so a name with markup in it would have run on every
     phone that drew its pin. A node is appended as it is, and reads exactly
     the same for every name that was only ever a name. */
  function tooltipFor(marker, name, permanent, chosen, kept) {
    marker.unbindTooltip();
    marker.bindTooltip(document.createTextNode(name), {
      className: 'pin-tip' + (chosen ? ' pin-tip-on' : '') +
        (kept ? ' pin-tip-kept' : '') +
        (permanent && !chosen && !kept ? ' pin-tip-quiet' : ''),
      direction: 'top',
      offset: [0, chosen ? -23 : (kept ? -20 : (permanent ? -18 : -15))],
      opacity: 1,
      interactive: !!permanent,
      permanent: !!permanent
    });
  }

  /* ---------------------------------------------------------------- labels
   * Past a certain zoom the dots stop being enough: you are looking at a
   * street, not a city, and the question becomes which place is which. So
   * pins start carrying their names.
   *
   * Not all of them. A label is wide and a pin is 14px, so the names are laid
   * out greedily and any that would land on top of one already placed is
   * dropped. Width is estimated from the character count rather than measured,
   * because measuring means putting the label in the page first, which is the
   * thing being decided. The chosen place is placed before everything else and
   * so always keeps its name.
   *
   * Recomputed on pan as well as zoom, unlike the clustering, because which
   * labels fit depends on what is actually on the screen.
   */
  var LABEL_ZOOM = 14;
  var LABEL_H = 24;
  var soloPins = {};

  function labelBox(place) {
    var pt = map.latLngToContainerPoint([place.lat, place.lng]);
    var w = 20 + place.name.length * 7.3;   /* padding plus the display face */
    return { x: pt.x - w / 2, y: pt.y - 19 - LABEL_H, w: w, h: LABEL_H, px: pt.x, py: pt.y };
  }

  function hits(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function labelPlan() {
    var plan = {};
    if (!map || map.getZoom() < LABEL_ZOOM) return plan;

    var size = map.getSize();
    var queue = visiblePlaces().filter(function (p) { return soloPins[p.id]; });

    /* The dots are obstacles too. A name laid over a pin or a cluster count
       hides the very thing it is naming. */
    var taken = [];
    queue.forEach(function (p) {
      var pt = map.latLngToContainerPoint([p.lat, p.lng]);
      var r = Math.max(pinSize(p), PIN_D) / 2 + 2;
      taken.push({ x: pt.x - r, y: pt.y - r, w: r * 2, h: r * 2 });
    });
    clusterPins.forEach(function (pin) {
      var pt = map.latLngToContainerPoint(pin.getLatLng());
      var r = (pin.options.icon.options.iconSize[0] / 2) + 3;
      taken.push({ x: pt.x - r, y: pt.y - r, w: r * 2, h: r * 2 });
    });

    /* The lit places first, so a collision never costs one of them its name. */
    queue.sort(function (a, b) {
      if (isLit(a) === isLit(b)) return 0;
      return isLit(a) ? -1 : 1;
    });

    queue.forEach(function (place) {
      var box = labelBox(place);
      /* The whole label has to fit, not just the pin under it: half a name
         sliced off by the window edge is worse than no name. */
      if (box.x < 4 || box.x + box.w > size.x - 4 || box.y < 4 || box.y + box.h > size.y) return;
      for (var i = 0; i < taken.length; i++) if (hits(box, taken[i])) return;
      taken.push(box);
      plan[place.id] = true;
    });
    return plan;
  }

  function paintLabels() {
    if (!map) return;
    var plan = labelPlan();
    allPlaces().forEach(function (place) {
      var marker = markers[place.id];
      if (!marker) return;
      var chosen = isChosen(place);
      var kept = isKept(place);
      /* A lit place keeps its name whatever the layout said: it is the one
         the map is being asked about. */
      var wants = chosen || kept || !!plan[place.id];
      var tip = marker.getTooltip();
      var cls = (tip && tip.options.className) || '';
      var isOn = !!(tip && tip.options.permanent);
      var wasChosen = cls.indexOf('pin-tip-on') !== -1;
      var wasKept = cls.indexOf('pin-tip-kept') !== -1;
      if (!tip || isOn !== wants || wasChosen !== chosen || wasKept !== kept) {
        tooltipFor(marker, place.name, wants, chosen, kept);
      }
    });
  }

  function clearHalo() {
    if (haloMarker && map) map.removeLayer(haloMarker);
    haloMarker = null;
  }

  /* What a pin wears whatever the map is doing: which of the three readings
     below it is, how big, and the mouth or a glyph with the tone that goes
     with it. The half of dressPin() that is about the place and not about
     the selection, and so the whole of what the still map on Discover's card
     needs — it has nothing chosen on it.

     The glyph is written into the face rather than onto the node, because
     Leaflet owns the pair and .pin-face is the half that takes the pointer;
     the tone is a class, and the stylesheet owns the colour. */
  function wearPin(node, place) {
    var depth = pinDepth(place);
    node.classList.add('pin-mark');
    ['reel', 'photos', 'words'].forEach(function (kind) {
      node.classList.toggle('is-' + kind, depth === kind);
    });
    node.style.setProperty('--pin-d', pinSize(place) + 'px');
    var wears = pinOf(place);
    TTBPins.dress(node, wears);
    var face = node.querySelector('.pin-face');
    if (face) face.textContent = wears === 'mark' ? '' : TTBPins.glyph(wears);
  }

  /* One pin, dressed for what it is saying. The picture is the same on every
     one of them — that is the point of it — so the three readings that used
     to be solid, hollow and small-and-faint are carried by the collar drawn
     round the mark and by how big the mark is:

       filmed          full size, a solid collar in the accent
       photographed    full size, a paper gap and then a hairline — hollow
       write-up only   smaller, quieter, a hairline collar

     The chosen place keeps whichever of the three it is, so selecting one
     never hides what there is to see in it; it grows instead, and takes the
     lit tone and the halo. Closed outranks chosen: a shut place keeps the
     muted tone and the mark goes grey, which the broken circle round it says
     a second time.

     The shape work is all in the stylesheet — this hands it the two things
     only the script knows, the diameter and the tone, and the classes that
     say which of the three readings to draw. */
  function dressPin(place, colours) {
    var marker = markers[place.id];
    if (!marker) return;
    var node = marker.getElement();
    if (!node) return;              /* swallowed by a cluster, nothing to dress */

    /* Reading four custom properties off the root is a layout question, so
       the caller passes them in when it is dressing all seventy at once. */
    var c = colours || markerColours();
    var chosen = isChosen(place);
    var kept = isKept(place);

    wearPin(node, place);
    node.classList.toggle('is-chosen', chosen);
    node.classList.toggle('is-kept', kept);
    node.classList.toggle('is-shut', !!place.closed);
    node.classList.toggle('is-paused', isPaused(place));

    /* Three states outrank whatever the pin chose, and all three are about
       this map rather than about the place: shut for good, open, and the one
       you last had open. An inline custom property beats the tone class, so
       saying it here is the whole of how it wins — and removing it is the
       whole of how the choice comes back. A place shut for the moment is
       none of the three: it keeps its own tone, faded by the stylesheet, so
       that grey means gone and faded means paused — and it does not light up
       when chosen either, for the same reason a closed one does not. */
    if (place.closed === true) node.style.setProperty('--pin-tone', c.muted);
    else if (place.closed) node.style.removeProperty('--pin-tone');
    else if (chosen || kept) node.style.setProperty('--pin-tone', c.lit);
    else node.style.removeProperty('--pin-tone');

    /* No bringToFront on an icon marker; the stacking is the z offset. The
       kept pin sits above the crowd and under the open one. */
    if (marker.setZIndexOffset) marker.setZIndexOffset(chosen ? 400 : (kept ? 300 : 0));
  }

  /* Paints every pin for the current selection and the current style. Doubles
     as the restyle hook, so a style change keeps the selection visible. */
  function paintMarkers() {
    var c = markerColours();
    syncMarkers();

    allPlaces().forEach(function (place) {
      var marker = markers[place.id];
      if (!marker) return;

      dressPin(place, c);

      var ring = closedRings[place.id];
      if (ring) {
        ring.setStyle({ color: c.muted });
        ring.setRadius(Math.max(pinSize(place), PIN_D) / 2 + 4);
      }
    });

    paintLabels();

    clearHalo();
    /* The halo follows the lit place, which is the open one while a panel is
       open and the one you last had open once it is shut. */
    var place = byId(state.selected || state.marked);
    if (place && map) {
      var lit = isChosen(place);
      haloMarker = L.circleMarker([place.lat, place.lng], {
        radius: pinSize(place) / 2 + 7,
        weight: 2,
        color: c.lit,
        opacity: lit ? .85 : .6,
        fill: false,
        className: 'pin-halo' + (lit ? '' : ' pin-halo-kept'),
        interactive: false
      }).addTo(map);
      if (haloMarker.bringToBack) haloMarker.bringToBack();
    }

    if (hereMarker) {
      hereMarker.setStyle({ color: c.paper, fillColor: c.here });
    }
    if (hereAccuracy) {
      hereAccuracy.setStyle({ color: c.here, fillColor: c.here });
    }
    if (routeLine) {
      routeLine.eachLayer(function (stretch) {
        if (stretch.options.tone) stretch.setStyle({ color: c[stretch.options.tone] });
      });
    }
  }

  /* Centre the chosen place in the part of the map you can actually see. The
     panel covers the right on desktop and the bottom on a phone, so centring
     on the container would park the pin underneath it. */
  var lastSheetKey = null;

  function focusOn(place, zoomIn) {
    if (!map) return;
    var size = map.getSize();
    /* Never back out: a place you have gone to the trouble of opening is a
       street question, so the map comes in to FOCUS_ZOOM if it is further out
       than that and stays where it is if you had already gone closer. */
    var zoom = zoomIn ? Math.max(map.getZoom(), FOCUS_ZOOM) : map.getZoom();

    var wantX = size.x / 2;
    var wantY = size.y / 2;

    if (dom.panel.classList.contains('is-open')) {
      if (isNarrow()) {
        var strip = size.y - dom.panel.offsetHeight;
        /* keep clear of the brand card at the top of the strip */
        wantY = Math.min(Math.max(strip / 2 + 26, 104), Math.max(strip - 24, 104));
      } else {
        wantX = Math.max((size.x - dom.panel.offsetWidth - 32) / 2, 80);
      }
    }

    var pt = map.project([place.lat, place.lng], zoom);
    var centre = map.unproject(pt.add(L.point(size.x / 2 - wantX, size.y / 2 - wantY)), zoom);
    travelTo(centre, zoom, true);
  }

  /* focusOn measures the sheet to find the strip of map left over, so it has
     to wait whenever the sheet is on its way to a new height. Opening one
     place while another is already open changes nothing about that height,
     and those moves stay immediate. */
  function sheetKey() {
    var cls = document.body.classList;
    return state.view + '|' +
      (cls.contains('sheet-peek') ? 'peek' : cls.contains('sheet-full') ? 'full' : 'low');
  }

  /* The 300ms wait below outlives plenty on a phone — a find pick cleared
     before its own sheet has settled, say — and an uncancelled one goes on
     to fly the map back in on a place nobody is looking at any more. This is
     the one place that fires it, so it is also the one place that can take
     it back: refocus() replaces its own wait rather than stacking a second
     one, and cancelRefocus() lets somebody who is about to move the map for
     an unrelated reason — the find bar flying back to where it stood before
     a search, so far the only caller — make sure this does not undo it a
     moment later. */
  var refocusTimer = null;

  function cancelRefocus() {
    if (refocusTimer) { window.clearTimeout(refocusTimer); refocusTimer = null; }
  }

  function refocus(place, zoomIn, withHere) {
    var key = sheetKey();
    var resizing = isNarrow() && key !== lastSheetKey;
    lastSheetKey = key;
    cancelRefocus();
    var go = function () {
      if (!withHere || !frameWithHere(place)) focusOn(place, zoomIn);
    };
    if (!resizing || reduceMotion()) { go(); return; }
    refocusTimer = window.setTimeout(function () { refocusTimer = null; go(); }, 300);
  }

  /* The place and the dot in one frame, in the strip the panel leaves — so a
     place you did not choose arrives with where you are beside it rather than
     alone on a street you cannot place. The same fit frameHere() makes
     against the nearest place when the dot first lands, pointed at this one
     instead. False, and the caller centres on the place as usual, when there
     is no dot or the place is past HERE_MAX_M from it: no zoom holds the
     pair of you then, and framing Tallinn from the next country is the city
     fit rather than an answer about one place. */
  function frameWithHere(place) {
    if (hereAway(place) == null) return false;
    var here = hereMarker.getLatLng();
    fitLatLngs([[here.lat, here.lng], [place.lat, place.lng]], {
      animate: true,
      maxZoom: HERE_ZOOM,
      floor: 0,
      clearPanel: true
    });
    return true;
  }

  /* Metres from the dot to a place, or null when there is no dot or it is
     further than HERE_MAX_M — the distance the list stops printing at too,
     since twenty-odd kilometres to everything tells you nothing. */
  function hereAway(place) {
    if (!hereMarker || !place) return null;
    var away = hereMarker.getLatLng().distanceTo(L.latLng(place.lat, place.lng));
    return away > HERE_MAX_M ? null : away;
  }

  function farBadge(place) {
    var away = hereAway(place);
    if (away == null) return null;
    return el('span', { className: 'list-far', textContent: farWords(away / 1000) });
  }

  /* ----------------------------------------------------------------- saves
   * The bookmark, and the number next to it.
   *
   * Pressing it keeps the place — the same thing a bookmark does — and the
   * number says how many other people have kept it too. One action, not two:
   * there is nobody to perform for here, since a save is anonymous and no
   * visitor can see whose it was, so the reason Instagram and X keep a public
   * like apart from a private bookmark does not apply. The README has the
   * argument in full.
   *
   * Unlike everything else in this file, a save is not this browser's to
   * keep: it is a count of other people, so it lives in a Cloudflare D1
   * database behind /api/v1/saves and this is the client half of it. See
   * functions/api/saves.js for the server half and the README for the honest
   * account of how unique a save actually is.
   *
   * What is kept locally is only what the browser needs to draw itself:
   *
   *   ttb.cid    (kept by assets/device.js) a v4 UUID this browser made for
   *              itself the first time it
   *              saved anything. It is what the server uses as the unique
   *              half of a save, and what lets a save be taken back. It is
   *              not an account and identifies nobody: it never leaves this
   *              browser except as one opaque string on a save.
   *
   *   ttb.saved  which places this browser has saved, so the mark is already
   *              filled when you come back rather than looking untouched
   *              until the server is asked. Losing it costs the fill, not the
   *              save — the save is in the database, and pressing again is
   *              refused by the primary key rather than counted twice.
   *
   * The counts themselves are never cached locally. A number that is meant to
   * be other people is worth being told fresh.
   */

  var SAVED_KEY = 'ttb.saved';

  /* A filter id that is not a taxonomy type, reserved the way "discount" is
     and refused to the taxonomy by the same list in tools/validate.mjs: two
     filters answering to one name would each filter the other's places out.
     Nothing on the chip row sets this one — the account sheet does, from
     savedRow(). */
  var SAVED_FILTER = 'saved';

  /* ------------------------------------------------------- the counter
   * How many people came today, in the last seven days and since the
   * count began, how long a visit lasts, and the countries they came from,
   * under their flags: the old-fashioned flag counter, asked for by the owner
   * on 2026-11-17, at the top of Discover on a desktop, beside the map's
   * card. A phone has no room beside that card, and never asks.
   *
   * The numbers are GET /api/counter's, and that file says why they are the
   * one count on this site a visitor sees. They move once a day, so they are
   * asked for once a load and drawn again only when the language changes.
   * If they never arrive the card is never there: nothing waits on it.
   */
  var counter = null;  // GET /api/counter's answer, once it was ready
  /* SHAPE in functions/api/counter.js, written twice because the two
     dialects cannot share it. It goes on the address so that an answer of
     an older shape, kept by a browser or a cache in front of the route,
     is never the one this script reads: on 2026-11-17 the card went from
     yesterday to today, and browsers that had been told to keep the old
     answer an hour went on drawing 0 today through a hard reload. */
  var COUNTER_SHAPE = '2';
  var counterMQ = window.matchMedia('(min-width: 861px)');

  function loadCounter() {
    if (!counterMQ.matches) {
      /* A window dragged wide later asks then, once. */
      var later = function () {
        if (!counterMQ.matches) return;
        if (counterMQ.removeEventListener) counterMQ.removeEventListener('change', later);
        loadCounter();
      };
      if (counterMQ.addEventListener) counterMQ.addEventListener('change', later);
      return;
    }
    fetch('/api/counter?shape=' + COUNTER_SHAPE).then(function (res) {
      return res.ok ? res.json() : null;
    }).then(function (got) {
      if (!got || got.ready !== true) return;
      counter = got;
      drawCounter();
    }).catch(function () { /* no card, and nothing else changes */ });
  }

  /* Whether this browser draws a flag out of two regional letters. Windows
     does not: it prints the letters instead, so the card prints them itself,
     as a small code, rather than leave two boxed letters where a flag should
     be. Asked of a canvas once — a flag has colour in it, and two letters
     drawn in the text colour have none. */
  var flagsDrawn = null;
  function drawsFlags() {
    if (flagsDrawn !== null) return flagsDrawn;
    flagsDrawn = false;
    try {
      var canvas = document.createElement('canvas');
      canvas.width = canvas.height = 16;
      var ctx = canvas.getContext('2d');
      ctx.font = '14px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#000';
      ctx.fillText(flagOf('EE'), 0, 0);
      var px = ctx.getImageData(0, 0, 16, 16).data;
      for (var i = 0; i < px.length; i += 4) {
        if (px[i + 3] && (px[i] !== px[i + 1] || px[i + 1] !== px[i + 2])) { flagsDrawn = true; break; }
      }
    } catch (e) { flagsDrawn = false; }
    return flagsDrawn;
  }

  /* Two letters as the two regional indicators a flag is spelt with. */
  function flagOf(code) {
    return String.fromCodePoint(0x1F1E6 + code.charCodeAt(0) - 65, 0x1F1E6 + code.charCodeAt(1) - 65);
  }

  function counterNumber(n) {
    try { return new Intl.NumberFormat(state.lang).format(n); } catch (e) { return String(n); }
  }

  function counterTime(secs) {
    var m = Math.floor(secs / 60);
    return m ? t('counterMinutes', { m: m, s: secs % 60 }) : t('counterSeconds', { s: secs });
  }

  function counterDay(day) {
    try {
      return new Intl.DateTimeFormat(state.lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(day + 'T00:00:00Z'));
    } catch (e) { return day; }
  }

  function drawCounter() {
    var box = $('counter');
    if (!counter || !box) return;
    clear(box);

    box.appendChild(el('h2', { id: 'counter-title', className: 'counter-title', textContent: t('counterTitle') }));
    var three = el('div', { className: 'counter-three' });
    [['today', 'counterToday'], ['week', 'counterWeek'], ['all', 'counterAll']].forEach(function (f) {
      three.appendChild(el('p', { className: 'counter-figure' }, [
        el('b', { textContent: counterNumber(counter[f[0]] || 0) }),
        el('span', { textContent: t(f[1]) })
      ]));
    });
    box.appendChild(three);

    if (counter.secs > 0) {
      box.appendChild(el('p', { className: 'counter-average' }, [
        el('span', { textContent: t('counterAverage') }),
        el('b', { textContent: counterTime(counter.secs) })
      ]));
    }

    var flags = drawsFlags();
    var rows = el('ul', { className: 'counter-countries' });
    (counter.countries || []).forEach(function (c) {
      if (!/^[A-Z]{2}$/.test(c.id)) return;
      rows.appendChild(el('li', null, [
        el('span', { className: flags ? 'counter-flag' : 'counter-code', 'aria-hidden': 'true', textContent: flags ? flagOf(c.id) : c.id }),
        el('span', { className: 'counter-name', textContent: TTBCountry.name(c.id, state.lang, c.id) }),
        el('span', { className: 'counter-n', textContent: counterNumber(c.n) })
      ]));
    });
    box.appendChild(rows);

    var foot = [];
    if (counter.more > 0) foot.push(t('counterMore', { n: counterNumber(counter.more) }));
    if (counter.since) foot.push(t('counterSince', { date: counterDay(counter.since) }));
    if (foot.length) box.appendChild(el('p', { className: 'counter-foot', textContent: foot.join(' · ') }));
    box.hidden = false;
  }

  /* Nothing on the map waits for this. The counts arrive when they arrive and
     the panel repaints if it is already open; if they never arrive — offline,
     the Function not deployed yet, the database not bound — the mark still
     works as a button and simply shows no number. A map that will not draw
     because a save count is late would be a bad trade. */
  function loadSaves() {
    return fetch('/api/v1/saves', { headers: { accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : {}; })
      .then(function (counts) {
        state.saves = counts && typeof counts === 'object' ? counts : {};
        paintSave();
        /* The list is built with the counts in it, so a list already on screen
           when they land is a list without them. Rebuilt rather than patched:
           it is seventy-nine rows once, on a request that has already been
           made, and patching would mean threading the number back through
           every row that might be showing it. */
        if (state.view === 'list' && dom.panel.classList.contains('is-open')) renderList();
      })
      .catch(function () { /* no counts is a fine state to be in */ });
  }

  function readSaved() {
    var raw = storeGet(SAVED_KEY);
    var ids = [];
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) ids = parsed;
      } catch (e) { /* unreadable is the same as none */ }
    }
    /* Trusted as far as: parses, is an array, holds strings, no id twice, and
       an id shaped like one of mine is still on the map. The row built from
       this is a door to a list, and a door has to open onto what it claims —
       an id for somewhere that has left restaurants.json would be counted
       here and then not drawn there. The save itself is unaffected: that
       lives in the database, and this is only which marks to fill in. */
    state.saved = keptSaves(ids);
  }

  /* Which of a list of saved ids to hold on to. One of mine is held while it
     is on the map. Anything else — a Google key, a place somebody added by
     hand — is held whether or not the map can place it yet, because on
     arrival it never can: those come in by a door (the find bar, a list, an
     answer, or seatSaved() below) that has not opened. Dropping them here is
     what made a saved Google venue's mark come back empty on the next visit.
     The shape is exact: a map id is lowercase letters, digits and hyphens,
     and neither of the other two ever is — see isAdded() in
     functions/api/_lib.js. */
  function keptSaves(ids) {
    var seen = {};
    return ids.filter(function (id) {
      if (typeof id !== 'string' || !id || seen[id]) return false;
      if (/^[a-z0-9-]+$/.test(id) && !byId(id)) return false;
      seen[id] = true;
      return true;
    });
  }

  /* The saved Google venues on the map, while Places I saved is on.

     Out of the find bar's roll — /api/v1/find, the map's places and every
     Google venue with its kinds and its pin, the temporarily closed saying so — rather than a request of
     its own, because it is the same rows in the shape foundStandIn() already
     turns into a stand-in, and the bar may well have asked for it already.
     Only when the filter is on and a saved id is one the map cannot place:
     somebody whose saves are all mine never asks for it at all.

     An id the roll does not carry either — a place Google has lost, or one
     somebody added by hand, which only its list draws — stays saved and
     simply has no pin here; the mark is right wherever it does turn up.
     `then` runs once the stand-ins are in, which is how ?spot= opens one
     that arrived with ?saved=1 from /account.html. */
  var savedSeating = false;

  function seatSaved(then) {
    if (state.active.indexOf(SAVED_FILTER) === -1) { if (then) then(); return; }
    var missing = state.saved.filter(function (id) { return !byId(id); });
    if (!missing.length || savedSeating) { if (then) then(); return; }

    savedSeating = true;
    findLoad().then(function (roll) {
      savedSeating = false;
      var rows = {};
      roll.forEach(function (row) { rows[row.id] = row; });
      var seated = [];
      missing.forEach(function (id) {
        if (rows[id] && !byId(id)) seated.push(foundStandIn(rows[id]));
      });
      if (seated.length) {
        state.savedPlaces = state.savedPlaces.concat(seated);
        addPins(seated);
        if (state.view === 'list' && dom.panel.classList.contains('is-open')) renderPanel();
        paintMarkers();
        if (!then) fitToPins({ animate: true });
      }
      if (then) then();
    });
  }

  /* The places a live deal is filed under by Google's key, on the map while
     the Discount chip is on — the owner's word: when people press Discount,
     the market is there as well. The same road seatSaved() takes, out of
     the same roll and for the same reasons; they wear the pin of what they
     are, a plain one for a market, because the face is for places I have
     eaten at. A key the roll does not carry, a place Google has lost,
     stays off the map, and the chip lists the rest. */
  var dealSeating = false;

  function seatDeals() {
    if (state.active.indexOf(DEAL_FILTER) === -1 || dealSeating) return;
    var missing = googleDeals().filter(function (deal) { return !byId(deal.id); });
    if (!missing.length) return;

    dealSeating = true;
    findLoad().then(function (roll) {
      dealSeating = false;
      var rows = {};
      roll.forEach(function (row) { rows[row.id] = row; });
      var seated = [];
      missing.forEach(function (deal) {
        if (rows[deal.id] && !byId(deal.id)) seated.push(foundStandIn(rows[deal.id]));
      });
      if (!seated.length) return;
      state.dealPlaces = state.dealPlaces.concat(seated);
      addPins(seated);
      if (state.view === 'list' && dom.panel.classList.contains('is-open')) renderPanel();
      paintMarkers();
      fitToPins({ animate: true });
    }, function () { dealSeating = false; });
  }

  function isSaved(id) { return state.saved.indexOf(id) !== -1; }

  /* Newest first, and renderList reads that order back out: the mark you
     pressed on the way home is the one you are looking for tonight. */
  function markSaved(id, on) {
    var at = state.saved.indexOf(id);
    if (on && at === -1) state.saved.unshift(id);
    if (!on && at !== -1) state.saved.splice(at, 1);
    storeSet(SAVED_KEY, JSON.stringify(state.saved));
  }

  function savedCount() { return state.saved.length; }

  function saveCount(id) {
    var n = state.saves[id];
    return typeof n === 'number' && n > 0 ? n : 0;
  }

  /* The same mark the panel carries, at badge size and with no button under
     it: a row is already a button, and one inside another is not a thing the
     HTML allows. So this is a fact about the place, printed next to the price
     and the discount — the count is the only thing on a row that is about
     other people, and seeing it while scanning is most of the reason it is
     worth counting at all. Nothing below one, for the same reason the panel
     hides a zero: a "0" against a restaurant reads as a verdict rather than
     as nobody having got there yet. */
  var SAVE_GLYPH = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>';

  function saveMark(place) {
    var n = saveCount(place.id);
    if (!n) return null;
    return el('span', { className: 'save-mark' }, [
      el('span', { className: 'save-mark-ico', 'aria-hidden': 'true', html: SAVE_GLYPH }),
      el('span', { textContent: String(n) })
    ]);
  }

  /* The mark's three jobs: be on screen only when there is a place to save,
     say whether this browser has saved it, and carry the count. The count is
     hidden at zero — "0" under a mark reads as a verdict on the place rather
     than as nobody having pressed it yet. */
  function paintSave() {
    var place = state.view === 'detail' && state.selected ? byId(state.selected) : null;
    dom.panelSave.hidden = !place;
    if (!place) return;

    var n = saveCount(place.id);
    var mine = isSaved(place.id);
    dom.panelSave.setAttribute('aria-pressed', String(mine));
    dom.panelSaveN.textContent = n ? String(n) : '';
    dom.panelSave.classList.toggle('has-n', !!n);

    /* Spelled into the label, because the number beside the mark is
       aria-hidden: read out on its own it is a digit with nothing saying what
       it counts. */
    var label = t('savePlace');
    if (n) label += ', ' + (n === 1 ? t('saveCountOne') : t('saveCount', { n: n }));
    dom.panelSave.setAttribute('aria-label', label);
    dom.panelSave.setAttribute('title', label);
  }

  /* The way there, in the panel's top strip: a link to Google's route that a
     plain press turns into our own map's walk first — showRoute(). Drawn on any place the catalogue
     can point a map at — the same condition the button in the write-up has —
     and carrying Google's key when it is known, the way that one does: a
     stand-in is filed under it, and a place of mine gets it from the block at
     the foot of the panel, whose fillGoogle() calls this again once it lands. */
  function paintDirections() {
    var place = state.view === 'detail' && state.selected ? byId(state.selected) : null;
    dom.panelDirections.hidden = !place || typeof place.lat !== 'number' || typeof place.lng !== 'number';
    if (dom.panelDirections.hidden) return;
    dom.panelDirections.href = googleWay(place);
    dom.panelDirections.setAttribute('aria-label', t('directions'));
    dom.panelDirections.setAttribute('title', t('directions'));
  }

  /* Google's route to a place, by Google's own key for it where one is
     known. The arrow's href, and the small way out under a route drawn here
     — which a walk on the map asks for with no place open on the panel. */
  function googleWay(place) {
    var row = googleFor[place.id];
    return directionsUrl(place, place.google ? place.id : row && row !== ASKING ? row.id : '');
  }

  /* The way to the open place, drawn on our own map before anything is
     handed to Google. Pressed from the arrow in the panel's top strip, which is
     still a real link to Google's route — so a middle-click or a long press
     still goes to Google as it always did, and a press this cannot answer for
     (no location shared, no route found, the service down) leaves the bar's
     small Google link as the way on.

     The sheet steps out of the way while the line is up (body.route-on) so it
     has the whole map, and the bar is the one thing left: Walk, Bike, Bus or
     Car, how long, how far, and the cross. The mode pressed last is kept under
     ttb.routeMode, because somebody who takes the bus takes it to the next
     place too. Where the visitor is comes from the dot if the map already has
     one and from one reading otherwise, taken quietly — a reading asked for
     here must not fly the map to the visitor and off the place they are
     looking at. The route is /api/v1/route: the ways and, by bike, the
     trains — bike to a station, the train, bike on — with peatus.ee
     answering for the bus and the train.

     The small link under it is the way out, and which app it leaves for
     follows the tab: Google for a walk, a bike or a bus, which knows the footpaths
     and the timetables, and Waze for the car, which is what people in Tallinn
     drive with. Waze is given the pin rather than the name — its link has no
     place id to match, and a name it guesses at can land on the wrong
     street. */
  var ROUTE_TRAVEL = { foot: 'walking', bike: 'bicycling', bus: 'transit', car: 'driving' };
  var ROUTE_NONE = { foot: 'routeNone', bike: 'routeNoBike', bus: 'routeNoBus', car: 'routeNoCar' };
  var ROUTE_SAY = { foot: 'routeWalk', bike: 'routeBike', car: 'routeCar' };

  /* `again` is the same way asked for a second time because the dot has
     moved — rerouteIfMoved(). The line that is up stays up until the new one
     has arrived, the bar keeps the sentence it had rather than saying it is
     looking, the map is not refitted under a thumb, and an answer that does
     not come leaves the old line where it was. */
  /* `plan` is the Directions panel's: `start` the end it sets off from, or
     null for the dot, and the way belongs to no place's card — a card
     opened or shut under it leaves it drawn, and the strip with its two
     ends stands above it. Asked again by a moving dot, the plan it was
     asked with holds. */
  function showRoute(place, again, plan) {
    var token = ++routeToken;
    var mode = routeMode;
    if (!again) {
      if (!plan && routePlanned) { forgetWay(); forgetWayPin(); }
      routePlanned = !!plan;
      routeStart = plan ? plan.start : null;
    }
    routeTo = place;
    routeFor = routePlanned ? null : place.id;
    if (!again) { clearRouteLine(); closeWhenPick(); }
    paintRouteModes();
    paintWhen();
    dom.routeOut.href = mode === 'car'
      ? 'https://waze.com/ul?ll=' + place.lat + ',' + place.lng + '&navigate=yes'
      : googleWay(place) + '&travelmode=' + ROUTE_TRAVEL[mode] +
        (routeStart ? '&origin=' + routeStart.lat + ',' + routeStart.lng : '');
    dom.wayStrip.hidden = !routePlanned;
    dom.routeOut.textContent = t(mode === 'car' ? 'routeWaze' : 'routeGoogle');
    if (!again) dom.routeSay.textContent = t('routeFinding');
    dom.routeBar.hidden = false;
    document.body.classList.add('route-on');

    var here = routeStart || (hereMarker ? hereMarker.getLatLng() : null);
    var got = here ? Promise.resolve({ lat: here.lat, lng: here.lng }) : (hereQuiet = true, locateOnce());
    got.then(function (from) {
      if (token !== routeToken) return null;
      if (!from) { dom.routeSay.textContent = t('routeLocate'); return null; }
      routeFrom = L.latLng(from.lat, from.lng);
      routeAsked = Date.now();
      var ask = '?mode=' + mode + '&from=' + from.lat + ',' + from.lng + '&to=' + place.lat + ',' + place.lng +
        (routeWhen && ROUTE_TIMED[mode] ? '&at=' + routeWhen.day + 'T' + routeWhen.time + (routeWhen.kind === 'arrive' ? '&arrive=1' : '') : '');
      /* A refusal is a word in JSON like any answer, and reads below as no
         way; a body that is not JSON is the catch at the end. */
      return fetch('/api/v1/route' + ask)
        .then(function (res) { return res.json(); })
        .then(function (way) {
          if (way && way.error) way = null;
          if (token !== routeToken) return;
          if (mode === 'bus') {
            if (!way || !way.trips || !way.trips.length) {
              dom.routeSay.textContent = t(!routeWhen ? 'routeNoBus' : routeWhen.kind === 'arrive' ? 'routeNoBusBy' : 'routeNoBusAt');
              return;
            }
            routeTrips = way.trips;
            drawTrip(0);
            return;
          }
          if (!way || !way.line || way.line.length < 2) {
            if (!again) dom.routeSay.textContent = t(ROUTE_NONE[mode]);
            return;
          }
          /* The router's first way, then the others it found, then the
             trains, each a way with `legs`. An answer after the dot has moved
             comes back on the first: the ways from the new place are not the
             ones a button was pressed among. */
          routeWays = [way].concat((way.others || []).filter(function (other) {
            return other && other.line && other.line.length > 1;
          }), (way.trains || []).filter(function (train) {
            return train && train.legs && train.legs.length;
          }));
          drawRoute(0, mode, again);
        });
    }).catch(function () {
      if (token === routeToken && !again) dom.routeSay.textContent = t(ROUTE_NONE[mode]);
    });
  }

  /* The way follows the dot. A walk, a ride or a drive was drawn from where
     the visitor stood at the press and stayed that line however far they then
     went — off it down another street, or to the other side of town with the
     tab in a pocket — so the bar went on saying 22 minutes from a place they
     had left. Called wherever the dot is moved: once it is ROUTE_MOVED metres
     from where the way was asked from, the way is asked for again from where
     it is now, at most once every ROUTE_REST so a car does not ask a free
     public router every second. That is the remaining way and the remaining
     time as much as it is a new way round.

     Not the bus: its answer is a departure, pressed and chosen, and redrawing
     three journeys under somebody reading them is worse than a line that
     starts a stop behind. */
  var ROUTE_MOVED = 60;
  var ROUTE_REST = 20000;

  function rerouteIfMoved() {
    if (!routeTo || routeStart || routeWhen || routeMode === 'bus' || !routeFrom || !hereMarker) return;
    if (hereMarker.getLatLng().distanceTo(routeFrom) < ROUTE_MOVED || Date.now() - routeAsked < ROUTE_REST) return;
    showRoute(routeTo, true);
  }

  /* LEAVING LATER. The bus and, by bike, the train are timetables, so for
     those two tabs the bar asks when: Leave now until it is pressed, then
     Now, Leave at or Arrive by, a day out of the next fortnight and a time,
     on Tallinn's clock because the timetables are — /api/v1/route's `at`
     and `arrive`, LEAVING LATER in functions/api/route.js. A walk, a ride
     and a drive take as long at any hour here, so their tabs do not ask.
     The choice holds across the tabs and goes with the bar; a way planned
     for later does not follow the dot, which is somewhere else by then. */
  var ROUTE_TIMED = { bus: true, bike: true };
  var WHEN_DAYS = 13;
  var TALLINN_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tallinn', year: 'numeric', month: '2-digit', day: '2-digit' });
  var TALLINN_CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tallinn', hour: '2-digit', minute: '2-digit', hour12: false });
  var whenKind = 'leave';
  var whenDay = '';

  /* A day in Tallinn, `ahead` days from today, as YYYY-MM-DD. */
  function tallinnDate(ahead) { return TALLINN_DAY.format(new Date(Date.now() + ahead * 86400000)); }

  function whenDayName(day) {
    if (day === tallinnDate(0)) return t('routeToday');
    if (day === tallinnDate(1)) return t('routeTomorrow');
    var at = day.split('-');
    return new Intl.DateTimeFormat(state.lang, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(+at[0], +at[1] - 1, +at[2])));
  }

  function paintWhen() {
    dom.routeWhen.hidden = !ROUTE_TIMED[routeMode] || !dom.routePick.hidden;
    dom.routeWhen.classList.toggle('is-set', !!routeWhen);
    dom.routeWhenSay.textContent = !routeWhen ? t('routeLeaveNow')
      : t(routeWhen.kind === 'arrive' ? 'routeArriveBy' : 'routeLeaveAt', { time: routeWhen.time, day: whenDayName(routeWhen.day) });
  }

  function openWhenPick() {
    TTBTrack.event('route_when_open', { mode: routeMode });
    whenKind = routeWhen ? routeWhen.kind : 'leave';
    whenDay = routeWhen ? routeWhen.day : tallinnDate(0);
    /* A time to start from: the one chosen, or now on the next five minutes. */
    if (routeWhen) dom.routeTime.value = routeWhen.time;
    else {
      var now = TALLINN_CLOCK.format(new Date(Date.now() + 5 * 60000)).split(':');
      var min = Math.floor(+now[1] / 5) * 5;
      dom.routeTime.value = now[0] + ':' + (min < 10 ? '0' : '') + min;
    }
    paintWhenPick();
    dom.routePick.hidden = false;
    dom.routeBar.classList.add('is-picking');
    dom.routeWhen.setAttribute('aria-expanded', 'true');
    paintWhen();
    var on = dom.routeSeg.querySelector('[aria-pressed="true"]');
    if (on) on.focus();
  }

  function closeWhenPick() {
    if (dom.routePick.hidden) return;
    dom.routePick.hidden = true;
    dom.routeBar.classList.remove('is-picking');
    dom.routeWhen.setAttribute('aria-expanded', 'false');
    paintWhen();
  }

  /* The three kinds, the days and the time as the choice stands: Today,
     Tomorrow and the day after by name, and any other day of the fortnight
     through the browser's own calendar. Now greys the rest out. */
  function paintWhenPick() {
    var opts = dom.routeSeg.querySelectorAll('.route-seg-opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].setAttribute('aria-pressed', String(opts[i].getAttribute('data-when') === whenKind));
    }
    clear(dom.routeDays);
    var named = false;
    for (var n = 0; n < 3; n++) {
      var day = tallinnDate(n);
      if (day === whenDay) named = true;
      dom.routeDays.appendChild(whenDayChip(day));
    }
    var other = el('input', {
      type: 'date',
      className: 'route-day route-day-other',
      min: tallinnDate(0),
      max: tallinnDate(WHEN_DAYS),
      'aria-label': t('routeWhenDay'),
      'aria-pressed': String(!named)
    });
    if (!named) other.value = whenDay;
    other.addEventListener('change', function () {
      if (!other.value) return;
      whenDay = other.value;
      paintWhenPick();
    });
    dom.routeDays.appendChild(other);
    dom.routePick.classList.toggle('is-now', whenKind === 'now');
  }

  function whenDayChip(day) {
    var chip = el('button', {
      type: 'button',
      className: 'route-day',
      'aria-pressed': String(day === whenDay),
      textContent: whenDayName(day)
    });
    chip.addEventListener('click', function () {
      whenDay = day;
      paintWhenPick();
    });
    return chip;
  }

  /* Show departures: the choice taken, and the way asked again for it. A
     time already gone today is asked as it is, so the departures are the
     ones that ran then — until 2026-11-30 it was taken for now. */
  function takeWhen() {
    var time = dom.routeTime.value;
    routeWhen = whenKind === 'now' || !/^\d{2}:\d{2}$/.test(time) ? null : { kind: whenKind, day: whenDay, time: time };
    TTBTrack.event('route_when', { kind: routeWhen ? routeWhen.kind : 'now', mode: routeMode });
    closeWhenPick();
    if (routeTo) showRoute(routeTo, false, routePlanned ? { start: routeStart } : null);
  }

  function paintRouteModes() {
    var tabs = dom.routeModes.querySelectorAll('.route-mode');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].setAttribute('aria-pressed', String(tabs[i].getAttribute('data-mode') === routeMode));
    }
  }

  /* One stretch of the way, in the colour of how it is travelled: green for a
     walk, a lighter green for a bike, amber for a bus and red for a car — how
     ecological the way is, read off the map. `tone` is the mode, which is the
     key markerColours() files that colour under, so applyMarkerColours() can
     repaint the stretch when the style changes. They were all the dot's blue,
     and a bus ride its timetable's colour, which said which line and nothing
     the bar did not already say in words. */
  function routeStretch(line, tone, dashed, faint) {
    return L.polyline(line, {
      color: markerColours()[tone],
      tone: tone,
      weight: dashed || faint ? 4 : 5,
      /* A way on offer and not chosen: there, and not in the way. */
      opacity: faint ? .38 : .85,
      dashArray: dashed ? '2 8' : null,
      lineCap: 'round',
      lineJoin: 'round',
      className: 'route-line',
      interactive: false
    }).addTo(routeLine);
  }

  function fitRoute() {
    /* Room for the search field and the chips above, and for the bar below. */
    map.fitBounds(routeLine.getBounds(), {
      paddingTopLeft: [40, isNarrow() ? 220 : 90],
      paddingBottomRight: [40, dom.routeBar.offsetHeight + 40],
      maxZoom: 17
    });
  }

  function routeDistance(m) {
    return m < 1000 ? t('askMetres', { n: Math.max(10, Math.round(m / 10) * 10) })
      : t('askKm', { n: formatDecimal(m / 1000, 1) });
  }

  /* A walk, a ride or a drive: way `n` of the ones answered, solid, and the
     others faint under it in the same colour. Where the router found more
     than one, each is a small button under the sentence — the row and the
     look the bus's departures have, pressed in the mode's own colour so the
     button and the line it chose are one colour — and pressing another
     draws that one solid instead, with the map left where it is, since all
     of them were in the frame already. One way is no buttons, which is what
     a short way mostly is.

     By bike a way can also be a train, one with `legs`: the rides to and
     from the station in the bike's green and the train in the bus's amber,
     the colour public transport already has here, its button last and
     pressed in that amber too. Its sentence says when to set off, since a
     train, unlike a street, leaves at a time.

     And by bike the first way can be one people have ridden — `ridden` on
     it, put together from the saved rides by /api/v1/route. Its button and its
     sentence say so, since that is the only reason it is first: it is
     seldom the shortest. */
  function drawRoute(n, mode, still) {
    var way = routeWays[n];
    clearRouteLine();
    routeLine = L.featureGroup().addTo(map);
    routeWays.forEach(function (other, i) {
      if (i !== n) drawWay(other, mode, true);
    });
    drawWay(way, mode, false);
    var min = Math.max(1, Math.round(way.seconds / 60));
    var train = trainLeg(way);
    dom.routeSay.textContent = train
      ? t('routeTrain', { leave: way.leave, from: train.from, line: train.name, at: train.at, to: train.to, min: min })
      : t(way.ridden ? 'routeRidden' : ROUTE_SAY[mode], { min: min, dist: routeDistance(way.meters) });

    routeWays.forEach(function (other, i) {
      var leg = trainLeg(other);
      var press = el('button', {
        type: 'button',
        className: 'route-trip',
        'data-mode': leg ? 'bus' : mode,
        'aria-pressed': String(i === n),
        textContent: leg
          ? t('routeTrainWay', { min: Math.max(1, Math.round(other.seconds / 60)), at: leg.at })
          : t(other.ridden ? 'routeWayRidden' : 'routeWay', {
            min: Math.max(1, Math.round(other.seconds / 60)),
            dist: routeDistance(other.meters)
          })
      });
      press.addEventListener('click', function () {
        TTBTrack.event(leg ? 'route_train' : 'route_way', { n: i, mode: mode });
        drawRoute(i, mode, true);
      });
      dom.routeTrips.appendChild(press);
    });
    dom.routeTrips.setAttribute('aria-label', t('routeWays'));
    dom.routeTrips.hidden = routeWays.length < 2;

    if (!still) fitRoute();
  }

  /* One way on the map: its line, or for a train each leg in its own tone. */
  function drawWay(way, mode, faint) {
    if (!way.legs) { routeStretch(way.line, mode, false, faint); return; }
    way.legs.forEach(function (leg) {
      if (leg.line && leg.line.length > 1) routeStretch(leg.line, leg.kind === 'train' ? 'bus' : 'bike', false, faint);
    });
  }

  /* The train in a way, or null for a way that is all one mode. */
  function trainLeg(way) {
    var legs = way.legs || [];
    for (var i = 0; i < legs.length; i++) if (legs[i].kind === 'train') return legs[i];
    return null;
  }

  /* A bus journey: the walks dashed in a walk's green, each ride solid in the
     bus's amber, and the line in the bar saying when to set off from here,
     which to take, when and from where. Under it, the journeys on offer as
     small buttons, the one drawn pressed — pressing another draws that one
     instead.

     When to set off is `leave`, the planner's own: it starts the walk so it
     reaches the stop as the bus does, and the minutes in all count from
     then. Until 2026-11-21 the line said only when the bus went, so
     somebody reading "104A at 19:12" at 18:48 could not tell that the walk
     to the stop was twenty minutes and they had four to go. A journey that
     starts on board leaves when its first ride does, and an answer from
     before the field — a minute's cache — has none: both read as before. */
  function drawTrip(n) {
    var trip = routeTrips[n];
    clearRouteLine();
    routeLine = L.featureGroup().addTo(map);
    trip.legs.forEach(function (leg) {
      if (leg.line.length < 2) return;
      routeStretch(leg.line, leg.name === undefined ? 'foot' : 'bus', leg.name === undefined);
    });
    var rides = tripRides(trip);
    var first = rides[0];
    var walkFirst = trip.leave && trip.leave !== first.at;
    dom.routeSay.textContent = t(walkFirst ? 'routeBusLeave' : 'routeBus', {
      leave: trip.leave,
      lines: tripLines(rides),
      time: first.at,
      stop: first.from,
      min: Math.max(1, Math.round(trip.seconds / 60))
    });

    dom.routeTrips.textContent = '';
    routeTrips.forEach(function (other, i) {
      var press = el('button', {
        type: 'button',
        className: 'route-trip',
        'aria-pressed': String(i === n),
        textContent: tripRides(other)[0].at + ' · ' + tripLines(tripRides(other))
      });
      press.addEventListener('click', function () {
        TTBTrack.event('route_trip', { n: i });
        drawTrip(i);
      });
      dom.routeTrips.appendChild(press);
    });
    dom.routeTrips.setAttribute('aria-label', t('routeTrips'));
    dom.routeTrips.hidden = routeTrips.length < 2;
    if (routeLine.getLayers().length) fitRoute();
  }

  /* The legs that are rides: /api/v1/route names a ride's line and leaves a
     walk's name off. */
  function tripRides(trip) {
    return trip.legs.filter(function (leg) { return leg.name !== undefined; });
  }

  function tripLines(rides) {
    return rides.map(function (leg) { return leg.name || '?'; }).join(' → ');
  }

  function clearRouteLine() {
    if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
    dom.routeTrips.hidden = true;
    dom.routeTrips.textContent = '';
  }

  /* Gone: the line, the bar, and the sheet comes back as it was left. Also what
     renderPanel() calls when anything but this place is on the panel. */
  function clearRoute() {
    routeToken++;
    routeFor = null;
    routeTo = null;
    routeStart = null;
    if (routePlanned && !wayIsOpen()) { forgetWay(); forgetWayPin(); }
    routePlanned = false;
    routeWhen = null;
    closeWhenPick();
    dom.wayStrip.hidden = true;
    routeFrom = null;
    routeTrips = null;
    routeWays = null;
    clearRouteLine();
    dom.routeBar.hidden = true;
    document.body.classList.remove('route-on');
  }

  /* ------------------------------------------------ directions, from A to B
   *
   * The arrow on a place's card draws the way from where you are to that
   * place, and that was the only way to ask for one. This is the other
   * question — from here to there, for any two ends — and it ends on the
   * same bar and the same /api/v1/route, through showRoute() with a plan.
   *
   * It opens three ways: the Directions pill on the rail, and the two rows
   * of the menu a long press on a phone or a right click on a computer
   * draws over the spot under it — the gesture Google Maps taught everybody,
   * which says which street it is and offers Directions from here or to
   * here.
   *
   * WHERE IT STARTS
   *
   * From is the dot if the map already has one. If not, the device is asked
   * once, quietly — the browser's own prompt is the right thing to see for
   * exactly this — and From says it is looking. Refused, no fix or no
   * geolocation at all, and From is an empty field with a line saying so:
   * the visitor types both ends, or presses the map. Use my location stays
   * on offer under an empty field for whoever changes their mind. "Your
   * location" is the dot wherever it is when the way is asked, so the way
   * follows it as a place's way does; any other end is a point that stays
   * put.
   *
   * WHAT ANSWERS A FIELD, AND WHAT IT COSTS
   *
   * Two halves, cheapest first. The places come from the first letter, out
   * of the find bar's own roll — the map's places and Google's venues,
   * fetched once a page through findLoad() and searched here in the browser
   * by findHits(), so a field typed letter by letter reads nothing on the
   * server past that one answer, which the find bar would have asked for
   * anyway and which is cached at the edge. Streets and addresses are
   * /api/v1/geocode, which is Photon and no database: from WAY_STREET
   * letters, after a pause in the typing, and each answer kept here for the
   * life of the page — and a day at the edge, where the same prefix typed
   * by everybody is fetched once. The street under a dropped pin is the
   * same route asked the other way, `?at=`, once a pin, kept the same way.
   * So the panel adds no read of D1 to anything, and at most one call to
   * Photon per pause and per pin.
   */
  var WAY_STREET = 4;   // letters before the streets are asked: the places answer from the first
  var WAY_PAUSE = 350;  // a pause in the typing before they are
  var WAY_ROWS = 6;     // places at most, then streets — FIND_CITY's half is a directory, this is a choice
  var WAY_HOLD = 550;   // how long a finger holds still on the map before the menu opens
  var WAY_SLIP = 10;    // and how far it may wander, in pixels, and still be holding
  /* What the panel searches inside: the country, which is what
     /api/v1/route answers inside — inEstonia() in functions/api/_lib.js —
     handed to findHits() so the zoom of the map does not narrow it the way
     it narrows the find bar. */
  var WAY_BOUNDS = [[57.5, 21.6], [59.9, 28.3]];

  var wayEnds = { from: null, to: null }; // { lat, lng, name, address, id, google } or { me: true }
  var wayField = 'to';    // the field the rows under the panel answer
  var wayLocating = false;
  var wayNoFix = false;
  var wayStreets = {};    // /api/v1/geocode's answers by the words, for the life of the page
  var wayTimer = null;
  var wayPin = null;      // the pin a long press or a right click dropped
  var wayAt = {};         // /api/v1/geocode?at= answers, by the rounded point
  var wayHeld = 0;        // when a finger last opened the menu, so the click after it does not shut it
  var wayRows = [];

  function wayMe() { return { me: true }; }

  /* The end as a field says it. */
  function wayName(end) { return end ? (end.me ? t('wayMe') : end.name) : ''; }

  /* The end as /api/v1/route and the link out read it: the dot is wherever
     it is now. Null for the dot when there is none. */
  function wayPoint(end) {
    if (!end || !end.me) return end;
    if (!hereMarker) return null;
    var at = hereMarker.getLatLng();
    return { lat: at.lat, lng: at.lng, name: t('wayMe') };
  }

  function wayIsOpen() { return !dom.wayCard.hidden; }

  /* Both ends let go, and what was typed towards them. */
  function forgetWay() {
    wayEnds = { from: null, to: null };
    dom.wayFrom.value = '';
    dom.wayTo.value = '';
  }

  /* `end` and `point` fill one end on the way in — the menu's rows. */
  function openWay(end, point) {
    closeWayMenu();
    if (end) wayEnds[end] = point;
    if (!wayEnds.from && !(wayEnds.to && wayEnds.to.me)) wayStartHere();
    dom.wayStrip.hidden = true;
    dom.wayCard.hidden = false;
    document.body.classList.add('way-on');
    paintWayPanel();
    if (wayEnds.from && wayEnds.to) { goWay(); return; }
    /* Not on a phone: a field with the focus is the whole screen there —
       TYPING ON A PHONE below — and the panel is worth seeing first. */
    if (!isNarrow()) wayFocus(wayEnds.from || wayLocating ? 'to' : 'from');
    findLoad().then(function () { if (wayIsOpen()) renderWayRows(); });
  }

  /* TYPING ON A PHONE. With the keyboard up an iPhone shows about 350
     pixels of the page, and the panel as it stands — its title, two fields
     and a line — is all of them: the rows that answer the field were drawn
     behind the keys, on a card that scrolled with no bar to say so. The
     owner's screenshot of 2026-11-29 is the record. So below 860px a field
     with the focus takes the whole of what the keyboard leaves
     (body.way-typing; --vph less --kbd, which wireKeyboard() keeps): an
     arrow back, the one field, a line saying what the other end is, and the
     rows filling the rest, the way every map app answers a tap on a field.
     Back, or both ends chosen, is the panel again. iOS draws no scroll bar
     on a list until it is moving, so the list has a thumb of its own. */
  function enterWayTyping(end) {
    wayField = end;
    if (!isNarrow()) return;
    document.body.classList.add('way-typing');
    dom.wayCard.setAttribute('data-typing', end);
    var other = wayEnds[end === 'from' ? 'to' : 'from'];
    dom.wayOther.hidden = !other;
    dom.wayOther.classList.toggle('is-me', !!(other && other.me));
    dom.wayOtherSay.textContent = other ? t(end === 'from' ? 'wayTo' : 'wayFrom') + ': ' + wayName(other) : '';
  }

  function leaveWayTyping() {
    if (!document.body.classList.contains('way-typing')) return;
    document.body.classList.remove('way-typing');
    dom.wayCard.removeAttribute('data-typing');
    dom.wayOther.hidden = true;
    dom.wayThumb.hidden = true;
    if (document.activeElement === dom.wayFrom || document.activeElement === dom.wayTo) document.activeElement.blur();
  }

  /* The list's own scroll bar: as tall as the share of the rows on screen,
     as far down as the list has been scrolled, and gone when they all fit. */
  function paintWayThumb() {
    var list = dom.wayRows;
    var fits = !document.body.classList.contains('way-typing') || list.hidden || list.scrollHeight <= list.clientHeight + 1;
    dom.wayThumb.hidden = fits;
    if (fits) return;
    var share = list.clientHeight / list.scrollHeight;
    dom.wayThumb.style.height = Math.max(28, Math.round(list.clientHeight * share)) + 'px';
    dom.wayThumb.style.top = Math.round(list.scrollTop * share) + 'px';
  }

  /* Shut by the cross or Escape. A way the panel drew stays drawn, and the
     strip is how to come back to it; with none, the ends are forgotten, so
     the next press starts clean from the dot. */
  function closeWay() {
    clearTimeout(wayTimer);
    leaveWayTyping();
    dom.wayCard.hidden = true;
    document.body.classList.remove('way-on');
    if (routePlanned && !dom.routeBar.hidden) { dom.wayStrip.hidden = false; return; }
    forgetWay();
    forgetWayPin();
  }

  /* From is the dot when there is one, and asked for once when there is
     not — WHERE IT STARTS in the header. */
  function wayStartHere() {
    if (hereMarker) { wayEnds.from = wayMe(); return; }
    if (wayLocating) return;
    if (wayNoFix || !navigator.geolocation) { wayNoFix = true; return; }
    wayLocating = true;
    hereQuiet = true;
    locateOnce().then(function (point) {
      wayLocating = false;
      if (!point) wayNoFix = true;
      else if (!wayEnds.from && !(wayEnds.to && wayEnds.to.me) && !dom.wayFrom.value) wayEnds.from = wayMe();
      if (!wayIsOpen()) return;
      paintWayPanel();
      if (wayEnds.from && wayEnds.to) goWay();
      /* Refused, and nothing typed yet: the field that needs typing now is
         From. */
      else if (!point && !dom.wayTo.value && !dom.wayFrom.value) wayFocus('from');
    });
  }

  function paintWayPanel() {
    var fields = { from: dom.wayFrom, to: dom.wayTo };
    ['from', 'to'].forEach(function (end) {
      var input = fields[end];
      var it = wayEnds[end];
      /* A field with no end keeps what was typed in it: Back out of the
         full-screen field, or a row that did not suit, is not a reason to
         type the street again. forgetWay() is what empties one. */
      if (it) input.value = wayName(it);
      input.parentNode.classList.toggle('is-me', !!(it && it.me));
    });
    dom.wayFrom.placeholder = t(wayLocating && !wayEnds.from ? 'wayFinding' : 'wayFromHint');
    renderWayRows();
  }

  function wayFocus(end) {
    wayField = end;
    var input = end === 'from' ? dom.wayFrom : dom.wayTo;
    try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
    if (wayEnds[end]) input.select();
  }

  /* The rows under the panel: what the field being typed in reaches. Use
     my location first while the field is empty, then the places, then the
     streets once there are WAY_STREET letters — WHAT ANSWERS A FIELD in the
     header. */
  function renderWayRows() {
    paintWayNote();
    clear(dom.wayRows);
    wayRows = [];
    var input = wayField === 'from' ? dom.wayFrom : dom.wayTo;
    var typed = wayEnds[wayField] ? '' : input.value.replace(/\s+/g, ' ').replace(/^ | $/g, '');
    var other = wayEnds[wayField === 'from' ? 'to' : 'from'];

    if (!typed && !wayEnds[wayField] && navigator.geolocation && !(other && other.me)) {
      wayRows.push({ me: true, label: t('wayUseMe'), line: wayNoFix ? t('wayAgain') : '' });
    }
    if (typed) {
      var hits = findHits(typed, L.latLngBounds(WAY_BOUNDS));
      hits.mine.concat(hits.city).slice(0, WAY_ROWS).forEach(function (place) {
        var mine = !!byMapId(place.id);
        wayRows.push({
          label: place.name,
          line: place.address || '',
          lat: place.lat,
          lng: place.lng,
          end: mine ? place : { id: place.id, google: true, name: place.name, address: place.address, lat: place.lat, lng: place.lng }
        });
      });
      var q = typed.toLowerCase();
      if (typed.length >= WAY_STREET) {
        if (wayStreets[q]) {
          wayStreets[q].forEach(function (hit) {
            if (wayRows.some(function (row) { return row.label === hit.label; })) return;
            wayRows.push({
              label: hit.label,
              line: hit.where || '',
              lat: hit.lat,
              lng: hit.lng,
              end: { id: null, name: hit.label, address: hit.where || '', lat: hit.lat, lng: hit.lng }
            });
          });
        } else {
          wayAskStreets(q);
        }
      }
    }

    wayRows.forEach(function (row, i) {
      var far = row.lat !== undefined && hereMarker ? routeDistance(hereMarker.getLatLng().distanceTo([row.lat, row.lng])) : '';
      var node = el('button', { type: 'button', className: 'menu-row way-row' + (row.me ? ' is-me' : '') }, [
        el('span', { className: 'way-dot ' + (row.me ? 'is-me' : 'is-' + wayField), 'aria-hidden': 'true' }),
        el('span', { className: 'menu-say' }, [
          el('span', { className: 'menu-name', textContent: row.label }),
          row.line ? el('span', { className: 'menu-why', textContent: row.line }) : null
        ]),
        far ? el('span', { className: 'way-far', textContent: far }) : null
      ]);
      /* A row is pressed before the field loses the focus, so the field
         does not shut the rows under the finger on its way out. */
      node.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
      node.addEventListener('click', function () { pickWay(i); });
      dom.wayRows.appendChild(el('li', { className: 'menu-item' }, [node]));
    });
    dom.wayRows.hidden = !wayRows.length;
    paintWayThumb();
    if (typed && !wayRows.length && (typed.length < WAY_STREET || wayStreets[typed.toLowerCase()])) {
      dom.wayNote.textContent = t('wayNone');
      dom.wayNote.classList.remove('is-hint');
    }
  }

  /* The streets for the words, once a pause in the typing says they are the
     words — and never twice for the same words in a page. An answer to
     words the field has since left is kept and not drawn. */
  function wayAskStreets(q) {
    clearTimeout(wayTimer);
    wayTimer = setTimeout(function () {
      getJSON('/api/v1/geocode?q=' + encodeURIComponent(q)).then(function (a) {
        return a && Array.isArray(a.results) ? a.results : [];
      }, function () { return []; }).then(function (list) {
        wayStreets[q] = list;
        var input = wayField === 'from' ? dom.wayFrom : dom.wayTo;
        if (wayIsOpen() && input.value.replace(/\s+/g, ' ').trim().toLowerCase() === q) renderWayRows();
      });
    }, WAY_PAUSE);
  }

  function pickWay(i) {
    var row = wayRows[i];
    if (!row) return;
    var end = wayField;
    var other = end === 'from' ? 'to' : 'from';
    TTBTrack.event('way_pick', { end: end, kind: row.me ? 'me' : row.end.id === null ? 'street' : 'place' });
    if (row.me) {
      if (hereMarker) wayEnds[end] = wayMe();
      else { wayNoFix = false; wayEnds[end] = null; (end === 'from' ? dom.wayFrom : dom.wayTo).value = ''; askWayDevice(end); }
    } else {
      wayEnds[end] = row.end;
    }
    paintWayPanel();
    if (wayEnds.from && wayEnds.to) { goWay(); return; }
    wayFocus(wayEnds[other] ? end : other);
  }

  /* Use my location pressed with no dot: the device asked for this field,
     which is a press, so a refusal says so on the panel. */
  function askWayDevice(end) {
    wayLocating = true;
    paintWayPanel();
    hereQuiet = true;
    locateOnce().then(function (point) {
      wayLocating = false;
      if (point) wayEnds[end] = wayMe();
      else wayNoFix = true;
      if (!wayIsOpen()) return;
      paintWayPanel();
      if (wayEnds.from && wayEnds.to) goWay();
    });
  }

  /* Both ends, so the way: the panel steps aside for the bar, and the strip
     says from where to where. Two ends on one spot is nowhere to go. */
  function goWay() {
    var from = wayPoint(wayEnds.from);
    var to = wayPoint(wayEnds.to);
    if (!from || !to) { wayNoFix = true; paintWayPanel(); return; }
    if (L.latLng(from.lat, from.lng).distanceTo([to.lat, to.lng]) < 20) {
      dom.wayNote.textContent = t('waySame');
      return;
    }
    TTBTrack.event('way_go', { mode: routeMode });
    paintWayStrip();
    leaveWayTyping();
    dom.wayCard.hidden = true;
    document.body.classList.remove('way-on');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    /* The dot as the start is no start at all to showRoute(): it reads the
       dot itself, and follows it. The dot as the end is a point where it is
       now. */
    showRoute(wayEnds.to.me ? to : wayEnds.to, false, { start: wayEnds.from.me ? null : from });
  }

  /* The two ends on the strip over a drawn way, the dot's blue on the one
     that is you. */
  function paintWayStrip() {
    [[dom.wayStripFrom, wayEnds.from], [dom.wayStripTo, wayEnds.to]].forEach(function (pair) {
      pair[0].textContent = wayName(pair[1]);
      pair[0].parentNode.classList.toggle('is-me', !!(pair[1] && pair[1].me));
    });
  }

  function swapWay() {
    TTBTrack.event('way_swap');
    var from = wayEnds.from;
    wayEnds.from = wayEnds.to;
    wayEnds.to = from;
    var typedFrom = wayEnds.to ? '' : dom.wayFrom.value;
    var typedTo = wayEnds.from ? '' : dom.wayTo.value;
    dom.wayFrom.value = typedTo;
    dom.wayTo.value = typedFrom;
    wayField = wayField === 'from' ? 'to' : 'from';
    paintWayPanel();
    if (wayEnds.from && wayEnds.to) goWay();
  }

  /* Typing in a field lets go of the end it held: the field is a question
     again. */
  function wayTyped(end) {
    wayField = end;
    wayEnds[end] = null;
    var input = end === 'from' ? dom.wayFrom : dom.wayTo;
    input.parentNode.classList.remove('is-me');
    if (end === 'from') dom.wayFrom.placeholder = t('wayFromHint');
    renderWayRows();
  }

  /* What the line under the fields says when the rows have nothing to: the
     device would not answer, or that the map itself is a way to pick. */
  function paintWayNote() {
    var failed = !wayEnds.from && wayNoFix;
    dom.wayNote.textContent = failed ? t('wayNoFix')
      : t(window.matchMedia('(hover: hover) and (pointer: fine)').matches ? 'wayHintMouse' : 'wayHintTouch');
    /* The hint about the map is away while a field has the phone's whole
       screen: there is no map to press there, and the line costs a row. */
    dom.wayNote.classList.toggle('is-hint', !failed);
  }

  /* THE MENU ON THE MAP. A right click, or a finger held still on the map
     for WAY_HOLD — iOS has no contextmenu event for a long press, so the
     finger is timed here, and a second finger, a drag or a lift before then
     is a pinch, a pan or a tap. Not on a pin or a control: those are their
     own presses. The pin it drops stays while the menu is up, and for as
     long as the way it was picked for is drawn. */
  function wireWayMenu() {
    var held = null;
    var start = null;
    var box = map.getContainer();

    function letGo() {
      clearTimeout(held);
      held = null;
    }

    function onAMark(target) {
      return !!(target && target.closest && target.closest('.leaflet-marker-icon, .leaflet-control, .leaflet-popup, .leaflet-interactive'));
    }

    box.addEventListener('touchstart', function (ev) {
      letGo();
      if (ev.touches.length !== 1 || onAMark(ev.target)) return;
      var touch = ev.touches[0];
      start = { x: touch.clientX, y: touch.clientY };
      held = setTimeout(function () {
        held = null;
        wayHeld = Date.now();
        var rect = box.getBoundingClientRect();
        openWayMenu(map.containerPointToLatLng([start.x - rect.left, start.y - rect.top]), start.x, start.y, 'hold');
      }, WAY_HOLD);
    }, { passive: true });
    box.addEventListener('touchmove', function (ev) {
      if (!held) return;
      var touch = ev.touches[0];
      if (ev.touches.length !== 1 || Math.abs(touch.clientX - start.x) > WAY_SLIP || Math.abs(touch.clientY - start.y) > WAY_SLIP) letGo();
    }, { passive: true });
    box.addEventListener('touchend', letGo, { passive: true });
    box.addEventListener('touchcancel', letGo, { passive: true });

    /* Android raises contextmenu for the same long press the timer above
       has already answered; a mouse's right click is the only one taken. */
    map.on('contextmenu', function (ev) {
      if (ev.originalEvent) ev.originalEvent.preventDefault();
      if (Date.now() - wayHeld < 1500 || onAMark(ev.originalEvent && ev.originalEvent.target)) return;
      openWayMenu(ev.latlng, ev.originalEvent.clientX, ev.originalEvent.clientY, 'click');
    });
    map.on('click movestart zoomstart', function () {
      if (Date.now() - wayHeld > 700) closeWayMenu();
    });
  }

  function openWayMenu(latlng, x, y, how) {
    TTBTrack.event('way_menu', { by: how });
    var spot = { id: null, name: t('wayPinned'), address: '', lat: latlng.lat, lng: latlng.lng };
    forgetWayPin();
    wayPin = L.marker(latlng, {
      icon: L.divIcon({ className: 'way-pin', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 22] }),
      interactive: false,
      keyboard: false
    }).addTo(map);
    dom.wayMenu.spot = spot;
    dom.wayMenuAt.textContent = t('wayLooking');
    dom.wayMenu.hidden = false;
    /* Under the finger and clear of it, kept on the screen. */
    var w = dom.wayMenu.offsetWidth;
    var h = dom.wayMenu.offsetHeight;
    var left = Math.max(8, Math.min(x - w / 2, window.innerWidth - w - 8));
    var top = y + 16 + h > window.innerHeight - 8 ? y - h - 30 : y + 16;
    dom.wayMenu.style.left = left + 'px';
    dom.wayMenu.style.top = Math.max(8, top) + 'px';
    try { dom.wayMenuFrom.focus({ preventScroll: true }); } catch (e) { /* a focus that cannot be placed is no menu lost */ }
    wayStreetAt(spot);
  }

  /* The street at the spot, once a rounded point: the menu says it, and
     the end picked from it carries it. Nothing found keeps "Dropped pin". */
  function wayStreetAt(spot) {
    var key = spot.lat.toFixed(4) + ',' + spot.lng.toFixed(4);
    var got = wayAt[key] || (wayAt[key] = getJSON('/api/v1/geocode?at=' + key).then(function (a) {
      return a && a.results && a.results[0] ? a.results[0] : null;
    }, function () { return null; }));
    got.then(function (hit) {
      if (hit) {
        spot.name = hit.label;
        spot.address = hit.where || '';
      }
      if (dom.wayMenu.spot === spot && !dom.wayMenu.hidden) {
        dom.wayMenuAt.textContent = [spot.name, spot.address].filter(Boolean).join(' · ');
      }
      /* Picked before the street was known: the field and the strip catch up. */
      if (wayEnds.from === spot || wayEnds.to === spot) {
        if (wayIsOpen()) paintWayPanel();
        paintWayStrip();
      }
    });
  }

  function closeWayMenu() {
    if (dom.wayMenu.hidden) return;
    dom.wayMenu.hidden = true;
    var spot = dom.wayMenu.spot;
    dom.wayMenu.spot = null;
    if (spot !== wayEnds.from && spot !== wayEnds.to) forgetWayPin();
  }

  function forgetWayPin() {
    if (wayPin) { map.removeLayer(wayPin); wayPin = null; }
  }

  function pickWayMenu(end) {
    var spot = dom.wayMenu.spot;
    if (!spot) return;
    TTBTrack.event('way_menu_pick', { end: end });
    dom.wayMenu.spot = null;
    dom.wayMenu.hidden = true;
    /* Directions from here keeps a To already chosen, and to here a From,
       so a pin can change one end of a way already drawn. */
    if (!wayIsOpen() && !routePlanned) forgetWay();
    openWay(end, spot);
  }

  /* Whether there is a link worth handing over, which is nearly always and
     not quite.

     A GOOGLE PLACE HAS ONE, A TYPED-IN ONE DOES NOT
     ?spot= with a Google key opens that venue out of the find bar's roll
     wherever the link is opened — the same door a card in a blog post uses —
     and that includes every place somebody found with Look for it on Google
     Maps, which is kept in that roll from then on. So any stand-in with a
     Google key can be shared, however it got on the screen: the find bar, a
     list, the chat. A Google key always carries capitals, and nothing else
     here does. A place somebody typed into a list by hand has a lowercase
     id and no roll that knows it, so a link off it would open a bare map;
     same rule the account's door
     follows — a control that could only disappoint is not drawn at all.

     A closed place keeps its button. It keeps its pin and its link on
     purpose, and functions/index.js opens its card with "Closed for good"
     before the write-up, so nothing about that link is a claim that the
     kitchen is cooking. */
  function paintShare() {
    var place = state.view === 'detail' && state.selected ? byId(state.selected) : null;
    dom.panelShare.hidden = !place || (!!place.standIn && !/[A-Z]/.test(place.id));
    if (dom.panelShare.hidden) return;
    /* The same word the lists page's own share button says, in the same eleven
       languages. The button carries no count and nothing else to spell out,
       so unlike the mark beside it the label is the label. */
    dom.panelShare.setAttribute('aria-label', t('listsShare'));
    dom.panelShare.setAttribute('title', t('listsShare'));
  }

  /* The place's own address, built rather than read off the window.

     NOTHING BUT ?spot=
     The address bar at this moment may also carry the chips somebody has
     pressed, the list they are browsing, the language they pinned and the
     colour they chose — and none of that is about the restaurant. A link to a
     place is a link to that place, arriving in the reader's own language and
     the reader's own style, the way it would if they had found it themselves.
     The owner's decision; the list's Share button builds its URL the same
     way, out of the list's id and nothing else.

     BUT WHERE IT CAME FROM
     Except the tag saying it was shared, ?from=share, which is none of the
     sharer's state and changes nothing about what the reader is shown: it
     is how the site tells a link somebody sent a friend from a typed
     address, which a message opened in a phone's own browser otherwise
     looks exactly like. assets/track.js counts it and takes it off the
     address as the page opens, so the reader's address bar, and anything
     they send on, is nothing but ?spot= again — HOW THEY FOUND IT in
     functions/api/_visitors.js.

     The three steps are shareButton() in this file and shareList() in
     assets/lists.js, and this is the third copy of them: the sheet on a
     phone, the clipboard on a laptop, a prompt for anything with neither.
     Asked by pointer rather than by feature, because every desktop browser
     has navigator.share now and there it opens an OS sheet with no "copy
     link" in it — which is the one thing somebody sharing from a laptop
     wants. */
  function pressShare() {
    var place = state.view === 'detail' && state.selected ? byId(state.selected) : null;
    if (!place) return;
    var url = window.location.origin + '/?spot=' + encodeURIComponent(place.id) + '&from=share';

    if (navigator.share && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      TTBTrack.event('place_share', { place: place.name, method: 'sheet' });
      navigator.share({ title: place.name, url: url })
        .catch(function () { /* dismissed, which is fine */ });
      return;
    }
    TTBTrack.event('place_share', { place: place.name, method: 'copy' });
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url)
        .then(function () { toast(t('listsCopied')); })
        .catch(function () { window.prompt(t('listsShare'), url); });
      return;
    }
    window.prompt(t('listsShare'), url);
  }

  /* ------------------------------------------------------------- Turnstile
   * The one layer that stops a script rather than a person. Optional in every
   * sense: with no key in the <meta> the script is never fetched, no token is
   * ever asked for, and the server — which has no secret either — accepts the
   * save on the strength of the cap alone. Everything below is written so
   * that any failure of it resolves to an empty token rather than to a save
   * that will not go through.
   */

  var TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js' +
                      '?render=explicit&onload=ttbTurnstileReady';
  var turnstileKey = '';
  var turnstileWidget = null;
  var turnstileLoading = null;
  var turnstileWaiting = null;

  function readTurnstileKey() {
    var meta = document.querySelector('meta[name="turnstile-key"]');
    turnstileKey = (meta && meta.getAttribute('content') || '').trim();
  }

  function loadTurnstile() {
    if (turnstileWidget !== null) return Promise.resolve(turnstileWidget);
    if (turnstileLoading) return turnstileLoading;

    turnstileLoading = new Promise(function (resolve, reject) {
      var box = el('div', { className: 'turnstile-box' });
      document.body.appendChild(box);

      window.ttbTurnstileReady = function () {
        try {
          turnstileWidget = window.turnstile.render(box, {
            sitekey: turnstileKey,
            size: 'invisible',
            /* Every path out of the widget lands on the same resolver, so a
               refused or expired challenge fails the save fast instead of
               leaving the mark spinning on a promise nobody settles. */
            callback: function (token) { settleTurnstile(token); },
            'error-callback': function () { settleTurnstile(''); },
            'expired-callback': function () { settleTurnstile(''); }
          });
          resolve(turnstileWidget);
        } catch (e) { reject(e); }
      };

      var tag = document.createElement('script');
      tag.src = TURNSTILE_URL;
      tag.async = true;
      tag.defer = true;
      tag.onerror = function () { reject(new Error('turnstile unreachable')); };
      document.head.appendChild(tag);
    });

    return turnstileLoading;
  }

  function settleTurnstile(token) {
    var waiting = turnstileWaiting;
    turnstileWaiting = null;
    if (waiting) waiting(token || '');
  }

  /* Resolves to a token, or to an empty string for every way this can go
     wrong — no key, no network, a challenge that failed, or one that simply
     took too long. An empty token is refused by a server that has a secret
     set and ignored by one that has not, which is the correct behaviour in
     both cases. */
  function saveToken() {
    if (!turnstileKey) return Promise.resolve('');
    return loadTurnstile().then(function (id) {
      return new Promise(function (resolve) {
        var done = false;
        turnstileWaiting = function (token) {
          if (done) return;
          done = true;
          resolve(token);
        };
        window.setTimeout(function () {
          if (!done) { done = true; turnstileWaiting = null; resolve(''); }
        }, 6000);
        try {
          window.turnstile.reset(id);
          window.turnstile.execute(id);
        } catch (e) { settleTurnstile(''); }
      });
    }).catch(function () { return ''; });
  }

  /* ------------------------------------------------------------- the press
   * Optimistic, because a mark that waits for a round trip before it fills
   * feels broken on a phone on mobile data. The number moves at once and the
   * server's answer replaces it a moment later; anything that goes wrong puts
   * both back exactly as they were and says so.
   */
  var saveBusy = false;

  function pressSave() {
    var place = state.selected ? byId(state.selected) : null;
    if (!place || saveBusy) return;

    var wasSaved = isSaved(place.id);
    var wasCount = saveCount(place.id);
    var on = !wasSaved;

    function revert() {
      markSaved(place.id, wasSaved);
      state.saves[place.id] = wasCount;
      paintSave();
    }

    markSaved(place.id, on);
    state.saves[place.id] = Math.max(0, wasCount + (on ? 1 : -1));
    paintSave();

    /* One beat of movement. A fill that simply appears reads as a colour that
       was always there; this is what makes it read as something that just
       happened. Reduced motion is not asked about — the blanket rule at the
       foot of styles.css already flattens every animation on the site. */
    dom.panelSave.classList.remove('is-beating');
    void dom.panelSave.offsetWidth;
    dom.panelSave.classList.add('is-beating');

    saveBusy = true;
    saveToken().then(function (token) {
      return fetch('/api/v1/saves', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          place: place.id,
          client: TTBDevice.id(),
          on: on,
          token: token
        })
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (out) {
        return { ok: res.ok, out: out || {} };
      });
    }).then(function (answer) {
      if (!answer.ok) {
        revert();
        /* The count the server sent back with the refusal is still the true
           one, so it survives the revert. */
        if (typeof answer.out.n === 'number') state.saves[place.id] = answer.out.n;
        paintSave();
        toast(t(answer.out.error === 'capped' ? 'saveCapped' : 'saveFailed'));
        return;
      }
      if (typeof answer.out.n === 'number') state.saves[place.id] = answer.out.n;
      paintSave();
      syncSavedFilter(on);
      TTBTrack.event(on ? 'save_place' : 'unsave_place', {
        place_id: place.id,
        place: place.name,
        saves_total: saveCount(place.id)
      });
      /* Only on the way in. Unsaving something is not the moment to suggest
         keeping it somewhere safer. */
      if (on) showNudge();
    }).catch(function () {
      revert();
      toast(t('saveFailed'));
    }).then(function () {
      saveBusy = false;
    });
  }

  /* The rail and the map, after a save has changed what the saved filter
     would narrow to. Only the first save and the last unsave change whether
     there is a door to the saves at all; every press in between leaves the
     rail exactly as it was. */
  function syncSavedFilter(on) {
    if (savedCount() === (on ? 1 : 0)) paintAccountRow();
    if (state.active.indexOf(SAVED_FILTER) === -1) return;
    /* The list being filtered by just changed underneath the filter, so the
       map and the panel are both out of date. And if that was the last mark,
       the row that turns this on goes with it — which would leave the map
       narrowed to nothing, by a filter nothing on the screen names. So the
       filter comes off with the row. */
    if (!savedCount()) state.active.splice(state.active.indexOf(SAVED_FILTER), 1);
    applyFilters();
  }


  /* --------------------------------------------------------------- account
   * A username, and either a password or Continue with Google. Nothing else
   * required.
   *
   * Saving works with no account: the device keeps a random id and the save
   * is filed under that. An account is the upgrade that makes the list follow
   * a person to another phone or browser — nobody is stopped at a wall before
   * they have any reason to sign up, and signing in claims whatever this
   * device already saved rather than starting them over.
   *
   * There is no address on an account and no way to reset a password. That
   * is the whole of what this sheet is short of, and it is said out loud on
   * the sign-up sheet rather than left to be discovered: nothing proves an
   * account is yours except knowing its password, so a forgotten one is gone.
   * What rescues people in practice is the browser's password manager, which
   * is why the fields carry the autocomplete hints they do — and, for an
   * account with Google connected, Google itself, which is the one way back
   * in there has ever been.
   *
   * Continue with Google sends nothing, which is why it is here at all and a
   * password reset by email is not: the browser goes to Google and comes back
   * with a statement the site checks. The whole of that is
   * functions/api/google.js; this file draws the button, reads the one word
   * the trip comes back with, and asks for a username where the trip ended at
   * somebody the site has never seen.
   *
   * The sheet somebody signed in lands on is their name and a short menu: the
   * places they saved, their lists, the password, and the way out. Each row
   * that leads somewhere is a view of its own with a way back, rather than
   * another block stacked on the one card — see "The design rules" in the
   * README.
   *
   * The saves are the one row there that is not about the account at all.
   * They are kept per browser until somebody signs in, so the row is on the
   * signed-out sheet too, directly under the sentence offering to keep them
   * somewhere better — and the button that opens the sheet is drawn for them
   * even where accounts do not work here at all. See savedRow() and
   * paintAccountRow().
   */

  var ACCOUNT_URL = '/api/v1/account';

  /* --------------------------------------------------------- the offer
   * A save made while signed out is the one moment when an account is worth
   * mentioning: there is now something to lose, and the person has just shown
   * what they would be losing. Before that it is a sign-up wall on a map
   * nobody has decided about yet, which is the thing this site does not do.
   *
   * Once per visit, and never again after it is turned down. "Not now" is
   * remembered for a fortnight rather than forever — somebody with one save
   * in March may feel differently about six in April — but a visit that has
   * already been asked is not asked twice however many places are kept in it.
   */
  var NUDGE_KEY = 'ttb.nudged';
  var NUDGE_QUIET = 14 * 24 * 3600 * 1000;
  var nudgedThisVisit = false;
  var nudgeTimer = null;

  function nudgeWelcome() {
    if (nudgedThisVisit) return false;
    if (!state.account.ready || state.account.user) return false;
    var last = parseInt(storeGet(NUDGE_KEY) || '0', 10);
    if (last && Date.now() - last < NUDGE_QUIET) return false;
    return true;
  }

  function showNudge() {
    if (!nudgeWelcome()) return;
    nudgedThisVisit = true;

    dom.nudgeSay.textContent = t('nudgeSay');
    dom.nudgeGo.textContent = t('accountCreate');
    dom.nudgeNo.textContent = t('nudgeLater');
    dom.nudge.hidden = false;

    /* Long enough to read and act on, and it takes itself away rather than
       sitting over the map waiting to be dealt with. Turning it down is what
       starts the quiet fortnight; ignoring it only ends the visit's one ask. */
    window.clearTimeout(nudgeTimer);
    nudgeTimer = window.setTimeout(function () {
      TTBTrack.event('account_nudge_faded');
      hideNudge();
    }, 9000);
    /* Shown and faded are what the site's own count needs to say how often
       the offer is taken: account_nudge reports the two presses, and the
       third answer — reading it and doing nothing — used to report nothing
       at all. See SIGNING UP in functions/api/_visitors.js. */
    TTBTrack.event('account_nudge_shown');
  }

  function hideNudge() {
    window.clearTimeout(nudgeTimer);
    dom.nudge.hidden = true;
  }

  function accountPost(payload) {
    return fetch(ACCOUNT_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (out) {
        return { ok: res.ok, out: out || {} };
      });
    });
  }

  /* Whether /api/v1/account has said anything at all, either way. The rail's
     introduction waits a moment on this — see introduceRail — because the
     button it opens with is the one button on the rail that is not in the
     markup until the network says so. */
  var accountAnswered = false;

  function accountSettled() {
    if (accountAnswered) return;
    accountAnswered = true;
    /* The rail is holding the door for this answer: it can go now. */
    if (railWaiting) { railWaiting = false; introduceRail(); }
  }

  /* Who is signed in, asked once on the way in. Like the counts, nothing
     waits for it: the button appears when the answer arrives, and if it never
     does the map is exactly the map it was before accounts existed. The one
     thing that does wait on it is the rail's introduction, and only briefly. */
  function loadAccount() {
    return fetch(ACCOUNT_URL, { headers: { accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (out) {
        if (!out) { accountSettled(); return; }
        state.account = {
          /* The endpoint says whether accounts are actually usable — the
             database bound, the salt set. Until it says yes there is no
             button, because a sign-up sheet that can only fail is worse than
             no sign-up sheet at all. */
          ready: !!out.ready,
          /* Whether Continue with Google would lead anywhere on this
             deployment — its own question, and asked for the same reason
             `ready` is: a button that can only fail is worse than no button. */
          google: !!out.google,
          user: out.user || null,
          /* Which ways into this account exist. Both are about the account
             and not about the site, so they are false until somebody is
             signed in, and the two steps on this sheet read them to decide
             whether to ask for the password in use. */
          linked: !!out.linked,
          /* True for everybody who signed up with a password, and false only
             for an account made through Google that has not set one. The
             default before the answer arrives is `true`, which is the one
             that draws the ordinary form. */
          password: out.user ? !!out.password : true
        };
        if (out.user && Array.isArray(out.saved)) adoptSaved(out.saved);
        /* Discover's Play card is the reader's own walk where they have one. */
        if (discover) discover.signed(!!out.user);
        paintAccountRow();
        /* The other pill this answer draws. Here and nowhere else, because
           this is the one place `ready` is ever set — every other call to
           paintAccountRow() is about a save or a name changing, and the
           lists door has an opinion about neither. */
        paintListsButton();
        /* The keep on a list waits on this answer — it is not drawn at all
           until the endpoint says accounts work — and the panel was painted
           before it arrived, so a list on screen is repainted. The one other
           thing in there that depends on who is signed in is a discount's
           button, which offers the sign-in sheet to somebody signed out: a
           place open on one is repainted too, and only that — a member got
           the same panel either way. See dealBlock. */
        if (state.list && state.view === 'list') renderList();
        if (!out.user && state.view === 'detail' && state.selected) {
          var open = byId(state.selected);
          if (open && liveDealFor(open)) renderDetail(open);
        }
        accountSettled();
        /* Both of these have been waiting on this answer: until it arrives
           there is no knowing whether a sheet can be offered at all, and no
           name to put in a toast. See readAccountLink.

           The link first and the round trip second, because where an address
           carries both — a ?then= that itself named a view, coming back with
           a word from /api/google on it — the thing that just happened is the
           one to answer, and whichever runs last is the one on screen. */
        openAskedAccount();
        answerGoogle();
        /* Said once. This runs again every time a page closes over the map —
           see mountShell — and the word was about the load, not the visit. */
        if (accountDeleted) { accountDeleted = false; toast(t('accountDeleteDone')); }
      })
      .catch(function () { /* signed out is a fine place to be */ accountSettled(); });
  }

  /* The account's list replaces this browser's, because once somebody is
     signed in the server is the one that knows. Written through to
     localStorage all the same, so the marks are right on the next load
     before the network has answered. */
  function adoptSaved(list) {
    state.saved = keptSaves(list);
    storeSet(SAVED_KEY, JSON.stringify(state.saved));
    seatSaved();
    paintSave();
    paintAccountRow();
    if (state.view === 'list' && dom.panel.classList.contains('is-open')) renderList();
  }

  /* Whether the account has a door at all: once the endpoint has answered
     that it can do the job — a sign-in on a site whose Function is not
     deployed, or whose database is not bound yet, is a door that can only
     disappoint — and anyway for a browser that has saved something, whatever
     the endpoint says, because the account is the only way back to those
     saves, and saving has never needed the endpoint to work. What the sheet
     holds in that state is one row and no form: see renderAccountAuth. */
  function accountDoor() {
    return state.account.ready || savedCount() > 0;
  }

  /* The account lives behind More now, as its first row, and the row wears
     the name of whoever is signed in. So when the answer from /api/v1/account,
     a save or a new name arrives with the sheet open, the sheet is drawn
     again; shut, there is nothing of the sheet to paint, because
     renderMore() reads it all as the sheet opens. */
  function paintAccountRow() {
    if (!dom.moreScrim.hidden) renderMore();
    /* And the door to More in the find bar, which Discover shows: the first
       letter of the name, or the outline in the markup for nobody. */
    var name = state.account.user || '';
    dom.findMe.classList.toggle('is-me', !!name);
    dom.findMe.lastElementChild.textContent = name.charAt(0).toUpperCase();
  }

  /* The door to everybody's lists: the first pill on the rail, and the one
     pill here that is a link rather than a press. Its picture and its words
     are both in the markup, so all this does is decide whether it is there.

     Hidden until the endpoint says the database is bound, for the reason the
     account's door above is: the lists are in that same database, and a door
     onto "Lists are switched off on this copy of the site" is a button that
     can only disappoint. Unlike the account there is no second reason to draw
     it anyway — saves are this browser's and work regardless; a list is not.

     And it says its name late if the answer came late, rather than appearing
     as a silent disc above a column of pills that have all had their say. */
  function paintListsButton() {
    if (!dom.btnLists) return;
    var wasHidden = dom.btnLists.hidden;
    dom.btnLists.hidden = !state.account.ready;
    if (dom.btnLists.hidden !== wasHidden) placeRail();
    if (!dom.btnLists.hidden && wasHidden && railIntroduced) openHint('lists', 0);
  }

  /* ------------------------------------------------ arriving to sign in
   * `/?account=up&then=/lists.html` opens the map with the sign-up sheet
   * already open and comes back afterwards.
   *
   * It exists so that the lists page does not have to carry a second copy of
   * the sign-in form. There is one password form on this site and it is the
   * one below; anything else that needs somebody signed in sends them here
   * and names where to return them to.
   *
   * Both parameters are read once, during boot and before syncUrl takes them
   * back off the address bar, because the sheet cannot open until
   * /api/v1/account has said accounts work at all — by which time they are gone.
   */
  var accountAsked = '';
  var accountThen = '';

  /* The page the account lives on now. 'me' is still a view a link may ask
     for, and it is answered by sending them there. */
  var ACCOUNT_PAGE = '/account.html';

  var ACCOUNT_VIEWS = ['in', 'up', 'me', 'password', 'username', 'delete'];

  /* Which of those are a step somebody already signed in is standing in,
     rather than a way of becoming signed in. A link asking for one of these
     is answered where it stands; any other view asked for by somebody who
     already has an account is answered by their account page. */
  var ACCOUNT_STEPS = ['password', 'username', 'delete'];

  /* What /api/google says happened, read here for the same reason the two
     above are: syncUrl takes it back off the address bar long before
     /api/v1/account has answered, and until it has there is neither a sheet to
     open nor a name to say. See the header of functions/api/google.js for
     what each of them means. */
  var googleSaid = '';
  /* ?deleted=1, which the delete step lands on: the account it belonged to is
     gone, and this is the one word left to say about it. */
  var accountDeleted = false;
  var GOOGLE_SAID = ['in', 'new', 'linked', 'taken', 'failed'];

  function readAccountLink(params) {
    var said = params.get('google') || '';
    if (GOOGLE_SAID.indexOf(said) !== -1) googleSaid = said;
    accountDeleted = params.get('deleted') === '1';

    var view = params.get('account') || '';
    if (ACCOUNT_VIEWS.indexOf(view) === -1) return;
    accountAsked = view;

    accountThen = samePlace(params.get('then') || '');
  }

  /* A path on this site and nothing else. A ?then= that could be any URL would
     turn the map into an open redirector — a link that starts at
     tallinntastebuds.ee and lands somewhere else — and the leading pair of
     slashes, or a slash and a backslash, is exactly how that is done.

     WHY THIS IS NOT A REGULAR EXPRESSION

     It was one: /^\/[^/\\]/, a slash not followed by another slash or a
     backslash. That is wrong, and quietly. Before a browser resolves a URL it
     deletes every tab, newline and carriage return inside it, so a ?then= of
     "/\n/evil.example" arrives here as four harmless-looking characters, passes
     a test that only ever looks at the second one, and is then acted on as
     "//evil.example" — which is protocol-relative, and lands on somebody
     else's site.

     So the string is put through the same two steps the browser will apply —
     drop the characters it drops, then resolve against this origin — and what
     is checked is the result. A rule about what a path may not contain has to
     keep pace with every parser quirk; asking the parser where the URL
     actually points does not.

     AND THE RESULT IS ASKED TOO

     The origin being ours was not the whole of it. "/.//evil.example"
     resolves on this origin — its path is "/.//evil.example", and the
     parser takes the dot segment out and leaves "//evil.example" — so it
     passed, and the path handed back was protocol-relative: assigned to
     location.href after a real sign-in, it landed on somebody else's site.
     So a path that comes out beginning with two slashes is refused as well;
     no page here has an address that does. Found on 2026-11-26. */
  function samePlace(raw) {
    var candidate = String(raw)
      .replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, '')  /* the browser trims these */
      .replace(/[\t\n\r]/g, '');                            /* and deletes these */
    if (candidate.charAt(0) !== '/') return '';

    var url;
    try { url = new URL(candidate, window.location.origin); }
    catch (e) { return ''; }
    if (url.origin !== window.location.origin) return '';
    if (url.pathname.charAt(1) === '/') return '';

    return url.pathname + url.search + url.hash;
  }

  /* Called once /api/v1/account has answered, because until it has there is no
     knowing whether a sheet can be offered at all. */
  function openAskedAccount() {
    if (!accountAsked || !state.account.ready) return;
    var view = accountAsked;
    accountAsked = '';
    /* Every link is answered, including the ones that ask for something the
       person following them cannot have yet.

       Signed out, a step is a step on an account there is no account for —
       ?account=password, and now ?account=username, are pressed from the
       account page and land here after a session has quietly run out — so
       the honest answer is the sign-in that has to come first, and the
       ?then= carries them back to where they pressed it. Only the sign-up
       sheet is left alone: somebody with no account is exactly who it is
       for.

       Signed in, the sheet has nothing to say about signing in, and
       ?account=me is the old name for what is now a page of its own, its
       links sitting in messages and bookmarks nobody can edit. All three are
       answered by the account page. The steps are the exception, because a
       step is what somebody signed in is standing in. */
    if (!state.account.user) {
      if (view !== 'up') view = 'in';
    } else if (ACCOUNT_STEPS.indexOf(view) === -1) {
      window.location.href = ACCOUNT_PAGE;
      return;
    }
    openAccount(view, '', 'link');
  }

  /* The other half of the round trip, once /api/v1/account has answered.
   *
   * Nothing here is a question — the work happened on the server and this is
   * the site saying what came of it. Which is why a failure is a line on the
   * sheet rather than a toast: it comes with the form that is the way to try
   * again, and a toast would take the news away while somebody was still
   * looking for what to do about it.
   */
  function answerGoogle() {
    if (!googleSaid) return;
    var said = googleSaid;
    googleSaid = '';

    /* Signed in, and `new` where the round trip made the account on the way
       back, under a name drawn for it: said the same way, since the name is
       the news either way and the account page is where it is changed, and
       counted apart, because one is a sign-in and the other an account. */
    if (said === 'in' || said === 'new') {
      TTBTrack.event(said === 'new' ? 'account_create' : 'account_login', { via: 'google' });
      if (state.account.user) toast(t('accountSignedIn', { name: state.account.user }));
      return;
    }

    /* Nothing on this site asks to connect Google to an account any more —
       /account.html carried the one link and no longer offers it, see
       googleRow() there. The route still answers a signed-in request by
       linking, because that is what a session on the way out means, so this
       stays as the one thing that would say so if one ever happened. */
    if (said === 'linked') { toast(t('accountGoogleLinked')); return; }

    var err = said === 'taken' ? 'accountErrGoogleTaken' : 'accountErrGoogle';
    /* Already signed in, so the sheet has nothing to offer: there is no
       second try to put the sentence next to. */
    if (state.account.user) { toast(t(err)); return; }
    openAccount('in', '', 'google');
    accountErr = t(err);
    renderAccount();
  }

  /* Where somebody was sent from, once they are signed in. Nothing to go back
     to is the ordinary case — the map is where most people sign in — and then
     this does nothing at all.

     Opened over the map, the way the page was before the walk through the
     sheet: Save on a list sends somebody here and back, and the way back used
     to be a whole load of the list's page, the radio and all. An address the
     shell does not frame — the map's own, with a door on it — is still
     loaded whole.

     `said` is a step's one word of news — a password set or changed, a new
     name — and goes along as ?said=, because a toast said here would be
     under the page that is about to cover the map. The account page is the
     one that sends people to those steps, and the one that reads it: see
     sayArrived() in assets/account.js. */
  function returnAfterAccount(said) {
    if (!accountThen) return false;
    var back = accountThen;
    accountThen = '';
    if (said) back += (back.indexOf('?') === -1 ? '?' : '&') + 'said=' + said;
    if (!window.TTBShell.walk(back)) window.location.href = back;
    return true;
  }

  /* ------------------------------------------------------------- the sheet
   * One card, and a view inside it: signing in, creating, changing the
   * password, changing the username, deleting the account. Which one is
   * showing is a variable rather than five hidden blocks, so there is exactly
   * one place that decides and nothing can be left over from the state
   * before.
   *
   * Everything that is not "here is who you are" is a step of its own with a
   * way back to the account, rather than another field stacked on the sheet
   * you started on: one surface asks one thing.
   */
  var accountView = 'in';
  /* 'in' | 'up' | 'me' | 'password' | 'username' | 'delete' */
  /* The two of those somebody with no account is standing in, and so the
     two the sign-up funnel is counted on. */
  var SIGN_VIEWS = ['up', 'in'];
  var accountBusy = false;
  var accountNote = '';
  var accountErr = '';

  /* The note is a parameter and not something a caller sets first, because
     opening a view clears the messages from the one before it — a caller that
     assigned accountNote and then called this would have it wiped on the way
     in. Moving between steps and saying what just happened is one action, so
     it is one call. */
  function openAccount(view, note, from) {
    /* Only when arriving from outside: stepping between views inside an open
       sheet must not record a field in the sheet as the thing to hand focus
       back to when it shuts. */
    var arriving = dom.accountScrim.hidden;
    if (arriving) state.lastFocus = document.activeElement;
    /* Signing in is the only thing this sheet opens on its own, because the
       one caller that names no view is the account row behind More and it
       only reaches here signed out — signed in it leaves for the account
       page. */
    accountView = view || 'in';
    accountNote = note || '';
    accountErr = '';
    hideNudge();
    /* The top of the funnel: the sheet put up in front of somebody with no
       account, which view it opened on and what sent it. `from` is the door —
       the rail, the offer, a discount, a list to keep, a session that ran out
       under a press, a link from another page, the way back from Google — and
       is a press name of its own because the site's count keeps names and
       not their parameters. Moving between views inside an open sheet is not
       another opening. See SIGNING UP in functions/api/_visitors.js. */
    if (arriving && !state.account.user && SIGN_VIEWS.indexOf(accountView) !== -1) {
      TTBTrack.event('account_sheet_' + accountView);
      TTBTrack.event('account_from_' + (from || 'link'));
    }
    dom.accountScrim.hidden = false;
    document.body.classList.add('has-scrim');
    renderAccount();
    /* Where the sheet is asking for something, that is where the cursor
       goes; on the account itself it is the first row, which is the first
       thing there to press. The close button is drawn first so it holds the
       corner, and it is never what a sheet opens focused on. */
    var first = dom.accountCard.querySelector('input')
      || dom.accountCard.querySelector('.menu-row')
      || dom.accountCard.querySelector('.ac-close');
    if (first) first.focus();
  }

  /* --------------------------------------------------------- the More sheet
   * The five doors the rail does not draw as pills — the account, Ask, the
   * flashcards, the colour and feedback — as rows, in the account sheet's own menu shape
   * and under its own card. Built when it opens, because the colour row
   * names the side you are about to get and that is decided at the moment
   * of opening. "The short rail" in docs/handbook.md.
   *
   * Every row is the pill it was in the column of eight. It reports the
   * event that pill reported and is counted on /admin/stats under the pill's
   * own id, so a door pressed here and the same door pressed on the old
   * column are one number, and the rail's history reads as one line. */
  function openMore() {
    state.lastFocus = document.activeElement;
    dom.moreScrim.hidden = false;
    document.body.classList.add('has-scrim');
    renderMore();
    var first = dom.moreCard.querySelector('.menu-row');
    if (first) first.focus();
  }

  function closeMore() {
    dom.moreScrim.hidden = true;
    document.body.classList.remove('has-scrim');
    var back = state.lastFocus;
    state.lastFocus = null;
    if (back && back.focus) back.focus();
  }

  function renderMore() {
    clear(dom.moreCard);
    var close = el('button', {
      type: 'button',
      className: 'panel-close ac-close',
      'aria-label': t('close'),
      html: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>'
    });
    close.addEventListener('click', function () {
      TTBTrack.event('more_close');
      closeMore();
    });
    dom.moreCard.appendChild(close);

    /* A row that leaves for an address is an <a>, the way the lists door is
       on the rail; a row that does something to this page is a button. `id`
       is the pill the row stands in for, counted as a press of it; Privacy
       stands in for no pill, so it passes none and counts only its event.
       `params` rides with the event where the pill's own did. */
    function row(id, name, why, href, event, press, params) {
      var node = el(href ? 'a' : 'button', href
        ? { className: 'menu-row', href: href }
        : { type: 'button', className: 'menu-row' }, [
        el('span', { className: 'menu-say' }, [
          el('span', { className: 'menu-name', textContent: name }),
          el('span', { className: 'menu-why', textContent: why })
        ]),
        el('span', { className: 'menu-go', 'aria-hidden': 'true', html: AC_CHEVRON })
      ]);
      node.addEventListener('click', function () {
        TTBTrack.event(event, params);
        if (id) postPress('rail', id);
        if (press) press();
      });
      return el('li', { className: 'menu-item' }, [node]);
    }

    var next = nextStyle();
    var name = state.account.user;
    dom.moreCard.appendChild(el('div', { className: 'ac-form' }, [
      el('p', { className: 'eyebrow ac-eyebrow', textContent: t('wordmark') }),
      el('h2', { className: 'ac-title', textContent: t('moreOpen') }),
      el('p', { className: 'ac-why', textContent: t('moreLine') }),
      el('ul', { className: 'menu' }, [
        /* The account first, as it was at the head of the rail: who you are,
           then what the map can do. It wears the name of whoever is signed
           in, and stands only where the pill used to — once /api/v1/account
           has said accounts work, or this browser has saved something, since
           this is the only way back to those saves — see accountDoor().
           Signed out it opens the sign-in sheet; signed in it leaves for
           /account.html, the way the pill did. Counted as `account` on the
           rail, and a sign-up it starts is still filed under the `rail`
           door, so the numbers run on across the move. */
        accountDoor() ? row('account', name || t('accountOpen'),
          name ? t('accountSignedIn', { name: name }) : t('accountWhy'), '', 'account_open', function () {
            closeMore();
            if (name) { window.location.href = ACCOUNT_PAGE; return; }
            openAccount('', '', 'rail');
          }, { view: name ? 'page' : 'sheet' }) : null,
        row('ask', t('askOpen'), t('askTitle'), '', 'ask_open', function () {
          closeMore();
          openAsk();
        }),
        row('flash', t('flashDoor'), t('flashDoorWhy'), '/flashcard', 'flash_open_rail'),
        /* The line under Colour is the side you are about to get — see
           nextStyle(); pressing it redraws the sheet so the line says the
           way back. */
        row('style', t('styleLabel'), t(styleKey(next)), '', 'style_open', function () {
          setStyle(next);
          renderMore();
        }),
        row('feedback', t('feedbackTitle'), t('feedbackWhy'), '/feedback', 'feedback_open'),
        row('', t('privacyLink'), t('privacyWhy'), '/privacy', 'privacy_open')
      ])
    ]));
  }

  /* -------------------------------------------------------- the Where sheet
   * "Where are you?", asked in words when the device will not answer it.
   *
   * Every distance on this map is measured from one dot — the one the locate
   * button draws, which the list orders itself by, the find bar prints
   * against and the chat measures "near me" from. For a year the device was
   * the only way to put it there, so a phone that had refused the site, a
   * laptop with no fix, or somebody planning tomorrow from a hotel room got
   * "Couldn't get your location." and nothing to do about it. This is the
   * thing to do about it: a street, a district or a landmark, typed, picked
   * off the suggestions /api/v1/geocode draws — the same five rows the
   * add-a-place form offers — and the dot goes there, through the same
   * drawHere() a reading from the device goes through, so everything that
   * reads the dot reads this one without knowing the difference.
   *
   * It opens three ways, all from the locate button: a press on a browser
   * with no geolocation at all; a press the device answered with a refusal,
   * no fix, or a reading from out of town — the note at the top says which;
   * and a press when there is a dot already, so the dot can be moved by hand
   * from wherever it is. "Use my device instead" at the foot asks the device
   * the way the button does, for whoever opened it by mistake or has since
   * said yes. The find bar's and the chat's own asks of the device never
   * open it: those are not presses, and a sheet over a question half typed
   * would be the page talking over somebody.
   *
   * A typed dot is a device reading in every respect but two. It draws no
   * accuracy ring, because there is no accuracy to draw, and it does not
   * set HERE_KEY: the next visit opens on the device only where the device
   * has actually answered once, and a point typed yesterday is a point
   * about yesterday.
   *
   * The lookup is the add-a-place form's, in short: a pause in the typing
   * rather than every keystroke, three letters before anything is asked,
   * and an answer to a prefix already typed past is thrown away. The rows
   * are the More sheet's rows, because a list of choices is rows — the name
   * Photon found over the street and the district that tell two of them
   * apart — and picking one is the whole action; there is no filled button
   * on this sheet. */
  var WHERE_PAUSE = 300;
  var WHERE_MIN_Q = 3;

  var whereNote = '';
  var whereTimer = null;
  var whereInflight = 0;

  /* `why` is the note at the top, as a key — locateFail, locateAway — or
     nothing when the sheet was opened to move a dot that is already there.
     It is also the one word the press reports, so the count can say how
     often the sheet is reached because the device said no against how often
     it is opened on purpose. */
  function openWhere(why) {
    TTBTrack.event('where_open', { why: why || 'dot' });
    state.lastFocus = document.activeElement;
    whereNote = why ? t(why) : '';
    dom.whereScrim.hidden = false;
    document.body.classList.add('has-scrim');
    renderWhere();
    var field = dom.whereCard.querySelector('input');
    if (field) field.focus();
  }

  function closeWhere() {
    clearTimeout(whereTimer);
    whereTimer = null;
    /* An answer still on its way is to a sheet that has gone. */
    whereInflight++;
    dom.whereScrim.hidden = true;
    document.body.classList.remove('has-scrim');
    var back = state.lastFocus;
    state.lastFocus = null;
    if (back && back.focus) back.focus();
  }

  function renderWhere() {
    clear(dom.whereCard);
    var close = el('button', {
      type: 'button',
      className: 'panel-close ac-close',
      'aria-label': t('close'),
      html: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>'
    });
    close.addEventListener('click', function () {
      TTBTrack.event('where_close');
      closeWhere();
    });
    dom.whereCard.appendChild(close);

    var form = el('form', { className: 'ac-form' });
    form.appendChild(el('p', { className: 'eyebrow ac-eyebrow', textContent: t('wordmark') }));
    form.appendChild(el('h2', { className: 'ac-title', textContent: t('whereTitle') }));
    form.appendChild(el('p', { className: 'ac-why', textContent: t('whereLine') }));
    /* Above the field, where the sheet order puts what just happened. */
    if (whereNote) form.appendChild(el('p', { className: 'ac-note', role: 'status', textContent: whereNote }));

    var field = accountField('where-q', 'whereLabel', 'text', { autocomplete: 'off' });
    var input = field.querySelector('input');
    var hint = el('p', { className: 'ac-hint', role: 'status', hidden: true });
    var rows = el('ul', { className: 'menu', hidden: true });
    form.appendChild(field);
    form.appendChild(hint);
    form.appendChild(rows);

    var hits = [];

    function say(key) {
      hint.textContent = key ? t(key) : '';
      hint.hidden = !key;
    }

    function draw(list) {
      clear(rows);
      hits = list;
      rows.hidden = !list.length;
      list.forEach(function (hit) {
        var node = el('button', { type: 'button', className: 'menu-row' }, [
          el('span', { className: 'menu-say' }, [
            el('span', { className: 'menu-name', textContent: hit.label }),
            hit.where ? el('span', { className: 'menu-why', textContent: hit.where }) : null
          ]),
          el('span', { className: 'menu-go', 'aria-hidden': 'true', html: AC_CHEVRON })
        ]);
        node.addEventListener('click', function () { takeWhere(hit); });
        rows.appendChild(el('li', { className: 'menu-item' }, [node]));
      });
    }

    function lookUp(q) {
      var mine = ++whereInflight;
      getJSON('/api/v1/geocode?q=' + encodeURIComponent(q)).then(function (a) {
        return a && Array.isArray(a.results) ? a.results : [];
      }, function (err) {
        /* A 429 is Photon asking for a moment, and says so; anything else
           reads as nothing found, which is what the field will show. */
        return /HTTP 429/.test(err && err.message) ? null : [];
      }).then(function (list) {
        if (mine !== whereInflight) return;
        if (list === null) { draw([]); say('whereBusy'); return; }
        draw(list);
        say(list.length ? '' : 'whereNone');
      });
    }

    input.addEventListener('input', function () {
      clearTimeout(whereTimer);
      var q = input.value.replace(/\s+/g, ' ').trim();
      if (q.length < WHERE_MIN_Q) {
        whereInflight++;
        draw([]);
        say('');
        return;
      }
      whereTimer = setTimeout(function () { lookUp(q); }, WHERE_PAUSE);
    });

    /* Enter takes the first row, the way the add-a-place form's Find does:
       on a phone it is the key under the thumb once the street is typed. */
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (hits.length) takeWhere(hits[0]);
    });

    if (navigator.geolocation) {
      var device = el('button', { type: 'button', className: 'alt', textContent: t('whereDevice') });
      device.addEventListener('click', function () {
        TTBTrack.event('where_device');
        closeWhere();
        askDevice();
      });
      form.appendChild(device);
    }

    dom.whereCard.appendChild(form);
  }

  function takeWhere(hit) {
    TTBTrack.event('where_pick');
    closeWhere();
    drawHere(L.latLng(hit.lat, hit.lng), 0, false, false);
  }

  function closeAccount() {
    /* Shut without an account — the cross, the scrim, Escape — which is the
       one ending of the sheet nothing else reports. Every way it shuts on a
       success has set the user first, so this cannot count one of those.
       Whether a refusal was on screen as it went is the difference between
       somebody who changed their mind and somebody the sheet turned away.

       Where the sheet was going to send them goes with it. It stayed once,
       so a discount's Sign in, shut and forgotten, sent a later sign-in from
       More to the pass page. */
    if (!dom.accountScrim.hidden && !state.account.user && SIGN_VIEWS.indexOf(accountView) !== -1) {
      TTBTrack.event('account_leave_' + accountView);
      if (accountErr) TTBTrack.event('account_left_err', { view: accountView });
      accountThen = '';
    }
    dom.accountScrim.hidden = true;
    document.body.classList.remove('has-scrim');
    var back = state.lastFocus;
    state.lastFocus = null;
    if (back && document.contains(back) && back.focus) back.focus();
  }

  /* A hint goes inside the label rather than beside it, so it is part of what
     a screen reader reads when the field takes focus — the rule arrives with
     the question, the way it does for somebody who can see it sitting there,
     rather than after the button has been pressed and refused. */
  function accountField(id, labelKey, type, opts) {
    opts = opts || {};
    var kids = [
      el('span', { className: 'ac-label', textContent: t(labelKey) }),
      el('input', {
        id: id,
        type: type,
        autocomplete: opts.autocomplete || 'off',
        autocapitalize: 'none',
        autocorrect: 'off',
        spellcheck: 'false',
        inputmode: opts.inputmode || null,
        maxlength: opts.maxlength || null
      })
    ];
    if (opts.hint) kids.push(el('span', { className: 'ac-hint', textContent: opts.hint }));
    return el('label', { className: 'ac-field' }, kids);
  }

  function accountValue(id) {
    var node = dom.accountCard.querySelector('#' + id);
    return node ? node.value.trim() : '';
  }

  /* Everything the sheet is holding, read in one go.

     This has to happen before anything sets the busy state, because showing
     that state re-renders the card and re-rendering builds the inputs afresh
     — so a value read afterwards is the field's default and not a word of
     what was typed into it. Both passwords deliberately keep their spaces:
     they are characters somebody chose. */
  function accountValues() {
    var pass = dom.accountCard.querySelector('#ac-pass');
    var current = dom.accountCard.querySelector('#ac-current');
    return {
      username: accountValue('ac-user'),
      password: pass ? pass.value : '',
      current: current ? current.value : ''
    };
  }

  function accountSubmit(labelKey, run) {
    var btn = el('button', {
      type: 'submit',
      className: 'go',
      textContent: t(accountBusy ? 'accountWorking' : labelKey),
      disabled: accountBusy || null
    });
    return btn;
  }

  function accountSwitch(labelKey, view) {
    var link = el('button', { type: 'button', className: 'alt', textContent: t(labelKey) });
    link.addEventListener('click', function () {
      TTBTrack.event('account_switch', { view: view });
      openAccount(view);
    });
    return link;
  }

  /* One place turns an error code from the server into a sentence. Anything
     unrecognised falls back to the general one rather than showing a visitor
     a word out of the source. */
  var ACCOUNT_ERRORS = {
    taken: 'accountErrTaken',
    'no-match': 'accountErrNoMatch',
    password: 'accountErrPassword',
    username: 'accountErrUsername',
    'slow-down': 'accountErrSlow',
    current: 'accountErrCurrent',
    same: 'accountErrSame',
    'same-name': 'accountErrSameName',
    'signed-out': 'accountErrSignedOut',
    'needs-password': 'accountErrNeedsPassword',
    confirm: 'accountErrDeleteConfirm'
  };

  function accountFail(out) {
    if (!state.account.user && SIGN_VIEWS.indexOf(accountView) !== -1) TTBTrack.refused(out, accountView);
    accountErr = t(ACCOUNT_ERRORS[out && out.error] || 'accountErrGeneric');
    accountBusy = false;
    renderAccount();
  }

  /* One sheet, one shape. Every view is drawn in the same order — what this
     is, what it is called, why it exists, anything that just happened, the
     fields, the one action, the ways out — so moving between them is the
     words changing rather than the furniture. See "The design rules" in the
     README. */
  function renderAccount() {
    clear(dom.accountCard);

    var close = el('button', {
      type: 'button',
      className: 'panel-close ac-close',
      'aria-label': t('close'),
      html: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>'
    });
    close.addEventListener('click', function () {
      TTBTrack.event('account_close');
      closeAccount();
    });
    dom.accountCard.appendChild(close);

    var form = el('form', { className: 'ac-form' });
    form.addEventListener('submit', function (ev) { ev.preventDefault(); });
    dom.accountCard.appendChild(form);

    /* The same word over every view, so the sheet says what it is before it
       says which step of it you are looking at. */
    form.appendChild(el('p', { className: 'eyebrow ac-eyebrow', textContent: t('accountOpen') }));

    if (accountView === 'password') return renderAccountPassword(form);
    if (accountView === 'username') return renderAccountUsername(form);
    if (accountView === 'delete') return renderAccountDelete(form);
    return renderAccountAuth(form);
  }

  function accountMessages(form) {
    if (accountErr) form.appendChild(el('p', { className: 'ac-err', role: 'alert', textContent: accountErr }));
    if (accountNote) form.appendChild(el('p', { className: 'ac-note', role: 'status', textContent: accountNote }));
  }

  /* The way back up out of a step, at the top of it where a back is looked
     for, rather than under the button where it reads as a second action.

     A link and not a switch: what it goes back to is the account page, which
     is where whoever is standing in this step pressed the thing that opened
     it. */
  function accountBack() {
    var link = TTBTrack.click(el('a', { className: 'alt ac-back', href: ACCOUNT_PAGE, textContent: t('accountBack') }), 'account_page');
    link.insertBefore(el('span', {
      className: 'ac-back-ico',
      'aria-hidden': 'true',
      html: '<svg viewBox="0 0 24 24" focusable="false"><path d="M15 5l-7 7 7 7"/></svg>'
    }), link.firstChild);
    return link;
  }

  /* Something that cannot be undone by pressing the same button again, said
     at the weight of a notice rather than of a footnote: the accent colour, a
     rule down its edge, and the same size as the words it is warning about.
     Every place it is used — losing a forgotten password for good, turning
     every other device out, a name given up, an account deleted — is that
     kind of thing.

     `ico` is the one other thing said at that weight: an in-app browser
     where Continue with Google cannot work, which is not a warning but is
     the line that stands where the button would be, and wears a circled i
     rather than the triangle — see googleInApp(). */
  var AC_WARN_ICO =
    '<svg viewBox="0 0 24 24" focusable="false"><path d="M12 3.5 21 19.5H3z"/>' +
    '<path d="M12 10v4"/><circle cx="12" cy="16.7" r=".9"/></svg>';
  var AC_INFO_ICO =
    '<svg viewBox="0 0 24 24" focusable="false"><path d="M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z"/>' +
    '<path d="M12 11v5"/><circle cx="12" cy="7.8" r=".9"/></svg>';

  function accountWarn(words, ico) {
    return el('p', { className: 'ac-warn', role: 'note' }, [
      el('span', { className: 'ac-warn-ico', 'aria-hidden': 'true', html: ico || AC_WARN_ICO }),
      el('span', { textContent: words })
    ]);
  }

  var AC_CHEVRON = '<svg viewBox="0 0 24 24" focusable="false"><path d="M9 5l7 7-7 7"/></svg>';

  /* The way back to your own marks, on the one sheet that still has a row in
     it. It sits under the offer of an account because that is what the offer
     is about — these, kept somewhere better than one browser — rather than on
     the chip row, which answers a different question. See renderFilters().

     A row and not an underlined link: it has an edge, a target the width of
     the card, and room for the line saying what it does. It was one of five
     such rows until the signed-in half of this sheet became /account.html,
     which is why the row is written here rather than by a builder that now
     has nothing else to build.

     It shows the saves and nothing else rather than adding a filter to
     whatever was already pressed: a row named "Places I saved" that hands
     back your saves mixed in with every bakery in Tallinn has not done what
     it says. Pressing All gives the map back, the way it does out of a list.

     Drawn only where there is something to open — a door onto an empty map
     teaches nobody anything — which also means it is the first mark, not an
     account, that makes it appear. */
  function savedRow() {
    var row = el('button', { type: 'button', className: 'menu-row' }, [
      el('span', { className: 'menu-say' }, [
        el('span', { className: 'menu-name', textContent: t('listSaved') }),
        el('span', { className: 'menu-why', textContent: t('accountSavedWhy') })
      ]),
      el('span', { className: 'menu-go', 'aria-hidden': 'true', html: AC_CHEVRON })
    ]);
    row.addEventListener('click', function () {
      TTBTrack.event('saved_open');
      closeAccount();
      forgetList();
      state.active = [SAVED_FILTER];
      applyFilters({ id: SAVED_FILTER, on: true });
      showList(true);
    });
    return el('li', { className: 'menu-item' }, [row]);
  }

  /* ------------------------------------------- signing in or signing up */
  function renderAccountAuth(form) {
    /* Where /api/v1/account says accounts are not usable here — the Function not
       deployed, the database not bound — there is no form to draw: a sign-in
       that can only fail is worse than no sign-in at all, which is why the
       rail button used to be hidden outright in this state. It is not hidden
       any more once something has been saved, because the saves are local and
       work regardless, so this is what is behind it then: the one row that
       leads to them. */
    if (!state.account.ready) {
      form.appendChild(el('ul', { className: 'menu' }, [savedRow()]));
      return;
    }

    var creating = accountView === 'up';
    form.appendChild(el('h2', {
      className: 'ac-title',
      textContent: t(creating ? 'accountCreate' : 'accountSignIn')
    }));
    form.appendChild(el('p', { className: 'ac-why', textContent: t('accountWhy') }));

    /* Directly under the sentence about them, because that sentence is about
       these: the places on this phone, kept here until an account is what is
       holding them. Signed out is where most of the saves on this site are. */
    if (savedCount()) form.appendChild(el('ul', { className: 'menu' }, [savedRow()]));

    accountMessages(form);

    /* Before the fields and not after them, which is the one place this sheet
       departs from the order in "The design rules": the quick way first, then
       the rule, then the form for anybody who would rather not. It is not a
       second action competing with the one below — it is the other answer to
       the same question, and the rule between them is what says so.

       Only where /api/v1/account said the round trip would lead somewhere. A
       deployment with no Google client set is a deployment where this button
       could only end on an error page of Google's. */
    if (state.account.google) {
      form.appendChild(TTBDevice.inApp() ? googleInApp() : googleGo());
      form.appendChild(googleOr());
    }

    /* Empty, and asked for. The sheet used to open with a name already in it
       — the server picked two words and a number, and the field filled itself
       in a moment later — which took the one choice this site asks anybody to
       make away from them and put a stranger's byline on their lists. What
       the field carries instead is the rule it has to keep, so nobody meets
       it for the first time as a refusal. */
    form.appendChild(accountField('ac-user', 'accountUsername', 'text', {
      autocomplete: 'username',
      maxlength: '24',
      hint: creating ? t('accountUsernameHint') : ''
    }));
    form.appendChild(accountField('ac-pass', 'accountPassword', 'password', {
      autocomplete: creating ? 'new-password' : 'current-password'
    }));

    /* What happens if the password goes, said before the button rather than
       discovered afterwards: there is nothing on an account that could prove
       it is yours, so nobody — including whoever runs this site — can hand it
       back. */
    if (creating) form.appendChild(accountWarn(t('accountNoReset')));

    /* What an account keeps is said at /privacy, behind More. It was a link
       here too, under the warning, until November 2026: the sheet had more to
       read than to fill in, and the owner took the line out with the rest of
       what made it long. */

    var go = accountSubmit(creating ? 'accountCreate' : 'accountSignIn');
    go.addEventListener('click', function () {
      if (accountBusy) return;
      var v = accountValues();
      accountBusy = true; accountErr = ''; renderAccount();
      TTBTrack.event('account_try_' + (creating ? 'up' : 'in'));
      accountPost({
        action: creating ? 'create' : 'login',
        username: v.username,
        password: v.password,
        client: TTBDevice.id()
      }).then(function (a) {
        accountBusy = false;
        if (!a.ok) return accountFail(a.out);
        state.account.user = a.out.user;
        if (Array.isArray(a.out.saved)) adoptSaved(a.out.saved);
        paintAccountRow();
        TTBTrack.event(creating ? 'account_create' : 'account_login', {});
        TTBTrack.event('account_done_' + (creating ? 'up' : 'in'));
        closeAccount();
        /* Sent here from somewhere that needed an account — the lists page.
           Straight back to it, and no toast: the page they land on is about
           to say who they are in its own header. */
        if (returnAfterAccount()) return;
        toast(t('accountSignedIn', { name: a.out.user }));
      }).catch(function () { accountFail({ error: 'network' }); });
    });
    form.appendChild(go);

    form.appendChild(accountSwitch(creating ? 'accountSwitchSignIn' : 'accountSwitchCreate',
                                   creating ? 'in' : 'up'));
  }

  /* --------------------------------------------------- continue with Google
   * The other way in, and the only control on this site that is somebody
   * else's shape: Google's mark, their four colours, on paper rather than on
   * the accent. See "The design rules" in the README, which names it as the
   * fifth control and says why the other four could not do this one.
   *
   * It is a link and not a button because it is a navigation — the whole
   * flow is a redirect to Google and a redirect back, with no script of
   * Google's running on this page at any point. See functions/api/google.js.
   *
   * The mark is drawn here rather than fetched from Google. An <img> would be
   * a request this site does not control on the one surface where it matters,
   * and a slow one would leave a blank square over a sheet asking somebody to
   * sign in. Four paths cost less than that.
   */
  var GOOGLE_MARK =
    '<svg viewBox="0 0 48 48" focusable="false">' +
    '<path fill="#4285F4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z"/>' +
    '<path fill="#34A853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z"/>' +
    '<path fill="#FBBC05" d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24s.85 6.91 2.34 9.88l7.35-5.7z"/>' +
    '<path fill="#EA4335" d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z"/>' +
    '</svg>';

  /* Where the trip comes back to. Wherever the sheet was opened from, less
     the three parameters that opened it: ?account= and ?then= would put the
     sheet back up over the answer, and a stale ?google= would say something
     happened that did not. */
  function googleThen() {
    if (accountThen) return accountThen;
    var params = new URLSearchParams(window.location.search);
    params.delete('account');
    params.delete('then');
    params.delete('google');
    var query = params.toString();
    return window.location.pathname + (query ? '?' + query : '');
  }

  function googleHref() {
    /* Read and never minted. TTBDevice.id() makes one the first time it is asked,
       and a browser that has saved nothing has no id on purpose — see the
       comment there. Opening a sheet is not saving a place, so the id goes
       along only where there is already one to go along, and the claim on the
       way back is then a claim over rows that exist. */
    var device = TTBDevice.known();
    return '/api/google?then=' + encodeURIComponent(googleThen()) +
      (device ? '&client=' + encodeURIComponent(device) : '');
  }

  /* Out of the app and into the phone's own browser. */
  var AC_OUT_ICO =
    '<svg viewBox="0 0 24 24" focusable="false" class="ac-out-ico"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/>' +
    '<path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';

  function googleGo() {
    return TTBTrack.click(
      el('a', { className: 'ac-google', href: googleHref(), rel: 'nofollow' }, [
        el('span', { className: 'ac-google-mark', 'aria-hidden': 'true', html: GOOGLE_MARK }),
        el('span', { textContent: t('accountGoogle') })
      ]),
      'account_google', { view: accountView }
    );
  }

  /* Inside Instagram's, Facebook's or TikTok's own browser, where Google
     refuses to sign anybody in (`disallowed_useragent`) and never sends them
     back: in October 2026 eleven of eighteen trips out never came back, in a
     month most arrivals came from those three apps. On Android the button
     takes the same trip from the phone's own browser instead — TTBDevice.outside()
     hands the address to it — and on an iPhone, where no page can leave the
     app's browser, it is a line saying where in the app's menu to tap. The
     username and password under it work in either. */
  function googleInApp() {
    var app = TTBDevice.inApp();
    var out = TTBDevice.outside(googleHref());
    if (!out) return accountWarn(t('accountGoogleInApp', { app: app }), AC_INFO_ICO);
    return TTBTrack.click(
      el('a', { className: 'ac-google', href: out, rel: 'nofollow' }, [
        el('span', { className: 'ac-google-mark', 'aria-hidden': 'true', html: AC_OUT_ICO }),
        el('span', { textContent: t('accountGoogleBrowser') })
      ]),
      'account_google_browser', { app: app }
    );
  }

  /* A rule with the word sitting in it, which is what says the two halves are
     alternatives rather than steps. */
  function googleOr() {
    return el('p', { className: 'ac-or' }, [el('span', { textContent: t('accountOr') })]);
  }

  /* ------------------------------------------------ changing a password
   * The old one and the new one on one sheet, because that is what the
   * server asks for: a sheet somebody left open is not a way to take an
   * account off whoever owns it. The warning is the part worth reading — it
   * turns every other device out, which is the point of doing this when a
   * password may have got away from you, and a surprise when it has not.
   */
  function renderAccountPassword(form) {
    /* An account made through Google has no password to change, so this step
       is the one that gives it one — one field instead of two, and none of
       the warning. Setting a first password turns nobody out: a password is
       changed because somebody else may have it, and there is nobody it could
       have got away from yet. The server decides the same thing off the same
       fact; this only decides what to draw. */
    var setting = !state.account.password;

    form.appendChild(accountBack());
    form.appendChild(el('h2', {
      className: 'ac-title',
      textContent: t(setting ? 'accountSetPassword' : 'accountChange')
    }));
    form.appendChild(el('p', {
      className: 'ac-why',
      textContent: t(setting ? 'accountSetPasswordWhy' : 'accountChangeWhy')
    }));
    accountMessages(form);

    if (!setting) {
      form.appendChild(accountField('ac-current', 'accountCurrentPassword', 'password', {
        autocomplete: 'current-password'
      }));
    }
    form.appendChild(accountField('ac-pass', setting ? 'accountPassword' : 'accountNewPassword', 'password', {
      autocomplete: 'new-password'
    }));
    if (!setting) form.appendChild(accountWarn(t('accountChangeSignsOut')));

    var go = accountSubmit(setting ? 'accountSetPasswordGo' : 'accountChangeGo');
    go.addEventListener('click', function () {
      if (accountBusy) return;
      var v = accountValues();
      accountBusy = true; accountErr = ''; renderAccount();
      accountPost({ action: 'password-change', current: v.current, password: v.password })
        .then(function (a) {
          accountBusy = false;
          if (!a.ok) return accountFail(a.out);
          TTBTrack.event('account_password_change', { setting: setting });
          /* There is one now, which the rename step behind this one reads to
             decide whether to ask for it. The page this returns to reloads
             and would say so anyway; the sheet may also be closed without
             going anywhere, and then this is the only thing that knows. */
          state.account.password = true;
          /* Back where it was pressed, which is the account page: the sheet
             this step is drawn in has nothing behind it any more. A toast
             here would be said on the map, under the page going back up over
             it, so the word goes with the walk and that page says it — see
             returnAfterAccount(). With nowhere to go back to it is said here. */
          closeAccount();
          var said = setting ? 'password-set' : 'password';
          if (!returnAfterAccount(said)) toast(t(setting ? 'accountSetPasswordDone' : 'accountChangeDone'));
        }).catch(function () { accountFail({}); });
    });
    form.appendChild(go);
  }

  /* ------------------------------------------------ changing a username
   * The sign-up sheet asks for a name before somebody has seen a single
   * list, and a name chosen in that moment is a name chosen in a hurry. This
   * is where it gets chosen properly. It is a step on this sheet and not a
   * form on the account page for the reason the password step is one — there
   * is one place on this site that asks for a password, and this asks for a
   * password.
   *
   * The new name and the password in use, which is what the server wants:
   * the username is what somebody signs in with, so changing it is changing
   * a credential and a sheet left open on a shared laptop must not be a way
   * to do that. The warning is the part worth reading and the part the
   * server cannot say afterwards — a link to the old profile stops working
   * the moment this lands.
   */
  function renderAccountUsername(form) {
    form.appendChild(accountBack());
    form.appendChild(el('h2', { className: 'ac-title', textContent: t('accountName') }));
    /* Who they are today, so the field below can be empty and still be
       obvious: a box prefilled with the name somebody came here to be rid of
       is a box asking to be cleared first. */
    form.appendChild(el('p', {
      className: 'ac-why',
      textContent: t('accountNameWhy', { name: state.account.user || '' })
    }));
    accountMessages(form);

    /* Same field, same limit and the same hint as the sign-up sheet's: it is
       the same decision, and the rule belongs with the question rather than
       in the refusal after the button — see accountField(). The autocomplete
       is what has a browser's password manager file the new name against the
       account rather than leaving it holding the old one. */
    form.appendChild(accountField('ac-user', 'accountNewUsername', 'text', {
      autocomplete: 'username',
      maxlength: '24',
      hint: t('accountUsernameHint')
    }));
    /* Unless there is no password to ask for. An account made through Google
       has only its session to prove itself with, so that is what this step
       runs on — a weaker guard than a password account gets, and the reason
       Set a password sits beside this one on the account page. The server
       draws the same line off the same fact; this only decides whether to
       draw the field. */
    if (state.account.password) {
      form.appendChild(accountField('ac-current', 'accountCurrentPassword', 'password', {
        autocomplete: 'current-password'
      }));
    }
    form.appendChild(accountWarn(t('accountNameCosts')));

    var go = accountSubmit('accountNameGo');
    go.addEventListener('click', function () {
      if (accountBusy) return;
      var v = accountValues();
      accountBusy = true; accountErr = ''; renderAccount();
      accountPost({ action: 'username-change', username: v.username, current: v.current })
        .then(function (a) {
          accountBusy = false;
          if (!a.ok) return accountFail(a.out);
          TTBTrack.event('account_rename');
          /* The rail button and the header both draw the name, and where
             there is nowhere to go back to this sheet closes onto the map
             with them still saying the old one. */
          state.account.user = a.out.user;
          paintAccountRow();
          closeAccount();
          /* Said by the page it goes back to, for the reason the password
             step above gives. */
          if (!returnAfterAccount('name')) toast(t('accountNameDone', { name: a.out.user }));
        }).catch(function () { accountFail({}); });
    });
    form.appendChild(go);
  }

  /* ------------------------------------------------ deleting the account
   * The one step on this sheet that cannot be undone, and it reads like it:
   * what goes, said before the button, and the button in the danger colour.
   * It is here and not on the account page for the reason the other two steps
   * are — it asks for the password, and this is the one place on the site
   * that does. An account made through Google has none, so it is asked to
   * type its own username instead, which proves the press was meant.
   *
   * Afterwards there is nothing to go back to: the account page belongs to
   * somebody who no longer exists. So it lands on the map, signed out, with
   * the saves this browser was drawing for the account wiped from it, the way
   * Sign out leaves it. See `delete` in functions/api/account.js for what
   * goes and what stays.
   */
  function renderAccountDelete(form) {
    var hasPassword = !!state.account.password;

    form.appendChild(accountBack());
    form.appendChild(el('h2', { className: 'ac-title', textContent: t('accountDelete') }));
    form.appendChild(el('p', {
      className: 'ac-why',
      textContent: t('accountDeleteWhy', { name: state.account.user || '' })
    }));
    accountMessages(form);

    if (hasPassword) {
      form.appendChild(accountField('ac-current', 'accountCurrentPassword', 'password', {
        autocomplete: 'current-password'
      }));
    } else {
      form.appendChild(accountField('ac-user', 'accountDeleteTypeName', 'text', {
        maxlength: '24',
        hint: state.account.user || ''
      }));
    }
    form.appendChild(accountWarn(t('accountDeleteCosts')));

    var go = accountSubmit('accountDeleteGo');
    go.addEventListener('click', function () {
      if (accountBusy) return;
      var v = accountValues();
      accountBusy = true; accountErr = ''; renderAccount();
      accountPost({ action: 'delete', current: v.current, username: v.username })
        .then(function (a) {
          accountBusy = false;
          if (!a.ok) return accountFail(a.out);
          TTBTrack.event('account_delete');
          storeSet(SAVED_KEY, '[]');
          /* A fresh load of the map rather than a redraw of this one: every
             mark, the rail and the header were drawn for the account, and a
             load is the one thing that redraws all of them as nobody's. The
             word on the address is what says it worked on the other side. */
          window.location.href = '/?deleted=1';
        }).catch(function () { accountFail({}); });
    });
    form.appendChild(go);
  }

  /* --------------------------------------------------- what gets pressed
   * A place opened, a chip turned on and a pill on the rail pressed are all a
   * row on /admin/stats, and this is the only thing on this page that puts them
   * there. The first two go through countPress() and the third through
   * countRailPress() below, which is the one that counts every press rather
   * than one a load.
   *
   * Once per thing per load, which is what `counted` holds. That is the rule
   * TTBTrack.view() already applies to the page view it reports beside an
   * opened place — a place opened, closed and opened again is one — and the
   * two want to agree: two numbers about the same gesture that count it
   * differently are two numbers somebody will one day put side by side. So
   * comparing three places is three, walking back through history is not
   * thirty, and a chip flicked on and off while somebody makes their mind up
   * is one press of it rather than four.
   *
   * In memory and not in storage, on purpose. A reload counts again, exactly
   * as a reload is a fresh page load, and this page keeps
   * nothing about what anybody looked at: the count is filed under the thing
   * and under nobody.
   *
   * Nothing waits on it and nothing is drawn from it. The route answers 200
   * whatever happens and the failure anybody will actually hit — the table not
   * applied to the database yet — is silent by design; a place that opens is
   * the feature, and a number that did not go up is not worth a word on
   * somebody's evening. See functions/api/stats.js.
   */
  var counted = {};

  function postPress(kind, id) {
    /* Nothing at all from a browser a program is driving, not even the
       refresh below: it is nobody, and Google's calls are a budget. */
    if (window.TTBTrack && window.TTBTrack.driven) return;
    /* Nothing counted from the owner's browser — THE OWNER'S BROWSER in
       functions/api/_admin.js. Signed in, the server would drop it anyway.
       Except that a place opened is also the moment its Google numbers get
       asked about again, and for a row typed in by hand with every number
       blank — Kokomo's, the day it went in — the owner is the one person
       certain to open it first. So their place goes as a `venue`, the kind
       the directory on /admin/google already sends: counted nowhere, and
       carried only to refreshOnOpen(), which finds a slug's row by map_id. */
    if (window.TTBTrack && window.TTBTrack.owner) {
      if (kind !== 'place') return;
      kind = 'venue';
    }
    fetch('/api/stats', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      /* The device, so the press is counted a second time under it — BY
         DEVICE in functions/api/stats.js. */
      body: JSON.stringify({ kind: kind, id: id, device: TTBTrack.device() })
    }).catch(function () { /* the ranking misses one, the map is unaffected */ });
  }

  function countPress(kind, id) {
    var key = kind + '/' + id;
    if (counted[key]) return;
    counted[key] = true;
    postPress(kind, id);
  }

  /* THE RAIL IS COUNTED EVERY PRESS, AND THAT IS THE DIFFERENCE
   * A place and a chip are one question asked once — see above. A pill is a
   * press: the question /admin/stats answers about the rail is which of the eleven
   * doors people actually push and how often, and pressing the die four
   * times is somebody asking for four restaurants.
   *
   * One listener on the rail rather than five on the buttons, because the
   * lists door is a link that leaves the page and is hidden until
   * /api/v1/account answers. Delegation takes all five, whenever they are
   * shown, and takes the next one for free.
   *
   * The ids are the ones RAIL_PILLS in functions/api/stats.js names, which is
   * the list this half has to be kept in step with: a pill counted here and
   * not named there is a press the route answers {ok:false} to. Nothing in
   * #rail but these five is counted, and the radio is outside it — it stands
   * next to the language switch now — so it is not in this table.
   *
   * RAIL_PILLS names eleven, and five of the others are the rows behind More:
   * the account, Learn Estonian, Ask, the colour and feedback, each counted
   * under the id it had when it was a pill of its own, through postPress() in
   * renderMore(), so the numbers from before the rail was cut short and
   * after it are one column. More itself is a pill and counts as one. The
   * eleventh is ride, the bike button the map had until 2026-11-17, when
   * recording a ride moved to the account page alone; nothing presses it
   * now, and it stays named there so its column keeps the counts it has.
   */
  var RAIL_PRESS = {
    'btn-lists': 'lists',
    'btn-random': 'random',
    'btn-way': 'way',
    'btn-more': 'more',
    'btn-locate': 'locate'
  };

  function countRailPress(ev) {
    var node = ev.target;
    var btn = null;
    while (node && node !== dom.rail) {
      if (node.classList && node.classList.contains('rail-btn')) { btn = node; break; }
      node = node.parentNode;
    }
    if (btn && RAIL_PRESS[btn.id]) postPress('rail', RAIL_PRESS[btn.id]);
  }

  /* --------------------------------------------------------------- filters */

  /* PRESSING A CHIP
     Every chip on the row is one gesture — turn an id in state.active on or
     off and repaint — so it is written once here rather than four times in
     four listeners. All is the same gesture with the array emptied.

     Both of them drop the list first, and that is the reason they exist as
     functions at all. A list is the mode the map is in, the chips are a
     different question, and asking one ends the other — so forgetList()
     belongs at the single place that question is asked rather than in every
     listener that asks it. A chip added to this row later gets it without
     being told. */
  function toggleChip(id) {
    /* The modes go, and for one reason: a chip is a narrowing of the map,
       and neither a list nor an answer is the map. The find bar's results
       hide the chips while they are up, so a press here with results under
       it is Back or a link restoring one — and the results go the same way.
       The redraw is left to applyFilters() below rather than done twice. */
    forgetResults({ redraw: false });
    forgetAnswer({ redraw: false });
    forgetList();
    var at = state.active.indexOf(id);
    if (at === -1) state.active.push(id); else state.active.splice(at, 1);
    applyFilters({ id: id, on: at === -1 });
  }

  function clearChips() {
    if (!state.active.length && !state.list && !state.answer && !state.results) return;
    forgetResults({ redraw: false });
    forgetAnswer({ redraw: false });
    forgetList();
    state.active = [];
    applyFilters();
  }

  /* The chips a URL is asking for, narrowed to the ones this map can answer.
     An id that is not a live type or a live deal is dropped rather than
     trusted: it arrives out of an address bar that anybody can type into.

     Shared by boot and by Back, and that is the point of it being a function.
     An entry restored has to be the view that made it — a half-restored one,
     with the list back but the chip that dismissed it still on, is a Back
     button that lands somewhere the visitor was never standing. */
  function activeFromUrl(params) {
    /* ?saved=1, which is how /account.html says "these, on the map". It is a
       door and not a chip in the address bar: ?type=saved is deliberately
       never written — see syncUrl — because a link narrowed to one person's
       marks is an empty map for everybody it is sent to. This is the same
       filter asked for by a page that already knows whose browser it is on,
       and syncUrl takes it straight back off.

       Only where there is something to narrow to. Arriving on an empty saved
       map teaches nobody what the link was for. */
    if (params.get('saved') === '1' && savedCount()) return [SAVED_FILTER];

    var picked = params.get('type');
    if (!picked) return [];
    var live = usedTypeIds();
    if (anyLiveDeal()) live = live.concat(DEAL_FILTER);
    return picked.split(',').filter(function (id) { return live.indexOf(id) !== -1; });
  }

  /* The types the chip row draws, in the taxonomy's order: the ones some
     place carries, less any the taxonomy marks `"chip": false`. Tea is that:
     two places are too few for a chip worth a slot on the row, so the owner
     kept it off, and it is a type everywhere else — the label on a row, a
     word both searches and the chat find, a kind of Google venue. A ?type=
     link naming it is ignored for the same reason. See **What counts as
     Coffee, and what counts as Tea** in docs/handbook.md. */
  function usedTypeIds() {
    var used = {};
    state.places.forEach(function (p) {
      (p.types || []).forEach(function (id) { used[id] = true; });
    });
    return state.types
      .filter(function (t2) { return t2.chip !== false; })
      .map(function (t2) { return t2.id; })
      .filter(function (id) { return used[id]; });
  }

  function anyLiveDeal() {
    return googleDeals().length > 0 || state.places.some(function (p) { return !!liveDealFor(p); });
  }

  /* Filters are OR, so a place shows if it answers any active one — and two
     of them are not answered by the type list at all: the discount chip is
     answered by the deal, and the saved filter by what this browser has
     pressed. */
  function matchesFilters(place) {
    if (state.active.indexOf(SAVED_FILTER) !== -1 && isSaved(place.id)) return true;
    /* A discount is the other: it is an offer the place made, not a verdict
       of mine, and a deal filed under Google's key is how the owner put a
       place there without putting it on the map. */
    if (state.active.indexOf(DEAL_FILTER) !== -1 && liveDealFor(place)) return true;
    /* Those are the only two things a place I have never eaten at can
       answer. A stand-in off the Google export carries types, and a chip
       answering for one would put a pin I have not vouched for under
       "Coffee" — the type chips are my places, narrowed. */
    if (place.standIn) return false;
    return (place.types || []).some(function (id) {
      return state.active.indexOf(id) !== -1;
    });
  }

  /* The find bar's results first, then an answer, then a list: each is the
     whole of what the map is showing while it is up, and never two at once.

     A list, because while one is open it is the whole of what the map
     is showing — the mode above, answered before the chips are consulted at
     all. Outside it, allPlaces() can still hold stand-ins — a venue the find
     bar picked, the saves seatSaved() put there — and a stand-in off the
     Google export carries types, so it would answer a chip. matchesFilters()
     is what refuses it, and what keeps a type chip from ever standing over a
     place I have not eaten at: only the saved filter and the Discount chip
     answer for one.

     Then the chips, over my own places. No chips is the whole map, and the
     whole map is mine. */
  function visiblePlaces() {
    if (state.results) return resultPlaces();
    if (state.answer) return answerPlaces();
    if (state.list) return allPlaces().filter(function (p) { return isOnList(p.id); });
    if (!state.active.length) return state.places.slice();
    return allPlaces().filter(matchesFilters);
  }

  /* The places an answer named, in the order it named them.
     Best first and not alphabetically: the whole of what was asked for is
     which one to go to, and an answer that reorders its own ranking into the
     alphabet has thrown that away. Anything the answer names that is no
     longer on the map is skipped rather than drawn as a gap. */
  function answerPlaces() {
    var out = [];
    state.answer.picks.forEach(function (pick) {
      var place = byId(pick.id);
      if (place) out.push(place);
    });
    return out;
  }

  /* The clause an answer gave for one of its places, for the row to print.
     Empty for every place an answer did not name, and for every mode that is
     not an answer. */
  function answerWhy(id) {
    if (!state.answer) return '';
    for (var i = 0; i < state.answer.picks.length; i++) {
      if (state.answer.picks[i].id === id) return state.answer.picks[i].why || '';
    }
    return '';
  }

  var filterOpenTimer = null;
  /* How long the drawer's entrance lasts: the slide in the stylesheet, plus
     the longest chip delay and the chip's own length. The entrance class is
     held for exactly that, and it is also the moment anything measuring the
     row can trust what it measures. */
  var CHIP_ROLL_MS = 640;

  /* Under 860px the chip row is a drawer. Shut, the bar is one button; open,
     it is the row it always was. And shut is All: the chips are the only
     place a filter lives, so putting the row away puts the map back to every
     place. That is the rule the design rests on — a shut drawer can never be
     a filtered map, so nothing on the button has to warn you that it is one,
     and no visitor has to wonder what the map is not showing them. It costs
     the filter you had picked, which is why the row does not shut on a stray
     press of the map: the only ways a visitor gets out of it are the button
     and Escape, and both are deliberate. The introduction opens and shuts it
     too, but through showChipRow/hideChipRow below, which never roll back a
     row that has a chip pressed in it.

     Above 860px none of this applies. The drawer answers a row that does not
     fit, and on a desktop it does fit: the chips stay flat on the map, the
     button is not drawn, and a filter is nobody's to take away. The width is
     CSS's to decide, so everything here asks isNarrow() before it acts. */
  function filterMenuOpen() {
    return dom.filterBar.classList.contains('is-open');
  }

  function setFilterMenu(open) {
    if (open === filterMenuOpen()) return;
    dom.filterBar.classList.toggle('is-open', open);
    dom.btnFilters.setAttribute('aria-expanded', String(open));
    window.clearTimeout(filterOpenTimer);
    if (!open) {
      dom.filterBar.classList.remove('is-opening');
      /* Exactly what pressing All does to the chips, because shutting the row
         is the same answer said a different way — on a phone. A desktop shuts
         nothing, so a stale class going out is not a visitor letting their
         filter go.

         To the chips, and to nothing else. The rule this drawer rests on is
         that a shut row can never be a filtered map, and a list is not a
         filter: no chip stands for it, none of them is pressed while it is on,
         and the panel says whose list it is in words above its own places. So
         shutting an empty row is now nothing happening rather than clearChips()
         letting a list go on the way past — opening the drawer to see what is
         on it and shutting it again used to lose somebody's list, with nothing
         pressed and nothing said. Pressing a chip still ends it; that is a
         question about the map, and it is asked on purpose. */
      if (drawerHolds()) clearChips();
      return;
    }
    /* The class the chips' entrance is hung on, held for exactly as long as
       the entrance lasts: the longest chip delay plus its own length. Pressing
       a chip rebuilds the row, and past this point that has to be silent. */
    dom.filterBar.classList.add('is-opening');
    /* Shut, the scroller measures zero, so the edge fades can only be worked
       out once it has width — now for the chips already in view, and again
       when the slide has finished for the ones arriving with it. */
    updateFilterFades();
    filterOpenTimer = window.setTimeout(function () {
      dom.filterBar.classList.remove('is-opening');
      updateFilterFades();
    }, CHIP_ROLL_MS);
  }

  function closeFilterMenu() { setFilterMenu(false); }

  /* Whether shutting the drawer would hide a chip that is filtering the
     map, which is the one state this design says cannot exist. The three out
     front stay in view with the drawer shut, so only a chip from inside it
     counts. A desktop has no drawer and shuts nothing. */
  function drawerHolds() {
    if (!isNarrow()) return false;
    return state.active.some(function (id) { return FRONT_CHIPS.indexOf(id) === -1; });
  }

  /* Rolling the drawer out to show what is in it, and rolling it back after.
     The arrival introduction does this, because on a phone every filter this
     map has is folded behind one word, and a visitor who never presses that
     word never learns the map narrows at all.
     Naming the button does not show them what is behind it; opening it does.

     Two rules, and both are about taking nothing away. Above 860px there is
     no drawer to roll — the row is already flat on the map, which is the
     showing. And only a row this rolled out is rolled back, because shutting
     the drawer on a phone is clearChips(): a visitor who arrived on
     ?type=bakery with the row already open, or who pressed a chip while it
     was out, keeps the row and the filter in it. */
  var chipRowShown = false;

  function showChipRow() {
    if (!isNarrow() || filterMenuOpen()) return;
    chipRowShown = true;
    setFilterMenu(true);
  }

  function hideChipRow() {
    if (!chipRowShown) return;
    chipRowShown = false;
    if (!drawerHolds()) setFilterMenu(false);
  }

  /* The one thing a resize can break: a window narrowing onto a filtered map
     would put the drawer's shut button in front of chips that are still
     filtering, which is the one state this design says cannot exist. So it
     arrives open instead, showing what is doing the filtering. */
  function syncFilterMenuToWidth() {
    if (drawerHolds()) setFilterMenu(true);
  }

  /* One chip, however many rows it is drawn on: All, the discount and the
     types were three copies of this before the chips out front wanted a fourth. */
  function chipEl(label, on, press) {
    var chip = el('button', {
      type: 'button',
      className: 'chip',
      'aria-pressed': String(on),
      textContent: label
    });
    chip.addEventListener('click', press);
    return chip;
  }

  function renderFilters() {
    clear(dom.filters);
    clear(dom.chipsFront);

    dom.filters.appendChild(chipEl(t('filterAll'), state.active.length === 0, clearChips));
    /* The way out of the chips goes out front only while there is something
       to get out of: with nothing pressed, All at the head of three chips is
       a fourth chip that does nothing. */
    if (state.active.length) dom.chipsFront.appendChild(chipEl(t('filterAll'), false, clearChips));

    /* THE LIST IS NOT A CHIP
       Somebody's top ten used to sit here as a chip wearing its own title,
       second in the row, between All and Discount. It read as a kind of food.
       "shaurma bros" alongside Bakery and Casual/Solo says the map has a
       category by that name, when what it actually has is one person's list
       that this visitor was sent a link to — a different kind of thing, from
       a different place, belonging to somebody with a name.

       So this row is types and nothing else, and the list says who it is in
       the panel instead, over its own places, with its owner's name under it
       and the button to keep it underneath that. See listCredit().

       Neither are your own saves, and for the same reason. A chip called
       Saved used to sit second in this row and read as a category of the map
       rather than as something of yours, which is backwards: the marks are
       the one thing on the page that somebody put there themselves. They are
       behind the account now, with the lists — see savedRow(). The
       filter itself is unchanged; only the door to it moved.

       Nothing on this row is pressed while either of them is what the map is
       showing, and that is honest rather than a gap: the chips are not what
       is narrowing it. Pressing any of them hands the map back to them — see
       toggleChip() and clearChips(), which drop the list on the way. */

    /* The only chip that is an offer rather than a description — and last to
       appear, since with no live deal anywhere it is a chip that would filter
       down to nothing. */
    var ids = anyLiveDeal() ? [DEAL_FILTER].concat(usedTypeIds()) : usedTypeIds();
    ids.forEach(function (id) {
      var on = state.active.indexOf(id) !== -1;
      var label = id === DEAL_FILTER ? t('filterDiscount') : typeLabel(id);
      var press = function () { toggleChip(id); };
      dom.filters.appendChild(chipEl(label, on, press));
      /* The three stand outside the drawer as well, on a phone. Shut, the
         drawer is 0px wide, and open it is the whole row with the three in
         it and the nav put away, so the chip is on the page once at a time.
         Drawn at every width, cheaply; the stylesheet decides what shows. */
      if (FRONT_CHIPS.indexOf(id) !== -1) dom.chipsFront.appendChild(chipEl(label, on, press));
    });

    /* Each chip slides in a beat after the one before it. Capped at eight
       beats, because a fourteen-word vocabulary would otherwise still be
       arriving long after the row had stopped moving. */
    var chips = dom.filters.children;
    for (var c = 0; c < chips.length; c++) {
      chips[c].style.setProperty('--i', String(Math.min(c, 7)));
    }

    updateFilterFades();
  }

  /* Keep the fade classes in step with how far a chip row is scrolled — the
     drawer's row, and the three outside it, which run past a
     390px phone the moment All joins them. */
  function updateFilterFades() {
    fadeEdges(dom.filters);
    fadeEdges(dom.chipsFront);
  }

  function fadeEdges(box) {
    var max = box.scrollWidth - box.clientWidth;
    var x = box.scrollLeft;
    box.classList.toggle('can-left', max > 1 && x > 1);
    box.classList.toggle('can-right', max > 1 && x < max - 1);
  }

  /* ------------------------------------------------------------ clustering
   * Tallinn is small and the places crowd together in it. Opened on a phone
   * the map fits all 62 into about 300px of width, where a pin is 22px wide:
   * measured, 34 of them sit mostly underneath another one. So pins that
   * would cover each other are drawn as one counted dot until you zoom in
   * far enough for them to stand clear.
   *
   * Grouping is a last resort, not a tidying habit: two dots that both fit
   * on the screen without touching are two dots, however close they look.
   *
   * Written here rather than pulled from Leaflet.markercluster, which does
   * not support the circleMarker every pin on this map is made of, and would
   * have meant rebuilding the whole pin layer around image markers for 62
   * points. Greedy grouping over 62 points is nothing to compute, and it
   * runs on zoom rather than on pan because clustering follows the
   * projection, which panning does not change.
   *
   * The chosen place is never swallowed: it always keeps its own pin.
   */
  /* Exactly as wide as a pin and its halo, and not a pixel wider. A pin is
     22px with a 2.5px rim on each side, so two of them 32px apart are two
     separate circles with daylight between them — nothing to merge. Anything
     closer and one dot is sitting on the other, which is the only thing
     grouping is here to fix.

     It used to be 52, a fingertip's width, on the theory that two pins you
     cannot comfortably tap apart may as well be one. That grouped pairs the
     eye could plainly see as two, and it fed the size ramp: a longer distance
     groups more places, more places make bigger dots, and the opening view
     turned into a handful of balloons. Tapping is not the problem the dots
     were solving — overlap is — and a pair 32px apart is a pair you can zoom
     into normally. */
  var CLUSTER_PX = 32;

  /* Past this zoom nothing is grouped, whatever the spacing. Q Pizza Jaam and
     Telliskivi Šašlõkk are eleven metres apart: 37px at zoom 18, under the 44
     that groups them, so the cluster survived every zoom the click could
     reach and there was no way to get at either place. Two dots 37px apart
     are two perfectly clickable dots. Grouping exists to stop a city of pins
     turning into a smear at low zoom, and by 18 you are looking at one
     street. */
  var CLUSTER_ZOOM_MAX = 17;

  /* Past ten the exact number stops being information. "23" and "31" ask you
     to read a figure and tell you the same thing — a lot, zoom in. So up to
     ten it is counted, and above that it rounds down to a tier: 10+, 20+, 30+.

     Four tiers and not one, because 10+ on its own was doing the same
     flattening it exists to prevent. Both of these are real on this map: the
     opening view carries a cluster of twenty, and zoomed out to the floor the
     whole city is a single dot of sixty-six. Calling those the same thing —
     and drawing them the same size — is the "23 and 31" problem again, one
     order of magnitude up. The ladder stops at 50 rather than running 40, 60,
     70 to the end of the data: the top tier is the one that says "all of it,
     basically", and on a map of seventy-odd places that is what fifty means.

     The dot follows the words exactly. Below eleven it is the proportional
     ramp; at and above it, one width per tier, because a dot that says 10+
     and is drawn at three different widths is telling you a number it has
     just refused to tell you.

     The widths step by six and stop at 58. They used to run to 94, which is
     most of a phone's width in one circle: a cluster of thirty stopped being
     a mark on a map and became a hole in it, covering the streets you were
     trying to read to decide whether to zoom in. A dot only has to be big
     enough to hold its number and to rank against its neighbours, and 58
     does both. The order is still legible — 40, 46, 52, 58 — it just no
     longer buys that ordering with half the map. */
  var CLUSTER_TIERS = [
    { over: 50, label: 50, d: 58 },
    { over: 30, label: 30, d: 52 },
    { over: 20, label: 20, d: 46 },
    { over: 10, label: 10, d: 40 }
  ];

  function clusterTier(count) {
    for (var i = 0; i < CLUSTER_TIERS.length; i++) {
      if (count > CLUSTER_TIERS[i].over) return CLUSTER_TIERS[i];
    }
    return null;
  }

  function clusterCount(count) {
    var tier = clusterTier(count);
    return tier ? tier.label + '+' : String(count);
  }

  /* Two is 32, the width of a pin and its halo — the smallest a cluster can
     be and still not be mistaken for the one place it is standing in front
     of — and every further place adds half a pixel of radius, so ten is 40.
     The ramp is deliberately shallow. A cluster is a signpost, not a bar chart:
     it has to say "more here than there" and stay out of the way of the map
     underneath, and a dot that doubles its width by ten places does neither.
     The first tier picks up at exactly the width ten left off at, so 10 and
     10+ are the same circle wearing different words — which is what they
     are. */
  function clusterSize(count) {
    var tier = clusterTier(count);
    return tier ? tier.d : 30 + count;
  }

  /* `on` is the map the grouping is worked out for, and the map's own where
     nobody says: Discover's card is a second, still one, and it groups by the
     same rule at its own zoom so the two never disagree about a pair. */
  function pinGroups(places, on) {
    var m = on || map;
    var zoom = m.getZoom();
    if (zoom > CLUSTER_ZOOM_MAX) {
      return places.map(function (p) { return [{ place: p }]; });
    }
    var pts = places.map(function (p) {
      return { place: p, pt: m.project([p.lat, p.lng], zoom) };
    });
    var taken = [];
    var groups = [];

    pts.forEach(function (seed, i) {
      if (taken[i]) return;
      taken[i] = true;
      var group = [seed];
      pts.forEach(function (other, j) {
        if (j <= i || taken[j]) return;
        if (seed.pt.distanceTo(other.pt) < CLUSTER_PX) {
          taken[j] = true;
          group.push(other);
        }
      });
      groups.push(group);
    });
    return groups;
  }

  function clearClusters() {
    clusterPins.forEach(function (pin) { if (map) map.removeLayer(pin); });
    clusterPins = [];
  }

  /* The disc itself, for a count: what the map's clusters wear and what the
     still map on Discover's card draws, so a five is the same five on both. */
  function clusterIcon(count) {
    var size = clusterSize(count);
    return L.divIcon({
      className: 'cluster-pin',
      html: '<span class="cluster-dot' + (count > 2 ? ' is-many' : '') +
            '" style="--cluster-d:' + size + 'px">' +
            '<span class="cluster-count">' + clusterCount(count) + '</span></span>',
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2]
    });
  }

  function clusterPin(group) {
    var count = group.length;
    var lat = 0;
    var lng = 0;
    group.forEach(function (m) { lat += m.place.lat; lng += m.place.lng; });

    /* Against a 22px pin at the small end and just under three times one at
       the big end, so a cluster is never mistaken for a place at any count. The
       count itself grows with the dot; see --cluster-d in the stylesheet. */
    var label = t('clusterLabel', { count: clusterCount(count) });
    var pin = L.marker([lat / count, lng / count], {
      icon: clusterIcon(count),
      keyboard: true,
      title: label,
      alt: label,
      zIndexOffset: -100
    });

    /* Fitting the group in the window is not the same as breaking it up, and
       it was the wrong question: two places forty pixels apart already fit,
       so fitBounds answered "you are close enough" and left the cluster
       standing however many times it was pressed. What has to happen is that
       the pins come further apart than the distance that grouped them, which
       is a zoom the group can be asked for directly — every member is within
       CLUSTER_PX of the seed by construction, so doubling the gap enough
       times always splits it, and 18 always splits it outright. */
    function breakZoom() {
      var far = 0;
      group.forEach(function (m) { far = Math.max(far, group[0].pt.distanceTo(m.pt)); });
      if (far <= 0) return CLUSTER_ZOOM_MAX + 1;
      return map.getZoom() + Math.ceil(Math.log(CLUSTER_PX / far) / Math.LN2);
    }

    function open() {
      TTBTrack.event('cluster_open', { cluster_size: count });
      var pts = group.map(function (m) { return [m.place.lat, m.place.lng]; });
      var bounds = L.latLngBounds(pts);
      var pad = isNarrow() ? 112 : 220;
      var fit = map.getBoundsZoom(bounds, false, L.point(pad, pad));
      /* Never less than one level in: pressing it always does something. And
         on to a whole level, upwards: the map may be sitting between two of
         them after a wheel gesture, and rounding down could land short of the
         zoom that was worked out to break the group up. */
      var target = Math.min(
        Math.ceil(Math.max(fit, breakZoom(), map.getZoom() + 1)),
        CLUSTER_ZOOM_MAX + 1
      );
      map.setView(bounds.getCenter(), target, { animate: !reduceMotion() });
    }
    pin.on('click', open);
    pin.on('keypress', function (ev) {
      if (ev.originalEvent && ev.originalEvent.key === 'Enter') open();
    });

    return pin;
  }

  /* Decides which pins are on the map: the filtered set, minus everything a
     cluster is standing in for. */
  function syncMarkers() {
    if (!map) return;
    var alone = {};
    var pool = [];

    visiblePlaces().forEach(function (p) {
      if (!isLit(p)) pool.push(p);
    });
    /* Whatever the filters say, the place whose panel is open keeps its pin.
       A shared link to a place the chips exclude would otherwise open a panel
       pointing at nothing. The place you last had open keeps its pin for the
       same reason: a cluster swallowing it is the map forgetting it. */
    if (state.selected) alone[state.selected] = true;
    if (state.marked && byId(state.marked)) alone[state.marked] = true;

    clearClusters();

    pinGroups(pool).forEach(function (group) {
      if (group.length === 1) {
        alone[group[0].place.id] = true;
        return;
      }
      var pin = clusterPin(group);
      pin.addTo(map);
      clusterPins.push(pin);
    });

    allPlaces().forEach(function (p) {
      var marker = markers[p.id];
      if (!marker) return;
      var ring = closedRings[p.id];
      if (alone[p.id]) {
        if (!map.hasLayer(marker)) marker.addTo(map);
        /* The ring is part of the pin, so it hides with it — a broken circle
           left standing where a cluster swallowed its dot reads as a place
           of its own. */
        if (ring && !map.hasLayer(ring)) { ring.addTo(map); if (ring.bringToBack) ring.bringToBack(); }
      } else {
        if (map.hasLayer(marker)) map.removeLayer(marker);
        if (ring && map.hasLayer(ring)) map.removeLayer(ring);
      }
    });
    soloPins = alone;
  }

  /* ---------------------------------------------------------- forgetting one
   * Pressing any chip drops the list.
   *
   * A list arrives as ?list=, opens the map on its own pins and has no chip
   * of its own. So the first press of All, or Bakery, or Discount is somebody
   * asking the map a question their list cannot be part of the answer to, and
   * rather than sit underneath as a filter with nothing left to switch it, it
   * goes — pins, panel, keep button and all.
   *
   * That is a decision about the feature and not about the code. The keep is
   * offered at the one moment it means anything: the list is open, the pins
   * are its pins, and the button sits under its owner's name. Press something
   * else and the moment has passed. Nothing nags and nothing trails you
   * around the map afterwards.
   *
   * LOST IS NOT GONE
   *
   * This page is driven by its address bar — a list is on screen because
   * ?list= says so — so dropping one is a pushState and Back is the whole of
   * the undo. It is the only history entry on this page besides an opened
   * place, and it earns one for the same reason: a step somebody may not have
   * meant to take. Filters still rewrite the entry they are on.
   *
   * The list is held in a variable rather than re-fetched. It has been
   * downloaded once already and Back should not go to the network to undo a
   * press; restoreList() below hands it straight back.
   */
  var dropped = null;

  function forgetList() {
    if (!state.list) return;
    letGoOfList();

    /* Pushed here, before the chip that called this has changed anything, so
       the entry left behind is the list exactly as it stood: its pins, and
       whatever else was pressed at the time. The chip's own applyFilters()
       rewrites the entry this just made, the way every filter does. */
    syncUrl(true);
  }

  /* The list off the map, kept in `dropped` for Back to hand straight back.
     Three things let go of one — a chip (forgetList above), Forward onto the
     entry where a chip let go of it (wireHistory), and another list walked
     to from a page over the map (walkIn) — and each writes the address bar
     its own way, so that part stays with them. */
  function letGoOfList() {
    /* Everything needed to put it back, together, so restoreList() cannot
       reassemble half of one. */
    dropped = { list: state.list, places: state.listPlaces };
    /* A walk is of a list, and goes with it. */
    walkOffMap();

    /* A stand-in is only ever on the map because the list put it there, so
       one being read right now goes out with it. Left alone, the panel would
       be showing a write-up for a place byId() can no longer find. Dropped
       back to the list rather than closed: the panel stays where it is and
       becomes the map's own places, which is what the chip just asked for. */
    var standing = {};
    state.listPlaces.forEach(function (p) { standing[p.id] = true; });
    if (state.selected && standing[state.selected]) {
      state.selected = null;
      state.view = 'list';
    }
    if (state.marked && standing[state.marked]) state.marked = null;

    dropPins(state.listPlaces);
    state.list = null;
    state.listPlaces = [];
  }

  /* Back, or a ?list= that came round again on an entry this page has already
     seen. Nothing is fetched: either the list is the one that was dropped, in
     which case it is handed straight back, or it is somebody else's link and
     boot is the thing that loads it. */
  function restoreList(id) {
    if (!dropped || dropped.list.id !== id) return false;
    state.list = dropped.list;
    state.listPlaces = dropped.places;
    addPins(state.listPlaces);
    dropped = null;
    return true;
  }

  function applyFilters(change) {
    seatSaved();
    seatDeals();
    /* A chip that rules the marked place out takes the mark with it: a lit
       pin for a place the filter says you are not looking at is the map
       arguing with the chips. */
    if (state.marked && state.marked !== state.selected) {
      var held = byId(state.marked);
      /* Whatever is narrowing the map right now, which is the list while one
         is open and the chips otherwise — never both, since a chip press ends
         the list before this runs. */
      var keeps = !held ? false
        : state.list ? isOnList(held.id)
        : !state.active.length || matchesFilters(held);
      if (!keeps) state.marked = null;
    }
    syncUrl();
    renderFilters();
    if (state.view === 'list') renderPanel();
    paintMarkers();

    /* Narrowing to a single place and leaving the map where it was makes you
       hunt for the one pin that is left, which on a filter like Discount is
       the entire answer. So the map goes to it. The place is not opened: the
       filter said where, not read me. */
    var shown = visiblePlaces();
    if (state.active.length && shown.length === 1) refocus(shown[0], true);

    /* And if the chips have left none of themselves on the screen, the map
       goes to them. This is the view you land in after Show my location: a
       street corner at zoom 15 that may hold no pin at all, where every chip
       you press used to answer with the same empty square of tiles. Pressing
       a filter is a question about places, so the map pulls back until some
       of them are in it — city-wide if that is what it takes, and to the
       whole map if the chips match nothing anywhere. */
    else if (!anyInView(shown)) fitToPins({ animate: true });

    var params = {
      filters: state.active.length ? state.active.slice().sort().join(',') : 'all',
      filter_count: state.active.length,
      places_shown: visiblePlaces().length
    };
    if (change) {
      params.filter_id = change.id;
      params.filter_state = change.on ? 'on' : 'off';
      TTBTrack.event('filter_select', params);
      /* Turned on and not turned off: the ranking on /admin/stats is of chips
         people chose, and a chip put away again was still chosen. Counting
         both ends would make every filter worth exactly twice itself and say
         nothing new. */
      if (change.on) countPress('filter', change.id);
    } else {
      TTBTrack.event('filter_clear', params);
    }
  }

  /* ------------------------------------------------------------ rail hints
   * On a phone the rail is a column of icons: a head and shoulders, a die, a
   * speech bubble, a play triangle, a coloured dot, an arrow and a question
   * mark, because a label wide enough to read is a label wide enough to cover
   * the map. Which left them explaining nothing — a phone has no hover, so
   * the title that carries the meaning on a desktop is never read out loud,
   * and a die over a map is not self-evident to anybody who has not seen this
   * page before.
   *
   * So they say what they are on arrival — and again in the new language the
   * moment one is picked — and then stop saying it. They open in the order
   * they are stacked, 300ms apart, so the eye tracks down the rail rather
   * than being asked to read the whole column at once; each holds for four
   * seconds and collapses back to its icon. Long enough to read twice, gone
   * before it is furniture.
   *
   * ON A PHONE AND NOWHERE ELSE, WHICH IS WHAT THE TITLE SAYS. It was inert
   * above 860px for as long as every pill wore its label all visit, it drew
   * for a few days once the corner learnt to keep to itself — see
   * wireRailReveal() below — and it is inert there again on purpose.
   * Introducing a corner by opening it and shutting it seven seconds later, on
   * a machine where moving the mouse an inch to the left opens it and keeps it
   * open, is twice the movement for an answer that was already a hand's width
   * away; and on the desktop without a hover the labels never left, so there
   * was nothing to introduce there either. introduceRail() asks isNarrow()
   * and that is the whole of it — the timing below is a phone's.
   *
   * The chip row joins them, and down here it is the one that most needs to:
   * every filter this map has is folded behind the single word Filters, where
   * above 860px the row is flat on the map and says itself. That is
   * openChipRowHint(), just above introduceRail().
   */
  /* Whether the panel is standing over the things that introduce themselves,
     which is a question about the sheet and not about the panel. On a phone an
     open panel is a sheet over half the screen: the chip row is behind it, the
     sentence under the mark is behind it, and the rail is laid along its top
     edge as a row where a pill at full width pushes the buttons after it off
     the side. Above 860px the panel is a column down the right and the places
     column is always one, so asking "is the panel open" up there would defer
     every introduction this browser is ever owed — the corner and the rail are
     on the other side of the screen and nothing is over them. */
  function sheetIsOver() {
    return isNarrow() && document.body.classList.contains('panel-open');
  }

  var HINT_MS = 4200;
  /* Top to bottom, which is the order they open in. The radio left this
     array when the button left the rail for the corner beside the language
     switch: opening its label as the ninth thing in a column cascading down
     the left edge made no sense for a pill that no longer stands in that
     column. It still opens on its own, the moment it is pressed — see
     mountRadio()'s onchange, below — which is a different piece of code
     from this cascade and did not move with it.

     The arrow has left the column too, for the bottom-right corner, and
     it stays in this list where the radio did not. The radio was leaving for
     a corner it shares with the language switch, which says what it is
     without being told; this one is leaving for an empty corner nobody has
     seen it in before, and the one reading of the cascade that matters is the
     stranger's first. Last of five, so it opens after the pills above it
     have named themselves and the eye has somewhere to be sent. The label
     grows leftwards out of the corner, because the pill is anchored by its
     right edge down here.

     Five, and the cascade is over inside two and a half seconds — which is
     half of why the rail is this short. The column of eight it replaced took
     7.45s. The die is one of them: it was left out of this list for an
     afternoon, which made it the one button a stranger was never told the
     meaning of. Directions, under it, came in on 2026-11-29 and paid the
     fifth's 300ms below, on the same argument: an arrow in a diamond is not
     a word anybody reads without being told it once. */
  var HINT_KEYS = ['lists', 'random', 'way', 'more', 'locate'];
  var hintTimers = {};

  /* The first pill waits a little over a second, so the map has
     settled before the buttons start naming themselves. Five pills 300ms
     apart and held for 4.2s each are all open by 2.35s and gone by 6.55s,
     and every pill added puts another 300ms on how long the corner spends
     talking — which is the cost of a sixth, and a real one. */
  var RAIL_IN = 1150;
  /* An introduction owed to a visitor who has had a sheet standing open ever
     since it was due. Paid off by closePanel. */
  var introPending = false;
  /* Whether the cascade has already run. */
  var railIntroduced = false;
  /* The pill at the head of the rail, the lists, is the one that is not in
     the markup until the network says so: it waits on /api/v1/account, which
     says whether the database behind the lists is bound. So the
     introduction waits on that answer too, rather than starting without it
     and letting it catch up out of turn — a pill that opens after the ones
     below it have opened, and closes before they do, reads as the last
     thing on the rail rather than the first, and on a fast answer it can be
     up and gone before the eye has got down the rail.
     The wait is short and it is capped: a slow endpoint, an unbound database
     or no Function at all must not cost the other three their labels, so
     after RAIL_WAIT_MS the rail goes ahead without it and paintListsButton
     catches it up as before. */
  var RAIL_WAIT_MS = 1400;
  /* Whether the wait has been spent — it is worth having once, on the way in
     — and whether an introduction is still owed at the end of it. */
  var railWaited = false;
  var railWaiting = false;
  /* Whether this browser has been introduced. The cascade is for a stranger,
     and the second visit is not a stranger's: a map that explains the die
     every morning to somebody who opens it every morning reads as a page
     that does not remember them. Written the moment the cascade actually
     runs, rather than when it is owed, so a visitor who arrived on a place
     link and left with the sheet still up is introduced the next time, when
     they are looking at the map. Read on the way in only — boot() — and
     never by a language switch, which introduces the rail again whatever
     this says. Storage that throws or was cleared makes it a first visit
     again, which is the right failure: one introduction too many rather
     than none. */
  var INTRO_KEY = 'ttb.introduced';

  function hintPill(key) {
    if (key === 'lists') return dom.btnLists;
    if (key === 'more') return dom.btnMore;
    if (key === 'radio') return dom.btnRadio;
    if (key === 'locate') return dom.btnLocate;
    if (key === 'way') return dom.btnWay;
    return dom.btnRandom;
  }

  /* A pill with nothing to say does not get to open: the radio's label is the
     station name, and a station with no name in radio.json would otherwise
     expand the button around an empty span. Same rule takes care of the
     account button, which is hidden until /api/v1/account has answered. */
  function hintText(btn) {
    var label = btn && btn.querySelector('.rail-label');
    return label ? (label.textContent || '').replace(/^\s+|\s+$/g, '') : '';
  }

  function closeHint(key) {
    if (hintTimers[key]) { clearTimeout(hintTimers[key]); hintTimers[key] = null; }
    var btn = hintPill(key);
    if (btn) btn.classList.remove('hint-open');
  }

  function closeHints() {
    closeChipRowHint();
    for (var i = 0; i < HINT_KEYS.length; i++) closeHint(HINT_KEYS[i]);
  }

  /* A pill the stylesheet has put away — the radio's, say, while a sheet
     stands over it — is gone by its width rather than by `hidden`, so it is
     asked for its width. */
  function shownPill(btn) {
    return !!(btn && !btn.hidden && btn.getBoundingClientRect().width);
  }

  function openHint(key, delay) {
    var btn = hintPill(key);
    if (!shownPill(btn) || !hintText(btn)) return;
    closeHint(key);
    hintTimers[key] = setTimeout(function () {
      /* Never over an open sheet. With a place open the rail lies along the
         strip above it as a row, and two pills at their full width push the
         ones after them off the side of the screen. */
      if (btn.hidden || !hintText(btn) || sheetIsOver()) {
        hintTimers[key] = null;
        return;
      }
      btn.classList.add('hint-open');
      hintTimers[key] = setTimeout(function () {
        btn.classList.remove('hint-open');
        hintTimers[key] = null;
      }, HINT_MS);
    }, delay || 0);
  }

  /* The chip row is the ninth thing on the page that says what it is on
     arrival, and the only one that cannot do it by opening a label: on a
     phone it is a whole row of the map's vocabulary folded behind the word
     Filters, and a visitor who never presses that word never finds out the
     map can be narrowed. The rail pills at least draw their own icon. So the
     row rolls out with them and holds for as long as one of their labels.

     With the first pill rather than after the last, because the row sits
     above the rail on the screen and the cascade is meant to read down it —
     and because that leaves the rail's own arithmetic exactly where it
     was. */
  var chipRowTimer = null;

  function closeChipRowHint() {
    if (chipRowTimer) { clearTimeout(chipRowTimer); chipRowTimer = null; }
    hideChipRow();
  }

  function openChipRowHint() {
    closeChipRowHint();
    chipRowTimer = setTimeout(function () {
      /* Never over an open sheet, for the same reason a pill is not: the bar
         is not on screen behind one. */
      if (sheetIsOver()) {
        chipRowTimer = null;
        return;
      }
      showChipRow();
      chipRowTimer = setTimeout(function () {
        chipRowTimer = null;
        hideChipRow();
      }, HINT_MS);
    }, RAIL_IN);
  }

  /* The first time this browser arrives — see boot — and again after every
     language switch — see setLanguage. */
  function introduceRail() {
    /* A phone's, and only a phone's. Above 860px the labels are either up
       already — a tablet, a touchscreen laptop, anything with no hover — or a
       hand's width of mouse away, and a corner that opens itself on arrival and
       shuts again is then a thing that moved for no question anybody asked. The
       chip row is flat up there too, so there is no drawer to roll either.
       Asked live rather than at boot because a window can be dragged narrow,
       and the introduction is owed to whatever the map is when it runs. */
    if (!isNarrow()) return;
    /* Not over an open sheet, and not behind the stories: the rail is a row
       along the top of a sheet, where a pill at full width pushes the buttons
       after it off the side of the screen, and it is not on screen at all
       under a story. It waits for either to go rather than being dropped, so
       a visitor who landed on a place or a story — or who switched language
       while reading one — still gets the rail explained the first time they
       are actually looking at the map. */
    if (sheetIsOver() || (dom.stories && !dom.stories.hidden)) {
      introPending = true;
      return;
    }
    /* Once, on the way in: after that the answer has either landed or been
       given up on, and a language switch introduces the rail as it stands. */
    if (!accountAnswered && !railWaited) {
      railWaited = true;
      railWaiting = true;
      setTimeout(function () {
        if (railWaiting) { railWaiting = false; introduceRail(); }
      }, RAIL_WAIT_MS);
      return;
    }
    railWaiting = false;
    introPending = false;
    railIntroduced = true;
    storeSet(INTRO_KEY, '1');
    /* A cascade rather than the whole column at once: 300ms apart is slow
       enough to read down the rail and quick enough that they are all up
       together for most of the time they are up at all. */
    for (var i = 0; i < HINT_KEYS.length; i++) openHint(HINT_KEYS[i], RAIL_IN + i * 300);
    openChipRowHint();
  }

  /* --------------------------------------------------- the corner on approach
   * Above 860px, with a mouse, the corner keeps to itself: the mark and a
   * column of discs, and the words come back when the pointer comes for them.
   * The stylesheet draws both states and carries the argument for them — "the
   * corner steps back until you go for it" in assets/styles.css. All this does
   * is say which of the two is on, by putting rail-open on the body.
   *
   * Two things open it, and they are doing different jobs.
   *
   * The strip is the courtesy. A shut pill is 39.6px wide and the widest of
   * them opens to 267px, so a column that waited to be hovered would slide its
   * labels out from under the pointer at the moment it arrived and move every
   * pill below it sideways as it landed. RAIL_NEAR is drawn wider than the
   * column ever gets, so the words are already there by the time the mouse is
   * over them and nothing has to move under a pointer that is already aiming
   * at something. RAIL_FAR is the same line 60px further out, and it is why
   * there are two numbers: one threshold flickers, because a pointer resting
   * on it jitters a pixel either way and the whole column opens and shuts
   * under the hand for as long as it sits there. Two mean it opens on the way
   * in, shuts on the way out, and does nothing in the sixty pixels between.
   *
   * The hover is the guarantee, and it is not the same statement. The strip is
   * a number that has to stay wider than the labels, and the labels are
   * translations: today the widest is Ukrainian's at 267px, with 283px from
   * the edge of the window to the end of that pill against a strip of 300.
   * Seventeen pixels is not a margin to rest a rule on — a longer word for
   * "Show my location" in a language nobody has added yet would put a pill out
   * past RAIL_FAR, and then the column would collapse out from under a pointer
   * that was on one of its buttons. So being over the column is its own reason
   * to be open, whatever the arithmetic says, and the rule is the plain one: a
   * pointer that has reached the rail or the mark opens the whole thing and
   * keeps it open.
   *
   * A keyboard opens it too, because a focus ring around a disc with no name
   * beside it is exactly the mystery the phone's introduction was written to
   * clear up. Only a keyboard, though: clicking a pill focuses it as well in
   * every browser worth naming, and a corner held open by the last thing
   * pressed would be open for the rest of the visit. :focus-visible is the
   * browser's own answer to which of the two a focus was, and it is the same
   * answer the focus rings on this site are already drawn from.
   */
  var RAIL_NEAR = 300;
  var RAIL_FAR = 360;
  /* A desktop with a mouse on it, which is the one condition both things that
     answer a pointer share: the corner opening as it is approached, and a row
     in the places column carrying the map to its place. Asked once and kept —
     matchMedia on every pointer move would be a new MediaQueryList a hundred
     times a second. */
  var hoverMQ = window.matchMedia
    ? window.matchMedia('(min-width: 861px) and (hover: hover) and (pointer: fine)')
    : null;
  function hasHover() { return !!(hoverMQ && hoverMQ.matches); }

  var railNear = false;
  var railShown = false;

  function railFocused() {
    var node = document.activeElement;
    if (!node) return false;
    if (!((dom.rail && dom.rail.contains(node)) ||
          (dom.brand && dom.brand.contains(node)))) return false;
    /* An engine that does not know the selector throws on it rather than
       answering false, and there the focus counts: a keyboard that cannot be
       told from a mouse is better served by a column that stays open. */
    try { return node.matches(':focus-visible'); }
    catch (err) { return true; }
  }

  /* .brand hands its pointer events to the map and only the mark, the name and
     the handle take them back, so this is the mark while the corner is shut
     and any of the three once it is open — which is the right answer both
     times: an empty rectangle of transparent corner is not somebody reaching
     for the column. */
  function railHovered() {
    return !!((dom.rail && dom.rail.matches(':hover')) ||
              (dom.brand && dom.brand.matches(':hover')));
  }

  function syncRailReveal() {
    var on = hasHover() && (railNear || railHovered() || railFocused());
    if (on === railShown) return;
    railShown = on;
    document.body.classList.toggle('rail-open', on);
  }

  /* --------------------------------------------------------------- the peek
   * A row in the places column carries the map to its place while the pointer
   * is resting on it, before anything is pressed. Reading a list of
   * seventy-six names is asking where they are, and the answer used to be a
   * press away for every one of them: press, read, close, press the next. Now
   * the city comes to the name under the cursor, and the write-up is for the
   * one you actually want.
   *
   * IT WAITS, AND THAT IS MOST OF WHAT MAKES IT BEARABLE. A pointer crossing
   * the column on its way somewhere else sweeps a dozen rows in a tenth of a
   * second, and a map that set off after each of them would be a map nobody
   * could read. PEEK_MS is the pause that tells a sweep from somebody looking
   * at a name: the timer starts on the row and is thrown away the moment the
   * pointer is on another one, so only a row that is rested on is ever asked
   * for.
   *
   * It pans and never zooms — focusOn with zoomIn false — because a hover is a
   * question about where, not a decision to go there, and a scale that changed
   * under the cursor would be the map arguing with the list. The place already
   * open is skipped: it is centred in the strip already, and running over its
   * own row on the way out of the column should not set the map going again.
   *
   * Nothing is put back when the pointer leaves. A map that sprang home after
   * every name would be twice the movement for none of the answer, and where
   * it has come to rest is where the last name you looked at is — which is the
   * one thing you might still want to see.
   */
  var PEEK_MS = 260;
  var peekTimer = null;
  var peekAt = '';

  function cancelPeek() {
    if (peekTimer) { window.clearTimeout(peekTimer); peekTimer = null; }
    peekAt = '';
  }

  function peekRow(id) {
    if (id === peekAt) return;
    cancelPeek();
    if (!id || id === state.selected) return;
    var place = byId(id);
    if (!place) return;
    peekAt = id;
    peekTimer = window.setTimeout(function () {
      peekTimer = null;
      /* The chat is the one view whose pins are an answer rather than the
         map's own, and a peek would pull the map off it. */
      if (peekAt !== id || document.body.classList.contains('panel-ask')) return;
      focusOn(place, false);
    }, PEEK_MS);
  }

  function wireRowPeek() {
    if (!dom.listBody) return;
    /* On the body rather than on each row, because renderList() throws every
       row away and builds seventy-six more whenever a chip or the language
       moves, and a listener per row would go with them. */
    dom.listBody.addEventListener('mouseover', function (ev) {
      if (!hasHover()) return;
      var row = ev.target.closest ? ev.target.closest('.list-row') : null;
      peekRow(row ? row.getAttribute('data-id') : '');
    });
    dom.listBody.addEventListener('mouseleave', cancelPeek);
    /* A press is its own answer and a better one — it frames the place rather
       than passing over it — so the waiting peek gets out of its way. */
    dom.listBody.addEventListener('click', cancelPeek);
  }

  function wireRailReveal() {
    if (!dom.rail || !dom.brand) return;
    window.addEventListener('pointermove', function (ev) {
      /* A finger and a stylus are not hovering, they are pressing, and a tap
         on the left of the map is not somebody asking for the rail. The media
         query has already said no to both on every device that tells the truth
         about what it is; this is for the one that does not. */
      if (ev.pointerType && ev.pointerType !== 'mouse') return;
      if (ev.clientX <= RAIL_NEAR) railNear = true;
      else if (ev.clientX > RAIL_FAR) railNear = false;
      syncRailReveal();
    }, { passive: true });

    /* focusout fires before the new focus has landed, so what it is asked is
       "where did the focus end up", a tick later, rather than "where was it". */
    document.addEventListener('focusin', syncRailReveal);
    document.addEventListener('focusout', function () {
      setTimeout(syncRailReveal, 0);
    });
  }

  /* ---------------------------------------------------------------- radio
   * The audio, the station list, the button, the on/off and the report to
   * analytics are all assets/radio.js, shared with the lists page so that
   * walking from the map to a list does not stop the music. What is left
   * here is what the map does around it: the label that opens with the
   * station's name, whichever corner the button itself stands in.
   */
  function mountRadio() {
    window.TTBRadio.mount({
      button: dom.btnRadio,
      name: dom.radioName,
      lang: state.lang,
      t: t,
      onchange: function (what) {
        if (what === 'fail') { closeHint('radio'); toast(t('radioFail')); return; }
        if (what === 'stop') { closeHint('radio'); return; }
        /* What you just started, by name, for as long as the intro label ran.
           On a phone the pill is a triangle in a circle otherwise, which says
           a stream is playing but never says whose. */
        openHint('radio', 0);
      }
    });
  }

  /* ---------------------------------------------------------------- shell
   * Every page a visitor walks to from here — the lists, a list, a profile,
   * the account, the blog, the flashcards, feedback — opens in a frame
   * over the map rather than in place of it, so this document and the radio
   * in it stay. All of that is assets/shell.js. What is left here is what the
   * map does around it.
   *
   * On open, the two sheets shut. A link in the More sheet or the account
   * sheet used to leave by navigation, which took the sheet with it; now the
   * page opens over the map and the map is what comes back, so it should
   * come back as a map rather than as a sheet still standing open under
   * where the page was. closeAccount() counts a sign-in sheet left from a
   * sign view, and a link pressed out of one is exactly that.
   *
   * On close, ask again who is signed in and what they saved, because the
   * page may have changed both — a sign-in, a sign-out, a save, a list made
   * — and the map was drawn before it did. loadAccount() is already the
   * whole of that answer; it is asked a second time.
   */
  function mountShell() {
    window.TTBShell.mount({
      surface: document.getElementById('shell'),
      onopen: function () { closeMore(); closeAccount(); },
      onclose: function () { loadAccount(); },
      onwalk: walkIn
    });
  }

  /* A page over the map walking back to it with something to say: a list's
     On the map and every row under it (?list=, &at=), a place on a card in
     the blog (?spot=), Sign in and Sign up (?account=, ?then=). Each of those
     is a door boot already answers on a fresh load, and the shell used to
     treat all of them as the plain way home — it closed the page and put
     back the map's address from before it opened, so a list pressed On the
     map arrived as the bare map, and a row as the bare map with nothing open
     on it. See WHAT GOES THROUGH THE TOP in assets/shell.js.

     So the shell asks here first. The answer is a function to run once the
     door's address is on the bar and the page has closed, or null for a door
     this page cannot answer where it stands — ?story=, ?saved=, a place the
     map has not seated yet — which the shell then loads whole, the way a
     fresh visit would, rather than drop.

     The list is fetched again rather than taken from the page that was just
     showing it: the owner may have reordered it there a moment ago, and it
     is one small answer. Failing is as quiet as it is at boot — the map is
     the map. The chips go, because a list is a mode the chips end, and the
     list that was up before, if any, is let go of the way a chip lets go of
     one, so Back can hand it back. */
  var WALK_DOORS = ['list', 'at', 'spot', 'account', 'then', 'lang', 'style'];

  /* ---------------------------------------------------------------- discover
   * The page the bare address opens on, in front of the map: the map as one
   * card, then shelves of lists and places — assets/discover.js draws it and
   * says why there is one. This is when it is up, and what leaves it.
   *
   * A PLAIN ARRIVAL, AND NOTHING ELSE. A link that is about something — a
   * place, a list, a story, a chip, the sign-in sheet — is what was sent, and
   * a front page over it would bury it; boot asks whether the address carried
   * anything but a language and a style. At every width: a desktop was left
   * alone until 2026-11-14, on the argument that the names beside the map
   * were that screen's answer to the same question, and the owner asked for
   * the phone's page there too — the same shelves from the same answer, laid
   * out wide by the stylesheet alone.
   *
   * IT STANDS UNDER THE BRAND AND THE FIND BAR, which are the map's own and
   * stay live: a name typed there opens a place the way it always has. The
   * rail, the chips, the arrow and, on a desktop, the columns are the map's
   * and go while it is up — body.is-discover in assets/styles.css — and the
   * map itself is inert.
   *
   * LEAVING IS A STEP, SO BACK IS THE WAY BACK. The entry the visitor arrived
   * on is marked as Discover's, and whatever leaves it — the card's Open, a
   * place on a shelf, the Places pill, an answer from the find bar: anything
   * that opens the panel, see openPanel() — pushes the map as a new entry
   * over it. Back from the map lands on the marked entry and the page is
   * there again, scrolled where it was; wireHistory() reads the mark.
   * syncUrl() keeps the mark when it rewrites that entry's address.
   */
  var discover = null;

  function mountDiscover() {
    discover = window.TTBDiscover.mount({
      node: $('discover'),
      t: t,
      lang: function () { return state.lang; },
      places: function () { return state.places; },
      month: formatMonth,
      /* The card's still map draws with the map's own parts: its tiles in
         the palette that is up, its grouping, its discs and its pins. */
      tiles: function () { return makeTiles(isDarkStyle(state.style)); },
      dark: function () { return isDarkStyle(state.style); },
      drawn: releaseTiles,
      groups: function (on, places) { return pinGroups(places, on); },
      cluster: clusterIcon,
      pin: pinIcon,
      wear: wearPin,
      onMap: leaveDiscover,
      /* Left first, so the map's entry is under the place's rather than
         pushed over it by the panel opening. */
      onPlace: function (id) {
        leaveDiscover();
        selectPlace(id, { fly: true });
      }
    });
  }

  /* Where the page starts: under whichever of the find bar and the mark
     reaches further down. On a phone that is the bar, which is under the
     brand's row; on a desktop it is the mark, which stands taller than the
     bar beside it. Measured rather than known: both move with the safe area
     and with the language's own line height, and a window can be dragged from
     one layout to the other, which is why the resize listener asks again. */
  function seatDiscover() {
    var foot = Math.max(dom.find.getBoundingClientRect().bottom,
      dom.brand.querySelector('.brand-head').getBoundingClientRect().bottom);
    $('discover').style.top = Math.round(foot + 10) + 'px';
  }

  /* Up or down, and nothing written to the history: what popstate and a
     door off a page call, each of which already stands on the right entry. */
  function standOnDiscover(on) {
    if (!discover || discover.up() === on) return;
    if (on) {
      /* A field of the directions panel taking the whole phone would stand
         over the page, and its keyboard with it; the panel itself is hidden
         by body.is-discover in assets/styles.css. */
      leaveWayTyping();
      seatDiscover();
      discover.show();
      dom.map.setAttribute('inert', '');
    } else {
      discover.hide();
      dom.map.removeAttribute('inert');
      releaseTiles();
      placeRail();
      /* The rail's introduction, which boot holds back while this is up:
         it is owed to the map, and this is the map's first appearance. */
      if (!storeGet(INTRO_KEY)) introduceRail();
    }
  }

  function enterDiscover() {
    standOnDiscover(true);
    try {
      window.history.replaceState({ discover: true }, '', window.location.href);
    } catch (e) { /* Back then leaves the site, as it did before */ }
  }

  /* The name in the corner, pressed on the map itself. It is a link to "/"
     so that it is the way home from every other page and from a new tab,
     and the shell leaves it alone here because home is already this
     document — so the browser followed it, and the whole map was torn down
     and built again behind the loading card just to arrive where the
     visitor was standing. Answered in place instead: everything a press
     opened goes — the place, the list, the chips, the chat, a story, the
     sheets — and the page a bare address opens on comes up, on an entry of
     its own so Back is the map as it was. Already on it, the press is
     nothing. A modifier key is still the browser's, for a new tab. */
  function wireHome() {
    var link = dom.brand.querySelector('.brand-home');
    if (!link || !discover) return;
    link.addEventListener('click', function (ev) {
      if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      if (discover.up()) return;
      /* The front page's step goes on first, as a copy of the one the
         visitor is standing on, and everything after it tidies inside that
         step: letting go of a list would push one of its own, and on a
         desktop closing a place hands the column back to the list and
         rewrites the address. Done the other way round, those reached the
         step behind, and Back no longer found the place or the list. */
      try {
        window.history.pushState({ discover: true }, '', window.location.href);
      } catch (e) { /* the page still comes up */ }
      closeStories();
      closeMore();
      closeAccount();
      forgetResults({ redraw: false });
      forgetAnswer({ redraw: false });
      if (state.list) letGoOfList();
      state.active = [];
      applyFilters();
      closePanel({ history: false });
      state.marked = null;
      paintMarkers();
      fitToPins();
      syncUrl();
      standOnDiscover(true);
    });
  }

  function leaveDiscover() {
    if (!discover || !discover.up()) return;
    standOnDiscover(false);
    try {
      window.history.pushState(null, '', window.location.href);
    } catch (e) { /* the map is up either way */ }
  }

  function walkIn(search) {
    var params = new URLSearchParams(search);
    var plain = true;
    params.forEach(function (value, key) {
      if (WALK_DOORS.indexOf(key) === -1) plain = false;
    });
    var spot = params.get('spot') || '';
    if (!plain || (spot && !byId(spot))) return null;

    return function () {
      /* The shell has pushed the door's own entry already. */
      standOnDiscover(false);
      readAccountLink(params);
      var id = wantedList();
      var at = params.get('at') || '';
      if (!id) {
        syncUrl();
        if (spot) selectPlace(spot, { fly: true });
        return;
      }
      loadList(id).then(function (list) {
        if (state.list) letGoOfList();
        seatList(list);
        if (!state.list) {
          syncUrl();
          if (state.view === 'list') renderPanel();
          return;
        }
        state.active = [];
        addPins(state.listPlaces);
        renderFilters();
        paintMarkers();
        var stand = isOnList(at) ? byId(at) : null;
        syncUrl();
        if (stand) openFromRow(stand);
        else {
          showList(false);
          fitToPins({ clearPanel: true });
        }
      });
    };
  }

  /* ----------------------------------------------------------- random pick
   * Picks from whatever the filter chips currently allow, so "Asian + solo"
   * then Surprise me answers the actual question being asked. Closed places
   * are never suggested, and the same place is never returned twice running.
   *
   * It opens the place like any other. This used to be the one roll that
   * arrived at the low stop, because a name you have never heard of is a
   * question about where it is before it is anything else — and that turned
   * out to be true of a name you tapped as well, so it is what every place
   * does now. See selectPlace().
   *
   * And the button says it has done it. On a phone a roll opens the die's
   * label for a moment — "the rail, on a phone" in assets/styles.css —
   * reading "Surprised", the way a Copy button says Copied, and folds back
   * to the die. On a desktop, where the label is always out, the word
   * changes in it for the same moment.
   *
   * For as long as the map is in the air, and no longer. The pill grows
   * rightwards out of the rail over the map, where the place it chose may
   * land with its name over it; held for two seconds it was still standing
   * on names when the map arrived. At FLY_MS it is folding as the pin comes
   * down.
   */
  var ROLLED_MS = FLY_MS * 1000;
  var rolledTimer = null;

  function randomPick() {
    var pool = visiblePlaces().filter(function (p) { return !p.closed; });

    if (!pool.length) {
      toast(t('randomNone'));
      return;
    }

    var choice = pool[0];
    if (pool.length > 1) {
      do {
        choice = pool[Math.floor(Math.random() * pool.length)];
      } while (choice.id === state.lastPick);
    }

    state.lastPick = choice.id;
    TTBTrack.event('random_pick', { place: choice.name, pool: pool.length });
    /* withHere: with a dot on the map, the roll lands framing the place and
       you together, so it answers "where is it" as "this far from where you
       are standing" — the panel prints the distance too. See frameWithHere(). */
    selectPlace(choice.id, { fly: true, withHere: true });
    sayRolled();
  }

  function sayRolled() {
    var label = dom.btnRandom.querySelector('.rail-label');
    clearTimeout(rolledTimer);
    label.textContent = t('randomDone');
    dom.btnRandom.classList.add('is-rolled');
    rolledTimer = setTimeout(function () {
      dom.btnRandom.classList.remove('is-rolled');
      /* The words go back once the pill has folded over them, or the fold
         is drawn round "Surprise me" and slides the wrong width. */
      rolledTimer = setTimeout(function () {
        rolledTimer = null;
        label.textContent = t('randomPick');
      }, 400);
    }, ROLLED_MS);
  }

  /* --------------------------------------------------------------- the ask
   * "Somewhere cheap and asian, still open." Surprise me with the question
   * put back in.
   *
   * WHERE THE ANSWER COMES FROM, AND WHERE IT DOES NOT
   *
   * /api/v1/ask puts the question, a slice of my places and a slice of Google's
   * city to a language model on Cloudflare's free allowance and hands back
   * one to three ids, each with a clause saying why — mine first, and one of
   * Google's where the map has nothing that fits. That is the only thing
   * that ever draws a row in this panel. When the model cannot — the
   * allowance is spent, the binding is missing, the reply was unreadable,
   * the network is gone — the chat says it has nothing, and draws nothing.
   *
   * It used to do otherwise. assets/ask.js had a second half, a ranker, and
   * this panel ran it the moment a question was sent and drew its rows at
   * once, then swapped them for the model's a moment later. It was fast and
   * it was the wrong kind of fast: a substring matcher choosing three places
   * for "not sure", with nothing under any of them saying why, and then the
   * rows changing under the reader's eyes. What the owner saw was a chat
   * that brought something whether or not it had a clue, then changed its
   * mind. So the ranker is gone, assets/ask.js only reads a sentence into
   * the wish the Function narrows on, and the panel says "Looking…" until
   * the one answer arrives.
   *
   * IT IS A CONVERSATION
   *
   * Every question goes to the Function with the exchanges before it — what
   * was asked and what was answered, ids and clauses — so "somewhere
   * cheaper" or "the second one" mean what they would to a person. The
   * thread lives in state.asks and goes when the chat is closed.
   *
   * THE PLACES ARE ALWAYS MINE
   *
   * Whichever half answered, what is drawn is byId() over data/restaurants.json
   * and the ordinary row this list draws for every other place. The model
   * contributes an ordering and a clause and nothing else; it cannot put a
   * name, a price or a dish on this page. See the header of
   * functions/api/ask.js for why that is the whole design.
   */
  var ASK_URL = '/api/v1/ask';

  /* data/cuisines.json, fetched the first time a question is asked and not
     before: the map never draws a cuisine, so ten kilobytes of labels for
     them would be weight on every load for the one visitor in a hundred who
     types "thai". Unreadable is an empty list, and a question is still read
     without it — a cuisine then reaches the export only as a word. */
  var cuisinesLoading = null;
  /* The same list once it has landed, for the one reader that cannot wait
     for it: sourceLine(), which draws a card now and says Wine bar only if
     the words are already here. Every Google card this map opens came out of
     the find bar or the chat, and both have loaded it by then. */
  var cuisinesKnown = [];

  function loadCuisines() {
    if (!cuisinesLoading) {
      cuisinesLoading = getJSON('data/cuisines.json')
        .then(function (data) { return (data && data.cuisines) || []; })
        .catch(function () { return []; })
        .then(function (list) { cuisinesKnown = list; return list; });
    }
    return cuisinesLoading;
  }

  function readWish(question, cuisines) {
    return window.TTBAsk.read(question, {
      fold: fold,
      types: state.types,
      cuisines: cuisines,
      /* The four wishes with no words in the data. Everything else a question
         can name is a taxonomy label, and read() finds those itself. */
      words: {
        cheap: t('askWordsCheap'),
        fancy: t('askWordsFancy'),
        open: t('askWordsOpen'),
        near: t('askWordsNear'),
        me: t('askWordsMe')
      }
    });
  }

  /* Where the visitor is — or null, which is never a failure.

     The dot on the map is the answer when there is one, with every
     question: the locate button put it there, the visitor can see it, and
     "distances are from your location on the map" is checkable against it.
     It used to go only with a question that said "near", on the argument
     that "best khachapuri" is a question about the city and a point would
     bias it towards the nearest one; what that looked like from a phone
     that had just drawn the dot was "coffee" answered with three cafés
     across town and nothing to say how far any of them was. The Function
     now decides what the point is for — nearness counts when near was
     asked for and only breaks ties otherwise — so the dot travels whenever
     there is one, and every row of the answer says how far.

     When there is no dot yet, the device is asked once, and only for a
     question that asked to be near the visitor themself — "near me",
     "siin lähedal" — the same way the button asks it: the dot appears, the
     map frames it, and the browser puts up its permission prompt if it has
     not already, because "near me" is a request for exactly that. Refused,
     unavailable, or too slow, and the answer is null, which the Function
     answers honestly: it says it cannot judge the distance and asks which
     part of town. A question that named somewhere to be near — "next to
     the bus station" — does not ask the device: the Function measures from
     the place named. Nor does any other question: the site's own
     permission prompt over "best khachapuri" would be a question nobody
     asked. */
  function whereabouts(wish) {
    if (hereMarker) {
      var here = hereMarker.getLatLng();
      return Promise.resolve({ lat: here.lat, lng: here.lng });
    }
    if (!wish.nearby || wish.near) return Promise.resolve(null);
    return locateOnce();
  }

  /* One reading from the device, as a promise, through the same events the
     locate button's press goes through — so the dot and the framing in
     wireLocation() happen exactly as if the button had been pressed. Leaflet
     fires locationerror on refusal, on no fix, and on its own timeout, so
     every way out settles. Eight seconds is longer than a phone with a fix
     needs and shorter than a visitor waits under "Looking…". */
  function locateOnce() {
    return new Promise(function (resolve) {
      if (!map || !navigator.geolocation) { resolve(null); return; }
      var done = function (point) {
        map.off('locationfound', found);
        map.off('locationerror', failed);
        resolve(point);
      };
      var found = function (ev) { done({ lat: ev.latlng.lat, lng: ev.latlng.lng }); };
      var failed = function () { done(null); };
      map.on('locationfound', found);
      map.on('locationerror', failed);
      map.locate({ setView: false, timeout: 8000 });
    });
  }

  /* A question in the air: the arrow pulses. Nothing is disabled — the field
     stays typeable so a second question can follow the first without waiting
     for it, and the reply to the first then updates its own exchange in the
     thread, not the newest one's. */
  function setAsking(on) {
    dom.askForm.classList.toggle('is-asking', on);
  }

  function askSubmit() {
    /* The cap lives in assets/ask.js, which is also what applies it when it
       reads a question — one number rather than two that can drift. It is
       said twice more, and deliberately: as the field's maxlength in
       index.html so typing stops rather than being silently trimmed, and in
       functions/api/ask.js, which binds it because nothing a browser sends
       can be trusted to have obeyed either. */
    var question = String(dom.askInput.value || '')
      .slice(0, window.TTBAsk.MAX_QUESTION).trim();
    if (!question) return;

    TTBTrack.event('ask', { search_term: question.toLowerCase() });

    /* What the model is reminded of: the last ten questions before this
       one and what each was answered with, as it stands on the screen —
       ids and clauses, since that is what the person is replying to. A
       question still waiting on its answer has nothing to be reminded of
       yet. Read before the new turn goes in, so the question is not its
       own history. Ten is a long conversation about an evening, and each
       one is read again on every question; the Function cuts it there
       too. */
    var history = state.asks.filter(function (turn) {
      return !turn.pending;
    }).slice(-10).map(function (turn) {
      return {
        q: turn.q,
        say: turn.say,
        picks: turn.picks.map(function (pick) { return { id: pick.id, why: pick.why }; })
      };
    });

    /* The exchange goes into the thread before anything has answered, so
       the question is on the screen the moment it is sent, with the field
       cleared for the next one, and "Looking…" under it while the arrow
       pulses. Then one answer arrives, and it is the model's. There is no
       draft drawn first and replaced: a row that appears and then changes
       is worse than a row that takes a moment, and a row with nothing under
       it saying why is not an answer at all. */
    var turn = {
      q: question, pending: true,
      say: '', picks: [], city: [], open: {}, at: '', source: '', wish: null
    };
    state.asks.push(turn);
    dom.askInput.value = '';
    setAsking(true);
    renderAsk();
    scrollThread();

    loadCuisines().then(function (cuisines) {
      /* The wish is not read here to answer with — it goes to the Function,
         which narrows my places and Google's to the ones the question could
         be about before the model sees them. It is this sentence's read
         over the conversation's: "something cheaper" after "coffee near the
         bus station" is still about cafés by the station, see carry() in
         assets/ask.js. The previous question's wish is the one to carry;
         the turn just pushed has none yet, and is skipped. */
      var own = readWish(question, cuisines);
      var earlier = null;
      for (var i = state.asks.length - 1; i >= 0 && !earlier; i--) earlier = state.asks[i].wish;
      var wish = window.TTBAsk.carry(earlier || null, own);
      turn.wish = wish;

      /* And where the visitor is — the dot on the map when there is one,
         or one reading from the device for a sentence that itself asked
         for somewhere near: a "near me" inherited from three questions ago
         is not a reason to put the permission prompt up again. It is
         beside the wish rather than in it because it is not something the
         sentence said. */
      return whereabouts(own).then(function (here) {
        return fetch(ASK_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            q: question, lang: state.lang, wish: wish, here: here, history: history
          })
        });
      })
        .then(function (res) { return res.ok ? res.json() : null; })
        .catch(function () { return null; })
        .then(function (out) { arrive(turn, wish, out); });
    })
      /* Anything that went wrong on the way — an answer in a shape this did
         not expect, most likely — is an exchange that says it found nothing,
         never a question left hanging with its arrow pulsing. */
      .catch(function () { arrive(turn, null, null); });
  }

  /* The Function's answer folded into its exchange. The model's reply is
     the exchange whenever there is one — places, each with its reason and
     its distance, or only a sentence: asked back which of two it meant,
     told that "how does it work" is not a question about where to eat.
     When there is none the exchange says nothing answers, and draws
     nothing: the keyword reader that used to fill that gap is gone, see the
     note above. */
  function arrive(turn, wish, out) {
    var open = (out && out.open) || {};
    var city = ((out && out.venues) || []).filter(function (row) {
      return typeof row.lat === 'number' && typeof row.lng === 'number';
    }).map(cityStandIn);
    var model = out && out.source === 'ai' ? out : null;

    /* Out of model for the day. The chat says so and stops there, with
       nothing drawn under it — the local reader that used to fill this gap
       put three places matched on letters under "here is where I would go",
       which was the reader impersonating the model, the thing this panel is
       not for. The allowance comes back at midnight in Tallinn's small
       hours, so the sentence says to come back tomorrow rather than to try
       again. */
    if (out && out.source === 'resting') {
      turn.say = t('askResting');
      turn.picks = [];
      turn.city = [];
      turn.open = open;
      turn.source = 'resting';
      turn.pending = false;
      settle(turn);
      TTBTrack.event('ask_resting', { search_term: turn.q.toLowerCase() });
      return;
    }

    /* The model's reply, or nothing. A reply with places draws them, each
       with its reason; a reply that is only a sentence draws the sentence;
       and no reply at all — unreadable, unreachable, the binding gone —
       draws the shrug renderAsk() has for an empty answer. Nothing else is
       ever drawn here: the keyword reader that used to fill this gap is the
       reason this panel brought three places for "not sure" and then swapped
       them, and it is gone. */
    var said = model && ((model.picks && model.picks.length) || model.say)
      ? { say: model.say || '', picks: model.picks || [], source: 'ai' }
      : { say: '', picks: [], source: 'none' };

    /* Where the Function measured from, when there was a point to measure
       from — the label and the district of the place named, no point; or
       the visitor's own dot, which the line names as their location on the
       map. Printed under the reply, because it is the one line that lets
       the visitor see what the site took their street or landmark to be,
       and a wrong reading is otherwise invisible: the places drawn are all
       real, only not the ones round the corner. Only under a reply with
       distances in it, or one that was asked for somewhere near and has
       none: the dot goes with every question now, and "distances are from
       your location" under "hello" would be a note on nothing. */
    var at = '';
    if (out && out.at && (said.picks.length || (wish && wish.nearby))) {
      if (out.at.here) at = t('askFromHere');
      else if (typeof out.at.label === 'string') {
        at = t('askFrom', { name: [out.at.label, out.at.where].filter(Boolean).join(', ') });
      }
    }

    /* Which of the picks are Google's: those are the stand-ins that need a
       pin put down and a card drawn without a write-up. Usually none — the
       Function tells the model to prefer my map and to reach for the city
       only where the map has nothing that fits — and never more than the
       answer names. */
    var named = {};
    said.picks.forEach(function (pick) { named[pick.id] = true; });
    var fromCity = city.filter(function (row) { return named[row.id]; });

    turn.say = said.say;
    turn.picks = said.picks;
    turn.city = fromCity;
    turn.open = open;
    turn.at = at;
    turn.source = said.source;
    turn.pending = false;
    settle(turn);

    TTBTrack.event(said.picks.length ? 'ask_answer' : 'ask_none', {
      search_term: turn.q.toLowerCase(),
      source: said.source,
      places_shown: said.picks.length,
      from_google: fromCity.length
    });
  }

  /* An exchange as it now stands, on the screen: its rows in the thread,
     and — when it is the newest one — its places on the map. */
  function settle(turn) {
    var newest = state.asks[state.asks.length - 1] === turn;
    if (!state.asks.some(function (t2) { return t2.pending; })) setAsking(false);
    /* Not while a place is being read. An answer landing a few seconds
       after the question would otherwise pull the panel back off a card
       somebody had opened from an earlier answer in the meantime. The
       thread has it the next time it is looked at. */
    if (newest && turn.picks.length && state.view !== 'detail') showAnswer(turn);
    else if (state.view === 'ask') { renderAsk(); if (newest) scrollThread(); }
  }

  /* A Google row as this page draws a place it has no write-up for: the
     shape listPlaces holds, so every loop that draws, dresses and labels a
     pin reads it without asking which door it came in by. */
  function cityStandIn(row) {
    return {
      id: row.id,
      name: row.name,
      address: row.address || '',
      lat: row.lat,
      lng: row.lng,
      types: row.types || [],
      /* What Google says the place cooks, in data/cuisines.json's ids.
         Scored by functions/api/ask.js when it narrows the city, and drawn
         here only once: the row prints the types, which are the map's own
         words for the same thing, except that `wine` takes Beer/pub's place
         — see googleKinds(). */
      kitchens: row.kitchens || [],
      price: typeof row.price === 'number' ? row.price : null,
      rating: typeof row.rating === 'number' ? row.rating : null,
      reviews: typeof row.reviews === 'number' ? row.reviews : null,
      /* `eat`, unless the find bar looked this up on Google Maps and it is a
         museum, a shop or anything else — /api/v1/lookup — which wears the
         plain map pin rather than a knife and fork. */
      kind: row.kind || 'eat',
      google: true,
      phone: row.phone || '',
      website: row.website || '',
      hours: row.hours || [],
      mapsUrl: row.mapsUrl || '',
      standIn: true
    };
  }

  /* An answer on the map: its pins, and everything else that narrows the map
     put away first, the way a list arrives. A chip still down under an
     answer would be a filter nothing on screen is obeying.

     Deliberately not in the URL, unlike a filter or a list. Those two are
     places on this site somebody can be sent to; an answer is a moment — it
     was true at nine on a Friday because of what was open, and a link to it
     opened on Sunday afternoon would draw three closed restaurants under a
     sentence explaining that they are open. */
  function showAnswer(turn) {
    /* Results out of the find bar go with their word: an answer is the map
       now, and a field still saying "ramen" over it would be a word nothing
       on screen is about. */
    if (state.results) {
      forgetResults({ redraw: false });
      state.find = '';
      dom.findInput.value = '';
      dom.findClear.hidden = true;
    }
    forgetList();
    state.active = [];
    setQuery('');

    /* The stand-ins of the answer before this one go, pins and all, before
       this one's come in — the two may well name the same Google row, and
       addPins() is idempotent, but a row named last time and not this time
       would otherwise be a pin nothing on screen is about. */
    dropPins(state.askPlaces);
    state.answer = { picks: turn.picks, open: turn.open };
    state.askPlaces = turn.city;
    addPins(turn.city);
    state.selected = null;
    state.view = 'ask';

    /* The mark goes if the answer does not name the place wearing it, the
       same rule applyFilters() applies when a chip rules one out: a lit pin
       for a place nothing on screen is about is the map contradicting the
       panel. */
    if (state.marked && !answerWhy(state.marked)) state.marked = null;

    renderFilters();
    renderPanel();
    openPanel();
    openSheetAt(true);
    paintMarkers();
    fitToPins({ animate: true });
    scrollThread();
  }

  /* The map back. Called by anything that is not an answer taking the map
     over — a chip, the search, the Places button. The thread is not touched:
     what was asked is still there behind the speech bubble. */
  function forgetAnswer(opts) {
    if (!state.answer) return;
    state.answer = null;

    /* The city's stand-ins came in with the answer and leave with it, pins
       and all — and one being read right now goes too, the panel dropping
       back to the list rather than showing a card byId() cannot find. The
       same rule forgetList() applies to a list's. */
    var standing = {};
    state.askPlaces.forEach(function (p) { standing[p.id] = true; });
    if (state.selected && standing[state.selected]) state.selected = null;
    if (state.marked && standing[state.marked]) state.marked = null;
    dropPins(state.askPlaces);
    state.askPlaces = [];
    /* Whatever took the answer away wants the map, and the map's panel is
       the list. */
    if (state.view === 'ask' || !state.selected) state.view = 'list';
    if (opts && opts.redraw === false) return;
    renderPanel();
    paintMarkers();
  }

  /* The newest line into view. The thread reads downwards and the field is
     at the bottom, so the bottom is where the conversation is. */
  function scrollThread() {
    dom.panelScroll.scrollTop = dom.panelScroll.scrollHeight;
  }

  /* The thread: the site's opening line, which is static in index.html and
     stays, then every exchange this visit under it, oldest first and the
     newest at the bottom by the field — the way a chat reads, and the way
     one is read back to the model. An exchange is the question as it was
     typed and the answer under it: the sentence, then the rows. The rows
     are the panel's own rows, so a place here is the same place it is in
     the list — and a Google place the same stand-in a list draws for one —
     with the answer's clause under each in the slot a list's owner's
     sentence uses. */
  function renderAsk() {
    while (dom.askThread.children.length > 1) dom.askThread.removeChild(dom.askThread.lastChild);

    state.asks.forEach(function (turn, i) {
      var newest = i === state.asks.length - 1;

      var say = turn.say ||
        (turn.pending ? t('askThinking') : turn.picks.length ? t('askHere') : t('askNothing'));

      var rows = el('ul', { className: 'place-list is-answer' });
      turn.picks.forEach(function (pick) {
        var place = byId(pick.id);
        if (!place) {
          /* A city row named by an exchange that is no longer the newest has
             no pin and no entry in byId(); the exchange still holds it. */
          for (var j = 0; j < turn.city.length; j++) {
            if (turn.city[j].id === pick.id) place = turn.city[j];
          }
        }
        if (!place) return;
        /* How far the place is from where the visitor said they are, as the
           Function measured it — the line under the reply says from where.
           Printed by the row and never by the model: asked to quote the
           distance off its line, a small model quoted some, skipped others
           and made a few up. The wording is farWords(), which the map's own
           list prints too, so a distance reads the same wherever it is met. */
        var far = farWords(pick.far);
        rows.appendChild(place.standIn ? listOnlyRow(place, pick.why || '', far) : listRow(place, pick.why || '', far));
      });

      dom.askThread.appendChild(el('article', {
        className: 'ask-turn' + (turn.pending ? ' is-pending' : ''),
        /* A live region on the newest only: an answer arriving under the
           question just asked is worth announcing, one arriving under an
           older question is not. */
        'aria-live': newest ? 'polite' : null
      }, [
        el('p', { className: 'ask-you', textContent: turn.q }),
        el('p', { className: 'ask-say', textContent: say }),
        /* What "near" was measured from, when it was. Under the sentence
           and over the rows, in the site's small voice: it is a note on
           the answer, not part of it. */
        turn.at ? el('p', { className: 'ask-from', textContent: turn.at }) : null,
        turn.picks.length ? rows : null
      ]));
    });
  }

  /* The panel opened on the chat rather than on the list: the rail's button,
     and the way back from a place opened out of an answer — see
     closePanel() — which asks for it without the keyboard. */
  function openAsk(opts) {
    if (!state.lastFocus) state.lastFocus = document.activeElement;
    state.selected = null;
    state.view = 'ask';
    renderPanel();
    openPanel();

    /* At the full stop on a phone, the way the list opens, and not the low
       one: the field is about to take the keyboard, and at the low stop the
       keyboard covers the sheet, field and all. */
    openSheetAt(true);
    paintMarkers();
    scrollThread();

    /* Back from a place, the thread is what was asked for and the field is
       not: a keyboard rising over the rows just returned to would cover
       them. The heading takes focus instead, the way the list's does. */
    if (opts && opts.keyboard === false) {
      var heading = dom.panel.querySelector('#panel-ask-title');
      if (heading) heading.focus();
      return;
    }

    /* iOS will not raise the keyboard for a focus() that is not inside the
       gesture that asked for it, and the panel has just been opened by one.
       A field that does not take the keyboard on a phone is a field nobody
       uses, so this runs in the same turn as the press.

       And it must not scroll. Safari answers a focus() by scrolling the
       layout viewport to reveal the field, and on a page where everything
       is position:fixed that drags the map, the sheet and the field itself
       off the top of the screen, leaving a blank page with a keyboard under
       it — which is exactly how this looked on the first phone it was opened
       on. preventScroll is the one word that stops it; wireKeyboard() then
       measures the keyboard and folds the sheet up over it as it does for
       the search field. Older engines without the option take the plain
       focus and the sheet's full stop keeps the field on screen anyway. */
    try {
      dom.askInput.focus({ preventScroll: true });
    } catch (e) {
      dom.askInput.focus();
    }
  }

  /* ------------------------------------------------------------ the sheet
   * On a phone the panel is a bottom sheet with two heights, and the grip
   * moves between them: drag it, or tap to swap. The chat and the map's own
   * list open at the high stop — the chat is about to take the keyboard, and
   * the list was asked for for its names — while a place and somebody's list
   * open at the low one, where half the map is back and the search field and
   * the first rows are still on screen, because half of what they were asked
   * for is where. openSheetAt() says which.
   *
   * DRAGGING DOWN IS NOT DISMISSING
   *
   * The list used to have one height, so the only thing a downward drag could
   * mean was close, and it meant it at a quarter of the way down: somebody
   * pulling a list they had been sent aside to see where the places were lost
   * the list, the map settled back on the whole city, and the whole thing
   * read as the page having reloaded under them. The half stop is what that
   * gesture was asking for, and it is now what it gets.
   *
   * Closing by hand is still there and still first — SHEET_PULL and
   * SHEET_DISMISS are the pull it now takes — along with the close button, a
   * tap on the grip and Places in the strip above.
   *
   * A LIST HAS A THIRD STOP, AND NO EXIT UNDER IT
   *
   * That pull is right for a place and for the chat, and for the map's own
   * list of places: pull any of those away and what is left is the map you
   * asked for. It is wrong for somebody's list, because a list is a mode —
   * the map is narrowed to that list's pins, and the sheet is the only thing
   * on screen that says so. A list pulled off left a map cut down by a list
   * nobody could see, with no way back short of knowing that Places reopens
   * it.
   *
   * So under the low stop a list has one more: the band, which is its name and
   * the switch to its own page and nothing else. The pull that would dismiss
   * any other sheet lands there instead and stops, the map has the rest of the
   * screen, and the drag back up — or a tap on the grip — brings the list with
   * it. The close button is still the way out, because a press is a decision
   * and a drag is not.
   *
   * The live height is written to --sheet-h rather than to the panel, so the
   * rail that sits above the sheet tracks the drag with it for free.
   */
  /* The same floor the stylesheet keeps: the sheet never grows past the point
     where the chrome strip and the chip row above it are still showing. That
     strip is the way back out when a sheet is standing open.

     158 and not 110 because the find bar took a row of its own between the
     two on a phone — 40px of field and the 8px under it. --sheet-headroom in
     assets/styles.css is this number written as that sum; a drag settles on a
     height the stylesheet then draws, so the two agree or the sheet lands
     somewhere it is not drawn. */
  var SHEET_HEADROOM = 158;
  /* Below the low stop the sheet stops following the finger one for one: it
     gives a third of what it is pulled and no more than this. So a drag meets
     a floor instead of throwing the sheet off the bottom of the screen, which
     is the half of the old behaviour that looked like the page going away. */
  var SHEET_PULL = 90;
  /* And how far into that floor letting go means close. Two thirds of it,
     which at a third of the pull is 180px of real travel past the low stop —
     a pull you have to mean, rather than the end of every drag that went a
     little far. */
  var SHEET_DISMISS = 60;

  /* A breath under the band when the sheet is sitting on it, so the switch is
     not standing on the bottom edge of the screen. */
  var PEEK_AIR = 10;

  function safeInset(name) {
    var raw = getComputedStyle(document.documentElement).getPropertyValue(name);
    var n = parseFloat(raw);
    return isFinite(n) ? n : 0;
  }

  /* The stop under the low one, and 0 for every sheet that has no band to sit
     on. The band is measured rather than written down: the title wraps to a
     second line on a narrow phone, and a language that spells "List" in nine
     letters puts the chips on one of their own. The last term is the home
     indicator's inset, because the sheet's own bottom edge is the screen's. */
  function peekStop() {
    return bandIsUp()
      ? dom.panelBand.offsetHeight + PEEK_AIR + safeInset('--safe-b')
      : 0;
  }

  /* The same number handed to the stylesheet, so the stop a drag settles on
     and the height it is then drawn at cannot drift apart. */
  function measureBand() {
    var h = peekStop();
    if (h) document.body.style.setProperty('--peek-h', h + 'px');
  }

  /* The heights, and they are the stylesheet's own numbers — see the --sheet-h
     block in assets/styles.css, which has to agree with these or a drag would
     settle somewhere the CSS then moved it away from. The half stop is one
     number for all three sheets; only the full one differs, and a place's is
     taller because the reel wants a screen — it is where a place is dragged
     to rather than where it opens. `peek` is a list's alone and is 0
     everywhere else, which is what the two below read it as. */
  function sheetStops() {
    var h = window.innerHeight;
    var cap = Math.max(h - SHEET_HEADROOM - safeInset('--safe-t'), 160);
    var detail = document.body.classList.contains('panel-detail');
    return {
      peek: peekStop(),
      low: Math.min(h * .50, 470, cap),
      high: detail ? Math.min(h * .88, 780, cap) : Math.min(h * .82, 720, cap)
    };
  }

  /* Where the sheet sits while a finger is holding it there. Above the high
     stop it does not move at all; below the low one it gives way slowly, so
     the gesture has somewhere to travel without the sheet leaving — and a
     list stops dead on its band instead, because there is nothing under that
     for the gesture to be travelling towards. */
  function sheetHeightAt(px, stops) {
    if (px >= stops.low) return Math.min(px, stops.high);
    if (stops.peek) return Math.max(px, stops.peek);
    return stops.low - Math.min((stops.low - px) / 3, SHEET_PULL);
  }

  /* And what letting go there means. A sheet with a band under it is never
     let go into closing; the pull that would dismiss any other one settles on
     the band, and the close button is the way out. */
  function sheetClosing(height, stops) {
    return !stops.peek && height < stops.low - SHEET_DISMISS;
  }

  /* Where a gesture leaves the sheet, which is the same decision for the grip
     and for a swipe — they ask this rather than each reaching their own
     conclusion about the same drag. */
  function settleSheet(height, stops) {
    if (sheetClosing(height, stops)) { closePanel(); return; }
    if (stops.peek && height < (stops.peek + stops.low) / 2) { sheetPeek(); return; }
    sheetSnap(height > (stops.low + stops.high) / 2);
  }

  function sheetSnap(full) {
    document.body.classList.remove('sheet-peek');
    document.body.classList.toggle('sheet-full', !!full);
    if (dom.sheetGrip) dom.sheetGrip.setAttribute('aria-expanded', String(!!full));
    if (state.selected && state.view === 'detail') {
      var place = byId(state.selected);
      if (place) refocus(place, false);
    }
  }

  /* Sitting on the band, which only a list can do. The other side of
     sheetSnap(): that puts the sheet at one of the two heights the stylesheet
     draws, this puts it under both of them. */
  function sheetPeek() {
    document.body.classList.remove('sheet-full');
    document.body.classList.add('sheet-peek');
    if (dom.sheetGrip) dom.sheetGrip.setAttribute('aria-expanded', 'false');
  }

  function setSheetHeight(px) {
    document.body.style.setProperty('--sheet-h', Math.round(px) + 'px');
  }

  function releaseSheetHeight() {
    document.body.style.removeProperty('--sheet-h');
  }

  /* Which stop a sheet arrives at, said once for the four things that open
     one: a place, the list, the chat and an answer. The map's own list, the
     chat and an answer are made of words and want the full stop, because the
     words are what was asked for. A place wants the half one, because half of
     what was asked for is the map — selectPlace() has that argument — and so
     does somebody's list, whose pins are the map; showList() has that one. Off a phone there are no stops and the
     class only decides whether the rail is covered.

     The height written during a drag goes with it. The stops are the
     stylesheet's to draw from here on, and a leftover inline --sheet-h would
     hold the new sheet at whatever height the last gesture left. */
  function openSheetAt(full) {
    full = !!full && isNarrow();
    document.body.classList.remove('sheet-peek');
    document.body.classList.toggle('sheet-full', full);
    if (dom.sheetGrip) dom.sheetGrip.setAttribute('aria-expanded', String(full));
    releaseSheetHeight();
  }

  function wireSheet() {
    if (!dom.sheetGrip) return;
    var dragging = false;
    var startY = 0;
    var startH = 0;
    var height = 0;
    var moved = false;
    /* Measured once, when the finger lands. Nothing that decides where the
       stops are can change while one gesture is running, and reading them
       per move meant a getComputedStyle on every frame of a drag. */
    var stops = null;

    function begin(ev) {
      if (!isNarrow() || !dom.panel.classList.contains('is-open')) return;
      dragging = true;
      moved = false;
      startY = ev.clientY;
      startH = dom.panel.offsetHeight;
      height = startH;
      stops = sheetStops();
      dom.panel.classList.add('is-dragging');
      if (dom.sheetGrip.setPointerCapture) dom.sheetGrip.setPointerCapture(ev.pointerId);
    }

    function move(ev) {
      if (!dragging) return;
      var delta = startY - ev.clientY;
      if (Math.abs(delta) > 4) moved = true;
      height = sheetHeightAt(startH + delta, stops);
      setSheetHeight(height);
      ev.preventDefault();
    }

    function end() {
      if (!dragging) return;
      dragging = false;
      dom.panel.classList.remove('is-dragging');
      releaseSheetHeight();

      if (!moved) { toggle(); return; }
      settleSheet(height, stops);
    }

    /* A tap swaps the two heights, and from the band it means the one thing a
       tap there can mean: give the list back. It goes to the full stop rather
       than the half one because that is where the list was before the drag. */
    function toggle() {
      if (document.body.classList.contains('sheet-peek')) { sheetSnap(true); return; }
      sheetSnap(!document.body.classList.contains('sheet-full'));
    }

    dom.sheetGrip.addEventListener('pointerdown', begin);
    dom.sheetGrip.addEventListener('pointermove', move);
    dom.sheetGrip.addEventListener('pointerup', end);
    dom.sheetGrip.addEventListener('pointercancel', end);
    dom.sheetGrip.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
        ev.preventDefault();
        toggle();
      }
    });

    /* A field takes the sheet up with it. The keyboard comes off the sheet's
       own height — see --kbd — so at the half stop the search box and the
       chat's would both end up as a strip of paper above the keys, with the
       thing being typed into somewhere under them. Focus is the moment a
       field says it is about to be typed in, so it is the moment to put the
       room back. */
    dom.panel.addEventListener('focusin', function (ev) {
      if (!isNarrow() || document.body.classList.contains('sheet-full')) return;
      if (!ev.target.closest || !ev.target.closest('input, textarea')) return;
      sheetSnap(true);
    });

    wireSheetSwipe();
    wireResultSwipe();
  }

  /* Swiping the sheet down pulls it to its low stop, and past that closes it,
   * from anywhere in it rather than from the 26px of grip at the top. The grip
   * is a small target on a screen the sheet is covering, and a swipe down is
   * what a hand tries first. It lands on the same stops the grip does, because
   * both ask sheetHeightAt() where the sheet goes.
   *
   * It arms only at the very top of the sheet's own scroll and only on a
   * downward move, so scrolling the list still scrolls the list: the first
   * touchmove decides which of the two this is, and the browser is only told
   * to keep its hands off once the sheet is the answer. Non-passive, because
   * preventDefault on that first move is the whole mechanism.
   */
  function wireSheetSwipe() {
    var scroll = dom.panelScroll;
    if (!scroll) return;
    var armed = false;
    var active = false;
    var startX = 0;
    var startY = 0;
    var startH = 0;
    var height = 0;
    var stops = null;

    function ignore(node) {
      if (!node || !node.closest) return false;
      /* An embed handles its own gestures. A text field only wants its own
         while it is the one being typed in — a swipe that starts on the
         search box before you have touched it is a swipe like any other. */
      if (node.closest('iframe')) return true;
      var field = node.closest('input, textarea');
      return !!field && field === document.activeElement;
    }

    scroll.addEventListener('touchstart', function (ev) {
      armed = false;
      if (!isNarrow() || !dom.panel.classList.contains('is-open')) return;
      if (ev.touches.length !== 1 || ignore(ev.target)) return;
      armed = scroll.scrollTop <= 0;
      active = false;
      startX = ev.touches[0].clientX;
      startY = ev.touches[0].clientY;
      startH = dom.panel.offsetHeight;
      height = startH;
      stops = sheetStops();
    }, { passive: true });

    scroll.addEventListener('touchmove', function (ev) {
      if (!armed || ev.touches.length !== 1) return;
      var dy = ev.touches[0].clientY - startY;
      if (!active) {
        /* Sideways is never the sheet's: on the card of a result it is the
           step to the next one — wireResultSwipe() — and a thumb going left
           drifts down a few pixels often enough to have closed the sheet
           under it instead. */
        var dx = ev.touches[0].clientX - startX;
        if (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy)) { armed = false; return; }
        if (dy < 9) {
          if (dy < -3) armed = false;   /* they are scrolling, not dismissing */
          return;
        }
        active = true;
        dom.panel.classList.add('is-dragging');
      }
      height = sheetHeightAt(startH - dy, stops);
      setSheetHeight(height);
      if (ev.cancelable) ev.preventDefault();
    }, { passive: false });

    function release() {
      if (!armed) return;
      armed = false;
      if (!active) return;
      active = false;
      dom.panel.classList.remove('is-dragging');
      releaseSheetHeight();
      settleSheet(height, stops);
    }

    scroll.addEventListener('touchend', release);
    scroll.addEventListener('touchcancel', release);
  }

  /* Nothing above the chips drags the map. That strip is chrome, and the map
   * shows through the gaps in it: between the card and the buttons, around
   * the chips, along the edges. A thumb aimed at a chip lands a few pixels
   * off often enough that the whole city used to come with it.
   *
   * Only the drag is turned off, not the events, so everything in the strip
   * still does its job: the handle still opens Instagram, the switcher still
   * changes language, the chips still scroll, and a pin that happens to be up
   * there still opens when you tap it. Leaflet binds its own drag to
   * touchstart and mousedown on the map container, so disabling the handler
   * from a capture listener on the document unbinds them before the event
   * ever gets that far. It goes back on when the finger lifts.
   */
  function wireTopGuard() {
    var held = false;

    function above(y) {
      if (!dom.filterBar || !map || !map.dragging) return false;
      return y <= dom.filterBar.getBoundingClientRect().bottom;
    }

    function hold(ev) {
      if (held) return;
      var y = ev.touches && ev.touches.length ? ev.touches[0].clientY : ev.clientY;
      if (typeof y !== 'number' || !above(y)) return;
      held = true;
      map.dragging.disable();
    }

    function release() {
      if (!held) return;
      held = false;
      if (map && map.dragging) map.dragging.enable();
    }

    /* pointerdown covers everything modern and fires before the compatibility
       events; the other two are there for anything that only sends those. */
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (type) {
      document.addEventListener(type, hold, true);
    });
    ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup'].forEach(function (type) {
      document.addEventListener(type, release, true);
    });
  }

  /* -------------------------------------------- what covers the bottom edge
   * Two things stand over the foot of this page and neither of them is in the
   * layout: the soft keyboard, and the browser's own bar.
   *
   * iOS shrinks the visual viewport when the keyboard comes up but leaves the
   * layout viewport — and with it anything position:fixed — exactly where it
   * was, so a bottom sheet keeps its full height and the bottom of it, along
   * with the field being typed into, ends up behind the keys. Worse, Safari
   * then scrolls the layout viewport to try to reveal the field, which drags
   * the whole sheet off the top of the screen.
   *
   * The toolbar is the quiet half of the same problem. It is there the whole
   * time, the layout viewport runs on behind it, and `window.innerHeight`
   * counts the strip it is standing over as room — so a full-height overlay
   * with something anchored to its own bottom edge puts that thing under the
   * bar. Nothing on the page notices, because a fixed element is exactly as
   * tall as it asked to be.
   *
   * Both are one subtraction with a threshold telling them apart. So measure
   * what is covered, hand each number to the stylesheet under its own name,
   * and put the page scroll back where it belongs. Android resizes the layout
   * viewport itself and the measurement comes out at zero, which is the right
   * answer there. A browser without visualViewport keeps the behaviour it had.
   */
  /* Anything standing over more of the bottom than this is the keyboard. A
     browser's bar is tall enough to hide a button and nothing like this tall. */
  var BROWSER_BAR_MAX = 90;

  /* What is covering the bottom of the layout viewport right now, in pixels,
     and 0 in a browser that cannot say. */
  function viewportCovered() {
    var vv = window.visualViewport;
    if (!vv) return 0;
    /* A page the browser has zoomed in on shrinks the visual viewport in
       exactly the way a keyboard does, and the measurement below cannot
       tell the two apart: pinched to 2x, half the window reads as covered,
       so the sheet would fold itself up around a keyboard that is not
       there and then scroll the page out from under the fingers doing the
       pinching. A scale that is not 1 is a zoom, not a keyboard — the
       fields on this page are set at 16px precisely so that focusing one
       never zooms. */
    if (vv.scale && Math.abs(vv.scale - 1) > .01) return 0;
    var covered = window.innerHeight - vv.height - vv.offsetTop;
    return covered > 0 ? Math.round(covered) : 0;
  }

  /* The two numbers the stylesheet lays out against, so it does not have to
     trust a viewport unit. --vph is the window, which is what the sheet is
     sized against and what its drag stops read, so the two can never disagree
     about how tall the sheet is allowed to be; --browser-b is the strip of it
     the browser's bar is standing over, which is what the story viewer keeps
     its caption and its link out of. Hands back what it measured, so the
     keyboard below reads the window once and answers both questions from it. */
  function syncViewportHeight() {
    var css = document.documentElement.style;
    var covered = viewportCovered();
    css.setProperty('--vph', window.innerHeight + 'px');
    css.setProperty('--browser-b', (covered > BROWSER_BAR_MAX ? 0 : covered) + 'px');
    return covered;
  }

  function wireKeyboard() {
    syncViewportHeight();
    window.addEventListener('resize', syncViewportHeight);
    window.addEventListener('orientationchange', syncViewportHeight);

    var vv = window.visualViewport;
    if (!vv) return;

    function sync() {
      /* The bar can slide away as well as arrive, and neither move is a
         window resize, so the heights are re-measured here too. */
      var covered = syncViewportHeight();
      /* Only a keyboard, not a URL bar sliding away. */
      var kbd = covered > BROWSER_BAR_MAX ? covered : 0;
      document.documentElement.style.setProperty('--kbd', kbd + 'px');
      if (kbd && window.pageYOffset) window.scrollTo(0, 0);
    }

    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    sync();
  }

  /* ----------------------------------------------------------------- panel */

  function openPanel() {
    /* The panel is the map's, so anything that opens it has left Discover. */
    leaveDiscover();
    dom.panel.classList.add('is-open');
    dom.panel.removeAttribute('inert');
    document.body.classList.add('panel-open');
    dom.btnList.setAttribute('aria-expanded', 'true');
    /* The rail turns into a row along the top of the sheet here, and a pill
       still wearing its label would push the buttons after it off the side of
       the screen. Whatever it was saying, it has been read. */
    closeHints();
  }

  /* Back to the list and down onto its band, which is where every way of
     closing the panel lands while a list is the map's mode. Whatever was open
     goes with it — a place, or the chat and its thread — because this is a
     close that has somewhere to land rather than a step back through them. */
  function restOnBand() {
    var was = state.selected;
    /* The same end a closed chat comes to, for the same reason — an answer's
       pins with nobody reading the answer is a map narrowed to a question
       nobody can see. showList() below drops the answer itself. */
    if (state.view === 'ask') state.asks = [];
    /* The place stays marked on the map, exactly as it does when the panel
       closes: shutting a write-up is not losing interest in the place, it is
       usually the moment you want to see where it is. */
    if (was) state.marked = was;
    showList(false);
    sheetPeek();
    /* And the map settles on it. The sheet was over half the screen and the
       pin was parked to one side of what was left; with the sheet down to the
       band there is room for it in the middle. */
    if (was) {
      var seen = byId(was);
      if (seen) focusOn(seen, true);
    }
  }

  /* Where every close lands on a desktop: back on the places column, with the
     place still marked on the map. The mirror of restOnBand() on a phone, and
     shorter than it for one reason — there is no sheet to resize and no strip
     of map to hand back, because the column keeping its place is the whole
     point of the arrangement. The map is left exactly where it is for the same
     reason a place opening does not move it: what the second column was
     covering is map that was already spare. */
  function restOnList() {
    var was = state.selected;
    if (state.view === 'ask') state.asks = [];
    if (was) state.marked = was;
    showList(false, { keepList: true });
  }

  /* A list is a mode, and on a phone the sheet is the only thing on screen
     that says which one. So while a list is open the panel does not close:
     the cross, Escape, Places and a pull past the stops all leave it sitting
     on the band, with the list's name and the switch to its own page on it.
     Being rid of it is leaving the list — any chip, or the name in the
     corner — which hands back a map nothing is narrowing and a panel that
     closes like any other. A desktop never takes this road at all — the
     panel there is a column that slides off the side, with no band to sit on
     and a whole map still showing behind it. */
  function closePanel(opts) {
    if (!dom.panel.classList.contains('is-open')) return;
    /* A place a list's own row opened goes back to the list, at its half
       stop and scrolled to that row, on a phone as on a desktop: the visitor
       was reading down the list when they pressed it, and closing the place
       is going back to where they were rather than down to the band. Back
       reaches here too, through wireHistory(). See openFromRow(). */
    var row = state.fromRow;
    if (row && state.list && state.view === 'detail' && state.selected === row) {
      state.fromRow = null;
      state.selected = null;
      lastReelKey = null;
      standOn(byId(row));
      return;
    }
    if (state.list && isNarrow()) { restOnBand(); return; }
    /* Above 860px the places column does not close, so a cross is never about
       the panel — it is about whatever opened in front of the list, and what
       it hands back is the list. The same end restOnBand() reaches on a phone
       sitting on a list's name, by the same reasoning: a close wants somewhere
       to land, and here there always is somewhere. */
    if (listIsFixed()) { restOnList(); return; }
    /* A place opened out of an answer closes back into the chat, the way
       one opened under a list lands on the band: the conversation is what
       the visitor is in the middle of, and the map stays narrowed to its
       answer. It used to close to the map with the panel shut, and from a
       phone that read as the chat having gone — the thread was there behind
       the bubble, but nothing said so. */
    if (state.view === 'detail' && state.answer) {
      lastReelKey = null;
      openAsk({ keyboard: false });
      if (!opts || opts.history !== false) syncUrl();
      TTBTrack.seen();
      return;
    }
    var was = state.selected;
    /* Closing the chat is the end of the conversation, not a pause in it:
       the thread goes and the map comes back — an answer's pins with nobody
       reading the answer would be a map narrowed to a question nobody can
       see. The next press of the speech bubble starts again from the site's
       first question. */
    if (state.view === 'ask') {
      state.asks = [];
      forgetAnswer({ redraw: false });
    }
    dom.panel.classList.remove('is-open');
    dom.panel.setAttribute('inert', '');
    document.body.classList.remove('panel-open', 'sheet-full', 'sheet-peek');
    if (dom.sheetGrip) dom.sheetGrip.setAttribute('aria-expanded', 'false');
    releaseSheetHeight();
    lastSheetKey = null;
    dom.btnList.setAttribute('aria-expanded', 'false');

    state.selected = null;
    /* The place stays marked on the map. Shutting the write-up is not losing
       interest in the place — it is usually the moment you want to see where
       it is — so the pin keeps its name, its halo and its size, and the map
       goes on answering the question the panel raised. */
    if (was) state.marked = was;
    state.view = 'list';
    lastReelKey = null;
    renderPanel();          /* leave the crawlable list in the markup */
    paintMarkers();
    if (!opts || opts.history !== false) syncUrl();
    TTBTrack.seen();

    /* The panel was covering half the map, so the pin it was about was parked
       off to one side. With the panel gone, settle the map on it: closing a
       place leaves you looking at where it is, which is the only reason the
       map is underneath in the first place. And it comes in while it is at
       it — a lit pin in the middle of the whole city is not where it is. */
    if (was) {
      var seen = byId(was);
      if (seen) focusOn(seen, true);
    }

    var back = state.lastFocus;
    state.lastFocus = null;
    if (back && document.contains(back) && typeof back.focus === 'function') back.focus();

    /* The map is finally the thing on screen. If the rail owed an
       introduction, this is the first moment it has room to make it. */
    if (introPending) introduceRail();
  }

  function selectPlace(id, opts) {
    opts = opts || {};
    var place = byId(id);
    if (!place) return;
    if (!state.lastFocus) state.lastFocus = document.activeElement;

    var fresh = !state.selected;
    /* Any other place is an ordinary open, and closes the ordinary way. */
    if (id !== state.fromRow) state.fromRow = null;
    state.cameFrom = opts.cameFrom || null;
    state.selected = id;
    /* One mark at a time: opening a place takes it from whatever held it. */
    state.marked = id;
    state.view = 'detail';
    renderPanel({ keepList: true });
    openPanel();
    /* Half the screen on a phone, and the map keeps the other half. Opening a
       place asks two things at once — what is this, and where is it — and a
       sheet standing over the whole screen answers only the first: the pin it
       is about gets crushed into the 110px strip along the top, under the
       brand card, which is not a map anybody can read. It is the strip
       Surprise me was given the low stop to get out of, and a place you
       tapped yourself is no better off in it.

       It opened at its full stop for a version, on the reasoning that a name
       you tapped is a request for the page belonging to it. It is — and the
       name, the price and the opening of the write-up are what the half stop
       already shows. What the full one bought over that was the reel, and it
       bought it by taking the map away. So the grip is the bargain instead:
       drag it up for the reel and the rest of the write-up, down to put the
       place away, and the rail stays on screen the whole time, which a full
       sheet hides. */
    openSheetAt(false);
    if (opts.history !== false) syncUrl(fresh);

    paintMarkers();
    /* And the map carries the place into the strip that is still showing.
       focusOn measures whatever the panel is covering — the bottom of a phone,
       the right of a desktop, one column or two — and puts the pin in the
       middle of what is left, so opening a place never leaves the pin it is
       about underneath the thing that opened.

       It held still up here for a version, on the reasoning that the second
       column covers city the fit had already given up. It does, but the pin
       you pressed is not spare city: with a place open the panel is more than
       half the window, and the answer to "where is this" was as often as not
       behind it. It glides rather than jumps — travelTo — which is what makes
       a map that moves under you readable rather than startling. */
    refocus(place, !!opts.fly, opts.withHere);

    dom.panelScroll.scrollTop = 0;
    /* The place's own column on a desktop, where the scroll lives now. The
       element outlives the write-up inside it, so a second place opened after
       a long scroll through the first would start halfway down. */
    dom.detail.scrollTop = 0;
    var heading = dom.detail.querySelector('.place-name');
    if (heading) heading.focus();

    TTBTrack.view(place.name);
    countPress('place', place.id);
    /* What the card of one of Google's places draws that the place did not
       arrive with, fetched the first time it is opened — see dressFound(). */
    if (place.google) dressFound(place);
  }

  function showList(focus, opts) {
    if (!state.lastFocus) state.lastFocus = document.activeElement;
    /* Asking for the list is asking for the map: the same door out of an
       answer that a chip is. The thread keeps what was asked. */
    forgetAnswer({ redraw: false });
    state.selected = null;
    state.view = 'list';
    renderPanel(opts);
    openPanel();
    /* At the full stop on a phone, the way the chat opens: asking for the
       map's own places is asking for the names, and the half stop is what the
       grip and a swipe are for once you have them.

       Somebody's list is the other way round. A list is a mode — the map is cut down to its
       pins — and at the full stop those pins were squeezed into the strip
       along the top, under the brand card and the rail, where a list of ten
       read as a sheet of text with no map at all. At the half stop the pins
       stand in the half above it and the first rows are still under them; a
       place a list's own row opened closes there too (standOn()). */
    openSheetAt(!state.list);
    paintMarkers();
    syncUrl();
    dom.panelScroll.scrollTop = 0;
    if (focus) {
      /* The band, when a list is the mode; the first group heading in the body
         when it is not. Whichever of the two is carrying the panel's name. */
      var heading = dom.panel.querySelector('#panel-list-title');
      if (heading) heading.focus();
    }
  }

  /* Arriving from a row on a list's own page — `?list=<id>&at=<place>`, which
     placeHref() in assets/lists.js builds for every row on that page, and
     which .lists-open stretches across the whole of the row rather than the
     name along the top of it.

     The press was on a place, so the place is what opens: its write-up, the
     way ?spot= opens it, with the list's pins still on the map around it. It
     used to stop a step short — the list at its half stop with the row lit
     and the write-up one more press away — and that read as the press having
     opened the list rather than the place anybody had pressed.

     The list is still under it, and closing the place is how it comes back:
     closePanel() sees fromRow and hands over to standOn(), which is the list
     at its half stop, scrolled to this row and with the pin lit. The cross,
     Escape and Back all get there, so Back from the place is the list and a
     second Back is the list's own page. */
  function openFromRow(place) {
    state.fromRow = place.id;
    selectPlace(place.id, { fly: true });
  }

  /* The list, standing on one of its places: the list at its half stop, its
     rows scrolled to that place's, and the place lit on the map between the
     two. Where a place a row opened closes to — see openFromRow().

     The frame is the list's rather than the place's — focusOn() is told not
     to zoom, so the map keeps the fit that holds all of these pins and only
     centres on this one. Somebody who has just shut a write-up is back to
     reading the list, and a single pin on a street is not a list. */
  function standOn(place) {
    /* Lit, named and haloed, the way the place you last had open is: nothing
       is open here, so this is the mark rather than the selection. */
    state.marked = place.id;
    showList(false);
    fitToPins({ clearPanel: true });
    focusOn(place, false);
    showRow(place.id);
  }

  /* The breath over a row that was scrolled to, so it arrives sitting in its
     list rather than jammed against whatever is stuck above it. */
  var ROW_AIR = 12;

  /* Put one row where it can be seen. A list runs to fifty places and a sheet
     at half height shows four of them, so the row the map is standing on is
     scrolled to rather than left to be scrolled for.

     Measured against the scroller rather than left to scrollIntoView(), which
     also scrolls whatever else it decides is scrollable on the way up — and
     what is over this one is a sheet fixed to the bottom of the window.

     The search field is stuck to the top of that scroller, so the top of it is
     not the top of what can be seen: a row scrolled to its own offset lands
     behind the field. That height is measured rather than written down here,
     the way the band's is — `--search-h` is the stylesheet's name for the same
     number, and it is what the group headings stick under. */
  function showRow(id) {
    var scroll = dom.panelScroll;
    var stuck = dom.list.querySelector('.search');
    var rows = dom.listBody.querySelectorAll('.list-row');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].getAttribute('data-id') !== id) continue;
      var top = rows[i].getBoundingClientRect().top -
                scroll.getBoundingClientRect().top + scroll.scrollTop;
      scroll.scrollTop = Math.max(top - (stuck ? stuck.offsetHeight : 0) - ROW_AIR, 0);
      return;
    }
  }

  /* Which row the open place is, marked in a list that is standing beside it.
     Only a class, on rows that are already drawn: the list is what the visitor
     was reading and rebuilding it to move one highlight would scroll it back
     to the top. Cleared by renderList() drawing fresh rows, so nothing has to
     unmark on the way out.

     With no column beside it there is nothing to mark — a list and a place are
     never on screen together under 1200px — so the caller asks first. */
  function markOpenRow() {
    var rows = dom.listBody.querySelectorAll('.list-row');
    for (var i = 0; i < rows.length; i++) {
      rows[i].classList.toggle('is-open', rows[i].getAttribute('data-id') === state.selected);
    }
  }

  /* Whether the panel is wearing a list's name above its scroll — which is
     every time a list is the map's mode and the list is on screen. Two things
     read it that would otherwise each have to work it out again: who carries
     #panel-list-title, and whether the sheet has a stop under its low one.

     "On screen" is the part that had to grow, and listOnScreen() is where it
     went. It used to mean the panel was showing the list rather than one place
     or the chat, which was the same sentence while there was one column to
     show them in. Above 1200px the list stands beside whatever opened, so the
     name of the list the map is narrowed to has to stand over it — the band is
     the only thing on the page saying which list you are in, and a place
     opening is not leaving it. */
  function bandIsUp() {
    return !!state.list && listOnScreen();
  }

  function renderBand() {
    var up = bandIsUp();
    clear(dom.panelBand);
    /* The attribute is the state: the stylesheet reads it off the band itself
       rather than off a class on the body, so there is nothing to keep in
       step with it. */
    dom.panelBand.hidden = !up;
    if (!up) {
      document.body.style.setProperty('--band-h', '0px');
      /* Nothing to sit on, so nothing is sitting on it. The class only: what
         the grip says about itself belongs to whichever view is opening, and
         openSheetAt() says it for all four. */
      document.body.classList.remove('sheet-peek');
      return;
    }
    dom.panelBand.appendChild(listBand());
    measureBand();
    /* How far down the band pushes everything under it. The band sits above
       the scroller, so with two columns it pushes the place's card down as
       well as the list's — and the close and the mark, which are placed
       against the panel rather than against the card they belong to, would be
       left floating over the map above it. They are offset by this instead.
       Measured after it is filled, because a long title wraps. */
    document.body.style.setProperty('--band-h', dom.panelBand.offsetHeight + 'px');
  }

  /* Whether the last render left the list on screen. What it is for is the
     one thing this arrangement exists to protect: a list that keeps its place.
     renderList() builds seventy-six rows and puts the scroller back at the
     top, which is the right answer when the language or a chip has changed and
     exactly the wrong one when all that happened is that a place opened beside
     it. So the two transitions that must not disturb it — opening a place and
     closing one — ask for keepList, and they get it only when the list was
     already standing. Everything else redraws as it always did. */
  var lastListUp = false;

  /* Whether the list is on screen as things stand: alone, or standing beside
     whatever opened in front of it. Asked rather than remembered, because both
     things that read it — renderPanel below and bandIsUp above it — are asking
     about the render they are in the middle of, and a flag left over from the
     last one answers for a layout that has already gone. */
  function listOnScreen() {
    var busy = (state.view === 'detail' && state.selected) || state.view === 'ask';
    return !busy || (pairFits() && !isNarrow());
  }

  function renderPanel(opts) {
    document.body.classList.toggle('panel-detail', state.view === 'detail' && !!state.selected);
    if (routeFor && (state.view !== 'detail' || state.selected !== routeFor)) clearRoute();
    paintWalkOn();
    paintSave();
    /* Beside the mark, and painted with it: both turn on which place is open,
       and the label is a string that moves with the language. */
    paintShare();
    paintDirections();
    renderBand();
    var detail = state.view === 'detail' && state.selected;
    var asking = state.view === 'ask';
    /* The tab says which place is open, the way a list's tab says which list
       — the same suffix assets/lists.js writes — and goes back to the site's
       own title when nothing is. It is also what functions/index.js wrote
       into the head for a ?spot= address, so a crawler that runs the script
       finds the title it was served rather than a second one. */
    document.title = detail
      ? byId(state.selected).name + ' | Tallinn Tastebuds'
      : t('documentTitle');
    /* The scroller lays the chat out as a column so the field can hold the
       bottom — see .ask in assets/styles.css — and only the chat. */
    document.body.classList.toggle('panel-ask', asking);
    /* Whether the list is standing beside whatever is open rather than
       underneath it. Both columns are drawn at once then, and the list is the
       one that must not be rebuilt: it is what the visitor was reading a
       moment ago, and a redraw would put it back at the top and lose the row
       they had their eye on. So it is rendered when it has nothing next to it,
       or when it has nothing in it yet, and lit rather than rebuilt after
       that. */
    var listUp = listOnScreen();
    if (detail) renderDetail(byId(state.selected)); else clear(dom.detail);
    /* The arrows through the find bar's results, over whichever card is
       open — a write-up or a stand-in's short one alike. */
    var steps = detail && resultStepper();
    if (steps) dom.detail.insertBefore(steps, dom.detail.firstChild);
    if (asking) renderAsk();
    var keep = opts && opts.keepList && lastListUp && dom.listBody.firstChild;
    if (listUp && !keep) renderList();
    if (listUp) markOpenRow();
    lastListUp = listUp;
    dom.detail.hidden = !detail;
    dom.ask.hidden = !asking;
    dom.list.hidden = !listUp;
    dom.panel.setAttribute('aria-labelledby',
      detail ? 'panel-title' : asking ? 'panel-ask-title' : 'panel-list-title');
  }

  /* ------------------------------------------------------------ price gauge
   * Four slots, always four. The filled ones carry the accent, the rest are
   * ghosted in the hairline colour. It is the only gauge on the site.
   *
   * A band can land on a half step — 2.5 sits between the cheap end and the
   * middle — so a slot has three states, not two: full, half, empty. The half
   * slot is one euro sign in hairline with a second one stacked on top of it,
   * clipped to its left half in the accent, which keeps the glyph itself
   * whole where a gradient fill would lean on background-clip: text.
   */
  function priceGauge(n) {
    var wrap = el('span', {
      className: 'price',
      role: 'img',
      'aria-label': t('priceOf', { n: formatDecimal(n) })
    });
    for (var i = 1; i <= 4; i++) {
      /* How much of this slot the band fills: 1 or more is a full sign, half
         a slot is a half sign, at or below zero is an empty socket. */
      var fill = n - i + 1;
      if (fill >= 1) {
        wrap.appendChild(el('i', { className: 'on', textContent: '€' }));
      } else if (fill >= 0.5) {
        wrap.appendChild(el('i', { className: 'half', textContent: '€' }, [
          el('b', { 'aria-hidden': 'true', textContent: '€' })
        ]));
      } else {
        wrap.appendChild(el('i', { textContent: '€' }));
      }
    }
    return wrap;
  }

  /* A number as this language writes it, with the decimal mark its readers
     use: Estonian gets "2,5" where English gets "2.5".

     How many decimals is the caller's, because the two things asking want
     different answers. The price band reads out loud as a band — whole where
     it is whole, and half a step where it is one — so it asks for neither and
     gets that. A score is always written to one place, because "5" and "5.0"
     are the same number and only one of them reads as a rating. */
  function formatDecimal(n, digits) {
    if (typeof n !== 'number' || !isFinite(n)) return String(n);
    if (typeof digits !== 'number') digits = n % 1 === 0 ? 0 : 1;
    try {
      return n.toLocaleString(state.lang, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      });
    } catch (e) {
      return n.toFixed(digits);
    }
  }

  /* A tel: link is what makes this dial rather than navigate: a phone hands it
     to the dialler with the number already typed in, and a desktop passes it to
     whichever calling app is registered. That is also why it never opens a new
     tab — there is no page to open. */
  /* Directions to a place, as the place rather than as a point.
   *
   * For a long time this sent Google the latitude and longitude alone, and
   * Google did exactly that: it routed to a pin on a pavement, with no name on
   * it, no photographs and no "open until" — the door was there but the
   * place was not, and somebody who had just read a write-up arrived on a
   * page that did not know which restaurant it was. Google's documented way
   * of asking for the place is `destination_place_id`, the same key
   * assets/venues.js hands over from the directory, and when the key is
   * known that is what goes. Beside it goes the name, never the coordinates:
   * the first version of this sent the pair with the key next to it, and
   * Google Maps on a phone drew the route to "Dropped pin" all the same — it
   * labels the destination by what the destination string says, and reads
   * the key only to pick which listing the name means. Google's own example
   * is a name plus a key, and that is the shape this sends.
   *
   * The key is known in two shapes. A stand-in off the export is filed under
   * it — `place.google` says so, and its id is the key. A place of mine is
   * not: its key arrives with the rest of Google's block, asked for when the
   * panel opens (googleBlock() below), so renderPlace() draws the button
   * with whatever the cache already holds and fillGoogle() rewrites the href
   * once the row lands. Until then, and for the dozen places Google does
   * not list at all, the name and the street go instead of the coordinates:
   * Google finds the listing from those where a pair of numbers would only
   * ever find the pavement. A place with no address and no key — a
   * hand-typed one from a list, pinned by hand — falls back to the pin,
   * which is all it has. */
  function directionsUrl(place, key) {
    var dest = place.address ? place.name + ', ' + place.address
      : key ? place.name
      : place.lat + ',' + place.lng;
    return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest) +
      (key ? '&destination_place_id=' + encodeURIComponent(key) : '');
  }

  /* The button under the name. Still a real link to Google's route, and a
     plain press draws the way on our own map first, exactly as the arrow in
     the top strip does — ourWayFirst(). It went straight to Google for as
     long as the arrow did not, so the same word did two things on one
     panel. */
  function directionsButton(place, key) {
    var link = TTBTrack.click(el('a', {
      className: 'link-btn is-primary',
      'data-directions': true,
      href: directionsUrl(place, key),
      target: '_blank',
      rel: 'noopener',
      textContent: t('directions')
    }), 'directions', { place: place.name });
    link.addEventListener('click', function (ev) { ourWayFirst(ev, place); });
    return link;
  }

  /* Our map first, for both Directions links on a place. A modified click is
     somebody asking for the link itself, and it is left to be one. */
  function ourWayFirst(ev, place) {
    if (!place || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return;
    ev.preventDefault();
    showRoute(place);
  }

  function callButton(place) {
    var link = el('a', {
      className: 'link-btn call-btn',
      href: telHref(place.phone),
      'aria-label': t('call') + ' ' + place.name + ', ' + place.phone
    }, [
      el('span', {
        className: 'call-icon',
        html: '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5.2 1.6c.4 0 .8.3.9.7l.8 2.4c.1.4 0 .8-.3 1l-1.1.9c.8 1.7 2.2 3.1 3.9 3.9l.9-1.1c.2-.3.6-.4 1-.3l2.4.8c.4.1.7.5.7.9v2.3c0 .6-.5 1.1-1.1 1C7.6 14.5 1.5 8.4 1.1 1.7c0-.6.4-1.1 1-1.1h3.1z"/></svg>'
      }),
      el('span', { textContent: t('call') })
    ]);
    link.addEventListener('click', function () {
      TTBTrack.event('call_place', { place: place.name });
    });
    return link;
  }

  /* The button leaves the map for deal.html, which is where the code and the
     QR are made. Deliberately a link rather than a panel that opens in place:
     what the guest holds up at the till should be a page of its own, with an
     address they can reopen, not a state this one happens to be in.

     A discount is for members — functions/api/pass.js says why — and the map
     knows who is signed in where the pass page has to ask. So signed out the
     button opens the sign-in sheet instead, with the pass page's address as
     the place to go afterwards: signing in lands on the pass rather than back
     here. The offer above it is shown either way; it is what somebody is
     deciding on, and it is on the row and the pill already. Until
     /api/v1/account has answered there is no knowing which button this is, and
     it is the plain one; the pass page asks again and offers the same sheet,
     one hop later. */
  function dealBlock(place, deal) {
    var offer = window.TTBPass.offerText(deal, state.lang);
    var rolled = !!window.TTBPass.rates(deal);
    var signIn = state.account.ready && !state.account.user;
    var passHref = 'deal.html?r=' + encodeURIComponent(place.id);
    var open;
    if (signIn) {
      open = el('button', {
        type: 'button',
        className: 'link-btn is-primary',
        textContent: t(rolled ? 'dealRollSignIn' : 'dealSignIn')
      });
      open.addEventListener('click', function () {
        TTBTrack.event('deal_signin', { place: place.name });
        accountThen = passHref;
        openAccount('in', '', 'deal');
      });
    } else {
      open = el('a', { className: 'link-btn is-primary', href: passHref, textContent: t('passGet') });
      open.addEventListener('click', function () {
        TTBTrack.event('deal_open', { place: place.name });
      });
    }

    /* What the line under the offer says, and whether there is one: a rolled
       deal always explains itself, because a run of rates is not something
       anybody has met before — the rate is drawn on the way in and holds for
       the hour. A fixed one has nothing to explain until it is asking for a
       sign-in, and then it says that much. A student rate is a line of its
       own under the offer, in the deal's words, whoever is reading. */
    var note = rolled ? (signIn ? 'dealRollMembers' : 'dealRollHint') : (signIn ? 'dealMembers' : '');

    return el('div', { className: 'deal-block' }, [
      offer ? el('p', { className: 'deal-offer', textContent: offer }) : null,
      deal.student ? el('p', { className: 'muted-note', textContent: window.TTBPass.textFor(deal.student.offer, state.lang) }) : null,
      note ? el('p', { className: 'muted-note', textContent: t(note) }) : null,
      open
    ]);
  }

  /* The offer, small enough to read at a glance in a list row. The number is
     taken from the line the deal already carries in the reader's language
     rather than written a second time in the data, and the whole match
     travels rather than the digits, because Turkish puts the sign in front:
     "%15 indirim". A deal with a roll has a run in that line rather than a
     number, "5–25%", and the run travels the same way. An offer with no
     percentage in it — a free coffee, a second pizza — falls back to the
     word the filter chip uses, which is the honest thing a badge can say
     when there is no number to show. */
  function dealMark(deal) {
    var offer = window.TTBPass.offerText(deal, state.lang);
    var found = /%\s*\d+(?:[.,]\d+)?(?:–\d+(?:[.,]\d+)?)?|\d+(?:[.,]\d+)?(?:–\d+(?:[.,]\d+)?)?\s*%/.exec(offer);
    return el('span', {
      className: 'deal-mark',
      textContent: found ? '−' + found[0].replace(/\s+/g, '') : t('filterDiscount')
    });
  }

  function section(labelKey, body) {
    return el('div', { className: 'section' }, [
      el('p', { className: 'eyebrow', textContent: t(labelKey) }),
      body
    ]);
  }

  function plainSection(kids) {
    return el('div', { className: 'section' }, kids);
  }

  /* ---------------------------------------------------------------- detail */

  /* A place on somebody's list that I have never eaten at.
   *
   * There is no write-up, no reel and no photographs, because being on the map
   * is the verdict and this place is not on it. What there is: the name,
   * whatever its owner said about it, and — when the place came off the Google
   * export rather than out of somebody's typing — what Google holds about it.
   * That last part is a block of its own led by the words "According to
   * Google", because the alternative is a card drawing somebody else's
   * description in my accent, which would be borrowing the verdict this whole
   * site is.
   *
   * Google's half includes the score, which is the one number out of five
   * anywhere on this site. It is allowed here and nowhere else for the same
   * reason the rest of the block is: it is Google's number, on Google's place,
   * with Google's name in front of it. No place on my map carries one, nothing
   * sorts by one except under Google's own name — the directory, and the five
   * lists the `google` account holds — and the attribution is not decoration:
   * it is the whole of what makes the number honest.
   *
   * It is also the one panel on this site showing text somebody else wrote, so
   * it says whose list it came off. */
  function renderListOnly(place) {
    dom.detail.className = 'is-from-list';

    /* A place I have not written up can still give members something off,
       filed in deals.json under Google's key — see "A discount at a place
       that is not on the map" in the README. It says so the way a place of
       mine does: the pill in the head, and the offer with its button. */
    var deal = liveDealFor(place);

    dom.detail.appendChild(el('div', { className: 'place-head' }, [
      /* A venue the find bar brought in that Google calls temporarily
         closed: the flag a place of mine wears, in Google's words. No note
         under it — that one is about a write-up, and there is none. */
      place.closed
        ? el('div', { className: 'closed-flag' }, [
            el('span', { className: 'shut-glyph', 'aria-hidden': 'true', html: SHUT_GLYPH }),
            el('span', { textContent: shutWord(place) })
          ])
        : null,
      el('h2', {
        className: 'place-name',
        id: 'panel-title',
        tabindex: '-1',
        textContent: place.name
      }),
      deal ? el('div', { className: 'head-meta' }, [dealMark(deal)]) : null
    ]));

    var note = standInNote(place);
    if (note) dom.detail.appendChild(el('p', { className: 'muted-note', textContent: note }));

    /* The sentence its owner wrote, straight under the note and above
       everything Google has to say: it is the reason this place is on a list
       at all, and the only part of the card written by a person. */
    var said = listSay(place.id);
    if (said) {
      dom.detail.appendChild(el('p', { className: 'blurb', textContent: said }));
    }

    /* Google's numbers, three across, and under them whose they are. A place
       Google has no score for says so, since the strip's absence would read
       as the card having failed to load. */
    dom.detail.appendChild(googleNumbers(place) ||
      el('p', { className: 'muted-note', textContent: t('googleNoRating') }));
    var source = sourceLine(place, true);
    if (source) dom.detail.appendChild(source);
    var about = googleSentence(place);
    if (about) dom.detail.appendChild(about);
    var mine = place.google ? nearMine(place) : [];
    if (mine.length) dom.detail.appendChild(section('nearOnMap', nearPills(place, mine, 'card')));
    /* And More like it under it, once the roll is in — alikeBlock(). */
    if (place.google) {
      var alike = el('div', { className: 'nearby-holder' });
      dom.detail.appendChild(alike);
      alikeBlock(place, mine, alike);
    }

    /* Under what Google says and above the address: the offer is part of
       deciding whether to go, and on a phone the button is on screen when
       the card opens rather than under the week of hours. */
    if (deal) dom.detail.appendChild(dealBlock(place, deal));

    if (place.address || place.phone) {
      dom.detail.appendChild(el('dl', { className: 'facts' }, [
        place.address ? el('dt', { textContent: t('address') }) : null,
        place.address ? el('dd', { textContent: place.address }) : null,
        place.phone ? el('dt', { textContent: t('phone') }) : null,
        place.phone
          ? el('dd', {}, [
              TTBTrack.click(el('a', { href: telHref(place.phone), textContent: place.phone }), 'call_place', { place: place.name })
            ])
          : null
      ]));
    }

    var hours = hoursBlock(place);
    if (hours) dom.detail.appendChild(section('hours', hours));

    /* Directions, and then the things the export knows that a card can act on.
       The same buttons, the same tracking and the same destinations a place of
       mine draws, so a stand-in behaves like everything else the panel
       builds.

       Directions only when the catalogue knows where it is. A row imported
       from a CSV with no coordinates has a name and an address and nothing to
       point a map at, and a button leading to the middle of the sea is worse
       than no button. A place off the export is filed under Google's key, and
       the button carries it, so Google opens the listing rather than the
       pavement — directionsUrl() says how. */
    var ways = [];
    if (typeof place.lat === 'number' && typeof place.lng === 'number') {
      ways.push(directionsButton(place, place.google ? place.id : ''));
    }
    if (place.phone) ways.push(callButton(place));
    if (place.website) {
      ways.push(TTBTrack.click(el('a', {
        className: 'link-btn',
        href: place.website,
        target: '_blank',
        rel: 'noopener',
        textContent: t('website')
      }), 'website', { place: place.name }));
    }
    /* And the listing everything above it came off. It is last on the row on
       purpose — the address, the number and the hours are already here, so
       this is for the half the export does not carry: the photographs, the
       reviews, and what somebody said about the queue on a Saturday. */
    if (place.mapsUrl) {
      ways.push(TTBTrack.click(el('a', {
        className: 'link-btn',
        href: place.mapsUrl,
        target: '_blank',
        rel: 'noopener',
        textContent: t('googleSee')
      }), 'google_listing', { place: place.name }));
    }
    if (ways.length) dom.detail.appendChild(el('div', { className: 'link-row' }, ways));
  }

  /* --------------------------------------------------------- Google's words
   * What the export says about a place, in the map's own vocabulary: the
   * kinds and the band, both turned out of Google's English by venueEntry()
   * in functions/api/_lib.js, and the week of opening hours as seven days.
   *
   * Whose description it is leads the line, every time. That is the whole
   * reason the line is allowed to exist: being on my map is the verdict here,
   * and a price gauge drawn in the site's accent with nothing to say where it
   * came from would be quietly claiming that verdict for a place nobody has
   * eaten at. assets/lists.js draws the same line, in the same words, on the
   * rows of a list's own page.
   */
  function sourceLine(place, scoreAbove) {
    if (!place.google) return null;
    var kinds = googleKinds(place).join(' \u00b7 ');
    var rating = scoreAbove ? null : place.rating;
    if (!kinds && !place.price && !rating && !scoreAbove) return null;
    /* A span rather than a paragraph because one of the two places it goes is
       a row in the panel, and a row is a button: a button holds phrasing
       content and nothing else. assets/lists.js draws it as a span for the
       same reason. */
    return el('span', { className: 'place-source mono' }, [
      el('span', { textContent: t('googleSays') }),
      rating ? scoreMark(place) : null,
      place.price ? priceGauge(place.price) : null,
      kinds ? el('span', { textContent: kinds }) : null
    ]);
  }

  /* Google's numbers about one place as a strip of up to three: the score
     with the count behind it, where the two put it among everything the week
     ranked, and how many reviews it gathers in a month with what that is for
     a place its size. On the card of a place off the export, and in Google's
     section under a write-up of mine. `row` is whatever holds them — a
     stand-in dressFound() has dressed, or /api/venues' answer — and a number
     it lacks is a cell not drawn: the rank and the pace arrive with the
     dressing, and the pace only once Google has answered about the place
     twice. Null without a score, since the other two mean nothing alone.

     The rank cell keeps the whole sentence as its title, since "#42" says
     neither who ranked nor by what. */
  function googleNumbers(row) {
    if (typeof row.rating !== 'number') return null;
    var cells = [numberCell(formatDecimal(row.rating, 1), row.reviews
      ? t(row.reviews === 1 ? 'googleReviewsOne' : 'googleReviews', { n: formatDecimal(row.reviews, 0) })
      : '')];
    if (typeof row.rank === 'number' && typeof row.of === 'number') {
      var total = formatDecimal(row.of, 0);
      var rank = numberCell('#' + formatDecimal(row.rank, 0), t('googleRankOf', { total: total }));
      rank.className += ' is-rank';
      rank.title = t('venuesRankTitle', { n: formatDecimal(row.rank, 0), total: total });
      cells.push(rank);
    }
    if (typeof row.month === 'number' && PACE_WORDS[row.pace]) {
      cells.push(numberCell('+' + formatDecimal(row.month, 0),
        t('googleMonth') + ' \u00b7 ' + t(PACE_WORDS[row.pace])));
    }
    return el('div', { className: 'google-nums' }, cells);
  }

  function numberCell(number, caption) {
    return el('div', { className: 'google-num' }, [
      el('b', { textContent: number }),
      caption ? el('span', { textContent: caption }) : null
    ]);
  }

  /* What a Google place is, in the map's own words — with one word
     borrowed from the directory, which says what you would come to eat.
     The map's types are eight broad rooms (VENUE_TYPES in
     functions/api/_lib.js), so a "Fast Food Restaurant", a "Pizza
     Restaurant" and a "Sushi Restaurant" all read Restaurant, and anything
     with a drinks licence reads Beer/pub. The directory's kitchens
     (kitchensOf() in functions/api/venues.js) are the finer word, already in
     the roll, already in eleven languages in data/cuisines.json — so the
     first of them leads: Fast food · Restaurant, Pizza · Restaurant.

     One word and not two: the line is a label, and a row tagged five ways
     turns it into a list. Not a kitchen the room already says — coffee, a
     bakery, tea, beer, vegan, fine dining — since Coffee · Coffee says
     nothing twice; and not `bar`, which Google hangs on anything with a
     licence. A wine bar's word takes Beer/pub's slot rather than standing
     beside it, which is how Veino's card stopped reading as a beer hall;
     and an Asian kitchen takes Asian's, since Japanese · Restaurant · Asian
     is the same claim made coarser. Before data/cuisines.json is in,
     cuisineLabel() has nothing to say and the card says what the types
     alone say. */
  var KINDS_UNSAID = ['coffee', 'bakery', 'tea', 'pub', 'bar', 'vegan', 'fine-dining'];
  var ASIAN_KITCHENS = ['japanese', 'korean', 'chinese', 'thai', 'vietnamese', 'indonesian',
    'malaysian', 'filipino', 'taiwanese', 'indian', 'asian'];

  function googleKinds(place) {
    var types = place.types || [];
    var kitchen = '';
    var word = '';
    var kitchens = place.kitchens || [];
    for (var i = 0; i < kitchens.length && !word; i++) {
      if (KINDS_UNSAID.indexOf(kitchens[i]) !== -1) continue;
      word = cuisineLabel(kitchens[i]);
      if (word) kitchen = kitchens[i];
    }
    if (kitchen === 'wine') types = types.filter(function (id) { return id !== 'pub'; });
    if (ASIAN_KITCHENS.indexOf(kitchen) !== -1) types = types.filter(function (id) { return id !== 'asian'; });
    var out = types.map(typeLabel).filter(Boolean);
    if (word) out.unshift(word);
    return out;
  }

  function cuisineLabel(id) {
    for (var i = 0; i < cuisinesKnown.length; i++) {
      if (cuisinesKnown[i].id === id) {
        return cuisinesKnown[i][state.lang] || cuisinesKnown[i][DEFAULT_LANG] || '';
      }
    }
    return '';
  }

  /* Whose description a row is, in the slot a row of mine uses for how much
     there is to look at: the word Google and the score, or the word alone
     where the export has none. The word is the attribution and is never
     dropped for room — the number on its own is exactly the claim this site
     does not make. */
  function googleMark(place) {
    return el('span', { className: 'depth-mark is-google' }, [
      el('span', { textContent: 'Google' }),
      place.rating ? el('span', { className: 'google-score', textContent: formatDecimal(place.rating, 1) }) : null
    ]);
  }

  /* Google's score and the number of people behind it, as one span: "4.8 from
     3,041". The count is never left off, because a 5.0 out of six visits and a
     4.6 out of three thousand are not the same claim and the score alone
     cannot tell them apart. Both numbers are set in the reading language's own
     digits and separators. */
  function scoreMark(place) {
    var out = formatDecimal(place.rating, 1);
    if (place.reviews) {
      /* Grouped the way this language groups a thousand — "3,041" in English,
         "3 041" in Estonian — which is the difference between a number and a
         string of digits. */
      out += ' ' + t(place.reviews === 1 ? 'googleReviewsOne' : 'googleReviews', {
        n: formatDecimal(place.reviews, 0)
      });
    }
    return el('span', { className: 'score', textContent: out });
  }

  /* Google's week, Monday first: seven days, each either the hours it opens
     or the word for shut. The times arrive as digits — "11:00-22:00", or
     "12:00-15:00, 17:00-22:00" where the kitchen shuts in the afternoon — and
     nothing in them belongs to a language, so the only translated things here
     are the day names and "Closed".

     A place with no hours in the export gets no section, and so does a reader
     whose language has not filled the day names in: seven rows labelled by
     nothing are worse than no rows at all. */
  function hoursBlock(place) {
    var week = place.hours || [];
    if (week.length !== 7) return null;
    var names = (t('days') || '').split('|');
    if (names.length !== 7) return null;

    var today = tallinnWeekday();
    var dl = el('dl', { className: 'facts is-hours' });
    for (var i = 0; i < 7; i++) {
      var mark = i === today ? 'is-today' : null;
      dl.appendChild(el('dt', { className: mark, textContent: names[i] }));
      dl.appendChild(el('dd', {
        className: mark,
        /* An en dash between the two times, which is what a range is set with
           everywhere else on this site. Google writes a hyphen. */
        textContent: week[i] ? week[i].split('-').join('\u2013') : t('closed')
      }));
    }
    return dl;
  }

  /* Which day it is where the food is, 0 for Monday.
     Tallinn rather than the reader's own clock: the hours are a fact about a
     door in this city, and somebody reading this from Lisbon on a Sunday
     evening should see Monday marked exactly when the city they are flying to
     has got there. The locale asked for is English and the names it returns
     are never shown — they are compared, and thrown away — so none of what
     formatMonth() says about thin locale data applies. A browser without a
     time zone database falls back to its own day, which is the right day for
     anybody actually in the city. */
  function tallinnWeekday() {
    var order = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    try {
      var name = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Tallinn', weekday: 'short'
      }).format(new Date());
      var found = order.indexOf(name);
      if (found !== -1) return found;
    } catch (e) { /* no Intl, or no zone data: the reader's own day will do */ }
    return (new Date().getDay() + 6) % 7;
  }

  /* ------------------------------------------------- Google, on a place of mine
   * Sixty-odd of the places on this map are also rows in Google's export,
   * matched onto them through `map_id`, and the panel for one of those says
   * what Google makes of it in two holders. Straight under my write-up, the
   * score and the count behind it, where the two of them put the place among
   * everything in the export, and how fast the count grows. At the foot,
   * whether it is open right now, the week, the number where mine has none,
   * and the listing.
   *
   * That breaks the oldest sentence in docs/handbook.md on purpose, and the section
   * **Google, on a place of mine** there says where the line moved to. What it
   * keeps: both halves sit under a heading that says whose they are, the
   * numbers come after what I wrote about the place rather than before it, and
   * nothing sorts, filters or sizes a pin by them. The numbers moved up from
   * the foot on 2026-12-02, at the owner's word: the verdict at a glance
   * belongs beside the write-up, and the hours belong with the address.
   *
   * Asked for once per place per page load, when the panel first opens, and
   * drawn into a holder that is already on the panel rather than by rendering
   * the panel again — a second render would restart the reel somebody has
   * just pressed play on. `googleFor` holds the answer: absent until asked,
   * ASKING while the request is out, null for a place Google has nothing on
   * (or a request that failed, which the panel treats the same way), and the
   * row otherwise.
   */
  var googleFor = {};
  var ASKING = {};

  /* The verdict /api/venues sends as `pace`, in the words the owner's Growth
     tab says it in. */
  var PACE_WORDS = { ahead: 'growthIsAhead', pace: 'growthIsPace', behind: 'growthIsBehind' };

  function googleBlock(place, top, holder) {
    var row = googleFor[place.id];
    if (row === ASKING || row === null) return;
    if (row) { fillGoogle(top, holder, place, row); return; }

    googleFor[place.id] = ASKING;
    getJSON('/api/venues?map=' + encodeURIComponent(place.id)).then(function (rows) {
      googleFor[place.id] = rows && rows[0] ? rows[0] : null;
    }, function () {
      googleFor[place.id] = null;
    }).then(function () {
      /* The panel may have moved on, or been drawn again in another language
         while this was out; a holder that is no longer on the page is dropped,
         and the render that replaced it has asked for the same row. */
      if (googleFor[place.id] && holder.parentNode && state.selected === place.id) {
        fillGoogle(top, holder, place, googleFor[place.id]);
      }
    });
  }

  function fillGoogle(top, holder, place, row) {
    var kids = [];

    /* The Directions button above was drawn before the key was known, so
       it is pointed at the listing now rather than drawn again — a second
       render of the panel would restart the reel. The button is found on the
       panel rather than kept in a variable because the panel may have been
       drawn twice since this was asked for, and only the one on the page
       matters. */
    var dir = dom.detail.querySelector('a[data-directions]');
    if (dir) dir.href = directionsUrl(place, row.id);
    paintDirections();

    /* The score, where the weighing puts it and how fast the count is
       growing — googleNumbers() — under the write-up, in a section of their
       own under the heading that says whose they are. */
    var numbers = googleNumbers(row);
    clear(top);
    if (numbers) top.appendChild(section('googleSays', numbers));

    /* Google's word on the door, which is not mine: a place I have closed is
       flagged at the top of the panel, and a place Google calls temporarily
       closed is said here in Google's words and left open on the map. */
    var now = row.closed ? { text: t('venuesShutFor'), open: false } : openingNow(row.hours);
    if (now) {
      kids.push(el('p', {
        className: 'google-line google-now' + (now.open ? ' is-open' : ''),
        textContent: now.text
      }));
    }

    var week = hoursBlock(row);
    if (week) kids.push(week);

    /* The number only where mine has none, so a number I wrote down is never
       contradicted by a second one a few lines further down. */
    if (row.phone && !place.phone) {
      kids.push(el('dl', { className: 'facts' }, [
        el('dt', { textContent: t('phone') }),
        el('dd', {}, [
          TTBTrack.click(el('a', { href: telHref(row.phone), textContent: row.phone }), 'call_place', { place: place.name })
        ])
      ]));
    }

    /* Google's own listing, by the key it is filed under — the address Google
       documents for exactly this, and one that needs nothing /api/venues does
       not already send. */
    kids.push(el('div', { className: 'link-row' }, [
      TTBTrack.click(el('a', {
        className: 'link-btn',
        href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(row.name) +
          '&query_place_id=' + encodeURIComponent(row.id),
        target: '_blank',
        rel: 'noopener',
        textContent: t('googleSee')
      }), 'google_listing', { place: place.name })
    ]));

    clear(holder);
    holder.appendChild(section('googleSays', el('div', { className: 'google-block' }, kids)));
  }

  /* Open or shut in Tallinn this minute, out of Google's week, in the words
     /admin/google already uses for the same question — or null when Google gave no
     hours, which is "we do not know" and says nothing. A copy of opening() and
     spansOf() in assets/venues.js, which the map does not load; change one,
     change the other. */
  function openingNow(week) {
    if (!week || week.length !== 7) return null;
    var now = Date.now();
    var wall = new Date(now + tallinnOffset(now));
    var day = (wall.getUTCDay() + 6) % 7;
    var minute = wall.getUTCHours() * 60 + wall.getUTCMinutes();

    var today = daySpans(week[day]);
    var i;
    for (i = 0; i < today.length; i++) {
      var from = today[i][0], to = today[i][1];
      if (to > from ? (minute >= from && minute < to) : (to < from && minute >= from)) {
        return { open: true, text: t('venuesOpenUntil', { time: clockAt(to) }) };
      }
    }
    /* Past midnight, the place that is open is the one that opened last night. */
    var last = daySpans(week[(day + 6) % 7]);
    for (i = 0; i < last.length; i++) {
      if (last[i][1] < last[i][0] && minute < last[i][1]) {
        return { open: true, text: t('venuesOpenUntil', { time: clockAt(last[i][1]) }) };
      }
    }
    var next = null;
    for (i = 0; i < today.length; i++) {
      if (today[i][0] > minute && (next === null || today[i][0] < next)) next = today[i][0];
    }
    return next === null
      ? { open: false, text: t('venuesShutToday') }
      : { open: false, text: t('venuesOpensAt', { time: clockAt(next) }) };
  }

  function daySpans(day) {
    var out = [];
    var chunks = String(day || '').split(',');
    for (var i = 0; i < chunks.length; i++) {
      var at = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(chunks[i]);
      if (at) out.push([Number(at[1]) * 60 + Number(at[2]), Number(at[3]) * 60 + Number(at[4])]);
    }
    return out;
  }

  function clockAt(minutes) {
    var h = Math.floor(minutes / 60) % 24;
    var m = minutes % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /* ------------------------------------------------- near here, and like it
   * Where else to go from a place, at the foot of its panel: Near here, the
   * nearest open places whatever they are, and More like it, the nearest of
   * the same kind of room and kitchen. Both mix my places with Google's, the
   * owner's ask on 2026-12-02, and say which is which: mine a solid pill in
   * the accent, Google's a dashed one carrying Google's stars, and a line
   * under them saying so. A Google place's card has More like it too, under
   * its Near here, on the map. **Near here, and more like it** under
   * **Sharing a place** in docs/handbook.md.
   *
   * Out of two rolls the page already has: state.places, and the find bar's
   * roll of Google's rows, which findLoad() asks /api/v1/find for once a page
   * — kept at the edge and built out of memory there, so a panel reads no
   * row of the database. The block waits for the roll rather than drawing
   * my half and shuffling Google's in among it a moment later; a roll that
   * failed is an empty one, and the block is then mine alone.
   *
   * Google's half is held to what is worth the walk: open, somewhere to eat
   * or drink, and GOOGLE_FLOOR or better — and nearer, NEAR_GOOGLE_M, since
   * a place of mine is the reason to cross the street and Google's is the one
   * on the way. My half takes the first NEAR_MINE_MOST of either section and
   * Google's fills the rest, so a place in a quiet street is not offered five
   * of somebody else's.
   *
   * Like it has a reach too, the owner's on 2026-12-02: mine within
   * ALIKE_MINE_M, Google's within ALIKE_GOOGLE_M — and out to
   * ALIKE_GOOGLE_FAR before it gives up on the kitchen, since the same food
   * a few streets further is nearer what was asked than a different one next
   * door. Unbounded, HalaLish in Telliskivi was offered a kebab shop in
   * Lasnamäe 8.4 km away. */
  var NEAR_MOST = 5;
  var NEAR_MINE_MOST = 3;
  var NEAR_MINE_M = 1000;
  var NEAR_GOOGLE_M = 500;
  var ALIKE_GOOGLE_MOST = 2;
  var ALIKE_MINE_M = 3000;
  var ALIKE_GOOGLE_M = 1000;
  var ALIKE_GOOGLE_FAR = 1500;
  var ALIKE_FEWEST = 3;
  var GOOGLE_FLOOR = 4.3;
  /* What a place is, as the two halves of the question "like it": the room,
     and the kitchen. The rest of the taxonomy is a verdict about a place I
     have eaten at — see VENUE_TYPES in functions/api/_lib.js — and Google's
     rows never carry it. The kitchen is the map's three where a place's
     types name one, or the directory's finer words — kitchensOf() in
     functions/api/venues.js — which a Google row carries and a place of mine
     is lent off its linked row (findKitchens). Its first two, the ones a
     card would print, and never `bar`, which Google hangs on anything with a
     licence: HalaLish is fast food, and is like the city's fast food. */
  var ROOMS = ['restaurant', 'bakery', 'coffee', 'tea', 'pub'];
  var KITCHEN_KINDS = ['asian', 'caucasian', 'vegan'];

  function nearbyBlock(place, holder) {
    findLoad().then(function () {
      if (!holder.parentNode || state.selected !== place.id) return;
      var near = nearbyOf(place, findRoll || []);
      clear(holder);
      if (near.here.length) holder.appendChild(section('nearHere', nearPills(place, near.here, 'near')));
      if (near.alike.length) holder.appendChild(section('nearAlike', nearPills(place, near.alike, 'alike')));
      if (near.here.concat(near.alike).some(function (row) { return row.google; })) {
        holder.appendChild(el('p', { className: 'muted-note nearby-key', textContent: t('nearKey') }));
      }
    });
  }

  /* The same More like it on one of Google's cards, under the Near here, on
     the map that card already drew out of `mine` — which it does not offer
     twice. Google's fill whatever room mine leave, up to NEAR_MOST, since on
     a card about a place nobody here has been to, Google's are most of what
     there is to say. */
  function alikeBlock(place, mine, holder) {
    findLoad().then(function () {
      if (!holder.parentNode || state.selected !== place.id) return;
      var taken = {};
      mine.forEach(function (row) { taken[row.place.id] = true; });
      var rows = alikeOf(place, findRoll || [], taken, null);
      if (!rows.length) return;
      holder.appendChild(section('nearAlike', nearPills(place, rows, 'alike')));
      if (rows.some(function (row) { return row.google; })) {
        holder.appendChild(el('p', { className: 'muted-note nearby-key', textContent: t('nearKey') }));
      }
    });
  }

  /* The two sections for one place of mine, each nearest first. */
  function nearbyOf(place, roll) {
    var mine = nearestOf(place, openMine(), false);
    var theirs = nearestOf(place, worthTheWalk(roll), true);

    var here = mine.filter(function (row) { return row.m <= NEAR_MINE_M; }).slice(0, NEAR_MINE_MOST);
    here = here.concat(theirs.filter(function (row) { return row.m <= NEAR_GOOGLE_M; })
      .slice(0, NEAR_MOST - here.length)).sort(byMetres);

    /* Not twice: a place already near here is not offered again as alike. */
    var taken = {};
    here.forEach(function (row) { taken[row.place.id] = true; });
    return { here: here, alike: alikeOf(place, roll, taken, ALIKE_GOOGLE_MOST) };
  }

  /* More like it, nearest first: the room and the kitchen, then the kitchen
     a little further, then — fewer than ALIKE_FEWEST of those — the room
     alone, which is how Kringel, a vegan bakery, gets the city's bakeries
     rather than one other place. `googleMost` is how many of Google's it may
     hold, or null for whatever room mine leave under NEAR_MOST. */
  function alikeOf(place, roll, taken, googleMost) {
    var rooms = kindsOf(place, ROOMS);
    if (!rooms.length) return [];
    var mine = nearestOf(place, openMine(), false).filter(function (row) {
      return row.m <= ALIKE_MINE_M && !taken[row.place.id];
    });
    var theirs = nearestOf(place, worthTheWalk(roll), true).filter(function (row) {
      return row.m <= ALIKE_GOOGLE_FAR && !taken[row.place.id];
    });
    var kinds = kindsOf(place, KITCHEN_KINDS);
    var kitchens = kitchensFor(place).filter(function (id) { return id !== 'bar'; }).slice(0, 2);
    var cooks = kinds.length || kitchens.length;

    function pick(strict, reach) {
      var fits = function (row) {
        var other = row.place;
        if (!shares(other.types || [], rooms)) return false;
        if (!pricedAlike(place, other)) return false;
        if (!strict || !cooks) return true;
        return shares(other.types || [], kinds) || shares(kitchensFor(other), kitchens);
      };
      var out = mine.filter(fits).slice(0, NEAR_MINE_MOST);
      var most = googleMost === null ? NEAR_MOST - out.length : googleMost;
      return out.concat(theirs.filter(function (row) {
        return row.m <= reach && fits(row);
      }).slice(0, most));
    }

    var same = cooks ? pick(true, ALIKE_GOOGLE_M) : [];
    if (cooks && same.length < ALIKE_FEWEST) same = pick(true, ALIKE_GOOGLE_FAR);
    if (same.length < ALIKE_FEWEST) {
      var room = pick(false, ALIKE_GOOGLE_M);
      if (room.length > same.length) same = room;
    }
    return same.sort(byMetres);
  }

  /* Within a band of each other on the map's four, where both have a price.
     Like it is a room, a kitchen and a bill: Port Desina, a one-€ bistro
     whose Google row names no kitchen, fell back to the room alone and was
     offered 180°, a four-€ tasting menu, as more like it. A place with no
     price is not held to one. */
  var ALIKE_PRICE_BANDS = 1;

  function pricedAlike(a, b) {
    if (typeof a.price !== 'number' || typeof b.price !== 'number') return true;
    if (!a.price || !b.price) return true;
    return Math.abs(a.price - b.price) <= ALIKE_PRICE_BANDS;
  }

  /* A place's kitchens as ids: a Google row's own — a row of the roll or a
     stand-in made of one — or what a place of mine is lent off its linked
     row once the roll is in. data/map.json carries no kitchens. */
  function kitchensFor(place) {
    return place.kitchens || findKitchens[place.id] || [];
  }

  function openMine() {
    return state.places.filter(function (p) { return !p.closed; });
  }

  /* Google's rows worth offering at all: open, somewhere to eat or drink,
     and GOOGLE_FLOOR or better by Google's own score. */
  function worthTheWalk(roll) {
    return roll.filter(function (row) {
      return !row.closed && !row.kind && typeof row.rating === 'number' && row.rating >= GOOGLE_FLOOR;
    });
  }

  /* On one of Google's cards, my places within NEAR_MINE_M of it, four at
     most — a row with nothing of Google's to make room for: the ones with
     something written about them, which is what a visitor looking at a
     place nobody here has been to is offered instead. */
  function nearMine(place) {
    return nearestOf(place, openMine(), false)
      .filter(function (row) { return row.m <= NEAR_MINE_M; })
      .slice(0, NEAR_MOST - 1);
  }

  function nearestOf(place, places, google) {
    return places.filter(function (p) {
      return p.id !== place.id && typeof p.lat === 'number' && typeof p.lng === 'number';
    }).map(function (p) {
      return { place: p, google: google, m: L.latLng(place.lat, place.lng).distanceTo(L.latLng(p.lat, p.lng)) };
    }).sort(byMetres);
  }

  function byMetres(a, b) { return a.m - b.m; }

  function kindsOf(place, ids) {
    return (place.types || []).filter(function (id) { return ids.indexOf(id) !== -1; });
  }

  function shares(kinds, ids) {
    return ids.some(function (id) { return kinds.indexOf(id) !== -1; });
  }

  /* A row of pills, each a link to the place's own address — so a crawler and
     a middle click both find a page — that opens it here the way a pick from
     the find bar does: one of mine as its pin does, one of Google's seated
     first. `from` is the section, for the count. */
  function nearPills(place, rows, from) {
    return el('div', { className: 'tag-row' }, rows.map(function (row) {
      var to = row.place;
      var link = el('a', {
        className: 'tag near-pill' + (row.google ? ' is-google' : ''),
        href: '/?spot=' + encodeURIComponent(to.id)
      }, [
        el('span', { textContent: to.name }),
        el('span', {
          className: 'near-far',
          textContent: '\u00b7 ' + (row.google ? '\u2605 ' + formatDecimal(to.rating, 1) + ' \u00b7 ' : '') + farWords(row.m / 1000)
        })
      ]);
      link.addEventListener('click', function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
        event.preventDefault();
        /* A step of its own in the history, always — opening one place over
           another otherwise replaces the entry, which left nothing for Back
           to land on — and the place it was pressed on kept, so the step back
           can seat it again if it was one of Google's the find bar dropped:
           seatFound() lets the last one go. See backPill(). */
        var came = { id: place.id, name: place.name };
        if (place.standIn) seenPlaces[place.id] = place;
        var next = to;
        if (row.google) {
          next = seatFound(to);
          seenPlaces[next.id] = next;
        } else {
          forgetFound({ redraw: false });
        }
        selectPlace(next.id, { fly: true, history: false, cameFrom: came });
        syncUrl(true, { cameFrom: came });
      });
      return TTBTrack.click(link, 'place_near', { place: place.name, section: from, google: row.google ? 'yes' : 'no' });
    }));
  }

  /* What Google's listing says about one of its places, as a sentence rather
     than a row of labels: its kinds and its street, its price band in words,
     and whether the door is open this minute — openingNow(), the line a
     place of mine has under Google's numbers. It stands under the line that
     says it is Google's, and says nothing Google did not: no dish, no
     verdict, no number the strip above already carries. Built out of what
     the card already has, so the hours arrive with dressFound() and the
     sentence grows its last clause then. */
  /* Google's four bands in words, by the band — the gauge's own numbers. */
  var PRICE_WORDS = ['', 'googlePrice1', 'googlePrice2', 'googlePrice3', 'googlePrice4'];

  function googleSentence(place) {
    if (!place.google) return null;
    var parts = [];
    var kinds = googleKinds(place).join(' \u00b7 ');
    var street = String(place.address || '').split(',')[0].trim();
    if (kinds && street) parts.push(t('googleSentence', { kinds: kinds, street: street }));
    var band = PRICE_WORDS[Math.round(place.price || 0)];
    if (band) parts.push(t(band));
    var now = place.closed ? null : openingNow(place.hours);
    if (now) parts.push(now.text + '.');
    return parts.length ? el('p', { className: 'blurb google-sentence', textContent: parts.join(' ') }) : null;
  }


  /* The way back to the place a Near here or More like it pill was pressed
     on, above the name: its name in a pill with an arrow, the owner's ask on
     2026-12-02, after pressing one forgot where they had been. It is Back —
     the step the pill pushed — so the browser's button, the swipe and this
     all land on the same entry; a link opened by hand, which has no such
     step, opens the place it names directly. Several steps in, it goes back
     one at a time, since each entry names the place before it. */
  var BACK_ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7"/></svg>';

  function backPill(place) {
    var came = state.cameFrom;
    if (!came || came.id === place.id) return null;
    var link = el('a', {
      className: 'place-back',
      href: '/?spot=' + encodeURIComponent(came.id),
      'aria-label': t('nearBack', { name: came.name })
    }, [
      el('span', { className: 'place-back-arrow', 'aria-hidden': 'true', html: BACK_ARROW }),
      el('span', { className: 'place-back-name', textContent: came.name })
    ]);
    link.addEventListener('click', function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      var entry = window.history.state;
      if (entry && entry.cameFrom && entry.cameFrom.id === came.id) {
        window.history.back();
        return;
      }
      if (!byId(came.id) && seenPlaces[came.id]) seatAgain(seenPlaces[came.id]);
      if (byId(came.id)) selectPlace(came.id, { fly: true });
    });
    return TTBTrack.click(link, 'place_back', { place: came.name });
  }

  function renderDetail(place) {
    clear(dom.detail);
    if (!place) return;
    var back = backPill(place);
    if (back) dom.detail.appendChild(back);
    /* A place that came in with a list and is not on my map. Everything below
       this line renders a write-up — the blurb, the reel, the photographs,
       the types, the price, the save mark — and there is none. It gets its
       own short card instead of a long one full of empty sections. */
    if (place.standIn) return renderListOnly(place);

    dom.detail.className = place.closed ? 'is-closed' : '';

    /* The city sits in the brand above and in every address below, and the
       coordinates are a machine's way of saying the same thing the address
       already says. The head keeps what only it can carry: the name, and
       whether the door still opens. */
    var deal = liveDealFor(place);
    var watchUp = watchesOnInstagram(place);

    dom.detail.appendChild(el('div', { className: 'place-head' }, [
      /* The flag says it in full — a whole line to itself, and "Closed" alone
         on a map of restaurants reads as closed *today*, which is the one
         thing this site will not claim. The row badge keeps the one-word
         version: it is scanned, not read, and at "Cerrado para siempre" the
         types beside it wrapped to three lines on a phone. */
      place.closed
        ? el('div', { className: 'closed-flag' }, [
            el('span', { className: 'shut-glyph', 'aria-hidden': 'true', html: SHUT_GLYPH }),
            el('span', { textContent: isPaused(place) ? t('venuesShutFor') : t('closedFlag') })
          ])
        : null,
      el('h2', {
        className: 'place-name',
        id: 'panel-title',
        tabindex: '-1',
        textContent: place.name
      }),
      /* The same badge the list row carries, in the same line as the price:
         the number is the part of a discount you decide on, and it belongs
         where the deciding happens rather than a scroll further down. What
         it is off, and the way to get it, wait below with everything else
         you would read once you have decided to go. */
      el('div', { className: 'head-meta' }, [
        priceGauge(place.price),
        deal ? dealMark(deal) : null,
        /* How far it is from you, in the words the list's rows use, and only
           once the locate button has put a dot on the map — the same rule as
           the list, for the same reason: a number here reads as a number from
           you. Surprise me is the press that asked for it. A name you have
           never heard of is a question about where it is, and "1,2 km" is
           the half of that answer the map cannot print. */
        farBadge(place)
      ]),
      watchUp ? watchButton(place) : null
    ]));

    if (place.closed) {
      dom.detail.appendChild(el('p', {
        className: 'muted-note is-shut-note',
        textContent: t(closedNoteKey(place))
      }));
    }

    /* A few lines about the place, straight under the name, and then the
       thing there is to look at. The reel led for a while, on the reasoning
       that the one part of the page which is not text should not have to be
       scrolled to — which was true, and cost the panel its opening sentence:
       a player started under the name before anything had been said about
       the restaurant, and the write-up read as a caption under it. The
       paragraph says what this place is, the reel shows it. Three or four
       lines is not a screenful, so it is still the second thing on the
       panel rather than something to scroll for. */
    var blurb = blurbFor(place);
    if (blurb) {
      dom.detail.appendChild(el('p', {
        className: 'blurb' + (/^\s*TODO/i.test(blurb) ? ' is-todo' : '')
      }, blurbKids(place, blurb)));
    }

    /* Google's numbers about the same door, straight after what I wrote and
       under Google's name — googleBlock() fills it, and the rest of Google's
       half stays at the foot. Empty until the answer lands, and for good on
       a place Google has nothing on. */
    var googleTop = el('div', { className: 'google-holder' });
    dom.detail.appendChild(googleTop);

    /* The reel first and the photos after it, and a place with neither says
       so in that same slot under its own heading rather than leaving you to
       reach the bottom and work it out.

       No video means no section at all — an empty heading over a placeholder
       made six real places look half-finished. A quiet line says what is
       actually true instead: been, not filmed.

       The heading names whose video it is rather than which app it is on:
       Instagram and TikTok both say "Tallinn Tastebuds video". The app is
       still named where it is useful — on the button that opens it — and a
       heading that said "The reel" was naming somebody else's product for a
       video that is this site's own.

       On a phone an Instagram reel has no section here at all: the button
       under the name is the whole of it — see watchButton(). */
    if (place.reel && !watchUp) {
      dom.detail.appendChild(section('video', reelBlock(place)));
    }

    if ((place.photos || []).length) {
      dom.detail.appendChild(section('photos', photoGrid(place)));
    }

    if (!place.reel && !(place.photos || []).length) {
      /* A heading of its own, in the slot the reel and the photos use, so the
         three kinds of place read as three kinds rather than as one kind and
         two omissions. */
      dom.detail.appendChild(section('markNone',
        el('p', { className: 'not-filmed', textContent: t('notFilmed') })
      ));
    }

    if ((place.types || []).length) {
      dom.detail.appendChild(section('types',
        el('div', { className: 'tag-row' }, place.types.map(function (id) {
          return el('span', { className: 'tag', textContent: typeLabel(id) });
        }))
      ));
    }

    /* The offer in full, and the button that makes the code, straight after
       the tags: the badge at the top says how much, and this says what of and
       hands it over. It sat under the dishes for a while, at the very foot of
       the read, which put the one thing here you act on rather than read
       below a list you skim — a discount is part of deciding where to eat, so
       it belongs with the deciding. It stays below the reel and the photos
       all the same: a QR meant to be held up at a till has no business in
       front of somebody who has not seen the place yet. */
    if (deal) dom.detail.appendChild(section('passOffer', dealBlock(place, deal)));

    if ((place.mustOrder || []).length) {
      dom.detail.appendChild(section('mustOrder',
        el('ul', { className: 'dish-list' }, place.mustOrder.map(function (dish) {
          return el('li', { textContent: dish });
        }))
      ));
    }

    dom.detail.appendChild(plainSection([
      el('dl', { className: 'facts' }, [
        el('dt', { textContent: t('address') }),
        el('dd', { textContent: place.address }),
        /* phone is optional — plenty of small places only answer the door */
        place.phone ? el('dt', { textContent: t('phone') }) : null,
        place.phone
          ? el('dd', {}, [
              TTBTrack.click(el('a', { href: telHref(place.phone), textContent: place.phone }), 'call_place', { place: place.name })
            ])
          : null,
        /* visited is optional — a place with no video has no post to date it */
        place.visited ? el('dt', { textContent: t('visited') }) : null,
        place.visited ? el('dd', { textContent: formatMonth(place.visited) }) : null
      ]),
      el('div', { className: 'link-row' }, [
        /* With Google's key when the block at the foot of the panel has
           already fetched it — a panel drawn again in another language, or
           a place opened twice — and without it until fillGoogle() fills it
           in. directionsUrl() says what each shape sends. */
        directionsButton(place, googleFor[place.id] && googleFor[place.id] !== ASKING
          ? googleFor[place.id].id : ''),
        /* Calling sits next to the directions, which is the other thing you
           do about a place rather than to read about it: how to get there,
           and how to ask whether it is worth setting off. It rode with the
           name for a while, where it was the loudest thing on a panel about
           a restaurant nobody had decided on yet. No number means no
           button, and the number itself is still in the facts above. */
        place.phone ? callButton(place) : null,
        place.website
          ? TTBTrack.click(el('a', {
              className: 'link-btn',
              href: place.website,
              target: '_blank',
              rel: 'noopener',
              textContent: t('website')
            }), 'website', { place: place.name })
          : null
      ])
    ]));

    /* The rest of Google's half, last and under its own name — the hours,
       the number and the listing; see googleBlock(). Empty until the answer
       lands, and for good on a place Google has nothing on. */
    var google = el('div', { className: 'google-holder' });
    dom.detail.appendChild(google);
    googleBlock(place, googleTop, google);

    /* Where else to go from here, under Google's half, which keeps its
       place — nearbyBlock(). Empty until the roll is in. */
    var nearby = el('div', { className: 'nearby-holder' });
    dom.detail.appendChild(nearby);
    nearbyBlock(place, nearby);

    /* The way to change this place, for the two accounts ADMINS names and
       nobody else: their browsers carry ttb_owner (THE OWNER'S BROWSER in
       functions/api/_admin.js), which is all TTBTrack.owner reads. Not a
       lock — /admin.html is the lock, and a browser that is shown this row
       after signing out is asked to sign in there. At the foot rather than
       in the strip at the top: that strip is what every visitor does to a
       place, it is full on a phone, and the place is worth reading as a
       visitor sees it before it is changed. ?edit= opens the admin page on
       this place's form. **Changing one** under **The admin page** in
       docs/handbook.md. */
    if (window.TTBTrack && window.TTBTrack.owner) {
      dom.detail.appendChild(TTBTrack.click(el('a', {
        className: 'edit-row',
        href: '/admin.html?edit=' + encodeURIComponent(place.id)
      }, [
        el('span', { className: 'edit-glyph', 'aria-hidden': 'true', html: EDIT_GLYPH }),
        el('span', {}, [
          el('b', { textContent: t('placeEdit') }),
          el('small', { textContent: t('placeEditNote') })
        ])
      ]), 'place_edit', { place: place.name }));
    }
  }

  /* The field is called "reel" whichever platform it points at — renaming it
     would touch every place in the data for no gain. */
  function reelProvider(url) {
    if (/^https:\/\/www\.tiktok\.com\//.test(url || '')) return 'tiktok';
    if (/^https:\/\/www\.instagram\.com\//.test(url || '')) return 'instagram';
    return null;
  }

  /* The player used to sit behind a "Load the reel" button, so that a visitor
     who only wanted the address never fetched anything from Instagram. It
     saved a request on the places nobody watched and charged a wait to every
     place somebody did: open the place, find the button, press it, then watch
     a player start from nothing. Opening a profile is already a deliberate
     act and the video is the reason for it, so the player is built with the
     panel now and is loaded — often buffered — by the time the write-up has
     been read. Pressing play plays. */
  function reelBlock(place) {
    countReel(place);
    return reelProvider(place.reel) === 'tiktok' ? embedTikTok(place) : embedInstagram(place);
  }

  /* A language switch re-renders the open panel, which builds the reel again.
     That is one visitor and one reel, so it is counted once — and counted the
     same whether it came as a player or as the button under the name. */
  function countReel(place) {
    if (lastReelKey === place.id) return;
    lastReelKey = place.id;
    TTBTrack.event('reel_load', { place: place.name, provider: reelProvider(place.reel) || 'unknown' });
  }

  /* Whether this place's video is a button under its name rather than a
     player further down. Only an Instagram reel, and only on a phone —
     embedInstagram() is the long story of why the frame is not drawn there.
     TikTok keeps its frame on a phone; nobody has reported it broken. */
  function watchesOnInstagram(place) {
    return !!place.reel && reelProvider(place.reel) === 'instagram' && isNarrow();
  }

  /* On a phone the frame is not drawn, so the one thing standing in for it is
     the way to Instagram, and it used to stand where the frame would have: a
     heading and a single button, below the write-up, below the fold on most
     phones. It read as the leftovers of a player rather than as an invitation,
     and the video is the reason most people open a place at all.

     So it moved up to the name: a filled pill with a play mark, the first
     thing under the heading, where it is seen before anything is scrolled.
     The words are the same as they were — "Watch on Instagram" says where the
     press goes, which a bare "Watch" would not, and leaving the site for
     another app is worth saying before it happens. The desktop is untouched:
     there the player plays in the panel and needs no button to find it.

     Same tab, like every link to the video — reelFallback() says why. */
  function watchButton(place) {
    countReel(place);
    return el('div', { className: 'head-watch' }, [
      TTBTrack.click(
        el('a', { className: 'watch-btn', href: place.reel }, [
          el('span', { className: 'watch-icon', 'aria-hidden': 'true', html: PLAY_GLYPH }),
          el('span', { textContent: t('reelWatch') })
        ]),
        'reel_open', { place: place.name }
      )
    ]);
  }

  /* TikTok publishes a plain iframe player at a fixed shape — 325x739 is the
     ratio its own embed uses — so the frame it goes in is the shape of the
     finished player and nothing has to be measured. */
  function embedTikTok(place) {
    var id = /\/video\/(\d{6,})/.exec(place.reel);
    var wrap = el('div', { className: 'reel-embed' });

    if (id) {
      wrap.appendChild(el('div', { className: 'reel-frame is-tiktok' }, [
        el('iframe', {
          src: 'https://www.tiktok.com/embed/v2/' + id[1],
          title: place.name + ' — ' + t('video'),
          allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
          allowfullscreen: '',
          referrerpolicy: 'strict-origin-when-cross-origin',
          frameborder: '0',
          scrolling: 'no'
        })
      ]));
    }

    wrap.appendChild(reelFallback(place, 'videoFallback'));
    return wrap;
  }

  /* Instagram publishes an iframe player at the permalink with /embed/ on the
     end, so the reel goes in directly and no script is involved at all.

     Going through embed.js meant fetching it, polling for window.instgrm,
     handing it a blockquote and letting it draw whatever box it had measured
     at the moment it ran. In a panel that is still sliding in, that moment is
     a bad one: the box came out short, and a reel taller than its box was cut
     off at the bottom — the player half in view that this replaces. The frame
     below opens at the shape a reel actually is and then takes Instagram's
     own measurement for the exact one. */
  function embedInstagram(place) {
    /* The kind of post is kept exactly as the permalink was written — a link
       written /reel/ is framed at /reel/<shortcode>/embed/, one written /p/ at
       /p/<shortcode>/embed/. Nothing here rewrites one.

       Read the next paragraph before changing that, because it was changed
       three times in one day and every change was wrong.

       A reel plays on a desktop and does not play on a phone, and that has been
       true of every arrangement this file has ever had: this iframe with the
       kind kept, the same iframe with every link forced to /p/, the same iframe
       with the query embed.js sends on it, and embed.js building the player
       itself. Four versions, one behaviour. What decides it is not the address
       but the device — Instagram's embed needs its own cookies to hand over an
       inline player, iOS blocks them for a frame on somebody else's site, and
       what comes back there instead is a card offering "View profile" and "View
       on Instagram". So a URL cannot fix the phone, and three attempts to fix
       the phone by changing this URL each shipped, each looked plausible, and
       each changed nothing. The fourth was this one.

       On a phone the card is the route out, and that is the intended one: the
       point of a reel here is to take somebody to Instagram. The link under
       every player goes to the exact post in one press and is the better half
       of that route.

       A link copied while browsing your own grid carries the profile name in
       front of the shortcode — a shape Instagram serves the post at but not the
       embed — so the player is addressed by the kind and the shortcode alone. A
       permalink with no shortcode in it at all cannot be framed: it gets the way
       out that sits under every player, rather than a frame nothing can fill. */
    var post = /\/(p|reels?|tv)\/([A-Za-z0-9_-]+)/.exec(place.reel);
    var kind = post && (post[1] === 'reels' ? 'reel' : post[1]);
    /* On a phone the frame is not drawn at all, and this is the reason.

       Instagram serves the card there rather than a player, so the frame is
       already not a player — and the card's own "View on Instagram" carries
       target="_blank". An instagram.com address is a universal link, so the
       phone hands it to the app; but the browser has opened the tab by then,
       and that tab never loads anything and never closes. Watch a reel and
       come back to the browser and a blank page is sitting where the map was.
       That link is inside a cross-origin frame, so it cannot be reached from
       here: no attribute of ours changes it, and sandboxing the frame hard
       enough to stop the tab also kills the button that opens the video.

       So on a phone the frame goes and a link stands in for it — one press,
       the same tab, straight to the post, nothing left behind, and Back
       returns to the map with the place still open. That is the route the reel
       is for on a phone anyway: this site does not host the videos. The link
       stands under the name rather than here, and renderDetail() never asks
       for this block on a phone — watchesOnInstagram() and watchButton().

       What it costs: a phone that would have been given a real player loses
       it. Instagram hands one over only to a browser holding its cookies, and
       iOS blocks those for a frame on somebody else's site, so this should be
       nobody — but it cannot be measured from here, and a phone signed in to
       instagram.com may be the exception. isNarrow() is the width the rest of
       this file already calls a phone; the real line is whose cookies the
       browser will carry, and there is no way to ask. */

    return el('div', { className: 'reel-embed' }, [
      post ? el('div', { className: 'reel-frame is-instagram' }, [
        el('iframe', {
          src: 'https://www.instagram.com/' + kind + '/' + post[2] + '/embed/',
          title: place.name + ' — ' + t('video'),
          allow: 'autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen',
          allowfullscreen: '',
          referrerpolicy: 'strict-origin-when-cross-origin',
          frameborder: '0',
          scrolling: 'no'
        })
      ]) : null,
      reelFallback(place, 'reelFallback')
    ]);
  }

  /* Neither player is ours, and both can come up blank — a deleted post, a
     browser blocking third-party frames, or a phone, where Instagram serves a
     card instead of a player and this link is the route to the video rather
     than a fallback from it. The way out stays under every one.

     It is the one link on this page that does not open in a new tab, and that
     is the whole point of it. An instagram.com or tiktok.com address is a
     universal link: the phone hands it to the app instead of loading it. Given
     target="_blank" the browser has already opened the tab by then, so the app
     comes to the front and a blank tab is left behind in the browser — which is
     what somebody finds when they come back. Navigating the tab they are in
     leaves nothing behind, and Back returns to the map with the place still
     open, because the panel is an address of its own.

     The other links on a place — the website, the phone number — keep their new
     tab. Those are somewhere else to go. This one is where the video is. */
  function reelFallback(place, key) {
    return el('p', { className: 'reel-fallback' }, [
      TTBTrack.click(
        el('a', { href: place.reel, textContent: t(key) }),
        'reel_open', { place: place.name }
      )
    ]);
  }

  /* Instagram's embed page posts the height it came out at to whoever framed
     it — the message embed.js listens for, taken here instead. It arrives
     once the post has drawn and again whenever the post changes shape, and it
     is stored as the ratio of the frame rather than as a height in pixels, so
     a phone turned on its side keeps a whole reel rather than a wrong number.
     If it never arrives the frame keeps the shape it opened at, which is the
     shape of a reel; nothing here can leave a player with no room. */
  function wireReelMeasure() {
    window.addEventListener('message', function (ev) {
      if (!/^https:\/\/(www\.)?instagram\.com$/.test(ev.origin)) return;

      var frames = dom.detail.querySelectorAll('.reel-frame.is-instagram iframe');
      var frame = null;
      for (var i = 0; i < frames.length; i++) {
        if (frames[i].contentWindow === ev.source) { frame = frames[i]; break; }
      }
      if (!frame) return;

      var data = ev.data;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (e) { return; }
      }

      var details = (data && data.details) || data;
      var height = Number(details && details.height);
      var width = frame.offsetWidth;
      if (!height || !width || height < 100) return;

      frame.parentNode.style.aspectRatio = width + ' / ' + height;
    });
  }

  function photoGrid(place) {
    var base = 'photos/' + place.id + '/';
    var grid = el('div', { className: 'photo-grid' });

    place.photos.forEach(function (file, i) {
      var button = el('button', {
        type: 'button',
        'aria-label': t('photoOf', { n: i + 1, total: place.photos.length })
      }, [
        el('img', {
          src: base + file,
          alt: place.name + ' — ' + t('photoOf', { n: i + 1, total: place.photos.length }),
          loading: 'lazy',
          decoding: 'async'
        })
      ]);
      button.addEventListener('click', function () {
        TTBTrack.event('photo_open', { place: place.name, photo_index: i + 1 });
        openLightbox(place, i, button);
      });
      grid.appendChild(button);
    });

    return grid;
  }

  /* ------------------------------------------------------------------ list */

  /* ---------------------------------------------------------------- search
   * Accents are the whole problem: nobody types Telliskivi Šašlõkk with the
   * carons, and Põhja Konn with the tilde. So both sides of every comparison
   * are folded down to plain unaccented lowercase first — NFD splits a letter
   * from its marks, and the marks are dropped. The dotless Turkish i has no
   * decomposition of its own, so it is mapped by hand.
   *
   * What is searched is what a person could reasonably remember: the name,
   * the street, the type labels in whatever language they are reading, and
   * the dishes. Not the write-ups, which would match half the map on a word
   * like "good" and give no clue why.
   */
  function fold(value) {
    var out = String(value == null ? '' : value).toLowerCase();
    try { out = out.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* older engine */ }
    return out.replace(/[\u0131\u0130]/g, 'i').replace(/\u00f8/g, 'o').replace(/\u00df/g, 'ss');
  }

  /* Every language at once, not the one on screen. Somebody reading the map
     in Turkish still types "bakery" half the time, and somebody reading it in
     English may well know the place as a pagariäri. So a type carries all
     ten of its labels into the index and any of them matches, whatever the
     switcher happens to say.
     Names, streets and dishes are never translated, so they go in once.
     The index is built once from data that cannot change afterwards; folding
     seventy-odd of these on every keystroke would be work for nothing. */
  var hayIndex = null;

  /* Every label one entry of a translated list carries, in one string: a
     type's ten out of data/taxonomy.json, or a cuisine's out of
     data/cuisines.json, whichever list is handed in. Nothing for an id the
     list does not hold. The index below reads the types this way, and the
     find bar reads both lists this way for the Google half of the city. */
  function labelWords(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        var entry = list[i];
        return Object.keys(entry).map(function (k) {
          return k === 'id' ? '' : entry[k];
        }).join(' ');
      }
    }
    return '';
  }

  function buildSearchIndex() {
    hayIndex = {};
    state.places.forEach(function (place) {
      hayIndex[place.id] = fold([
        place.name,
        place.address,
        (place.types || []).map(function (id) { return labelWords(state.types, id); }).join(' '),
        (place.mustOrder || []).join(' ')
      ].join(' '));
    });
  }

  /* Every word has to land somewhere, so "telliskivi kohvik" narrows rather
     than widening the way a plain substring match on the whole phrase would.

     A word of five letters or more is also tried with another ending, so
     that the endings eleven languages put on a word still reach the label it
     came from: "kohvikus" reaches Kohvik, "kahvila" reaches Kahvi, "пиццу"
     reaches Пицца, "kebabi" the kebab shops. That is the cheap end of
     stemming, and the only end this site can afford in eleven languages;
     sameWord() below is the rule and says what it replaced.

     And a word of five letters or more that still landed nowhere is allowed
     one slip against a whole word of the haystack — a letter missing, one
     too many, one wrong, or two the wrong way round — because the words
     people type into a food search are exactly the ones nobody can spell:
     "cappucino", "expresso", "croissnt". One slip and no more, and only at
     five letters, so "bar" never reaches "bor" and a long word does not
     drift into a different one.

     Three when every word is there as typed, two when any of them reached
     the haystack only with another ending, one when any of them reached it
     only by a slip, nought when a word landed nowhere. The kinds of hit are
     told apart so that what was typed can be drawn above what it might have
     meant: "burgers" is the places that say burgers first and the ones
     called Burger after them — and a slip is only offered at all when
     nothing carries the words as typed; see bestOnly(). Three searches
     ask this of a haystack — the column's, and each half of the find bar's
     — which is why it is one function and not a loop in each. */
  function hasWords(hay, words) {
    var hit = 3;
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      if (hay.indexOf(word) !== -1) continue;
      if (word.length < 5) return 0;
      if (wordAs(hay, word)) {
        hit = Math.min(hit, 2);
        continue;
      }
      if (!hayWords(hay).some(function (w) { return oneSlip(word, w); })) return 0;
      hit = 1;
    }
    return hit;
  }

  /* Whether `h`, a whole word of a haystack, is `word` with another ending:
     its last one or two letters taken off, four left at the least —
     "kohvikus" is kohvik, "burgers" burger, "kebabi" kebab — or swapped for
     as many — "пиццу" is пицца, "pizze" pizza.

     Until November 2026 the rule was the word less its last two letters,
     looked for anywhere in the haystack, and four letters two words happen
     to share are not an ending. "pasta" answered with the pastry shops,
     which the README had down as the price of it, and the price turned out
     to be the whole class: "store" was every restoran in town, seven hundred
     of them, "bread" the places that serve breakfast, "asian" the
     Caucasian kitchens by way of Kaukaasia, "ramen" a bakery by way of its
     salted caramel, "chinese" somewhere called Veg Machine. Asked of every word of five
     letters the city's haystacks carry, the old rule brought 8,926 rows that
     did not have the word; this one brings 4,479, every one of them among
     the old ones, and what went is that list.

     What it gives up is an ending against a longer word: "pagarid" is pagar
     and pagari and no longer pagariäri, "mexico" is not mexican. The first
     is still found by "pagar", which is in it; the second is what `words`
     on a cuisine in data/cuisines.json is for, and the words the bar offers
     under the field — findWords() — are where a word that might have been
     meant is shown now rather than guessed at. And two words one letter
     apart at the end are still one word to it — "fried" reaches Fries —
     which no rule without a dictionary tells from пиццу and пицца. */
  function sameWord(word, h) {
    var keep = Math.max(4, word.length - 2);
    if (h.length < keep || h.length > word.length) return false;
    return h.length < word.length ? word.indexOf(h) === 0 : h.slice(0, keep) === word.slice(0, keep);
  }

  /* The whole word of a haystack that `word` is with another ending, or
     nothing. */
  function wordAs(hay, word) {
    var words = hayWords(hay);
    for (var i = 0; i < words.length; i++) {
      if (sameWord(word, words[i])) return words[i];
    }
    return '';
  }

  /* A haystack's words, split once and kept: an ending and a slip are each
     tried against every word of eleven hundred haystacks on a keystroke
     that matched nothing as typed, and splitting each of them again every
     time would be the bulk of the work. Keyed by the haystack itself, which is built once
     and never changes. */
  var hayWordsCache = {};
  function hayWords(hay) {
    var got = hayWordsCache[hay];
    if (!got) {
      got = hay.split(/[\s\/,.;:()&'"\u2019+-]+/);
      hayWordsCache[hay] = got;
    }
    return got;
  }

  /* Whether two words are one keystroke apart: one letter inserted,
     dropped or changed, or two neighbours swapped. Walked once from each
     end rather than by the full edit-distance table, since the only
     question is "one or not". */
  function oneSlip(a, b) {
    var la = a.length;
    var lb = b.length;
    if (a === b || Math.abs(la - lb) > 1 || lb < 4) return false;
    var i = 0;
    while (i < la && i < lb && a.charAt(i) === b.charAt(i)) i++;
    var ja = la - 1;
    var jb = lb - 1;
    while (ja >= i && jb >= i && a.charAt(ja) === b.charAt(jb)) { ja--; jb--; }
    if (la === lb) {
      if (ja === i) return true;
      return ja === i + 1 && a.charAt(i) === b.charAt(ja) && a.charAt(ja) === b.charAt(i);
    }
    return ja < i + 1 && jb < i + 1;
  }

  /* A slip is a guess, and a guess is only worth showing when nothing
     answered the words themselves: "pizza" should not bring in somewhere
     called Piazza under the pizzerias it found. So once any row carries the
     words as typed, the rows that only slipped in go. Another ending is a
     guess as well, and not a better one than a slip — "expresso" reaches
     somewhere called Express by its ending and the espresso bars only by a
     slip — so an ending does not push the slips out; it is drawn above them.
     `level` is every row the search tried, by id, so the find bar's two
     halves are judged together: a slip among the city's rows goes when one
     of mine answered the word itself. */
  function bestOnly(rows, level) {
    var best = 0;
    for (var id in level) best = Math.max(best, level[id]);
    if (best < 3) return rows;
    return rows.filter(function (row) { return level[row.id] > 1; });
  }

  /* The column's test is whether a place is in or out, and its list is
     ordered by distance: a row that reached it by another ending is visible
     for what it is among seventy-odd. `level` is filled in for bestOnly(). */
  function matches(place, words, level) {
    var hit = hasWords((hayIndex && hayIndex[place.id]) || '', words);
    if (level) level[place.id] = hit;
    return hit > 0;
  }

  function searchWords() {
    var q = fold(state.q).replace(/\s+/g, ' ').replace(/^ | $/g, '');
    return q ? q.split(' ') : [];
  }

  var searchTimer = null;

  /* How many places the last drawing of the column left on screen, which is
     what the search report says it found — nought is a search that found
     nothing, and /admin/found marks those. */
  var searchHits = 0;

  function setQuery(value) {
    var next = String(value == null ? '' : value);
    if (dom.search.value !== next) dom.search.value = next;
    if (next === state.q) return;
    /* Typing here puts an answer away, the same as pressing a chip does: the
       search narrows the map, and an answer is not the map. The redraw below
       covers both, and the early return above is what lets showAnswer() call
       this to clear the field without clearing the answer it is about to set. */
    forgetAnswer({ redraw: false });
    state.q = next;
    dom.searchClear.hidden = !next;
    renderList();
    trackSearch(next);
  }

  /* One event per search rather than one per keystroke: the report should say
     what people went looking for, not watch them spell it. */
  function trackSearch(q) {
    if (searchTimer) clearTimeout(searchTimer);
    var term = q.trim();
    if (term.length < 2) return;
    searchTimer = setTimeout(function () {
      TTBTrack.event('search', { search_term: term.toLowerCase(), scope: 'map', results: searchHits });
    }, 900);
  }

  /* ------------------------------------------------------------------ find
   * The bar across the top of the map, and the one thing on this page that
   * can answer for somewhere I have never been.
   *
   * WHY IT IS NOT THE FIELD IN THE PLACES COLUMN
   *
   * #list-search narrows what the map is already showing. That is its whole
   * job and it is a good one: seventy-six places, every one of them written
   * up, and the field tells you which of them was the ramen. This bar answers
   * the other question — "is Riva on here at all" — over the eleven hundred
   * Google venues as well, and nearly everything it finds has no write-up
   * behind it. Folding the two into one field would have made the column's
   * search return a thousand places nobody has visited, which is not the list
   * being searched any more. index.html carries the same argument at the
   * markup.
   *
   * WHERE THE ROLL COMES FROM, AND WHY NOT FROM THE DATABASE PER KEYSTROKE
   *
   * /api/v1/find, once, on the first keystroke — the map's own places merged
   * over google_venues, deduplicated and cached five minutes. It is not asked
   * for on the way in: somebody who opens the map and never types has no use
   * for it, and it is the largest answer this page could ask for.
   * data/cuisines.json comes in ahead of it, through the same loadCuisines()
   * the chat uses, so the roll's kitchens have their ten labels by the time
   * they are folded.
   *
   * A `?q=` route querying D1 was the obvious other shape and SQL could not
   * write it: SQLite has no accent folding, nobody types Põhjala with the
   * tilde or Šašlõkk with the caron, and no LIKE drops the marks. So the
   * roll is folded here, in the browser. Since November 2026 the server
   * folds the same roll in its own memory and answers /api/v1/find?q= by the
   * rules below — functions/api/_find.js, which copies fold(), hasWords(),
   * wordAt(), findTier(), findSays(), findScore() and the order of
   * findHits() for the iOS app and the pickers. This bar is the one reader
   * still searching its own copy; until it asks that route instead, a change
   * to how a word is matched is made in both files.
   *
   * WHAT IS SEARCHED ON EACH SIDE, WHICH IS NEARLY THE SAME THING NOW
   *
   * The map's own places go through hayIndex above — the name, the street,
   * the type labels in all eleven languages, and the dishes — so "pagariäri"
   * and "bakery" both find the bakery whichever language the page is being
   * read in; and, once the roll is in, what Google files each of them as
   * cooking, in the same eleven languages, which /api/v1/find lends a place of
   * mine off its linked row so that "thai" reaches my Thai place whether or
   * not its write-up says the word. A Google venue used to be matched on a
   * name and a street and nothing else, so "pizza" found the pizzerias with
   * pizza in the name and missed the fifty-odd the export files under it,
   * and "beer" found nothing at all. The roll carries its kinds now —
   * `types`, the map's own seven words, and `kitchens`, the directory's
   * cuisines — and findHay says each of them in all eleven languages, so "õlu",
   * "пиво" and "beer" all reach the pubs; and Google's own `category` —
   * "Kebab Shop", "Cocktail Bar" — which is the most exact thing the export
   * knows about a place, and is matched here and never printed; and its
   * `tags`, everything else Google files the place as — a bakery is a pastry
   * shop and a dessert shop too — matched the same way and lent to a place
   * of mine off its linked row with the kitchens. Hidden tags, over the
   * whole city rather than the places I wrote up; tagsFor() in
   * functions/api/places.js is what they are. And `serves`, on either half:
   * what somebody who ate there says a place serves, out of
   * data/serves.json — the burger at a smokehouse, the pelmeni at F-Hoone —
   * which no tag of Google's knows.
   *
   * What is still not the same: a place of mine is searched by its dishes and
   * a Google one is not, because the export does not know any. Better
   * matching on my own places than on Google's is the honest asymmetry — I
   * know more about them.
   *
   * WHAT THE BAR UNDERSTANDS, AND WHAT IT LEAVES TO THE CHAT
   *
   * The field is read with the chat's own reader, TTBAsk.read() in
   * assets/ask.js, before it is matched, for the two reasons the chat reads
   * with it: the vocabulary is already in eleven languages, and the wishes a
   * sentence carries are not words a name contains. So "pizza near me" is
   * "pizza" and a wish to be near, "cheap ramen" is "ramen" in the two lower
   * price bands, and "somewhere for beer" loses "somewhere" and "for" before
   * anything is looked for. The words left over are matched as substrings,
   * the way they always were, because a dropdown redraws on every letter and
   * "piz" has to find the pizzerias before the word is finished — which is
   * also why the reader's kinds are not the matcher: a label reaches the
   * haystack in every language it has, so the typed word finds it in
   * whichever one it was typed in, whole or not.
   *
   * Three wishes are honoured: near me, cheap and fancy. "Open now" is the
   * one the reader hands over that the bar cannot answer — nothing in the
   * roll carries a week of hours — so those words fall away and the rest of
   * the sentence is answered; the chat is where that question goes. And a
   * place to be near — "pizza near Kalamaja" — is words like any other: a
   * street lands on the rows whose address carries it, a district on nothing,
   * and the bar does not go to the geocoder for it. Finding somewhere is
   * still looking one place up; the chat is what measures from a landmark.
   *
   * WHERE YOU ARE
   *
   * Nearness is measured from the dot the locate button draws, and only from
   * that — the rule the list, the card and the chat keep, for the same
   * reason: a distance on a row reads as a distance from you, so it is
   * printed only once it is. With a dot in reach of the map, every row says
   * how far, and my own places come nearest first the way the list does.
   * Said "near" — "nearby pizza", "lähim kohvik", "ближайший бар" — and the
   * city's half goes nearest first too, instead of best first. Said
   * "near" with no dot yet, and the device is asked once, through the same
   * events the locate button's press goes through, so the dot appears and
   * the map frames it exactly as if the button had been pressed — the chat
   * does the same for "near me", and the browser's own permission prompt is
   * the right thing to see for exactly that request. Refused, unavailable or
   * slow, and the rows stand in their usual order under a line saying the
   * location could not be had, and the bar does not ask again on every
   * letter of the next word.
   *
   * ZOOMED IN, IT SEARCHES WHAT IS ON SCREEN
   *
   * The whole city until the map has been zoomed in past the view that
   * frames all of my places, and the part of it on screen after that —
   * falling back to the whole city when nothing there answers. findArea()
   * is the rule and says what it leaves alone.
   *
   * WHAT PICKING ONE DOES
   *
   * One of mine is selectPlace(), the same as pressing its pin. A Google one
   * is a stand-in dropped on the map — the machinery a list and the chat
   * already use — and then selectPlace() on that, so a venue with no write-up
   * opens the same card a list's would. The phone, the website and the week
   * are not in the roll, so they are fetched for that one venue from
   * /api/venues?ids= and folded into the card when they land. The card is
   * drawn before they arrive and stands without them; nothing on this page
   * waits on /api/*.
   *
   * WHAT ENTER DOES
   *
   * Every result on the map at once, and nothing else there, with arrows on
   * the card to walk them and Search this area once the map is moved. The
   * one time this bar narrows the map; RESULTS below is the whole of it.
   */

  /* How many rows each group offers. Mine open the dropdown, three at most,
     best by Google's reviews; everything after them — the rest of mine
     among the city's — goes in the order `rank` puts the whole export in,
     so a place of mine a word reaches is still in the dropdown, only no
     longer ahead of a better one for being mine. That group is a way to one
     place rather than a directory — /admin/google is the directory, and the
     note at the foot of the list says so when there are more. See THE ORDER
     above findOrder(). */
  var FIND_MINE = 3;
  var FIND_CITY = 16;

  /* The roll behind /api/v1/find once it has arrived, the folded haystack
     beside it, and what has been drawn — the last so the arrow keys have
     something to walk without reading the DOM back. */
  var findRoll = null;
  var findHay = null;
  var findKind = null;
  var findAsking = null;
  var findRows = [];
  var findTrackTimer = null;

  /* data/cuisines.json, once the roll has brought it in, and what Google
     files each place of mine as cooking and tags it as — folded, the
     kitchens in eleven languages, by the map's own id. The two halves of the reader's vocabulary the map does not
     load on the way in: both are empty until the first keystroke, and a
     place is matched on what is known so far. */
  var findCuisines = [];
  var findLent = {};
  /* The kitchens a place of mine is lent off its linked Google row, by the
     map's id, as kitchen ids — what More like it matches on, where findLent
     above is the same thing folded into words for the find bar. */
  var findKitchens = {};

  /* Every tag some row of the roll carries, as it arrived, for the words the
     bar offers under the field — findVocabulary(). */
  var findTags = {};

  /* What data/serves.json says a place of mine serves, folded, by its id:
     the roll brings it, and unlike what Google lends it is part of what the
     place is — findMine() ranks by it as it does by the dishes. */
  var findServes = {};

  /* Google's numbers for a place of mine, by the map's id, off the row the
     export has tied to it: { rating, reviews, rank, category }. Only for
     ordering —
     a row of the bar never prints them. Empty until the roll is in, and for
     a place the export has no linked row for. */
  var findRated = {};

  /* The one reading of the device this bar makes, while it is in the air,
     and whether it came back with nothing — after which the bar does not ask
     again for the life of the page. The locate button still can, and a dot
     it draws is used the moment it is there. */
  var findLocating = null;
  var findNoFix = false;

  /* Where the map stood the moment this bar first flew it somewhere, so that
     emptying the field can put it back — see "clearing it puts it back"
     under setFind() below. Set on the first pick of a search and read once,
     on the way out; a second pick in the same search does not overwrite it,
     so three places looked up in a row still land back on the view the
     visitor had before any of them. It is also the view findArea() holds
     the search to while it is set, for the same reason. */
  var findReturn = null;

  /* The roll, once. A second call while the first is in the air joins it
     rather than asking again, and a failure is remembered as an empty roll:
     the map's own places still answer, the city half simply does not appear,
     and the bar does not retry on every letter of a word somebody is still
     typing. */
  function findLoad() {
    if (findRoll) return Promise.resolve(findRoll);
    if (findAsking) return findAsking;
    findAsking = loadCuisines().then(function (cuisines) {
      findCuisines = cuisines;
      return getJSON('/api/v1/find');
    }).then(function (answer) {
      var rows = [];
      var list = Array.isArray(answer) ? answer : (answer && answer.places) || [];
      /* Only what this bar can actually offer: a venue with no point cannot
         be dropped on the map, and one of my own is already in state.places
         and is searched properly there — what the roll adds for one of mine
         is the kitchens and the tags lent to it, kept here by its id. */
      findHay = {};
      findKind = {};
      findLent = {};
      findKitchens = {};
      findRated = {};
      findTags = {};
      findServes = {};
      for (var i = 0; i < list.length; i++) {
        var row = list[i];
        if (!row || !row.name) continue;
        (row.serves || []).forEach(function (word) { findTags[word] = true; });
        if (byMapId(row.id) || (row.mapId && byMapId(row.mapId))) {
          var lent = (row.kitchens || []).map(kitchenWords).concat(row.tags || []).join(' ');
          if (lent) findLent[row.mapId || row.id] = fold(lent);
          if (row.kitchens && row.kitchens.length) findKitchens[row.mapId || row.id] = row.kitchens;
          (row.tags || []).forEach(function (tag) { findTags[tag] = true; });
          if (row.serves && byMapId(row.id)) findServes[row.id] = fold(row.serves.join(' '));
          findRated[row.mapId || row.id] = {
            rating: row.rating,
            reviews: row.reviews,
            rank: row.rank,
            category: row.category || ''
          };
          continue;
        }
        findKeep(row, rows);
      }
      findRoll = rows;
      return findRoll;
    }).catch(function () {
      findRoll = [];
      findHay = {};
      findKind = {};
      findRated = {};
      return findRoll;
    });
    return findAsking;
  }

  /* A kitchen's ten labels: a cuisine's out of data/cuisines.json, or a
     type's, because the directory files a place under `pub`, `coffee`,
     `bakery`, `vegan` and `fine-dining` as well — KITCHENS in
     functions/api/venues.js is the list, and it reaches into both files. */
  function kitchenWords(id) {
    return labelWords(findCuisines, id) || labelWords(state.types, id);
  }

  /* The two price bands the reader can ask for, held to: cheap is the lower
     two of the map's four, fancy the upper two, and a row the export gives
     no price to is offered as neither, since it cannot be claimed cheap. */
  function findPriced(place, wish) {
    if (!wish.cheap && !wish.fancy) return true;
    if (typeof place.price !== 'number') return false;
    return wish.cheap ? place.price <= 2 : place.price >= 3;
  }

  /* The point to measure from: the dot, when it is within reach of the map
     — measureList()'s own test, so the bar and the list agree on when a
     reading is worth printing. No dot, and a field that asked to be near the
     visitor themself, and the device is asked, once; the redraw when it
     answers is what puts the distances on. Null is never a failure. */
  function findFrom(wish) {
    if (hereMarker) return measureList(state.places).here ? hereMarker.getLatLng() : null;
    if (wish.nearby && !wish.near && !findNoFix && !findLocating) {
      findLocating = locateOnce().then(function (point) {
        findLocating = null;
        if (!point) findNoFix = true;
        if (state.find) renderFound();
      });
    }
    return null;
  }

  /* One of the map's own, by id, and only those — byId() would also answer
     with a stand-in, and a stand-in is exactly what the dedupe above is
     trying to drop. */
  function byMapId(id) {
    for (var i = 0; i < state.places.length; i++) {
      if (state.places[i].id === id) return state.places[i];
    }
    return null;
  }

  /* THE ORDER

     Two groups, and the owner's rule for each. At most three of my own
     places open the dropdown — findMine() below orders them — and then
     everything else a field reaches, the rest of mine among the city's, by
     `rank`: where the export puts a place once Google's rating is weighed by
     how many people gave it, the same number /admin/google prints as
     "Best overall" and ranked() in tools/googlevenues.mjs works out. A place
     of mine past the first three is lent its linked row's rank by
     /api/v1/find, so it stands where the export would put it rather than
     ahead of everything for being mine; one the export has no row for goes
     under every ranked row, by the score. Neither number is printed on a row
     of the bar (see findRow()); they only decide the order.

     It used to be the most-reviewed first, on the argument that a review
     count is how well known somewhere is, and what that drew was a 4.2 in
     third place over a 4.9 because more tourists had passed the first — the
     owner's objection, and a fair one: a dropdown is read top to bottom as
     a ranking whether it means to be one or not. Then it was findScore(),
     which is rank's arithmetic with the bar's own prior; rank is the one
     the directory already prints, so the two pages cannot disagree.

     A name that starts with what was typed still goes first when the field
     is a name — "riva" is looking for Riva — but not when it is a kind of
     place: "sushi" is asking for sushi, and a 3.9 called Sushi Something is
     not better sushi than a 4.8 for the word it starts with. A kind is words
     that land in what Google files some matching row as — its category, its
     types, its kitchens — rather than only in names and streets. The
     reader's own vocabulary was the first test tried, and "sushi" is not in
     it, so the export's categories are the ones asked; `named` is that
     test, made by findHits() over the city's rows.

     Asked for somewhere near, with a dot to measure from, and the order is
     the distance instead: "nearby pizza" is a question about the corner you
     are standing on, not about which pizzeria is best. `away` is metres by
     id from that dot, or null when there is none in reach. Ahead of either
     order, the rows that carry the words as typed come before the rows that
     only reached them with another ending — see hasWords() — and within each, the rows
     the words land on squarely before the ones they only brush: see
     findTier() — and among those, the ones that ARE what was typed before
     the ones only filed beside it: see findSays(). And ahead of all of
     it, on both halves, the open before the temporarily closed: the bar
     leads with somewhere to go, and a shut door is there to be found by
     name rather than to be the best pizza in town. */
  function findOrder(words, wish, away, level, tier, says, named) {
    var q = words.join(' ');
    return function (a, b) {
      if (!a.closed !== !b.closed) return a.closed ? 1 : -1;
      if (level[a.id] !== level[b.id]) return level[b.id] - level[a.id];
      if (tier[a.id] !== tier[b.id]) return tier[b.id] - tier[a.id];
      if (says[a.id] !== says[b.id]) return says[b.id] - says[a.id];
      if (away && wish.nearby && away[a.id] !== away[b.id]) return away[a.id] - away[b.id];
      if (named) {
        var ah = fold(a.name).indexOf(q) === 0 ? 0 : 1;
        var bh = fold(b.name).indexOf(q) === 0 ? 0 : 1;
        if (ah !== bh) return ah - bh;
      }
      var ak = findRank(a);
      var bk = findRank(b);
      if (ak !== bk) return ak - bk;
      var as = findScore(findGoogle(a));
      var bs = findScore(findGoogle(b));
      if (as !== bs) return bs - as;
      return fold(a.name) < fold(b.name) ? -1 : 1;
    };
  }

  /* Google's numbers for a row of either half: a Google row carries its own,
     a place of mine borrows its linked row's out of findRated. */
  function findGoogle(row) {
    return byMapId(row.id) ? (findRated[row.id] || {}) : row;
  }

  /* Where the export ranks a row, 1 the best; a row it gave no rank goes
     under all of them. */
  function findRank(row) {
    var rank = findGoogle(row).rank;
    return typeof rank === 'number' ? rank : Infinity;
  }

  /* WHAT A PLACE IS, AGAINST WHAT IT IS FILED UNDER

     1 when every word lands at the start of a word of the place's name or
     of Google's category for it — the one word the export says a place is,
     "Coffee Shop", "Bakery", "Cafe" — and 0 when the words only reached it
     some other way. The taxonomy filed cafés, tea rooms and bakeries alike
     under `coffee`, whose label was Coffee/tea, so "coffee" landed squarely on
     all of them, and the best-rated of them were a bakery, a bakery and a
     matcha bar: Pulla, Bekker and Morii opened the dropdown over Kringel and
     two roasteries. The owner's objection, and the data agreed with it —
     Google calls the first Bakery and the other two Cafe. So a place that
     says the word, in its name or in what Google calls it, goes ahead of one
     that is only filed beside it; the rest are still offered, in the order
     they were. The split into Coffee and Tea that followed took the bakeries
     and the tea rooms off `coffee`, and this still orders a coffee shop ahead
     of a place Google only lends a coffee kitchen to. The dishes are deliberately not asked: Pulla's must-order is
     its coffee and it is still a bakery. A place of mine reads its linked
     row's category out of findRated, a Google row its own. Google's category
     is English, so a word typed in another language lands on names alone,
     and where nothing says it the order is what it was.

     And what data/serves.json says a place serves says it too: the word of
     somebody who ate there is worth at least Google's one word for the
     place, so the smokehouse with the burger stands among the places called
     Burger rather than under every one of them. */
  function findSays(row, words) {
    var name = fold(row.name);
    var mine = byMapId(row.id);
    var category = fold(mine ? (findRated[row.id] || {}).category || '' : row.category || '') + ' ' +
      (mine ? findServes[row.id] || '' : fold((row.serves || []).join(' ')));
    for (var i = 0; i < words.length; i++) {
      if (wordAt(name, words[i]) < 2 && wordAt(category, words[i]) < 2) return 0;
    }
    return 1;
  }

  /* The city's half: every row of the roll the words reach, inside `area`
     when there is one — null is the whole city; see findArea(). Unordered:
     findHits() puts it among the rest of mine and orders the lot. */
  function findCity(words, wish, area, level, tier, says) {
    var hits = [];
    if (!findRoll) return hits;
    for (var i = 0; i < findRoll.length; i++) {
      var row = findRoll[i];
      if (area && !area.contains([row.lat, row.lng])) continue;
      var hit = hasWords(findHay[row.id] || '', words);
      if (hit && findPriced(row, wish)) {
        level[row.id] = hit;
        tier[row.id] = findTier(fold(row.name), findKind[row.id] || '', fold(row.address || ''), words);
        says[row.id] = findSays(row, words);
        hits.push(row);
      }
    }
    return hits;
  }

  /* How good Google says a row is, for ordering and nothing else: the score,
     as if FIND_PRIOR more people had also reviewed it and given the city's
     average. A place with thousands of reviews keeps its own number almost
     exactly; one with a handful is mostly the average until more people
     agree. The export's 1,111 venues average 4.4, and a quarter of them
     have fewer than ninety-odd reviews; fifty is about half that —
     enough that "pizza" opens on a 4.9 from 455 rather than a 5.0 from 20,
     and not so much that a well-liked new place is buried. No score at all
     is -1, under every row that has one. It orders the three places of mine
     that open the dropdown, and breaks ties under `rank` in the rest. */
  var FIND_PRIOR = 50;
  var FIND_MEAN = 4.4;
  function findScore(row) {
    if (typeof row.rating !== 'number') return -1;
    var n = typeof row.reviews === 'number' ? row.reviews : 0;
    return (n * row.rating + FIND_PRIOR * FIND_MEAN) / (n + FIND_PRIOR);
  }

  /* Mine: the words as typed ahead of the words by their endings and their
     slips, then the squarest hits ahead of the glancing ones — findTier() —
     then the ones that are what was typed ahead of the ones filed beside it
     — findSays() — then nearest first when the field asked to be near and there is a dot
     — the city's rule, so the three do not open on whichever is closest to a
     visitor who asked for the best — else best first by Google's
     reviews — findScore() over the numbers lent to it, so a place the export
     has no row for comes after every one it has — and the catalogue's own
     order as the last tiebreak, spelled out rather than left to the sort,
     which older engines do not keep stable. The first FIND_MINE of these open
     the dropdown; the rest join the city's. What a place of mine is, for the tier,
     is its types in eleven languages and its dishes: the haystack hayIndex is
     built from, cut into its three parts. The kitchens Google lends it are
     in the haystack the place is found by and not in the one it is ranked
     by, because what I filed a place under outranks what Google calls it:
     Kringel is a Coffee Shop to Google and a Bakery to me, and "coffee"
     opened on it over every place I had filed as Coffee. Lent a word and
     not filed under it, a place still answers — as a 1, under every place
     the word lands on squarely; see findTier(). */
  function findMine(words, wish, away, area, level, tier, says) {
    var hits = [];
    var order = {};
    for (var i = 0; i < state.places.length; i++) {
      var place = state.places[i];
      /* Shut for good, and it is not an answer: a place found here is a
         place somebody sets off for. Shut for now is one — it used to be
         left out too, and typing the name of a place whose sign is still up
         answered "Nothing matches" — but it says so on its row, and it
         stands under every open place the words reach: see findRow(). */
      if (place.closed && !isPaused(place)) continue;
      if (area && !area.contains([place.lat, place.lng])) continue;
      var serves = findServes[place.id] || '';
      var hay = ((hayIndex && hayIndex[place.id]) || '') + ' ' + serves + ' ' + (findLent[place.id] || '');
      var hit = hasWords(hay, words);
      if (hit && findPriced(place, wish)) {
        level[place.id] = hit;
        tier[place.id] = findTier(fold(place.name), fold([
          (place.types || []).map(function (id) { return labelWords(state.types, id); }).join(' '),
          (place.mustOrder || []).join(' ')
        ].join(' ')) + ' ' + serves, fold(place.address || ''), words);
        says[place.id] = findSays(place, words);
        order[place.id] = i;
        hits.push(place);
      }
    }
    hits.sort(function (a, b) {
      if (!a.closed !== !b.closed) return a.closed ? 1 : -1;
      if (level[a.id] !== level[b.id]) return level[b.id] - level[a.id];
      if (tier[a.id] !== tier[b.id]) return tier[b.id] - tier[a.id];
      if (says[a.id] !== says[b.id]) return says[b.id] - says[a.id];
      if (away && wish.nearby && away[a.id] !== away[b.id]) return away[a.id] - away[b.id];
      var as = findScore(findRated[a.id] || {});
      var bs = findScore(findRated[b.id] || {});
      if (as !== bs) return bs - as;
      return order[a.id] - order[b.id];
    });
    return hits;
  }

  /* HOW SQUARELY THE WORDS LAND

     hasWords() says whether every word is somewhere in a haystack, and a
     substring is a generous somewhere. "riva" is inside Müürivahe, so it
     answered with every place on that street and put Riva itself among
     them; "bar" is the start of barato, which is Portuguese and Spanish for
     cheap, so it answered with every cheap place of mine before a single
     bar. Both were hits by the rule and both read as a list in no order at
     all, which is what the owner called it.

     So each word is also asked where it landed, in three parts of the row:
     what it is called, what it is (its kinds, in every language, and for a
     place of mine its dishes) and where it is.

       3  at the start of a word of its name, or a whole word of what it is
          — "pizza" in Q Pizza Jaam, "sushi" in a row Google files as Sushi
          Restaurant. A word counts as whole with up to two letters left
          over, so that "burger" is a whole word of Burgers and "kohv" of
          kohvik, and "bar" of baari, but not of barato.
       2  at the start of a longer word of what it is, from four letters
          typed: "burg" on its way to Burgers. Three letters at the start of
          a longer word are too little to go on, and are a 0 — that is the
          case "bar" and barato were.
       1  inside a word of its name, or at the start of a word of its street:
          "kohvik" in Salt'sUp soolakohvik, "telliskivi" on Telliskivi.
       0  only ever inside a word of what it is or where it is — Müürivahe —
          or three letters at the start of a longer one.

     A row is as good as its weakest word, so "telliskivi kohvik" is a 1
     however good a kohvik it is. Within a tier the order is whatever the
     half already used — the best rated or the nearest — so "pizza" is still
     the best pizzerias first, whether or not they say so in the name; the
     tier only stops a place that was never about the word from standing
     among the ones that are. A 0 is dropped outright when anything on
     either half scored above it; see findHits(). A word that landed nowhere
     as typed is asked as the word it is with another ending, the way
     hasWords() found it, and one that only slipped in is given a 1 and left
     to bestOnly(). */
  function findTier(name, kind, where, words) {
    var low = 3;
    for (var i = 0; i < words.length && low > 0; i++) {
      var word = words[i];
      var n = wordAt(name, word);
      var k = wordAt(kind, word);
      var w = wordAt(where, word);
      if (!n && !k && !w && word.length >= 5) {
        word = wordAs(name, word) || wordAs(kind, word) || wordAs(where, word) || word;
        n = wordAt(name, word);
        k = wordAt(kind, word);
        w = wordAt(where, word);
      }
      var got;
      if (n >= 2 || k === 3) got = 3;
      else if (k === 2 && word.length >= 4) got = 2;
      else if (n === 1 || w >= 2) got = 1;
      else if (k || w) got = 0;
      else got = 1;
      low = Math.min(low, got);
    }
    return low;
  }

  /* Where one word falls in one folded string: 3 a whole word, give or take
     two letters of ending — none for a word of one or two letters, or "a"
     would be a whole word of every "ala" — 2 the start of a longer word; 1
     inside a word; 0 nowhere. The edges are the ones hayWords() splits on. */
  var WORD_EDGE = /[\s\/,.;:()&'"’+-]/;
  function wordAt(hay, word) {
    var best = 0;
    var from = 0;
    var i;
    while (best < 3 && (i = hay.indexOf(word, from)) !== -1) {
      if (i === 0 || WORD_EDGE.test(hay.charAt(i - 1))) {
        var end = i + word.length;
        var j = end;
        while (j < hay.length && !WORD_EDGE.test(hay.charAt(j))) j++;
        best = Math.max(best, j - end <= (word.length < 3 ? 0 : 2) ? 3 : 2);
      } else {
        best = Math.max(best, 1);
      }
      from = i + 1;
    }
    return best;
  }

  /* The rows worth showing once the tiers are in: every one, unless some
     row on either half scored above nought, in which case the noughts go.
     Only then, so that a street somebody half-remembers the middle of still
     finds something when nothing else does. */
  function firmOnly(rows, tier, firm) {
    if (!firm) return rows;
    return rows.filter(function (row) { return tier[row.id] > 0; });
  }
  function anyFirm(rows, tier) {
    return rows.some(function (row) { return tier[row.id] > 0; });
  }

  /* THE PART OF THE MAP THE BAR SEARCHES

     The whole city, until the visitor has zoomed in; then the part of it on
     screen. Somebody who has zoomed into Kalamaja and types "coffee" is
     asking about Kalamaja — the map is already telling us where they are
     looking — and the first answers should be the ones they can see. The
     map as it opens is framed on all of my places, so "zoomed in" is judged
     against that: closer than the zoom that fits every place of mine by
     more than half a level. Zoom back out, or load the page again, and the
     bar searches everywhere.

     The view is the one the visitor chose, not one this bar flew to. After
     a pick the map sits at FOCUS_ZOOM on that one place, and a second
     search from there would otherwise be held to a few streets around the
     first answer; findReturn is the view from before any pick, and it is
     the one read while it is held.

     Null for the whole city, and always null for a field that asked to be
     near — "coffee near me" is measured from the dot, which is its own
     answer to "where", and the two would only argue. */
  function findArea(wish) {
    if (!map || wish.nearby || !state.places.length) return null;
    var view = findReturn || { bounds: map.getBounds(), zoom: map.getZoom() };
    var whole = map.getBoundsZoom(L.latLngBounds(state.places.map(function (p) {
      return [p.lat, p.lng];
    })));
    return view.zoom > whole + 0.5 ? view.bounds : null;
  }

  /* THE WORDS UNDER THE FIELD

     While somebody is still typing, the bar offers the words it knows that
     begin the way the field does, above the places: "pas" is pasta and
     pastry shop, each with how many places a press would bring. A press
     puts the word in the field and the search is that word, as typed.

     It is the answer to what an ending used to guess at — sameWord() has
     that story. Four letters are not enough to know which word was meant,
     and the bar does know every word it can be asked for, so it shows them
     and the visitor chooses. The words are the hidden half of the search
     made visible: a kind of place and a cuisine in the language being read,
     the `words` either carries in no language in particular — cappuccino,
     matcha, pasta — and the tags Google files the city's places under,
     which are English because Google's are, and what data/serves.json says
     a place serves. Lowercase, because they are
     something to type and not the name of anything.

     A word is offered when it starts with the field, or one of its later
     words does — "shop" is pastry shop — and never the field itself, which
     is already typed. When nothing at all answered, the net is wider: a
     word one slip from what was typed, or one that begins with it less its
     ending, so "mexico" with nothing to show for it offers mexican. Three
     at most, the ones a press brings most places for first; a word that
     would bring none is not offered.

     The count is findHits() asked about the word, so it is what a press
     shows — the part of the map on screen included — and it is asked of
     three words, after a cheaper count has chosen which three. */
  var FIND_WORDS = 3;
  var findVocab = null;

  /* Every word the bar can offer, folded once per roll and per language. */
  function findVocabulary() {
    if (findVocab && findVocab.lang === state.lang && findVocab.roll === findRoll) return findVocab.words;
    var seen = {};
    var words = [];
    var add = function (text) {
      text = String(text || '').toLowerCase().replace(/\s+/g, ' ').replace(/^ | $/g, '');
      var key = fold(text);
      if (key.length < 3 || seen[key]) return;
      seen[key] = true;
      words.push({ text: text, fold: key });
    };
    state.types.concat(findCuisines).forEach(function (entry) {
      String(entry[state.lang] || '').split('/').forEach(add);
      String(entry.words || '').split('/').forEach(add);
    });
    Object.keys(findTags).forEach(add);
    findVocab = { lang: state.lang, roll: findRoll, words: words };
    return words;
  }

  /* How many places carry `words` as typed, on both halves and the whole
     city: enough to order the candidates by, and a fraction of findHits(). */
  function findCount(words) {
    var n = 0;
    var i;
    for (i = 0; i < state.places.length; i++) {
      var place = state.places[i];
      if (place.closed && !isPaused(place)) continue;
      var hay = ((hayIndex && hayIndex[place.id]) || '') + ' ' + (findServes[place.id] || '') + ' ' + (findLent[place.id] || '');
      if (hasWords(hay, words) === 3) n++;
    }
    for (i = 0; findRoll && i < findRoll.length; i++) {
      if (hasWords(findHay[findRoll[i].id] || '', words) === 3) n++;
    }
    return n;
  }

  /* The words to offer for a field, best first: { text, typed, n }, `typed`
     how many of its letters the field already holds. `nothing` is whether
     the field found no place at all. */
  function findWords(typed, nothing) {
    var q = fold(typed);
    if (q.length < 2) return [];
    var stub = nothing && q.length >= 5 && q.indexOf(' ') === -1 ? q.slice(0, Math.max(4, q.length - 2)) : '';
    var near = function (w) { return oneSlip(q, w); };
    var vocab = findVocabulary();
    var found = [];
    for (var i = 0; i < vocab.length; i++) {
      var word = vocab[i];
      if (word.fold === q) continue;
      var at = (' ' + word.fold).indexOf(' ' + q);
      var rank = at === 0 ? 0 : at > 0 ? 1 : -1;
      if (rank < 0 && stub && ((' ' + word.fold).indexOf(' ' + stub) !== -1 || hayWords(word.fold).some(near))) rank = 2;
      if (rank < 0) continue;
      var n = findCount(word.fold.split(' '));
      if (n) {
        found.push({
          text: word.text,
          typed: rank === 0 && fold(word.text.slice(0, q.length)) === q ? q.length : 0,
          rank: rank,
          n: n
        });
      }
    }
    found.sort(function (a, b) {
      return a.rank - b.rank || b.n - a.n || (a.text < b.text ? -1 : 1);
    });
    return found.slice(0, FIND_WORDS).filter(function (word) {
      var hits = findHits(word.text);
      word.n = hits.mine.length + hits.city.length;
      return word.n > 0;
    });
  }

  /* One word in the dropdown: the glass the field wears where a place has
     its pin, the word with the letters still to type in the heavier weight,
     and under it how many places it brings. A button like every other row,
     so the arrows reach it and Enter presses it. */
  function findWordRow(word) {
    var glass = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    glass.setAttribute('class', 'find-pin');
    glass.setAttribute('viewBox', '0 0 24 24');
    glass.setAttribute('aria-hidden', 'true');
    glass.setAttribute('focusable', 'false');
    var lens = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    lens.setAttribute('cx', '11');
    lens.setAttribute('cy', '11');
    lens.setAttribute('r', '6');
    var handle = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    handle.setAttribute('d', 'M15.5 15.5L20 20');
    glass.appendChild(lens);
    glass.appendChild(handle);

    var row = el('button', { type: 'button', className: 'find-row is-word' }, [
      glass,
      el('span', { className: 'find-text' }, [
        el('span', { className: 'find-name' }, [
          document.createTextNode(word.text.slice(0, word.typed)),
          el('b', { textContent: word.text.slice(word.typed) })
        ]),
        el('span', {
          className: 'find-where',
          textContent: word.n === 1 ? t('listCountOne') : t('listCount', { n: word.n })
        })
      ])
    ]);
    row.addEventListener('click', function () {
      TTBTrack.event('find_word', { search_term: state.find.trim().toLowerCase(), word: word.text });
      setFind(word.text);
      dom.findInput.focus();
    });
    return row;
  }

  /* One row in the dropdown: a pin, a name, and under it the street, with
     how far it is in front once the map knows where you are. `mine` is what
     puts the pin in the accent, and it is the whole of what the two groups
     look like from a distance.

     NO SCORE ON A ROW, AND THAT IS NOT AN OVERSIGHT

     Google's number may only be printed where it is said to be Google's —
     "According to Google", see the rating column in db/schema.sql — and that
     phrase does not fit on the second line of a row beside an address. It
     shipped for an afternoon truncated to "According to Goo…", which is the
     attribution failing while the number survived, and that is exactly the
     wrong half to lose. So a row is a name and a street, the card that opens
     carries the score with its attribution whole, and /admin/google is the page
     that sorts by one. */
  function findRow(place, mine, far) {
    var where = place.address || '';
    /* Temporarily closed, on a place of mine or a row of Google's — the only
       kind of shut the bar offers. The words lead the mono line, where the
       fact is read before the street is, and the name keeps the whole of
       its own; a pin with a broken outline is the dashed ring on the map
       said small. */
    var shut = place.closed ? t('venuesShutFor') : '';
    /* How far it is, ahead of the street on the same mono line — "450 m ·
       Kopli tn 16" — and only while the map knows where you are: see WHERE
       YOU ARE in the header. */
    var line = [shut, far, where].filter(Boolean).join(' \u00b7 ');

    var pin = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    pin.setAttribute('class', 'find-pin');
    pin.setAttribute('viewBox', '0 0 24 24');
    pin.setAttribute('aria-hidden', 'true');
    pin.setAttribute('focusable', 'false');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 21.2c4.3-4.2 6.4-7.5 6.4-10.2a6.4 6.4 0 1 0-12.8 0c0 2.7 2.1 6 6.4 10.2z');
    pin.appendChild(path);

    var row = el('button', {
      type: 'button',
      className: 'find-row' + (mine ? ' is-mine' : '') + (shut ? ' is-shut' : ''),
      'data-id': place.id,
      'aria-label': place.name + (shut ? ', ' + shut : '') + (where ? ', ' + where : '') + (far ? ', ' + far : '') +
        ', ' + (mine ? t('findOnMap') : t('findInCity'))
    }, [
      pin,
      el('span', { className: 'find-text' }, [
        el('span', { className: 'find-name', textContent: place.name }),
        el('span', { className: 'find-where', textContent: line })
      ])
    ]);
    row.addEventListener('click', function () { findPick(place.id, mine); });
    return row;
  }

  /* The field as it is read: runs of space made one, and none at either end. */
  function findTyped() {
    return state.find.replace(/\s+/g, ' ').replace(/^ | $/g, '');
  }

  /* What a field reaches, on both halves — the one reading the dropdown and
     the results after Enter both draw from, so the two can never disagree
     about what "ramen" found. `bounds`, when given, is the part of the map to
     hold the search to whatever the zoom: it is what Search this area passes.
     Without it the part of the map is findArea()'s to decide, and falls back
     to the whole city when nothing there answers. */
  function findHits(typed, bounds) {
    /* What was asked for, and the words to look for. The reader takes the
       wish phrases and the joins out, so "pizza near me" looks for "pizza";
       a field that is nothing but a wish — "nearby", "cheap", "lähedal" —
       looks for everything and lets the wish choose; and one the reader
       made nothing of — a letter, "the" — is looked for as typed, the way
       it always was, so the first letters of a name still bring the name. */
    var wish = readWish(typed, findCuisines);
    var words = wish.rest;
    if (!words.length && !wish.nearby && !wish.cheap && !wish.fancy) {
      words = fold(typed).split(' ');
    }

    /* Metres from the dot to every place on either roll, when there is a
       dot in reach, and what puts a distance on a row and the nearest first. */
    var at = findFrom(wish);
    var away = at ? measureFrom(at, state.places.concat(findRoll || [])) : null;

    /* Held to the part of the map on screen when the visitor has zoomed in
       — see findArea() — and let go again when nothing there answers: an
       empty dropdown over a zoomed map reads as "there is no coffee in
       Tallinn", when what it means is "not on these six streets". The note
       says which of the two it is showing. A slip only survives when nothing
       on either half answered better; see bestOnly(). Before the roll is in
       only mine are known, and the area is held on to until it is: the
       city's half may yet answer inside it. Asked about one part of the map
       by name, and there is no letting go: an empty answer is the answer.
       A part of the map where the words only brushed a street name — "riva"
       inside Müürivahe — counts as empty for that: see findTier(). */
    var area = bounds || findArea(wish);
    var outside = false;
    var level = {};
    var tier = {};
    var says = {};
    var mine = findMine(words, wish, away, area, level, tier, says);
    var city = findCity(words, wish, area, level, tier, says);
    if (!bounds && area && findRoll && !anyFirm(mine.concat(city), tier)) {
      area = null;
      outside = true;
      mine = findMine(words, wish, away, null, level, tier, says);
      city = findCity(words, wish, null, level, tier, says);
    }
    var firm = anyFirm(mine.concat(city), tier);
    mine = firmOnly(bestOnly(mine, level), tier, firm);
    city = firmOnly(bestOnly(city, level), tier, firm);
    /* The first three of mine, then the rest of mine among the city's, in
       one order: see THE ORDER above findOrder(). */
    var named = !city.some(function (row) { return hasWords(findKind[row.id] || '', words) === 3; });
    var rest = mine.slice(FIND_MINE).concat(city);
    rest.sort(findOrder(words, wish, away, level, tier, says, named));
    return {
      wish: wish,
      at: at,
      away: away,
      area: area,
      outside: outside,
      mine: mine.slice(0, FIND_MINE),
      city: rest
    };
  }

  /* The dropdown as it stands: nothing at all while the field is empty, the
     words the bar can offer and my own places the moment anything is typed,
     and the city's underneath them as soon as the roll is in. The note under both is the one line that says
     what is happening — looking, nothing matched, or nothing to measure from
     — and it is the live region, so a screen reader hears the outcome rather
     than every row again on every keystroke. */
  function renderFound() {
    var typed = findTyped();

    findRows = [];
    clear(dom.findBody);

    if (!typed) {
      dom.findNote.textContent = '';
      dom.findOut.hidden = true;
      return;
    }

    var hits = findHits(typed);
    var wish = hits.wish;
    var away = hits.away;
    var area = hits.area;
    var outside = hits.outside;
    var far = function (place) { return away ? farWords(away[place.id] / 1000) : ''; };
    var mine = hits.mine;
    var city = hits.city;
    var shown = city.slice(0, FIND_CITY);
    var looked = findLooked && findLooked.q === typed ? findLooked : null;
    var nothing = !mine.length && !shown.length;

    /* The words first — THE WORDS UNDER THE FIELD above findVocabulary(). */
    var words = findWords(typed, nothing);
    for (var w = 0; w < words.length; w++) {
      var wrow = findWordRow(words[w]);
      findRows.push(wrow);
      dom.findBody.appendChild(wrow);
    }

    if (mine.length) {
      dom.findBody.appendChild(el('p', { className: 'find-group', textContent: t('findOnMap') }));
      for (var m = 0; m < mine.length; m++) {
        var row = findRow(mine[m], true, far(mine[m]));
        findRows.push(row);
        dom.findBody.appendChild(row);
      }
    }

    if (shown.length) {
      dom.findBody.appendChild(el('p', {
        className: 'find-group',
        textContent: t(area ? 'findInArea' : 'findInCity')
      }));
      /* The rest of mine are among these, drawn and picked as mine. */
      for (var c = 0; c < shown.length; c++) {
        var crow = findRow(shown[c], !!byMapId(shown[c].id), far(shown[c]));
        findRows.push(crow);
        dom.findBody.appendChild(crow);
      }
    }

    /* What Google Maps answered, when the button was pressed for these
       words: under a heading of its own and after anything the roll found,
       less any row already drawn above. See ON GOOGLE MAPS above findLookUp(). */
    var drawn = {};
    for (var d = 0; d < findRows.length; d++) drawn[findRows[d].getAttribute('data-id')] = true;
    var fromGoogle = looked ? looked.rows.filter(function (row) { return !drawn[row.id]; }) : [];
    if (fromGoogle.length) {
      dom.findBody.appendChild(el('p', { className: 'find-group', textContent: t('findFromGoogle') }));
      for (var g = 0; g < fromGoogle.length; g++) {
        var grow = findRow(fromGoogle[g], false, far(fromGoogle[g]));
        findRows.push(grow);
        dom.findBody.appendChild(grow);
      }
    }

    /* The offer to look, under the rows and the line about them: only once
       the roll is in and FIND_LOOK_MIN letters are, only where the site can
       ask Google at all, and not again for words it has already asked
       about. Whether anything matched no longer comes into it. */
    var askable = !!findRoll && !looked && typed.length >= FIND_LOOK_MIN;
    if (askable && findCanLook === null) findCanLookAsk();
    var offer = askable && !!findCanLook;
    dom.findAsk.hidden = !offer;
    if (offer) dom.findAskText.textContent = t('findGoogleAsk', { q: typed });

    /* Eleven things this line can be saying, and only one of them at a time:
       the city half has not landed yet; one of the five a press of Look for
       it on Google Maps can end in — asking, resting, nothing there either,
       nothing there beyond the rows above, or kept — which come next because
       they answer the last thing done;
       nothing matched anywhere; the field
       asked to be near and there is nothing to measure from — the device is
       still being asked, or it said no, or the dot is out of town — which
       takes the line over the count because it is the one thing on screen
       that says why the order is what it is; the map is zoomed in and nothing
       on it answered, so these are from the whole city; the map is zoomed in
       and these are only what is on it, which is the line that says how to
       have the rest; or this is how many there are and there are more of
       them than fit. */
    if (!findRoll) {
      dom.findNote.textContent = t('findLooking');
    } else if (looked && looked.state === 'asking') {
      dom.findNote.textContent = t('findGoogleAsking');
    } else if (looked && looked.state === 'resting') {
      dom.findNote.textContent = t('findGoogleResting');
    } else if (looked && !looked.rows.length) {
      dom.findNote.textContent = t(nothing ? 'findGoogleNone' : 'findGoogleNoMore', { q: typed });
    } else if (looked) {
      dom.findNote.textContent = t('findGoogleKept');
    } else if (nothing) {
      dom.findNote.textContent = t('searchNone', { q: typed });
    } else if (wish.nearby && !wish.near && !away) {
      dom.findNote.textContent = t(findLocating ? 'findLocating' : hereMarker ? 'locateAway' : 'locateFail');
    } else if (outside) {
      dom.findNote.textContent = t('findNoneHere');
    } else if (area) {
      dom.findNote.textContent = t('findHere');
    } else if (city.length > shown.length) {
      dom.findNote.textContent = t('findMore', { n: city.length - shown.length });
    } else {
      dom.findNote.textContent = '';
    }

    dom.findOut.hidden = false;
  }

  /* A venue the bar has been used to look up, on the map as a stand-in — the
     same shape a list's places and the chat's answers arrive as, so every
     loop that draws, dresses, labels and clusters a pin takes it without
     knowing which door it came in by. */
  function seatFound(row) {
    return seatAgain(foundStandIn(row));
  }

  /* A stand-in already made, back on the map as the one the bar dropped:
     what Back does for a Google place a pill opened another over. */
  function seatAgain(place) {
    forgetFound({ redraw: false });
    state.foundPlaces = [place];
    addPins(state.foundPlaces);
    return place;
  }

  /* Google's places a Near here or More like it pill has opened or left, by
     id, so a step back or forward through the history finds one again after
     seatFound() let it go. A page's worth, and nothing written down. */
  var seenPlaces = {};

  /* A row off the roll in the stand-in shape. Only what the roll carries:
     the rest is dressFound()'s, one venue at a time, once it is opened. */
  function foundStandIn(row) {
    var place = cityStandIn({
      id: row.id,
      name: row.name,
      address: row.address || '',
      lat: row.lat,
      lng: row.lng,
      types: row.types || [],
      kitchens: row.kitchens || [],
      price: typeof row.price === 'number' ? row.price : null,
      rating: typeof row.rating === 'number' ? row.rating : null,
      reviews: typeof row.reviews === 'number' ? row.reviews : null,
      kind: row.kind
    });
    /* The only shut the export knows, in the word a place of mine uses for
       it, so the pin takes the dashed ring, a results row the badge and the
       card the flag without any of them asking whose row this is. */
    if (row.closed) place.closed = 'temporary';
    return place;
  }

  /* The half the roll does not carry: the number to ring, the site to read
     and the week, and where Google's numbers put the place and how fast it
     is gathering reviews. One venue, one request, and the card is already on screen
     before it goes out — so a database that cannot answer costs the card its
     contact block and nothing else. A reply that arrives after the visitor
     has moved on is dropped rather than drawn: the place is looked up again
     on the way back in, which is what stops a slow answer redressing a
     place that is no longer the one on the map.

     Asked by selectPlace() the first time one of Google's places is
     opened, however it was opened — a row, a pin, or the arrows on the card
     stepping through results — and however it came to be on the map: a
     place off a list or out of the chat arrives with its contact half and
     is asked about for the rank and the pace. Once:
     `dressed` is set on the way out, so stepping back to a place does not
     ask for it twice. */
  function dressFound(place) {
    if (place.dressed) return;
    place.dressed = true;
    getJSON('/api/venues?ids=' + encodeURIComponent(place.id)).then(function (rows) {
      if (!rows || !rows.length || !rows[0]) return;
      if (byId(place.id) !== place) return;
      var row = rows[0];
      place.phone = row.phone || '';
      place.website = row.website || '';
      place.hours = row.hours || [];
      /* And the three the strip draws that the roll does not carry —
         googleNumbers(). */
      place.rank = row.rank;
      place.of = row.of;
      place.month = row.month;
      place.pace = row.pace;
      if (state.selected === place.id) renderPanel({ keepList: true });
    }).catch(function () { /* the card stands without it */ });
  }

  /* One of Google's rows into `rows` and the haystacks beside it, unless it
     has no point to drop on the map — and whether it went in. Every row of the roll goes through here,
     and so does each place findLookUp() brings back from Google, so a place
     looked up is matched by the next word exactly as the export's are. */
  function findKeep(row, rows) {
    if (typeof row.lat !== 'number' || typeof row.lng !== 'number') return false;
    /* The map's words for the row and the directory's, less one: the
       map files any place with a drinks licence under `pub` — VENUE_TYPES
       in functions/api/_lib.js, and docs/handbook.md says it is over-broad —
       which would answer "beer" with every restaurant that has a bar
       tag. The directory split beer from the rest of the bar, so `pub`
       here is the directory's word, and so is `bar`. */
    /* What the row is, apart from what it is called and where: the half
       of the haystack findCity() asks of to tell "sushi" the kind from
       "riva" the name. */
    findKind[row.id] = fold([
      row.category || '',
      (row.serves || []).join(' '),
      (row.tags || []).join(' '),
      (row.types || []).map(function (id) {
        return id === 'pub' ? '' : labelWords(state.types, id);
      }).join(' '),
      (row.kitchens || []).map(kitchenWords).join(' ')
    ].join(' '));
    (row.tags || []).forEach(function (tag) { findTags[tag] = true; });
    findHay[row.id] = fold(row.name + ' ' + (row.address || '')) + ' ' + findKind[row.id];
    rows.push(row);
    return true;
  }

  /* ------------------------------------------------------ on Google Maps
   *
   * Once FIND_LOOK_MIN letters are in the field, the dropdown offers to look
   * on Google Maps, under whatever the map and the export already answered —
   * a button, never a search that fires by itself, because each one is a
   * call against a budget and a dropdown redraws on every letter. It used to
   * be offered only when nothing matched, from two letters; the owner asked
   * for it under results too, and never before five, in November 2026:
   * "raamat" finds three bookshops in the export and Google knows the rest.
   * /api/v1/lookup asks Google, restricted to
   * Tallinn, and keeps every place it answers in google_venues, so the next
   * person typing the same word finds it in the roll and never sees the
   * button. A museum or a shop is kept too, filed as not somewhere to eat:
   * the bar offers it, and the directory and the chat do not.
   *
   * Whether the button can be offered at all is asked once, the first time
   * the field is long enough — findCanLook is null until then, and false on
   * a site with no Google key, where the bar stays exactly as it was. What
   * one press came back with is findLooked, for as long as the field still
   * holds the words it asked about, and each place in it is seated in the
   * roll by findKeep() so a pick, a distance and Enter treat it like any
   * other Google row. An answer with places in it goes straight onto the
   * map — showLooked() — and the dropdown, opened again on the same words,
   * draws Google's answers under their own heading after anything the roll
   * already found. **Look for it on Google Maps** in docs/handbook.md. */
  var FIND_LOOK_MIN = 5;
  var findCanLook = null;
  var findCanLookAsked = false;
  var findLooked = null;

  function findCanLookAsk() {
    if (findCanLookAsked) return;
    findCanLookAsked = true;
    getJSON('/api/v1/lookup').then(function (answer) {
      findCanLook = !!(answer && answer.ready);
    }).catch(function () {
      findCanLook = false;
    }).then(function () {
      if (findCanLook && state.find) renderFound();
    });
  }

  function findLookUp() {
    var typed = findTyped();
    if (!typed || !findRoll || (findLooked && findLooked.q === typed)) return;
    TTBTrack.event('find_google', { search_term: typed.toLowerCase() });
    var looked = findLooked = { q: typed, state: 'asking', rows: [] };
    renderFound();

    fetch('/api/v1/lookup', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ q: typed })
    }).then(function (res) {
      return res.json();
    }).then(function (answer) {
      if (answer && answer.why === 'no-key') {
        findCanLook = false;
        findLooked = null;
        return;
      }
      if (!answer || !answer.ok || !Array.isArray(answer.places)) {
        looked.state = 'resting';
        return;
      }
      looked.state = 'done';
      var seated = {};
      for (var i = 0; i < findRoll.length; i++) seated[findRoll[i].id] = findRoll[i];
      for (var p = 0; p < answer.places.length; p++) {
        var place = answer.places[p];
        if (!place || !place.id || !place.name) continue;
        if (!seated[place.id]) {
          if (!findKeep(place, findRoll)) continue;
          seated[place.id] = place;
        }
        looked.rows.push(seated[place.id]);
      }
    }).catch(function () {
      looked.state = 'resting';
    }).then(function () {
      if (looked.rows.length && findTyped() === typed) showLooked(looked);
      else renderFound();
    });
  }

  /* What Google answered, on the map: its places first and in its order,
     because they are what the press asked for and the card that opens first
     is read as the answer, then everything the bar had already found for
     the same words — the results Enter would have drawn, with Google's in
     front. One of Google's that is a place of mine goes in as mine. */
  function showLooked(looked) {
    var hits = findHits(looked.q);
    var found = [];
    var seen = {};
    looked.rows.concat(hits.mine, hits.city).forEach(function (row) {
      var place = (row.mapId && byMapId(row.mapId)) || row;
      if (seen[place.id]) return;
      seen[place.id] = true;
      found.push(place);
    });
    showResults(looked.q, found);
  }

  /* Pressing a row. One of mine opens exactly as its pin does; a Google one
     is seated first and then opened, which is the same two steps a list takes
     and in the same order. Either way the dropdown shuts and the field keeps
     what was typed — emptying it is a decision, and the word is what says
     why the map is showing what it is showing. */
  function findPick(id, mine) {
    TTBTrack.event('find_pick', {
      search_term: state.find.trim().toLowerCase(),
      scope: mine ? 'map' : 'city'
    });
    dom.findOut.hidden = true;
    findRows = [];
    dom.findInput.blur();

    /* With results up, a row that is one of them is a step to it — the map
       is already showing it, and the arrows on its card carry on from there.
       A row that is not one of them is a different question: the results go,
       and this is the one place looked up, the way it would have been with
       no results under it. */
    if (state.results) {
      if (state.results.ids.indexOf(id) !== -1) { selectPlace(id, { fly: true }); return; }
      forgetResults();
    }

    /* Before the fly below moves anything: the first pick of a search is the
       last place the map stood on its own, and that is what emptying the
       field is going to fly back to. */
    if (!findReturn) findReturn = { centre: map.getCenter(), zoom: map.getZoom(), bounds: map.getBounds() };

    if (mine) {
      forgetFound();
      selectPlace(id, { fly: true });
      return;
    }

    var row = null;
    for (var i = 0; findRoll && i < findRoll.length; i++) {
      if (findRoll[i].id === id) { row = findRoll[i]; break; }
    }
    if (!row) return;

    var place = seatFound(row);
    selectPlace(place.id, { fly: true });
  }

  /* The venue going off the map again, and everything that was standing on
     it. The rule forgetList() and forgetAnswer() both follow: a stand-in
     being read right now goes out with its pin, and the panel drops back to
     the list rather than showing a card byId() can no longer find. */
  function forgetFound(opts) {
    if (!state.foundPlaces.length) return;
    var standing = {};
    for (var i = 0; i < state.foundPlaces.length; i++) standing[state.foundPlaces[i].id] = true;
    if (state.selected && standing[state.selected]) {
      state.selected = null;
      state.view = 'list';
    }
    if (state.marked && standing[state.marked]) state.marked = null;
    dropPins(state.foundPlaces);
    state.foundPlaces = [];
    if (opts && opts.redraw === false) return;
    renderPanel();
    paintMarkers();
  }

  /* What was typed. The roll is asked for on the first keystroke and never
     before — see the header — and the redraw below runs again when it lands,
     so the city half appears under my own places without anything being
     typed a second time.

     An empty field is the default map. After a pick, the pin the bar dropped
     goes and nothing else about the page has been touched, because a pick
     narrows nothing. After Enter, the results go and the chips come back —
     see forgetResults(). That is the whole of "clearing it puts it back". */
  function setFind(next) {
    if (dom.findInput.value !== next) dom.findInput.value = next;
    if (next === state.find) return;
    state.find = next;
    dom.findClear.hidden = !next;

    if (!next) {
      /* Results are the one time this bar narrowed the map, and emptying it
         is how they end: the chips come back and the map is framed on
         everything, the way it opens, rather than left on the view the
         last result was read at. */
      if (state.results) {
        forgetResults();
        findReturn = null;
        renderFound();
        return;
      }
      forgetFound();
      /* The zoom and pan a pick flew to are the other half of "nothing else
         has been touched" — a visitor who searched from the whole city and
         picked one result should not be left stuck at FOCUS_ZOOM on it once
         the word that asked for it is gone. cancelRefocus() first: on a
         phone the pick's own fly-in can still be waiting out the 300ms in
         refocus() when the field is cleared straight after picking, and
         left running it would fire after this travelTo and fly the map
         right back in on the place the search just let go of. */
      if (findReturn) {
        cancelRefocus();
        travelTo(findReturn.centre, findReturn.zoom, true);
        findReturn = null;
      }
      renderFound();
      return;
    }

    renderFound();
    findLoad().then(function () {
      /* Only if it is still the same word. A roll landing after three more
         letters were typed would otherwise draw the results for the word
         that asked for it. */
      if (state.find === next) renderFound();
    });
    trackFind(next);
  }

  /* ------------------------------------------------------------- results
   *
   * Enter in the find bar. A row in the dropdown is one place looked up;
   * Enter is every place the words reached, on the map at once and nothing
   * else there: type "ramen", press Enter, and zooming out shows ramen and
   * only ramen, mine and the city's. The card opens on the first of them
   * with an arrow either side of "1 of 9", and the arrows walk the rest.
   *
   * Moved by hand, the map offers "Search this area" where the chips were,
   * and pressing it asks the same words again of the part of the map on
   * screen. It is a button and not a search that follows the map on its
   * own: pins jumping while somebody is still dragging is a map that will
   * not hold still to be read, and a wide zoom-out would pull in two
   * hundred cafés nobody asked for.
   *
   * The chips go while results are up — the header over state.results says
   * why — and emptying the field is the way out: the chips come back and
   * the map is framed on everything, the way it opens.
   */

  /* How many results go on the map at once, nearest first. Mine are never
     more than seventy-odd, but "coffee" over the whole city is two hundred,
     and two hundred pins is not a map anybody can read; the toast says how
     many there were and that zooming in and searching the area brings the
     rest. */
  var FIND_RESULTS = 60;

  /* Whether the map has been moved by a hand since the results were drawn,
     which is what puts Search this area up. A drag, a wheel, a pinch or a
     double-tap set it; a move this page makes itself — framing the results,
     stepping to the next one — sets nothing, so the button never offers to
     search somewhere the visitor did not go. */
  var findMoved = false;

  function resultPlaces() {
    var out = [];
    for (var i = 0; i < state.results.ids.length; i++) {
      var place = byId(state.results.ids[i]);
      if (place) out.push(place);
    }
    return out;
  }

  /* Enter, and Search this area, which is Enter held to `bounds`. The roll
     is waited for rather than raced — Enter pressed on the first word typed
     arrives before it has landed — and dropped if the field changed while it
     was in the air.

     Nothing found and the map is left alone: from Enter the dropdown stays
     up saying so, which is the answer the visitor was already looking at;
     from Search this area it is a toast, and the results that were there
     stay, because "no ramen in this part of town" is not a reason to lose
     the ramen somebody had. */
  function submitFind(bounds) {
    var typed = findTyped();
    if (!typed) { dom.findInput.blur(); return; }
    findLoad().then(function () {
      if (findTyped() !== typed) return;
      var hits = findHits(typed, bounds);
      var found = hits.mine.concat(hits.city);
      if (!found.length) {
        if (bounds) {
          dom.findArea.hidden = true;
          toast(t('findNoneInArea', { q: typed }));
        } else {
          renderFound();
        }
        return;
      }
      TTBTrack.event(bounds ? 'find_area' : 'find_submit', {
        search_term: typed.toLowerCase(),
        results: found.length
      });
      showResults(typed, found, bounds);
    });
  }

  function showResults(typed, found, bounds) {
    /* In the dropdown's order: up to three of my own places first, then the
       rest by the export's rank — THE ORDER above findOrder() says which —
       or nearest first when the field asked to be near, which findHits() has
       already done. The results used
       to be sorted again here, nearest to the middle of the map first, so
       that "next" walked to a neighbour rather than across the city and
       back; what that opened on was whichever place happened to be closest
       to the middle, and "wine" opened on a 4.3 with a dozen better ones
       behind it. The card that opens first is read as the answer, and the
       arrows are for going down the list, not round the block. It is also
       what the cap below keeps: the best sixty, not the sixty nearest the
       middle. */
    var total = found.length;
    found = found.slice(0, FIND_RESULTS);

    /* The modes the results replace, and the one place a pick dropped. */
    forgetAnswer({ redraw: false });
    forgetList();
    forgetFound({ redraw: false });
    state.active = [];
    if (isNarrow() && filterMenuOpen()) closeFilterMenu();

    var city = [];
    var ids = [];
    for (var i = 0; i < found.length; i++) {
      var place = byMapId(found[i].id) ? found[i] : foundStandIn(found[i]);
      if (place !== found[i]) city.push(place);
      ids.push(place.id);
    }
    state.foundPlaces = city;
    addPins(city);
    state.results = { q: typed, ids: ids };
    findReturn = null;
    findMoved = false;
    document.body.classList.add('is-results');

    dom.findOut.hidden = true;
    findRows = [];
    dom.findInput.blur();
    dom.findArea.hidden = true;
    renderFilters();
    /* Drawn now, because the card opening below keeps whatever list is
       standing beside it — and the list standing there is the map's. */
    renderList();

    /* The first result open, and — from Enter — the map framed on all of
       them in the strip the card leaves, which is the whole point: zoom out
       and it is ramen. The fit waits out the sheet's own rise on a phone,
       for the reason refocus() waits: it measures what the panel covers. Search
       this area leaves the map where the visitor put it and only carries
       the first result clear of the card. */
    selectPlace(ids[0], { fly: false });
    if (!bounds) {
      cancelRefocus();
      window.setTimeout(function () {
        if (state.results && state.results.q === typed) fitToPins({ animate: true, clearPanel: true });
      }, isNarrow() && !reduceMotion() ? 320 : 0);
    }
    if (total > found.length) toast(t('findCapped', { n: found.length, total: total }));
  }

  /* The results going, and everything they brought: the city's pins, the
     body class that put the chips away, the button. The panel drops back to
     the list and the map is framed on everything, which is the map as it
     opens. `redraw: false` is for a caller about to draw the map its own way —
     an answer from the chat, a chip — the rule forgetAnswer() keeps. */
  function forgetResults(opts) {
    if (!state.results) return;
    state.results = null;
    findMoved = false;
    document.body.classList.remove('is-results');
    dom.findArea.hidden = true;
    forgetFound({ redraw: false });
    if (opts && opts.redraw === false) return;
    state.selected = null;
    state.view = 'list';
    renderFilters();
    renderPanel();
    if (isNarrow()) closePanel({ history: false });
    paintMarkers();
    cancelRefocus();
    fitToPins({ animate: true });
    syncUrl();
  }

  /* One step along the results, from the card's arrows or a swipe across
     it — `how` says which, for the report. Round the end and back to the
     start, the way a story queue does not and a carousel does: the results
     have no last one worth stopping on, and an arrow that goes dead at nine
     is a control that looks broken. */
  function stepResult(delta, how) {
    if (!state.results || !state.selected) return;
    var ids = state.results.ids;
    var at = ids.indexOf(state.selected);
    if (at === -1) return;
    var next = ids[(at + delta + ids.length) % ids.length];
    TTBTrack.event('find_step', { direction: delta > 0 ? 'next' : 'prev', by: how || 'arrow' });
    selectPlace(next, { fly: false });
  }

  /* "‹ 3 of 9 ›" over the card, while the place open is one of the results.
     Two real buttons and the count between them, which is what a screen
     reader is told the buttons are stepping through. */
  function resultStepper() {
    if (!state.results || !state.selected) return null;
    var ids = state.results.ids;
    var at = ids.indexOf(state.selected);
    if (at === -1 || ids.length < 2) return null;
    var arrow = function (delta, key, d) {
      var btn = el('button', {
        type: 'button',
        className: 'result-step',
        'aria-label': t(key),
        title: t(key),
        html: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>'
      });
      btn.addEventListener('click', function () { stepResult(delta); });
      return btn;
    };
    return el('div', { className: 'result-steps' }, [
      arrow(-1, 'findPrev', 'M14.5 6l-6 6 6 6'),
      el('span', {
        className: 'result-count',
        textContent: t('findStep', { i: at + 1, n: ids.length })
      }),
      arrow(1, 'findNext', 'M9.5 6l6 6-6 6')
    ]);
  }

  /* A swipe left or right on the card of a result is the arrow on that side:
   * left for the next, right for the one before, the way a row of cards
   * reads under a thumb. Only on a touch screen and only on a result's card;
   * everywhere else a sideways swipe on the card does what it always did,
   * which is nothing.
   *
   * The card follows the finger a third of the way while it is being pulled,
   * so the gesture is visibly doing something before it lets go, and eases
   * back if it was not far enough. It counts at sixty pixels, and only while
   * the move has stayed more sideways than down — a thumb scrolling the
   * write-up wanders a little left or right, and that is a scroll. An embed
   * keeps its own gestures, and so does anything inside the card that
   * scrolls sideways itself. The sheet's own swipe stands aside for a
   * sideways move — see wireSheetSwipe().
   */
  var SWIPE_STEP = 60;

  function wireResultSwipe() {
    var card = dom.detail;
    var on = false;
    var startX = 0;
    var startY = 0;
    var dx = 0;
    var sideways = false;

    function scrollsSideways(node) {
      for (; node && node !== card; node = node.parentNode) {
        if (node.nodeType !== 1) continue;
        if (node.tagName === 'IFRAME' || node.tagName === 'VIDEO') return true;
        if (node.scrollWidth > node.clientWidth + 1) {
          var o = getComputedStyle(node).overflowX;
          if (o === 'auto' || o === 'scroll') return true;
        }
      }
      return false;
    }

    function pull(x) {
      if (reduceMotion()) return;
      card.style.transform = x ? 'translateX(' + Math.round(x / 3) + 'px)' : '';
    }

    card.addEventListener('touchstart', function (ev) {
      on = false;
      if (!state.results || !state.selected || state.view !== 'detail') return;
      if (state.results.ids.length < 2 || state.results.ids.indexOf(state.selected) === -1) return;
      if (ev.touches.length !== 1 || scrollsSideways(ev.target)) return;
      on = true;
      sideways = false;
      dx = 0;
      startX = ev.touches[0].clientX;
      startY = ev.touches[0].clientY;
    }, { passive: true });

    card.addEventListener('touchmove', function (ev) {
      if (!on || ev.touches.length !== 1) return;
      dx = ev.touches[0].clientX - startX;
      var dy = ev.touches[0].clientY - startY;
      if (!sideways) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { on = false; return; }
        if (Math.abs(dx) < 10) return;
        sideways = true;
        card.classList.add('is-swiping');
      }
      pull(dx);
      if (ev.cancelable) ev.preventDefault();
    }, { passive: false });

    function release() {
      if (!on) return;
      on = false;
      card.classList.remove('is-swiping');
      pull(0);
      if (sideways && Math.abs(dx) >= SWIPE_STEP) stepResult(dx < 0 ? 1 : -1, 'swipe');
    }

    card.addEventListener('touchend', release);
    card.addEventListener('touchcancel', release);
  }

  /* A hand on the map, which is what puts Search this area up once the move
     it started has ended. Leaflet's dragstart is a drag; the wheel is ours
     (takeWheel) and says nothing to Leaflet's events, so it is heard on the
     container; a pinch is two fingers down; a double-tap is a zoom. */
  function wireFindMoved() {
    var box = map.getContainer();
    var touched = function () { if (state.results) findMoved = true; };
    map.on('dragstart', touched);
    box.addEventListener('wheel', touched, { passive: true });
    box.addEventListener('dblclick', touched);
    box.addEventListener('touchstart', function (ev) {
      if (ev.touches && ev.touches.length > 1) touched();
    }, { passive: true });
    map.on('moveend', function () {
      if (!state.results || !findMoved) return;
      if (dom.findOut.hidden) dom.findArea.hidden = false;
    });
    dom.findArea.addEventListener('click', function () {
      dom.findArea.hidden = true;
      submitFind(map.getBounds());
    });
  }

  /* One event per search, the way the column's field reports: what people
     went looking for, not a record of them spelling it. */
  function trackFind(q) {
    if (findTrackTimer) clearTimeout(findTrackTimer);
    var term = q.trim();
    if (term.length < 2) return;
    findTrackTimer = setTimeout(function () {
      TTBTrack.event('search', { search_term: term.toLowerCase(), scope: 'find' });
    }, 900);
  }

  /* Down into the rows and back out to the field. The dropdown is a list of
     buttons rather than a listbox of options, so the arrows move real focus
     and Enter is the button's own press — nothing here has to reimplement
     what a button already does. */
  function findKey(ev) {
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    if (!findRows.length) return;
    ev.preventDefault();

    var at = findRows.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown') {
      if (at === -1) { findRows[0].focus(); return; }
      if (at + 1 < findRows.length) findRows[at + 1].focus();
      return;
    }
    if (at <= 0) { dom.findInput.focus(); return; }
    findRows[at - 1].focus();
  }

  /* A distance as this site prints it — "450 m", "1,2 km" — from kilometres,
     or an empty string for anything that is not a number.

     To the nearest fifty metres under a kilometre and never "0 m": a door on
     your own corner is fifty metres off, not nowhere. One decimal past it, in
     the visitor's own decimal mark and unit. The rounding is coarse on
     purpose — a phone's fix is worth about that much, and a row reading "447
     m" claims a precision neither the reading nor the straight line has.

     Two callers, which is why it is a function: the chat's answer rows, and
     the map's own list. The Function rounds the same way for the line the
     model reads — distanceLine() in functions/api/ask.js — and that one is a
     copy, because a Function and a page cannot share a file. Change one, look
     at the other. */
  function farWords(km) {
    if (typeof km !== 'number' || !isFinite(km)) return '';
    return km < 1
      ? t('askMetres', { n: Math.max(50, Math.round(km * 20) * 50) })
      : t('askKm', { n: formatDecimal(km, 1) });
  }

  /* One place as a row in the panel, and `said` the sentence under it when
     there is one: what a list's owner wrote, or why an answer named it. Both
     are the reason the row is worth reading rather than searching for, so
     they go in the row and not behind a tap. `far` is how far it is from
     the visitor, already in words — "450 m", "1,2 km": it sits with the
     badges, before the types, so it holds the same place on every row and
     can be read straight down the list. An answer measures it on the server
     and the map's own list measures it here, but a row is handed the words
     either way and never the arithmetic.

     Module-level rather than inside renderList(), because the thread the
     chat draws is rows too, and one builder drawn from two places is the
     whole reason a Google place and a place of mine read alike wherever
     they meet. */
  function listRow(place, said, far) {
    /* A place that is on the list but not on my map: a name, an address and
       a pin out of the catalogue, and nothing to read. The badges a row
       normally carries are claims about a write-up that does not exist
       — how much there is to look at, what it costs, which types it is —
       so a stand-in row carries the sentence and the address instead, and
       of the badges only a discount, which is an offer and not a verdict. */
    if (place.standIn) return listOnlyRow(place, said, far);

    /* A discount used to be something you could only find by opening the
       place, which meant opening seventy of them to learn that four save
       you money. It is the one thing in a row that is an
       offer rather than a description, so it is shown where the choosing
       happens — and spelled into the label in full, since "−15%" read out
       on its own says a number and not what it comes off. */
    var deal = liveDealFor(place);
    var offer = deal ? window.TTBPass.offerText(deal, state.lang) : '';

    /* The list says the same thing the map now says: this is the one. The
       place you were just reading, or the one a list's own page sent you here
       standing on — see standOn(). Either way it is what the map is lit on
       and where you come back to, so it is worth being findable in a list of
       seventy. */
    var kept = isKept(place);

    var row = el('button', {
      type: 'button',
      className: 'list-row' + (place.closed ? ' is-closed' : '') + (kept ? ' is-kept' : ''),
      /* What showRow() finds a row by. Both row shapes carry it, because
         either of them can be the one a list's page sent somebody to. */
      'data-id': place.id,
      /* Which is a mark on the list as well as a word in the row's label:
         aria-current is the one announcement for "the one you are on" that
         needs no wording of its own in five languages. */
      'aria-current': kept ? 'true' : null,
      /* The row's own label is what a screen reader reads, so anything the
         row shows has to be spelled into it or it is not there at all. */
      'aria-label': t('openPlace', { name: place.name }) +
        (place.closed ? ', ' + shutWord(place) : '') + ', ' + t(depthMarkKey(place)) +
        (deal ? ', ' + (offer || t('filterDiscount')) : '') +
        /* The count is drawn aria-hidden, so a row that shows one has to
           spell it out or a screen reader gets the digit and nothing to
           hang it on. */
        (saveCount(place.id)
          ? ', ' + (saveCount(place.id) === 1
              ? t('saveCountOne')
              : t('saveCount', { n: saveCount(place.id) }))
          : '') +
        (far ? ', ' + far : '')
    }, [
      el('span', { className: 'list-name', textContent: place.name }),
      el('span', { className: 'list-sub' }, [
        /* After the price, which holds the same edge on every row, and
           before the types, which are the part that can run long. */
        priceGauge(place.price),
        deal ? dealMark(deal) : null,
        /* It used to ride at the end of the type list, in the same grey and
           the same size as "Bakery · Coffee", which made the one thing that
           decides whether to set off at all the last word of a description.
           It sits with the badges now, where the discount sits: the row's
           two facts about the place rather than about the food. */
        place.closed ? shutMark(place) : null,
        saveMark(place),
        far ? el('span', { className: 'list-far', textContent: far }) : null,
        el('span', {
          className: 'list-types',
          textContent: (place.types || []).map(typeLabel).join(' · ')
        })
      ]),
      /* Last in the row and among the first things the eye lands on: it
         holds the same edge on every row, so it can be read straight down
         the list without reading the rows themselves. */
      depthMark(place),
      /* Under everything else, full width, in the reading face rather than
         the mono the rest of the row uses: it is a sentence somebody wrote,
         not a piece of metadata, and it should look like one. */
      said ? el('span', { className: 'list-said', textContent: said }) : null
    ]);
    row.addEventListener('click', function () { selectPlace(place.id, { fly: true }); });
    return el('li', {}, [row]);
  }

  /* A place I have never filmed, in the same shape as one I have.

     It used to be a plainer row — the name, the address, and Google's
     description on a line of its own underneath — on the argument that the
     badges a row of mine carries are claims about a write-up that does not
     exist. True of the depth mark and the save count, which it still does
     not get. But drawn beside a row of mine it read as a different kind of
     thing rather than a different place, and an answer
     that mixes the two rolls needs them to read as one list. So it takes
     the row's shape: the gauge and the types in the same slots, and in the
     slot where a row of mine says how much there is to look at, a mark
     saying whose description this is, with Google's score on it. The score
     travels only with Google's name in front of it, here as everywhere —
     see the note above venueEntry() in functions/api/_lib.js — and the
     card still draws the full "According to Google" line.

     A place off nobody's export — added by hand to a list — has no gauge,
     no types and no score, and keeps the plainer row: the address is the
     whole of what is known about it.

     The discount is the one badge of mine it can carry after all: a deal
     filed under Google's key is an offer, not a write-up, and it is shown
     where the choosing happens for the reason listRow() gives. */
  function listOnlyRow(place, said, far) {
    var kinds = (place.types || []).map(typeLabel).filter(Boolean).join(' \u00b7 ');
    var described = !!place.google && !!(kinds || place.price || place.rating);
    var deal = liveDealFor(place);
    var offer = deal ? window.TTBPass.offerText(deal, state.lang) : '';
    var distance = far ? el('span', { className: 'list-far', textContent: far }) : null;
    /* The same mark a row of mine takes, for the same reason and out of the
       same question — which of these is the one the map is lit on. Most of a
       list is stand-ins, so without it the lit pin has a row nothing points
       at on the half of the site where that happens most. */
    var kept = isKept(place);
    var note = standInNote(place);

    var row = el('button', {
      type: 'button',
      className: 'list-row' + (described ? '' : ' is-from-list') + (kept ? ' is-kept' : ''),
      'data-id': place.id,
      'aria-current': kept ? 'true' : null,
      'aria-label': t('openPlace', { name: place.name }) + (note ? ', ' + note : '') +
        (deal ? ', ' + (offer || t('filterDiscount')) : '') +
        (place.rating ? ', ' + t('googleSays') + ' ' + scoreMark(place).textContent : '') +
        (far ? ', ' + far : '')
    }, [
      el('span', { className: 'list-name', textContent: place.name }),
      el('span', { className: 'list-sub' }, described ? [
        place.price ? priceGauge(place.price) : null,
        deal ? dealMark(deal) : null,
        distance,
        el('span', { className: 'list-types', textContent: kinds })
      ] : [
        deal ? dealMark(deal) : null,
        distance,
        el('span', { className: 'list-types', textContent: place.address || '' })
      ]),
      described ? googleMark(place) : null,
      said ? el('span', { className: 'list-said', textContent: said }) : null
    ]);
    row.addEventListener('click', function () { selectPlace(place.id, { fly: true }); });
    return el('li', {}, [row]);
  }

  /* How far every place in `places` is from one point, in metres, keyed by id.
     Leaflet's own measurement rather than a haversine written out here: it is
     already on the page, and frameHere() has always used it to work out which
     place to frame you against. */
  function measureFrom(at, places) {
    var away = {};
    places.forEach(function (p) {
      away[p.id] = at.distanceTo(L.latLng(p.lat, p.lng));
    });
    return away;
  }

  /* Where the list is ordered from, and how far each place is from it.

     NOTHING HERE ASKS THE DEVICE. The dot is the only claim this site holds
     about where anybody is, and only the locate button puts it there — the
     first time; after a yes, resumeHere() puts it back on each arrival. The
     reasoning is the one whereabouts() already follows for the chat: the
     site's own permission prompt over a list nobody asked to have sorted
     would be a question nobody asked. So the square is not a degraded
     version of the feature waiting on a prompt — it is what the list does,
     until you press the button that has always been on the map.

     One case has a dot and falls back to the square anyway: a visitor
     further from every place than HERE_MAX_M. The reading is real and
     useless — every row would say twenty-odd kilometres and the order would
     tell you only which edge of town you are nearest. frameHere() answers
     that case with the city rather than with you; this answers it with the
     square, and the heading goes back to saying so. */
  function measureList(places) {
    var square = L.latLng(OLD_TOWN[0], OLD_TOWN[1]);
    if (!hereMarker) return { here: false, away: measureFrom(square, places) };

    var away = measureFrom(hereMarker.getLatLng(), places);
    var best = Infinity;
    places.forEach(function (p) { if (away[p.id] < best) best = away[p.id]; });
    if (best > HERE_MAX_M) return { here: false, away: measureFrom(square, places) };
    return { here: true, away: away };
  }

  function renderList() {
    /* Every row here is about to be thrown away, so a peek waiting on one of
       them is waiting on a row that will not exist — and a chip pressed while
       the pointer rests on a name would carry the map to a place the chip has
       just filtered out. */
    cancelPeek();
    clear(dom.listBody);

    var words = searchWords();
    var places = visiblePlaces();
    if (words.length) {
      var level = {};
      places = bestOnly(places.filter(function (p) { return matches(p, words, level); }), level);
    }
    searchHits = places.length;

    /* Whether what is on screen is your own saves and nothing else. One
       chip, that chip, and nothing typed: the moment a second filter or a
       search joins in this is no longer the list, it is a slice of the map
       that happens to be cut out of it, and it reads like every other slice. */
    var mine = !words.length && state.active.length === 1 &&
               state.active[0] === SAVED_FILTER;

    /* And the same question about the list: is what is on screen that list
       and nothing else. The moment a second chip or a search joins in, this
       stops being somebody's top ten and becomes a slice of the map that
       happens to be cut out of one — so it is drawn like every other slice,
       nearest first, without the order or the sentences. */
    var reading = !words.length && !state.active.length && !!state.list;

    /* Set only by the branch that orders by distance, and read afterwards by
       the heading and by every row: `here` says whether the point measured
       from is the visitor themselves, `away` is metres by id. The other two
       orders leave it null — a list's order belongs to whoever dragged it
       into shape, and your saves are in the order you pressed them, so
       neither has a distance to print or a heading to name one. */
    var from = null;

    if (state.results) {
      /* Results in the order the card's arrows walk them, so the column and
         the arrows never disagree about which one is next. */
      var step = {};
      state.results.ids.forEach(function (id, i) { step[id] = i; });
      places.sort(function (a, b) { return step[a.id] - step[b.id]; });
    } else if (reading) {
      /* The order is the whole point of a top ten. Its owner dragged these
         into the order they are in, and the alphabet would throw away the one
         piece of information a list carries that a filter does not. */
      var pos = {};
      state.list.items.forEach(function (item, i) { pos[item.place] = i; });
      places.sort(function (a, b) { return pos[a.id] - pos[b.id]; });
    } else if (mine) {
      /* Not by distance either, and it was not by the alphabet before that.
         The order you saved them in is information — the newest is what you
         were doing most recently, and most likely what you came back for —
         and sorting them by where you happen to be standing throws that away
         for an order nobody asked for. */
      var rank = {};
      state.saved.forEach(function (id, i) { rank[id] = i; });
      places.sort(function (a, b) { return rank[a.id] - rank[b.id]; });
    } else {
      /* THE MAP'S LIST IS ORDERED BY DISTANCE, NOT BY NAME

         It was the alphabet for a long time, and the alphabet is an order
         nobody chose: it opened the panel with 180° by Matthias Diether on
         every visit, out on Staapli and a good walk from most of the map,
         because a digit sorts above a letter. The one thing somebody
         deciding where to eat actually has is where they are standing, and
         the list now starts from that: Pulla Bakery, ninety metres off
         Raekoja plats, is what the Old Town order opens with.

         Distance is a fact about geography, not a verdict on a kitchen.
         Nothing here is scored or ranked, and **On "no scores, stars or
         rankings"** in docs/handbook.md says why that line is untouched by this
         one.

         From the dot when there is one, from Raekoja plats when there is
         not. measureList() is both, and the group's heading says which. */
      from = measureList(places);
      /* Two places at the same distance to the metre are rare — the closest
         pair on the map, Q Pizza Jaam and Telliskivi Šašlõkk, are eleven
         metres apart — but two counters in one food hall would sit on a
         single pair of coordinates and nothing in the data forbids it. The
         alphabet breaks that tie, so a pair like that reads in an order
         somebody can predict rather than in whatever order
         data/restaurants.json happens to hold them. */
      var collator;
      try { collator = new Intl.Collator(state.lang, { sensitivity: 'base' }); }
      catch (e) { collator = { compare: function (a, b) { return a < b ? -1 : a > b ? 1 : 0; } }; }
      places.sort(function (a, b) {
        if (from.away[a.id] !== from.away[b.id]) return from.away[a.id] - from.away[b.id];
        return collator.compare(a.name, b.name);
      });
    }

    /* Who carries #panel-list-title, which labels the panel and takes the
       focus when the list opens. The band above the scroll has it whenever it
       is up; without one it falls to whatever the body opens with — the
       group's heading, or the empty note when there is nothing to head. */
    var titled = bandIsUp();

    if (!places.length) {
      /* With no band up the note is the heading: something has to carry the
         panel's label and take focus when the list opens, and with no groups
         on screen this line is the only thing left that says what you are
         looking at. Under a band it is a note again, and says so. */
      dom.listBody.appendChild(el('h2', {
        className: 'empty-note',
        id: titled ? null : 'panel-list-title',
        tabIndex: titled ? null : -1,
        textContent: words.length ? t('searchNone', { q: state.q.trim() }) : t('noResults')
      }));
      return;
    }

    /* A NUMBER ON A ROW ONLY WHEN IT IS THE READER'S OWN

       "1,4 km" under a place reads as 1,4 km from *you*, wherever it was
       actually measured from — there is no wording that undoes that, because
       the row is three words wide and the assumption is the natural one. So
       ordering from Raekoja plats prints no distances at all: the order is
       still the useful part, the heading says what it is measured from, and
       nobody is handed a number about a point they never chose.

       Pressing locate is what turns the numbers on, which is also the moment
       they start being true of the person reading them. */
    function farOf(place) {
      if (!from || !from.here) return '';
      return farWords(from.away[place.id] / 1000);
    }

    /* A list is named as itself, by its owner's title, with their name under
       it. Its name is the band above the scroll rather than a group heading
       here, so what the body opens with is what the list says about itself:
       the one block in this panel whose words are not a string out of
       data/ui.json, because it is not the site talking. */
    if (reading) {
      dom.listBody.appendChild(listCredit(places.length));
      var ul = el('ul', { className: 'place-list is-list' });
      places.forEach(function (place) { ul.appendChild(listRow(place, listSay(place.id))); });
      dom.listBody.appendChild(ul);
      return;
    }

    /* THE HEADING NAMES THE ORDER, BECAUSE NOTHING ELSE CAN

       It used to name the set — "All places" over the whole map, falling
       back to "A–Z" over a narrowed one, on the argument that "All places"
       above a filtered count would be a lie. The count beside it still
       carries the size, so naming the set twice was never the heading's best
       use; and an alphabetical list needs no heading to explain it, because
       you can see the alphabet by reading down it.

       A list ordered by distance cannot be read that way. From the square it
       carries no numbers at all, so without the heading there is nothing on
       screen saying why Pulla Bakery is above Chakra — and "nearest" is a
       claim that means nothing until you know nearest to what. So the
       heading answers both at once, and changes the moment the dot does.

       Your own saves keep their own name: this is the one list on the site
       whose point is whose it is, not what order it came out in.

       ONE GROUP, DRAWN HERE RATHER THAN THROUGH A HELPER

       This was a section() taking a label, some rows and a class, because
       the panel drew two groups: Just added above, everything else below.
       With Just added gone there is one group, its class argument was the
       only caller's and named a class no stylesheet ever defined, and the
       flag that worked out which heading came first has one answer. So the
       heading and its list are built here, the way the branch above builds
       the list's own. */
    /* Results out of the find bar are headed by the words that found them,
       which is the one thing that says why these and not the map. */
    var name = state.results ? state.results.q
      : t(mine ? 'listSaved' : from.here ? 'listNearYou' : 'listNearOldTown');
    var count = places.length === 1 ? t('listCountOne') : t('listCount', { n: places.length });

    /* The count is spelled into the label rather than left to the name
       computation: the two spans are flex items with no whitespace between
       them, so what a screen reader announces for the heading — and for the
       panel, which this labels — would otherwise come out as "Nearest
       you75 places".

       It carries the panel's label and takes focus when the list opens,
       unless a band is up and has taken both already. */
    dom.listBody.appendChild(el('h2', {
      className: 'list-label',
      'aria-label': name + ', ' + count,
      id: titled ? null : 'panel-list-title',
      tabIndex: titled ? null : -1
    }, [
      el('span', { className: 'list-group', textContent: name }),
      el('span', { className: 'list-label-n eyebrow', textContent: count })
    ]));

    /* No sentences here: they belong to a list, which the branch above draws
       and which never comes through this one. */
    var group = el('ul', { className: 'place-list' });
    places.forEach(function (place) { group.appendChild(listRow(place, '', farOf(place))); });
    dom.listBody.appendChild(group);
  }

  /* The byline's phrase and the name in it, with the one swap byline() in
     assets/lists.js makes: the account Google's numbers write under is
     printed under a name, because nobody knows it by its username — see
     who() in assets/googlewords.js, which both pages call. Read twice — once
     for the band's label, once for the line printed under it — so it is
     worked out once. */
  function listBy() {
    return {
      name: TTBGoogleWords.who(state.list.by),
      words: state.list.by ? t('listsBy').split('{name}') : null
    };
  }

  /* The band across the top of the panel while a list is the map's mode:
     the list's title, and the switch between this map and the list's own page.
     It takes the focus and labels the panel, the way the first group heading
     normally does.

     ABOVE THE SCROLL, NOT IN IT

     It used to be the first group heading in the list body, sticking to the
     top of the panel on the way past. Sticky was close enough while the list
     was the only thing you could be reading: it was not the panel's header, it
     was a heading that behaved like one, and it stopped behaving like one the
     moment anything was typed into the search — which drops out of the reading
     state and takes this heading with it, leaving a panel that no longer said
     which list it was narrowing.

     So it is a sibling of the scroller now, in the markup in index.html, drawn
     here into #panel-band. It is true of the panel rather than of anything in
     it: it says which list the map is showing, and that stays true while you
     search inside the list, while you press a chip, and — because it does not
     depend on the scroll being at the top — at the stop under the low one that
     only a list has, where it is all there is. sheetStops() is that half.

     The search moved under it, which is the arrangement every phone already
     knows: what you are looking at on top, the field for narrowing it beneath.

     THE SWITCH IS THE SAME CONTROL THE LIST'S OWN PAGE DRAWS

     A list is one thing with two views, and each of them used to hold a
     button pointing at the other, at the top of something that scrolls: ten
     places down, neither was on screen. The two are one control now — a
     chip each, the view you are in filled the way a pressed chip is filled —
     and it rides a band that never scrolls at all. listBar() in
     assets/lists.js is the same control on the other side, built out of that
     page's own pieces because the two share no module.

     It is a link and not a button, so the list's page is an address somebody
     can open in a tab or send; `aria-current` and not `aria-pressed`, because
     what the filled half says is "this view", not "this is switched on". It
     reports `list_page`, which is the name the pill it replaces reported.

     The count is not on this line. It sits with the byline, which is the other
     line of facts about the list rather than about a place on it — and it
     counts the rows on screen, which the band has no business claiming while a
     search is narrowing them.

     THE PIN IN FRONT OF THE TITLE

     The same emblem the list's own page, the directory, its author's profile
     and your account draw in front of its name — listPin() in assets/lists.js
     is the same two calls, and this page cannot borrow that one: no module,
     no bundler, and a global apiece. Here it is doing something the four pages
     cannot: the pins under this band are already wearing that glyph, so the
     name and what is drawn under it are one picture rather than two things
     that happen to be on screen at the same time. A place of mine on the list
     is the exception and stays the mouth; pinOf() answers that before it ever
     looks at the list.

     aria-hidden, and the band names itself in its own aria-label anyway. The
     title beside it already says what the list is, in its author's words; a
     screen reader announcing "balloon" in front of it is a decoration read
     aloud. The picker on the list's own page is where the glyphs have names. */
  function listBand() {
    var by = listBy();
    var said = by.words ? by.words.join(by.name) : '';
    return el('h2', {
      className: 'list-label is-credit',
      id: 'panel-list-title',
      tabIndex: -1,
      'aria-label': state.list.title + (said ? ', ' + said : '')
    }, [
      el('span', { className: 'list-group' }, [
        TTBPins.paint(
          el('span', { className: 'lists-pin', 'aria-hidden': 'true' }),
          TTBPins.ofList(state.list)
        ),
        el('span', { textContent: state.list.title })
      ]),
      el('span', { className: 'list-views' }, [
        el('span', { className: 'chip', 'aria-current': 'page', textContent: t('listsViewMap') }),
        TTBTrack.click(el('a', {
          className: 'chip',
          href: '/list/' + state.list.id,
          textContent: t('listsViewList')
        }), 'list_page', { list_id: state.list.id }),
        /* The third view, on the list's own page: its places in the order
           to walk them, and a walk to check in on — assets/walk.js. */
        TTBTrack.click(el('a', {
          className: 'chip',
          href: '/list/' + state.list.id + '?walk=1',
          textContent: t('walkView')
        }), 'list_walk', { list_id: state.list.id })
      ])
    ]);
  }

  /* What the list says about itself, under the search and over its places:
     the byline and how many places are on it, and the two things you can do
     about it — keep it, send it on.

     Only while the list is what is on screen. A search or a chip makes this a
     slice of the map that happens to be cut out of a list, and somebody else's
     name over a handful of rows they did not choose is a claim about the wrong
     thing; the band above says which list is being sliced. */
  function listCredit(n) {
    var count = n === 1 ? t('listCountOne') : t('listCount', { n: n });
    var by = listBy();

    return el('div', { className: 'list-credit' }, [
      /* The byline and the count, which are the two facts about the list
         itself. The name in the byline is the way through to the rest of what
         its owner has published — the same door the list's own page puts
         under its title, drawn the same way: the name is the link and the
         words around it are not, and the translated phrase is cut at its
         placeholder rather than assembled. byline() in assets/lists.js says
         why. */
      el('span', { className: 'list-credit-by eyebrow' }, by.words
        ? [
            by.words[0],
            TTBTrack.click(el('a', {
              href: '/u/' + encodeURIComponent(state.list.by),
              textContent: by.name
            }), 'profile_open', { name: state.list.by }),
            by.words[1] + ' \u00b7 ' + count
          ]
        : [count]),
      state.list.intro
        ? el('p', { className: 'list-credit-intro', textContent: state.list.intro })
        : null,
      /* The two things you do with somebody else's list, wearing the same
         pill: keep it, and send it on. The way through to its own page was a
         third and is the switch above now, where it is on screen after ten
         rows have gone past. Neither of these is filled — see the CSS. */
      el('div', { className: 'list-credit-acts' }, [
        listKeep(),
        shareButton(state.list)
      ])
    ]);
  }

  /* Sending the list on, from the page somebody was actually sent to. A list
     opened by link opens the map, and until now the map was where sharing it
     stopped: the button was on the list's own page, one hop away, and a hop
     away is where a link somebody meant to forward does not get forwarded.

     The URL is the list's own page and not this map view, because a list has
     one address whichever surface it was copied from — and that page opens
     the map in one press anyway — with ?from=share on it, which pressShare()
     says the reason for.

     The three steps are shareList() in assets/lists.js: the sheet on a phone,
     the clipboard on a laptop, a prompt for anything with neither. There are
     two copies because the two pages share no script; they are kept in step
     by hand, the way ICON_KEEP is. */
  function shareButton(list) {
    var b = el('button', {
      type: 'button',
      className: 'list-credit-act',
      textContent: t('listsShare')
    });

    b.addEventListener('click', function () {
      var url = window.location.origin + '/list/' + list.id + '?from=share';
      /* Asked by pointer rather than by feature: every desktop browser has
         navigator.share, and there it opens an OS sheet of applications with
         no "copy link" in it — which is the one thing somebody sharing from a
         laptop wants. A coarse pointer is a phone, where the sheet is the
         whole point. */
      if (navigator.share && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
        TTBTrack.event('list_share', { list_id: list.id, method: 'sheet' });
        navigator.share({ title: list.title, url: url })
          .catch(function () { /* dismissed, which is fine */ });
        return;
      }
      TTBTrack.event('list_share', { list_id: list.id, method: 'copy' });
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url)
          .then(function () { toast(t('listsCopied')); })
          .catch(function () { window.prompt(t('listsShare'), url); });
        return;
      }
      window.prompt(t('listsShare'), url);
    });

    return b;
  }

  /* The same mark the panel draws on a place, said about the other kind of
     thing this site has: keep this, I am coming back to it. It is here rather
     than only on the list's own page because here is where people actually
     are — a link that was sent to you opens the map.

     IT IS OFFERED ONCE
     There is no second chance at this and that is deliberate. The list is on
     screen because ?list= is in the address bar, and the first chip pressed
     takes both away: see forgetList(). So the button is drawn at the moment
     it means something — these pins, this person's name above it — and when
     that moment goes, it goes with it. Nothing follows anybody around the
     map asking again. Back is the only way to a moment already passed, and
     it is enough.

     SIGNED OUT IT IS A DOOR, NOT A DEAD BUTTON
     A keep needs an account, for the reason functions/api/lists.js gives. So
     signed out this opens the sign-up sheet, which is on this page already —
     the lists page has to send somebody here for it; the map does not. A
     button that could only fail, and one that silently did nothing, are both
     worse than asking at the moment somebody has just decided they want the
     list.

     The count beside it is drawn for everybody and hidden at nought, the way
     a save count is. */
  function listKeep() {
    /* No database, no keeps. Same rule the account's door follows: a control
       that could only fail is not drawn at all. */
    if (!state.account.ready) return null;

    var list = state.list;
    var count = el('span', { className: 'list-keeps eyebrow' });

    function paintCount(n) {
      count.textContent = !n ? '' : n === 1 ? t('listsKeptOne') : t('listsKeptN', { n: n });
      count.hidden = !n;
    }
    paintCount(list.keeps || 0);

    var out = !state.account.user;
    var b = el('button', {
      type: 'button',
      className: 'list-keep' + (list.kept ? ' is-kept' : ''),
      /* A toggle keeps one name and flips aria-pressed under it, the way the
         panel's save button does. Signed out there is nothing to be pressed
         or unpressed yet, so it is an ordinary button that says what it is
         for instead. */
      'aria-pressed': out ? null : String(!!list.kept),
      'aria-label': out ? t('listsKeepIn') : null,
      html: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICON_KEEP + '</svg>'
    }, [el('span', { textContent: t(list.kept ? 'listsKeptThis' : 'listsKeep') })]);

    b.addEventListener('click', function () {
      if (!state.account.user) {
        TTBTrack.event('list_keep', { list_id: list.id, list_state: 'signed_out' });
        openAccount('up', '', 'keep');
        return;
      }
      /* Whichever list this button was drawn for. Read off the closure rather
         than off state.list, so a press that lands after the list has been
         dropped writes the row it was about and not a different one. */
      var want = !list.kept;

      /* Moved before the answer comes back, and put back if it does not. The
         press is the whole interaction and it should not wait on a round
         trip; the server is still the one that decides, and its count is what
         the button ends up wearing. */
      list.kept = want;
      list.keeps = Math.max(0, (list.keeps || 0) + (want ? 1 : -1));
      paint();

      fetch('/api/v1/me/lists', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: want ? 'keep' : 'unkeep', id: list.id })
      }).then(function (res) {
        return res.json().catch(function () { return {}; })
          .then(function (out2) { return { ok: res.ok, out: out2 || {} }; });
      }).then(function (a) {
        if (!a.ok) {
          list.kept = !want;
          list.keeps = Math.max(0, (list.keeps || 0) + (want ? -1 : 1));
          /* Signed out underneath the press — a session that expired while
             the map was open. The sheet is the honest answer, and the keep is
             one press away once it is done. */
          if (a.out && a.out.error === 'signed-out') {
            state.account.user = null;
            paintAccountRow();
            openAccount('in', '', 'expired');
          }
          paint();
          return;
        }
        list.kept = !!a.out.kept;
        list.keeps = a.out.keeps || 0;
        paint();
      }).catch(function () {
        list.kept = !want;
        list.keeps = Math.max(0, (list.keeps || 0) + (want ? -1 : 1));
        paint();
      });

      TTBTrack.event('list_keep', { list_id: list.id, list_state: want ? 'on' : 'off' });
    });

    function paint() {
      b.classList.toggle('is-kept', !!list.kept);
      b.setAttribute('aria-pressed', String(!!list.kept));
      b.querySelector('span').textContent = t(list.kept ? 'listsKeptThis' : 'listsKeep');
      paintCount(list.keeps);
    }

    return el('div', { className: 'list-credit-keep' }, [b, count]);
  }

  /* -------------------------------------------------------------- lightbox
   * One photograph at a time over a dark scrim, with the previous and the
   * next beside it. A pinch on it zooms the photograph and nothing else:
   * left to the browser, the pinch zooms the page, which looks the same
   * while the photograph is up and is still there when it closes — the map
   * twice its size, the header off the top of the screen, and no obvious
   * way back; the one somebody found was to open a photograph again and
   * pinch the other way. So the lightbox takes the gesture itself, the way
   * the map takes its own.
   */

  /* How far in a pinch can go. The photographs are 1600px on the long edge
     (photos/README.md) and a phone shows one about 390px wide, so four times
     is looking at every pixel there is; past that there is nothing more in
     the file to see, only bigger blur. */
  var LB_MAX_ZOOM = 4;

  function openLightbox(place, index, opener) {
    state.lb = {
      photos: place.photos.slice(),
      index: index,
      base: 'photos/' + place.id + '/',
      name: place.name,
      opener: opener || document.activeElement,
      scale: 1, x: 0, y: 0
    };
    dom.lightbox.hidden = false;
    paintLightbox();
    dom.lbClose.focus();
  }

  function paintLightbox() {
    var lb = state.lb;
    var many = lb.photos.length > 1;
    dom.lbImg.src = lb.base + lb.photos[lb.index];
    dom.lbImg.alt = lb.name + ' — ' + t('photoOf', { n: lb.index + 1, total: lb.photos.length });
    dom.lbCaption.textContent = lb.name + ' · ' + t('photoOf', { n: lb.index + 1, total: lb.photos.length });
    dom.lbPrev.hidden = !many;
    dom.lbNext.hidden = !many;
    /* A photograph arrives at its own size, however far into the last one
       the fingers had gone. */
    lb.scale = 1;
    lb.x = 0;
    lb.y = 0;
    paintZoom();
  }

  /* Where the photograph is drawn. It is scaled about its own top-left
     corner so the numbers stay plain — a point u px into the picture shows
     at x + scale * u — and the corner is what x and y carry about. At 1 the
     transform goes altogether and the picture sits where the layout put it. */
  function paintZoom() {
    var lb = state.lb;
    dom.lbImg.style.transform = lb.scale === 1
      ? ''
      : 'translate(' + lb.x + 'px, ' + lb.y + 'px) scale(' + lb.scale + ')';
  }

  /* The pinch, and the drag that carries a zoomed photograph about. Both are
   * pointer events on the lightbox itself — the stylesheet's touch-action on
   * it is what keeps the browser from claiming them first — and both are the
   * same sum: whichever fingers are down, the point of the photograph that
   * was under their midpoint when they landed stays under their midpoint as
   * they move, at a scale that grows with the distance between them. One
   * finger is that with the distance left out, which is a plain drag; two
   * fingers spreading is a zoom about the fingers rather than the middle of
   * the screen, which is what a pinch has meant on every phone since the
   * first one.
   *
   * Every change to which fingers are down starts the sum over from where
   * the photograph stands now, so a finger lifting mid-pinch turns into a
   * drag without the picture jumping, and a second one landing mid-drag
   * turns into a pinch the same way.
   */
  function wireLightboxZoom() {
    var fingers = [];   /* the pointers down on the lightbox, at most two: { id, x, y } */
    var from = null;    /* where the gesture started, or null while nothing is down */

    function finger(ev) {
      for (var i = 0; i < fingers.length; i++) {
        if (fingers[i].id === ev.pointerId) return fingers[i];
      }
      return null;
    }

    function midpoint() {
      var x = 0;
      var y = 0;
      for (var i = 0; i < fingers.length; i++) { x += fingers[i].x; y += fingers[i].y; }
      return { x: x / fingers.length, y: y / fingers.length };
    }

    function spread() {
      if (fingers.length < 2) return 0;
      var dx = fingers[0].x - fingers[1].x;
      var dy = fingers[0].y - fingers[1].y;
      return Math.sqrt(dx * dx + dy * dy);
    }

    /* The transform the photograph has, the fingers as they are, the box the
       photograph was laid out in — read back through its own transform, since
       the rect the browser reports is the drawn one — and the screen. */
    function anchor() {
      var lb = state.lb;
      var rect = dom.lbImg.getBoundingClientRect();
      from = {
        scale: lb.scale, x: lb.x, y: lb.y,
        mid: midpoint(), spread: spread(),
        left: rect.left - lb.x, top: rect.top - lb.y,
        w: rect.width / lb.scale, h: rect.height / lb.scale,
        screen: dom.lightbox.getBoundingClientRect()
      };
    }

    /* One axis of keeping the photograph on the screen. Bigger than the
       screen along this axis, it goes wherever the fingers took it as long
       as no screen shows past either edge. Smaller, it is scaled about its
       own middle rather than carried — and that middle drifts from where
       the layout put it towards the middle of the screen as it grows, so
       that the moment it fills the screen it is exactly where the clamp
       would hold it and nothing jumps at the crossing. The two middles are
       a caption's height apart. `at` is where the unscaled edge sits and
       `size` the unscaled length; low..high is the screen. */
    function within(want, scale, at, size, low, high) {
      var scaled = size * scale;
      var room = high - low;
      if (scaled >= room) return Math.min(low - at, Math.max(high - at - scaled, want));
      var own = at + size / 2;
      var mid = own + ((low + high) / 2 - own) * (scaled - size) / (room - size);
      return mid - scaled / 2 - at;
    }

    function move() {
      var lb = state.lb;
      var scale = from.scale;
      if (from.spread) scale = Math.min(LB_MAX_ZOOM, Math.max(1, from.scale * spread() / from.spread));
      var mid = midpoint();
      var s = from.screen;
      lb.scale = scale;
      lb.x = within(mid.x - from.left - (scale / from.scale) * (from.mid.x - from.left - from.x),
        scale, from.left, from.w, s.left, s.right);
      lb.y = within(mid.y - from.top - (scale / from.scale) * (from.mid.y - from.top - from.y),
        scale, from.top, from.h, s.top, s.bottom);
      paintZoom();
    }

    dom.lightbox.addEventListener('pointerdown', function (ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      /* The first finger of a gesture: anything still listed from the last
         one never reported lifting — the lightbox closed under it, or a
         mouse let go outside the window — and is not on the glass now. */
      if (ev.isPrimary) fingers.length = 0;
      if (fingers.length > 1) return;   /* a third finger changes nothing */
      fingers.push({ id: ev.pointerId, x: ev.clientX, y: ev.clientY });
      anchor();
    });

    dom.lightbox.addEventListener('pointermove', function (ev) {
      var f = finger(ev);
      if (!f) return;
      f.x = ev.clientX;
      f.y = ev.clientY;
      /* One finger on a photograph at its own size has nothing to carry. */
      if (fingers.length < 2 && from.scale === 1) return;
      move();
    });

    function lift(ev) {
      var f = finger(ev);
      if (!f) return;
      fingers.splice(fingers.indexOf(f), 1);
      if (fingers.length) anchor(); else from = null;
    }
    dom.lightbox.addEventListener('pointerup', lift);
    dom.lightbox.addEventListener('pointercancel', lift);
  }

  function stepLightbox(delta) {
    var lb = state.lb;
    if (lb.photos.length < 2) return;
    lb.index = (lb.index + delta + lb.photos.length) % lb.photos.length;
    paintLightbox();
    TTBTrack.event('photo_step', { place: lb.name, photo_index: lb.index + 1 });
  }

  function closeLightbox() {
    if (dom.lightbox.hidden) return;
    dom.lightbox.hidden = true;
    dom.lbImg.removeAttribute('src');
    var back = state.lb.opener;
    state.lb.opener = null;
    if (back && document.contains(back) && typeof back.focus === 'function') back.focus();
  }

  /* --------------------------------------------------------------- stories
   * The one part of this map that is not permanent.
   *
   * Everything else here is a place that will still be there next year. A
   * story is the opposite: a video that is up for a day or two and then is
   * gone, which is the whole reason anybody opens one now rather than later.
   * So the countdown is not decoration — it is the thing being said, and it
   * sits next to the name at the top of every frame.
   *
   * The shape is the one everybody already knows, because there is no version
   * of this worth teaching from scratch: the mark in the corner grows a ring,
   * pressing it fills the screen, a bar along the top per story, the left of
   * the screen goes back, the rest goes on, hold to stop it, swipe down to
   * leave. The one thing under it that is ours is the link: a story points at
   * a place on this map, and pressing it lands you on that place with the pin
   * already open, rather than in a browser somewhere else.
   *
   * A story does not have to be posted at the moment it is written, either.
   * An entry carries the day and time it goes up, and the browser is what
   * starts it: nothing is deployed at nine in the morning, the file was
   * already there, and the ring appears on the minute for whoever is looking.
   * Coming down is the same clock read the other way, and the tidying up
   * afterwards is tools/stories.mjs on a cron — see the README.
   *
   * It all lives in data/stories.json, and it is optional in the same way the
   * radio is: an empty file means no ring, no viewer, nothing changed. See
   * the README for how an entry is written.
   */

  /* The data names a file, not a path, exactly as a place's photos do: the
     folder is the same for all of them and spelling it out nine times is nine
     chances to spell it wrong. */
  var STORY_DIR = 'stories/';
  var STORY_SEEN_KEY = 'ttb.stories.seen';
  var STORY_SOUND_KEY = 'ttb.stories.sound';
  /* Press for longer than this and it is a hold, not a tap. Instagram's own
     is somewhere near this; much shorter and a slow tap pauses the video. */
  var STORY_HOLD_MS = 260;
  /* How far down a drag has to travel before it means "close this". */
  var STORY_SWIPE = 70;
  /* The countdown is drawn in minutes, so it only ever needs redrawing once a
     minute. The same tick is what retires a story the moment it runs out. */
  var STORY_TICK_MS = 60000;
  /* How long a photograph stands there, when the entry does not say. A video
     has a length of its own and a photograph does not, so this is the one
     number in the viewer that is a decision rather than a measurement: long
     enough to read a line of writing on it, short enough that nobody taps
     past it out of impatience. An entry can set its own "seconds". */
  var STORY_PHOTO_MS = 6000;
  /* How long a story stands for when its entry only says when it goes up.
     A day and a half: long enough that somebody who only opens the map in the
     evening still catches a thing posted that morning, short enough that the
     countdown is the reason to open it now rather than later. It is 36 real
     hours rather than "a day and a half of dates", so a window that steps
     over the night the clocks change is still 36 hours of somebody's life.
     tools/clock.mjs holds the same number for the validator and the cron. */
  var STORY_HOURS = 36;

  var storyHoldTimer = null;
  var storyFrame = null;
  var storyTick = null;

  /* ------------------------------------------------------------- the clock
   * Times in the data are Tallinn wall clock — "2026-09-14T21:00" is nine in
   * the evening in Tallinn, which is the only clock the person writing the
   * file and the person watching the video are both reading. Turning that
   * into an instant means knowing the offset in force on that date, and the
   * offset depends on the instant, so it is worked out twice: the first pass
   * can be an hour out, and only inside the hour the clocks change, and the
   * second pass settles it.
   */
  function tallinnOffset(utcMs) {
    try {
      var parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Tallinn', hour12: false,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
      }).formatToParts(new Date(utcMs));
      var f = {};
      parts.forEach(function (p) { f[p.type] = p.value; });
      var local = Date.UTC(Number(f.year), Number(f.month) - 1, Number(f.day),
                           Number(f.hour) % 24, Number(f.minute));
      return local - Math.floor(utcMs / 60000) * 60000;
    } catch (e) {
      /* No tzdata in this browser's build. Estonia keeps the EU's rule and
         has since 2002: +2 in winter, +3 from 01:00 UTC on the last Sunday in
         March to 01:00 UTC on the last Sunday in October. */
      var year = new Date(utcMs).getUTCFullYear();
      var on = lastSundayAtOne(year, 2);
      var off = lastSundayAtOne(year, 9);
      return (utcMs >= on && utcMs < off) ? 10800000 : 7200000;
    }
  }

  function lastSundayAtOne(year, month) {
    var d = new Date(Date.UTC(year, month + 1, 0, 1, 0, 0));   /* the last day of the month */
    d.setUTCDate(d.getUTCDate() - d.getUTCDay());              /* back up to Sunday */
    return d.getTime();
  }

  function tallinnTime(stamp) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(stamp || ''));
    if (!m) return NaN;
    var wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
    return wall - tallinnOffset(wall - tallinnOffset(wall));
  }

  /* ------------------------------------------------------------- the window
   * When a story goes up, and when it goes. One place works it out and
   * everything else asks it, because "is this up" is asked once a minute and
   * getting two answers out of it would put the ring and the viewer at odds.
   *
   *   from and until   exactly what they say
   *   from only        36 hours from the moment it goes up  <- the usual one
   *   until only       up from the moment "live" is true, until then
   */
  function storyStart(story) {
    /* No "from" is not "no idea": it is up already, which is any instant at
       or before now. */
    if (!story || !story.from) return -Infinity;
    var from = tallinnTime(story.from);
    return from === from ? from : -Infinity;
  }

  function storyEnd(story) {
    if (!story) return NaN;
    if (story.until) return tallinnTime(story.until);
    var from = story.from ? tallinnTime(story.from) : NaN;
    return from === from ? from + STORY_HOURS * 3600000 : NaN;
  }

  /* ------------------------------------------------------------- the queue */

  /* Up, in the order the file lists them. A story that is switched off, has
     not started, or has run out is not up, and nothing on the page says a
     word about it. */
  function liveStories() {
    var now = Date.now();
    return (state.stories || []).filter(function (s) {
      if (!s || s.live !== true || !(s.video || s.photo)) return false;
      var end = storyEnd(s);
      if (!(end > now)) return false;
      return !(storyStart(s) > now);
    });
  }

  /* Watched is remembered per story and per run: repost under the same id
     with a new time and the ring lights up again, which is what reposting
     means. It is the times as the file writes them rather than the instant
     they work out to, so an entry that has been left alone keeps its answer
     across a change to the default window. Only the stories still up are
     kept, so the entry in somebody's browser cannot grow for ever. */
  function storyVersion(story) {
    return (story.from || '') + '/' + (story.until || '');
  }

  function storiesSeen() {
    try {
      var raw = JSON.parse(storeGet(STORY_SEEN_KEY) || '{}');
      return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    } catch (e) { return {}; }
  }

  function storySeen(story) { return storiesSeen()[story.id] === storyVersion(story); }

  function markStorySeen(story) {
    var seen = storiesSeen();
    seen[story.id] = storyVersion(story);
    var kept = {};
    liveStories().forEach(function (s) {
      if (seen[s.id] !== undefined) kept[s.id] = seen[s.id];
    });
    storeSet(STORY_SEEN_KEY, JSON.stringify(kept));
  }

  function storyCaption(story) {
    var c = story.caption || {};
    return c[state.lang] || c[DEFAULT_LANG] || '';
  }

  function storyCtaLabel(story) {
    var label = story.linkLabel && (story.linkLabel[state.lang] || story.linkLabel[DEFAULT_LANG]);
    if (label) return label;
    var place = story.spot ? byId(story.spot) : null;
    if (place) return t('storySee', { name: place.name });
    return t('storyLink');
  }

  /* What the top line says, and the reason the whole thing exists. Minutes
     under the hour, hours under the day, days above it — the same ladder a
     phone uses, because past a point the exact number stops being the point. */
  function storyLeft(story) {
    var ms = storyEnd(story) - Date.now();
    if (!(ms >= 60000)) return t('storyLeftSoon');
    var mins = Math.floor(ms / 60000);
    if (mins < 60) return t('storyLeftMinutes', { n: mins });
    var hours = Math.floor(mins / 60);
    if (hours < 24) return t('storyLeftHours', { n: hours });
    return t('storyLeftDays', { n: Math.floor(hours / 24) });
  }

  /* ---------------------------------------------------------------- the ring
   * The mark is a picture until there is something to watch, and a button
   * from then on. Nothing in the card moves when that happens: the ring is
   * drawn outside the box the picture already occupies.
   */
  function renderStoryRing() {
    var mark = dom.brand && dom.brand.querySelector('.brand-mark');
    if (!mark) return;
    var live = liveStories();

    if (!live.length) {
      if (dom.storyRing) {
        dom.storyRing.parentNode.insertBefore(mark, dom.storyRing);
        dom.storyRing.parentNode.removeChild(dom.storyRing);
        dom.storyRing = null;
      }
      return;
    }

    if (!dom.storyRing) {
      var ring = el('button', {
        type: 'button',
        className: 'brand-ring',
        id: 'brand-ring',
        'data-i18n-aria-label': 'storiesOpen',
        'data-i18n-title': 'storiesOpen',
        'aria-label': t('storiesOpen'),
        title: t('storiesOpen')
      });
      mark.parentNode.insertBefore(ring, mark);
      ring.appendChild(mark);
      ring.addEventListener('click', function () { openStories(null, ring); });
      dom.storyRing = ring;
    }

    /* Watched them all and they are still up: the ring stays, greyed, the way
       it does everywhere else. It has stopped asking, not gone away. */
    var unseen = live.filter(function (s) { return !storySeen(s); });
    dom.storyRing.classList.toggle('is-seen', unseen.length === 0);
  }

  /* One tick a minute, which is all a countdown drawn in minutes needs, and
     it is also what takes the ring down the moment the last story runs out
     under somebody who left the tab open. */
  function startStoryClock() {
    if (storyTick || !(state.stories || []).length) return;
    storyTick = window.setInterval(function () {
      renderStoryRing();
      if (!dom.stories.hidden) {
        var story = state.story.list[state.story.index];
        if (story) dom.storyLeft.textContent = storyLeft(story);
      }
    }, STORY_TICK_MS);
  }

  /* ------------------------------------------------------------- the viewer */

  function openStories(startAt, opener) {
    var live = liveStories();
    if (!live.length) return;

    var index = 0;
    if (typeof startAt === 'number') {
      index = Math.max(0, Math.min(live.length - 1, startAt));
    } else {
      /* Straight to the first one not watched yet, and back to the top once
         they have all been seen. */
      for (var i = 0; i < live.length; i++) {
        if (!storySeen(live[i])) { index = i; break; }
        if (i === live.length - 1) index = 0;
      }
    }

    state.story.list = live;
    state.story.index = index;
    state.story.opener = opener || document.activeElement;
    /* Sound is off until somebody asks for it, and on for ever after they
       have. A map that starts talking because a ring was pressed is the kind
       of thing people close the tab over — and on a phone the browser would
       have refused anyway, so this only makes a desktop behave like the
       phone everybody already knows. */
    state.story.muted = storeGet(STORY_SOUND_KEY) !== 'on';

    /* Two things playing at once is one too many, and it stays off from
       here: turning the radio down for a story is a decision about the
       radio, not about this page. */
    window.TTBRadio.stop();

    dom.stories.hidden = false;
    buildStoryBars();
    paintStory();
    dom.storyClose.focus();
    TTBTrack.event('story_open', { stories: live.length });
  }

  function buildStoryBars() {
    clear(dom.storyBars);
    state.story.list.forEach(function () {
      dom.storyBars.appendChild(el('div', { className: 'story-bar' }, [el('span')]));
    });
  }

  /* ------------------------------------------------------- watching a story
   * A story is opened far more often than it is watched, and the gap between
   * the two is the only thing worth knowing about a reel: a run of stories
   * everybody skips at two seconds is a run of stories nobody is watching,
   * however healthy the opens look.
   *
   * So the frame loop below keeps the fraction that has gone by, and whatever
   * ends the story — the next one, the arrows, the close button, the last one
   * running out — reports how far it got on the way out. One story_view when
   * it comes up, one story_watch when it goes, per story rather than per
   * opening of the ring.
   */
  var storyWatch = null;

  function beginStoryWatch(story) {
    endStoryWatch();
    storyWatch = { story: story, done: 0, finished: false };
    TTBTrack.event('story_view', {
      story_id: story.id,
      spot: story.spot || '',
      format: story.photo ? 'photo' : 'video',
      position: state.story.index + 1
    });
    /* And which story, for the site's own count, which keeps a press name
       and not its parameters — WHAT IT WAS ABOUT in
       functions/api/_visitors.js. */
    TTBTrack.about('story', story.id);
  }

  /* Videos rarely report the last hundredth of themselves before the browser
     calls them ended, so anything past 95% counts as watched to the end —
     and a story that actually ended says so itself rather than being judged
     on a fraction. */
  function endStoryWatch() {
    if (!storyWatch) return;
    var watch = storyWatch;
    storyWatch = null;
    var percent = Math.round(Math.max(0, Math.min(1, watch.done)) * 100);
    if (watch.finished) percent = 100;
    TTBTrack.event('story_watch', {
      story_id: watch.story.id,
      spot: watch.story.spot || '',
      format: watch.story.photo ? 'photo' : 'video',
      percent_watched: percent,
      completed: percent >= 95 ? 'yes' : 'no'
    });
    if (percent >= 95) TTBTrack.about('watched', watch.story.id);
  }

  /* Draw whichever story the queue is standing on, and start it. */
  function paintStory() {
    var s = state.story;
    var story = s.list[s.index];
    if (!story) { closeStories(); return; }

    for (var i = 0; i < dom.storyBars.children.length; i++) {
      var fill = dom.storyBars.children[i].firstChild;
      fill.style.width = i < s.index ? '100%' : '0%';
    }

    paintStoryText(story);
    if (story.photo) showStoryPhoto(story);
    else showStoryVideo(story);

    markStorySeen(story);
    renderStoryRing();
    beginStoryWatch(story);
    startStoryProgress();
  }

  function showStoryVideo(story) {
    var s = state.story;
    var video = dom.storyVideo;

    dom.storyPhoto.hidden = true;
    dom.storyPhoto.removeAttribute('src');
    dom.storyVideo.hidden = false;

    video.pause();
    if (story.poster) video.setAttribute('poster', STORY_DIR + story.poster);
    else video.removeAttribute('poster');
    video.muted = s.muted;
    video.src = STORY_DIR + story.video;
    var started = video.play();
    if (started && started.catch) {
      started.catch(function () {
        /* Sound is refused until a browser is satisfied the visitor asked for
           it, and the rules differ per browser and per platform. Muted always
           plays, so drop to that rather than showing a still frame, and put
           the speaker button in the state that says what happened. */
        if (!video.muted) {
          s.muted = true;
          video.muted = true;
          markStorySound();
          var retry = video.play();
          if (retry && retry.catch) retry.catch(function () { /* nothing left to try */ });
        }
      });
    }
  }

  /* A photograph is the same story with the clock moved: nothing plays, so
     the viewer counts the seconds itself and the bar along the top is the
     only thing that says how long is left. */
  function showStoryPhoto(story) {
    var s = state.story;

    dom.storyVideo.pause();
    dom.storyVideo.removeAttribute('src');
    dom.storyVideo.load();
    dom.storyVideo.hidden = true;

    s.photoSpent = 0;
    s.photoFrom = now();
    dom.storyPhoto.hidden = false;
    dom.storyPhoto.alt = storyCaption(story) || t('storiesTitle');
    dom.storyPhoto.src = STORY_DIR + story.photo;
  }

  /* How long this story runs, in milliseconds. A video answers for itself
     once it has read enough of its own header; a photograph is told. */
  function storyLength(story) {
    if (story.photo) return Math.max(1000, (story.seconds || 0) * 1000 || STORY_PHOTO_MS);
    var length = dom.storyVideo.duration;
    return (length && isFinite(length) && length > 0) ? length * 1000 : 0;
  }

  function now() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  /* Everything on the frame that is words rather than picture. Split out
     because a language change has to redraw all of it without touching the
     video, which would otherwise start again from the top. */
  function paintStoryText(story) {
    var s = state.story;
    if (!story) return;
    dom.stories.setAttribute('aria-label',
      t('storiesTitle') + ' — ' + t('storyOf', { n: s.index + 1, total: s.list.length }));
    dom.storyLeft.textContent = storyLeft(story);

    var caption = storyCaption(story);
    dom.storyCaption.textContent = caption;
    dom.storyCaption.hidden = !caption;

    paintStoryCta(story);
    markStorySound();
  }

  /* The link, which is the reason a story is on a map rather than on a phone.
     A place id opens the place here; anything else is a plain outbound link. */
  function paintStoryCta(story) {
    var place = story.spot ? byId(story.spot) : null;
    var target = place ? null : (story.link || '');

    if (!place && !target) {
      dom.storyCta.hidden = true;
      dom.storyCta.removeAttribute('href');
      return;
    }

    dom.storyCta.hidden = false;
    dom.storyCtaLabel.textContent = storyCtaLabel(story);

    if (place) {
      /* Not an href to ?spot=: the map is already loaded underneath, and
         asking the browser to fetch the whole page again to land on a pin it
         can open in a frame would be the slowest possible way to do it. */
      dom.storyCta.setAttribute('href', '?spot=' + encodeURIComponent(place.id));
      dom.storyCta.removeAttribute('target');
      dom.storyCta.removeAttribute('rel');
    } else {
      dom.storyCta.setAttribute('href', target);
      dom.storyCta.setAttribute('target', '_blank');
      dom.storyCta.setAttribute('rel', 'noopener');
    }
  }

  function markStorySound() {
    var story = state.story.list[state.story.index];
    /* Nothing to turn off on a photograph, so the button goes rather than
       standing there doing nothing. */
    dom.storySound.hidden = !!(story && story.photo);
    dom.storySound.classList.toggle('is-muted', state.story.muted);
    var label = t(state.story.muted ? 'storyUnmute' : 'storyMute');
    dom.storySound.setAttribute('aria-label', label);
    dom.storySound.setAttribute('title', label);
  }

  function setStorySound(muted) {
    var story = state.story.list[state.story.index];
    TTBTrack.event('story_sound', {
      sound: muted ? 'off' : 'on',
      story_id: (story && story.id) || ''
    });
    state.story.muted = muted;
    dom.storyVideo.muted = muted;
    storeSet(STORY_SOUND_KEY, muted ? 'off' : 'on');
    markStorySound();
    if (!muted) {
      var again = dom.storyVideo.play();
      if (again && again.catch) again.catch(function () { /* still refused; the picture keeps playing */ });
    }
  }

  /* The bar fills with the video rather than on a timer beside it, so what it
     shows is where the video actually is — including while it buffers. A
     photograph has nothing to ask, so there the same loop runs the clock and
     steps on at the end of it. */
  function startStoryProgress() {
    stopStoryProgress();
    storyFrame = window.requestAnimationFrame(function step() {
      storyFrame = window.requestAnimationFrame(step);
      var s = state.story;
      var story = s.list[s.index];
      var bar = dom.storyBars.children[s.index];
      if (!story || !bar) return;

      var done = 0;
      if (story.photo) {
        var spent = s.photoSpent + (s.held ? 0 : now() - s.photoFrom);
        done = Math.min(1, spent / storyLength(story));
        if (done >= 1) {
          if (storyWatch) storyWatch.finished = true;
          stepStory(1);
          return;
        }
      } else {
        var length = storyLength(story);
        done = length ? Math.min(1, (dom.storyVideo.currentTime * 1000) / length) : 0;
      }
      if (storyWatch) storyWatch.done = done;
      bar.firstChild.style.width = (done * 100).toFixed(2) + '%';
    });
  }

  function stopStoryProgress() {
    if (storyFrame) { window.cancelAnimationFrame(storyFrame); storyFrame = null; }
  }

  function stepStory(delta) {
    var s = state.story;
    var next = s.index + delta;
    /* Back from the first one is a no-op, the way it is in a story anywhere
       else. Forward past the last one is the end: that is what closes it. */
    if (next < 0) {
      /* Back from the first one starts it again rather than going nowhere. */
      var here = s.list[s.index];
      if (here && here.photo) { s.photoSpent = 0; s.photoFrom = now(); }
      else dom.storyVideo.currentTime = 0;
      return;
    }
    if (next >= s.list.length) { closeStories(); return; }
    clearHold();
    s.index = next;
    paintStory();
  }

  function holdStory(on) {
    var s = state.story;
    if (s.held === on) return;
    var story = s.list[s.index];

    if (on) {
      /* Bank what the photograph has already spent; a video is holding its
         own place and does not need telling. */
      if (story && story.photo) s.photoSpent += now() - s.photoFrom;
      s.held = true;
      dom.storyStage.classList.add('is-held');
      dom.storyVideo.pause();
      return;
    }

    clearHold();
    if (story && story.photo) { s.photoFrom = now(); return; }
    var again = dom.storyVideo.play();
    if (again && again.catch) again.catch(function () { /* ignore */ });
  }

  /* Let go of the hold without starting the video again — for when what comes
     next is a different video, or no video at all. Asking a browser to play
     and pause in the same breath is how the console fills up with warnings
     about a play() nobody watched. */
  function clearHold() {
    state.story.held = false;
    dom.storyStage.classList.remove('is-held');
  }

  function closeStories() {
    if (dom.stories.hidden) return;
    stopStoryProgress();
    endStoryWatch();
    clearHold();
    dom.storyVideo.pause();
    dom.storyVideo.removeAttribute('src');
    dom.storyVideo.load();
    dom.storyPhoto.removeAttribute('src');
    dom.stories.hidden = true;
    renderStoryRing();

    var back = state.story.opener;
    state.story.opener = null;
    if (back && document.contains(back) && typeof back.focus === 'function') back.focus();

    /* Same as closing a place: an introduction owed while the screen was
       somebody else's is made now the map is back. */
    if (introPending) introduceRail();
  }

  function wireStories() {
    dom.storyClose.addEventListener('click', closeStories);
    dom.storySound.addEventListener('click', function () { setStorySound(!state.story.muted); });

    dom.storyBack.addEventListener('click', function () { if (!swallowedTap()) stepStory(-1); });
    dom.storyFwd.addEventListener('click', function () { if (!swallowedTap()) stepStory(1); });

    dom.storyVideo.addEventListener('ended', function () {
      if (storyWatch) storyWatch.finished = true;
      stepStory(1);
    });
    /* A file that will not load is a file nobody can watch. Say so once and
       move on rather than sitting on a black rectangle. */
    dom.storyVideo.addEventListener('error', function () {
      if (dom.stories.hidden || dom.storyVideo.hidden) return;
      toast(t('storyFail'));
      stepStory(1);
    });
    dom.storyPhoto.addEventListener('error', function () {
      if (dom.stories.hidden || dom.storyPhoto.hidden) return;
      toast(t('storyFail'));
      stepStory(1);
    });

    /* On a desktop the story is a card with the map showing round it, and
       clicking the part of the screen that is not the card means the same
       thing it means everywhere else on this site. */
    dom.stories.addEventListener('click', function (ev) {
      if (ev.target === dom.stories) closeStories();
    });

    dom.storyCta.addEventListener('click', function (ev) {
      var story = state.story.list[state.story.index];
      if (!story) return;
      TTBTrack.event('story_link', { story_id: story.id, spot: story.spot || '' });
      var place = story.spot ? byId(story.spot) : null;
      if (!place) return;                  /* an outbound link goes where it says */
      ev.preventDefault();
      closeStories();
      selectPlace(place.id, { fly: true });
    });

    /* Press, hold, drag. One set of handlers on the stage rather than on each
       half, because a drag that starts on one half and ends on the other is
       still the same gesture. */
    dom.storyStage.addEventListener('pointerdown', function (ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      var s = state.story;
      s.downX = ev.clientX;
      s.downY = ev.clientY;
      s.dragging = true;
      if (storyHoldTimer) window.clearTimeout(storyHoldTimer);
      storyHoldTimer = window.setTimeout(function () {
        storyHoldTimer = null;
        holdStory(true);
      }, STORY_HOLD_MS);
    });

    dom.storyStage.addEventListener('pointermove', function (ev) {
      var s = state.story;
      if (!s.dragging) return;
      /* A finger on the move is going somewhere, not holding still. */
      if (storyHoldTimer && Math.abs(ev.clientY - s.downY) > 10) {
        window.clearTimeout(storyHoldTimer);
        storyHoldTimer = null;
      }
    });

    dom.storyStage.addEventListener('pointerup', function (ev) {
      var s = state.story;
      if (storyHoldTimer) { window.clearTimeout(storyHoldTimer); storyHoldTimer = null; }
      if (!s.dragging) return;
      s.dragging = false;

      var down = ev.clientY - s.downY;
      var across = Math.abs(ev.clientX - s.downX);
      /* Down and mostly down: the gesture that closes a story everywhere. */
      if (down > STORY_SWIPE && across < down) {
        s.swallow = true;
        closeStories();
        return;
      }
      if (s.held) {
        /* The click that follows a hold is the end of the hold, not a tap on
           the half of the screen the finger happened to be over. */
        s.swallow = true;
        holdStory(false);
      }
    });

    dom.storyStage.addEventListener('pointercancel', function () {
      var s = state.story;
      if (storyHoldTimer) { window.clearTimeout(storyHoldTimer); storyHoldTimer = null; }
      s.dragging = false;
      if (s.held) { s.swallow = true; holdStory(false); }
    });

    /* Leaving the tab holds the story exactly where it stands, and coming
       back lets it go again — the same pause a finger does. Without this a
       photograph would spend its whole six seconds in a tab nobody was
       looking at, because the clock keeps running while the frames do not. */
    document.addEventListener('visibilitychange', function () {
      if (dom.stories.hidden) return;
      holdStory(!!document.hidden);
    });
  }

  function swallowedTap() {
    if (!state.story.swallow) return false;
    state.story.swallow = false;
    return true;
  }

  function keepFocusInStories(ev) {
    keepFocusIn(ev, [dom.storyClose, dom.storySound, dom.storyBack, dom.storyFwd, dom.storyCta]);
  }

  /* ------------------------------------------------------------ arriving on
   * a list. /?list=<id> — the door from /lists.html and from a list's own
   * page, and the answer to "show me these places on the map".
   *
   * WHY THE MAP AND NOT A SECOND MAP ON THE LIST PAGE
   *
   * A list is ten restaurants in one city. The thing anybody wants to know
   * about ten restaurants is where they are relative to each other and to
   * wherever they are standing, which is a question this map already answers
   * — with the pins, the clustering, the labels, the locate button and the
   * write-ups for the places that have them. A second, smaller map on the
   * lists page would be a worse copy of all of that, and a place on it that
   * is also on my map would lose its write-up on the way across.
   *
   * WHAT ARRIVES, AND WHAT IS INVENTED
   *
   * The list comes off /api/v1/me/lists?id=<id>, which is the same answer the list
   * page reads and already carries everything needed: the name, the address
   * and the coordinates for each place, filled in from the catalogue by the
   * Function, plus whether that place is also on my map.
   *
   * A row whose place IS on the map is not invented at all — it is matched to
   * the real entry by id and keeps its write-up, its reel, its price and its
   * save mark. Only a row that is not gets a stand-in, and a stand-in carries
   * exactly what the catalogue knew: a name, an address and a point.
   *
   * A row with no coordinates gets nothing, because a pin is the entire
   * reason this page was opened and there is nowhere to put one. It is still
   * on the list's own page, with its sentence, which is where it can be read.
   *
   * FAILING IS QUIET
   *
   * A list that is private, deleted, mistyped, or behind a database that is
   * not bound leaves state.list null, and the map is exactly the map. No
   * card, no toast: somebody who followed a dead link to a list gets the
   * thing this site is, which is better than an error about a list they have
   * never seen. The list's own page is where a missing list is reported,
   * because that is the page that is about one.
   */
  function wantedList() {
    var id = new URLSearchParams(window.location.search).get('list') || '';
    /* The same shape functions/api/_lists.js insists on, checked here so a
       junk parameter is not worth a request. */
    return /^[a-z0-9][a-z0-9-]{2,47}$/.test(id) ? id : '';
  }

  function loadList(id) {
    if (!id) return Promise.resolve(null);
    return fetch('/api/v1/me/lists?id=' + encodeURIComponent(id), { headers: { accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (out) {
        return out && out.list && out.list.items ? out.list : null;
      })
      .catch(function () { return null; });
  }

  /* Split the list into the places the map already knows and the ones it does
     not. Called once, after restaurants.json has landed, because "already
     knows" is a question about that file. */
  function seatList(list) {
    if (!list) return;
    TTBGoogleWords.list(list, t, state.lang);

    var stand = [];
    var items = [];

    list.items.forEach(function (item) {
      /* On my map: the real entry, with everything it carries. The id in a
         list row is a catalogue id, and a catalogue id for a place on the map
         IS its restaurants.json id — see tools/places.mjs, which folds the
         two together rather than minting a second id for the same place.

         Or Google's key for one of mine. The six lists Google's numbers
         wrote hold every place under the export's key — tools/googlelists.mjs
         never asks the catalogue — and so does any list that picked a Google
         row before the place was written up. google_venues.map_id ties such
         a row to the place, and readList() sends the tie as `mapId`. From
         here on the row stands under the map's own id: the pin, the sentence
         under the row, the list's order and the ?at= door all look a row up
         by the id it stands under, and that has to be the one the real entry
         answers to. Left under the key, seven of Google's ten bakeries drew
         as stand-ins — a Google card and no write-up — over places with a
         reel and photographs behind them. */
      /* What the list itself calls the row, kept beside the id it stands
         under: a walk's checks are filed under the list's own — see
         walkList(). */
      item.listed = item.place;
      if (item.mapId && byMapId(item.mapId)) item.place = item.mapId;
      if (byId(item.place)) { items.push(item); return; }

      /* Not on the map, and nowhere to draw: it stays on the list's own page
         and is not on this one. Counting it in the panel would be a row that
         no pin answers to. */
      if (typeof item.lat !== 'number' || typeof item.lng !== 'number') return;

      stand.push({
        id: item.place,
        name: item.name,
        address: item.address || '',
        lat: item.lat,
        lng: item.lng,
        /* Empty rather than absent, so every loop that reads types can read
           this one without asking whether it is a stand-in first. On a place
           off the Google export these are Google's kinds and Google's band,
           already in the map's own vocabulary — and `google` is what says so,
           without which the card would be drawing somebody else's description
           in my accent. See renderListOnly(). */
        types: item.types || [],
        price: typeof item.price === 'number' ? item.price : null,
        rating: typeof item.rating === 'number' ? item.rating : null,
        reviews: typeof item.reviews === 'number' ? item.reviews : null,
        google: !!item.google,
        /* The four things a card can act on, when the export has them: the
           number to ring, the site to read, the week as seven days, and the
           Google listing all three came off. */
        phone: item.phone || '',
        website: item.website || '',
        hours: item.hours || [],
        mapsUrl: item.mapsUrl || '',
        /* The one flag that matters. Everything that would render a write-up
           checks it. Not "from a list": an answer on the whole city makes the
           same stand-ins out of the same export, and they wear the same flag. */
        standIn: true
      });
      items.push(item);
    });

    /* Nothing this page can draw: an empty list, or one whose every place the
       catalogue has no coordinates for. The map does not become a list view
       for it — a chip that filters to nothing and a panel saying so is a
       worse answer than the map, and the list's own page is where a list with
       nothing on it is reported. */
    if (!items.length) return;

    /* The list as this page can actually show it, in its owner's order. A row
       dropped above is dropped from the count and from the panel too, so the
       two never disagree about how many places are on screen. */
    state.list = {
      id: list.id,
      title: list.title,
      intro: list.intro || '',
      by: list.by || null,
      /* How many people have kept it, and whether this reader is one of them.
         Both come out of /api/v1/me/lists and neither is cached — see the module
         comment in functions/api/lists.js for why a keep is the one thing on
         this site that may not be a minute behind. */
      keeps: list.keeps || 0,
      kept: !!list.kept,
      /* What its owner chose its places should wear, carried across rather
         than defaulted here: pinOf() reads it off this object for every
         stand-in, and TTBPins.ofList() is the one place that decides what an
         undressed list looks like. A place of mine on this list is not
         covered by either — it draws the mark, and pinOf() answers that
         before it ever looks here. */
      pin: list.pin || '',
      items: items
    };
    state.listPlaces = stand;
  }

  /* ---------------------------------------------------- a walk, on the map
   * A list can be walked — its Route view, assets/walk.js — and a walk is
   * places, so it can be followed here: the line through the places in the
   * walker's order, a number on each, a tick on the ones checked, the dot
   * where the walker is, and a band at the foot with the nearest place, the
   * button that checks in and the way to it. **Walking a list** in docs/handbook.md.
   *
   * NOTHING ABOUT THE WALK IS KEPT HERE
   *
   * TTBWalk.band() is asked every time this draws, and answers the places in
   * order and the band's contents; the state — what is checked, the comment
   * half typed, where the phone is — stays in that file, which is the same
   * one the list's page asks. This half is what only a map can do.
   *
   * THE SHEET STEPS OUT, AS IT DOES FOR A ROUTE
   *
   * While the list is what the panel would be showing, the band stands in
   * for it and the map has the window (body.walk-on, the arrangement
   * body.route-on already makes). Open a place and the panel is the place
   * again; close it and the band is back. Directions is that: it opens the
   * nearest place left and draws the way to it, with the route bar's own
   * Walk, Bike, Bus and Car.
   *
   * THE DOT IS THE DEVICE
   *
   * The walk watches the phone's own position and hands each reading here,
   * so the dot on the map is where a check would be measured from. A place
   * typed into the Where sheet is not a reading and is never passed on.
   */
  var walkOn = false;      // the list on the map is being walked
  var walkLayer = null;    // the line and the numbers, a feature group
  var walkFitted = false;  // the map has been framed on the walk once
  var walkClock = null;    // the interval that keeps the band's time

  /* The list as the walk knows it: every row under the id the list itself
     files it under, which is the one its checks are kept by, and beside it
     the id it stands under on this map. */
  function walkList() {
    return {
      id: state.list.id,
      title: state.list.title,
      items: state.list.items.map(function (item) {
        var place = byId(item.place);
        return {
          place: item.listed || item.place,
          at: item.place,
          name: place ? place.name : item.name,
          lat: place ? place.lat : null,
          lng: place ? place.lng : null
        };
      })
    };
  }

  function walkOnMap() {
    if (!state.list || !window.TTBWalk || walkOn) return;
    walkOn = true;
    walkFitted = false;
    TTBTrack.event('walk_map_open', { list_id: state.list.id });
    paintWalkOn();
    paintWalk();
    syncUrl();
  }

  /* Off, and everything it drew with it. Says nothing to the address bar:
     the three things that let go of a list each write it their own way, and
     the band's own cross does after calling this. */
  function walkOffMap() {
    if (!walkOn) return;
    walkOn = false;
    if (walkLayer) { map.removeLayer(walkLayer); walkLayer = null; }
    if (walkClock) { window.clearInterval(walkClock); walkClock = null; }
    TTBWalk.leave();
    paintWalkOn();
  }

  /* The band in place of the sheet, while the sheet would be the list. */
  function paintWalkOn() {
    var on = walkOn && state.view === 'list' && !state.selected;
    document.body.classList.toggle('walk-on', on);
    dom.walkBand.hidden = !on;
  }

  /* The walker's own position, as the walk reads it — THE DOT IS THE DEVICE.
     The dot is moved where there is one and drawn quietly where there is
     not: a reading taken for a walk must not fly the map off the line. */
  function walkHere(here, accuracy) {
    var at = L.latLng(here.lat, here.lng);
    if (hereMarker) {
      hereMarker.setLatLng(at);
      if (hereAccuracy) hereAccuracy.setLatLng(at);
      if (hereArrow) hereArrow.setLatLng(at);
      rerouteIfMoved();
      return;
    }
    hereStill = true;
    drawHere(at, accuracy || 30, true, false);
  }

  function paintWalk() {
    if (!walkOn || !state.list) return;
    var list = walkList();
    var out = TTBWalk.band({
      list: list,
      lang: state.lang,
      t: t,
      el: el,
      button: function (label, className, onClick) {
        var b = el('button', { type: 'button', className: className, textContent: label });
        b.addEventListener('click', onClick);
        return b;
      },
      signInHref: function () {
        return '/?account=up&then=' + encodeURIComponent(window.location.pathname + window.location.search);
      },
      /* The band's way out once a walk is finished is the list's own page,
         which is the quiet link under it already. */
      moreLists: function () { return null; },
      redraw: paintWalk,
      onHere: walkHere
    });

    /* The line and the numbers. The line wears the accent through its class
       and not through a colour handed to Leaflet, so a change of style
       repaints it with nothing here hearing about it. A number sits at the
       shoulder of its place's pin rather than over it: the pin still says
       what the place is. */
    if (walkLayer) map.removeLayer(walkLayer);
    walkLayer = L.featureGroup().addTo(map);
    L.polyline(out.stops.map(function (stop) { return [stop.lat, stop.lng]; }), {
      className: 'walk-line',
      weight: 4,
      dashArray: '2 9',
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false
    }).addTo(walkLayer);
    out.stops.forEach(function (stop, i) {
      L.marker([stop.lat, stop.lng], {
        interactive: false,
        keyboard: false,
        zIndexOffset: 3000,
        icon: L.divIcon({
          className: 'walk-num' + (stop.checked ? ' is-checked' : '') + (stop.next ? ' is-next' : ''),
          html: stop.checked ? '✓' : String(i + 1),
          iconSize: [22, 22],
          iconAnchor: [-5, 36]
        })
      }).addTo(walkLayer);
    });
    if (!walkFitted && out.stops.length) {
      walkFitted = true;
      map.fitBounds(walkLayer.getBounds(), {
        paddingTopLeft: [50, isNarrow() ? 190 : 90],
        paddingBottomRight: [50, 230],
        maxZoom: 17
      });
    }

    /* The band: how far through and for how long, the walk's own contents,
       and under them the way to the place they are about and the way back
       to the list. */
    var target = null;
    out.stops.forEach(function (stop) {
      if (out.near ? stop.place === out.near : stop.next) target = stop;
    });
    var at = null;
    list.items.forEach(function (item) { if (target && item.place === target.place) at = byId(item.at); });

    var top = el('span', { className: 'walk-band-top' });
    var since = out.started && !out.finished ? TTBWalk.since() : 0;
    function tell() {
      top.textContent = !out.started ? state.list.title
        : t('walkBandTop', { n: out.done, total: out.total }) +
          (since ? ' · ' + TTBWalk.took(Date.now() - since) : '');
    }
    tell();
    if (walkClock) { window.clearInterval(walkClock); walkClock = null; }
    if (since) walkClock = window.setInterval(tell, 30000);

    var close = el('button', {
      type: 'button',
      className: 'route-close',
      'aria-label': t('close'),
      html: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>'
    });
    close.addEventListener('click', function () {
      TTBTrack.event('walk_map_close', { list_id: state.list.id });
      walkOffMap();
      syncUrl();
    });

    var way = at ? el('button', { type: 'button', className: 'alt', textContent: t('directions') }) : null;
    if (way) {
      way.addEventListener('click', function () {
        TTBTrack.event('walk_directions', { list_id: state.list.id });
        selectPlace(at.id, { fly: false });
        showRoute(at);
      });
    }

    dom.walkBand.textContent = '';
    [
      el('div', { className: 'walk-band-head' }, [top, close])
    ].concat(out.kids, [
      el('div', { className: 'walk-band-row' }, [
        way,
        TTBTrack.click(el('a', {
          className: 'alt',
          href: '/list/' + state.list.id + '?walk=1',
          textContent: t('walkOpenList')
        }), 'list_walk', { list_id: state.list.id })
      ])
    ]).forEach(function (node) { dom.walkBand.appendChild(node); });
  }

  /* ------------------------------------------------------------------- URL */

  /* Opening a place is a step you can come back from, so it gets a history
     entry of its own; everything else — a filter, a language, a colour —
     rewrites the entry you are on. One entry per open place, not one per
     place: switching from one to another replaces, so Back always means
     "close this", never "walk back through everywhere I looked". */
  function syncUrl(push, entry) {
    var params = new URLSearchParams(window.location.search);
    if (state.selected) params.set('spot', state.selected);
    else params.delete('spot');
    /* Chips in the address bar: a filtered map becomes a link worth sending,
       and the landing view the count records for it says which filters it was.

       Every filter but one. The saved filter narrows to what this browser
       has pressed, so ?type=saved sent to somebody else is a link to an empty
       map, and opened on your own laptop a link to a different one. It
       filters; it does not travel. Nothing has to strip it on the way back
       in — boot only accepts ids that are on the map — but a link nobody can
       use should not be built in the first place. */
    var shareable = state.active.filter(function (id) { return id !== SAVED_FILTER; });
    if (shareable.length) params.set('type', shareable.join(','));
    else params.delete('type');

    /* ?list= is which list this page is holding, and it is on for exactly as
       long as the page is holding one: it arrives on the link, and it comes
       off the moment a chip drops the list. So a link copied off this page is
       always what the page is actually showing — somebody's list while the
       list is up, a bare map once it is not.

       That symmetry is what makes Back the undo. forgetList() pushes rather
       than replaces, so the entry behind still carries ?list= and going back
       to it is going back to the list; see wireHistory().

       It is also the one door parameter here that is not taken straight back
       off. ?story=, ?account= and ?then= all are, because each of them opens
       something once; this one names what the page is about for as long as
       it is on screen, the way ?spot= does. */
    if (state.list) params.set('list', state.list.id);
    else params.delete('list');
    /* And whether that list is being walked — walkOnMap() — so a reload
       comes back to the walk. ?go= is a press, not a state: it asked for
       directions once and is gone. */
    if (walkOn && state.list) params.set('walk', '1');
    else params.delete('walk');
    params.delete('go');
    if (state.langPinned) params.set('lang', state.lang);
    else params.delete('lang');
    if (state.stylePinned) params.set('style', state.style);
    else params.delete('style');
    /* ?story= is a door, not a state: it opens the queue on the way in and is
       taken off the address bar there and then, so nothing anybody copies out
       of it later reopens a video that has since gone.

       ?account= and ?then= are the same shape of thing — the lists page
       sending somebody here to sign in and naming where to put them back —
       and they are read during boot, before this runs. Leaving them on would
       mean a link copied off a signed-in map reopened the sign-up sheet for
       whoever it was sent to, and then walked them somewhere they had not
       asked to go. */
    params.delete('story');
    params.delete('account');
    params.delete('then');
    /* And ?at= with them: it names the place a list's own row was pressed on,
       which is a thing that happens once on the way in. What the page is
       showing afterwards is ?list= and ?spot=, the same as opening that place
       over the list any other way — and a link copied out of it should be
       that rather than one that replays the press. See openFromRow(). */
    params.delete('at');
    /* ?saved= is one of those doors too: the account page opens the map on
       your own marks with it, and a link copied afterwards is a link to the
       map, not to a filter nobody else can answer. */
    params.delete('saved');
    /* And ?deleted= and ?google=, which have said their one word by now. A
       ?google= left on would say it again on a reload, and `new` would count
       a second account made. */
    params.delete('deleted');
    params.delete('google');

    var query = params.toString();
    var next = window.location.pathname + (query ? '?' + query : '') + window.location.hash;
    try {
      if (push) window.history.pushState(entry || null, '', next);
      /* The entry's own state is kept: Discover marks the one it stands on. */
      else window.history.replaceState(window.history.state, '', next);
    } catch (e) { /* ignore */ }
  }

  /* Back and Forward. The address bar is the truth here: whatever entry the
     browser lands on, match it, and write nothing back while doing so. */
  function wireHistory() {
    window.addEventListener('popstate', function () {
      /* An entry with a page open over the map is the page's, not the map's:
         the address on it is /lists or /flashcard, which this would read as
         no list and no place and close whatever was open underneath. The
         shell's own listener runs first — its script is loaded first — so
         by now it has opened the page for that entry or closed it for this
         one, and only a map entry gets this far. See mountShell. */
      if (window.TTBShell.up()) return;
      var params = new URLSearchParams(window.location.search);

      /* Discover's own entry, or any other: see leaveDiscover(). Coming
         down happens first and standing up last, after the map under it has
         been matched to the entry. On a desktop that matching ends by
         handing the column back to the list, and anything that opens the
         panel leaves Discover with a push — which, with the page already up,
         was a Back that landed on Discover and was at once pushed off it
         again. */
      var home = !!(window.history.state && window.history.state.discover);
      if (!home) standOnDiscover(false);
      try {

        /* The list first, because it decides which places exist: byId() below
           has to be able to find a stand-in before ?spot= is asked about one.

           Only ever the list this page dropped. A ?list= for anything else is
           somebody's link, and a link is boot's job — reaching an entry that
           names a list this page never had is not a thing the history can
           produce, and quietly fetching one here would be a second way into a
           feature that already has one. */
        var wanted = params.get('list') || '';
        var moved = false;
        if (wanted && (!state.list || state.list.id !== wanted)) {
          moved = restoreList(wanted);
        } else if (!wanted && state.list) {
          /* Forward, back onto the entry where the list was let go. Not
             forgetList(): that one pushes, and writing history from inside a
             popstate is how a Back button starts fighting the person pressing
             it. */
          letGoOfList();
          moved = true;
        }

        if (moved) {
          /* And the chips this entry was standing on. Without it, going back to
             a list would put the list back underneath the very chip that
             dismissed it — the map narrowed by both at once, and an address bar
             reading ?list=…&type=… for a view nothing could have produced.

             The saved filter is the exception, because it is the one that
             never travels in the address bar: it narrows to what this browser
             has pressed, so it cannot be read back out of a URL and is carried
             across instead. */
          var wasSaved = state.active.indexOf(SAVED_FILTER) !== -1;
          state.active = activeFromUrl(params);
          if (wasSaved && savedCount()) state.active.push(SAVED_FILTER);

          renderFilters();
          if (state.view === 'list') renderPanel();
          paintMarkers();
          fitToPins({ animate: true });
        }

        var spot = params.get('spot');
        /* A Google place a pill opened or left, which the find bar's one
           seat no longer holds: seated again, and its way back is whatever
           the entry it stands on says. */
        if (spot && !byId(spot) && seenPlaces[spot]) seatAgain(seenPlaces[spot]);
        if (spot && byId(spot)) {
          var came = (window.history.state && window.history.state.cameFrom) || null;
          if (state.selected !== spot) selectPlace(spot, { fly: true, history: false, cameFrom: came });
          return;
        }
        /* A list coming back opens the panel on it, the way arriving on a link
           does: the pins say where, and the panel says why these. */
        if (moved && state.list) { showList(false); return; }
        if (moved) return;
        if (dom.panel.classList.contains('is-open')) closePanel({ history: false });
      } finally {
        if (home) standOnDiscover(true);
      }
    });
  }

  /* ------------------------------------------------------------- analytics
   * Reported through the global assets/track.js sets. This is one page, so
   * a count of page loads alone records a single view per visit and tells
   * you nothing about what anyone did on it. So every deliberate press here —
   * a chip, a language, Surprise me, a reel, the buttons on an open place —
   * is reported as an event through TTBTrack.event(), and opening a place
   * is reported as a page view of its own through TTBTrack.view(), titled
   * with the place. The events the map sends, with their parameters, are
   * the map's rows of the table under "Analytics" in the README; a new
   * press that matters gets a row there in the same commit.
   */

  /* Which place the reel on screen belongs to. A language switch rebuilds
     the open panel and so builds the player again; that is not a second
     reel. Closing the panel clears it, so opening the same place later is. */
  var lastReelKey = null;

  /* -------------------------------------------------------------- controls */

  function wireControls() {
    /* The panel is inert while closed, so the skip link opens it rather than
       trying to move focus into something that cannot take focus. */
    var skip = document.querySelector('.skip-link');
    if (skip) {
      skip.addEventListener('click', function (ev) {
        ev.preventDefault();
        showList(true);
      });
    }

    dom.btnList.addEventListener('click', function () {
      /* A list sitting on its band is open without showing anything, so this
         is the way back up to it rather than a second way of putting it away
         — which is what it would be, since a list cannot be closed. */
      var showing = dom.panel.classList.contains('is-open') && state.view === 'list' &&
                    !document.body.classList.contains('sheet-peek');
      if (showing) {
        TTBTrack.event('list_close');
        closePanel();
      } else {
        TTBTrack.event('list_open', { places_shown: visiblePlaces().length });
        showList(true);
      }
    });

    /* One listener over the whole rail, before the nine buttons get theirs:
       which pill was pressed, counted on /admin/stats. See countRailPress(). */
    if (dom.rail) dom.rail.addEventListener('click', countRailPress);

    /* Pressing it answers the question the label was there to answer, and
       the sheet it opens wants the room. */
    dom.btnRandom.addEventListener('click', function () {
      closeHint('random');
      randomPick();
    });

    /* Directions from A to B — openWay(). A press with the panel up shuts
       it, the way a second press of More shuts its sheet. */
    dom.btnWay.addEventListener('click', function () {
      closeHint('way');
      if (wayIsOpen()) { closeWay(); return; }
      TTBTrack.event('way_open');
      if (!routePlanned) forgetWay();
      openWay();
    });
    dom.wayClose.addEventListener('click', function () {
      TTBTrack.event('way_close');
      closeWay();
    });
    dom.waySwap.addEventListener('click', swapWay);
    dom.wayBack.addEventListener('click', function () {
      TTBTrack.event('way_back');
      leaveWayTyping();
      paintWayPanel();
    });
    dom.wayRows.addEventListener('scroll', paintWayThumb);
    window.addEventListener('resize', paintWayThumb);
    dom.wayStrip.addEventListener('click', function () {
      TTBTrack.event('way_change');
      openWay();
    });
    [['from', dom.wayFrom], ['to', dom.wayTo]].forEach(function (pair) {
      pair[1].addEventListener('focus', function () {
        enterWayTyping(pair[0]);
        renderWayRows();
        if (wayEnds[pair[0]]) pair[1].select();
      });
      pair[1].addEventListener('input', function () { wayTyped(pair[0]); });
    });
    /* Enter takes the first row, as the Where sheet's does. */
    dom.wayForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (wayRows.length) pickWay(0);
      else if (wayEnds.from && wayEnds.to) goWay();
    });
    dom.wayMenuFrom.addEventListener('click', function () { pickWayMenu('from'); });
    dom.wayMenuTo.addEventListener('click', function () { pickWayMenu('to'); });

    dom.askForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      /* Blurring puts the phone's keyboard away over the answer that is
         about to be drawn under it. */
      dom.askInput.blur();
      askSubmit();
    });

    document.addEventListener('click', function (ev) {
      if (!dom.langSwitch.contains(ev.target)) closeLangMenu();
    });

    /* The one cross closes three things, and which one it was is the report:
       a place, the chat, or the list. */
    dom.panelClose.addEventListener('click', function () {
      var open = state.view === 'detail' ? byId(state.selected) : null;
      if (open) TTBTrack.event('place_close', { place: open.name });
      else TTBTrack.event(state.view === 'ask' ? 'ask_close' : 'list_close');
      closePanel();
    });
    dom.panelSave.addEventListener('click', pressSave);
    dom.panelShare.addEventListener('click', pressShare);
    /* The same press the button in the write-up reports, so the name is read
       when it happens: which place is open is not known as the page boots. */
    dom.panelDirections.addEventListener('click', function (ev) {
      var place = byId(state.selected);
      TTBTrack.event('directions', { place: place ? place.name : '' });
      ourWayFirst(ev, place);
    });
    dom.routeClose.addEventListener('click', clearRoute);
    dom.routeWhen.addEventListener('click', openWhenPick);
    dom.routeShow.addEventListener('click', takeWhen);
    dom.routeSeg.addEventListener('click', function (ev) {
      var opt = ev.target.closest ? ev.target.closest('.route-seg-opt') : null;
      if (!opt) return;
      whenKind = opt.getAttribute('data-when');
      paintWhenPick();
    });
    dom.routeModes.addEventListener('click', function (ev) {
      var tab = ev.target.closest ? ev.target.closest('.route-mode') : null;
      var place = routeTo;
      if (!tab || !place) return;
      routeMode = tab.getAttribute('data-mode');
      storeSet('ttb.routeMode', routeMode);
      TTBTrack.event('route_mode', { mode: routeMode, place: place.name });
      showRoute(place, false, routePlanned ? { start: routeStart } : null);
    });
    dom.routeOut.addEventListener('click', function () {
      TTBTrack.event(routeMode === 'car' ? 'route_waze' : 'route_google');
    });

    /* Same as Surprise me: pressing it answers the question the label was
       there to ask, and the sheet it opens wants the room. */
    dom.nudgeGo.addEventListener('click', function () {
      hideNudge();
      /* Straight to the sign-up sheet rather than the sign-in one: somebody
         who pressed this does not have an account yet, and the sheet offers
         the way across for the few who do. */
      openAccount('up', '', 'nudge');
      TTBTrack.event('account_nudge', { taken: true });
    });

    dom.nudgeNo.addEventListener('click', function () {
      hideNudge();
      /* Turning it down buys the quiet fortnight. Letting it time out does
         not: that is somebody being busy, not somebody saying no. */
      storeSet(NUDGE_KEY, String(Date.now()));
      TTBTrack.event('account_nudge', { taken: false });
    });
    /* The scrim is the way out, the card is not: a press that lands on the
       card itself must not close the sheet somebody is typing into. */
    dom.accountScrim.addEventListener('click', function (ev) {
      if (ev.target !== dom.accountScrim) return;
      TTBTrack.event('account_close');
      closeAccount();
    });
    dom.btnMore.addEventListener('click', function () {
      closeHint('more');
      TTBTrack.event('more_open');
      openMore();
    });
    /* The same sheet from Discover, where the rail is put away. The same
       event, with where it was pressed. */
    dom.findMe.addEventListener('click', function () {
      TTBTrack.event('more_open', { from: 'find' });
      openMore();
    });
    dom.moreScrim.addEventListener('click', function (ev) {
      if (ev.target !== dom.moreScrim) return;
      TTBTrack.event('more_close');
      closeMore();
    });
    dom.whereScrim.addEventListener('click', function (ev) {
      if (ev.target !== dom.whereScrim) return;
      TTBTrack.event('where_close');
      closeWhere();
    });
    wireSheet();
    wireKeyboard();


    /* With no device to ask, or a dot already drawn, the press opens the
       sheet that takes a typed place — the Where sheet, above renderWhere()
       — and the device is asked otherwise. */
    dom.btnLocate.addEventListener('click', function () {
      TTBTrack.event('locate');
      if (!navigator.geolocation) { openWhere('locateFail'); return; }
      if (hereMarker) { askCompass(); openWhere(''); return; }
      askDevice();
    });

    dom.lbClose.addEventListener('click', function () {
      TTBTrack.event('photo_close', { place: state.lb.name, photo_index: state.lb.index + 1 });
      closeLightbox();
    });
    dom.lbPrev.addEventListener('click', function () { stepLightbox(-1); });
    dom.lbNext.addEventListener('click', function () { stepLightbox(1); });
    dom.lightbox.addEventListener('click', function (ev) {
      if (ev.target === dom.lightbox) closeLightbox();
    });
    wireLightboxZoom();

    document.addEventListener('keydown', function (ev) {
      /* The stories cover everything, so while they are up they answer the
         keyboard first: the arrows walk the queue, space holds it the way a
         finger does, and Escape leaves. */
      if (!dom.stories.hidden) {
        if (ev.key === 'Escape') { closeStories(); return; }
        if (ev.key === 'ArrowLeft') { ev.preventDefault(); stepStory(-1); return; }
        if (ev.key === 'ArrowRight') { ev.preventDefault(); stepStory(1); return; }
        if (ev.key === ' ' || ev.key === 'Spacebar') {
          ev.preventDefault();
          holdStory(!state.story.held);
          return;
        }
        if (ev.key === 'Tab') keepFocusInStories(ev);
        return;
      }

      if (ev.key === 'Escape') {
        /* Ahead of the lightbox: the account sheet stands over everything, so
           it is the thing Escape means when it is open. */
        if (!dom.accountScrim.hidden) { closeAccount(); return; }
        if (!dom.moreScrim.hidden) { closeMore(); return; }
        if (!dom.whereScrim.hidden) { closeWhere(); return; }
        if (!dom.wayMenu.hidden) { closeWayMenu(); return; }
        if (!dom.routePick.hidden) { closeWhenPick(); dom.routeWhen.focus(); return; }
        if (document.body.classList.contains('way-typing')) { leaveWayTyping(); paintWayPanel(); return; }
        if (wayIsOpen()) { closeWay(); dom.btnWay.focus(); return; }
        if (!dom.lightbox.hidden) { closeLightbox(); return; }
        if (dom.langSwitch.classList.contains('is-open')) { closeLangMenu(); return; }
        /* The find bar goes ahead of the filter drawer, and it is the only
           field here that has to. Escape in a field empties the field — the
           rule the next two lines state — and the drawer is the one thing on
           a phone that is open at the same time as this bar: it opens with
           the page and only closes when something else opens, so a visitor
           who lands, types and presses Escape hits the drawer's branch first.
           That closed a drawer they were not looking at and pulled focus out
           of the bar they were typing in, onto the Filters chip.

           The column's field below does not need this and is left where it
           is: it lives inside the panel, and opening the panel closes the
           drawer, so the two are never up together. This one stands on the
           map beside it. */
        if (dom.find.contains(document.activeElement) && state.find) {
          setFind('');
          dom.findInput.focus();
          return;
        }
        if (isNarrow() && filterMenuOpen()) {
          closeFilterMenu();
          dom.btnFilters.focus();
          return;
        }
        /* Escape in a search field empties the field. Only once it is already
           empty does it go on to close the panel, which is what a browser's
           own search inputs do. */
        if (document.activeElement === dom.search && state.q) { setQuery(''); return; }
        /* And in the chat's field, where closing the panel would also end
           the conversation: a half-typed question goes before the thread. */
        if (document.activeElement === dom.askInput && dom.askInput.value) { dom.askInput.value = ''; return; }
        if (dom.panel.classList.contains('is-open')) closePanel();
        return;
      }
      if (dom.lightbox.hidden) return;
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); stepLightbox(-1); }
      if (ev.key === 'ArrowRight') { ev.preventDefault(); stepLightbox(1); }
      if (ev.key === 'Tab') keepFocusInLightbox(ev);
    });

    dom.search.addEventListener('input', function () { setQuery(dom.search.value); });
    dom.searchClear.addEventListener('click', function () {
      TTBTrack.event('search_clear', { scope: 'map' });
      setQuery('');
      dom.search.focus();
    });
    /* Enter on a phone means "done": drop the keyboard rather than submit
       anything, since the list has already narrowed with every keystroke. */
    dom.search.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); dom.search.blur(); }
    });

    /* The find bar. Same two handlers the column's field has, plus the arrows
       into the dropdown and the press outside that shuts it. */
    dom.findInput.addEventListener('input', function () { setFind(dom.findInput.value); });
    dom.findAsk.addEventListener('click', findLookUp);
    dom.findClear.addEventListener('click', function () {
      TTBTrack.event('find_clear');
      setFind('');
      dom.findInput.focus();
    });
    /* Enter is every result on the map at once — see RESULTS above
       submitFind(). A row is still one place: the arrows reach them, and
       Enter on a row is the row's own press, since it is a button. */
    dom.findInput.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      submitFind();
    });
    /* On the box and not on the field, so one press is one step. The field is
       inside the box, so a keydown in it arrives here by bubbling; handling
       the arrows in both places moved the focus twice and walked the rows two
       at a time. */
    dom.find.addEventListener('keydown', findKey);
    /* Reopening what is already typed, so a field tapped again offers the
       rows it offered before rather than looking broken until a letter is
       changed. */
    dom.findInput.addEventListener('focus', function () {
      if (state.find && !findRows.length) renderFound();
      else if (state.find) dom.findOut.hidden = false;
    });
    /* A press anywhere else shuts the dropdown and leaves the word alone: the
       word is what says why the map is showing what it is showing, and taking
       it away because somebody looked at the map would be the bar tidying up
       after them. */
    document.addEventListener('pointerdown', function (ev) {
      if (dom.findOut.hidden) return;
      if (dom.find.contains(ev.target)) return;
      dom.findOut.hidden = true;
    });

    wireTopGuard();
    wireRailReveal();
    wireRowPeek();

    /* Crossing 1200px is the difference between a place standing beside the
       list and a place standing on top of it, and renderPanel is what decides
       which. Off the query rather than off the resize handler so it fires on
       the crossing itself and not on every pixel of a drag — and plainly,
       without keepList, because the column it is redrawing has just changed
       shape underneath it. */
    if (pairMQ.addEventListener) {
      pairMQ.addEventListener('change', function () {
        if (dom.panel.classList.contains('is-open')) renderPanel();
      });
    }

    dom.btnFilters.addEventListener('click', function () {
      var opening = !filterMenuOpen();
      TTBTrack.event(opening ? 'filters_open' : 'filters_close');
      setFilterMenu(opening);
    });

    dom.filters.addEventListener('scroll', updateFilterFades, { passive: true });
    dom.chipsFront.addEventListener('scroll', updateFilterFades, { passive: true });

    /* A desktop mouse only has a vertical wheel; turn that into sideways
       travel while the pointer is over the chip row. */
    dom.filters.addEventListener('wheel', function (ev) {
      if (Math.abs(ev.deltaY) <= Math.abs(ev.deltaX)) return;
      var box = dom.filters;
      if (box.scrollWidth <= box.clientWidth) return;
      box.scrollLeft += ev.deltaY;
      ev.preventDefault();
    }, { passive: false });

    window.addEventListener('resize', function () {
      placeRail();
      /* A window dragged under 861px, or a mouse unplugged from a screen that
         has a touch one beside it, is a corner that has to stop hiding its
         words — there is no hover left to bring them back. */
      syncRailReveal();
      if (map) map.invalidateSize({ animate: false });
      if (discover && discover.up()) seatDiscover();
      syncFilterMenuToWidth();
      updateFilterFades();
      /* A turned phone is a different width, and a band whose title wrapped at
         the old one is a different height. The stop under the low one is that
         height. */
      measureBand();
    });
  }

  /* Tab inside a full-screen dialog stays inside it. Shared by the lightbox
     and the stories, which are the two things on this site that cover the
     page: a Tab that walked out of either would be tabbing through a map
     nobody can see. */
  function keepFocusIn(ev, nodes) {
    var focusable = nodes.filter(function (n) { return n && !n.hidden; });
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    else if (focusable.indexOf(document.activeElement) === -1) { ev.preventDefault(); first.focus(); }
  }

  function keepFocusInLightbox(ev) {
    keepFocusIn(ev, [dom.lbClose, dom.lbPrev, dom.lbNext]);
  }

  /* A pane of the dot's own, because the dot goes *over* the marks. Leaflet
     keeps its markers above the pane plain circles are drawn in, so the dot
     sat underneath every mark within a few metres of it — and standing outside
     somewhere is exactly when this button gets pressed, so the answer to
     "where am I" was a picture of a restaurant.

     Nothing in the pane ever takes a tap: the dot is interactive: false below
     and pointer-events: none in the stylesheet, so a pin it happens to cover
     is still what a finger landing on it opens. The accuracy ring stays behind
     in the overlay pane — it is a wash the size of a city block, and painting
     that over the marks would tint every one of them. */
  var HERE_PANE = 'ttbHere';

  /* You are not a restaurant. The dot takes the palette's --here, a hue none
     of its pins use, and stands inside the circle the device actually claims
     as its accuracy, which is a thing no pin has. Past a kilometre the
     reading says little beyond "somewhere in town", so the circle is dropped
     rather than drawn as a lie the size of a district. */
  function wireLocation() {
    /* Leaflet's own are 600 for the marks and 650 for their labels. */
    map.createPane(HERE_PANE).style.zIndex = 620;

    map.on('locationfound', function (ev) {
      var quiet = hereQuiet;
      var pressed = herePressed;
      hereQuiet = false;
      herePressed = false;
      drawHere(ev.latlng, ev.accuracy, quiet, pressed);
    });

    /* Code 1 is a refusal: the browser has been told no since the yes, so
       the map stops asking on arrival. A slow or missing fix leaves the
       yes standing — the next visit may well have one.

       A press that ends here opens the Where sheet with the failure as its
       note, since a typed place is now the answer to a device that will not
       give one. The find bar's and the chat's asks are not presses, and keep
       the toast they always had. */
    map.on('locationerror', function (ev) {
      var quiet = hereQuiet;
      var pressed = herePressed;
      hereQuiet = false;
      herePressed = false;
      if (ev && ev.code === 1) storeDel(HERE_KEY);
      if (pressed) openWhere('locateFail');
      else if (!quiet) toast(t('locateFail'));
    });

    /* The dot is followed only while somebody can see it — followHere(). */
    document.addEventListener('visibilitychange', followHere);
  }

  /* The device, asked for a press — the button's, or the Where sheet's "Use
     my device instead". setView is off: the framing is done in drawHere(),
     which knows where the places are and Leaflet does not. Nothing here says
     how close to go, because Leaflet reads its own maxZoom only when it is
     the one moving the map — frameHere() is, and HERE_ZOOM is where. */
  function askDevice() {
    /* A press is a press even with the arrival's reading still in flight:
       its answer, or its failure, is now owed out loud. */
    hereQuiet = false;
    herePressed = true;
    askCompass();
    map.locate({ setView: false });
  }

  /* The dot, drawn. Every reading goes through here, whether it came from
     the device — `accuracy` in metres, and the yes remembered — or was typed
     into the Where sheet, which has no accuracy to draw and remembers
     nothing. `quiet` is the arrival's own locate, which frames nothing
     somebody has already opened; `pressed` is a press of the button, whose
     out-of-town ending is the sheet rather than a toast. */
  function drawHere(latlng, accuracy, quiet, pressed) {
    var c = markerColours();

    /* A reading arrived, so this browser has said yes at least once, and
       the next visit opens on it — see resumeHere(). A typed point is not
       a yes: it says nothing about what the device would answer. */
    if (accuracy) storeSet(HERE_KEY, '1');

    /* Only a dot the device drew is followed and given a direction: a typed
       street is where somebody said they are, and stays where they said. */
    hereDevice = !!accuracy;

    if (hereMarker) { map.removeLayer(hereMarker); hereMarker = null; }
    ringHere(latlng, accuracy);

    /* Google's size rather than a pin's: 8px of --here inside a 3px ring
       of paper, which is what a thumb that has used a map on a phone is
       looking for. It was 6, and the pins are 18px of painting at phone
       scale, so the dot arrived as the smallest thing on the screen at the
       one moment it was the only thing anybody wanted to see. */
    hereMarker = L.circleMarker(latlng, {
      radius: 8,
      weight: 3,
      color: c.paper,
      fillColor: c.here,
      fillOpacity: 1,
      className: 'pin-here',
      pane: HERE_PANE,
      interactive: false
    }).addTo(map);
    paintWay();

    /* The list is ordered from the dot, so it is redrawn the moment there
       is one rather than waiting for the panel to be opened again — the
       heading changes to say it is measuring from you, and the rows start
       carrying their distances.

       renderList() rather than renderPanel(): the chat asks for a reading
       of its own through whereabouts(), so this fires under a question in
       flight, and redrawing the whole panel there would rebuild the very
       thread the question was asked from. renderList() touches nothing but
       the list body, which is hidden while the chat is up and correct by
       the time it is not. */
    renderList();

    /* Before the framing and its early ways out, since a dot that is drawn
       and not framed is followed all the same. */
    followHere();

    /* Opened on its own at arrival, the map leaves alone a place somebody
       has opened in the seconds the fix took: flying them off it to frame
       where they are standing answers a question they stopped asking. */
    if (quiet && state.selected) return;

    /* And walked back to by the name in the header, it leaves the city where
       it was: the dot goes on, the list turns to Nearest you, and the map
       does not move. See walkedHome(). One reading's worth, then spent. */
    if (quiet && hereStill) { hereStill = false; return; }
    frameHere(latlng, quiet, pressed);
  }

  /* Whether this browser has handed the map a location before. Set on the
     first reading, by any of the three ways one is asked for — the button,
     the find bar, the chat — and cleared on a refusal. Only a flag: where
     somebody was is not kept, because a dot drawn from yesterday's reading is
     a lie about today. */
  var HERE_KEY = 'ttb.located';

  /* The locate the map makes on its own at arrival, while it is in flight. It
     draws the dot and frames it exactly as a press would, but says nothing
     when it fails or when the reading is out of town: nobody pressed
     anything, so a toast about it would be the page talking to itself. */
  var hereQuiet = false;

  /* A press of the locate button, or of the Where sheet's "Use my device
     instead", while it is in flight: the one kind of ask whose failure opens
     that sheet rather than a toast. */
  var herePressed = false;

  /* The arrival's own locate, when the arrival was a walk home rather than a
     visit: it draws the dot and leaves the view alone. */
  var hereStill = false;

  /* Whether this load of the map was a link followed from one of the site's
     own pages — the name in the header, pressed on the map itself or on a
     page opened outside the shell. Opening on your own street is the greeting
     for somebody arriving; for somebody who pressed the name to get the city
     back, it took the city away again, every time, and the owner asked for it
     to stop. A reload, a bookmark, a typed address and a link from anywhere
     else are still arrivals and still open on you. */
  function walkedHome() {
    try {
      var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (nav && nav.type !== 'navigate') return false;
      return !!document.referrer &&
        new URL(document.referrer).origin === window.location.origin;
    } catch (e) { return false; }
  }

  /* Somebody who gave the map their location once opens it on themselves
     every time after, the way a map app does. Never the first time — that is
     still the button's to ask — and never once the browser says the answer
     is no. Where the browser can say it has forgotten ("prompt", which is
     Safari's ask-every-time setting), it asks again anyway: the owner's
     instruction is that a yes is remembered, and the prompt only ever reaches
     somebody who has already said it. */
  function resumeHere() {
    if (!storeGet(HERE_KEY) || !navigator.geolocation) return;
    var still = walkedHome();
    var go = function () {
      hereQuiet = true;
      hereStill = still;
      map.locate({ setView: false, timeout: 10000, maximumAge: 60000 });
    };
    if (!navigator.permissions || !navigator.permissions.query) { go(); return; }
    navigator.permissions.query({ name: 'geolocation' }).then(function (status) {
      if (status.state === 'denied') { storeDel(HERE_KEY); return; }
      go();
    }, go);
  }

  /* The circle the device claims as its accuracy, drawn, moved or taken away
     for one reading — drawHere()'s and every one followHere() hears after it.
     Moved rather than redrawn where there is one already: the ring pulses,
     and a new element every few seconds would start the pulse over each
     time. */
  function ringHere(latlng, accuracy) {
    if (!accuracy || accuracy > 1000) {
      if (hereAccuracy) { map.removeLayer(hereAccuracy); hereAccuracy = null; }
      return;
    }
    var radius = Math.max(accuracy, 12);
    if (hereAccuracy) {
      hereAccuracy.setLatLng(latlng);
      hereAccuracy.setRadius(radius);
      return;
    }
    var c = markerColours();
    hereAccuracy = L.circle(latlng, {
      radius: radius,
      weight: 1,
      color: c.here,
      opacity: .45,
      fillColor: c.here,
      fillOpacity: .14,
      className: 'here-accuracy',
      interactive: false
    }).addTo(map);
    if (hereAccuracy.bringToBack) hereAccuracy.bringToBack();
  }

  /* ------------------------------------------------- the dot follows you
   * The dot was one reading, taken at the press or on arrival, and it stood
   * where that reading put it for as long as the page stayed open — so
   * somebody walking to a place watched themselves not move, and found that
   * closing the tab and opening it again was the only way to be found. The
   * owner walked 3 km with it and said so.
   *
   * Now a dot the device drew is watched for as long as the map is on screen:
   * the dot and its ring move with each reading, and nothing else does. The
   * map is not carried along — somebody reading a street two blocks ahead
   * would have it pulled out from under their thumb — and the list is not
   * redrawn, which would rebuild rows under a finger every few seconds; it
   * measures from the dot again the next time anything draws it. A walk, a
   * ride or a drive already drawn is asked for again once the dot has left
   * where it started — rerouteIfMoved() — and a bus journey stays as drawn.
   *
   * The watch stops when the tab is hidden and starts again when it is back,
   * the way the walk's own does in assets/walk.js: a phone in a pocket should
   * not have its GPS held on by a page nobody is looking at, and the first
   * reading after coming back is a fresh one.
   */
  var hereDevice = false;
  var hereWatch = null;

  function following() {
    return hereDevice && !!hereMarker && document.visibilityState !== 'hidden' && !!navigator.geolocation;
  }

  function followHere() {
    if (!following()) { unfollowHere(); return; }
    hearCompass();
    if (hereWatch !== null) return;
    hereWatch = navigator.geolocation.watchPosition(function (pos) {
      if (!following()) return;
      var at = L.latLng(pos.coords.latitude, pos.coords.longitude);
      hereMarker.setLatLng(at);
      ringHere(at, pos.coords.accuracy);
      /* The device's own course, which it knows only while it is moving:
         standing still it is null, or NaN, or the last one it had. */
      var course = pos.coords.heading;
      hereCourse = typeof course === 'number' && !isNaN(course) && pos.coords.speed > HERE_PACE ? course : null;
      paintWay();
      rerouteIfMoved();
    }, function (err) {
      /* 1 is a refusal given since the yes: stop asking, here and on the
         next arrival. Anything else is a fix that did not come, and the
         next one may. */
      if (err && err.code === 1) {
        storeDel(HERE_KEY);
        hereDevice = false;
        unfollowHere();
        paintWay();
      }
    }, { enableHighAccuracy: true, maximumAge: 5000 });
  }

  function unfollowHere() {
    if (hereWatch !== null && navigator.geolocation) navigator.geolocation.clearWatch(hereWatch);
    hereWatch = null;
    if (compassOn) {
      window.removeEventListener(COMPASS_EVENT, onCompass);
      compassOn = false;
    }
  }

  /* -------------------------------------------- which way you are facing
   * A small arrowhead on the dot's ring — the owner picked it over a beam.
   * It points where the phone points when there is a compass to ask, and
   * where the phone is travelling when there is only the GPS, which knows a
   * direction only above a walking pace. With neither there is no arrowhead:
   * the plain dot is the honest drawing of "I do not know which way".
   *
   * The compass is deviceorientation, and it sits behind
   * DeviceOrientationEvent.requestPermission() wherever that exists. Chrome
   * has the method and answers yes without showing anything, at any time.
   * iOS answers with a prompt of its own, and only to a press — asked at any
   * other time it refuses, which costs nothing. So the first follow asks
   * once, quietly, which is all Android needs, and askCompass() rides on the
   * locate button for iOS: somebody the map found on arrival, who has
   * pressed nothing, gets the course while walking and the compass from
   * their first press on.
   */
  var HERE_PACE = 0.5;
  var HERE_TURN = 3;
  var COMPASS_EVENT = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  var hereArrow = null;
  var hereCourse = null;
  var hereCompass = null;
  var compassOn = false;
  var compassAsked = false;
  var compassTried = false;

  function compassGated() {
    var D = window.DeviceOrientationEvent;
    return !!D && typeof D.requestPermission === 'function';
  }

  /* A yes is kept by the browser for the visit, so asking again costs no
     prompt; a yes already had is not asked for twice. */
  function askCompass() {
    if (!compassGated() || compassAsked) return;
    try {
      window.DeviceOrientationEvent.requestPermission().then(function (said) {
        if (said !== 'granted') return;
        compassAsked = true;
        followHere();
      }, function () {});
    } catch (e) {}
  }

  function hearCompass() {
    if (compassOn || !window.DeviceOrientationEvent) return;
    if (compassGated() && !compassAsked) {
      if (!compassTried) { compassTried = true; askCompass(); }
      return;
    }
    compassOn = true;
    window.addEventListener(COMPASS_EVENT, onCompass);
  }

  function onCompass(ev) {
    var deg = null;
    /* iOS says it outright, clockwise from north, and says -1 for how sure
       it is when it is not. Everybody else gives alpha, which runs the other
       way round and is only a compass when the event is absolute. */
    if (typeof ev.webkitCompassHeading === 'number') {
      if (!(ev.webkitCompassAccuracy < 0)) deg = ev.webkitCompassHeading;
    } else if (ev.absolute && typeof ev.alpha === 'number') {
      deg = 360 - ev.alpha;
    }
    if (deg === null || isNaN(deg)) return;
    /* Both are measured from the top of the device, and a phone on its side
       has its top somewhere else. */
    var turned = (window.screen && screen.orientation && screen.orientation.angle) || window.orientation || 0;
    deg = ((deg + turned) % 360 + 360) % 360;
    /* It fires sixty times a second with the hand's own tremble in it. */
    if (hereCompass !== null) {
      var by = Math.abs(deg - hereCompass);
      if (Math.min(by, 360 - by) < HERE_TURN) return;
    }
    hereCompass = deg;
    paintWay();
  }

  /* The arrowhead, put where the dot is and turned, or taken away. A marker
     of its own in the dot's pane, sunk under the dot so the ring covers its
     base; its colours are the stylesheet's, so a change of style needs
     nothing here. */
  function paintWay() {
    var deg = hereCompass !== null ? hereCompass : hereCourse;
    if (!hereMarker || !hereDevice || deg === null) {
      if (hereArrow) { map.removeLayer(hereArrow); hereArrow = null; }
      return;
    }
    if (!hereArrow) {
      hereArrow = L.marker(hereMarker.getLatLng(), {
        icon: L.divIcon({
          className: 'here-way',
          html: '<svg viewBox="-22 -22 44 44" width="44" height="44" aria-hidden="true"><path d="M0 -20 L8 -8 L-8 -8 Z"/></svg>',
          iconSize: [44, 44]
        }),
        pane: HERE_PANE,
        interactive: false,
        keyboard: false,
        zIndexOffset: -100000
      }).addTo(map);
    }
    hereArrow.setLatLng(hereMarker.getLatLng());
    hereArrow.getElement().firstChild.style.transform = 'rotate(' + deg + 'deg)';
  }

  /* How far the nearest place can be and still be worth framing next to you.
     Past that the two of you share no useful zoom — Tallinn is a dot on one
     edge of the screen and you are a dot on the other — so the map answers
     with the city instead, and says why. */
  var HERE_MAX_M = 25000;

  /* As close as the map goes once it has found you, and in practice the zoom
     it lands at nearly every time: the pair being framed is usually you and a
     place across the road, so the cap decides it rather than the fit.

     It used to be 15, which is half of Kalamaja. Press the button standing on
     Telliskivi and the dot arrived in a thumbnail of the district with forty
     other things on it, small enough to lose under the nearest mark — not an
     answer to "where am I". 17 is the street you are standing in, near enough
     to see which side of it a place is on, and the fit still pulls back on its
     own as the nearest place gets further away. */
  var HERE_ZOOM = 17;

  /* Where the map goes once it knows where you are. Dropping you at street
     level is only an answer if there is something to eat around you: on the
     edge of town, or in the next country, it is a screen of streets with no
     pin on it, and no amount of pressing filter chips fills it in. So the view
     is framed on you *and* the nearest place the chips allow — you always land
     looking at somewhere you could walk to. */
  function frameHere(latlng, quiet, pressed) {
    /* A closed place is a grey pin kept for the links pointing at it, not
       somewhere to send you, so it is only the nearest thing if nothing open
       is left to be. */
    var pool = visiblePlaces().filter(function (p) { return !p.closed; });
    if (!pool.length) pool = visiblePlaces();
    if (!pool.length) pool = state.places;
    if (!pool.length) { travelTo(latlng, Math.max(map.getZoom(), HERE_ZOOM), true); return; }

    var nearest = null;
    var best = Infinity;
    pool.forEach(function (p) {
      var away = latlng.distanceTo(L.latLng(p.lat, p.lng));
      if (away < best) { best = away; nearest = p; }
    });

    /* Out of town on arrival, the map keeps the city it opened on and says
       nothing. A press gets the refit and the Where sheet, with the reading
       from the ferry as its note: a typed place is the answer to one the
       device gave twenty kilometres from everything. The find bar's and the
       chat's own asks get the refit and a toast, as they always have. */
    if (best > HERE_MAX_M) {
      if (quiet) return;
      if (pressed) openWhere('locateAway');
      else toast(t('locateAway'));
      fitToPins({ animate: true });
      return;
    }

    /* No floor here: you and a place 20km apart need the zoom the pair of you
       actually take, which is further out than the city fit's own floor.

       clearPanel because this fit is the one that is *about* the dot. Framing
       you into the middle of the whole map with the sheet open puts you behind
       it, and a dot nobody can see is the same failure as a dot under a pin.

       The dot is the middle of the frame, not one end of it. The fit used to
       take you and the nearest place as the two corners, which put the pair's
       midpoint in the middle and you somewhere off towards an edge — and on a
       phone, where the chrome leaves a strip rather than a screen, "towards an
       edge" was close enough to a corner that the button read as having found
       you and then looked somewhere else. So the place is framed twice over:
       where it is, and the same distance the other side of you. The fit of
       that pair is centred on you by construction, and still holds the place.
       Mirrored in degrees rather than in projected pixels, which is the same
       thing at any distance HERE_MAX_M lets through. */
    var mirror = [2 * latlng.lat - nearest.lat, 2 * latlng.lng - nearest.lng];
    fitLatLngs([[nearest.lat, nearest.lng], mirror], {
      animate: true,
      maxZoom: HERE_ZOOM,
      floor: 0,
      clearPanel: true
    });
  }

  /* ---------------------------------------------------- last seen, on a bike
   * One pin that is not a place: where Tallinn Tastebuds was last seen on a
   * bike. The site's own account rides with Rattatee, and /api/v1/seen
   * answers the one spot the site keeps of it and nothing more. No app sends
   * that spot: functions/api/_seen.js takes it from what the app already
   * does — a new way asked for in the middle of a ride, and the ride saved
   * at the end, 200 m short of where it stopped — and says which account
   * and what is never shown. **Last seen, on a bike** in docs/handbook.md is
   * the long version.
   *
   * A RED DOT, AND THE WORDS ONLY WHEN IT IS PRESSED
   *
   * The pin is a dot of --seen, a red no place's pin wears, smaller than a
   * place's pin, and nothing else until it is pressed: the owner's words
   * were a bike emoji, red, a little different from the others, then
   * smaller than the others, like a dot, and then first it is just a dot.
   * A press opens the card, which says when, with the 🚲, and who, in the
   * owner's words: according to Rattatee, Tallinn Tastebuds passed through
   * here — the name a link to the app's page in the App Store. For its
   * first day the pin was the mouth in a green collar, which read as one
   * more restaurant, then a bike in a red ring bigger than a place's pin,
   * and then the dot with a label under it that the owner took away. It is
   * the same red however old the spot is — it went grey after ten minutes
   * at first, and since the spot moves only on a new way or a save it was
   * grey nearly always — and the card says how old. It never goes: the
   * owner's word was that last seen can stay for ever, since what protects
   * the rider is the 200 m, not the pin running out.
   *
   * HOW OFTEN IT ASKS
   *
   * Once on arrival, last and unwaited like the counts. Then every
   * SEEN_EVERY while the spot is less than SEEN_FRESH old, which is a ride
   * going on or just saved, and every SEEN_IDLE while it is not, so a map
   * left open finds out that one began — and never while the tab is hidden. The answer is one
   * row, kept thirty seconds in the colo; the route's header has the day's
   * worst in rows.
   */
  var SEEN_PANE = 'ttbSeen';
  var SEEN_FRESH = 10 * 60000;
  var SEEN_EVERY = 30000;
  var SEEN_IDLE = 5 * 60000;
  /* Where the card's Rattatee goes: the app's own page on this site, which
     says what it is in the reader's language and links on to the App Store.
     It went straight to the App Store until 2026-12-01; the page is what a
     search engine can find, and the shell opens it over the map like any
     other page, so it needs no new tab. */
  var RATTATEE = '/rattatee';

  var seenSpot = null;      /* { lat, lng, at } with `at` in milliseconds */
  var seenMarker = null;
  var seenPopup = null;
  var seenTimer = null;
  var seenAsked = 0;

  function seenFresh() {
    return !!seenSpot && Date.now() - seenSpot.at <= SEEN_FRESH;
  }

  function seenOpen() {
    return map.hasLayer(seenPopup);
  }

  function mountSeen() {
    /* Over the marks and their names — Leaflet's own are 600 and 650 — and
       under a popup's 700, which is where its card opens. */
    map.createPane(SEEN_PANE).style.zIndex = 660;

    /* The card is a popup of its own rather than one bound to the pin, so
       that toggleSeen() is the one thing that opens it and can fit it to the
       screen first. Its foot stands just clear of the dot. */
    seenPopup = L.popup({
      className: 'seen-pop',
      closeButton: false,
      offset: [0, -8],
      autoPanPaddingBottomRight: [12, 24]
    });
    seenPopup.on('remove', function () {
      var node = seenMarker && seenMarker.getElement();
      if (node) node.setAttribute('aria-expanded', 'false');
    });

    /* A press anywhere else puts the card away, a place's pin included:
       Leaflet closes a popup on a press of the map alone, and a mark keeps
       its press to itself. */
    document.addEventListener('pointerdown', function (ev) {
      if (!seenOpen()) return;
      var pin = seenMarker && seenMarker.getElement();
      if (seenPopup.getElement().contains(ev.target) || (pin && pin.contains(ev.target))) return;
      map.closePopup(seenPopup);
    });

    document.addEventListener('visibilitychange', askSeen);
    askSeen();
  }

  /* Ask, or wait until it is time to. Everything that might want the spot
     calls this and nothing else — arrival, the answer before, the tab coming
     back — so there is one timer and never two asks in flight for long. */
  function askSeen() {
    window.clearTimeout(seenTimer);
    seenTimer = null;
    if (document.visibilityState === 'hidden') return;

    var wait = seenFresh() ? SEEN_EVERY : SEEN_IDLE;
    var since = Date.now() - seenAsked;
    if (seenAsked && since < wait) {
      seenTimer = window.setTimeout(askSeen, wait - since);
      return;
    }

    seenAsked = Date.now();
    getJSON('/api/v1/seen').then(function (got) {
      if (got && got.ready === true) seatSeen(got.seen);
    }).catch(function () { /* the pin stays where it was, and nothing else changes */ })
      .then(function () {
        /* Whatever came back, the pin is half a minute or five minutes
           older than when it was last dressed. */
        dressSeen();
        askSeen();
      });
  }

  /* The pin put where the spot is, made on the first one and taken off when
     there is none. */
  function seatSeen(spot) {
    if (!spot || typeof spot.lat !== 'number' || typeof spot.lng !== 'number' || typeof spot.at !== 'number') {
      map.closePopup(seenPopup);
      if (seenMarker) map.removeLayer(seenMarker);
      seenMarker = null;
      seenSpot = null;
      return;
    }
    seenSpot = { lat: spot.lat, lng: spot.lng, at: spot.at * 1000 };
    if (seenMarker) {
      seenMarker.setLatLng([spot.lat, spot.lng]);
      if (seenOpen()) seenPopup.setLatLng([spot.lat, spot.lng]);
      return;
    }

    seenMarker = L.marker([spot.lat, spot.lng], {
      icon: L.divIcon({
        className: 'seen-pin',
        html: '<span class="seen-face"></span>',
        iconSize: [PIN_BOX, PIN_BOX],
        iconAnchor: [PIN_BOX / 2, PIN_BOX / 2]
      }),
      pane: SEEN_PANE,
      keyboard: false,        /* the button semantics are added by hand below */
      bubblingMouseEvents: false
    });
    seenMarker.on('click', toggleSeen);
    seenMarker.addTo(map);

    var node = seenMarker.getElement();
    node.setAttribute('tabindex', '0');
    node.setAttribute('role', 'button');
    node.setAttribute('aria-expanded', 'false');
    node.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
        ev.preventDefault();
        toggleSeen();
      }
    });
  }

  /* The card, opened or put away. Fitted before it opens, because the rail
     stands over the left of the map and is as wide as its longest word in
     the language on screen: the card is made no wider than what is left
     beside it, and Leaflet moves the map until the card is clear of the
     rail and of what stands at the top: the chips end at 146 px on a phone,
     and the brand's card at 190 on a desktop. */
  function toggleSeen() {
    if (seenOpen()) { map.closePopup(seenPopup); return; }

    var left = dom.rail.getBoundingClientRect().right + 12;
    /* 30 is the card's own margin and hairline, in .seen-pop. */
    var room = window.innerWidth - left - 12 - 30;
    seenPopup.options.minWidth = Math.min(220, room);
    seenPopup.options.maxWidth = Math.min(260, room);
    seenPopup.options.autoPanPaddingTopLeft = L.point(left, isNarrow() ? 160 : 200);
    seenPopup.setLatLng(seenMarker.getLatLng()).setContent(seenCard()).openOn(map);

    seenMarker.getElement().setAttribute('aria-expanded', 'true');
    TTBTrack.event('seen_open');
  }

  /* What the pin says, in the language on screen and as old as it now is:
     to a screen reader, since the dot shows no words, and in the card if it
     is open. Called on every answer and on a language switch. */
  function dressSeen() {
    var node = seenMarker && seenMarker.getElement();
    if (!node) return;
    node.setAttribute('aria-label', t('seenTitle', { app: 'Rattatee' }) + ', ' + seenWhen(seenSpot.at, false));
    if (seenOpen()) seenPopup.setContent(seenCard());
  }

  /* The card a press opens: when, then who, in the owner's words, with
     Rattatee a link to the app wherever the language puts its {app}. It
     says nothing of the 200 m held back at each end of a ride — the owner's
     word was that the card only has to say Tallinn Tastebuds was seen here
     at this time, and what is not shown is not something a visitor needs
     explaining. */
  function seenCard() {
    var mins = Math.max(1, Math.round((Date.now() - seenSpot.at) / 60000));
    var ago = mins < 60 ? t('seenMinAgo', { n: mins })
      : mins < 1440 ? t('seenHoursAgo', { n: Math.floor(mins / 60) })
      : '';
    var said = t('seenTitle').split('{app}');
    var app = TTBTrack.click(el('a', {
      className: 'seen-app', href: RATTATEE, textContent: 'Rattatee'
    }), 'seen_app');
    return el('div', { className: 'seen-card' }, [
      el('p', { className: 'seen-eyebrow' }, [
        el('span', { className: 'seen-bike', 'aria-hidden': 'true', textContent: '\uD83D\uDEB2' }),
        ' ' + [t('seenEyebrow'), seenWhen(seenSpot.at, true)].concat(ago || []).join(' · ')
      ]),
      el('p', { className: 'seen-title' }, [said[0], app, said.slice(1).join('')])
    ]);
  }

  /* When the rider passed the spot, on Tallinn's clock whoever is reading:
     the time for one from today, and for an older one the day — with the
     time after it where `whole` asks, which the card does and the dot's
     name for a screen reader does not. The day's month is Intl's short one,
     and numbers where this browser has no month names for the language —
     formatMonth() above says which browsers those are. */
  function seenWhen(at, whole) {
    var wall = new Date(at + tallinnOffset(at));
    var now = new Date(Date.now() + tallinnOffset(Date.now()));
    var clock = ('0' + wall.getUTCHours()).slice(-2) + ':' + ('0' + wall.getUTCMinutes()).slice(-2);
    var sameYear = wall.getUTCFullYear() === now.getUTCFullYear();
    if (sameYear && wall.getUTCMonth() === now.getUTCMonth() && wall.getUTCDate() === now.getUTCDate()) return clock;

    var day = '';
    try {
      day = new Intl.DateTimeFormat(state.lang, {
        day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric', timeZone: 'Europe/Tallinn'
      }).format(new Date(at));
    } catch (e) { /* the numbers below */ }
    if (!day || /M\d\d/.test(day)) {
      day = wall.getUTCDate() + '.' + ('0' + (wall.getUTCMonth() + 1)).slice(-2) + '.' + (sameYear ? '' : wall.getUTCFullYear());
    }
    return whole ? day + ', ' + clock : day;
  }

  /* ------------------------------------------------------------------ boot */

  function getJSON(path) {
    return fetch(path, { credentials: 'same-origin' }).then(function (res) {
      if (!res.ok) throw new Error(path + ': HTTP ' + res.status);
      return res.json();
    });
  }

  function boot() {
    dom = {
      map: $('map'),
      brand: $('brand'),
      langSwitch: $('lang-switch'),
      filters: $('filters'),
      chipsFront: $('chips-front'),
      filterBar: $('filter-bar'),
      btnFilters: $('btn-filters'),
      rail: $('rail'),
      btnRandom: $('btn-random'),
      btnWay: $('btn-way'),
      wayCard: $('way-card'),
      wayClose: $('way-close'),
      wayForm: $('way-form'),
      wayFrom: $('way-from'),
      wayTo: $('way-to'),
      waySwap: $('way-swap'),
      wayNote: $('way-note'),
      wayRows: $('way-rows'),
      wayBack: $('way-back'),
      wayOther: $('way-other'),
      wayOtherSay: $('way-other-say'),
      wayThumb: $('way-thumb'),
      wayStrip: $('way-strip'),
      wayStripFrom: $('way-strip-from'),
      wayStripTo: $('way-strip-to'),
      wayMenu: $('way-menu'),
      wayMenuAt: $('way-menu-at'),
      wayMenuFrom: $('way-menu-from'),
      wayMenuTo: $('way-menu-to'),
      panel: $('panel'),
      panelBand: $('panel-band'),
      panelScroll: $('panel-scroll'),
      panelClose: $('panel-close'),
      panelSave: $('panel-save'),
      panelSaveN: $('panel-save-n'),
      panelShare: $('panel-share'),
      panelDirections: $('panel-directions'),
      routeBar: $('route-bar'),
      walkBand: $('walk-band'),
      routeSay: $('route-say'),
      routeOut: $('route-out'),
      routeClose: $('route-close'),
      routeWhen: $('route-when'),
      routeWhenSay: $('route-when-say'),
      routePick: $('route-pick'),
      routeSeg: $('route-seg'),
      routeDays: $('route-days'),
      routeTime: $('route-time'),
      routeShow: $('route-show'),
      routeModes: $('route-modes'),
      routeTrips: $('route-trips'),
      btnLists: $('btn-lists'),
      btnMore: $('btn-more'),
      moreScrim: $('more-scrim'),
      moreCard: $('more-card'),
      whereScrim: $('where-scrim'),
      whereCard: $('where-card'),
      nudge: $('nudge'),
      nudgeSay: $('nudge-say'),
      nudgeGo: $('nudge-go'),
      nudgeNo: $('nudge-no'),
      accountScrim: $('account-scrim'),
      accountCard: $('account-card'),
      sheetGrip: $('sheet-grip'),
      btnRadio: $('btn-radio'),
      radioName: $('radio-name'),
      detail: $('panel-detail'),
      list: $('panel-list'),
      listBody: $('list-body'),
      search: $('list-search'),
      searchClear: $('search-clear'),
      /* The bar across the top of the map. Five nodes and not one, because
         the note and the rows are written separately: the note is the live
         region and would be read again on every keystroke if the rows shared
         it. */
      find: $('find'),
      findInput: $('find-input'),
      findClear: $('find-clear'),
      findMe: $('find-me'),
      findArea: $('find-area'),
      findOut: $('find-out'),
      findNote: $('find-note'),
      findAsk: $('find-ask'),
      findAskText: $('find-ask-text'),
      findBody: $('find-body'),
      ask: $('panel-ask'),
      askForm: $('ask-form'),
      askInput: $('ask-input'),
      askThread: $('ask-thread'),
      btnList: $('btn-list'),
      btnLocate: $('btn-locate'),
      stories: $('stories'),
      storyStage: $('story-stage'),
      storyVideo: $('story-video'),
      storyPhoto: $('story-photo'),
      storyBars: $('story-bars'),
      storyLeft: $('story-left'),
      storyCaption: $('story-caption'),
      storyCta: $('story-cta'),
      storyCtaLabel: $('story-cta-label'),
      storySound: $('story-sound'),
      storyClose: $('story-close'),
      storyBack: $('story-back'),
      storyFwd: $('story-fwd'),
      storyRing: null,
      lightbox: $('lightbox'),
      lbImg: $('lb-img'),
      lbCaption: $('lb-caption'),
      lbClose: $('lb-close'),
      lbPrev: $('lb-prev'),
      lbNext: $('lb-next'),
      toast: $('toast')
    };

    dom.panel.setAttribute('inert', '');

    /* Flipped once the visitor has the thing they came for. See the note on
       the fatal card at the foot of this function. */
    var drawn = false;

    Promise.all([
      /* The map's places without their write-ups, which arrive in the
         language's own file below — tools/languages.mjs writes both. */
      getJSON('data/map.json'),
      getJSON('data/taxonomy.json'),
      /* Which languages there are, then the one this visitor reads in. Two
         requests in a row, but the first is a few hundred bytes and both run
         beside the places rather than in front of them. */
      getJSON('data/lang/index.json').then(function (names) {
        var langs = sortLanguages(Object.keys(names || {}));
        var chosen = pickLanguage(langs);
        return loadLanguage(chosen.lang).then(function (loaded) {
          loaded.names = names;
          loaded.langs = langs;
          loaded.pinned = chosen.pinned;
          return loaded;
        });
      }),
      /* Optional: no file, no deals, and the panel never grows the
         section. */
      getJSON('data/deals.json').catch(function () { return []; }),
      /* And the stories the same: no file, no ring on the mark, no viewer. */
      getJSON('data/stories.json').catch(function () { return []; }),
      /* Somebody else's list, when the map was opened on one. In here rather
         than fetched afterwards so the pins are built once, with the list
         already in hand: markers are made at boot and a list arriving later
         would mean building a second set and keeping the two in step. It
         resolves to null on every ordinary visit and on every failure, and
         the map is the map. */
      loadList(wantedList())
    ]).then(function (loaded) {
      state.places = loaded[0] || [];
      state.types = (loaded[1] && loaded[1].types) || [];
      state.deals = loaded[3] || [];
      state.stories = Array.isArray(loaded[4]) ? loaded[4] : [];
      state.langNames = loaded[2].names;
      state.langs = loaded[2].langs;
      seatLanguage(loaded[2]);
      state.langPinned = loaded[2].pinned;

      /* Which places this browser has saved, and whether the bot check is
         switched on. Both are local and instant. The counts themselves are a
         request over the network and are not waited for — see loadSaves. */
      readSaved();
      readTurnstileKey();

      /* Read before anything else touches the address bar: syncUrl below
         rebuilds the query out of state and takes ?account= and ?then= off it,
         and the sheet they ask for cannot open until /api/v1/account has
         answered — which is long after that. See readAccountLink. */
      var arrived = new URLSearchParams(window.location.search);
      readAccountLink(arrived);
      /* Whether the address was about anything. A language and a style are
         how the page is read, not what it is opened on. */
      var bare = true;
      arrived.forEach(function (value, key) {
        if (key !== 'lang' && key !== 'style') bare = false;
      });

      /* Chips before the map, so the opening view fits the filtered set. */
      state.active = activeFromUrl(arrived);

      /* The list, split into places the map has and stand-ins for the rest.
         After state.places, because "does the map already have this" is a
         question about that file, and before the chips are drawn and the map
         is fitted, because both of those have to know about it.

         Nothing else is needed to make the map open on it. A list is a mode
         rather than a filter — see visiblePlaces() — so seating one is all it
         takes for the map to be showing it, and the chips stay unpressed
         underneath. Any of them dropped on afterwards ends it. */
      seatList(loaded[5]);

      /* Style before the map, so the first tile request is already the right
         basemap and the pins are built from the right tokens. */
      var styled = pickStyle();
      state.style = styled.style;
      state.stylePinned = styled.pinned;
      applyStyle(state.style);

      buildSearchIndex();
      applyStaticStrings();
      renderLanguageSwitch();
      initMap(bare);
      wireFindMoved();
      wireLocation();
      wireWayMenu();
      buildMarkers();
      renderFilters();
      /* Before loadAccount answers, and whether or not it ever does: what
         this browser saved is already read, and the button is their door. */
      paintAccountRow();
      renderPanel();
      mountRadio();
      mountShell();
      mountDiscover();
      wireHome();
      renderStoryRing();
      wireControls();
      wireStories();
      startStoryClock();
      wireReelMeasure();

      /* A ?type= link lands on a filtered map, and on a phone a shut row
         would be the one thing this design promises never to be. So the link
         opens it: the chips it arrived with are on screen, pressed, and one
         press from being let go of. On a desktop they already are. */
      syncFilterMenuToWidth();

      /* The map is drawn, the chips and the panel are filled in, and every
         button on the page is live. Everything below this line is bookkeeping
         the visitor never sees fail. */
      drawn = true;

      /* The landing already counted this address, deep link and all. */
      TTBTrack.seen();

      placeRail();

      /* The counts, from the one place on this site that is not a static
         file. Deliberately last and deliberately not waited for: the map is
         already drawn and usable by now, and a save count is the least
         important thing on the screen right up until somebody opens a place.
         If it never arrives, the marks show no number and still work. */
      loadSaves();
      /* And who is holding them. Same rules: last, unwaited, and the site is
         the site it always was if the answer never comes. */
      loadAccount();
      /* And the flag counter on Discover, on a desktop: last and unwaited, the same. */
      loadCounter();
      /* And where Tallinn Tastebuds was last seen on a bike, the same again. */
      mountSeen();

      wireHistory();

      /* The bare map goes into the entry the visitor arrived on, whether or
         not they arrived on a place. So a link straight to a place still has
         somewhere to go Back to: the map, standing on that place. */
      var params = new URLSearchParams(window.location.search);
      var spot = params.get('spot');
      /* And the place a row on the list's own page was pressed on. Asked of
         the list rather than of the map, because it has to be a place this
         list actually has a pin for — seatList() drops the ones it cannot
         draw, and a hand-typed ?at= for anything else would light a pin that
         is not on the screen. syncUrl() below takes it off the address bar. */
      var at = params.get('at') || '';
      var stand = isOnList(at) ? byId(at) : null;
      /* Two more doors off the list's own page, both from its Route view:
         ?walk=1 is the walk drawn on the map, and ?go=1 beside an ?at= is
         Directions pressed on the next place — the way to it, already
         drawn. Read here because syncUrl() below rewrites the address. */
      var walking = params.get('walk') === '1';
      var going = params.get('go') === '1';
      syncUrl();
      /* A saved Google venue named by /account.html arrives with ?saved=1
         and a ?spot= nothing on the map answers to yet: its stand-in is
         seated out of the find bar's roll, and opened once it is in. Every
         other arrival with the saved filter on is seated the same way, and
         the map frames them when they land. */
      /* A ?type=discount link arrives with the chip on, and the places a
         deal is filed under by Google's key join the six of mine. */
      seatDeals();
      if (spot && !byId(spot) && isSaved(spot)) {
        seatSaved(function () {
          if (byId(spot) && !state.selected) selectPlace(spot, { fly: true });
        });
      } else {
        seatSaved();
        /* And any other Google venue a link names — a card in a member's
           post on the blog, which may pin any place in the city, or the
           Share button on any Google place — is looked up in the find bar's
           roll and opened the way a row of the bar opens it.

           A key the roll does not carry is asked for by itself, from
           /api/venues?ids=, before the link gives up on it. /api/v1/find is
           kept five minutes in the browser, so a place somebody has just
           found with Look for it on Google Maps is missing from the copy
           their own browser holds — and the first thing a person does with
           a place they just found is share it and open the link. It went
           out that way once: Logi saun, looked up, shared, and opened as a
           bare map. A key nobody knows at all is still the bare map. */
        if (spot && !byId(spot) && !/^[a-z0-9-]+$/.test(spot)) {
          findLoad().then(function (roll) {
            if (state.selected || byId(spot)) return;
            for (var i = 0; i < roll.length; i++) {
              if (roll[i].id === spot) {
                selectPlace(seatFound(roll[i]).id, { fly: true });
                return;
              }
            }
            return getJSON('/api/venues?ids=' + encodeURIComponent(spot)).then(function (rows) {
              var row = Array.isArray(rows) ? rows[0] : null;
              if (!row || row.id !== spot || state.selected || byId(spot)) return;
              if (!findKeep(row, roll)) return;
              selectPlace(seatFound(row).id, { fly: true });
            });
          }).catch(function () { /* the bare map, which is what it was */ });
        }
      }

      if (spot && byId(spot)) selectPlace(spot, { fly: true });

      /* The place a row on the list's own page was pressed on, open, with
         the list underneath it for the close to land on. See openFromRow(). */
      else if (stand) {
        openFromRow(stand);
        if (going) showRoute(stand);
      }

      /* Arriving on a list opens the panel on it. The pins answer "where are
         these"; the panel answers "why these" — the sentence its owner wrote
         under each one — and a list is the one thing on this site where the
         second question arrives with the first. A map of ten unexplained dots
         is not what was shared.

         Not when a place was named as well: that link is about the place, and
         the list is still underneath it — closing the place lands on it. */
      else if (state.list) {
        showList(false);
        /* And framed again now the panel is up. buildMarkers fitted the list
           to the whole window a moment ago, before there was a panel to fit
           around, which on a desktop leaves the places furthest east sitting
           behind it — on the one page where seeing all of them at once is the
           entire point. */
        fitToPins({ clearPanel: true });
        if (walking) walkOnMap();
      }

      /* And on a desktop, a plain arrival opens on the places. The map used to
         arrive bare with the names behind a button, which put the one thing
         this site is a list of behind a press nobody had been told to make;
         the column is the site's answer to "where should I eat" and it is now
         the first thing on screen beside the map itself. Then the same reframe
         the branch above makes, and for the same reason: the fit a moment ago
         was made against a window with nothing in it, and the places furthest
         east would be sitting behind the column. Fitting to the strip the
         column leaves is also what lets a place open later without the map
         moving — see selectPlace.

         A phone gets none of this. There the panel is a sheet over half the
         screen, and a map that greets you with its own list drawn over it is
         not a map. */
      else if (listIsFixed()) {
        showList(false);
        fitToPins({ clearPanel: true });
      }

      /* ?story=<id> opens the queue standing on that one, which is the link
         to put in a post: it lands on the video while the video is still up,
         and on the plain map once it is not. syncUrl above has already taken
         the parameter back off the address bar. */
      var wanted = params.get('story');
      if (wanted) {
        var queue = liveStories();
        for (var q = 0; q < queue.length; q++) {
          if (queue[q].id === wanted) { openStories(q, null); break; }
        }
      }

      /* And a visitor who has shown the map where they are before opens on
         themselves — unless the link was about something: a place, a row of
         a list, a list, a story. Those are what was sent, and framing the
         reader's own street instead would bury it. */
      if (!spot && !stand && !state.list && !wanted) resumeHere();

      /* And on a phone, the rail says what it is for — the first time this
         browser opens the map, and not on the visits after; a language
         switch is the other time it says it, see setLanguage. Last, after
         the deep link has had its say: a link straight to a place opens the
         sheet, and the introduction is owed to the map behind it rather than
         spent on a screen the rail is only a row along the top of. */
      /* Unless the page is opening on Discover, where there is no rail to
         introduce yet: standOnDiscover() does it when the map comes up. */
      if (bare) enterDiscover();
      else if (!storeGet(INTRO_KEY)) introduceRail();
    }).catch(function (err) {
      if (window.console && console.error) console.error(err);

      /* The card explains a page with nothing on it. Once the map has drawn,
         covering it with "something went wrong loading the data" says two
         untrue things — the data loaded fine, and refreshing will help. It
         will not: a refresh runs the same code against the same files and
         lands in the same place, which is exactly what happened to everyone
         whose browser was still holding the previous assets/app.js while
         serving them today's restaurants.json. So a failure this late keeps
         the map and goes to the console, where it belongs. */
      if (drawn) return;

      var note = el('div', { className: 'noscript card' }, [
        el('p', { className: 'eyebrow', textContent: 'Tallinn' }),
        el('h2', { textContent: 'Tallinn Tastebuds' }),
        el('p', { textContent: state.ui.loadError || 'Something went wrong loading the data. Try refreshing the page.' })
      ]);
      document.body.appendChild(note);
    });
  }

  boot();
}());
