<script setup lang="ts">
import { computed, toRef } from 'vue';
import { RouterLink } from 'vue-router';
import { Download, FileX, Lock, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FiltroDePeriodo from '@/modulos/core/componentes/reportes/FiltroDePeriodo.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import FiltroDeCiclo from '../componentes/reportes/FiltroDeCiclo.vue';
import ReporteArmadoDeCultivos from '../componentes/reportes/ReporteArmadoDeCultivos.vue';
import { ayudaDelReporte } from '../composables/reportes/ayuda-de-reportes';
import {
  puedeExportarReportes,
  REPORTE_POR_CICLO,
  reporteDeLaClave,
  reportesVisibles,
} from '../composables/reportes/catalogo-de-reportes';
import { usarExcelDeCultivos, usarReporteDeCultivos } from '../composables/reportes/usar-reporte-de-cultivos';

const props = defineProps<{ clave: string }>();
const sesion = usarSesion();
const puede = (permiso: string): boolean => sesion.puede(permiso);
const definicion = computed(() => reporteDeLaClave(props.clave));
const disponible = computed(() => reportesVisibles(puede).some((r) => r.clave === props.clave));
const { periodo, cicloId, reporte, cargando, error, errorDeFechas, generar, elegirPeriodo } = usarReporteDeCultivos(
  toRef(props, 'clave'),
  disponible,
);
const porCiclo = computed(() => props.clave === REPORTE_POR_CICLO && puede('cultivos.ciclos.ver'));
const { exportando, exportar } = usarExcelDeCultivos(reporte);
const puedeExportar = computed(() => puedeExportarReportes(puede));
const volver = { texto: 'Reportes de cultivos', ruta: '/cultivos/reportes' };
const imprimir = (): void => window.print();
</script>

<template>
  <EstadoVacio
    v-if="!definicion"
    :icono="FileX"
    titulo="Ese reporte no existe"
    descripcion="Puede que la dirección esté mal escrita. Elija uno de la lista de reportes."
  >
    <RouterLink to="/cultivos/reportes" class="font-medium text-campo-700 underline dark:text-campo-300">
      Ir a los reportes de cultivos
    </RouterLink>
  </EstadoVacio>
  <div v-else class="space-y-4">
    <EncabezadoPagina
      :titulo="definicion.titulo"
      :descripcion="definicion.descripcion"
      :ayuda="ayudaDelReporte(definicion.clave, definicion.descripcion)"
      :volver="volver"
      class="print:hidden"
    >
      <template v-if="reporte && disponible">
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
      v-if="!disponible"
      :icono="Lock"
      titulo="Falta el permiso para ver costos"
      descripcion="Este reporte lleva cifras de dinero. Pida a quien administra los roles el permiso «Ver costos» de Cultivos."
    />
    <template v-else>
      <FiltroDeCiclo v-if="porCiclo" v-model="cicloId" @elegir="generar" />
      <FiltroDePeriodo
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
      <ReporteArmadoDeCultivos v-if="reporte" :reporte="reporte" :aria-busy="cargando" />
    </template>
  </div>
</template>
