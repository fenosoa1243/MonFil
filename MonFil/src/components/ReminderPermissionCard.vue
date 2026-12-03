<template>
  <ion-card>
    <ion-card-header>
      <ion-card-title>Notifications</ion-card-title>
    </ion-card-header>

    <ion-card-content class="content">
      <p v-if="!supported" class="muted">
        Les notifications sont disponibles dans l'application Android. Elles ne fonctionnent pas
        dans le navigateur.
      </p>

      <template v-else>
        <ion-chip :color="status.color" class="status">
          <ion-icon :icon="status.icon" />
          <ion-label>{{ status.label }}</ion-label>
        </ion-chip>

        <template v-if="permission === 'prompt'">
          <p class="muted">
            Autorisez les notifications pour être prévenu à l'échéance de vos tâches et recevoir
            les messages de MonFil.
          </p>
          <ion-button expand="block" @click="request">Activer les notifications</ion-button>
        </template>

        <p v-else-if="permission === 'denied'" class="muted">
          Les notifications sont bloquées. Ouvrez Paramètres Android → Applications → MonFil →
          Notifications, puis activez-les.
        </p>

        <template v-else-if="permission === 'granted'">
          <!-- Rappels locaux -->
          <template v-if="exactAlarm === 'denied'">
            <p class="muted">
              Sans l'autorisation « Alarmes et rappels », Android peut retarder un rappel de
              quelques minutes.
            </p>
            <ion-button fill="outline" expand="block" @click="openExactAlarmSettings">
              Autoriser les rappels exacts
            </ion-button>
          </template>

          <ion-button fill="clear" expand="block" @click="sendTest">
            Tester un rappel local
          </ion-button>

          <!-- Notifications push -->
          <ion-chip :color="pushStatus.color" class="status">
            <ion-icon :icon="pushStatus.icon" />
            <ion-label>{{ pushStatus.label }}</ion-label>
          </ion-chip>

          <p v-if="pushError" class="error">{{ pushError }}</p>

          <ion-button v-if="pushRegistered" fill="clear" expand="block" @click="sendPushTest">
            Tester une notification push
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
import {
  checkmarkCircle,
  closeCircle,
  cloudOutline,
  notificationsOutline,
} from 'ionicons/icons';
import { usePushNotifications } from '@/composables/usePushNotifications';
import { useReminderPermission } from '@/composables/useReminderPermission';

const { supported, permission, exactAlarm, request, openExactAlarmSettings, sendTest } =
  useReminderPermission({ autoRefresh: true });

const {
  registered: pushRegistered,
  lastError: pushError,
  sendTest: sendPushTest,
} = usePushNotifications();

const status = computed(() => {
  if (permission.value === 'granted') {
    return { color: 'success', icon: checkmarkCircle, label: 'Notifications activées' };
  }
  if (permission.value === 'denied') {
    return { color: 'danger', icon: closeCircle, label: 'Notifications bloquées' };
  }
  return { color: 'warning', icon: notificationsOutline, label: 'Notifications désactivées' };
});

const pushStatus = computed(() => {
  if (pushRegistered.value) {
    return { color: 'success', icon: cloudOutline, label: 'Push : appareil enregistré' };
  }
  if (pushError.value) {
    return { color: 'danger', icon: closeCircle, label: 'Push : enregistrement impossible' };
  }
  return { color: 'warning', icon: cloudOutline, label: 'Push : enregistrement en cours…' };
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

.error {
  margin: 0;
  color: var(--ion-color-danger);
  font-size: 0.9rem;
}
</style>
