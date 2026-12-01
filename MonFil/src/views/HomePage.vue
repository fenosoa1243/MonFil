<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Accueil</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <h2>Bonjour, {{ displayName }} 👋</h2>
      <p>Le tableau de bord sera construit dans une prochaine étape.</p>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/vue';
import { useAuth } from '@/composables/useAuth';

const { displayName } = useAuth();
</script>
