<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { FileX, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import FiltrosDeReporte from '../componentes/reportes-de-ventas/FiltrosDeReporte.vue';
import ResultadoDeReporte from '../componentes/reportes-de-ventas/ResultadoDeReporte.vue';
import { PREFIJO_DE_PERMISO } from '../composables/reportes-de-ventas/definiciones-de-reportes';
import { usarReporteDeVentas } from '../composables/reportes-de-ventas/usar-reporte-de-ventas';

const props = defineProps<{ reporte: string }>();
const { definicion, filtros, errores, referencias, estado, generar, elegirPeriodo, exportar } = usarReporteDeVentas(
  computed(() => props.reporte),
  String(useRoute().query.hasta ?? ''),
);
const volver = { texto: 'Reportes de ventas y caja', ruta: { name: 'cuentas-por-cobrar.reportes-de-ventas' } };
const imprimir = (): void => window.print();
</script>

<template>
  <div v-if="definicion" class="space-y-4">
    <EncabezadoPagina
      :titulo="definicion.titulo"
      :descripcion="definicion.descripcion"
      :volver="volver"
      class="print:hidden"
    >
      <AccionesDeIntercambio
        v-if="estado.exportable"
        :permisos="{ exportar: `${PREFIJO_DE_PERMISO}${definicion.permisoDeExportar}` }"
        nombre="a Excel"
        @exportar="exportar"
      />
      <BotonBase v-if="estado.vista" variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>

    <FiltrosDeReporte
      v-if="definicion.conPeriodo || definicion.alCorte || referencias.campos.value.length"
      v-model="filtros"
      :con-periodo="definicion.conPeriodo"
      :al-corte="definicion.alCorte"
      :campos="referencias.campos.value"
      :opciones="referencias.opciones.value"
      :errores="errores"
      :cargando="estado.cargando"
      @generar="generar"
      @elegir="elegirPeriodo"
    />

    <p v-if="estado.cargando" class="text-sm text-tierra-500" role="status">Armando el reporte…</p>
    <EstadoVacio
      v-else-if="estado.error"
      :icono="FileX"
      titulo="No se pudo mostrar el reporte"
      :descripcion="estado.error"
    >
      <BotonBase variante="secundario" @click="generar">Reintentar</BotonBase>
    </EstadoVacio>
    <ResultadoDeReporte v-else-if="estado.vista" :vista="estado.vista" />
  </div>
  <EstadoVacio v-else :icono="FileX" titulo="Ese reporte no existe" descripcion="Elija uno del menú Reportes." />
</template>
