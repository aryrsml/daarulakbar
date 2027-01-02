<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import logoDaarulAkbar from '../../logo-daarulakbar.png';
import mosqueBackground from '../../template-bg.png';
import { useDailyHadith } from '../composables/useDailyHadith';
import { useMasjidData } from '../composables/useMasjidData';
import { usePrayerSchedule } from '../composables/usePrayerSchedule';
import { useSignageClock } from '../composables/useSignageClock';
import { supabase, supabaseConfigError } from '../lib/supabase';
import { formatCountdown, prayerOrder } from '../utils/signageTime';

const defaultSettings = {
  nama_masjid: 'Masjid Daarul Akbar',
  lokasi: 'Indonesia',
  kota_id_myquran: '1108',
  static_footer_text: 'JAGA KETENANGAN, LURUS DAN RAPATKAN SHAF',
};

const masjid = useMasjidData(supabase, supabaseConfigError);
const settings = computed(() => ({ ...defaultSettings, ...masjid.data.value.settings }));
const cityId = computed(() => settings.value.kota_id_myquran);
const prayer = usePrayerSchedule(cityId);
const iqomahDelays = computed(() => masjid.data.value.jedawaktu);
const iqomahWording = computed(
  () =>
    masjid.data.value.jedaIqamah ||
    'Sesungguhnya doa yang tidak tertolak adalah doa di antara adzan dan iqamah, maka berdoalah',
);
const clock = useSignageClock(
  prayer.todaySchedule,
  prayer.tomorrowSchedule,
  iqomahDelays,
  computed(() => masjid.data.value.durasiTibaWaktuSolatMenit),
);
const currentPrayer = computed(() => clock.currentPrayer.value);
const hadithPeriod = computed(() =>
  currentPrayer.value ?? (prayer.todaySchedule.value ? 'isya' : null),
);
const dailyHadith = useDailyHadith(hadithPeriod);
const activeAnnouncement = computed(() => clock.activeAnnouncement.value);
const prayerAnnouncementWording = computed(
  () =>
    masjid.data.value.wordingTibaWaktuSolat?.trim() ||
    'Masuk barisan, luruskan niat, rapatkan shaf',
);
const screenMode = computed(() => {
  if (clock.activeIqomah.value) return 'iqomah';
  if (activeAnnouncement.value) return 'announcement';
  return 'main';
});
const iqomahCountdown = computed(() => {
  const activeIqomah = clock.activeIqomah.value;
  return activeIqomah ? formatCountdown(clock.now.value, activeIqomah.target) : null;
});

function prayerTime(key) {
  return prayer.todaySchedule.value?.[key]?.time ?? '--:--';
}

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

const tickerPanel = ref('kas');
const tickerLabel = computed(() =>
  tickerPanel.value === 'kas' ? 'KAS MASJID' : 'TAKMIR MASJID',
);
const tickerText = computed(() => {
  if (tickerPanel.value === 'kas') {
    const kas = masjid.data.value.kas;
    return kas
      ? `Pemasukan ${formatRupiah(kas.pemasukan)}   •   Pengeluaran ${formatRupiah(kas.pengeluaran)}   •   Saldo Akhir ${formatRupiah(kas.saldo_akhir)}`
      : 'Informasi kas belum tersedia';
  }

  const officers = masjid.data.value.pengurus
    .map((person) => `${person.jabatan || 'Pengurus'} : ${person.nama}`)
    .join('   •   ');
  return officers || 'Daftar pengurus masjid belum tersedia';
});
const tickerDuration = computed(() =>
  Math.max(12, Math.min(32, Math.ceil(tickerText.value.length * 0.16))),
);
let tickerTimer;

function scheduleTickerSwitch() {
  window.clearTimeout(tickerTimer);
  tickerTimer = window.setTimeout(() => {
    tickerPanel.value = tickerPanel.value === 'kas' ? 'takmir' : 'kas';
    scheduleTickerSwitch();
  }, tickerDuration.value * 1000);
}

const hadithCard = ref(null);
const hadithScale = ref(1);

async function fitHadith() {
  const card = hadithCard.value;
  if (!card) return;

  hadithScale.value = 1;
  await nextTick();

  if (card.scrollHeight <= card.clientHeight + 1) return;

  let low = 0.25;
  let high = 1;
  for (let step = 0; step < 8; step += 1) {
    const mid = (low + high) / 2;
    hadithScale.value = mid;
    await nextTick();
    if (card.scrollHeight > card.clientHeight + 1) high = mid;
    else low = mid;
  }
  hadithScale.value = low;
}

watch(
  () => dailyHadith.hadith.value,
  () => {
    nextTick(fitHadith);
  },
);

watch(screenMode, (mode) => {
  if (mode === 'main') nextTick(fitHadith);
});

onMounted(() => {
  scheduleTickerSwitch();
  fitHadith();
  window.addEventListener('resize', fitHadith);
});

onUnmounted(() => {
  window.clearTimeout(tickerTimer);
  window.removeEventListener('resize', fitHadith);
});
</script>

