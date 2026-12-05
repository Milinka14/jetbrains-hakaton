# Code Street View

A phone-first booth game: walk through code as rooms, use IDE tools, race another team to the bug.

## Run

Needs Node 22.18 or newer.

    npm install
    npm run build
    npm start

Open the printed "Big screen" address on the booth display. Phones scan the QR code
(they must be on the same network as the laptop). If the QR code shows the wrong
network address, set the `JOIN_URL` environment variable to `http://<laptop-ip>:3000/`.

Practice mode is currently the default: no round clock, no tool cooldowns, bots stand
still. Set `PRACTICE=0` for the real timed game.

## Develop

    npm test       # game rules
    npm run check  # type check

Game rules are in `server/game.ts`; the case content is in `server/case.ts`.

## Not built yet

More cases, leaderboards saved across restarts, tests with many real phones, official
product icons (the IJ/WS/PC/DG badges are placeholders).

https://claude.ai/artifact/1sphWPCBR3uhiwGfzWeFu7#artboard-8904235d23b0
