import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatClock,
  formatCountdown,
  formatHijriDate,
  getActiveAnnouncement,
  getActiveIqomah,
  getCurrentPrayer,
  getNextPrayer,
} from '../src/utils/signageTime.js';

const today = {
  subuh: { key: 'subuh', name: 'Subuh', time: '04:30' },
  syuruq: { key: 'syuruq', name: 'Syuruq', time: '05:45' },
  dzuhur: { key: 'dzuhur', name: 'Dzuhur', time: '12:00' },
  ashar: { key: 'ashar', name: 'Ashar', time: '15:15' },
  maghrib: { key: 'maghrib', name: 'Maghrib', time: '18:00' },
  isya: { key: 'isya', name: 'Isya', time: '19:15' },
};

test('next prayer skips Syuruq and selects the next obligatory prayer', () => {
  const now = new Date(2026, 11, 30, 5, 0);

  assert.equal(getNextPrayer(now, today, null).key, 'dzuhur');
});

test('after Isya, next prayer is tomorrow morning Subuh', () => {
  const now = new Date(2026, 11, 30, 20, 0);
  const tomorrow = { subuh: { key: 'subuh', name: 'Subuh', time: '04:31' } };

  const nextPrayer = getNextPrayer(now, today, tomorrow);

  assert.equal(nextPrayer.key, 'subuh');
  assert.equal(nextPrayer.target.getDate(), 31);
  assert.equal(nextPrayer.target.getHours(), 4);
});

test('does not invent a countdown when today schedule is unavailable', () => {
  const now = new Date(2026, 11, 30, 20, 0);
  const tomorrow = { subuh: { key: 'subuh', name: 'Subuh', time: '04:31' } };

  assert.equal(getNextPrayer(now, null, tomorrow), null);
});

test('countdown formats remaining time as HH:MM:SS', () => {
  const now = new Date(2026, 11, 30, 10, 0, 0);
  const target = new Date(2026, 11, 30, 11, 2, 3);

  assert.equal(formatCountdown(now, target), '01:02:03');
  assert.equal(formatCountdown(target, now), '00:00:00');
});

test('clock always uses HH:MM:SS separators', () => {
  assert.equal(formatClock(new Date(2026, 11, 30, 1, 2, 3)), '01:02:03');
});

test('Hijri date uses a consistent Umm al-Qura calendar conversion', () => {
  assert.equal(formatHijriDate(new Date(2027, 0, 2, 12)), '24 Rajab 1448 H');
});

test('iqomah countdown is active only within the configured prayer delay', () => {
  const delays = [{ nama: 'Maghrib', jeda_solat: '00:10:00' }];

  const active = getActiveIqomah(new Date(2026, 11, 30, 18, 5), today, delays);
  const expired = getActiveIqomah(new Date(2026, 11, 30, 18, 10), today, delays);

  assert.equal(active.key, 'maghrib');
  assert.equal(active.target.getMinutes(), 10);
  assert.equal(expired, null);
});

test('current prayer is the latest prayer whose time has passed', () => {
  assert.equal(getCurrentPrayer(new Date(2026, 11, 30, 3, 59), today), null);
  assert.equal(getCurrentPrayer(new Date(2026, 11, 30, 4, 30), today), 'subuh');
  assert.equal(getCurrentPrayer(new Date(2026, 11, 30, 12, 0), today), 'dzuhur');
  assert.equal(getCurrentPrayer(new Date(2026, 11, 30, 15, 14), today), 'dzuhur');
  assert.equal(getCurrentPrayer(new Date(2026, 11, 30, 15, 15), today), 'ashar');
  assert.equal(getCurrentPrayer(new Date(2026, 11, 30, 21, 0), today), 'isya');
  assert.equal(getCurrentPrayer(new Date(2026, 11, 30, 21, 0), null), null);
});

test('invalid iqomah duration does not start a countdown', () => {
  const delays = [{ nama: 'Maghrib', jeda_solat: 'ten minutes' }];

  assert.equal(getActiveIqomah(new Date(2026, 11, 30, 18, 5), today, delays), null);
});

