# Differences from the original

Original = Wintermaul TD v13.0 Final (`research/data/v13_final`, script lines refer to its `war3map.j`).
Anything not listed here is meant to match it. `test/fidelity.test.js` compares our creep, tower and economy numbers with the
extracted original and fails on an unlisted difference. Record every new change here.

## 1. Made for 3 players
| What | Original (9 players) | Ours (3 players) | Where / how to restore |
|---|---|---|---|
| Seats | 9: Red, Blue, Teal, Orange, Yellow, Purple, Green, Gray, Pink | Red, Blue, Teal | `seats` in `tools/import-data.js` |
| Defenders per lane | about 3 (top, middle, bottom) | 1 | |
| Creeps per spawn point, ground waves | 20 | 7 (20 / 3, rounded up) | `defendersPerLane: 1` in `data/rules.json` |
| Creeps per spawn point, air waves (5, 15, 25) | 15 | 5 | same |
| Creeps per lane, ground / air waves | 40 / 30 | 14 / 10 | same |
| Bosses (10, 20) per lane | 2 (one per spawn point), shared by 3 players | 1 | `shared/scaling.js` |
| Boss health, waves 10 / 20 | 15000 / 30000 | 10000 / 20000: the same boss health per player | same |
| Boss bounty, waves 10 / 20 | 50 / 100 | 33 / 67: the same gold per player | same |
| Whole wave, all seats filled, ground / air waves | 120 / 90 | 42 / 30 | same |
| Creeps per player, ground / air waves | 13.3 / 10 | 14 / 10 | |
| Empty seats | all 6 points always spawn (478-483) | only occupied lanes spawn | `spawnWave` in `shared/sim/creeps.js` |
| Clear bonus for Gray, the last defender | +50% (665) | nobody gets it: no Gray seat | not implemented |

Unchanged on purpose, but the effect differs:
- **Shared lives stay 20** (Easy 40, Hard 10, Perfection 1) while a full wave is 42 creeps, not 120. The team can leak 48% of a
  wave instead of 17%, so this part is easier than the original. A strict scaling would be about 7 lives.
- **Start gold (30), bounty and clear bonus are per player**, so gold per player matches the original.
- **One player covers a whole route** that three or four players' towers used to cover.
- **A leaked boss costs one life**, as in the original (only wave 30's ends the game).
- **Fewer elements to mix**: waves 11 and 18 have fortified armor, which lets through only 35% of Fire and Tech damage and 50% of Ice damage. The original's
  answer is siege damage, from Stone and Earth, which we do not have yet. These two waves are therefore harder than in the original.

## 2. Gameplay changes
| What | Original | Ours |
|---|---|---|
| Upgrades | none; sell and rebuild | upgrade to the element's next tower for `new cost - old sell value`: the same net gold |
| Upgrade side effects | selling takes 1 s and opens a gap in the maze | no gap and no selling second |
| Fast mode | none | 3x speed when every connected player votes for it |
| Skipping the wait | none | the next wave starts at once when every connected player votes for it |
| Drawing a stack | all creeps drawn on one spot | fanned out by up to 0.6 cells (1.4 in the air), display only |
| Choosing an element | 1 lumber buys an element building placed on the map | picked in the lobby; no lumber or building |
| Second element | +1 lumber when wave 15 is set up (657) | not implemented. In the original it arrives before wave 15 |
| Builder | flying unit, must travel to the site | none; build anywhere at once |
| Blocked creeps' damage to towers | waves 2-4: 100 siege; from wave 6: 999; wave 1 and air waves: no attack | every ground creep: flat 100 per second, so a full block cannot stall a wave |
| Building on a creep | not verified | refused |
| Selling an unfinished tower | not verified | refund capped at its cost |
| Length | 30 waves + bonus waves, win when the level counter reaches 36 | 25 waves, win after the last |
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
- A spawn walks as one stack: all its creeps are created on the spawn's centre, have collision size 0, and are ordered one by one to
  the same points (478-483, 1863-1918). Splash therefore hits the whole stack. That they overlap exactly is engine behaviour, inferred.
- 60 s to wave 1, then 30 s after a wave is cleared (562-564). Selling takes 1 s.
- Clear bonus 14 gold, +2 per wave (62 after wave 25); bounty to the killer.
- Special waves: air 5, 15, 25; bosses 10, 20, announced as "BOSS LEVEL"; fortified armor 11, 18. Waves 10, 11 and 17 hover but follow the ground.
- The creeps' stock abilities do nothing for a creep that only walks, so none are implemented.
- Only Baby Dragons (5) and Ice Trolls (8) regenerate, 0.5 per second (inherited). Stalkers (6) inherit healing on blight only, and
  the map has none.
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
| Creep positions | spread over the spawn area, so splash hit one creep | stacked; this was the main reason the game was too hard |
| View | diagonal isometric | upright, north at the top |
