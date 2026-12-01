<template>
  <ion-app>
    <ion-router-outlet />
  </ion-app>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { useRouter } from 'vue-router';
import { IonApp, IonRouterOutlet } from '@ionic/vue';
import { useAuth } from '@/composables/useAuth';

const router = useRouter();
const { isAuthenticated, initialized } = useAuth();

watch(isAuthenticated, (authenticated) => {
  if (!authenticated && initialized.value && router.currentRoute.value.meta.requiresAuth) {
    router.replace('/login');
  }
});
</script>
