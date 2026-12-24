import { S, C, EV } from '/shared/protocol.js';
import { loadData } from './data.js';
import { Terrain } from './terrain.js';
import { Camera } from './camera.js';
import { Renderer } from './renderer.js';
import { World } from './world.js';
import { Net } from './net.js';
import { attachInput } from './input.js';
import { forget } from './sprites/toolkit.js';
import { el } from './ui/dom.js';
import { Lobby } from './ui/lobby.js';
import { Hud } from './ui/hud.js';
import { PaceBar } from './ui/pace.js';
import { Minimap } from './ui/minimap.js';
import { BuildMenu } from './ui/build-menu.js';

const LANE_MARGIN = 0.8;
const LANE_MIN_ROWS = 20;
const RESULT_DELAY_MS = 900;
const ERRORS = {
  'no-gold': 'Not enough gold', 'bad-spot': 'You can\'t build there', 'creep-in-way': 'A creep is standing there',
  'not-yours': 'That tower is not yours', 'no-room': 'No game with that code', 'room-full': 'That game is full',
  'in-progress': 'That game has already started', 'not-host': 'Only the host can do that', 'need-element': 'Everyone needs a builder first',
  busy: 'That tower is not finished yet', 'max-level': 'That tower is fully upgraded',
  version: 'The game was updated. Reload the page',
};
const params = new URLSearchParams(location.search);
const seconds = () => performance.now() / 1000;

async function boot() {
  const ui = document.getElementById('ui');
  const canvas = document.getElementById('world');
  const data = await loadData();
  const terrain = new Terrain(data.map);
  const camera = new Camera();
  const renderer = new Renderer(canvas, data, terrain, camera);
  const world = new World(data, { event: onEvent });
  const hud = new Hud(ui, { data, seatColor: renderer.seatColor });
  let session = null;

  const net = new Net({ message: onMessage, status: (s) => hud.status(s) });
  const menu = new BuildMenu(ui, { data, world, camera, send: (t, body) => net.send(t, body), toast: (text, kind) => hud.toast(text, kind) });
  const pace = new PaceBar(ui, { world, send: (t, body) => net.send(t, body) });
  const minimap = new Minimap(ui, { terrain, camera, seatColor: renderer.seatColor, jump: (x, y) => { camera.lookAt(x, y); menu.settle(); } });
  const home = el('button.home', { onclick: goToLane }, 'My lane');
  ui.append(home);
  const lobby = new Lobby(ui, {
    data,
    actions: {
      join: (request) => net.join(request),
      configure: (choice) => net.send(C.CONFIGURE, choice),
      start: () => net.send(C.START),
      leave, share,
    },
  });

  function goToLane() {
    const seat = data.map.seats[world.seat];
    const [x0, y0, x1] = seat.zone;
    const portrait = innerHeight > innerWidth;
    const top = portrait ? Math.min(...seat.spawns.map((spawn) => spawn.rect[1])) - 0.5 : y0 + 1;
    camera.frame((x0 + x1) / 2, top, x1 - x0 + LANE_MARGIN * 2, LANE_MIN_ROWS);
  }

  function showGame(on) {
    hud.root.hidden = !on; minimap.canvas.hidden = !on; home.hidden = !on; pace.root.hidden = !on;
    if (on) lobby.hide(); else { menu.close(); world.reset(); hud.clear(); }
  }

  function setUrl(room) { history.replaceState(null, '', room ? `?room=${room}${params.has('debug') ? '&debug' : ''}` : location.pathname); }

  function leave() {
    net.leave();
    setUrl(null);
    showGame(false);
    lobby.showHome();
  }

  async function share(room) {
    const url = `${location.origin}/?room=${room}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Wintermaul', url }); return; }
      await navigator.clipboard.writeText(url);
      hud.toast('Link copied', 'info');
    } catch (error) {
      if (error.name !== 'AbortError') hud.toast(url, 'info');
    }
  }

  function playAgain() {
    net.send(C.RESTART);
  }

  function onMessage(msg) {
    if (msg.t === S.JOINED) { session = msg; setUrl(msg.room); }
    else if (msg.t === S.LOBBY) { showGame(false); lobby.showRoom(session.room, session.seat, msg); }
    else if (msg.t === S.INIT) {
      const fresh = !world.active;
      menu.close(); hud.clear();
      world.init(msg, seconds());
      showGame(true);
      if (fresh) goToLane();
      if (msg.state.phase === 'won' || msg.state.phase === 'lost') hud.result(msg.state.phase, world, playAgain);
    } else if (msg.t === S.SNAP) world.snap(msg, seconds());
    else if (msg.t === S.ERROR) {
      menu.refused();
      hud.toast(ERRORS[msg.code] ?? msg.message ?? msg.code);
      if (net.status === 'idle') { setUrl(null); showGame(false); lobby.showHome(); }
    }
  }

  function onEvent(kind, a, b) {
    if (kind === EV.BUILT) menu.built(a);
    else if (kind === EV.WAVE) {
      forget('creep/');
      hud.banner(data.wave(a), world);
    } else if (kind === EV.CLEARED) hud.toast(`Wave ${a} cleared, +${b} gold`, 'info');
    else if (kind === EV.OVER) { menu.close(); setTimeout(() => { if (world.active) hud.result(a, world, playAgain); }, RESULT_DELAY_MS); }
  }

  attachInput(canvas, camera, {
    tap: (x, y) => { if (world.active) menu.tap(x, y); },
    dragEnd: () => menu.settle(),
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.close(); });

  const resize = () => { renderer.resize(innerWidth, innerHeight, devicePixelRatio); menu.settle(); };
  addEventListener('resize', resize);
  resize();

  const debug = params.has('debug') && el('div.debug');
  if (debug) { ui.append(debug); window.wintermaul = { world, camera, net, menu, data, terrain, renderer, frames: [] }; }

  camera.lookAt(92, 60, 0.3);
  showGame(false);
  const room = params.get('room')?.toUpperCase();
  if (net.session && (!room || room === net.session.room)) net.resume();
  else lobby.showHome(room);

  let last = seconds();
  requestAnimationFrame(function frame() {
    requestAnimationFrame(frame);
    const now = seconds();
    const dt = Math.min(0.1, now - last);
    last = now;
    camera.update(dt);
    world.update(now, dt);
    menu.update();
    renderer.draw(world, menu.view, now);
    if (world.active) { hud.update(world, now); pace.update(); minimap.draw(world, now); }
    if (debug) {
      const { frames } = window.wintermaul;
      frames.push({ dt: dt * 1000, cpu: (seconds() - now) * 1000 });
      if (frames.length > 600) frames.shift();
      debug.textContent = `cpu ${frames.at(-1).cpu.toFixed(1)}ms dt ${(dt * 1000).toFixed(0)}\ncreeps ${world.creeps.size} tiles ${terrain.tiles.size}`;
    }
  });
}

boot().catch((error) => {
  console.error(error);
  document.getElementById('ui').append(el('div.screen', {}, el('div.column', {}, el('h1', {}, 'Wintermaul'), el('p.lede', {}, 'The game could not load. Check your connection and reload.'))));
});
