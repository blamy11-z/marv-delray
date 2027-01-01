# Two minutes with Marv

1. **Open the site and wait ten seconds.** The jacket sews itself together, Sam leaves a message in Tokyo, and it is said in Chicago fifteen hours later. Drag the white dot: it is the whole night.
2. **Press "Give him a message".** Two first names, two cities, no sign-up. You get a link.
3. **You do not have to wait.** Every midnight has passed, so he says your message in about ten seconds, in the voice he had left at the end.
4. **Open the app.** All 38 countdowns are there the way they went out, with what he said and who was named. Start with the last one, Baker Island, where nobody lives.

## What to look at in the code

- `agent/gateway.js`: every outside call goes through a Sprites connector. There is no key in the Sprite or in this repository.
- `agent/tick.js`: the automation. Four minutes of the hour cover all 38 midnights, and a test proves it.
- `agent/check.js`: what sends a line back to him: a number, a country, a state or a big city that is not in his notes, a rude word, a body he does not have. It cannot check what a sentence means. The front page shows the draft it refused in Chicago.
- `test/server.test.js`: words stay secret until their midnight, a message without a clear yes never goes on air, and a message that was taken back is cut out of the show.

## The tacky part

One jacket. 3,800 sequins, each one lit on its own. Brush them the wrong way and they turn blue. A red bow tie. No head.
