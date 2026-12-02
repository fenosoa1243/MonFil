<template>
  <ion-item-sliding ref="sliding">
    <ion-item button :detail="false" @click="emit('open', task)">
      <ion-button
        slot="start"
        fill="clear"
        class="status-button"
        :aria-label="completed ? 'Remettre en cours' : 'Marquer comme terminée'"
        @click.stop="emit('toggle', task)"
      >
        <ion-icon
          slot="icon-only"
          :icon="completed ? checkmarkCircle : ellipseOutline"
          :color="completed ? 'success' : 'medium'"
        />
      </ion-button>

      <ion-label class="ion-text-wrap">
        <h3 :class="{ done: completed }">{{ task.title }}</h3>
        <p v-if="task.dueDate" :class="{ overdue: isOverdue(task) }">
          <ion-icon :icon="timeOutline" />
          {{ formatDateTime(task.dueDate) }}
        </p>
      </ion-label>

      <ion-thumbnail v-if="task.imageUrl" slot="end" class="thumb">
        <img :src="task.imageUrl" alt="" />
      </ion-thumbnail>

      <ion-badge slot="end" :color="PRIORITY_COLORS[task.priority]">
        {{ PRIORITY_LABELS[task.priority] }}
      </ion-badge>
    </ion-item>

    <ion-item-options side="end">
      <ion-item-option color="danger" @click="onDelete">
        <ion-icon slot="icon-only" :icon="trashOutline" />
      </ion-item-option>
    </ion-item-options>
  </ion-item-sliding>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  IonBadge,
  IonButton,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonThumbnail,
} from '@ionic/vue';
import { checkmarkCircle, ellipseOutline, timeOutline, trashOutline } from 'ionicons/icons';
import type { Task } from '@/types/task';
import { formatDateTime } from '@/utils/date';
import { PRIORITY_COLORS, PRIORITY_LABELS, isOverdue } from '@/utils/tasks';

const props = defineProps<{
  task: Task;
}>();

const emit = defineEmits<{
  (e: 'open', task: Task): void;
  (e: 'toggle', task: Task): void;
  (e: 'delete', task: Task): void;
}>();

const sliding = ref<InstanceType<typeof IonItemSliding> | null>(null);
const completed = computed(() => props.task.status === 'completed');

async function onDelete() {
  await sliding.value?.$el.close();
  emit('delete', props.task);
}
</script>

<style scoped>
.status-button {
  margin-inline: 0 8px;
}

h3.done {
  text-decoration: line-through;
  color: var(--ion-color-medium);
}

.overdue {
  color: var(--ion-color-danger);
}

.thumb {
  --size: 44px;
  --border-radius: 8px;
  margin-inline: 8px 0;
}
</style>
