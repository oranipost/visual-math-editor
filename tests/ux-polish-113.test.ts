import assert from 'node:assert/strict';
import test from 'node:test';
import { validateLatex } from 'mathlive';
import { mountEditor } from '../src/editor-ui';
import { mountEquationSystemTools } from '../src/equation-system-ui';
import { EDITOR_INLINE_SHORTCUTS, PLOT_INLINE_SHORTCUTS } from '../src/greek-tools';
import { mountMatrixTools } from '../src/matrix-ui';
import { mountOrbitInteraction } from '../src/orbit-interaction';
import { formatPlotCoordinate, formatPlotCoordinates, mountPlotInteraction } from '../src/plot-interaction';
import type { PlotSpec } from '../src/plot-engine';
import { mountPlotTools } from '../src/plot-ui';
import { computeSourceDelimiterEdit } from '../src/source-editing';

// --- Lightweight Node DOM harness for 1.1.3 UX & typing tests ---

type ListenerRecord = { listener: (event: FakeEvent) => void; capture: boolean };

class FakeEvent {
  defaultPrevented = false;
  propagationStopped = false;
  immediateStopped = false;
  target: unknown = null;
  key = '';
  ctrlKey = false;
  metaKey = false;
  altKey = false;
  shiftKey = false;
  isComposing = false;
  button = 0;
  pointerId = 1;
  clientX = 0;
  clientY = 0;
  deltaY = 0;
  deltaMode = 0;
  detail: unknown = undefined;
  data: string | null = null;
  inputType = '';
  clipboardData: { getData: (type: string) => string } | null = null;
  readonly bubbles: boolean;
  readonly cancelable: boolean;

  constructor(
    public readonly type: string,
    init: {
      bubbles?: boolean;
      cancelable?: boolean;
      key?: string;
      ctrlKey?: boolean;
      metaKey?: boolean;
      altKey?: boolean;
      shiftKey?: boolean;
      isComposing?: boolean;
      button?: number;
      pointerId?: number;
      clientX?: number;
      clientY?: number;
      deltaY?: number;
      deltaMode?: number;
      detail?: unknown;
    } = {},
  ) {
    this.bubbles = Boolean(init.bubbles);
    this.cancelable = Boolean(init.cancelable ?? true);
    if (init.key !== undefined) this.key = init.key;
    if (init.ctrlKey !== undefined) this.ctrlKey = init.ctrlKey;
    if (init.metaKey !== undefined) this.metaKey = init.metaKey;
    if (init.altKey !== undefined) this.altKey = init.altKey;
    if (init.shiftKey !== undefined) this.shiftKey = init.shiftKey;
    if (init.isComposing !== undefined) this.isComposing = init.isComposing;
    if (init.button !== undefined) this.button = init.button;
    if (init.pointerId !== undefined) this.pointerId = init.pointerId;
    if (init.clientX !== undefined) this.clientX = init.clientX;
    if (init.clientY !== undefined) this.clientY = init.clientY;
    if (init.deltaY !== undefined) this.deltaY = init.deltaY;
    if (init.deltaMode !== undefined) this.deltaMode = init.deltaMode;
    if (init.detail !== undefined) this.detail = init.detail;
  }

  preventDefault(): void { if (this.cancelable) this.defaultPrevented = true; }
  stopPropagation(): void { this.propagationStopped = true; }
  stopImmediatePropagation(): void { this.immediateStopped = true; this.propagationStopped = true; }
  composedPath(): unknown[] { return this.target ? [this.target] : []; }
}

abstract class FakeNode {
  abstract readonly nodeType: number;
  abstract textContent: string;
  parentNode: FakeElement | null = null;
  childNodes: FakeNode[] = [];
  ownerDocument!: FakeDocument;

  get parentElement(): FakeElement | null { return this.parentNode; }
  get isConnected(): boolean {
    let cursor: FakeNode | null = this;
    while (cursor) {
      if (cursor === this.ownerDocument.body) return true;
      cursor = cursor.parentNode;
    }
    return false;
  }
  contains(other: FakeNode | null): boolean {
    let cursor: FakeNode | null = other;
    while (cursor) {
      if (cursor === this) return true;
      cursor = cursor.parentNode;
    }
    return false;
  }
}

class FakeText extends FakeNode {
  readonly nodeType = 3;
  constructor(doc: FakeDocument, public textContent: string) {
    super();
    this.ownerDocument = doc;
  }
  get data(): string { return this.textContent; }
  set data(v: string) { this.textContent = v; }
}

function camelToDash(key: string): string {
  return 'data-' + key.replace(/[A-Z]/g, match => `-${match.toLowerCase()}`);
}

