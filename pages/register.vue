<script setup lang="ts">
const { initializeWebSession } = useSessionAuth()

onMounted(async () => {
  if (await initializeWebSession()) await navigateTo('/dashboard')
})
</script>

<template>
  <div class="mx-auto mt-10 max-w-md">
    <h1 class="mb-4 text-2xl font-bold">Sign up</h1>
    <GoogleSignIn />
    <p class="mt-4 text-sm text-gray-600">
      Already have an account?
      <NuxtLink to="/login" class="text-blue-600 underline">Login here</NuxtLink>
    </p>
  </div>
</template>
