<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';

/**
 * Cuando un registro tarda (recalcular el costo de muchas salidas), dice que sigue trabajando. El botón ya queda
 * deshabilitado; esto evita que el operador recargue la página o lo repita.
 */
const props = defineProps<{ activo: boolean }>();
const DEMORA_MS = 1500;
const visible = ref(false);
let espera: ReturnType<typeof setTimeout> | undefined;

watch(
  () => props.activo,
  (activo) => {
    clearTimeout(espera);
    visible.value = false;
    if (activo) espera = setTimeout(() => (visible.value = true), DEMORA_MS);
  },
  { immediate: true },
);
onBeforeUnmount(() => clearTimeout(espera));
</script>

<template>
  <!-- La región existe siempre: así el lector de pantalla anuncia el texto cuando aparece. -->
  <p role="status" class="text-sm font-medium text-tierra-700 empty:hidden dark:text-tierra-200">
    {{ visible ? 'Sigue trabajando: se están calculando los costos. No cierre ni recargue la página.' : '' }}
  </p>
</template>
