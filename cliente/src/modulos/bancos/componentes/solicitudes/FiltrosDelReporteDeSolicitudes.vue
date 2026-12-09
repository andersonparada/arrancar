<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  OPCIONES_DE_ESTADO,
  OPCIONES_DE_TIPO,
  type FiltrosDelReporteDeSolicitudes,
} from '../../composables/solicitudes/filtros-del-reporte-de-solicitudes';

/** Cuenta, tipo, estado y rango de fechas; el rango se valida aquí antes de pedirlo al servidor. */
defineProps<{ opcionesDeCuenta: OpcionDeRegistro[]; errorDelRango?: string }>();
const filtros = defineModel<FiltrosDelReporteDeSolicitudes>({ required: true });
</script>

<template>
  <TarjetaBase>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <CampoSelector v-model="filtros.cuentaBancariaId" etiqueta="Cuenta" :opciones="opcionesDeCuenta" />
      <CampoSelector v-model="filtros.tipo" etiqueta="Tipo" :opciones="OPCIONES_DE_TIPO" />
      <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="OPCIONES_DE_ESTADO" />
      <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" requerido :error="errorDelRango" />
      <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" requerido />
    </div>
  </TarjetaBase>
</template>
