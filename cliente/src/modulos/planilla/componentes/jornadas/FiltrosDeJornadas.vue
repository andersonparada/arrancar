<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { FiltrosDeJornadas } from '../../composables/jornadas/lista-de-jornadas';

/** Ver una cuadrilla, solo lo que falta repartir, o también las anuladas. */
defineProps<{ cuadrillas: { valor: string | null; texto: string }[] }>();
const filtros = defineModel<FiltrosDeJornadas>({ required: true });
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-[2fr_auto_auto] sm:items-end" role="search">
    <CampoSelector v-model="filtros.cuadrillaId" etiqueta="Cuadrilla" :opciones="cuadrillas" />
    <CampoInterruptor v-model="filtros.soloSinRepartir" etiqueta="Solo sin repartir" />
    <CampoInterruptor v-model="filtros.conAnuladas" etiqueta="Ver anuladas" />
  </div>
</template>
