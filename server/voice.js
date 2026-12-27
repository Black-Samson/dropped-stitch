// Gives the sweater a voice through the Deepgram connector. Like the AI key,
// the Deepgram key stays in Fly's gateway. Without the connector there is no voice.
import { addresses } from './ai.js';

let base = null, checked = 0;

export async function hasVoice() {
  if (!base && Date.now() - checked > 30000) {
    checked = Date.now();
    base = await addresses().then((all) => all.find((u) => u.includes('deepgram')) || null, () => null);
  }
  return Boolean(base);
}

/** Speech for the text as MP3, or null if it can't be made. */
export async function speak(text) {
  if (!(await hasVoice())) return null;
  try {
    const url = `${base}/v1/speak?model=${process.env.VOICE_MODEL || 'aura-2-thalia-en'}&encoding=mp3`;
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`voice answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (e) { console.error('voice:', e.message); return null; }
}
