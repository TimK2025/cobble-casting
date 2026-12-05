// Builds the single-file playtest page (dist/index.html) from the source files.
// Usage: node build/build.mjs            → dist/index.html
//        node build/build.mjs --check F  → also compares the result with file F, byte for byte
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unmodule } from './unmodule.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');

// the script: every source file in build/order.json, in that order. The files are ES modules; the page is one file,
// so the build joins them into one script: their import lines come out and `export ` is dropped from declarations.
// order.json lists each file after the files it imports (build/check-modules.mjs checks this), except that files
// in web/ may import each other both ways: they only call each other once the page is running.
const order = JSON.parse(read('build/order.json'));
const js = order.map(p => unmodule(read(p))).join('');

// the asset stylesheet: {{asset:mime:path}} becomes an inline data URL
const inline = css => css.replace(/\{\{asset:([^:}]+):([^}]+)\}\}/g,
  (_, mime, p) => `data:${mime};base64,${readFileSync(join(root, p)).toString('base64')}`);
const assets = inline(read('web/styles/assets.css'));

const html = read('web/page/head.html')
  + '<style>' + read('web/styles/main.css') + '</style>'
  + read('web/page/body.html')
  + '<style>' + assets + '</style>\n'
  + '<style>' + inline(read('web/styles/bank.css')) + '</style>'
  + '<script>' + js + '</script>'
  + read('web/page/tail.html');

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/index.html'), html);
console.log(`dist/index.html: ${html.length} characters from ${order.length} script files`);

const i = process.argv.indexOf('--check');
if (i > 0) {
  const ref = readFileSync(process.argv[i + 1], 'utf8');
  if (ref === html) console.log('identical to', process.argv[i + 1]);
  else { let k = 0; while (ref[k] === html[k]) k++; console.error('differs at character', k); process.exit(1); }
}
