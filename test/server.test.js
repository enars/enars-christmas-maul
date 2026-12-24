import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { EventEmitter, once } from 'node:events';
import { createGameServer } from '../server/index.js';
import { createRooms } from '../server/rooms.js';
import { loadGameData } from '../server/data.js';

async function boot(t, { rules = {}, creep = {}, ...options } = {}) {
  const data = loadGameData();
  data.waves = data.waves.map((w) => ({ ...w, ...creep }));
  data.rules = { ...data.rules, ...rules };
  const server = createGameServer({ data, ...options });
  server.http.listen(0, '127.0.0.1');
  await once(server.http, 'listening');
  const { port } = server.http.address();
  const clients = [];
  t.after(async () => {
    clients.forEach((c) => c.socket.close());
    await server.close();
  });
  const client = async () => {
    const c = await openClient(`ws://127.0.0.1:${port}/ws`);
    clients.push(c);
    return c;
  };
  return { port, client, server };
}

async function openClient(url) {
  const socket = new WebSocket(url);
  const inbox = [];
  const waiting = [];
  const settle = () => {
    for (const w of [...waiting]) {
      const i = inbox.findIndex(w.match);
      if (i === -1) continue;
      waiting.splice(waiting.indexOf(w), 1);
      w.resolve(inbox.splice(0, i + 1).at(-1));
    }
  };
  socket.addEventListener('message', ({ data }) => {
    inbox.push(JSON.parse(data));
    settle();
  });
  await once(socket, 'open');
  return {
    socket,
    send: (t, body) => socket.send(JSON.stringify({ t, ...body })),
    /** Next message of a type (and condition), discarding everything before it. */
    next: (t, when = () => true) => new Promise((resolve) => {
      waiting.push({ match: (m) => m.t === t && when(m), resolve });
      settle();
    }),
  };
}

async function lobbyOf(client, count) {
  const clients = [];
  let room;
  for (let i = 0; i < count; i++) {
    const c = await client();
    c.send('join', { v: 1, room, name: `P${i}` });
    Object.assign(c, await c.next('joined'));
    room = c.room;
    clients.push(c);
  }
  return clients;
}
const hasEvent = (kind) => (m) => m.ev.some((e) => e[0] === kind);

test('three players join, start, build, see snapshots, and one reconnects', async (t) => {
  const { client } = await boot(t, { rules: { firstWaveDelay: 0.3 } });
  const players = await lobbyOf(client, 3);
  const [a, b, c] = players;
  assert.deepEqual(players.map((p) => p.seat), [0, 1, 2]);
  assert.match(a.room, /^[A-HJKMNP-Z2-9]{5}$/);

  const fourth = await client();
  fourth.send('join', { v: 1, room: a.room });
  assert.equal((await fourth.next('error')).code, 'room-full');

  b.send('configure', { difficulty: 'easy' });
  assert.equal((await b.next('error')).code, 'not-host');
  b.send('start');
  assert.equal((await b.next('error')).code, 'not-host');
  a.send('start');
  assert.equal((await a.next('error')).code, 'need-element');
  a.send('configure', { element: 'fire', difficulty: 'easy' });
  b.send('configure', { element: 'tech' });
  c.send('configure', { element: 'ice' });
  await a.next('lobby', (m) => m.players.length === 3 && m.players.every((p) => p.element) && m.difficulty === 'easy');
  a.send('start');
  const inits = await Promise.all(players.map((p) => p.next('init')));
  assert.deepEqual(inits.map((m) => m.seat), [0, 1, 2]);
  assert.equal(inits[0].state.lives, 40);
  assert.deepEqual(inits[2].players.map((p) => [p.name, p.element]), [['P0', 'fire'], ['P1', 'tech'], ['P2', 'ice']]);

  c.send('build', { tower: 'icicle-tosser', x: 150, y: 50 });
  const seen = await Promise.all(players.map((p) => p.next('snap', hasEvent('built'))));
  for (const snap of seen) {
    const [, tower] = snap.ev.find((e) => e[0] === 'built');
    assert.deepEqual([tower.type, tower.x, tower.y, tower.seat, tower.status], ['icicle-tosser', 150, 50, 2, 'building']);
    assert.deepEqual(snap.gold, [30, 30, 20]);
  }
  a.send('sell', { id: 1 });
  assert.equal((await a.next('error')).code, 'not-yours');

  const first = await a.next('snap', (m) => m.creeps.length > 0);
  assert.equal(first.creeps.length, 42);
  const later = await a.next('snap', (m) => m.tick > first.tick + 4);
  assert.notDeepEqual(later.creeps[0], first.creeps[0]);

  a.socket.close();
  await once(a.socket, 'close');
  const stranger = await client();
  stranger.send('join', { v: 1, room: a.room });
  assert.equal((await stranger.next('error')).code, 'in-progress');
  const back = await client();
  back.send('join', { v: 1, room: a.room, token: a.token });
  assert.equal((await back.next('joined')).seat, 0);
  const init = await back.next('init');
  assert.deepEqual(init.towers.map((tower) => tower.type), ['icicle-tosser']);
  back.send('build', { tower: 'flare-tower', x: 30, y: 50 });
  await b.next('snap', hasEvent('built'));
});

