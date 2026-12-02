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
        <ion-title>{{ isEdit ? 'Modifier la liste' : 'Nouvelle liste' }}</ion-title>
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
          :maxlength="100"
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
          :maxlength="500"
          :counter="true"
          :class="{ 'ion-invalid ion-touched': !!errors.description }"
          :error-text="errors.description"
        />

        <image-field
          v-model="imageChange"
          :current-url="list?.imageUrl ?? null"
          :uploading="uploading"
          :progress="progress"
          :disabled="saving"
          @cancel="cancelUpload"
        />

        <div>
          <p class="color-label">Couleur</p>
          <div class="colors" role="radiogroup" aria-label="Couleur de la liste">
            <button
              v-for="option in LIST_COLORS"
              :key="option.value"
              type="button"
              role="radio"
              class="color-dot"
              :class="{ selected: option.value === color }"
              :style="{ backgroundColor: option.value }"
              :aria-label="option.label"
              :aria-checked="option.value === color"
              @click="color = option.value"
            >
              <ion-icon v-if="option.value === color" :icon="checkmark" />
            </button>
          </div>
        </div>

        <ion-text v-if="formError" color="danger">
          <p class="form-error">{{ formError }}</p>
        </ion-text>

        <ion-button expand="block" :disabled="saving" @click="onSubmit">
          <ion-spinner v-if="saving && !uploading" name="crescent" />
          <span v-else>{{ isEdit ? 'Enregistrer' : 'Créer la liste' }}</span>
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
  IonHeader,
  IonIcon,
  IonInput,
  IonModal,
  IonSpinner,
  IonText,
  IonTextarea,
  IonTitle,
  IonToolbar,
} from '@ionic/vue';
import { checkmark } from 'ionicons/icons';
import ImageField from '@/components/ImageField.vue';
import { useLists } from '@/composables/useLists';
import { UploadCancelledError } from '@/services/storage.service';
import type { ImageChange } from '@/types/image';
import type { TaskList } from '@/types/list';
import { DEFAULT_LIST_COLOR, LIST_COLORS } from '@/utils/colors';
import { showToast } from '@/utils/feedback';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { validateListDescription, validateListTitle } from '@/utils/validators';
import { useReminderPermission } from '@/composables/useReminderPermission';

const props = defineProps<{
  isOpen: boolean;
  /** null = création, sinon modification de cette liste */
  list: TaskList | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { createList, updateList } = useLists();

const isEdit = computed(() => props.list !== null);

const title = ref('');
const description = ref('');
const color = ref<string>(DEFAULT_LIST_COLOR);
const imageChange = ref<ImageChange>({ type: 'keep' });
const progress = ref(0);
const saving = ref(false);
const formError = ref('');
const errors = reactive({ title: '', description: '' });

let abortController: AbortController | null = null;

const uploading = computed(() => saving.value && imageChange.value.type === 'replace');

// Réinitialise le formulaire à chaque ouverture
watch(
  () => props.isOpen,
  (open) => {
    if (!open) return;
    title.value = props.list?.title ?? '';
    description.value = props.list?.description ?? '';
    color.value = props.list?.color ?? DEFAULT_LIST_COLOR;
    imageChange.value = { type: 'keep' };
    progress.value = 0;
    errors.title = '';
    errors.description = '';
    formError.value = '';
  },
  { immediate: true }
);

function cancelUpload() {
  abortController?.abort();
}

async function onSubmit() {
  if (saving.value) return;

  formError.value = '';
  errors.title = validateListTitle(title.value) ?? '';
  errors.description = validateListDescription(description.value) ?? '';
  if (errors.title || errors.description) return;

  const controller = new AbortController();
  abortController = controller;
  progress.value = 0;
  saving.value = true;

  try {
    const input = { title: title.value, description: description.value, color: color.value };
    const options = {
      image: imageChange.value,
      onProgress: (percent: number) => {
        progress.value = percent;
      },
      signal: controller.signal,
    };

    if (props.list) {
      await updateList(props.list, input, options);
      await showToast('Liste mise à jour.', 'success');
    } else {
      await createList(input, options);
      await showToast('Liste créée.', 'success');
    }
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

.color-label {
  margin: 0 0 8px;
  font-size: 0.9rem;
  color: var(--ion-color-medium);
}

.colors {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.color-dot {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 2px solid transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 22px;
  cursor: pointer;
  padding: 0;
}

.color-dot.selected {
  outline: 3px solid var(--ion-color-step-300, #b3b3b3);
  outline-offset: 2px;
}

.form-error {
  margin: 0;
  font-size: 0.9rem;
}
</style>
