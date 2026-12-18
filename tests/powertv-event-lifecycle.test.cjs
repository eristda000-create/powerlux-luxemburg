const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Dependency-free contract tests against the actual executive layer. The DOM
// double checks placement and transitions; a real browser is still required.
const source = fs.readFileSync(process.env.POWERTV_EXECUTIVE_SOURCE || path.join(__dirname, '../powertv/ptv-executive.js'), 'utf8');
const start = Date.parse('2026-09-12T11:45:00Z');

function fixture(now) {
  const frames = [];
  const siblings = [];
  const classes = new Set();
  const parent = { tagName: 'MAIN' };
  let onInterval;
  let onMutation;
  let mutations = 0;
  let labelWrites = 0;
  const label = { value: '' };
  Object.defineProperty(label, 'textContent', { get: () => label.value, set: v => { label.value = v; labelWrites++; } });
  const remove = node => { const i = siblings.indexOf(node); if (i !== -1) siblings.splice(i, 1); };
  function element(tag = 'section') {
    const node = { tagName: tag.toUpperCase(), dataset: {}, attributes: {}, parentElement: parent, innerHTML: '', classList: {
      toggle(name, enabled) { enabled ? classes.add(name) : classes.delete(name); }
    }, setAttribute(name, val) { this.attributes[name] = val; },
    insertAdjacentElement(position, target) {
      remove(target);
      const i = siblings.indexOf(this);
      assert.notEqual(i, -1);
      siblings.splice(position === 'beforebegin' ? i : i + 1, 0, target);
      mutations++;
    }, replaceWith(target) {
      const i = siblings.indexOf(this);
      assert.notEqual(i, -1);
      siblings[i] = target;
      mutations++;
    }};
    Object.defineProperties(node, {
      nextElementSibling: { get: () => siblings[siblings.indexOf(node) + 1] },
      previousElementSibling: { get: () => siblings[siblings.indexOf(node) - 1] }
    });
    return node;
  }
  const replay = element();
  replay.id = 'real-replays';
  siblings.push(replay);
  const heading = { textContent: 'Sportvideos & Wettk\u00e4mpfe', closest: () => replay };
  const img = { src: '/associate-acs.png', writes: 0, getAttribute() { return this.src; }, setAttribute(_, value) { this.src = value; this.writes++; } };
  const imgset = { src: '/powertv-logo.jpg 1x, https://example.com/other.jpg 2x', writes: 0, getAttribute() { return this.src; }, setAttribute(_, value) { this.src = value; this.writes++; } };
  const document = { body: {}, documentElement: {}, images: [], createElement: element,
    getElementById: id => siblings.find(node => node.id === id),
    querySelectorAll(selector) {
      if (selector === 'h1,h2,h3,div,span') return [heading];
      if (selector === 'img[src]') return [img];
      if (selector === 'source[srcset],img[srcset]') return [imgset];
      if (selector === '[data-ptv-countdown]') return siblings.some(node => node.dataset.ptvMode === 'upcoming') ? [label] : [];
      return [];
    }
  };
  const clock = { now };
  class ClockDate extends Date { static now() { return clock.now; } }
  const context = { Date: ClockDate, Intl, document, requestAnimationFrame: cb => frames.push(cb), MutationObserver: class { constructor(cb) { onMutation = cb; } observe() {} }, setInterval(cb) { onInterval = cb; } };
  vm.runInNewContext(source, context, { filename: 'ptv-executive.js' });
  function flush() { while (frames.length) frames.shift()(); }
  flush();
  return { root: () => document.getElementById('ptv-command-center'), siblings, classes, label, clock, img, imgset, interval: () => onInterval(), mutate: () => { onMutation(); flush(); }, labelWrites: () => labelWrites, mutations: () => mutations };
}

test('future event is upcoming and placed before the replay catalogue', () => {
  const f = fixture(start - 90 * 60000);
  assert.equal(f.root().dataset.ptvMode, 'upcoming');
  assert.equal(f.label.value, '1h 30m');
  assert.equal(f.siblings[0].id, 'ptv-command-center');
  assert.equal(f.classes.has('ptv-legacy-replay'), true);
});

test('at the scheduled start there is no fabricated LIVE status', () => {
  const f = fixture(start);
  assert.equal(f.root().dataset.ptvMode, 'archive');
  assert.match(f.root().innerHTML, /ARCHIVE/);
  assert.match(f.root().innerHTML, /No current live broadcast is confirmed/);
  assert.doesNotMatch(f.root().innerHTML, /\bLIVE\b/);
});

test('past event is after the actual replay catalogue', () => {
  const f = fixture(Date.parse('2026-12-18T20:00:00Z'));
  assert.deepEqual(f.siblings.map(n => n.id), ['real-replays', 'ptv-command-center']);
  assert.equal(f.classes.has('ptv-legacy-replay'), false);
});

test('start boundary changes mode and order once, without duplicates', () => {
  const f = fixture(start - 1);
  const before = f.root();
  f.clock.now = start;
  f.interval();
  assert.notEqual(f.root(), before);
  assert.equal(f.root().dataset.ptvMode, 'archive');
  assert.equal(f.siblings.filter(n => n.id === 'ptv-command-center').length, 1);
  const mutations = f.mutations();
  f.interval(); f.mutate();
  assert.equal(f.mutations(), mutations);
});

test('invalid clock fails closed, not live', () => {
  assert.equal(fixture(NaN).root().dataset.ptvMode, 'archive');
});

test('event extension does not create eager third-party media embeds', () => {
  for (const now of [start - 1, start, start + 1]) {
    const html = fixture(now).root().innerHTML;
    assert.doesNotMatch(html, /<(iframe|video|script|img)\b/i);
    assert.doesNotMatch(html, /\bsrc\s*=/i);
    for (const a of html.matchAll(/<a\b[^>]*>/gi)) {
      assert.match(a[0], /href="https:\/\//);
      assert.match(a[0], /rel="noopener noreferrer"/);
    }
  }
});

test('unchanged countdown and legacy image rewrites are idempotent', () => {
  const f = fixture(start - 90 * 60000);
  const writes = f.labelWrites();
  f.interval(); f.mutate();
  assert.equal(f.labelWrites(), writes);
  assert.equal(f.img.writes, 1);
  assert.equal(f.imgset.writes, 1);
  assert.match(f.img.src, /cdn\.jsdelivr\.net\/.*\/associate-acs\.png$/);
  assert.match(f.imgset.src, /https:\/\/example\.com\/other\.jpg 2x$/);
});
