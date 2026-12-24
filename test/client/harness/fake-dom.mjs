// A very small page model for tests in Node. It has only what the game uses.
// It does not lay out, style, or run default actions such as the click after a key.

class FakeNode {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = tag;
    this.parentNode = null;
    this.childNodes = [];
    this.attributes = new Map();
    this.listeners = new Map();
    this.className = '';
  }

  append(...nodes) {
    for (const node of nodes) {
      node.parentNode = this;
      this.childNodes.push(node);
    }
  }

  appendChild(node) { this.append(node); }

  replaceChildren(...nodes) {
    this.childNodes = [];
    this.append(...nodes);
  }

  get textContent() {
    return this.childNodes.map((n) => (typeof n.text === 'string' ? n.text : n.textContent)).join('');
  }

  set textContent(text) {
    this.childNodes = text === '' ? [] : [{ text: String(text) }];
  }

  setAttribute(name, value) { this.attributes.set(name, String(value)); }

  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }

  get hidden() { return this.attributes.has('hidden'); }

  set hidden(value) {
    if (value) this.attributes.set('hidden', '');
    else this.attributes.delete('hidden');
  }

  matches(selector) {
    if (selector.startsWith('.')) return this.className.split(' ').includes(selector.slice(1));
    const wanted = [...selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)];
    if (wanted.map((w) => w[0]).join('') !== selector) throw new Error(`Selector not known: ${selector}`);
    return wanted.every(([, name, value]) => this.attributes.has(name)
      && (value === undefined || this.attributes.get(name) === value));
  }

  closest(selector) {
    if (this.matches(selector)) return this;
    return this.parentNode && this.parentNode.closest ? this.parentNode.closest(selector) : null;
  }

  querySelectorAll(selector) {
    return this.childNodes.filter((n) => n instanceof FakeNode)
      .flatMap((n) => [...(n.matches(selector) ? [n] : []), ...n.querySelectorAll(selector)]);
  }

  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }

  contains(node) {
    for (let n = node; n; n = n.parentNode) if (n === this) return true;
    return false;
  }

  focus() {
    if (this.closest('[hidden]') || this.disabled) return;
    this.ownerDocument.activeElement = this;
    this.fire('focusin');
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }

  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }

  /** Sends an event that bubbles. Returns it. */
  fire(type, fields = {}) {
    const event = {
      type, target: this, button: 0, pointerId: 1, timeStamp: 0, repeat: false,
      ctrlKey: false, altKey: false, metaKey: false, defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      ...fields,
    };
    for (let node = this; node; node = node.parentNode) {
      for (const fn of [...(node.listeners.get(type) || [])]) fn(event);
    }
    return event;
  }
}

/** A page with one `<div id="opsfloor">`. */
export function createPage() {
  const doc = new FakeNode(null, '#document');
  doc.ownerDocument = doc;
  doc.createElement = (tag) => new FakeNode(doc, tag);
  doc.createElementNS = (_, tag) => new FakeNode(doc, tag);
  doc.documentElement = doc.createElement('html');
  doc.head = doc.createElement('head');
  doc.body = doc.createElement('body');
  const root = doc.createElement('div');
  doc.append(doc.documentElement);
  doc.documentElement.append(doc.head, doc.body);
  doc.body.append(root);
  doc.activeElement = doc.body;
  doc.hidden = false;
  doc.focused = true;
  doc.hasFocus = () => doc.focused;
  doc.getElementById = (id) => (id === 'opsfloor' ? root : null);
  return { document: doc, root };
}
