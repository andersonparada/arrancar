<script setup lang="ts">
import { computed } from 'vue';
import { ChartColumn } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { periodoDelLote } from '../../composables/reportes/filtros-en-la-direccion';
import type { Lote } from '../../servicios/lotes.api';

/** De la ficha de un lote de varios productos al rendimiento de los de su receta en ese año. */
const props = defineProps<{ lote: Lote }>();
const sesion = usarSesion();
const se = computed(
  () => props.lote.rinde === 'varios' && props.lote.estado !== 'anulada' && sesion.puede('produccion.reportes.ver'),
);
const destino = computed(() => ({
  name: 'produccion.reportes.ver',
  params: { clave: 'rendimiento' },
  query: { ...periodoDelLote(props.lote.fecha, new Date()), recetaId: props.lote.recetaId },
}));
</script>

<template>
  <RouterLink
    v-if="se"
    :to="destino"
    class="inline-flex min-h-11 print:hidden items-center gap-2 text-sm font-medium text-campo-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-campo-500 dark:text-campo-300"
  >
    <ChartColumn class="size-4" aria-hidden="true" />
    Comparar con otros lotes de esta receta
  </RouterLink>
</template>
