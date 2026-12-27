import { knit, unravel, YARN, CAPACITY } from './codec.js';
import { draw, readPicture, W, H } from './sweater.js';
import * as brain from './brain.js';
import { eat, pickHoles } from './moths.js';

const $ = (id) => document.getElementById(id);
const canvas = $('sweater'), view = canvas.getContext('2d');
let picture = document.createElement('canvas'); // the finished sweater
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FIELDS = ['f1', 'f2', 'f3'];
const PREFIX = ['Call me: ', 'I love: ', 'Never forget: '];
let stage = 'knit';

function go(next) {
  stage = next;
  if (next === 'knit') $('said').hidden = true;
  else if (innerWidth <= 900) requestAnimationFrame(() => $('panel').scrollIntoView({ block: 'end' }));
  document.querySelectorAll('[data-stage]').forEach((el) => { el.hidden = el.dataset.stage !== next; });
  const at = { knit: 0, wipe: 1, remember: 2, done: 3 }[next];
  [...$('steps').children].forEach((li, i) => { li.classList.toggle('on', i <= at); li.toggleAttribute('aria-current', i === at); });
}

// A look inside the agent's computer, reported by the computer itself.
function inside({ disk, awakeMs }) {
  const list = document.createElement('dl'), secs = Math.round(awakeMs / 1000);
  const up = secs < 120 ? `${secs} ${secs === 1 ? 'second' : 'seconds'}` : secs < 7200 ? `${Math.round(secs / 60)} minutes` : `${Math.round(secs / 3600)} hours`;
  list.className = 'inside';
  for (const [k, v] of [['Your file on its disk', disk ? `${disk.file}, ${disk.bytes} bytes` : 'None'], ['Computer running for', up]]) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v; list.append(dt, dd);
  }
  return list;
}

function answer(slot, reply, note) {
  hush();
  $('said').hidden = false;
  $('words').textContent = reply.lines.join('\n');
  const card = $('trio').children[slot];
  card.querySelectorAll('p, dl').forEach((p) => p.remove());
  for (const line of reply.lines) { const p = document.createElement('p'); p.textContent = line; card.append(p); }
  if (!note) return;
  const small = document.createElement('p'); small.className = 'note'; small.textContent = note; card.append(small);
  if (reply.awakeMs !== undefined) card.append(inside(reply));
}
const source = (r) => ({ ai: 'Answered by the AI from its memory file.', memory: 'The AI is resting, so this is its memory file word for word.' })[r.by];
const blank = [...$('trio').children].map((c) => c.querySelector('p').textContent);
const clearAnswer = (slot) => {
  const card = $('trio').children[slot], p = document.createElement('p');
  card.querySelectorAll('p, dl').forEach((x) => x.remove());
  p.className = 'wait'; p.textContent = blank[slot]; card.append(p);
};

const showPicture = () => { view.drawImage(picture, 0, 0); };

function knitOnScreen() {
  if (calm.matches) { showPicture(); return Promise.resolve(); }
  const time = 2200, start = performance.now();
  return new Promise((done) => {
    const frame = (now) => {
      const t = Math.min(1, (now - start) / time), y = Math.round(H * (1 - t));
      view.fillStyle = '#ffc917'; view.fillRect(0, 0, W, H);
      if (t > 0) view.drawImage(picture, 0, y, W, H - y || 1, 0, y, W, H - y || 1);
      if (t < 1) { // the needle
        view.fillStyle = '#1c348a'; view.beginPath(); view.roundRect(60, y - 7, W - 120, 14, 7); view.fill();
        view.beginPath(); view.arc(W - 60, y, 22, 0, 7); view.fill();
        requestAnimationFrame(frame);
      } else done();
    };
    requestAnimationFrame(frame);
  });
}

const EXAMPLE = FIELDS.map((id) => $(id).placeholder);
const words = (list = FIELDS.map((id) => $(id).value)) => list.map((v, i) => [PREFIX[i], v.trim()]).filter(([, v]) => v).map((p) => p.join('')).join('\n');

$('tell').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = words(), button = e.target.querySelector('.go');
  if (!text) { $('status').textContent = 'Fill in at least one answer first.'; $('f1').focus(); return; }
  if (new TextEncoder().encode(text).length > CAPACITY) { $('status').textContent = 'That is too much for one sweater. Shorten an answer.'; return; }
  button.disabled = true; button.textContent = 'Knitting…'; $('status').textContent = '';
  if (innerWidth <= 900) canvas.scrollIntoView({ block: 'center' });
  try {
    draw(picture, knit(text), text);
    const reply = brain.remember(text).then(brain.ask);
    reply.catch(() => {}); // handled below, once the knitting ends
    await knitOnScreen();
    const r = await reply;
    $('caption').textContent = 'Your words chose these colours, and they’re hidden in the stitches.';
    answer(0, r, source(r));
    go('wipe');
  } catch { $('status').textContent = 'The agent isn’t answering. Wait a moment, then knit again.'; }
  button.disabled = false; button.textContent = 'Knit my sweater';
});

