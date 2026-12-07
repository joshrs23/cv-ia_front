<script setup lang="ts">
const { initializeWebSession } = useSessionAuth()

onMounted(async () => {
  if (await initializeWebSession()) await navigateTo('/dashboard')
})
</script>

<template>
  <div class="mx-auto mt-10 max-w-md">
    <h1 class="mb-4 text-2xl font-bold">Login</h1>
    <GoogleSignIn />
    <p class="mt-4 text-sm text-gray-600">
      Don't have an account?
      <NuxtLink to="/register" class="text-blue-600 underline">Register</NuxtLink>
    </p>
  </div>
</template>
