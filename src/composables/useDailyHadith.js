import { onMounted, onUnmounted, ref } from 'vue';
import { localDateKey } from '../utils/signageTime';
import { fetchRandomHadith } from '../services/dailyHadith';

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

    const cache = JSON.parse(raw);
    if (typeof cache.date !== 'string' || !isHadith(cache.hadith)) {
      throw new Error('Format cache hadis tidak valid.');
    }
    return { cache, warning: '' };
  } catch (cause) {
    return { cache: null, warning: `Cache hadis tidak dapat dibaca: ${cause.message}` };
  }
}

export function useDailyHadith() {
  const hadith = ref(null);
  const error = ref('');
  const loading = ref(false);
  let activeDate = localDateKey(new Date());
  let loadedDate = '';
  let requestId = 0;
  let refreshTimer;

  async function refresh() {
    const date = localDateKey(new Date());
    const { cache, warning: cacheWarning } = readCache();
    if (cache?.date === date) {
      hadith.value = cache.hadith;
      loadedDate = date;
      error.value = cacheWarning;
      return;
    }
    if (cache) hadith.value = cache.hadith;

    const currentRequest = ++requestId;
    loading.value = true;
    try {
      const nextHadith = await fetchRandomHadith();
      if (currentRequest !== requestId) return;
      hadith.value = nextHadith;
      loadedDate = date;
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ date, hadith: nextHadith }));
        error.value = cacheWarning;
      } catch (cause) {
        error.value = `Hadis dimuat, tetapi gagal disimpan ke cache: ${cause.message}`;
      }
    } catch (cause) {
      if (currentRequest !== requestId) return;
      error.value = [
        cacheWarning,
        cache ? `Menampilkan hadis cache tanggal ${cache.date}.` : '',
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
    if (loadedDate !== localDateKey(new Date())) refresh();
  }

  onMounted(() => {
    refresh();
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