$('example').addEventListener('click', () => { FIELDS.forEach((id, i) => { $(id).value = EXAMPLE[i]; }); $('tell').requestSubmit(); });

$('wipe').addEventListener('click', async () => {
  const button = $('wipe');
  button.disabled = true; button.textContent = 'Wiping…'; $('status').textContent = '';
  try {
    const took = await brain.wipe((msg) => { $('status').textContent = msg; });
    const r = await brain.ask();
    if (r.knows) throw new Error('still remembers');
    answer(1, r, took && `Its whole computer was reset in ${(took / 1000).toFixed(1)} seconds. Your memory file is gone.`);
    $('status').textContent = '';
  } catch {
    $('status').textContent = 'The wipe didn’t finish. Wait a moment, then try again.';
    return;
  } finally { button.disabled = false; button.textContent = 'Wipe its brain'; }
  FIELDS.forEach((id) => { $(id).value = ''; }); // nothing kept but the picture
  $('caption').textContent = 'The only thing that remembers you.';
  go('remember');
});

// ---- voice ----
let sound = null, playing = null;
function hush() {
  if (playing) { playing.onended = null; playing.stop(); playing = null; }
  canvas.classList.remove('talking');
  document.querySelectorAll('[data-hear]').forEach((b) => { b.disabled = false; b.textContent = 'Hear the sweater say it'; });
}
document.querySelectorAll('[data-hear]').forEach((b) => b.addEventListener('click', async () => {
  if (playing) { hush(); return; }
  sound ??= new (window.AudioContext || window.webkitAudioContext)();
  sound.resume(); // phones only allow sound that starts from a tap
  b.disabled = true; b.textContent = 'Clearing its throat…';
  try {
    const clip = await sound.decodeAudioData(await brain.speak(b.dataset.hear));
    if (!b.disabled) return; // it was told to hush while we waited
    playing = sound.createBufferSource(); playing.buffer = clip; playing.connect(sound.destination);
    playing.onended = hush; playing.start();
    canvas.classList.add('talking'); b.disabled = false; b.textContent = 'Stop';
  } catch { hush(); b.textContent = 'It lost its voice. Try again'; }
}));

// ---- moths ----
let whole = null; // a copy of the picture from before the first bite
const mend = () => { if (whole) picture.getContext('2d').drawImage(whole, 0, 0); whole = null; $('mend').hidden = true; $('moths').textContent = 'Send in the moths first'; };
$('moths').addEventListener('click', async () => {
  const buttons = [$('moths'), $('mend'), $('show')];
  buttons.forEach((b) => { b.disabled = true; });
  $('error').hidden = true;
  if (!whole) { whole = document.createElement('canvas'); whole.width = W; whole.height = H; whole.getContext('2d').drawImage(picture, 0, 0); }
  if (innerWidth <= 900) canvas.scrollIntoView({ block: 'center' });
  await eat(picture, view, pickHoles(), calm.matches);
  const now = readPicture(picture), eaten = readPicture(whole).filter((v, i) => v !== now[i]).length;
  $('caption').textContent = `The moths ate ${eaten} of the stitches that hold your words.`;
  $('moths').textContent = 'Send in more moths'; $('mend').hidden = false;
  buttons.forEach((b) => { b.disabled = false; });
});
$('mend').addEventListener('click', () => { mend(); showPicture(); $('error').hidden = true; $('caption').textContent = 'Good as new, which was never very good.'; });

