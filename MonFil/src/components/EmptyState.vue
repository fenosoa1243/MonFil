<template>
  <div class="empty-state">
    <ion-icon :icon="icon" class="empty-icon" aria-hidden="true" />
    <h3>{{ title }}</h3>
    <p v-if="message">{{ message }}</p>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { IonIcon } from '@ionic/vue';

defineProps<{
  icon: string;
  title: string;
  message?: string;
}>();
</script>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 48px 24px;
}

.empty-icon {
  font-size: 64px;
  color: var(--ion-color-medium);
  margin-bottom: 8px;
}

h3 {
  margin: 8px 0 4px;
}

p {
  margin: 0 0 16px;
  color: var(--ion-color-medium);
}
</style>
