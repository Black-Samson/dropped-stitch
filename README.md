# Dropped Stitch

An agent whose only memory is an ugly sweater. Tell it about yourself and it knits your words into the stitches. Wipe its brain, hand the sweater back, and it knows you again.

**Try it:** https://dropped-stitch-b64eg.sprites.app

Built for [Fly.io Hack-mas 2026](https://fly.io/hackmas) by Black-Samson, with an AI coding assistant.

## What you can do

1. **Knit:** tell it three things. Your words choose the colours and are hidden in the stitches.
2. **Wipe:** reset its whole computer. It no longer knows you.
3. **Send in the moths:** let them eat holes in the picture, if you dare.
4. **Remember:** hand back the sweater. It reads you out of what is left and can answer questions with you in mind.

It can also say its answers out loud.

After each step the page shows what is really on the agent's disk.

Opened without the server, the page falls back to a preview that has no AI and keeps memory in the browser tab.

## How the wipe works

1. Memory is one small file per visitor on the Sprite's disk.
2. A wipe restores the Sprite to its clean checkpoint, saved before anyone visited. The computer restarts without the file.
3. The visitor still holds the sweater picture. The page reads the words out of it and hands them back.

The AI is reached through a Sprites connector, so its key never enters the Sprite. If the AI is busy, the agent reads out its memory file and says so. Its voice comes from Deepgram through a second connector. Without that connector, the voice buttons don't appear.

Known limits: a wipe resets the Sprite for everyone, so wipes take turns. Fly may keep automatic checkpoints for a while, so this is a reset, not certified data deletion.

## Measured results

On the live site on 27 December 2026, one wipe reset the whole Sprite in 3.4 seconds. The page shows the time for every wipe.

100 different texts were knitted, saved in five ways and read back in Chrome.

| Picture saved as | Read back perfectly |
|---|---|
| PNG, full size | 100 of 100 |
| PNG, half size | 100 of 100 |
| JPEG 80%, full size | 100 of 100 |
| JPEG 70%, half size | 100 of 100 |
| JPEG 50%, 800 px wide | 100 of 100 |

Moths were also sent at 100 sweaters. Each visit eats six holes.

| Visits | Word stitches eaten, on average | Read back perfectly | Refused | Misread |
|---|---|---|---|---|
| 1 to 5 | 19 to 98 | 100 of 100 | 0 | 0 |
| 6 | 117 | 96 of 100 | 4 | 0 |
| 7 | 135 | 79 of 100 | 21 | 0 |
| 8 | 154 | 51 of 100 | 49 | 0 |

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
- `public/moths.js`: eats the holes
- `public/brain.js`: connects the page to the agent, or runs the preview
- `server/`: the agent, its wipe, its AI connection and its voice
- `test/`, `scripts/`: tests and the proof run

Fonts: Chango and Figtree, both under the SIL Open Font License.
