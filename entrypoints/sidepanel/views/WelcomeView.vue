<script lang="ts" setup>
import saxophoneUrl from '@/assets/saxophone.svg?url';
defineEmits<{ navigate: [view: string] }>();
</script>

<template>
  <div class="welcome">
    <img :src="saxophoneUrl" class="icon" alt="saxophone" />
    <h1>Solo Posting</h1>
    <p class="desc">I post alone. You post alone. Alone together.</p>
    <button class="btn-primary" @click="$emit('navigate', 'connect')">
      Get started
    </button>
  </div>
</template>

<style scoped>
.welcome {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 32px 24px;
  gap: 12px;
  text-align: center;
}
.icon {
  width: 64px;
  height: 64px;
  margin-bottom: 4px;
}
h1 {
  font-size: 20px;
  font-weight: 700;
}
.desc {
  color: var(--color-text-muted);
  line-height: 1.5;
  margin-bottom: 24px;
}
.btn-primary {
  width: 100%;
  max-width: 240px;
  padding: 12px;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
</style>
