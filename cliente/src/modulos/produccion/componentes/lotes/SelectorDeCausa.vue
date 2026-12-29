<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { AYUDA_DE_CAUSA, CAUSAS } from '../../composables/lotes/textos-de-lote';
import type { CausaDePerdida } from '../../servicios/lotes.api';

/** Por qué se perdió; no trae ninguna marcada. */
defineProps<{ etiqueta: string; error?: string; sinAyuda?: boolean }>();
const modelo = defineModel<CausaDePerdida | null>({ required: true });
const opciones = opcionesDeLista(CAUSAS, false);
</script>

<template>
  <CampoSelector
    v-model="modelo"
    :etiqueta="etiqueta"
    :opciones="opciones"
    :error="error"
    :ayuda="!sinAyuda && modelo === 'caso_fortuito' ? AYUDA_DE_CAUSA : undefined"
    texto-vacio="Elija por qué"
  />
</template>
