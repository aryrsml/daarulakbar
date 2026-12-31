const timePattern = /^\d{2}:\d{2}(?::\d{2})?$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function readDevOverride() {
  if (!import.meta.env.DEV) return null;

  const params = new URLSearchParams(window.location.search);
  const testNow = params.get('testNow');
  const testDate = params.get('testDate');
  const hasTime = Boolean(testNow && timePattern.test(testNow));
  const hasDate = Boolean(testDate && datePattern.test(testDate));
  if (!hasTime && !hasDate) return null;

  return {
    testNow: hasTime ? testNow : null,
    testDate: hasDate ? testDate : null,
  };
}

// Tanggal untuk jadwal sholat; mengikuti testDate pada mode dev agar hari Jumat bisa diuji.
export function getScheduleNow() {
  const override = readDevOverride();
  if (!override?.testDate) return new Date();

  const [year, month, day] = override.testDate.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function createNowSource() {
  const override = readDevOverride();
  if (!override) return () => new Date();

  const realNow = new Date();
  const base = override.testDate
    ? (() => {
        const [year, month, day] = override.testDate.split('-').map(Number);
        return new Date(year, month - 1, day, realNow.getHours(), realNow.getMinutes(), realNow.getSeconds(), 0);
      })()
    : new Date(realNow);

  if (override.testNow) {
    const [hours, minutes, seconds = 0] = override.testNow.split(':').map(Number);
    base.setHours(hours, minutes, seconds, 0);
  }

  const baseMs = base.getTime();
  const startedAt = Date.now();
  return () => new Date(baseMs + (Date.now() - startedAt));
}