test('a finished game reports over, and the same socket can open a new room', async (t) => {
  const { client } = await boot(t, { creep: { speed: 1000 }, rules: { firstWaveDelay: 0, maxCreepSpeed: 1000, difficulties: { normal: 1 } } });
  const [a] = await lobbyOf(client, 1);
  a.send('configure', { element: 'fire' });
  a.send('start');
  const last = await a.next('snap', hasEvent('over'));
  assert.equal(last.state.phase, 'lost');
  a.send('join', { v: 1 });
  assert.notEqual((await a.next('joined')).room, a.room);
  assert.equal((await a.next('lobby')).players.length, 1);
});

test('the host role moves on and a lobby seat survives a reconnect', async (t) => {
  const { client } = await boot(t);
  const [a, b] = await lobbyOf(client, 2);
  a.socket.close();
  const lobby = await b.next('lobby', (m) => m.host === 1);
  assert.deepEqual(lobby.players.map((p) => p.connected), [false, true]);
  const back = await client();
  back.send('join', { v: 1, room: a.room.toLowerCase(), token: a.token });
  assert.equal((await back.next('joined')).seat, 0);
  assert.equal((await back.next('lobby')).host, 1);
});

test('malformed messages get an error and leave the server running', async (t) => {
  const { client } = await boot(t, { rules: { firstWaveDelay: 60 } });
  const [a] = await lobbyOf(client, 1);
  a.send('configure', { element: 'fire' });
  a.send('start');
  await a.next('init');
  const bad = [
    'nope', '[]', 'null', '7', '{}', '{"t":"__proto__"}', '{"t":"join"}', '{"t":"join","v":1,"room":{}}',
    '{"t":"build"}', '{"t":"build","tower":{"a":1},"x":[],"y":null}', '{"t":"build","tower":"flare-tower","x":1e99,"y":-5}',
    '{"t":"sell","id":{}}', '{"t":"configure","element":"constructor"}',
  ];
  for (const text of bad) {
    a.socket.send(text);
    assert.ok((await a.next('error')).code, text);
  }
  a.send('join', { v: 99 });
  assert.equal((await a.next('error')).code, 'version');
  a.send('join', { v: 1, room: 'ZZZZZ' });
  assert.equal((await a.next('error')).code, 'no-room');
  a.send('ping', { n: 5 });
  assert.equal((await a.next('pong')).n, 5);
});

test('a flood is throttled', async (t) => {
  const { client } = await boot(t);
  const [a] = await lobbyOf(client, 1);
  for (let i = 0; i < 200; i++) a.send('ping', { n: i });
  assert.equal((await a.next('error')).message, 'too many messages');
});

function fakeRoom(t, options) {
  let time = 0;
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const rooms = createRooms({ data: loadGameData(), now: () => time, ...options });
  const connect = () => {
    const connection = Object.assign(new EventEmitter(), {
      buffered: 0, sent: [], send(text) { this.sent.push(JSON.parse(text)); }, close() {}, terminate() {},
      say(type, body) { this.emit('message', JSON.stringify({ t: type, ...body })); },
      last(type) { return this.sent.findLast((m) => m.t === type); },
    });
    rooms.handleConnection(connection);
    return connection;
  };
  const advance = (ms, jump = 25) => {
    for (let i = 0; i < ms; i += jump) {
      time += jump;
      t.mock.timers.tick(jump);
    }
  };
  const stall = (ms) => {
    time += ms;
    t.mock.timers.tick(25);
  };
  return { rooms, connect, advance, stall };
}

test('a slow client skips snapshots but gets every event afterwards', (t) => {
  const { connect, advance, rooms } = fakeRoom(t);
  const c = connect();
  c.say('join', { v: 1 });
  c.say('configure', { element: 'tech' });
  c.say('start');
  c.buffered = 1e6;
  const before = c.sent.length;
  c.say('build', { tower: 'enhanced-arrow-tower', x: 30, y: 50 });
  advance(6000);
  assert.equal(c.sent.length, before);
  c.buffered = 0;
  advance(100);
  assert.deepEqual(c.last('snap').ev.map((e) => e[0]), ['built', 'ready']);
  rooms.close();
});

