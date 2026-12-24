import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { once } from 'node:events';
import { FrameParser, attachWebSockets, encodeFrame, encodeText } from '../server/ws.js';

function clientFrame(opcode, payload, { fin = true, masked = true } = {}) {
  const body = Buffer.from(payload);
  const frame = encodeFrame(opcode, body);
  if (!fin) frame[0] &= 0x7f;
  if (!masked) return frame;
  const header = Buffer.from(frame.subarray(0, frame.length - body.length));
  header[1] |= 0x80;
  const mask = Buffer.from([1, 2, 3, 4]);
  return Buffer.concat([header, mask, body.map((b, i) => b ^ mask[i % 4])]);
}
const texts = (messages) => messages.map((m) => m.payload.toString());

test('server frames use 7, 16 and 64-bit lengths', () => {
  assert.deepEqual([...encodeText('hi')], [0x81, 2, 104, 105]);
  const medium = encodeText('a'.repeat(126));
  assert.deepEqual([medium[1], medium.readUInt16BE(2), medium.length], [126, 126, 130]);
  const large = encodeText('a'.repeat(70000));
  assert.deepEqual([large[1], large.readBigUInt64BE(2), large.length], [127, 70000n, 70010]);
});

test('client frames of every length parse, also one byte at a time', () => {
  for (const size of [0, 125, 126, 65535, 65536]) {
    const parser = new FrameParser(1 << 20);
    assert.deepEqual(texts(parser.push(clientFrame(1, 'x'.repeat(size)))), ['x'.repeat(size)]);
  }
  const parser = new FrameParser(1000);
  const got = [];
  for (const byte of Buffer.concat([clientFrame(1, 'h\u00e5'), clientFrame(1, 'y'.repeat(200))])) got.push(...parser.push(Buffer.from([byte])));
  assert.deepEqual(texts(got), ['h\u00e5', 'y'.repeat(200)]);
});

test('fragments join, with a ping between them', () => {
  const parser = new FrameParser(1000);
  const got = parser.push(Buffer.concat([
    clientFrame(1, 'one ', { fin: false }), clientFrame(9, 'p'), clientFrame(0, 'two ', { fin: false }), clientFrame(0, 'three'),
  ]));
  assert.deepEqual(got.map((m) => [m.opcode, m.payload.toString()]), [[9, 'p'], [1, 'one two three']]);
});

test('protocol violations carry the right close code', () => {
  const fails = (code, ...frames) => assert.throws(() => new FrameParser(100).push(Buffer.concat(frames)), { code });
  fails(1002, clientFrame(1, 'x', { masked: false }));
  fails(1002, clientFrame(3, 'x'));
  fails(1002, clientFrame(0, 'x'));
  fails(1002, clientFrame(9, 'x', { fin: false }));
  fails(1002, clientFrame(1, 'x', { fin: false }), clientFrame(1, 'x'));
  fails(1009, clientFrame(1, 'x'.repeat(101)));
  fails(1009, clientFrame(1, 'x'.repeat(60), { fin: false }), clientFrame(0, 'x'.repeat(60)));
});

async function rawServer(t) {
  const http = createServer();
  const accepted = [];
  const sockets = attachWebSockets(http, { path: '/ws', maxMessageBytes: 1000, onConnection: (c) => accepted.push(c) });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  t.after(() => { sockets.close(); http.closeAllConnections(); http.close(); });
  const open = async (path = '/ws', version = 13) => {
    const socket = connect(http.address().port, '127.0.0.1');
    socket.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: ${version}\r\n\r\n`);
    const [reply] = await once(socket, 'data');
    t.after(() => socket.destroy());
    return { socket, reply: reply.toString() };
  };
  return { open, accepted };
}

test('handshake answers the RFC example key and refuses bad requests', async (t) => {
  const { open } = await rawServer(t);
  assert.match((await open()).reply, /^HTTP\/1\.1 101 [\s\S]*Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK\+xOo=/);
  assert.match((await open('/other')).reply, /^HTTP\/1\.1 404/);
  assert.match((await open('/ws', 8)).reply, /^HTTP\/1\.1 426/);
});

test('ping, close, invalid utf-8 and binary over a socket', async (t) => {
  const { open } = await rawServer(t);
  const exchange = async (frame) => {
    const { socket } = await open();
    socket.write(frame);
    return (await once(socket, 'data'))[0];
  };
  assert.deepEqual([...await exchange(clientFrame(9, 'abc'))], [0x8a, 3, 97, 98, 99]);
  assert.deepEqual([...await exchange(clientFrame(8, [3, 232]))], [0x88, 2, 3, 232]);
  assert.equal((await exchange(clientFrame(1, [0xff, 0xfe]))).readUInt16BE(2), 1007);
  assert.equal((await exchange(clientFrame(2, 'x'))).readUInt16BE(2), 1003);
  assert.equal((await exchange(clientFrame(8, [3, 238]))).readUInt16BE(2), 1002);
});

test('a silent peer is dropped by the second heartbeat', async (t) => {
  const { open, accepted } = await rawServer(t);
  await open();
  const [connection] = accepted;
  const closed = once(connection, 'close');
  connection.heartbeat();
  assert.equal(connection.open, true);
  connection.heartbeat();
  await closed;
});
