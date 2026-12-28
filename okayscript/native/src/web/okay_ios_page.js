// The page that shows an app written with okay.ios (`okayscript build --target wasm32`, docs/design/okayscript_wasm.md
// 5b), for trying an iPhone app out in any browser. The program talks to Apple's Objective-C runtime through
// okay.ios.objc; here the same messages go to JavaScript classes that have UIKit's names and answer the same selectors,
// drawn with the page's own elements. The compiler writes this file after okay_loader.js for a program that imports
// okay.ios; the loader calls iosReady before main and gives the program what iosImports returns.
//
// It is a stand-in, not a copy: it knows the classes and messages okay.ios uses and the usual ones beside them. A message
// it does not know does nothing, gives 0 and is named once in the browser's console. Constraints become CSS (a fixed or
// least size, a size of another view, edges and the middle of a parent), stacks become flex boxes. Files are kept in the
// browser's IndexedDB. Symbols are drawings of our own under the names of Apple's.
//
// Our own code, written from Apple's UIKit and Foundation reference pages (what each class and message does), the
// Objective-C Runtime reference, Clang's Block Implementation Specification, the W3C CSS Flexible Box, Pointer Events and
// Indexed Database specifications and the WHATWG HTML and DOM standards.

const IOS_FILES = new Map();  // path -> { bytes } or { image: a UIImage's parts { url, w, h, source } }
let iosBase = null;           // the IndexedDB the files are kept in; null when the browser gives none

// Before main: the files of earlier visits, their pictures decoded (the program reads and draws them without waiting).
async function iosReady(options) {
  if (typeof document === "undefined") throw new Error("okayscript: an app of okay.ios needs a web page to run in");
  const name = "okay-ios:" + (options.storage || location.pathname);
  iosBase = await new Promise((done) => {
    try {
      const ask = indexedDB.open(name, 1);
      ask.onupgradeneeded = () => ask.result.createObjectStore("files");
      ask.onsuccess = () => done(ask.result);
      ask.onerror = ask.onblocked = () => done(null);
    } catch (err) {
      done(null);  // a page that may not keep anything
    }
  });
  if (!iosBase) {
    console.warn("okay.ios: this browser keeps no files for the page; what the app saves is gone when it closes");
    return;
  }
  const kept = await new Promise((done) => {
    const all = [];
    const walk = iosBase.transaction("files").objectStore("files").openCursor();
    walk.onsuccess = () => {
      if (!walk.result) return done(all);
      all.push([walk.result.key, walk.result.value]);
      walk.result.continue();
    };
    walk.onerror = () => done(all);
  });
  await Promise.all(kept.map(async ([path, value]) => {
    if (!value.url) {
      IOS_FILES.set(path, { bytes: value.bytes });
      return;
    }
    const source = new Image();
    source.src = value.url;
    await source.decode().catch(() => {});
    IOS_FILES.set(path, { image: { url: value.url, w: source.naturalWidth, h: source.naturalHeight, source } });
  }));
}

function iosKeep(path, file) {
  if (file) IOS_FILES.set(path, file);
  else IOS_FILES.delete(path);
  if (!iosBase) return;
  const files = iosBase.transaction("files", "readwrite").objectStore("files");
  const ask = !file ? files.delete(path) : files.put(file.image ? { url: file.image.url } : { bytes: file.bytes }, path);
  ask.onerror = () => console.warn("okay.ios: the browser did not keep " + path + ": " + ask.error);
}

// ---- symbols: 24 by 24 drawings, lines 1.8 wide; `fill` for the ones that are filled

const IOS_SYMBOLS = {
  "house": "M3 11.5 12 4l9 7.5 M5.5 9.8V20h4.5v-5.5h4V20h4.500V9.8",
  "magnifyingglass": "M16.500 10.500a6 6 0 1 1-12 0a6 6 0 0 1 12 0Z M15 15l5.500 5.500",
  "bookmark": "M6.500 3.500h11V20.500L12 15.800 6.500 20.500Z",
  "person": "M15.800 7.800a3.800 3.800 0 1 1-7.600 0a3.800 3.800 0 0 1 7.600 0Z M4.500 20.500c0-4.200 3.200-6.300 7.500-6.300s7.500 2.100 7.500 6.300Z",
  "square.and.pencil": "M12.500 4.500H6a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h11.500a2 2 0 0 0 2-2v-6.500 M10 14l.8-3.200L18.700 3l2.400 2.400L13.200 13.200Z",
  "gearshape": "M15.200 12a3.200 3.200 0 1 1-6.400 0a3.200 3.200 0 0 1 6.400 0Z M10.300 3h3.400l.5 2.500 1.700 1 2.400-.9 1.700 3-1.900 1.600v2l1.900 1.600-1.700 3-2.400-.9-1.700 1-.5 2.500h-3.400l-.5-2.500-1.700-1-2.400.9-1.700-3 1.900-1.600v-2L4 8.600l1.700-3 2.400.9 1.700-1Z",
  "arrowshape.turn.up.left": "M10 5 3.500 11 10 17v-3.600c5 0 8.300 1.400 10.500 5.100C20 12.500 16.500 8.600 10 8.300Z",
  "bubble.left": "M6 4.500h12a2.500 2.500 0 0 1 2.500 2.500v7.500A2.500 2.500 0 0 1 18 17h-7.500L6.500 20.500V17H6a2.500 2.500 0 0 1-2.500-2.500V7A2.500 2.500 0 0 1 6 4.500Z",
  "arrow.2.squarepath": "M3 9.500 6 6.500l3 3 M6 7v8.500a2 2 0 0 0 2 2h6 M21 14.500l-3 3-3-3 M18 17V8.500a2 2 0 0 0-2-2h-6",
  "heart": "M12 20C6.500 16 3.500 12.800 3.500 9.200A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2.200C20.500 12.800 17.500 16 12 20Z",
  "ellipsis": { fill: "M7 12a1.700 1.700 0 1 1-3.400 0a1.700 1.700 0 0 1 3.400 0Z M13.700 12a1.700 1.700 0 1 1-3.400 0a1.700 1.700 0 0 1 3.400 0Z M20.400 12a1.700 1.700 0 1 1-3.400 0a1.700 1.700 0 0 1 3.400 0Z" },
  "photo": "M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z M3.500 17l5-5 4 4 3-3 5 4 M17 9a1 1 0 1 1-2 0a1 1 0 0 1 2 0Z",
  "xmark": "M5.500 5.500l13 13 M18.500 5.500l-13 13",
  "xmark.circle.fill": { fill: "M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0Z", over: "M8.800 8.800l6.400 6.400 M15.200 8.800l-6.400 6.400" },
  "chevron.left": "M15 4.500 7.500 12l7.500 7.500",
  "chevron.right": "M9 4.500 16.500 12 9 19.500",
  "square.and.arrow.up": "M8.500 9.500H7a2 2 0 0 0-2 2V18.500a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1.500 M12 15V3.500 M8.500 6.800 12 3.300l3.500 3.500",
  "plus": "M12 4.500v15 M4.500 12h15",
  "checkmark": "M4.500 12.500l5 5 10-11.500",
  "trash": "M4.500 6.500h15 M9 6.500V4h6v2.500 M6.500 6.500l1 13.500h9l1-13.500 M10 10.500v6 M14 10.500v6",
  "star": "M12 3.200l2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17.200l-5.600 3.100 1.200-6.200L3 9.800l6.300-.8Z",
  "leaf": "M4 20C4 9 10 4.500 20.500 4 21 15 15 19.500 7 17.500 M4 20c2-5 5.500-8 10-10",
  "cloud": "M7 18.500a4 4 0 0 1-.5-8A5.500 5.500 0 0 1 17 9.800a4.400 4.400 0 0 1 .5 8.700Z",
  "bell": "M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15Z M10 20.500h4",
  "paperplane": "M21 3.500 3 10.500l7 3.500 3.500 7Z M10 14 21 3.500",
  "circle": "M20.500 12a8.500 8.500 0 1 1-17 0a8.500 8.500 0 0 1 17 0Z",
};
function iosSymbol(name) {  // { line, fill, over }: path data
  const own = IOS_SYMBOLS[name];
  if (own) return typeof own === "string" ? { line: own } : own;
  const plain = name.endsWith(".fill") ? IOS_SYMBOLS[name.slice(0, -5)] : null;
  if (plain) return typeof plain === "string" ? { line: plain, fill: plain } : plain;
  console.warn("okay.ios: this page has no drawing for the symbol " + name);
  return { line: "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" };
}

