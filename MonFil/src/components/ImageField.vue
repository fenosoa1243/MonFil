<template>
  <div class="image-field">
    <button
      type="button"
      class="preview"
      :class="{ empty: !previewUrl }"
      :disabled="disabled"
      :aria-label="previewUrl ? 'Modifier l’image' : 'Ajouter une image'"
      @click="openMenu"
    >
      <img v-if="previewUrl" :src="previewUrl" alt="Aperçu de l’image" />
      <span v-else class="placeholder">
        <ion-icon :icon="imageOutline" />
        <span>Ajouter une image (facultatif)</span>
      </span>
    </button>

    <div v-if="uploading" class="progress">
      <ion-progress-bar :value="progress / 100" />
      <div class="progress-row">
        <span>Envoi de l’image… {{ progress }} %</span>
        <ion-button size="small" fill="clear" color="danger" @click="emit('cancel')">
          Annuler
        </ion-button>
      </div>
    </div>

    <ion-button v-else-if="previewUrl" fill="clear" size="small" :disabled="disabled" @click="openMenu">
      Modifier l’image
    </ion-button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { IonButton, IonIcon, IonProgressBar } from '@ionic/vue';
import { imageOutline } from 'ionicons/icons';
import { useImagePicker } from '@/composables/useImagePicker';
import type { ImageChange } from '@/types/image';

const props = withDefaults(
  defineProps<{
    /** Image actuellement enregistrée (null s'il n'y en a pas) */
    currentUrl: string | null;
    modelValue: ImageChange;
    uploading?: boolean;
    progress?: number;
    disabled?: boolean;
  }>(),
  { uploading: false, progress: 0, disabled: false }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: ImageChange): void;
  (e: 'cancel'): void;
}>();

const { chooseAction, pick } = useImagePicker();

// Aperçu local de l'image choisie (libéré dès qu'il n'est plus utilisé)
const objectUrl = ref<string | null>(null);

function revokeObjectUrl() {
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value);
    objectUrl.value = null;
  }
}

watch(
  () => props.modelValue,
  (change) => {
    revokeObjectUrl();
    if (change.type === 'replace') objectUrl.value = URL.createObjectURL(change.blob);
  },
  { immediate: true }
);

onBeforeUnmount(revokeObjectUrl);

const previewUrl = computed(() => {
  if (props.modelValue.type === 'replace') return objectUrl.value;
  if (props.modelValue.type === 'remove') return null;
  return props.currentUrl;
});

async function openMenu() {
  if (props.disabled || props.uploading) return;

  const action = await chooseAction(previewUrl.value !== null);
  if (!action) return;

  if (action === 'remove') {
    // Sans image enregistrée, « supprimer » revient simplement à annuler le choix en attente
    emit('update:modelValue', props.currentUrl ? { type: 'remove' } : { type: 'keep' });
    return;
  }

  const blob = await pick(action);
  if (blob) emit('update:modelValue', { type: 'replace', blob });
}
</script>

<style scoped>
.preview {
  display: block;
  width: 100%;
  height: 180px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  background: var(--ion-color-step-50, #f2f2f2);
  color: var(--ion-color-medium);
}

.preview.empty {
  border: 2px dashed var(--ion-color-medium);
}

.preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
}

.placeholder ion-icon {
  font-size: 40px;
}

.progress {
  margin-top: 12px;
}

.progress-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 0.9rem;
  color: var(--ion-color-medium);
}
</style>
