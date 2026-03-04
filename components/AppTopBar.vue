<script setup lang="ts">
const route = useRoute();
const hasSession = ref(false);
const isMobileMenuOpen = ref(false);

const syncSession = () => {
  if (!process.client) return;
  hasSession.value = Boolean(localStorage.getItem('token'));
};

const logout = async () => {
  if (process.client) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
  isMobileMenuOpen.value = false;
  hasSession.value = false;
  await navigateTo('/login');
};

onMounted(() => {
  syncSession();
  window.addEventListener('storage', syncSession);
});

onBeforeUnmount(() => {
  if (!process.client) return;
  window.removeEventListener('storage', syncSession);
});

watch(() => route.fullPath, () => {
  syncSession();
  isMobileMenuOpen.value = false;
});
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
    <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
      <NuxtLink to="/dashboard" class="text-sm font-semibold tracking-wide text-slate-800">
        CV IA
      </NuxtLink>

      <button
        v-if="hasSession"
        type="button"
        class="inline-flex items-center justify-center rounded-md border border-slate-300 px-2.5 py-2 text-slate-700 sm:hidden"
        :aria-expanded="isMobileMenuOpen"
        aria-label="Toggle menu"
        @click="isMobileMenuOpen = !isMobileMenuOpen"
      >
        <svg v-if="!isMobileMenuOpen" class="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <svg v-else class="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      </button>

      <nav v-if="hasSession" class="hidden items-center gap-2 sm:flex sm:gap-3">
        <NuxtLink
          to="/dashboard"
          class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          Dashboard
        </NuxtLink>
        <NuxtLink
          to="/profile"
          class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          Profile
        </NuxtLink>
        <NuxtLink
          to="/generate"
          class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          Generate
        </NuxtLink>
        <button
          type="button"
          @click="logout"
          class="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-100"
        >
          Log out
        </button>
      </nav>
    </div>

    <nav
      v-if="hasSession && isMobileMenuOpen"
      class="border-t border-slate-200 bg-white px-4 py-3 sm:hidden"
    >
      <div class="grid gap-2">
        <NuxtLink
          to="/dashboard"
          class="rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
        >
          Dashboard
        </NuxtLink>
        <NuxtLink
          to="/profile"
          class="rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
        >
          Profile
        </NuxtLink>
        <NuxtLink
          to="/generate"
          class="rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
        >
          Generate
        </NuxtLink>
        <button
          type="button"
          @click="logout"
          class="rounded-md border border-slate-300 px-3 py-2 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          Log out
        </button>
      </div>
    </nav>
  </header>
</template>
