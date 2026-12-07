<script setup lang="ts">
const { signInWithGoogle } = useSessionAuth()
const loading = ref(false)
const errorMessage = ref('')

const signIn = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const user = await signInWithGoogle()
    await navigateTo(user.ftime ? '/profile' : '/dashboard')
  } catch (error: any) {
    if (error?.code === 'auth/popup-closed-by-user') return
    errorMessage.value = error?.data?.message || error?.message || 'Unable to sign in with Google.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <InlineNotice :message="errorMessage" type="error" />
    <button
      type="button"
      class="inline-flex w-full items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
      :disabled="loading"
      @click="signIn"
    >
      {{ loading ? 'Signing in…' : 'Continue with Google' }}
    </button>
  </div>
</template>
