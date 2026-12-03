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
import { startPushNotifications } from '@/composables/usePushNotifications';
import { startReminderSync } from '@/composables/useReminderSync';

const router = useRouter();
const { isAuthenticated, initialized } = useAuth();

// Rappels locaux et notifications push (sans effet dans le navigateur)
startReminderSync(router);
startPushNotifications(router);

watch(isAuthenticated, (authenticated) => {
  if (!authenticated && initialized.value && router.currentRoute.value.meta.requiresAuth) {
    router.replace('/login');
  }
});
</script>
