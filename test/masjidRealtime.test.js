import assert from 'node:assert/strict';
import test from 'node:test';
import { createResubscribeHandler, subscribeToMasjidChanges } from '../src/services/masjidRealtime.js';

const masjidTables = [
  'masjid_settings',
  'masjid_pengurus',
  'masjid_kas_summary',
  'masjid_jedawaktu',
  'masjid_jedaiqamah',
];

function createFakeClient() {
  const channels = [];
  const removed = [];
  const client = {
    channels,
    removed,
    channel(topic) {
      const bindings = [];
      let statusHandler = null;
      const channel = {
        topic,
        bindings,
        on(type, filter, callback) {
          bindings.push({ type, filter, callback });
          return channel;
        },
        subscribe(callback) {
          statusHandler = callback;
          return channel;
        },
        emitChange(payload) {
          bindings.forEach(({ callback }) => callback(payload));
        },
        emitStatus(status) {
          if (statusHandler) statusHandler(status);
        },
      };
      channels.push(channel);
      return channel;
    },
    removeChannel(channel) {
      removed.push(channel);
      return Promise.resolve('ok');
    },
  };
  return client;
}

test('realtime listens to each masjid table only, never the whole schema', () => {
  const client = createFakeClient();
  subscribeToMasjidChanges(client, () => {}, () => {});

  assert.equal(client.channels.length, 1);
  const { bindings } = client.channels[0];
  assert.deepEqual(
    bindings.map(({ filter }) => filter),
    masjidTables.map((table) => ({ event: '*', schema: 'public', table })),
  );
  assert.ok(bindings.every(({ type }) => type === 'postgres_changes'));
});

test('a change on any masjid table calls the refresh handler with the payload', () => {
  const client = createFakeClient();
  const changes = [];
  subscribeToMasjidChanges(client, (payload) => changes.push(payload), () => {});

  const payload = { eventType: 'UPDATE', table: 'masjid_settings' };
  client.channels[0].bindings[2].callback(payload);

  assert.deepEqual(changes, [payload]);
});

test('each subscription gets its own channel topic', () => {
  const client = createFakeClient();
  subscribeToMasjidChanges(client, () => {}, () => {});
  subscribeToMasjidChanges(client, () => {}, () => {});

  assert.equal(client.channels.length, 2);
  assert.notEqual(client.channels[0].topic, client.channels[1].topic);
});

test('realtime is skipped when there is no Supabase client', () => {
  assert.equal(subscribeToMasjidChanges(null, () => {}, () => {}), null);
});

test('a recovered realtime subscription triggers a refresh, the first one does not', () => {
  const refreshes = [];
  const handleStatus = createResubscribeHandler(() => refreshes.push(true));

  handleStatus('SUBSCRIBED');
  handleStatus('SUBSCRIBED');
  assert.equal(refreshes.length, 0);

  handleStatus('CHANNEL_ERROR');
  handleStatus('TIMED_OUT');
  handleStatus('SUBSCRIBED');
  assert.equal(refreshes.length, 1);

  handleStatus('SUBSCRIBED');
  assert.equal(refreshes.length, 1);

  handleStatus('CHANNEL_ERROR');
  handleStatus('SUBSCRIBED');
  assert.equal(refreshes.length, 2);
});
