<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Accueil</ion-title>
        <ion-buttons slot="end">
          <ion-button router-link="/settings" aria-label="Réglages">
            <ion-icon slot="icon-only" :icon="settingsOutline" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <section class="welcome">
        <h2>Bonjour, {{ displayName }} 👋</h2>
        <p class="today">{{ todayLabel }}</p>
      </section>

      <empty-state
        v-if="error"
        :icon="alertCircleOutline"
        title="Impossible de charger vos données"
        :message="error"
      />

      <template v-else>
        <!-- Création rapide -->
        <section class="quick">
          <ion-button expand="block" @click="openCreateList">
            <ion-icon slot="start" :icon="folderOutline" />
            Nouvelle liste
          </ion-button>
          <ion-button expand="block" fill="outline" @click="startCreateTask">
            <ion-icon slot="start" :icon="addCircleOutline" />
            Nouvelle tâche
          </ion-button>
        </section>

        <!-- Statistiques -->
        <section class="stats">
          <stat-card :icon="folderOutline" label="Listes" :value="stats.totalLists" color="primary" :loading="loading" />
          <stat-card :icon="documentTextOutline" label="Tâches" :value="stats.totalTasks" color="secondary" :loading="loading" />
          <stat-card :icon="checkmarkCircleOutline" label="Terminées" :value="stats.completed" color="success" :loading="loading" />
          <stat-card :icon="hourglassOutline" label="Restantes" :value="stats.remaining" color="warning" :loading="loading" />
          <stat-card :icon="timeOutline" label="À venir" :value="stats.upcoming" color="tertiary" :loading="loading" />
          <stat-card :icon="alertCircleOutline" label="En retard" :value="stats.overdue" color="danger" :loading="loading" />
        </section>

        <section v-if="!loading && stats.totalTasks > 0" class="global-progress">
          <div class="row">
            <span>Progression globale</span>
            <strong>{{ stats.progress }} %</strong>
          </div>
          <ion-progress-bar :value="stats.progress / 100" />
        </section>

        <empty-state
          v-if="!loading && stats.totalLists === 0"
          :icon="listOutline"
          title="Bienvenue sur MonFil"
          message="Créez une liste pour commencer à organiser vos tâches."
        />

        <!-- En retard -->
        <section v-if="overduePreview.length > 0" class="block">
          <div class="section-title">
            <h3 class="danger">En retard</h3>
            <ion-badge color="danger">{{ stats.overdue }}</ion-badge>
          </div>
          <ion-list lines="full" inset class="entries">
            <task-entry-item
              v-for="entry in overduePreview"
              :key="entry.task.id"
              :entry="entry"
              overdue
              @open="openEntry"
            />
          </ion-list>
          <p v-if="overdue.length > overduePreview.length" class="more">
            et {{ overdue.length - overduePreview.length }} autre(s) tâche(s) en retard
          </p>
        </section>

        <!-- À venir -->
        <section v-if="!loading && stats.totalLists > 0" class="block">
          <div class="section-title">
            <h3>À venir (7 jours)</h3>
            <ion-badge color="tertiary">{{ stats.upcoming }}</ion-badge>
          </div>
          <ion-list v-if="upcomingPreview.length > 0" lines="full" inset class="entries">
            <task-entry-item
              v-for="entry in upcomingPreview"
              :key="entry.task.id"
              :entry="entry"
              @open="openEntry"
            />
          </ion-list>
          <p v-else class="muted">Aucune tâche prévue dans les 7 prochains jours.</p>
          <p v-if="upcoming.length > upcomingPreview.length" class="more">
            et {{ upcoming.length - upcomingPreview.length }} autre(s) à venir
          </p>
        </section>
      </template>
    </ion-content>

    <list-form-modal :is-open="listModalOpen" :list="null" @close="listModalOpen = false" />
    <task-form-modal
      :is-open="taskModalOpen"
      :list-id="taskListId"
      :task="null"
      @close="taskModalOpen = false"
    />
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonList,
  IonPage,
  IonProgressBar,
  IonTitle,
  IonToolbar,
  actionSheetController,
} from '@ionic/vue';
import {
  addCircleOutline,
  alertCircleOutline,
  checkmarkCircleOutline,
  documentTextOutline,
  folderOutline,
  hourglassOutline,
  listOutline,
  settingsOutline,
  timeOutline,
} from 'ionicons/icons';
import EmptyState from '@/components/EmptyState.vue';
import ListFormModal from '@/components/ListFormModal.vue';
import StatCard from '@/components/StatCard.vue';
import TaskEntryItem from '@/components/TaskEntryItem.vue';
import TaskFormModal from '@/components/TaskFormModal.vue';
import type { TaskEntry } from '@/composables/useAllTasks';
import { useDashboard } from '@/composables/useDashboard';
import { showToast } from '@/utils/feedback';

const router = useRouter();
const { displayName, lists, now, loading, error, stats, overdue, upcoming, overduePreview, upcomingPreview } =
  useDashboard();

const listModalOpen = ref(false);
const taskModalOpen = ref(false);
const taskListId = ref('');

const todayLabel = computed(() => {
  const label = new Date(now.value).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
});

function openCreateList() {
  listModalOpen.value = true;
}

function openTaskModal(listId: string) {
  taskListId.value = listId;
  taskModalOpen.value = true;
}

async function startCreateTask() {
  // Une tâche appartient à une liste : il en faut au moins une
  if (lists.value.length === 0) {
    await showToast("Créez d'abord une liste pour y ajouter une tâche.", 'medium');
    openCreateList();
    return;
  }

  if (lists.value.length === 1) {
    openTaskModal(lists.value[0].id);
    return;
  }

  const sheet = await actionSheetController.create({
    header: 'Ajouter la tâche à quelle liste ?',
    buttons: [
      ...lists.value.map((list) => ({ text: list.title, data: { listId: list.id } })),
      { text: 'Annuler', role: 'cancel' },
    ],
  });
  await sheet.present();

  const { data } = await sheet.onDidDismiss<{ listId: string }>();
  if (data?.listId) openTaskModal(data.listId);
}

function openEntry(entry: TaskEntry) {
  router.push(`/tabs/lists/${entry.list.id}/tasks/${entry.task.id}`);
}
</script>

<style scoped>
.welcome h2 {
  margin: 0;
}

.today {
  margin: 4px 0 16px;
  color: var(--ion-color-medium);
}

.quick {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 12px;
}

.stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 16px;
}

.global-progress {
  margin-bottom: 8px;
}

.global-progress .row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
}

.global-progress ion-progress-bar {
  height: 10px;
  border-radius: 5px;
}

.block {
  margin-top: 16px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.section-title h3 {
  margin: 0;
}

.section-title .danger {
  color: var(--ion-color-danger);
}

.entries {
  margin-inline: 0;
}

.more,
.muted {
  margin: 8px 0 0;
  color: var(--ion-color-medium);
  font-size: 0.9rem;
}
</style>
