<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Test Firebase</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <p>
        Ce test se connecte en anonyme, écrit/lit dans Firestore, envoie une image dans Storage,
        puis supprime tout.
      </p>

      <ion-button expand="block" :disabled="running" @click="start">
        <ion-spinner v-if="running" slot="start" name="dots" />
        {{ running ? 'Test en cours…' : 'Lancer le test' }}
      </ion-button>

      <ion-list v-if="steps.length > 0" lines="full">
        <ion-item v-for="(step, index) in steps" :key="index">
          <ion-icon
            slot="start"
            :icon="step.ok ? checkmarkCircle : closeCircle"
            :color="step.ok ? 'success' : 'danger'"
          />
          <ion-label class="ion-text-wrap">
            <h3>{{ step.name }}</h3>
            <p>{{ step.detail }}</p>
          </ion-label>
        </ion-item>
      </ion-list>

      <ion-text v-if="finished" :color="allOk ? 'success' : 'danger'">
        <h2>{{ allOk ? '✅ Firebase est correctement connecté' : '❌ Le test a échoué' }}</h2>
      </ion-text>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/vue';
import { checkmarkCircle, closeCircle } from 'ionicons/icons';
import { runFirebaseConnectionTest, type TestStep } from '@/services/firebaseTest.service';

const steps = ref<TestStep[]>([]);
const running = ref(false);
const finished = ref(false);
const allOk = ref(false);

async function start() {
  steps.value = [];
  running.value = true;
  finished.value = false;

  allOk.value = await runFirebaseConnectionTest((step) => steps.value.push(step));

  running.value = false;
  finished.value = true;
}
</script>