const IOS_STYLE = `
.okios, .okios * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.okios-page { margin: 0; background: #d9d9de; height: 100dvh; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.okios, .okios[data-look="1"], .okios [data-look="1"] { color-scheme: light; --label: #000; --secondaryLabel: rgba(60,60,67,.6); --tertiaryLabel: rgba(60,60,67,.3);
  --systemBackground: #fff; --secondarySystemBackground: #f2f2f7; --separator: rgba(60,60,67,.29); --systemRed: #ff3b30; --systemPink: #ff2d55;
  --systemGreen: #34c759; --systemBlue: #007aff; --systemOrange: #ff9500; --systemGray: #8e8e93; --fill: rgba(120,120,128,.16); --bar: rgba(249,249,249,.94);
  --raised: #fff; --alert: rgba(242,242,244,.98); }
.okios[data-look="2"], .okios [data-look="2"] { color-scheme: dark; --label: #fff; --secondaryLabel: rgba(235,235,245,.6); --tertiaryLabel: rgba(235,235,245,.3);
  --systemBackground: #000; --secondarySystemBackground: #1c1c1e; --separator: rgba(84,84,88,.65); --systemRed: #ff453a; --systemPink: #ff375f;
  --systemGreen: #30d158; --systemBlue: #0a84ff; --systemOrange: #ff9f0a; --systemGray: #8e8e93; --fill: rgba(120,120,128,.32); --bar: rgba(22,22,24,.94);
  --raised: #636366; --alert: rgba(44,44,46,.98); }
.okios { --tint: var(--systemBlue); position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--systemBackground); color: var(--label);
  font: 17px/1.3 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", sans-serif; -webkit-text-size-adjust: 100%;
  --st: env(safe-area-inset-top, 0px); --sb: env(safe-area-inset-bottom, 0px); }
@media (min-width: 500px) and (min-height: 500px) { .okios { width: 393px; height: min(852px, calc(100dvh - 32px)); border-radius: 36px; box-shadow: 0 0 0 10px #1c1c1e, 0 20px 60px rgba(0,0,0,.35); } }
.okios .v { position: relative; min-width: 0; }
.okios .gone { display: none !important; }
.okios .stack { display: flex; align-items: stretch; }
.okios .label { white-space: pre-wrap; overflow-wrap: anywhere; }
.okios .label.one { white-space: pre; overflow: hidden; text-overflow: ellipsis; }
.okios .label.some { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
.okios .image { background: center / cover no-repeat; overflow: hidden; }
.okios .image.whole { background-size: contain; }
.okios .image svg { width: 100%; height: 100%; }
.okios svg { width: 24px; height: 24px; flex: none; display: block; overflow: visible; }
.okios svg .line { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.okios svg .over { fill: none; stroke: var(--systemBackground); stroke-width: 1.8; stroke-linecap: round; }
.okios svg .fill { fill: currentColor; }
.okios button { appearance: none; border: 0; background: none; color: var(--tint); font: inherit; font-size: 15px; padding: 0; margin: 0; cursor: pointer;
  display: flex; align-items: center; justify-content: center; white-space: pre; }
.okios button:active { opacity: .45; }
.okios button:disabled { color: var(--tertiaryLabel) !important; cursor: default; opacity: 1; }
.okios button:focus-visible, .okios [role=button]:focus-visible, .okios .cell:focus-visible { outline: 2px solid var(--tint); outline-offset: -2px; }
.okios button.filled, .okios button.quiet { border-radius: 999px; padding: 7px 14px; min-height: 38px; font-size: 17px; }
.okios button.filled { background: var(--tint); color: #fff; }
.okios button.quiet { background: var(--fill); }
.okios input.field { width: 100%; font: inherit; color: inherit; background: var(--systemBackground); border: 1px solid var(--separator); border-radius: 6px; padding: 7px 8px; outline: none; }
.okios textarea { font: inherit; color: inherit; background: transparent; border: 0; padding: 8px 5px; resize: none; outline: none; display: block; width: 100%; }
.okios .scroll { overflow: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
.okios .nobars { scrollbar-width: none; }
.okios .nobars::-webkit-scrollbar { display: none; }
.okios .list { background: var(--systemBackground); }
.okios .cell { border-bottom: 1px solid var(--separator); border-image: linear-gradient(to right, transparent 16px, var(--separator) 16px) 1; }
.okios .cell.tap { cursor: pointer; }
.okios .cell.tap:active { background: var(--fill); }
.okios .body { position: absolute; inset: 0; background: var(--systemBackground); overflow: hidden; }
.okios .bars { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--systemBackground); }
.okios .bars > .holds { position: relative; flex: 1 1 0; min-height: 0; overflow: hidden; --st: 0px; --sb: 0px; }
.okios .bar { flex: none; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: calc(44px + var(--st)); padding: var(--st) 8px 0; background: var(--bar);
  border-bottom: .5px solid var(--separator); }
.okios .bar .title { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 230px; }
.okios .bar button { font-size: 17px; min-height: 44px; min-width: 44px; padding: 0 8px; }
.okios .bar .left { justify-self: start; display: flex; } .okios .bar .right { justify-self: end; }
.okios .bar .strong { font-weight: 600; }
.okios .bar .back svg { margin-left: -8px; }
.okios .tabs { flex: none; display: flex; background: var(--bar); border-top: .5px solid var(--separator); padding-bottom: env(safe-area-inset-bottom, 0px); }
.okios .tabs button { flex: 1; flex-direction: column; gap: 2px; font-size: 10px; min-height: 50px; color: var(--systemGray); }
.okios .tabs button[aria-selected=true] { color: var(--tint); }
.okios .over { position: absolute; inset: 0; z-index: 1; }
.okios .over.dim { background: rgba(0,0,0,.35); animation: okios-dim .25s; }
.okios .over .sheet { position: absolute; inset: 12px 0 0; border-radius: 12px 12px 0 0; overflow: hidden; background: var(--systemBackground); animation: okios-up .28s cubic-bezier(.2,.8,.3,1); --st: 0px; }
.okios .over.leaving { opacity: 0; transition: opacity .2s; pointer-events: none; }
.okios .over.leaving .sheet { transform: translateY(100%); transition: transform .2s ease-in; }
.okios .pushed { animation: okios-in .25s cubic-bezier(.2,.8,.3,1); }
@keyframes okios-up { from { transform: translateY(100%); } } @keyframes okios-in { from { transform: translateX(100%); } } @keyframes okios-dim { from { background: transparent; } }
@media (prefers-reduced-motion: reduce) { .okios * { animation: none !important; transition: none !important; } }
.okios .ask { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); width: 280px; max-height: 90%; overflow: auto; border-radius: 14px; background: var(--alert); text-align: center; }
.okios .ask .words { padding: 18px 16px; } .okios .ask .words b { display: block; font-weight: 600; } .okios .ask .words span { font-size: 13px; }
.okios .ask .choices { display: flex; flex-wrap: wrap; border-top: .5px solid var(--separator); }
.okios .ask .choices button { flex: 1 1 50%; min-height: 44px; font-size: 17px; border-bottom: .5px solid var(--separator); }
.okios .ask .choices.many button { flex-basis: 100%; }
.okios .menu { position: absolute; left: 8px; right: 8px; bottom: calc(8px + env(safe-area-inset-bottom, 0px)); animation: okios-up .25s; }
.okios .menu > div { border-radius: 14px; overflow: hidden; background: var(--alert); margin-top: 8px; }
.okios .menu button, .okios .menu a { width: 100%; min-height: 56px; font-size: 20px; border-bottom: .5px solid var(--separator); }
.okios .menu a { display: flex; align-items: center; justify-content: center; color: var(--tint); text-decoration: none; font-size: 17px; }
.okios .menu p { margin: 0; padding: 14px; text-align: center; font-size: 13px; color: var(--secondaryLabel); }
.okios .danger { color: var(--systemRed) !important; } .okios .cancel { font-weight: 600; }
.okios .segments { display: flex; background: var(--fill); border-radius: 9px; padding: 2px; }
.okios .segments button { flex: 1; color: var(--label); font-size: 13px; min-height: 30px; border-radius: 7px; }
.okios .segments button[aria-checked=true] { background: var(--raised); font-weight: 600; box-shadow: 0 1px 4px rgba(0,0,0,.18); }
.okios .switch { width: 51px; height: 31px; border-radius: 16px; background: var(--fill); padding: 2px; justify-content: flex-start; flex: none; }
.okios .switch::after { content: ""; width: 27px; height: 27px; border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgba(0,0,0,.3); transition: transform .15s; }
.okios .switch[aria-checked=true] { background: var(--systemGreen); } .okios .switch[aria-checked=true]::after { transform: translateX(20px); }
.okios .stopped { position: absolute; inset: 0; z-index: 9; background: var(--systemBackground); padding: 40px 24px; overflow: auto; }
.okios .stopped pre { font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
.okios .spoken { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
`;

