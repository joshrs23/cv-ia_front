<script setup lang="ts">
const config = useRuntimeConfig();
const user   = reactive<any>({});
let token: string | null = null;

onMounted(async () => {
  if (process.client) {
    token = localStorage.getItem('token');
    if (!token) return navigateTo('/login');

    const res: any = await $fetch(`${config.public.apiBase}/users/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.success) return navigateTo('/login');
    if (res.user.ftime) return navigateTo('/profile');

    localStorage.setItem('user', JSON.stringify(res.user));
    Object.assign(user, res.user);
  }
});
</script>

<template>
  <div class="mx-auto max-w-4xl">
    <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        Welcome, {{ user.name || 'User' }}
      </h1>
      <p class="mt-2 text-sm text-slate-600">
        Choose what you want to do next.
      </p>
    </section>

    <section class="mt-6 grid gap-4 sm:grid-cols-2 sm:gap-5">
      <NuxtLink to="/profile" class="action-card">
        <span class="icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" aria-hidden="true">
            <path d="M4 20h4l10-10-4-4L4 16v4Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="m12 6 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
        <div>
          <p class="font-semibold text-slate-900">Edit Profile</p>
          <p class="mt-1 text-sm text-slate-600">Update your personal and professional data.</p>
        </div>
      </NuxtLink>

      <NuxtLink to="/generate" class="action-card">
        <span class="icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" aria-hidden="true">
            <path d="M5 19h14M7 16h10M9 13h6M12 4v6m0 0 3-3m-3 3-3-3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
        <div>
          <p class="font-semibold text-slate-900">Create Resume + Cover Letter</p>
          <p class="mt-1 text-sm text-slate-600">Generate a tailored ATS-friendly application.</p>
        </div>
      </NuxtLink>
    </section>
  </div>
</template>

<style scoped>
.action-card {
  @apply flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow;
}

.icon-wrap {
  @apply inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700;
}
</style>
