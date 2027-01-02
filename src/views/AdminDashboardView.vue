<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  deleteMasjidRecord,
  fetchMasjidAdminData,
  saveMasjidRecord,
} from '../services/masjidData';
import { supabase } from '../lib/supabase';

const router = useRouter();
const sections = [
  { id: 'settings', label: 'Pengaturan' },
  { id: 'pengurus', label: 'Pengurus' },
  { id: 'kas', label: 'Kas' },
  { id: 'jedawaktu', label: 'Jeda iqomah' },
  { id: 'wording', label: 'Wording' },
];
const activeSection = ref('settings');
const adminData = ref({
  settings: null,
  pengurus: [],
  kas: [],
  jedawaktu: [],
  jedaIqamah: null,
});
const loading = ref(true);
const busy = ref('');
const error = ref('');
const success = ref('');
const signOutError = ref('');
const imageFile = ref(null);
const imagePreview = ref('');
const imageInput = ref(null);
const settingsForm = reactive({
  id: null,
  nama_masjid: '',
  lokasi: '',
  kota_id_myquran: '',
  static_footer_text: '',
  background_url: '',
});
const pengurusForm = reactive({ id: null, nama: '', jabatan: '', urutan: 0, is_active: true });
const kasForm = reactive({ id: null, periode: '', pemasukan: 0, pengeluaran: 0, saldo_akhir: 0 });
const jedawaktuForm = reactive({ id: null, nama: 'Subuh', minutes: 10 });
const jedaIqamahForm = reactive({
  id: null,
  wording: '',
  wording_tiba_waktu_solat: '',
  durasi_tiba_waktu_solat_menit: 15,
});

const currentSection = computed(
  () => sections.find((section) => section.id === activeSection.value)?.label,
);

function setMessage(message, isError = false) {
  error.value = isError ? message : '';
  success.value = isError ? '' : message;
}

function assignSettings(settings) {
  Object.assign(settingsForm, {
    id: settings?.id ?? null,
    nama_masjid: settings?.nama_masjid ?? '',
    lokasi: settings?.lokasi ?? '',
    kota_id_myquran: settings?.kota_id_myquran ?? '',
    static_footer_text: settings?.static_footer_text ?? '',
    background_url: settings?.background_url ?? '',
  });
}

function assignJedaIqamah(record) {
  Object.assign(jedaIqamahForm, {
    id: record?.id ?? null,
    wording: record?.wording ?? '',
    wording_tiba_waktu_solat: record?.wording_tiba_waktu_solat ?? '',
    durasi_tiba_waktu_solat_menit: record?.durasi_tiba_waktu_solat_menit ?? 15,
  });
}

async function loadData() {
  loading.value = true;
  error.value = '';
  try {
    adminData.value = await fetchMasjidAdminData(supabase);
    assignSettings(adminData.value.settings);
    assignJedaIqamah(adminData.value.jedaIqamah);
  } catch (cause) {
    error.value = `Gagal memuat data: ${cause.message}`;
  } finally {
    loading.value = false;
  }
}

function replaceRecord(section, record) {
  const records = [...adminData.value[section]];
  const existingIndex = records.findIndex((item) => item.id === record.id);
  if (existingIndex === -1) records.push(record);
  else records.splice(existingIndex, 1, record);

  if (section === 'pengurus') records.sort((left, right) => left.urutan - right.urutan);
  if (section === 'kas') {
    records.sort((left, right) => new Date(right.updated_at) - new Date(left.updated_at));
  }
  adminData.value = { ...adminData.value, [section]: records };
}

async function saveRecord(section, table, form, values, reset) {
  busy.value = section;
  setMessage('');
  try {
    const record = await saveMasjidRecord(supabase, table, { id: form.id, ...values });
    replaceRecord(section, record);
    reset();
    setMessage('Data berhasil disimpan.');
  } catch (cause) {
    setMessage(`Gagal menyimpan data: ${cause.message}`, true);
  } finally {
    busy.value = '';
  }
}

async function saveJedaIqamah() {
  busy.value = 'wording';
  setMessage('');
  try {
    const saved = await saveMasjidRecord(supabase, 'masjid_jedaiqamah', {
      id: jedaIqamahForm.id,
      wording: jedaIqamahForm.wording.trim(),
      wording_tiba_waktu_solat: jedaIqamahForm.wording_tiba_waktu_solat.trim() || null,
      durasi_tiba_waktu_solat_menit: Number(jedaIqamahForm.durasi_tiba_waktu_solat_menit),
    });
    adminData.value = { ...adminData.value, jedaIqamah: saved };
    assignJedaIqamah(saved);
    setMessage('Wording iqamah berhasil disimpan.');
  } catch (cause) {
    setMessage(`Gagal menyimpan wording iqamah: ${cause.message}`, true);
  } finally {
    busy.value = '';
  }
}

