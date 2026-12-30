import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteMasjidRecord, saveMasjidRecord } from '../src/services/masjidData.js';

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
