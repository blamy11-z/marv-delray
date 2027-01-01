# Marv Delray

He hosts every midnight on Earth.

Marv is an AI with no body and one sequined jacket. On New Year's Eve 2026 he counted down all 38 midnights, from Kiritimati to the empty Baker Island, 26 hours in one go. A sequin fell off the jacket every 24.6 seconds. His voice got lower, slower and rougher. By the end there was nothing left on him except the red stones, and those are people.

All of it is kept: https://marv-camjc.sprites.app

He tells it himself in under two minutes: https://youtu.be/1UC9SK2JerU

A stone is a message. You tell Marv who you miss and in which city. On the night he held on to your words until the year changed *there* and said them then, on the show if there was room. Now that it is 2027 everywhere, he says a new message right away. Either way the recording stays at a link you can send. "Dana. Sam has been in 2027 for fifteen hours. It's fine so far. Sam says: sorry about the lamp."

Made for [Fly.io Hack-mas 2026](https://fly.io/hackmas/).

## How one midnight happens

| When | What |
| --- | --- |
| 10 minutes before | A Sprites automation wakes the Sprite. Marv reads his notes: the city, up to three sourced facts, how many hours he has been awake, how many sequins are left, one idea to start from (we wrote those, `data/places.json`), and in every third city his own diary from earlier. |
| a few seconds later | Gemini writes the greeting and a line for the diary. `agent/check.js` reads it. A number, a country, a state or a big city that is not in the notes (he may count his own buttons, up to four), a rude word, or a hint that he is human sends it back with the reason. After three refusals, or when the model stays silent, he uses spare lines written in advance, and the archive says so. |
| right after | Deepgram gives him a voice. `agent/wear.js` ages it: lower, slower, more grit, by the hour. |
| 75 seconds before | The list of messages closes. Every message gets its own recording. Ten go on the show. |
| about half a minute before | One sound file with a known zero is handed to every open page, so all of them say "one" in the same second. The messages in it, words and sound, are held back until zero. |
| after | A copy of the midnight, without the messages, goes to Box. |

What people wrote never reaches the model that writes his jokes. It is read out word for word by code, so a message cannot give him orders and cannot leak early. A second, separate question to Gemini decides whether a message may go on the show. Only a clear yes does it; without an answer the link still plays it.

## How the night went

From December 31, 10:00 UTC to January 1, 12:00 UTC, counted from the logs on the Sprite:

- **38 of 38 midnights went out.** Every one was finished more than a minute before its zero, and all 38 copies are in Box.
- **He wrote 62 drafts and code refused 26.** 19 cities passed on the first draft. A little over half of the complaints were about copying the idea we gave him, the rest about a number or a city that was not in his notes, or about repeating himself.
- **Sydney got spare lines.** Three drafts were refused there, so he read what we had written in advance. The archive says so. New York had three refusals too, but one was only for its diary line: he said that greeting, and the diary line there is ours.
- **Eight times the first call to Gemini failed,** seconds after the Sprite woke up. He waited, tried again, and nobody heard it. That is what the ten minutes are for.

## Where the Sprite comes in

- **One Sprite, no keys on it.** `agent/gateway.js` asks `sprite.internal` which connectors this Sprite may use and calls them through the gateway. Gemini writes, Deepgram speaks, Box keeps the copies.
- **Two automations,** one for December 31 and one for January 1, run `agent/tick.js` at 5, 20, 35 and 50 minutes past the hour. Every midnight on Earth falls on a quarter hour, so that is always ten minutes before one. The command stays until the midnight is over and lets the Sprite go back to sleep.
- **A service** runs `agent/server.js`: the site, the messages, the show. It is one process on plain Node, no packages.
- **A spare for everything.** If Gemini is silent he waits, asks other models, and then uses his own old lines. If Deepgram is silent, the ten numbers and those lines are on the disk already, recorded before the night (`scripts/stock.js`). Every wait has an end: 45 seconds before zero he stops waiting for voices and puts the show together, and a message that missed it is still played by its link. The archive says when a line was a spare one.
- **The disk** is his memory. Messages, diary and recordings are files, written beside and then renamed, so a restart in the middle of the night loses nothing.

## Run it

You need Node 22 or newer and `ffmpeg`.

```sh
npm run fonts   # the two display fonts may not be passed on in a repository
npm test        # with a fake voice and a fake writer, no keys needed
```

On a laptop there is no gateway, so the same code takes `DEEPGRAM_API_KEY` and `GEMINI_API_KEY` from the environment:

```sh
# the whole night again in half an hour, the first midnight a minute from now
MARV_START=$(node -p "new Date(Date.now() + 60000).toISOString()") MARV_SPEED=52 npm start
```

On a Sprite, after adding the Deepgram, Gemini and Box connectors in the Fly.io dashboard:

```sh
sh scripts/sprite.sh   # ffmpeg, the fonts, one service and the two automations
```

## What is where

```
agent/night.js     the clock of the night        agent/show.js     one midnight, notes to sound file
agent/script.js    what he is asked to write     agent/host.js     who does what, second by second
agent/check.js     what he may not say           agent/server.js   the site and the messages
agent/wear.js      how tired he is               agent/tick.js     what the automation runs
agent/voice.js     Deepgram and ffmpeg           agent/box.js      copies in Box
web/js/midnights.js   the 38 moments, one list for the page and the agent
web/js/suit.js        the jacket: 3,800 sequins, every one of them drawn and lit
data/places.json      facts about the 38 places, each with its source and a quote, and one idea for each
data/examples.json    thirteen messages we wrote, marked as examples on the site
```

## Limits

Thirteen of the messages are examples that we wrote ourselves (`data/examples.json`), and the app marks each of them "example". The front page tells its story with one of them, from Sam to Dana: the two are made up, the recording is real. He talks and he reads, he does not listen. English only. A link can be opened by anybody who has it. A message can be taken back at any time: its recording goes, and it is cut out of the show. Whoever heard it by then has heard it.

## Sources

Moments of midnight: the IANA time zone database. Cities: [GeoNames](https://www.geonames.org), CC BY 4.0. Facts about places: Wikipedia and local press, linked one by one in `data/places.json`. Fonts: Erode and Switzer by Indian Type Foundry (Fontshare), Geist Mono (OFL).

Code: MIT.
