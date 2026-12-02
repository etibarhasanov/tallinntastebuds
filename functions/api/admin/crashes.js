/**
 * Tallinn Tastebuds — /api/admin/crashes, what Cloudflare saw go wrong.
 *
 *   GET               the last 24 hours and the last seven UTC days of the
 *                     site's Functions: requests, crashes, how many of those
 *                     were stopped for CPU, and CPU at the median and the
 *                     99th percentile. What /admin/crashes draws.
 *
 * WHY THE NUMBERS ARE CLOUDFLARE'S AND NOT THE SITE'S OWN
 *
 * On 2026-12-02 the account went from the $5 plan to the free one, whose
 * line is ten milliseconds of CPU a request where the paid plan's was thirty
 * seconds, and `node tools/cpuperf.mjs` had just measured /api/v1/ask and a
 * search on /api/v1/find over it. A request the runtime stops for its CPU
 * (error 1102) is stopped before it can write anything, so no counter in
 * this repository can ever see one. Cloudflare counts every invocation by how
 * it ended, and its GraphQL Analytics API answers that per day:
 * `pagesFunctionsInvocationsAdaptiveGroups`, grouped by `status` —
 * `success`, `clientDisconnected`, `scriptThrewException` (1101),
 * `exceededResources` (1102 and 1027) and `internalError`. A crash here is
 * the last three; a visitor who closed the tab is not one.
 *
 * WHAT IT NEEDS, WHICH ONLY THE OWNER CAN GIVE IT
 *
 * Two settings, in production: CF_ANALYTICS_TOKEN, a secret on the Pages
 * project set in the dashboard, an API token with Account Analytics: Read and
 * nothing else; and CF_ACCOUNT_ID, the account it reads, in wrangler.toml's
 * [env.production.vars] — the file is the project's source of truth, so the
 * dashboard will not take a plain variable, only a secret. Without both the answer
 * is `ready: false, why: 'no-token'` and the page says how to add them. A
 * refusal or an error from Cloudflare is `why: 'cloudflare'` with its own
 * words in `said`, which only the owner reads, so the page can say what went
 * wrong rather than that something did.
 *
 * WHICH OF THE ACCOUNT'S SCRIPTS IS THIS SITE
 *
 * The dataset is the whole account's, every Pages project in it, and names
 * each by `scriptName`. The rows whose name holds PROJECT are this site's;
 * where none does — the dataset's names are Cloudflare's, and were not seen
 * before this was written — every row is counted, `whole: true` says so, and
 * `scripts` lists the names seen so the page can show which.
 *
 * WHAT IT COSTS
 *
 * No row of the database. One GraphQL request per open, the four questions
 * below in it, and the answer kept five minutes in the colo, so reloading
 * the page does not ask again. Cloudflare's limit on that API is in the
 * hundreds of requests per five minutes. The browser is told `private,
 * no-store` whatever the colo holds, and functions/_middleware.js answers
 * anybody but the owner 403 before this file is reached.
 *
 * In English alone, as /admin/doors and /admin/ways are: the page is the
 * owner's tool, and its words are in the markup and assets/crashes.js.
 */

import { json, privately } from '../_lib.js';

const GRAPHQL = 'https://api.cloudflare.com/client/v4/graphql';

/* The Pages project, as it appears inside the dataset's script names. */
const PROJECT = 'tallinntastebuds';

/* The endings that are the site's fault. */
const CRASHES = ['scriptThrewException', 'exceededResources', 'internalError'];

const DAYS = 7;

/* Five minutes in the colo: the page is read to see whether something is
   going wrong now, so a day's cache, as the counts' pages keep, would hide
   exactly what it is for. */
const TTL = 300;

/* Move on when the answer's shape moves, so a colo's copy of the old one is
   not handed to the page that came with the deploy. */
const SHAPE = '1';

/* The days with CPU, the days' endings, and the same two for the last 24
   hours. Each grouped by scriptName as well, to pick this site's out. The
   quantiles are in microseconds. */
const QUERY = `query Crashes($account: string!, $since: Date!, $from: Time!, $to: Time!) {
  viewer {
    accounts(filter: { accountTag: $account }) {
      days: pagesFunctionsInvocationsAdaptiveGroups(limit: 1000, filter: { date_geq: $since }) {
        sum { requests }
        quantiles { cpuTimeP50 cpuTimeP99 }
        dimensions { date scriptName }
      }
      dayEnds: pagesFunctionsInvocationsAdaptiveGroups(limit: 1000, filter: { date_geq: $since, status_neq: "success" }) {
        sum { requests }
        dimensions { date scriptName status }
      }
      last: pagesFunctionsInvocationsAdaptiveGroups(limit: 100, filter: { datetime_geq: $from, datetime_leq: $to }) {
        sum { requests }
        quantiles { cpuTimeP50 cpuTimeP99 }
        dimensions { scriptName }
      }
      lastEnds: pagesFunctionsInvocationsAdaptiveGroups(limit: 100, filter: { datetime_geq: $from, datetime_leq: $to, status_neq: "success" }) {
        sum { requests }
        dimensions { scriptName status }
      }
    }
  }
}`;

