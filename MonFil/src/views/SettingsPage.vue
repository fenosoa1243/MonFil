<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/tabs/profile" text="" />
        </ion-buttons>
        <ion-title>Réglages</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <!-- Apparence -->
      <ion-card>
        <ion-card-header>
          <ion-card-title>Apparence</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          <ion-segment :value="mode" @ionChange="onThemeChange">
            <ion-segment-button value="system">
              <ion-label>Système</ion-label>
            </ion-segment-button>
            <ion-segment-button value="light">
              <ion-label>Clair</ion-label>
            </ion-segment-button>
            <ion-segment-button value="dark">
              <ion-label>Sombre</ion-label>
            </ion-segment-button>
          </ion-segment>
          <p class="muted">« Système » suit le thème de votre téléphone.</p>
        </ion-card-content>
      </ion-card>

      <!-- Notifications -->
      <reminder-permission-card />

      <!-- Compte -->
      <ion-card>
        <ion-card-header>
          <ion-card-title>Compte</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          <p class="account">
            <strong>{{ displayName }}</strong><br />
            <span class="muted">{{ profile?.email ?? user?.email }}</span>
          </p>
          <ion-button fill="outline" expand="block" router-link="/tabs/profile">
            Gérer mon profil
          </ion-button>
        </ion-card-content>
      </ion-card>

      <!-- À propos -->
      <ion-card>
        <ion-card-header>
          <ion-card-title>À propos</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          <p class="account">
            <strong>{{ APP_NAME }}</strong> · version {{ APP_VERSION }}<br />
            <span class="muted">Gestion de listes et de tâches personnelles.</span>
          </p>
        </ion-card-content>
      </ion-card>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonLabel,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/vue';
import ReminderPermissionCard from '@/components/ReminderPermissionCard.vue';
import { useAuth } from '@/composables/useAuth';
import { useTheme } from '@/composables/useTheme';
import { APP_NAME, APP_VERSION } from '@/utils/appInfo';

const { user, profile, displayName } = useAuth();
const { mode, setMode } = useTheme();

function onThemeChange(event: CustomEvent) {
  const value = event.detail.value;
  if (value === 'system' || value === 'light' || value === 'dark') setMode(value);
}
</script>

<style scoped>
.muted {
  margin: 8px 0 0;
  color: var(--ion-color-medium);
  font-size: 0.9rem;
}

.account {
  margin: 0 0 12px;
}

.account .muted {
  margin: 0;
}
</style>
