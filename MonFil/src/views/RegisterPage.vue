<template>
  <auth-layout title="Créer un compte" subtitle="Quelques secondes suffisent.">
    <ion-input
      v-model="name"
      type="text"
      autocomplete="name"
      label="Nom"
      label-placement="floating"
      fill="outline"
      :class="{ 'ion-invalid ion-touched': !!errors.name }"
      :error-text="errors.name"
    />

    <ion-input
      v-model="email"
      type="email"
      inputmode="email"
      autocomplete="email"
      label="Adresse e-mail"
      label-placement="floating"
      fill="outline"
      :class="{ 'ion-invalid ion-touched': !!errors.email }"
      :error-text="errors.email"
    />

    <ion-input
      v-model="password"
      type="password"
      autocomplete="new-password"
      label="Mot de passe"
      label-placement="floating"
      fill="outline"
      helper-text="8 caractères minimum, avec au moins une lettre et un chiffre."
      :class="{ 'ion-invalid ion-touched': !!errors.password }"
      :error-text="errors.password"
    >
      <ion-input-password-toggle slot="end" />
    </ion-input>

    <ion-input
      v-model="confirmation"
      type="password"
      autocomplete="new-password"
      label="Confirmer le mot de passe"
      label-placement="floating"
      fill="outline"
      :class="{ 'ion-invalid ion-touched': !!errors.confirmation }"
      :error-text="errors.confirmation"
      @keyup.enter="onSubmit"
    >
      <ion-input-password-toggle slot="end" />
    </ion-input>

    <ion-text v-if="formError" color="danger">
      <p class="form-error">{{ formError }}</p>
    </ion-text>

    <ion-button expand="block" :disabled="loading" @click="onSubmit">
      <ion-spinner v-if="loading" name="crescent" />
      <span v-else>Créer mon compte</span>
    </ion-button>

    <template #footer>
      <ion-button fill="clear" size="small" router-link="/login">
        Déjà un compte ? Se connecter
      </ion-button>
    </template>
  </auth-layout>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { IonButton, IonInput, IonInputPasswordToggle, IonSpinner, IonText } from '@ionic/vue';
import AuthLayout from '@/components/AuthLayout.vue';
import { useAuth } from '@/composables/useAuth';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { showToast } from '@/utils/feedback';
import {
  validateEmail,
  validateName,
  validatePassword,
  validatePasswordConfirmation,
} from '@/utils/validators';

const router = useRouter();
const { register } = useAuth();

const name = ref('');
const email = ref('');
const password = ref('');
const confirmation = ref('');
const loading = ref(false);
const formError = ref('');
const errors = reactive({ name: '', email: '', password: '', confirmation: '' });

async function onSubmit() {
  if (loading.value) return;

  formError.value = '';
  errors.name = validateName(name.value) ?? '';
  errors.email = validateEmail(email.value) ?? '';
  errors.password = validatePassword(password.value) ?? '';
  errors.confirmation = validatePasswordConfirmation(password.value, confirmation.value) ?? '';
  if (Object.values(errors).some(Boolean)) return;

  loading.value = true;
  try {
    await register(name.value, email.value, password.value);
    await router.replace('/tabs/home');
    await showToast('Compte créé avec succès. Bienvenue !', 'success');
  } catch (error) {
    formError.value = getErrorMessage(error);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.form-error {
  margin: 0;
  font-size: 0.9rem;
}
</style>
