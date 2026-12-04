/**
 * Tallinn Tastebuds — /blog, and every /blog?post=<id> on it.
 *
 * blog.html again, with a head of its own and the post written into it as
 * text. Until this file existed the blog was the one page on the site written
 * to be found that nothing could find: the posts were drawn by assets/blog.js
 * into an empty <main>, the head said "Notes on the map" at every address, and
 * a crawler that runs no script — Bing on many of its visits, Yandex on most,
 * and every assistant that fetches a page to read it — got an empty page
 * under the index's title whichever post it had been sent to. Google, which
 * does run the script, got the post's words and the index's head, which is a
 * search result titled "Notes on the map" over a paragraph about bakeries.
 *
 * What this buys, in the order it matters:
 *
 *   a search finds   the post — its title, its standfirst and every paragraph,
 *                    as text, and the same as a BlogPosting in JSON-LD
 *   a link unfurls   as the post, rather than as the blog
 *   the page draws   the same as it always did: assets/blog.js empties <main>
 *                    before it draws, so nobody sees what went in here
 *
 * The comment in the head of blog.html used to say this was not worth a route
 * — a nicer preview card was all it bought, and nothing on the page is written
 * by a stranger or private. That was right while every post was about the site
 * itself. It stopped being right when the blog started carrying posts about
 * where to eat, which are the pages on this site most likely to be what
 * somebody typed; see **Found as text** under **The blog** in docs/handbook.md.
 *
 * IN THE LANGUAGE OF THE ADDRESS, WHERE THE POST IS WRITTEN IN IT
 *
 * A post is required in English and welcome in anything else. For a long
 * time one address was one page whatever it was written in: the head, the
 * text and the JSON-LD were the English at every address, and the script
 * drew the reader's own language over it where the post had one. That was
 * right while no post had one. It stopped being right when the posts about
 * where to eat were written in Estonian, Finnish and Russian as well — the
 * pages here most likely to be what somebody typed, in the three languages
 * besides English that people type it in — because a crawler that runs no
 * script read the English under ?lang=fi, and one that does was told by the
 * canonical that the Finnish post was the English one.
 *
 * So /blog?post=<id>&lang=fi is a page where the post is written in Finnish:
 * its Finnish title, standfirst and paragraphs in the head, the text and the
 * BlogPosting, a canonical naming that address, <html lang>, and an hreflang
 * link to every language the post is written in with the English as the
 * x-default. Its links to the map and to Google's six lists carry the
 * language too, since those are the pages here served in one, and the other
 * posts are linked at their own address in it where they have one. A ?lang=
 * the post is not written in is the English post and says so in its
 * canonical; so is the index, and so is a member's post, which is served in
 * the language it was first written in. assets/blog.js keeps the same
 * address in the canonical it rewrites — postHref() there — so a crawler
 * that runs the script is told what this file told it.
 *
 * LINKS INSIDE A POST
 *
 * A paragraph may carry [words](/path) — a link to somewhere on this site, and
 * nowhere else. It is the one piece of markup a post has, drawn the same way
 * here and in assets/blog.js, and tools/validate.mjs holds every one to a path
 * on this site and every ?spot= among them to a place that is on the map. They
 * are the point of the posts about food: a paragraph about bakeries that
 * cannot send anybody to the bakery, or to the list somebody made of them, is
 * a paragraph with nowhere to go.
 *
 * AND EVERYBODY ELSE'S
 *
 * /blog?post=<id> is also the address of a post a member wrote on /write,
 * which lives in the database rather than in data/blog.json — see
 * functions/api/posts.js. Such a post gets the same treatment: its title,
 * standfirst, canonical and card in the head, a BlogPosting whose author is
 * the person and whose page is their profile, and the post as text, in the
 * language it was first written in, since that is the one it is whole in.
 * A draft is nobody's to index and is not read here at all. /blog?by=<name>
 * is one person's posts, a page of them as text under their name. And the
 * index lists the newest page of members' posts after the house's, so a
 * crawler that reads only the index finds those too; /blog/sitemap is the
 * rest of them, every published post's address — functions/blog/sitemap.js.
 *
 * KEPT IN THE COLO
 *
 * Nothing on this page is anybody's in particular — the route reads no
 * session, a draft is nobody's to read here and a member's post is read in
 * the language it was written in whoever is asking — so one copy of each
 * address answers everybody, signed in or not, for PAGE_TTL, a minute, and
 * is stamped with the deployment. The key is the address with ?post= and
 * the post's ?lang=, or ?by=, on it and nothing else. KEPT IN THE COLO in functions/_shell.js is the
 * mechanism; what is this file's is the files the copy is stamped with —
 * the page, the house's posts, and data/map.json, which names the places a
 * member's cards point at — and that a copy is kept for everybody. The
 * script draws the page over the text either way, so what a minute of
 * staleness can reach is the head and the text a crawler reads, never what
 * a person sees.
 *
 * WHAT HAPPENS WHEN IT CANNOT
 *
 * The untouched page, and assets/blog.js draws it as it always has. A missing
 * or malformed data/blog.json and a ?post= that names nothing both get the
 * page's own head; the second gets a noindex as well, since what a crawler
 * would file there is the index under an address that is not the index's.
 * A database that cannot be read is a blog of the house's notes, as it was
 * before anybody else could write in it.
 */

