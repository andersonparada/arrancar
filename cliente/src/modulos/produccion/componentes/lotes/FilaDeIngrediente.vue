<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { esPositiva, pasoDe } from '../../composables/cantidades';
import {
  conArticulo,
  conCantidad,
  opcionDe,
  propuestaDe,
  usadaDe,
  type FilaDeLote,
} from '../../composables/lotes/edicion-de-lote';
import CantidadConBotones from './CantidadConBotones.vue';
import SelectorDeCausa from './SelectorDeCausa.vue';

/** Un ingrediente: cuánto se sacó, ya lleno, y cuánto se echó a perder cuando hace falta decirlo. */
const props = defineProps<{ conPerdida: boolean; sePerdioTodo: boolean; error?: string }>();
const fila = defineModel<FilaDeLote>({ required: true });
const opcion = computed(() => opcionDe(fila.value));
const sustitutos = computed(() => fila.value.opciones.map((o) => ({ valor: o.articuloId, texto: o.articuloNombre })));
const etiqueta = computed(() => `${fila.value.nombre} (${opcion.value.unidadNombre})`);
const muestraPerdida = computed(() => props.sePerdioTodo || props.conPerdida || fila.value.respuesta === 'perdio');
const perdio = computed(() => props.sePerdioTodo || esPositiva(fila.value.perdida));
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
    <template v-if="muestraPerdida">
      <template v-if="!sePerdioTodo">
        <CampoTexto
          :model-value="fila.perdida"
          :etiqueta="`De eso, ¿cuánto se echó a perder? (${fila.nombre})`"
          :ayuda="perdio ? `Al producto van ${usadaDe(fila, false)} ${opcion.unidadNombre}.` : undefined"
          modo-de-entrada="decimal"
          @update:model-value="fila = { ...fila, perdida: $event ?? '' }"
        />
      </template>
      <SelectorDeCausa
        v-if="perdio"
        :model-value="fila.causa"
        :etiqueta="`Por qué se perdió: ${fila.nombre}`"
        @update:model-value="fila = { ...fila, causa: $event }"
      />
    </template>
  </li>
</template>
