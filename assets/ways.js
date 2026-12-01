/* Tallinn Tastebuds — bike ways, tried and judged by the owner on /admin/ways.
 *
 * A bike way is whatever functions/api/route.js makes of two routers and
 * the owner's rules, and the only way to know one is right is to look at it
 * where it runs. Until this page that meant asking a session for a picture.
 * Here the owner does it on a phone: tap the map where a ride starts and
 * where it ends, see the ways a rider is given this minute, and say what is
 * true of them. **Bike ways, for the owner** in docs/handbook.md.
 *
 * TWO THINGS ON ONE MAP
 *
 * A trip tried: two taps, and /api/v1/route asked by bike exactly as
 * Rattatee asks it, so what is drawn is what a rider gets — the first way
 * the one they are given, the others the buttons beside it. A way that
 * runs through a door of data/doors.json says so and has the door dotted
 * on it, since "is it using one of our gates" is the first thing asked of
 * a way that looks wrong.
 *
 * A trip pinned: one of data/bike-trips.json, the trips every change to the
 * route is held to by tools/routecheck.mjs, drawn as it is pinned. Its ways
 * are the code's as of the day it was pinned; the live site can have moved
 * since, with the map under the routers, and Ask the route now puts the
 * same question to it and says whether the answer is still the pin.
 *
 * WHAT THE OWNER CAN SAY
 *
 * That the ways are right, which is `confirmed` and the day. That something
 * is wrong, in their own words, which is `wrong` and `said`: it fixes
 * nothing by itself and is the work the next session on the route starts
 * from — the tool prints every one each time it runs. That a trip tried is
 * worth holding, which pins it. That the live answer is the right one now,
 * which pins that. And that a pin is not wanted.
 *
 * And, since 2026-11-30, how a way should go, drawn: the owner had said
 * what was wrong with a way in a sentence, been shown pictures of what a
 * session made of it, and could point at the right streets faster than
 * name them. Draw how it should go takes taps on the map, and BRouter
 * is asked for the way through them so the line follows streets — and so a place its map has no way through says so on the
 * spot, which is often the whole answer to "why did it not go there". It
 * is `should` on the trip, the points tapped and the line found, kept
 * beside `wrong` and gone with it when the ways are confirmed. It moves
 * no way by itself: it is what the fix is made toward.
 *
 * A point goes where it falls on the way, not after the last one tapped:
 * A and B are known, so a point tapped or dragged is put between the two
 * stops it adds least to, as the crow flies — slot(). Until 2026-12-01 a
 * tap went on the end, and the owner, adding a point by Harjumägi after
 * one south of Estonia puiestee, got a way that went down to the second,
 * back up to the first and down again to B.
 *
 * And, since 2026-12-01, the way priced, stretch by stretch, with six of
 * the rules' numbers to try other values of, and a stretch marked to be
 * kept off, made dearer or made cheaper: `tune` on the trip, beside
 * `wrong` as a drawn way is — PRICED below.
 *
 * None of it is written when it is said. It is kept on the phone, in
 * localStorage, shown on the rows as not saved yet, and written all at once
 * by Save — the one filled button on the page — because a save is a commit
 * and a commit is a deploy, one of the five hundred a month: seventeen
 * confirmations are one, not seventeen.
 *
 * HOW A SAVE IS WRITTEN
 *
 * As /admin.html writes a place: through /api/admin/github, the owner's
 * door to the repository, as one commit on a branch of its own,
 * admin/ways-<time>, which the `land` job of .github/workflows/generated.yml
 * replays onto the live branch, checks, and pushes. The file is read fresh
 * from the live branch first and the changes laid over that, so a trip a
 * session pinned five minutes ago is not written over.
 *
 * The page cannot record what the routers said, which a pin needs, and
 * cannot run the route without the rides. So for a trip it pins it writes
 * what it was looking at — `saw`, the metres and seconds of each way — and
 * the land job runs tools/routecheck.mjs, which records the trip, pins what
 * the code answers and keeps the owner's yes only where those are the ways
 * they saw. WHAT THE PAGE ASKS FOR in that tool's header.
 *
 * WHAT IT COSTS
 *
 * No row and no route of its own. Two files read on opening. A trip tried
 * or asked again is one /api/v1/route, asked when the second pin lands or
 * the row is pressed and never while a finger is moving: three requests to
 * BRouter the first time that day and one lookup of `ride_sections`, 600
 * rows at the very worst — RIDDEN in functions/api/route.js. A way drawn
 * is one request to brouter.de from the owner's own browser each time a
 * point is put down, moved or taken back, under BRouter's own trekking
 * rules and not the site's, which are what is being argued with; it
 * refuses an address that asks faster than about four a minute after the
 * first thirty, and a line it would not snap is kept as the points alone.
 * A way priced is the rules read once a visit, and two requests to
 * brouter.de for each set of numbers, from the same browser against the
 * same allowance. A save is four requests to GitHub and a deploy.
 *
 * IN ENGLISH ALONE, like /admin.html and Doors: it is one person's page,
 * and its words are here rather than in data/ui.json.
 */
