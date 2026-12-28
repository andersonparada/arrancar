<script setup lang="ts">
import { computed, watch } from 'vue';
import { excesoDeLinea, type LineaDeLote } from '../../composables/cabezas/lineas-de-lote';
import { opcionesDeLotesPorCabezas, opcionesDeSaldos } from '../../composables/cabezas/lotes-por-cabezas';
import type { LotesPorCabezas } from '../../composables/cabezas/usar-lotes-por-cabezas';
import LineasDeLote from './LineasDeLote.vue';

/** Las cabezas de una venta: de cada lote, solo lo que hoy tiene. */
const props = defineProps<{ delDia: LotesPorCabezas; error?: string }>();
const lineas = defineModel<LineaDeLote[]>({ required: true });

watch(
  () => lineas.value.map((linea) => linea.loteId),
  (ids) => ids.forEach(props.delDia.saldos.pedir),
  { immediate: true },
);
const opciones = computed(() => opcionesDeLotesPorCabezas(props.delDia.lotes.value));
const categoriasDe = (loteId: string | null) => opcionesDeSaldos(props.delDia.saldos.de(loteId));
const exceso = (linea: LineaDeLote) => excesoDeLinea(linea, props.delDia.saldos.de(linea.loteId));
</script>

<template>
  <LineasDeLote
    v-model="lineas"
    :lotes="opciones"
    :categorias-de="categoriasDe"
    :error="error"
    :error-de-cabezas="exceso"
  />
</template>
