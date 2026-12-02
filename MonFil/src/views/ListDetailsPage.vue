<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/tabs/lists" text="" />
        </ion-buttons>
        <ion-title>{{ list?.title ?? 'Liste' }}</ion-title>
        <ion-buttons v-if="list" slot="end">
          <ion-button aria-label="Modifier la liste" @click="listModalOpen = true">
            <ion-icon slot="icon-only" :icon="createOutline" />
          </ion-button>
          <ion-button aria-label="Supprimer la liste" color="danger" @click="onDeleteList">
            <ion-icon slot="icon-only" :icon="trashOutline" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <div v-if="loading" class="center">
        <ion-spinner name="crescent" />
      </div>

      <empty-state
        v-else-if="error"
        :icon="alertCircleOutline"
        title="Une erreur est survenue"
        :message="error"
      />

      <empty-state
        v-else-if="notFound && !deleting"
        :icon="alertCircleOutline"
        title="Liste introuvable"
        message="Cette liste n'existe plus ou a été supprimée."
      >
        <ion-button router-link="/tabs/lists">Retour aux listes</ion-button>
      </empty-state>

      <template v-else-if="list">
        <section class="summary" :style="{ borderTopColor: list.color }">
          <img v-if="list.imageUrl" :src="list.imageUrl" alt="" class="cover" />
          <p v-if="list.description" class="description">{{ list.description }}</p>

          <div class="progress-row">
            <ion-progress-bar
              :value="stats.progress / 100"
              :style="{ '--progress-background': list.color }"
            />
            <strong>{{ stats.progress }} %</strong>
          </div>

          <div class="stats">
            <div class="stat">
              <span class="value">{{ stats.total }}</span>
              <span class="label">Total</span>
            </div>
            <div class="stat">
              <span class="value">{{ stats.completed }}</span>
              <span class="label">Terminées</span>
            </div>
            <div class="stat">
              <span class="value">{{ stats.remaining }}</span>
              <span class="label">Restantes</span>
            </div>
          </div>
        </section>

        <ion-segment :value="filter" class="filters" @ionChange="onFilterChange">
          <ion-segment-button value="all">
            <ion-label>Toutes</ion-label>
          </ion-segment-button>
          <ion-segment-button value="pending">
            <ion-label>En cours</ion-label>
          </ion-segment-button>
          <ion-segment-button value="completed">
            <ion-label>Terminées</ion-label>
          </ion-segment-button>
        </ion-segment>

        <ion-list v-if="filteredTasks.length > 0" lines="full" class="tasks">
          <task-item
            v-for="task in filteredTasks"
            :key="task.id"
            :task="task"
            @open="openTask"
            @toggle="onToggle"
            @delete="onDeleteTask"
          />
        </ion-list>

        <empty-state v-else :icon="documentTextOutline" :title="emptyTitle">
          <ion-button v-if="filter === 'all'" @click="openCreateTask">Ajouter une tâche</ion-button>
        </empty-state>
      </template>

      <div v-else class="center">
        <ion-spinner name="crescent" />
      </div>

      <ion-fab v-if="list" slot="fixed" vertical="bottom" horizontal="end">
        <ion-fab-button aria-label="Nouvelle tâche" @click="openCreateTask">
          <ion-icon :icon="add" />
        </ion-fab-button>
      </ion-fab>
    </ion-content>

    <list-form-modal :is-open="listModalOpen" :list="list" @close="listModalOpen = false" />
    <task-form-modal
      :is-open="taskModalOpen"
      :list-id="listId"
      :task="null"
      @close="taskModalOpen = false"
    />
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonLabel,
  IonList,
  IonPage,
  IonProgressBar,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonRouter,
} from '@ionic/vue';
import {
  add,
  alertCircleOutline,
  createOutline,
  documentTextOutline,
  trashOutline,
} from 'ionicons/icons';
import EmptyState from '@/components/EmptyState.vue';
import ListFormModal from '@/components/ListFormModal.vue';
import TaskFormModal from '@/components/TaskFormModal.vue';
import TaskItem from '@/components/TaskItem.vue';
import { useListDetails } from '@/composables/useListDetails';
import { useLists } from '@/composables/useLists';
import { useTasks } from '@/composables/useTasks';
import type { Task, TaskFilter } from '@/types/task';
import { confirmDialog, showToast } from '@/utils/feedback';
import { getErrorMessage } from '@/utils/firebaseErrors';

