import { knit, unravel, YARN, CAPACITY } from './codec.js';
import { draw, readPicture, W, H } from './sweater.js';
import * as brain from './brain.js';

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

function answer(slot, reply, note) {
  $('said').hidden = false;
  $('words').textContent = reply.lines.join('\n');
  const card = $('trio').children[slot];
  card.querySelectorAll('p').forEach((p) => p.remove());
  for (const line of reply.lines) { const p = document.createElement('p'); p.textContent = line; card.append(p); }
  if (!note) return;
  const small = document.createElement('p'); small.className = 'note'; small.textContent = note; card.append(small);
}
const source = (r) => ({ ai: 'Answered by the AI from its memory file.', memory: 'The AI is resting, so this is its memory file word for word.' })[r.by];
const blank = [...$('trio').children].map((c) => c.querySelector('p').textContent);
const clearAnswer = (slot) => {
  const card = $('trio').children[slot], p = document.createElement('p');
  card.querySelectorAll('p').forEach((x) => x.remove());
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

async function readBack(image) {
  $('error').hidden = true;
  let read;
  try { read = unravel(readPicture(image)); } catch {
    $('error').textContent = 'It can’t read that picture. Use the whole sweater picture you saved here, without cropping it.';
    $('error').hidden = false;
    return;
  }
  const { text, repaired } = read;
  $('show').disabled = true;
  try {
    if (image !== picture) { draw(picture, knit(text), text); showPicture(); }
    await brain.remember(text);
    const r = await brain.ask();
    answer(2, r, source(r));
    $('readout').textContent = repaired
      ? `It read every word from the picture and repaired ${repaired} damaged ${repaired === 1 ? 'spot' : 'spots'} on the way.`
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

$('again').addEventListener('click', () => { [0, 1, 2].forEach(clearAnswer); $('status').textContent = ''; $('caption').textContent = 'Tell it something new.'; go('knit'); $('f1').focus(); });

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
  if (!on) { $('labels').hidden = false; setLabels(true); return; }
  $('stage-name').textContent = 'The wipe is a real reset';
  $('stage-note').textContent = 'Its whole computer goes back to a clean copy. Your words also pass through an AI service when it answers you.';
});

const hot = window.claude?.hot; // keeps typed answers when a new preview is published
hot?.snapshot?.(() => ({ f: stage === 'knit' ? FIELDS.map((id) => $(id).value) : null }));
hot?.ready?.((d) => d?.f?.forEach((v, i) => { $(FIELDS[i]).value = v; }));
