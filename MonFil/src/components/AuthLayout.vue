<template>
  <ion-page>
    <ion-content>
      <div class="auth-wrapper">
        <div class="auth-card">
          <header class="brand">
            <div class="brand-logo">
              <ion-icon :icon="checkmarkDoneOutline" />
            </div>
            <h1>MonFil</h1>
          </header>

          <h2>{{ title }}</h2>
          <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>

          <div class="form-body">
            <slot />
          </div>

          <footer class="auth-footer">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonContent, IonIcon, IonPage } from '@ionic/vue';
import { checkmarkDoneOutline } from 'ionicons/icons';

defineProps<{
  title: string;
  subtitle?: string;
}>();
</script>

<style scoped>
.auth-wrapper {
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
}

.auth-card {
  width: 100%;
  max-width: 420px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 28px;
}

.brand-logo {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
}

.brand h1 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 700;
}

h2 {
  margin: 0 0 4px;
  font-size: 1.4rem;
}

.subtitle {
  margin: 0 0 20px;
  color: var(--ion-color-medium);
}

.form-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 20px;
}

.auth-footer {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
</style>
