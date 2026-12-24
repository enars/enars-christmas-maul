# Wintermaul rules extracted from war3map.j

Two datasets, same scripts, both archives unprotected:

| | `data/` | `data/v13_final/` |
|---|---|---|
| Version | Wintermaul DV 4 (script dated 2003-11-24) | Wintermaul TD v13.0 Final (script dated 2003-04-06) |
| Source | epicwar.com/maps/1 | epicwar.com/maps/78651 |
| Script | `extracted/dv4/war3map.j` | `extracted/v13final/war3map.j` |

Line numbers are `DV4 / v13`. "Inferred" = engine behaviour, not visible in the script.
epicwar 105855 "V 13.0" is NOT v13.0 Final: it is a 2005 edit ("edited by countless people").

## Start, economy
| Rule | DV 4 | v13 | Lines |
|---|---|---|---|
| Start gold | 50 | 30 | 509 / 271 |
| Start lumber | 1 (buys one element building) | 1 | 513 / 275 |
| Extra lumber | +1 when level 10 is set up (after clearing 9), +1 when level 15 is set up (after clearing 14) | +1 when level 15 is set up | 1105, 1113 / 657 |
| Clear bonus, every player | 12 + 2 x level just cleared (variable starts 10, +2 per level) | same | 205, 978, 1037 / 153, 546 |
| Gray (last defender) | additional half of the bonus | same | 1121 / 665 |
| Easy bonus | +25 gold per level while lives are exactly 40 | none | 1049-1053 / - |
| Kill bounty | to the killer; per-wave values in waves.json | same | object data |
| Sell | refunds the tower's unit point value (`sellRefund`), about 75% of cost, takes 1 s | same | 1894 / 1457 |

No upgrade path exists in either version (no unit has an upgrade list). Players sell and rebuild.

## Lives and difficulty
- 20 shared lives (201 / 149). Red picks within 30 s: Easy +20 (40), Normal 20, Hard -10 (10), Perfection -19 (1). Lines 2075, 2099, 2123, 2147 / 1638, 1662, 1686, 1710. Difficulty changes lives only.
- Creep entering region `Load`: -1 life, creep removed (2774 / 2163). Wave 30 boss entering = instant defeat (2763 on).
- After wave 30, leaks cost nothing. Victory when the level counter reaches 34 / 36 (1921 / 1484).

## Wave timing
- Level 1 starts on a 60 s timer (994 / 562). Every later level: 30 s (996 / 564), started only when the attacker's food used is <= 0, i.e. all creeps dead or boarded (1018 / 586).
- The first timer appears to be triggered by killing a dummy unit about 2 s in (580 / 347): inferred.
- **No spawn interval.** `countPerSpawn` units are created in one call at every spawn centre (893-906 in DV 4).
- DV 4 has 14 spawn points, v13 has 6.
- Air waves: 5, 14, 23, 27 (DV 4); 5, 15, 25, 29 (v13). Single-unit bosses, ONE PER SPAWN: 10, 20, 30 in both.

## Routing
- Orders target region centres; the next order fires when the creep ENTERS the trigger region, not when it reaches the centre.
- Left: spawn -> Left_Move_1 -> Left_Move_2 -> Load. Right mirrors it.
- Centre: spawn -> Middle_Move -> split. The split is fixed by spawn: Middle_Left_Spawn goes left (Left_Move_0), Middle_Right_Spawn goes right (Right_Move_0). Not random. Then as left/right. (DV 4 2594-2599, v13 2027-2032.)
- DV 4 extra spawns: orange_* and Bottom_Left_Spawn -> Bottom_Left -> Left_Move_1 ...; purp_* and Bottom_Right_Spawn mirror; yellow_* follow the centre routes.
- Left_Move_2 differs: (-1280,-2624) in DV 4; (-304,-1296) in v13, a detour up and around the block north of Gray.
- Coordinates and unmazed path lengths: terrain.json.

## Blocking
- Nothing refuses a blocking tower. Tips: "Never block with towers, it will cause units to run down a different path or attack"; "Attackers require atleast one square to move through."
- Creeps have collision 0 and acquire range 0 (885 / 470), so they do not normally attack.
- `Prevent Attack`: when an attacker-owned unit attacks a player unit, wait 1.00 s, then order it to `Load` (2018-2019 / 1581-1582).
- Can they destroy towers? The data allows it, not proven by play: most creeps have a 999-damage siege attack against structures, waves 2-4 have 100, wave 1 has none; 10-gold towers have 500-600 HP. A swing can land before the 1 s re-order: inferred.
- No anti-juggle logic was found in the scripts.

## Building
- Tower footprint 4x4 pathing cells = 128x128 = 2x2 cells of 64. Element buildings 8x8 = 256x256.
- Builders fly, are invulnerable, speed 400. Player zones are NOT enforced; tip 11 only asks people not to build in others' areas.
- Laser Cannon: forbidden for all players in DV 4; Green, Pink and Gray only in v13 (SetPlayerTechMaxAllowed).

## Damage model
Attack type vs armor type. The map tooltips (Electric/Ice strong vs light, Tech/Fire strong vs heavy and weak vs light) match the Reign of Chaos table, not the Frozen Throne one. RoC rows are from public wikis/guides (warcraft.wiki.gg; dlh.net and GameFAQs for Normal), not from game files; the Normal row was partly pieced together.

| RoC | light | medium | heavy | fortified | hero | unarmored |
|---|---|---|---|---|---|---|
| normal | 1.5 | 1.0 | 1.0 | 0.5 | 1.0 | 1.0 |
| pierce | 0.75 | 1.0 | 1.5 | 0.35 | 0.5 | 1.5 |
| siege | 0.5 | 1.0 | 1.0 | 1.5 | 0.5 | 1.5 |
| chaos | 1.0 | 1.0 | 1.0 | 1.0 | 1.0 | 1.0 |

TFT 1.27a (game data: light, medium, heavy, fortified, normal, hero, divine, unarmored): normal 1/1.5/1/.7/1/1/.05/1; pierce 2/.75/1/.35/1/.5/.05/1.5; siege 1/.5/1/1.5/1/.5/.05/1.5; chaos all 1.

- Damage = base + dice; splash gives full / half / quarter damage by radius.
- Armor reduction = 0.06*A / (1 + 0.06*A) (0.06 is `defensearmor` in the stock data; the formula itself is general WC3 knowledge).
- Stock max unit speed is 400, so faster creeps (425-600) are probably clamped: inferred.

## Uncertain
- Every field listed in `inheritedFromStock127a` comes from TFT 1.27a "Custom" data (github.com/Paaaain/warcraft-SIM). The maps are RoC 1.0x-1.12 and RoC defaults may differ, especially armor types, attack types and ability numbers (slow, crit, poison).
- Flame Staff, Battery, Dissolver and Laser Cannon use weapon slot 2, whose stock cooldown is 0 and unset by the map: real rate unknown.
- Zone rectangles and the 3-player cut are my reading/adaptation. 8 destructible trees in DV 4 are not in the grid.
