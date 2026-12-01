<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Profil</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="identity">
        <ion-avatar class="avatar">
          <img v-if="profile?.photoURL" :src="profile.photoURL" alt="Photo de profil" />
          <div v-else class="initials">{{ initials }}</div>
        </ion-avatar>
        <h2>{{ displayName }}</h2>
        <p class="email">{{ profile?.email ?? user?.email }}</p>
        <p class="since">Membre depuis le {{ formatDate(profile?.createdAt) }}</p>
      </div>

      <!-- Informations -->
      <ion-card>
        <ion-card-header>
          <ion-card-title>Informations</ion-card-title>
        </ion-card-header>
        <ion-card-content class="card-form">
          <ion-input
            v-model="nameInput"
            type="text"
            label="Nom"
            label-placement="floating"
            fill="outline"
            :class="{ 'ion-invalid ion-touched': !!nameError }"
            :error-text="nameError"
          />
          <ion-button expand="block" :disabled="!nameChanged || savingName" @click="saveName">
            <ion-spinner v-if="savingName" name="crescent" />
            <span v-else>Enregistrer</span>
          </ion-button>
        </ion-card-content>
      </ion-card>

      <!-- Sécurité -->
      <ion-card>
        <ion-card-header>
          <ion-card-title>Changer le mot de passe</ion-card-title>
        </ion-card-header>
        <ion-card-content class="card-form">
          <ion-input
            v-model="currentPassword"
            type="password"
            autocomplete="current-password"
            label="Mot de passe actuel"
            label-placement="floating"
            fill="outline"
            :class="{ 'ion-invalid ion-touched': !!passwordErrors.current }"
            :error-text="passwordErrors.current"
          >
            <ion-input-password-toggle slot="end" />
          </ion-input>

          <ion-input
            v-model="newPassword"
            type="password"
            autocomplete="new-password"
            label="Nouveau mot de passe"
            label-placement="floating"
            fill="outline"
            :class="{ 'ion-invalid ion-touched': !!passwordErrors.next }"
            :error-text="passwordErrors.next"
          >
            <ion-input-password-toggle slot="end" />
          </ion-input>

          <ion-input
            v-model="confirmPassword"
            type="password"
            autocomplete="new-password"
            label="Confirmer le nouveau mot de passe"
            label-placement="floating"
            fill="outline"
            :class="{ 'ion-invalid ion-touched': !!passwordErrors.confirmation }"
            :error-text="passwordErrors.confirmation"
          >
            <ion-input-password-toggle slot="end" />
          </ion-input>

          <ion-text v-if="passwordFormError" color="danger">
            <p class="form-error">{{ passwordFormError }}</p>
          </ion-text>

          <ion-button expand="block" :disabled="savingPassword" @click="savePassword">
            <ion-spinner v-if="savingPassword" name="crescent" />
            <span v-else>Mettre à jour le mot de passe</span>
          </ion-button>
        </ion-card-content>
      </ion-card>

      <ion-button expand="block" color="danger" fill="outline" class="logout" @click="confirmLogout">
        <ion-icon slot="start" :icon="logOutOutline" />
        Se déconnecter
      </ion-button>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { FirebaseError } from 'firebase/app';
import {
  IonAvatar,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonInputPasswordToggle,
  IonPage,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  alertController,
} from '@ionic/vue';
import { logOutOutline } from 'ionicons/icons';
import { useAuth } from '@/composables/useAuth';
import { formatDate } from '@/utils/date';
import { showToast } from '@/utils/feedback';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { validateName, validatePassword, validatePasswordConfirmation } from '@/utils/validators';

const { user, profile, displayName, updateName, changePassword, logout } = useAuth();

// ----- Nom -----
const nameInput = ref('');
const nameError = ref('');
const savingName = ref(false);

watch(
  displayName,
  (value) => {
    nameInput.value = value;
  },
  { immediate: true }
);

const nameChanged = computed(
  () => nameInput.value.trim() !== '' && nameInput.value.trim() !== displayName.value
);

const initials = computed(() =>
  displayName.value
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
);

async function saveName() {
  nameError.value = validateName(nameInput.value) ?? '';
  if (nameError.value) return;

  savingName.value = true;
  try {
    await updateName(nameInput.value);
    await showToast('Nom mis à jour.', 'success');
  } catch (error) {
    await showToast(getErrorMessage(error), 'danger');
  } finally {
    savingName.value = false;
  }
}

// ----- Mot de passe -----
const currentPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const savingPassword = ref(false);
const passwordFormError = ref('');
const passwordErrors = reactive({ current: '', next: '', confirmation: '' });

async function savePassword() {
  passwordFormError.value = '';
  passwordErrors.current = currentPassword.value ? '' : 'Le mot de passe actuel est obligatoire.';
  passwordErrors.next = validatePassword(newPassword.value) ?? '';
  passwordErrors.confirmation =
    validatePasswordConfirmation(newPassword.value, confirmPassword.value) ?? '';
  if (Object.values(passwordErrors).some(Boolean)) return;

  savingPassword.value = true;
  try {
    await changePassword(currentPassword.value, newPassword.value);
    currentPassword.value = '';
    newPassword.value = '';
    confirmPassword.value = '';
    await showToast('Mot de passe mis à jour.', 'success');
  } catch (error) {
    const wrongPassword =
      error instanceof FirebaseError &&
      ['auth/invalid-credential', 'auth/wrong-password'].includes(error.code);
    passwordFormError.value = wrongPassword
      ? 'Le mot de passe actuel est incorrect.'
      : getErrorMessage(error);
  } finally {
    savingPassword.value = false;
  }
}

// ----- Déconnexion -----
async function confirmLogout() {
  const alert = await alertController.create({
    header: 'Déconnexion',
    message: 'Voulez-vous vraiment vous déconnecter ?',
    buttons: [
      { text: 'Annuler', role: 'cancel' },
      {
        text: 'Se déconnecter',
        role: 'confirm',
        handler: async () => {
          try {
            await logout(); // App.vue redirige vers /login
          } catch (error) {
            await showToast(getErrorMessage(error), 'danger');
          }
        },
      },
    ],
  });
  await alert.present();
}
</script>

<style scoped>
.identity {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 8px;
}

.avatar {
  width: 88px;
  height: 88px;
  margin-bottom: 12px;
}

.initials {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  font-weight: 600;
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
}

.identity h2 {
  margin: 0;
}

.email,
.since {
  margin: 4px 0 0;
  color: var(--ion-color-medium);
}

.card-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-error {
  margin: 0;
  font-size: 0.9rem;
}

.logout {
  margin: 8px 16px 24px;
}
</style>
