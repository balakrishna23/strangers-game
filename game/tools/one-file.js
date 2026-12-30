// Packs the whole game into one web page that opens with a double-click, so it can be sent
// to someone as a file. No server or install needed on their side.
//
//   npm run share                    makes share/Strangers.html
//   npm run share -- out.html        writes it somewhere else
//   npm run share -- out.html --dev  keeps the test helpers in (window.__strangers), for smoke.py
//
// A normal build can't be opened this way: browsers refuse to load separate script files from
// a page opened off the disk. Here the script, styles and fonts are all inside the page.

import { build } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dev = args.includes('--dev');
const out = resolve(args.find((a) => !a.startsWith('--')) || resolve(root, 'share/Strangers.html'));

const result = await build({
  root,
  configFile: false,
  logLevel: 'warn',
  define: dev ? { 'import.meta.env.DEV': 'true' } : {},
  build: {
    write: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { output: { codeSplitting: false } },
  },
});

const files = (Array.isArray(result) ? result[0] : result).output;
const html = files.find((f) => f.fileName === 'index.html');
const js = files.filter((f) => f.type === 'chunk');
const css = files.filter((f) => f.fileName.endsWith('.css'));
const extra = files.filter((f) => f !== html && !js.includes(f) && !css.includes(f));
if (!html || js.length !== 1 || extra.length) {
  throw new Error(`expected one page and one script, got: ${files.map((f) => f.fileName).join(', ')}`);
}

// The font and the dialogue engine travel inside the page, so their licences must too.
const licence = (path) => readFileSync(resolve(root, 'node_modules', path), 'utf8').trim().replaceAll('-->', '- ->');
const notices = `<!--
Strangers includes the following third-party work.

== Atkinson Hyperlegible font ==
${licence('@fontsource/atkinson-hyperlegible/LICENSE')}

== inkjs ==
${licence('inkjs/LICENSE.md')}
-->`;

const code = js[0].code.replace(/<\/(script)/gi, '<\\/$1').replaceAll('<!--', '<\\!--');
const styles = css.map((f) => String(f.source)).join('\n');

// Function replacements, because "$" in the code would otherwise be read as a pattern.
let page = String(html.source)
  .replace(/<script\b[^>]*\bsrc=[^>]*><\/script>\s*/g, '')
  .replace(/<link\b[^>]*rel="stylesheet"[^>]*>\s*/g, '')
  .replace(/<!doctype html>/i, (m) => `${m}\n${notices}`)
  .replace('</head>', () => `<style>${styles}</style>\n</head>`)
  .replace('</body>', () => `<script type="module">${code}</script>\n</body>`);

const outside = page.match(/(?:src|href)="(?!data:)[^"]*"/g);
if (outside) throw new Error(`the page still points at other files: ${outside.join(', ')}`);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page);
console.log(`${out}  (${Math.round(Buffer.byteLength(page) / 1024)} KB)`);
