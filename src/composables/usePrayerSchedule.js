import { onMounted, onUnmounted, ref, unref, watch } from 'vue';
import { getScheduleNow } from '../utils/devClock';
import { localDateKey, prayerOrder } from '../utils/signageTime';

const apiBaseUrl = 'https://api.myquran.com/v2/sholat/jadwal';
const timePattern = /^\d{2}:\d{2}$/;

function normalizeSchedule(payload, date) {
  const source = payload?.data?.jadwal;
  if (!source) throw new Error('Format jadwal sholat dari API tidak dikenali.');

  const schedule = { date };
  for (const { key, name } of prayerOrder) {
    const apiKey = key === 'syuruq' ? 'terbit' : key;
    const time = source[apiKey];
    if (typeof time !== 'string' || !timePattern.test(time)) {
      throw new Error(`Waktu ${name} tidak tersedia pada jadwal sholat.`);
    }
    schedule[key] = { key, name, time };
  }
  return schedule;
}

function readCache(date) {
  try {
    const cached = localStorage.getItem(`masjid_jadwal_${date}`);
    return cached ? { schedule: normalizeSchedule(JSON.parse(cached), date), warning: null } : null;
  } catch (error) {
    return {
      schedule: null,
      warning: `Cache jadwal ${date} tidak dapat dibaca: ${error.message}`,
    };
  }
}

async function loadDay(cityId, date) {
  const cached = readCache(date);
  const [year, month, day] = date.split('-');

  try {
    const response = await fetch(
      `${apiBaseUrl}/${encodeURIComponent(cityId)}/${year}/${month}/${day}`,
    );
    if (!response.ok) {
      throw new Error(`API jadwal sholat merespons ${response.status}.`);
    }
    const payload = await response.json();
    const schedule = normalizeSchedule(payload, date);
    let warning = cached?.warning ?? null;
    try {
      localStorage.setItem(`masjid_jadwal_${date}`, JSON.stringify(payload));
    } catch (cacheError) {
      warning = `Jadwal ${date} berhasil dimuat tetapi gagal disimpan ke cache: ${cacheError.message}`;
    }
    return { schedule, warning };
  } catch (error) {
    if (cached?.schedule) {
      return {
        schedule: cached.schedule,
        warning: [
          cached.warning,
          `Jadwal ${date} menggunakan cache lokal: ${error.message}`,
        ].filter(Boolean).join(' '),
      };
    }
    throw new Error([cached?.warning, error.message].filter(Boolean).join(' '));
  }
}

export function usePrayerSchedule(cityId) {
  const todaySchedule = ref(null);
  const tomorrowSchedule = ref(null);
  const error = ref('');
  const loading = ref(true);
  let refreshTimer;
  let currentRequest = 0;

  async function refresh() {
    const requestId = ++currentRequest;
    const city = unref(cityId);
    if (!city) {
      error.value = 'ID kota MyQuran belum diatur.';
      loading.value = false;
      return;
    }

    loading.value = true;
    const today = getScheduleNow();
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const dates = [localDateKey(today), localDateKey(tomorrow)];
    const results = await Promise.allSettled(dates.map((date) => loadDay(city, date)));
    if (requestId !== currentRequest) return;

    const warnings = [];
    const current = results[0];
    const next = results[1];
    todaySchedule.value = current.status === 'fulfilled' ? current.value.schedule : null;
    tomorrowSchedule.value = next.status === 'fulfilled' ? next.value.schedule : null;

    if (current.status === 'rejected') warnings.push(current.reason.message);
    if (next.status === 'rejected') warnings.push(next.reason.message);
    for (const result of results) {
      if (result.status === 'fulfilled' && result.value.warning) {
        warnings.push(result.value.warning);
      }
    }
    error.value = warnings.join(' ');
    loading.value = false;
  }

  function refreshIfDateChanged() {
    const today = localDateKey(getScheduleNow());
    if (todaySchedule.value?.date !== today) refresh();
  }

  onMounted(() => {
    refresh();
    refreshTimer = window.setInterval(refreshIfDateChanged, 60_000);
    window.addEventListener('online', refresh);
  });

  onUnmounted(() => {
    window.clearInterval(refreshTimer);
    window.removeEventListener('online', refresh);
    currentRequest += 1;
  });

  watch(() => unref(cityId), refresh);

  return { todaySchedule, tomorrowSchedule, error, loading, refresh };
}
