# Wintermaul (co-op) - notes from web descriptions

Compiled 2026-12-24. Scope: what people and remakes say about the map. No map file was opened here.
The map-extraction agent's output overrides these notes wherever they disagree.

## Sources and confidence

| Tag | Source | Type | Confidence |
|---|---|---|---|
| [V13] | https://github.com/WillemDN/TD/blob/main/docs/research/wintermaul-v13-data.md | Third-party extraction from "Wintermaul TD v13.0 Final" (Dutch) | Medium-high: secondary, but publishes raw object data |
| [V13-raw] | https://github.com/WillemDN/TD/blob/main/docs/research/data/wintermaul-v13-objectdata.json | Its raw unit data. I checked waves 1-5 only | High for those five |
| [V13-img] | https://github.com/WillemDN/TD/blob/main/docs/research/wintermaul-layout.png | Its pathing-map render | High for shape; measurements are mine |
| [X14] | https://github.com/StefanJonsson96/wintermaul/blob/main/docs/RESEARCH.md | Third-party extraction from "Wintermaul X14 Balanced" (fan edit by Sum_Asinus) | Medium: the raw files it cites (RodinSevar/towerdefence) now return 404 |
| [EW-n] | https://www.epicwar.com/maps/n/ | Map listing text | High for what the listing says |
| [GT] | https://gaming-tools.com/warcraft-3/wintermaul/ | Short player guide (hosts X3) | Medium |
| [ENT] | https://entgaming.net/forum/viewtopic.php?t=84095 | 2016 players on Wintermaul ONE | High, but a different map |
| [WTii] | https://www.youtube.com/watch?v=eJe5rKu_gRQ | Video description, Wintermaul One | Medium |
| [AB], [AJ] | https://www.youtube.com/watch?v=sM7nVXK8mw8 , https://www.youtube.com/watch?v=Thea1a-lLQo | Author's anti-block / anti-juggle descriptions, One Revamped | High for that map |
| [MT] | https://maultactics.gg/articles/wintermaul-wars-history , https://maultactics.gg/articles/mazing-guide | Articles by the makers of a competing game | Medium |
| [SC2] | https://www.curseforge.com/sc2/maps/wintermaul-the-remake | SC2 remake description | High for the remake |
| [HIVE-r] | https://www.hiveworkshop.com/threads/wintermaul-redux-1-08g.121401/ | Redux remake | LOW: page returned 403, search excerpts only |

Not obtained: Hive Workshop pages (403 / Cloudflare), wc3maps.com (challenge page), Reddit (not accessible;
two third-party Reddit archives also returned errors). No Liquipedia page, Roblox remake, or video commentary on
the classic map was found. EpicWar pages as fetched contained no user comments. Player recollection of the
CLASSIC map is therefore thin: "feel" below rests on [GT], [MT] and the in-map tips quoted by [X14].

## Which map is "Wintermaul"?

| Version | Listed features | Source |
|---|---|---|
| TD v1.0 | 31 towers, 30 levels | [EW-70375] |
| TD Final (= v13.0 Final) | 42 towers, 30 levels, WC3 1.04-1.05 | [EW-78651] |
| DV FB | 48 towers, 7 spawns "to give everyone a chance to have many kills", double start money, fast build | [EW-68] |
| DV 4 | 50+ towers, 9 spawns, 30 levels + 3 bonus; about 170k downloads, the most among the listings I opened | [EW-1] |
| X3 | 60 towers, 7 spawns, double start money, Poison replaced by Space | [EW-74] |
| X10 Final | 72 towers, 9 spawns | [EW-2824] |
| X14 Balanced | 12 elements, 15 spawn regions | [X14] |

All listings above: 9 recommended players, 96x96 map, 84x84 playable, category cooperative TD, Northrend tileset.
[V13] counts about 46 towers + Laser Cannon against the listing's 42: unresolved.

Different games, do not mix their rules in:
- **Wintermaul One**: one lane per player, leaks rotate, 40 waves, 49 races in Revolution. [ENT], https://wintermaul.one/
- **Wintermaul Wars**: PvP; you send creeps and grow income. [MT]

## Players and positions

- 9 defenders + computer "Forces of Northrend" (P12). [V13]
- 3x3 grid: Red / Blue / Teal (top), Orange / Yellow / Purple (middle), Green / Gray / Pink (bottom). [X14] (single source)
- Bottom centre (Gray, P9) is the "last defender" and gets +50% level bonus. [V13] and [X14] agree.

## Map outline and routes

Three vertical lanes from the top; the centre lane tees into a horizontal hall, joins the side lanes, and both side
lanes turn inward along the bottom to a central exit at the ship. Routes [V13]:

- Left: spawn L1/L2 -> checkpoint in left lane / bottom-left -> bottom centre -> ship.
- Right: mirrored.
- Centre: spawn M1/M2 -> centre checkpoint -> sent left OR right -> continues as above.

My measurements from [V13-img] (8 px = 1 terrain tile = 128 units = one 2x2 tower footprint; image origin top-left):

