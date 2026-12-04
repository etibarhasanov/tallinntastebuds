/**
 * Tallinn Tastebuds — /list/<id>, the address a list is shared at.
 *
 * The whole point of a list is that somebody sends it to somebody else. So
 * this route exists to make the thing that arrives in a message worth opening:
 *
 *   the tab says      "Top ten burgers"          and not "Lists | Tallinn Tastebuds"
 *   the unfurl says   the title, the byline, the line under it
 *   the page draws    with the list already in it, no second request
 *
 * None of that is possible from a static file. A static page has one title in
 * its head, and the crawler that builds the little card in WhatsApp or
 * Instagram does not run the script that would change it. So this Function
 * serves the page instead: it fetches lists.html out of the deployment, swaps
 * the block between the <!--PAGE-HEAD--> markers for that list's own tags, and
 * seeds the list into the document.
 *
 * It is still lists.html. There is one page and one stylesheet and one script,
 * and this hands back the same file with a different head — rather than a
 * second copy of the markup that would go stale the first time the other one
 * changed.
 *
 * WHAT HAPPENS WHEN IT CANNOT
 *
 * Every failure ends the same way: the untouched page, and the script fetches
 * the list over /api/v1/me/lists like it would have anyway. No database bound, the
 * wrong database, an id that is not a list, somebody else's private list — all
 * of them are the plain shell, and the page says the honest thing once the
 * script has asked. This route is an improvement on the load, never a
 * requirement for it.
 *
 * INDEXED, AND WHY
 *
 * A public list is indexable. It was not, for a while, and the reasoning for
 * the change is worth keeping.
 *
 * The case against was that a list is somebody else's writing on my domain
 * and nothing moderates it. That is still true. What changed is the reading
 * of what a list is *for*: it is a page somebody wrote about restaurants in
 * this city, under their own name, and the whole point of it is that other
 * people find it. A list that travels only by the link its author remembers
 * to send is a page nobody arrives at. Somebody searching for the bakeries
 * worth the walk in Tallinn should be able to land on the list of them.
 *
 * A private list is a different object entirely and is still noindex — with
 * or without the header, since it is served only to the session that owns it
 * and a crawler is never that session. The header goes on anyway, because a
 * page's own answer should not depend on nobody having made a mistake
 * somewhere else.
 *
 * IN THE LANGUAGE OF THE ADDRESS, FOR THE SIX GOOGLE WROTE
 *
 * A list is one row with one title in whatever language its author wrote it,
 * so its page has one address and one head, and ?lang= changes what the
 * script draws around it and nothing a crawler files. Six lists are not like
 * that: the top tens tools/googlelists.mjs writes have a title, an intro and
 * a line under each place in every language the site speaks, which
 * assets/googlewords.js has always drawn in the browser. They are also the
 * pages here that answer what people type in the words they type it — the
 * top ten restaurants in Tallinn, *Tallinnan kymmenen parasta ravintolaa*,
 * *десять лучших ресторанов Таллинна* — and for as long as the head and the
 * text were English at every address, only one of those could find them.
 *
 * So for those six, and no other list, /list/<id>?lang=fi is a page: the
 * title, the description and the card in Finnish, a canonical naming that
 * address, an hreflang link to every language's and an x-default at the bare
 * English one, <html lang>, and the text for the reader that runs no script
 * in Finnish with each place linked to its Finnish address on the map —
 * googleList() in functions/_googlewords.js. The card speaks the language
 * the link carries for the reason a place's does in functions/index.js:
 * somebody who shares ?lang=fi has chosen it for the person they are
 * sending it to. The list seeded for the script stays as the database gave
 * it, because the script translates that one itself, so what a person sees
 * is what it always was. A language the site does not speak, and ?lang= on
 * anybody else's list, is the bare address and says so in its canonical.
 *
 * It reads no row more than the English page does. The language index and
 * that language's strings come out of the deployment, on a colo miss alone;
 * the copy is kept under the address with its language on it, so eleven
 * languages are eleven copies of six pages, each rendered once per colo for
 * as long as the lists mark stands.
 *
 * TWO THINGS THIS DOES NOT CHANGE
 *
 * `/lists.html` stays noindex — it is your own lists, and signed out there is
 * nothing on it. That header is in `_headers`.
 *
 * And nothing here is cached for anybody signed in, indexable or not. See
 * page() in functions/_shell.js, which is where the response itself is
 * built. For everybody else — a crawler, a stranger opening a link — a copy
 * of a public list is kept in the colo under its address, stamped with the
 * deployment and filed under the lists mark, for as long as nothing on it
 * changes and a week at the most: KEPT IN THE COLO in the same file is the
 * mechanism, and WHEN A LIST LAST CHANGED in functions/api/_lists.js is why
 * a title renamed a second ago is never the old one here. This page is the
 * one that also asks for Google's two marks, since it prints Google's hours,
 * phone and rating on every row off Google's roll, and the refresh moves
 * those without touching a list. A private list is served only to its
 * owner's session, which is never the visit a copy is kept from, so the copy
 * can only ever be of a page anybody could have opened.
 */

