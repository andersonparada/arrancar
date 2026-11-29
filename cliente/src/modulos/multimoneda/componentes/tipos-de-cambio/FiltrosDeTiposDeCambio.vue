<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { FiltrosDeTiposDeCambio } from '../../composables/tipos-de-cambio/filtros-de-tipos';

/** Moneda y rango de fechas; el rango se valida aquí mismo antes de pedirlo al servidor. */
defineProps<{ opcionesDeMoneda: OpcionBuscable<string>[]; errorDelRango?: string }>();
const filtros = defineModel<FiltrosDeTiposDeCambio>({ required: true });
</script>

<template>
  <TarjetaBase>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <CampoSelector v-model="filtros.moneda" etiqueta="Moneda" :opciones="opcionesDeMoneda" requerido />
      <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" requerido :error="errorDelRango" />
      <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" requerido />
    </div>
  </TarjetaBase>
</template>
