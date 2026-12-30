import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import test from 'node:test';
import { isPublicSupabaseKey } from '../src/lib/publicSupabaseKey.js';

function fakeJwt(role) {
  return `header.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.signature`;
}

test('accepts a Supabase publishable key or legacy anon JWT only', () => {
  assert.equal(isPublicSupabaseKey('sb_publishable_example123'), true);
  assert.equal(isPublicSupabaseKey(fakeJwt('anon')), true);
  assert.equal(isPublicSupabaseKey(fakeJwt('service_role')), false);
});

test('rejects secret and malformed keys', () => {
  assert.equal(isPublicSupabaseKey('sb_secret_example123'), false);
  assert.equal(isPublicSupabaseKey('not-a-jwt'), false);
});