function matchesSimpleSelector(el: FakeElement, part: string): boolean {
  let rest = part.trim();
  if (!rest) return false;
  rest = rest.replace(/:where\(([^)]+)\)/g, (_, inner: string) => inner);
  rest = rest.replace(/:not\(([^)]+)\)/g, '');
  const attrPattern = /\[([a-zA-Z0-9_-]+)(?:(\^=|=)"([^"]*)")?\]/g;
  let attrMatch: RegExpExecArray | null;
  while ((attrMatch = attrPattern.exec(rest)) !== null) {
    const [, attrName, op, expected] = attrMatch;
    const actual = el.getAttribute(attrName);
    if (!op) {
      if (actual === null) return false;
    } else if (op === '=') {
      if (actual !== expected) return false;
    } else if (op === '^=') {
      if (actual === null || !actual.startsWith(expected)) return false;
    }
  }
  rest = rest.replace(attrPattern, '');
  const idMatch = /#([a-zA-Z0-9_-]+)/.exec(rest);
  if (idMatch && el.id !== idMatch[1]) return false;
  rest = rest.replace(/#[a-zA-Z0-9_-]+/g, '');
  const classes = [...rest.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map(m => m[1]);
  const elementClasses = el.className ? el.className.split(/\s+/).filter(Boolean) : [];
  for (const cls of classes) {
    if (!elementClasses.includes(cls)) return false;
  }
  rest = rest.replace(/\.[a-zA-Z0-9_-]+/g, '').trim();
  if (rest && rest !== '*' && el.localName !== rest.toLowerCase()) return false;
  return true;
}

function matchesSelectorChain(el: FakeElement, chain: string): boolean {
  const tokens = chain.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  if (!matchesSimpleSelector(el, tokens[tokens.length - 1])) return false;
  let current: FakeElement | null = el.parentElement;
  for (let index = tokens.length - 2; index >= 0; index--) {
    while (current && !matchesSimpleSelector(current, tokens[index])) {
      current = current.parentElement;
    }
    if (!current) return false;
    current = current.parentElement;
  }
  return true;
}

class FakeElement extends FakeNode {
  readonly nodeType = 1;
  readonly localName: string;
  readonly tagName: string;
  private attributes = new Map<string, string>();
  private listeners = new Map<string, ListenerRecord[]>();
  private capturedPointers = new Set<number>();
  readonly dataset: Record<string, string | undefined>;
  readonly style: Record<string, string> & { setProperty: (k: string, v: string) => void };
  readonly classList: {
    add: (...tokens: string[]) => void;
    remove: (...tokens: string[]) => void;
    contains: (token: string) => boolean;
    toggle: (token: string, force?: boolean) => boolean;
  };
  disabled = false;
  readOnly = false;
  checked = false;
  inert = false;
  rows = 2;
  spellcheck = false;
  autocomplete = '';
  inputMode = '';
  placeholder = '';
  wrap = '';
  type = '';
  htmlFor = '';
  selectedIndex = 0;
  selectionStart = 0;
  selectionEnd = 0;
  private internalValue = '';

  constructor(doc: FakeDocument, tag: string) {
    super();
    this.ownerDocument = doc;
    this.localName = tag.toLowerCase();
    this.tagName = tag.toUpperCase();
    const self = this;
    this.dataset = new Proxy<Record<string, string | undefined>>({}, {
      get(_, prop: string) { return self.getAttribute(camelToDash(prop)) ?? undefined; },
      set(_, prop: string, val: string | undefined) {
        if (val === undefined) self.removeAttribute(camelToDash(prop));
        else self.setAttribute(camelToDash(prop), String(val));
        return true;
      },
      deleteProperty(_, prop: string) { self.removeAttribute(camelToDash(prop)); return true; },
    });
    const styleStore: Record<string, string> = {};
    this.style = Object.assign(styleStore, { setProperty(k: string, v: string) { styleStore[k] = v; } });
    this.classList = {
      add: (...tokens: string[]) => {
        const set = new Set((this.className || '').split(/\s+/).filter(Boolean));
        for (const t of tokens) set.add(t);
        this.className = [...set].join(' ');
      },
      remove: (...tokens: string[]) => {
        const set = new Set((this.className || '').split(/\s+/).filter(Boolean));
        for (const t of tokens) set.delete(t);
        this.className = [...set].join(' ');
      },
      contains: (token: string) => (this.className || '').split(/\s+/).includes(token),
      toggle: (token: string, force?: boolean) => {
        const present = this.classList.contains(token);
        const shouldAdd = force ?? !present;
        if (shouldAdd) this.classList.add(token); else this.classList.remove(token);
        return shouldAdd;
      },
    };
  }

  get id(): string { return this.getAttribute('id') ?? ''; }
  set id(v: string) { if (v) this.setAttribute('id', v); else this.removeAttribute('id'); }
  get className(): string { return this.getAttribute('class') ?? ''; }
  set className(v: string) { if (v) this.setAttribute('class', v); else this.removeAttribute('class'); }
  get title(): string { return this.getAttribute('title') ?? ''; }
  set title(v: string) { this.setAttribute('title', v); }
  get hidden(): boolean { return this.hasAttribute('hidden'); }
  set hidden(v: boolean) { if (v) this.setAttribute('hidden', ''); else this.removeAttribute('hidden'); }
  get open(): boolean { return this.hasAttribute('open'); }
  set open(v: boolean) {
    const changed = this.open !== v;
    if (v) this.setAttribute('open', ''); else this.removeAttribute('open');
    if (changed && this.localName === 'details') this.dispatchEvent(new FakeEvent('toggle'));
  }
  get tabIndex(): number {
    const raw = this.getAttribute('tabindex');
    return raw === null ? -1 : Number(raw);
  }
  set tabIndex(v: number) { this.setAttribute('tabindex', String(v)); }
  get options(): FakeElement[] { return this.querySelectorAll('option'); }
  get childElementCount(): number { return this.children.length; }
  get value(): string {
    if (this.localName === 'select') {
      if (this.internalValue) return this.internalValue;
      return this.options[this.selectedIndex]?.value ?? this.options[0]?.value ?? '';
    }
    return this.internalValue;
  }
  set value(v: string) {
    this.internalValue = String(v);
    this.selectionStart = this.selectionEnd = this.internalValue.length;
    if (this.localName === 'option') this.setAttribute('value', this.internalValue);
  }
  get children(): FakeElement[] { return this.childNodes.filter((n): n is FakeElement => n instanceof FakeElement); }
  get textContent(): string { return this.childNodes.map(c => c.textContent).join(''); }
  set textContent(v: string) {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = v ? [new FakeText(this.ownerDocument, v)] : [];
    for (const c of this.childNodes) c.parentNode = this;
  }
  setSelectionRange(start: number, end: number): void { this.selectionStart = start; this.selectionEnd = end; }
  setRangeText(replacement: string, start?: number, end?: number, selectionMode?: string): void {
    const s = start ?? this.selectionStart;
    const e = end ?? this.selectionEnd;
    this.internalValue = this.internalValue.slice(0, s) + replacement + this.internalValue.slice(e);
    if (selectionMode === 'end') this.selectionStart = this.selectionEnd = s + replacement.length;
  }
  getBoundingClientRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
    return { left: 100, top: 50, right: 500, bottom: 250, width: 400, height: 200 };
  }
  setPointerCapture(id: number): void { this.capturedPointers.add(id); }
  hasPointerCapture(id: number): boolean { return this.capturedPointers.has(id); }
  releasePointerCapture(id: number): void { this.capturedPointers.delete(id); }
  getAttribute(name: string): string | null { return this.attributes.get(name) ?? null; }
  setAttribute(name: string, value: string): void { this.attributes.set(name, String(value)); }
  removeAttribute(name: string): void { this.attributes.delete(name); }
  hasAttribute(name: string): boolean { return this.attributes.has(name); }
  private coerceNode(item: FakeNode | string): FakeNode {
    return typeof item === 'string' ? new FakeText(this.ownerDocument, item) : item;
  }
  append(...items: (FakeNode | string)[]): void {
    for (const raw of items) {
      const node = this.coerceNode(raw);
      if (node.parentNode) node.parentNode.removeChild(node);
      node.parentNode = this;
      this.childNodes.push(node);
    }
  }
  prepend(...items: (FakeNode | string)[]): void {
    const added: FakeNode[] = [];
    for (const raw of items) {
      const node = this.coerceNode(raw);
      if (node.parentNode) node.parentNode.removeChild(node);
      node.parentNode = this;
      added.push(node);
    }
    this.childNodes.unshift(...added);
  }
  insertBefore<T extends FakeNode>(node: T, reference: FakeNode | null): T {
    if (!reference) { this.append(node); return node; }
    if (node.parentNode) node.parentNode.removeChild(node);
    const idx = this.childNodes.indexOf(reference);
    node.parentNode = this;
    if (idx === -1) this.childNodes.push(node);
    else this.childNodes.splice(idx, 0, node);
    return node;
  }
  removeChild<T extends FakeNode>(node: T): T {
    const idx = this.childNodes.indexOf(node);
    if (idx !== -1) { this.childNodes.splice(idx, 1); node.parentNode = null; }
    return node;
  }
  replaceChildren(...items: (FakeNode | string)[]): void {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    this.append(...items);
  }
  before(...items: (FakeNode | string)[]): void {
    const parent = this.parentNode;
    if (!parent) return;
    for (const item of items) parent.insertBefore(this.coerceNode(item), this);
  }
  remove(): void { this.parentNode?.removeChild(this); }
  matches(selector: string): boolean {
    return selector.split(',').map(s => s.trim()).filter(Boolean).some(chain => matchesSelectorChain(this, chain));
  }
  closest(selector: string): FakeElement | null {
    let cursor: FakeElement | null = this;
    while (cursor) {
      if (cursor.matches(selector)) return cursor;
      cursor = cursor.parentElement;
    }
    return null;
  }
  querySelector(selector: string): FakeElement | null { return this.querySelectorAll(selector)[0] ?? null; }
  querySelectorAll(selector: string): FakeElement[] {
    const results: FakeElement[] = [];
    const visit = (el: FakeElement) => {
      for (const child of el.children) {
        if (child.matches(selector)) results.push(child);
        visit(child);
      }
    };
    visit(this);
    return results;
  }
  addEventListener(type: string, listener: (event: FakeEvent) => void, options?: boolean | { capture?: boolean }): void {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type) ?? [];
    list.push({ listener, capture });
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, listener: (event: FakeEvent) => void, options?: boolean | { capture?: boolean }): void {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(type, list.filter(item => !(item.listener === listener && item.capture === capture)));
  }
  dispatchEvent(event: FakeEvent): boolean {
    if (!event.target) event.target = this;
    const path: FakeElement[] = [];
    let cursor: FakeElement | null = this;
    while (cursor) { path.push(cursor); cursor = cursor.parentElement; }
    for (let i = path.length - 1; i >= 1; i--) {
      if (event.propagationStopped) break;
      for (const rec of [...(path[i].listeners.get(event.type) ?? [])]) {
        if (rec.capture) rec.listener(event);
        if (event.immediateStopped) break;
      }
    }
    if (!event.propagationStopped) {
      for (const rec of [...(this.listeners.get(event.type) ?? [])]) {
        rec.listener(event);
        if (event.immediateStopped) break;
      }
    }
    if (event.bubbles && !event.propagationStopped) {
      for (let i = 1; i < path.length; i++) {
        if (event.propagationStopped) break;
        for (const rec of [...(path[i].listeners.get(event.type) ?? [])]) {
          if (!rec.capture) rec.listener(event);
          if (event.immediateStopped) break;
        }
      }
    }
    return !event.defaultPrevented;
  }
  click(): void {
    if (this.disabled) return;
    if (this.localName === 'summary' && this.parentElement?.localName === 'details') {
      this.parentElement.open = !this.parentElement.open;
      this.parentElement.dispatchEvent(new FakeEvent('toggle'));
    }
    this.dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true }));
  }
  focus(): void {
    if (this.disabled || this.hidden) return;
    this.ownerDocument.activeElement = this;
    this.dispatchEvent(new FakeEvent('focus'));
  }
}

