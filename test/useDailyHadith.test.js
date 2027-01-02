import assert from 'node:assert/strict';
import test from 'node:test';
import { createRenderer, ref } from 'vue';
import { useDailyHadith } from '../src/composables/useDailyHadith.js';

const noop = () => {};
const createNode = () => ({ children: [], parent: null });
const renderer = createRenderer({
  createElement: createNode,
  createText: createNode,
  createComment: createNode,
  insert: noop,
  remove: noop,
  setText: noop,
  setElementText: noop,
  parentNode: (node) => node.parent,
  nextSibling: () => null,
  patchProp: noop,
});

function mountComposable(setup) {
  let result;
  const app = renderer.createApp({
    setup: () => {
      result = setup();
      return () => null;
    },
  });
  app.config.warnHandler = noop;
  app.mount(createNode());
  return { ...result, unmount: () => app.unmount() };
}

function createFakeWindow() {
  const listeners = new Map();
  return {
    setInterval: () => 1,
    clearInterval: noop,
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(callback);
    },
    removeEventListener(type, callback) {
      listeners.get(type)?.delete(callback);
    },
    dispatch(type) {
      [...(listeners.get(type) ?? [])].forEach((callback) => callback({ type }));
    },
  };
}

function hadithResponse(number) {
  return {
    ok: true,
    json: async () => ({
      status: true,
      info: { perawi: { name: 'Perawi' } },
      data: { number, arab: `Arab ${number}`, id: `Terjemahan ${number}` },
    }),
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('loads a new random hadith for each prayer period and keeps fallback offline', async (t) => {
  const storage = new Map();
  const originalFetch = globalThis.fetch;
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  globalThis.window = createFakeWindow();
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    if (fetchCount === 2) throw new Error('offline');
    return hadithResponse(fetchCount === 1 ? 1 : 2);
  };
  t.after(() => {
    delete globalThis.localStorage;
    delete globalThis.window;
    globalThis.fetch = originalFetch;
  });

  const period = ref('subuh');
  const dailyHadith = mountComposable(() => useDailyHadith(period));
  await settle();
  assert.equal(dailyHadith.hadith.value.number, 1);

  period.value = 'dzuhur';
  await settle();
  assert.equal(fetchCount, 2);
  assert.equal(dailyHadith.hadith.value.number, 1);
  assert.match(dailyHadith.error.value, /fallback/);

  globalThis.window.dispatch('online');
  await settle();
  assert.equal(fetchCount, 3);
  assert.equal(dailyHadith.hadith.value.number, 2);

  const cached = JSON.parse(storage.get('masjid_hadis_cache'));
  assert.equal(cached.hadiths.subuh.number, 1);
  assert.equal(cached.hadiths.dzuhur.number, 2);
  dailyHadith.unmount();
});
