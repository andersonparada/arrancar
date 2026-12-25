<script setup lang="ts">
import MarcoDeEstado from '../componentes/MarcoDeEstado.vue';
import VistaDelBalance from '../componentes/VistaDelBalance.vue';
import { DEFINICIONES_DE_ESTADOS } from '../composables/estados-de-pantalla';
import { usarEstado } from '../composables/usar-estado';
import { usarExportacionDeReporte } from '../composables/usar-exportacion-de-reporte';
import { apiEstados } from '../servicios/estados.api';

const { filtros, consultados, estado, marco, consultar, imprimir } = usarEstado(DEFINICIONES_DE_ESTADOS.balance, (f) =>
  apiEstados.balanceGeneral(f.corte),
);
const { puedeExportar, exportando, exportar } = usarExportacionDeReporte('balance-general');
const aExcel = () => exportar({ corte: consultados.value.corte });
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
    <VistaDelBalance v-if="estado" :estado="estado" />
  </MarcoDeEstado>
</template>
