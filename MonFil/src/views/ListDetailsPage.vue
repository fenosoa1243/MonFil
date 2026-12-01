<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/tabs/lists" text="" />
        </ion-buttons>
        <ion-title>{{ list?.title ?? 'Liste' }}</ion-title>
        <ion-buttons v-if="list" slot="end">
          <ion-button aria-label="Modifier la liste" @click="modalOpen = true">
            <ion-icon slot="icon-only" :icon="createOutline" />
          </ion-button>
          <ion-button aria-label="Supprimer la liste" color="danger" @click="onDelete">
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

        <ion-list v-if="filteredTasks.length > 0" lines="full">
          <ion-item v-for="task in filteredTasks" :key="task.id">
            <ion-icon
              slot="start"
              :icon="task.status === 'completed' ? checkmarkCircle : ellipseOutline"
              :color="task.status === 'completed' ? 'success' : 'medium'"
            />
            <ion-label class="ion-text-wrap">
              <h3 :class="{ done: task.status === 'completed' }">{{ task.title }}</h3>
              <p v-if="task.dueDate" :class="{ overdue: isOverdue(task) }">
                Échéance : {{ formatDate(task.dueDate) }}
              </p>
            </ion-label>
            <ion-badge slot="end" :color="PRIORITY_COLORS[task.priority]">
              {{ PRIORITY_LABELS[task.priority] }}
            </ion-badge>
          </ion-item>
        </ion-list>

        <empty-state
          v-else
          :icon="documentTextOutline"
          :title="emptyTitle"
        />
      </template>

      <div v-else class="center">
        <ion-spinner name="crescent" />
      </div>
    </ion-content>

    <list-form-modal :is-open="modalOpen" :list="list" @close="modalOpen = false" />
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonBackButton,
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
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
  alertCircleOutline,
  checkmarkCircle,
  createOutline,
  documentTextOutline,
  ellipseOutline,
  trashOutline,
} from 'ionicons/icons';
import EmptyState from '@/components/EmptyState.vue';
import ListFormModal from '@/components/ListFormModal.vue';
import { useListDetails } from '@/composables/useListDetails';
import { useLists } from '@/composables/useLists';
import type { TaskFilter } from '@/types/task';
import { formatDate } from '@/utils/date';
import { confirmDialog, showToast } from '@/utils/feedback';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { PRIORITY_COLORS, PRIORITY_LABELS, isOverdue } from '@/utils/tasks';

const route = useRoute();
const ionRouter = useIonRouter();
const { deleteList } = useLists();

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

const modalOpen = ref(false);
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

async function onDelete() {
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

h3.done {
  text-decoration: line-through;
  color: var(--ion-color-medium);
}

.overdue {
  color: var(--ion-color-danger);
}
</style>
