import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { isPublicSupabaseKey } from './src/lib/publicSupabaseKey.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const configuredKey = env.VITE_SUPABASE_ANON_KEY || '';
  const publicKey = isPublicSupabaseKey(configuredKey) ? configuredKey : '';
  const keyError = configuredKey && !publicKey
    ? 'VITE_SUPABASE_ANON_KEY bukan anon/publishable key publik. Key rahasia diblokir dari bundle browser.'
    : '';

  if (keyError) console.warn(keyError);

  return {
    plugins: [vue()],
    envPrefix: [],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(env.VITE_SUPABASE_URL || ''),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(publicKey),
      'import.meta.env.VITE_SUPABASE_CONFIG_ERROR': JSON.stringify(keyError),
    },
  };
});
