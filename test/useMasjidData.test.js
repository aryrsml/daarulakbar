import assert from 'node:assert/strict';
import test from 'node:test';
import { createRenderer } from 'vue';
import { useMasjidData } from '../src/composables/useMasjidData.js';

const noop = () => {};
const createNode = () => ({ children: [], parent: null });

// Renderer minimal tanpa DOM agar hook lifecycle Vue (onMounted/onUnmounted) berjalan.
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
  const timers = new Map();
  const listeners = new Map();
  let nextId = 0;
  return {
    setInterval(fn, ms) {
      nextId += 1;
      timers.set(nextId, { fn, ms });
      return nextId;
    },
    clearInterval(id) {
      timers.delete(id);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    runInterval(ms) {
      [...timers.values()].filter((timer) => timer.ms === ms).forEach((timer) => timer.fn());
    },
    dispatch(type) {
      [...(listeners.get(type) ?? [])].forEach((fn) => fn({ type }));
    },
    timers,
    listeners,
  };
}

const initialRows = {
  masjid_settings: [{ nama_masjid: 'Masjid Uji' }],
  masjid_pengurus: [{ nama: 'Umar' }],
  masjid_kas_summary: [{ saldo_akhir: 1000 }],
  masjid_jedawaktu: [],
  masjid_jedaiqamah: [{
    wording: 'Silakan berdoa sebelum iqamah.',
    wording_tiba_waktu_solat: 'Waktu sholat tiba, silakan bersiap.',
    durasi_tiba_waktu_solat_menit: 7,
  }],
};

function createFakeClient() {
  const pending = [];
  const client = {
    rows: initialRows,
    error: null,
    pending,
    queryCount: 0,
    channels: [],
    removedChannels: [],
    paused: false,
    channel(topic) {
      const changes = [];
      let statusHandler = null;
      const channel = {
        topic,
        on(type, filter, callback) {
          changes.push(callback);
          return channel;
        },
        subscribe(callback) {
          statusHandler = callback;
          return channel;
        },
        // Satu perubahan pada satu tabel hanya memicu listener tabel tersebut.
        emitChange(tableIndex = 0) {
          changes[tableIndex]({});
        },
        emitStatus(status) {
          if (statusHandler) statusHandler(status);
        },
      };
      client.channels.push(channel);
      return channel;
    },
    removeChannel(channel) {
      client.removedChannels.push(channel);
      return Promise.resolve('ok');
    },
    from(table) {
      client.queryCount += 1;
      const query = {
        select: () => query,
        order: () => query,
        limit: () => query,
        eq: () => query,
        then(resolve) {
          const respond = () => resolve({ data: client.rows[table] ?? [], error: client.error });
          if (client.paused) pending.push(respond);
          else respond();
        },
      };
      return query;
    },
  };
  return client;
}

const withRows = (settings) => ({ ...initialRows, masjid_settings: settings });

// Beri kesempatan response yang tertunda selesai sebelum asersi dilakukan.
const settle = () => new Promise((resolve) => setImmediate(resolve));

async function setupTest(t, { client = createFakeClient(), configError = '', now } = {}) {
  const fakeWindow = createFakeWindow();
  globalThis.window = fakeWindow;
  t.after(() => {
    delete globalThis.window;
  });
  if (now) t.mock.timers.enable({ apis: ['Date'], now });
  const masjid = mountComposable(() => useMasjidData(client, configError));
  await settle();
  return { masjid, client, fakeWindow };
}

test('data loads on mount and refreshes when a masjid table changes', async (t) => {
  const { masjid, client } = await setupTest(t);

  assert.equal(client.queryCount, 5);
  assert.equal(masjid.data.value.settings.nama_masjid, 'Masjid Uji');
  assert.equal(masjid.data.value.jedaIqamah, 'Silakan berdoa sebelum iqamah.');
  assert.equal(
    masjid.data.value.wordingTibaWaktuSolat,
    'Waktu sholat tiba, silakan bersiap.',
  );
  assert.equal(masjid.data.value.durasiTibaWaktuSolatMenit, 7);
  assert.equal(masjid.error.value, '');
  assert.equal(client.channels.length, 1);

  client.rows = withRows([{ nama_masjid: 'Masjid Baru' }]);
  client.channels[0].emitChange();
  await settle();

  assert.equal(client.queryCount, 10);
  assert.equal(masjid.data.value.settings.nama_masjid, 'Masjid Baru');
});

test('a recovered realtime subscription refreshes data, the first subscription does not', async (t) => {
  const { masjid, client } = await setupTest(t);

  client.channels[0].emitStatus('SUBSCRIBED');
  await settle();
  assert.equal(client.queryCount, 5);

  client.rows = withRows([{ nama_masjid: 'Terlewat Saat Putus' }]);
  client.channels[0].emitStatus('CHANNEL_ERROR');
  await settle();
  assert.equal(client.queryCount, 5);
  assert.equal(masjid.data.value.settings.nama_masjid, 'Masjid Uji');

  client.channels[0].emitStatus('SUBSCRIBED');
  await settle();
  assert.equal(client.queryCount, 10);
  assert.equal(masjid.data.value.settings.nama_masjid, 'Terlewat Saat Putus');
});