class FakeMathfieldElement extends FakeElement {
  defaultMode = 'math';
  smartMode = false;
  smartSuperscript = false;
  private _inlineShortcuts: Record<string, unknown> = {};
  popoverPolicy = 'off';
  mathVirtualKeyboardPolicy = 'manual';
  environmentPopoverPolicy = 'off';
  private _menuItems: unknown[] = [];
  private _keybindings: { key: string; command: string | string[] }[] = [
    { key: 'ctrl+[Enter]', command: 'commit' },
    { key: 'esc', command: 'switchMode' },
  ];
  mode = 'math';
  selectionIsCollapsed = true;
  position = 0;
  private latex = '';
  get inlineShortcuts(): Record<string, unknown> {
    if (!this.isConnected) throw new Error('Mathfield not mounted');
    return this._inlineShortcuts;
  }
  set inlineShortcuts(next: Record<string, unknown>) {
    if (!this.isConnected) throw new Error('Mathfield not mounted');
    this._inlineShortcuts = next;
  }
  get menuItems(): unknown[] {
    if (!this.isConnected) throw new Error('Mathfield not mounted');
    return this._menuItems;
  }
  set menuItems(next: unknown[]) {
    if (!this.isConnected) throw new Error('Mathfield not mounted');
    this._menuItems = next;
  }
  get keybindings(): { key: string; command: string | string[] }[] {
    if (!this.isConnected) throw new Error('Mathfield not mounted');
    return this._keybindings;
  }
  set keybindings(next: { key: string; command: string | string[] }[]) {
    if (!this.isConnected) throw new Error('Mathfield not mounted');
    this._keybindings = next;
  }
  get lastOffset(): number { return this.latex.length; }
  get errors(): ReturnType<typeof validateLatex> { return this.latex ? validateLatex(this.latex) : []; }
  getValue(): string { return this.latex; }
  setValue(next: string, options?: { silenceNotifications?: boolean }): void {
    this.latex = next;
    this.position = next.length;
    if (!options?.silenceNotifications) this.dispatchEvent(new FakeEvent('input', { bubbles: true }));
  }
  insert(snippet: string): boolean {
    this.latex += snippet.replace(/#\?/g, '\\placeholder{}').replace(/#0/g, '');
    this.position = this.latex.length;
    this.dispatchEvent(new FakeEvent('input', { bubbles: true }));
    return true;
  }
  executeCommand(command: string): boolean {
    if (command === 'selectAll') this.selectionIsCollapsed = false;
    else if (command === 'moveToMathfieldEnd' || command === 'moveToGroupEnd') this.position = this.latex.length;
    else if (command === 'moveToMathfieldStart' || command === 'moveToGroupStart') this.position = 0;
    return true;
  }
}

class FakeDocument {
  readonly defaultView: Record<string, unknown>;
  readonly documentElement: FakeElement;
  readonly body: FakeElement;
  activeElement: FakeElement | null = null;
  constructor(locale = 'en-US') {
    this.defaultView = {
      innerHeight: 800,
      innerWidth: 1024,
      navigator: { language: locale },
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      requestAnimationFrame: (cb: () => void) => Number(globalThis.setTimeout(cb, 0)),
      cancelAnimationFrame: (id: number) => globalThis.clearTimeout(id),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    this.documentElement = new FakeElement(this, 'html');
    this.body = new FakeElement(this, 'body');
    this.documentElement.append(this.body);
  }
  addEventListener(type: string, listener: (event: FakeEvent) => void, options?: boolean | { capture?: boolean }): void {
    this.body.addEventListener(type, listener, options);
  }
  removeEventListener(type: string, listener: (event: FakeEvent) => void, options?: boolean | { capture?: boolean }): void {
    this.body.removeEventListener(type, listener, options);
  }
  createElement(tag: string): FakeElement {
    return tag.toLowerCase() === 'math-field' ? new FakeMathfieldElement(this, 'math-field') : new FakeElement(this, tag);
  }
  createElementNS(_ns: string, tag: string): FakeElement { return new FakeElement(this, tag); }
  createTextNode(text: string): FakeText { return new FakeText(this, text); }
  importNode(node: FakeElement): FakeElement {
    const clone = new FakeElement(this, node.localName);
    for (const attr of ['data-vme-plot', 'viewBox']) {
      const val = node.getAttribute(attr);
      if (val !== null) clone.setAttribute(attr, val);
    }
    const frame = node.querySelector('[data-plot-frame]');
    if (frame) {
      const clonedFrame = new FakeElement(this, frame.localName);
      clonedFrame.setAttribute('data-plot-frame', 'true');
      clone.append(clonedFrame);
    }
    return clone;
  }
  getElementById(id: string): FakeElement | null { return this.body.querySelector(`#${id}`); }
}

class FakeDOMParser {
  parseFromString(markup: string): { documentElement: FakeElement } {
    const doc = new FakeDocument();
    const svg = new FakeElement(doc, 'svg');
    const modeMatch = /data-vme-plot="([^"]+)"/.exec(markup);
    if (modeMatch) svg.setAttribute('data-vme-plot', modeMatch[1]);
    const vbMatch = /viewBox="([^"]+)"/.exec(markup);
    if (vbMatch) svg.setAttribute('viewBox', vbMatch[1]);
    if (markup.includes('data-plot-frame="true"')) {
      const frame = new FakeElement(doc, 'rect');
      frame.setAttribute('data-plot-frame', 'true');
      svg.append(frame);
    }
    return { documentElement: svg };
  }
}

