<script setup lang="ts">
const props = withDefaults(defineProps<{
  message: string
  type?: 'error' | 'success'
}>(), {
  type: 'error'
});
</script>

<template>
  <p
    v-if="props.message"
    :class="[
      'mb-3 rounded border px-3 py-2 text-sm',
      props.type === 'error'
        ? 'border-red-300 bg-red-50 text-red-700'
        : 'border-green-300 bg-green-50 text-green-700'
    ]"
    role="alert"
  >
    {{ props.message }}
  </p>
</template>
