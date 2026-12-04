/**
 * Tallinn Tastebuds — the six lists Google wrote, in the language of an
 * address.
 *
 * assets/googlewords.js again, for the reader that runs no script. The six
 * lists are rows in D1 with one English title, one English intro and one
 * English line under each place, and the browser puts them into the reader's
 * language out of data/ui.json — its header says why the rows are not written
 * eleven times instead. That was the whole of it while a list's page was
 * served in English at every address, and it left the six pages on this site
 * that answer what people type most — the top ten restaurants, bakeries,
 * cafés, bars and pizzerias in Tallinn — findable in one language of eleven:
 * a crawler that runs no script read "Top ten bakeries in Tallinn, by Google"
 * at /list/<id>?lang=fi, and one that does was told by the canonical that
 * the Finnish page was the English one.
 *
 * So functions/list/[id].js serves those six in the language its address
 * names, and this is where the words come from: the same keys, the same
 * shape of line taken apart and put back in the language's own order, out of
 * the same block of strings — data/lang/<code>.json, which is that
 * language's block of data/ui.json.
 *
 * IT RETURNS A COPY. The list the route seeds into the page stays as the
 * database gave it, because assets/googlewords.js translates that one in the
 * browser and keys each line on the shape Google's English has; a line
 * already in Finnish would be a line it left alone on a page read in
 * Russian.
 *
 * KEEP IT IN STEP with assets/googlewords.js and tools/googlelists.mjs: the
 * ids, the two intros' keys and SAY restate what that tool writes, in a
 * third place because a Function can import neither a classic script nor a
 * tool that reads the disk. tools/validate.mjs holds both copies of the ids
 * to the tool's.
 */

/* The six lists and the ui.json key that holds each one's title. */
const TITLES = {
  'top-ten-restaurants-by-google-pt7mwk': 'googleTitleRestaurants',
  'top-ten-bakeries-by-google-65nfrf': 'googleTitleBakeries',
  'top-ten-cafes-by-google-jz7c2b': 'googleTitleCafes',
  'top-ten-bars-by-google-8y6grz': 'googleTitleBars',
  'top-twenty-places-by-google-kwb7l5': 'googleTitleOverall',
  'top-ten-pizzerias-by-google-k83p93': 'googleTitlePizzerias'
};
const OVERALL = 'top-twenty-places-by-google-kwb7l5';

/* "Bakery · 4.9 from 1,656 reviews on Google", as say() in
   tools/googlelists.mjs writes it. */
const SAY = /^(.+) · (\d(?:\.\d)?) from ([\d,]+) reviews on Google$/;

/* Whether an id is one of the six — the only lists with words in every
   language, and so the only ones whose page has a language to be served in. */
export function isGoogleList(id) {
  return Object.prototype.hasOwnProperty.call(TITLES, id);
}

function number(value, lang, digits) {
  try {
    return value.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  } catch (e) {
    return String(value);
  }
}

/* One line under a place, or the line as it was where it is not Google's
   shape or the language has no sentence for it. A category with no word
   stays Google's English, as it does in the browser. */
function say(text, ui, lang) {
  const m = SAY.exec(String(text || ''));
  if (!m || !ui.googleSay) return text;
  const filled = {
    category: ui['gcat' + m[1].replace(/[^A-Za-z]/g, '')] || m[1],
    rating: number(parseFloat(m[2]), lang, 1),
    count: number(parseInt(m[3].replace(/,/g, ''), 10), lang, 0)
  };
  return ui.googleSay.replace(/\{(category|rating|count)\}/g, (whole, name) => filled[name]);
}

/* One of the six in a language: its title, its intro and the line under
   each of its places, out of that language's strings — a copy, see the
   header. Any string the language lacks stays the row's own English. */
export function googleList(list, ui, lang) {
  const intro = ui[list.id === OVERALL ? 'googleIntroOverall' : 'googleIntro'];
  return {
    ...list,
    title: ui[TITLES[list.id]] || list.title,
    intro: list.intro && intro ? intro : list.intro,
    items: list.items.map((item) =>
      (typeof item.say === 'string' ? { ...item, say: say(item.say, ui, lang) } : item))
  };
}
