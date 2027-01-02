import { onMounted, onUnmounted, ref, unref, watch } from 'vue';
import { localDateKey } from '../utils/signageTime.js';
import { fetchRandomHadith } from '../services/dailyHadith.js';

const cacheKey = 'masjid_hadis_cache';

function isHadith(value) {
  return (
    value &&
    Number.isInteger(value.number) &&
    typeof value.arab === 'string' &&
    typeof value.translation === 'string' &&
    typeof value.source === 'string'
  );
}

function readCache() {
  try {
    const raw = localStorage.getItem(cacheKey);
    if (!raw) return { cache: null, warning: '' };

    const stored = JSON.parse(raw);
    if (typeof stored.date !== 'string') {
      throw new Error('Format cache hadis tidak valid.');
    }

    let hadiths;
    if (stored.hadiths !== undefined) {
      hadiths = stored.hadiths;
    } else if (isHadith(stored.hadith)) {
      hadiths = { legacy: stored.hadith };
    } else {
      throw new Error('Format cache hadis tidak valid.');
    }
    if (
      !hadiths ||
      typeof hadiths !== 'object' ||
      Array.isArray(hadiths) ||
      Object.values(hadiths).some((hadith) => !isHadith(hadith)) ||
      (stored.latest !== undefined && !isHadith(stored.latest))
    ) {
      throw new Error('Format cache hadis tidak valid.');
    }

    const latest = isHadith(stored.latest)
      ? stored.latest
      : Object.values(hadiths).at(-1) ?? null;
    return { cache: { date: stored.date, hadiths, latest }, warning: '' };
  } catch (cause) {
    return { cache: null, warning: `Cache hadis tidak dapat dibaca: ${cause.message}` };
  }
}

function getCachedFallback(cache, period) {
  return cache?.hadiths[period] ?? cache?.latest ?? null;
}

export function useDailyHadith(prayerPeriod) {
  const hadith = ref(null);
  const error = ref('');
  const loading = ref(false);
  let activeDate = localDateKey(new Date());
  let loadedDate = '';
  let loadedPeriod = '';
  let requestId = 0;
  let refreshTimer;

  async function refresh(period = unref(prayerPeriod)) {
    if (!period) return;

    const currentRequest = ++requestId;
    const date = localDateKey(new Date());
    const { cache, warning: cacheWarning } = readCache();
    if (cache?.date === date && isHadith(cache.hadiths[period])) {
      hadith.value = cache.hadiths[period];
      loadedDate = date;
      loadedPeriod = period;
      error.value = cacheWarning;
      loading.value = false;
      return;
    }

    if (!hadith.value) hadith.value = getCachedFallback(cache, period);

    loading.value = true;
    try {
      const nextHadith = await fetchRandomHadith();
      if (currentRequest !== requestId) return;
      hadith.value = nextHadith;
      loadedDate = date;
      loadedPeriod = period;

      const hadiths = cache?.date === date ? { ...cache.hadiths } : {};
      hadiths[period] = nextHadith;
      try {
        localStorage.setItem(
          cacheKey,
          JSON.stringify({ date, hadiths, latest: nextHadith }),
        );
        error.value = cacheWarning;
      } catch (cause) {
        error.value = `Hadis dimuat, tetapi gagal disimpan ke cache: ${cause.message}`;
      }
    } catch (cause) {
      if (currentRequest !== requestId) return;
      error.value = [
        cacheWarning,
        hadith.value ? 'Menampilkan hadis tersimpan sebagai fallback.' : '',
        `Gagal memuat hadis: ${cause.message}`,
      ].filter(Boolean).join(' ');
    } finally {
      if (currentRequest === requestId) loading.value = false;
    }
  }

  function checkDate() {
    const date = localDateKey(new Date());
    if (date !== activeDate) {
      activeDate = date;
      refresh();
    }
  }

  function refreshWhenOnline() {
    const period = unref(prayerPeriod);
    if (period && (loadedDate !== localDateKey(new Date()) || loadedPeriod !== period)) {
      refresh(period);
    }
  }

  watch(
    () => unref(prayerPeriod),
    (period) => {
      if (period) refresh(period);
    },
  );

  onMounted(() => {
    if (unref(prayerPeriod)) refresh();
    refreshTimer = window.setInterval(checkDate, 60_000);
    window.addEventListener('online', refreshWhenOnline);
  });

  onUnmounted(() => {
    window.clearInterval(refreshTimer);
    window.removeEventListener('online', refreshWhenOnline);
    requestId += 1;
  });

  return { hadith, error, loading, refresh };
}