import {
  canonical, esc, head, seed, shell, rehead, fill, unscripted, EMPTY, page, SITE,
  PRIVATELY, PAGE_TTL, deployStamp, coloKey, fromColo, keepInColo
} from './_shell.js';
import { dataFile, wrongDatabase, venuesByIds } from './api/_lib.js';
import { isGoogleList } from './_googlewords.js';
import { POST_ID, readPage, readPost, postsReady, pickText, bodyHtml, plainText } from './api/_posts.js';
import { asUsername } from './api/_account.js';

const PATH = '/blog';
const FILE = '/blog.html';
const POSTS_FILE = '/data/blog.json';
const DEFAULT_LANG = 'en';

/* What a copy in the colo is stamped with — KEPT IN THE COLO in the header. */
const RENDERED_FROM = [FILE, POSTS_FILE, '/data/map.json'];

/* What the index calls itself and says about itself, which is also what the
   static head of blog.html says: this route writes the same words over them,
   so an index served here and blog.html opened directly agree. */
const TITLE = 'Notes on the map';
const DESCRIPTION =
  'Where to eat in Tallinn, and why the map works the way it does: bakeries, ' +
  'craft beer, cheap eats, Georgian and Azerbaijani food, Google\'s top tens, ' +
  'and one post for each thing this site does.';

/* A post id as data/blog.json spells one — the validator's SLUG. Anything
   else is nothing, and is not looked up. */
const WRITTEN = /^[a-z0-9][a-z0-9-]{0,95}$/;

/* A language code as data/ui.json spells one — LANG_TAG in ./api/_lib.js. */
const LANG_TAG = /^[a-z]{2,3}$/;

/* The one piece of markup a post carries — see LINKS INSIDE A POST. The path
   must start with a single slash: "//host" is a link to somebody else's site
   dressed as one to this one. assets/blog.js carries the same pattern. */
const LINK = /\[([^\]]+)\]\((\/(?!\/)[^)\s]*)\)/g;

/* One field of a house post in a language, or in English where it is not
   written in that one — which only a title in a list of other posts ever
   reaches, since a post is served in a language only where readIn() found it
   whole in it. */
function say(pack, lang) {
  return (pack && (pack[lang] || pack[DEFAULT_LANG])) || '';
}

/* The language a house post is a page in at an address: the one ?lang=
   names where the post is written in it, and English otherwise — IN THE
   LANGUAGE OF THE ADDRESS in the header. The validator holds a post's
   title, standfirst and body to the same languages; the body is asked here
   as well, since it is what is read. */