class FakeMutationObserver {
  observe(): void {}
  disconnect(): void {}
}

const asHtml = (el: FakeElement): HTMLElement => el as unknown as HTMLElement;

async function withFakeDom<T>(fn: (doc: FakeDocument) => Promise<T> | T, locale = 'en-US'): Promise<T> {
  const doc = new FakeDocument(locale);
  const g = globalThis as Record<string, unknown>;
  const prev = { window: g.window, document: g.document, MutationObserver: g.MutationObserver, DOMParser: g.DOMParser };
  g.window = doc.defaultView;
  g.document = doc;
  g.MutationObserver = FakeMutationObserver;
  g.DOMParser = FakeDOMParser;
  try {
    return await fn(doc);
  } finally {
    if (prev.window === undefined) delete g.window; else g.window = prev.window;
    if (prev.document === undefined) delete g.document; else g.document = prev.document;
    if (prev.MutationObserver === undefined) delete g.MutationObserver; else g.MutationObserver = prev.MutationObserver;
    if (prev.DOMParser === undefined) delete g.DOMParser; else g.DOMParser = prev.DOMParser;
  }
}

// --- Tests ---

test('1.1.3 Expanded inline shortcuts are guarded and valid LaTeX; plotField uses safe subset', () => {
  for (const key of ['inf', 'pm', 'approx', 'equiv', 'cdot', 'partial', 'vec', 'hat', 'bar', 'abs']) {
    const entry = EDITOR_INLINE_SHORTCUTS[key] as { after?: string; value: string } | undefined;
    assert.ok(entry && typeof entry === 'object' && entry.after, `shortcut ${key} should have non-letter boundary guard`);
    assert.deepEqual(validateLatex(entry.value.replace(/#\?/g, '\\placeholder{}')), [], `invalid LaTeX for ${key}`);
  }
  assert.deepEqual(Object.keys(PLOT_INLINE_SHORTCUTS).sort(), ['abs', 'cdot', 'pi', 'theta']);
});

test('1.1.3 Smart LaTeX source delimiter pairing handles auto-close, selection wrap, overtype, backspace, and escapes', () => {
  assert.deepEqual(computeSourceDelimiterEdit('\\frac', 5, 5, '{'), {
    value: '\\frac{}',
    selectionStart: 6,
    selectionEnd: 6,
  });
  assert.deepEqual(computeSourceDelimiterEdit('\\frac{}{}', 6, 6, '('), {
    value: '\\frac{()}{}',
    selectionStart: 7,
    selectionEnd: 7,
  });
  // Does not auto-close immediately before letters or digits
  assert.equal(computeSourceDelimiterEdit('x+y', 0, 0, '('), undefined);
  // Escaped brace `\{` is not paired with bare `}`, and `\}` does not overtype bare `}`
  assert.equal(computeSourceDelimiterEdit('\\', 1, 1, '{'), undefined);
  assert.equal(computeSourceDelimiterEdit('\\}', 1, 1, '}'), undefined);
  assert.equal(computeSourceDelimiterEdit('\\{}', 2, 2, 'Backspace'), undefined);
  // Double backslash before `{` is a line break, not an escaped brace
  assert.deepEqual(computeSourceDelimiterEdit('\\\\', 2, 2, '{'), {
    value: '\\\\{}',
    selectionStart: 3,
    selectionEnd: 3,
  });
  // Selection wrapping
  assert.deepEqual(computeSourceDelimiterEdit('x+1', 0, 3, '('), {
    value: '(x+1)',
    selectionStart: 1,
    selectionEnd: 4,
  });
  assert.deepEqual(computeSourceDelimiterEdit('a+b', 0, 3, '['), {
    value: '[a+b]',
    selectionStart: 1,
    selectionEnd: 4,
  });
  // Overtyping closing delimiter
  assert.deepEqual(computeSourceDelimiterEdit('\\frac{x}', 7, 7, '}'), {
    value: '\\frac{x}',
    selectionStart: 8,
    selectionEnd: 8,
  });
  // Empty-pair Backspace
  assert.deepEqual(computeSourceDelimiterEdit('\\frac{}', 6, 6, 'Backspace'), {
    value: '\\frac',
    selectionStart: 5,
    selectionEnd: 5,
  });
});

test('1.1.3 Hybrid/LaTeX source textarea applies smart delimiter pairing while preserving Ctrl/IME bypass', async () => {
  await withFakeDom(async (doc) => {
    const host = doc.createElement('div');
    doc.body.append(host);
    const editor = mountEditor(asHtml(host), {
      latex: '\\frac',
      initialMode: 'hybrid',
      onSave: async () => undefined,
      onCancel: () => undefined,
    });
    try {
      const source = host.querySelector('[data-testid="latex-source"]')!;
      source.setSelectionRange(5, 5);
      const openEv = new FakeEvent('keydown', { key: '{', bubbles: true, cancelable: true });
      source.dispatchEvent(openEv);
      assert.equal(openEv.defaultPrevented, true);
      assert.equal(source.value, '\\frac{}');
      assert.equal(source.selectionStart, 6);
      assert.equal(editor.getDraft().latex, '\\frac{}');

      // IME composition or Ctrl modifier leaves default behavior untouched
      const imeEv = new FakeEvent('keydown', { key: '(', isComposing: true, bubbles: true, cancelable: true });
      source.dispatchEvent(imeEv);
      assert.equal(imeEv.defaultPrevented, false);
    } finally {
      editor.destroy();
    }
  });
});

test('1.1.3 Matrix and Equation System enable smartSuperscript, inlineShortcuts, Shift+Enter, and move-out grid navigation', async () => {
  await withFakeDom(async (doc) => {
    const matrixHost = doc.createElement('div');
    const systemHost = doc.createElement('div');
    doc.body.append(matrixHost, systemHost);

    const matrix = mountMatrixTools(asHtml(matrixHost), {
      initialDraft: { open: true, rows: 2, columns: 2, kind: 'bmatrix', cells: [['1', '2'], ['3', '4']] },
      getLatex: () => '',
      onApply: () => undefined,
      onOpenChange: () => undefined,
    });
    const system = mountEquationSystemTools(asHtml(systemHost), {
      initialDraft: { open: true, rows: 3, lines: ['x+y=1', 'x-y=2', 'y=3'] },
      getLatex: () => '',
      onApply: () => undefined,
      onOpenChange: () => undefined,
    });

    try {
      const c11 = matrixHost.querySelector('[data-testid="matrix-cell-1-1"]') as FakeMathfieldElement;
      const c12 = matrixHost.querySelector('[data-testid="matrix-cell-1-2"]') as FakeMathfieldElement;
      const c21 = matrixHost.querySelector('[data-testid="matrix-cell-2-1"]') as FakeMathfieldElement;
      const c22 = matrixHost.querySelector('[data-testid="matrix-cell-2-2"]') as FakeMathfieldElement;

      assert.equal(c11.smartSuperscript, true);
      assert.ok(Object.hasOwn(c11.inlineShortcuts, 'alpha'));
      assert.ok(Object.hasOwn(c11.inlineShortcuts, 'inf'));

      c11.focus();
      c11.dispatchEvent(new FakeEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      assert.equal(doc.activeElement, c12, 'Enter moves forward to (1,2)');

      c12.dispatchEvent(new FakeEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true }));
      assert.equal(doc.activeElement, c11, 'Shift+Enter moves backward to (1,1)');

      const moveDown = new FakeEvent('move-out', { detail: { direction: 'downward' }, cancelable: true });
      c11.dispatchEvent(moveDown);
      assert.equal(moveDown.defaultPrevented, true);
      assert.equal(doc.activeElement, c21, 'move-out downward moves from (1,1) to (2,1)');

      const moveRight = new FakeEvent('move-out', { detail: { direction: 'forward' }, cancelable: true });
      c21.dispatchEvent(moveRight);
      assert.equal(moveRight.defaultPrevented, true);
      assert.equal(doc.activeElement, c22, 'move-out forward moves from (2,1) to (2,2)');

      const boundaryUp = new FakeEvent('move-out', { detail: { direction: 'upward' }, cancelable: true });
      c11.dispatchEvent(boundaryUp);
      assert.equal(boundaryUp.defaultPrevented, false, 'top row upward boundary does not consume move-out');

      const s1 = systemHost.querySelector('[data-testid="system-line-1"]') as FakeMathfieldElement;
      const s2 = systemHost.querySelector('[data-testid="system-line-2"]') as FakeMathfieldElement;
      const s3 = systemHost.querySelector('[data-testid="system-line-3"]') as FakeMathfieldElement;

      assert.equal(s1.smartSuperscript, true);
      assert.ok(Object.hasOwn(s1.inlineShortcuts, 'theta'));

      s1.focus();
      s1.dispatchEvent(new FakeEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      assert.equal(doc.activeElement, s2);
      s2.dispatchEvent(new FakeEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true }));
      assert.equal(doc.activeElement, s1);
      s1.dispatchEvent(new FakeEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true }));
      assert.equal(doc.activeElement, s3, 'Shift+Enter wraps to last system line');

      const sysUp = new FakeEvent('move-out', { detail: { direction: 'upward' }, cancelable: true });
      s3.dispatchEvent(sysUp);
      assert.equal(sysUp.defaultPrevented, true);
      assert.equal(doc.activeElement, s2);
    } finally {
      matrix.destroy();
      system.destroy();
    }
  });
});

