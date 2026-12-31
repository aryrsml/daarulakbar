import { tables } from './masjidData.js';

let channelCount = 0;

/**
 * Melanggankan perubahan pada semua tabel masjid. `onChange` dipanggil setiap kali
 * salah satu tabel berubah, `onStatus` menerima status langganan Realtime.
 * Mengembalikan channel yang dilanggankan, atau null bila client tidak tersedia.
 */
export function subscribeToMasjidChanges(client, onChange, onStatus) {
  if (!client) return null;

  // Topik dibuat unik per langganan: client memakai ulang channel dengan topik yang
  // sama, dan channel lama yang masih proses berhenti tidak dapat berlangganan lagi.
  let channel = client.channel(`masjid-signage-updates-${(channelCount += 1)}`);
  for (const table of Object.values(tables)) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, onChange);
  }
  return channel.subscribe(onStatus);
}

/**
 * Realtime tidak mengirim ulang perubahan yang terjadi selama koneksi terputus,
 * jadi `onResubscribe` dijalankan begitu langganan aktif kembali setelah terganggu.
 * Langganan pertama tidak memicu apa pun.
 */
export function createResubscribeHandler(onResubscribe) {
  let interrupted = false;
  return (status) => {
    if (status !== 'SUBSCRIBED') {
      interrupted = true;
      return;
    }
    if (interrupted) onResubscribe();
    interrupted = false;
  };
}
