// Runs the real server beside a pretend Sprite: a fake checkpoint tool that
// restores a folder and restarts the server, and a fake AI gateway.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, readdir, chmod } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = 18080, site = `http://127.0.0.1:${PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const listen = (s, at) => new Promise((r) => s.listen(at, r));
const post = async (p, d) => { const r = await fetch(`${site}/api/${p}`, { method: 'POST', body: JSON.stringify(d) }); return { status: r.status, ...(await r.json()) }; };
const brain = async () => { for (let i = 0; i < 80; i++) { try { return await (await fetch(`${site}/api/brain`)).json(); } catch { await wait(100); } } throw new Error('never woke'); };

test('remember, wipe, forget, remember again', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ds-')), memory = path.join(dir, 'memory');
  await writeFile(path.join(dir, 'sprite-env'), `#!/bin/sh\necho "$@" > ${dir}/called\n(sleep 0.3; rm -rf ${memory}; kill $(cat ${dir}/pid)) >/dev/null 2>&1 &\n`);
  await chmod(path.join(dir, 'sprite-env'), 0o755);
  const sock = path.join(dir, 's.sock');
  const sprite = http.createServer((q, r) => r.end(JSON.stringify([{ id: 'v1', comment: 'other', create_time: '2026-01-01' }, { id: 'v2', comment: 'clean-brain', create_time: '2026-01-02' }])));
  let aiUp = true, seen = null;
  const gate = http.createServer(async (q, r) => {
    if (q.url === '/list') return r.end(JSON.stringify({ connected: [{ provider: 'gemini', gateway_base_url: `http://127.0.0.1:18081/v1/gateway/gemini/c1` }] }));
    let s = ''; for await (const c of q) s += c;
    seen = { headers: q.headers, body: s };
    r.statusCode = aiUp ? 200 : 429;
    r.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'You are Ada and you love soup!' }] } }] }));
  });
  await listen(sprite, sock); await listen(gate, 18081);
  let child, over = false;
  const start = () => {
    child = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, PORT, MEMORY_DIR: memory, SPRITE_SOCK: sock, GATEWAY_LIST: 'http://127.0.0.1:18081/list', WIPE_REST_MS: 300 }, stdio: 'ignore' });
    writeFile(path.join(dir, 'pid'), String(child.pid));
    child.on('exit', () => { if (!over) start(); });
  };
  start();
  t.after(() => { over = true; child.kill(); sprite.close(); gate.close(); gate.closeAllConnections(); });

  const id = randomUUID(), first = await brain();
  assert.equal((await post('ask', { id })).knows, false);
  assert.equal((await post('remember', { id, text: 'Call me: Ada\nI love: soup' })).status, 200);
  const a = await post('ask', { id });
  assert.equal(a.by, 'ai'); assert.match(seen.body, /I love: soup/); assert.equal(seen.headers.authorization, undefined);
  assert.equal((await post('ask', { id: randomUUID() })).knows, false, 'visitors cannot see each other');

  await wait(350);
  assert.equal((await post('wipe', {})).started, true);
  let now = first; while (now.boot === first.boot) { await wait(100); now = await brain(); }
  assert.equal((await post('ask', { id })).knows, false);
  assert.deepEqual(await readdir(memory).catch(() => []), []);

  aiUp = false; // a busy AI must not break the demo
  await post('remember', { id, text: 'Call me: Ada' });
  const b = await post('ask', { id });
  assert.equal(b.by, 'memory'); assert.deepEqual(b.lines, ['Call me: Ada']);

  assert.equal((await post('remember', { id: '../../x', text: 'hi' })).status, 400);
  assert.equal((await post('remember', { id, text: 'x'.repeat(5000) })).status, 413);
  assert.equal((await fetch(`${site}/..%2fserver%2findex.js`)).status, 404);
});