// The functions okay.ios.objc and okay.ios import (and the C functions of UIKit an app declares itself). `m`: bytesAt and
// view (the program's memory), mapMemory, call(code, args) (a function of the program by its address: its result) and
// running() (what leaves main and keeps the program for its handlers).
function iosImports(m) {
  const read = (at, n) => new TextDecoder("utf-8").decode(m.bytesAt(at, n).slice());
  const cText = (at) => {
    const all = m.bytesAt(at, 4096 > m.size() - Number(at) ? m.size() - Number(at) : 4096);
    return read(at, all.indexOf(0));
  };

  // ---- objects and messages

  const objects = new Map();   // number -> object. A view stays for as long as the page: the program may hold its number
  let next = 1;
  let passing = [];            // texts, data and numbers: their numbers end with the event unless they are retained
  const selectors = new Map(); // name -> number, above the objects' (both are keys of attached values)
  const names = new Map();
  const selector = (name) => {
    if (!selectors.has(name)) {
      selectors.set(name, 0x40000000 + selectors.size);
      names.set(selectors.get(name), name);
    }
    return selectors.get(name);
  };
  const idOf = (x) => {  // what a message answers, as the program's number
    if (x === undefined || x === null || x === false) return 0n;
    if (x === true) return 1n;
    if (typeof x === "bigint") return x;
    if (typeof x === "number") return BigInt(Math.trunc(x));
    if (typeof x === "string") x = new NSString(x);
    if (!x.id) {
      x.id = next++;
      objects.set(x.id, x);
      if (x.passes) passing.push(x);
    }
    return BigInt(x.id);
  };
  const O = (id) => objects.get(Number(id)) || null;
  const S = (id) => { const o = O(id); return o instanceof NSString ? o.s : null; };
  const eventOver = () => {
    const was = passing;
    passing = [];
    for (const o of was) {
      if (o.held) passing.push(o);
      else { objects.delete(o.id); o.id = 0; }
    }
  };
  // A function of the program run for something that happened on the page.
  const call = (code, args) => {
    const got = m.call(code, args);
    if (m.depth() === 0) eventOver();
    return got;
  };
  const unknown = new Set();
  // The message `name` to `to`, its arguments the program's numbers; an answer as it comes from the class.
  const sendRaw = (to, name, args, four) => {
    if (!to) return 0n;
    const f = to instanceof ClassOf ? to.js[name] : to[name];
    if (typeof f !== "function") {
      const what = (to instanceof ClassOf ? "+" + to.name : "-" + to.constructor.title) + " " + name;
      if (!unknown.has(what)) {
        unknown.add(what);
        console.warn("okay.ios: this page does not know the message " + what);
      }
      return 0n;
    }
    const self = to instanceof ClassOf ? to.js : to;
    return f.ours ? f.apply(self, args) : f.call(self, ...args.map(Number), four);
  };
  // The same from here: arguments are objects, texts or numbers.
  const send = (to, name, ...args) => {
    while (args.length < 4) args.push(0);
    return sendRaw(to, name, args.map(idOf));
  };
  const block = (at, about = null) => {  // a block's code is its third word; it is given itself, then its argument
    if (at) call(m.view().getBigInt64(Number(at) + 16, true), [BigInt(at), idOf(about)]);
  };

  class ClassOf {
    constructor(name, js) { this.name = name; this.js = js; js.title = name; js.object = this; }
    respondsToSelector(a) { return typeof this.js[names.get(a)] === "function"; }
  }
  const classes = new Map();
  const add = (list) => { for (const [name, js] of Object.entries(list)) classes.set(name, new ClassOf(name, js)); };

  class NSObject {
    static "alloc"() { return new this(); }
    static "new"() { return new this(); }
    "init"() { return this; }
    "class"() { return this.constructor.object; }
    "isKindOfClass:"(c) { const o = O(c); return o instanceof ClassOf && this instanceof o.js; }
    "respondsToSelector:"(s) { return typeof this[names.get(s)] === "function"; }
    "valueForKey:"(k) {
      const key = S(k);
      if (typeof this[key] === "function") return this[key]();
      return this[key] === undefined ? null : this[key];
    }
    "methodSignatureForSelector:"(s) { return new Kept({ selector: names.get(s) }); }
    "copy"() { return this; }
  }
  class Kept extends NSObject { constructor(parts) { super(); Object.assign(this, parts); } }

  // ---- Foundation

  class NSString extends NSObject {
    constructor(s = "") { super(); this.s = s; this.passes = true; }
    static "stringWithString:"(s) { return S(s); }
    "initWithBytes:length:encoding:"(at, n) { this.s = read(at, n); return this; }
    "dataUsingEncoding:"() { return new NSData(new TextEncoder().encode(this.s)); }
    "length"() { return this.s.length; }
    "stringByAppendingPathComponent:"(p) { return this.s.replace(/\/$/, "") + "/" + S(p); }
    "stringByDeletingLastPathComponent"() { return this.s.replace(/\/[^/]*$/, "") || "/"; }
    "isEqualToString:"(s) { return S(s) === this.s; }
  }
  let scratch = { at: 0, size: 0 };  // where the bytes of the last NSData asked for are, until the next is
  class NSData extends NSObject {
    constructor(bytes = new Uint8Array(0), image = null) { super(); this.data = bytes; this.image = image; this.passes = true; }
    static "dataWithBytes:length:"(at, n) { return new NSData(m.bytesAt(at, n).slice()); }
    static "dataWithContentsOfFile:"(p) {
      const file = IOS_FILES.get(S(p));
      return file ? new NSData(file.bytes, file.image) : null;
    }
    all() {  // a picture's bytes only when they are asked for
      if (!this.data && this.image) this.data = Uint8Array.from(atob(this.image.url.split(",")[1]), (c) => c.charCodeAt(0));
      return this.data;
    }
    "length"() { return this.all().length; }
    "bytes"() {
      const bytes = this.all();
      if (bytes.length > scratch.size) {
        const size = Math.max(65536, bytes.length * 2);
        scratch = { at: Number(m.mapMemory(size)), size };
      }
      m.bytesAt(scratch.at, bytes.length).set(bytes);
      return scratch.at;
    }
    "writeToFile:atomically:"(p) {
      iosKeep(S(p), this.image ? { image: this.image } : { bytes: this.data });
      return true;
    }
  }
  class NSNumber extends NSObject {
    constructor(n = 0) { super(); this.n = n; this.passes = true; }
    static "numberWithDouble:"(a, b, c, d, f) { return new NSNumber(f[0]); }
    static "numberWithLong:"(n) { return new NSNumber(n); }
    static "numberWithBool:"(n) { return new NSNumber(n & 1); }
    "doubleValue"() { return this.n; }
    "integerValue"() { return this.n; }
    "boolValue"() { return this.n !== 0; }
  }
  class NSValue extends NSObject {
    constructor(numbers = []) { super(); this.numbers = numbers; this.passes = true; }
    "getValue:"(at) { this.numbers.forEach((n, i) => m.view().setFloat64(at + 8 * i, n, true)); }
  }
  class NSArray extends NSObject {
    constructor(items = []) { super(); this.items = items; }
    static "arrayWithObject:"(o) { return new this([O(o)]); }
    static "array"() { return new this(); }
    "count"() { return this.items.length; }
    "objectAtIndex:"(i) { return this.items[i]; }
    "firstObject"() { return this.items[0]; }
    "lastObject"() { return this.items[this.items.length - 1]; }
    "addObject:"(o) { this.items.push(O(o)); }
    "removeAllObjects"() { this.items = []; }
  }
  const keyOf = (o) => (o instanceof NSString ? "s" + o.s : o instanceof NSIndexPath ? "p" + o.at + "," + o.part : o);
  class NSDictionary extends NSObject {
    constructor() { super(); this.map = new Map(); }
    "objectForKey:"(k) { return this.map.get(keyOf(O(k))); }
    "setObject:forKey:"(o, k) { this.map.set(keyOf(O(k)), O(o)); }
    "removeObjectForKey:"(k) { this.map.delete(keyOf(O(k))); }
    "removeAllObjects"() { this.map.clear(); }
    "count"() { return this.map.size; }
  }
  class NSIndexPath extends NSObject {
    constructor(at = 0, part = 0) { super(); this.at = at; this.part = part; this.passes = true; }
    static "indexPathForRow:inSection:"(at, part) { return new NSIndexPath(at, part); }
    "row"() { return this.at; }
    "section"() { return this.part; }
  }
  class NSMutableAttributedString extends NSObject {
    "initWithString:"(s) { this.s = S(s); this.marks = []; return this; }
    "addAttribute:value:range:"(name, value, start, length) { this.marks.push({ name: S(name), value: O(value), start, length }); }
    "length"() { return this.s.length; }
    spans() {  // the text as elements, cut wherever an attribute starts or ends
      const cuts = [...new Set([0, this.s.length, ...this.marks.flatMap((k) => [k.start, k.start + k.length])])].sort((a, b) => a - b);
      return cuts.slice(0, -1).map((from, i) => {
        const span = document.createElement("span");
        span.textContent = this.s.slice(from, cuts[i + 1]);
        for (const k of this.marks) {
          if (k.start > from || k.start + k.length <= from) continue;
          if (k.name === "NSColor") span.style.color = k.value.css;
          if (k.name === "NSFont") k.value.on(span);
        }
        return span;
      });
    }
  }
  class NSFileManager extends NSObject {
    static "defaultManager"() { return NSFileManager.one ||= new NSFileManager(); }
    "fileExistsAtPath:"(p) { return IOS_FILES.has(S(p)); }
    "removeItemAtPath:error:"(p) { const had = IOS_FILES.has(S(p)); iosKeep(S(p), null); return had; }
    "contentsOfDirectoryAtPath:error:"(p) {
      const inside = S(p).replace(/\/$/, "") + "/";
      return new NSArray([...IOS_FILES.keys()].filter((k) => k.startsWith(inside)).map((k) => new NSString(k.slice(inside.length))));
    }
  }
  class NSURL extends NSObject { static "fileURLWithPath:"(p) { const u = new NSURL(); u.path = S(p); return u; } }
  class NSUUID extends NSObject {
    static "UUID"() { return new NSUUID(); }
    "UUIDString"() {  // version 4 (RFC 9562), as randomUUID gives it on a secure page only
      const b = crypto.getRandomValues(new Uint8Array(16));
      b[6] = (b[6] & 15) | 64;
      b[8] = (b[8] & 63) | 128;
      return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + x.toString(16).padStart(2, "0")).join("").toUpperCase();
    }
  }
  class NSDate extends NSObject {
    static "date"() { const d = new NSDate(); d.at = Date.now() / 1000; d.passes = true; return d; }
    "timeIntervalSince1970"() { return this.at; }
  }
  class NSTimer extends NSObject {
    static "scheduledTimerWithTimeInterval:repeats:block:"(repeats, run, c, d, f) {
      const t = new NSTimer();
      t.stop = repeats ? clearInterval : clearTimeout;
      t.timer = (repeats ? setInterval : setTimeout)(() => block(run, t), f[0] * 1000);
      return t;
    }
    "invalidate"() { this.stop(this.timer); }
  }
  class NSBlockOperation extends NSObject {
    static "blockOperationWithBlock:"(b) { const o = new NSBlockOperation(); o.block = b; return o; }
    "start"() { block(this.block); }
  }
  class NSBundle extends NSObject {
    static "mainBundle"() { return NSBundle.one ||= new NSBundle(); }
    "objectForInfoDictionaryKey:"(k) { return (m.info || {})[S(k)]; }
  }
  class NSNotificationCenter extends NSObject {
    static "defaultCenter"() { return NSNotificationCenter.one ||= new NSNotificationCenter(); }
    constructor() { super(); this.all = []; }
    "addObserver:selector:name:object:"(who, s, name, about) { this.all.push({ who: O(who), s: names.get(s), name: S(name), about: O(about) }); }
    "removeObserver:"(who) { this.all = this.all.filter((o) => o.who !== O(who)); }
    post(name, about) {
      // a view that has left the page is not told of the app's own events (its screen is closed)
      for (const o of [...this.all]) if (o.name === name && (!o.about || o.about === about)) send(o.who, o.s, new Kept({ name, about }));
    }
  }
  class NSInvocation extends NSObject {
    static "invocationWithMethodSignature:"(s) { const c = new NSInvocation(); c.args = []; return c; }
    "setSelector:"(s) { this.selector = names.get(s); }
    "setArgument:atIndex:"(at, i) { this.args[i - 2] = m.view().getBigInt64(at, true); }
    "invokeWithTarget:"(to) { this.got = sendRaw(O(to), this.selector, [...this.args, 0n, 0n, 0n, 0n].slice(0, 4)); }
    "getReturnValue:"(at) {
      if (this.got instanceof NSValue) this.got["getValue:"](at);
      else m.view().setBigInt64(at, idOf(this.got), true);
    }
  }

  // ---- colours, fonts, pictures

  class UIColor extends NSObject {
    constructor(css = "transparent") { super(); this.css = css; }
    static "colorWithRed:green:blue:alpha:"(a, b, c, d, f) { return new UIColor(`rgba(${f.slice(0, 3).map((x) => Math.round(x * 255)).join(",")},${f[3]})`); }
    static "colorWithWhite:alpha:"(a, b, c, d, f) { const w = Math.round(f[0] * 255); return new UIColor(`rgba(${w},${w},${w},${f[1]})`); }
    "CGColor"() { return this; }
    "setFill"() { fillStyle = this.css; }
    "colorWithAlphaComponent:"(a, b, c, d, f) { return new UIColor(`color-mix(in srgb, ${this.css} ${f[0] * 100}%, transparent)`); }
  }
  for (const name of ["label", "secondaryLabel", "tertiaryLabel", "systemBackground", "secondarySystemBackground", "separator", "systemRed", "systemPink",
                      "systemGreen", "systemBlue", "systemOrange", "systemGray", "tint"]) {
    const one = new UIColor(`var(--${name})`);
    UIColor[name + "Color"] = () => one;
  }
  for (const name of ["white", "black", "red", "blue", "green", "gray", "orange"]) {
    const one = new UIColor(name);
    UIColor[name + "Color"] = () => one;
  }
  UIColor["clearColor"] = () => new UIColor();

  class UIFont extends NSObject {
    constructor(size = 17, weight = 400) { super(); this.size = size; this.weight = weight; }
    static "preferredFontForTextStyle:"(s) {
      const [size, weight] = { Title0: [34], Title1: [28], Title2: [22], Title3: [20], Headline: [17, 600], Body: [17], Callout: [16], Subhead: [15],
                               Footnote: [13], Caption1: [12], Caption2: [11] }[S(s).replace("UICTFontTextStyle", "")] || [17];
      return new UIFont(size, weight);
    }
    static "systemFontOfSize:"(a, b, c, d, f) { return new UIFont(f[0]); }
    static "boldSystemFontOfSize:"(a, b, c, d, f) { return new UIFont(f[0], 700); }
    on(el) { el.style.fontSize = this.size + "px"; el.style.fontWeight = this.weight; }
  }

  let canvases = [];    // the drawing contexts begun and not ended, the last one drawn in
  let fillStyle = "black";
  const svgOf = (symbol) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const kind of ["fill", "line", "over"]) {
      if (!symbol[kind]) continue;
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", symbol[kind]);
      path.setAttribute("class", kind);
      svg.append(path);
    }
    return svg;
  };
  class UIImage extends NSObject {
    static of(parts) { const i = new UIImage(); Object.assign(i, parts); return i; }
    static "systemImageNamed:"(n) { return UIImage.of({ symbol: iosSymbol(S(n)), w: 24, h: 24 }); }
    static "systemImageNamed:withConfiguration:"(n, c) { const size = (O(c) || {}).size || 24; return UIImage.of({ symbol: iosSymbol(S(n)), w: size, h: size }); }
    static "imageWithContentsOfFile:"(p) { const file = IOS_FILES.get(S(p)); return file && file.image && file.image.w > 0 ? UIImage.of(file.image) : null; }
    static "imageNamed:"() { return null; }
    "size"() { return new NSValue([this.w, this.h]); }
    parts(quality = 0.85) {  // as a JPEG file's: its data URL is made once
      if (!this.url) {
        const c = document.createElement("canvas");
        c.width = Math.max(1, this.w);
        c.height = Math.max(1, this.h);
        this.draw(c.getContext("2d"), 0, 0, c.width, c.height);
        this.url = c.toDataURL("image/jpeg", quality);
      }
      return { url: this.url, w: this.w, h: this.h, source: this.source };
    }
    draw(ctx, x, y, w, h) {
      if (this.source) return ctx.drawImage(this.source, x, y, w, h);
      if (!this.symbol) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(w / 24, h / 24);
      ctx.fillStyle = ctx.strokeStyle = "black";
      ctx.lineWidth = 1.8;
      if (this.symbol.fill) ctx.fill(new Path2D(this.symbol.fill));
      if (this.symbol.line) ctx.stroke(new Path2D(this.symbol.line));
      ctx.restore();
    }
    "drawInRect:"(a, b, c, d, f) { if (canvases.length) this.draw(canvases[canvases.length - 1], ...f); }
  }
  class UIImageSymbolConfiguration extends NSObject {
    static "configurationWithPointSize:"(a, b, c, d, f) { const o = new UIImageSymbolConfiguration(); o.size = f[0]; return o; }
  }

  // ---- layout: constraints as CSS

  const ANCHORS = ["top", "bottom", "leading", "trailing", "left", "right", "width", "height", "centerX", "centerY"];
  class Guide extends NSObject { constructor(view, kind) { super(); this.owner = view; this.kind = kind; } }
  class NSLayoutAnchor extends NSObject {
    constructor(of, side) { super(); this.of = of; this.side = side; }
    make(rel, other, times, constant) {
      const c = new NSLayoutConstraint();
      return Object.assign(c, { of: this.of, side: this.side, rel, other, times, constant, on: false });
    }
    "constraintEqualToAnchor:"(o) { return this.make("=", O(o), 1, 0); }
    "constraintEqualToAnchor:constant:"(o, b, c, d, f) { return this.make("=", O(o), 1, f[0]); }
    "constraintEqualToAnchor:multiplier:"(o, b, c, d, f) { return this.make("=", O(o), f[0], 0); }
    "constraintEqualToConstant:"(a, b, c, d, f) { return this.make("=", null, 1, f[0]); }
    "constraintGreaterThanOrEqualToConstant:"(a, b, c, d, f) { return this.make(">", null, 1, f[0]); }
    "constraintLessThanOrEqualToConstant:"(a, b, c, d, f) { return this.make("<", null, 1, f[0]); }
  }
  for (const side of ANCHORS) Guide.prototype[side + "Anchor"] = function () { return new NSLayoutAnchor(this, side); };
  class NSLayoutConstraint extends NSObject {
    "setActive:"(on) { this.on = on !== 0; this.apply(); }
    "setPriority:"() {}
    "setConstant:"(a, b, c, d, f) { this.constant = f[0]; if (this.on) this.apply(); }
    apply() {
      const view = this.of;
      if (!(view instanceof UIView)) return;
      const style = view.el.style;
      const px = this.constant + "px";
      if (this.side === "width" || this.side === "height") {
        if (!this.other) {
          const property = this.rel === "=" ? this.side : (this.rel === ">" ? "min-" : "max-") + this.side;
          if (this.on) style.setProperty(property, px);
          else style.removeProperty(property);
          if (this.rel === "=") view.fixed[this.side] = this.on;
          if (view instanceof UILabel && property === "height") style.lineHeight = this.on ? px : "";  // its text in the middle
        } else if (this.other.of === view) {  // a shape: this side is `times` the other
          style.aspectRatio = !this.on ? "" : this.side === "height" ? `1 / ${this.times}` : `${this.times} / 1`;
        } else {
          style[this.side] = this.on ? `calc(${this.times * 100}% + ${px})` : "";
        }
        if (view.superview instanceof UIStackView) view.superview.arrange();
        return;
      }
      const parent = view.superview;
      if (!parent || !this.on) return;
      const side = { leading: "left", trailing: "right" }[this.side] || this.side;
      const inwards = side === "right" || side === "bottom" ? -this.constant : this.constant;
      if (parent.flows) {  // the parent is as large as what is in it: the edges are margins
        if (side.startsWith("center")) return;
        style["margin-" + side] = inwards + "px";
        if (side === "right" && parent instanceof UIScrollView && !style.width) style.width = "max-content";
        return;
      }
      style.position = "absolute";
      if (side === "centerY") {
        style.top = `calc(50% + ${px})`;
        style.translate = "0 -50%";
      } else if (side === "centerX") {
        style.left = `calc(50% + ${px})`;
        style.translate = "-50% 0";
      } else {
        const safe = this.other && this.other.of instanceof Guide;
        style[side] = safe && side === "top" ? `calc(${inwards}px + var(--st))` : safe && side === "bottom" ? `calc(${inwards}px + var(--sb))` : inwards + "px";
      }
    }
  }

  // ---- views

  class CALayer extends NSObject {
    constructor(view) { super(); this.view = view; }
    "setCornerRadius:"(a, b, c, d, f) { this.view.el.style.borderRadius = f[0] + "px"; }
    "setBorderWidth:"(a, b, c, d, f) { Object.assign(this.view.el.style, { borderStyle: "solid", borderWidth: f[0] + "px" }); }
    "setBorderColor:"(c) { this.view.el.style.borderColor = O(c).css; }
    "setMasksToBounds:"(on) { this.view["setClipsToBounds:"](on); }
  }
  class UIView extends NSObject {
    constructor(tag = "div", look = "") {
      super();
      this.el = document.createElement(tag);
      this.el.className = ("v " + look).trim();
      this.el.okay = this;
      this.superview = null;
      this.inside = [];
      this.fixed = {};
      this.traits = 0;
      this.hug = {};
    }
    "subviews"() { return new NSArray([...this.inside]); }
    "superview:"() { return this.superview; }
    holder() { return this.el; }
    "addSubview:"(v) {
      const view = O(v);
      if (!view) return;
      view["removeFromSuperview"]();
      view.superview = this;
      this.inside.push(view);
      this.holder().append(view.el);
    }
    "removeFromSuperview"() {
      const parent = this.superview;
      if (!parent) return;
      parent.inside = parent.inside.filter((v) => v !== this);
      this.superview = null;
      this.el.remove();
      if (parent instanceof UIStackView) parent.arrange();
    }
    "setTranslatesAutoresizingMaskIntoConstraints:"() {}
    "safeAreaLayoutGuide"() { return new Guide(this, "safe"); }
    "keyboardLayoutGuide"() { return new Guide(this, "keyboard"); }  // the page itself gets shorter for the keyboard
    "setBackgroundColor:"(c) { this.el.style.backgroundColor = c ? O(c).css : ""; }
    "setTintColor:"(c) { this.el.style.setProperty("--tint", O(c).css); }
    "tintColor"() { return UIColor["tintColor"](); }
    "setClipsToBounds:"(on) { this.el.style.overflow = on ? "hidden" : ""; }
    "layer"() { return this.itsLayer ||= new CALayer(this); }
    "setHidden:"(on) { this.el.classList.toggle("gone", on !== 0); if (this.superview instanceof UIStackView) this.superview.arrange(); }
    "isHidden"() { return this.el.classList.contains("gone"); }
    "setAlpha:"(a, b, c, d, f) { this.el.style.opacity = f[0]; }
    "setUserInteractionEnabled:"(on) { this.el.style.pointerEvents = on ? "" : "none"; }
    "setContentMode:"(mode) { this.el.classList.toggle("whole", mode === 1); }
    "setOverrideUserInterfaceStyle:"(look) { setLook(this.el, look); }
    "setContentHuggingPriority:forAxis:"(axis, b, c, d, f) { this.hug[axis] = f[0]; if (this.superview instanceof UIStackView) this.superview.arrange(); }
    "setContentCompressionResistancePriority:forAxis:"(axis, b, c, d, f) { this.stiff = axis === 0 && f[0] > 900; }
    // what is said of it: the attributes a browser gives a screen reader
    "setIsAccessibilityElement:"(on) { this.said = on !== 0; this.speak(); }
    "isAccessibilityElement"() { return !!this.said; }
    "setAccessibilityLabel:"(s) { this.sayLabel = S(s) || ""; this.speak(); }
    "accessibilityLabel"() { return this.sayLabel || null; }
    "setAccessibilityValue:"(s) { this.sayValue = S(s) || ""; this.speak(); }
    "setAccessibilityHint:"(s) { this.el.title = S(s) || ""; }
    "setAccessibilityTraits:"(t) { this.traits = t; this.speak(); }
    "accessibilityTraits"() { return this.traits; }
    speak() {
      const el = this.el;
      if (this.sayLabel) el.setAttribute("aria-label", this.sayLabel + (this.sayValue ? ", " + this.sayValue : ""));
      else el.removeAttribute("aria-label");
      if (["BUTTON", "INPUT", "TEXTAREA"].includes(el.tagName)) return;
      const role = this.traits & 1 ? "button" : this.traits & 4 ? "img" : this.traits & 65536 ? "heading" : this.sayLabel && this.said ? "group" : null;
      if (role) el.setAttribute("role", role);
      else el.removeAttribute("role");
      if (role === "heading") el.setAttribute("aria-level", "2");
      if (role === "button") el.tabIndex = 0;
    }
    "addGestureRecognizer:"(g) { O(g).on(this); }
    "becomeFirstResponder"() { return false; }
    "resignFirstResponder"() { this.el.blur(); return true; }
    "layoutIfNeeded"() {}
    "setNeedsLayout"() {}
    "frame"() {
      const own = this.el.getBoundingClientRect();
      const around = this.superview ? this.superview.el.getBoundingClientRect() : { left: 0, top: 0 };
      return new NSValue([own.left - around.left, own.top - around.top, own.width, own.height]);
    }
    "bounds"() { return new NSValue([0, 0, this.el.clientWidth, this.el.clientHeight]); }
    "valueForKey:"(k) { return super["valueForKey:"](k); }
  }
  UIView.prototype["superview"] = undefined;
  for (const side of ANCHORS) UIView.prototype[side + "Anchor"] = function () { return new NSLayoutAnchor(this, side); };

  class UIStackView extends UIView {
    constructor() { super("div", "stack"); this.down = false; this.align = 0; this.spread = 0; this.after = new Map(); this.space = 0; }
    "setAxis:"(axis) { this.down = axis === 1; this.arrange(); }
    "setSpacing:"(a, b, c, d, f) { this.space = f[0]; this.arrange(); }
    "setAlignment:"(a) { this.align = a; this.arrange(); }
    "setDistribution:"(d) { this.spread = d; this.arrange(); }
    "setLayoutMarginsRelativeArrangement:"() {}
    "setDirectionalLayoutMargins:"(a, b, c, d, f) { this.el.style.padding = `${f[0]}px ${f[3]}px ${f[2]}px ${f[1]}px`; }
    "setCustomSpacing:afterView:"(v, b, c, d, f) { this.after.set(O(v), f[0]); this.arrange(); }
    "arrangedSubviews"() { return this["subviews"](); }
    "addArrangedSubview:"(v) { this["addSubview:"](v); this.arrange(); }
    arrange() {
      const down = this.down;
      const own = this.el.style;
      own.flexDirection = down ? "column" : "row";
      own.alignItems = { 0: "stretch", 1: "flex-start", 3: "center", 4: "flex-end" }[this.align] || "stretch";
      const axis = down ? 1 : 0;
      const shown = this.inside.filter((v) => !v["isHidden"]());
      const loose = shown.filter((v) => v.hug[axis] !== undefined && v.hug[axis] < 200);  // spacers take what is left
      shown.forEach((v, i) => {
        const style = v.el.style;
        const size = down ? "height" : "width";
        let grows;
        if (this.spread === 1) grows = 1;
        else if (loose.length) grows = loose.includes(v) ? 1 : 0;
        else if (down) grows = !v.fixed.height && (v instanceof UIScrollView) ? 1 : 0;
        else grows = v.fixed.width || v.hug[0] > 900 || v instanceof UIButton || v instanceof UISwitch ? 0 : 1;
        const fills = this.spread === 1 || (down && grows && v instanceof UIScrollView);
        // what may get narrower than its text needs: not a control, not what was told to keep its size
        const gives = down ? (fills ? 1 : 0) : v.fixed[size] || v.stiff || v instanceof UIButton || v instanceof UISwitch ? 0 : 1;
        style.flex = `${grows} ${gives} ${fills ? "0px" : "auto"}`;
        if (down && fills) style.minHeight ||= "0";
        const gap = i === shown.length - 1 ? 0 : this.after.has(v) ? this.after.get(v) : this.space;
        style.marginBottom = down ? gap + "px" : "";
        style.marginRight = down ? "" : gap + "px";
        if (!v.fixed.width && down && !(v instanceof UISwitch)) style.alignSelf = "";
      });
    }
  }
  UIStackView.prototype["init"] = function () { this.arrange(); return this; };

  class UILabel extends UIView {
    constructor() { super("div", "label"); this.lines = 1; }
    "setText:"(s) { this.words = S(s) || ""; this.el.textContent = this.words; }
    "text"() { return this.words || ""; }
    "setAttributedText:"(s) { const rich = O(s); this.words = rich.s; this.el.replaceChildren(...rich.spans()); }
    "setFont:"(f) { this.itsFont = O(f); this.itsFont.on(this.el); }
    "font"() { return this.itsFont || new UIFont(); }
    "setAdjustsFontForContentSizeCategory:"() {}
    "setTextColor:"(c) { this.el.style.color = c ? O(c).css : ""; }
    "setTextAlignment:"(a) { this.el.style.textAlign = ["left", "center", "right"][a] || ""; }
    "setNumberOfLines:"(n) {
      this.lines = n;
      this.el.classList.toggle("one", n === 1);
      this.el.classList.toggle("some", n > 1);
      this.el.style.webkitLineClamp = n > 1 ? n : "";
    }
  }
  class UIImageView extends UIView {
    constructor() { super("div", "image"); }
    "initWithImage:"(i) { this["setImage:"](i); return this; }
    "setImage:"(i) {
      this.shown = O(i);
      this.el.replaceChildren(...(this.shown && this.shown.symbol ? [svgOf(this.shown.symbol)] : []));
      this.el.style.backgroundImage = this.shown && !this.shown.symbol ? `url(${this.shown.parts().url})` : "";
    }
    "image"() { return this.shown; }
  }

  // ---- controls

  const wake = (view, kind) => { for (const t of view.targets) if (t.kinds & kind) send(t.who || view, t.what, view); };
  class UIControl extends UIView {
    constructor(tag, look) { super(tag, look); this.targets = []; }
    "addTarget:action:forControlEvents:"(who, what, kinds) { this.targets.push({ who: O(who), what: names.get(what), kinds }); }
    "sendActionsForControlEvents:"(kinds) { wake(this, kinds); }
    "setEnabled:"(on) { this.el.disabled = on === 0; }
    "isEnabled"() { return !this.el.disabled; }
  }
  const TAP = 1 << 6, CHANGED = 1 << 12, TYPED = 1 << 17, ENTERED = 1 << 19;
  class UIButton extends UIControl {
    constructor() {
      super("button");
      this.el.type = "button";
      this.words = new UILabel();
      this.words.el = document.createElement("span");
      this.words.superview = this;
      this.inside = [this.words];
      this.el.append(this.words.el);
      this.el.addEventListener("click", (ev) => { ev.stopPropagation(); wake(this, TAP); });
    }
    static "buttonWithType:"() { return new UIButton(); }
    "titleLabel"() { return this.words; }
    "setTitle:forState:"(s) { this.words["setText:"](s); }
    "setImage:forState:"(i) {
      if (this.picture) this.picture.remove();
      const image = O(i);
      if (image) this.el.prepend(this.picture = svgOf(image.symbol || {}));
    }
    "setTintColor:"(c) { this.el.style.color = O(c).css; }
    "setContentHorizontalAlignment:"(a) { this.el.style.justifyContent = { 1: "flex-start", 2: "flex-end", 4: "flex-start", 5: "flex-end" }[a] || "center"; }
    "setConfiguration:"(c) {
      const look = O(c);
      this.el.classList.add(look.quiet ? "quiet" : "filled");
      this.words.words = look.title;
      this.words.el.textContent = look.title;
    }
  }
  class UIButtonConfiguration extends NSObject {
    static "filledButtonConfiguration"() { return new UIButtonConfiguration(); }
    static "grayButtonConfiguration"() { const c = new UIButtonConfiguration(); c.quiet = true; return c; }
    "setTitle:"(s) { this.title = S(s) || ""; }
    "setCornerStyle:"() {}
  }
  // what a field and an editor share: a control of the page that is typed in
  const typing = (Base) => class extends Base {
    "setText:"(s) { this.el.value = S(s) || ""; }
    "text"() { return this.el.value; }
    "insertText:"(s) { this.el.setRangeText(S(s), this.el.selectionStart, this.el.selectionEnd, "end"); this.typed(); }
    "setFont:"(f) { this.itsFont = O(f); this.el.style.fontSize = Math.max(16, this.itsFont.size) + "px"; }  // under 16 a phone zooms in
    "font"() { return this.itsFont || new UIFont(); }
    "setAdjustsFontForContentSizeCategory:"() {}
    "setTextColor:"(c) { this.el.style.color = c ? O(c).css : ""; }
    "setAutocorrectionType:"(t) { this.el.setAttribute("autocorrect", t === 1 ? "off" : "on"); this.el.spellcheck = t !== 1; }
    "setAutocapitalizationType:"(t) { this.el.autocapitalize = t === 0 ? "none" : "sentences"; }
    "becomeFirstResponder"() {
      if (this.el.isConnected) this.el.focus({ preventScroll: true });
      else setTimeout(() => this.el.focus({ preventScroll: true }), 0);  // its screen is still being made
      return true;
    }
  };
  class UITextField extends typing(UIControl) {
    constructor() {
      super("input", "field");
      this.el.type = "text";
      this.el.addEventListener("input", () => this.typed());
      this.el.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) wake(this, ENTERED); });
    }
    typed() { wake(this, TYPED); }
    "setPlaceholder:"(s) { this.el.placeholder = S(s) || ""; }
    "placeholder"() { return this.el.placeholder; }
    "setBorderStyle:"() {}
    "setClearButtonMode:"() {}
    "setSecureTextEntry:"(on) { this.el.type = on ? "password" : "text"; }
  }

  class UISwitch extends UIControl {
    constructor() {
      super("button", "switch");
      this.el.type = "button";
      this.el.setAttribute("role", "switch");
      this.el.addEventListener("click", (ev) => { ev.stopPropagation(); this["setOn:"](this["isOn"]() ? 0 : 1); wake(this, CHANGED); });
      this["setOn:"](0);
    }
    "setOn:"(on) { this.el.setAttribute("aria-checked", on ? "true" : "false"); }
    "isOn"() { return this.el.getAttribute("aria-checked") === "true"; }
  }
  class UISegmentedControl extends UIControl {
    constructor() { super("div", "segments"); this.at = -1; this.el.setAttribute("role", "radiogroup"); }
    "initWithItems:"(names) {
      O(names).items.forEach((name, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "radio");
        b.textContent = name.s;
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (this.at === i) return;
          this["setSelectedSegmentIndex:"](i);
          wake(this, CHANGED);
        });
        this.el.append(b);
      });
      this["setSelectedSegmentIndex:"](-1);
      return this;
    }
    "setSelectedSegmentIndex:"(i) { this.at = i; [...this.el.children].forEach((b, k) => b.setAttribute("aria-checked", String(k === i))); }
    "selectedSegmentIndex"() { return this.at; }
  }
  class UIRefreshControl extends UIControl { "beginRefreshing"() {} "endRefreshing"() {} }

  // ---- gestures

  class UIGestureRecognizer extends NSObject {
    "initWithTarget:action:"(who, what) { this.who = O(who); this.what = names.get(what); this.taps = 1; return this; }
    "setNumberOfTapsRequired:"(n) { this.taps = n; }
    "setDirection:"(d) { this.direction = d; }
    "locationInView:"(v) {
      const at = O(v).el.getBoundingClientRect();
      return new NSValue(this.event ? [this.event.clientX - at.left, this.event.clientY - at.top] : [0, 0]);
    }
    done(ev) { this.event = ev; send(this.who, this.what, this); }
  }
  class UITapGestureRecognizer extends UIGestureRecognizer {
    on(view) {
      this.view = view;
      view.el.style.cursor = "pointer";
      let last = { at: 0, x: 0, y: 0 };
      view.el.addEventListener("click", (ev) => {
        if (this.taps === 1) {
          ev.stopPropagation();
          this.done(ev);
          return;
        }
        const twice = ev.timeStamp - last.at < 350 && Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < 30;
        last = twice ? { at: 0, x: 0, y: 0 } : { at: ev.timeStamp, x: ev.clientX, y: ev.clientY };
        if (twice) this.done(ev);
      });
      view.el.addEventListener("keydown", (ev) => {
        if (this.taps !== 1 || ev.target !== view.el || (ev.key !== "Enter" && ev.key !== " ")) return;
        ev.preventDefault();
        ev.stopPropagation();
        this.done(ev);
      });
    }
  }
  class UISwipeGestureRecognizer extends UIGestureRecognizer {
    on(view) {
      let from = null;
      view.el.addEventListener("touchstart", (ev) => { from = ev.touches.length === 1 ? ev.touches[0] : null; }, { passive: true });
      view.el.addEventListener("touchend", (ev) => {
        if (!from) return;
        const x = ev.changedTouches[0].clientX - from.clientX, y = ev.changedTouches[0].clientY - from.clientY;
        from = null;
        const way = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 2) : y > 0 ? 8 : 4;
        if (Math.max(Math.abs(x), Math.abs(y)) > 50 && way === (this.direction || 1)) this.done(ev.changedTouches[0]);
      });
    }
  }

  // ---- what scrolls

  class UIScrollView extends UIView {
    constructor(tag = "div", look = "") { super(tag, "scroll " + look); this.flows = true; this.zoom = 1; }
    "contentLayoutGuide"() { return new Guide(this, "content"); }
    "frameLayoutGuide"() { return new Guide(this, "frame"); }
    "setDelegate:"(d) { this.delegate = O(d); }
    "setKeyboardDismissMode:"() {}
    "setContentInsetAdjustmentBehavior:"() {}
    "setShowsHorizontalScrollIndicator:"(on) { this.el.classList.toggle("nobars", on === 0); }
    "setShowsVerticalScrollIndicator:"(on) { this.el.classList.toggle("nobars", on === 0); }
    "setMinimumZoomScale:"(a, b, c, d, f) { this.least = f[0]; }
    "setMaximumZoomScale:"(a, b, c, d, f) { this.most = f[0]; }
    "zoomScale"() { return this.zoom; }
    "setZoomScale:"(a, b, c, d, f) { this.scale(f[0]); }
    "setZoomScale:animated:"(a, b, c, d, f) { this.scale(f[0]); }
    "zoomToRect:animated:"(a, b, c, d, f) {
      this.scale(Math.min(this.el.clientWidth / f[2], this.el.clientHeight / f[3]));
      this.el.scrollTo(f[0] * this.zoom, f[1] * this.zoom);
    }
    scale(by) {
      const view = this.delegate && O(send(this.delegate, "viewForZoomingInScrollView:", this));
      if (!view) return;
      this.zoom = Math.min(this.most || 1, Math.max(this.least || 1, by));
      view.el.style.width = view.el.style.height = this.zoom * 100 + "%";
    }
  }
  class UITextView extends typing(UIScrollView) {
    constructor() { super("textarea"); this.el.addEventListener("input", () => this.typed()); }
    typed() { NSNotificationCenter["defaultCenter"]().post("UITextViewTextDidChangeNotification", this); }
  }
  class UITableViewCell extends UIView {
    constructor() {
      super("div", "cell");
      this.content = new UIView();
      this.content.flows = true;
      this.content.superview = this;
      this.inside = [this.content];
      this.el.append(this.content.el);
    }
    "contentView"() { return this.content; }
  }
  const ROWS = 40;  // made at a time; more when the end comes near
  class UITableView extends UIScrollView {
    constructor() {
      super("div", "list");
      this.count = 0;
      this.el.addEventListener("scroll", () => {
        if (this.el.scrollTop + 2 * this.el.clientHeight > this.el.scrollHeight) this.make(this.inside.length + ROWS);
      }, { passive: true });
    }
    "setDataSource:"(d) {
      this.source = O(d);
      setTimeout(() => { if (!this.loaded) this["reloadData"](); }, 0);  // a list asks for its rows by itself once it shows
    }
    "setRefreshControl:"() {}  // a page has no pull to refresh of its own: the app brings its lists up to date itself
    "deselectRowAtIndexPath:animated:"() {}
    "indexPathForCell:"(c) { const i = this.inside.indexOf(O(c)); return i < 0 ? null : new NSIndexPath(i); }
    "cellForRowAtIndexPath:"(p) { return this.inside[O(p).at]; }
    "reloadData"() {
      const at = this.el.scrollTop, had = this.inside.length;
      this.loaded = true;
      for (const cell of this.inside) cell.superview = null;
      this.inside = [];
      this.el.replaceChildren();
      this.count = Number(send(this.source, "tableView:numberOfRowsInSection:", this, 0));
      this.make(Math.max(had, ROWS));
      this.el.scrollTop = at;
    }
    make(upTo) {
      for (let i = this.inside.length; i < Math.min(upTo, this.count); i++) {
        const path = new NSIndexPath(i);
        const cell = O(send(this.source, "tableView:cellForRowAtIndexPath:", this, path));
        if (!cell) return;
        cell.superview = this;
        this.inside.push(cell);
        this.el.append(cell.el);
        if (!this.delegate) continue;
        cell.el.classList.add("tap");
        cell.el.addEventListener("click", () => { if (cell.superview === this) send(this.delegate, "tableView:didSelectRowAtIndexPath:", this, new NSIndexPath(i)); });
      }
    }
  }

  // ---- screens

  class UIResponder extends NSObject {}
  let appWindow = null;
  const root = document.createElement("div");
  const systemLook = matchMedia("(prefers-color-scheme: dark)");
  const looks = new Map();  // element -> the look it was given (0: the system's)
  const setLook = (el, look) => {
    looks.set(el, look);
    if (look || el === root) el.dataset.look = look || (systemLook.matches ? 2 : 1);
    else delete el.dataset.look;
  };
  systemLook.addEventListener("change", () => setLook(root, looks.get(root) || 0));
  const button = (className, words, run) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = className;
    if (words) b.textContent = words;
    b.addEventListener("click", (ev) => { ev.stopPropagation(); run(); });
    return b;
  };

  class UINavigationItem extends NSObject {
    constructor(of) { super(); this.of = of; }
    changed() { const nav = this.of.parent; if (nav instanceof UINavigationController) nav.showBar(); }
    "setRightBarButtonItem:"(i) { this.right = O(i); this.changed(); }
    "setLeftBarButtonItem:"(i) { this.left = O(i); this.changed(); }
    "rightBarButtonItem"() { return this.right; }
    "leftBarButtonItem"() { return this.left; }
    "setTitle:"(s) { this.of["setTitle:"](s); }
  }
  class UIBarButtonItem extends UIView {
    "initWithImage:style:target:action:"(i, style, who, what) { this.image = O(i); this["setTarget:"](who); this["setAction:"](what); return this; }
    "initWithTitle:style:target:action:"(s, style, who, what) { this.title = S(s); this.strong = style === 2; this["setTarget:"](who); this["setAction:"](what); return this; }
    "setTarget:"(who) { this.who = O(who); }
    "setAction:"(what) { this.what = names.get(what); }
    "target"() { return this.who; }
    "setEnabled:"(on) { this.off = on === 0; if (this.made) this.made.disabled = this.off; }
    make() {
      this.made = button(this.strong ? "strong" : "", this.title, () => send(this.who, this.what, this));
      if (this.image) this.made.append(svgOf(this.image.symbol));
      this.speak();
      this.made.disabled = !!this.off;
      return this.made;
    }
    speak() { if (this.made && this.sayLabel) this.made.setAttribute("aria-label", this.sayLabel); }  // it may be in the bar already
  }
  class UITabBarItem extends NSObject {
    "initWithTitle:image:tag:"(s, i) { this.title = S(s); this.image = O(i); return this; }
    "setBadgeValue:"() {}
  }

  class UIViewController extends UIResponder {
    constructor() { super(); this.parent = null; this.shown = null; this.from = null; this.title = ""; }
    "view"() { if (!this.itsView) { this.itsView = new UIView("div", "body"); this.itsView.screen = this; } return this.itsView; }
    face() { return this["view"]().el; }       // the element that is all of it
    seen() { return [this["view"]()]; }        // the views a person sees now
    appear() { send(this, "viewWillAppear:", 0); }
    "viewWillAppear:"() {}
    "setTitle:"(s) { this.title = S(s) || ""; if (this.parent instanceof UINavigationController) this.parent.showBar(); }
    "navigationItem"() { return this.itsItem ||= new UINavigationItem(this); }
    "navigationController"() { for (let c = this; c; c = c.parent) if (c instanceof UINavigationController) return c; return null; }
    "tabBarController"() { for (let c = this; c; c = c.parent) if (c instanceof UITabBarController) return c; return null; }
    "setTabBarItem:"(i) { this.tab = O(i); }
    "setModalPresentationStyle:"(s) { this.style = s; }
    "setModalPresentationCapturesStatusBarAppearance:"() {}
    "setModalInPresentation:"(on) { this.stays = on !== 0; }
    "setOverrideUserInterfaceStyle:"(look) { setLook(this.face(), look); }
    "popoverPresentationController"() { return null; }
    "presentedViewController"() { return this.whole().shown; }
    "presentingViewController"() { return this.whole().from; }
    whole() { let c = this; while (c.parent) c = c.parent; return c; }  // the outermost: it shows what is presented
    "presentViewController:animated:completion:"(v, animated, done) {
      const screen = O(v), over = this.whole();
      if (!screen) return;
      if (over.shown) {
        console.warn("okay.ios: a screen is presented over one that already shows another; UIKit would refuse it");
        return;
      }
      over.shown = screen;
      screen.from = over;
      screen.present();
      if (done) block(done);
    }
    present() {
      const full = this.style === 0 || this.style === 5;
      this.over = document.createElement("div");
      this.over.className = full ? "over" : "over dim";
      const holds = document.createElement("div");
      holds.className = "sheet";
      if (full) holds.style.cssText = "inset:0;border-radius:0";
      if (full) holds.style.setProperty("--st", "env(safe-area-inset-top, 0px)");
      holds.append(this.face());
      this.over.append(holds);
      this.over.addEventListener("click", (ev) => { if (ev.target === this.over && !this.stays) this.leave(); });
      root.append(this.over);
      this.appear();
    }
    "dismissViewControllerAnimated:completion:"(animated, done) {
      const over = this.whole();
      const going = over.shown || (over.from ? over : null);
      if (going) going.leave(animated !== 0, done);
      else if (done) block(done);
    }
    leave(animated = true, done = 0) {
      if (this.shown) this.shown.leave(false);
      if (this.from) this.from.shown = null;
      this.from = null;
      const over = this.over;
      const gone = () => { if (over) over.remove(); if (done) block(done); };
      if (!animated || !over) return gone();
      over.classList.add("leaving");
      setTimeout(gone, 210);
    }
  }
  class UINavigationController extends UIViewController {
    constructor() {
      super();
      this.stack = [];
      this.el = document.createElement("div");
      this.el.className = "bars";
      this.bar = document.createElement("div");
      this.bar.className = "bar";
      this.holds = document.createElement("div");
      this.holds.className = "holds";
      this.el.append(this.bar, this.holds);
    }
    "initWithRootViewController:"(v) { const first = O(v); first.parent = this; this.stack = [first]; this.holds.append(first.face()); this.showBar(); return this; }
    top() { return this.stack[this.stack.length - 1]; }
    face() { return this.el; }
    seen() { return this.top().seen(); }
    appear() { this.top().appear(); }
    "topViewController"() { return this.top(); }
    "viewControllers"() { return new NSArray([...this.stack]); }
    "navigationBar"() { return new Kept({ "setPrefersLargeTitles:"() {} }); }
    "pushViewController:animated:"(v, animated) {
      const screen = O(v), before = this.top();
      screen.parent = this;
      this.stack.push(screen);
      if (animated) {
        screen.face().classList.add("pushed");
        screen.face().addEventListener("animationend", () => screen.face().classList.remove("pushed"), { once: true });
      }
      this.holds.append(screen.face());
      this.showBar();
      screen.appear();
      if (animated) setTimeout(() => { if (this.top() !== before) before.face().classList.add("gone"); }, 260);
      else before.face().classList.add("gone");
    }
    "popViewControllerAnimated:"() {
      if (this.stack.length < 2) return null;
      const last = this.stack.pop();
      last.parent = null;
      last.face().remove();
      this.top().face().classList.remove("gone");
      this.showBar();
      this.top().appear();
      return last;
    }
    showBar() {
      const top = this.top(), before = this.stack[this.stack.length - 2], item = top["navigationItem"]();
      const left = document.createElement("div"), title = document.createElement("div"), right = document.createElement("div");
      left.className = "left";
      right.className = "right";
      title.className = "title";
      title.textContent = top.title;
      title.setAttribute("role", "heading");
      title.setAttribute("aria-level", "1");
      if (item.left) left.append(item.left.make());
      else if (before) {
        const back = button("back", "", () => this["popViewControllerAnimated:"](1));
        back.append(svgOf(iosSymbol("chevron.left")), before.title.length > 0 && before.title.length < 12 ? before.title : "Back");
        left.append(back);
      }
      if (item.right) right.append(item.right.make());
      this.bar.replaceChildren(left, title, right);
    }
  }
  class UITabBarController extends UIViewController {
    constructor() {
      super();
      this.screens = [];
      this.at = 0;
      this.el = document.createElement("div");
      this.el.className = "bars";
      this.holds = document.createElement("div");
      this.holds.className = "holds";
      this.holds.style.setProperty("--st", "env(safe-area-inset-top, 0px)");
      this.row = document.createElement("div");
      this.row.className = "tabs";
      this.row.setAttribute("role", "tablist");
      this.el.append(this.holds, this.row);
    }
    "setViewControllers:"(list) {
      this.screens = O(list).items;
      this.screens.forEach((s) => { s.parent = this; });
      this.row.replaceChildren(...this.screens.map((s, i) => {
        const b = button("", "", () => {
          if (this.at === i && s instanceof UINavigationController) while (s.stack.length > 1) s["popViewControllerAnimated:"](0);  // as on a phone
          else this["setSelectedIndex:"](i);
        });
        b.setAttribute("role", "tab");
        const tab = s.tab || { title: s.title };
        if (tab.image) b.append(svgOf(tab.image.symbol));
        b.append(tab.title || "");
        return b;
      }));
      this.show();
    }
    show() {
      this.holds.replaceChildren(this.screens[this.at].face());
      [...this.row.children].forEach((b, i) => b.setAttribute("aria-selected", String(i === this.at)));
    }
    "setSelectedIndex:"(i) { if (i === this.at) return; this.at = i; this.show(); this.appear(); }
    "selectedIndex"() { return this.at; }
    "selectedViewController"() { return this.screens[this.at]; }
    face() { return this.el; }
    seen() { return this.screens[this.at].seen(); }
    appear() { if (this.screens[this.at]) this.screens[this.at].appear(); }
  }

  class UIWindow extends UIView {
    constructor() { super(); this.el = root; appWindow = this; }
    "initWithWindowScene:"() { return this; }
    "setTintColor:"(c) { root.style.setProperty("--tint", O(c).css); }
    "setRootViewController:"(v) {
      this.first = O(v);
      root.replaceChildren(this.first ? this.first.face() : "", spoken);
      if (this.first) this.first.appear();
    }
    "rootViewController"() { return this.first; }
    "makeKeyAndVisible"() {}
    "subviews"() {
      const all = [];
      for (let c = this.first; c; c = c.shown) all.push(...c.seen());
      return new NSArray(all);
    }
  }

  // ---- asking, sharing, picking a photo

  class UIAlertAction extends NSObject {
    static "actionWithTitle:style:handler:"(s, style, run) { const a = new UIAlertAction(); return Object.assign(a, { words: S(s), style, run }); }
    "title"() { return this.words; }
    "handler"() { return this.run; }
  }
  class UIAlertController extends UIViewController {
    static "alertControllerWithTitle:message:preferredStyle:"(s, t, style) { const a = new UIAlertController(); return Object.assign(a, { title: S(s) || "", words: S(t) || "", middle: style === 1, all: [] }); }
    "addAction:"(a) { this.all.push(O(a)); }
    "actions"() { return new NSArray([...this.all]); }
    seen() {  // its words as labels, for okay.ios's Find
      const v = new UIView();
      for (const words of [this.title, this.words, ...this.all.map((a) => a.words)]) {
        const l = new UILabel();
        l.words = words;
        l.superview = v;
        v.inside.push(l);
      }
      return [v];
    }
    present() {
      const choose = (a) => { this.leave(false); if (a.run) block(a.run, a); };
      const make = (a) => button((a.style === 2 ? "danger " : "") + (a.style === 1 ? "cancel" : ""), a.words, () => choose(a));
      this.over = document.createElement("div");
      this.over.className = "over dim";
      const box = document.createElement("div");
      box.setAttribute("role", "alertdialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", this.title || "Choose");
      const cancel = this.all.find((a) => a.style === 1);
      const others = this.all.filter((a) => a !== cancel);
      if (this.middle) {
        box.className = "ask";
        const words = document.createElement("div");
        words.className = "words";
        const title = document.createElement("b"), text = document.createElement("span");
        title.textContent = this.title;
        text.textContent = this.words;
        words.append(title, text);
        const choices = document.createElement("div");
        choices.className = "choices" + (this.all.length > 2 ? " many" : "");
        // two side by side: Cancel first; more, one under the other: Cancel last
        choices.append(...(this.all.length > 2 ? [...others, cancel] : [cancel, ...others]).filter(Boolean).map(make));
        box.append(words, choices);
      } else {
        box.className = "menu";
        const choices = document.createElement("div");
        choices.append(...others.map(make));
        box.append(choices);
        if (cancel) {
          const last = document.createElement("div");
          last.append(make(cancel));
          box.append(last);
          this.over.addEventListener("click", (ev) => { if (ev.target === this.over) choose(cancel); });
        }
      }
      this.over.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && cancel) choose(cancel); });
      this.over.append(box);
      root.append(this.over);
      box.tabIndex = -1;  // the keyboard goes on from the question, with no button marked
      box.style.outline = "none";
      box.focus({ preventScroll: true });
    }
  }
  // What an app shares: here each thing can be saved by the browser.
  class UIActivityViewController extends UIViewController {
    "initWithActivityItems:applicationActivities:"(items) { this.items = O(items).items; return this; }
    present() {
      const box = document.createElement("div");
      box.className = "menu";
      const things = document.createElement("div");
      const about = document.createElement("p");
      about.textContent = "On an iPhone this is the share sheet. Here you can save:";
      things.append(about);
      this.items.forEach((thing, i) => {
        const a = document.createElement("a");
        const file = thing instanceof NSURL ? IOS_FILES.get(thing.path) : null;
        const image = thing instanceof UIImage ? thing.parts() : file && file.image;
        a.download = thing instanceof NSURL ? thing.path.split("/").pop() : image ? `photo-${i + 1}.jpg` : "text.txt";
        a.href = image ? image.url : URL.createObjectURL(new Blob([file ? file.bytes : thing instanceof NSString ? thing.s : ""]));
        a.textContent = a.download;
        things.append(a);
      });
      const last = document.createElement("div");
      last.append(button("cancel", "Close", () => this.leave()));
      box.append(things, last);
      this.over = document.createElement("div");
      this.over.className = "over dim";
      this.over.addEventListener("click", (ev) => { if (ev.target === this.over) this.leave(); });
      this.over.append(box);
      root.append(this.over);
    }
  }
  class UIImagePickerController extends UIViewController {
    "setDelegate:"(d) { this.delegate = O(d); }
    "setSourceType:"() {}
    present() {  // the browser's own way to choose a picture (the camera too, on a phone)
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.style.display = "none";
      root.append(input);
      const cancelled = () => { input.remove(); if (this.delegate) send(this.delegate, "imagePickerControllerDidCancel:", this); };
      input.addEventListener("cancel", cancelled);
      input.addEventListener("change", async () => {
        const file = input.files[0];
        if (!file) return cancelled();
        input.remove();
        const source = new Image();
        source.src = URL.createObjectURL(file);
        try {
          await source.decode();
        } catch (err) {
          say("This browser can't open that picture.");
          return cancelled();
        }
        const info = new NSDictionary();
        info.map.set("sUIImagePickerControllerOriginalImage", UIImage.of({ source, w: source.naturalWidth, h: source.naturalHeight }));
        if (this.delegate) send(this.delegate, "imagePickerController:didFinishPickingMediaWithInfo:", this, info);
      });
      input.click();
    }
  }

  const spoken = document.createElement("div");  // what a screen reader is told
  spoken.className = "spoken";
  spoken.setAttribute("aria-live", "polite");
  const say = (words) => { spoken.textContent = words; };

  add({ NSObject, NSString, NSMutableString: class extends NSString {}, NSData, NSNumber, NSValue, NSArray, NSMutableArray: class extends NSArray {}, NSDictionary,
        NSMutableDictionary: class extends NSDictionary {}, NSCache: class extends NSDictionary {}, NSIndexPath, NSMutableAttributedString, NSFileManager, NSURL, NSUUID,
        NSDate, NSTimer, NSBlockOperation, NSBundle, NSNotificationCenter, NSInvocation, NSLayoutAnchor, NSLayoutConstraint, UIColor, UIFont, UIImage,
        UIImageSymbolConfiguration, CALayer, UIView, UIStackView, UILabel, UIImageView, UIControl, UIButton, UIButtonConfiguration, UITextField, UISwitch,
        UISegmentedControl, UIRefreshControl, UIGestureRecognizer, UITapGestureRecognizer, UISwipeGestureRecognizer, UIScrollView, UITextView, UITableView,
        UITableViewCell, UIResponder, UINavigationItem, UIBarButtonItem, UITabBarItem, UIViewController, UINavigationController, UITabBarController, UIWindow,
        UIAlertAction, UIAlertController, UIActivityViewController, UIImagePickerController });
  // UIView's `superview` is a message as well as a field here: the program's comes through this
  const answers = (to, name) => (name === "superview" && to instanceof UIView ? "superview:" : name);

  const four = (at) => { const v = m.view(); return [0, 8, 16, 24].map((o) => v.getFloat64(Number(at) + o, true)); };
  const message = (to, s, args, f) => { const o = O(to); return sendRaw(o, answers(o, names.get(Number(s))), args, f); };
  const attached = (o) => (o.attached ||= new Map());

  return {
    // the program's side of okay.ios.objc
    okay_ios_send: (to, s, a, b, c, d) => idOf(message(to, s, [a, b, c, d])),
    okay_ios_send_mixed: (to, s, a, b, at) => idOf(message(to, s, [a, b, 0n, 0n], four(at))),
    okay_ios_send_float: (to, s, x, a) => { message(to, s, [a, 0n, 0n, 0n], [x, 0, 0, 0]); },
    okay_ios_send_super: (to, parent, s, a) => {
      const f = O(parent).js.prototype[names.get(Number(s))];
      return f ? idOf(f.ours ? f.call(O(to), a) : f.call(O(to), Number(a))) : 0n;
    },
    okay_ios_number: (to, s, a) => Number(message(to, s, [a, 0n, 0n, 0n])),
    objc_getClass: (name) => idOf(classes.get(cText(name))),
    sel_registerName: (name) => BigInt(selector(cText(name))),
    objc_allocateClassPair: (parent, name) => {
      const js = class extends O(parent).js {};
      return idOf(new ClassOf(cText(name), js));
    },
    objc_registerClassPair: (made) => { const c = O(made); classes.set(c.name, c); },
    class_addMethod: (made, s, code) => {
      const mine = selector(names.get(Number(s)));
      const f = function (...args) { return call(code, [idOf(this), BigInt(mine), ...args]); };
      f.ours = true;
      O(made).js.prototype[names.get(Number(s))] = f;
      return 1;
    },
    class_addProtocol: () => 1,
    objc_getProtocol: () => 0n,
    class_createInstance: (made, extra) => {
      const o = new (O(made).js)();
      o.extra = m.mapMemory(Number(extra) || 8);
      return idOf(o);
    },
    object_getIndexedIvars: (o) => Number(O(o).extra),
    objc_setAssociatedObject: (o, key, value) => {
      const owner = O(o);
      if (!owner) return;
      if (value === 0n) attached(owner).delete(Number(key));
      else attached(owner).set(Number(key), O(value));
    },
    objc_getAssociatedObject: (o, key) => { const owner = O(o); return owner ? idOf(attached(owner).get(Number(key))) : 0n; },
    objc_retain: (o) => { const x = O(o); if (x) x.held = (x.held || 0) + 1; return o; },
    objc_release: (o) => { const x = O(o); if (x && x.held) x.held--; },
    objc_autorelease: (o) => o,
    objc_autoreleasePoolPush: () => 0n,
    objc_autoreleasePoolPop: () => {},
    dlsym: () => 0n,
    // C functions of UIKit and Foundation
    UIApplicationMain: () => {
      const style = document.createElement("style");
      style.textContent = IOS_STYLE;
      document.head.append(style);
      document.body.classList.add("okios-page");
      root.className = "okios";
      root.id = "okay-app";
      root.okayFiles = IOS_FILES;  // for a test of the app
      setLook(root, 0);
      document.body.append(root);
      if (window.visualViewport) {  // the keyboard of a phone takes its part of the page
        const fit = () => { document.body.style.height = window.visualViewport.height + "px"; window.scrollTo(0, 0); };
        window.visualViewport.addEventListener("resize", fit);
      }
      const away = () => NSNotificationCenter["defaultCenter"]().post("UIApplicationWillResignActiveNotification", null);
      document.addEventListener("visibilitychange", () => { if (document.hidden) away(); });
      window.addEventListener("pagehide", away);
      const scene = classes.get("OkayScene");
      send(new scene.js(), "scene:willConnectToSession:options:", new Kept({}), 0, 0);
      throw m.running();
    },
    UIImageJPEGRepresentation: (image, quality) => { const i = O(image); return i ? idOf(new NSData(null, i.parts(quality))) : 0n; },
    UIGraphicsBeginImageContextWithOptions: (w, h) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      canvases.push(c.getContext("2d"));
    },
    UIGraphicsGetImageFromCurrentImageContext: () => {
      const c = canvases[canvases.length - 1].canvas;
      return idOf(UIImage.of({ source: c, w: c.width, h: c.height }));
    },
    UIGraphicsEndImageContext: () => { canvases.pop(); },
    UIRectFill: (x, y, w, h) => { const c = canvases[canvases.length - 1]; c.fillStyle = fillStyle; c.fillRect(x, y, w, h); },
    UIAccessibilityPostNotification: (kind, about) => { const words = S(about); if (words) say(words); },
    NSSearchPathForDirectoriesInDomains: () => idOf(new NSArray([new NSString("/Documents")])),
    NSTemporaryDirectory: () => idOf("/tmp/"),
  };
}

// The program ended by itself (a panic, or exit): said on the page, since an app has no other way to show it.
function iosEnded(code, words) {
  const root = document.getElementById("okay-app") || document.body;
  const box = document.createElement("div");
  box.className = "stopped";
  const title = document.createElement("b"), text = document.createElement("pre");
  title.textContent = `The app stopped (exit code ${code}).`;
  text.textContent = words;
  box.append(title, text);
  root.append(box);
}