function readIn(post, asked) {
  return asked && Object.prototype.hasOwnProperty.call(post.title, asked) && Array.isArray(post.body && post.body[asked])
    ? asked
    : DEFAULT_LANG;
}

/* Where a link in a post leads, in the post's language where the address it
   names is served in one: the map, and the six lists Google wrote. Anything
   else, a link that already says its language, and every link in an English
   post, is the path as it was written. */
function hrefIn(href, lang) {
  if (lang === DEFAULT_LANG) return href;
  const url = new URL(href, SITE);
  const list = url.pathname.match(/^\/list\/([^/]+)$/);
  if (url.searchParams.has('lang') || (url.pathname !== '/' && !(list && isGoogleList(list[1])))) return href;
  url.searchParams.set('lang', lang);
  return url.pathname + url.search + url.hash;
}

/* A paragraph, escaped, with its links made links. Pieced together rather
   than run through String.replace, for the reason sow() in ./_shell.js gives:
   a dollar sign in a paragraph is a dollar sign. The validator holds every
   paragraph to a string. */
function prose(text, lang) {
  const out = [];
  let at = 0;
  for (const m of String(text).matchAll(LINK)) {
    out.push(esc(text.slice(at, m.index)));
    out.push('<a href="' + esc(hrefIn(m[2], lang)) + '">' + esc(m[1]) + '</a>');
    at = m.index + m[0].length;
  }
  out.push(esc(text.slice(at)));
  return out.join('');
}

/* The same paragraph with the markup taken off, for the places a link cannot
   go: a description, the JSON-LD. */
function plain(text) {
  return String(text).replace(LINK, (whole, words) => words);
}

/* Newest first, the order the page draws them in. Sorted here rather than
   trusted from the file, for the reason assets/blog.js gives. */
async function postsOf(context) {
  try {
    const file = await dataFile(context, POSTS_FILE);
    return (Array.isArray(file) ? file : [])
      .filter((p) => p && WRITTEN.test(p.id || '') && say(p.title, DEFAULT_LANG))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  } catch (e) {
    return [];
  }
}

/* A post's address, and in a language — &lang= for any but English, the way
   the map spells its own. */
function postPath(post, lang) {
  return PATH + '?post=' + post.id + (lang && lang !== DEFAULT_LANG ? '&lang=' + lang : '');
}

/* Whose the house's posts are. They are written by whoever keeps the map,
   and the site's own account is the name they go under, so a row says who
   wrote it the way a member's does — HOUSE in assets/blog.js is the same
   name. */
const HOUSE = 'tallinntastebuds';

function byWhom(name) {
  return 'by <a href="/u/' + esc(encodeURIComponent(name)) + '">' + esc(name) + '</a>';
}

/* One row of the index as text: the title as a link, the date, who wrote it,
   and the line under it. */
function row(post) {
  return '<li><h2><a href="' + esc(postPath(post)) + '">' + esc(say(post.title, DEFAULT_LANG)) + '</a></h2>' +
    '<p><time datetime="' + esc(post.date) + '">' + esc(post.date) + '</time> · ' + byWhom(HOUSE) + ' · ' +
    esc(say(post.standfirst, DEFAULT_LANG)) + '</p></li>';
}

/* One list, members' newest page first and the house's after it, as the page
   draws them: a post is a post whoever wrote it, and the byline on each row
   says the rest. */
function indexWords(posts, members) {
  return '<h1>' + esc(TITLE) + '</h1><p>' + esc(DESCRIPTION) + '</p>' +
    '<ol>' + members.map(memberRow).join('') + posts.map(row).join('') + '</ol>' +
    '<p><a href="/">The map of Tallinn</a> · <a href="/lists">Lists</a></p>';
}

/* ------------------------------------------------------- members' posts */

/* The database, or null where it cannot be read or the two tables are not
   there yet — and then the blog is the house's notes alone. */
async function members(env) {
  try {
    if (!env.DB || (await wrongDatabase(env)) || !(await postsReady(env))) return null;
    return env;
  } catch (e) {
    return null;
  }
}

