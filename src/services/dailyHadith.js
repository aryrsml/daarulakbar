const apiUrl = 'https://api.myquran.com/v2/hadis/perawi/random';

export function normalizeHadithPayload(payload) {
  const hadith = payload?.data;
  if (
    payload?.status !== true ||
    typeof hadith?.arab !== 'string' ||
    typeof hadith?.id !== 'string' ||
    !Number.isInteger(hadith?.number)
  ) {
    throw new Error('Format hadis dari API MyQuran tidak dikenali.');
  }

  return {
    number: hadith.number,
    arab: hadith.arab,
    translation: hadith.id,
    source: payload.info?.perawi?.name || 'Hadis Harian',
  };
}

export async function fetchRandomHadith() {
  const response = await fetch(apiUrl);
  if (!response.ok) {
    throw new Error(`API hadis MyQuran merespons ${response.status}.`);
  }
  return normalizeHadithPayload(await response.json());
}
