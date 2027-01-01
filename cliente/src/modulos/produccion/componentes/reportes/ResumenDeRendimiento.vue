<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, Info, TriangleAlert } from 'lucide-vue-next';
import { AVISO_DE_MAS, type ResumenDeRendimiento } from '../../composables/reportes/resumen-de-rendimiento';
import ListaDeLotes from './ListaDeLotes.vue';

/** Lo primero que se lee: si algún lote rindió menos de lo normal y cuál. */
const props = defineProps<{ resumen: ResumenDeRendimiento }>();
const ESTILOS = {
  rojo: {
    caja: 'bg-red-50 ring-red-300 dark:bg-red-950/40 dark:ring-red-800',
    icono: TriangleAlert,
    color: 'text-red-700 dark:text-red-300',
  },
  trigo: {
    caja: 'bg-trigo-100/60 ring-trigo-400 dark:bg-trigo-900/30 dark:ring-trigo-700',
    icono: TriangleAlert,
    color: 'text-trigo-800 dark:text-trigo-200',
  },
  campo: {
    caja: 'bg-campo-100/60 ring-campo-300 dark:bg-campo-900/30 dark:ring-campo-700',
    icono: CircleCheck,
    color: 'text-campo-800 dark:text-campo-200',
  },
  tierra: {
    caja: 'bg-tierra-50 ring-tierra-200 dark:bg-tierra-800/60 dark:ring-tierra-700',
    icono: Info,
    color: 'text-tierra-700 dark:text-tierra-200',
  },
};
const estilo = computed(() => ESTILOS[props.resumen.tono]);
</script>

<template>
  <section class="space-y-2 rounded-2xl p-4 ring-1" :class="estilo.caja" aria-label="Resumen del rendimiento">
    <h2 class="flex items-start gap-2 text-base font-semibold" :class="estilo.color" role="status">
      <component :is="estilo.icono" class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      {{ resumen.titular }}
    </h2>
    <ListaDeLotes v-if="resumen.alertas.length" :lotes="resumen.alertas" />
    <template v-if="resumen.revisar.length">
      <p class="text-sm font-semibold text-trigo-800 dark:text-trigo-200">
        Rindieron más de lo normal. {{ AVISO_DE_MAS }}
      </p>
      <ListaDeLotes :lotes="resumen.revisar" />
    </template>
    <p v-for="aclaracion in resumen.aclaraciones" :key="aclaracion" class="text-sm">{{ aclaracion }}</p>
  </section>
</template>