function memberDate(post) {
  return new Date(post.at).toISOString().slice(0, 10);
}

/* A member's post in the language it was first written in. */
function firstText(post) {
  return pickText(post.texts, post.lang, post.lang) || { title: '', standfirst: '' };
}

function memberRow(post) {
  const text = firstText(post);
  return '<li><h2><a href="' + esc(postPath(post)) + '">' + esc(text.title) + '</a></h2>' +
    '<p><time datetime="' + esc(memberDate(post)) + '">' + esc(memberDate(post)) + '</time> · ' + byWhom(post.author) +
    (text.standfirst ? ' · ' + esc(text.standfirst) : '') + '</p></li>';
}

function memberWords(post, names, lists) {
  const text = firstText(post);
  return '<article lang="' + esc(post.lang) + '">' +
    '<h1>' + esc(text.title) + '</h1>' +
    '<p><time datetime="' + esc(memberDate(post)) + '">' + esc(memberDate(post)) + '</time> · ' + byWhom(post.author) + '</p>' +
    (text.standfirst ? '<p>' + esc(text.standfirst) + '</p>' : '') +
    bodyHtml(text.body, esc, (id) => names.get(id) || '', (id) => lists.get(id) || null) +
    '</article>' +
    '<p><a href="' + esc(PATH + '?by=' + encodeURIComponent(post.author)) + '">More by ' + esc(post.author) + '</a> · ' +
    '<a href="' + PATH + '">' + esc(TITLE) + '</a> · <a href="/">The map of Tallinn</a></p>';
}

function authorWords(name, list) {
  return '<h1>Posts by ' + esc(name) + '</h1>' +
    '<p><a href="/u/' + esc(encodeURIComponent(name)) + '">' + esc(name) + '</a></p>' +
    '<ol>' + list.map(memberRow).join('') + '</ol>' +
    '<p><a href="' + PATH + '">' + esc(TITLE) + '</a> · <a href="/">The map of Tallinn</a></p>';
}

function memberPosting(request, post) {
  const self = canonical(request, postPath(post));
  const text = firstText(post);
  const person = SITE + '/u/' + encodeURIComponent(post.author);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      PUBLISHER,
      {
        '@type': 'BlogPosting',
        '@id': self + '#post',
        url: self,
        mainEntityOfPage: self,
        headline: text.title,
        description: text.standfirst || undefined,
        datePublished: new Date(post.published || post.at).toISOString(),
        dateModified: new Date(post.updated || post.at).toISOString(),
        inLanguage: post.lang,
        image: SITE + '/assets/logo/og.jpg',
        author: { '@type': 'Person', name: post.author, url: person },
        publisher: { '@id': SITE + '#org' },
        isPartOf: { '@id': canonical(request, PATH) + '#blog' },
        wordCount: plainText(text.body).split(/\s+/).filter(Boolean).length
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Tallinn Tastebuds', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: TITLE, item: canonical(request, PATH) },
          { '@type': 'ListItem', position: 3, name: text.title }
        ]
      }
    ]
  };
}

/* The places a post's cards name, by id, for the name on each card: the
   map's out of data/map.json, and whichever are Google's venues out of the
   export, asked for by the ids this one body carries and nothing more. A
   database that cannot answer costs those cards their line and nothing else. */
async function placeNames(context, blocks) {
  let names;
  try {
    const list = await dataFile(context, '/data/map.json');
    names = new Map((Array.isArray(list) ? list : []).map((p) => [p.id, p.name]));
  } catch (e) {
    names = new Map();
  }
  const rest = [...new Set((blocks || [])
    .filter((b) => b && b.k === 'place' && !names.has(b.id))
    .map((b) => b.id))];
  for (let i = 0; i < rest.length; i += 50) {
    const found = await venuesByIds(context.env, rest.slice(i, i + 50)).catch(() => new Map());
    for (const [id, venue] of found) names.set(id, venue.name);
  }
  return names;
}

