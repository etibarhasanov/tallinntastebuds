/* Tallinn Tastebuds — /admin/crashes, what Cloudflare saw go wrong.
 *
 * The account moved to Cloudflare's free plan on 2026-12-02, where a request
 * gets ten milliseconds of CPU and may be stopped past it (error 1102). Such
 * a request cannot write anything down, so the only count of them is
 * Cloudflare's, and functions/api/admin/crashes.js reads it — the header
 * there is the reasoning, and what the page needs set up first.
 *
 * Two cards: the last 24 hours as four figures — crashes, how many of them
 * were stopped for CPU, CPU at the median and at the 99th percentile — and
 * the last seven UTC days as a table, a day with any crash in red, with a
 * line under it saying what each such day's were. And three states that are
 * not numbers: the token not added yet, Cloudflare refusing or failing, and
 * the wait for it. It borrows /admin/visitors' figures and tables out of
 * assets/stats.css, and its own few rules from the end of that file.
 *
 * In English alone, as /admin/doors and /admin/ways are. Plain browser
 * JavaScript, one IIFE, ES5, the same as every file in assets/.
 */
(function () {
  'use strict';

  var API = '/api/admin/crashes';

  /* The Free plan's CPU a request, the line the figures are read against. */
  var FREE_MS = 10;

  var STYLES = ['red', 'green', 'blue', 'plum'];
  var DEFAULT_STYLE = 'red';
  var STYLE_KEY = 'ttb.style';

  var main = null;

  function el(tag, props, kids) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'className') node.className = v;
      else if (k === 'textContent') node.textContent = v;
      else node.setAttribute(k, String(v));
    });
    (kids || []).forEach(function (kid) {
      if (kid === null || kid === undefined || kid === false) return;
      node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    });
    return node;
  }

  function num(n) {
    try { return new Intl.NumberFormat('en-GB').format(n); } catch (e) { return String(n); }
  }

  function ms(n) {
    return n === null || n === undefined ? '–' : num(n) + ' ms';
  }

  /* A UTC day as Wed 2 Dec. */
  function dayLabel(day) {
    try {
      return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
        .format(new Date(day + 'T00:00:00Z'));
    } catch (e) {
      return day;
    }
  }

  function card(title, kids) {
    return el('section', { className: 'card lists-card' }, [el('h2', { className: 'lists-title', textContent: title })].concat(kids));
  }

  function lead(text) {
    return el('p', { className: 'stats-lead', textContent: text });
  }

  function note(text) {
    return el('p', { className: 'ins-note', textContent: text });
  }

  function figure(label, value, under, bad) {
    return el('div', { className: 'ins-kpi' }, [
      el('dt', { className: 'eyebrow', textContent: label }),
      el('dd', null, [
        el('div', { className: 'ins-kpi-n' + (bad ? ' crash-bad' : ''), textContent: value }),
        under ? el('div', { className: 'ins-kpi-was', textContent: under }) : null
      ])
    ]);
  }

  /* What a day's or the 24 hours' crashes were, in words, or nothing. */
  function what(row) {
    var parts = [];
    if (row.cpu) parts.push(num(row.cpu) + ' stopped for CPU or memory');
    if (row.threw) parts.push(num(row.threw) + ' threw');
    if (row.other) parts.push(num(row.other) + ' Cloudflare’s own error');
    return parts.join(', ');
  }

  function lastDay(d) {
    var row = d.day;
    return card('Last 24 hours', [
      el('dl', { className: 'ins-kpis vis-kpis vis-kpis-2' }, [
        figure('Crashes', num(row.crashes), 'of ' + num(row.requests) + ' requests', row.crashes > 0),
        figure('Stopped for CPU', num(row.cpu), 'error 1102', row.cpu > 0),
        figure('CPU, median', ms(row.p50), 'Free plan line: ' + FREE_MS + ' ms', false),
        figure('CPU, p99', ms(row.p99), 'the slowest 1 in 100', false)
      ]),
      row.crashes ? note(what(row) + '.') : null
    ]);
  }

  function week(d) {
    var table = el('div', { className: 'ins-table crash-table', role: 'table', 'aria-label': 'The last 7 days' }, [
      el('div', { className: 'ins-row ins-head', role: 'row' }, [
        el('span', { role: 'columnheader' }),
        el('span', { role: 'columnheader', textContent: 'Requests' }),
        el('span', { role: 'columnheader', textContent: 'Crashes' }),
        el('span', { role: 'columnheader', textContent: 'CPU p50 / p99' })
      ])
    ]);
    var bad = [];
    d.days.forEach(function (row) {
      if (row.crashes) bad.push(dayLabel(row.day) + ': ' + what(row) + '.');
      table.appendChild(el('div', { className: 'ins-row', role: 'row' }, [
        el('span', { className: 'stats-name', role: 'cell', textContent: dayLabel(row.day) }),
        el('span', { className: 'stats-n', role: 'cell', textContent: num(row.requests) }),
        el('span', { className: 'stats-n' + (row.crashes ? ' crash-bad' : ''), role: 'cell', textContent: num(row.crashes) }),
        el('span', { className: 'stats-n', role: 'cell',
          textContent: row.p50 === null ? '–' : num(row.p50) + ' / ' + num(row.p99) })
      ]));
    });
    return card('Last 7 days', [
      table,
      note('CPU in milliseconds, days in UTC. A crash is a request Cloudflare stopped for CPU or memory (1102) or one whose code threw (1101).' +
        (bad.length ? ' ' + bad.join(' ') : '')),
      d.whole ? note('Counted for the whole account, since no script in it is named after the site: ' +
        (d.scripts.length ? d.scripts.join(', ') : 'none seen') + '.') : null,
      d.asOf ? note('Asked at ' + new Date(d.asOf).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Tallinn' }) +
        ', Tallinn time. Kept five minutes.') : null
    ]);
  }

  function draw(kids) {
    while (main.firstChild) main.removeChild(main.firstChild);
    kids.forEach(function (kid) { main.appendChild(kid); });
  }

  function render(d) {
    if (d && d.ready) return draw([lastDay(d), week(d)]);
    if (d && d.why === 'no-token') {
      return draw([card('Not connected yet', [
        lead('This page reads Cloudflare’s analytics with a read-only token, and the Pages project has none. Under Workers & Pages → tallinntastebuds → Settings → Variables and secrets, add CF_ANALYTICS_TOKEN as a secret — a token with Account Analytics: Read — and check that CF_ACCOUNT_ID is in wrangler.toml under [env.production.vars], then open this page again.')
      ])]);
    }
    draw([card('Cloudflare didn’t answer', [
      lead('The numbers could not be read just now. Nothing on the site is affected. Try again in a minute.'),
      d && d.said ? note('Cloudflare said: ' + d.said) : null
    ])]);
  }

  function applyStyle() {
    var stored = null;
    try { stored = window.localStorage.getItem(STYLE_KEY); } catch (e) { stored = null; }
    document.documentElement.setAttribute('data-style', STYLES.indexOf(stored) !== -1 ? stored : DEFAULT_STYLE);
  }

  function boot() {
    main = document.getElementById('main');
    applyStyle();
    fetch(API, { headers: { accept: 'application/json' } })
      .then(function (res) { return res.json(); })
      .catch(function () { return null; })
      .then(render);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
