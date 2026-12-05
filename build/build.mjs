// Builds the single-file playtest page (dist/index.html) from the source files.
// Usage: node build/build.mjs            → dist/index.html
//        node build/build.mjs --check F  → also compares the result with file F, byte for byte
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');

// the script: every source file in build/order.json, in that order (the order matters: later files build on earlier ones)
const order = JSON.parse(read('build/order.json'));
const js = order.map(read).join('');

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
