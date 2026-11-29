<script setup lang="ts">
import { computed } from 'vue';
import { Coins } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarMonedas } from '@/modulos/core/almacenes/monedas';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import FiltrosDeTiposDeCambio from '../componentes/tipos-de-cambio/FiltrosDeTiposDeCambio.vue';
import TablaDeTiposDeCambio from '../componentes/tipos-de-cambio/TablaDeTiposDeCambio.vue';
import { filtroDeLaConsulta } from '../composables/tipos-de-cambio/filtros-de-tipos';
import { usarReporteDeTipos } from '../composables/tipos-de-cambio/usar-reporte-de-tipos';
import { apiReporteDeTiposDeCambio } from '../servicios/tipos-de-cambio.api';
import { VENTANAS_MULTIMONEDA } from '../textos';

const PERMISOS_DE_INTERCAMBIO = { exportar: 'multimoneda.tipos-de-cambio.exportar' };
const ventana = VENTANAS_MULTIMONEDA.tiposDeCambio;
const sesion = usarSesion();
const monedas = usarMonedas();
const { filtros, reporte, cargando, errorDelRango } = usarReporteDeTipos();
const intercambio = usarIntercambio(apiReporteDeTiposDeCambio.intercambio, async () => {});

const opciones = computed(() =>
  monedas.disponibles.map((m) => ({ valor: m.codigo, texto: `${m.nombre} (${m.codigo})` })),
);
const periodo = computed(() => `${formatearFecha(filtros.desde)} — ${formatearFecha(filtros.hasta)}`);
const hayFilas = computed(() => !!reporte.value?.filas.length);

const imprimir = (): void => window.print();
const exportar = (): Promise<void> => intercambio.exportar(filtroDeLaConsulta(filtros));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" class="print:hidden">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="exportar" />
      <BotonBase variante="secundario" :deshabilitado="!hayFilas" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>

    <FiltrosDeTiposDeCambio
      v-model="filtros"
      :opciones-de-moneda="opciones"
      :error-del-rango="errorDelRango"
      class="print:hidden"
    />

    <TarjetaBase class="hidden print:block print:shadow-none print:ring-0">
      <h2 class="text-lg font-semibold">Tipos de cambio — {{ filtros.moneda }}</h2>
      <p class="mt-1 text-sm">{{ formatearTexto(sesion.empresa?.nombre) }} — {{ periodo }}</p>
    </TarjetaBase>

    <p v-if="cargando" class="text-sm text-tierra-500 print:hidden">Cargando…</p>
    <EstadoVacio
      v-else-if="!opciones.length"
      :icono="Coins"
      titulo="No hay monedas extranjeras activas"
      descripcion="Soporte debe activar al menos una moneda para que aparezcan sus tipos de cambio."
    />
    <EstadoVacio
      v-else-if="!hayFilas"
      :icono="Coins"
      titulo="No hay tipos de cambio en estas fechas"
      descripcion="Amplía el rango o elige otra moneda. Si falta el tipo de hoy, soporte puede cargarlo."
    />
    <TablaDeTiposDeCambio v-else-if="reporte" :filas="reporte.filas" />

    <p v-if="reporte" class="text-xs text-tierra-600 dark:text-tierra-300">
      Fuente: {{ reporte.fuente }}. En las monedas distintas del dólar, el valor en quetzales es una política contable
      de la instalación (promedio del cruce publicado por la referencia del dólar), no un valor publicado.
    </p>
  </div>
</template>
