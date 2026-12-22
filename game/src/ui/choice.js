// The one choice of the game: two things she can say, as plain buttons.
// Keys: A / D (or the arrows) to move, E to say it, or 1 / 2. The mouse can click a line.
// Nothing is timed, and nothing is picked at first: a stray E press says nothing.

export class Choices {
  constructor(root) {
    this.box = document.createElement('div');
    this.box.className = 'choices';
    this.box.hidden = true;
    root.appendChild(this.box);
    this.buttons = [];
    this.sel = 0;
    this.onPick = null;
  }

  show(texts, onPick) {
    this.onPick = onPick;
    this.sel = -1;
    this.buttons = texts.map((t, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t;
      b.addEventListener('click', () => this.pick(i));
      b.addEventListener('mouseenter', () => this.select(i));
      return b;
    });
    this.box.replaceChildren(...this.buttons);
    this.box.hidden = false;
    this.select(-1);
  }

  select(i) {
    this.sel = i < 0 ? -1 : Math.min(this.buttons.length - 1, i);
    this.buttons.forEach((b, k) => b.classList.toggle('on', k === this.sel));
  }

  move(d) {
    if (this.sel < 0) this.select(d > 0 ? 0 : this.buttons.length - 1);
    else this.select(Math.max(0, this.sel + d));
  }

  pick(i = this.sel) {
    if (!this.onPick || i < 0) return;
    const f = this.onPick;
    this.onPick = null;
    this.hide();
    f(i);
  }

  hide() {
    this.box.hidden = true;
    this.box.replaceChildren();
    this.buttons = [];
  }
}