/* The lists a post carries, for the readers that run no script: the title,
   whose it is, and the places on it by the names the list stored — which is
   all a crawler needs to know the post is about them, and is two reads
   however many lists there are. Public ones only, asked now rather than
   trusted from when the post was written: a list made private since leaves
   the post's text the way it leaves the page. A database that cannot answer
   costs the post its lists and nothing else. The `+` on `l.public` keeps
   the planner on the lists' key: without it idx_lists_public took
   `public = 1` and walked every public list to find the few asked for. */
async function listsOf(env, blocks) {
  const ids = [...new Set((blocks || []).filter((b) => b && b.k === 'list').map((b) => b.id))];
  const out = new Map();
  if (!ids.length || !env.DB) return out;
  try {
    const marks = ids.map(() => '?').join(',');
    const heads = await env.DB
      .prepare('SELECT l.id AS id, l.title AS title, u.username AS by FROM lists l ' +
        'LEFT JOIN users u ON u.id = l.owner WHERE +l.public = 1 AND l.id IN (' + marks + ')')
      .bind(...ids)
      .all();
    for (const r of heads.results || []) out.set(r.id, { title: r.title, by: r.by || '', names: [] });
    if (!out.size) return out;
    const items = await env.DB
      .prepare('SELECT list_id, name FROM list_items WHERE list_id IN (' + marks + ') ORDER BY list_id, pos')
      .bind(...ids)
      .all();
    for (const r of items.results || []) if (out.has(r.list_id)) out.get(r.list_id).names.push(r.name);
  } catch (e) {
    out.clear();
  }
  return out;
}

/* One member's post, or null where the id names none that is published —
   which is not a page worth filing, and the caller answers it the way it
   answers a house post that is not there. */
async function memberPage(context, html, db, asked) {
  const { request } = context;
  const post = await readPost(db, asked, null).catch(() => null);
  if (!post) return null;

  const text = firstText(post);
  const tags = head({
    title: text.title,
    description: text.standfirst || plainText(text.body).slice(0, 200),
    url: canonical(request, postPath(post)),
    type: 'article'
  }) +
    '\n<meta property="article:published_time" content="' + esc(new Date(post.published || post.at).toISOString()) + '">' +
    '\n<meta property="article:author" content="' + esc(SITE + '/u/' + encodeURIComponent(post.author)) + '">' +
    '\n<script type="application/ld+json">' + seed(memberPosting(request, post)) + '</script>';

  const body = firstText(post).body;
  const words = memberWords(post, await placeNames(context, body), await listsOf(db, body));
  return page(fill(rehead(html, tags), EMPTY[FILE.slice(1)], unscripted(words)), 200, true);
}

async function authorPage(context, html, db, by) {
  const { request } = context;
  const name = asUsername(by);
  if (!name) return page(html, 200, false);
  const list = await readPage(db, "p.status = 'published' AND u.username = ? COLLATE NOCASE", [name], null)
    .catch(() => ({ posts: [] }));
  /* The name as the person spelled it, off their first post where there is
     one; nobody's posts is a page not worth filing. */
  const shown = list.posts.length ? list.posts[0].author : name;
  const tags = head({
    title: 'Posts by ' + shown,
    description: 'What ' + shown + ' has written about eating in Tallinn.',
    url: canonical(request, PATH + '?by=' + encodeURIComponent(shown)),
    type: 'website'
  });
  return page(fill(rehead(html, tags), EMPTY[FILE.slice(1)], unscripted(authorWords(shown, list.posts))), 200, list.posts.length > 0);
}

/* A post's paragraphs in a language, or none. */
function bodyOf(post, lang) {
  return Array.isArray(post.body && post.body[lang]) ? post.body[lang] : [];
}

/* One post as text, in the language it is being served in, and then every
   other post as a link — at its own address in that language where it is
   written in it, and its English one where it is not — so a crawler that
   arrived on one post walks to the rest rather than treating it as a leaf,
   the bargain the map's text strikes with its places. The few words that are
   the page's rather than the post's stay English: nobody is shown them. */
