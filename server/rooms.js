import { randomBytes, randomInt } from 'node:crypto';
import { C, PROTOCOL_VERSION, S } from '../shared/protocol.js';
import { createGame } from '../shared/sim/index.js';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 5;
const MAX_NAME = 16;
const MAX_CATCH_UP_TICKS = 10;
const SLOW_CLIENT_BYTES = 64 * 1024;
const MAX_QUEUED_EVENTS = 20000;
const RATE = { perSecond: 25, burst: 50, abuse: 500 };
const MAX_FAILED_JOINS = 20;

const encode = (t, body) => JSON.stringify({ t, ...body });
const has = (object, key) => typeof key === 'string' && Object.hasOwn(object, key);
const cleanName = (name) => name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, MAX_NAME);

class Refusal extends Error {
  constructor(code, message = code) {
    super(message);
    this.code = code;
  }
}

class Room {
  constructor(code, { data, now, log, onEmpty, emptyGraceMs }) {
    Object.assign(this, { code, data, now, log, onEmpty, emptyGraceMs });
    this.phase = 'lobby';
    this.players = [];
    this.host = null;
    this.difficulty = data.rules.defaultDifficulty;
    this.game = null;
    this.loop = null;
    this.graceTimer = null;
  }

  get connected() {
    return this.players.filter((p) => p.session);
  }

  // ---- seats
  freeSeat() {
    const taken = new Set(this.players.map((p) => p.seat));
    return this.data.map.seats.findIndex((_, seat) => !taken.has(seat));
  }

  admit(token) {
    const known = token && this.players.find((p) => p.token === token);
    if (known) return known;
    if (this.phase !== 'lobby') throw new Refusal('in-progress');
    if (this.freeSeat() === -1) {
      const absent = this.players.find((p) => !p.session);
      if (!absent) throw new Refusal('room-full');
      this.players.splice(this.players.indexOf(absent), 1);
    }
    const seat = this.freeSeat();
    const player = { seat, name: this.data.map.seats[seat].name, element: null, token: randomBytes(18).toString('base64url'), session: null, queue: [], votes: { fast: false, skip: false } };
    this.players.push(player);
    this.players.sort((a, b) => a.seat - b.seat);
    return player;
  }

  attach(player, session, name) {
    clearTimeout(this.graceTimer);
    const previous = player.session;
    player.session = session;
    session.room = this;
    session.player = player;
    if (previous && previous !== session) {
      previous.room = previous.player = null;
      previous.connection.close(4001, 'joined from another tab');
    }
    if (name) player.name = name;
    this.pickHost();
    session.send(encode(S.JOINED, { room: this.code, seat: player.seat, token: player.token }));
    if (this.phase === 'lobby') return this.broadcastLobby();
    this.collectEvents();
    this.sendInit(player);
    this.startLoop();
  }

  detach(player, { leave = false } = {}) {
    player.session.room = player.session.player = null;
    player.session = null;
    player.queue = [];
    if (leave && this.phase === 'lobby') this.players.splice(this.players.indexOf(player), 1);
    this.pickHost();
    if (this.phase === 'lobby') this.broadcastLobby();
    this.skipIfAgreed();
    if (this.connected.length) return;
    this.stopLoop();
    if (!this.players.length) return this.onEmpty(this);
    clearTimeout(this.graceTimer);
    this.graceTimer = setTimeout(() => this.onEmpty(this), this.emptyGraceMs).unref();
  }

  pickHost() {
    if (this.host?.session && this.players.includes(this.host)) return;
    this.host = this.connected[0] ?? (this.players.includes(this.host) ? this.host : this.players[0] ?? null);
  }

  // ---- lobby
  broadcastLobby() {
    const message = encode(S.LOBBY, {
      phase: 'lobby', host: this.host?.seat ?? null, difficulty: this.difficulty,
      players: this.players.map(({ seat, name, element, session }) => ({ seat, name, element, connected: !!session })),
    });
    for (const p of this.connected) p.session.send(message);
  }

  configure(player, { element, difficulty }) {
    if (this.phase !== 'lobby') throw new Refusal('in-progress');
    if (element !== undefined && !has(this.data.elements, element)) throw new Refusal('bad-message', 'unknown element');
    if (difficulty !== undefined) {
      if (!has(this.data.rules.difficulties, difficulty)) throw new Refusal('bad-message', 'unknown difficulty');
      if (player !== this.host) throw new Refusal('not-host');
      this.difficulty = difficulty;
    }
    if (element !== undefined) player.element = element;
    this.broadcastLobby();
  }

