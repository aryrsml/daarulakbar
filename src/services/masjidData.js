export const tables = {
  settings: 'masjid_settings',
  pengurus: 'masjid_pengurus',
  kas: 'masjid_kas_summary',
  jedawaktu: 'masjid_jedawaktu',
  jedaIqamah: 'masjid_jedaiqamah',
};

const writableTables = new Set(Object.values(tables));
const deletableTables = new Set([tables.pengurus, tables.kas, tables.jedawaktu]);

export async function fetchMasjidData(client) {
  const [settingsResult, pengurusResult, kasResult, jedawaktuResult, jedaIqamahResult] =
    await Promise.all([
      client.from(tables.settings).select('*').order('updated_at', { ascending: false }).limit(1),
      client.from(tables.pengurus).select('*').eq('is_active', true).order('urutan'),
      client.from(tables.kas).select('*').order('updated_at', { ascending: false }).limit(1),
      client.from(tables.jedawaktu).select('*').order('nama'),
      client
        .from(tables.jedaIqamah)
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(1),
    ]);

  const results = [settingsResult, pengurusResult, kasResult, jedawaktuResult, jedaIqamahResult];
  const failed = results.find((result) => result.error);
  if (failed) throw failed.error;

  return {
    settings: settingsResult.data?.[0] ?? null,
    pengurus: pengurusResult.data ?? [],
    kas: kasResult.data?.[0] ?? null,
    jedawaktu: jedawaktuResult.data ?? [],
    jedaIqamah: jedaIqamahResult.data?.[0]?.wording ?? null,
    wordingTibaWaktuSolat: jedaIqamahResult.data?.[0]?.wording_tiba_waktu_solat ?? null,
    durasiTibaWaktuSolatMenit:
      jedaIqamahResult.data?.[0]?.durasi_tiba_waktu_solat_menit ?? null,
  };
}

export async function fetchMasjidAdminData(client) {
  const [settingsResult, pengurusResult, kasResult, jedawaktuResult, jedaIqamahResult] =
    await Promise.all([
      client.from(tables.settings).select('*').order('updated_at', { ascending: false }).limit(1),
      client.from(tables.pengurus).select('*').order('urutan'),
      client.from(tables.kas).select('*').order('updated_at', { ascending: false }),
      client.from(tables.jedawaktu).select('*').order('nama'),
      client
        .from(tables.jedaIqamah)
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(1),
    ]);

  const results = [settingsResult, pengurusResult, kasResult, jedawaktuResult, jedaIqamahResult];
  const failed = results.find((result) => result.error);
  if (failed) throw failed.error;

  return {
    settings: settingsResult.data?.[0] ?? null,
    pengurus: pengurusResult.data ?? [],
    kas: kasResult.data ?? [],
    jedawaktu: jedawaktuResult.data ?? [],
    jedaIqamah: jedaIqamahResult.data?.[0] ?? null,
  };
}

export async function saveMasjidRecord(client, table, record) {
  if (!writableTables.has(table)) {
    throw new Error(`Tabel ${table} tidak termasuk data masjid yang diizinkan.`);
  }

  const { id, ...values } = record;
  if (table === tables.settings || table === tables.kas || table === tables.jedaIqamah) {
    values.updated_at = new Date().toISOString();
  }

  const query = id
    ? client.from(table).update(values).eq('id', id)
    : client.from(table).insert(values);
  const { data, error } = await query.select().single();
  if (error) throw error;
  return data;
}

export async function deleteMasjidRecord(client, table, id) {
  if (!deletableTables.has(table)) {
    throw new Error(`Penghapusan pada tabel ${table} tidak diizinkan.`);
  }
  const { error } = await client.from(table).delete().eq('id', id).select('id').single();
  if (error) throw error;
}