async function readBack(image) {
  $('error').hidden = true;
  let read;
  try { read = unravel(readPicture(image)); } catch {
    $('error').textContent = image === picture && whole
      ? 'The moths ate too much, and it won’t guess. Mend the holes and try again.'
      : 'It can’t read that picture. Use the whole sweater picture you saved here, without cropping it.';
    $('error').hidden = false;
    return;
  }
  const { text, repaired } = read;
  $('show').disabled = true;
  try {
    if (image !== picture || whole) { whole = null; mend(); draw(picture, knit(text), text); showPicture(); }
    await brain.remember(text);
    const r = await brain.ask();
    answer(2, r, source(r));
    $('readout').textContent = repaired
      ? `It read every word, even with ${repaired} damaged ${repaired === 1 ? 'spot' : 'spots'}, and knitted the holes shut.`
      : 'It read every word straight from the picture.';
    $('caption').textContent = 'Read, stitch by stitch.';
    go('done');
  } catch {
    $('error').textContent = 'It read the sweater, but the agent isn’t answering. Wait a moment, then try again.';
    $('error').hidden = false;
  }
  $('show').disabled = false;
}
$('show').addEventListener('click', () => readBack(picture));
$('file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file), img = new Image();
  img.src = url;
  try { await img.decode(); await readBack(img); } catch { $('error').textContent = 'That file isn’t a picture it can open. Try the PNG you saved here.'; $('error').hidden = false; }
  URL.revokeObjectURL(url);
});

document.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', async () => {
  const data = await new Promise((r) => picture.toBlob(r, 'image/png'));
  const filename = 'my-ugly-sweater.png';
  try {
    if (window.claude?.use) {
      const d = await window.claude.use('downloads');
      if (!d) throw new Error('no downloads');
      await d.save({ filename, data });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(data); a.download = filename; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    $('status').textContent = 'Sweater picture saved.';
  } catch { $('status').textContent = 'It wasn’t saved. Press and hold the sweater to save it instead.'; }
}));

$('chat').addEventListener('submit', async (e) => {
  e.preventDefault();
  const question = $('question').value.trim(), box = $('reply'), button = e.target.querySelector('.go'), hear = document.querySelector('[data-hear=reply]');
  if (!question) { $('question').focus(); return; }
  hush(); hear.hidden = true;
  button.disabled = true; $('answer').hidden = false; box.textContent = 'Checking its sweater…';
  try { box.textContent = await brain.chat(question); hear.hidden = !(await brain.voice); } catch { box.textContent = 'It didn’t answer. Wait a moment, then ask again.'; }
  button.disabled = false;
});
document.querySelectorAll('.ideas button').forEach((b) => b.addEventListener('click', () => { $('question').value = b.textContent; $('chat').requestSubmit(); }));

$('again').addEventListener('click', () => { mend(); $('question').value = ''; $('answer').hidden = true;  [0, 1, 2].forEach(clearAnswer); $('status').textContent = ''; $('caption').textContent = 'Tell it something new.'; go('knit'); $('f1').focus(); });

function setLabels(on) {
  document.documentElement.classList.toggle('labels-on', on);
  $('labels').setAttribute('aria-pressed', on);
  $('labels').textContent = on ? 'Hide labels' : 'Show labels';
}
$('labels').addEventListener('click', () => setLabels(!document.documentElement.classList.contains('labels-on')));

function spell() {
  $('swatch').replaceChildren(...[...$('word').value].map((ch) => {
    const box = document.createElement('div'), row = document.createElement('span'), name = document.createElement('b');
    const bits = [...new TextEncoder().encode(ch)].map((v) => v.toString(2).padStart(8, '0')).join('');
    for (const three of bits.match(/.{1,3}/g)) { const s = document.createElement('i'); s.style.background = `rgb(${YARN[parseInt(three.padEnd(3, '0'), 2)]})`; row.append(s); }
    name.textContent = ch === ' ' ? '\u00a0' : ch;
    box.append(row, name); return box;
  }));
}
$('word').addEventListener('input', spell);
spell();

// first view: a finished example, so the page never opens empty
draw(picture, knit(words(EXAMPLE)), words(EXAMPLE)); showPicture();
$('caption').textContent = 'An example, already knitted.';
go('knit');

brain.live.then((on) => {
  // Section labels are for design feedback, so only the preview ever shows them.
  if (on) return;
  $('labels').hidden = false; setLabels(true);
  $('stage-name').textContent = 'This is the design preview';
  $('stage-note').textContent = 'The knitting and reading are real. There is no AI here, and the wipe only clears this browser tab.';
});

brain.voice.then((on) => {
  if (on) $('stage-note').textContent = 'Its whole computer goes back to a clean copy. Your words also pass through an AI service when it answers you, and a voice service if you ask to hear it.';
  document.querySelector('[data-hear=said]').hidden = !on;
});

const hot = window.claude?.hot; // keeps typed answers when a new preview is published
hot?.snapshot?.(() => ({ f: stage === 'knit' ? FIELDS.map((id) => $(id).value) : null }));
hot?.ready?.((d) => d?.f?.forEach((v, i) => { $(FIELDS[i]).value = v; }));
