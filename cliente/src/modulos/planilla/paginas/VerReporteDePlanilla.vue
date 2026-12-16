<script setup lang="ts">
import { computed, toRef } from 'vue';
import { RouterLink } from 'vue-router';
import { Download, FileX, Lock, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import FiltroDePeriodoDeReporte from '../componentes/reportes/FiltroDePeriodoDeReporte.vue';
import ReporteArmado from '../componentes/reportes/ReporteArmado.vue';
import { puedeExportarElReporte, reporteDeLaClave } from '../composables/reportes/catalogo-de-reportes';
import { usarExcelDeReporte, usarReporteTabular } from '../composables/reportes/usar-reporte-tabular';

const props = defineProps<{ clave: string }>();
const sesion = usarSesion();
const puede = (permiso: string): boolean => sesion.puede(permiso);
const definicion = computed(() => reporteDeLaClave(props.clave));
const sinMontos = computed(() => !!definicion.value?.conMontos && !puede('planilla.montos.ver'));
const { periodo, reporte, cargando, error, errorDeFechas, generar, elegirPeriodo } = usarReporteTabular(
  toRef(props, 'clave'),
);
const { exportando, exportar } = usarExcelDeReporte(reporte);
const puedeExportar = computed(() => !!definicion.value && puedeExportarElReporte(definicion.value, puede));
const volver = { texto: 'Reportes de planilla', ruta: '/planilla/reportes' };
const imprimir = (): void => window.print();
</script>

<template>
  <EstadoVacio
    v-if="!definicion"
    :icono="FileX"
    titulo="Ese reporte no existe"
    descripcion="Puede que la dirección esté mal escrita. Elija uno de la lista de reportes."
  >
    <RouterLink to="/planilla/reportes" class="font-medium text-campo-700 underline dark:text-campo-300">
      Ir a los reportes de planilla
    </RouterLink>
  </EstadoVacio>
  <div v-else class="space-y-4">
    <EncabezadoPagina
      :titulo="definicion.titulo"
      :descripcion="definicion.descripcion"
      :volver="volver"
      class="print:hidden"
    >
      <template v-if="reporte && !sinMontos">
        <BotonBase
          v-if="puedeExportar"
          variante="secundario"
          :icono="Download"
          :cargando="exportando"
          @click="exportar"
        >
          Exportar a Excel
        </BotonBase>
        <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      </template>
    </EncabezadoPagina>

    <EstadoVacio
      v-if="sinMontos"
      :icono="Lock"
      titulo="Falta el permiso para ver montos"
      descripcion="Este reporte lleva salarios y cifras de dinero. Pida a quien administra los roles el permiso «Ver montos de la planilla»."
    />
    <template v-else>
      <FiltroDePeriodoDeReporte
        v-model="periodo"
        :error="errorDeFechas"
        :cargando="cargando"
        @generar="generar"
        @elegir="elegirPeriodo"
      />
      <p v-if="cargando && !reporte" class="text-sm text-tierra-500" role="status">Armando el reporte…</p>
      <p
        v-if="error"
        role="alert"
        class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200"
      >
        {{ error }}
      </p>
      <ReporteArmado v-if="reporte" :reporte="reporte" :aria-busy="cargando" />
    </template>
  </div>
</template>
