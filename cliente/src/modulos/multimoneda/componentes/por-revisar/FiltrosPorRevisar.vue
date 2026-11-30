<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { FiltrosPorRevisar } from '../../composables/por-revisar/filtros-por-revisar';

/** El rango de fechas de las operaciones; se valida aquí mismo antes de pedirlo al servidor. */
defineProps<{ errorDelRango?: string }>();
const filtros = defineModel<FiltrosPorRevisar>({ required: true });
</script>

<template>
  <TarjetaBase>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" requerido :error="errorDelRango" />
      <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" requerido />
    </div>
  </TarjetaBase>
</template>
