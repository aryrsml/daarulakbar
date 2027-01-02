import { onMounted, onUnmounted, ref } from 'vue';
import { fetchMasjidData } from '../services/masjidData.js';
import { createResubscribeHandler, subscribeToMasjidChanges } from '../services/masjidRealtime.js';
import { localDateKey } from '../utils/signageTime.js';

// Realtime dapat terputus tanpa terlihat oleh halaman (misalnya Wi-Fi sempat mati),
// jadi data tetap dimuat ulang berkala dan setiap kali tanggal berganti.
const fallbackRefreshMs = 20 * 60 * 1000;
const dateCheckMs = 60 * 1000;

export function useMasjidData(client, configError = '') {
  const data = ref({
    settings: null,
    pengurus: [],
    kas: null,
    jedawaktu: [],
    jedaIqamah: null,
    wordingTibaWaktuSolat: null,
    durasiTibaWaktuSolatMenit: null,
  });
  const error = ref('');
  const loading = ref(false);
  let fallbackTimer;
  let dateCheckTimer;
  let realtimeChannel = null;
  let currentRequest = 0;
  let lastLoadedDate = '';

  async function refresh() {
    if (!client) {
      error.value = configError || 'Supabase belum dikonfigurasi; signage menggunakan konten lokal.';
      return;
    }

    const requestId = ++currentRequest;
    loading.value = true;
    try {
      const result = await fetchMasjidData(client);
      // Abaikan respons yang sudah digantikan oleh permintaan yang lebih baru.
      if (requestId !== currentRequest) return;
      data.value = result;
      lastLoadedDate = localDateKey(new Date());
      error.value = '';
    } catch (cause) {
      if (requestId !== currentRequest) return;
      error.value = `Gagal memuat data Supabase: ${cause.message}`;
    } finally {
      if (requestId === currentRequest) loading.value = false;
    }
  }

  function refreshIfDateChanged() {
    if (lastLoadedDate !== localDateKey(new Date())) refresh();
  }

  onMounted(() => {
    refresh();
    realtimeChannel = subscribeToMasjidChanges(
      client,
      refresh,
      createResubscribeHandler(refresh),
    );
    fallbackTimer = window.setInterval(refresh, fallbackRefreshMs);
    dateCheckTimer = window.setInterval(refreshIfDateChanged, dateCheckMs);
    window.addEventListener('online', refresh);
  });

  onUnmounted(() => {
    window.clearInterval(fallbackTimer);
    window.clearInterval(dateCheckTimer);
    window.removeEventListener('online', refresh);
    if (realtimeChannel) client.removeChannel(realtimeChannel);
    currentRequest += 1;
  });

  return { data, error, loading, refresh };
}
