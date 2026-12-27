# Dropped Stitch

An agent whose only memory is an ugly sweater. Tell it about yourself and it knits your words into the stitches. Wipe its brain, hand the sweater back, and it knows you again.

Built for [Fly.io Hack-mas 2026](https://fly.io/hackmas).

## Status

| Part | State |
|---|---|
| Words to stitches and back | Working, tested |
| Reading a saved or resized sweater picture | Working, tested |
| Website | First version |
| Real wipe on a Fly.io Sprite | Written, tested against a stand-in, not yet run on a Sprite |
| AI through a Sprites connector | Written, tested against a stand-in, not yet run on a Sprite |

Opened without the server, the page falls back to a preview that has no AI and keeps memory in the browser tab.

## How the wipe works

1. Memory is one small file per visitor on the Sprite's disk.
2. A wipe restores the Sprite to its clean checkpoint, saved before anyone visited. The computer restarts without the file.
3. The visitor still holds the sweater picture. The page reads the words out of it and hands them back.

The AI is reached through a Sprites connector, so its key never enters the Sprite. If the AI is busy, the agent reads out its memory file and says so.

Known limits: a wipe resets the Sprite for everyone, so wipes take turns. Fly may keep automatic checkpoints for a while, so this is a reset, not certified data deletion.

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
npm start         # opens on port 8080
bash scripts/deploy.sh   # sends the last commit to your Sprite, needs the fly tool
npm test          # stitch and agent tests, needs Node 20 or later
npm run proof     # the table above, needs Python, Playwright and Chrome
```

## Folders

- `public/codec.js`: words to yarn colours and back, with Reed-Solomon repair
- `public/sweater.js`: draws the sweater and reads a picture of one
- `public/style-of.js`: picks each sweater's colours, picture and name from the words
- `public/brain.js`: connects the page to the agent, or runs the preview
- `server/`: the agent, its wipe and its AI connection
- `test/`, `scripts/`: tests and the proof run

Fonts: Chango and Figtree, both under the SIL Open Font License.
