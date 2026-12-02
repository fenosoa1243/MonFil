<template>
  <ion-modal
    :is-open="isOpen"
    :backdrop-dismiss="!saving"
    :can-dismiss="!saving"
    @didDismiss="emit('close')"
  >
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button :disabled="saving" @click="emit('close')">Annuler</ion-button>
        </ion-buttons>
        <ion-title>{{ isEdit ? 'Modifier la tâche' : 'Nouvelle tâche' }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="form">
        <ion-input
          v-model="title"
          type="text"
          label="Titre"
          label-placement="floating"
          fill="outline"
          :maxlength="200"
          :class="{ 'ion-invalid ion-touched': !!errors.title }"
          :error-text="errors.title"
        />

        <ion-textarea
          v-model="description"
          label="Description (facultative)"
          label-placement="floating"
          fill="outline"
          :auto-grow="true"
          :rows="3"
          :maxlength="1000"
          :counter="true"
          :class="{ 'ion-invalid ion-touched': !!errors.description }"
          :error-text="errors.description"
        />

        <image-field
          v-model="imageChange"
          :current-url="task?.imageUrl ?? null"
          :uploading="uploading"
          :progress="progress"
          :disabled="saving"
          @cancel="cancelUpload"
        />

        <div>
          <p class="field-label">Priorité</p>
          <ion-segment :value="priority" @ionChange="onPriorityChange">
            <ion-segment-button value="low">
              <ion-label>Basse</ion-label>
            </ion-segment-button>
            <ion-segment-button value="medium">
              <ion-label>Moyenne</ion-label>
            </ion-segment-button>
            <ion-segment-button value="high">
              <ion-label>Haute</ion-label>
            </ion-segment-button>
          </ion-segment>
        </div>

        <div>
          <ion-toggle v-model="hasDueDate" label-placement="start" justify="space-between">
            Date limite
          </ion-toggle>

          <ion-datetime
            v-if="hasDueDate"
            :value="dueValue"
            presentation="date-time"
            locale="fr-FR"
            :first-day-of-week="1"
            :prefer-wheel="false"
            class="datetime"
            @ionChange="onDueChange"
          />

          <ion-text v-if="errors.dueDate" color="danger">
            <p class="form-error">{{ errors.dueDate }}</p>
          </ion-text>
        </div>

        <ion-text v-if="formError" color="danger">
          <p class="form-error">{{ formError }}</p>
        </ion-text>

        <ion-button expand="block" :disabled="saving" @click="onSubmit">
          <ion-spinner v-if="saving && !uploading" name="crescent" />
          <span v-else>{{ isEdit ? 'Enregistrer' : 'Créer la tâche' }}</span>
        </ion-button>
      </div>
    </ion-content>
  </ion-modal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonHeader,
  IonInput,
  IonLabel,
  IonModal,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/vue';
import ImageField from '@/components/ImageField.vue';
import { useTasks } from '@/composables/useTasks';
import { UploadCancelledError } from '@/services/storage.service';
import type { ImageChange } from '@/types/image';
import type { Task, TaskInput, TaskPriority } from '@/types/task';
import { defaultDueDate, toLocalIsoString } from '@/utils/date';
import { showToast } from '@/utils/feedback';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { validateDueDate, validateTaskDescription, validateTaskTitle } from '@/utils/validators';
import { useReminderPermission } from '@/composables/useReminderPermission';

const props = defineProps<{
  isOpen: boolean;
  listId: string;
  /** null = création, sinon modification de cette tâche */
  task: Task | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { createTask, updateTask } = useTasks();
const { ensureForTask } = useReminderPermission();

const isEdit = computed(() => props.task !== null);

const title = ref('');
const description = ref('');
const priority = ref<TaskPriority>('medium');
const hasDueDate = ref(false);
const dueValue = ref('');
const imageChange = ref<ImageChange>({ type: 'keep' });
const progress = ref(0);
const saving = ref(false);
const formError = ref('');
const errors = reactive({ title: '', description: '', dueDate: '' });

let abortController: AbortController | null = null;

const uploading = computed(() => saving.value && imageChange.value.type === 'replace');

// Réinitialise le formulaire à chaque ouverture
watch(
  () => props.isOpen,
  (open) => {
    if (!open) return;

    const due = props.task?.dueDate ?? null;
    title.value = props.task?.title ?? '';
    description.value = props.task?.description ?? '';
    priority.value = props.task?.priority ?? 'medium';
    hasDueDate.value = due !== null;
    dueValue.value = due ? toLocalIsoString(due.toDate()) : '';
    imageChange.value = { type: 'keep' };
    progress.value = 0;

    errors.title = '';
    errors.description = '';
    errors.dueDate = '';
    formError.value = '';
  },
  { immediate: true }
);

// À l'activation de la date limite, on propose « demain 9h00 »
watch(hasDueDate, (enabled) => {
  if (enabled && !dueValue.value) dueValue.value = toLocalIsoString(defaultDueDate());
});

function onPriorityChange(event: CustomEvent) {
  const value = event.detail.value;
  if (value === 'low' || value === 'medium' || value === 'high') priority.value = value;
}

function onDueChange(event: CustomEvent) {
  const value = event.detail.value;
  if (typeof value === 'string') dueValue.value = value;
}

function cancelUpload() {
  abortController?.abort();
}

async function onSubmit() {
  if (saving.value) return;

  formError.value = '';

  const dueDate = hasDueDate.value && dueValue.value ? new Date(dueValue.value) : null;
  const originalDue = props.task?.dueDate ? props.task.dueDate.toDate() : null;

  errors.title = validateTaskTitle(title.value) ?? '';
  errors.description = validateTaskDescription(description.value) ?? '';
  errors.dueDate = validateDueDate(dueDate, originalDue) ?? '';
  if (errors.title || errors.description || errors.dueDate) return;

  const input: TaskInput = {
    title: title.value,
    description: description.value,
    dueDate,
    priority: priority.value,
  };

  const controller = new AbortController();
  abortController = controller;
  progress.value = 0;
  saving.value = true;

  try {
    const options = {
      image: imageChange.value,
      onProgress: (percent: number) => {
        progress.value = percent;
      },
      signal: controller.signal,
    };

    if (props.task) {
      await updateTask(props.listId, props.task, input, options);
      await showToast('Tâche mise à jour.', 'success');
    } else {
      await createTask(props.listId, input, options);
      await showToast('Tâche créée.', 'success');
    }
    // Demande la permission d'afficher des notifications au premier rappel utile
    if (input.dueDate) await ensureForTask();
    emit('close');
  } catch (error) {
    if (error instanceof UploadCancelledError) {
      await showToast("Envoi de l'image annulé. Rien n'a été enregistré.", 'medium');
    } else {
      formError.value = getErrorMessage(error);
    }
  } finally {
    saving.value = false;
    abortController = null;
  }
}
</script>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.field-label {
  margin: 0 0 8px;
  font-size: 0.9rem;
  color: var(--ion-color-medium);
}

.datetime {
  margin-top: 12px;
}

.form-error {
  margin: 4px 0 0;
  font-size: 0.9rem;
}
</style>