function postWords(post, posts, lang) {
  const others = posts.filter((p) => p !== post);
  return '<article lang="' + esc(lang) + '">' +
    '<h1>' + esc(say(post.title, lang)) + '</h1>' +
    '<p><time datetime="' + esc(post.date) + '">' + esc(post.date) + '</time> · ' + byWhom(HOUSE) + '</p>' +
    '<p>' + esc(say(post.standfirst, lang)) + '</p>' +
    bodyOf(post, lang).map((para) => '<p>' + prose(para, lang) + '</p>').join('') +
    (post.link ? '<p><a href="' + esc(hrefIn(post.link, lang)) + '">Go and see it on the site</a></p>' : '') +
    '</article>' +
    (others.length ? '<h2>More notes</h2><ul>' +
      others.map((p) => '<li><a href="' + esc(postPath(p, readIn(p, lang))) + '">' + esc(say(p.title, lang)) + '</a></li>').join('') +
      '</ul>' : '') +
    '<p><a href="' + PATH + '">' + esc(TITLE) + '</a> · <a href="' + esc(hrefIn('/', lang)) + '">The map of Tallinn</a></p>';
}

/* ------------------------------------------------------- what it is, in JSON
 *
 * The site, the blog, and either one post as a BlogPosting or the index as a
 * list of them. The author is the site rather than a person: the posts are
 * written in the first person by whoever keeps the map, and naming them is
 * theirs to do, not this file's. The picture is the post's clip where it has
 * one — the still, which is a picture of the thing the post is about — and the
 * site's card where it has not. */
const PUBLISHER = {
  '@type': 'Organization',
  '@id': SITE + '#org',
  name: 'Tallinn Tastebuds',
  url: SITE,
  logo: { '@type': 'ImageObject', url: SITE + '/assets/logo/icon-192.png' }
};

function posting(request, post, lang) {
  const self = canonical(request, postPath(post, lang));
  return {
    '@type': 'BlogPosting',
    '@id': self + '#post',
    url: self,
    mainEntityOfPage: self,
    headline: say(post.title, lang),
    description: say(post.standfirst, lang),
    datePublished: post.date,
    inLanguage: lang,
    image: SITE + (post.clip ? '/clips/' + post.id + '-still.png' : '/assets/logo/og.jpg'),
    author: { '@id': SITE + '#org' },
    publisher: { '@id': SITE + '#org' },
    isPartOf: { '@id': canonical(request, PATH) + '#blog' },
    wordCount: bodyOf(post, lang).map(plain).join(' ').split(/\s+/).filter(Boolean).length
  };
}

function structuredData(request, posts, post, lang) {
  const blog = canonical(request, PATH);
  const site = { '@type': 'WebSite', '@id': SITE + '#website', url: SITE, name: 'Tallinn Tastebuds' };
  const shelf = {
    '@type': 'Blog',
    '@id': blog + '#blog',
    url: blog,
    name: TITLE,
    description: DESCRIPTION,
    inLanguage: DEFAULT_LANG,
    publisher: { '@id': SITE + '#org' },
    isPartOf: { '@id': SITE + '#website' }
  };

  if (post) {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        site, PUBLISHER, shelf, posting(request, post, lang),
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Tallinn Tastebuds', item: SITE + '/' },
            { '@type': 'ListItem', position: 2, name: TITLE, item: blog },
            { '@type': 'ListItem', position: 3, name: say(post.title, lang) }
          ]
        }
      ]
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      site, PUBLISHER,
      { ...shelf, blogPost: posts.map((p) => posting(request, p, DEFAULT_LANG)) }
    ]
  };
}

/* The copy's address: the blog, or one post, or one person's posts — the
   three things this route answers with — and a post's language, which is the
   one other thing off the query a render depends on. The code as it was
   asked, where it is shaped like one: the colo is asked before the posts are
   read, so a language no post is written in keeps a copy of the English
   under its own key for a minute, which costs one render and files nothing —
   the copy's canonical is the English address. */