import { sessionUser, wrongDatabase, languageIndex, wordsIn } from '../api/_lib.js';
import { readList, LIST_ID, listsMark } from '../api/_lists.js';
/* The page out of the deployment, the head, the head swap and the seeding are
   shared with the two other routes that serve this same document —
   functions/lists/index.js with everybody's lists in it, functions/u/[name].js
   with one person's. See functions/_shell.js for why they are not written out
   three times. */
import {
  canonical, esc, head, shell, sow, rehead, fill, unscripted, EMPTY, page,
  PRIVATELY, MARKED_TTL, deployStamp, coloKey, fromColo, keepInColo, signedIn
} from '../_shell.js';
import { isGoogleList, googleList } from '../_googlewords.js';

/* The language a list's page is in with no ?lang= on its address, and the
   only one anybody's own list is served in — DEFAULT_LANG in
   functions/index.js. */
const DEFAULT_LANG = 'en';

/* The files a copy in the colo is stamped with: the page, and for one of the
   six in another language data/ui.json as well, standing for the language
   file tools/languages.mjs writes out of it — RENDERED_FROM in
   functions/index.js makes the same substitution. */
const PAGE = ['/lists.html'];
const PAGE_AND_WORDS = ['/lists.html', '/data/ui.json'];

/* A list's address in a language — &lang= for any but English, the way
   addressOf() in functions/index.js spells the map's. */
function pathOf(id, lang) {
  return '/list/' + id + (lang === DEFAULT_LANG ? '' : '?lang=' + lang);
}

/* The languages a list's page is served in, by code and sorted: every one
   the site speaks for the six Google wrote, and none for any other list —
   IN THE LANGUAGE OF THE ADDRESS in the header. None too where the index
   cannot be read, which is the English page as it always was. */
async function spoken(context, id) {
  if (!isGoogleList(id)) return [];
  try {
    return Object.keys(await languageIndex(context)).sort();
  } catch (e) {
    return [];
  }
}

/* The line under the title in a preview card. Their own if they wrote one,
   and otherwise a plain statement of what the link holds.
 *
 * English, on a site that is read in eleven languages, because this is the one
 * string here that has no reader to ask: a crawler's Accept-Language is
 * whatever its operator set, and the card it builds is shown to everybody the
 * link is forwarded to rather than to the person who fetched it. The page
 * underneath follows the reader's own language as usual. One of Google's six
 * never reaches the English here: it has an intro, in the address's language
 * by the time it is asked. */
function describe(list) {
  if (list.intro) return list.intro;
  const n = list.items.length;
  const places = n === 1 ? '1 place' : n + ' places';
  return list.by
    ? places + ' in Tallinn, picked by ' + list.by + '.'
    : places + ' in Tallinn.';
}

/* The page as text, for the reader that runs no script — see fill() in
   functions/_shell.js. The title, the line under it, whose it is, and every
   place with its street and its sentence. A place that is also on the map
   links to its own address there, in the page's language, the way the row
   does; one off Google's roll or added by hand names itself and nothing
   more. */
function prose(list, lang) {
  const inLang = lang === DEFAULT_LANG ? '' : '&lang=' + lang;
  const rows = list.items.map((item) => {
    const name = item.map
      ? '<a href="' + esc('/?spot=' + encodeURIComponent(item.mapId || item.place) + inLang) + '">' + esc(item.name) + '</a>'
      : esc(item.name);
    return '<li><h3>' + name + '</h3>' +
      (item.address ? '<address>' + esc(item.address) + '</address>' : '') +
      (item.say ? '<p>' + esc(item.say) + '</p>' : '') +
      '</li>';
  });
  return '<h1>' + esc(list.title) + '</h1>' +
    (list.intro ? '<p>' + esc(list.intro) + '</p>' : '') +
    (list.by ? '<p><a href="/u/' + esc(encodeURIComponent(list.by)) + '">' + esc(list.by) + '</a></p>' : '') +
    '<ol>' + rows.join('') + '</ol>';
}

/* The one address under /list/ that is not a list. No id can be this: every
   one is a slug, a dash and six random characters — create() in
   functions/api/lists.js. assets/lists.js names it DRAFT too. */
