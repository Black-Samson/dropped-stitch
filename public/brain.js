// PREVIEW BRAIN. It lives in this browser tab and has no AI in it.
// The next step replaces this file with calls to the real Sprite:
// ask() will go through a Sprites connector, wipe() will restore a checkpoint.
let memory = null;
export const isPreview = true;
export const remember = async (text) => { memory = text; };
export const wipe = async () => { memory = null; };
export const ask = async () =>
  memory ? { knows: true, lines: memory.split('\n') } : { knows: false, lines: ['Nothing. We have never met.'] };
