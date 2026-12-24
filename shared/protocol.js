// Message names. Payloads are documented in ARCHITECTURE.md ("Protocol").
export const PROTOCOL_VERSION = 1;

/** client -> server */
export const C = Object.freeze({
  JOIN: 'join', CONFIGURE: 'configure', START: 'start', BUILD: 'build', SELL: 'sell', UPGRADE: 'upgrade', RESTART: 'restart', VOTE: 'vote', PING: 'ping',
});

/** server -> client */
export const S = Object.freeze({
  JOINED: 'joined', LOBBY: 'lobby', INIT: 'init', SNAP: 'snap', ERROR: 'error', PONG: 'pong',
});

/** entries of snap.ev: [kind, ...args] */
export const EV = Object.freeze({
  BUILT: 'built', UPGRADED: 'upgraded', READY: 'ready', SELLING: 'selling', REMOVED: 'removed',
  SHOT: 'shot', HIT: 'hit', KILL: 'kill', LEAK: 'leak', WAVE: 'wave', CLEARED: 'cleared', OVER: 'over',
});

/** bit flags in a snapshot creep's last field */
export const CREEP_FLAG = Object.freeze({ SLOWED: 1, STUNNED: 2, ATTACKING: 4 });

/** order of the fields in each snap.creeps entry */
export const CREEP_FIELDS = Object.freeze(['id', 'type', 'x', 'y', 'hp', 'flags']);