function blogKey(request, query, stamp) {
  const url = new URL(canonical(request, PATH));
  if (query.get('post')) {
    url.searchParams.set('post', query.get('post'));
    if (LANG_TAG.test(query.get('lang') || '')) url.searchParams.set('lang', query.get('lang'));
  } else if (query.get('by')) url.searchParams.set('by', query.get('by'));
  return coloKey(url.toString(), stamp);
}

export async function onRequest(context) {
  const { request } = context;
  const query = new URL(request.url).searchParams;

  /* The copy this colo holds, if it does — KEPT IN THE COLO in the header. A
     stamp that cannot be read is a page served the way it was before any
     copy was kept, the same as the shell below being unreadable. */
  let key = null;
  try {
    key = blogKey(request, query, await deployStamp(context, RENDERED_FROM));
    const hit = await fromColo(request, key, PRIVATELY);
    if (hit) return hit;
  } catch (e) {
    key = null;
  }
  const keep = (res) => (key ? keepInColo(context, key, res, PAGE_TTL, PRIVATELY) : res);

  let html;
  try {
    html = await shell(context, FILE);
  } catch (e) {
    return context.next();
  }

  const posts = await postsOf(context);
  const asked = query.get('post');
  const post = asked && WRITTEN.test(asked) ? posts.find((p) => p.id === asked) || null : null;

  const db = await members(context.env);
  if (db && !post && asked && POST_ID.test(asked)) {
    const made = await memberPage(context, html, db, asked);
    return made ? keep(made) : page(html, 200, false);
  }
  if (db && !asked && query.get('by')) return keep(await authorPage(context, html, db, query.get('by')));

  if (!posts.length) return page(html, 200, true);

  /* A ?post= that names nothing: the page draws the index with a sentence
     over it saying the post is not here any more, and that is not a page
     worth filing under this address — nor one worth keeping a copy of. */
  if (asked && !post) return page(html, 200, false);

  /* The language this address is a page in, and every address the same
     post has — its other languages, on every one of them, and the English
     twice, once as itself and once as where a reader of none of them lands.
     Nothing for a post written in English alone. */
  const lang = post ? readIn(post, query.get('lang')) : DEFAULT_LANG;
  const langs = post ? Object.keys(post.title).filter((code) => readIn(post, code) === code).sort() : [];
  const alternates = langs.length > 1
    ? [['x-default', DEFAULT_LANG]].concat(langs.map((code) => [code, code]))
      .map(([hreflang, code]) =>
        '\n<link rel="alternate" hreflang="' + hreflang + '" href="' + esc(canonical(request, postPath(post, code))) + '">')
    : [];
  if (lang !== DEFAULT_LANG) html = html.replace('<html lang="' + DEFAULT_LANG + '">', '<html lang="' + esc(lang) + '">');

  const tags = post
    ? head({
        title: say(post.title, lang),
        description: plain(say(post.standfirst, lang)),
        url: canonical(request, postPath(post, lang)),
        /* The site's card rather than the clip's still: head() tells an
           unfurler the picture is 1200 by 630, which the card is and a
           960 by 540 clip is not, and a wrong hint is worse than none. */
        type: 'article'
      }) + alternates.join('') +
      '\n<meta property="article:published_time" content="' + esc(post.date) + '">'
    : head({
        title: TITLE,
        description: DESCRIPTION,
        url: canonical(request, PATH),
        type: 'website'
      });

  const said = tags + '\n<script type="application/ld+json">' +
    seed(structuredData(request, posts, post, lang)) + '</script>';

  const newest = !post && db ? (await readPage(db, "p.status = 'published'", [], null).catch(() => ({ posts: [] }))).posts : [];
  return keep(page(fill(rehead(html, said), EMPTY[FILE.slice(1)], unscripted(post ? postWords(post, posts, lang) : indexWords(posts, newest))), 200, true));
}
