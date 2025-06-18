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
  <div class="flex justify-center mt-16">
    <div class="w-full max-w-lg bg-white p-8 rounded shadow-md text-center">
      <h2 class="text-2xl font-bold mb-6">
        Welcome, {{ user.name }}
      </h2>

      <NuxtLink
        to="/profile"
        class="btn w-full mb-4"
      >
        ✏️ Edit Profile
      </NuxtLink>

      <NuxtLink
        to="/generate"
        class="btn w-full"
      >
        🚀 Create New Resume + Cover Letter
      </NuxtLink>
    </div>
  </div>
</template>

<style scoped>
.btn {
  @apply bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 transition;
}
</style>
