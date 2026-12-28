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
import { origenesDelDestete, TEXTOS_DE_ORIGEN_QUE_FALTA } from '../../composables/reproduccion/origen-del-destete';

/**
 * Dónde quedan los destetados (solo se pregunta si hay más de un lote) y, en «Más», de cuál salen y cuánto pesan. Si el
 * lote donde nacieron no sirve de origen, de cuál salen se pregunta a la vista y se dice por qué.
 */
const props = defineProps<{ errores: Record<string, string>; unidad: string }>();
const edicion = defineModel<EdicionDeDesteteDeCamada>({ required: true });
const destinos = computed(() => destinosDelDestete(edicion.value));
const origenes = computed(() => opcionesDeLotesPorCabezas(origenesDelDestete(edicion.value)));
</script>

<template>
  <template v-if="edicion.origenFalta">
    <CampoSelector
      v-if="origenes.length"
      v-model="edicion.loteDeOrigenId"
      etiqueta="De qué lote salen"
      :ayuda="TEXTOS_DE_ORIGEN_QUE_FALTA[edicion.origenFalta]"
      :opciones="origenes"
      :error="errores.loteDeOrigenId"
    />
    <p v-else class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ TEXTOS_DE_ORIGEN_QUE_FALTA[edicion.origenFalta] }} No hay otro lote de cerdos de su finca y dueño del que
      puedan salir. Si los lechones ya no están, escriba 0 y elija qué pasó.
    </p>
  </template>
  <CampoSelector
    v-if="destinos.length > 1"
    v-model="edicion.loteDeDestinoId"
    etiqueta="Dónde quedan"
    :opciones="destinos"
    :error="errores.loteDeDestinoId"
  />
  <p v-else-if="destinos.length" class="text-sm">{{ destinos[0]!.texto }}.</p>
  <DetallePlegable :abrir="!!props.errores.pesoTotalKg || !!props.errores.loteDeOrigenId">
    <summary class="min-h-11 cursor-pointer py-2 text-sm font-medium">
      {{ edicion.origenFalta ? 'Más: peso' : 'Más: peso y de qué lote salen' }}
    </summary>
    <div class="space-y-4 pt-2">
      <CampoTexto
        v-model="edicion.pesoTotalKg"
        :etiqueta="`Peso de todos juntos (${unidad}, opcional)`"
        modo-de-entrada="decimal"
        autocompletar="off"
        :error="errores.pesoTotalKg"
      />
      <CampoSelector
        v-if="!edicion.origenFalta && origenes.length > 1"
        v-model="edicion.loteDeOrigenId"
        etiqueta="De qué lote salen"
        :opciones="origenes"
        :error="errores.loteDeOrigenId"
      />
    </div>
  </DetallePlegable>
</template>
