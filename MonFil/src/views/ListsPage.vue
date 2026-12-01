<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Mes listes</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <div v-if="loading" class="center">
        <ion-spinner name="crescent" />
      </div>

      <empty-state
        v-else-if="error"
        :icon="alertCircleOutline"
        title="Impossible de charger vos listes"
        :message="error"
      />

      <empty-state
        v-else-if="lists.length === 0"
        :icon="listOutline"
        title="Aucune liste pour le moment"
        message="Créez votre première liste pour organiser vos tâches."
      >
        <ion-button @click="openCreate">Créer ma première liste</ion-button>
      </empty-state>

      <div v-else class="lists">
        <list-card
          v-for="list in lists"
          :key="list.id"
          :list="list"
          @open="openList"
          @menu="openMenu"
        />
      </div>

      <ion-fab slot="fixed" vertical="bottom" horizontal="end">
        <ion-fab-button aria-label="Nouvelle liste" @click="openCreate">
          <ion-icon :icon="add" />
        </ion-fab-button>
      </ion-fab>
    </ion-content>

    <list-form-modal :is-open="modalOpen" :list="editedList" @close="modalOpen = false" />
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  IonButton,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  actionSheetController,
} from '@ionic/vue';
import {
  add,
  alertCircleOutline,
  closeOutline,
  createOutline,
  folderOpenOutline,
  listOutline,
  trashOutline,
} from 'ionicons/icons';
import EmptyState from '@/components/EmptyState.vue';
import ListCard from '@/components/ListCard.vue';
import ListFormModal from '@/components/ListFormModal.vue';
import { useLists } from '@/composables/useLists';
import type { TaskList } from '@/types/list';
import { confirmDialog, showToast } from '@/utils/feedback';
import { getErrorMessage } from '@/utils/firebaseErrors';

const router = useRouter();
const { lists, loading, error, deleteList } = useLists();

const modalOpen = ref(false);
const editedList = ref<TaskList | null>(null);

function openCreate() {
  editedList.value = null;
  modalOpen.value = true;
}

function openEdit(list: TaskList) {
  editedList.value = list;
  modalOpen.value = true;
}

function openList(list: TaskList) {
  router.push(`/tabs/lists/${list.id}`);
}

async function removeList(list: TaskList) {
  const confirmed = await confirmDialog({
    header: 'Supprimer la liste',
    message: `« ${list.title} » et toutes ses tâches seront supprimées définitivement.`,
    confirmText: 'Supprimer',
  });
  if (!confirmed) return;

  try {
    await deleteList(list.id);
    await showToast('Liste supprimée.', 'success');
  } catch (err) {
    await showToast(getErrorMessage(err), 'danger');
  }
}

async function openMenu(list: TaskList) {
  const sheet = await actionSheetController.create({
    header: list.title,
    buttons: [
      { text: 'Ouvrir', icon: folderOpenOutline, handler: () => openList(list) },
      { text: 'Modifier', icon: createOutline, handler: () => openEdit(list) },
      {
        text: 'Supprimer',
        role: 'destructive',
        icon: trashOutline,
        handler: () => {
          void removeList(list);
        },
      },
      { text: 'Annuler', role: 'cancel', icon: closeOutline },
    ],
  });
  await sheet.present();
}
</script>

<style scoped>
.center {
  display: flex;
  justify-content: center;
  padding: 64px 0;
}

.lists {
  padding: 8px 4px 96px; /* espace pour le bouton flottant */
}
</style>
