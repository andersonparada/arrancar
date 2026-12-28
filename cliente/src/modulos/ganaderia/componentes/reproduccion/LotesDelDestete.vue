<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import { opcionesDeLotesPorCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import {
  destinosDelDestete,
  type EdicionDeDesteteDeCamada,
} from '../../composables/reproduccion/edicion-de-destete-de-camada';

/** Dónde quedan los destetados (solo se pregunta si hay más de un lote) y, en «Más», de cuál salen y cuánto pesan. */
const props = defineProps<{ errores: Record<string, string>; unidad: string }>();
const edicion = defineModel<EdicionDeDesteteDeCamada>({ required: true });
const destinos = computed(() => destinosDelDestete(edicion.value));
const origenes = computed(() =>
  opcionesDeLotesPorCabezas(edicion.value.lotes.filter((lote) => lote.especie === 'porcino')),
);
</script>

<template>
  <CampoSelector
    v-if="destinos.length > 1"
    v-model="edicion.loteDeDestinoId"
    etiqueta="Dónde quedan"
    :opciones="destinos"
    :error="errores.loteDeDestinoId"
  />
  <p v-else-if="destinos.length" class="text-sm">{{ destinos[0]!.texto }}.</p>
  <DetallePlegable :abrir="!!props.errores.pesoTotalKg || !!props.errores.loteDeOrigenId">
    <summary class="min-h-11 cursor-pointer py-2 text-sm font-medium">Más: peso y de qué lote salen</summary>
    <div class="space-y-4 pt-2">
      <CampoTexto
        v-model="edicion.pesoTotalKg"
        :etiqueta="`Peso de todos juntos (${unidad}, opcional)`"
        modo-de-entrada="decimal"
        autocompletar="off"
        :error="errores.pesoTotalKg"
      />
      <CampoSelector
        v-if="origenes.length > 1"
        v-model="edicion.loteDeOrigenId"
        etiqueta="De qué lote salen"
        :opciones="origenes"
        :error="errores.loteDeOrigenId"
      />
    </div>
  </DetallePlegable>
</template>
