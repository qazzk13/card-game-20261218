// Lantern Duels entry point (Node 22, no dependencies).
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts   hand in game/ + screenshots/ + dossier.json
//   node main.ts --serve   also serve game/ at http://localhost:8137
//
// The game itself is plain static files under game/ and needs no server;
// this program only packages the dossier the judges read.

import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, statSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));

const CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
};

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true, mode: 0o755 });
  for (const name of readdirSync(from)) {
    const src = join(from, name);
    const dst = join(to, name);
    if (statSync(src).isDirectory()) copyTree(src, dst);
    else writeFileSync(dst, readFileSync(src), { mode: 0o644 });
  }
}

function rebuildDossier(): number {
  // The grader mounts the repository read-only and hands in /output, so the
  // game, screenshots and dossier all go to the output directory, never root.
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  copyTree(join(root, 'game'), join(out, 'game'));
  copyTree(join(root, 'screenshots'), join(out, 'screenshots'));
  const bytes = buildDossier(out, CAPS);
  writeFileSync(join(out, 'dossier.json'), bytes, { mode: 0o644 });
  return bytes.length;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};

function serveGame(port: number): void {
  const gameDir = join(root, 'game');
  createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = join(gameDir, rel === '/' || rel === '.' ? 'index.html' : rel);
    if (!file.startsWith(gameDir) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  }).listen(port, () => console.log(`Lantern Duels at http://localhost:${port}`));
}

const size = rebuildDossier();
console.log(`dossier.json rebuilt (${size} bytes)`);
if (process.argv.includes('--serve')) serveGame(8137);
