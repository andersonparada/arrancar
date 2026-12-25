<script setup lang="ts">
import MarcoDeEstado from '../componentes/MarcoDeEstado.vue';
import VistaDelEstadoDeResultados from '../componentes/VistaDelEstadoDeResultados.vue';
import { DEFINICIONES_DE_ESTADOS } from '../composables/estados-de-pantalla';
import { usarEstado } from '../composables/usar-estado';
import { usarExportacionDeReporte } from '../composables/usar-exportacion-de-reporte';
import { apiEstados } from '../servicios/estados.api';

const { filtros, consultados, estado, marco, consultar, imprimir } = usarEstado(
  DEFINICIONES_DE_ESTADOS.resultados,
  (f) => apiEstados.estadoDeResultados(f.desde, f.hasta),
);
const { puedeExportar, exportando, exportar } = usarExportacionDeReporte('estado-de-resultados');
const aExcel = () => exportar({ desde: consultados.value.desde, hasta: consultados.value.hasta });
</script>

<template>
  <MarcoDeEstado
    v-model="filtros"
    v-bind="marco"
    :puede-exportar="puedeExportar"
    :exportando="exportando"
    @imprimir="imprimir"
    @reintentar="consultar"
    @exportar="aExcel"
  >
    <VistaDelEstadoDeResultados v-if="estado" :estado="estado" />
  </MarcoDeEstado>
</template>
