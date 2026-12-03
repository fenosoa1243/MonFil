<template>
  <ion-item button :detail="true" @click="emit('open', entry)">
    <span slot="start" class="dot" :style="{ backgroundColor: entry.list.color }" />

    <ion-label class="ion-text-wrap">
      <h3>{{ entry.task.title }}</h3>
      <p>{{ entry.list.title }}</p>
      <p v-if="entry.task.dueDate" :class="{ overdue }">
        {{ formatDateTime(entry.task.dueDate) }}
      </p>
    </ion-label>

    <ion-badge slot="end" :color="PRIORITY_COLORS[entry.task.priority]">
      {{ PRIORITY_LABELS[entry.task.priority] }}
    </ion-badge>
  </ion-item>
</template>

<script setup lang="ts">
import { IonBadge, IonItem, IonLabel } from '@ionic/vue';
import type { TaskEntry } from '@/composables/useAllTasks';
import { formatDateTime } from '@/utils/date';
import { PRIORITY_COLORS, PRIORITY_LABELS } from '@/utils/tasks';

defineProps<{
  entry: TaskEntry;
  overdue?: boolean;
}>();

const emit = defineEmits<{
  (e: 'open', entry: TaskEntry): void;
}>();
</script>

<style scoped>
.dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  margin-inline-end: 4px;
}

.overdue {
  color: var(--ion-color-danger);
}
</style>
