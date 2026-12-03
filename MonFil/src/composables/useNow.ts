import { onBeforeUnmount, onMounted, ref } from 'vue';

/** Heure courante (en ms), rafraîchie à intervalle régulier tant que le composant est affiché. */
export function useNow(intervalMs = 30_000) {
  const now = ref(Date.now());
  let timer: ReturnType<typeof setInterval> | null = null;

  onMounted(() => {
    now.value = Date.now();
    timer = setInterval(() => {
      now.value = Date.now();
    }, intervalMs);
  });

  onBeforeUnmount(() => {
    if (timer) clearInterval(timer);
  });

  return now;
}
