import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeHadithPayload } from '../src/services/dailyHadith.js';

test('normalizes the MyQuran random hadith response for the signage card', () => {
  const hadith = normalizeHadithPayload({
    status: true,
    info: { perawi: { name: 'Abu Dawud' } },
    data: { number: 12, arab: 'نص الحديث', id: 'Terjemahan hadis.' },
  });

  assert.deepEqual(hadith, {
    number: 12,
    arab: 'نص الحديث',
    translation: 'Terjemahan hadis.',
    source: 'Abu Dawud',
  });
});

test('rejects an unsuccessful or incomplete MyQuran response', () => {
  assert.throws(
    () => normalizeHadithPayload({ status: false, data: {} }),
    /Format hadis/,
  );
});