const route = useRoute();
const router = useRouter();
const ionRouter = useIonRouter();
const { deleteList } = useLists();
const { toggleTaskStatus, removeTask } = useTasks();

// On ne retient que des identifiants valides : pendant la transition de sortie,
// Ionic peut brièvement exposer une route sans paramètre.
const listId = ref(String(route.params.id ?? ''));
watch(
  () => route.params.id,
  (id) => {
    if (typeof id === 'string' && id) listId.value = id;
  }
);

const { list, filteredTasks, stats, filter, loading, notFound, error } = useListDetails(listId);

const listModalOpen = ref(false);
const taskModalOpen = ref(false);
const deleting = ref(false);

const emptyTitle = computed(() => {
  if (filter.value === 'pending') return 'Aucune tâche en cours';
  if (filter.value === 'completed') return 'Aucune tâche terminée';
  return 'Aucune tâche dans cette liste';
});

function onFilterChange(event: CustomEvent) {
  const value = event.detail.value;
  if (value === 'all' || value === 'pending' || value === 'completed') {
    filter.value = value as TaskFilter;
  }
}

function openCreateTask() {
  taskModalOpen.value = true;
}

function openTask(task: Task) {
  router.push(`/tabs/lists/${listId.value}/tasks/${task.id}`);
}

async function onToggle(task: Task) {
  try {
    await toggleTaskStatus(listId.value, task);
  } catch (err) {
    await showToast(getErrorMessage(err), 'danger');
  }
}

async function onDeleteTask(task: Task) {
  const confirmed = await confirmDialog({
    header: 'Supprimer la tâche',
    message: `« ${task.title} » sera supprimée définitivement.`,
    confirmText: 'Supprimer',
  });
  if (!confirmed) return;

  try {
    await removeTask(listId.value, task.id);
    await showToast('Tâche supprimée.', 'success');
  } catch (err) {
    await showToast(getErrorMessage(err), 'danger');
  }
}

async function onDeleteList() {
  if (!list.value) return;
  const target = list.value;

  const confirmed = await confirmDialog({
    header: 'Supprimer la liste',
    message: `« ${target.title} » et toutes ses tâches seront supprimées définitivement.`,
    confirmText: 'Supprimer',
  });
  if (!confirmed) return;

  deleting.value = true; // évite d'afficher « Liste introuvable » pendant la suppression
  try {
    await deleteList(target.id);
    await showToast('Liste supprimée.', 'success');
    ionRouter.navigate('/tabs/lists', 'back', 'replace');
  } catch (err) {
    deleting.value = false;
    await showToast(getErrorMessage(err), 'danger');
  }
}
</script>

<style scoped>
.center {
  display: flex;
  justify-content: center;
  padding: 64px 0;
}

.summary {
  margin: 12px;
  padding: 16px;
  border-radius: 16px;
  border-top: 6px solid var(--ion-color-primary);
  background: var(--ion-color-step-50, #f2f2f2);
}

.cover {
  width: 100%;
  max-height: 180px;
  object-fit: cover;
  border-radius: 12px;
  margin-bottom: 12px;
}

.description {
  margin: 0 0 16px;
}

.progress-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

ion-progress-bar {
  height: 10px;
  border-radius: 5px;
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 16px;
  text-align: center;
}

.stat .value {
  display: block;
  font-size: 1.5rem;
  font-weight: 700;
}

.stat .label {
  font-size: 0.8rem;
  color: var(--ion-color-medium);
}

.filters {
  margin: 4px 12px 8px;
  width: calc(100% - 24px);
}

.tasks {
  padding-bottom: 96px; /* espace pour le bouton flottant */
}
</style>
