<script setup lang="ts">
import { computed } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import MarcoDeReporte from '../../componentes/reportes/MarcoDeReporte.vue';
import PanelDeCuadraturas from '../../componentes/reportes/PanelDeCuadraturas.vue';
import { usarReporteDeCuadraturas } from '../../composables/reportes/usar-reportes-de-control';
import { REPORTES_DE_CONTABILIDAD } from '../../textos';

const r = usarReporteDeCuadraturas();
const lineas = computed(() => (r.usados.value ? [`Al ${formatearFecha(r.usados.value.corte)}`] : []));
</script>

<template>
  <MarcoDeReporte
    :titulo="REPORTES_DE_CONTABILIDAD.cuadraturas.titulo"
    :descripcion="REPORTES_DE_CONTABILIDAD.cuadraturas.descripcion"
    :lineas-de-impresion="lineas"
    :hay-reporte="!!r.reporte.value"
    :cargando="r.cargando.value"
    :error="r.error.value"
    @generar="r.generar"
  >
    <template #filtros>
      <CampoTexto v-model="r.filtros.corte" etiqueta="Corte" tipo="date" requerido :error="r.errores.value.corte" />
    </template>
    <PanelDeCuadraturas v-if="r.reporte.value" :cuadraturas="r.reporte.value" />
  </MarcoDeReporte>
</template>
