import { Window } from "happy-dom";

const win = new Window({ url: "http://localhost/" });
const domGlobals: Record<string, unknown> = {
  window: win,
  document: win.document,
  navigator: win.navigator,
  HTMLElement: win.HTMLElement,
  SVGElement: win.SVGElement,
  Element: win.Element,
  Node: win.Node,
  NodeFilter: win.NodeFilter,
  MouseEvent: win.MouseEvent,
  KeyboardEvent: win.KeyboardEvent,
  Event: win.Event,
  CustomEvent: win.CustomEvent,
  MutationObserver: win.MutationObserver,
  ResizeObserver: win.ResizeObserver,
  getComputedStyle: win.getComputedStyle.bind(win),
  requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0),
  cancelAnimationFrame: (id: number) => clearTimeout(id),
};

for (const [key, value] of Object.entries(domGlobals)) {
  Object.defineProperty(globalThis, key, {
    value,
    configurable: true,
    writable: true,
  });
}
