// Builds the single-file Card Editor page (dist/editor.html) from the source files: the card sets and the engine
// (cards/, engine/), the playtest's card face (web/card-face.js) and the editor (editor/), joined in the order
// build/order-editor.json gives, with the playtest's stylesheets so a card looks the same in both.
// Usage: node build/build-editor.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unmodule } from './unmodule.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');
const order = JSON.parse(read('build/order-editor.json'));
const js = order.map(p => unmodule(read(p))).join('');
const inline = css => css.replace(/\{\{asset:([^:}]+):([^}]+)\}\}/g,
  (_, mime, p) => `data:${mime};base64,${readFileSync(join(root, p)).toString('base64')}`);
const styles = '<style>' + read('web/styles/main.css') + '</style>'
  + '<style>' + inline(read('web/styles/assets.css')) + '</style>'
  + '<style>' + read('editor/editor.css') + '</style>';
const page = read('editor/page.html').split('{{styles}}').join(styles).split('{{script}}').join('<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>');
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/editor.html'), page);
console.log(`dist/editor.html: ${page.length} characters from ${order.length} script files`);