test('1.1.3 formatPlotCoordinates formats 2D and complex coordinates cleanly without -0.00', () => {
  const bounds = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
  assert.equal(formatPlotCoordinate(-0.0001, 20), '0.00');
  assert.equal(formatPlotCoordinates({ x: 1.25, y: -3.4 }, bounds), '(1.25, -3.40)');
  assert.equal(formatPlotCoordinates({ x: -0.001, y: 2.5 }, bounds, 'complex'), 'Re = 0.00, Im = 2.50');
  assert.equal(formatPlotCoordinate(123456.7, 2e5), '123457');
});

test('1.1.3 2D & 3D plot interactions support keyboard nav, dblclick reset, focus, and live hover coords', async () => {
  await withFakeDom(async (doc) => {
    // 1. Direct mountPlotInteraction keyboard, dblclick, and hover
    const host2d = doc.createElement('div');
    const svg2d = doc.createElement('svg');
    const frame2d = doc.createElement('rect');
    frame2d.setAttribute('data-plot-frame', 'true');
    svg2d.append(frame2d);
    host2d.append(svg2d);
    doc.body.append(host2d);

    let bounds = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
    let resets = 0;
    let lastHover: { x: number; y: number } | undefined;
    const p2d = mountPlotInteraction(asHtml(host2d), {
      getBounds: () => bounds,
      onChange: (next) => { bounds = next; },
      onReset: () => { resets++; },
      onHover: (coords) => { lastHover = coords; },
    });

    assert.equal(host2d.tabIndex, 0);
    // Hover at center of frame (left:100, top:50, width:400, height:200) -> (300, 150) => (0, 0)
    host2d.dispatchEvent(new FakeEvent('pointermove', { clientX: 300, clientY: 150 }));
    assert.deepEqual(lastHover, { x: 0, y: 0 });
    host2d.dispatchEvent(new FakeEvent('pointerleave'));
    assert.equal(lastHover, undefined);

    // Pointerdown focuses host, dblclick triggers onReset
    host2d.dispatchEvent(new FakeEvent('pointerdown', { button: 0, pointerId: 1, clientX: 300, clientY: 150 }));
    assert.equal(doc.activeElement, host2d);
    host2d.dispatchEvent(new FakeEvent('pointerup', { pointerId: 1 }));
    host2d.dispatchEvent(new FakeEvent('dblclick', { clientX: 300, clientY: 150 }));
    assert.equal(resets, 1);

    // Keyboard pan & zoom & reset
    host2d.dispatchEvent(new FakeEvent('keydown', { key: 'ArrowRight' }));
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepEqual(bounds, { xMin: -8, xMax: 12, yMin: -10, yMax: 10 });

    host2d.dispatchEvent(new FakeEvent('keydown', { key: '+' }));
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.ok(bounds.xMax - bounds.xMin < 20, '+ key zooms in');

    host2d.dispatchEvent(new FakeEvent('keydown', { key: 'r' }));
    assert.equal(resets, 2);
    p2d.destroy();
    assert.equal(host2d.getAttribute('tabindex'), null, 'destroy cleans up added tabindex');

    // 2. 3D orbit keyboard & dblclick reset
    const host3d = doc.createElement('div');
    const svg3d = doc.createElement('svg');
    const frame3d = doc.createElement('rect');
    frame3d.setAttribute('data-plot-frame', 'true');
    svg3d.append(frame3d);
    host3d.append(svg3d);
    doc.body.append(host3d);

    let spec3d: PlotSpec = {
      mode: 'surface',
      expression: 'x^2+y^2',
      xMin: -4, xMax: 4, yMin: -4, yMax: 4, zMin: -4, zMax: 4,
      azimuth: 45, elevation: 30,
    };
    let orbitResets = 0;
    const p3d = mountOrbitInteraction(asHtml(host3d), {
      getSpec: () => spec3d,
      onChange: (next) => { spec3d = { ...spec3d, ...next }; },
      onReset: () => { orbitResets++; },
    });
    host3d.dispatchEvent(new FakeEvent('keydown', { key: 'ArrowRight' }));
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(spec3d.azimuth, 60);
    host3d.dispatchEvent(new FakeEvent('keydown', { key: 'ArrowUp', shiftKey: true }));
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(spec3d.elevation, 35);
    host3d.dispatchEvent(new FakeEvent('dblclick', { clientX: 300, clientY: 150 }));
    assert.equal(orbitResets, 1);
    p3d.destroy();

    // 3. End-to-end inside mountPlotTools
    const plotHost = doc.createElement('div');
    doc.body.append(plotHost);
    const tools = mountPlotTools(asHtml(plotHost), {
      initialDraft: { mode: 'function', expression: 'sin(x)', xMin: '-10', xMax: '10', yMin: '-10', yMax: '10', previewed: true },
    });
    try {
      const preview = plotHost.querySelector('[data-testid="plot-preview"]')!;
      const coords = plotHost.querySelector('[data-testid="plot-coords"]')!;
      const plotField = plotHost.querySelector('[data-testid="plot-mathfield"]') as FakeMathfieldElement;
      assert.ok(Object.hasOwn(plotField.inlineShortcuts, 'abs'));
      assert.equal(coords.hidden, true);
      preview.dispatchEvent(new FakeEvent('pointermove', { clientX: 300, clientY: 150 }));
      assert.equal(coords.hidden, false);
      assert.equal(coords.textContent, '(0.00, 0.00)');
      preview.dispatchEvent(new FakeEvent('pointerleave'));
      assert.equal(coords.hidden, true);
      preview.dispatchEvent(new FakeEvent('keydown', { key: 'ArrowLeft' }));
      await new Promise(resolve => setTimeout(resolve, 10));
      assert.equal(plotHost.querySelector('[data-testid="plot-xMin"]')!.value, '-12');
      preview.dispatchEvent(new FakeEvent('keydown', { key: '0' }));
      assert.equal(plotHost.querySelector('[data-testid="plot-xMin"]')!.value, '-10');
    } finally {
      tools.destroy();
    }
  });
});

