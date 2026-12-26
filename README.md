# Dropped Stitch

An agent whose only memory is an ugly sweater. Tell it about yourself and it knits your words into the stitches. Wipe its brain, hand the sweater back, and it knows you again.

Built for [Fly.io Hack-mas 2026](https://fly.io/hackmas).

## Status

| Part | State |
|---|---|
| Words to stitches and back | Working, tested |
| Reading a saved or resized sweater picture | Working, tested |
| Website | First version |
| Real wipe on a Fly.io Sprite | Not started |
| AI through a Sprites connector | Not started |

Until the last two are done, `public/brain.js` is a stand-in that runs in the browser tab and has no AI.

## Measured result

100 different texts were knitted, saved in five ways and read back in Chrome.

| Picture saved as | Read back perfectly |
|---|---|
| PNG, full size | 100 of 100 |
| PNG, half size | 100 of 100 |
| JPEG 80%, full size | 100 of 100 |
| JPEG 70%, half size | 100 of 100 |
| JPEG 50%, 800 px wide | 100 of 100 |

Cropped pictures and photos of a screen are not supported.

## Run it

```
python3 -m http.server 8080 -d public
npm test          # stitch tests, needs Node 20 or later
npm run proof     # the table above, needs Python, Playwright and Chrome
```

## Folders

- `public/codec.js`: words to yarn colours and back, with Reed-Solomon repair
- `public/sweater.js`: draws the sweater and reads a picture of one
- `public/brain.js`: the agent's memory (stand-in for now)
- `test/`, `scripts/`: tests and the proof run

Fonts: Chango and Figtree, both under the SIL Open Font License.
