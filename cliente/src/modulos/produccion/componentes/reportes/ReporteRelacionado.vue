<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import type { Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';

/** «Esperado contra real» y el rendimiento se miran juntos: se pasa de uno al otro con las mismas fechas. */
const props = defineProps<{ clave: string; periodo: Periodo }>();
const OTRO: Record<string, { clave: string; texto: string }> = {
  rendimiento: { clave: 'esperado-contra-real', texto: 'Ver lo que debió salir de cada ingrediente' },
  'esperado-contra-real': { clave: 'rendimiento', texto: 'Ver cuánto rindieron los lotes de varios productos' },
};
const otro = computed(() => OTRO[props.clave]);
</script>

<template>
  <RouterLink
    v-if="otro"
    :to="{ name: 'produccion.reportes.ver', params: { clave: otro.clave }, query: { ...periodo } }"
    class="inline-flex min-h-11 items-center text-sm font-medium text-campo-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-campo-500 dark:text-campo-300 print:hidden"
  >
    {{ otro.texto }}
  </RouterLink>
</template>
