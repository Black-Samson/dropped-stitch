// The page's line to the agent. On the Sprite it uses the real one. Where there
// is no server (the design preview) it falls back to this tab's memory.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const id = crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));
let memory = null;

// Every request has a time limit: a reset can leave one waiting on a dead line.
async function call(path, data, limit = 20000) {
  const signal = AbortSignal.timeout(limit);
  const res = await fetch(`api/${path}`, data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), signal } : { cache: 'no-store', signal });
  const j = await res.json();
  if (!res.ok) throw Object.assign(new Error(j.error), j, { status: res.status });
  return j;
}
// The computer may be restarting for another visitor, so try for a while.
async function patient(path, data) {
  for (let i = 0; ; i++) {
    try { return await call(path, data); } catch (e) { if ((e.ours && e.status < 500) || i >= 20) throw e; await wait(1000); }
  }
}
const first = call('brain').catch(() => ({}));
export const live = first.then((b) => typeof b.boot === 'string');
export const voice = first.then((b) => b.voice === true);

export async function remember(text) { if (await live) await patient('remember', { id, text }); else memory = text; }

export async function ask() {
  if (await live) return patient('ask', { id });
  return memory ? { knows: true, by: 'preview', lines: memory.split('\n') } : { knows: false, by: 'preview', lines: ['Nothing. We have never met.'] };
}

export async function chat(question) {
  if (await live) return (await patient('chat', { id, question })).text;
  return 'There is no AI in this design preview. On the live site I would answer that from your sweater.';
}

/** The agent's own words as sound. `kind` is "said" or "reply". */
export async function speak(kind) {
  const res = await fetch('api/speak', { method: 'POST', body: JSON.stringify({ id, kind }), signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('no voice');
  return res.arrayBuffer();
}

/** Wipes the agent. Returns how long the restart took, or null in the preview. */
export async function wipe(say = () => {}) {
  if (!(await live)) { memory = null; return null; }
  const before = (await patient('brain')).boot;
  let t;
  for (let i = 0; ; i++) {
    t = performance.now();
    try { await call('wipe', {}, 4000); break; } catch (e) {
      if (e.ours && e.status === 429 && i <= 8) {
        say('Its computer just restarted for someone else. Yours is next.');
        await wait(Math.min(e.retryMs || 3000, 15000));
      } else if (e.refused) throw e;
      else break; // the reset can cut the line before the reply arrives
    }
  }
  say('Restarting its computer…');
  while (performance.now() - t < 90000) {
    await wait(500);
    const now = await call('brain', null, 1500).catch(() => ({})); // no answer while it restarts
    if (now.wipeRefused) throw new Error('wipe refused');
    // The agent says how long it has been back, so our own waiting isn't counted.
    if (now.boot && now.boot !== before) return Math.max(100, performance.now() - t - now.awakeMs);
  }
  throw new Error('no restart');
}
