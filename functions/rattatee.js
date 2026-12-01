/**
 * Tallinn Tastebuds — /rattatee, the page about the bike app.
 *
 * rattatee.html with what Rattatee is written into it, in one language, out
 * of data/rattatee.json. Rattatee (etibarhasanov/rattatee) is bike navigation
 * for iPhone — a way by bike, every turn said aloud — that records the ride
 * with the phone in a pocket too, and
 * until 2026-12-01 nothing on this site said so to anybody who could not
 * already see a pin: its one mention was the label of the last-seen pin,
 * drawn by assets/app.js, which no crawler reads, and a search for the app by
 * name found other apps. The owner asked that day for it to be found, by
 * search engines and by the assistants that read them, so this is a page of
 * plain text about the app with a link to the App Store, in every language
 * the site speaks. **Rattatee's page** in docs/handbook.md is the page's half.
 *
 * It describes the app and nothing else. The website has nothing about bikes
 * of its own — no recorder, no rides, no figures or pictures of them, the
 * owner's word on 2026-11-23 — and this page keeps to that: what the app
 * does, why, what it keeps, and where to get it.
 *
 * ONE LANGUAGE PER ADDRESS
 *
 * As /privacy: /rattatee is the English, /rattatee?lang=et and the rest the
 * same page in that language, and a ?lang= the file does not have is the
 * English. Unlike the policy, no version is the one that counts, so none
 * says it is a translation; every address names all eleven, and the English
 * as x-default, the way the map's do. assets/prose.js sends a reader who
 * arrives at the bare address in another language to theirs.
 *
 * WHAT IS WRITTEN
 *
 * Into <main>: the name, the line under it, the App Store, the app's
 * screenshots in a row to swipe through, then a card a section and the
 * questions with their answers — the classes of the blog and the lists page,
 * as the policy is, with .blog-shots in assets/blog.css for the row. The
 * screenshots are the App Store's own, in English, for every language: the
 * app shows English to anybody whose phone speaks none of its four, and
 * there are no others yet. Their width and height are on the element, so
 * nothing below moves when they arrive. Into the head:
 * the title and description for a search result, a canonical, the alternates,
 * the share card in assets/rattatee/, the tag that offers the app in a banner
 * to somebody reading on an iPhone, and JSON-LD — the app as a
 * MobileApplication and the questions as an FAQPage — so what the app is,
 * what it costs and where to get it are said in the shape a search engine
 * reads, as well as in prose. No rating is given: there is none yet, and a
 * made-up one is what a search engine penalises.
 *
 * WHAT IT COSTS
 *
 * Nothing in the database. The page out of the deployment and the file, the
 * file kept five minutes per isolate by dataFile(). Answered no-store, as
 * /privacy is.
 *
 * WHAT HAPPENS WHEN IT CANNOT
 *
 * The untouched page, through context.next(), where a file cannot be read — a
 * broken deploy rather than a state. The bare file still names the App Store.
 */

import { canonical, esc, seed, prose, head, shell, rehead, fill, EMPTY, page } from './_shell.js';
import { dataFile } from './api/_lib.js';

const PATH = '/rattatee';
const FILE = '/rattatee.html';
const WORDS_FILE = '/data/rattatee.json';
const DEFAULT_LANG = 'en';
const NAME = 'Rattatee';

/* The app in Estonia's App Store, as the owner gave it, and its id there,
   which the banner tag names. assets/app.js links here now rather than there. */
const STORE = 'https://apps.apple.com/ee/app/rattatee/id6838259864';
const STORE_ID = '6838259864';
const SOURCE = 'https://github.com/etibarhasanov/rattatee';

/* The share card and the icon, drawn from the app's own icon, and the
   folder the screenshots named in the file are in, each 450 by 975. */
const CARD = '/assets/rattatee/og.jpg';
const ICON = '/assets/rattatee/icon.png';
const SHOTS = '/assets/rattatee/';

function say(pack, lang) {
  return (pack && (pack[lang] || pack[DEFAULT_LANG])) || '';
}

const at = (lang) => (lang === DEFAULT_LANG ? PATH : PATH + '?lang=' + lang);

