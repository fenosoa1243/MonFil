<template>
  <auth-layout
    title="Mot de passe oublié"
    subtitle="Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation."
  >
    <ion-input
      v-model="email"
      type="email"
      inputmode="email"
      autocomplete="email"
      label="Adresse e-mail"
      label-placement="floating"
      fill="outline"
      :class="{ 'ion-invalid ion-touched': !!emailError }"
      :error-text="emailError"
      @keyup.enter="onSubmit"
    />

    <ion-text v-if="formError" color="danger">
      <p class="message">{{ formError }}</p>
    </ion-text>

    <ion-text v-if="sent" color="success">
      <p class="message">
        Si un compte existe avec cette adresse, un e-mail de réinitialisation vient d'être envoyé.
        Pensez à vérifier vos courriers indésirables.
      </p>
    </ion-text>

    <ion-button expand="block" :disabled="loading" @click="onSubmit">
      <ion-spinner v-if="loading" name="crescent" />
      <span v-else>{{ sent ? "Renvoyer l'e-mail" : 'Envoyer le lien' }}</span>
    </ion-button>

    <template #footer>
      <ion-button fill="clear" size="small" router-link="/login">Retour à la connexion</ion-button>
    </template>
  </auth-layout>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonButton, IonInput, IonSpinner, IonText } from '@ionic/vue';
import AuthLayout from '@/components/AuthLayout.vue';
import { useAuth } from '@/composables/useAuth';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { validateEmail } from '@/utils/validators';

const { resetPassword } = useAuth();

const email = ref('');
const emailError = ref('');
const formError = ref('');
const loading = ref(false);
const sent = ref(false);

async function onSubmit() {
  if (loading.value) return;

  formError.value = '';
  emailError.value = validateEmail(email.value) ?? '';
  if (emailError.value) return;

  loading.value = true;
  try {
    await resetPassword(email.value);
    sent.value = true;
  } catch (error) {
    formError.value = getErrorMessage(error);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.message {
  margin: 0;
  font-size: 0.9rem;
}
</style>
