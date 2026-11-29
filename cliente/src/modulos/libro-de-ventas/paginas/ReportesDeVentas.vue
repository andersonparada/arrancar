<script setup lang="ts">
import { computed } from 'vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import PanelDelReporte from '../componentes/reportes/PanelDelReporte.vue';
import ParametrosDelReporte from '../componentes/reportes/ParametrosDelReporte.vue';
import PestanasDeReportes from '../componentes/reportes/PestanasDeReportes.vue';
import SalidasDelReporte from '../componentes/reportes/SalidasDelReporte.vue';
import { lineasDeImpresion, parametroDe } from '../composables/reportes/datos-del-reporte';
import { usarReportes } from '../composables/reportes/usar-reportes';
import { REPORTES_DISPONIBLES, VENTANA_DE_REPORTES as textos } from '../textos-de-reportes';

const vista = usarReportes();
const titulo = computed(() => REPORTES_DISPONIBLES.find((r) => r.clave === vista.reporte.value)?.titulo ?? '');
const lineas = computed(() => lineasDeImpresion(vista.reporte.value, vista.parametros));
const imprimir = () => window.print();
</script>

<template>
  <div class="min-w-0">
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion">
      <SalidasDelReporte
        :ocupado="vista.descargando.value"
        :deshabilitado="vista.problema.value !== null"
        @exportar="vista.exportar"
        @imprimir="imprimir"
      />
    </EncabezadoPagina>
    <EncabezadoDeImpresion :titulo="`${textos.titulo}: ${titulo}`" :lineas="lineas" />

    <PestanasDeReportes v-model="vista.reporte.value" />
    <ParametrosDelReporte
      v-model="vista.parametros"
      :parametro="parametroDe(vista.reporte.value)"
      :opciones-desde="vista.opcionesDeDesde.value"
      :opciones-hasta="vista.opcionesDeHasta.value"
      :opciones-de-anio="vista.opcionesDeAnio.value"
      :problema="vista.problema.value"
    />
    <PanelDelReporte
      :reporte="vista.reporte.value"
      :tabla="vista.tabla.value"
      :cargando="vista.cargando.value"
      :bloqueado="vista.problema.value !== null"
      :fallo="vista.fallo.value"
      @reintentar="vista.reintentar()"
    />
  </div>
</template>
