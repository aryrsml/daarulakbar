<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { supabase, supabaseConfigError } from '../lib/supabase';

const route = useRoute();
const router = useRouter();
const email = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);

async function signIn() {
  error.value = '';
  if (!supabase) {
    error.value = supabaseConfigError ||
      'Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY dengan kredensial publik proyek pada file .env.';
    return;
  }

  loading.value = true;
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: email.value,
    password: password.value,
  });
  loading.value = false;

  if (signInError) {
    error.value = signInError.message;
    return;
  }
  await router.replace('/admin');
}
</script>

<template>
  <main class="admin-page">
    <form class="admin-card" @submit.prevent="signIn">
      <p class="eyebrow">MASJID DAARUL AKBAR</p>
      <h1>Masuk Admin</h1>
      <p v-if="route.query.setup === 'invalid'" class="form-error" role="alert">
        {{ supabaseConfigError }}
      </p>
      <p v-else-if="route.query.setup" class="form-hint">
        Atur VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env. Gunakan anon/publishable key, bukan service-role key.
      </p>
      <p v-if="route.query.unauthorized" class="form-error" role="alert">
        Akun ini belum memiliki akses admin masjid.
      </p>
      <label>
        Email
        <input v-model.trim="email" type="email" autocomplete="username" required />
      </label>
      <label>
        Password
        <input v-model="password" type="password" autocomplete="current-password" required />
      </label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <button class="admin-button" type="submit" :disabled="loading">
        {{ loading ? 'Memeriksa...' : 'Masuk' }}
      </button>
      <RouterLink class="back-link" to="/">Kembali ke signage</RouterLink>
    </form>
  </main>
</template>