function resetPengurus() {
  Object.assign(pengurusForm, { id: null, nama: '', jabatan: '', urutan: 0, is_active: true });
}

function resetKas() {
  Object.assign(kasForm, { id: null, periode: '', pemasukan: 0, pengeluaran: 0, saldo_akhir: 0 });
}

function resetJedawaktu() {
  Object.assign(jedawaktuForm, { id: null, nama: 'Subuh', minutes: 10 });
}

function editPengurus(record) {
  Object.assign(pengurusForm, {
    id: record.id,
    nama: record.nama,
    jabatan: record.jabatan,
    urutan: record.urutan ?? 0,
    is_active: record.is_active ?? true,
  });
}

function editKas(record) {
  Object.assign(kasForm, {
    id: record.id,
    periode: record.periode,
    pemasukan: Number(record.pemasukan) || 0,
    pengeluaran: Number(record.pengeluaran) || 0,
    saldo_akhir: Number(record.saldo_akhir) || 0,
  });
}

function editJedawaktu(record) {
  const [hours = '0', minutes = '0'] = String(record.jeda_solat).split(':');
  Object.assign(jedawaktuForm, {
    id: record.id,
    nama: record.nama,
    minutes: Number(hours) * 60 + Number(minutes),
  });
}

async function removeRecord(section, table, record) {
  if (!window.confirm(`Hapus data "${record.nama || record.periode}"?`)) return;
  busy.value = section;
  setMessage('');
  try {
    await deleteMasjidRecord(supabase, table, record.id);
    adminData.value = {
      ...adminData.value,
      [section]: adminData.value[section].filter((item) => item.id !== record.id),
    };
    setMessage('Data berhasil dihapus.');
  } catch (cause) {
    setMessage(`Gagal menghapus data: ${cause.message}`, true);
  } finally {
    busy.value = '';
  }
}

function onImageChange(event) {
  const file = event.target.files?.[0] ?? null;
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    clearImageSelection();
    setMessage('File background harus berupa gambar.', true);
    return;
  }
  if (file.size > 3 * 1024 * 1024) {
    clearImageSelection();
    setMessage('Ukuran gambar maksimal 3 MB.', true);
    return;
  }

  if (imagePreview.value) URL.revokeObjectURL(imagePreview.value);
  imageFile.value = file;
  imagePreview.value = URL.createObjectURL(file);
  setMessage('');
}

function clearImageSelection() {
  if (imagePreview.value) URL.revokeObjectURL(imagePreview.value);
  imagePreview.value = '';
  imageFile.value = null;
  if (imageInput.value) imageInput.value.value = '';
}