export async function onRequestGet(context) {
  const { request, env } = context;

  /* Trimmed, because a token pasted into the dashboard can carry the space
     or the line break it was copied with, and Cloudflare answers that with
     the same "Authentication error" as a wrong token — the first open after
     landing, on 2026-12-02, was that error. */
  const token = String(env.CF_ANALYTICS_TOKEN || '').trim();
  const accountId = String(env.CF_ACCOUNT_ID || '').trim();
  if (!token || !accountId) {
    return json({ ready: false, why: 'no-token' }, 200);
  }

  const cache = caches.default;
  const key = new Request(new URL('/api/admin/crashes?shape=' + SHAPE, request.url).toString());
  const hit = await cache.match(key);
  if (hit) return privately(hit);

  const now = new Date();
  const since = new Date(now.getTime() - (DAYS - 1) * 86400000).toISOString().slice(0, 10);
  let out;
  try {
    const res = await fetch(GRAPHQL, {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + token,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        query: QUERY,
        variables: {
          account: accountId,
          since: since,
          from: new Date(now.getTime() - 86400000).toISOString(),
          to: now.toISOString()
        }
      })
    });
    out = await res.json().catch(() => null);
    if (!res.ok || !out || (out.errors && out.errors.length) || !out.data) {
      return json({ ready: false, why: 'cloudflare', said: said(res.status, out) }, 200);
    }
  } catch (err) {
    return json({ ready: false, why: 'cloudflare', said: String(err && err.message || err) }, 200);
  }

  const account = (out.data.viewer && out.data.viewer.accounts && out.data.viewer.accounts[0]) || {};
  const answer = shape(account, now, since);
  const res = json(answer, 200, TTL);
  context.waitUntil(cache.put(key, res.clone()));
  return privately(res);
}

/* Cloudflare's own words for what went wrong, short enough for a card. */
function said(status, out) {
  const first = out && out.errors && out.errors[0];
  return (first && first.message ? first.message : 'HTTP ' + status).slice(0, 300);
}

/* The four lists into the page's two blocks. */
function shape(account, now, since) {
  const groups = ['days', 'dayEnds', 'last', 'lastEnds'].map((k) => account[k] || []);
  const scripts = [...new Set(groups.flat().map((g) => g.dimensions.scriptName).filter(Boolean))].sort();
  const ours = scripts.filter((s) => s.toLowerCase().includes(PROJECT));
  const whole = ours.length === 0;
  const mine = (g) => whole || ours.includes(g.dimensions.scriptName);
  const [days, dayEnds, last, lastEnds] = groups.map((list) => list.filter(mine));

  const byDay = new Map();
  for (let at = new Date(since + 'T00:00:00Z'); at <= now; at = new Date(at.getTime() + 86400000)) {
    const day = at.toISOString().slice(0, 10);
    byDay.set(day, { day: day, requests: 0, crashes: 0, cpu: 0, threw: 0, other: 0, p50: null, p99: null });
  }
  for (const g of days) {
    const row = byDay.get(g.dimensions.date);
    if (row) add(row, g);
  }
  for (const g of dayEnds) {
    const row = byDay.get(g.dimensions.date);
    if (row) ended(row, g);
  }

  const day = { requests: 0, crashes: 0, cpu: 0, threw: 0, other: 0, p50: null, p99: null };
  for (const g of last) add(day, g);
  for (const g of lastEnds) ended(day, g);

  return {
    ready: true,
    asOf: now.toISOString(),
    whole: whole,
    scripts: whole ? scripts : ours,
    day: finish(day),
    days: [...byDay.values()].reverse().map(finish)
  };
}

/* Requests summed; the quantiles of more than one script weighted by each
   one's requests, which is near enough for a page that asks whether the line
   is being crossed — where there is one script it is exact. */
function add(row, g) {
  const n = g.sum.requests || 0;
  const q = g.quantiles || {};
  row.w50 = (row.w50 || 0) + (q.cpuTimeP50 || 0) * n;
  row.w99 = (row.w99 || 0) + (q.cpuTimeP99 || 0) * n;
  row.requests += n;
}

function ended(row, g) {
  const n = g.sum.requests || 0;
  const status = g.dimensions.status;
  if (!CRASHES.includes(status)) return;
  row.crashes += n;
  if (status === 'exceededResources') row.cpu += n;
  else if (status === 'scriptThrewException') row.threw += n;
  else row.other += n;
}

/* Microseconds to milliseconds, one decimal. */
function finish(row) {
  const ms = (w) => (row.requests ? Math.round(w / row.requests / 100) / 10 : null);
  const out = { ...row, p50: ms(row.w50 || 0), p99: ms(row.w99 || 0) };
  delete out.w50;
  delete out.w99;
  return out;
}
