/**
 * Tallinn Tastebuds — where a Chromium is, for the three tools that draw with
 * one: tools/blogclips.mjs, tools/ogcard.mjs and tools/sky.mjs.
 *
 * Each of the first two carried this function word for word, and the third
 * would have made it three copies of one list of guesses — the list that had
 * already gone stale once, since Playwright stopped unpacking into
 * chrome-linux/ and started unpacking into chrome-linux64/. So it is said
 * once, here, and the order is the one it always was: CHROME, then CHROMIUM,
 * then the usual names, then whatever Playwright unpacked under
 * PLAYWRIGHT_BROWSERS_PATH, the old folder names and the new.
 */

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const GUESSES = [
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium'
];

const UNPACKED = [
  'chrome-linux/headless_shell', 'chrome-linux/chrome',
  'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux64/chrome'
];

export function findChrome() {
  const named = [process.env.CHROME, process.env.CHROMIUM].filter(Boolean);
  for (const path of named) if (existsSync(path)) return path;

  for (const path of GUESSES) if (existsSync(path)) return path;

  const browsers = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (browsers && existsSync(browsers)) {
    for (const entry of readdirSync(browsers)) {
      for (const tail of UNPACKED) {
        const path = join(browsers, entry, tail);
        if (existsSync(path)) return path;
      }
    }
  }

  throw new Error('no Chromium found — set CHROME=/path/to/chrome');
}
