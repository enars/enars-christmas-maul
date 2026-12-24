# Differences from the original

Original = Wintermaul TD v13.0 Final (`research/data/v13_final`, script lines refer to its `war3map.j`).
Anything not listed here is meant to match it. `test/fidelity.test.js` compares our creep, tower and economy numbers with the
extracted original and fails on an unlisted difference. Record every new change here.

## 1. Made for 3 players
| What | Original (9 players) | Ours (3 players) | Where / how to restore |
|---|---|---|---|
| Seats | 9: Red, Blue, Teal, Orange, Yellow, Purple, Green, Gray, Pink | Red, Blue, Teal | `seats` in `tools/import-data.js` |
| Defenders per lane | about 3 (top, middle, bottom) | 1 | |
| Creeps per spawn point, waves 1-4 | 20 | 7 (20 / 3, rounded up) | `defendersPerLane: 1` in `data/rules.json` |
| Creeps per spawn point, wave 5 | 15 | 5 | same |
| Creeps per lane, waves 1-4 / 5 | 40 / 30 | 14 / 10 | same |
| Whole wave, all seats filled, waves 1-4 / 5 | 120 / 90 | 42 / 30 | same |
| Creeps per player, waves 1-4 / 5 | 13.3 / 10 | 14 / 10 | |
| Empty seats | all 6 points always spawn (478-483) | only occupied lanes spawn | `spawnWave` in `shared/sim/creeps.js` |
| Clear bonus for Gray, the last defender | +50% (665) | nobody gets it: no Gray seat | not implemented |

Unchanged on purpose, but the effect differs:
- **Shared lives stay 20** (Easy 40, Hard 10, Perfection 1) while a full wave is 42 creeps, not 120. The team can leak 48% of a
  wave instead of 17%, so this part is easier than the original. A strict scaling would be about 7 lives.
- **Start gold (30), bounty and clear bonus are per player**, so gold per player matches the original.
- **One player covers a whole route** that three or four players' towers used to cover.
- **Bosses (waves 10, 20, 30) are not scaled**: one per spawn point, so 2 per player where the original had 0.67. Decide before adding them.

## 2. Gameplay changes
| What | Original | Ours |
|---|---|---|
| Upgrades | none; sell and rebuild | upgrade to the element's next tower for `new cost - old sell value`: the same net gold |
| Upgrade side effects | selling takes 1 s and opens a gap in the maze | no gap and no selling second |
| Choosing an element | 1 lumber buys an element building placed on the map | picked in the lobby; no lumber or building |
| Second element | +1 lumber when wave 15 is set up (657) | not implemented |
| Builder | flying unit, must travel to the site | none; build anywhere at once |
| Blocked creeps' damage to towers | waves 2-4: 100 siege; waves 1 and 5: no attack | every ground creep: flat 100 per second, so a full block cannot stall a wave |
| Building on a creep | not verified | refused |
| Selling an unfinished tower | not verified | refund capped at its cost |
| Length | 30 waves + bonus waves, win when the level counter reaches 36 | 5 waves, win after the fifth |
| Elements | 9 | 3: Fire, Tech, Ice |
| Names of bonus waves 31-34 | refer to real people | "Bonus 31" to "Bonus 34" |
| Laser Cannon | Green, Pink and Gray only | not implemented |

## 3. Values we could not read from the map
| What | Ours | Basis |
|---|---|---|
| Flame Staff cooldown | 1 s | guess; listed as `assumed` in its data |
| Health of Flare, Enhanced Arrow and Icicle Tosser | 500 | 1.27a stock data; the map sets the other 12 (1000-6000) |
| Fields listed as `inherited` in `data/` | per field | Warcraft 3 TFT 1.27a stock data; the map ran on the older RoC, which may differ |
| Slow | half speed for 10 s | 1.27a stock data. The original also slows attacks |
| Damage type table | RoC table | public guides; the "normal" row is the least certain |
| Speed limit | 400 (6.25 cells/s) | engine limit, inferred |
| Targeting | keeps its target, else nearest | approximation of the engine |

## 4. Checked and the same as the original
- **Spawning**: the whole wave appears at once at every spawn point, no interval (478-483). All five versions we extracted do this.
- Creeps have collision size 0, so they pass through each other.
- 60 s to wave 1, then 30 s after a wave is cleared (562-564). Selling takes 1 s.
- Clear bonus 14, 16, 18, 20, 22 gold; bounty 1, 1, 1, 1, 2, to the killer.
- Creeps of waves 1-4 do not regenerate; the Baby Dragon does, 0.5 per second (inherited).
- Tower health is the map's own, up to 6000.
- The camera looks north, so waves walk down the screen.
- Terrain, checkpoints and routes; the 2x2 tower size; blocking is allowed.
- Oddity kept: the Ion Cannon sells for 180 but costs 170, so it can be farmed for gold.

## 5. Corrections to our own data
Mistakes in our copy, found by comparing with the raw map data and fixed on 2026-12-24:
| What | Was | Now (original) |
|---|---|---|
| Tower health | 500 for all | 1000-6000 for the 12 towers where the map sets it |
| Creep regeneration, waves 1-4 | 0.25 per second | none |
| View | diagonal isometric | upright, north at the top |
