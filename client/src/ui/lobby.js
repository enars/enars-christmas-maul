import { el, setText } from './dom.js';
import { paintIcon } from '../renderer.js';

const NAME_KEY = 'wintermaul.name';
const PITCH = {
  fire: 'Splash damage, medium range. Strong against heavy armour.',
  tech: 'Longest range, slow reload. Strong against heavy armour.',
  ice: 'Slows what it hits, short range. Strong against light armour.',
};
const title = (s) => s[0].toUpperCase() + s.slice(1);

function elementArt(element) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const canvas = el('canvas', { width: 104 * dpr, height: 60 * dpr });
  const g = canvas.getContext('2d');
  [0, 2, 4].forEach((tier, i) => {
    const icon = document.createElement('canvas');
    const size = 34 + i * 9;
    paintIcon(icon, element.towers[tier].id, '#8fb6e0', size, dpr);
    g.drawImage(icon, (i * 29 + (i === 2 ? -4 : 0)) * dpr, (60 - size) * dpr);
  });
  return canvas;
}

export class Lobby {
  constructor(host, { data, actions }) {
    Object.assign(this, { data, actions });
    this.root = el('div.screen.scroll');
    host.append(this.root);
  }

  hide() { this.root.hidden = true; }

  showHome(roomCode) {
    this.seat = null;
    const name = el('input', { value: localStorage.getItem(NAME_KEY) ?? '', maxLength: 16, placeholder: 'Your name', autocomplete: 'off', enterKeyHint: 'done' });
    const code = el('input.code-input', { value: roomCode ?? '', maxLength: 5, placeholder: 'Room code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'Room code' });
    const go = (room) => {
      localStorage.setItem(NAME_KEY, name.value.trim());
      this.actions.join({ name: name.value.trim() || undefined, room });
    };
    const join = () => { const c = code.value.trim().toUpperCase(); if (c) go(c); else code.focus(); };
    code.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
    this.root.hidden = false;
    this.root.replaceChildren(el('div.column', {},
      el('h1', {}, 'Wintermaul'),
      el('p.lede', {}, 'Hold the snowy lanes together. Build towers and stop the creeps before they reach the ship.'),
      el('label.field', {}, 'Name', name),
      !roomCode && el('button.btn.primary', { onclick: () => go() }, 'Create a game'),
      el('div.row', {}, el('div.field', {}, code), el(`button.btn.fit${roomCode ? '.primary' : ''}`, { onclick: join }, 'Join game')),
      roomCode && el('button.btn', { onclick: () => go() }, 'Create a new game instead'),
    ));
  }

  showRoom(room, seat, lobby) {
    const { seats } = this.data.map;
    const me = lobby.players.find((p) => p.seat === seat);
    const isHost = lobby.host === seat;
    const scroll = this.root.scrollTop;
    this.root.hidden = false;

    if (this.seat !== seat || this.room !== room) {
      this.seat = seat; this.room = room;
      this.playerList = el('ul.players');
      this.cards = this.data.elements.map((e) => el('button.element', { onclick: () => this.actions.configure({ element: e.id }) },
        elementArt(e), el('span', {}, el('b', {}, e.name), el('small', {}, `Builder: ${e.builder}`), el('small', {}, PITCH[e.id] ?? e.description))));
      this.levels = Object.entries(this.data.rules.difficulties).map(([id, lives]) => el('button', { onclick: () => this.actions.configure({ difficulty: id }) },
        title(id), el('small', {}, lives === 1 ? '1 life' : `${lives} lives`)));
      this.startButton = el('button.btn.primary', { onclick: () => this.actions.start() });
      this.root.replaceChildren(el('div.column', {},
        el('div.field', {}, el('h2', {}, 'Room code'),
          el('div.row', {}, el('div.code', {}, room), el('button.btn.fit', { onclick: () => this.actions.share(room) }, 'Share link'))),
        this.playerList,
        el('div.field', {}, el('h2', {}, 'Choose your builder'), el('div.elements', {}, this.cards)),
        el('div.field', {}, el('h2', {}, 'Difficulty'), el('div.segments', {}, this.levels)),
        this.startButton,
        el('button.btn', { onclick: () => this.actions.leave() }, 'Leave'),
      ));
    }

    this.playerList.replaceChildren(...seats.map((s, i) => {
      const p = lobby.players.find((q) => q.seat === i);
      const swatch = el('span.swatch', { style: `background:${s.color}` });
      if (!p) return el('li', {}, swatch, el('span.open', {}, `${s.name} seat is open`));
      const pick = this.data.elements.find((e) => e.id === p.element)?.name ?? 'choosing';
      const tags = [i === seat && 'you', i === lobby.host && 'host'].filter(Boolean).join(', ');
      return el('li', {}, swatch, el('span.who', {}, tags ? `${p.name} (${tags})` : p.name), el('span.pick', {}, p.connected ? pick : 'disconnected'));
    }));
    this.data.elements.forEach((e, i) => this.cards[i].setAttribute('aria-pressed', me?.element === e.id));
    Object.keys(this.data.rules.difficulties).forEach((id, i) => {
      this.levels[i].setAttribute('aria-pressed', lobby.difficulty === id);
      this.levels[i].disabled = !isHost;
    });
    const waiting = lobby.players.some((p) => p.connected && !p.element);
    this.startButton.disabled = !isHost || waiting;
    setText(this.startButton, !me?.element ? 'Choose a builder first' : waiting ? 'Waiting for builders' : isHost ? 'Start game' : 'Waiting for the host');
    this.root.scrollTop = scroll;
  }
}
