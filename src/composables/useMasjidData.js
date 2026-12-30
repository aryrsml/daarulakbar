import { onMounted, onUnmounted, ref } from 'vue';
import { fetchMasjidData } from '../services/masjidData';

export function useMasjidData(client, configError = '') {
  const data = ref({ settings: null, pengurus: [], kas: null, jedawaktu: [] });
  const error = ref('');
  const loading = ref(false);
  let refreshTimer;

  async function refresh() {
    if (!client) {
      error.value = configError || 'Supabase belum dikonfigurasi; signage menggunakan konten lokal.';
      return;
    }

    loading.value = true;
    try {
      data.value = await fetchMasjidData(client);
      error.value = '';
    } catch (cause) {
      error.value = `Gagal memuat data Supabase: ${cause.message}`;
    } finally {
      loading.value = false;
    }
  }

  onMounted(() => {
    refresh();
    refreshTimer = window.setInterval(refresh, 20 * 60 * 1000);
    window.addEventListener('online', refresh);
  });

  onUnmounted(() => {
    window.clearInterval(refreshTimer);
    window.removeEventListener('online', refresh);
  });

  return { data, error, loading, refresh };
}
