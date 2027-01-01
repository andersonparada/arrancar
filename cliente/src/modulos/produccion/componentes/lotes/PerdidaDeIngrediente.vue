<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { esPositiva } from '../../composables/cantidades';
import { opcionDe, usadaDe, type FilaDeLote } from '../../composables/lotes/edicion-de-lote';
import { unidadSegun } from '@/modulos/core/utilidades/unidades';
import SelectorDeCausa from './SelectorDeCausa.vue';

/** De lo que se sacó de un ingrediente, cuánto se echó a perder y por qué. */
const fila = defineModel<FilaDeLote>({ required: true });
</script>

<template>
  <div class="space-y-2">
    <CampoTexto
      :model-value="fila.perdida"
      :etiqueta="`De eso, ¿cuánto se echó a perder? (${fila.nombre})`"
      :ayuda="
        esPositiva(fila.perdida)
          ? `Al producto van ${usadaDe(fila, false)} ${unidadSegun(usadaDe(fila, false), opcionDe(fila).unidadNombre)}.`
          : undefined
      "
      modo-de-entrada="decimal"
      @update:model-value="fila = { ...fila, perdida: $event ?? '' }"
    />
    <SelectorDeCausa
      v-if="esPositiva(fila.perdida)"
      :model-value="fila.causa"
      :etiqueta="`Por qué se perdió: ${fila.nombre}`"
      @update:model-value="fila = { ...fila, causa: $event }"
    />
  </div>
</template>