async function saveSettings() {
  busy.value = 'settings';
  setMessage('');
  let uploadedPath = '';
  try {
    let backgroundUrl = settingsForm.background_url || null;
    if (imageFile.value) {
      const safeName = imageFile.value.name.replace(/[^\w.-]+/g, '-');
      uploadedPath = `background/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from('masjid-assets')
        .upload(uploadedPath, imageFile.value, {
          contentType: imageFile.value.type,
          upsert: false,
        });
      if (uploadError) throw uploadError;
      backgroundUrl = supabase.storage.from('masjid-assets').getPublicUrl(uploadedPath).data.publicUrl;
    }

    try {
      const saved = await saveMasjidRecord(supabase, 'masjid_settings', {
        id: settingsForm.id,
        nama_masjid: settingsForm.nama_masjid.trim(),
        lokasi: settingsForm.lokasi.trim(),
        kota_id_myquran: settingsForm.kota_id_myquran.trim(),
        static_footer_text: settingsForm.static_footer_text.trim(),
        background_url: backgroundUrl,
      });
      adminData.value = { ...adminData.value, settings: saved };
      assignSettings(saved);
      clearImageSelection();
      setMessage('Pengaturan berhasil disimpan.');
    } catch (saveError) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from('masjid-assets')
          .remove([uploadedPath]);
        if (cleanupError) {
          throw new Error(
            `${saveError.message} File baru juga gagal dibersihkan dari storage: ${cleanupError.message}`,
          );
        }
      }
      throw saveError;
    }
  } catch (cause) {
    setMessage(`Gagal menyimpan pengaturan: ${cause.message}`, true);
  } finally {
    busy.value = '';
  }
}

async function signOut() {
  const { error: authError } = await supabase.auth.signOut();
  if (authError) {
    signOutError.value = authError.message;
    return;
  }
  await router.replace('/admin/login');
}

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDelayMinutes(value) {
  const [hours = '0', minutes = '0'] = String(value).split(':');
  return `${Number(hours) * 60 + Number(minutes)} menit setelah adzan`;
}

function minutesToSqlTime(value) {
  const minutes = Number(value);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(remainingMinutes).padStart(2, '0')}:00`;
}

const selectedPreview = computed(() => imagePreview.value || settingsForm.background_url);

onMounted(loadData);
onBeforeUnmount(clearImageSelection);
</script>

<template>
  <main class="admin-page admin-page--workspace">
    <section class="admin-dashboard admin-workspace">
      <header class="admin-dashboard-header">
        <div>
          <p class="eyebrow">PENGELOLAAN MASJID</p>
          <h1>Dashboard</h1>
        </div>
        <button class="admin-button admin-button--secondary" @click="signOut">Keluar</button>
      </header>

      <p v-if="signOutError" class="form-error" role="alert">{{ signOutError }}</p>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <p v-if="success" class="form-success" role="status">{{ success }}</p>

      <nav class="admin-tabs" aria-label="Pengelolaan data masjid">
        <button
          v-for="section in sections"
          :key="section.id"
          type="button"
          :class="{ 'admin-tab--active': activeSection === section.id }"
          @click="activeSection = section.id"
        >
          {{ section.label }}
        </button>
      </nav>

      <p v-if="loading" class="admin-loading" role="status">Memuat data Supabase...</p>

      <section v-else-if="activeSection === 'settings'" class="admin-section">
        <div class="admin-section-heading">
          <div>
            <p class="eyebrow">TAMPILAN SIGNAGE</p>
            <h2>{{ currentSection }}</h2>
          </div>
        </div>
        <form class="admin-form" @submit.prevent="saveSettings">
          <label>
            Nama masjid
            <input v-model.trim="settingsForm.nama_masjid" required maxlength="120" />
          </label>
          <label>
            Lokasi
            <input v-model.trim="settingsForm.lokasi" required maxlength="180" />
          </label>
          <label>
            ID kota MyQuran
            <input
              v-model.trim="settingsForm.kota_id_myquran"
              inputmode="numeric"
              required
              maxlength="40"
            />
          </label>
          <label>
            Teks footer
            <textarea v-model.trim="settingsForm.static_footer_text" rows="2" maxlength="240"></textarea>
          </label>
          <label>
            Background TV (maksimal 3 MB)
            <input
              ref="imageInput"
              type="file"
              accept="image/*"
              @change="onImageChange"
            />
          </label>
          <img v-if="selectedPreview" class="background-preview" :src="selectedPreview" alt="Preview background signage" />
          <div class="admin-form-actions">
            <button class="admin-button" type="submit" :disabled="busy === 'settings'">
              {{ busy === 'settings' ? 'Menyimpan...' : 'Simpan pengaturan' }}
            </button>
            <button
              v-if="imageFile"
              class="admin-button admin-button--secondary"
              type="button"
              @click="clearImageSelection"
            >
              Batal ganti gambar
            </button>
          </div>
          <p class="admin-hint">
            Upload memerlukan bucket publik <code>masjid-assets</code> dan izin upload untuk admin di Supabase Storage.
          </p>
        </form>
      </section>

      <section v-else-if="activeSection === 'pengurus'" class="admin-section">
        <div class="admin-section-heading">
          <div>
            <p class="eyebrow">DAFTAR PENGURUS</p>
            <h2>{{ currentSection }}</h2>
          </div>
        </div>
        <form
          class="admin-form admin-form--compact"
          @submit.prevent="saveRecord('pengurus', 'masjid_pengurus', pengurusForm, {
            nama: pengurusForm.nama.trim(),
            jabatan: pengurusForm.jabatan.trim(),
            urutan: Number(pengurusForm.urutan),
            is_active: pengurusForm.is_active,
          }, resetPengurus)"
        >
          <label>
            Nama
            <input v-model.trim="pengurusForm.nama" required maxlength="120" />
          </label>
          <label>
            Jabatan
            <input v-model.trim="pengurusForm.jabatan" required maxlength="120" />
          </label>
          <label>
            Urutan tampil
            <input v-model.number="pengurusForm.urutan" type="number" inputmode="numeric" min="0" step="1" required />
          </label>
          <label class="admin-checkbox">
            <input v-model="pengurusForm.is_active" type="checkbox" />
            Tampilkan di signage
          </label>
          <div class="admin-form-actions">
            <button class="admin-button" type="submit" :disabled="busy === 'pengurus'">
              {{ pengurusForm.id ? 'Simpan perubahan' : 'Tambah pengurus' }}
            </button>
            <button
              v-if="pengurusForm.id"
              class="admin-button admin-button--secondary"
              type="button"
              @click="resetPengurus"
            >
              Batal
            </button>
          </div>
        </form>

        <div class="admin-record-list">
          <article v-for="record in adminData.pengurus" :key="record.id" class="admin-record-card">
            <div>
              <strong>{{ record.nama }}</strong>
              <p>{{ record.jabatan }} · Urutan {{ record.urutan ?? 0 }}</p>
              <small>{{ record.is_active ? 'Aktif' : 'Tidak ditampilkan' }}</small>
            </div>
            <div class="admin-record-actions">
              <button class="admin-button admin-button--secondary" @click="editPengurus(record)">Edit</button>
              <button
                class="admin-button admin-button--danger"
                :disabled="busy === 'pengurus'"
                @click="removeRecord('pengurus', 'masjid_pengurus', record)"
              >
                Hapus
              </button>
            </div>
          </article>
          <p v-if="!adminData.pengurus.length" class="admin-empty">Belum ada data pengurus.</p>
        </div>
      </section>

      <section v-else-if="activeSection === 'kas'" class="admin-section">
        <div class="admin-section-heading">
          <div>
            <p class="eyebrow">RINGKASAN KEUANGAN</p>
            <h2>{{ currentSection }}</h2>
          </div>
        </div>
        <form
          class="admin-form admin-form--compact"
          @submit.prevent="saveRecord('kas', 'masjid_kas_summary', kasForm, {
            periode: kasForm.periode.trim(),
            pemasukan: Number(kasForm.pemasukan),
            pengeluaran: Number(kasForm.pengeluaran),
            saldo_akhir: Number(kasForm.saldo_akhir),
          }, resetKas)"
        >
          <label>
            Periode
            <input v-model.trim="kasForm.periode" placeholder="Desember 2026" required maxlength="60" />
          </label>
          <label>
            Pemasukan (Rp)
            <input v-model.number="kasForm.pemasukan" type="number" inputmode="numeric" min="0" step="1" required />
          </label>
          <label>
            Pengeluaran (Rp)
            <input v-model.number="kasForm.pengeluaran" type="number" inputmode="numeric" min="0" step="1" required />
          </label>
          <label>
            Saldo akhir (Rp)
            <input v-model.number="kasForm.saldo_akhir" type="number" inputmode="numeric" min="0" step="1" required />
          </label>
          <div class="admin-form-actions">
            <button class="admin-button" type="submit" :disabled="busy === 'kas'">
              {{ kasForm.id ? 'Simpan perubahan' : 'Tambah periode' }}
            </button>
            <button
              v-if="kasForm.id"
              class="admin-button admin-button--secondary"
              type="button"
              @click="resetKas"
            >
              Batal
            </button>
          </div>
        </form>

        <div class="admin-record-list">
          <article v-for="record in adminData.kas" :key="record.id" class="admin-record-card">
            <div>
              <strong>{{ record.periode }}</strong>
              <p>Masuk {{ formatRupiah(record.pemasukan) }} · Keluar {{ formatRupiah(record.pengeluaran) }}</p>
              <small>Saldo {{ formatRupiah(record.saldo_akhir) }}</small>
            </div>
            <div class="admin-record-actions">
              <button class="admin-button admin-button--secondary" @click="editKas(record)">Edit</button>
              <button
                class="admin-button admin-button--danger"
                :disabled="busy === 'kas'"
                @click="removeRecord('kas', 'masjid_kas_summary', record)"
              >
                Hapus
              </button>
            </div>
          </article>
          <p v-if="!adminData.kas.length" class="admin-empty">Belum ada ringkasan kas.</p>
        </div>
      </section>

      <section v-else-if="activeSection === 'wording'" class="admin-section">
        <div class="admin-section-heading">
          <div>
            <p class="eyebrow">PESAN LAYAR IQAMAH</p>
            <h2>{{ currentSection }}</h2>
          </div>
        </div>
        <form class="admin-form" @submit.prevent="saveJedaIqamah">
          <label>
            Wording selama jeda iqamah
            <textarea
              v-model.trim="jedaIqamahForm.wording"
              rows="4"
              maxlength="600"
              required
            ></textarea>
          </label>
          <label>
            Wording saat waktu sholat tiba
            <textarea
              v-model.trim="jedaIqamahForm.wording_tiba_waktu_solat"
              rows="4"
              maxlength="600"
            ></textarea>
          </label>
          <label>
            Durasi layar sebelum kembali ke layar utama (menit)
            <input
              v-model.number="jedaIqamahForm.durasi_tiba_waktu_solat_menit"
              type="number"
              inputmode="numeric"
              min="0"
              step="1"
              required
            />
          </label>
          <div class="admin-form-actions">
            <button class="admin-button" type="submit" :disabled="busy === 'wording'">
              {{ busy === 'wording' ? 'Menyimpan...' : 'Simpan wording' }}
            </button>
          </div>
          <p class="admin-hint">
            Wording kedua menggantikan judul layar setelah countdown. Jika dikosongkan, judul bawaan digunakan. Durasi 0 langsung kembali ke layar utama.
          </p>
        </form>
      </section>

      <section v-else-if="activeSection === 'jedawaktu'" class="admin-section">
        <div class="admin-section-heading">
          <div>
            <p class="eyebrow">PENGATURAN WAKTU SHOLAT</p>
            <h2>{{ currentSection }}</h2>
          </div>
        </div>
        <form
          class="admin-form admin-form--compact"
          @submit.prevent="saveRecord('jedawaktu', 'masjid_jedawaktu', jedawaktuForm, {
            nama: jedawaktuForm.nama.trim(),
            jeda_solat: minutesToSqlTime(jedawaktuForm.minutes),
          }, resetJedawaktu)"
        >
          <label>
            Nama sholat
            <input v-model.trim="jedawaktuForm.nama" required maxlength="60" placeholder="Subuh" />
          </label>
          <label>
            Jeda setelah adzan (menit)
            <input
              v-model.number="jedawaktuForm.minutes"
              type="number"
              inputmode="numeric"
              min="1"
              max="1439"
              step="1"
              required
            />
          </label>
          <div class="admin-form-actions">
            <button class="admin-button" type="submit" :disabled="busy === 'jedawaktu'">
              {{ jedawaktuForm.id ? 'Simpan perubahan' : 'Tambah jeda sholat' }}
            </button>
            <button
              v-if="jedawaktuForm.id"
              class="admin-button admin-button--secondary"
              type="button"
              @click="resetJedawaktu"
            >
              Batal
            </button>
          </div>
          <p class="admin-hint">
            Nama harus cocok dengan Subuh, Dzuhur, Ashar, Maghrib, atau Isya agar countdown aktif.
          </p>
        </form>

        <div class="admin-record-list">
          <article v-for="record in adminData.jedawaktu" :key="record.id" class="admin-record-card">
            <div>
              <strong>{{ record.nama }}</strong>
              <p>{{ formatDelayMinutes(record.jeda_solat) }}</p>
            </div>
            <div class="admin-record-actions">
              <button class="admin-button admin-button--secondary" @click="editJedawaktu(record)">Edit</button>
              <button
                class="admin-button admin-button--danger"
                :disabled="busy === 'jedawaktu'"
                @click="removeRecord('jedawaktu', 'masjid_jedawaktu', record)"
              >
                Hapus
              </button>
            </div>
          </article>
          <p v-if="!adminData.jedawaktu.length" class="admin-empty">Belum ada jeda iqomah yang diatur.</p>
        </div>
      </section>

      <RouterLink class="admin-back-link" to="/">Lihat signage</RouterLink>
    </section>

    <nav class="admin-bottom-nav" aria-label="Navigasi data masjid">
      <button
        v-for="section in sections"
        :key="section.id"
        type="button"
        :class="{ 'admin-tab--active': activeSection === section.id }"
        @click="activeSection = section.id"
      >
        {{ section.label }}
      </button>
    </nav>
  </main>
</template>
