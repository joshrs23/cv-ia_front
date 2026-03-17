<script setup lang="ts">
const form = reactive({ name:'', email:'', password:'' });
const { $config } = useNuxtApp();
const errorMessage = ref('');
const { initializeWebSession, setAccessToken } = useSessionAuth();

onMounted(async () => {
  if (await initializeWebSession()) navigateTo('/dashboard');
});

const register = async ()=> {
  errorMessage.value = '';
  try {
    const res:any = await $fetch(`${$config.public.apiBase}/users/register`, {
      method:'POST',
      credentials: 'include',
      body:{ ...form, clientType: 'web' }
    });
    if (res.success){
      if (!res.user?.cvLanguage) res.user.cvLanguage = 'English';
      setAccessToken(res.accessToken || res.token || null);
      localStorage.setItem('user', JSON.stringify(res.user));
      navigateTo('/profile');
    } else {
      errorMessage.value = res.message || 'Register failed';
    }
  } catch (err:any) {
    errorMessage.value = err?.data?.message || err?.message || 'Register failed';
  }
};
</script>

<template>
  <div class="max-w-md mx-auto mt-10">
    <h1 class="text-2xl font-bold mb-4">Sign up</h1>
    <InlineNotice :message="errorMessage" type="error" />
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