const DRAFT = 'new';

export async function onRequest(context) {
  const { request, env, params } = context;

  const id = String(params.id || '');
  /* The language this address is a page in — the one it names, for one of
     the six Google wrote, and English for everything else. */
  const langs = await spoken(context, id);
  const asked = new URL(request.url).searchParams.get('lang');
  const lang = langs.includes(asked) ? asked : DEFAULT_LANG;
  const self = canonical(request, pathOf(id, lang));

  /* The copy this colo holds for whoever is not signed in — see the header.
     Asked only for an id shaped like a list, so a stranger's typo is not a
     key, and only of the database this deployment should be holding; a
     stamp or a mark that cannot be read is the page served the way it was
     before any copy was kept. */
  let key = null;
  if (LIST_ID.test(id) && id !== DRAFT && !signedIn(request) && env.DB && !(await wrongDatabase(env))) {
    try {
      const [stamp, mark] = await Promise.all([
        deployStamp(context, lang === DEFAULT_LANG ? PAGE : PAGE_AND_WORDS),
        listsMark(env, true)
      ]);
      key = coloKey(self, stamp + '.' + mark);
      const hit = await fromColo(request, key, PRIVATELY);
      if (hit) return hit;
    } catch (e) {
      key = null;
    }
  }

  let html;
  try {
    html = await shell(context, '/lists.html');
  } catch (e) {
    /* The page itself is missing from the deployment, which is a broken build
       rather than a missing list. Nothing here can improve on Pages' own
       answer for it. */
    return new Response('Not found', { status: 404 });
  }

  if (!LIST_ID.test(id)) return page(html, 404);
  /* A list not made yet — Make a list opens it, empty, and the page makes it
     on Save: draftList() in assets/lists.js. Nothing to look up, nothing to
     seed, and nothing for a crawler. */
  if (id === DRAFT) return page(html, 200);
  if (!env.DB || (await wrongDatabase(env))) return page(html, 200);

  let list;
  let user;
  try {
    user = await sessionUser(request, env);
    list = await readList(context, id, user);
  } catch (e) {
    /* The database being unreachable is not this page's failure to report:
       the script will ask /api/v1/me/lists in a moment and say whatever is true
       then. */
    return page(html, 200);
  }

  /* No such list, or a private one that is not the caller's. The same answer
     for both, and a 404 with a page on it rather than a bare status: somebody
     following a link that has been deleted should land somewhere that says so
     and offers the map. */
  if (!list) return page(html, 404);

  /* The list as this address says it: Google's words in the address's
     language, anybody else's as they wrote them. Strings that cannot be read
     are the untouched page, which a crawler is told not to file — an English
     list under a Finnish canonical would be worse than none. */
  let shown = list;
  if (lang !== DEFAULT_LANG) {
    const ui = await wordsIn(context, lang);
    if (!ui.googleSay) return page(html, 200);
    shown = googleList(list, ui, lang);
    html = html.replace('<html lang="' + DEFAULT_LANG + '">', '<html lang="' + esc(lang) + '">');
  }

  /* Every language's address for this list, on every language's page, and
     the English twice — once as itself and once as where a reader of none
     of them lands. Nothing for a list that has one language. */
  const alternates = langs.length
    ? [['x-default', DEFAULT_LANG]].concat(langs.map((code) => [code, code]))
      .map(([hreflang, code]) =>
        '\n<link rel="alternate" hreflang="' + hreflang + '" href="' + esc(canonical(request, pathOf(id, code))) + '">')
    : [];

  html = rehead(html, head({
    title: shown.title,
    description: describe(shown),
    /* A public list is indexed, so it has to say which address it is: the
       same page answers at the live domain and at every preview deployment,
       and a crawler that found two copies would have to pick one. */
    url: self,
    type: 'article'
  }) + alternates.join(''));

  /* The list, into the document, so the page draws on the first paint instead
     of after a round trip it has all the answers for. assets/lists.js reads
     window.__TTB_LIST and falls back to fetching when it is not there. */
  html = sow(html, '__TTB_LIST', {
    id: list.id,
    user: user ? user.username : null,
    list: list
  });
  html = fill(html, EMPTY['lists.html'], unscripted(prose(shown, lang)));

  /* Indexable only if it is public. A private list reaches this line only
     when its own owner asked for it, and their session is not a crawler —
     but the header says the true thing rather than relying on that. Kept in
     the colo only where nobody was signed in, which is the same line. */
  const res = page(html, 200, list.public);
  return key ? keepInColo(context, key, res, MARKED_TTL, PRIVATELY) : res;
}
