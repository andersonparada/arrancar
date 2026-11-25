<script setup lang="ts">
import { computed } from 'vue';
import { FileSearch, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import FiltrosDeReporte from '../componentes/reportes/FiltrosDeReporte.vue';
import TablaDeReporte from '../componentes/reportes/TablaDeReporte.vue';
import { armarReporte, estaVacio, RESULTADO_VACIO } from '../composables/reportes/armar-reporte';
import { definicionDe } from '../composables/reportes/definiciones';
import { totalesParaMostrar } from '../composables/reportes/formato-de-celda';
import { usarReporte } from '../composables/reportes/usar-reporte';

const props = defineProps<{ clave: string }>();
const PERMISOS_DE_INTERCAMBIO = { exportar: 'activos-fijos.reportes.exportar' };

// La clave la pone el router desde las definiciones, así que siempre existe.
const definicion = definicionDe(props.clave)!;
const reporte = usarReporte(definicion, (datos) => armarReporte(props.clave, datos), RESULTADO_VACIO);
const { resultado, cargando, filtros, catalogos } = reporte;

const lineasDelEncabezado = computed(() => [...resultado.value.lineas, ...reporte.lineasDeFiltros.value]);
const sinFilas = computed(() => estaVacio(resultado.value));
const hayResultado = computed(() => resultado.value.secciones.length > 0);
const pideMeses = definicion.campos.some((campo) => campo.requerido && campo.tipo === 'mes');
const mesesSinVer = computed(() => pideMeses && !catalogos.puedeVerMeses);
const sinMesesCerrados = computed(
  () => pideMeses && catalogos.puedeVerMeses && catalogos.listo.value && !catalogos.periodos.value.length,
);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="definicion.titulo" :descripcion="definicion.descripcion" class="print:hidden">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="reporte.exportar" />
      <BotonBase variante="secundario" :icono="Printer" :deshabilitado="!hayResultado" @click="reporte.imprimir">
        Imprimir
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeReporte
      v-model="filtros"
      :campos="definicion.campos"
      :opciones-de="catalogos.opcionesDe"
      :error="reporte.errorDeLosFiltros.value"
      class="print:hidden"
    />
    <EncabezadoDeImpresion :titulo="definicion.titulo" :lineas="lineasDelEncabezado" />

    <p v-if="reporte.errorDelServidor.value" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ reporte.errorDelServidor.value }}
    </p>
    <EstadoVacio
      v-else-if="mesesSinVer"
      :icono="FileSearch"
      titulo="No puede ver la lista de meses cerrados"
      descripcion="Este reporte se pide por meses y su rol no incluye ver la depreciación. Pida a su administrador el permiso de ver depreciación."
    />
    <EstadoVacio
      v-else-if="sinMesesCerrados"
      :icono="FileSearch"
      titulo="Todavía no hay meses cerrados"
      descripcion="Este reporte se arma con meses de depreciación cerrados. Cierre el primer mes en Cierre de depreciación y vuelva aquí."
    />
    <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <template v-else-if="hayResultado">
      <TotalesDelReporte :titulo="definicion.titulo" :totales="totalesParaMostrar(resultado.totales)" />
      <p v-if="resultado.nota && !sinFilas" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ resultado.nota }}
      </p>
      <EstadoVacio
        v-if="sinFilas"
        :icono="FileSearch"
        titulo="No hay nada que mostrar con estos filtros"
        descripcion="Pruebe con otro corte, otra clase o una localidad distinta, o quite filtros para ver más."
      />
      <template v-else>
        <TablaDeReporte
          v-for="(seccion, indice) in resultado.secciones"
          :key="indice"
          :seccion="seccion"
          :titulo="definicion.titulo"
        />
      </template>
    </template>
  </div>
</template>
