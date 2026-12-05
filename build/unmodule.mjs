// The page is one file, so the build joins the source modules into one script: their import lines come out and
// `export ` is dropped from declarations. (sim/compare.mjs uses this too, to load another checkout.)
export const unmodule = src => src
  .replace(/^import (\{[^}]*\} from )?'[^']*';\n/gm, '')
  .replace(/^export \* from '[^']*';\n/gm, '')
  .replace(/^export (?=(async function|function|const|let|var|class)\b)/gm, '');
