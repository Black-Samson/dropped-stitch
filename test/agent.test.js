// Runs the real server beside a pretend Sprite: a fake checkpoint tool that
// restores a folder and restarts the server, and a fake AI gateway.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, readdir, readFile, chmod } from 'node:fs/promises';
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
  await writeFile(path.join(dir, 'sprite-env'), `#!/bin/sh\necho "$@" > ${dir}/called\n(sleep 0.3; rm -rf ${memory}; kill $(cat ${dir}/pid)) >/dev/null 2>&1 &\necho internal_error >&2; exit 1\n`);
  await chmod(path.join(dir, 'sprite-env'), 0o755);
  await writeFile(path.join(dir, 'clean-id'), 'clean-1\n');
  let aiUp = true, seen = null, heard = null;
  const gate = http.createServer(async (q, r) => {
    if (q.url === '/list') return r.end(JSON.stringify({ connections: [{ provider: 'gemini', gateway_base_url: `http://127.0.0.1:18081/v1/gateway/gemini/c1` }, { provider: 'deepgram', gateway_base_url: 'http://127.0.0.1:18081/v1/gateway/deepgram/d1' }] }));
    if (q.url.includes('/v1beta/models?')) return r.end(JSON.stringify({ models: ['gemini-2.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-9-pro'].map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ['generateContent'] })) }));
    let s = ''; for await (const c of q) s += c;
    if (q.url.includes('/deepgram/')) { heard = { url: q.url, body: s, headers: q.headers }; return r.end(Buffer.from('mp3 bytes')); }
    seen = { url: q.url, headers: q.headers, body: s };
    r.statusCode = aiUp ? 200 : 429;
    r.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'You are Ada and you love soup!' }] } }] }));
  });
  await listen(gate, 18081);
  let child, over = false;
  const start = () => {
    child = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, PORT, MEMORY_DIR: memory, CLEAN_ID_FILE: path.join(dir, 'clean-id'), GATEWAY_LIST: 'http://127.0.0.1:18081/list', WIPE_REST_MS: 300, WIPE_PATIENCE_MS: 1000 }, stdio: 'ignore' });
    writeFile(path.join(dir, 'pid'), String(child.pid));
    child.on('exit', () => { if (!over) start(); });
  };
  start();
  t.after(() => { over = true; child.kill(); gate.close(); gate.closeAllConnections(); });

  const id = randomUUID(), first = await brain();
  assert.equal((await post('ask', { id })).knows, false);
  assert.equal((await post('remember', { id, text: 'Call me: Ada\nI love: soup' })).status, 200);
  const a = await post('ask', { id });
  assert.equal(a.by, 'ai'); assert.match(seen.url, /gemini-3\.5-flash-lite:generateContent/); assert.match(seen.body, /I love: soup/); assert.equal(seen.headers.authorization, undefined);
  assert.equal(a.disk.bytes, 25);
  const c = await post('chat', { id, question: 'Plan my evening' });
  assert.equal(c.by, 'ai'); assert.match(seen.body, /I love: soup/); assert.match(seen.body, /Plan my evening/);
  const say = (d) => fetch(`${site}/api/speak`, { method: 'POST', body: JSON.stringify(d) });
  const clip = await say({ id, kind: 'reply', text: 'read my own advert' });
  assert.equal(clip.headers.get('content-type'), 'audio/mpeg'); assert.equal(await clip.text(), 'mp3 bytes');
  assert.match(heard.url, /v1\/speak\?model=aura/); assert.equal(heard.body, JSON.stringify({ text: c.text }));
  assert.equal(heard.headers.authorization, undefined);
  assert.equal((await say({ id: randomUUID(), kind: 'said' })).status, 404);
  assert.equal((await brain()).voice, true);
  assert.equal((await post('chat', { id: randomUUID(), question: 'hi' })).by, 'no memory');
  assert.equal((await post('chat', { id, question: 'x'.repeat(201) })).status, 400);
  assert.equal((await post('ask', { id: randomUUID() })).knows, false, 'visitors cannot see each other');

  await wait(350);
  assert.equal((await post('wipe', {})).started, true);
  let now = first; while (now.boot === first.boot) { await wait(100); now = await brain(); }
  assert.equal((await readFile(path.join(dir, 'called'), 'utf8')).trim(), 'checkpoint restore clean-1');
  assert.equal((await post('ask', { id })).knows, false);
  assert.deepEqual(await readdir(memory).catch(() => []), []);

  // a reset that truly never happens must be reported
  await writeFile(path.join(dir, 'sprite-env'), '#!/bin/sh\necho nope >&2; exit 1\n');
  await wait(350);
  assert.equal((await post('wipe', {})).started, true);
  assert.equal((await brain()).wipeRefused, false);
  await wait(1300);
  assert.equal((await brain()).wipeRefused, true);

  aiUp = false; // a busy AI must not break the demo
  await post('remember', { id, text: 'Call me: Ada' });
  const b = await post('ask', { id });
  assert.equal(b.by, 'memory'); assert.deepEqual(b.lines, ['Call me: Ada']);

  assert.equal((await post('remember', { id: '../../x', text: 'hi' })).status, 400);
  assert.equal((await post('remember', { id, text: 'x'.repeat(5000) })).status, 413);
  assert.equal((await fetch(`${site}/..%2fserver%2findex.js`)).status, 404);
});
