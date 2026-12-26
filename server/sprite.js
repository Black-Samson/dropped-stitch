// Asks the Sprite to restore itself to the checkpoint named "clean-brain".
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const SOCK = process.env.SPRITE_SOCK || '/.sprite/api.sock';
const run = promisify(execFile);

const checkpoints = () => new Promise((ok, no) => {
  const req = http.get({ socketPath: SOCK, path: '/v1/checkpoints', headers: { host: 'sprite' }, timeout: 8000 }, (res) => {
    let s = '';
    res.on('data', (d) => { s += d; });
    res.on('end', () => {
      try { const j = JSON.parse(s); ok(Array.isArray(j) ? j : j.checkpoints || []); } catch { no(new Error('could not read the checkpoint list')); }
    });
  });
  req.on('timeout', () => req.destroy(new Error('checkpoint list timed out')));
  req.on('error', no);
});

export async function wipeComputer() {
  const clean = (await checkpoints()).filter((c) => c.comment === 'clean-brain')
    .sort((a, b) => String(a.create_time).localeCompare(String(b.create_time))).pop();
  if (!clean || !/^v[\w.]+$/.test(clean.id)) throw new Error('no clean-brain checkpoint');
  await run('sprite-env', ['checkpoints', 'restore', clean.id], { timeout: 15000 });
}
