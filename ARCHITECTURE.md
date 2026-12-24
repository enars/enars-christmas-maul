# Wintermaul web: architecture

Mobile-first co-op tower defence. Rules and numbers come from Wintermaul TD v13.0 Final
(`research/data/rules.md` has script line references). Zero npm dependencies, no build step.

## Layout
| Path | Role |
|---|---|
| `research/` | Extracted source of truth, all 9 builders and 35 waves. Not used at runtime |
| `tools/import-data.js` | `research/data/v13_final` -> `data/`. Change data here, not by hand |
| `data/` | Runtime data: `rules.json` (hand-kept), `waves.json`, `elements/*.json`, `maps/*.json` |
| `shared/` | Runs on server and client: `grid.js`, `protocol.js`, `scaling.js`, `upgrades.js` |
| `shared/sim/` | Deterministic simulation. No I/O, clock, or Math.random (seeded rng) |
| `server/` | Static files, WebSocket, rooms. The only authority on state |
| `client/` | Canvas 2D top-down renderer (north up, 0.83 tilt; see `client/src/projection.js`), input, UI |

## Units
Cells (64 WC3 units), seconds, x east, y south. Towers occupy 2x2 cells; their x,y is the NW cell.
Creep and projectile positions are continuous cell coordinates. Terrain: `#` wall, `.` buildable, `-` walkable only.

## Rules
- Map: the full original 192x192 grid. 3 seats (Red, Blue, Teal), one per top lane. Only occupied seats spawn.
- Anyone may build anywhere buildable (as the original). No building on a cell a ground creep stands in.
- A wave spawns all at once: `countPerSpawn / defendersPerLane` (rounded up; bosses: see `shared/scaling.js`) at each of a seat's spawns stacked on
  its centre. A stack stays together, so splash hits all of it; the client fans creeps out for display only.
  In the original about 3 players share each lane's 40 creeps; here a lane has one, so this keeps the creeps per player.
  Set `defendersPerLane` to 1 for the raw counts, e.g. once all 9 seats exist.
- Creeps walk their route's checkpoints in order. Entering a checkpoint's `trigger` rect issues the next target.
  Ground creeps path around walls and towers; a one-cell gap is passable; no cutting corners. Air flies straight.
- Placement that blocks the path is NOT refused. Blocked creeps head for the target as if towers were passable, attack the
  tower in their way (`rules.blockedCreep`), and `reorderDelay` after an attack are re-ordered to the exit, skipping checkpoints.
- Entering `load`: -1 shared life, creep removed. 0 lives = defeat. Clearing the last wave = victory.
- First wave after `firstWaveDelay`; next one `waveDelay` after the previous wave is fully cleared.
- Bounty to the killer (tower owner). `clearBonus` to every player when a wave clears.
- Selling takes `sellTime`, refunds `sell`. Only the owner may sell. Towers do not shoot while building or selling.
- Damage = uniform roll * damageTable * 1/(1 + armorFactor*armor). Projectiles home and always hit.
  Splash uses full/half/quarter radii with their factors.
- Targeting: keep the current target while alive and in range, else nearest. Range is centre to centre.
- Upgrade: to the next tower of the element for `new gold - old sell` (`shared/upgrades.js`), taking the new build time, during which
  the tower blocks but does not shoot. Only finished towers can upgrade.
- Every difference from the original is recorded in `ADAPTATIONS.md`; update it with any rule or number change.

## Protocol (JSON over WebSocket at `/ws`)
Every message is `{t: <type>, ...}`. Names are in `shared/protocol.js`.

Client -> server
- `join {v, room?, name?, token?}`: no room creates one; token reclaims a seat after a disconnect
- `configure {element?, difficulty?}`: lobby only; difficulty is host only
- `start {}`: host only; every connected player needs an element
- `restart {}`: after a game ends, any player returns the whole room to the lobby
- `vote {what: 'fast'|'skip', on}`: fast runs the game at `rules.fastSpeed`, skip ends the countdown; each needs every connected player
- `build {tower, x, y}`, `sell {id}`, `upgrade {id}`, `ping {n}`

Server -> client
- `joined {room, seat, token}`
- `lobby {phase:'lobby', host, difficulty, players:[{seat,name,element,connected}]}`: on every lobby change
- `init {seat, players, difficulty, state, towers}`: on start and on rejoin
  - `state {phase, wave, timer, lives, alive}`; phase is `countdown | wave | won | lost`; wave is the last one started (0 before the first); timer is seconds to the next wave or null
  - `towers [{id, type, x, y, seat, status:'building'|'ready'|'selling', progress}]`; type is the tower id
- `init` and `snap` also carry `pace {speed, fastSpeed, need, fast:[seats], skip:[seats]}`: the votes and the speed now in force
- `snap {tick, state, gold:[per seat], creeps:[[id,type,x,y,hp,flags]], ev:[...]}` at `snapshotRate`; creep type is the wave number
  - `built [tower]`, `upgraded [tower]` (tower object), `ready [id]`, `selling [id]`, `removed [id, 'sold'|'destroyed']`
  - `shot [towerId, creepId, flightSeconds]`, `hit [x, y, towerType]`, `kill [creepId, x, y, seat, bounty]`, `leak [creepId]`
  - `wave [n]`, `cleared [n, bonus]`, `over ['won'|'lost']`
- `error {code, message}`: `bad-message, room-full, no-room, in-progress, not-host, need-element, no-gold, bad-spot, creep-in-way, not-yours, busy, max-level, version`
- `pong {n}`

Clients load `data/` over HTTP (`/data/...`, `/shared/...`), so they never receive static data over the socket.

## Sim API (`shared/sim/index.js`)
```js
const game = createGame({ map, waves, elements, rules, players: [{ seat, element }], difficulty, seed });
game.build(seat, towerId, x, y)  // {ok:true,id} | {ok:false,code}
game.sell(seat, id); game.upgrade(seat, id)  // same shape
game.skip()                      // ends the countdown
game.step()                      // one tick (1 / rules.tickRate)
game.drainEvents()               // EV entries since the last drain
game.snapshot(); game.init()     // payloads above
```

## Extending
- Builder: add it to `ENABLED` in `tools/import-data.js`, run `npm run import-data`, add its id to `client/src/data.js`, a pitch
  to `client/src/ui/lobby.js` and a sprite set registered in `client/src/sprites/index.js`. New behaviours are `effects` entries handled in `shared/sim/effects.js`.
- Waves: raise `PLAYABLE_WAVES`, then add a creep sprite per wave id in `client/src/sprites/creeps/`. - Seats: add to `seats` in the importer (terrain already covers all 9).
- Graphics: every drawable goes through the sprite registry; replacing a draw function by an image changes nothing else.
