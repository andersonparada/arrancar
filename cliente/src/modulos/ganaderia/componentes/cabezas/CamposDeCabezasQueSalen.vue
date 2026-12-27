<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLotesPorCabezas, opcionesDeSaldos } from '../../composables/cabezas/lotes-por-cabezas';
import type { LotesPorCabezas } from '../../composables/cabezas/usar-lotes-por-cabezas';
import type { EdicionDeBaja } from '../../composables/salidas/edicion-de-baja';

/** De qué lote salen, qué son y cuántas. */
const props = defineProps<{ delDia: LotesPorCabezas; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeBaja>({ required: true });

const lotes = computed(() => opcionesDeLotesPorCabezas(props.delDia.lotes.value));
const categorias = computed(() => opcionesDeSaldos(props.delDia.saldos.de(edicion.value.loteId)));
</script>

<template>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
    <CampoSelector
      v-model="edicion.loteId"
      etiqueta="Lote"
      :opciones="lotes"
      requerido
      :error="errores.loteId"
      @update:model-value="edicion.categoria = null"
    />
    <CampoSelector
      v-model="edicion.categoria"
      etiqueta="Qué son"
      :opciones="categorias"
      requerido
      :error="errores.categoria"
    />
    <CampoTexto
      v-model="edicion.cabezas"
      etiqueta="Cabezas"
      modo-de-entrada="numeric"
      autocompletar="off"
      requerido
      :error="errores.cabezas"
    />
  </div>
</template>
