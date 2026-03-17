<script setup lang="ts">
const { initializeWebSession } = useSessionAuth();

onMounted(async () => {
  if (await initializeWebSession()) navigateTo('/dashboard');
});
</script>
<template>
  <div class="text-center py-20">
    <h1 class="text-5xl font-bold text-blue-700 mb-4">Resume & Cover Letter AI</h1>
    <p class="text-lg mb-6">Genera currículums y cartas personalizadas con IA</p>
    <NuxtLink to="/login" class="btn">Iniciar sesión</NuxtLink>
    <NuxtLink to="/register" class="btn ml-4">Registrarse</NuxtLink>
  </div>
</template>
