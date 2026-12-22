// Cuts the fighters' heads out of their photos (dev only).
//   node tools/heads/server.mjs <folder with the new photos>
// then open http://127.0.0.1:5199/tool/index.html, check each head, and run saveAll() in the console.
// The heads and their traced outlines are listed in heads.js.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, '../..');
const ROOTS = {
  new: path.resolve(process.argv[2] || path.join(game, 'public/images/fighters')),
  old: path.join(game, 'public/images/fighters'),
  heads: path.join(game, 'public/images/heads'),
  tool: here,
};
const OUT = path.join(game, 'public/images/heads');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (req.method === 'POST' && url.startsWith('/save/')) {
    const key = url.slice(6).replace(/[^a-z0-9]/g, '');
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(path.join(OUT, key + '.png'), Buffer.from(body.replace(/^data:image\/png;base64,/, ''), 'base64'));
      res.end('saved ' + key);
    });
    return;
  }
  const [, root, ...rest] = url.split('/');
  const file = ROOTS[root] && path.join(ROOTS[root], ...rest);
  if (!file || !fs.existsSync(file)) { res.statusCode = 404; res.end('no'); return; }
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(file).pipe(res);
}).listen(5199, '127.0.0.1', () => console.log('cutter on http://127.0.0.1:5199/tool/index.html'));
