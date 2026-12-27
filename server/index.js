// The agent. Runs on one Fly.io Sprite, with no packages to install.
// Memory is a file on the Sprite's disk. A wipe restores the whole computer
// to its "clean-brain" checkpoint, which restarts this program too.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { wipeComputer } from './sprite.js';
import { think } from './ai.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const MEMORY = process.env.MEMORY_DIR || fileURLToPath(new URL('../memory/', import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const REST = Number(process.env.WIPE_REST_MS || 12000); // gap between wipes
const BOOT = randomUUID(), BOOTED = Date.now();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
let wiping = false, refused = false;

const send = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};
const fail = (code, message, extra) => Object.assign(new Error(message), { code, extra });

async function body(req) {
  let size = 0; const parts = [];
  for await (const p of req) { size += p.length; if (size > 4096) throw fail(413, 'Too much text'); parts.push(p); }
  try { return JSON.parse(Buffer.concat(parts).toString() || '{}'); } catch { throw fail(400, 'Bad request'); }
}
const fileFor = (id) => {
  if (!/^[a-f0-9-]{36}$/.test(id || '')) throw fail(400, 'Bad visitor id');
  return path.join(MEMORY, `${id}.txt`);
};

// Each visitor gets a small number of AI answers a minute.
const recent = new Map();
function mayAsk(ip) {
  const now = Date.now(), list = (recent.get(ip) || []).filter((t) => now - t < 60000);
  if (recent.size > 5000) recent.clear();
  recent.set(ip, list);
  if (list.length >= 8) return false;
  list.push(now); return true;
}

const routes = {
  'GET /api/brain': async () => ({ boot: BOOT, awakeMs: Date.now() - BOOTED, wipeRefused: refused }),
  'POST /api/remember': async ({ id, text }) => {
    const file = fileFor(id);
    if (typeof text !== 'string' || !text.trim() || Buffer.byteLength(text) > 700) throw fail(400, 'Bad text');
    await mkdir(MEMORY, { recursive: true });
    await writeFile(file, text);
    return { saved: true };
  },
  'POST /api/ask': async ({ id }, ip) => {
    const memory = await readFile(fileFor(id), 'utf8').catch(() => null);
    // With no memory file there is nothing to send to the AI, so we don't.
    if (memory === null) return { knows: false, by: 'no memory', lines: ['Nothing. We have never met.'] };
    const said = mayAsk(ip) ? await think(memory) : null;
    return said ? { knows: true, by: 'ai', lines: [said] } : { knows: true, by: 'memory', lines: memory.split('\n') };
  },
  'POST /api/wipe': async () => {
    const wait = REST - (Date.now() - BOOTED);
    if (wiping) throw fail(429, 'A wipe is already running', { retryMs: 3000 });
    if (wait > 0) throw fail(429, 'It just woke up', { retryMs: wait });
    wiping = true; refused = false;
    try { await wipeComputer((why) => { wiping = false; refused = true; console.error('wipe refused:', why); }); } catch (e) { wiping = false; console.error('wipe failed:', e.message); throw fail(503, 'The wipe did not start', { refused: true }); }
    setTimeout(() => { wiping = false; }, 60000).unref(); // if the restart never came
    return { started: true, boot: BOOT };
  },
};

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  try {
    if (pathname.startsWith('/api/')) {
      const route = routes[`${req.method} ${pathname}`];
      if (!route) throw fail(404, 'Not found');
      const ip = String(req.headers['fly-client-ip'] || req.socket.remoteAddress);
      return send(res, 200, await route(req.method === 'POST' ? await body(req) : {}, ip));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw fail(405, 'Not allowed');
    const file = path.join(PUBLIC, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!file.startsWith(PUBLIC)) throw fail(404, 'Not found');
    await access(file).catch(() => { throw fail(404, 'Not found'); });
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'x-content-type-options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (e) {
    const code = Number.isInteger(e.code) ? e.code : 500;
    if (code === 500) console.error(e);
    send(res, code, { error: code === 500 ? 'Something broke' : e.message, ours: true, ...e.extra });
  }
}).listen(PORT, () => console.log(`Dropped Stitch is awake on port ${PORT}`));