test('fallback refresh runs every 20 minutes, on reconnect, and on a date change', async (t) => {
  const { masjid, client, fakeWindow } = await setupTest(t, {
    now: new Date(2026, 11, 31, 12, 0),
  });
  const name = () => masjid.data.value.settings.nama_masjid;

  client.rows = withRows([{ nama_masjid: 'Interval' }]);
  fakeWindow.runInterval(20 * 60 * 1000);
  await settle();
  assert.equal(name(), 'Interval');

  client.rows = withRows([{ nama_masjid: 'Online' }]);
  fakeWindow.dispatch('online');
  await settle();
  assert.equal(name(), 'Online');
  const queriesBeforeDateChecks = client.queryCount;

  t.mock.timers.setTime(new Date(2026, 11, 31, 23, 59).getTime());
  client.rows = withRows([{ nama_masjid: 'Masih Hari Ini' }]);
  fakeWindow.runInterval(60 * 1000);
  await settle();
  assert.equal(client.queryCount, queriesBeforeDateChecks);
  assert.equal(name(), 'Online');

  t.mock.timers.setTime(new Date(2027, 0, 1, 0, 0).getTime());
  client.rows = withRows([{ nama_masjid: 'Tahun Baru' }]);
  fakeWindow.runInterval(60 * 1000);
  await settle();
  assert.equal(client.queryCount, queriesBeforeDateChecks + 5);
  assert.equal(name(), 'Tahun Baru');
});

test('an initial load that failed is retried by the date check until data arrives', async (t) => {
  const client = createFakeClient();
  client.error = new Error('Belum tersambung');
  const { masjid, fakeWindow } = await setupTest(t, { client });
  assert.equal(masjid.data.value.settings, null);

  client.error = null;
  fakeWindow.runInterval(60 * 1000);
  await settle();

  assert.equal(masjid.data.value.settings.nama_masjid, 'Masjid Uji');
  assert.equal(masjid.error.value, '');
});

test('a slow stale response never overwrites newer data', async (t) => {
  const { masjid, client } = await setupTest(t);
  client.paused = true;

  masjid.refresh();
  await settle();
  const staleRequests = client.pending.splice(0);
  assert.equal(staleRequests.length, 5);

  client.rows = withRows([{ nama_masjid: 'Terbaru' }]);
  masjid.refresh();
  await settle();
  const latestRequests = client.pending.splice(0);
  assert.equal(latestRequests.length, 5);

  latestRequests.forEach((respond) => respond());
  await settle();
  assert.equal(masjid.data.value.settings.nama_masjid, 'Terbaru');

  client.rows = withRows([{ nama_masjid: 'Usang' }]);
  staleRequests.forEach((respond) => respond());
  await settle();
  assert.equal(masjid.data.value.settings.nama_masjid, 'Terbaru');
  assert.equal(masjid.loading.value, false);
});

test('a failed refresh keeps the last data and reports the error', async (t) => {
  const { masjid, client, fakeWindow } = await setupTest(t);

  client.error = new Error('Wi-Fi lemah');
  fakeWindow.runInterval(20 * 60 * 1000);
  await settle();

  assert.equal(masjid.data.value.settings.nama_masjid, 'Masjid Uji');
  assert.equal(masjid.error.value, 'Gagal memuat data Supabase: Wi-Fi lemah');

  client.error = null;
  fakeWindow.dispatch('online');
  await settle();
  assert.equal(masjid.error.value, '');
});

test('a failed date-change refresh is retried by the next date check until it succeeds', async (t) => {
  const { masjid, client, fakeWindow } = await setupTest(t, {
    now: new Date(2026, 11, 31, 12, 0),
  });
  const loadedQueries = client.queryCount;

  t.mock.timers.setTime(new Date(2027, 0, 1, 0, 0).getTime());
  client.error = new Error('Wi-Fi lemah');
  fakeWindow.runInterval(60 * 1000);
  await settle();
  assert.equal(client.queryCount, loadedQueries + 5);
  assert.equal(masjid.error.value, 'Gagal memuat data Supabase: Wi-Fi lemah');

  client.error = null;
  fakeWindow.runInterval(60 * 1000);
  await settle();
  assert.equal(client.queryCount, loadedQueries + 10);
  assert.equal(masjid.error.value, '');

  fakeWindow.runInterval(60 * 1000);
  await settle();
  assert.equal(client.queryCount, loadedQueries + 10);
});

test('unmount removes the realtime channel, timers, and the online listener', async (t) => {
  const { masjid, client, fakeWindow } = await setupTest(t);
  assert.equal(fakeWindow.timers.size, 2);
  assert.equal(fakeWindow.listeners.get('online')?.size, 1);

  masjid.unmount();

  assert.equal(fakeWindow.timers.size, 0);
  assert.equal(fakeWindow.listeners.get('online')?.size ?? 0, 0);
  assert.equal(client.removedChannels.length, 1);
  assert.equal(client.removedChannels[0], client.channels[0]);
});

test('without a Supabase client it reports the config error and does nothing else', async (t) => {
  const { masjid, fakeWindow } = await setupTest(t, {
    client: null,
    configError: 'Supabase belum dikonfigurasi',
  });

  assert.equal(masjid.data.value.settings, null);
  assert.equal(masjid.error.value, 'Supabase belum dikonfigurasi');

  fakeWindow.runInterval(20 * 60 * 1000);
  fakeWindow.runInterval(60 * 1000);
  fakeWindow.dispatch('online');
  await settle();

  assert.equal(masjid.error.value, 'Supabase belum dikonfigurasi');
  assert.equal(masjid.loading.value, false);
});
