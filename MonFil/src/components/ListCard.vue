<template>
  <ion-card
    class="list-card"
    role="link"
    tabindex="0"
    @click="emit('open', list)"
    @keyup.enter="emit('open', list)"
  >
    <div class="accent" :style="{ backgroundColor: list.color }" />

    <ion-card-content>
      <div class="top">
        <img v-if="list.imageUrl" :src="list.imageUrl" alt="" class="thumb" />
        <div class="texts">
          <h3>{{ list.title }}</h3>
          <p v-if="list.description" class="description">{{ list.description }}</p>
        </div>
        <ion-button
          fill="clear"
          size="small"
          color="medium"
          aria-label="Actions de la liste"
          @click.stop="emit('menu', list)"
        >
          <ion-icon slot="icon-only" :icon="ellipsisVertical" />
        </ion-button>
      </div>

      <div class="progress">
        <ion-progress-bar
          :value="stats.progress / 100"
          :style="{ '--progress-background': list.color }"
        />
        <div class="meta">
          <span>{{ label }}</span>
          <span>{{ stats.progress }} %</span>
        </div>
      </div>
    </ion-card-content>
  </ion-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IonButton, IonCard, IonCardContent, IonIcon, IonProgressBar } from '@ionic/vue';
import { ellipsisVertical } from 'ionicons/icons';
import { useListProgress } from '@/composables/useListProgress';
import type { TaskList } from '@/types/list';

const props = defineProps<{
  list: TaskList;
}>();

const emit = defineEmits<{
  (e: 'open', list: TaskList): void;
  (e: 'menu', list: TaskList): void;
}>();

const { stats } = useListProgress(() => props.list.id);

const label = computed(() => {
  if (stats.value.total === 0) return 'Aucune tâche';
  const plural = stats.value.completed > 1 ? 's' : '';
  return `${stats.value.completed} / ${stats.value.total} terminée${plural}`;
});
</script>

<style scoped>
.list-card {
  cursor: pointer;
  border-radius: 16px;
  overflow: hidden;
}

.accent {
  height: 6px;
}

.top {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.thumb {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  object-fit: cover;
  flex-shrink: 0;
}

.texts {
  flex: 1;
  min-width: 0;
}

h3 {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--ion-text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.description {
  margin: 4px 0 0;
  font-size: 0.9rem;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.progress {
  margin-top: 16px;
}

ion-progress-bar {
  height: 8px;
  border-radius: 4px;
}

.meta {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 0.85rem;
  color: var(--ion-color-medium);
}
</style>
