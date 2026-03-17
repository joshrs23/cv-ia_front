<script setup lang="ts">
const form = reactive({ email:'', password:'' });
const { $config } = useNuxtApp();
const errorMessage = ref('');
const showPassword = ref(false);
const { initializeWebSession, setAccessToken } = useSessionAuth();

onMounted(async () => {
  if (await initializeWebSession()) navigateTo('/dashboard');
});

const login = async ()=> {
  errorMessage.value = '';
  try {
    const res:any = await $fetch(`${$config.public.apiBase}/users/login`, {
      method:'POST',
      credentials: 'include',
      body:{ ...form, clientType: 'web' }
    });
    if (res.success){
      if (!res.user?.cvLanguage) res.user.cvLanguage = 'English';
      setAccessToken(res.accessToken || res.token || null);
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
    <form @submit.prevent="login">
      <input v-model="form.email" placeholder="Email" class="input"/>
      <div class="relative">
        <input
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          placeholder="Password"
          class="input pr-10"
        />
        <button
          type="button"
          class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
          :aria-label="showPassword ? 'Hide password' : 'Show password'"
          @click="showPassword = !showPassword"
        >
          <svg v-if="!showPassword" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current" stroke-width="2">
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
          <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current" stroke-width="2">
            <path d="m3 3 18 18"/>
            <path d="M10.6 10.6A2 2 0 0 0 12 14a2 2 0 0 0 1.4-.6"/>
            <path d="M9.9 5.1A11.8 11.8 0 0 1 12 5c6.5 0 10 7 10 7a14.5 14.5 0 0 1-4.1 4.8"/>
            <path d="M6.6 6.6A14.8 14.8 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 4-.8"/>
          </svg>
        </button>
      </div>
      <button type="submit" class="btn">Login</button>
    </form>
    <p class="mt-4 text-sm text-gray-600">
      Don't have an account?
      <NuxtLink to="/register" class="text-blue-600 underline">Register</NuxtLink>
    </p>
  </div>
</template>
