import { el, setText } from './dom.js';

const stat = (label, cls = '') => {
  const value = el('span', {}, '');
  const caption = el('small', {}, label);
  return { node: el(`div.stat${cls}`, {}, value, caption), value, caption };
};

export class Hud {
  constructor(host, data) {
    this.data = data;
    this.gold = stat('gold', '.gold'); this.lives = stat('lives'); this.wave = stat('wave'); this.clock = stat('');
    this.nextName = el('span'); this.air = el('span.air', {}, 'AIR');
    this.next = el('div.next', {}, this.nextName, this.air);
    this.root = el('div.hud', { hidden: true }, el('div.bar', {}, this.gold.node, this.lives.node, this.wave.node, this.clock.node), this.next);
    this.link = el('div.link', { hidden: true, role: 'status' });
    this.toasts = el('div.toasts', { role: 'status' });
    host.append(this.root, this.link, this.toasts);
    this.host = host;
  }

  bump(which) {
    const { node } = this[which];
    node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump');
  }

  update(world, now) {
    const { state } = world;
    const total = this.data.waves.length;
    if (this.lastLives > state.lives) this.bump('lives');
    this.lastLives = state.lives;
    setText(this.gold.value, world.myGold);
    setText(this.lives.value, state.lives);
    this.lives.node.classList.toggle('low', state.lives <= 5);
    setText(this.wave.value, `${state.wave}/${total}`);
    const timer = world.timer(now);
    setText(this.clock.value, timer === null ? state.alive : `${Math.ceil(timer)}s`);
    setText(this.clock.caption, timer === null ? 'creeps left' : 'next wave');
    const next = this.data.wave(state.wave + 1);
    this.next.hidden = !next;
    if (next) {
      setText(this.nextName, `Next: ${next.name}`);
      this.air.hidden = !next.air;
    }
  }

  status(status) {
    this.link.hidden = status === 'online' || status === 'idle';
    setText(this.link, status === 'reconnecting' ? 'Connection lost, reconnecting' : 'Connecting');
  }

  toast(text, kind = '') {
    const node = el(`div.toast${kind && `.${kind}`}`, {}, text);
    node.addEventListener('animationend', () => node.remove());
    this.toasts.append(node);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
  }

  banner(title, detail) {
    this.host.querySelector('.wave-banner')?.remove();
    const node = el('div.wave-banner', {}, el('b', {}, title), el('span', {}, detail));
    node.addEventListener('animationend', () => node.remove());
    this.host.append(node);
  }

  result(outcome, world, onAgain) {
    this.host.querySelector('.result')?.remove();
    const won = outcome === 'won';
    this.host.append(el('div.screen.result', {}, el('div.column', {},
      el('h1', {}, won ? 'Victory' : 'Defeat'),
      el('p.lede', {}, won ? `All ${this.data.waves.length} waves cleared with ${world.state.lives} lives left.` : `The creeps took the ship on wave ${world.state.wave}.`),
      el('button.btn.primary', { onclick: onAgain }, 'Play again'))));
  }

  clear() { for (const n of this.host.querySelectorAll('.result, .wave-banner')) n.remove(); }
}
