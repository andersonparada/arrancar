<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { esPositiva } from '../../composables/cantidades';
import type { EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import { conDanado } from '../../composables/lotes/que-paso';
import SelectorDeCausa from './SelectorDeCausa.vue';

/** Lo que salió del lote pero se dañó. */
defineProps<{ unidad: string; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeLote>({ required: true });
</script>

<template>
  <div class="space-y-3">
    <CampoTexto
      :model-value="edicion.danada"
      :etiqueta="`¿Cuántos salieron pero se dañaron? (${unidad})`"
      ayuda="No los cuente entre los buenos."
      modo-de-entrada="decimal"
      :error="errores.danada"
      @update:model-value="edicion = conDanado(edicion, $event ?? '')"
    />
    <SelectorDeCausa
      v-if="esPositiva(edicion.danada)"
      v-model="edicion.causaDelDanado"
      etiqueta="Por qué se dañó el producto"
      :error="errores.causaDelDanado"
    />
  </div>
</template>
