<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { AYUDA_DE_PROCEDENCIA, OPCIONES_DE_PROCEDENCIA } from '../../composables/costos/procedencia-de-costo';
import type { ContrapartidaDeCosto } from '../../servicios/costos.api';

/** De dónde sale un costo manual, con lo que conviene saber de cada opción. */
defineProps<{ error?: string }>();
const modelo = defineModel<ContrapartidaDeCosto | null>({ required: true });
</script>

<template>
  <CampoSelector
    v-model="modelo"
    etiqueta="De dónde sale este costo"
    :opciones="opcionesDeLista(OPCIONES_DE_PROCEDENCIA, false)"
    requerido
    :error="error"
    :ayuda="modelo ? AYUDA_DE_PROCEDENCIA[modelo] : undefined"
    texto-vacio="Elija de dónde sale"
  />
</template>
