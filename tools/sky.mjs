#!/usr/bin/env node
/**
 * Tallinn Tastebuds — the picture under Discover's map card.
 *
 *     node tools/sky.mjs
 *     CHROME=/path/to/chrome node tools/sky.mjs
 *
 * WHY A PICTURE AND NOT TILES
 *
 * The card on the page the bare address opens on is a map that never moves:
 * one centre, one zoom, the same streets for every visitor. It used to ask
 * CARTO for them as fifteen live tiles, and on a first visit — which is most
 * visits — those fifteen waited in line behind the ninety-odd the full map
 * hidden underneath was asking for at the same moment, so the card stood as
 * pins on bare cream for seconds (2026-11-29, the owner, in an incognito
 * window). The streets do not change from one visitor to the next, so they
 * are drawn once, here, into a picture the site serves itself: one request,
 * to the site's own host, that arrives with the page.
 *
 * WHAT IT DRAWS
 *
 * Where and how close are SKY in assets/discover.js, and the sizes are
 * SKY_PICTURES beside it: both are read out of that file rather than said
 * again here, so the card and its picture cannot disagree about where the
 * picture is. For each size, one picture in Positron and one in Dark Matter —
 * the palettes assets/basemap.js asks CARTO for, its address and key read the
 * same way — centred on SKY at its zoom, at twice the size in pixels so that
 * a phone's screen draws it as sharply as the tiles were. The corner is
 * rounded to a whole pixel of the map at that zoom, which sky() in
 * assets/discover.js does too, so the picture sits on the pins to the pixel.
 *
 * The tiles are fetched here, put into a page as data, drawn onto a canvas by
 * a headless Chromium and read back as WebP — Chromium is the encoder,
 * because a zero-dependency tool has no other, and the page holds the tiles
 * as data so that the canvas is never tainted by another origin.
 *
 * It writes assets/sky/<light|dark>-<w>x<h>.webp and assets/sky/sky.json,
 * which says what they were drawn from; tools/validate.mjs fails when SKY or
 * SKY_PICTURES no longer match it. Nothing can tell when CARTO's streets have
 * moved: run it again when the card's place or size changes, and now and
 * then for the streets.
 *
 * CARTO's licence names a static map as a use of their basemap, asking for
 * the credit near the picture — the card is a press away from the full map,
 * which carries it. **Discover** in docs/handbook.md.
 */

import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from './chrome.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets/sky');
const SCALE = 2;
const TILE = 256;
const QUALITY = 0.82;

/* SKY and SKY_PICTURES, as assets/discover.js has them. Exported for
   tools/validate.mjs, which holds sky.json to the same two. */
export function skyOf(source) {
  const at = source.match(/var SKY = \{ at: \[([-\d.]+), ([-\d.]+)\], zoom: (\d+) \};/);
  const sizes = source.match(/var SKY_PICTURES = (\[[\d\s,[\]]+\]);/);
  if (!at || !sizes) throw new Error('assets/discover.js: SKY or SKY_PICTURES is not where tools/sky.mjs reads it');
  return { at: [Number(at[1]), Number(at[2])], zoom: Number(at[3]), pictures: JSON.parse(sizes[1]) };
}

export function skyName(dark, size) {
  return (dark ? 'dark' : 'light') + '-' + size[0] + 'x' + size[1] + '.webp';
}

/* The addresses assets/basemap.js builds, {s} on one letter and @2x on. */
function tileUrls() {
  const source = readFileSync(join(ROOT, 'assets/basemap.js'), 'utf8');
  const key = source.match(/var KEY = '([^']*)'/)[1];
  const of = (name) => source.match(new RegExp('var ' + name + " = '([^']+)'"))[1];
  return [of('LIGHT'), of('DARK')].map((base) => (z, x, y) =>
    base.replace('{s}', 'abcd'.charAt((x + y) % 4)).replace('{z}', z).replace('{x}', x)
      .replace('{y}', y).replace('{r}', '@2x') + (key ? '?key=' + encodeURIComponent(key) : ''));
}

/* Leaflet's spherical Mercator, in pixels of the whole world at a zoom. */
function project([lat, lng], zoom) {
  const scale = TILE * Math.pow(2, zoom);
  const sin = Math.sin(lat * Math.PI / 180);
  return {
    x: (lng + 180) / 360 * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale
  };
}

async function fetchTile(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url.replace(/\?key=.*/, '') + ' answered ' + res.status);
  return 'data:image/png;base64,' + Buffer.from(await res.arrayBuffer()).toString('base64');
}

/* One picture: the tiles under the box, drawn at their offsets, read back. */
async function draw(chrome, url, sky, size, dir) {
  const c = project(sky.at, sky.zoom);
  const left = Math.round(c.x - size[0] / 2);
  const top = Math.round(c.y - size[1] / 2);
  const tiles = [];
  for (let ty = Math.floor(top / TILE); ty * TILE < top + size[1]; ty++) {
    for (let tx = Math.floor(left / TILE); tx * TILE < left + size[0]; tx++) {
      tiles.push({ src: await fetchTile(url(sky.zoom, tx, ty)), x: (tx * TILE - left) * SCALE, y: (ty * TILE - top) * SCALE });
    }
  }
  const page = join(dir, 'sky.html');
  writeFileSync(page, `<!doctype html><body><script>
var tiles = ${JSON.stringify(tiles)};
var canvas = document.createElement('canvas');
canvas.width = ${size[0] * SCALE};
canvas.height = ${size[1] * SCALE};
var g = canvas.getContext('2d');
var left = tiles.length;
tiles.forEach(function (t) {
  var img = new Image();
  img.onload = function () {
    g.drawImage(img, t.x, t.y, ${TILE * SCALE}, ${TILE * SCALE});
    if (--left === 0) document.body.textContent = canvas.toDataURL('image/webp', ${QUALITY});
  };
  img.src = t.src;
});
</script>`);
  const dom = await new Promise((done, fail) => {
    execFile(chrome, [
      '--headless', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=10000',
      '--dump-dom', 'file://' + page
    ], { maxBuffer: 64 << 20 }, (err, out) => (err ? fail(err) : done(out)));
  });
  const data = dom.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/);
  if (!data) throw new Error('Chromium drew no WebP — is it one that encodes WebP?');
  return Buffer.from(data[1], 'base64');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sky = skyOf(readFileSync(join(ROOT, 'assets/discover.js'), 'utf8'));
  const chrome = findChrome();
  const urls = tileUrls();
  const dir = mkdtempSync(join(tmpdir(), 'ttb-sky-'));
  mkdirSync(OUT, { recursive: true });
  try {
    for (const dark of [false, true]) {
      for (const size of sky.pictures) {
        const webp = await draw(chrome, urls[dark ? 1 : 0], sky, size, dir);
        writeFileSync(join(OUT, skyName(dark, size)), webp);
        console.log('assets/sky/' + skyName(dark, size) + ' — ' + Math.round(webp.length / 1024) + ' KB');
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  writeFileSync(join(OUT, 'sky.json'), JSON.stringify({
    at: sky.at,
    zoom: sky.zoom,
    pictures: sky.pictures,
    drawn: new Date().toISOString().slice(0, 10)
  }, null, 2) + '\n');
}
