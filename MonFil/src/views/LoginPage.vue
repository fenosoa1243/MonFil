<template>
  <auth-layout title="Connexion" subtitle="Heureux de vous revoir.">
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
      autocomplete="current-password"
      label="Mot de passe"
      label-placement="floating"
      fill="outline"
      :class="{ 'ion-invalid ion-touched': !!errors.password }"
      :error-text="errors.password"
      @keyup.enter="onSubmit"
    >
      <ion-input-password-toggle slot="end" />
    </ion-input>

    <ion-text v-if="formError" color="danger">
      <p class="form-error">{{ formError }}</p>
    </ion-text>

    <ion-button expand="block" :disabled="loading" @click="onSubmit">
      <ion-spinner v-if="loading" name="crescent" />
      <span v-else>Se connecter</span>
    </ion-button>

    <template #footer>
      <ion-button fill="clear" size="small" router-link="/forgot-password">
        Mot de passe oublié ?
      </ion-button>
      <ion-button fill="clear" size="small" router-link="/register">
        Pas encore de compte ? Créer un compte
      </ion-button>
    </template>
  </auth-layout>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { IonButton, IonInput, IonInputPasswordToggle, IonSpinner, IonText } from '@ionic/vue';
import AuthLayout from '@/components/AuthLayout.vue';
import { useAuth } from '@/composables/useAuth';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { validateEmail } from '@/utils/validators';

const router = useRouter();
const route = useRoute();
const { login } = useAuth();

const email = ref('');
const password = ref('');
const loading = ref(false);
const formError = ref('');
const errors = reactive({ email: '', password: '' });

/** N'accepte que les chemins internes (évite une redirection vers un site externe). */
function redirectTarget(): string {
  const redirect = route.query.redirect;
  if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) {
    return redirect;
  }
  return '/tabs/home';
}

async function onSubmit() {
  if (loading.value) return;

  formError.value = '';
  errors.email = validateEmail(email.value) ?? '';
  errors.password = password.value ? '' : 'Le mot de passe est obligatoire.';
  if (errors.email || errors.password) return;

  loading.value = true;
  try {
    await login(email.value, password.value);
    await router.replace(redirectTarget());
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
