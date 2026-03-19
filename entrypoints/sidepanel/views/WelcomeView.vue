<script lang="ts" setup>
defineEmits<{ navigate: [view: string] }>();
</script>

<template>
  <div class="welcome">
    <div class="icon">🐘</div>
    <h1>Soloposting</h1>
    <p class="desc">Post to Mastodon directly from your browser sidebar.</p>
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
  font-size: 48px;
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
