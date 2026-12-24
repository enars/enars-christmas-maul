import { C } from '/shared/protocol.js';
import { el, setText } from './dom.js';

/** Vote buttons for fast mode and for skipping the wait before the next wave. */
export class PaceBar {
  constructor(host, { world, send }) {
    Object.assign(this, { world, send });
    this.fast = this.button('fast');
    this.skip = this.button('skip');
    this.root = el('div.pace', { hidden: true }, this.fast.node, this.skip.node);
    host.append(this.root);
  }

  button(what) {
    const label = el('span'); const count = el('small');
    const node = el('button', { type: 'button', onclick: () => this.send(C.VOTE, { what, on: !this.voted(what) }) }, label, count);
    return { node, label, count };
  }

  voted(what) { return this.world.pace[what].includes(this.world.seat); }

  update() {
    const { pace, state } = this.world;
    for (const [what, text] of [['fast', `${pace.fastSpeed}x speed`], ['skip', 'Next wave']]) {
      const { node, label, count } = this[what];
      setText(label, text);
      setText(count, pace.need > 1 ? `${pace[what].length} of ${pace.need} ready` : what === 'fast' ? (pace.speed > 1 ? 'on' : 'off') : 'skip the wait');
      node.setAttribute('aria-pressed', this.voted(what));
    }
    this.fast.node.classList.toggle('active', pace.speed > 1);
    this.skip.node.hidden = state.phase !== 'countdown';
  }
}