| Feature | Tiles (x, y), approx |
|---|---|
| Left / centre / right lane interior | x 13-22 / 41-50 / 73-82: each **10 towers wide** |
| Spawns | y 8-13, two side by side per lane |
| Unbuildable apron under spawns | y 14-16 |
| Upper lane, buildable | side lanes y 17-38; centre y 17-43 |
| Unbuildable strip, side lanes | y 40-42, narrowing to 6-8 tiles |
| Horizontal hall | y 45-54, x 27-68 |
| Unbuildable doorways hall <-> side lanes | x 24-26 and 68-70, y 46-53 |
| Side checkpoints | left x 13-17, right x 78-82, y 47-52 (against the OUTER walls) |
| Centre checkpoint | x 42-49, y 50-54 |
| Corner checkpoints | left x 13-22, right x 73-82, y 74-78 |
| Bottom hall | y 70-74 full width |
| Final stem to ship | x 41-50, y 75-84; ship at about x 44-47, y 87-88 |

A small walled pocket (y 58-63) sits between hall and bottom hall and opens downward. The order in which side vs
corner checkpoints are used per route is NOT clear from the text; take it from war3map.j.

## Mazing, blocking, juggling

- Open-field mazing is the core of the game. [V13], [X14], [GT]
- Checkpoints matter to maze shape: creeps must touch one before moving on, and players exploit that with a "hook" or
  "spiral" around it. [GT] So pathfinding must go waypoint to waypoint, not straight to the exit.
- **Full block, classic map: not refused at placement.** The blocked creep attacks towers, then is re-ordered to the
  ship after 1 s. [V13], and the `Prevent Attack` trigger in [X14]. In-map tips: never block, creeps will "run down a
  different path or attack"; "Attackers require at least one square to move through." [X14]
- Whether towers can actually be destroyed: not established.
- **Juggling**: no source describes any anti-juggle rule in the classic map. This is absence of evidence only.
- Later maps: One Revamped detects a wall-to-wall tower chain and cancels construction with a refund [AB]; selling with
  creeps in your area leaves a dummy tower [AJ]. Redux reportedly auto-sells a blocking tower [HIVE-r, low].

## Leaks and lives

- A creep reaching the ship costs 1 shared life and is removed. [V13], [X14]
- Not killing a creep up top does NOT itself cost a life: routes cross several players' areas, so it walks into the next
  defender's maze. [X14] Life loss happens only at the ship.
- Level 30 boss reaching the ship = instant defeat. [V13], [X14]
- Bonus levels after 30 cost no lives. [V13], [X14]
- CONFLICT with Wintermaul One: there a leak costs a life AND teleports to the next player, circularly. [ENT]

| Difficulty (Red picks within 30 s) | v13 [V13] | X14 [X14] |
|---|---|---|
| Very Easy | - | 100 |
| Easy / Normal / Hard / Perfection | 40 / 20 / 10 / 1 | 40 / 20 / 10 / 1 |

The sources describe difficulty as a life count only; neither mentions HP scaling.

## Economy

| Item | v13 [V13] | X14 [X14] | Note |
|---|---|---|---|
| Start gold | 30 | 60 | Conflict; fits "double starting money" edits [EW-74], [EW-68] |
| Start lumber | 1 | 1 | Buys an element building |
| Extra lumber | +1 after level 15 | +1 at level 15 | Second element or Laser Cannon |
| Level bonus, each player | 12 + 2 x level | starts at 10, +2 per level | Conflict on the base |
| Gray | +50% bonus | +50% bonus | |
| Bounty | 1-5 per creep; bosses 50 / 100; final 90 + 10d10 | 1 to about 5; boss 90-190 | |
| Sell | the tower's "point value" | 75% | Conflict; read point values from the map |

- Gold goes to the **killer**. [X14] Players race for kills, and "stealing" is a known social issue. [GT]
  Redux shares bounty across the team instead [HIVE-r, low].
- No income ticks or creep sending: that is Wintermaul Wars. [MT]
- In-map etiquette tip: if someone leaks, build BEHIND them, not in front, so they keep their kills. [X14]

## Wave timing and counts

- First wave 60 s after start; next wave 30 s after the previous one is **completely cleared**. [V13], [X14]
- 20 creeps per spawn, 15 on air levels, 1 on boss levels. [V13], [X14]
- v13 has 6 spawns (2 per lane), so 120 per normal wave and 40 per lane. [V13] X14 has 15 spawn regions. [X14]
- Creeps spawn all at once at the spawn regions. [X14] (single source)

## Waves 1-5

v13 values checked against [V13-raw]; X14 HP from [X14].

| # | Name | Per spawn | v13 HP | X14 HP | Armor | v13 speed | v13 bounty | Trait |
|---|---|---|---|---|---|---|---|---|
| 1 | Scout | 20 | 15 | 19 | 0 (X14; v13 inherited) | 200 | 1 | |
| 2 | Engineer | 20 | 60 | 60 | 0 (X14; v13 inherited) | 230 | 1 | |
| 3 | Night Ranger | 20 | 115 | 113 | 2 | 260 | 1 | |
| 4 | Barbarian | 20 | 150 | 160 | 0 (X14; v13 inherited) | inherited from footman base `hfoo` | 1 | large armor type |
| 5 | Baby Dragon | 15 | 135 | 110 | 0 (X14; v13 inherited) | inherited from base `nadw` | 2 | **air, ignores mazes** |

