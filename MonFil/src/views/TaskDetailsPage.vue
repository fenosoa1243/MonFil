<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button :default-href="backHref" text="" />
        </ion-buttons>
        <ion-title>Tâche</ion-title>
        <ion-buttons v-if="task" slot="end">
          <ion-button aria-label="Modifier la tâche" @click="modalOpen = true">
            <ion-icon slot="icon-only" :icon="createOutline" />
          </ion-button>
          <ion-button aria-label="Supprimer la tâche" color="danger" @click="onDelete">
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
        title="Tâche introuvable"
        message="Cette tâche n'existe plus ou a été supprimée."
      >
        <ion-button :router-link="backHref">Retour à la liste</ion-button>
      </empty-state>

      <div v-else-if="task" class="task">
        <div class="chips">
          <ion-chip :color="completed ? 'success' : 'medium'">
            <ion-icon :icon="completed ? checkmarkCircle : ellipseOutline" />
            <ion-label>{{ completed ? 'Terminée' : 'En cours' }}</ion-label>
          </ion-chip>
          <ion-chip :color="PRIORITY_COLORS[task.priority]">
            <ion-label>Priorité {{ PRIORITY_LABELS[task.priority].toLowerCase() }}</ion-label>
          </ion-chip>
          <ion-chip v-if="isOverdue(task)" color="danger">
            <ion-label>En retard</ion-label>
          </ion-chip>
        </div>

        <h1 :class="{ done: completed }">{{ task.title }}</h1>
        <p v-if="list" class="list-name">
          <ion-icon :icon="folderOutline" /> {{ list.title }}
        </p>

        <p v-if="task.description" class="description">{{ task.description }}</p>
        <p v-else class="description muted">Aucune description.</p>

        <img v-if="task.imageUrl" :src="task.imageUrl" alt="Image de la tâche" class="image" />

        <ion-list inset lines="full">
          <ion-item>
            <ion-icon slot="start" :icon="timeOutline" />
            <ion-label>
              <p>Échéance</p>
              <h3 :class="{ overdue: isOverdue(task) }">
                {{ task.dueDate ? formatDateTime(task.dueDate) : 'Aucune date limite' }}
              </h3>
            </ion-label>
          </ion-item>
          <ion-item v-if="task.completedAt">
            <ion-icon slot="start" :icon="checkmarkDoneOutline" />
            <ion-label>
              <p>Terminée le</p>
              <h3>{{ formatDateTime(task.completedAt) }}</h3>
            </ion-label>
          </ion-item>
          <ion-item>
            <ion-icon slot="start" :icon="calendarOutline" />
            <ion-label>
              <p>Créée le</p>
              <h3>{{ formatDateTime(task.createdAt) }}</h3>
            </ion-label>
          </ion-item>
          <ion-item>
            <ion-icon slot="start" :icon="refreshOutline" />
            <ion-label>
              <p>Dernière modification</p>
              <h3>{{ formatDateTime(task.updatedAt) }}</h3>
            </ion-label>
          </ion-item>
        </ion-list>

        <ion-button
          expand="block"
          :color="completed ? 'medium' : 'success'"
          :disabled="toggling"
          class="toggle"
          @click="onToggle"
        >
          <ion-spinner v-if="toggling" name="crescent" />
          <template v-else>
            <ion-icon slot="start" :icon="completed ? arrowUndoOutline : checkmarkDoneOutline" />
            {{ completed ? 'Remettre en cours' : 'Marquer comme terminée' }}
          </template>
        </ion-button>
      </div>
    </ion-content>

    <task-form-modal :is-open="modalOpen" :list-id="listId" :task="task" @close="modalOpen = false" />
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonRouter,
} from '@ionic/vue';
import {
  alertCircleOutline,
  arrowUndoOutline,
  calendarOutline,
  checkmarkCircle,
  checkmarkDoneOutline,
  createOutline,
  ellipseOutline,
  folderOutline,
  refreshOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';
import EmptyState from '@/components/EmptyState.vue';
import TaskFormModal from '@/components/TaskFormModal.vue';
import { useTaskDetails } from '@/composables/useTaskDetails';
import { useTasks } from '@/composables/useTasks';
import { formatDateTime } from '@/utils/date';
import { confirmDialog, showToast } from '@/utils/feedback';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { PRIORITY_COLORS, PRIORITY_LABELS, isOverdue } from '@/utils/tasks';

const route = useRoute();
const ionRouter = useIonRouter();
const { toggleTaskStatus, removeTask } = useTasks();

// On ne retient que des identifiants valides (voir ListDetailsPage)
const listId = ref(String(route.params.id ?? ''));
const taskId = ref(String(route.params.taskId ?? ''));

watch(
  () => route.params.id,
  (id) => {
    if (typeof id === 'string' && id) listId.value = id;
  }
);
watch(
  () => route.params.taskId,
  (id) => {
    if (typeof id === 'string' && id) taskId.value = id;
  }
);

const { task, list, loading, notFound, error } = useTaskDetails(listId, taskId);

const backHref = computed(() => `/tabs/lists/${listId.value}`);
const completed = computed(() => task.value?.status === 'completed');

const modalOpen = ref(false);
const toggling = ref(false);
const deleting = ref(false);

async function onToggle() {
  if (!task.value || toggling.value) return;

  toggling.value = true;
  try {
    const next = await toggleTaskStatus(listId.value, task.value);
    await showToast(next === 'completed' ? 'Tâche terminée.' : 'Tâche remise en cours.', 'success');
  } catch (err) {
    await showToast(getErrorMessage(err), 'danger');
  } finally {
    toggling.value = false;
  }
}

async function onDelete() {
  if (!task.value) return;
  const target = task.value;

  const confirmed = await confirmDialog({
    header: 'Supprimer la tâche',
    message: `« ${target.title} » sera supprimée définitivement.`,
    confirmText: 'Supprimer',
  });
  if (!confirmed) return;

  deleting.value = true; // évite d'afficher « Tâche introuvable » pendant la suppression
  try {
    await removeTask(listId.value, target.id);
    await showToast('Tâche supprimée.', 'success');
    ionRouter.navigate(backHref.value, 'back', 'replace');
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

.task {
  padding: 16px 16px 32px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0 -4px 8px;
}

h1 {
  margin: 8px 0 4px;
  font-size: 1.6rem;
  overflow-wrap: anywhere;
}

h1.done {
  text-decoration: line-through;
  color: var(--ion-color-medium);
}

.list-name {
  margin: 0 0 16px;
  color: var(--ion-color-medium);
}

.description {
  margin: 0 0 16px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.muted {
  color: var(--ion-color-medium);
  font-style: italic;
}

.image {
  width: 100%;
  max-height: 260px;
  object-fit: cover;
  border-radius: 12px;
  margin-bottom: 16px;
}

ion-list {
  margin: 0 0 16px;
}

.overdue {
  color: var(--ion-color-danger);
}

.toggle {
  margin-top: 8px;
}
</style>
