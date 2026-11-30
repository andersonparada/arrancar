<script setup lang="ts">
import { computed } from 'vue';
import { FileSearch, FileX, Printer } from 'lucide-vue-next';
import { useRoute } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDelReporte from '../componentes/reportes/EncabezadoDelReporte.vue';
import FiltrosDeReporte from '../componentes/reportes/FiltrosDeReporte.vue';
import FirmasDelReporte from '../componentes/reportes/FirmasDelReporte.vue';
import TablaDeReporte from '../componentes/reportes/TablaDeReporte.vue';
import TarjetasDeReporte from '../componentes/reportes/TarjetasDeReporte.vue';
import { usarReporteDeInventarios } from '../composables/reportes/usar-reporte-de-inventarios';

const props = defineProps<{ ruta: string }>();
const consulta = useRoute().query.articuloId;
const articuloInicial = computed(() => (typeof consulta === 'string' ? consulta : null));
const { definicion, filtros, estado, errores, referencias, generar, exportar } = usarReporteDeInventarios(
  computed(() => props.ruta),
  articuloInicial,
);
const imprimir = (): void => window.print();
const sinFilas = computed(() => !!estado.reporte && !estado.reporte.filas.length);
</script>

<template>
  <div v-if="definicion" class="space-y-4">
    <EncabezadoPagina :titulo="definicion.titulo" :descripcion="definicion.descripcion" class="print:hidden">
      <AccionesDeIntercambio :permisos="{ exportar: 'inventarios.reportes.exportar' }" @exportar="exportar" />
      <BotonBase v-if="estado.reporte" variante="secundario" :icono="Printer" @click="imprimir"> Imprimir </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeReporte
      v-model="filtros"
      :campos="definicion.campos"
      :errores="errores"
      :cargando="estado.cargando"
      :opciones-de-bodegas="referencias.opcionesDeBodegas.value"
      :opciones-de-categorias="referencias.opcionesDeCategorias.value"
      :opciones-de-articulos="referencias.opcionesDeArticulos.value"
      :con-bodegas="referencias.hayBodegas"
      :con-categorias="referencias.hayCategorias"
      :con-articulos="referencias.hayArticulos"
      @generar="generar"
    />

    <p v-if="estado.cargando" class="text-sm text-tierra-500" role="status">Armando el reporte…</p>
    <EstadoVacio
      v-else-if="estado.error"
      :icono="FileX"
      titulo="No se pudo armar el reporte"
      :descripcion="estado.error"
    />
    <template v-else-if="estado.reporte">
      <EncabezadoDelReporte :reporte="estado.reporte" />
      <EstadoVacio
        v-if="sinFilas"
        :icono="FileSearch"
        titulo="No hay nada que mostrar con estos filtros"
        descripcion="Pruebe con otro período, bodega o artículo."
      />
      <template v-else>
        <TablaDeReporte :reporte="estado.reporte" />
        <TarjetasDeReporte :reporte="estado.reporte" />
      </template>
      <FirmasDelReporte :firmas="estado.reporte.firmas" />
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
