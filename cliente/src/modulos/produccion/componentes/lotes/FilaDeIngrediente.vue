<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { esPositiva, pasoDe } from '../../composables/cantidades';
import {
  conArticulo,
  conCantidad,
  opcionDe,
  propuestaDe,
  type FilaDeLote,
} from '../../composables/lotes/edicion-de-lote';
import { unidadEnPlural } from '@/modulos/core/utilidades/unidades';
import CantidadConBotones from './CantidadConBotones.vue';
import PerdidaDeIngrediente from './PerdidaDeIngrediente.vue';
import SelectorDeCausa from './SelectorDeCausa.vue';

/** Un ingrediente: cuánto se sacó, ya lleno, y cuánto se echó a perder cuando hace falta decirlo. */
const props = defineProps<{ conPerdida: boolean; sePerdioTodo: boolean; preguntado: boolean; error?: string }>();
const fila = defineModel<FilaDeLote>({ required: true });
const opcion = computed(() => opcionDe(fila.value));
const sustitutos = computed(() => fila.value.opciones.map((o) => ({ valor: o.articuloId, texto: o.articuloNombre })));
const etiqueta = computed(() => `${fila.value.nombre} (${unidadEnPlural(opcion.value.unidadNombre)})`);
/** Con una pregunta a la vista, lo perdido se escribe allí y no aquí. */
const muestraPerdida = computed(() => !props.preguntado && (props.conPerdida || esPositiva(fila.value.perdida)));
</script>

<template>
  <li class="space-y-2 py-3">
    <CantidadConBotones
      :model-value="fila.cantidad"
      :etiqueta="etiqueta"
      :paso="pasoDe(propuestaDe(fila))"
      :error="error"
      @update:model-value="fila = conCantidad(fila, $event)"
    />
    <CampoSelector
      v-if="fila.opciones.length > 1"
      :model-value="fila.articuloId"
      :etiqueta="`Con qué se hizo ${fila.nombre}`"
      :opciones="sustitutos"
      @update:model-value="fila = conArticulo(fila, String($event))"
    />
    <SelectorDeCausa
      v-if="sePerdioTodo"
      :model-value="fila.causa"
      :etiqueta="`Por qué se perdió: ${fila.nombre}`"
      sin-ayuda
      @update:model-value="fila = { ...fila, causa: $event }"
    />
    <PerdidaDeIngrediente v-else-if="muestraPerdida" v-model="fila" />
  </li>
</template>