test('dzuhur iqomah countdown is disabled on Friday only', () => {
  const delays = [{ nama: 'Dzuhur', jeda_solat: '00:10:00' }];

  // 2026-12-30 is Wednesday, 2027-01-01 is Friday
  const wednesday = getActiveIqomah(new Date(2026, 11, 30, 12, 5), today, delays);
  const friday = getActiveIqomah(new Date(2027, 0, 1, 12, 5), today, delays);

  assert.equal(wednesday?.key, 'dzuhur');
  assert.equal(friday, null);
});

test('Friday still runs iqomah countdown for non-dzuhur prayers', () => {
  const delays = [{ nama: 'Ashar', jeda_solat: '00:10:00' }];

  const fridayAshar = getActiveIqomah(new Date(2027, 0, 1, 15, 20), today, delays);

  assert.equal(fridayAshar?.key, 'ashar');
});

test('announcement appears for 15 minutes after iqomah countdown ends', () => {
  const delays = [{ nama: 'Maghrib', jeda_solat: '00:10:00' }];
  // Maghrib 18:00 + iqomah 10 menit => pengumuman 18:10 s.d. 18:25
  const early = getActiveAnnouncement(new Date(2026, 11, 30, 18, 9, 59), today, delays);
  const active = getActiveAnnouncement(new Date(2026, 11, 30, 18, 10), today, delays);
  const middle = getActiveAnnouncement(new Date(2026, 11, 30, 18, 24, 59), today, delays);
  const expired = getActiveAnnouncement(new Date(2026, 11, 30, 18, 25), today, delays);

  assert.equal(early, null);
  assert.equal(active.key, 'maghrib');
  assert.equal(active.title, 'Waktu sholat telah tiba');
  assert.equal(active.target.getMinutes(), 25);
  assert.equal(middle.key, 'maghrib');
  assert.equal(expired, null);
});

test('prayer announcement returns to the main screen after the configured duration', () => {
  const delays = [{ nama: 'Maghrib', jeda_solat: '00:10:00' }];
  const active = getActiveAnnouncement(
    new Date(2026, 11, 30, 18, 14, 59),
    today,
    delays,
    5,
  );
  const expired = getActiveAnnouncement(
    new Date(2026, 11, 30, 18, 15),
    today,
    delays,
    5,
  );

  assert.equal(active?.target.getMinutes(), 15);
  assert.equal(expired, null);
});

test('announcement does not appear if iqomah delay is not configured', () => {
  const delays = [];

  assert.equal(getActiveAnnouncement(new Date(2026, 11, 30, 18, 12), today, delays), null);
});

test('Friday dzuhur shows khutbah announcement for 30 minutes without iqomah', () => {
  const delays = [{ nama: 'Dzuhur', jeda_solat: '00:10:00' }];
  const fridaySchedule = {
    ...today,
    dzuhur: { key: 'dzuhur', name: 'Dzuhur', time: '12:00' },
  };

  const before = getActiveAnnouncement(new Date(2027, 0, 1, 11, 59, 59), fridaySchedule, delays);
  const active = getActiveAnnouncement(new Date(2027, 0, 1, 12, 0), fridaySchedule, delays);
  const nearEnd = getActiveAnnouncement(new Date(2027, 0, 1, 12, 29, 59), fridaySchedule, delays);
  const expired = getActiveAnnouncement(new Date(2027, 0, 1, 12, 30), fridaySchedule, delays);
  const iqomah = getActiveIqomah(new Date(2027, 0, 1, 12, 5), fridaySchedule, delays);

  assert.equal(before, null);
  assert.equal(active.key, 'dzuhur');
  assert.equal(active.variant, 'jumat');
  assert.equal(active.title, 'Dengarkan khutbah dan laksanakan sholat jumat');
  assert.equal(active.target.getMinutes(), 30);
  assert.equal(nearEnd.key, 'dzuhur');
  assert.equal(expired, null);
  assert.equal(iqomah, null);
});

test('non-Friday dzuhur still requires iqomah delay before announcement', () => {
  const delays = [{ nama: 'Dzuhur', jeda_solat: '00:10:00' }];

  const announcement = getActiveAnnouncement(new Date(2026, 11, 30, 12, 15), today, delays);

  assert.equal(announcement?.key, 'dzuhur');
  assert.equal(announcement?.variant, 'prayer');
});
