import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deleteMasjidRecord,
  fetchMasjidAdminData,
  saveMasjidRecord,
} from '../src/services/masjidData.js';

test('admin data includes the current iqamah wording record', async () => {
  const wording = {
    id: 'wording-id',
    wording: 'Silakan berdoa.',
    wording_tiba_waktu_solat: 'Sholat segera dimulai.',
    durasi_tiba_waktu_solat_menit: 8,
  };
  const rows = {
    masjid_settings: [],
    masjid_pengurus: [],
    masjid_kas_summary: [],
    masjid_jedawaktu: [],
    masjid_jedaiqamah: [wording],
  };
  const client = {
    from(table) {
      const query = {
        select: () => query,
        order: () => query,
        limit: () => query,
        eq: () => query,
        then(resolve) {
          resolve({ data: rows[table], error: null });
        },
      };
      return query;
    },
  };

  const data = await fetchMasjidAdminData(client);

  assert.deepEqual(data.jedaIqamah, wording);
});

test('admin data writes reject tables outside the masjid namespace', async () => {
  const client = {
    from() {
      assert.fail('A disallowed table must be rejected before contacting Supabase.');
    },
  };

  await assert.rejects(
    saveMasjidRecord(client, 'users', { name: 'Not allowed' }),
    /tidak termasuk data masjid/,
  );
  await assert.rejects(
    deleteMasjidRecord(client, 'storage.objects', 'id'),
    /Penghapusan .* tidak diizinkan/,
  );
});