"Inherited" = the map does not override it, so look up the base unit in the RoC data.

## Later waves

| | v13 [V13] | X14 [X14] |
|---|---|---|
| Air | 5, 15, 25, 29 | 5, 14, 23, 27 |
| Boss | 10 (15,000 HP), 20 (30,000), 30 (85,000, speed 600) | 30 only (70,000) |
| Fortified | 11 Hovercraft | 10 Hovercraft |
| Bonus levels | 31-35 | 31-50 |
| Notable spike | - | 17 Supply Tank, called "very difficult" |

HP rises roughly x1.2-1.3 per level early, armor 0 to 20, speed 200 to 400+. [V13] Full 35-row and 30-row tables are
in the two linked documents. [V13]'s prose says "every 5th wave is air", but its own table shows 10/20/30 as bosses.
No spell-immune waves are documented by either source.

## Elements (builders) and towers

Flow: an Element Chooser spends 1 lumber on an element building, which trains the element's builder. [V13]
v13 has **no upgrade path**: each tower is built directly and later ones are stronger. [V13]

| Element (v13) | Identity | Towers and gold cost [V13] |
|---|---|---|
| Fire | splash | Flare 10, Flame Dancer 45, Meteor Watcher 95, Blast Furnace 200, Flame Staff 350 |
| Ice | slow, short range | Icicle Tosser 10, Snowball Launcher 40, Blizzard Master 100, Water Sprayer 200, Nova Creator 350 |
| Tech | very long range, slow fire | Enhanced Arrow 7, Sniper Post 30, V2 Rocket 80 (ground only), Ion Cannon 170, Nuclear Silo 310 |
| Electric | rapid, chain lightning | Shock 10, Storm Caller 40, Chain Lightning Caster 100, Thunder Rod 200 (-25% current HP), Battery 350 |
| Stone | high damage, short range, crit | Pebble 10, Rock Blaster 40, Stone Projector 100, Faerie Mage 200 (armor -5), Paralyzer 350 (sets HP to 10) |
| Poison | slow, chaos damage | Envenomed Spike 15, Poison Spire 60, Sludge Flinger 120 (ground only), Grave Marker 230, Gas Chamber 390 |
| Nature | large splash | Nature Pool 10, Terran Protector 40, Gaia's Box 100, Land-quaker (cost inherited), Gaia 350 |
| Undead | mixed, debuffs | Skeleton-Face 15, Lisk 25, Dragon of the Shire 150, Doomguard 200, unnamed altar 350 |
| Crystal | expensive, strong, chaos | Shooter 15, Blaster 65, Bouncer 130, Fury 240, Slower 270, Dissolver 550 |
| Any | ultimate | Laser Cannon 750 + 1 lumber, 120 s build |

- X14 instead lists Fire, Ice, Electric, Stone, Tech, Poison, Earth, Crystal, Gravity, Demonic, Heaven, Space. [X14]
- X14 limits the Laser Cannon to the bottom three players; [V13] lists no such limit.
- Thunder Rod, Water Sprayer stun and Paralyzer do not work on bosses. [V13]
- Position advice from the in-map guide: Fire up top, Tech at the bottom, one Thunder Rod at the maze entrance. [X14]
- Caveat: [V13]'s "splash" column is often projectile speed (its author says so of the 1800 values). Do not copy it blindly.
- Damage, cooldown and range per tower are in [V13].

Starter towers for a draft [V13]:

| Tower | Cost | Build s | Damage | Cooldown s | Range |
|---|---|---|---|---|---|
| Flare Tower | 10 | 5 | 3-8 | 1.0 | inherited |
| Icicle Tosser | 10 | 5 | 6 + slow | 1.1 | 700 |
| Enhanced Arrow Tower | 7 | 5 | 3 | 1.8 | 1500 |
| Shock Tower | 10 | 5 | 7 | 0.6 | 900 |
| Pebble Tower | 10 | 10 | 10-25 + crit | 1.07 | 400 |

## What makes it feel like Wintermaul

1. Towers are both wall and gun, and the maze is the skill. [GT], [MT], [X14]
2. Open space plus forced checkpoints gives hooks and spirals. [GT]
3. Your misses become the next player's problem, while the life pool is shared. [X14]; the SC2 remake keeps shared lives [SC2]
4. Competition for kills inside a co-op game. [GT], [X14]; reduced deliberately in Wintermaul One [WTii]
5. Element identity, with a second element at level 15. [X14]
6. Air waves and the boss as spikes in a slow ramp. [X14]

## Open questions for the map extraction

1. Which version is the target? Several numbers differ between v13 and X14.
2. Sell value per tower, and the exact level-bonus formula.
3. Checkpoint order per route, and how the centre stream is split left/right.
4. Inherited speeds and armor for waves 1, 2, 4 and 5, and inherited tower fields.
5. Can creeps destroy towers when blocked?
