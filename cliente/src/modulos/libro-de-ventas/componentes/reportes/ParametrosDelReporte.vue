<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { resumenDelRango, type ParametrosDelReporte } from '../../composables/reportes/datos-del-reporte';
import { VENTANA_DE_REPORTES as textos, type ParametroDeReporte } from '../../textos-de-reportes';

/** Lo que pide el reporte escogido (meses, fecha de corte o año); si no se puede pedir, dice cómo corregirlo. */
defineProps<{
  parametro: ParametroDeReporte;
  opcionesDesde: OpcionBuscable<string>[];
  opcionesHasta: OpcionBuscable<string>[];
  opcionesDeAnio: OpcionBuscable<string>[];
  problema: string | null;
}>();
const valores = defineModel<ParametrosDelReporte>({ required: true });
</script>

<template>
  <form class="mb-4 print:hidden" @submit.prevent>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-xl">
      <template v-if="parametro === 'rango'">
        <CampoSelector v-model="valores.desde" :etiqueta="textos.desde" :opciones="opcionesDesde" />
        <CampoSelector v-model="valores.hasta" :etiqueta="textos.hasta" :opciones="opcionesHasta" />
      </template>
      <CampoTexto v-else-if="parametro === 'corte'" v-model="valores.corte" :etiqueta="textos.corte" tipo="date" />
      <CampoSelector v-else v-model="valores.anio" :etiqueta="textos.anio" :opciones="opcionesDeAnio" />
    </div>
    <p v-if="problema" class="mt-2 text-sm font-medium text-red-700 dark:text-red-400" role="alert">{{ problema }}</p>
    <p v-else-if="parametro === 'rango'" class="mt-2 text-sm text-tierra-600 dark:text-tierra-300">
      {{ resumenDelRango(valores) }}
    </p>
  </form>
</template>
