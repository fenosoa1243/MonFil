<template>
  <ion-card>
    <ion-card-header>
      <ion-card-title>Rappels d'échéance</ion-card-title>
    </ion-card-header>

    <ion-card-content class="content">
      <p v-if="!supported" class="muted">
        Les rappels sont disponibles dans l'application Android. Ils ne fonctionnent pas dans le
        navigateur.
      </p>

      <template v-else>
        <ion-chip :color="status.color" class="status">
          <ion-icon :icon="status.icon" />
          <ion-label>{{ status.label }}</ion-label>
        </ion-chip>

        <template v-if="permission === 'prompt'">
          <p class="muted">
            Autorisez les notifications pour être prévenu à l'échéance de vos tâches.
          </p>
          <ion-button expand="block" @click="request">Activer les rappels</ion-button>
        </template>

        <p v-else-if="permission === 'denied'" class="muted">
          Les notifications sont bloquées. Ouvrez Paramètres Android → Applications → MonFil →
          Notifications, puis activez-les.
        </p>

        <template v-else-if="permission === 'granted'">
          <template v-if="exactAlarm === 'denied'">
            <p class="muted">
              Sans l'autorisation « Alarmes et rappels », Android peut retarder une notification de
              quelques minutes.
            </p>
            <ion-button fill="outline" expand="block" @click="openExactAlarmSettings">
              Autoriser les rappels exacts
            </ion-button>
          </template>

          <ion-button fill="clear" expand="block" @click="sendTest">
            Envoyer une notification de test
          </ion-button>
        </template>
      </template>
    </ion-card-content>
  </ion-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonChip,
  IonIcon,
  IonLabel,
} from '@ionic/vue';
import { checkmarkCircle, closeCircle, notificationsOutline } from 'ionicons/icons';
import { useReminderPermission } from '@/composables/useReminderPermission';

const { supported, permission, exactAlarm, request, openExactAlarmSettings, sendTest } =
  useReminderPermission({ autoRefresh: true });

const status = computed(() => {
  if (permission.value === 'granted') {
    return { color: 'success', icon: checkmarkCircle, label: 'Rappels activés' };
  }
  if (permission.value === 'denied') {
    return { color: 'danger', icon: closeCircle, label: 'Notifications bloquées' };
  }
  return { color: 'warning', icon: notificationsOutline, label: 'Rappels désactivés' };
});
</script>

<style scoped>
.content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.status {
  align-self: flex-start;
  margin: 0;
}

.muted {
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 0.9rem;
}
</style>
