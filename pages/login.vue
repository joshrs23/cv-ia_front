<script setup lang="ts">
if (process.client && localStorage.getItem('token')) navigateTo('/dashboard');
const form = reactive({ email:'', password:'' });
const { $config } = useNuxtApp();
const errorMessage = ref('');

const login = async ()=> {
  errorMessage.value = '';
  try {
    const res:any = await $fetch(`${$config.public.apiBase}/users/login`, {
      method:'POST',
      body:form
    });
    if (res.success){
      localStorage.setItem('token', res.token);
      localStorage.setItem('user', JSON.stringify(res.user));
      navigateTo('/dashboard');
    } else {
      errorMessage.value = res.message || 'Login failed';
    }
  } catch (err:any) {
    errorMessage.value = err?.data?.message || err?.message || 'Login failed';
  }
};
</script>

<template>
  <div class="max-w-md mx-auto mt-10">
    <h1 class="text-2xl font-bold mb-4">Login</h1>
    <InlineNotice :message="errorMessage" type="error" />
    <input v-model="form.email" placeholder="Email" class="input"/>
    <input v-model="form.password" type="password" placeholder="Password" class="input"/>
    <button @click="login" class="btn">Login</button>
    <p class="mt-4 text-sm text-gray-600">
      Don’t have an account?
      <NuxtLink to="/register" class="text-blue-600 underline">Register</NuxtLink>
    </p>
  </div>
</template>
