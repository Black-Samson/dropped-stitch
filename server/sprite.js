// Asks the Sprite to restore itself to its clean copy.
// scripts/deploy.sh writes the copy's name to "clean-id" just before making it,
// so the name is still there after every wipe.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ID_FILE = process.env.CLEAN_ID_FILE || fileURLToPath(new URL('../clean-id', import.meta.url));

/**
 * Starts the reset. The reset kills this program and can also cut off its own
 * command, so an error from the command proves nothing. If we are still alive
 * a while after one, the reset really was refused, and onRefused is called.
 */
export async function wipeComputer(onRefused, patience = Number(process.env.WIPE_PATIENCE_MS || 15000)) {
  const id = (await readFile(ID_FILE, 'utf8').catch(() => '')).trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error('no clean copy has been saved yet');
  await new Promise((ok, no) => {
    const child = spawn('sprite-env', ['checkpoint', 'restore', id], { detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let said = '';
    child.stderr.on('data', (d) => { said += d; });
    child.on('error', no);
    child.on('spawn', ok);
    child.on('exit', (code) => { if (code) setTimeout(() => onRefused(said.trim().slice(0, 300)), patience); });
  });
}