  start(player) {
    if (this.phase !== 'lobby') throw new Refusal('in-progress');
    if (player !== this.host) throw new Refusal('not-host');
    if (this.connected.some((p) => !p.element)) throw new Refusal('need-element');
    this.players = this.connected;
    const { map, waves, elements, rules } = this.data;
    this.game = createGame({
      map, waves, elements, rules, difficulty: this.difficulty, seed: randomInt(2 ** 32),
      players: this.players.map(({ seat, element }) => ({ seat, element })),
    });
    this.phase = 'playing';
    for (const p of this.players) this.sendInit(p);
    this.startLoop();
  }

  restart() {
    if (this.phase === 'lobby') return;
    if (this.phase !== 'over') throw new Refusal('in-progress');
    this.phase = 'lobby';
    this.game = null;
    for (const p of this.players) p.votes = { fast: false, skip: false };
    this.broadcastLobby();
  }

  // ---- game
  agreed(what) {
    return this.connected.length > 0 && this.connected.every((p) => p.votes[what]);
  }

  get speed() {
    return this.agreed('fast') ? this.data.rules.fastSpeed : 1;
  }

  pace() {
    const seats = (what) => this.connected.filter((p) => p.votes[what]).map((p) => p.seat);
    return { speed: this.speed, fastSpeed: this.data.rules.fastSpeed, need: this.connected.length, fast: seats('fast'), skip: seats('skip') };
  }

  vote(player, { what, on }) {
    if (this.phase !== 'playing' || !has(player.votes, what) || typeof on !== 'boolean') throw new Refusal('bad-message');
    if (what === 'skip' && this.game.phase !== 'countdown') return;
    player.votes[what] = on;
    this.skipIfAgreed();
  }

  skipIfAgreed() {
    if (this.phase === 'playing' && this.agreed('skip')) this.game.skip();
  }

  command(player, message) {
    if (!this.game) throw new Refusal('bad-message', 'the game has not started');
    const { seat } = player;
    const result = {
      [C.BUILD]: () => this.game.build(seat, message.tower, message.x, message.y),
      [C.SELL]: () => this.game.sell(seat, message.id),
      [C.UPGRADE]: () => this.game.upgrade(seat, message.id),
    }[message.t]();
    if (!result.ok) throw new Refusal(result.code);
  }

  sendInit(player) {
    player.queue = [];
    const init = this.game.init();
    init.players = init.players.map((p) => ({ ...p, name: this.players.find((q) => q.seat === p.seat).name }));
    player.session.send(encode(S.INIT, { seat: player.seat, ...init, pace: this.pace() }));
    player.session.send(encode(S.SNAP, { ...this.game.snapshot(), pace: this.pace(), ev: [] }));
  }

  collectEvents() {
    const events = this.game.drainEvents();
    for (const p of this.connected) {
      for (const e of events) p.queue.push(e);
    }
  }

  /** A slow client misses snapshots, never events: they wait in its queue for the next one it gets. */
  sendSnapshots() {
    this.collectEvents();
    const snapshot = this.game.snapshot();
    if (snapshot.state.phase !== 'countdown') for (const p of this.players) p.votes.skip = false;
    const body = JSON.stringify({ t: S.SNAP, ...snapshot, pace: this.pace() }).slice(0, -1);
    for (const p of this.connected) {
      if (p.session.connection.buffered > SLOW_CLIENT_BYTES) {
        // Rejoining gives a full init, which is cheaper than an endless backlog.
        if (p.queue.length > MAX_QUEUED_EVENTS) p.session.connection.terminate();
        continue;
      }
      p.session.send(`${body},"ev":${JSON.stringify(p.queue)}}`);
      p.queue = [];
    }
    if (snapshot.state.phase === 'won' || snapshot.state.phase === 'lost') this.finish();
  }

  startLoop() {
    if (this.loop || this.phase !== 'playing') return;
    const { tickRate, snapshotRate } = this.data.rules;
    const tickMs = 1000 / tickRate;
    const ticksPerSnapshot = Math.max(1, Math.round(tickRate / snapshotRate));
    let last = this.now();
    let owed = 0;
    let sinceSnapshot = 0;
    const advance = () => {
      const time = this.now();
      const { speed } = this;
      owed = Math.min(owed + ((time - last) / tickMs) * speed, MAX_CATCH_UP_TICKS * speed);
      last = time;
      for (; owed >= 1; owed--) {
        this.game.step();
        sinceSnapshot++;
      }
      if (sinceSnapshot < ticksPerSnapshot * speed) return;
      sinceSnapshot = 0;
      this.sendSnapshots();
    };
    this.loop = setInterval(() => {
      try {
        advance();
      } catch (error) {
        this.log.error(`room ${this.code} stopped`, error);
        this.finish();
        for (const p of this.connected) p.session.connection.close(1011, 'the game crashed');
      }
    }, tickMs / 2);
  }

