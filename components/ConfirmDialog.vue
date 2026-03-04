<template>
  <transition name="confirm-fade">
    <div v-if="open" class="confirm-backdrop" @click.self="$emit('cancel')">
      <div class="confirm-card" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <h3 id="confirm-title" class="confirm-title">{{ title || 'Confirm action' }}</h3>
        <p class="confirm-message">{{ message || 'Are you sure?' }}</p>
        <div class="confirm-actions">
          <button type="button" class="btn-cancel" @click="$emit('cancel')">{{ cancelText || 'No' }}</button>
          <button type="button" class="btn-confirm" @click="$emit('confirm')">{{ confirmText || 'Yes' }}</button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '' },
  message: { type: String, default: '' },
  confirmText: { type: String, default: 'Yes' },
  cancelText: { type: String, default: 'No' }
})

defineEmits(['confirm', 'cancel'])
</script>

<style scoped>
.confirm-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 120;
  padding: 1rem;
}
.confirm-card {
  width: min(460px, 100%);
  border-radius: 14px;
  border: 1px solid #dbeafe;
  background: #ffffff;
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.2);
  padding: 1rem;
}
.confirm-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: #0f172a;
}
.confirm-message {
  margin: 0.55rem 0 0;
  color: #475569;
  font-size: 0.92rem;
  line-height: 1.45;
}
.confirm-actions {
  margin-top: 1rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.55rem;
}
.btn-cancel,
.btn-confirm {
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 0.45rem 0.9rem;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}
.btn-cancel {
  border-color: #cbd5e1;
  background: #fff;
  color: #334155;
}
.btn-cancel:hover {
  background: #f8fafc;
}
.btn-confirm {
  border-color: #fecaca;
  background: #b91c1c;
  color: #fff;
}
.btn-confirm:hover {
  background: #991b1b;
}
.confirm-fade-enter-active,
.confirm-fade-leave-active {
  transition: opacity 0.16s ease;
}
.confirm-fade-enter-from,
.confirm-fade-leave-to {
  opacity: 0;
}
</style>
