# Enar's Christmas Maul

Phone-first co-op tower defence for 1-3 players, based on the Warcraft 3 map Wintermaul TD v13.0 Final.
Node 22+, no dependencies.

    npm start       # http://localhost:3000, also prints the address to open on a phone
    npm run dev     # restarts the server on changes
    npm test
    node tools/balance.js   # bots play all waves and print leaks and gold

Add `?debug` to the URL for frame times. Every difference from the original map: `ADAPTATIONS.md`. Design, protocol and how to add builders and waves: `ARCHITECTURE.md`.

Render: create a Blueprint from this repo; `render.yaml` holds the settings.
Rooms live in memory, so a restart or a free-tier sleep ends running games.

## Credits
A non-commercial fan project. Wintermaul was created by Duke Wintermaul for Warcraft III; its numbers and layout are used here as a
reference. All code and artwork in this repo are original. Not affiliated with or endorsed by the map's author or Blizzard Entertainment.
