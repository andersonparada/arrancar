<script setup lang="ts">
import { computed } from 'vue';
import { ClipboardCheck, FileSearch, FileX, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDelReporte from '../componentes/reportes/EncabezadoDelReporte.vue';
import FiltrosDelReporte from '../componentes/reportes/FiltrosDelReporte.vue';
import SeccionDeReporte from '../componentes/reportes/SeccionDeReporte.vue';
import { usarReporteDeGanaderia } from '../composables/reportes/usar-reporte-de-ganaderia';

/** Cualquiera de los reportes de §13 (`/ganaderia/reportes/:ruta`): filtros, tablas, impresión y Excel. */
const props = defineProps<{ ruta: string }>();
const r = usarReporteDeGanaderia(computed(() => props.ruta));
const { definicion, filtros, estado } = r;
const imprimir = (): void => window.print();
const campos = computed(() => definicion.value?.campos.filter(r.referencias.visible) ?? []);
const sinNada = computed(() => !!estado.vista && !estado.vista.secciones.length);
</script>

<template>
  <div v-if="definicion" class="space-y-4">
    <EncabezadoPagina :titulo="definicion.titulo" :descripcion="definicion.descripcion" class="print:hidden">
      <AccionesDeIntercambio :permisos="{ exportar: 'ganaderia.reportes.exportar' }" @exportar="r.exportar" />
      <BotonBase v-if="estado.vista" variante="secundario" :icono="Printer" @click="imprimir"> Imprimir </BotonBase>
    </EncabezadoPagina>

    <FiltrosDelReporte
      v-model="filtros"
      :campos="campos"
      :errores="r.errores.value"
      :cargando="estado.cargando"
      :opciones="r.referencias.opciones.value"
      :periodos="r.periodos"
      @generar="r.generar"
    />

    <EstadoVacio
      v-if="r.referencias.impedimento.value"
      :icono="ClipboardCheck"
      titulo="Este reporte todavía no se puede armar"
      :descripcion="r.referencias.impedimento.value"
    />
    <p v-else-if="estado.cargando" class="text-sm text-tierra-500" role="status">Armando el reporte…</p>
    <EstadoVacio
      v-else-if="estado.error"
      :icono="FileX"
      titulo="No se pudo armar el reporte"
      :descripcion="estado.error"
    />
    <template v-else-if="estado.vista">
      <EncabezadoDelReporte :titulo="definicion.titulo" :lineas="r.lineasDelPapel.value" :vista="estado.vista" />
      <EstadoVacio
        v-if="sinNada"
        :icono="FileSearch"
        titulo="No hay nada que mostrar con estos filtros"
        descripcion="Pruebe con otro período, otra finca o una fecha distinta."
      />
      <SeccionDeReporte
        v-for="(seccion, indice) in estado.vista.secciones"
        :key="indice"
        :seccion="seccion"
        :titulo="definicion.titulo"
      />
    </template>
    <EstadoVacio
      v-else
      :icono="FileSearch"
      titulo="Elija los filtros y pulse «Ver reporte»"
      descripcion="Después podrá imprimirlo o llevarlo a Excel con los mismos filtros."
      class="print:hidden"
    />
  </div>
  <EstadoVacio v-else :icono="FileX" titulo="Ese reporte no existe" descripcion="Elija uno del menú Reportes." />
</template>
