import { computed, onMounted, onUnmounted, ref, unref } from 'vue';
import { createNowSource } from '../utils/devClock';
import {
  formatClock,
  formatCountdown,
  formatGregorianDate,
  formatHijriDate,
  getActiveAnnouncement,
  getActiveIqomah,
  getCurrentPrayer,
  getNextPrayer,
} from '../utils/signageTime';

export function useSignageClock(
  todaySchedule,
  tomorrowSchedule,
  jedawaktuRows,
  prayerAnnouncementDurationMinutes,
) {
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
  const activeAnnouncement = computed(() =>
    getActiveAnnouncement(
      now.value,
      unref(todaySchedule),
      unref(jedawaktuRows),
      unref(prayerAnnouncementDurationMinutes),
    ),
  );

  return {
    now,
    time: computed(() => formatClock(now.value)),
    gregorianDate: computed(() => formatGregorianDate(now.value)),
    hijriDate: computed(() => formatHijriDate(now.value)),
    nextPrayer,
    currentPrayer,
    activeIqomah,
    activeAnnouncement,
    countdown: computed(() =>
      nextPrayer.value ? formatCountdown(now.value, nextPrayer.value.target) : null,
    ),
  };
}