/* The page as it reads, in the classes it is drawn with. */
function words(doc, lang) {
  const store = '<p><a href="' + esc(STORE) + '" data-track="rattatee_store"><strong>' +
    esc(say(doc.store, lang)) + '</strong></a></p>';
  const shots = '<div class="blog-shots">' +
    doc.shots.map((shot) =>
      '<img src="' + esc(SHOTS + shot.file) + '" alt="' + esc(say(shot.alt, lang)) + '" width="450" height="975" decoding="async">').join('') +
    '</div>';
  const sections = doc.sections.map((s) =>
    '<section class="card lists-card" id="' + esc(s.id) + '">' +
      '<h2 class="lists-title">' + esc(say(s.title, lang)) + '</h2>' +
      '<div class="blog-body">' +
        (s.body[lang] || s.body[DEFAULT_LANG]).map((p) => '<p>' + prose(p) + '</p>').join('') +
      '</div>' +
    '</section>');
  const questions =
    '<section class="card lists-card" id="questions">' +
      '<h2 class="lists-title">' + esc(say(doc.questionsTitle, lang)) + '</h2>' +
      '<div class="blog-body">' +
        doc.questions.map((q) => '<h3>' + esc(say(q.q, lang)) + '</h3><p>' + prose(say(q.a, lang)) + '</p>').join('') +
      '</div>' +
    '</section>';
  return '<div class="lists-stack">' +
    '<header class="blog-head">' +
      '<p><img src="' + ICON + '" alt="" width="96" height="96"></p>' +
      '<p class="eyebrow">' + esc(say(doc.eyebrow, lang)) + '</p>' +
      '<h1 class="blog-title">' + NAME + '</h1>' +
      '<p class="blog-lead">' + esc(say(doc.lead, lang)) + '</p>' +
      store +
      shots +
      '<p class="blog-note">' + esc(say(doc.note, lang)) + '</p>' +
    '</header>' +
    sections.join('') +
    questions +
  '</div>';
}

/* The app and its questions in the shape a search engine reads. The links in
   an answer are prose's markup and come out as their words alone. */
function asData(request, doc, lang) {
  const plain = (text) => String(text).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'MobileApplication',
        name: NAME,
        description: say(doc.description, lang),
        url: canonical(request, at(lang)),
        downloadUrl: STORE,
        installUrl: STORE,
        image: canonical(request, ICON),
        screenshot: doc.shots.map((shot) => canonical(request, SHOTS + shot.file)),
        operatingSystem: 'iOS 17.0 or later',
        applicationCategory: 'TravelApplication',
        inLanguage: lang,
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        publisher: { '@type': 'Organization', name: 'Tallinn Tastebuds', url: canonical(request, '/') },
        privacyPolicy: canonical(request, '/privacy#app'),
        sameAs: [STORE, SOURCE]
      },
      {
        '@type': 'FAQPage',
        url: canonical(request, at(lang)),
        inLanguage: lang,
        mainEntity: doc.questions.map((q) => ({
          '@type': 'Question',
          name: say(q.q, lang),
          acceptedAnswer: { '@type': 'Answer', text: plain(say(q.a, lang)) }
        }))
      }
    ]
  };
}

export async function onRequest(context) {
  const { request } = context;

  let html;
  let doc;
  try {
    html = await shell(context, FILE);
    doc = await dataFile(context, WORDS_FILE);
  } catch (e) {
    return context.next();
  }
  if (!doc || !Array.isArray(doc.sections) || !Array.isArray(doc.questions) || !Array.isArray(doc.shots) || !doc.title) return context.next();

  const langs = Object.keys(doc.title).sort();
  const asked = new URL(request.url).searchParams.get('lang');
  const lang = langs.includes(asked) ? asked : DEFAULT_LANG;

  /* Every language's address, the English twice — once as itself and once
     as where a reader of none of them lands. */
  const alternates = [['x-default', DEFAULT_LANG]].concat(langs.map((code) => [code, code]))
    .map(([hreflang, code]) =>
      '<link rel="alternate" hreflang="' + hreflang + '" href="' + esc(canonical(request, at(code))) + '">');

  const tags = head({
    title: say(doc.title, lang),
    description: say(doc.description, lang),
    url: canonical(request, at(lang)),
    type: 'website',
    image: CARD
  }) + '\n' + alternates.join('\n') +
    '\n<meta name="apple-itunes-app" content="app-id=' + STORE_ID + '">' +
    '\n<script type="application/ld+json">' + seed(asData(request, doc, lang)) + '</script>';

  const out = fill(rehead(html, tags), EMPTY[FILE.slice(1)], words(doc, lang))
    .replace('<html lang="en">', () => '<html lang="' + esc(lang) + '">');
  return page(out, 200, true);
}
