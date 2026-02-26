<script setup lang="ts">
const route = useRoute();
const hasSession = ref(false);

const syncSession = () => {
  if (!process.client) return;
  hasSession.value = Boolean(localStorage.getItem('token'));
};

const logout = async () => {
  if (process.client) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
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
});
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
    <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
      <NuxtLink to="/dashboard" class="text-sm font-semibold tracking-wide text-slate-800">
        CV IA
      </NuxtLink>

      <nav v-if="hasSession" class="flex items-center gap-2 sm:gap-3">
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
  </header>
</template>
