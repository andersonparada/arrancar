<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { FiltrosDelDiferencial } from '../../composables/diferencial/filtros-del-diferencial';

/** Mes y moneda del reporte; la moneda vacía es «todas». */
defineProps<{ opcionesDeMoneda: OpcionBuscable<string>[]; errorDelMes?: string }>();
const filtros = defineModel<FiltrosDelDiferencial>({ required: true });
</script>

<template>
  <TarjetaBase>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoTexto v-model="filtros.mes" etiqueta="Mes" tipo="month" requerido :error="errorDelMes" />
      <CampoSelector v-model="filtros.moneda" etiqueta="Moneda" :opciones="opcionesDeMoneda" />
    </div>
  </TarjetaBase>
</template>
