import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const OP = { CONTINUATION: 0, TEXT: 1, BINARY: 2, CLOSE: 8, PING: 9, PONG: 10 };
const EMPTY = Buffer.alloc(0);
const CLOSE_GRACE_MS = 2000;

export function encodeFrame(opcode, payload = EMPTY) {
  const n = payload.length;
  let header;
  if (n < 126) {
    header = Buffer.from([0x80 | opcode, n]);
  } else if (n < 65536) {
    header = Buffer.from([0x80 | opcode, 126, 0, 0]);
    header.writeUInt16BE(n, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(n), 2);
  }
  return Buffer.concat([header, payload]);
}

export const encodeText = (text) => encodeFrame(OP.TEXT, Buffer.from(text));

class ProtocolError extends Error {
  constructor(code, reason) {
    super(reason);
    this.code = code;
  }
}

/** Incremental parser for client frames: push(chunk) returns the complete messages and control frames so far. */
export class FrameParser {
  #buffer = EMPTY;
  #fragments = [];
  #fragmentBytes = 0;
  #fragmentOpcode = 0;

  constructor(maxMessageBytes) {
    this.max = maxMessageBytes;
  }

  push(chunk) {
    this.#buffer = this.#buffer.length ? Buffer.concat([this.#buffer, chunk]) : chunk;
    const out = [];
    for (let frame = this.#readFrame(); frame; frame = this.#readFrame()) {
      const message = this.#assemble(frame);
      if (message) out.push(message);
    }
    return out;
  }

  #readFrame() {
    const b = this.#buffer;
    if (b.length < 2) return null;
    const fin = (b[0] & 0x80) !== 0;
    const opcode = b[0] & 0x0f;
    const control = opcode >= 8;
    if (b[0] & 0x70) throw new ProtocolError(1002, 'reserved bits set');
    if (opcode > OP.PONG || (opcode > OP.BINARY && !control)) throw new ProtocolError(1002, 'unknown opcode');
    if (!(b[1] & 0x80)) throw new ProtocolError(1002, 'client frames must be masked');
    let length = b[1] & 0x7f;
    if (control && (!fin || length > 125)) throw new ProtocolError(1002, 'bad control frame');
    let offset = 2;
    if (length === 126) {
      if (b.length < 4) return null;
      length = b.readUInt16BE(2);
      offset = 4;
    } else if (length === 127) {
      if (b.length < 10) return null;
      length = Number(b.readBigUInt64BE(2));
      offset = 10;
    }
    if (!control && length + this.#fragmentBytes > this.max) throw new ProtocolError(1009, 'message too big');
    if (b.length < offset + 4 + length) return null;
    const mask = b.subarray(offset, offset + 4);
    const payload = Buffer.from(b.subarray(offset + 4, offset + 4 + length));
    for (let i = 0; i < length; i++) payload[i] ^= mask[i & 3];
    this.#buffer = b.subarray(offset + 4 + length);
    return { fin, opcode, payload };
  }

