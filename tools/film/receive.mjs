// Takes the frames and sound notes of the trailer from the page and writes them to art/film. Local only.  node tools/film/receive.mjs
import { createServer } from 'node:http'; import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const out = join(dirname(fileURLToPath(import.meta.url)), '../../../art/film/shots');
createServer((q, r) => {
  r.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173'); { const g = /^\/([a-z0-9_]+)\/sound$/.exec(q.url); if (q.method === 'GET' && g && existsSync(join(out, g[1], 'sound.json'))) { r.end(readFileSync(join(out, g[1], 'sound.json'))); return; } }
  if (q.method !== 'POST' || q.headers.origin !== 'http://localhost:5173') { r.writeHead(403).end(); return; }
  const m = /^\/([a-z0-9_]+)\/(clear|sound|pcm|card|\d{5})$/.exec(q.url); if (!m) { r.writeHead(400).end(); return; }
  const d = join(out, m[1]), l = []; q.on('data', (c) => l.push(c)); q.on('end', () => { if (m[2] === 'clear') { if (existsSync(d)) rmSync(d, { recursive: true }); mkdirSync(d, { recursive: true }); } else writeFileSync(join(d, m[2] === 'card' ? 'card.png' : m[2] === 'pcm' ? 'game.f32' : m[2] === 'sound' ? 'sound.json' : m[2] + '.jpg'), Buffer.concat(l)); r.end('ok'); });
}).listen(5199, '127.0.0.1', () => console.log('film on 5199'));
