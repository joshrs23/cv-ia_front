<script setup lang="ts">
if (process.client && localStorage.getItem('token')) navigateTo('/dashboard');
const form = reactive({ name:'', email:'', password:'' });
const { $config } = useNuxtApp();

const register = async ()=> {
  const res:any = await $fetch(`${$config.public.apiBase}/users/register`, {
    method:'POST',
    body:form
  });
  if (res.success){
    localStorage.setItem('token', res.token);
    localStorage.setItem('user', JSON.stringify(res.user));
    navigateTo('/profile');
  } else {
    alert(res.message || 'Register failed');
  }
};
</script>

<template>
  <div class="max-w-md mx-auto mt-10">
    <h1 class="text-2xl font-bold mb-4">Sign up</h1>
    <input v-model="form.name" placeholder="Name" class="input"/>
    <input v-model="form.email" placeholder="Email" class="input"/>
    <input v-model="form.password" type="password" placeholder="Password" class="input"/>
    <button @click="register" class="btn">Register</button>
    <p class="mt-4 text-sm text-gray-600">
      Already have an account?
      <NuxtLink to="/login" class="text-blue-600 underline">Login here</NuxtLink>
    </p>
  </div>
</template>
