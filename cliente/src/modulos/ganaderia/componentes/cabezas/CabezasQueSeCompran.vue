<script setup lang="ts">
import { computed } from 'vue';
import type { LineaDeLote } from '../../composables/cabezas/lineas-de-lote';
import { opcionesDeCategorias, opcionesDeLotesPorCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import type { LotesPorCabezas } from '../../composables/cabezas/usar-lotes-por-cabezas';
import LineasDeLote from './LineasDeLote.vue';

/** Las cabezas de una compra: entran a lotes propios de la finca que recibe. */
const props = defineProps<{ delDia: LotesPorCabezas; localidadId: string | null; error?: string }>();
const lineas = defineModel<LineaDeLote[]>({ required: true });

const deLaFinca = computed(() =>
  props.delDia.lotes.value.filter((lote) => lote.localidadId === props.localidadId && lote.propiedad === 'propio'),
);
const opciones = computed(() => opcionesDeLotesPorCabezas(deLaFinca.value));
const categoriasDe = (loteId: string | null) => {
  const lote = deLaFinca.value.find((l) => l.id === loteId);
  return lote ? opcionesDeCategorias(lote.especie) : [];
};
</script>

<template>
  <div class="space-y-2">
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      {{
        !localidadId
          ? 'Elija primero la finca que recibe.'
          : deLaFinca.length
            ? 'Anote las cabezas vivas que recibió, no las de la factura.'
            : 'Esa finca no tiene lotes propios por cabezas: regístrelos en Lotes.'
      }}
    </p>
    <LineasDeLote v-model="lineas" :lotes="opciones" :categorias-de="categoriasDe" :error="error" />
  </div>
</template>
