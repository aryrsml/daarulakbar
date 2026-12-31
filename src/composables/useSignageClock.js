import { computed, onMounted, onUnmounted, ref, unref } from 'vue';
import {
  formatClock,
  formatCountdown,
  formatGregorianDate,
  formatHijriDate,
  getActiveIqomah,
  getCurrentPrayer,
  getNextPrayer,
} from '../utils/signageTime';

function createNowSource() {
  if (import.meta.env.DEV) {
    const testNow = new URLSearchParams(window.location.search).get('testNow');
    if (testNow && /^\d{2}:\d{2}(?::\d{2})?$/.test(testNow)) {
      const [hours, minutes, seconds = 0] = testNow.split(':').map(Number);
      const base = new Date();
      base.setHours(hours, minutes, seconds, 0);
      const baseMs = base.getTime();
      const startedAt = Date.now();
      return () => new Date(baseMs + (Date.now() - startedAt));
    }
  }
  return () => new Date();
}

export function useSignageClock(todaySchedule, tomorrowSchedule, jedawaktuRows) {
  const readNow = createNowSource();
  const now = ref(readNow());
  let timer;

  onMounted(() => {
    timer = window.setInterval(() => {
      now.value = readNow();
    }, 1000);
  });

  onUnmounted(() => window.clearInterval(timer));

  const nextPrayer = computed(() =>
    getNextPrayer(now.value, unref(todaySchedule), unref(tomorrowSchedule)),
  );
  const currentPrayer = computed(() =>
    getCurrentPrayer(now.value, unref(todaySchedule)),
  );
  const activeIqomah = computed(() =>
    getActiveIqomah(now.value, unref(todaySchedule), unref(jedawaktuRows)),
  );

  return {
    now,
    time: computed(() => formatClock(now.value)),
    gregorianDate: computed(() => formatGregorianDate(now.value)),
    hijriDate: computed(() => formatHijriDate(now.value)),
    nextPrayer,
    currentPrayer,
    activeIqomah,
    countdown: computed(() =>
      nextPrayer.value ? formatCountdown(now.value, nextPrayer.value.target) : null,
    ),
  };
}
