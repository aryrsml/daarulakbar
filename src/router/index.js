import { createRouter, createWebHistory } from 'vue-router';
import { supabase, supabaseConfigError } from '../lib/supabase';
import AdminDashboardView from '../views/AdminDashboardView.vue';
import AdminLoginView from '../views/AdminLoginView.vue';
import SignageView from '../views/SignageView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: SignageView },
    { path: '/admin/login', component: AdminLoginView, meta: { guestOnly: true } },
    { path: '/admin', component: AdminDashboardView, meta: { requiresAuth: true } },
  ],
});

router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth && !to.meta.guestOnly) return true;
  if (!supabase) {
    if (!to.meta.requiresAuth) return true;
    return supabaseConfigError ? '/admin/login?setup=invalid' : '/admin/login?setup=required';
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const isMasjidAdmin = data.session?.user.app_metadata?.masjid_admin === true;
  if (to.meta.requiresAuth && !isMasjidAdmin) {
    return data.session ? '/admin/login?unauthorized=true' : '/admin/login';
  }
  if (to.meta.guestOnly && isMasjidAdmin) return '/admin';
  return true;
});

export default router;
