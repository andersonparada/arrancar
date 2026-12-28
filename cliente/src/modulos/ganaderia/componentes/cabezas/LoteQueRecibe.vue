<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { lotesPorCabezas, opcionesDeLotesPorCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import type { LoteEnLista } from '../../servicios/lotes.api';

/** El lote de la finca de destino que recibe una parte de otro; se elige después de la finca. */
const props = defineProps<{ lotes: LoteEnLista[]; especie: string; localidadDeDestinoId: string | null }>();
const loteId = defineModel<string | null>({ required: true });

const destinos = computed(() =>
  opcionesDeLotesPorCabezas(
    lotesPorCabezas(props.lotes).filter(
      (l) => l.localidadId === props.localidadDeDestinoId && l.especie === props.especie,
    ),
  ),
);
const ayuda = computed(() =>
  props.localidadDeDestinoId
    ? 'Lotes por cabezas del mismo dueño en la finca de destino.'
    : 'Elija primero la finca de destino.',
);
</script>

<template>
  <CampoSelector v-model="loteId" etiqueta="Lote que las recibe" :opciones="destinos" :ayuda="ayuda" requerido />
</template>