test('1.1.4 hotfix (Issue #3): mountEditor completes English localization and Visual-only chrome under strict MathLive mount semantics', async () => {
  await withFakeDom((doc) => {
    const host = doc.createElement('div');
    doc.body.append(host);
    const mounted = mountEditor(asHtml(host), {
      compact: true,
      language: 'en',
      modeDisplay: 'visual',
      onSave: () => {},
      onCancel: () => {},
    });
    try {
      const root = host.querySelector('[data-testid="visual-math-editor"]')!;
      assert.equal(root.dataset.mode, 'visual');
      assert.equal(root.dataset.modeDisplay, 'visual');
      // Mode tabs and LaTeX source pane must be hidden in Visual-only mode
      assert.equal(root.querySelector('.vme-mode-tabs')!.hidden, true);
      assert.equal(root.querySelector('.vme-source-pane')!.hidden, true);
      // Subject tabs must be mounted and localized to English
      const subjectTabs = root.querySelectorAll('.vme-subject-tab');
      assert.ok(subjectTabs.length >= 6, 'all subject tabs mounted');
      assert.equal(subjectTabs[0].textContent, 'Math');
      // Header controls and Save/Cancel buttons must be localized to English (never stuck in Simplified Chinese)
      assert.equal(root.querySelector('[data-action="cancel"]')!.textContent, 'Cancel');
      assert.equal(root.querySelector('[data-action="save"]')!.textContent, 'Insert equation');
      assert.equal(root.querySelector('[data-action="clear"]')!.textContent, 'Clear');
      const modeSelect = root.querySelector('[data-testid="mode-display-select"]')!;
      const visualOnlyOption = modeSelect.options.find((opt: FakeElement) => opt.value === 'visual')!;
      assert.equal(visualOnlyOption.textContent, 'Visual only');

      // Once plotField is connected (via mountScienceTools) and fires MathLive's mount event,
      // PLOT_INLINE_SHORTCUTS and filtered keybindings must apply cleanly.
      const plotField = root.querySelector('[data-testid="plot-mathfield"]') as FakeMathfieldElement;
      assert.equal(plotField.isConnected, true);
      plotField.dispatchEvent(new FakeEvent('mount'));
      assert.ok(Object.hasOwn(plotField.inlineShortcuts, 'pi'));
      assert.ok(Object.hasOwn(plotField.inlineShortcuts, 'abs'));
      assert.deepEqual(plotField.menuItems, []);
      assert.equal(plotField.keybindings.some(b => b.command === 'switchMode'), false);
    } finally {
      mounted.destroy();
    }
  });
});

test('1.1.4 hotfix: detached mountPlotTools defers mounted-only MathLive options until connected mount', async () => {
  await withFakeDom((doc) => {
    const detachedHost = doc.createElement('div');
    assert.equal(detachedHost.isConnected, false);
    const tools = mountPlotTools(asHtml(detachedHost));
    try {
      const plotField = detachedHost.querySelector('[data-testid="plot-mathfield"]') as FakeMathfieldElement;
      assert.equal(plotField.isConnected, false);
      doc.body.append(detachedHost);
      assert.equal(plotField.isConnected, true);
      plotField.dispatchEvent(new FakeEvent('mount'));
      assert.ok(Object.hasOwn(plotField.inlineShortcuts, 'theta'));
      assert.ok(Object.hasOwn(plotField.inlineShortcuts, 'cdot'));
      assert.deepEqual(plotField.menuItems, []);
    } finally {
      tools.destroy();
    }
  });
});
