<script setup lang="ts">
import { computed } from 'vue';
import { FileSearch, Info, Lock, Printer } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import FiltrosDeReporte from '../componentes/reportes/FiltrosDeReporte.vue';
import TablaDeReporte from '../componentes/reportes/TablaDeReporte.vue';
import { usarReporteDeParcelas } from '../composables/reportes/usar-reporte-de-parcelas';
import type { ClaveDeReporte } from '../servicios/reportes.api';

const PERMISOS_DE_INTERCAMBIO = { exportar: 'parcelas.reportes.exportar' };
const props = defineProps<{ clave: ClaveDeReporte }>();
const sesion = usarSesion();
const puedeVer = computed(() => sesion.puede('parcelas.reportes.ver'));
const reporte = usarReporteDeParcelas(props.clave);
const { definicion, filtros, vista, cargando } = reporte;
const imprimir = (): void => window.print();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="definicion.titulo" :descripcion="definicion.descripcion" class="print:hidden">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="reporte.exportar" />
      <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>

    <EstadoVacio
      v-if="!puedeVer"
      :icono="Lock"
      titulo="No tienes permiso para ver los reportes de Parcelas"
      descripcion="Pídele al administrador el permiso «Ver los reportes de Parcelas»."
    />
    <template v-else>
      <FiltrosDeReporte
        v-model="filtros"
        :campos="definicion.campos"
        :opciones-de-localidades="reporte.opcionesDeLocalidades.value"
        :errores="reporte.errores.value"
        class="print:hidden"
        @limpiar="reporte.limpiar"
      />
      <EncabezadoDeImpresion :titulo="definicion.titulo" :lineas="reporte.lineasImpresas.value" />

      <p
        v-if="reporte.soloAsignadas.value"
        class="flex items-start gap-2 rounded-xl bg-trigo-50 px-3 py-2 text-sm text-tierra-800 ring-1 ring-trigo-200 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-700"
        role="note"
      >
        <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Solo las localidades asignadas: el reporte no incluye las demás.
      </p>

      <p
        v-for="nota in reporte.notas.value"
        :key="nota"
        class="flex items-start gap-2 rounded-xl bg-trigo-50 px-3 py-2 text-sm text-tierra-800 ring-1 ring-trigo-200 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-700"
        role="note"
      >
        <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {{ nota }}
      </p>

      <p v-if="cargando && !vista" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <EstadoVacio
        v-else-if="vista && !vista.tabla.filas.length"
        :icono="FileSearch"
        :titulo="definicion.vacio.titulo"
        :descripcion="definicion.vacio.descripcion"
      />
      <div v-else-if="vista" class="space-y-4" :aria-busy="cargando">
        <TotalesDelReporte :titulo="`Resumen de ${definicion.titulo}`" :totales="vista.cifras" />
        <TablaDeReporte :tabla="vista.tabla" />
        <TablaDeReporte v-if="vista.totales" :tabla="vista.totales" />
      </div>
    </template>
  </div>
</template>
