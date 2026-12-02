// Baut eine einzelne, eigenständige index.html (alle eigenen Module inline)
import fs from 'fs';
const order = ['chess', 'mini', 'engine', 'ui', 'openings', 'coach', 'lessons', 'net', 'themes', 'frog', 'atmos', 'japan', 'temple', 'scene', 'learn', 'app'];
const read = (n) => fs.readFileSync(`js/${n}.js`, 'utf8');

function transform(name, src) {
  const exports = [];
  const externals = [];
  src = src.replace(/^import\s+([\s\S]*?)\s+from\s+'([^']+)';\s*$/gm, (all, what, from) => {
    if (!from.startsWith('./')) { externals.push(all.trim()); return ''; }
    const mod = from.replace('./', '').replace('.js', '');
    return `const ${what.replace(/\s+as\s+/g, ': ')} = __m[${JSON.stringify(mod)}];`;
  });
  src = src.replace(/^export\s+(async\s+)?(function|class|const|let)\s+([A-Za-z_$][\w$]*)/gm, (all, a, kind, id) => { exports.push(id); return `${a || ''}${kind} ${id}`; });
  src = src.replace(/^export\s*\{([^}]*)\};?\s*$/gm, (all, list) => { list.split(',').map((s) => s.trim()).filter(Boolean).forEach((s) => exports.push(s.replace(/\s+as\s+/, ': '))); return ''; });
  return { code: `__m[${JSON.stringify(name)}] = (() => {\n${src}\nreturn { ${exports.join(', ')} };\n})();\n`, externals };
}

let externals = new Set(), body = '';
for (const n of order) { const t = transform(n, read(n)); t.externals.forEach((e) => externals.add(e)); body += `// ---- ${n}.js ----\n` + t.code; }

// Worker-Code für die Mini-Engine (klassischer Worker ohne Imports)
let wsrc = 'const __m = {};\n';
for (const n of ['chess', 'mini']) wsrc += transform(n, read(n)).code;
wsrc += "const { search } = __m.mini;\nself.onmessage = (e) => { const { id, fen, opts } = e.data; try { self.postMessage({ id, result: search(fen, opts) }); } catch (err) { self.postMessage({ id, error: String(err) }); } };\n";

const bundle = [...externals].join('\n') + `\nconst __m = {};\nglobalThis.__MINI_WORKER_SRC = ${JSON.stringify(wsrc)};\n` + body;
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/bundle.mjs', bundle);
const html = fs.readFileSync('index.html', 'utf8').replace('<script type="module" src="js/app.js"></script>', () => `<script type="module">\n${bundle.replace(/<\/script/g, '<\\/script')}\n</script>`);
fs.writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
