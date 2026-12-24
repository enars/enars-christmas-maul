import { C, S, PROTOCOL_VERSION } from '/shared/protocol.js';

const KEY = 'wintermaul.session';
const PING_MS = 5000;
const SILENCE_MS = 15000;
const JOIN_ERRORS = new Set(['no-room', 'room-full', 'in-progress', 'version']);

const load = () => {
  try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; }
};

export class Net {
  constructor(handlers) {
    this.handlers = handlers;
    this.session = load();
    this.attempt = 0;
    this.status = 'idle';
    setInterval(() => this.heartbeat(), PING_MS);
    const wake = () => { if (!document.hidden && this.status === 'reconnecting') this.open(); };
    document.addEventListener('visibilitychange', wake);
    addEventListener('online', wake);
  }

  join({ room, name, token }) {
    this.request = { room, name, token };
    this.attempt = 0;
    this.open();
  }

  resume() { this.join(this.session); }

  leave() {
    this.request = null;
    this.session = null;
    sessionStorage.removeItem(KEY);
    clearTimeout(this.timer);
    this.drop();
    this.setStatus('idle');
  }

  drop() {
    const ws = this.ws;
    this.ws = null;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; ws.close(); }
  }

  open() {
    clearTimeout(this.timer);
    this.drop();
    this.setStatus(this.attempt ? 'reconnecting' : 'connecting');
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws = ws;
    this.lastSeen = performance.now();
    ws.onopen = () => {
      const { room, name, token } = this.request;
      this.send(C.JOIN, { v: PROTOCOL_VERSION, ...(room && { room }), ...(name && { name }), ...(token && { token }) });
    };
    ws.onmessage = (event) => {
      this.lastSeen = performance.now();
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      this.receive(msg);
    };
    ws.onclose = () => this.retry();
  }

  retry() {
    this.drop();
    if (!this.request) return;
    this.attempt++;
    this.setStatus('reconnecting');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.open(), Math.min(8000, 400 * 2 ** (this.attempt - 1)) * (0.8 + Math.random() * 0.4));
  }

  receive(msg) {
    if (msg.t === S.JOINED) {
      this.attempt = 0;
      this.session = { room: msg.room, token: msg.token, name: this.request.name };
      this.request = { ...this.session };
      sessionStorage.setItem(KEY, JSON.stringify(this.session));
      this.setStatus('online');
    }
    if (msg.t === S.ERROR && this.status !== 'online' && JOIN_ERRORS.has(msg.code)) this.leave();
    this.handlers.message(msg);
  }

  heartbeat() {
    if (this.status !== 'online') return;
    if (performance.now() - this.lastSeen > SILENCE_MS) this.retry();
    else this.send(C.PING, { n: Math.round(performance.now()) });
  }

  send(t, body = {}) {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify({ t, ...body }));
    return true;
  }

  setStatus(status) {
    if (status === this.status) return;
    this.status = status;
    this.handlers.status(status);
  }
}
