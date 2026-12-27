// Asks the Sprite to restore itself to its clean copy.
// scripts/deploy.sh writes the copy's name to "clean-id" just before making it,
// so the name is still there after every wipe.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ID_FILE = process.env.CLEAN_ID_FILE || fileURLToPath(new URL('../clean-id', import.meta.url));

export async function wipeComputer() {
  const id = (await readFile(ID_FILE, 'utf8').catch(() => '')).trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error('no clean copy has been saved yet');
  await new Promise((ok, no) => {
    const child = spawn('sprite-env', ['checkpoint', 'restore', id], { detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let said = '';
    child.stderr.on('data', (d) => { said += d; });
    child.on('error', no);
    child.on('exit', (code) => (code ? no(new Error(`restore refused: ${said.trim().slice(0, 300)}`)) : ok()));
    // The command can outlive this program, so no quick refusal means it began.
    setTimeout(ok, 4000).unref();
  });
}