<template>
  <main class="signage-screen">
    <Transition name="page-fade" mode="out-in">
      <section
        v-if="screenMode === 'iqomah'"
        key="iqomah"
        class="iqomah-screen"
        role="status"
        aria-live="off"
      >
        <p class="eyebrow">MASJID DAARUL AKBAR</p>
        <h1>Waktu Iqomah</h1>
        <h2>{{ clock.activeIqomah.value.name }}</h2>
        <strong class="iqomah-countdown">{{ iqomahCountdown }}</strong>
        <p v-if="masjid.error.value" class="data-status" role="status">
          {{ masjid.error.value }}
        </p>
        <p>{{ iqomahWording }}</p>
      </section>

      <section
        v-else-if="screenMode === 'announcement'"
        key="announcement"
        class="announcement-screen"
        role="status"
        aria-live="off"
      >
        <template v-if="activeAnnouncement.variant === 'prayer'">
          <h1>Waktu Sholat Telah Tiba</h1>
          <span class="announcement-rule announcement-rule--separator"></span>
          <p class="announcement-subtitle announcement-subtitle--main">
            {{ prayerAnnouncementWording }}
          </p>
        </template>
        <template v-else>
          <span class="announcement-rule"></span>
          <h1>{{ activeAnnouncement.title }}</h1>
          <p v-if="activeAnnouncement.subtitle" class="announcement-subtitle">
            {{ activeAnnouncement.subtitle }}
          </p>
        </template>
        <p v-if="masjid.error.value" class="data-status" role="status">
          {{ masjid.error.value }}
        </p>
      </section>

      <div v-else key="main" class="signage-layout">
      <aside class="prayer-sidebar">
        <div class="mosque-brand">
          <img
            class="brand-mark"
            :src="logoDaarulAkbar"
            alt="Logo Masjid Daarul Akbar"
          />
          <div>
            <p class="eyebrow">WAKTU SHOLAT</p>
            <h1>Jadwal Hari Ini</h1>
          </div>
        </div>

        <div class="prayer-list" aria-label="Jadwal waktu sholat">
          <article
            v-for="item in prayerOrder"
            :key="item.key"
            class="prayer-item"
            :class="{ 'prayer-item--active': item.key === currentPrayer }"
          >
            <span>{{ item.name }}</span>
            <time>{{ prayerTime(item.key) }}</time>
          </article>
        </div>
      </aside>

      <section class="signage-main">
        <img
          class="signage-background"
          :src="settings.background_url || mosqueBackground"
          alt=""
        />
        <div class="signage-overlay"></div>

        <header class="signage-header">
          <div class="clock-block">
            <time class="digital-clock">{{ clock.time.value }}</time>
            <p>{{ clock.gregorianDate.value }}</p>
            <p class="hijri-date">{{ clock.hijriDate.value }}</p>
          </div>
          <div class="mosque-location">
            <p class="eyebrow">SELAMAT DATANG DI</p>
            <h2>{{ settings.nama_masjid }}</h2>
            <p>{{ settings.lokasi }}</p>
          </div>
        </header>

        <article
          ref="hadithCard"
          class="welcome-card hadith-card"
          :style="{ '--hadith-scale': hadithScale }"
        >
          <span class="welcome-rule"></span>
          <p class="eyebrow">
            HADIS HARIAN
            <span v-if="dailyHadith.hadith.value">· {{ dailyHadith.hadith.value.source }}</span>
          </p>
          <p v-if="dailyHadith.hadith.value" class="hadith-arab" dir="rtl">
            {{ dailyHadith.hadith.value.arab }}
          </p>
          <p v-if="dailyHadith.hadith.value" class="hadith-translation">
            “{{ dailyHadith.hadith.value.translation }}”
          </p>
          <p v-else-if="dailyHadith.loading.value" class="hadith-placeholder">
            Memuat hadis harian...
          </p>
          <p v-else class="hadith-placeholder">Hadis harian belum tersedia.</p>
          <p v-if="dailyHadith.hadith.value" class="hadith-reference">
            Hadis nomor {{ dailyHadith.hadith.value.number }}
          </p>
          <p v-if="dailyHadith.error.value" class="hadith-status" role="status">
            {{ dailyHadith.error.value }}
          </p>
        </article>

        <footer class="signage-footer">
          <div class="countdown-badge" aria-live="off">
            <span class="countdown-label">
              {{ clock.nextPrayer.value ? `MENUJU ${clock.nextPrayer.value.name}` : 'JADWAL BERIKUTNYA' }}
            </span>
            <strong>{{ clock.countdown.value || '--:--:--' }}</strong>
          </div>

          <div v-if="masjid.error.value" class="data-status" role="status">
            {{ masjid.error.value }}
          </div>
          <div v-if="prayer.error.value" class="data-status" role="status">
            {{ prayer.error.value }}
          </div>

          <div class="ticker-row">
            <strong class="ticker-label">
              <span :key="tickerPanel" class="ticker-label-content">
                <svg
                  v-if="tickerPanel === 'kas'"
                  class="ticker-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1" />
                  <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5a2 2 0 0 1-2-2Z" />
                  <circle cx="16.5" cy="13.5" r="1.3" fill="currentColor" stroke="none" />
                </svg>
                <svg
                  v-else
                  class="ticker-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>{{ tickerLabel }}</span>
              </span>
            </strong>
            <div class="ticker-window">
              <div
                :key="tickerPanel"
                class="ticker-text"
                :style="{ '--ticker-duration': `${tickerDuration}s` }"
              >
                <span>{{ tickerText }}</span>
                <span aria-hidden="true">{{ tickerText }}</span>
              </div>
            </div>
          </div>
          <p class="static-footer">{{ settings.static_footer_text }}</p>
        </footer>
      </section>
      </div>
    </Transition>
  </main>
</template>