  finish() {
    this.phase = 'over';
    this.stopLoop();
  }

  stopLoop() {
    clearInterval(this.loop);
    this.loop = null;
  }

  dispose() {
    this.stopLoop();
    clearTimeout(this.graceTimer);
  }
}

class Session {
  room = null;
  player = null;
  allowance = RATE.burst;
  overruns = 0;
  failedJoins = 0;

  constructor(connection, now) {
    this.connection = connection;
    this.now = now;
    this.refilledAt = now();
  }

  send(text) {
    this.connection.send(text);
  }

  allow() {
    const time = this.now();
    this.allowance = Math.min(RATE.burst, this.allowance + ((time - this.refilledAt) / 1000) * RATE.perSecond);
    this.refilledAt = time;
    if (this.allowance >= 1) {
      this.allowance--;
      this.overruns = 0;
      return true;
    }
    if (++this.overruns === 1) this.send(encode(S.ERROR, { code: 'bad-message', message: 'too many messages' }));
    if (this.overruns > RATE.abuse) this.connection.close(1008, 'too many messages');
    return false;
  }
}

const optional = (value, type) => value === undefined || value === null || typeof value === type;

/** Owns all rooms. Call handleConnection for every new WebSocket connection. */
export function createRooms({ data, emptyGraceMs = 5 * 60 * 1000, maxRooms = 200, now = () => performance.now(), log = console }) {
  const rooms = new Map();
  const remove = (room) => {
    room.dispose();
    rooms.delete(room.code);
  };

  function openRoom() {
    if (rooms.size >= maxRooms) throw new Refusal('room-full', 'the server is full');
    let code;
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    while (rooms.has(code));
    const room = new Room(code, { data, now, log, emptyGraceMs, onEmpty: remove });
    rooms.set(code, room);
    return room;
  }

  function join(session, { v, room: code, name, token }) {
    if (v !== PROTOCOL_VERSION) throw new Refusal('version', 'reload the page to update');
    if (!optional(code, 'string') || !optional(name, 'string') || !optional(token, 'string')) throw new Refusal('bad-message');
    const existing = code ? rooms.get(code.trim().toUpperCase()) : null;
    if (code && !existing) {
      if (++session.failedJoins > MAX_FAILED_JOINS) session.connection.close(1008, 'too many attempts');
      throw new Refusal('no-room');
    }
    const room = existing ?? openRoom();
    const rejoining = session.room === room;
    const player = rejoining ? session.player : room.admit(token);
    if (session.room && !rejoining) session.room.detach(session.player, { leave: true });
    room.attach(player, session, cleanName(name ?? ''));
  }

  function dispatch(session, message) {
    if (message.t === C.JOIN) return join(session, message);
    if (message.t === C.PING) return session.send(encode(S.PONG, { n: Number.isFinite(message.n) ? message.n : 0 }));
    const { room, player } = session;
    if (!room) throw new Refusal('bad-message', 'join a room first');
    if (message.t === C.CONFIGURE) return room.configure(player, message);
    if (message.t === C.START) return room.start(player);
    if (message.t === C.VOTE) return room.vote(player, message);
    if (message.t === C.RESTART) return room.restart();
    if ([C.BUILD, C.SELL, C.UPGRADE].includes(message.t)) return room.command(player, message);
    throw new Refusal('bad-message', 'unknown type');
  }

  function parse(text) {
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      throw new Refusal('bad-message', 'not JSON');
    }
    if (!message || typeof message !== 'object' || Array.isArray(message)) throw new Refusal('bad-message');
    return message;
  }

  function handleConnection(connection) {
    const session = new Session(connection, now);
    connection.on('message', (text) => {
      if (!session.allow()) return;
      try {
        dispatch(session, parse(text));
      } catch (error) {
        if (!(error instanceof Refusal)) log.error('message handler failed', error);
        const code = error instanceof Refusal ? error.code : 'bad-message';
        session.send(encode(S.ERROR, { code, message: error instanceof Refusal ? error.message : code }));
      }
    });
    connection.on('close', () => session.room?.detach(session.player));
  }

  return { rooms, handleConnection, close: () => rooms.forEach(remove) };
}
