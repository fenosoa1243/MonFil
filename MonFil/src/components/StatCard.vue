<template>
  <div class="stat-card" :style="accentStyle">
    <div class="icon">
      <ion-icon :icon="icon" aria-hidden="true" />
    </div>
    <div class="texts">
      <ion-skeleton-text v-if="loading" :animated="true" class="skeleton" />
      <span v-else class="value">{{ value }}</span>
      <span class="label">{{ label }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IonIcon, IonSkeletonText } from '@ionic/vue';

const props = withDefaults(
  defineProps<{
    icon: string;
    label: string;
    value: number | string;
    /** Couleur Ionic : primary, secondary, tertiary, success, warning, danger… */
    color?: string;
    loading?: boolean;
  }>(),
  { color: 'primary', loading: false }
);

const accentStyle = computed(() => ({
  '--accent': `var(--ion-color-${props.color})`,
  '--accent-rgb': `var(--ion-color-${props.color}-rgb)`,
}));
</script>

<style scoped>
.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border-radius: 16px;
  background: var(--ion-color-step-50, #f2f2f2);
}

.icon {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.15);
}

.texts {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.value {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.1;
}

.label {
  font-size: 0.8rem;
  color: var(--ion-color-medium);
}

.skeleton {
  width: 40px;
  height: 1.5rem;
  margin: 0 0 4px;
}
</style>