(function () {
  'use strict';

  var API = '/api/admin/github';
  var FILE = 'data/bike-trips.json';
  var RECORDINGS = 'tools/routecheck/';
  var CENTRE = [59.437, 24.7536];
  var ZOOM = 12;

  /* What is kept on the phone: `changes`, said and not saved, and `sent`,
     saved and not yet in the deployed file. */
  var KEPT = 'ttb.ways';
  /* How long a save is waited for before its changes stop being drawn over
     the file: a landing takes two or three minutes. */
  var LANDING = 20 * 60000;

  /* A way's colour is its number: the first is the one a rider is given.
     Named here as Doors names its one, since a line on Leaflet's canvas
     takes a colour and not a class; the number beside each says it twice. */
  var COLOURS = ['#c2410c', '#1d4ed8', '#15803d'];
  var PINNED = '#1c1917';
  /* The way the owner drew, in a colour no numbered way has. */
  var SHOULD = '#7c3aed';

  /* BRouter, asked from the browser, which it allows from any origin: to
     snap a drawn way to streets, and to price a way under the rules. */
  var BROUTER = 'https://brouter.de/brouter';
  var SNAP = BROUTER + '?profile=trekking&alternativeidx=0&format=geojson&lonlats=';
  /* What a trip drawn on and never put into words is said to be, and one
     priced and never put into words. */
  var AS_DRAWN = 'It should go the way I drew.';
  var AS_PRICED = 'It should go as the numbers and marks I set say.';

  /* Nearer than this to a way's line along its whole length, a door is one
     the way goes through. */
  var AT_DOOR = 12;

  /* The fields of a trip in the order the file keeps them: KEYS in
     tools/routecheck.mjs, which writes the same file. */
  var KEYS = ['id', 'name', 'from', 'to', 'heading', 'why', 'confirmed', 'wrong', 'said', 'should', 'tune', 'fixed', 'saw', 'fresh', 'ways'];

  var CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  var map = null;
  var drawn = null;
  var trips = null;
  var doors = [];
  var kept = { changes: {}, sent: null };
  var note = null;

  /* What the panel under the map is showing: `kind` is idle, start, asking,
     tried, pinning, trip, saying, drawing or pricing, and the rest is that
     view's own. */
  var view = { kind: 'idle' };

  var under = document.getElementById('ways-under');

  /* ------------------------------------------------------------- plumbing */

  function el(tag, props, kids) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'className') node.className = v;
      else if (k === 'textContent') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else node.setAttribute(k, v === true ? '' : String(v));
    });
    (kids || []).forEach(function (kid) {
      if (kid) node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    });
    return node;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function getJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error(url + ' answered ' + res.status);
      return res.json();
    });
  }

  /* Today in Tallinn, as the file writes a day. */
  function today() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tallinn' }).format(new Date());
  }

  function day(iso) {
    return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }

  function size(way) {
    return (way.meters / 1000).toFixed(1) + ' km · ' + Math.round(way.seconds / 60) + ' min';
  }

  function round(latlng) {
    return [Number(latlng.lat.toFixed(5)), Number(latlng.lng.toFixed(5))];
  }

  /* -------------------------------------------------------------- a line
   * A pinned way's line is Google's encoded polyline at five decimals, and
   * the route answers [lat, lng] pairs at the same five: encode() and
   * decode() in tools/routecheck.mjs, written out again because a page
   * cannot load a tool.
   */
  function decode(text) {
    var out = [];
    var at = [0, 0];
    for (var i = 0; i < text.length;) {
      for (var axis = 0; axis < 2; axis++) {
        var shift = 0;
        var value = 0;
        var byte;
        do {
          byte = text.charCodeAt(i++) - 63;
          value |= (byte & 31) << shift;
          shift += 5;
        } while (byte >= 32);
        at[axis] += value & 1 ? ~(value >> 1) : value >> 1;
      }
      out.push([at[0] / 1e5, at[1] / 1e5]);
    }
    return out;
  }

  function encode(line) {
    var out = '';
    var before = [0, 0];
    line.forEach(function (p) {
      var now = [Math.round(p[0] * 1e5), Math.round(p[1] * 1e5)];
      for (var axis = 0; axis < 2; axis++) {
        var v = (now[axis] - before[axis]) << 1;
        if (v < 0) v = ~v;
        while (v >= 32) {
          out += String.fromCharCode((32 | (v & 31)) + 63);
          v >>= 5;
        }
        out += String.fromCharCode(v + 63);
      }
      before = now;
    });
    return out;
  }

  /* How far a point is from a line, in metres, near enough flat. */
  function apart(p, line) {
    var east = 111320 * Math.cos(p[0] * Math.PI / 180);
    var least = Infinity;
    for (var i = 1; i < line.length; i++) {
      var ax = (line[i - 1][1] - p[1]) * east;
      var ay = (line[i - 1][0] - p[0]) * 110540;
      var dx = (line[i][1] - p[1]) * east - ax;
      var dy = (line[i][0] - p[0]) * 110540 - ay;
      var t = Math.max(0, Math.min(1, (-ax * dx - ay * dy) / (dx * dx + dy * dy || 1)));
      least = Math.min(least, Math.sqrt((ax + t * dx) * (ax + t * dx) + (ay + t * dy) * (ay + t * dy)));
    }
    return least;
  }

  /* Where a point goes among the owner's: between the two stops — A, the
     points so far, B — it adds the fewest metres to as the crow flies, so
     a point tapped anywhere goes where it belongs on the way. */
  function slot(via, from, to, at) {
    var stops = [from].concat(via, [to]);
    var flat = function (a, b) { return apart(a, [b, b]); };
    var best = 0;
    var least = Infinity;
    for (var i = 1; i < stops.length; i++) {
      var more = flat(stops[i - 1], at) + flat(at, stops[i]) - flat(stops[i - 1], stops[i]);
      if (more < least) { least = more; best = i - 1; }
    }
    return best;
  }

  /* ---------------------------------------------------------------- a way
   * One shape for both kinds, so one function draws and lists either: a way
   * the route just answered, and a way out of a pin.
   */
  function fromRoute(way) {
    return {
      meters: way.meters, seconds: way.seconds, ridden: !!way.ridden, line: way.line,
      turns: (way.steps || []).length,
      streets: (way.steps || []).map(function (s) { return s.name; })
    };
  }

  function fromPin(way) {
    return {
      meters: way.meters, seconds: way.seconds, ridden: !!way.ridden, line: decode(way.line),
      turns: way.steps.length,
      streets: way.steps.map(function (s) { return s[2]; })
    };
  }

  /* The doors a way goes through, end to end. */
  function through(way) {
    return doors.filter(function (door) {
      return door.line.every(function (p) { return apart(p, way.line) < AT_DOOR; });
    });
  }

  /* Whether two ways are one: the same length, time and line. */
  function same(a, b) {
    return a.meters === b.meters && a.seconds === b.seconds && encode(a.line) === encode(b.line);
  }

  /* The bike route, asked as an app asks it: the ways, or the word it was
     refused with. */
  function ask(from, to, heading) {
    var q = '/api/v1/route?from=' + from.join(',') + '&to=' + to.join(',') + '&mode=bike' +
      (heading === undefined ? '' : '&heading=' + heading);
    return fetch(q).then(function (res) {
      return res.json();
    }).then(function (body) {
      if (body.error || !Array.isArray(body.line)) return { error: body.error || 'upstream' };
      return { ways: [body].concat(Array.isArray(body.others) ? body.others : []).map(fromRoute) };
    }, function () {
      return { error: 'upstream' };
    });
  }

  function refusal(word) {
    if (word === 'no-route') return 'No bike way between those two points.';
    if (word === 'bad-points') return 'One of the points is outside Estonia.';
    return 'The router is not answering. Try again in a minute.';
  }

  /* --------------------------------------------------- what is on the phone */

  function recall() {
    try {
      var read = JSON.parse(localStorage.getItem(KEPT) || 'null');
      if (read && read.changes) kept = { changes: read.changes, sent: read.sent || null };
    } catch (e) { /* A phone that keeps nothing: the changes last the visit. */ }
  }

  function remember() {
    try { localStorage.setItem(KEPT, JSON.stringify(kept)); } catch (e) { /* as above */ }
  }

  /* A change laid over the trips: `confirm`, `wrong`, `drop`, `fresh` on a
     trip that is there, and `pin`, which brings its own. A `wrong` carries
     the way drawn and the numbers and marks priced with it, or none, and a
     trip confirmed keeps none of them.
     The same function writes the file on a save and draws the rows before
     it. */
  function lay(list, id, change) {
    var at = -1;
    list.forEach(function (t, i) { if (t.id === id) at = i; });
    if (change.op === 'pin') {
      if (at < 0) list.push(change.trip);
      return;
    }
    if (at < 0) return;
    var trip = list[at];
    if (change.op === 'drop') {
      list.splice(at, 1);
    } else if (change.op === 'wrong') {
      trip.wrong = change.wrong;
      trip.said = change.on;
      if (change.should) trip.should = change.should; else delete trip.should;
      if (change.tune) trip.tune = change.tune; else delete trip.tune;
      delete trip.confirmed;
      delete trip.fixed;
    } else {
      trip.confirmed = change.on;
      delete trip.wrong;
      delete trip.said;
      delete trip.should;
      delete trip.tune;
      delete trip.fixed;
      if (change.op === 'fresh') {
        trip.fresh = true;
        trip.saw = change.saw;
      }
    }
  }

  /* Whether the deployed file already says what a saved change said. */
  function landed(id, change) {
    var trip = (trips || []).filter(function (t) { return t.id === id; })[0];
    if (change.op === 'drop') return !trip;
    if (!trip) return false;
    if (change.op === 'wrong') {
      return trip.wrong === change.wrong && JSON.stringify(trip.should) === JSON.stringify(change.should) &&
        JSON.stringify(trip.tune) === JSON.stringify(change.tune);
    }
    if (change.op === 'pin') return true;
    return trip.confirmed === change.on;
  }

  /* The trips as the owner has left them: the file, what was saved and has
     not landed, and what is said and not saved — each trip marked with
     which. */
  function current() {
    var list = JSON.parse(JSON.stringify(trips || []));
    var marks = {};
    [[kept.sent ? kept.sent.changes : {}, 'landing'], [kept.changes, 'unsaved']].forEach(function (pair) {
      Object.keys(pair[0]).forEach(function (id) {
        lay(list, id, pair[0][id]);
        marks[id] = pair[1];
      });
    });
    var gone = [];
    Object.keys(marks).forEach(function (id) {
      var change = kept.changes[id] || (kept.sent && kept.sent.changes[id]);
      if (change.op !== 'drop') return;
      var was = (trips || []).filter(function (t) { return t.id === id; })[0];
      if (was) gone.push(Object.assign({}, was, { dropped: true }));
    });
    return list.concat(gone).map(function (t) { return Object.assign(t, { mark: marks[t.id] || '' }); });
  }

  function change(id, what) {
    if (what) kept.changes[id] = what; else delete kept.changes[id];
    note = null;
    remember();
  }

  /* -------------------------------------------------------------- the map */

  function pin(at, letter, to, moved) {
    var marker = L.marker(at, {
      draggable: !!moved,
      icon: L.divIcon({ className: '', html: '<div class="ways-end' + (to ? ' is-to' : '') + '">' + letter + '</div>', iconSize: [22, 22], iconAnchor: [11, 11] })
    }).addTo(drawn);
    if (moved) marker.on('dragend', function () { moved(round(marker.getLatLng())); });
  }

  /* The ways on the map, the first on top, each with its number; `pinned`
     dashed and dark under them where the two are being told apart. */
  function draw(ways, from, to, pinned, moved) {
    var bounds = [from, to];
    (pinned || []).forEach(function (way) {
      L.polyline(way.line, { color: PINNED, weight: 3, opacity: 0.6, dashArray: '5 7', interactive: false }).addTo(drawn);
      bounds = bounds.concat(way.line);
    });
    ways.slice().reverse().forEach(function (way, k) {
      var i = ways.length - 1 - k;
      L.polyline(way.line, { color: COLOURS[i % COLOURS.length], weight: i ? 4 : 6, opacity: i ? 0.8 : 0.92, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(drawn);
      through(way).forEach(function (door) {
        L.polyline(door.line, { color: '#fff', weight: 2.5, dashArray: '1 6', lineCap: 'round', interactive: false }).addTo(drawn);
      });
      bounds = bounds.concat(way.line);
    });
    ways.forEach(function (way, i) {
      var at = way.line[Math.floor(way.line.length * [0.5, 0.35, 0.65][i % 3])];
      L.marker(at, {
        interactive: false,
        icon: L.divIcon({ className: '', html: '<div class="ways-badge" style="background:' + COLOURS[i % COLOURS.length] + '">' + (i + 1) + '</div>', iconSize: [20, 20], iconAnchor: [10, 10] })
      }).addTo(drawn);
    });
    pin(from, 'A', false, moved && function (at) { moved(at, to); });
    pin(to, 'B', true, moved && function (at) { moved(from, at); });
    map.fitBounds(bounds, { padding: [26, 26], maxZoom: 17 });
  }

  /* The way the owner drew: its line dashed, straight from point to point
     where no streets were found for it, and each point numbered. With
     `moved`, a point can be dragged and says where it was let go. */
  function drawShould(should, from, to, moved) {
    var line = should.line ? decode(should.line) : [from].concat(should.via, [to]);
    L.polyline(line, { color: SHOULD, weight: 4, opacity: 0.95, dashArray: '8 7', lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(drawn);
    should.via.forEach(function (at, i) {
      var marker = L.marker(at, {
        draggable: !!moved, interactive: !!moved,
        icon: L.divIcon({ className: '', html: '<div class="ways-badge ways-via" style="background:' + SHOULD + '">' + (i + 1) + '</div>', iconSize: [24, 24], iconAnchor: [12, 12] })
      }).addTo(drawn);
      if (moved) marker.on('dragend', function () { moved(i, round(marker.getLatLng())); });
    });
  }

  /* BRouter's way from `from` through `via` to `to`: its line and metres,
     or `none` where its map has no way through them and `busy` where it
     did not answer — it refuses an address that asks too fast. */
  function snap(from, via, to) {
    var q = SNAP + [from].concat(via, [to]).map(function (p) { return p[1] + ',' + p[0]; }).join('|');
    return fetch(q).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (text) {
          return { problem: /not mapped|no track|not found/i.test(text) ? 'none' : 'busy' };
        });
      }
      return res.json().then(function (body) {
        var feature = body.features[0];
        return {
          meters: Number(feature.properties['track-length']),
          line: feature.geometry.coordinates.map(function (c) { return [Number(c[1].toFixed(5)), Number(c[0].toFixed(5))]; })
        };
      });
    }).catch(function () {
      return { problem: 'busy' };
    });
  }

  /* ------------------------------------------------------- the panel's parts */

  /* What the lines on the map are, under it: [colour, words] each. */
  function key(items) {
    return el('p', { className: 'ways-key' }, items.map(function (item) {
      var swatch = el('i', {});
      swatch.style.background = item[0];
      return el('span', {}, [swatch, item[1]]);
    }));
  }

  function wayKey(ways, should) {
    return key(ways.slice(0, COLOURS.length).map(function (way, i) {
      return [COLOURS[i], i ? (i + 1) + ' · another button' : '1 · the way a rider is given'];
    }).concat(should ? [[SHOULD, 'the way you drew']] : []));
  }

  function say(strong, rest) {
    return el('p', { className: 'ways-say' }, [el('strong', { textContent: strong }), rest ? ' ' + rest : null]);
  }

  function row(name, why, press, danger) {
    var button = el('button', { className: 'menu-row', type: 'button' }, [
      el('span', { className: 'menu-say' }, [
        el('span', { className: 'menu-name' + (danger ? ' is-danger' : ''), textContent: name }),
        el('span', { className: 'menu-why', textContent: why })
      ]),
      el('span', { className: 'menu-go', html: CHEVRON })
    ]);
    button.addEventListener('click', press);
    return el('li', { className: 'menu-item' }, [button]);
  }

  function choices(rows) {
    return el('ul', { className: 'menu ways-choices' }, rows);
  }

  function back(text, press) {
    var button = el('button', { className: 'ways-back', type: 'button', textContent: '‹ ' + text });
    button.addEventListener('click', press);
    return button;
  }

  function rows(ways, dashed) {
    return el('ol', { className: 'ways-rows' }, ways.map(function (way, i) {
      var num = el('span', { className: 'ways-num' + (dashed ? ' is-pinned' : ''), textContent: String(i + 1) });
      if (!dashed) num.style.background = COLOURS[i % COLOURS.length];
      var about = way.streets.filter(function (name, k, all) { return name && name !== all[k - 1]; });
      if (through(way).length) about.push('through a door');
      if (way.ridden) about.push('riders have made the most of it');
      return el('li', { className: 'ways-way' }, [num, el('div', {}, [
        el('div', { className: 'ways-size', textContent: size(way) + ' · ' + way.turns + ' turns' }),
        about.length ? el('div', { className: 'ways-streets', textContent: about.join(' · ') }) : null
      ])]);
    }));
  }

  function state(kind, text) {
    return el('p', { className: 'ways-state' + (kind ? ' is-' + kind : '') }, [el('span', { className: 'ways-dot' }), text]);
  }

  function field(label, value, area) {
    var input = el(area ? 'textarea' : 'input', area ? { rows: '3' } : { type: 'text', autocomplete: 'off' });
    input.value = value || '';
    return { box: el('label', { className: 'ac-field' }, [el('span', { className: 'ac-label', textContent: label }), input]), input: input };
  }

  function panel(kids) {
    var box = el('section', { className: 'ways-panel' }, kids);
    under.appendChild(box);
    return box;
  }

  /* Where a trip stands with the owner, as the dot's kind and its words. */
  function standing(trip) {
    if (trip.dropped) return ['', 'Taken out'];
    if (trip.confirmed) return ['yes', 'Confirmed ' + day(trip.confirmed)];
    if (trip.wrong && trip.fixed) return ['no', 'Changed ' + day(trip.fixed) + ' since you said it was wrong — look again'];
    if (trip.wrong) return ['no', 'Wrong · said ' + day(trip.said)];
    return ['', trip.ways ? 'Not looked at yet' : 'Pinned here, to be recorded when it is saved'];
  }

  /* --------------------------------------------------------------- views */

  function show(next) {
    view = next;
    paint();
  }

  function tried(from, to) {
    show({ kind: 'asking', from: from, to: to });
    ask(from, to).then(function (got) {
      /* Still the same question: the owner may have started again since. */
      if (view.kind !== 'asking' || view.from !== from || view.to !== to) return;
      show({ kind: 'tried', from: from, to: to, ways: got.ways || [], error: got.error || '' });
    });
  }

  function paint() {
    clear(under);
    drawn.clearLayers();
    if (note) under.appendChild(el('p', { className: note.bad ? 'ac-err' : 'ac-note', textContent: note.text }));
    if (view.kind === 'idle') {
      under.appendChild(say('Tap the map where the ride starts.'));
    } else if (view.kind === 'start') {
      pin(view.from, 'A', false, function (at) { show({ kind: 'start', from: at }); });
      under.appendChild(say('Now tap where it ends.', 'The start is set: drag it to move it.'));
      under.appendChild(choices([row('Start again', 'Take the pin off the map', function () { show({ kind: 'idle' }); })]));
    } else if (view.kind === 'asking') {
      pin(view.from, 'A', false);
      pin(view.to, 'B', true);
      map.fitBounds([view.from, view.to], { padding: [60, 60], maxZoom: 16 });
      under.appendChild(say('Asking the bike route…'));
    } else if (view.kind === 'tried') {
      paintTried();
    } else if (view.kind === 'pinning') {
      paintPinning();
    } else if (view.kind === 'trip') {
      paintTrip();
    } else if (view.kind === 'saying') {
      paintSaying();
    } else if (view.kind === 'drawing') {
      paintDrawing();    } else if (view.kind === 'pricing') {
      paintPricing();
    }
    paintList();
    paintSave();
  }

  function paintTried() {
    var again = [
      row('Swap the ends', 'The way back is asked for itself', function () { tried(view.to, view.from); }),
      row('Start again', 'Take both pins off the map', function () { show({ kind: 'idle' }); })
    ];
    if (view.error) {
      pin(view.from, 'A', false, function (at) { tried(at, view.to); });
      pin(view.to, 'B', true, function (at) { tried(view.from, at); });
      under.appendChild(el('p', { className: 'ac-err', textContent: refusal(view.error) }));
      under.appendChild(choices(again));
      return;
    }
    draw(view.ways, view.from, view.to, null, tried);
    under.appendChild(wayKey(view.ways));
    panel([
      el('p', { className: 'eyebrow', textContent: 'A trip tried' }),
      el('h2', { className: 'ways-name', textContent: view.ways.length === 1 ? '1 way, as a rider is given it now' : view.ways.length + ' ways, as a rider is given them now' }),
      el('p', { className: 'ways-why', textContent: 'The first is the one a rider gets; the others are the buttons beside it. Drag A or B to move an end.' }),
      rows(view.ways),
      choices([row('Pin this trip', 'Keep it on the list below, to say it is right, or say or draw what is wrong', function () {
        show(Object.assign({}, view, { kind: 'pinning' }));
      }), row('Price it, stretch by stretch', 'What BRouter charges for each stretch, and the rules’ numbers to try', function () {
        pricing(view.from, view.to, '', view);
      })].concat(again))
    ]);
  }

  /* An id out of a name, as the file wants one: lower-case words joined by
     hyphens, and not one a trip already has. */
  function idFor(name) {
    var stem = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'trip';
    var taken = current().map(function (t) { return t.id; });
    var id = stem;
    for (var n = 2; taken.indexOf(id) >= 0; n++) id = stem + '-' + n;
    return id;
  }

  function paintPinning() {
    draw(view.ways, view.from, view.to);
    var name = field('Name', view.name || '');
    var words = field('What is wrong?', view.words || '', true);
    var verdict = view.verdict || 'right';
    var picks = el('div', { className: 'ways-picks', role: 'radiogroup', 'aria-label': 'How the ways look' },
      [['right', 'The ways are right'], ['wrong', 'Something is wrong'], ['later', 'Not decided yet']].map(function (pick) {
        var radio = el('input', { type: 'radio', name: 'ways-verdict', checked: pick[0] === verdict });
        radio.addEventListener('change', function () {
          verdict = pick[0];
          words.box.hidden = verdict !== 'wrong';
        });
        return el('label', { className: 'ways-pick' }, [radio, pick[1]]);
      }));
    words.box.hidden = verdict !== 'wrong';
    var err = el('p', { className: 'ac-err', hidden: true });
    var go = el('button', { className: 'go', type: 'button', textContent: 'Pin it' });
    go.addEventListener('click', function () {
      var called = name.input.value.trim();
      var wrong = words.input.value.trim();
      if (!called || (verdict === 'wrong' && !wrong)) {
        err.textContent = called ? 'Say what is wrong with it, or pick another answer.' : 'Give the trip a name.';
        err.hidden = false;
        return;
      }
      var trip = { id: idFor(called), name: called, from: view.from, to: view.to };
      if (verdict === 'right') trip.confirmed = today();
      if (verdict === 'wrong') { trip.wrong = wrong; trip.said = today(); }
      trip.saw = view.ways.map(function (way) { return [way.meters, way.seconds]; });
      change(trip.id, { op: 'pin', trip: trip });
      /* Kept beside the change so the trip can be drawn before it is saved. */
      seen[trip.id] = view.ways;
      show({ kind: 'trip', id: trip.id });
    });
    panel([
      back('Back to the ways', function () { show(Object.assign({}, view, { kind: 'tried' })); }),
      el('p', { className: 'eyebrow', textContent: 'Pin this trip' }),
      el('h2', { className: 'ways-name', textContent: 'Name it, and say how it looks' }),
      el('p', { className: 'ways-why', textContent: 'A pinned trip is checked on every later change to the bike rules, and changes nothing a rider gets. Its two points go into the public repository: pin a corner, not a door.' }),
      err,
      el('div', { className: 'ways-form' }, [name.box, picks, words.box]),
      go,
      el('p', { className: 'ways-why', textContent: 'Kept on this phone until you press Save.' })
    ]);
  }

  /* The ways of a trip pinned on this page and not saved yet, by its id:
     they are not in the file, so they are held here for the visit. */
  var seen = {};

  function paintTrip() {
    var trip = current().filter(function (t) { return t.id === view.id; })[0];
    if (!trip) { show({ kind: 'idle' }); return; }
    var ways = trip.ways ? trip.ways.map(fromPin) : (seen[trip.id] || []);
    var live = view.live || {};
    var differs = live.ways && !(live.ways.length === ways.length && live.ways.every(function (now, i) { return same(now, ways[i]); }));
    var lost = differs ? ways.filter(function (was) { return !live.ways.some(function (now) { return same(was, now); }); }) : [];
    var shown = differs ? live.ways : ways;

    if (shown.length) draw(shown, trip.from, trip.to, lost);
    else { pin(trip.from, 'A', false); pin(trip.to, 'B', true); map.fitBounds([trip.from, trip.to], { padding: [60, 60], maxZoom: 16 }); }
    if (trip.should) drawShould(trip.should, trip.from, trip.to);
    under.appendChild(wayKey(shown, trip.should));

    var stands = standing(trip);
    var kids = [
      back('Close this trip', function () { show({ kind: 'idle' }); }),
      el('p', { className: 'eyebrow', textContent: 'Pinned trip' }),
      el('h2', { className: 'ways-name', textContent: trip.name }),
      state(stands[0], stands[1] + (trip.mark === 'unsaved' ? ' · not saved yet' : trip.mark === 'landing' ? ' · saved, landing' : ''))
    ];
    if (trip.wrong) kids.push(el('p', { className: 'ways-quote', textContent: trip.wrong }));
    if (trip.why) kids.push(el('p', { className: 'ways-why', textContent: trip.why + (trip.heading === undefined ? '' : ' Asked heading ' + trip.heading + '°.') }));

    if (live.asking) kids.push(say('Asking the bike route…'));
    if (live.error) kids.push(el('p', { className: 'ac-err', textContent: refusal(live.error) }));
    if (live.ways && !differs) kids.push(el('p', { className: 'ac-note', textContent: 'The live site answers the pinned ways.' }));
    if (differs) {
      kids.push(state('no', 'The live site answers something else now'));
      kids.push(el('p', { className: 'ways-why', textContent: 'Asked a moment ago. The map under the routers moved, or the pin is older than the code that is live. The pin holds the code, not the map.' }));
      kids.push(el('p', { className: 'ways-head', textContent: 'Answered now' }));
    }
    kids.push(rows(shown));
    if (lost.length) {
      kids.push(el('p', { className: 'ways-head', textContent: 'Pinned, and not answered now (dashed)' }));
      kids.push(rows(lost, true));
    }

    var wrongly = function () { show({ kind: 'saying', id: trip.id, words: trip.wrong || '' }); };
    var drawing = row(trip.should ? 'Draw it again' : 'Draw how it should go', 'Tap the streets it should take. Kept with the trip, for whoever fixes it', function () {
      var via = trip.should ? trip.should.via.slice() : [];
      show({ kind: 'drawing', id: trip.id, via: via, taps: [], fit: true });
      if (via.length) resnap();
    });
    var priceIt = row('Price it, stretch by stretch', trip.tune ? 'Kept: ' + tuned(trip.tune) : 'What BRouter charges for each stretch, and the rules’ numbers to try', function () {
      pricing(trip.from, trip.to, trip.id, { kind: 'trip', id: trip.id });
    });
    var list = [];
    if (trip.dropped) {
      list.push(row('Put the pin back', 'Go on holding this trip', function () { change(trip.id, null); paint(); }));
    } else if (differs) {
      list.push(row('These are right', 'Hold the trip to what is answered now: a change to the bike rules that moves them is stopped until you have looked', function () {
        change(trip.id, { op: 'fresh', on: today(), saw: live.ways.map(function (way) { return [way.meters, way.seconds]; }) });
        show({ kind: 'trip', id: trip.id });
      }));
      list.push(row('Something is wrong', 'Say what. It stays on the list of work until the ways are fixed', wrongly));
      list.push(drawing);
      list.push(priceIt);
    } else {
      if (!trip.confirmed && ways.length) {
        list.push(row('The ways are right', (trip.wrong ? 'Drops what you said was wrong. ' : '') + 'A change to the bike rules that moves them is stopped until you have looked', function () {
          change(trip.id, trip.mark === 'unsaved' && kept.changes[trip.id].op === 'pin'
            ? { op: 'pin', trip: Object.assign({}, kept.changes[trip.id].trip, { confirmed: today(), wrong: undefined, said: undefined, should: undefined, tune: undefined }) }
            : { op: 'confirm', on: today() });
          paint();
        }));
      }
      list.push(row(trip.wrong ? 'Say it differently' : 'Something is wrong', trip.wrong ? 'Change your words. They stay on the list of work until the ways are fixed' : 'Say what. It stays on the list of work until the ways are fixed', wrongly));
      list.push(drawing);
      list.push(priceIt);
      if (trip.ways && !live.ways) {
        list.push(row('Ask the route now', 'Check whether the live site still answers these ways', function () {
          show({ kind: 'trip', id: trip.id, live: { asking: true } });
          ask(trip.from, trip.to, trip.heading).then(function (got) {
            if (view.kind === 'trip' && view.id === trip.id) show({ kind: 'trip', id: trip.id, live: got });
          });
        }));
      }
      if (trip.mark === 'unsaved') {
        list.push(row('Undo', 'Forget what was said here since the last save', function () {
          change(trip.id, null);
          show(trips && trips.some(function (t) { return t.id === trip.id; }) ? { kind: 'trip', id: trip.id } : { kind: 'idle' });
        }));
      } else {
        list.push(row('Take the pin out', 'Stop checking this trip', function () { change(trip.id, { op: 'drop' }); paint(); }, true));
      }
    }
    kids.push(choices(list));
    kids.push(el('p', { className: 'ways-why', textContent: 'Nothing here changes what riders get. What you say is kept on this phone until you press Save.' }));
    panel(kids);
    if (location.hash !== '#' + trip.id) history.replaceState(null, '', '#' + trip.id);
  }

  function paintSaying() {
    var trip = current().filter(function (t) { return t.id === view.id; })[0];
    if (!trip) { show({ kind: 'idle' }); return; }
    var ways = trip.ways ? trip.ways.map(fromPin) : (seen[trip.id] || []);
    if (ways.length) draw(ways, trip.from, trip.to);
    var words = field('What is wrong?', view.words, true);
    var err = el('p', { className: 'ac-err', hidden: true, textContent: 'Say what is wrong with it.' });
    var go = el('button', { className: 'go', type: 'button', textContent: 'Mark it wrong' });
    go.addEventListener('click', function () {
      var wrong = words.input.value.trim();
      if (!wrong) { err.hidden = false; return; }
      var pending = kept.changes[trip.id];
      change(trip.id, pending && pending.op === 'pin'
        ? { op: 'pin', trip: Object.assign({}, pending.trip, { wrong: wrong, said: today(), confirmed: undefined }) }
        : { op: 'wrong', wrong: wrong, on: today(), should: trip.should, tune: trip.tune });
      show({ kind: 'trip', id: trip.id });
    });
    panel([
      back('Back to the trip', function () { show({ kind: 'trip', id: trip.id }); }),
      el('p', { className: 'eyebrow', textContent: trip.name }),
      el('h2', { className: 'ways-name', textContent: 'What is wrong?' }),
      el('p', { className: 'ways-why', textContent: 'In your own words. It stays on the trip until the ways are confirmed, and is what the next change to the route is made from.' }),
      err,
      el('div', { className: 'ways-form' }, [words.box]),
      go,
      el('p', { className: 'ways-why', textContent: 'Kept on this phone until you press Save.' })
    ]);
  }

  /* A point put on the way the owner is drawing, where it falls. */
  function place(trip, at) {
    view.via.splice(slot(view.via, trip.from, trip.to, at), 0, at);
    resnap();
  }

  /* The way through the points as they now stand, asked of BRouter and
     drawn when it answers — unless the owner has moved on since. */
  function resnap() {
    var asked = view;
    var trip = current().filter(function (t) { return t.id === asked.id; })[0];
    asked.found = null;
    asked.problem = '';
    asked.asking = asked.via.length > 0;
    paint();
    if (!asked.asking) return;
    var via = asked.via.slice();
    snap(trip.from, via, trip.to).then(function (got) {
      if (view !== asked || JSON.stringify(asked.via) !== JSON.stringify(via)) return;
      asked.asking = false;
      asked.problem = got.problem || '';
      asked.found = got.problem ? null : got;
      paint();
    });
  }

  function paintDrawing() {
    var trip = current().filter(function (t) { return t.id === view.id; })[0];
    if (!trip) { show({ kind: 'idle' }); return; }
    var ways = trip.ways ? trip.ways.map(fromPin) : (seen[trip.id] || []);
    ways.forEach(function (way, i) {
      L.polyline(way.line, { color: COLOURS[i % COLOURS.length], weight: 4, opacity: 0.35, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(drawn);
    });
    var should = { via: view.via, line: view.found ? encode(view.found.line) : undefined };
    drawShould(should, trip.from, trip.to, function (i, at) {
      var tap = view.taps.indexOf(view.via[i]);
      if (tap >= 0) view.taps[tap] = at;
      view.via.splice(i, 1);
      place(trip, at);
    });
    pin(trip.from, 'A', false);
    pin(trip.to, 'B', true);
    /* Once, on the way in: a map that moved under every tap could not be
       tapped twice in the same place. */
    if (view.fit) {
      view.fit = false;
      map.fitBounds(ways.reduce(function (all, way) { return all.concat(way.line); }, [trip.from, trip.to].concat(view.via)), { padding: [26, 26], maxZoom: 17 });
    }
    under.appendChild(key([[SHOULD, 'the way you are drawing'], [COLOURS[0], 'what is offered now, faint']]));

    var n = view.via.length;
    var stands = !n ? state('', 'No points yet')
      : view.asking ? state('', n + (n === 1 ? ' point' : ' points') + ' · finding the streets…')
        : view.problem === 'none' ? state('no', 'The router’s map has no way through these points')
          : view.problem ? state('no', 'The router did not answer, so the line is straight between your points')
            : state('yes', n + (n === 1 ? ' point' : ' points') + ' · ' + (view.found.meters / 1000).toFixed(1) + ' km along streets');
    var undo = el('button', { className: 'chip', type: 'button', textContent: 'Undo last point', disabled: !n });
    /* The point tapped last, wherever it went in the order; the points a
       drawing was opened with were tapped in their order. */
    undo.addEventListener('click', function () {
      view.via.splice(view.taps.length ? view.via.indexOf(view.taps.pop()) : view.via.length - 1, 1);
      resnap();
    });
    var wipe = el('button', { className: 'chip', type: 'button', textContent: 'Clear', disabled: !n });
    wipe.addEventListener('click', function () { view.via = []; view.taps = []; resnap(); });
    var go = el('button', { className: 'go', type: 'button', textContent: n || !trip.should ? 'Keep this line' : 'Keep it with no line', disabled: view.asking || (!n && !trip.should) });
    go.addEventListener('click', function () {
      var line = n ? JSON.parse(JSON.stringify(should)) : undefined;
      var pending = kept.changes[trip.id];
      change(trip.id, pending && pending.op === 'pin'
        ? { op: 'pin', trip: Object.assign({}, pending.trip, { wrong: trip.wrong || AS_DRAWN, said: trip.said || today(), should: line, confirmed: undefined }) }
        : { op: 'wrong', wrong: trip.wrong || AS_DRAWN, on: trip.said || today(), should: line, tune: trip.tune });
      show({ kind: 'trip', id: trip.id });
    });
    var kids = [
      back('Back to the trip', function () { show({ kind: 'trip', id: trip.id }); }),
      el('p', { className: 'eyebrow', textContent: trip.name }),
      el('h2', { className: 'ways-name', textContent: 'Draw how it should go' }),
      el('p', { className: 'ways-why', textContent: 'Tap the map on the streets the way should take, in any order: each point goes where it falls between A and B. Drag a point to move it. A few points are enough: the line follows the streets between them.' }),
      stands
    ];
    if (view.problem === 'none') kids.push(el('p', { className: 'ways-why', textContent: 'That is often the answer to why a way does not go there: the map the router reads is missing a path. Move the point you put down last, or keep the points as they are and they are kept as a straight line.' }));
    if (view.problem === 'busy') kids.push(el('p', { className: 'ways-why', textContent: 'It takes about four questions a minute. Your points are kept either way; wait a little and move one to try again.' }));
    kids.push(el('div', { className: 'ways-tools' }, [undo, wipe]));
    kids.push(go);
    kids.push(el('p', { className: 'ways-why', textContent: 'Kept with the trip beside your words, on this phone until you press Save. It goes into the public repository with the trip, and moves no way by itself.' }));
    panel(kids);
  }

  /* ------------------------------------------------------------- PRICED
   * A way stretch by stretch, with what BRouter charged for each under the
   * rules — data/bike.brf — and six of the rules' numbers to try other
   * values of. The owner asked on 2026-12-01 to see where a way's price
   * comes from, so as to fix parts of it by hand.
   *
   * It is BRouter's first way and nothing else: ./route.js lays the streets
   * kept off, the walls, the doors and the ridden ways over BRouter's ways
   * before a rider gets one, and none of that is here. So in Tallinn, near
   * one of those, the way priced can differ from the way given, and the
   * panel says so. Everywhere else in Estonia it is the way given.
   *
   * The rules are read from the deployed file and posted to brouter.de as
   * they are, with the numbers moved, the way ./_brouter.js posts them:
   * one POST for a set of numbers not posted before this visit, then one
   * GET for the way. Asked when a slider is let go, never while it moves,
   * since brouter.de refuses an address that asks faster than about four a
   * minute after its first thirty. Nothing of the site's is read.
   *
   * What the owner keeps is `tune` on the trip: `numbers`, those of the six
   * set otherwise than the file, and `marks`, stretches said to be kept off,
   * made dearer or made cheaper, each [lat, lng] of its middle, its metres,
   * what it is and the word. It goes with `wrong`, as a drawn way does, and
   * moves no way by itself: tools/routecheck.mjs prints it beside the
   * owner's words, and the change to the rules is made toward it.
   */

  /* The six numbers, each found in the rules' text by `find`, whose last
     group is the number. A knob that `scales` multiplies every number it
     finds, starting at 1; one that does not sets the one number it finds,
     starting at the file's. A knob whose text is not where it was found
     is left out of the panel rather than set on a line it was not meant
     for. */
  var KNOBS = [
    { id: 'loud', name: 'Loud road', why: 'Times what a kilometre beside traffic adds, at every level of noise',
      find: /(switch estimated_noise_class=\d\s+)([\d.]+)/g, count: 6, scales: true, min: 0, max: 3, step: 0.1 },
    { id: 'green', name: 'No green', why: 'Times what a kilometre with little or no green beside it adds',
      find: /(switch estimated_forest_class=\d?\s+)([\d.]+)/g, count: 7, scales: true, min: 0, max: 3, step: 0.1 },
    { id: 'footway', name: 'Footway not marked for bikes', why: 'Added to the price of a footway that says nothing about bikes',
      find: /(add \( if and highway=footway not isbike then )([\d.]+)/g, count: 1, min: 0, max: 2, step: 0.05 },
    { id: 'street', name: 'Quiet street', why: 'A paved residential or living street, where 1 is a good cycleway',
      find: /(isresidentialorliving\s*\) then \( if isunpaved then [\d.]+ else )([\d.]+)/g, count: 1, min: 0.8, max: 3, step: 0.05 },
    { id: 'mainroad', name: 'Main road with no lane', why: 'Times the price of riding in the cars’ lanes of a trunk, primary, secondary or tertiary road',
      find: /((?:lanehelps then [\d.]+ else|isbike then [\d.]+ else if consider_noise then)\s+)([\d.]+)/g, count: 4, scales: true, min: 0.3, max: 3, step: 0.1 },
    { id: 'lane', name: 'Painted lane', why: 'A one-way cycleway painted on a road, for a rider who keeps off main roads',
      find: /(oneway=yes\|-1 not foot=designated\|yes then )([\d.]+)/g, count: 1, min: 1, max: 6, step: 0.25 }
  ];

  /* What a kilometre costs: up to CHEAP a quiet way, past DEAR one a rider
     is kept off where there is any other. A good cycleway is 1,000, and
     its green and its noise come on top. */
  var CHEAP = 1500;
  var DEAR = 2200;
  var TIERS = ['#15803d', '#ca8a04', '#c2410c'];

  var MARKS = { off: 'Keep riders off this', dearer: 'Make it dearer', cheaper: 'Make it cheaper' };

  /* The rules as deployed, read once a visit, and the ids brouter.de filed
     each text posted under. */
  var rules = null;
  var filed = {};

  function readRules() {
    if (rules) return Promise.resolve(rules);
    return fetch('/data/bike.brf', { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('the rules could not be read');
      return res.text();
    }).then(function (text) {
      rules = { text: text, start: {} };
      KNOBS.forEach(function (knob) {
        var found = text.match(knob.find) || [];
        if (found.length !== knob.count) return;
        rules.start[knob.id] = knob.scales ? 1 : Number(new RegExp(knob.find.source).exec(found[0])[2]);
      });
      return rules;
    });
  }

  function trim(n) { return String(Number(n.toFixed(3))); }

  /* The rules' text with the numbers set. */
  function written(numbers) {
    var text = rules.text;
    KNOBS.forEach(function (knob) {
      if (!(knob.id in rules.start) || numbers[knob.id] === rules.start[knob.id]) return;
      text = text.replace(knob.find, function (all, before, n) {
        return before + trim(knob.scales ? Number(n) * numbers[knob.id] : numbers[knob.id]);
      });
    });
    return text;
  }

  /* The numbers set otherwise than the file, or null where none are. */
  function otherwise(numbers) {
    var out = null;
    Object.keys(rules.start).forEach(function (id) {
      if (numbers[id] !== rules.start[id]) (out = out || {})[id] = numbers[id];
    });
    return out;
  }

  /* What a stretch is, out of its tags, in the words a rider would use. */
  function what(tags) {
    var has = function (re) { return re.test(tags); };
    var road = (/(?:^| )highway=([a-z_]+)/.exec(tags) || [])[1] || 'way';
    var lane = has(/(?:^| )cycleway(?::\w+)?=(lane|track|opposite_lane)/);
    if (road === 'cycleway') return has(/oneway=(yes|-1)/) && !has(/foot=(designated|yes)/) ? 'Painted lane' : 'Cycleway';
    if (road === 'footway') return has(/bicycle=(yes|designated)/) ? 'Footway, bikes allowed' : 'Footway';
    if (/^(trunk|primary|secondary|tertiary)(_link)?$/.test(road)) {
      return road.replace(/_link$/, '').replace(/^./, function (c) { return c.toUpperCase(); }) + ' road' + (lane ? ', bike lane' : '');
    }
    var named = { path: 'Path', pedestrian: 'Pedestrian street', living_street: 'Living street', residential: 'Quiet street',
      service: 'Service road', track: 'Track', steps: 'Steps', unclassified: 'Minor road', bridleway: 'Bridleway' };
    return named[road] || road.replace(/_/g, ' ');
  }

  /* What else is worth saying of it: the surface, the noise and the green
     BRouter's map gives it, and a bike route along it. */
  function about(tags) {
    var out = [];
    var surface = /(?:^| )surface=([a-z_]+)/.exec(tags);
    var noise = /estimated_noise_class=(\d)/.exec(tags);
    var green = /estimated_forest_class=(\d)/.exec(tags);
    if (surface) out.push(surface[1].replace(/_/g, ' '));
    if (noise) out.push('noise ' + noise[1]);
    if (green) out.push('green ' + green[1]);
    if (/route_bicycle_/.test(tags)) out.push('bike route');
    return out;
  }

  /* BRouter's answer as stretches: its rows, each ending on a point of
     the line, joined where one is the same kind as the one before. A
     5.9 km way is some seventy rows at a rate each — the noise and the
     green change every few metres — and seventy rows are not read, so a
     stretch says the rate it averages and the least and most it took, and
     the tags of its longest row. Its price is its kilometres at their
     rates and the turns, junctions and hills in it, as ./_brouter.js adds
     them up. */
  function stretches(feature) {
    var line = feature.geometry.coordinates.map(function (c) { return [Number(c[1].toFixed(5)), Number(c[0].toFixed(5))]; });
    var rows = Array.isArray(feature.properties.messages) ? feature.properties.messages.slice(1) : [];
    var out = [];
    var from = 0;
    rows.forEach(function (row) {
      var end = [Number(row[1]) / 1e6, Number(row[0]) / 1e6];
      var to = from;
      var least = Infinity;
      for (var i = from; i < line.length; i++) {
        var off = Math.abs(line[i][0] - end[0]) + Math.abs(line[i][1] - end[1]);
        if (off < least) { least = off; to = i; }
        if (off < 2e-5) break;
      }
      var far = Number(row[3]) || 0;
      var rate = Number(row[4]) || 0;
      var tags = String(row[9] || '');
      var cost = rate * far / 1000 + (Number(row[5]) + Number(row[6]) + Number(row[7]) + Number(row[8]) || 0);
      var last = out[out.length - 1];
      var kind = what(tags);
      if (last && last.what === kind) {
        if (far > last.longest) { last.longest = far; last.tags = tags; }
        last.meters += far;
        last.cost += cost;
        last.paid += rate * far;
        last.least = Math.min(last.least, rate);
        last.most = Math.max(last.most, rate);
        last.line = last.line.concat(line.slice(from + 1, to + 1));
      } else {
        out.push({ what: kind, tags: tags, longest: far, meters: far, cost: cost, paid: rate * far, least: rate, most: rate, line: line.slice(from, to + 1) });
      }
      from = to;
    });
    out.forEach(function (s) { s.rate = s.meters ? s.paid / s.meters : s.least; });
    return { line: line, meters: Number(feature.properties['track-length']), seconds: Number(feature.properties['total-time']), stretches: out };
  }

  /* The way under these numbers: its stretches, or `busy` where brouter.de
     did not answer and `none` where its map has no way. */
  function priced(from, to, numbers) {
    var text = written(numbers);
    var id = filed[text] ? Promise.resolve(filed[text]) : fetch(BROUTER + '/profile', {
      method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: text
    }).then(function (res) { return res.ok ? res.json() : {}; }).then(function (body) {
      if (body.error || typeof body.profileid !== 'string') throw new Error('refused');
      filed[text] = body.profileid;
      return body.profileid;
    });
    return id.then(function (profile) {
      return fetch(BROUTER + '?lonlats=' + from[1] + ',' + from[0] + '|' + to[1] + ',' + to[0] +
        '&profile=' + profile + '&alternativeidx=0&format=geojson&timode=2');
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (text) {
          return { problem: /not mapped|no track|not found|position not/i.test(text) ? 'none' : 'busy' };
        });
      }
      return res.json().then(function (body) { return stretches(body.features[0]); });
    }).catch(function () {
      return { problem: 'busy' };
    });
  }

  function tier(rate) { return TIERS[rate <= CHEAP ? 0 : rate <= DEAR ? 1 : 2]; }

  function thousands(n) { return Math.round(n).toLocaleString('en-GB'); }

  /* What a trip's `tune` says, in a line: for the rows and the commit. */
  function tuned(tune) {
    var said = [];
    var numbers = tune.numbers || {};
    var n = Object.keys(numbers).length;
    if (n) said.push(n + (n === 1 ? ' number' : ' numbers') + ' set otherwise (' + Object.keys(numbers).map(function (id) { return id + ' ' + numbers[id]; }).join(', ') + ')');
    var m = (tune.marks || []).length;
    if (m) said.push(m + (m === 1 ? ' stretch' : ' stretches') + ' marked');
    return said.join(' and ');
  }

  /* Into the priced view, from a trip tried or pinned. */
  function pricing(from, to, id, came) {
    var trip = id ? current().filter(function (t) { return t.id === id; })[0] : null;
    show({ kind: 'pricing', from: from, to: to, id: id || '', came: came, asking: true });
    var asked = view;
    readRules().then(function () {
      if (view !== asked) return;
      var start = Object.assign({}, rules.start, trip && trip.tune && trip.tune.numbers ? trip.tune.numbers : {});
      asked.numbers = start;
      asked.marks = trip && trip.tune && trip.tune.marks ? trip.tune.marks.slice() : [];
      reprice();
    }, function () {
      if (view !== asked) return;
      asked.asking = false;
      asked.problem = 'rules';
      paint();
    });
  }

  function reprice() {
    var asked = view;
    var numbers = Object.assign({}, asked.numbers);
    asked.asking = true;
    asked.problem = '';
    asked.picked = -1;
    paint();
    priced(asked.from, asked.to, numbers).then(function (got) {
      if (view !== asked || JSON.stringify(asked.numbers) !== JSON.stringify(numbers)) return;
      asked.asking = false;
      asked.problem = got.problem || '';
      asked.found = got.problem ? null : got;
      paint();
    });
  }

  /* What the owner keeps of the view on the trip, as a `wrong` with words
     of their own or AS_PRICED — or, with nothing set otherwise, nothing. */
  function keepTune(trip, tune) {
    var pending = kept.changes[trip.id];
    change(trip.id, pending && pending.op === 'pin'
      ? { op: 'pin', trip: Object.assign({}, pending.trip, { wrong: trip.wrong || AS_PRICED, said: trip.said || today(), tune: tune || undefined, confirmed: undefined }) }
      : { op: 'wrong', wrong: trip.wrong || AS_PRICED, on: trip.said || today(), should: trip.should, tune: tune || undefined });
  }

  /* A `tune` out of the numbers set otherwise and the marks, or null. */
  function tuneOf(numbers, marks) {
    var tune = {};
    if (numbers) tune.numbers = numbers;
    if (marks.length) tune.marks = marks;
    return numbers || marks.length ? tune : null;
  }

  function markAt(marks, s) {
    var mid = s.line[Math.floor(s.line.length / 2)];
    for (var i = 0; i < marks.length; i++) {
      if (marks[i].at[0] === mid[0] && marks[i].at[1] === mid[1]) return i;
    }
    return -1;
  }

  function paintPricing() {
    var v = view;
    var trip = v.id ? current().filter(function (t) { return t.id === v.id; })[0] : null;
    var given = trip ? (trip.ways ? trip.ways.map(fromPin) : (seen[trip.id] || [])) : (v.came.ways || []);
    if (given.length) L.polyline(given[0].line, { color: PINNED, weight: 3, opacity: 0.5, dashArray: '5 7', interactive: false }).addTo(drawn);
    var found = v.found && !v.asking ? v.found : null;
    if (found) {
      found.stretches.forEach(function (s, i) {
        var picked = i === v.picked;
        var line = L.polyline(s.line, { color: tier(s.rate), weight: picked ? 11 : 6, opacity: v.picked < 0 || picked ? 0.95 : 0.4, lineCap: 'round', lineJoin: 'round' }).addTo(drawn);
        line.on('click', function () { v.picked = picked ? -1 : i; paint(); });
      });
    }
    pin(v.from, 'A', false);
    pin(v.to, 'B', true);
    if (!v.fitted && (found || v.problem)) {
      v.fitted = true;
      map.fitBounds((found ? found.line : []).concat(given.length ? given[0].line : [], [v.from, v.to]), { padding: [26, 26], maxZoom: 17 });
    }
    under.appendChild(key([[TIERS[0], 'cheap'], [TIERS[1], 'in between'], [TIERS[2], 'dear'], [PINNED, 'the way a rider is given']]));

    var kids = [
      back(trip ? 'Back to the trip' : 'Back to the ways', function () { show(v.came); }),
      el('p', { className: 'eyebrow', textContent: trip ? trip.name : 'A trip tried' }),
      el('h2', { className: 'ways-name', textContent: 'Stretches, priced' }),
      el('p', { className: 'ways-why', textContent: 'BRouter’s first way under the bike rules, and what each stretch of it costs a kilometre: 1,000 is a good cycleway. The streets kept off, the walls and the doors are not in it, so near one of those it can differ from the way a rider is given.' })
    ];
    if (v.problem === 'rules') {
      kids.push(el('p', { className: 'ac-err', textContent: 'The bike rules could not be read. Try again in a minute.' }));
      panel(kids);
      return;
    }
    kids.push(v.asking ? state('', 'Asking BRouter…')
      : v.problem === 'none' ? state('no', 'BRouter’s map has no way between those two points')
        : v.problem ? state('no', 'BRouter did not answer. It takes about four questions a minute: wait a little and move a number again.')
          : state('yes', size(found) + ' · price ' + thousands(found.stretches.reduce(function (sum, s) { return sum + s.cost; }, 0)) +
            (otherwise(v.numbers) ? ' under your numbers' : ' under the rules as they are')));

    if (found && v.picked >= 0) kids.push(stretchPanel(trip, found.stretches[v.picked]));
    if (found) kids.push(stretchList(found.stretches, v.marks));
    kids.push(numbersPanel(trip));
    kids.push(el('p', { className: 'ways-why', textContent: trip
      ? 'Nothing here changes what riders get. What you keep goes with the trip, on this phone until you press Save, for whoever changes the rules next.'
      : 'Nothing here changes what riders get. Pin the trip to keep numbers or marks on it.' }));
    panel(kids);
  }

  function stretchList(list, marks) {
    return el('ol', { className: 'ways-stretches' }, list.map(function (s, i) {
      var mark = markAt(marks, s);
      var button = el('button', { type: 'button', className: 'ways-stretch' + (i === view.picked ? ' is-on' : '') }, [
        el('span', { className: 'ways-tier' }),
        el('span', { className: 'ways-what' }, [
          el('strong', { textContent: s.what }),
          el('small', { textContent: about(s.tags).concat([Math.round(s.meters) + ' m'], mark >= 0 ? [MARKS[marks[mark].ask].toLowerCase()] : []).join(' · ') })
        ]),
        el('span', { className: 'ways-price' }, [thousands(s.cost), el('small', { textContent: thousands(s.rate) + '/km' })])
      ]);
      button.firstChild.style.background = tier(s.rate);
      button.addEventListener('click', function () {
        view.picked = i === view.picked ? -1 : i;
        paint();
        document.getElementById('ways-map').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return el('li', {}, [button]);
    }));
  }

  function stretchPanel(trip, s) {
    var v = view;
    var at = markAt(v.marks, s);
    var kids = [
      el('p', { className: 'ways-head', textContent: 'Stretch ' + (v.picked + 1) + ' of ' + v.found.stretches.length }),
      el('p', { className: 'ways-size', textContent: s.what + ' · ' + Math.round(s.meters) + ' m · ' + thousands(s.rate) + ' a km' +
        (s.least === s.most ? '' : ', ' + thousands(s.least) + ' to ' + thousands(s.most)) }),
      el('p', { className: 'ways-tags', textContent: (s.least === s.most ? '' : 'Its longest part: ') + s.tags.replace(/(^| )reversedirection=yes/, '') })
    ];
    if (!trip) {
      kids.push(el('p', { className: 'ways-why', textContent: 'Pin the trip to mark a stretch.' }));
      return el('div', { className: 'ways-picked' }, kids);
    }
    var set = function (ask) {
      var mid = s.line[Math.floor(s.line.length / 2)];
      if (at >= 0) v.marks.splice(at, 1);
      if (ask) v.marks.push({ at: mid, meters: Math.round(s.meters), what: s.what, ask: ask });
      /* A mark keeps the numbers kept before, not those being tried. */
      keepTune(trip, tuneOf(trip.tune && trip.tune.numbers, v.marks));
      paint();
    };
    var list = Object.keys(MARKS).filter(function (ask) { return at < 0 || v.marks[at].ask !== ask; }).map(function (ask) {
      return row(MARKS[ask], 'Kept with the trip, for whoever changes the rules next', function () { set(ask); });
    });
    if (at >= 0) list.unshift(row('Take the mark off', 'Marked: ' + MARKS[v.marks[at].ask].toLowerCase(), function () { set(null); }));
    kids.push(choices(list));
    return el('div', { className: 'ways-picked' }, kids);
  }

  function numbersPanel(trip) {
    var v = view;
    var kids = [el('p', { className: 'ways-head', textContent: 'The numbers' })];
    if (!v.numbers) return el('div', {}, kids);
    KNOBS.forEach(function (knob) {
      if (!(knob.id in rules.start)) return;
      var value = v.numbers[knob.id];
      var shown = el('span', { className: 'ways-value' });
      var label = function (n) {
        shown.textContent = (knob.scales ? '×' : '') + trim(n) + (n === rules.start[knob.id] ? '' : '  (was ' + (knob.scales ? '×' : '') + trim(rules.start[knob.id]) + ')');
      };
      label(value);
      var input = el('input', { type: 'range', min: knob.min, max: knob.max, step: knob.step, disabled: v.asking, 'aria-label': knob.name });
      input.value = value;
      input.addEventListener('input', function () { label(Number(input.value)); });
      input.addEventListener('change', function () {
        v.numbers[knob.id] = Number(input.value);
        reprice();
      });
      kids.push(el('label', { className: 'ways-knob' }, [
        el('span', { className: 'ways-knob-name' }, [el('strong', { textContent: knob.name }), shown]),
        input,
        el('small', { textContent: knob.why })
      ]));
    });
    var changed = otherwise(v.numbers);
    var reset = el('button', { className: 'chip', type: 'button', textContent: 'The rules as they are', disabled: v.asking || !changed });
    reset.addEventListener('click', function () { v.numbers = Object.assign({}, rules.start); reprice(); });
    var tools = [reset];
    if (trip) {
      var held = JSON.stringify((trip.tune && trip.tune.numbers) || null) === JSON.stringify(changed);
      var keep = el('button', { className: 'chip', type: 'button', textContent: held ? 'Numbers kept' : 'Keep these numbers', disabled: v.asking || held });
      keep.addEventListener('click', function () { keepTune(trip, tuneOf(changed, v.marks)); paint(); });
      tools.push(keep);
    }
    kids.push(el('div', { className: 'ways-tools' }, tools));
    return el('div', {}, kids);
  }

  /* ---------------------------------------------------------------- the list */

  function paintList() {
    var count = document.getElementById('ways-count');
    var box = document.getElementById('ways-list');
    clear(box);
    if (!trips) {
      count.textContent = 'The pinned trips could not be read. Trying a trip still works.';
      return;
    }
    var list = current();
    var rank = function (t) { return t.dropped ? 4 : t.wrong ? (t.fixed ? 0 : 1) : t.confirmed ? 3 : 2; };
    var of = function (n) { return list.filter(function (t) { return rank(t) === n; }).length; };
    count.textContent = list.length - of(4) + ' trips. ' + (of(0) + of(1)) + ' you said are wrong' +
      (of(0) ? ' (' + of(0) + ' changed since, to look at again)' : '') + ', ' + of(2) + ' not looked at yet, ' + of(3) + ' confirmed.';
    list.map(function (t, i) { return [t, i]; })
      .sort(function (a, b) { return rank(a[0]) - rank(b[0]) || a[1] - b[1]; })
      .forEach(function (pair) {
        var trip = pair[0];
        var why = standing(trip)[1] + (trip.wrong ? ': ' + trip.wrong : '') +
          (trip.ways ? ' · ' + size(trip.ways[0]) + (trip.ways.length > 1 ? ' · ' + trip.ways.length + ' ways' : '') : '') +
          (trip.mark === 'unsaved' ? ' · not saved yet' : trip.mark === 'landing' ? ' · saved, landing' : '');
        var item = row(trip.name, why, function () {
          note = null;
          show({ kind: 'trip', id: trip.id });
          document.getElementById('ways-map').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        if (trip.wrong) item.querySelector('.menu-why').className += ' is-wrong';
        box.appendChild(item);
      });
  }

  /* ---------------------------------------------------------------- saving */

  function paintSave() {
    var n = Object.keys(kept.changes).length;
    document.getElementById('ways-save').hidden = !n;
    document.getElementById('ways-unsaved').textContent = n + (n === 1 ? ' change' : ' changes') + ' on this phone, not saved yet.';
  }

  function b64ToText(b64) {
    var raw = atob(String(b64).replace(/\s+/g, ''));
    var bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function gh(path, init) {
    var opts = init || {};
    opts.headers = { 'Content-Type': 'application/json' };
    opts.cache = 'no-store';
    return fetch(API + path, opts).then(function (res) {
      if (res.status === 503) throw new Error('the site has no token to write with');
      if (!res.ok) {
        return res.json().catch(function () { return {}; }).then(function (err) {
          throw new Error('GitHub said ' + res.status + (err.message ? ': ' + err.message : ''));
        });
      }
      return res.json();
    }, function () {
      throw new Error('the site could not be reached');
    });
  }

  /* The file as it is kept: format() in tools/routecheck.mjs, which writes
     the same file — one trip a block and one way a line. */
  function format(list) {
    return '[\n' + list.map(function (trip) {
      var lines = KEYS.filter(function (k) { return k !== 'ways' && trip[k] !== undefined; })
        .map(function (k) { return '    ' + JSON.stringify(k) + ': ' + JSON.stringify(trip[k]); });
      if (trip.ways) {
        lines.push('    "ways": [\n' + trip.ways.map(function (w) { return '      ' + JSON.stringify(w); }).join(',\n') + '\n    ]');
      }
      return '  {\n' + lines.join(',\n') + '\n  }';
    }).join(',\n') + '\n]\n';
  }

  /* The commit's words, in the repository's voice: what the owner said of
     which trip. */
  function message(changes, names) {
    var ids = Object.keys(changes);
    var said = ids.map(function (id) {
      var c = changes[id];
      var name = names[id] || id;
      if (c.op === 'drop') return name + ' is taken out.';
      if (c.op === 'wrong') {
        return name + ' is wrong: "' + c.wrong + '"' + (c.should ? ', with the way it should go drawn' : '') +
          (c.tune ? ', with ' + tuned(c.tune) : '') + (c.should || c.tune ? '.' : '');
      }
      if (c.op === 'fresh') return name + ' is pinned again as the live site answers it, and confirmed.';
      if (c.op === 'confirm') return name + ' is confirmed.';
      return name + ' is pinned' + (c.trip.confirmed ? ', and confirmed.' : c.trip.wrong ? ', and wrong: "' + c.trip.wrong + '"' : '.');
    });
    return 'The owner looks at ' + (ids.length === 1 ? 'a bike trip' : ids.length + ' bike trips') + ' on /admin/ways\n\n' +
      said.join('\n') + '\n\nSaid on the page and written by it. A trip it pinned is recorded, and its\n' +
      'ways pinned, by tools/routecheck.mjs when this lands.';
  }

  /* Every change on the phone as one commit on a branch of its own, which
     the land job puts on the live one — HOW A SAVE IS WRITTEN above. */
  function save() {
    var go = document.getElementById('ways-go');
    var changes = kept.changes;
    var base;
    go.disabled = true;
    go.textContent = 'Saving…';
    gh('').then(function (repo) {
      return gh('/git/ref/heads/' + repo.default_branch);
    }).then(function (ref) {
      base = ref.object.sha;
      return Promise.all([gh('/contents/' + FILE + '?ref=' + base), gh('/git/commits/' + base)]);
    }).then(function (got) {
      var list = JSON.parse(b64ToText(got[0].content));
      var names = {};
      list.forEach(function (t) { names[t.id] = t.name; });
      var tree = [];
      Object.keys(changes).forEach(function (id) {
        var c = changes[id];
        if (c.op === 'pin') {
          if (names[id]) throw new Error('there is already a trip called ' + id);
          names[id] = c.trip.name;
        }
        /* A trip taken out takes its recording with it, or the check fails
           on a recording with no trip. */
        if (c.op === 'drop' && names[id]) tree.push({ path: RECORDINGS + id + '.json.gz', mode: '100644', type: 'blob', sha: null });
        lay(list, id, c);
      });
      tree.push({ path: FILE, mode: '100644', type: 'blob', content: format(list) });
      return gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: got[1].tree.sha, tree: tree }) })
        .then(function (made) {
          return gh('/git/commits', { method: 'POST', body: JSON.stringify({ message: message(changes, names), tree: made.sha, parents: [base] }) });
        });
    }).then(function (commit) {
      var stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
      return gh('/git/refs', { method: 'POST', body: JSON.stringify({ ref: 'refs/heads/admin/ways-' + stamp, sha: commit.sha }) });
    }).then(function () {
      kept = { changes: {}, sent: { at: Date.now(), changes: Object.assign({}, kept.sent ? kept.sent.changes : {}, changes) } };
      remember();
      note = { text: 'Saved. The page catches up in a minute or two, once the checks have run.' };
    }, function (err) {
      var n = Object.keys(changes).length;
      note = { bad: true, text: 'Not saved: ' + err.message + '. Your ' + n + (n === 1 ? ' change is' : ' changes are') + ' still on this phone.' };
    }).then(function () {
      go.disabled = false;
      go.textContent = 'Save';
      paint();
      under.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  /* ------------------------------------------------------------------ boot */

  function boot() {
    if (!window.L || !window.TTBBasemap) {
      clear(under);
      under.appendChild(el('p', { className: 'ac-err', textContent: 'The map could not be loaded.' }));
      return;
    }
    recall();
    map = L.map('ways-map', { zoomControl: false }).setView(CENTRE, ZOOM);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    window.TTBBasemap.layer(L, { dark: false }).addTo(map);
    drawn = L.layerGroup().addTo(map);
    map.on('click', function (e) {
      if (view.kind === 'idle') show({ kind: 'start', from: round(e.latlng) });
      else if (view.kind === 'start') tried(view.from, round(e.latlng));
      else if (view.kind === 'drawing') {
        var at = round(e.latlng);
        view.taps.push(at);
        place(current().filter(function (t) { return t.id === view.id; })[0], at);
      }
    });
    document.getElementById('ways-go').addEventListener('click', save);

    Promise.all([
      getJson('/' + FILE).catch(function () { return null; }),
      getJson('/data/doors.json').catch(function () { return []; })
    ]).then(function (got) {
      trips = Array.isArray(got[0]) ? got[0] : null;
      doors = (Array.isArray(got[1]) ? got[1] : []).filter(function (d) { return d && Array.isArray(d.line) && d.line.length > 1; });
      /* A save that has landed, or been waited for long enough, is the file's
         to say from here on. */
      if (kept.sent) {
        var waiting = {};
        Object.keys(kept.sent.changes).forEach(function (id) {
          if (!landed(id, kept.sent.changes[id])) waiting[id] = kept.sent.changes[id];
        });
        kept.sent = Object.keys(waiting).length && Date.now() - kept.sent.at < LANDING ? { at: kept.sent.at, changes: waiting } : null;
        remember();
      }
      var asked = location.hash.slice(1);
      show(asked && current().some(function (t) { return t.id === asked; }) ? { kind: 'trip', id: asked } : { kind: 'idle' });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
