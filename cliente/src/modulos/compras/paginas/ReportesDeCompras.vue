<script setup lang="ts">
import { reactive } from 'vue';
import { FileSearch, FileX, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import TablaDeCompras from '../componentes/reportes/TablaDeCompras.vue';
import { CUALES, llevaFechas } from '../composables/reportes/opciones-de-reporte';
import { usarReportesDeCompras } from '../composables/reportes/usar-reportes-de-compras';
import { AYUDA_COMPRAS } from '../ayuda';
import { VENTANAS_COMPRAS } from '../textos';

const ventana = VENTANAS_COMPRAS.reportes;
const v = reactive(usarReportesDeCompras());
const PERMISOS = { exportar: 'compras.reportes.exportar' };
const imprimir = (): void => window.print();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="AYUDA_COMPRAS.reportes"
      class="print:hidden"
    >
      <template v-if="v.reporte">
        <AccionesDeIntercambio :permisos="PERMISOS" @exportar="v.exportar" />
        <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      </template>
    </EncabezadoPagina>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
      <CampoSelector v-model="v.filtros.reporte" etiqueta="Reporte" :opciones="v.opciones" />
      <CampoSelector
        v-if="v.filtros.reporte === 'ordenes'"
        v-model="v.filtros.cuales"
        etiqueta="Qué ver"
        :opciones="[...CUALES]"
      />
      <template v-if="llevaFechas(v.filtros)">
        <CampoTexto v-model="v.filtros.desde" etiqueta="Desde" tipo="date" />
        <CampoTexto v-model="v.filtros.hasta" etiqueta="Hasta" tipo="date" :error="v.error ?? undefined" />
      </template>
    </div>
    <p v-if="v.cargando" class="text-sm text-tierra-500" role="status">Armando el reporte…</p>
    <EstadoVacio v-else-if="v.fallo" :icono="FileX" titulo="No se pudo armar el reporte">
      <BotonBase variante="secundario" @click="v.cargar">Intentar otra vez</BotonBase>
    </EstadoVacio>
    <template v-else-if="v.reporte">
      <EncabezadoDeImpresion :titulo="v.reporte.titulo" :lineas="v.lineas" />
      <EstadoVacio v-if="!v.reporte.filas.length" :icono="FileSearch" titulo="No hay nada que mostrar" />
      <TablaDeCompras v-else :reporte="v.reporte" />
      <ul class="text-xs text-tierra-600 dark:text-tierra-300">
        <li v-for="nota in v.reporte.notas" :key="nota">{{ nota }}</li>
      </ul>
    </template>
  </div>
</template>