test('the loop keeps time, and catches up at most ten ticks after a stall', (t) => {
  const { connect, advance, stall, rooms } = fakeRoom(t);
  const c = connect();
  c.say('join', { v: 1 });
  c.say('configure', { element: 'tech' });
  c.say('start');
  advance(10000);
  const { tick } = c.last('snap');
  assert.ok(tick >= 198 && tick <= 200, `tick ${tick}`);
  stall(60000);
  assert.ok(c.last('snap').tick - tick <= 12);
  rooms.close();
});

test('an abandoned game pauses, then its room is removed after the grace period', (t) => {
  const { connect, advance, rooms } = fakeRoom(t, { emptyGraceMs: 1000 });
  const c = connect();
  c.say('join', { v: 1 });
  c.say('configure', { element: 'tech' });
  c.say('start');
  const { room, token } = c.last('joined');
  c.emit('close');
  advance(500);
  const back = connect();
  back.say('join', { v: 1, room, token });
  assert.equal(back.last('snap').tick, 0);
  advance(2000);
  assert.equal(rooms.rooms.size, 1);
  back.emit('close');
  advance(1100);
  assert.equal(rooms.rooms.size, 0);
});

test('static files: allowed folders, types and no traversal', async (t) => {
  const { port } = await boot(t);
  const get = (path, method = 'GET') => new Promise((resolve, reject) => {
    request({ port, host: '127.0.0.1', path, method }, (res) => {
      res.resume();
      res.on('end', () => resolve([res.statusCode, res.headers['content-type'], res.headers['cache-control']]));
    }).on('error', reject).end();
  });
  assert.deepEqual(await get('/healthz'), [200, 'text/plain; charset=utf-8', 'no-cache']);
  assert.deepEqual(await get('/shared/grid.js'), [200, 'text/javascript; charset=utf-8', 'no-cache']);
  assert.deepEqual(await get('/data/waves.json'), [200, 'application/json; charset=utf-8', 'no-cache']);
  for (const path of [
    '/package.json', '/../package.json', '/shared/../package.json', '/shared/%2e%2e/package.json', '/data/..%2f..%2fpackage.json',
    '/server/index.js', '/research/data/rules.md', '/shared', '/%', '/.gitignore', '/data/%00', '/data\\..\\package.json',
  ]) assert.equal((await get(path))[0], 404, path);
  assert.equal((await get('/', 'POST'))[0], 405);
});

test('a finished room returns to the lobby for a rematch', async (t) => {
  const { client } = await boot(t, { creep: { speed: 1000 }, rules: { firstWaveDelay: 0, maxCreepSpeed: 1000, difficulties: { normal: 1 } } });
  const [a, b] = await lobbyOf(client, 2);
  a.send('configure', { element: 'fire' });
  b.send('configure', { element: 'ice' });
  await a.next('lobby', (m) => m.players.length === 2 && m.players.every((p) => p.element));
  a.send('start');
  await Promise.all([a, b].map((p) => p.next('snap', hasEvent('over'))));
  b.send('restart');
  const lobby = await a.next('lobby');
  assert.deepEqual(lobby.players.map((p) => p.element), ['fire', 'ice']);
  a.send('start');
  assert.equal((await b.next('init')).state.wave, 0);
});

test('fast mode and skip need every connected player', async (t) => {
  const { client } = await boot(t);
  const [a, b] = await lobbyOf(client, 2);
  a.send('configure', { element: 'fire' });
  b.send('configure', { element: 'ice' });
  await a.next('lobby', (m) => m.players.length === 2 && m.players.every((p) => p.element));
  a.send('start');
  await a.next('init');
  a.send('vote', { what: 'fast', on: true });
  const alone = await a.next('snap', (m) => m.pace.fast.length === 1);
  assert.deepEqual([alone.pace.speed, alone.pace.need], [1, 2]);
  b.send('vote', { what: 'fast', on: true });
  const fast = await a.next('snap', (m) => m.pace.fast.length === 2);
  assert.equal(fast.pace.speed, 3);
  const one = await a.next('snap');
  const two = await a.next('snap');
  assert.equal(two.tick - one.tick >= 6, true);
  b.send('vote', { what: 'fast', on: false });
  await a.next('snap', (m) => m.pace.speed === 1);

  a.send('vote', { what: 'skip', on: true });
  const waiting = await a.next('snap', (m) => m.pace.skip.length === 1);
  assert.equal(waiting.state.phase, 'countdown');
  b.socket.close();
  const started = await a.next('snap', (m) => m.state.phase === 'wave');
  assert.deepEqual([started.state.wave, started.pace.skip], [1, []]);
  a.send('vote', { what: 'toString', on: true });
  assert.equal((await a.next('error')).code, 'bad-message');
});
