import moment from 'moment-hijri';

export const prayerOrder = [
  { key: 'subuh', name: 'Subuh' },
  { key: 'syuruq', name: 'Syuruq' },
  { key: 'dzuhur', name: 'Dzuhur' },
  { key: 'ashar', name: 'Ashar' },
  { key: 'maghrib', name: 'Maghrib' },
  { key: 'isya', name: 'Isya' },
];

const countedPrayerKeys = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];
const hijriMonths = [
  'Muharam',
  'Safar',
  'Rabiulawal',
  'Rabiulakhir',
  'Jumadilawal',
  'Jumadilakhir',
  'Rajab',
  'Syakban',
  'Ramadan',
  'Syawal',
  'Zulkaidah',
  'Zulhijah',
];
const iqomahPrayerAliases = {
  subuh: ['subuh', 'shubuh', 'fajr'],
  dzuhur: ['dzuhur', 'zuhur', 'dhuhr'],
  ashar: ['ashar', 'asr'],
  maghrib: ['maghrib'],
  isya: ['isya', 'isha'],
};

export function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatClock(date) {
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

export function formatGregorianDate(date) {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatHijriDate(date) {
  const hijriDate = moment(date);
  if (!hijriDate.isValid()) return 'Invalid Date';

  return `${hijriDate.iDate()} ${hijriMonths[hijriDate.iMonth()]} ${hijriDate.iYear()} H`;
}

export function getNextPrayer(now, todaySchedule, tomorrowSchedule) {
  if (!todaySchedule) return null;

  const today = countedPrayerKeys
    .map((key) => ({ key, prayer: todaySchedule?.[key] }))
    .filter(({ prayer }) => prayer);

  for (const { key, prayer } of today) {
    const [hours, minutes] = prayer.time.split(':').map(Number);
    const target = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hours,
      minutes,
    );
    if (target > now) return { ...prayer, key, target };
  }

  const nextFajr = tomorrowSchedule?.subuh;
  if (!nextFajr) return null;

  const [hours, minutes] = nextFajr.time.split(':').map(Number);
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    hours,
    minutes,
  );
  return { ...nextFajr, key: 'subuh', target };
}

export function getCurrentPrayer(now, todaySchedule) {
  if (!todaySchedule) return null;

  let currentKey = null;
  for (const key of countedPrayerKeys) {
    const prayer = todaySchedule?.[key];
    if (!prayer) continue;

    const [hours, minutes] = prayer.time.split(':').map(Number);
    const startedAt = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hours,
      minutes,
    );
    if (startedAt <= now) currentKey = key;
  }

  return currentKey;
}

const DEFAULT_PRAYER_ANNOUNCEMENT_DURATION_MINUTES = 15;
const FRIDAY_KHUTBAH_DURATION_MS = 30 * 60 * 1000;

function getPrayerStart(now, prayer) {
  const [hours, minutes] = prayer.time.split(':').map(Number);
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hours,
    minutes,
  );
}

function getIqomahDurationSeconds(key, delays) {
  if (!Array.isArray(delays)) return 0;

  const prayerAliases = iqomahPrayerAliases[key];
  const delay = delays.find((item) =>
    prayerAliases.includes(String(item.nama).trim().toLocaleLowerCase('id-ID')),
  );
  if (!delay) return 0;

  const duration = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?$/.exec(
    String(delay.jeda_solat),
  );
  if (!duration) return 0;

  const durationSeconds =
    Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3] ?? 0);
  return durationSeconds;
}

export function getActiveIqomah(now, todaySchedule, delays) {
  if (!todaySchedule || !Array.isArray(delays)) return null;

  const isFriday = now.getDay() === 5;

  for (const key of countedPrayerKeys) {
    const prayer = todaySchedule[key];
    if (!prayer) continue;
    if (isFriday && key === 'dzuhur') continue;

    const durationSeconds = getIqomahDurationSeconds(key, delays);
    if (durationSeconds === 0) continue;

    const startedAt = getPrayerStart(now, prayer);
    const endsAt = new Date(startedAt.getTime() + durationSeconds * 1000);
    if (now >= startedAt && now < endsAt) {
      return { ...prayer, key, target: endsAt };
    }
  }

  return null;
}

export function getActiveAnnouncement(
  now,
  todaySchedule,
  delays,
  prayerAnnouncementDurationMinutes = DEFAULT_PRAYER_ANNOUNCEMENT_DURATION_MINUTES,
) {
  if (!todaySchedule) return null;

  const durationMinutes =
    prayerAnnouncementDurationMinutes == null || prayerAnnouncementDurationMinutes === ''
      ? DEFAULT_PRAYER_ANNOUNCEMENT_DURATION_MINUTES
      : Number(prayerAnnouncementDurationMinutes);
  const durationMs =
    Number.isFinite(durationMinutes) && durationMinutes >= 0
      ? durationMinutes * 60 * 1000
      : DEFAULT_PRAYER_ANNOUNCEMENT_DURATION_MINUTES * 60 * 1000;

  const isFriday = now.getDay() === 5;

  for (const key of countedPrayerKeys) {
    const prayer = todaySchedule[key];
    if (!prayer) continue;

    const startedAt = getPrayerStart(now, prayer);

    if (isFriday && key === 'dzuhur') {
      const target = new Date(startedAt.getTime() + FRIDAY_KHUTBAH_DURATION_MS);
      if (now >= startedAt && now < target) {
        return {
          ...prayer,
          key,
          target,
          variant: 'jumat',
          title: 'Dengarkan khutbah dan laksanakan sholat jumat',
          subtitle: '',
        };
      }
      continue;
    }

    const durationSeconds = getIqomahDurationSeconds(key, delays);
    if (durationSeconds === 0) continue;

    const announcementStart = new Date(startedAt.getTime() + durationSeconds * 1000);
    const target = new Date(announcementStart.getTime() + durationMs);
    if (now >= announcementStart && now < target) {
      return {
        ...prayer,
        key,
        target,
        variant: 'prayer',
        title: 'Waktu sholat telah tiba',
      };
    }
  }

  return null;
}

export function formatCountdown(now, target) {
  const seconds = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 1000));
  const hours = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const remainder = String(seconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${remainder}`;
}