  #assemble({ fin, opcode, payload }) {
    if (opcode >= 8) return { opcode, payload };
    if (opcode === OP.CONTINUATION) {
      if (!this.#fragmentOpcode) throw new ProtocolError(1002, 'nothing to continue');
    } else {
      if (this.#fragmentOpcode) throw new ProtocolError(1002, 'expected a continuation');
      this.#fragmentOpcode = opcode;
    }
    this.#fragments.push(payload);
    this.#fragmentBytes += payload.length;
    if (!fin) {
      // Empty fragments never hit the byte limit, so their number needs one as well.
      if (this.#fragments.length > 1024) throw new ProtocolError(1009, 'too many fragments');
      return null;
    }
    const message = { opcode: this.#fragmentOpcode, payload: Buffer.concat(this.#fragments) };
    this.#fragments = [];
    this.#fragmentBytes = 0;
    this.#fragmentOpcode = 0;
    return message;
  }
}

const validCloseCode = (code) =>
  (code >= 1000 && code <= 1014 && ![1004, 1005, 1006].includes(code)) || (code >= 3000 && code <= 4999);

/** Emits `message` (string) and, exactly once, `close`. */
export class Connection extends EventEmitter {
  #socket;
  #parser;
  #decoder = new TextDecoder('utf-8', { fatal: true });
  #closing = false;
  #closed = false;
  #alive = true;

  constructor(socket, maxMessageBytes) {
    super();
    this.#socket = socket;
    this.#parser = new FrameParser(maxMessageBytes);
    socket.setNoDelay(true);
    socket.setTimeout(0);
    socket.on('data', (chunk) => this.receive(chunk));
    socket.on('error', () => socket.destroy());
    socket.on('end', () => socket.end());
    socket.on('close', () => this.#finish());
  }

  /** Bytes accepted by send() that the network has not taken yet. */
  get buffered() {
    return this.#socket.writableLength;
  }

  get open() {
    return !this.#closing && !this.#closed;
  }

  receive(chunk) {
    if (this.#closed) return;
    this.#alive = true;
    try {
      for (const { opcode, payload } of this.#parser.push(chunk)) {
        if (this.#closing && opcode !== OP.CLOSE) continue;
        this.#handle(opcode, payload);
      }
    } catch (error) {
      if (!(error instanceof ProtocolError)) throw error;
      this.close(error.code, error.message);
      this.#socket.destroySoon();
    }
  }

  #handle(opcode, payload) {
    if (opcode === OP.PING) this.#write(encodeFrame(OP.PONG, payload));
    else if (opcode === OP.CLOSE) this.#handleClose(payload);
    else if (opcode === OP.BINARY) throw new ProtocolError(1003, 'text only');
    else if (opcode === OP.TEXT) this.emit('message', this.#decode(payload));
  }

  #handleClose(payload) {
    if (payload.length === 1) throw new ProtocolError(1002, 'bad close frame');
    if (payload.length >= 2) {
      if (!validCloseCode(payload.readUInt16BE(0))) throw new ProtocolError(1002, 'bad close code');
      this.#decode(payload.subarray(2));
    }
    if (!this.#closing) this.#write(encodeFrame(OP.CLOSE, payload.subarray(0, 2)));
    this.#closing = true;
    this.#socket.end();
  }

  #decode(payload) {
    try {
      return this.#decoder.decode(payload);
    } catch {
      throw new ProtocolError(1007, 'invalid utf-8');
    }
  }

  #write(data) {
    if (!this.#closed && this.#socket.writable) this.#socket.write(data);
  }

  send(text) {
    if (this.open) this.#write(encodeText(text));
  }

  close(code = 1000, reason = '') {
    if (!this.open) return;
    const payload = Buffer.alloc(2 + Buffer.byteLength(reason));
    payload.writeUInt16BE(code, 0);
    payload.write(reason, 2);
    this.#write(encodeFrame(OP.CLOSE, payload));
    this.#closing = true;
    setTimeout(() => this.#socket.destroy(), CLOSE_GRACE_MS).unref();
  }

  terminate() {
    this.#socket.destroy();
  }

  heartbeat() {
    if (!this.#alive) return this.terminate();
    this.#alive = false;
    this.#write(encodeFrame(OP.PING));
  }

  #finish() {
    if (this.#closed) return;
    this.#closed = true;
    this.emit('close');
  }
}

/** Handles upgrades of `httpServer` on `path` and calls onConnection(connection) for each. */
export function attachWebSockets(httpServer, { path, onConnection, maxMessageBytes = 16 * 1024, heartbeatMs = 20000 }) {
  const connections = new Set();

  httpServer.on('upgrade', (request, socket, head) => {
    socket.on('error', () => socket.destroy());
    const refuse = (status, extra = '') => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n${extra}\r\n`);
    const { headers } = request;
    const key = headers['sec-websocket-key'] ?? '';
    if (request.url.split('?')[0] !== path) return refuse('404 Not Found');
    if (request.method !== 'GET' || headers.upgrade?.toLowerCase() !== 'websocket') return refuse('400 Bad Request');
    if (headers['sec-websocket-version'] !== '13') return refuse('426 Upgrade Required', 'Sec-WebSocket-Version: 13\r\n');
    if (!/^[A-Za-z0-9+/]{22}==$/.test(key)) return refuse('400 Bad Request');

    const accept = createHash('sha1').update(key + GUID).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const connection = new Connection(socket, maxMessageBytes);
    connections.add(connection);
    connection.on('close', () => connections.delete(connection));
    onConnection(connection);
    if (head.length) connection.receive(head);
  });

  const timer = setInterval(() => connections.forEach((c) => c.heartbeat()), heartbeatMs).unref();
  return {
    connections,
    close() {
      clearInterval(timer);
      for (const c of connections) c.close(1001, 'server shutting down');
    },
  };
}
